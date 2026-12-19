<div align="center">

<img src="docs/assets/banner.png" alt="MYRIAD PIXELFORGE — local-first creative studio. Created by Udit Vashisht." width="100%">

<br>

[![Licence: MIT](https://img.shields.io/badge/licence-MIT-d7ff4f?style=for-the-badge&labelColor=0b0b0e)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.6.0-ff6a3d?style=for-the-badge&labelColor=0b0b0e)](CHANGELOG.md)
[![Tests](https://img.shields.io/badge/tests-103%20passing-4d7cff?style=for-the-badge&labelColor=0b0b0e)](#testing)
[![No account](https://img.shields.io/badge/no%20account-no%20watermark-f4efe5?style=for-the-badge&labelColor=0b0b0e)](#privacy)

**A complete, local-first creative studio that runs entirely in your browser.**
Design · Photo editing · Templates · Asset generation · Animated GIFs · AI copilot · PDF / SVG export

Created and maintained by **Udit Vashisht** · MIT licensed · free forever

</div>

---

## Is it easy to use?

Yes — it is built so that a first-time user can make something good in under a minute, and so that the
deep tools are there when you want them.

1. **Start** — run `npm install && npm run dev` (below), or open the deployed site.
2. **Pick a starting point** — choose one of **30 handcrafted templates**, press **Shuffle** to generate
   fresh designs, or start from a blank canvas in any size (Instagram, YouTube, A4, business card…).
3. **Make it yours** — click anything to edit it. Change text, colours, photos, shapes and layers in the
   left and right panels. Every action is undoable with `Ctrl/Cmd + Z`.
4. **Export** — PNG, JPEG, WebP, GIF, SVG, PDF or a `.myriad.json` project file. No watermark, no sign-up,
   no "upgrade to download".

Nothing to install on your computer beyond Node.js for local development. There is no account, no server
and no database: your work autosaves inside your own browser.

> **Looking for a button?** Press `Ctrl/Cmd + K` and type what you want ("export", "remove background",
> "gradient", "brand kit"…). The command palette finds every tool in the app.

---

## What can it do?

### 🎨 Design studio
- Real canvas editor with select/move, hand, rectangle, ellipse, line and brush tools.
- 9 shape kinds (rectangle, ellipse, line, pill, triangle, diamond, star, burst, arrow), 8 photo collage
  layouts with frame fills, 12 text presets and 8 font families.
- Layers with rename, reorder, lock, hide, duplicate; align and distribute; flip, nudge, group; copy/paste.
- Multi-page projects, resizable artboard, rulers, grid, snapping and guides, pan/zoom/fit.
- Backgrounds: solid colours, gradients and repeating patterns.

### 🖼️ 30 templates + endless generated ones
- **Handcrafted library** — 30 original, layered designs across 14 categories: Poster, Flyer, Instagram
  post and story, YouTube thumbnail and banner, Logo, Presentation, Business card, Advertisement, Product
  graphic, Social graphic, Website banner, Document. Each preview is original vector artwork.
- **Generate fresh designs** — a seeded generator builds new layouts from 12 palettes, 5 display faces,
  16 headlines, copy pools and 4 layouts per format. Pick a format, batch size and seed (or hit Shuffle).
  The same seed always rebuilds the same batch. Click any card to open it as a fully editable project.

![Eight templates from the built-in library](docs/assets/templates.png)

*Real output: eight of the 30 handcrafted templates, rendered from the app's own template data.*

### 📸 Photo Lab
- **Sliders:** exposure, brightness, contrast, midtones (gamma), highlights/lowlights feel via temperature,
  saturation, hue, sharpen, soften, film grain and pixelate.
- **10 one-tap looks** (Golden hour, Arctic, Arcade, Noir and more).
- **Auto enhance** — stretches levels and lifts muted colour, fully offline.
- **Remove background** — border flood-fill with tolerance and feather; undoable. Works best on plain or
  gently varying backdrops (it is a real pixel algorithm, not a neural cut-out model — and it says so).
- **Crop** and **edge trim** dialogs, all undoable.

### 🧰 Asset Studio — QR codes, barcodes, palettes, gradients, patterns
Five offline generators that drop straight onto your canvas as editable image layers:

| Tool | What it does |
| --- | --- |
| **QR codes** | Any text or link → crisp single-path SVG. Error recovery L/M/Q/H, quiet zone, module size, custom colours. Add to design or download SVG. |
| **Barcodes** | Code 128, EAN-13, EAN-8, UPC-A, Code 39 and ITF-14. Digit-count validation for retail formats, bar height, value label, colours. Add to design or download PNG. |
| **Palettes** | Six colour-harmony rules from a base colour, or seeded "Surprise me" palettes. Click to copy hex, see WCAG contrast, save to the Brand kit or set as a gradient background. |
| **Gradients** | Linear (0–360°) or radial with 2–6 stops and live preview. Set linear gradients straight as the artboard background, add either kind to the canvas, or download 1200 × 800 SVG. |
| **Patterns** | 12 seamless SVG tiles — dots, stripes, diagonal, grid, checks, rings, waves, crosses, triangles, zigzag, scales, confetti — with custom colours and tile scale. |

![Asset Studio generators: QR code, seamless patterns, gradient and colour palette](docs/assets/asset-studio.png)

*Real output of the same generator functions that power the Asset Studio tab.*

### ✨ AI Studio — bring your own AI
PIXELFORGE has a real, working AI copilot that you connect to **your own** provider. No key is bundled, no
request is made until you configure one, and your app works fully without it.

- **Works with any OpenAI-compatible chat endpoint** — OpenAI, OpenRouter, Groq, a local Ollama server
  (no key needed) or any custom base URL.
- **Draft a design concept** from a prompt — the model returns a structured layout that is validated, then
  inserted as real, editable layers with your brand colours.
- **Suggest a palette** for a brief and send it to your Brand kit in one click.
- **Critique the current design** — the model reads a summary of layers, type and colours and gives
  written feedback.
- **Private by design:** your API key lives only in memory for the session. It is never stored in the
  project file, in browser storage or anywhere else.
- **Honest about limits:** AI Studio writes copy, concepts, palettes and critique. It does **not** pretend
  to generate images — no image model is bundled, so no "AI image" buttons exist. You can connect a
  ComfyUI or similar image server yourself in a future release (see [roadmap](docs/implementation-roadmap.md)).

### 📤 Export — everything, free
- **PNG, JPEG, WebP** at 0.5×–4× with a quality slider.
- **Animated GIF** — every page in your project becomes one frame, looping at 0.2–2 s per frame
  (long edge 720 px, shared palette). A one-page project exports a still GIF.
- **SVG** (vector, text stays text where possible), **multi-page PDF** (jsPDF) and **project JSON**
  (re-importable, validated against untrusted files).
- **Batch export** — one click exports every page as its own PNG/JPEG/WebP file.

### 🛠️ Made to feel like a pro tool
- Command palette (`Ctrl/Cmd + K`), full keyboard shortcuts (`?` lists them), right-click context menu.
- Brand kit: colours, fonts and name available in every panel and in AI output.
- Stock photo search from the public **Openverse** API with licence filter and automatic credit lines.
- Undo/redo per page, autosave to IndexedDB (localStorage fallback), drag & drop uploads, input from the
  clipboard.

---

## Quick start

**Requirements:** Node.js 22.12 or newer, npm.

```bash
npm install
npm run dev        # → http://localhost:5173  (landing page · "Open the editor" → #/editor)
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server on all interfaces |
| `npm run build` | Type-check and build the static site into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Type-check only (`tsc -b`) |
| `npm test` | Run the Vitest suite — 103 tests in 11 files, no browser needed |
| `npm run art` | Regenerate the README artwork in `docs/assets/` from real template data |

Deep link straight into a template: `/#/editor?template=ember-poster` (ids are in `src/lib/templates*.ts`).

### Deploy your own copy

`npm run build` produces a folder of static files in `dist/`. Put it on GitHub Pages, Cloudflare Pages,
Netlify, Vercel, nginx, S3 — anything that serves static files. Hash routing (`#/`, `#/editor`) means no
server rewrite rules are needed. A `wrangler.jsonc` is included for Cloudflare Workers static assets:

```bash
npm run build
npx wrangler deploy
```

More detail (including recommended security headers) is in [docs/deployment.md](docs/deployment.md).

---

## Testing

The logic that is easiest to get wrong lives in pure modules under `src/lib/` and is tested in Node —
pixel maths, import sanitising, template validity, GIF encoding, colour harmonies, QR/barcode validation,
pattern generation, the seeded template generator and AI output sanitising.

```bash
npm test           # 103 passed (11 files)
npm run typecheck  # clean
npm run build      # succeeds
```

No browser is installed in the authoring environment, so canvas/Fabric rendering paths are verified by
type-checking, unit tests of their logic and HTTP smoke checks — not by automated screenshots. The manual
checklist for those items is in [docs/testing-report.md](docs/testing-report.md).

---

## What is not built yet (honest list)

PIXELFORGE only shows features that actually work. These are on the roadmap but **not** in this release:

- Vector Studio (SVG import, Bézier pen, boolean path operations) and SVG image placement as vectors.
- Video Studio, Motion/Lottie animation and Audio Studio.
- PDF import/editing and OCR.
- A 3D Studio, masks, adjustment layers, curves/levels and RAW photo import.
- AI image generation, inpainting, outpainting, upscaling or neural background removal (no model is
  bundled; only user-configured chat models are supported).
- Plugin architecture, version history and a custom shortcut editor.

The full audit — including what is browser-unverified and why — is in
[docs/feature-matrix.md](docs/feature-matrix.md).

---

## Tech stack

React 19 · TypeScript 5.9 (strict) · Vite 8 · Fabric.js 7.4 · jsPDF 4.2 · qrcode-generator ·
JsBarcode · gifenc · lucide-react · plain CSS · Vitest 4.
No backend, no state library, no analytics, no telemetry.

See [docs/technology-decisions.md](docs/technology-decisions.md) for why each dependency was chosen and why
desktop tools (GIMP, Inkscape, OpenCV, FFmpeg, ComfyUI, rembg, Real-ESRGAN, Tesseract, ImageMagick, Sharp)
are not bundled, and [docs/licensing-audit.md](docs/licensing-audit.md) for the licence review.

---

## Privacy

- All editing happens in your browser tab. Projects autosave to IndexedDB (localStorage fallback).
- Network requests happen only when **you** trigger them:
  - stock photo search (public Openverse API) — each result keeps its own licence;
  - AI Studio calls to the endpoint **you** configure;
  - Google Fonts stylesheet (system fonts are used as a fallback offline).
- No bundled API keys, no accounts, no tracking pixels.

---

## Project structure

```
src/
  App.tsx                 hash router (#/, #/editor?template=…)
  landing/Landing.tsx     landing page, template gallery, editor preview
  components/             Logo, TemplateArt (vector template previews)
  editor/
    Editor.tsx            editor shell: top bar, tools, stage, modals, export dialog, shortcuts
    CommandPalette.tsx    Ctrl/Cmd+K overlay
    engine.ts             Fabric.js engine: objects, filters, pixel jobs, pages, history, export, GIF
    Inspector.tsx         Design · Layers · Photo Lab
    LeftPanel.tsx         Templates (+ generator) · Elements · Text · Uploads · Backgrounds · Brand · Assets · Projects · AI Studio
    AssetPanel.tsx        QR codes · barcodes · palettes · gradients · patterns
    StockPanel.tsx        Openverse search UI
    CropDialog.tsx        crop / trim dialog
    ai.ts                 OpenAI-compatible helpers, JSON extraction, sanitising
  lib/
    image-ops.ts          pure RGBA pixel maths (auto enhance, background removal, lab clamping)
    gif.ts                GIF frame validation + encoding (gifenc)
    color-tools.ts        hex/RGB/HSL, harmonies, seeded palettes, WCAG contrast
    asset-generators.ts   QR, barcode settings, seamless SVG patterns, gradients
    template-gen.ts       seeded procedural template generator
    commands.ts           command palette filtering/ranking
    stock.ts              Openverse URL/parse/licence helpers
    layouts.ts            collage layout maths
    templates*.ts         template definitions (30 handcrafted)
    presets.ts            sizes, fonts, colours, backgrounds
    project.ts            project creation, import normalisation, download helpers
    storage.ts            IndexedDB with localStorage fallback
  styles/                 base.css · landing.css · editor.css
scripts/
  make-readme-art.mjs     regenerates docs/assets/*.svg (+ PNG when resvg is available)
docs/                     audit, architecture, testing, licensing, roadmap, artwork
```

## Documentation

| Document | Contents |
| --- | --- |
| [docs/feature-matrix.md](docs/feature-matrix.md) | Full feature audit: done, browser-unverified, and not built (with reasons) |
| [docs/technology-decisions.md](docs/technology-decisions.md) | Open-source technology inventory and trade-offs |
| [docs/licensing-audit.md](docs/licensing-audit.md) | Dependency licences, external services, assets |
| [docs/testing-report.md](docs/testing-report.md) | What was tested, results, manual browser checklist |
| [docs/implementation-roadmap.md](docs/implementation-roadmap.md) | Phased plan for vector, video, AI adapters, PDF/SVG import and more |
| [docs/architecture.md](docs/architecture.md) | How the editor, generators and exports are put together |
| [docs/deployment.md](docs/deployment.md) | Hosting checklist |
| [CHANGELOG.md](CHANGELOG.md) | Release notes |

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first — the short version:
keep pure logic testable in Node, add UI only for real features, and update the feature matrix when a
status changes.

## Credits

- **Created by Udit Vashisht** — project owner and maintainer.
- Built with open-source software: [React](https://react.dev), [Vite](https://vite.dev),
  [Fabric.js](https://fabricjs.com), [jsPDF](https://github.com/parallax/jsPDF),
  [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator),
  [JsBarcode](https://github.com/lindell/JsBarcode), [gifenc](https://github.com/mattdesl/gifenc),
  [lucide](https://lucide.dev) and [Vitest](https://vitest.dev).
- Stock photos come from [Openverse](https://openverse.org) and keep their own licences.

## Licence

MIT © 2026 Udit Vashisht and MYRIAD PIXELFORGE contributors. See [LICENSE](LICENSE).
Third-party licences are summarised in [docs/licensing-audit.md](docs/licensing-audit.md).
