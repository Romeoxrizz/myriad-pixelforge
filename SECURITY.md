# Security policy

## Supported versions

The latest release on the main branch receives security fixes.

## Reporting a vulnerability

Please report issues privately to the maintainers (for example through a private issue or GitHub security
advisory on the repository) rather than in a public issue. Include the affected version, browser, steps to
reproduce and impact. We aim to acknowledge within a few days.

## Security model

- **Client-only.** There is no backend. Projects, uploads and the brand kit stay in the visitor's browser
  (IndexedDB / localStorage). Nothing is uploaded by PIXELFORGE itself.
- **AI Studio.** The user supplies the endpoint URL, model and API key. The key is kept in React state for
  the session only, is never persisted and is sent only to that endpoint. AI output (JSON and text) is
  treated as untrusted input: it is parsed defensively and sanitised by `sanitizeGeneratedDesign` /
  `sanitizePalette` before it becomes canvas objects.
- **Imported project files.** `normalizeImportedProject` validates and normalises untrusted JSON before it
  is loaded; canvas JSON is re-validated by Fabric on load.
- **Stock photos.** Openverse results are parsed defensively (`sanitizeStockPhoto`); only http(s) image URLs
  are accepted.
- **Known limits.**
  - Imported or stock images are rendered on a canvas; remote servers must allow CORS for pixel-level tools
    (Auto enhance / Remove background). Images that block canvas reads trigger a clear error instead of
    silent data loss.
  - Imported project JSON can contain data URLs that are loaded as images. Only open project files you
    trust.
  - The recommended Content-Security-Policy in `docs/deployment.md` should be applied on the host. Vite's
    dev server is not hardened for public exposure.
  - Variation in how browsers decode malformed image files is out of scope; keep the browser up to date.
