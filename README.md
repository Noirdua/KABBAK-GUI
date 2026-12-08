
# KABBAK

[![CI](https://github.com/Noirdua/KABBAK-GUI/actions/workflows/ci.yml/badge.svg)](https://github.com/Noirdua/KABBAK-GUI/actions/workflows/ci.yml)

A web-based esoteric correspondence app for tarot, astrology, calendars, symbols, and related systems.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-5FA04E?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Git](https://img.shields.io/badge/VCS-Git-F05032?logo=git&logoColor=white)](https://git-scm.com/)

## Features

- Correspondence explorer for multiple occult/esoteric systems.
- Tarot deck support served by the KABBAK API.
- Fast local static shell serving with `serve`.

## Quick Start

1. Install Node.js: https://nodejs.org/en/download
2. Start the API and confirm its base URL and API key.
3. Clone or download this repository.
4. Install dependencies.
5. Start the client.

```powershell
git clone <your-frontend-repo-url>
Set-Location .\KABBAK
npm install
npm run start
```

The app opens in your browser (typically at `http://127.0.0.1:8080`). `config.json` `apiBaseUrl` prefills the connection gate when the visitor has not chosen a server. Admins can set the same default in Admin → Server (Default connection URL); that value wins over `config.json` when set. Enter an API key in the connection gate (or Settings). The browser remembers a URL the visitor chose.

Create keys in the API Admin panel, or set them in the API `.env` (`KABBAK_API_KEY` / `KABBAK_API_KEYS`). For a keyless local server use `KABBAK_NO_AUTH=1`. Branding, theme, and other site defaults are edited in Admin / Settings. `config.json` is only the connection-URL fallback.

## NPM Scripts

| Command | Description |
| --- | --- |
| `npm run start` | Serve the static client locally and open `index.html`. |
| `npm run dev` | Alias of `npm run start`. |

## Connection and site defaults

The static client does not use `.env`. API keys and bind address live in the **API** `.env`. After you connect once, the GUI stores the API URL and key in the browser.

Site title, overlay, CORS, and other server options are in **Admin → Server**. Theme, location, deck, and menu layout are in **Settings**.

The connection gate is a browser-side health check of `<API URL>/api/v1/health`. A server-to-server client such as the bot can reach the API over an internal address while a browser cannot, so use the API's public origin (no `/api/v1` suffix) and make it HTTPS when the GUI is served over HTTPS. A private or loopback admin default (localhost, a Docker service name, or a LAN IP) is ignored when the browser reached the GUI through another host; the gate uses the API address that actually answered. If the locked default cannot be reached, the Server editor unlocks and shows the failure reason (mixed content, HTTP status, or unreachable host). Authenticated calls also need the GUI origin in **Allowed origins** (`KABBAK_ALLOWED_ORIGINS`); `/health`, `/branding`, and `/auth` are public and allow any origin.

## Content Security Policy

`index.html` ships a `<meta http-equiv="Content-Security-Policy">` tag. Scripts may only come from this origin or from `blob:` URLs (plugin entry scripts are loaded as blobs). There is no `'unsafe-inline'` or `'unsafe-eval'` for scripts; the three former inline boot scripts now live in `app/boot-early.js`, `app/boot-splash-label.js` and `app/boot-server-probe.js`. `object-src` is `'none'` and `base-uri` / `form-action` are `'self'`. Images, fonts, media, API calls (`connect-src`) and frames allow `http:` / `https:` because the API URL is chosen at runtime.

**Style gap:** `style-src` still includes `'unsafe-inline'`. The app and plugins use inline `style=""` attributes and `<style>` blocks throughout, so tightening this would break layouts. Closing the gap means moving those styles into stylesheets (or hashing/noncing them) in a later change.

**`frame-ancestors`:** a `<meta>` CSP cannot set `frame-ancestors`. If you serve the GUI behind nginx, Caddy or similar and do not want the app framed, add a response header such as `Content-Security-Policy: frame-ancestors 'self'` (or `X-Frame-Options: SAMEORIGIN`).

**Stellarium wrapper:** `app/stellarium-now-wrapper.html` is a separate page with its own inline script. The main document's CSP does not apply to it. Treat tightening that page as a follow-up.

After deploying, run `npm ci` in this repo so DOMPurify is installed, then hard-refresh the browser (or clear the site's service-worker cache) so the new `index.html`, boot scripts and policy take effect. Check the console for CSP errors.

