# Reverse — Complete Implementation & Canva-Parity Guide

**Prepared:** 20 November 2026  
**Project:** Reverse (`Fuzaildev/reverse-engineering`)  
**Reviewed input:** Uploaded `reverse-engineering-main.zip` and `reverse_code_audit.md`  
**Guide type:** Source-grounded engineering plan + public Canva feature comparison  
**Important:** This is an implementation plan. It does not claim that the changes have already been made or tested.

---

## 0. The decision: what Reverse should become

Do not attempt to recreate all of Canva in one project. Canva is a broad visual communication suite. Your current product is a local-first social graphics editor with a promising composition system.

The realistic product target should be:

> **Reverse is a local-first social design and production workspace: create editable graphics, intelligently adapt their composition to multiple formats, validate production quality, and generate campaign variants.**

This gives Reverse a clear path:

1. **Reliability:** designs must survive every save, reload, transform, group, copy, reflow and export operation.
2. **Editor parity:** provide the core workflow users expect from a modern social-design editor.
3. **Production parity:** support multi-format outputs, reusable brand rules and data-driven batches.
4. **Differentiation:** make Composition DNA and explainable Design QA the centre of the product.
5. **Expansion:** add accounts, collaboration, publishing and richer AI only after the local product is dependable and users validate the need.

### The most important rule

**Do not add another large feature until the current document model can preserve every supported object exactly.** A visually impressive editor that changes a design after save/reload is not production-ready.

---

# Part I — Current state and priorities

## 1. What is already in the uploaded source snapshot

The archive contains the core application, 31 TypeScript/TSX source files, 14 template definitions, Canva and Photopea research notes, and the following declared stack:

| Area | Current implementation |
|---|---|
| Frontend | React 19 + TypeScript |
| Build | Vite |
| Canvas | Fabric.js 7 |
| State | Zustand 5 |
| Local persistence | IndexedDB |
| PDF | pdf-lib |
| Routing | React Router |
| Design workflow | Landing, create hub, editor |
| Editor | Text, rectangle, circle, ellipse, image, selection, layers, zoom, undo/redo |
| Advanced editing | Align/distribute, rotate, flip, nudge, shadows, blend modes, style copy/paste, lock controls |
| Prompt workflow | Local prompt parsing and template-based generation |
| Composition | Roles, DNA extraction, balance heuristic, reflow, hierarchy twin, transplant |
| Template workflow | Find/replace, theme apply/shuffle, role selection, auto-fit, layout swap, role-based copy, palette operations |
| Export | PNG/JPG and a custom PDF helper |

The uploaded snapshot does **not** contain an account API, cloud collaboration service, cloud storage, or an AI provider integration. That matches the local-first scope described in your project notes.

### Source map to keep in mind

```text
src/
  App.tsx
  pages/
    LandingPage.tsx
    Hub.tsx
    EditorPage.tsx
  canvas/
    FabricCanvas.tsx
  components/
    PromptStudio.tsx
    CompositionLab.tsx
    TemplateStudio.tsx
    CommandPalette.tsx
    Toolbar.tsx
    Inspector.tsx
    LayersPanel.tsx
    CanvasOverlays.tsx
    DesignPreview.tsx
  lib/
    designSchema.ts
    fabricBridge.ts
    compositionLab.ts
    templateStudio.ts
    advancedEdit.ts
    commands.ts
    brandKit.ts
    promptDesign.ts
    db.ts
    exportPdf.ts
    presets.ts
    fonts.ts
  store/
    editorStore.ts
  templates/
    index.ts
    layouts.ts
docs/
  research/
    canva/*.md
    photopea/rea-findings.md
```

## 2. Prioritised issue list

### P0 — fix before adding major features

| Priority | Finding from the source audit | Main files |
|---|---|---|
| P0.1 | Text scale is not fully stored in the document model; flips are applied in Fabric but not represented consistently in the schema | `designSchema.ts`, `fabricBridge.ts`, `advancedEdit.ts` |
| P0.2 | Object transform representation differs by type; circles can lose non-uniform scale information | `designSchema.ts`, `fabricBridge.ts` |
| P0.3 | Groups are stored as Fabric snapshots, but several operations do not recurse into children; DNA reflow can turn a group into a rectangle fallback | `designSchema.ts`, `fabricBridge.ts`, `compositionLab.ts`, `templateStudio.ts`, `commands.ts`, `LayersPanel.tsx` |
| P0.4 | DNA geometry uses guessed text width and a fixed 240×240 image baseline | `compositionLab.ts` |
| P0.5 | Image reflow uses one scale for both axes and can distort non-square media | `compositionLab.ts` |
| P0.6 | IndexedDB writes resolve on the request success event rather than waiting for transaction completion | `db.ts` |
| P0.7 | No automated test suite or reproducible lockfile was included in the uploaded archive | `package.json`, repository root |

### P1 — fix before calling the editor production-ready

| Priority | Finding | Main files |
|---|---|---|
| P1.1 | Layout swap and role-based copy can lose or duplicate copy when role mapping is ambiguous | `templateStudio.ts`, `compositionLab.ts` |
| P1.2 | The current balance/Atelier score is a heuristic, not a validated design-quality or accessibility score | `compositionLab.ts`, `CompositionLab.tsx` |
| P1.3 | PDF output does not preserve all editor rendering characteristics; custom font embedding, non-ASCII text and some effects need work | `exportPdf.ts` |
| P1.4 | Current layers are primarily top-level; group children are not exposed as a complete nested layer tree | `LayersPanel.tsx`, scene-model work |
| P1.5 | Image data is carried as source strings in the design model; move large binary data into a dedicated IndexedDB asset store | `designSchema.ts`, `db.ts`, `fabricBridge.ts` |
| P1.6 | README is behind the actual product and should explain all current phases accurately | `README.md`, `WHAT_WE_BUILT.md` |

**Static-audit limitation:** the audit inspected source code. It did not independently replay the historical browser-verification steps. Build, lint and runtime status were not confirmed because dependency installation timed out in the audit environment.

---

# Part II — Fix the foundation first

## 3. Phase 5A — Document fidelity and stability

**Goal:** every supported object must look and behave the same before and after save/reload, copy/paste, undo/redo, grouping, reflow and export.

**Do not begin multi-page editing, collaboration or AI image tools until Phase 5A passes its acceptance suite.**

### 5A.0 — Create a reproducible baseline

**Files to add/update**

- Root `.gitignore`
- Root `package-lock.json` (or choose one package manager and commit its lockfile)
- `package.json`
- `README.md`
- `tests/` or colocated `*.test.ts` files
- `.github/workflows/ci.yml`

**Actions**

1. Select one package manager. For the current npm scripts, npm + `package-lock.json` is the simplest choice.
2. Commit the lockfile so every developer and CI run uses the same dependency graph.
3. Add `.gitignore` entries for `node_modules`, `dist`, local environment files, test outputs and editor/OS files.
4. Confirm that `.env*` files, credentials, private designs and generated exports are not committed.
5. Run and record the baseline commands on your machine:

```bash
node --version
npm --version
npm ci
npm run lint
npm run build
```

6. Add scripts for unit tests and browser tests only after selecting the test tools.
7. Record existing warnings and errors before changing application logic. This prevents old errors from being mistaken for regressions.

**Suggested test tools**

- Vitest for pure functions: schema migrations, role inference, geometry, reflow mapping, colour calculations.
- Playwright for browser-level editor workflows: create, edit, save, reopen, export.
- React Testing Library only where component interaction tests add value.

Do not add all testing libraries automatically. Add the minimum dependencies that the project actually uses.

**Done when**

- A clean checkout installs from the lockfile.
- Lint and build run reproducibly.
- CI runs install, lint, build and tests.

### 5A.1 — Replace the inconsistent transform model with one canonical contract

**Files**

- `src/lib/designSchema.ts`
- `src/lib/fabricBridge.ts`
- `src/lib/advancedEdit.ts`
- `src/store/editorStore.ts`

**Problem in the current model**

The schema uses `left`/`top` and type-specific geometry. Text does not persist scale in the same way as images; rectangles fold scale into width/height; circles only use X scale when serialising radius; flips are not represented in the canonical schema. The result is that a visual transform can be lost or interpreted differently depending on object type.

**Recommended model**

Use one transform contract for every object. The example below is a design direction, not a drop-in patch; adapt it carefully to the existing Fabric origin behaviour.

```ts
export interface NodeTransform {
  // Canonical coordinates use the centre of the object's local frame.
  x: number
  y: number
  width: number
  height: number
  rotation: number // degrees
  scaleX: number
  scaleY: number
  flipX: boolean
  flipY: boolean
}

export interface DesignNodeBase {
  id: string
  type: DesignObjectType
  transform: NodeTransform
  opacity: number
  visible: boolean
  locked: boolean
  name: string
  role: LayerRole
  blendMode: BlendMode
  shadow: LayerShadow | null
  stroke?: string
  strokeWidth?: number
}
```

**Rules**

1. Choose and document the origin convention once. Do not mix top-left, centre and text-alignment origins in the stored model.
2. Store base geometry and scale separately. Do not sometimes fold scale into width and sometimes preserve scale.
3. Preserve rotation and flips on every node type.
4. Preserve text box width/height separately from font size. Text box width is not interchangeable with measured glyph width.
5. Preserve image crop separately from image display frame.
6. Never store a Fabric object instance in the document. Fabric is the rendering/editing adapter; the document model is the application format.
7. Add validation for finite coordinates, positive dimensions, valid IDs, supported blend modes and valid node-specific properties.

**Migration**

The current document has `version: 1`. Create an explicit v1 → v2 migration. Do not simply change the type and assume old IndexedDB records already match it.

- Keep the document schema version separate from the IndexedDB database version.
- Migrate every stored design when it is loaded or in a controlled upgrade pass.
- Preserve an untouched backup/copy during migration until validation succeeds.
- If a record cannot migrate, show a recoverable error and allow exporting the original data rather than silently dropping it.

**Files to add**

- `src/lib/migrations.ts`
- `src/lib/validateDesign.ts`
- `src/lib/designSchema.test.ts`
- `src/lib/fabricBridge.test.ts` or a browser round-trip test suite

**Acceptance tests**

Create fixtures for text, rect, circle, ellipse, image and group. For each fixture:

1. Create it in the editor.
2. Apply non-uniform scale (for example X 1.4, Y 0.7).
3. Rotate it (for example 27°).
4. Flip X and Y independently.
5. Lock/unlock and hide/show it.
6. Serialize it.
7. Save it to IndexedDB.
8. Reload it from IndexedDB.
9. Hydrate Fabric from the document.
10. Compare geometry and rendered output within a defined pixel tolerance.

**Pass condition:** no transform silently disappears; no shape changes dimensions unexpectedly; no unsupported value is silently converted into a different type.

### 5A.2 — Make Fabric serialisation and hydration symmetric

**File:** `src/lib/fabricBridge.ts`

Currently the bridge has separate conversion branches. Keep that design, but make the mapping symmetrical and testable.

**Implement**

1. A single `designNodeToFabric(node)` adapter per object type.
2. A single `fabricToDesignNode(object)` adapter per object type.
3. A consistent custom property set for IDs, roles, names and locks.
4. A deliberate list of supported Fabric properties to preserve; do not serialise arbitrary editor-only state.
5. A structured result for unsupported objects or load failures. Do not silently return `null` without telling the user which object failed.
6. Use the same coordinate and scale rules on both paths.
7. Restore object order from the canonical `objects` order.

**Important:** Fabric's `toObject()` is useful for rendering details, but it should not be the canonical definition of a Reverse document. It is version-dependent and makes the app's file format tightly coupled to one canvas library.

**Done when**

- Round-trip tests pass for every supported object.
- Every imported object either renders correctly or produces a visible, actionable unsupported-object warning.
- Layer order after reload is identical to saved order.

### 5A.3 — Replace opaque group snapshots with a recursive scene graph

**Files**

- `src/lib/designSchema.ts`
- `src/lib/fabricBridge.ts`
- `src/lib/commands.ts`
- `src/lib/compositionLab.ts`
- `src/lib/templateStudio.ts`
- `src/components/LayersPanel.tsx`
- `src/store/editorStore.ts`

**Current problem**

Groups are stored as a Fabric snapshot. Some code sees a group as a group, but many template operations loop only over `doc.objects`. DNA reflow has no proper group reconstruction branch; a group can fall through to a rectangle fallback. This is a data-loss risk.

**Recommended structure**

```ts
export interface GroupNode extends DesignNodeBase {
  type: 'group'
  children: DesignNode[]
}
```

Children should use coordinates local to the group. Group transforms apply to the group frame. The bridge converts between Reverse's recursive scene graph and Fabric groups.

**Add shared recursive utilities**

Create `src/lib/sceneGraph.ts` with functions such as:

```ts
visitNodes(nodes, visitor)
mapNodes(nodes, mapper)
findNode(nodes, id)
collectNodeIds(nodes)
cloneNodeWithFreshIds(node)
getWorldTransform(node, ancestors)
getWorldBounds(node, ancestors)
flattenVisibleNodes(nodes)
```

These utilities must be the only way feature code traverses nested elements. Do not write a different one-off recursive implementation inside each panel.

**Update every feature to use the visitor**

- Find/replace text.
- Rewrite text by role.
- Role selection.
- Palette extraction and colour replacement.
- Brand theme application.
- Lock/unlock roles.
- Copy/paste.
- Delete/duplicate.
- Layer visibility and reorder.
- Composition DNA extraction and reflow.
- Export.

**Copy/paste rule**

When a group is copied, every descendant receives a new ID. Never change only the group ID while leaving child IDs duplicated.

**Layers panel rule**

Display a nested tree with expand/collapse, child selection, visibility, lock state, and reorder. Keep the current simple top-level layout as a fallback until recursive grouping works end-to-end.

**Acceptance test**

Create a group containing text, an image and multiple shapes; nest another group inside it; save/reload; duplicate; copy/paste; ungroup; run find/replace; replace a colour; run DNA extraction and reflow; export. No child disappears, becomes a placeholder rectangle, or reuses another node's ID.

**Temporary fallback:** if a full recursive scene graph is too large for one change, disable DNA/reflow on grouped designs and show a clear warning. Never pretend a group was faithfully transformed when it was not.

### 5A.4 — Fix image sizing, cropping and asset storage

**Files**

- `src/lib/designSchema.ts`
- `src/lib/fabricBridge.ts`
- `src/lib/db.ts`
- Add `src/lib/assets.ts`
- `src/components/Inspector.tsx`
- Add image/frame UI components when ready

**Current problem**

DNA extraction and placement assume a 240×240 image baseline. Non-square images can be distorted, and large image data URLs can inflate design records.

**Build a separate local asset store**

IndexedDB should contain:

- `designs`: document JSON and metadata.
- `assets`: original image/video blobs and asset metadata.
- Optional `thumbnails`: generated preview blobs.

A document image node should reference `assetId`, not embed a large base64 string in the document. Keep metadata such as original width, height, MIME type, file size and checksum.

**Recommended media model**

```ts
interface ImageNode extends DesignNodeBase {
  type: 'image'
  assetId: string
  fit: 'contain' | 'cover' | 'stretch'
  crop: {
    x: number
    y: number
    width: number
    height: number
  }
}
```

Define crop values relative to the source image or the frame and document the convention. Do not mix the two.

**Implement**

1. Read the source's actual intrinsic dimensions.
2. Preserve aspect ratio by default.
3. Support contain and cover explicitly.
4. Add crop editing as a separate state, not a destructive resize.
5. Keep the original asset so users can re-crop later.
6. Revoke temporary object URLs when no longer needed.
7. Handle missing assets with a visible placeholder and relink option.
8. Keep asset persistence independent from the canvas component lifecycle.

**Acceptance tests**

Use portrait, landscape, square, transparent PNG and large photo samples. Resize/reflow/export each. No unexpected stretching, missing source media or excessive repeated image payload in the design record.

### 5A.5 — Make IndexedDB saves dependable

**File:** `src/lib/db.ts`  
**Related:** `src/store/editorStore.ts`

The current `saveDesign()` resolves on the individual `put()` request's success event. The transaction may not yet have committed. Resolve only after the transaction's `complete` event and reject on transaction error/abort.

**Implement**

1. Await transaction completion for read-write operations.
2. Handle `onerror`, `onabort` and `onversionchange`.
3. Add an explicit IndexedDB upgrade path for new object stores/indexes.
4. Debounce autosave, but keep a pending-save flag.
5. Flush pending saves before navigating away or closing the editor when possible.
6. Avoid overlapping writes to the same document; queue or coalesce the latest state.
7. Show states such as `Saving…`, `Saved`, and `Save failed — retry`.
8. Do not show “Saved” until the transaction is committed.
9. Add backup/export of a document JSON file.

**Acceptance tests**

- Rapidly change an object many times; confirm the final state is saved.
- Refresh during/just after a save; confirm the last committed version opens.
- Simulate quota/storage failure; confirm a clear error and recovery path.
- Open two tabs and test conflict behaviour. Until cross-tab conflict handling exists, detect a newer external update and warn rather than silently overwriting it.

### 5A.6 — Fix layout-swap content preservation

**Files:** `src/lib/templateStudio.ts`, `src/lib/compositionLab.ts`, `src/components/TemplateStudio.tsx`

**Current risk**

Role-based mapping is heuristic. If the source has several headlines or a target has fewer matching slots, content can be duplicated or lost.

**Implement an explicit mapping preview**

1. List every source text node.
2. List every destination text slot.
3. Match by stable semantic field key first, role second, and position/order only as a last resort.
4. Show a mapping table before applying the operation.
5. Highlight source text with no destination slot.
6. Highlight destination slots with no source content.
7. Require a user decision for unmatched copy: keep as extra element, omit with confirmation, or manually map.
8. Keep the source document unchanged and generate a new variant.
9. Add a before/after copy report.

**Acceptance tests**

Test documents with 0, 1, 2 and 5 headline-like text nodes; repeated CTA roles; empty text; long copy; group-nested text. No source text may disappear without a visible confirmation.

### 5A.7 — Correct the score and build real QA primitives

**File:** `src/lib/compositionLab.ts`  
**UI:** `src/components/CompositionLab.tsx`

The current `analyzeBalance()` uses an approximate optical mass, a simple luminance difference, centroid drift and edge pressure. It can be useful as a visual-balance heuristic, but it is not a validated quality score. In particular, the current contrast calculation is not WCAG relative-luminance contrast.

**Change the language now**

- Rename the current result to `Balance heuristic` or `Composition balance estimate`.
- Remove the “Ship-ready” label until a real QA system backs it.
- Show what influenced the heuristic (mass centre, edge pressure and estimated balance).
- Do not imply accessibility compliance from the current score.

Build Design QA as separate deterministic rules in Phase 5C below.

### 5A.8 — Make PDF export honest and reliable

**File:** `src/lib/exportPdf.ts`

**Current issues from the static audit**

- Custom fonts are not currently embedded.
- Non-ASCII characters are replaced with question marks in the existing path.
- Some canvas effects are omitted by the custom PDF renderer.

**Recommended export modes**

1. **PDF Standard (flattened):** render each page at a high-quality raster size and embed it. This is the reliable fidelity mode, but text will not remain selectable.
2. **PDF Print (hybrid/vector):** use vector/text paths where reliable; rasterise only effects or content that cannot be represented correctly. Clearly document unsupported content.
3. **PNG/JPG:** continue using the canvas render path, but add output dimensions, transparent-background option for PNG, page selection and clear quality settings.
4. **SVG:** add only after the scene model has a deterministic SVG renderer and a compatibility test suite.

If embedding fonts in PDFs, check each font's licence and use a supported font embedding pipeline. Do not silently substitute fonts.

**Acceptance tests**

- Latin and non-Latin text.
- Custom and fallback fonts.
- Shadows, stroke, transparency and blend modes.
- Rotated objects and images.
- Multi-page documents when implemented.
- Compare exported output against editor reference screenshots.

---

# Part III — Composition DNA v2

## 4. Phase 5B — Make Composition DNA a dependable layout system

**Goal:** transform a design into another aspect ratio without losing its meaning, structure, content or media quality.

### 5B.1 — Use measured geometry, not guesses

**File:** `src/lib/compositionLab.ts`  
**Add:** `src/lib/geometry.ts`, `src/lib/sceneGraph.ts`

Replace:

- text width estimated from `text.length × fontSize × 0.52`;
- one-line text height estimates;
- the fixed 240×240 image assumption;
- the fixed 80×80 group fallback;
- unrotated bounds for rotated objects.

Use the actual dimensions from the document node or measured Fabric object. Text geometry must include box width, measured height, font family, font size, weight, line height and letter spacing when supported.

For a rotated rectangular frame, compute its axis-aligned bounds from its unrotated width/height and angle. For groups, compute bounds from transformed descendants. Keep local bounds and world bounds distinct.

### 5B.2 — Separate layout structure from content

The DNA should no longer use `source: obj` as the only way to carry everything through the transformation.

Create separate records:

- **Composition structure:** hierarchy, groups, element roles, normalized bounds, alignment and spacing relationships.
- **Content payload:** text, asset reference, brand tokens, and text style.
- **Constraints:** minimum size, maximum size, safe area, aspect-ratio preference, keep-together rules and allowed overflow/crop behaviour.

Example conceptual DNA gene:

```ts
interface CompositionGene {
  sourceNodeId: string
  role: LayerRole
  nodeType: DesignObjectType
  parentId?: string
  zOrder: number
  normalizedFrame: { x: number; y: number; width: number; height: number }
  rotation: number
  aspectRatio: number
  constraints: {
    keepAspectRatio?: boolean
    minWidth?: number
    minHeight?: number
    safeArea?: boolean
    keepWithParent?: boolean
    allowCrop?: boolean
  }
  contentRef: string
}
```

This is an architectural sketch; refine it to match the final schema.

### 5B.3 — Preserve relationships, not only role anchors

The current reflow blends the source position with hard-coded role anchors. Keep role anchors as optional hints, not the entire layout algorithm.

Extract relationships such as:

- headline aligned with subhead left edge;
- CTA below body copy;
- logo anchored to top-left safe zone;
- media frame aligned to the right of text group;
- related elements grouped and kept together;
- equal spacing between repeated badges;
- image aspect ratio preserved;
- title and subtitle maintain minimum vertical gap.

A relationship should be explicit and inspectable. Do not infer all relationships from roles alone.

### 5B.4 — Add a deterministic reflow pipeline

Build the reflow engine as ordered, testable stages:

1. **Measure:** calculate actual source bounds and hierarchy.
2. **Classify:** assign or confirm semantic roles.
3. **Build relationships:** identify alignment, grouping and spacing constraints.
4. **Choose target layout:** select a layout strategy for the target aspect ratio.
5. **Place large structural elements:** background, image/media, major frame.
6. **Place text hierarchy:** headline, subhead, body and CTA.
7. **Apply constraints:** safe margins, minimum readable text size, image aspect ratio, keep-together relationships.
8. **Resolve collisions:** attempt deterministic moves/resizing in a fixed priority order.
9. **Validate:** run overflow, overlap and safe-zone checks.
10. **Present alternatives:** show 2–4 candidate variants, not one supposedly perfect result.
11. **Preview differences:** show what moved, scaled, cropped or changed hierarchy.
12. **Commit as a new document:** never overwrite the source by default.

Do not hide unresolved collisions. Flag them and let the user choose a correction.

### 5B.5 — Make text fitting reliable

For each text node:

- Measure actual text with the selected font loaded.
- Preserve explicit line breaks when the user added them.
- Support auto-wrap in a text box.
- Store min/max font-size policy for automated reflow.
- Reduce font size only within a defined range.
- Prefer changing line breaks or allocating more space before reducing a headline below its minimum.
- Never silently truncate copy.
- Show a warning when content cannot fit.

A long headline must not be “fixed” by shrinking it to unreadable text without user approval.

### 5B.6 — Preserve images and media

- Keep original source asset ID.
- Preserve original aspect ratio by default.
- Keep crop state separately from source image dimensions.
- Choose whether target reflow uses contain, cover or manual crop.
- Show focal point/crop preview when cover would cut off the subject.
- Never change a portrait image into a stretched square image.

### 5B.7 — Make Reflow Pack reversible and explainable

Each generated variant should retain:

- source design ID and source version;
- source DNA version;
- target preset/dimensions;
- node-to-node mapping;
- transformations made;
- any content that could not be mapped;
- QA issues after transformation;
- whether the user manually edited the result.

Add a Reflow Diff panel: moved, resized, rewrapped, recropped, hidden and unmatched elements.

**Acceptance tests**

- Reflow every template to each available preset.
- Reflow photos with landscape, portrait and square dimensions.
- Reflow long and short headlines.
- Reflow nested groups.
- Reflow multi-line body text.
- Verify text is not lost, IDs remain unique, media is not distorted, and warnings appear for unresolved collisions.

---

# Part IV — Canva-like editor parity

## 5. What Canva offers that Reverse should match

Canva's current public help and developer documentation describes a wider editor than the current Reverse snapshot. The table below compares capabilities relevant to a social graphics editor; it is not a claim that Reverse should reproduce every Canva product.

| Capability | Reverse snapshot | Canva public capability | Reverse priority |
|---|---|---|---|
| Editable text, shapes and images | Implemented, with transform limitations | Core editor elements | Keep and stabilise |
| Layers and stacking | Basic/top-level | Layers panel, groups and reordering | High |
| Group/ungroup | Implemented, but inconsistent in downstream operations | Groups can be managed as design elements | P0 fix |
| Exact resize/crop of media | Not complete in current schema | Resize and crop separately; crop can be revised | High |
| Frames and image placeholders | Not in current schema | Frames accept photos/videos and crop them | High |
| Text styling/effects | Basic text styling and layer shadow | Font controls, text effects such as outline/glow/curve | Medium-high |
| Photo adjustments and filters | Not in current schema | Adjust, filters, crop, retouch and AI photo tools | Medium; start with non-AI controls |
| Multiple pages per design | Single-page document model | Add, duplicate and delete pages | High for carousels and campaign sets |
| Resize one design to multiple formats | Reflow Pack exists, but geometry is heuristic | Magic Resize and format bundles | High after DNA v2 |
| Templates | 14 local templates | Large searchable template experience | Medium; improve library/search before cloud marketplace |
| Brand kit | Basic local brand kit | Brand kits and brand templates | Medium-high |
| Bulk data-driven generation | Not listed as implemented | CSV/XLSX/sheets and field-to-element mapping | High product opportunity after core stability |
| Design history | Undo/redo; no long-term version history documented | Version history and restore | Medium after storage model is stable |
| Sharing permissions/comments | Not in local-first scope | View/comment/edit permissions and comments | Later, requires backend |
| Collaboration | No realtime collaboration transport | Live updates and collaborative editing | Later, high complexity |
| Export | PNG/JPG, custom PDF | PNG/JPG/PDF and other formats including SVG, GIF, MP4, PPTX through Canva's export ecosystem | High for reliable PNG/JPG/PDF; other formats later |
| Social scheduling/publishing | Not in snapshot | Sharing and Content Planner integrations | Later; separate integration product |
| Full video editor | Not in snapshot | Video creation and editing | Out of initial scope |
| Docs/Sheets/Whiteboards | Not in snapshot | Part of Canva's wider Visual Suite | Out of scope |

**Important distinction:** Canva features are based on official public help and developer documentation. A capability being present in Canva does not mean that its internal implementation is public or that Reverse must use the same technology.

## 6. Phase 6 — Core editor parity for social graphics

Build these in the order below, after Phase 5A passes.

### 6.1 Multi-page documents

**Why:** social campaigns and carousels often need multiple pages in one document. Canva supports adding, duplicating and deleting pages.

**Files**

- `designSchema.ts` — introduce `pages[]` with stable page IDs and page-specific dimensions/backgrounds.
- `fabricBridge.ts` — hydrate and serialise the active page.
- `db.ts` — save the full design document.
- `EditorPage.tsx` — active-page state.
- Add `PagesPanel.tsx` or adapt `CanvasOverlays.tsx`.
- `exportPdf.ts` and raster export — export selected or all pages.

**Implementation**

1. Decide whether each page can have independent dimensions. Prefer yes, but constrain initial presets if mixed page sizes complicate the editor.
2. Store page objects separately; do not put page identity only in transient Fabric state.
3. Add, duplicate, delete, reorder and rename page operations.
4. Confirm undo/redo works across page changes.
5. Add thumbnail rendering and selected-page state.
6. Add a design-level export selection: current page, selected pages, all pages.

**Acceptance**

- Create a 5-page social carousel.
- Duplicate page 2, change only the copy, reorder pages.
- Save/reopen and confirm every page.
- Export all pages to PDF and individual images.
- Undo/redo page insertion, deletion and reorder.

### 6.2 Professional text controls

**Files:** `designSchema.ts`, `fabricBridge.ts`, `Inspector.tsx`, `Toolbar.tsx`, `fonts.ts`.

Add in order:

1. Text box width/height and reliable wrapping.
2. Line height and letter spacing.
3. Vertical alignment inside text box.
4. Font search, categories and favourites.
5. Text colour, background/highlight and opacity.
6. Bold/italic/underline/strikethrough where supported by font and text model.
7. Outline/stroke and shadow effects.
8. Preset text styles (title, subtitle, body, label, CTA).
9. Rich text runs (different styles within a single text object) only after basic text model is reliable.
10. Curved text/advanced text effects later.

**Do not turn every selection into a different ad-hoc object.** Use one consistent text node schema with explicit style properties and optional styled runs.

### 6.3 Image crop, frames and grids

**Files:** `designSchema.ts`, `fabricBridge.ts`, `Inspector.tsx`, new frame/media components.

Add:

- image crop mode with nondestructive crop;
- contain/cover fit;
- frame placeholders with clipping;
- rectangle, circle and selected vector masks;
- multi-cell grids with adjustable spacing;
- replace image while preserving frame/crop;
- focal point/crop position controls;
- rotate/flip/opacity and basic colour adjustments.

Build one frame system rather than implementing five unrelated clipping tricks. Store the frame separately from the source asset. Dropping new media into a frame should replace the asset while preserving frame geometry.

**Acceptance**

- Drag an image into a frame.
- Adjust crop without modifying the original asset.
- Replace image and retain crop settings when possible.
- Export and reload with exact crop.

### 6.4 Layout assistance: rulers, guides, snapping and grids

**Files:** `FabricCanvas.tsx`, `CanvasOverlays.tsx`, `advancedEdit.ts`, `Inspector.tsx`.

Add:

- rulers;
- draggable guides;
- safe-margin guides;
- centre and edge snapping;
- smart alignment indicators;
- equal spacing indicators;
- grid and snap settings;
- canvas background/workspace controls.

Snapping must be optional and should not make precision nudging impossible. Add a modifier key or setting to temporarily disable snapping.

### 6.5 More design primitives

Add after transform and group model stabilises:

- line and arrow;
- polygon/star;
- freeform vector path;
- SVG import with sanitisation;
- gradient fills;
- simple pattern fills.

Keep imported SVG sanitised and treat it as untrusted content. Provide a clear unsupported-feature message if an imported vector cannot be represented safely.

### 6.6 Template and asset library UX

**Files:** `Hub.tsx`, `DesignPreview.tsx`, `templates/index.ts`, `templates/layouts.ts`, `brandKit.ts`.

Improve before building a remote marketplace:

- search templates by keyword;
- filter by preset, category, mood, colour and tags;
- favourite and recently used templates;
- preview before opening;
- duplicate and save a user's design as a reusable template;
- local asset library with folders/collections;
- upload manager with thumbnail and file metadata;
- local fonts/brand assets organisation.

The 14 current templates are a useful seed set, not a competitive library. Quality and variety matter more than a large number of repetitive templates.

### 6.7 Export centre

**Files:** `Toolbar.tsx`, `fabricBridge.ts`, `exportPdf.ts`.

Build a dedicated Export dialog:

- PNG/JPG;
- scale/resolution;
- transparent PNG;
- selected page/all pages;
- file naming;
- PDF Standard and print mode;
- output preview and file-size estimate;
- warning list for missing fonts, low-resolution assets, unsupported effects and content outside bounds.

Add SVG/GIF/MP4/PPTX only when there is a clear implementation path and users need them. Canva supports several formats, but Reverse does not need all formats to be useful to social designers.

---

# Part V — Production and differentiation

## 7. Phase 5C — Design Quality Engine

This is a stronger product direction than adding random editor controls. The engine should check the editable document and explain each finding.

### 7.1 Rule categories

| Rule group | Checks | Auto-fix possibility |
|---|---|---|
| Geometry | Off-canvas objects, unsafe margins, clipping | Move/resize with preview |
| Text | Text overflow, clipped lines, excessively small text | Expand box, wrap, fit within limits |
| Contrast | Text/background contrast when background is measurable | Suggest approved colour or backing shape |
| Images | Low-resolution asset at target size, missing asset, unintended stretch | Replace or resize/crop suggestion |
| Layout | Accidental collisions, inconsistent alignment/spacing | Suggest alignment/distribution |
| Brand | Unapproved colours/fonts/logos, missing logo or disclaimer | Apply brand token or insert missing slot |
| Export | Unsupported effects, missing fonts, invalid size, missing pages | Explain and offer compatible export mode |
| Content | Missing CTA, required terms/date/price, text not populated | Flag; never invent legal/business copy |

### 7.2 Finding data model

```ts
interface DesignIssue {
  id: string
  ruleId: string
  severity: 'error' | 'warning' | 'info'
  status: 'open' | 'ignored' | 'fixed'
  nodeIds: string[]
  title: string
  explanation: string
  measured?: number | string
  expected?: number | string
  fixAction?: string
  confidence: 'high' | 'medium' | 'low'
}
```

Every warning must point to the affected element(s) and explain why it was triggered. Users must be able to ignore a deliberate overlap or decorative exception.

### 7.3 Important quality rules

- Use actual bounding boxes, not guessed character counts.
- Calculate rotated bounds correctly.
- Treat intentional overlays and backgrounds differently from accidental overlaps.
- Compute WCAG text contrast only when the actual foreground and background can be identified. If text sits on a complex image, do not claim a reliable pass from an average image colour.
- For WCAG 2.2 AA text contrast, the public W3C guidance specifies 4.5:1 for normal text and 3:1 for large text, subject to listed exceptions. Do not round a failing result up.
- Image resolution must be compared with the requested export size and displayed dimensions.
- Define platform-safe-area profiles as editable data, not hard-coded universal values. Social platform specifications can change.
- Separate objective checks (overflow, missing assets, output dimensions) from subjective composition advice (balance, hierarchy, whitespace).

### 7.4 UI

Extend the existing Composition Lab with tabs:

- **Structure:** composition hierarchy, roles and relationships.
- **Balance:** current experimental visual-balance estimate.
- **Quality:** deterministic QA findings.
- **Brand:** brand policy checks.

Add click-to-select so an issue highlights the affected canvas layer. Include one-click fixes only when the fix is deterministic and reversible. One multi-element fix should become one undo step.

### 7.5 Acceptance tests

Build deliberately broken designs:

- title outside canvas;
- clipped multi-line body text;
- low-resolution image stretched across a large frame;
- low-contrast text over solid background;
- wrong brand colour;
- missing CTA;
- missing image asset;
- an intentional overlap marked as allowed;
- export size mismatch.

The engine must detect known issues, not falsely flag known exceptions, and produce a stable report from the same input document.

## 8. Phase 6B — Bulk Create and Campaign Variant Studio

Canva already provides Bulk Create by mapping fields in rows/columns to text and image elements, previewing results and generating multiple designs. Reverse should not merely recreate CSV-to-image export. Combine data-driven generation with Composition DNA, per-output QA and reusable campaign rules.

### 8.1 User workflow

1. User creates a master campaign design.
2. User assigns stable field keys to elements (for example `headline`, `offer`, `cta`, `location`, `product_image`).
3. User uploads CSV/XLSX or pastes a table.
4. Reverse validates columns, row types and image references.
5. User previews several rows.
6. User selects output formats (post, story, landscape, thumbnail).
7. Reverse generates variants using template layout rules and Composition DNA.
8. Design QA runs on every variant.
9. User reviews/fixes failures.
10. User exports the approved batch as files or a ZIP bundle.

### 8.2 Files to add

```text
src/lib/bulkCreate/
  dataImport.ts
  fieldMapping.ts
  rowValidation.ts
  generateVariants.ts
  batchReport.ts
src/components/
  BulkCreateWizard.tsx
  FieldMappingPanel.tsx
  VariantPreviewGrid.tsx
  BatchQAReport.tsx
```

Do not add a cloud backend initially. CSV/TSV local import is a practical first version. Add XLSX only when you are ready to support spreadsheet edge cases and test it thoroughly.

### 8.3 Acceptance

- Import 20 rows with text and image columns.
- Map columns to document fields.
- Preview at least 3 rows before generating.
- Generate 20 outputs in two dimensions.
- Report any text overflow/image failures before export.
- Regenerate only failed rows after corrections.
- Preserve the master design unchanged.

## 9. The differentiator: Composition DNA + production memory

Canva has resize, templates, bulk creation and AI editing. Do not claim these categories are absent in Canva. The opportunity for Reverse is to connect them more tightly to the design's structural meaning.

Potential features worth validating:

### 9.1 Portable Composition DNA

- Export/import DNA as a versioned JSON package.
- Apply DNA to another design while preserving its content.
- Preview the structural differences.
- Save reusable layout rules separately from a template's original content.
- Compare two DNA records to explain structural differences.

### 9.2 Design lineage and AI/edit provenance

- Record source template and original design ID.
- Record user operations and generated variants.
- Show what changed between versions at node level.
- Restore one operation or create a branch from a previous version.
- Attribute AI-generated copy/assets to the operation/provider when an AI provider is later connected.

Canva already provides version history. The potential Reverse difference is precise, node-level lineage for composition transformations and production variants. This is a hypothesis to validate, not a proven empty market.

### 9.3 Campaign consistency report

Compare 10–100 campaign outputs and highlight:

- logo size/placement drift;
- inconsistent type hierarchy;
- palette deviations;
- missing required elements;
- spacing deviations;
- inconsistent image crop treatment;
- text overflow and content differences.

### 9.4 Variant comparison

Let the user compare variations side by side and inspect:

- which structural rules changed;
- which text/asset fields changed;
- which variant passes the most hard production rules;
- which issues remain unresolved.

Do not choose a “best design” using a fabricated objective score. Present evidence and let the user decide.

---

# Part VI — Later platform features

## 10. Phase 7 — Accounts, cloud sync and collaboration (defer)

Do this only after the local editor and asset system are reliable and user interviews confirm that people need shared projects.

### Potential architecture

| Concern | Possible approach |
|---|---|
| Frontend | Keep React + TypeScript + Vite |
| API | Node.js + Express or Fastify; choose one and keep it typed |
| Database | PostgreSQL for users, workspaces, designs, versions and permissions |
| Asset storage | S3-compatible object storage (for example Cloudflare R2) |
| Realtime | WebSocket transport + CRDT or operational transform after conflict model is designed |
| Client cache | Keep IndexedDB for local-first editing and offline use |
| Background jobs | Queue for thumbnails, previews and exports |
| Auth | Established authentication provider or carefully implemented secure auth |

### Required product systems

- user accounts and sessions;
- workspace/project ownership;
- share links;
- view/comment/edit permission levels;
- comments anchored to a page or element;
- version history and restore;
- upload/download permissions;
- conflict handling;
- server-side asset access rules;
- deletion/export of user data.

### Collaboration order

1. Shareable read-only preview.
2. Commenting and annotation.
3. Invite by link/email with view/comment/edit permissions.
4. Cloud save and version history.
5. Realtime cursors/presence.
6. Concurrent document edits with conflict resolution.

Do not begin realtime multi-user editing as the first cloud feature. It is one of the more expensive areas to get right.

## 11. Phase 8 — AI and media expansion (defer)

Canva's current photo editor documents tools such as adjustments, filters, crop, background removal, Magic Edit, Magic Layers, upscaling and image-to-video. Matching all of those requires substantial model/API integration and media processing.

Suggested order for Reverse:

1. Non-AI image adjustments (brightness, contrast, saturation, blur, tint).
2. Background removal through a replaceable provider adapter.
3. AI text rewrite by role with user approval.
4. AI-assisted layout alternatives using Composition DNA constraints.
5. Image generation/editing through a provider adapter.
6. Video timeline only after validating demand and designing a separate time-based document model.

Do not couple the core editor to one AI provider. Create a service interface, keep prompts and outputs auditable, and make the editor useful with AI disconnected.

---

# Part VII — Exact execution sequence

## 12. Recommended milestone plan

Use these milestones in order. The estimate is expressed as relative engineering effort, not a calendar promise; actual time depends on testing, regressions and the development environment.

| Milestone | Deliverable | Exit condition |
|---|---|---|
| M0 | Reproducible install/build/test baseline | Clean install, lint and build work |
| M1 | Canonical transform model + v1 migration | Text/shapes/images round-trip correctly |
| M2 | Recursive group scene graph | Nested groups survive all supported operations |
| M3 | Reliable asset storage and crop model | No distortion or missing image after reload |
| M4 | IndexedDB save/recovery reliability | Save commits and recovery tests pass |
| M5 | Layout swap copy preservation + export fixes | No silent text loss; PDF limitations handled |
| M6 | Composition DNA v2 | Reflow preserves meaning and surfaces warnings |
| M7 | Design QA Engine | Known issues detected with actionable evidence |
| M8 | Multi-page editor + reliable export | Carousel and multi-page workflows pass |
| M9 | Crop/frames, text controls, layout guides | Core social-editor parity improves materially |
| M10 | Bulk Create and Campaign Variant Studio | Data-driven multi-format batches pass QA |
| M11 | User validation and positioning | Real designers use and pay/commit to workflow |
| M12 | Optional cloud, collaboration and AI | Only justified by user demand |

## 13. The first implementation sprint — do this now

Do not ask Cursor to “fix everything” in one massive prompt. Work in small changes with tests and inspect diffs.

### Task 1 — Create regression tests before modifying the model

Test cases:

- text with non-default scale;
- text with rotation;
- rectangle with non-uniform scale;
- circle with non-uniform scale;
- image with non-square intrinsic dimensions;
- flip X and flip Y;
- group containing text/image/shape;
- nested group;
- save/reload round trip.

Capture a baseline screenshot and JSON for each test fixture.

### Task 2 — Fix transform serialization

Only modify:

- `designSchema.ts`
- `fabricBridge.ts`
- `advancedEdit.ts`
- relevant tests

Do not alter Prompt Studio, Composition Lab or the overall UI in this task.

### Task 3 — Add explicit document migration

- Keep v1 support.
- Migrate old records into the new schema.
- Validate the result.
- Preserve a backup of the pre-migration document until success.

### Task 4 — Add recursive scene graph utilities

- Implement `sceneGraph.ts`.
- Add unit tests for every recursive helper.
- Update copy/paste ID regeneration.
- Update the Layers panel only after helpers pass.

### Task 5 — Fix image data and geometry

- Add asset object store.
- Replace embedded source data with asset references for new documents.
- Keep a migration path for existing image source strings.
- Fix crop/scale and aspect ratio.

### Task 6 — Save and reload browser test

Automate the same real workflow in Playwright. Test create, save, reload, modify, undo, redo and export.

Only after Tasks 1–6 pass should you move to Composition DNA v2.

---

# Part VIII — How to use Cursor safely

## 14. Master instruction for Cursor Agent

Paste this once at the start of the implementation work. Then use the smaller task prompts below it.

```text
You are working in the existing Reverse project. Do not rebuild the app from scratch.

Project stack: Vite, React, TypeScript, Fabric.js, Zustand, IndexedDB and pdf-lib.

Existing completed features include Prompt Studio, Composition Lab, Advanced Editing,
Template Studio, brand kit, local persistence and PNG/JPG/PDF export.

Your task is to improve the existing implementation without removing working features.

NON-NEGOTIABLE RULES
1. Inspect the relevant source files before editing.
2. Explain the current code path and the bug before proposing a change.
3. Make the smallest coherent change that fixes the issue.
4. Do not redesign unrelated UI or rename unrelated files.
5. Do not replace Fabric.js or Zustand without a written technical reason and explicit approval.
6. The document schema is the source of truth; Fabric is the renderer/editor adapter.
7. Preserve existing local designs through explicit schema migrations.
8. Never silently discard an unsupported object or text field.
9. Add tests for every bug fix and regression.
10. Keep TypeScript strict; do not add `any` to bypass a model problem.
11. Keep object IDs unique, including all descendants of copied groups.
12. Keep save/load, undo/redo, copy/paste, reflow and export consistent.
13. Run the relevant tests, lint and build after changes. Report commands and actual results.
14. If a test cannot run, report why. Do not claim it passed.
15. Do not add cloud accounts, realtime collaboration, AI provider calls, video editing or unrelated features in Phase 5A.

Before finishing, provide:
- files changed;
- root cause;
- implementation summary;
- tests added;
- commands actually run and results;
- known limitations;
- manual browser steps I must verify.
```

## 15. Cursor prompt — Task 1: baseline and test setup

```text
Implement only the test and repository baseline for Reverse.

Inspect package.json, tsconfig files and the existing source layout.

1. Add a reproducible package lock using the existing npm workflow.
2. Add a suitable unit test setup for pure TypeScript functions.
3. Add a browser test setup for the editor workflows, but do not write a large suite yet.
4. Add .gitignore if missing.
5. Add test scripts and a CI workflow for install, lint, build and tests.
6. Do not change application behaviour.

Add one smoke test proving the test runner works. Run npm ci, lint, build and test if the environment allows. Report real outputs.
```

## 16. Cursor prompt — Task 2: transform fidelity

```text
Fix the document transform round-trip defects in Reverse.

Inspect designSchema.ts, fabricBridge.ts and advancedEdit.ts.

The current model does not consistently preserve text scaling and flipX/flipY;
shape scaling is folded into dimensions differently by object type, and circle
non-uniform scaling is not preserved consistently.

1. Propose one canonical transform representation for all object types.
2. Define a migration from the existing v1 document format.
3. Implement symmetric Fabric -> document and document -> Fabric mapping.
4. Preserve width, height, scaleX, scaleY, rotation, flipX and flipY without
   double-applying scale.
5. Keep existing designs readable.
6. Add round-trip tests for text, rect, circle, ellipse and image.
7. Do not implement groups or Composition DNA in this task.

Before editing, show the proposed model and identify any migration ambiguity.
After editing, run tests, lint and build. Report all actual results.
```

## 17. Cursor prompt — Task 3: recursive groups

```text
Implement group-safe document handling in Reverse.

Inspect designSchema.ts, fabricBridge.ts, commands.ts, compositionLab.ts,
templateStudio.ts and LayersPanel.tsx.

The current group representation is an opaque Fabric snapshot. Operations that
only iterate doc.objects do not consistently process nested children, and DNA
reflow can fall through to a rectangle fallback for groups.

1. Propose a recursive DesignNode group model with stable child IDs and local
   child coordinates.
2. Add shared recursive utilities in src/lib/sceneGraph.ts.
3. Regenerate IDs recursively on copy/duplicate.
4. Update serialization/hydration symmetrically.
5. Update find/replace, palette/color replacement, role selection, lock/visibility,
   copy/paste and reflow traversal to use shared visitors.
6. Update LayersPanel to display nested layers only after model tests pass.
7. Never convert an unsupported group into a rectangle. Fail visibly instead.

Add tests for groups containing text, images and shapes, including nested groups.
Do not add new editing features in this task.
```

## 18. Cursor prompt — Task 4: image assets and crop

```text
Fix image persistence and geometry in Reverse.

Inspect designSchema.ts, fabricBridge.ts and db.ts.
The current Composition DNA code assumes a 240x240 image baseline and can use
one scale value for both axes. The document model stores image src directly.

1. Add a separate IndexedDB asset store for image Blobs and metadata.
2. Add assetId references to image nodes.
3. Migrate old src-based image nodes safely.
4. Preserve intrinsic width/height and source aspect ratio.
5. Represent crop separately from asset dimensions and display frame.
6. Implement contain and cover behaviour.
7. Do not destructively overwrite the original asset.
8. Add missing-asset recovery UI or a clear placeholder.

Add portrait, landscape, square and transparent-PNG tests. Ensure reload,
reflow and export use the same crop. Do not add AI photo editing.
```

## 19. Cursor prompt — Task 5: Composition DNA v2

```text
Rebuild Composition DNA as a measured, constraint-aware layout representation.

Inspect compositionLab.ts, designSchema.ts, fabricBridge.ts and TemplateStudio.tsx.

Current limitations to fix:
- text width is estimated from character count;
- image dimensions assume a 240x240 baseline;
- group bounds use a fixed fallback;
- rotated bounds are not measured correctly;
- reflow uses fixed role anchors and can cause collisions or overflow;
- image placement can distort source proportions.

Implement in stages:
1. Extract measured geometry from the canonical document model / rendered objects.
2. Separate composition structure from content payload.
3. Store hierarchy, parent/group relationships, z-order, normalized frames,
   aspect ratio and layout constraints.
4. Preserve image aspect ratio and crop data.
5. Add relationship-aware reflow for alignment, spacing and keep-together rules.
6. Keep role anchors as hints, not the whole algorithm.
7. Add collision, overflow and safe-margin validation.
8. Generate multiple candidates and a before/after diff.
9. Never silently discard copy or unsupported groups.
10. Keep the source design unchanged and create variants.

Add deterministic tests for all presets, long text, portrait/landscape images,
nested groups and edge cases. Do not claim a variant is correct when issues remain.
```

## 20. Cursor prompt — Task 6: Design QA engine

```text
Build a deterministic, explainable Design QA Engine for Reverse.

Do not use AI for objective checks in the first version.

Add rules for:
- content outside canvas / safe area;
- text overflow/clipping;
- image resolution and missing assets;
- image aspect-ratio distortion;
- text contrast only when the background can be measured reliably;
- accidental collisions and spacing/alignment issues;
- required brand elements/tokens;
- export compatibility.

Each finding must include ruleId, severity, affected node IDs, measured value,
expected value, explanation, confidence and optional fix action.

Use WCAG contrast calculations correctly and clearly mark cases where the
background is too complex for a reliable automatic check.

Keep the current Balance heuristic separate and rename its labels so it does
not claim to be an objective or accessibility score.

Add fixtures with known errors and expected findings. One-click fixes must be
reversible and create one logical undo operation.
```

## 21. Cursor prompt — Task 7: multi-page support

```text
Add multi-page support to Reverse after document fidelity tests pass.

DesignDocument should contain stable page records. Each page has its own ID,
dimensions/background and element tree. Add page create, duplicate, delete,
rename, reorder and active-page operations.

Update persistence, editor state, previews, undo/redo and export.

Acceptance: create a 5-page carousel, duplicate/reorder/edit pages, save/reopen,
undo/redo and export all pages to PDF and individual image files.

Do not add cloud collaboration or video timelines.
```

## 22. Cursor prompt — Task 8: Bulk Create

```text
Implement local-first Bulk Create in Reverse.

Allow CSV import or pasted tabular data. Map columns to stable text/image field
keys in a master design. Validate data and image references. Preview rows before
creating designs. Generate multiple output formats with Composition DNA v2.
Run Design QA on every variant and provide a batch report. Allow regeneration
of failed rows without changing the master design.

Do not build XLSX, cloud data connectors or publishing integrations in this
first iteration. Keep imports local and make the batch deterministic.
```

---

# Part IX — Testing and release criteria

## 23. Required regression matrix

| Test area | Required cases | Must pass before |
|---|---|---|
| Transform round-trip | Scale X/Y, rotation, flip X/Y for every node type | DNA v2 |
| Text | Long, short, multiline, non-Latin, custom font, missing font | Phase 6 text controls |
| Groups | Group/ungroup, nested group, copy/paste, duplicate IDs | DNA v2 |
| Images | Portrait/landscape/square, crop, contain/cover, missing asset | Frame UI |
| Layers | Reorder, hide, lock, nested visibility and z-order | Multi-page |
| Persistence | Save commit, reload, migration, quota failure, multi-tab conflict | Release |
| History | Undo/redo for each edit and batched operation | Release |
| Reflow | Every preset, collision, overflow, aspect ratio, copy preservation | DNA v2 |
| Template operations | Nested text, duplicate roles, unmatched copy | Template release |
| Export | PNG/JPG/PDF with all supported object/effect combinations | Release |
| Batch | CSV mapping, preview, failed-row regeneration, QA | Bulk Create release |

## 24. Release gate for every phase

A phase is not complete because the feature panel exists. It is complete only when:

- The feature works on real documents, not just demo templates.
- The operation preserves the document schema.
- Save/reload produces the same result.
- Undo/redo works.
- Copy/paste and groups do not break it.
- Export reflects the editor.
- Tests cover normal and edge cases.
- Unsupported states are visible and recoverable.
- There is no silent data loss.

## 25. Product validation before cloud expansion

Recruit 5–10 people who regularly create social media graphics: freelancers, agency designers, social media managers or small business owners.

Give them the same brief and ask them to complete these tasks in Canva and Reverse:

1. Create a design from a prompt/template.
2. Change its brand kit.
3. Adapt it to story and landscape formats.
4. Generate multiple campaign variations from a small table.
5. Identify and fix quality issues before export.

Measure:

- time to first acceptable design;
- number of manual corrections;
- content lost or altered;
- image distortion/crop corrections;
- number of QA issues caught;
- export failures;
- which Reverse feature they would use again;
- whether they would pay for the workflow and what they currently use instead.

Do not ask only “Do you like it?” Ask them to perform real tasks and observe where they struggle.

---

# Part X — What not to build yet

## 26. Avoid these distractions until core reliability is proven

- Do not rewrite the whole app in another canvas framework.
- Do not replace Zustand just because another state library is popular.
- Do not add user accounts before confirming users need cross-device access.
- Do not build realtime collaboration before designing document conflict handling.
- Do not build a full video editor; it requires a separate timeline/media model.
- Do not recreate Canva Docs, Sheets, Websites or Whiteboards in this product scope.
- Do not add AI generation as a substitute for reliable layout and typography.
- Do not create a huge template collection before improving template quality, search and reuse.
- Do not claim that Composition DNA, brand kits, bulk generation or resize are entirely absent from Canva. Canva has related capabilities; Reverse needs a better workflow or audience-specific advantage.
- Do not expose an unvalidated numeric “design quality score” as objective truth.

## 27. The recommended product positioning

**Do not position Reverse as “Canva, but free” or “a Canva clone.”** That is not a credible competitive position for a small team or solo developer.

A more defensible positioning to test:

> **Reverse helps social design teams turn one good composition into a consistent, production-ready campaign across formats and variants.**

The product's centre should be:

1. an editor that is dependable enough for real work;
2. Composition DNA that understands structure;
3. Design QA that catches production mistakes;
4. Bulk Create that scales one approved design into many outputs;
5. a clear lineage of what changed in every variant.

---

# References

## Project evidence

- Uploaded repository snapshot: `reverse-engineering-main.zip` (reviewed 20 November 2026).
- Uploaded static audit: `reverse_code_audit.md` (reviewed 20 November 2026).
- Existing repository research notes: `docs/research/canva/*.md` and `docs/research/photopea/rea-findings.md`.

## Canva public documentation used for feature comparison

- [Canva Design Editing API](https://www.canva.dev/docs/apps/design-editing/) — pages, elements, groups, element ordering, editing sessions and supported element concepts.
- [Canva Design Editing API guidelines](https://www.canva.dev/docs/apps/design-guidelines/design-editing-api/) — batching changes, undo behaviour, previews and unsupported-element guidance.
- [Canva layers panel](https://www.canva.com/en_in/help/finding-and-arranging-layers/) — find, select and reorder layers.
- [Canva resize designs](https://www.canva.com/en_in/help/resize/) — resize to multiple formats and bundles.
- [Canva manage pages](https://www.canva.com/en_in/help/manage-pages/) — add, duplicate and delete pages.
- [Canva crop and resize elements](https://www.canva.com/en_in/help/resize-and-crop/) — separate resize and crop workflows.
- [Canva frames](https://www.canva.com/en_in/help/using-frames/) — media placeholders and shaped frames.
- [Canva photo editor](https://www.canva.com/en_in/help/image-editor/) — adjustment, filters, crop and AI photo features.
- [Canva text effects](https://www.canva.com/en_in/help/text-effects/) — effects such as outline, glow, background and curve.
- [Canva Brand Kits and templates](https://www.canva.com/en_in/help/using-brand-templates/) — approved logos, colours, fonts and brand templates.
- [Canva Bulk Create](https://www.canva.com/en_in/help/bulk-create/) — spreadsheet/table data mapped to design elements.
- [Canva version history](https://www.canva.com/en_in/help/version-history/) — review, compare and restore saved versions.
- [Canva sharing and permissions](https://www.canva.com/en_in/help/collaborate-with-anyone/) — edit/comment/view permissions and collaboration.
- [Canva export formats](https://www.canva.dev/docs/apps/exporting-designs/) — export workflow and supported formats in the Canva developer ecosystem.
- [W3C WCAG 2.2 contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum) — contrast ratios and exceptions.

---

## Final instruction

**Start with M0 and M1 only.** Make the repository reproducible, add round-trip regression tests, then fix the canonical transform model. Do not ask Cursor to implement all phases at once. After M1 is tested, move to recursive groups, then image storage, then save reliability. Only when these foundations pass should you rebuild Composition DNA v2 and add the Design QA Engine.
