# Third Eye by EIMCTA

GitHub Pages frontend for the Third Eye program-tracking dashboard.

## Live application

https://isoeimctaconsult003-art.github.io/program-tracker/

## Active frontend files

- `index.html` — dashboard interface and frontend logic.
- `ui.css`, `reference-ux.css`, `login-theme.css` — dashboard and sign-in styles.
- `redesign.js` — navigation layer.
- `nepali-patro-js.umd.js` — Nepali calendar.
- `login-campus.svg` — sign-in picture (replace with your own photo if you like).
- `suite.js`, `suite.css` — daily report, approvals, management dashboard, scorecards, school profile, reports, audit and security.
- `focus.js` — the "What needs you now" panel and the search box. It only reads records and opens existing pages.
- `styles.css`, `redesign.css` — older stylesheets. No page loads them; kept for reference.
- `sw.js` — service worker and app-shell cache.
- `manifest.json` — installable web app metadata.
- `icon.svg` and `logo.jpg` — application branding.
- `404.html` — GitHub Pages not-found page.

## Backend

The dashboard communicates with a Google Apps Script web-app deployment. The deployment URL is configured in `index.html`. Backend code and Google Sheet data are managed separately in Google Apps Script and Google Sheets.

## Deployment notes

When you change a CSS or JS file, raise its `?v=` number in both `index.html` and `sw.js`, and raise `CACHE_NAME` in `sw.js`. If the numbers differ, browsers can show an old style with a new page.

GitHub Pages serves the repository root. Keep the active frontend files above in the root directory. Test sign-in and core workflows after changing either the frontend or backend.

Do not commit passwords, session tokens, private credentials, or service-account keys to this repository.
