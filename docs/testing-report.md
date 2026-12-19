# Testing report

Date: 2026-12-19 · Environment: Linux workspace, Node 24, npm, no browser installed.

## 1. What was run and what passed

| Check | Command | Result |
| --- | --- | --- |
| Type check | `npx tsc -b --pretty false` | Clean, no errors |
| Unit tests | `npx vitest run` | **103 passed** in 11 files (~3 s) |
| Production build | `npx vite build` | Succeeds (`dist/assets/index-*.js` ~1.30 MB, gzip ~384 kB; plus a lazy html2canvas chunk from jsPDF). Two `INEFFECTIVE_DYNAMIC_IMPORT` warnings are informational and do not fail the build |
| Dev server smoke check | `curl -s -o /dev/null -w "%{http_code}"` on `/`, `/src/editor/Editor.tsx`, `/src/editor/Inspector.tsx`, `/src/editor/CommandPalette.tsx`, `/src/styles/editor.css` | All **200** on the running preview (`npm run dev -- --port $PORT --host 0.0.0.0 --strictPort`) |
| README artwork | `RESVG_MODULE=… npm run art`, then pixel sampling of the PNGs (Node PNG decoder) | 3 sheets rendered (banner 1280×560, templates 1280×752, asset studio 1280×576); text stays inside its columns, QR/pattern/gradient tiles render their own colours |

### Unit test breakdown

| File | Tests | What is covered |
| --- | --- | --- |
| `src/lib/image-ops.test.ts` | 13 | Lab clamping to allowed ranges; histogram counts; auto levels/enhance (flat image unchanged, dark/bright stretch, colour lift, alpha preserved, no pixel is zeroed out); border average; background flood-fill (solid border removed, enclosed regions kept, tolerance 0/100, feather softens edge, skip when >98.5% would go, "examined but kept" pixels are not counted as removed); transparency share |
| `src/editor/ai.test.ts` | 12 | Base URL normalisation; JSON extraction from fenced/prose replies; generated-design sanitising (sizes, colours, fonts, element limits); palette sanitising |
| `src/lib/project.test.ts` | 11 | Import normalisation of untrusted JSON (missing fields, bad pages, oversized names, invalid colours), blank/template project creation, filename sanitising |
| `src/lib/templates.test.ts` | 9 | ≥28 templates, unique ids, ≥2 per category, valid element bounds and colours, category filter |
| `src/lib/stock.test.ts` | 6 | Openverse URL building (query, licence filter, page size, mature off), response parsing with junk entries dropped, licence labels, credit lines |
| `src/lib/commands.test.ts` | 4 | Empty query returns everything; multi-token matching across label/group/keywords; label-prefix ranks above group match; stable order and limit |
| `src/lib/layouts.test.ts` | 3 | Collage frames stay inside the 0–1 unit square, no overlapping frames, layout lookup |
| `src/lib/gif.test.ts` | 7 | Empty/mismatched/short-buffer rejection, shared-palette GIF header + trailer bytes, centisecond delay rounding, clamping, single vs looping frames, colour-count limits |
| `src/lib/color-tools.test.ts` | 16 | Hex normalisation and RGB/HSL round-trips, all six harmony schemes, seeded RNG and palettes, deterministic output, relative luminance, WCAG contrast ratios and levels, readable ink, nearest colour name |
| `src/lib/asset-generators.test.ts` | 15 | QR matrix size, finder pattern, denser high-recovery codes, UTF-8 text, SVG sizing and colour sanitising, empty/over-long errors; barcode settings, format fallback and digit validation; all 12 pattern tiles valid and deterministic; gradient CSS shape, stop sorting/clamping and SVG output |
| `src/lib/template-gen.test.ts` | 7 | Batch covers all 14 categories with unique ids, 168 generated templates stay within artboard and colour bounds (text never leaves the canvas), determinism per seed, seeded variety, single-category batches, count/seed/category clamping |

### Bugs found and fixed while testing this pass

- Background removal counted pixels that were examined but kept inside the tolerance band as "removed";
  the statistic now only counts pixels actually made transparent.
- The background flood-fill could propagate through `NaN` colour values from a corrupt image; a non-finite
  colour now falls back to the unmodified base pixel.
- The "tolerance 0 does nothing" test was replaced with the correct expectation: with tolerance 0, every
  pixel that differs at all from the border colour is removed, and any pixel that matches is kept.

## 2. What was NOT verified (no browser here)

No automated browser is installed in this workspace, so the following were checked only by type-checking,
pure-logic tests and HTTP responses. They need a quick manual pass in a real browser:

1. **Filter rendering** for the new Photo Lab sliders — Midtones (`Gamma`), Temperature (`BlendColor` tint)
   and Sharpen (`Convolute` kernel) — and that "Arctic" / "Golden hour" presets look right.
2. **Auto enhance and Remove background from the Photo Lab UI**: run each, confirm the undo restores the
   original, confirm the toast text, and check the collage-frame clip is preserved when the layer sits in a
   frame.
3. **Export all pages**: with a 2+ page project, tick "Export all N pages", confirm one file per page
   downloads with the expected names and the editor returns to the page that was open.
4. **Command palette**: open with `Ctrl/Cmd + K` and with the top-bar search button, type to filter, use
   arrow keys + Enter, confirm the chosen action runs and focus returns to the editor. Confirm `Escape`
   closes it.
5. **Tainted cross-origin image**: placing an image that blocks canvas reads and pressing Auto enhance
   should show the plain-language error toast, not crash.
6. **Very large photo** (>4096 px): pixel jobs run at a capped size and the result is scaled back to the
   layer's on-screen size without shifting its position.
7. **Existing browser-only paths** carried over from earlier passes: crop dialog, brush drawing, PDF export,
   SVG export, template insertion, stock photo insert and credit line.
8. **Asset Studio (0.6.0):** QR "Add to design" and SVG download; barcode preview drawing, validation messages
   and PNG download; palette copy / "Save to brand kit" / "Gradient background"; gradient "Set as background"
   (linear only), "Add to design" and SVG download; pattern tile picker and "Add to design".
9. **Generated templates (0.6.0):** "Generate fresh designs" → Shuffle changes the batch, clicking a card opens
   it as a fresh project with the right artboard size and editable layers.
10. **Animated GIF export (0.6.0):** Export → GIF on a 2+ page project downloads a looping GIF that plays the
    pages in order at the chosen delay; a one-page project gives a still GIF; the open page is restored.

### Manual checklist (about 10 minutes)

| # | Step | Expected |
| --- | --- | --- |
| 1 | `npm run dev`, open `/`, click a template → editor | Template loads, layers listed |
| 2 | Place a photo, open Inspector → Photo Lab, drag Midtones / Temperature / Sharpen | Image updates live; sliders show `1.00`, `+N warm` / `N cool` |
| 3 | Click Auto enhance | Toast "Auto enhance stretched levels …"; Ctrl+Z returns the original photo |
| 4 | Click Remove background on a product shot with a plain backdrop | Backdrop becomes transparent; toast gives the removed %; Ctrl+Z restores |
| 5 | Add a second page (Design inspector → Pages) and draw something | Page strip shows 2 pages |
| 6 | Ctrl+K, type "export", Enter | Export dialog opens |
| 7 | Choose PNG, tick "Export all 2 pages", click download | Two files download; page 1 is open again |
| 8 | Ctrl+K, type "zoom fit", Enter | Artboard fits the screen |
| 9 | ? key | Shortcuts modal lists `Ctrl/Cmd + K — Command palette` |

## 3. Known limitations and how they are communicated in the app

- Remove background is a border-colour flood fill, not a neural matting model; the Photo Lab copy says so.
- AI Studio needs a user-supplied endpoint; without one it shows "Add an API base URL and model first."
- Stock photos depend on the Openverse API being reachable; the panel shows an error and a retry path if not.
- Video, OCR, RAW import, PDF import and SVG vector import do not exist in the UI (see
  `docs/feature-matrix.md` §7). GIF export, Asset Studio and generated templates shipped in 0.6.0.
- Radial gradients can be placed on the canvas or downloaded as SVG, but the artboard background only
  accepts linear gradients; the Asset Studio copy says so instead of offering a button that would fail.
- Barcodes are drawn with JsBarcode; retail formats (EAN/UPC/ITF-14) are validated for digit count, but
  scan-testing a printed code is the user's job and the panel says so.
