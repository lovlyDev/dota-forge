function Find-DotaArchive {
    $steamRoots = @(
        (Get-ItemProperty 'HKCU:\Software\Valve\Steam' -ErrorAction SilentlyContinue).SteamPath
        (Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Valve\Steam' -ErrorAction SilentlyContinue).InstallPath
        Get-Process -Name steam -ErrorAction SilentlyContinue | Where-Object Path | ForEach-Object { Split-Path $_.Path }
        foreach ($drive in Get-PSDrive -PSProvider FileSystem | Where-Object { $_.Root -match '^[A-Z]:\\$' }) {
            foreach ($folder in 'Steam','SteamLibrary','Programs/Steam','Program Files/Steam','Program Files (x86)/Steam') {
                Join-Path $drive.Root $folder
            }
        }
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Container) } | Select-Object -Unique

    $libraries = foreach ($root in $steamRoots) {
        $root
        foreach ($relative in 'steamapps/libraryfolders.vdf','config/libraryfolders.vdf') {
            $config = Join-Path $root $relative
            if (Test-Path -LiteralPath $config -PathType Leaf) {
                foreach ($match in [regex]::Matches((Get-Content -LiteralPath $config -Raw), '(?m)^\s*"path"\s+"([^"]+)"')) {
                    $match.Groups[1].Value.Replace('\\', '\')
                }
            }
        }
    }
    foreach ($library in $libraries | Select-Object -Unique) {
        $archive = Join-Path $library 'steamapps/common/dota 2 beta/game/dota/pak01_dir.vpk'
        if (Test-Path -LiteralPath $archive -PathType Leaf) { return (Resolve-Path -LiteralPath $archive).Path }
    }
    throw 'The Dota 2 archive was not found in Steam libraries. Pass its path with -VpkPath.'
}

function Get-Decompiler([string] $TempDirectory) {
    $installed = Get-Command 'Source2Viewer-CLI.exe','Decompiler.exe' -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($installed) { return $installed.Source }

    $release = Invoke-RestMethod 'https://api.github.com/repos/ValveResourceFormat/ValveResourceFormat/releases/latest'
    $asset = $release.assets | Where-Object name -eq 'cli-windows-x64.zip' | Select-Object -First 1
    if (!$asset -or $asset.digest -notmatch '^sha256:([a-fA-F0-9]{64})$') {
        throw 'GitHub did not provide the Windows CLI archive and its SHA-256 digest.'
    }
    $expectedHash = $Matches[1]
    $zip = Join-Path $TempDirectory 'cli-windows-x64.zip'
    Invoke-WebRequest -UseBasicParsing -Uri $asset.browser_download_url -OutFile $zip
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ine $expectedHash) {
        throw 'The downloaded Source 2 Viewer archive does not match the published digest.'
    }
    $cliDirectory = Join-Path $TempDirectory 'cli'
    Expand-Archive -LiteralPath $zip -DestinationPath $cliDirectory
    $binary = Get-ChildItem -LiteralPath $cliDirectory -File -Recurse |
        Where-Object Name -In 'Source2Viewer-CLI.exe','Decompiler.exe' | Select-Object -First 1
    if (!$binary) { throw 'The Source 2 Viewer CLI was not found in the release archive.' }
    return $binary.FullName
}
