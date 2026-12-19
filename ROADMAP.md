# Roadmap

The detailed, phase-by-phase plan lives in [docs/implementation-roadmap.md](docs/implementation-roadmap.md).
The current status of every feature (done / browser-unverified / not built) is tracked in
[docs/feature-matrix.md](docs/feature-matrix.md).

## Headlines

- **0.6.0 (current)** — Asset Studio (QR codes, barcodes, palettes, gradients, patterns), animated GIF
  export, seeded "Generate fresh designs" templates, README artwork, 103 unit tests.
- **0.5.0** — Photo Lab gamma/temperature/sharpen, offline Auto enhance and background removal, batch
  export of all pages, command palette.
- **Next (phase 1)** — third-party notices file, self-hosted fonts, Web Worker for pixel jobs, manual
  browser verification pass.
- **Later** — SVG vector import and PDF import (phase 2); opt-in AI adapters for ComfyUI, neural matting,
  Real-ESRGAN and OCR (phase 3); video studio (phase 4); in-browser batch recipes and a Node CLI
  companion (phase 5).

## Non-goals

- Scraping or re-hosting commercial products' private APIs or paid features.
- Bundled API keys, telemetry or mandatory accounts.
