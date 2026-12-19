# Changelog

All notable changes to MYRIAD PIXELFORGE are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/) and the project uses semantic versioning.

## [0.6.0] — 2026-12-19

### Added
- **Asset Studio** (new "Assets" tab in the left rail) with five offline generators:
  - *QR codes* — any text or link, error recovery L/M/Q/H, quiet zone, module size, custom colours;
    crisp single-path SVG, "Add to design" and SVG download (`qrcode-generator`, MIT).
  - *Barcodes* — Code 128, EAN-13, EAN-8, UPC-A, Code 39 and ITF-14 with digit-count validation, bar
    height, value label and colours; PNG download and "Add to design" (`jsbarcode`, MIT).
  - *Palettes* — six colour-harmony rules from a base colour or seeded "Surprise me" palettes; click to
    copy hex, WCAG contrast readout, save to the brand kit, or set as a gradient background.
  - *Gradients* — linear (0–360°) or radial, 2–6 stops; linear gradients can be set as the artboard
    background, both can be placed on the canvas or downloaded as SVG.
  - *Patterns* — 12 seamless SVG tiles with custom colours and tile scale; add to design or download.
- **Animated GIF export** (Export → GIF): every page becomes a frame, played in order on a loop, 0.2–2 s
  per frame, long edge capped at 720 px, shared palette built from the first frame (`gifenc`, MIT). A
  one-page project exports a still GIF. The open page is restored afterwards.
- **Generated templates**: "Generate fresh designs" at the top of the Templates panel — seeded batches
  across all 14 categories (12 palettes × 5 display faces × 16 headlines × copy pools × 4 layouts per
  format), with format, batch size (6/12/24) and seed controls plus a Shuffle button. Each card opens
  as a fresh, fully editable project.
- Pure modules `src/lib/gif.ts`, `src/lib/color-tools.ts`, `src/lib/asset-generators.ts` and
  `src/lib/template-gen.ts` with 45 new unit tests (103 total in 11 files).
- `scripts/make-readme-art.mjs` + `npm run art`: regenerates the README artwork (banner, template contact
  sheet, Asset Studio sheet) from the real template library, `<TemplateArt>` component and generators.
  `docs/assets/` holds the SVG sources and PNGs.
- README rewritten around "easy to use, does a lot": quick start, feature tour, AI Studio section,
  screenshots, roadmap status and credits.

### Changed
- Export dialog buttons show a busy state while a file is being prepared; `doExport` accepts an options
  object for GIF delay.
- `LeftPanel` gained the `assets` tab; `Editor` opens generated templates through
  `createProjectFromTemplate` + `applyTemplate`.
- Version bumped to 0.6.0; `package.json` lists Udit Vashisht as author; LICENSE copyright line updated.

### Not included (see `docs/feature-matrix.md` §7)
- Vector Studio (SVG import, Bézier pen, boolean path operations), Video Studio, Motion/Lottie, Audio
  Studio, PDF import/editing, 3D Studio, masks/adjustment layers/curves, AI image models (inpainting,
  upscaling, rembg), plugin architecture, version history, custom shortcut editor.

## [0.5.0] — 2026-12-19

### Added
- **Photo Lab sliders:** Midtones (gamma 0.20–2.20), Temperature (−100 cool … +100 warm) and Sharpen, with
  bounds enforced by a shared `clampLab` helper.
- **Smart tools** in Photo Lab (offline, undoable):
  - *Auto enhance* — luminance histogram stretch with muted-colour lift.
  - *Remove background* — border flood-fill with tolerance slider and 1 px feather; skips safely if it would
    erase almost the whole image.
- **New one-tap looks:** Arctic; Golden hour now uses warm temperature.
- **Batch export:** "Export all N pages" in the export dialog (PNG/JPEG/WebP), one file per page, restoring
  the open page afterwards.
- **Command palette** (`Ctrl/Cmd + K` or top-bar search button) covering tools, panels, inspector tabs,
  zoom, edit, file and help actions, with ranked search and keyboard navigation.
- Pure modules `src/lib/image-ops.ts` and `src/lib/commands.ts` with tests.
- Documentation: feature audit, technology inventory, licensing audit, testing report, implementation
  roadmap, deployment guide, contributing, security policy, code of conduct.

### Changed
- Importing an image inside a collage frame and running a pixel job now keeps and rescales the frame clip.
- Pixel jobs on images larger than 4096 px run at a capped working size for responsiveness.
- README, AGENTS notes, `wrangler.jsonc` (assets now point at `dist/`), `.gitignore`, LICENSE copyright
  holder updated.
- Version bumped to 0.5.0.

### Fixed
- Background removal no longer counts pixels that match the border colour and were kept (within tolerance)
  as "removed".
- A non-finite colour value from a corrupt image during background removal now falls back to the unmodified
  pixel instead of propagating `NaN`.

### Not included (see `docs/feature-matrix.md` §6)
- GIF/video export, AI image generation, neural background removal (rembg), Real-ESRGAN upscaling, OCR,
  RAW import, PDF import/editing, SVG vector import and server-side tool integrations.

## [0.4.0] — earlier

- Stock photo search via Openverse with licence labels and credits.
- 30 templates across 14 categories; 8 photo collage layouts with frame fills; 9 shape kinds; 12 text
  presets; grouped background presets with patterns.
- Photo Lab one-tap looks, crop dialog, edge trim, multi-page projects, brand kit, AI Studio
  (OpenAI-compatible, bring your own key).
