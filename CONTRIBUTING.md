# Contributing to MYRIAD PIXELFORGE

Thanks for wanting to help. The project is a client-only React + TypeScript + Fabric.js app, so the whole
edit → test loop runs locally.

## Set up

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest, runs in Node
npm run typecheck
npm run build
```

## Ground rules

1. **Only show features that work.** Don't add buttons for things that are not implemented. If a feature is
   partial, say so in its help text and in `docs/feature-matrix.md`.
2. **Pure logic goes in `src/lib/`.** Tests must not import `fabric` or touch the DOM. Pixel maths,
   filtering, parsing and formatting belong in pure functions that take and return plain data.
3. **One canvas owner.** `EditorEngine` (`src/editor/engine.ts`) owns Fabric objects. React components read
   `EditorSnapshot` and call engine methods; they never rebuild canvas objects from props.
4. **Add tests for logic.** New sliders need bounds tests; new parsers need junk-input tests; new ranking
   needs order tests. Aim for the smallest test that would have caught the bug.
5. **Respect the design language.** Dark precision-editor look; use the CSS variables in
   `src/styles/base.css`; append new rules at the end of the relevant stylesheet. Do not remove the
   "Design-rules pass" blocks.
6. **No private APIs.** Integrate only documented public APIs (e.g. Openverse, a user-supplied
   OpenAI-compatible endpoint). Never scrape or proxy a commercial product.
7. **No secrets.** Never commit API keys. The AI key is held in memory only.

## Pull requests

- Keep a PR focused on one feature or fix.
- Update `docs/feature-matrix.md` (status), `CHANGELOG.md` (Unreleased section) and any affected doc.
- If your change touches canvas rendering and you could not check it in a browser, say so in the PR
  description and list what you did check (type-check, unit tests, build).
- By contributing you agree your work is licensed under the MIT licence.

## Good first issues

- Self-host the 8 font families as woff2 subsets.
- Add a Web Worker for `runPixelJob` on images above a few megapixels.
- SVG import with DOMPurify + `fabric.loadSVGFromString`.
- More collage layouts, text presets or original templates (with preview art).
- More tests for `image-ops.ts` edge cases (1×1 images, transparent borders, non-square rotations).
