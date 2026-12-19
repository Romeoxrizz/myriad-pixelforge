# Architecture

MYRIAD PIXELFORGE is a client-only single-page application. There is no server, no account and no telemetry. Everything — editing, rendering, filters, persistence and export — happens in the browser tab.

## 1. System overview

```
┌──────────────────────────── React UI (declarative) ───────────────────────────┐
│  App.tsx  (hash router: #/ landing, #/editor?template=<id>)                   │
│   ├─ landing/Landing.tsx        marketing page, template gallery               │
│   └─ editor/Editor.tsx          shell: top bar, tools, stage, modals, keys     │
│        ├─ editor/LeftPanel.tsx   Templates · Elements · Text · Uploads ·       │
│        │                         Backgrounds · Brand · Projects · AI Studio     │
│        └─ editor/Inspector.tsx   Design · Layers · Photo Lab                   │
└───────────────────────────────▲───────────────────────────────────────────────┘
                 EditorSnapshot  │  method calls (setGeometry, addShape, undo…)
┌───────────────────────────────┴───────────────────────────────────────────────┐
│  EditorEngine (imperative, owns Fabric.js Canvas)  src/editor/engine.ts       │
│   • viewport: pan / zoom / fit / rulers transform                              │
│   • objects: add, select, group, align, flip, nudge, reorder, restyle          │
│   • text & shadow props · image Lab filters · crop-by-trim                     │
│   • history: per-page JSON stacks (max 60)                                     │
│   • persistence: debounced autosave → storage.ts (IndexedDB / localStorage)    │
│   • export: PNG · JPEG · WebP · SVG · PDF · Project JSON                       │
└───────┬───────────────────────────┬───────────────────────┬───────────────────┘
        │                           │                       │
  lib/templates.ts            lib/project.ts            editor/ai.ts (optional)
  original template data      schema, normalise,        user-supplied endpoint,
  + TemplateArt SVG preview   sanitize, downloads       JSON extracted & sanitised
```

## 2. Why this shape

- **Fabric owns pixels and hit-testing.** Fabric 7's canvas keeps the scene graph, controls, text editing, free drawing and filters. React never re-creates canvas objects from props, so dragging never triggers a React render loop.
- **React owns chrome.** Panels are plain components that read a flat `EditorSnapshot` and call methods on the engine. Re-rendering a panel is cheap and cannot corrupt the document.
- **One engine instance per editor mount.** `Editor.tsx` creates the engine in an effect, mounts it to a `<canvas>` + host `<div>`, boots a project, and destroys it on unmount (flushing pending saves first).

## 3. Data model (`src/editor/types.ts`)

```ts
MyriadProject {
  version: 1
  id, name, width, height, background
  activePageId
  pages:   PageData[]   { id, name, json: fabric.toObject(...) | null }
  uploads: UploadAsset[] { id, name, dataUrl, width, height, size, createdAt }
  brand:   BrandKit     { name, colors[], headingFont, bodyFont }
  createdAt, updatedAt
}
```

- **Backgrounds** are either a hex colour or `linear-gradient(<angle>deg, #hex P%, …)`. `parseLinearGradient` / `backgroundPaint` turn the string into a Fabric `Gradient` for the artboard rectangle.
- **Artboard** is a non-selectable `Rect` (`id: '__artboard_bg__'`) pinned at index 0; `syncArtboard()` re-asserts size, fill and z-order after every page load or resize.
- **Image adjustments** are stored as `ImageLab` on each image object and converted to Fabric filters in `applyImageLab`. Fabric filter instances themselves are never serialised.
- **Layer identity** rides on extra object properties `id, name, kind, locked, lab`, preserved via `canvas.toObject(EXTRA_PROPS)` and `loadFromJSON`.

## 4. Pages and history

- Each page keeps its own undo stack: `histories: Map<pageId, { stack: string[]; index: number }>` with `MAX_HISTORY = 60` JSON snapshots.
- `commit()` flushes the pending debounce timer and pushes the serialised canvas onto the active page's stack. `undo()`/`redo()` reload the neighbouring snapshot with `loadFromJSON` and re-apply artboard + lock state.
- Switching, adding and duplicating pages flushes the current page JSON before changing `activePageId`.

## 5. Persistence (`src/lib/storage.ts`)

- Primary store: **IndexedDB** database `myriad-pixelforge`, object store `projects` keyed by project id. Uploads are embedded as data URLs inside the project so a project is self-contained and exportable as one file.
- Fallback: `localStorage` under `myriad.pixelforge.projects` when IndexedDB is unavailable (private modes, older browsers). Brand kit is remembered in `localStorage` (`myriad.pixelforge.brand`).
- Autosave: edits mark state `dirty`, a 800 ms debounce calls `putProject`, and the top bar shows *Saving… → Saved locally*. `beforeunload` flushes pending work.
- Imported JSON is validated and repaired by `normalizeImportedProject` (dimensions 16–12000 px, ≤ 50 pages, ≤ 12 brand colours, only `data:image/` uploads, fresh project id).

## 6. Rendering fidelity

- Fabric's default DPR handling draws the bitmap at device resolution; CSS handles the rest. Overlays that must not be exported (rulers, grid, snap guides, drop zone, selection hints) are **DOM layers** positioned from `snapshot.viewport` (`zoom, tx, ty`). Exports call `withExportStage()` to temporarily disable guides/grid state.
- Templates and AI concepts preview as **pure SVG** (`TemplateArt`), independent of Fabric, so the template browser is instant.
- Fonts load from Google Fonts via `<link>`; `document.fonts.ready` and `loadingdone` trigger a canvas re-render. Offline, text falls back to system faces and remains editable.

## 7. AI layer (`src/editor/ai.ts`) — optional

- Talks directly from the browser to a user-configured OpenAI-compatible `POST {baseUrl}/chat/completions`. Presets: OpenAI, OpenRouter, Groq, Ollama (local, no key), custom.
- The API key lives only in React state for the tab; it is never written to storage, project files or logs, and is cleared when the provider changes.
- Model output is treated as **untrusted**: `extractJson` finds JSON, `sanitizeGeneratedDesign` allow-lists element types, clamps geometry and opacity, restricts colours/gradients/fonts/weights, strips control characters, caps counts, and requires the user to press *Insert into canvas* after previewing.
- Without a configured endpoint every AI button is disabled and the rest of the editor is unaffected.

## 8. Export pipeline

| Format | Mechanism | Notes |
| --- | --- | --- |
| PNG | `canvas.toDataURL({format:'png', multiplier})` | transparency preserved |
| JPEG | `toDataURL({format:'jpeg', quality})` | solid background |
| WebP | `toDataURL({format:'webp', quality})` | alpha supported in modern browsers |
| SVG | `canvas.toSVG({width,height,viewBox})` | vectors and live text retained; embedded images become data URLs |
| PDF | `jsPDF({unit:'px', format:[w,h], hotfixes:['px_scaling']})` + PNG render | one page per export at artboard size |
| Project JSON | pretty-printed `MyriadProject` | re-importable, includes pages, uploads, brand kit |
| GIF | `engine.exportGif` renders each page with `withExportStage(() => canvas.toCanvasElement(multiplier))`, reads RGBA pixels, encodes with `gifenc` via `src/lib/gif.ts` | pages play in order; long edge capped at 720 px; palette built from the first frame; the previously open page is restored |

## 9. Security & privacy posture

- No network calls except the optional AI request the user initiates and the Google Fonts stylesheet.
- Imported files are parsed as JSON and never `eval`ed; colours, fonts and element types from AI or imports are validated before reaching Fabric.
- No secrets in the bundle. See [SECURITY.md](../SECURITY.md).

## 10. Known limitations (this release)

- Uploaded SVGs are placed as raster images; text-on-path, variable fonts, boolean shape operations, pattern fills, blend-mode-accurate export for every PDF viewer, and an eraser tool are not implemented.
- PDF export rasterises the page at 1–3× resolution.
- History, uploads and projects are bounded by browser storage quotas.

## 11. Asset Studio, procedural templates and GIF (0.6.0)

- **Asset Studio** (`src/editor/AssetPanel.tsx`, left-rail "Assets" tab) is a thin UI over pure generators in
  `src/lib/asset-generators.ts` and `src/lib/color-tools.ts`: `qrSvg`, `barcodeSettings` (+ JsBarcode drawing
  on a `<canvas>` in the panel), `harmonyColors` / `generatePalette`, `gradientCss` / `gradientSvg` and
  `patternSvg`. Outputs reach the canvas through `engine.addImageFromDataUrl(svgOrPngDataUrl, name)`, the
  same path uploads use, so they become ordinary image layers (or fill a selected collage frame). Gradients
  use `engine.setBackgroundFill` with the exact `linear-gradient(<angle>deg, #hex n%, …)` shape that
  `parseLinearGradient` accepts; palettes are saved with `engine.setBrand`.
- **Procedural templates** (`src/lib/template-gen.ts`) are pure functions of `(category, seed, index)`.
  `generateTemplates({seed, count, category})` cycles the 14 categories, builds layers with the same
  `template-kit` helpers as the handcrafted library, and `Editor` opens the result with
  `createProjectFromTemplate(template)` → `initProject` → `applyTemplate`. Nothing is stored until the
  project is saved, so generated batches cost no storage.
- **GIF export** lives in `src/lib/gif.ts` (validation, palette, delay rounding) and `engine.exportGif`
  (frame capture). `gifenc` is synchronous; capture uses the existing export stage, so grid, rulers and
  selection handles never appear in frames.
