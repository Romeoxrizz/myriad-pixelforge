# README artwork

These images are generated from the app's own code — nothing here is a mock-up or stock art:

| File | Made from |
| --- | --- |
| `banner.svg` / `.png` | Title banner (pure SVG laid out in `scripts/make-readme-art.mjs`) |
| `templates.svg` / `.png` | Eight real templates from `src/lib/templates*.ts`, rendered with `<TemplateArt>` via `react-dom/server` |
| `asset-studio.svg` / `.png` | Real output of `qrSvg`, `patternSvg`, `gradientSvg` and `harmonyColors` |

Regenerate with `npm run art`. SVGs are always written; PNGs need `@resvg/resvg-js` (optional, not a project
dependency — point `RESVG_MODULE` at its `index.js` if it is installed outside the repo).
