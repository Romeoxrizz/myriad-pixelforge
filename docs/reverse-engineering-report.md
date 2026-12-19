# Reverse-Engineering Report

> Scope note: this report covers only **legitimate, public** observation — public product pages, public demos, published documentation and open-source repositories. No access controls, paywalls, licence checks or obfuscated bundles were bypassed, and no proprietary code, assets or fonts were copied. The goal is to understand *interaction patterns* and *technical capabilities*, not to reproduce any product.

## 1. What we studied and why

| Question | Source of public evidence | What we concluded for PIXELFORGE |
| --- | --- | --- |
| How do design tools model a document? | Public docs of Fabric.js, Konva, Excalidraw and tldraw; Canva/Figma help pages describing pages, layers and brand kits | A project = canvas size + background + ordered list of pages, each holding a serialisable object graph, plus uploads and brand kit. Implemented as `MyriadProject` v1 |
| How is the canvas rendered and serialised? | Fabric.js public docs / GitHub / DeepWiki | Fabric 7 gives an object model (rect, ellipse, line, path, textbox, image, group), JSON round-trip and SVG export out of the box. A single Fabric `Canvas` with an artboard background rect at z-index 0 is sufficient for multi-page by swapping page JSON |
| How do templates work without shipped asset files? | Public template galleries on Canva/Penpot landing pages (observed visually) | Define templates as data: background + array of typed elements (`rect`, `ellipse`, `text`, `line`) positioned in artboard pixels. One renderer (`TemplateArt`) draws previews as SVG; the same element array is converted to Fabric objects on the canvas |
| How are image adjustments kept non-destructive? | Photoshop "camera raw filter" and Photopea adjustment-layer help pages; Fabric filters docs | Store a small `ImageLab` object per image (`brightness, contrast, saturation, hue, exposure, blur, noise, pixelate`) and rebuild Fabric filter instances from it on every load. The uploaded original stays untouched in `project.uploads` |
| How do tools keep the canvas responsive with big documents? | Public Excalidraw/tldraw performance notes and Fabric docs | Rendering is driven by Fabric; React only receives a lightweight `EditorSnapshot` (layers, selection, viewport) and never re-renders the canvas from state |
| How do professional editors structure panels? | Figma/Photoshop/Photopea help pages and public screenshots | Left resource rail (content) + canvas + right inspector (properties), with layers as a tab in the inspector. Keyboard shortcuts follow Adobe/Figma conventions |
| How do open-source editors organise community files? | Excalidraw and Penpot GitHub front pages | README with screenshots and quick start, LICENSE, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, CHANGELOG, ROADMAP, issue/PR templates, CI workflow |

## 2. Interaction conventions observed (and adopted)

- **Selection → inspector**: clicking an object swaps the right panel from *artboard* mode (size, grid, pages) to *object* mode (position, size, angle, fill, opacity, effects) and back.
- **Multi-select** (Shift-click or drag marquee) shows alignment, group and duplicate actions, matching Figma's selection panel.
- **Right-click** opens a context menu rather than the browser menu on the canvas.
- **Rulers** along the top and left edge communicate coordinate space; **smart guides** flash when edges or centres line up.
- **Pages** appear as a strip along the bottom of the workspace, and as a list in the artboard panel.
- **Autosave** is silent and continuous, with a small status pill ("Saving… / Saved locally / Unsaved changes").

## 3. Technical observations about the engine we build on

- **Fabric.js 7 (MIT)** exposes ESM named exports (`Canvas`, `Rect`, `Ellipse`, `Line`, `Textbox`, `Group`, `ActiveSelection`, `PencilBrush`, `FabricImage`, `filters`, `util`, `Gradient`, `Shadow`, `Point`). In v7 the snapshot method is `canvas.toObject(EXTRA_PROPS)`; `toJSON` no longer takes property arguments. Coordinates use `getScenePoint`. Objects are reordered with `moveObjectTo(object, index)`. `Group` is constructed as `new Group(objects, options)` and emptied with `removeAll()`.
- **Filters** are constructed as `new filters.Brightness({ brightness })` etc., attached to `image.filters` and applied with `image.applyFilters()`. Filter instances cannot be serialised, so only the numeric `lab` object is persisted.
- **The free-drawing eraser is not part of the default build** — only the `PencilBrush` is. Brush strokes therefore create vector paths; an eraser tool is listed as future work rather than faked.
- **Text** is handled by `Textbox` (auto-wrapping, `charSpacing` in 1/1000 em, `lineHeight` multiplier), with `initDimensions()` + `setCoords()` after edits.
- **SVG import** via `fabric.loadSVGFromString` was evaluated; in this release uploaded SVGs are placed through `FabricImage.fromURL`, which preserves appearance at high resolution but rasterises them inside the document. This limitation is stated in the UI.

## 4. Patterns we intentionally did not reverse-engineer

- No decompilation, minified-bundle reading, scraping of private endpoints, or reproduction of paid template/stock/font catalogues.
- No imitation of another product's visual identity, copy, logo or exact layout. PIXELFORGE's dark precision-editor look (ink `#0b0b0e`, paper `#f4efe5`, accent orange `#ff6a3d`, lime `#d7ff4f`) is original.

## 5. Outcome

The research produced four concrete decisions carried into the build:

1. Build an **original engine on Fabric.js** rather than forking a whiteboard (Excalidraw/tldraw) or buying an SDK (Polotno).
2. Model templates, brand kits, pages and image adjustments as **plain JSON data** so projects are portable and testable.
3. Keep the **React layer thin** and let the imperative `EditorEngine` own Fabric, history and persistence.
4. Be **explicit about gaps** (rasterised SVG uploads, no eraser, no generative imaging) in the UI and docs instead of shipping decorative buttons.
