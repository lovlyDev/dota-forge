# Dota Forge

[Live site](http://dota.lovlydev.ru/) · [Русская версия](README.ru.md) · [Report an issue](https://github.com/lovlyDev/dota-forge/issues)

Dota Forge is a browser-based 3D loadout editor for Dota 2. Try on cosmetic items, compare styles and sets, and share the finished outfit with a link.

## What you can do

- Browse heroes by attribute and revisit favorites or recently viewed heroes.
- Preview items on the model, equip individual pieces or complete sets, and switch between item styles.
- Rotate and zoom the hero, play animations, and change the backdrop or upload your own.
- Save builds and collect items in your browser. A share link carries the loadout to another browser.
- Compare asking prices for the current loadout across LIS-SKINS, Market Dota 2 and Waxpeer.

## Run locally

Use Node.js 22.12 or later and a browser with WebGL 2. The catalog, models, animations, and effects load from the dota-loadout CDN, so the editor needs an internet connection with the default configuration.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. To use a compatible asset mirror, set `VITE_LOADOUT_ASSETS` before starting Vite or building the site.

The Prices tab calls the local `/api/prices` route during development and preview. It fetches marketplace prices and exchange rates on demand. To run it as a separate server, use `npm run prices:api` (defaults to `127.0.0.1:8787`). A static deployment can target a hosted API by setting `VITE_MARKET_API_URL` to the full `/api/prices` URL before building.

## Build and test

```sh
npm run typecheck
npm run build
npm run preview
```

`npm run check:ui` builds the app and runs a browser smoke test with installed Chrome. Set `FORGE_FIREFOX` to a Playwright Firefox executable to test Firefox as well. If you want screenshots, set `FORGE_SCREENSHOT_DIR` to an output directory of your choice.

GitHub Actions checks pull requests and publishes updates from `main` to GitHub Pages. [Workflow runs](https://github.com/lovlyDev/dota-forge/actions/workflows/deploy.yml)

## License and credits

Dota Forge is developed by [lovlyDev](https://lovlydev.ru/). The original project code is licensed under the [MIT License](LICENSE).

The vendored [dota-loadout viewer](vendor/dota-loadout/UPSTREAM.md) and other dependencies retain their respective licenses. Dota 2 game assets and trademarks belong to their respective owners and are outside the scope of the project license. [Third-party notices](public/THIRD-PARTY-NOTICES.txt)
