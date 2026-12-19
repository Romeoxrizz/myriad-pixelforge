# Competitor Analysis

This document records what MYRIAD PIXELFORGE deliberately borrows as *ideas* (not assets or code) from the wider design-tool market, and where it chooses to differ. Research was limited to public product pages, public demos, and openly licensed source code. No paywalled features were accessed, no proprietary templates, fonts or stock imagery were copied.

## Tools reviewed

| Product | Model | Strengths worth learning from | Where PIXELFORGE differs |
| --- | --- | --- | --- |
| **Canva** | Freemium SaaS, proprietary | Templates for every social format, a brand kit, one-click resize, approachable copy tone | PIXELFORGE is local-first (projects in the browser's IndexedDB), open source, and its templates are original layered JSON rather than a licensed library |
| **Adobe Photoshop** | Subscription desktop app | Non-destructive filters, layers with blend modes, precise transforms, crop/trim, camera-style adjustments | PIXELFORGE keeps the layer stack, blend modes, shadow and a non-destructive Photo Lab, but works on vector-first artboards with no raster paint layers |
| **Figma** | Freemium SaaS, proprietary | Inspector-style right panel, alignment tools, keyboard-first workflow, multiplayer clarity | PIXELFORGE has a single-user editor with a compact inspector and no cloud account or realtime collaboration |
| **Photopea** | Free, ad-supported, proprietary | Dense professional layout, Photoshop-like shortcuts, runs entirely in the browser | PIXELFORGE is open source (MIT), has no ads, and favours a lighter, original UI |
| **Excalidraw / tldraw** | Open source (MIT / tldraw licence) | Infinite canvas, hand-drawn friendliness, excellent open-source community practices | PIXELFORGE targets finished graphic output (print/social/export) rather than whiteboarding. tldraw's licence requires a paid or non-commercial key and a watermark, so it was rejected as a base |
| **Polotno** | Commercial SDK | Ready-made editor SDK with templates | Commercial licence; rejected as a base. PIXELFORGE builds its own engine on Fabric.js (MIT) |
| **Penpot** | Open source (MPL-2.0) | Design-system thinking, open-source governance | Different architecture and scope; noted as a reference for community docs, not forked |

## Feature expectations we adopted

1. **Template browser first** — a new user should reach an editable result in one click, so the left rail opens on Templates and every card on the landing page links straight to `#/editor?template=<id>`.
2. **Inspector with numeric precision** — X/Y/W/H, angle, opacity, blend mode, typography and shadow all live in one scrollable right panel, following Figma's mental model.
3. **Non-destructive edits** — Photo Lab filters (exposure, brightness, contrast, saturation, hue, soften, grain, pixelate) are stored per-image as a small `lab` object and re-applied on load; the uploaded original is kept in `project.uploads`.
4. **Keyboard-first** — single-letter tool keys, undo/redo, duplicate, nudge, zoom shortcuts and a `?`-style cheatsheet dialog, following Photoshop/Figma conventions.
5. **Brand kit** — named palette, heading/body font pairing, stored per project and remembered for new projects.
6. **Honest export** — PNG, JPEG, WebP, SVG, PDF and a portable Project JSON. Every export button produces a real file.

## Feature expectations we consciously did not copy

- **AI image generation, background removal, object removal and upscaling** — require paid models and raise licensing questions; left out of this release and labelled as such in the UI.
- **Real-time collaboration / comments** — needs a backend; out of scope for a local-first build.
- **Licensed stock libraries** — everything visual in PIXELFORGE is generated in code or uploaded by the user.
- **Cloud font marketplaces** — fonts are loaded from Google Fonts at runtime (not bundled) and the editor falls back gracefully offline.

## Positioning summary

PIXELFORGE sits between Canva's approachability and Photoshop's layer/correction depth, with tldraw/Excalidraw's open-source and local-first ethics. The wedge is simple: **an MIT-licensed studio that opens instantly, works offline after first load, never uploads your projects, and exports real files.**
