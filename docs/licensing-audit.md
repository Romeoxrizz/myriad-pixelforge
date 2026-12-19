# Licensing audit

## 1. Project licence

MYRIAD PIXELFORGE is released under the **MIT License** (see `LICENSE`). MIT is compatible with every
dependency bundled below (MIT, ISC, Apache-2.0). Apache-2.0 (TypeScript, a build-time tool) is not
distributed in the bundle, and even if it were, it is compatible with MIT for the combined work.

## 2. Runtime dependencies (shipped to the browser)

| Package | Installed | Licence | Obligations | Notes |
| --- | --- | --- | --- | --- |
| `react`, `react-dom` | 19.3.1 | MIT | Keep copyright + licence notice | — |
| `fabric` | 7.4.0 | MIT | Keep copyright + licence notice | Fabric.js also bundles `node-canvas` only for Node; the browser build ships without it |
| `jspdf` | 4.2.1 | MIT | Keep copyright + licence notice | Includes optional modules (e.g. `html2canvas`, `canvg`) under MIT; only the core is used |
| `lucide-react` | 0.544.0 | ISC | Keep copyright + licence notice | ISC is functionally equivalent to MIT |
| `@types/node` | 24.x | MIT | none at runtime | Types only; listed in `dependencies` but erased at build |
| `qrcode-generator` | 2.0.4 | MIT | Keep copyright + licence notice | No runtime dependencies; bundled in the main chunk |
| `jsbarcode` | 3.12.3 | MIT | Keep copyright + licence notice | No runtime dependencies; draws onto a 2D canvas |
| `gifenc` | 1.0.3 | MIT | Keep copyright + licence notice | No runtime dependencies; pure JS GIF encoder |

Transitive dependencies (from `package-lock.json`, non-dev entries — 107 packages with licence fields):

- **jsPDF** runtime deps: `@babel/runtime`, `fflate`, `fast-png` (MIT) and `pako` (MIT AND Zlib) — all permissive.
  Its optional modules also pull `html2canvas`, `dompurify` (MPL-2.0 OR Apache-2.0), `canvg`/`rgbcolor`
  (MIT OR SEE LICENSE IN FEEL-FREE.md), `stackblur-canvas` (MIT); only the core is bundled.
- **Fabric 7.4.0** declares `canvas@3.2.5` (MIT), a native Node add-on with its own build tree
  (`prebuild-install`, `node-abi`, `tar-fs`, `simple-get`, etc.). It is used only when Fabric runs in Node
  and is **not** part of the browser bundle.
- Licence spread across those entries: MIT (85), ISC (9), Apache-2.0 (3), BSD-2/3-Clause (4), MIT-0 (1),
  dual-licensed (MPL-2.0 OR Apache-2.0; MIT OR WTFPL; BSD-2-Clause OR MIT OR Apache-2.0; MIT AND Zlib) (4).
  **No GPL, AGPL or LGPL** anywhere in the runtime tree.

Regenerate the list with `npm ls --omit=dev --all` or `npx license-checker --production`.

**Action / status:** the production bundle currently does not emit third-party licence banners. Before a
public release, add a `THIRD_PARTY_NOTICES.md` generated from the lockfile (see roadmap, phase 1) or a
licence-banner plugin. This is a documentation obligation, not a legal blocker to using the code privately.

## 3. Development dependencies (not shipped)

| Package | Installed | Licence |
| --- | --- | --- |
| `typescript` | 5.9.3 | Apache-2.0 |
| `vite` | 8.4.4 | MIT |
| `@vitejs/plugin-react` | 6.3.1 | MIT |
| `vitest` | 4.1.12 | MIT |
| `@types/react`, `@types/react-dom` | 19.x | MIT |

Authoring-only tooling (not in `package.json`, never shipped): `@resvg/resvg-js` 2.6.2 (MPL-2.0) rasterises the
SVG artwork in `docs/assets/` to PNG for the README. It is optional — `npm run art` writes SVGs without it.

## 4. External services and content (not bundled)

| Source | What is used | Licence / terms | User-facing disclosure |
| --- | --- | --- | --- |
| Openverse API (`api.openverse.org`) | Image search results, metadata, thumbnails and full files | Openverse itself is open source (WordPress Foundation). **Each image keeps its own licence** (CC0, CC BY, CC BY-SA, CC BY-NC, etc.). PIXELFORGE defaults the filter to "commercial use + modification allowed", shows the licence name on every card and puts a credit line (`title — creator (licence)`) next to the placed image. | The Stock panel says results come from Openverse and that the licence is shown per image; the credit line is shown after placing. Users are responsible for checking the licence for their use. |
| Google Fonts | Stylesheet and font files for the editor's 8 families | Fonts are under SIL OFL 1.1 (or Apache 2.0 for some). CSS is loaded from `fonts.googleapis.com`. | Font names are shown in the picker. For full offline use, self-host the font files (roadmap). |
| User-configured AI endpoint | Chat completions for concept drafting, palette suggestions and critique | Governed by the provider the user chooses (OpenAI, OpenRouter, Groq, Ollama, custom) | AI Studio states that requests go to the endpoint the user enters, with the user's own key, and that the key is kept in memory only. |

No private API of any commercial design product is called, scraped or reverse-engineered.

## 5. Assets in the repository

| Asset | Origin | Licence |
| --- | --- | --- |
| `public/favicon.svg`, `public/og-image.svg` | Original artwork created for this project (text + rectangles) | MIT, same as the project |
| Template definitions (`src/lib/templates*.ts`) and previews (`src/components/TemplateArt.tsx`) | Original, authored for this project as code | MIT |
| `src/landing/Landing.tsx` preview mocks | Original CSS/SVG art, no stock photos | MIT |
| `index.html` Open Graph URL `https://myriad-pixelforge.example/` | Placeholder domain | Replace with the real deployment URL before publishing social cards |
| `docs/assets/banner.*`, `templates.*`, `asset-studio.*` | Generated by `scripts/make-readme-art.mjs` from the project's own template data, `<TemplateArt>` component and generators | MIT, same as the project |

## 6. Summary

- **No copyleft (GPL/AGPL/LGPL) code** is bundled or linked in the current dependency set. GIMP, Inkscape,
  ImageMagick and FFmpeg (GPL/LGPL tools named in the master prompt) are **not** bundled, so their licences
  do not attach to PIXELFORGE.
- **Commercial use:** permitted by MIT for the project code; stock images and AI providers have their own
  terms shown per item.
- **Outstanding items:** third-party notices file, self-hosted fonts for offline use, real canonical URL.
- **0.6.0 additions** (`qrcode-generator`, `jsbarcode`, `gifenc`) are all MIT with no runtime dependencies, so
  the "no copyleft in the bundle" conclusion is unchanged.
