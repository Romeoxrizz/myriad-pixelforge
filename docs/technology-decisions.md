# Open-source technology inventory

This is the inventory of the open-source tools named in the master prompt: which ones PIXELFORGE actually
uses, which ones it replaces with equivalent in-browser code, and which ones it does not use. The guiding
constraint is that PIXELFORGE is a static, client-only web app: anything that needs a native binary, a
server process or a GPU model server is out of scope for the build itself and is listed as an optional
external integration instead.

## 1. Adopted — shipping in the bundle

| Technology | Version | Licence | Role in PIXELFORGE | Where |
| --- | --- | --- | --- | --- |
| React | 19.3.1 | MIT | UI shell, panels, dialogs, command palette | `src/editor/*`, `src/landing/*` |
| TypeScript | 5.9.3 | Apache-2.0 | Strict typing across app and tests | whole repo |
| Vite | 8.4.4 | MIT | Dev server, production build | `vite.config.ts` |
| Vitest | 4.1.12 | MIT | Unit tests for pure logic | `src/**/*.test.ts` |
| Fabric.js | 7.4.0 | MIT | Canvas scene graph, object transforms, text editing, free drawing, image filter pipeline | `src/editor/engine.ts` |
| jsPDF | 4.2.1 | MIT | Multi-page PDF export of rendered pages | `engine.exportPdf` |
| lucide-react | 0.544.0 | ISC | Icon set | all UI files |
| qrcode-generator | 2.0.4 | MIT | QR module matrix for the Asset Studio QR generator (UTF-8 byte mode, levels L/M/Q/H) | `src/lib/asset-generators.ts` |
| jsbarcode | 3.12.3 | MIT | Barcode drawing (Code 128, EAN-13, EAN-8, UPC-A, Code 39, ITF-14) onto a canvas | `src/editor/AssetPanel.tsx` |
| gifenc | 1.0.3 | MIT | Animated GIF encoding (quantise first frame, shared palette, LZW frames) | `src/lib/gif.ts`, `engine.exportGif` |
| Openverse API (not bundled) | public REST API | WordPress Foundation service; images carry their own CC licences | Stock photo search in the Uploads panel | `src/lib/stock.ts`, `src/editor/StockPanel.tsx` |
| Google Fonts (not bundled) | CSS stylesheet | SIL OFL fonts / Apache for some families | Typography choices in the editor, loaded on demand | `index.html`, `src/lib/presets.ts` |

## 2. Named in the prompt, replaced by in-browser equivalents

| Prompt tool | What PIXELFORGE uses instead | Why | Fidelity / limits |
| --- | --- | --- | --- |
| GIMP | Fabric image filters + `src/lib/image-ops.ts` | GIMP is a desktop binary; the browser equivalent keeps PIXELFORGE install-free and local-first | Levels, gamma, temperature, sharpen, blur, grain, pixelate, auto-enhance and simple background removal cover common photo tasks. No layers-from-PSD, no curves dialog, no clone/heal brush |
| OpenCV | Pure TypeScript pixel loops on `ImageData` (`src/lib/image-ops.ts`) | Avoids a multi-MB WASM download for a handful of operations; pure functions are unit-testable in Node | Only the operations we implemented. No feature matching, contours, homography or inpainting |
| Konva | Not used; Fabric.js is the single canvas library | One scene graph avoids duplicated event and transform systems | — |
| Inkscape | SVG export from Fabric; no tracing or vector-node editing | Inkscape is a desktop vector editor | SVG export is real (text, shapes, images embedded); no path simplification or node editor |
| ImageMagick / Sharp | Canvas 2D encode/decode; batch export of all pages; colour-lab operations in TS | Native binaries cannot run in the browser; Sharp is the right choice for a future Node CLI, not for the client | No RAW, TIFF, CMYK or automatic format guessing beyond what `<img>` decodes |
| FFmpeg (FFmpeg.wasm) | Not used | ~25 MB WASM plus a Worker and a timeline UI; no video feature exists to feed it | Video studio not built |
| PDF.js | Not used yet (jsPDF only, for export) | There is no PDF import UI to justify bundling it | PDF export only; PDF editing not built |
| ComfyUI | Not used | Needs a running local/remote server with GPU; the static app cannot start it | AI Studio uses a user-supplied OpenAI-compatible chat endpoint instead |
| rembg / U²-Net | Border flood-fill background removal in `src/lib/image-ops.ts` | Learned matting needs ONNX Runtime plus 40–170 MB of weights | Works well on plain or gently varying backdrops; not a subject-aware cutout |
| Real-ESRGAN | Raster export at 2×/4× (browser resampling) | Super-resolution weights are large and need a native or WASM runtime | Upscaling is interpolation, not learned detail synthesis |
| Tesseract / tesseract.js | Not used | OCR is a separate document workflow with a multi-MB model download | Not built |

## 3. Deliberately not used

| Tool | Reason |
| --- | --- |
| Video encoders (FFmpeg.wasm) | ~25 MB WASM plus a timeline UI; no video feature exists. GIF export is shipped with the small `gifenc` encoder instead |
| `gif.js` | Uses Web Workers and is larger than needed; `gifenc` is a smaller synchronous encoder that is easy to unit-test in Node |
| `@resvg/resvg-js` (MPL-2.0) | Not a project dependency and never shipped. Used only at authoring time (installed in a cache outside the repo) to rasterise `docs/assets/*.svg` into the PNGs embedded in the README |
| Raw decoders (LibRaw-WASM) | Large, uneven quality, no workflow to justify it in v0.6 |
| Web fonts bundled locally | Google Fonts is loaded via `<link>`; offline use falls back to system fonts. Self-hosting the font files is a roadmap item for full offline support |
| Any private or reverse-engineered API of a commercial design product | Not used by policy. PIXELFORGE uses only documented public APIs (Openverse, user-chosen AI endpoints) |

## 4. Pure modules worth knowing (testable without a browser)

| Module | Responsibility | Tests |
| --- | --- | --- |
| `src/lib/image-ops.ts` | RGBA buffers: lab range clamping, luminance histogram, auto levels/enhance, border average, flood-fill background removal with feather, transparency share | `image-ops.test.ts` (13) |
| `src/lib/commands.ts` | Palette filtering and ranking | `commands.test.ts` (4) |
| `src/lib/stock.ts` | Openverse URL building, response parsing, licence labels, credit lines, image fetch | `stock.test.ts` (6) |
| `src/lib/layouts.ts` | Photo collage layout maths | `layouts.test.ts` (3) |
| `src/lib/project.ts` | IDs, project creation from blank/template, import normalisation, filename sanitising, formatting | `project.test.ts` (11) |
| `src/editor/ai.ts` | Provider presets, base URL normalisation, chat calls, JSON extraction, sanitising generated designs and palettes | `ai.test.ts` (12) |
| `src/lib/templates*.ts` | 30 template definitions | `templates.test.ts` (9) |
| `src/lib/template-gen.ts` | Seeded procedural templates: palettes, copy pools, display faces, four layouts per orientation, validity bounds | `template-gen.test.ts` (7) |
| `src/lib/gif.ts` | GIF frame validation, shared-palette encoding, delay clamping, centisecond rounding | `gif.test.ts` (7) |
| `src/lib/color-tools.ts` | Hex/RGB/HSL conversion, colour harmonies, seeded RNG and palettes, relative luminance, WCAG contrast and levels, readable ink | `color-tools.test.ts` (16) |
| `src/lib/asset-generators.ts` | QR matrix + SVG, barcode validation/settings, 12 seamless SVG pattern tiles, gradient stop normalisation, CSS and SVG gradients | `asset-generators.test.ts` (15) |

## 5. Why this shape

1. **Local-first is a hard constraint.** Every adopted runtime dependency runs inside the browser tab; the
   only network calls are the ones the user triggers (stock search, an AI provider they configured, fonts).
2. **No binaries in the client.** GIMP, Inkscape, ImageMagick, FFmpeg, OpenCV and the model servers are
   native/server tools. Wrapping them in WASM would multiply the bundle size for features most users of a
   design editor never touch; the roadmap proposes them as opt-in, lazily loaded adapters.
3. **Testable seams.** The pixel maths lives in pure modules, so the parts most likely to be wrong (levels,
   flood fill, lab bounds, palette sanitising) are covered by fast Node tests even without a browser.
4. **Easy to contribute.** React + TypeScript + Fabric + plain CSS; no state library, no CSS framework, no
   backend.
