# Deployment guide

PIXELFORGE is a static single-page app. The build produces `dist/` (one HTML file, JS/CSS assets, the
favicon and OG image). There is no server, database or environment variable to configure.

## 1. Build locally

```bash
npm ci
npm run typecheck
npm test
npm run build
npm run preview     # serves dist/ on http://localhost:4173 by default
```

`npm run build` runs `tsc -b` first, so a type error fails the build.

## 2. Hosting options

### Any static host (Netlify, Cloudflare Pages, GitHub Pages, nginx, S3 + CDN)

- Publish directory: `dist`
- Build command: `npm run build`
- Environment: Node 22.12+
- Routing: the app uses hash routes (`#/`, `#/editor`, `#/editor?template=<id>`). Only `/` and the static
  assets are requested from the server, so **no SPA rewrite rule is required**. If you add non-hash routes
  later, add a fallback to `/index.html`.
- Deploy at the domain root. `index.html` references `/favicon.svg`, `/og-image.svg` and `/assets/…`.

### Cloudflare Workers (static assets)

`wrangler.jsonc` sets `assets.directory` to `./dist`. After a build:

```bash
npx wrangler deploy
```

No Worker script is needed because there are no server routes. If you later add an API (for example a
server-side AI proxy to keep keys off the client), add a `main` entry and route `/api/*` to it.

### Sub-path hosting

If you must serve from `https://example.com/pixelforge/`, set `base: '/pixelforge/'` in `vite.config.ts`,
change the favicon/OG links in `index.html` to relative paths, and rebuild.

## 3. Post-deploy checklist

1. Open `/` — landing page renders, template gallery shows 30 designs.
2. Open `/#/editor` — editor loads with no console errors; the top bar shows the command palette button.
3. Create or place an image, open Photo Lab, run Auto enhance and Remove background, then undo both.
4. Export PNG for one page; add a second page and use "Export all pages".
5. `Ctrl/Cmd + K` → "export" → Enter opens the export dialog.
6. Uploads → Stock photos → search "coffee" returns cards with licence names (needs access to
   `api.openverse.org`).
7. Optional: AI Studio → enter a provider URL, model and key → request a critique. Without configuration
   it should show the "Add an API base URL and model first" message.

## 4. Recommended headers

```
Content-Security-Policy: default-src 'self'; img-src 'self' data: blob: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; script-src 'self'; worker-src 'self' blob:
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

Notes:

- `img-src https:` and `connect-src https:` are required for Openverse thumbnails/images and for any hosted
  AI endpoint. `http://localhost:*` lets users point AI Studio at a local Ollama server.
- `'unsafe-inline'` in `style-src` is required because Fabric.js and React set inline styles.
- Vite's dev server needs `'unsafe-inline'`/eval in `script-src`; the CSP above is for the production build.
- Fonts come from Google Fonts today. If you self-host them, remove the two Google Fonts origins.

## 5. Data and privacy

- Projects live in the visitor's browser (IndexedDB `myriad-pixelforge`, falling back to localStorage).
  Nothing is uploaded to your host.
- Clearing site data deletes the user's projects; the app offers project JSON export as a backup.
- Stock search calls `https://api.openverse.org` from the browser. AI Studio calls the endpoint the user
  typed in. Fonts are fetched from `fonts.googleapis.com` / `fonts.gstatic.com`.
- Add an analytics or error-reporting tool only with an explicit, documented privacy change.

## 6. Updating

1. Bump `version` in `package.json` and add a `CHANGELOG.md` entry.
2. Run `npm test` and `npm run build`.
3. Deploy `dist/`. Projects saved in a user's browser survive updates as long as the project schema
   (`MyriadProject`, version 1) remains backward-compatible; `normalizeImportedProject` handles older JSON.
