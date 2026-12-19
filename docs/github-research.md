# GitHub & Open-Source Research

Public repositories, licences and documentation reviewed before choosing a foundation. Everything below comes from public GitHub pages, npm package metadata and project documentation.

## Candidates evaluated

| Project | Licence (as published) | What it offers | Decision |
| --- | --- | --- | --- |
| **Fabric.js** (`fabricjs/fabric.js`, v7.4) | MIT | Mature HTML5 canvas object model, SVG/JSON I/O, filters, free-drawing, text editing, grouping | **Adopted** as the rendering/editing engine dependency (`fabric`). Used as a library, unmodified |
| **Konva** (`konvajs/konva`) | MIT | Fast 2D scene graph with React bindings | Not adopted — Fabric offers built-in text editing, filters and SVG import/export which Konva leaves to add-ons |
| **Excalidraw** (`excalidraw/excalidraw`) | MIT | Excellent MIT whiteboard, infinite canvas, collaborative | Not forked — its hand-drawn whiteboard model and architecture are a poor fit for a graphic-design studio; fabric-based engine gives us print/social output faster |
| **tldraw** (`tldraw/tldraw`) | tldraw licence (paid for commercial use, watermark required on the free tier) | Polished infinite canvas SDK | **Rejected** — licence is not OSI-approved open source for commercial use; watermark requirement conflicts with clean exports |
| **Polotno SDK** | Commercial | Design editor SDK with template library | **Rejected** — commercial licence and closed template assets |
| **Penpot** (`penpot/penpot`) | MPL-2.0 | Full open-source design platform (Clojure/ClojureScript) | Reference only — different stack and scope |
| **jsPDF** (`parallax/jsPDF`, v4.2) | MIT | Client-side PDF generation from images and text | **Adopted** for single-page PDF export |
| **lucide-react** | ISC | Consistent open icon set as React components | **Adopted** |
| **React 19 / Vite 8 / TypeScript 5.9 / Vitest 4** | MIT | UI runtime, build tooling, type system, tests | **Adopted** |
| **html2canvas** (transitive via jsPDF) | MIT | — | Pulled in by jsPDF, not used directly |

## What we learned from how these projects are run

- **Excalidraw** and **Penpot** treat documentation as part of the product: a README that shows the thing working, clear "who is this for", and a contributing guide that explains the repo layout. PIXELFORGE mirrors that with screenshots, quick start, an architecture doc set and a CONTRIBUTING guide describing the engine/UI split.
- **Fabric.js** ships both ESM and CJS builds and documents the v6→v7 API changes (e.g. `toObject` replacing `toJSON` arguments, `getScenePoint`). Pinning `fabric@^7.4.0` and checking v7 signatures in `node_modules/fabric` at build time avoided deprecated calls.
- **tldraw's** public licence explainer is a useful reminder that "source-available" is not the same as open source. We only depend on MIT/ISC packages and ship our own code under MIT.
- **jsPDF** documents the `hotfixes: ['px_scaling']` option for pixel-sized pages, which keeps exported PDFs at exact artboard pixel dimensions.

## Repositories and packages depended on (production)

| Package | Version range | Licence |
| --- | --- | --- |
| react, react-dom | ^19.3.1 | MIT |
| fabric | ^7.4.0 | MIT |
| jspdf | ^4.2.1 | MIT |
| lucide-react | ^0.544.0 | ISC |

## Development-only

| Package | Version range | Licence |
| --- | --- | --- |
| vite | ^8.4.4 | MIT |
| @vitejs/plugin-react | ^6.3.1 | MIT |
| typescript | ~5.9.3 | Apache-2.0 |
| vitest | ^4.0.0 | MIT |
| @types/react, @types/react-dom, @types/node | ^19 / ^24 | MIT |

No GPL/AGPL/SSPL or source-available licences are present in the dependency tree. See [licensing-audit.md](licensing-audit.md) for how this was checked.

## Inspiration credits

- **Fabric.js** — canvas engine.
- **Excalidraw / Penpot** — open-source community structure and honest documentation tone.
- **Google Fonts** — typefaces referenced by name at runtime (not bundled); see the licensing audit.
