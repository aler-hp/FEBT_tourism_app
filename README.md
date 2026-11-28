# ChaskiX — Arequipa WebAR

Mobile-first WebAR prototype for discovering Arequipa's heritage and gastronomy. The app is built with Vite and vanilla JavaScript, and includes a QR scanner, editorial experience pages, progress views, and high-DPI mockup capture.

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

- For project pages (`https://<user>.github.io/<repo>/`), the workflow automatically sets `VITE_BASE_PATH` to `/<repo>/`.
- For user/org pages (`https://<user>.github.io/`), it uses `/`.
- Images in `src/data/*.json` use document-relative paths so they work under the Pages base path.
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
  scanner.js              html5-qrcode wrapper
  ui.js                   full-screen item page, audio player, notices
  last-accessed.js        last opened item persistence
  data/                   experience and item metadata
  style.css               display styles
  theme.css               Snow / Carbon / Ruby / Taupe / Hunter Green tokens
scripts/
  capture-mockups.mjs     Playwright mockup capture
public/images/            local experience and item photos
mockups/                  generated high-DPI PNGs
```

## Notes

- Authentication is mocked in `localStorage`; no credentials are sent anywhere.
- QR scanning requires camera permission and a secure context (`localhost` or HTTPS).
- The scanned Rocoto Relleno page currently uses a full-screen layout with a top-left back arrow.
