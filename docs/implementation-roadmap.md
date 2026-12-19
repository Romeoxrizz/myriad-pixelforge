# Implementation roadmap

What was delivered in this pass is listed in `docs/feature-matrix.md`. This roadmap covers what is **not**
built yet and the order that keeps each step shippable on its own. Nothing below is promised as done; each
phase ends with a usable feature, tests and an honest limitation note.

## Done in 0.6.0

- **Asset Studio** tab: QR codes, barcodes (Code 128 · EAN-13 · EAN-8 · UPC-A · Code 39 · ITF-14),
  colour harmonies and seeded palettes, linear/radial gradients, 12 seamless SVG patterns — all offline,
  with "Add to design" and downloads.
- **Animated GIF export**: pages play as frames (0.2–2 s each, long edge 720 px, looping, shared palette).
- **Generated templates**: seeded procedural batches across all 14 categories in the Templates panel.
- Pure modules `gif.ts`, `color-tools.ts`, `asset-generators.ts`, `template-gen.ts` with 45 new tests.
- README rewritten with generated artwork (`npm run art`), repo packaging and a downloadable ZIP.

## Done in 0.5.0


- Photo Lab: Midtones (gamma), Temperature, Sharpen; 10 one-tap looks.
- Smart tools: local Auto enhance and border flood-fill Remove background, both undoable.
- Batch export of every page as PNG/JPEG/WebP.
- Command palette (`Ctrl/Cmd + K`) covering tools, panels, inspector tabs, view, edit and file actions.
- Unit tests for lab clamping, auto levels, background removal, command ranking; audit, technology,
  licensing and testing docs.

## Phase 1 — Polish and release hygiene (1–2 days)

| Item | Why | Size |
| --- | --- | --- |
| Generate `THIRD_PARTY_NOTICES.md` from the lockfile | MIT/ISC notice obligation | S |
| Self-host the 8 font families (woff2 subset) | Full offline editing, no Google Fonts request | S–M |
| Real canonical/OG URL in `index.html` | Social previews currently use an `.example` placeholder | S |
| Manual browser checklist from `docs/testing-report.md` | Closes the "browser-unverified" items | S |
| Web Worker for pixel jobs | Large photos no longer block the main thread | M |

## Phase 2 — Vector and document in/out (1 week; GIF export already shipped in 0.6.0)

| Item | Why | Approach | Size |
| --- | --- | --- | --- |
| SVG vector import | Designers need to place logos and icons as vectors | Sanitise with DOMPurify, load with `fabric.loadSVGFromString`, insert as a group, keep text as text where possible | M |
| Multi-page PDF export polish + PDF import | "PDF studio" starts with reading a PDF | PDF.js (Apache-2.0), lazily imported; each page becomes a background image layer in a new project page | M |
| Image sequence / flipbook export | Bridges pages and video | Reuse page snapshots → ZIP (fflate) of frames or GIF | S |

## Phase 3 — Optional AI adapters, user-supplied (1–2 weeks)

All adapters are off by default, lazily loaded, and require the user to supply a URL or model file.

| Item | Approach | Note |
| --- | --- | --- |
| ComfyUI image generation / img2img | Call a user-run ComfyUI `/prompt` + `/history` via a configurable base URL | Clearly labelled "requires local or remote ComfyUI"; failures explain the connection |
| Neural background removal | ONNX Runtime Web + `u2netp` (~4.7 MB) or `isnet` (~44 MB), loaded from a user-chosen URL, cached in Cache Storage | Keep the flood-fill tool as the zero-download default |
| Real-ESRGAN upscaling | ONNX Runtime Web with a `realesrgan-x4plus` model or an external endpoint | Warn about download size and CPU time |
| OCR text extraction | `tesseract.js` (Apache-2.0) with `eng` traineddata fetched on first use | "Recognise text" in Uploads copies text to clipboard / inserts as text layer |

## Phase 4 — Video studio (2–3 weeks, separate surface)

| Item | Approach |
| --- | --- |
| Timeline route `#/video` | Clips are page snapshots or uploaded video, with duration, in/out points, per-clip pan/zoom |
| Preview | Canvas 2D + `requestAnimationFrame`; WebCodecs where supported |
| Export | WebM via `MediaRecorder` (no dependencies); MP4 via FFmpeg.wasm in a Worker as an opt-in download |
| Captions | Burned-in SRT text layers using the existing text engine |

This is deliberately last: it is a different product surface and should not block editor improvements.

## Phase 5 — Power-user automation (1 week)

| Item | Approach |
| --- | --- |
| Recipe runner (batch) | Named JSON recipes: resize, crop, watermark text, filter look, export format → applied to many uploads inside the browser |
| CLI companion (separate package) | `pixelforge-cli` in Node using `sharp` (Apache-2.0) to apply the same pure operations (`src/lib/image-ops.ts` logic) to files, and to convert CMYK TIFF/PDF |
| Cloud sync (opt-in) | Encrypted project JSON in the user's own storage provider; never on by default |

## Explicit non-goals

- No scraping, proxying or re-hosting of paid features or private APIs from commercial design products.
- No bundled API keys, no hidden telemetry, no account requirement.
- No claim that a feature works on a platform we have not tested.

## How to pick up a phase

1. Keep the pure maths in `src/lib/*.ts` and add tests first (Node-testable).
2. Keep browser-only calls (canvas, Fabric, Workers, dynamic imports) in `src/editor/` or a dedicated
   `src/lib/<feature>-browser.ts`.
3. Add the feature's button only when it calls a real implementation; otherwise leave it out.
4. Update `docs/feature-matrix.md` and `CHANGELOG.md` in the same change.
