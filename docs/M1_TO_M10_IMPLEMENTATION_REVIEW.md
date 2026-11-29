# Reverse — M1 to M10 implementation review

Short review of what was implemented against `REVERSE_COMPLETE_IMPLEMENTATION_GUIDE.md`.  
Schema today: **DesignDocument v5** (multi-page). Database: IndexedDB `reverse-engineered`.

---

## M1 — Canonical transform model + migration

**Goal:** Reliable left/top/scale/flip/rotation round-trip for every node type.

**Implemented**
- Explicit transform on every node: `scaleX`, `scaleY`, `flipX`, `flipY`, `angle`
- Base geometry kept separate from scale (no folding scale into width/fontSize on save)
- Origin conventions documented (text vs centre-origin shapes)
- Migration from older stored docs into the current transform shape
- Validation for transform fields

**Key files**
- `src/lib/designSchema.ts`
- `src/lib/fabricBridge.ts`
- `src/lib/migrations.ts`
- `src/lib/validateDesign.ts`

---

## M2 — Recursive group scene graph

**Goal:** Nested groups survive edit / save / reload.

**Implemented**
- Groups store recursive `children[]` (not opaque Fabric snapshots)
- Scene helpers: visit / map / find / clone-with-fresh-ids / world bounds
- Group serialize/hydrate through Fabric bridge
- Group/ungroup commands with stable IDs

**Key files**
- `src/lib/sceneGraph.ts`
- `src/lib/fabricBridge.ts`
- `src/lib/commands.ts`
- `src/lib/fabricBridge.groups.test.ts`

---

## M3 — Asset storage + nondestructive crop

**Goal:** Images don’t embed huge binaries; crop/fit survive reload.

**Implemented**
- IndexedDB `assets` store; designs reference `assetId`
- `ImageObject`: natural size, frame size, `fit` (`contain` | `cover` | `stretch`), `crop`
- Materialize legacy embedded/`legacySrc` into assets
- Missing-asset placeholder + relink/replace preserving frame where possible
- Crop insets + fit applied in Fabric bridge

**Key files**
- `src/lib/assets.ts`
- `src/lib/designSchema.ts` (image model)
- `src/lib/fabricBridge.ts`
- `src/components/Inspector.tsx` (crop/fit UI)

---

## M4 — IndexedDB save / recovery reliability

**Goal:** Saves commit under load; conflicts are visible.

**Implemented**
- Coalesced writer (single in-flight write, latest wins)
- Debounced autosave + immediate persist (Save / Ctrl+S / leave)
- Multi-tab conflict detection via `updatedAt` + BroadcastChannel
- Conflict banner: reload other version vs overwrite
- JSON backup download path

**Key files**
- `src/lib/coalescedWriter.ts`
- `src/lib/designSave.ts`
- `src/lib/db.ts`
- `src/store/editorStore.ts`

---

## M5 — Layout swap + export honesty

**Goal:** No silent text loss on layout swap; PDF limitations clear.

**Implemented**
- Layout swap planning: match by field key → role → order → manual
- Unmatched copy policies (`omit` with confirm, or keep as extra)
- Preview of mapping before apply
- Flattened PDF (faithful raster) vs vector PDF with documented limits
- Export UI warns before vector mode

**Key files**
- `src/lib/layoutSwap.ts`
- `src/lib/exportPdf.ts`
- `src/components/TemplateStudio.tsx`
- `src/components/Toolbar.tsx`

---

## M6 — Composition DNA v2

**Goal:** Structure vs content separated; reflow warns instead of silent distortion.

**Implemented**
- DNA v2: structure genes, content payloads, constraints, relationships
- Extract DNA from a design; reflow into other presets
- Reflow pack (multi-size variants), hierarchy twin, DNA copy/transplant
- Role inference + annotate roles
- Balance radar / haunt overlays in Composition Lab

**Key files**
- `src/lib/compositionLab.ts`
- `src/lib/geometry.ts`
- `src/components/CompositionLab.tsx`
- `src/components/CanvasOverlays.tsx`

---

## M7 — Design QA Engine

**Goal:** Deterministic, actionable findings (not vague “AI taste”).

**Implemented**
- Rule engine: off-canvas, unsafe margin, tiny text, contrast (when solid bg measurable), collisions, brand colour, image fit, etc.
- Evidence on each issue (measured vs expected, confidence)
- Fix / Ignore actions (`applyQaFix`)
- Composition Lab **Quality** tab

**Key files**
- `src/lib/designQa.ts`
- `src/components/CompositionLab.tsx`
- `src/lib/designQa.test.ts`

---

## M8 — Multi-page editor + export

**Goal:** Carousel / multi-page workflows.

**Implemented**
- Schema **v5**: `pages[]` + `activePageId`; width/height/background/objects mirror active page
- Migration wraps single-page docs into one page
- Pages panel: add / duplicate / delete / rename / reorder / switch
- Page-structure undo/redo
- Export current page or all pages (PNG + flattened PDF)
- Assets materialized across all pages

**Key files**
- `src/lib/designPages.ts`
- `src/lib/designSchema.ts`
- `src/components/PagesPanel.tsx`
- `src/store/editorStore.ts` (page ops)
- `src/lib/exportPdf.ts` (`exportDocumentPdf`, `exportDocumentRasters`)

---

## M9 — Text controls, crop/frames, layout guides

**Goal:** Core social-editor parity improvements.

**Implemented**
- Text uses Fabric **Textbox** (wrapping) with `boxWidth`, `lineHeight`, `charSpacing`, `fontStyle`, `underline`
- Inspector: B / I / U, box width, line height, letter spacing, text style presets (Title / Subtitle / Body / Label / CTA)
- Image: frame W/H edits (re-apply fit), focal pan for crop
- Layout guides (centre + safe margin) + Snap toggle
- Smart-guide lines while snapping; hold **Alt** to bypass snap

**Key files**
- `src/lib/designSchema.ts` (`TextObject` extras, `TEXT_STYLE_PRESETS`)
- `src/lib/fabricBridge.ts` / `src/lib/commands.ts`
- `src/components/Inspector.tsx`
- `src/components/CanvasOverlays.tsx`
- `src/components/Toolbar.tsx` (Snap / Guides)

**Deferred (guide listed later):** full rulers, draggable custom guides, multi-cell grids, vector masks, rich-text runs, font marketplace.

---

## M10 — Bulk Create

**Goal:** Data-driven variants from a master + CSV; QA per output.

**Implemented**
- Local CSV/TSV paste → parse → map columns to field keys (layer `name` / roles)
- Preview rows before generate
- Generate clones into IndexedDB (master unchanged)
- Optional multi-preset output via Composition DNA reflow
- Batch QA report + regenerate failed rows only
- Route `/bulk`; Hub entry + per-design “Bulk Create”

**Key files**
- `src/lib/bulkCreate/` (`dataImport`, `fieldMapping`, `rowValidation`, `generateVariants`, `batchReport`)
- `src/pages/BulkCreatePage.tsx`
- `src/App.tsx` (`/bulk`)
- `src/pages/Hub.tsx` (links)

**Deferred:** XLSX, ZIP export pack, cloud sheets.

---

## Quick map — where to click in the app

| Area | Where |
|------|--------|
| Editor | `/edit/:id` |
| Pages strip | Above canvas |
| Composition Lab / DNA / QA | Right panel tabs |
| Snap / Guides | Toolbar |
| Text + image frame/crop | Properties (Inspector) |
| Layout swap / brand tools | Template Studio |
| Bulk Create | `/bulk` or Library → Bulk Create |

---

## Test / build snapshot (at M10)

- Unit tests: **70 passed**
- `npm run build` green

---

## Later milestones

- **M11** — User validation kit (see `VALIDATION_PLAYBOOK.md`, route `/validate`)  
- **M12** — Cloud, collaboration, AI — only if M11 demand justifies it  

---

*Generated for review of local Reverse milestones M1–M10.*
