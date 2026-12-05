[CmdletBinding()]
param(
    [string] $VpkPath,
    [string] $DecompilerPath
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

. (Join-Path $PSScriptRoot 'dota-source.ps1')

$archive = if ($VpkPath) { (Resolve-Path -LiteralPath $VpkPath).Path } else { Find-DotaArchive }
Write-Host "Dota 2 archive: $archive"
$public = Join-Path (Split-Path -Parent $PSScriptRoot) 'public/dota-assets'
$assets = [ordered]@{
    'attributes/strength.png'     = 'panorama/images/primary_attribute_icons/primary_attribute_icon_strength_psd'
    'attributes/agility.png'      = 'panorama/images/primary_attribute_icons/primary_attribute_icon_agility_psd'
    'attributes/intelligence.png' = 'panorama/images/primary_attribute_icons/primary_attribute_icon_intelligence_psd'
    'attributes/universal.png'    = 'panorama/images/primary_attribute_icons/primary_attribute_icon_all_psd'
    'slots/pet.png'               = 'panorama/images/econ/pets/almond_the_frondillo/almond_the_frondillo_png'
    'slots/juggernaut-taunt.png'  = 'panorama/images/econ/taunts/dota_item_taunt_sharp_blade_png'
    'slots/emblem.png'            = 'panorama/images/econ/tools/ti11_emblem_png'
    'slots/courier.png'           = 'panorama/images/icon_courier_psd'
    'slots/ward.png'              = 'panorama/images/icon_ward_psd'
}
$heroDirectory = 'panorama/images/heroes/icons'
$tempParent = (Resolve-Path -LiteralPath ([IO.Path]::GetTempPath())).Path
$tempName = 'DotaForgeIcons-' + [guid]::NewGuid().ToString('N')
$temp = Join-Path $tempParent $tempName
New-Item -ItemType Directory -Path $temp | Out-Null

try {
    $cli = if ($DecompilerPath) { (Resolve-Path -LiteralPath $DecompilerPath).Path } else { Get-Decompiler $temp }
    $export = Join-Path $temp 'export'
    $filters = @($assets.Values | ForEach-Object { "$_.vtex_c" }) + "$heroDirectory/npc_dota_hero_"
    & $cli -i $archive -o $export -f ($filters -join ',') -e vtex_c --vpk_decompile | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Source 2 Viewer exited with code $LASTEXITCODE." }

    $files = foreach ($entry in $assets.GetEnumerator()) {
        $source = Join-Path $export ($entry.Value + '.png')
        if (!(Test-Path -LiteralPath $source -PathType Leaf)) { throw "Missing export: $($entry.Value)" }
        @{ Source = $source; Target = Join-Path $public $entry.Key }
    }
    $portraits = @(Get-ChildItem -LiteralPath (Join-Path $export $heroDirectory) -File -Filter 'npc_dota_hero_*_png.png')
    if (!$portraits.Count) { throw 'No hero portraits were exported.' }
    $files += foreach ($portrait in $portraits) {
        $id = $portrait.BaseName -replace '^npc_dota_hero_|_png$', ''
        @{ Source = $portrait.FullName; Target = Join-Path $public "heroes/$id.png" }
    }
    foreach ($file in $files) {
        New-Item -ItemType Directory -Path (Split-Path -Parent $file.Target) -Force | Out-Null
        Copy-Item -LiteralPath $file.Source -Destination $file.Target -Force
    }
    Write-Host "Imported $($files.Count) PNG textures into $public"
} finally {
    $resolvedTemp = (Resolve-Path -LiteralPath $temp).Path
    if ((Split-Path -Parent $resolvedTemp) -eq $tempParent -and (Split-Path -Leaf $resolvedTemp) -eq $tempName) {
        Remove-Item -LiteralPath $resolvedTemp -Recurse -Force
    }
}
