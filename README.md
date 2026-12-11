# ChaskiX — Arequipa WebAR

Mobile-first WebAR prototype for discovering Arequipa's heritage and gastronomy. The app is built with Vite and vanilla JavaScript, and includes a QR scanner, interactive 3D/AR item pages, editorial experience pages, route maps, progress views, and high-DPI mockup capture.

**Live demo:** https://aler-hp.github.io/FEBT_tourism_app/

**Repository:** https://github.com/aler-hp/FEBT_tourism_app

![ChaskiX Home](mockups/02-home.png)

## Local development

```bash
npm install
npm run dev
```

The dev server runs at `http://localhost:5173`.

## Production build

```bash
npm run build
npm run preview
```

The build is written to `dist/`.

## Mockups

```bash
npm run mockups
```

This starts Vite, launches Playwright Chromium, and writes the six mobile mockups to `mockups/`.

On a new machine, install Chromium for Playwright once:

```bash
node node_modules/playwright/cli.js install chromium
```

## Deploy to GitHub Pages

The workflow at `.github/workflows/deploy-pages.yml` builds the app and deploys `dist/` whenever `main` is pushed.

- Vite uses `base: "./"`, so assets, images, and 3D models resolve correctly under any GitHub Pages path.
- Images and the GLB model use document-relative paths in `src/data/*.json`.
- `actions/configure-pages` is configured to enable Pages if necessary.

One-time repository setup:

```bash
git remote add origin https://github.com/aler-hp/FEBT_tourism_app.git
git push -u origin main
```

Then confirm **Settings → Pages → Build and deployment → Source** is set to **GitHub Actions**.

## Project structure

```text
src/
  main.js                 app wiring and display state
  login.js                mock localStorage auth
  home.js                 Home carousel, progress list, search, profile
  experience-detail.js    Display 5 experience overview and itinerary
  experience-map.js       Display 6 static route map and current-stop card
  scanner.js              html5-qrcode wrapper
  ui.js                   full-screen item page, 3D/AR viewer, audio player, notices
  last-accessed.js        last opened item persistence
  data/                   experience and item metadata
  style.css               display styles
  theme.css               Snow / Carbon / Ruby / Taupe / Hunter Green tokens
scripts/
  capture-mockups.mjs     Playwright mockup capture
public/images/            local experience and item photos
public/models/            local GLB models for the 3D/AR viewer
mockups/                  generated high-DPI PNGs
```

## Notes

- Authentication is mocked in `localStorage`; no credentials are sent anywhere.
- QR scanning requires camera permission and a secure context (`localhost` or HTTPS).
- The scanned Rocoto Relleno page uses a full-screen layout with a top-left back arrow.
- Rocoto Relleno includes an interactive GLB viewer with WebXR, Android Scene Viewer, and iOS Quick Look AR modes. Quick Look additionally requires a matching USDZ `ios-src` file on iOS devices.
- The Sabores route map uses a static OpenStreetMap capture stored locally in `public/images/experiences/`; no live map tiles are loaded in the app.
