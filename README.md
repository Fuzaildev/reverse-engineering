# Reverse

Open-source, local-first social graphics editor. Create Instagram posts, stories, YouTube thumbnails, and X posts in the browser — then export PNG/JPG/PDF.

Built clean-room from common design-editor UX patterns. No proprietary code or reverse engineering of commercial products.

## Features

- Presets: Instagram post / story, YouTube thumbnail, X post
- Text, rectangles, circles, image upload, solid backgrounds
- Original JSON templates + Prompt Studio
- Layers, undo/redo, zoom, advanced edit, Template Studio, Composition Lab
- PNG/JPG export at 1× and 2×; PDF helper
- Designs saved in IndexedDB (no account)

## Quick start

```bash
node --version   # expect Node 22+
npm --version
npm ci
npm run dev
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Local Vite dev server |
| `npm run build` | Typecheck + production build |
| `npm run lint` | Oxlint |
| `npm run test` | Unit tests (Vitest) |
| `npm run test:e2e` | Browser smoke tests (Playwright) |
| `npm run ci` | Lint + unit tests + build |

First browser-test run needs Chromium once:

```bash
npx playwright install chromium
```

## Stack

Vite · React · TypeScript · Fabric.js · Zustand · pdf-lib · Vitest · Playwright

## Development status

Foundation work follows [`docs/REVERSE_COMPLETE_IMPLEMENTATION_GUIDE.md`](docs/REVERSE_COMPLETE_IMPLEMENTATION_GUIDE.md). Current focus: document fidelity (M0–M5) before Composition DNA v2 and Bulk Create.

See [`docs/WHAT_WE_BUILT.md`](docs/WHAT_WE_BUILT.md) for the feature inventory. Design direction is in [`docs/REVERSE_DESIGN_DIRECTION_V2.md`](docs/REVERSE_DESIGN_DIRECTION_V2.md).

## License

MIT
