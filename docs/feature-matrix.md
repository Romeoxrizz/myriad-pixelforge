# Feature audit — what PIXELFORGE does today

This document is the honest audit of MYRIAD PIXELFORGE against its own feature list and against the
"unlock the full creative feature set" master prompt. It separates what is **implemented**, what is
**implemented but not verified in a real browser**, and what is **not built**.

Status labels:

- **Done** — code exists and is covered by a unit test, the production build, or an HTTP check of the dev server.
- **Built, browser-unverified** — code compiles and the pure logic is tested, but the visible result depends on a
  real browser canvas/Fabric.js path that has not been exercised by an automated browser in this workspace
  (no browser is installed here). Check these by hand with the checklist in `docs/testing-report.md`.
- **Not built** — no code. The reason and the smallest useful next step are listed.

Last verified: 2026-12-19 · 103 unit tests passing in 11 files · `tsc -b` clean · `vite build` succeeds.
README artwork is regenerated from the real template library and generators with `npm run art`.

## 1. Editor core (done)

| Area | What you get | Status |
| --- | --- | --- |
| Canvas engine | Fabric.js 7.4 canvas owned by `EditorEngine`; React only renders panels | Done |
| Tools | Select/move, hand, rectangle, ellipse, line, brush | Done |
| Shapes | Rectangle, ellipse, line, pill, triangle, diamond, star, burst, arrow | Done |
| Text | 8 font families, 12 text presets, size presets, alignment, spacing, line height, styles, shadow/glow | Done |
| Brush | Free drawing with colour and width | Built, browser-unverified |
| Selection | Multi-select, group/ungroup, align to artboard, distribute, flip, nudge, reorder, lock/hide, duplicate, copy/cut/paste | Done |
| Layers | Layer list with reorder, rename, visibility, lock, delete | Done |
| Artboard | Resize, background colour, grid, snapping to grid and objects, rulers, pan/zoom/fit/100%/centre | Done |
| Pages | Multi-page projects: add, rename, reorder, duplicate, delete, switch; page strip below the stage | Done |
| History | Per-page undo/redo stacks (max 60 steps) | Done |
| Persistence | Autosave to IndexedDB with a localStorage fallback; project list, open, duplicate, delete | Done |
| Import / export | PNG, JPEG, WebP, SVG, PDF, project JSON import/export; clipboard image upload; drag-and-drop files | Done |
| Context menu | Right-click on the canvas: cut/copy/paste/duplicate/delete/arrange | Done |
| Shortcuts | Full list in the `?` modal (tools, edit, arrange, view) | Done |
| Command palette | `Ctrl/Cmd + K` or the search button in the top bar. Searches every tool, panel, inspector tab, zoom, edit and file action with ranked prefix matching. Arrow keys, Enter, Escape. | Done (matching tested; overlay not browser-verified) |

## 2. Templates, stock, brand, backgrounds (done)

| Area | What you get | Status |
| --- | --- | --- |
| Templates | 30 original templates across 14 categories (poster, flyer, Instagram post/story, YouTube thumbnail/banner, logo, business card, presentation, document, advertisement, product graphic, social graphic, website banner), 2 per category | Done |
| Template previews | Original SVG art (`TemplateArt.tsx`), no external images | Done |
| Generated templates | Seeded procedural generator (`src/lib/template-gen.ts`): 12 palettes × 5 display faces × 16 headlines × copy pools × 4 layouts per format, across all 14 categories at their proper sizes. "Generate fresh designs" at the top of the Templates panel — pick format, batch (6/12/24) and seed, shuffle for a new batch, click to open as a fresh editable project. Same seed always rebuilds the same batch. | Done (determinism, bounds and variety tested in Node; click-through browser-unverified) |
| Elements | Shape and collage libraries; 8 photo collage layouts (`COLLAGE_LAYOUTS`) with frame fills that keep their rounded clip | Done |
| Backgrounds | Solid colours, gradients, repeating patterns; grouped tabs | Done |
| Brand kit | Name, colour palette, heading/body fonts; saved in localStorage; applied to text, shapes and AI-generated concepts | Done |
| Stock photos | Openverse search (public API), licence filter (commercial / modification), suggestions, pagination, credit line with licence link | Done (sanitising and URL building tested; network path verified with `curl` during development) |
| Uploads | PNG/JPEG/WebP (and other browser-decodable images) into the uploads library or straight onto the canvas as a layer or a collage frame | Done |

## 3. Photo Lab (done)

| Feature | Notes | Status |
| --- | --- | --- |
| Exposure, brightness, contrast, saturation, hue | Fabric image filters | Done |
| Midtones (gamma) | `filters.Gamma`, 0.20–2.20, neutral 1.00 | Done (clamp tested; filter output browser-unverified) |
| Temperature | Cool blue / warm amber tint via `filters.BlendColor` (−100…+100) | Done (clamp tested; filter output browser-unverified) |
| Sharpen | 3×3 sharpening kernel via `filters.Convolute` | Done (clamp tested; filter output browser-unverified) |
| Soften, film grain, pixelate | Fabric blur, noise, pixelate filters | Done |
| One-tap looks | 10 presets (Original + 9 looks), including the new "Arctic" and a warmer "Golden hour" | Done |
| Auto enhance | Histogram stretch of luminance levels with muted-colour lift, in pure `src/lib/image-ops.ts`; toast reports the stretch; undo restores the original | Done (algorithm + edge cases tested in Node) |
| Remove background | Border flood-fill from the average border colour, tolerance 0–100, feather 0–6 px, safety skip if >98.5% would be erased; undoable | Done (algorithm tested in Node; canvas job browser-unverified) |
| Crop | Non-destructive crop-and-trim dialog | Built, browser-unverified |
| Edge trim | Trim equal amounts from each edge without resampling | Built, browser-unverified |
| Pixel jobs on huge photos | Working size capped at 4096 px longest edge; the result is scaled back to the layer's on-canvas size | Built, browser-unverified |
| Tainted images | Cross-origin images that block `getImageData` raise a clear, plain-language error | Done (message path in engine) |

## 4. Exports and batch (done, with one browser-unverified item)

| Feature | Notes | Status |
| --- | --- | --- |
| PNG / JPEG / WebP | Scale 0.5×–4×, JPEG/WebP quality slider | Done |
| SVG | Vector export of the current page | Done |
| Multi-page PDF | jsPDF; pages rendered in order; scale 1×–3× | Done |
| Project JSON | Full project, re-importable; `normalizeImportedProject` validates and sanitises untrusted files | Done (normaliser tested) |
| Batch: all pages as files | Export dialog checkbox "Export all N pages" for raster formats. Each page is rendered, downloaded as `<name>-pNN-<page>.<ext>`, then the previously open page is restored | Built, browser-unverified |
| Animated GIF | Export → GIF: every page becomes one frame, played in order on a loop. 0.2–2 s per frame, long edge capped at 720 px, shared palette built from the first frame (`gifenc`). A one-page project exports a still GIF. | Done (encoder wrapper and validation tested in Node; frame capture browser-unverified) |

## 5. Asset Studio — generators (done)

A dedicated **Assets** tab in the left rail (and the `AssetPanel.tsx` component) with five generators that
run entirely offline. Outputs are SVG or canvas PNG; "Add to design" places them on the artboard as a
normal image layer (and fills a selected collage frame, like any upload).

| Generator | What you get | Status |
| --- | --- | --- |
| QR codes | Any text or link (UTF-8, up to 1,500 bytes) → crisp single-path SVG. Error recovery L/M/Q/H, quiet zone 0–8 modules, 2–24 px per module, custom colours. Add to design or download SVG. | Done (matrix, sizing, UTF-8 and error cases tested in Node; placement browser-unverified) |
| Barcodes | Code 128, EAN-13, EAN-8, UPC-A, Code 39 and ITF-14 via `jsbarcode`, with digit-count validation, bar height, value label toggle and colours. Add to design or download PNG. | Done (validation/settings tested in Node; canvas rendering browser-unverified) |
| Palettes | Colour harmonies from a base colour (analogous, complementary, triadic, split complement, tetradic, monochrome) or seeded "Surprise me" palettes. Click to copy hex, WCAG contrast readout, save to the brand kit, or set as a gradient background. | Done (harmony, contrast, WCAG level and seeded palette tested in Node) |
| Gradients | Linear (angle 0–360°) or radial, 2–6 colour stops with positions, live preview. Linear gradients can be set straight as the artboard background; both kinds can be added to the canvas or downloaded as 1200 × 800 SVG. | Done (CSS shape, stop normalisation and SVG bounds tested in Node; radial backgrounds are offered as an image, not as a CSS background) |
| Patterns | 12 seamless SVG tiles (dots, stripes, diagonal, grid, checks, rings, waves, crosses, triangles, zigzag, scales, confetti) with pattern/background colours and tile scale 0.5–3×. Add to design or download a 960 px tile sheet. | Done (all 12 tiles, sanitising, scale and determinism tested in Node) |

## 6. AI Studio — bring your own model (done, user-supplied key)

| Feature | Notes | Status |
| --- | --- | --- |
| Providers | Any OpenAI-compatible chat endpoint: OpenAI, OpenRouter, Groq, local Ollama (no key), or custom base URL | Done (URL normalisation and routing tested) |
| Draft a design concept | Prompt + style + purpose → JSON → sanitised to safe shapes, text and brand colours → insert into the page | Done (sanitising tested) |
| Suggest a palette | Brief → named colours → apply to Brand kit | Done (sanitising tested) |
| Critique current design | Sends a text summary of layers, positions, fonts and colours; returns written feedback | Done |
| Key handling | Key lives only in React state for the session; never written to storage or the project file | Done |

No key is bundled, no request is made until the user configures a provider, and nothing leaves the browser
except the call to the endpoint the user chose.

## 7. Master-prompt items that are NOT built

These were requested in the master prompt and are deliberately not claimed. None of them is faked with a
disabled button; the app simply does not show them.

| Requested | Status | Why not built here | Smallest honest next step |
| --- | --- | --- | --- |
| Video studio (timeline, clips, transitions, MP4/WebM export) | Not built | Browser video editing with FFmpeg.wasm is a multi-megabyte WASM download and a separate product surface; a half-working timeline would be worse than none | Standalone `#/video` route with WebCodecs capture of canvas animations; or FFmpeg.wasm in a Worker for MP4 |
| AI image generation / inpainting / outpainting | Not built | Needs an image model. Text-to-design through a user-supplied chat endpoint is available; raster generation or local diffusion (ComfyUI) needs a GPU server or WASM runtime that does not fit this static build | Optional adapter to a user-run ComfyUI (`/prompt` API) at a localhost URL, clearly labelled "requires local ComfyUI" |
| AI background removal (rembg / U²-Net) | Not built as a model | The offline border flood-fill is implemented and works for plain backdrops. A learned matting model is 40–170 MB and needs ONNX Runtime Web or a server | Optional ONNX `u2netp` loaded on demand from a user-chosen URL |
| AI upscaling (Real-ESRGAN) | Not built | Same reason: model weights + inference runtime. Lanczos-style scaling is achieved with 2×/4× raster export | Optional server-side or ONNX adapter; document "requires external service" |
| OCR / text extraction (Tesseract) | Not built | `tesseract.js` is ~2–4 MB plus language data; only useful with a document workflow | Lazy-load `tesseract.js` from a "Recognise text" button in Uploads |
| RAW photo import (CR2/NEF/ARW/DNG) | Not built | Browser decoders (LibRaw-WASM) are large and only partly reliable | Lazy LibRaw-WASM import for DNG/CR2 with a clear fallback message |
| PDF studio (import PDF, edit pages, merge/split/annotate) | Not built | Only PDF export of the canvas is implemented. PDF editing is a document editor, not an image editor | Import PDF pages as background images via PDF.js, then treat them as pages |
| SVG vector import and vector editing | Not built | Fabric can load SVG, but imported SVG needs sanitising and font resolution; no UI exists yet | "Place SVG" upload with DOMPurify sanitising, loaded through `fabric.loadSVGFromString` |
| Batch automation (watch folders, recipes, CLI) | Not built (local batch export only) | A static browser app cannot watch folders. The batch export of all pages is real; a scripted recipe runner would be a separate tool | Node CLI using `sharp` on exported page files |
| Native integrations with GIMP, Inkscape, ImageMagick, Sharp, OpenCV, FFmpeg | Not built, by design | These are desktop/server programs. A static client-side PWA cannot call them. The browser-side equivalents (Fabric filters, pure-TS pixel ops, Canvas 2D) are used instead | Optional "Open in GIMP/Inkscape" hand-off via exported PNG/SVG files; server adapters belong in a separate backend |
| 3D / AR / print bleed & CMYK export | Not built | Needs a print colour pipeline | CMYK TIFF/PDF-X via a server-side Ghostscript/ImageMagick step |
| Cloud sync / accounts / team collaboration | Not built, by design | PIXELFORGE is local-first; adding accounts would change its privacy promise | Optional encrypted folder/file sync of the exported project JSON |
| Masks, adjustment layers, curves and levels | Not built | Needs a non-destructive layer/compositor model; the current history is destructive pixel jobs plus Fabric filters | Start with a gradient mask on a single image layer, stored as extra props |
| Vector Studio (Bézier pen, node editing, boolean path operations) | Not built | Fabric.js shapes are not a path-editing model; would need a dedicated vector engine on top | SVG import (sanitised) plus node editing on `fabric.Path` |
| Video Studio (timeline, MP4/WebM) and Motion Studio (keyframes, Lottie) | Not built | Needs a media pipeline and FFmpeg.wasm sized downloads; out of scope for a static bundle | WebCodecs export of the existing page frames (GIF pipeline already captures them) |
| Audio Studio | Not built | Needs Web Audio editing UI and waveform storage; nothing in the editor model covers audio yet | Trim/fade tool on a single uploaded clip |
| PDF Studio (import, page edit, merge/split) | Not built | Only PDF export exists; PDF editing is a separate document editor | PDF.js page import as background images |
| 3D Studio | Not built | `three.js` is MIT but not installed; no 3D scene model exists in the project | A `three.js` scene panel that can place a rendered still onto the canvas |
| Plugin architecture and scripted recipes | Not built | Needs a sandboxed extension API and manifest format; not designed yet | A documented JSON "recipe" format on top of engine commands |
| Version history and custom shortcut editor | Not built | Undo/redo is per-session (60 steps); shortcuts are a fixed table | Snapshot projects to IndexedDB on a timer and add a remap UI over the existing shortcut table |

## 8. Audit of the "free / pro / premium" tiers

PIXELFORGE has one tier: everything in sections 1–6 is available to everyone under MIT. There are no
watermarks, no locked sliders, no export paywalls and no artificial limits. The things that cost money
elsewhere and would cost money here are only the **external model providers** a user may optionally connect
in AI Studio (or a future image/OCR model); those are billed by the provider the user chooses, not by
PIXELFORGE.

## 9. What "every visible button works" means here

- Every button in the editor calls a real engine method, opens a real dialog, or toggles real state. No
  placeholder buttons were added for unbuilt features.
- Buttons whose underlying files are not implemented (video, OCR, RAW, PDF import) are absent rather
  than disabled.
- Because no browser is available in this workspace, "works" for canvas-rendering features rests on
  type-checking, unit tests of the pure logic and the production build, not on visual inspection. See
  `docs/testing-report.md` for the manual checklist.
