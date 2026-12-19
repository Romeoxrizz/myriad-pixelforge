# Project notes

Notes for anyone (human or AI) changing MYRIAD PIXELFORGE. Read this before editing.

## What this is

Local-first, client-only graphic design and image editor. React 19 + TypeScript (strict) + Vite 8 +
Fabric.js 7.4 + jsPDF + lucide-react, plain CSS in `src/styles/{base,landing,editor}.css`, hash routing
(`#/` landing, `#/editor`, `#/editor?template=<id>`). No backend, no state library, no test that needs a
browser. Version 0.6.0, MIT. Author: Udit Vashisht.

## Commands

- `npm run dev` — Vite dev server (`--host 0.0.0.0`; preview tool uses `npm run dev -- --port $PORT --host 0.0.0.0 --strictPort`).
- `npm run typecheck` (`tsc -b --pretty false`) · `npm test` (Vitest, 103 tests in 11 files) · `npm run build` (tsc + vite build → `dist/`).
- `npm run art` — regenerate `docs/assets/*.svg` (banner, template contact sheet, Asset Studio sheet) from the real
  template data and generators. PNGs are written too when `@resvg/resvg-js` is resolvable; here it lives in
  `~/.cache/readme-tools` and is passed with `RESVG_MODULE=/home/ubuntu/.cache/readme-tools/node_modules/@resvg/resvg-js/index.js`.
  `scripts/package-repo.sh` zips the project tree (under a top-level `myriad-pixelforge/` folder, skipping
  `node_modules`, `dist`, `.git`, caches and other archives) into `myriad-pixelforge-udit-vashisht.zip`
  (ignored by git; needs `python3`).

## Rules that must not be broken

1. **Every visible button works.** Do not add disabled/placeholder controls for features that are not
   implemented. If something is not built, leave it out and note it in `docs/feature-matrix.md`.
2. **Never scrape, proxy or copy private APIs or paid features** of commercial design products
   (BeFunky, VistaCreate, Desygner, Clipchamp, Adobe Express…). Only documented public APIs (Openverse,
   a user-supplied OpenAI-compatible endpoint).
3. **Local-first.** No bundled API keys, no telemetry, no account. The AI key lives in React state only.
4. **Tests must run in Node.** Do not import `fabric` or touch the DOM in `*.test.ts`. Put pixel maths and
   other logic that needs testing into pure modules under `src/lib/` (see `image-ops.ts`, `commands.ts`).
5. **No pretending.** Report browser-rendering behaviour as "not visually verified" unless a real browser
   was used. Keep docs/feature-matrix.md honest.
6. **Design rules.** The 17 user design rules live as appended "Design-rules pass" blocks in the CSS; do
   not remove them. New CSS follows the existing tokens (`--ink-*`, `--paper`, `--accent*`, `--muted`,
   `--line`) and the established single-line rule style, appended at the end of the relevant stylesheet.
7. Preserve existing users' data: project schema `MyriadProject` v1 (IndexedDB `myriad-pixelforge`,
   localStorage fallback `myriad-pixelforge:projects`, brand `myriad-pixelforge:brand`). Extend with
   defaults, never rename/remove stored fields without migration.

## Architecture cheatsheet

- `src/editor/engine.ts` — `EditorEngine` owns the Fabric canvas. React never recreates canvas objects from
  props; it reads `EditorSnapshot` and calls engine methods. `EXTRA_PROPS = ['id','name','kind','locked','lab','frame']`
  are preserved through `toObject`/`loadFromJSON`. `clipPath.clone()` is async in Fabric 7.
- **Photo Lab**: `applyImageLab` maps `ImageLab` → Fabric filters (`Brightness`, `Contrast`, `Saturation`,
  `HueRotation`, `BlendColor` tint for temperature, `Gamma`, `Convolute` for sharpen, `Blur`, `Noise`,
  `Pixelate`). `setImageLab` clamps via `clampLab`.
- **Pixel jobs**: `runPixelJob` draws the selected image to an offscreen canvas (working size capped at
  4096 px, tainted canvases throw a plain-language error), runs a pure function on `RGBAImage`
  (`src/lib/image-ops.ts`), then `replaceImageSource` swaps the layer's pixels while keeping transform,
  flip, shadow, skew, opacity, lab, `frame` and a rescaled clip path. `autoEnhance()` and
  `removeBackground({tolerance, feather})` are built on it. Both are destructive but undoable.
- **Pages**: `exportAllPages(format, multiplier, quality)` switches through pages, renders each via
  `withExportStage`, downloads `<name>-pNN-<page>.<ext>`, then restores the home page.
- **Command palette**: `src/lib/commands.ts` (`Command`, `filterCommands`), `src/editor/CommandPalette.tsx`.
  Commands are assembled in `Editor.tsx` (`commands` memo); `Ctrl/Cmd + K` toggles before the typing guard.
- **Templates**: `templates.ts` (16) + `templates-extra.ts` (14) built with `template-kit.ts`; tests require
  ≥28 and ≥2 per category.

- **Asset Studio** (`src/editor/AssetPanel.tsx`, `LeftTab` = `assets`): QR (`qrSvg`), barcodes (JsBarcode on a
  canvas), palettes (`harmonyColors` / `generatePalette`, `engine.setBrand`, gradient background), gradients
  (`gradientCss` / `gradientSvg`, `engine.setBackgroundFill` — linear only; radial is offered as an image
  and SVG download), patterns (`patternSvg`). Everything reaches the canvas via `engine.addImageFromDataUrl`.
- **Generated templates**: `src/lib/template-gen.ts` (`buildGeneratedTemplate`, `generateTemplates`), pure and
  deterministic in `(category, seed, index)`. Opened via `createProjectFromTemplate(template)` in
  `Editor.tsx` (`openTemplate` shared with `useTemplate`). Generated ids look like `gen-poster-<seed36>-<i>`
  and are not in `TEMPLATES`.
- **GIF export**: `src/lib/gif.ts` (`encodeGif`, `GIF_MAX_EDGE = 720`, delay 20–60000 ms) + `engine.exportGif`
  (loops pages with `switchPage`, renders via `withExportStage(() => canvas.toCanvasElement(multiplier))`,
  restores the home page). Export dialog format `gif` passes `{ delayMs }` as the 4th `doExport` argument.
- **README art**: `scripts/make-readme-art.mjs` uses Vite `ssrLoadModule` + `react-dom/server`; never change it
  to need a browser. `docs/assets/*.png` are what the README embeds.

## Known unverified in-browser (see docs/testing-report.md)

Fabric filter output for gamma/temperature/sharpen, the Smart tools buttons end-to-end, batch export
downloads, command palette overlay behaviour, crop dialog, PDF/SVG export, Asset Studio placement and
downloads, generated-template click-through, GIF export.

## Deliverables map

`docs/feature-matrix.md` (audit, incl. NOT-built list), `docs/technology-decisions.md`,
`docs/licensing-audit.md`, `docs/testing-report.md`, `docs/implementation-roadmap.md`,
`docs/architecture.md`, `docs/deployment.md`, plus earlier research notes (`competitor-analysis.md`,
`github-research.md`, `reverse-engineering-report.md` — historical notes on what not to do).
