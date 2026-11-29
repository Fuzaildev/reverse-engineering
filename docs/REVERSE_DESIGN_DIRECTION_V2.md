# REVERSE — Art Direction & Product Design System v2

**Status:** Authoritative frontend design brief  
**Applies to:** `/`, `/create`, `/edit/:id`, and all shared components  
**Product:** Reverse — a local-first social graphics editor with Prompt Studio, Composition DNA, Advanced Editing, and Template Studio  
**Instruction to Cursor:** Treat this document as the visual source of truth. It supersedes earlier frontend styling guidance where the two conflict.

---

# 0. The design decision

## The direction: Quiet Precision

Reverse should look like a premium creative instrument: calm, precise, editorial, and highly usable. It should not look like a generic AI SaaS dashboard, a colourful template marketplace, a starter UI kit, or a Dribbble concept that only works in a screenshot.

The visual language combines:

- **Modernist restraint:** neutral surfaces, clear grids, disciplined alignment, minimal ornament.
- **Editorial character:** confident typography, considered whitespace, strong use of real design previews.
- **Professional tool density:** compact controls, exact values, predictable panels, useful keyboard interactions.
- **A restrained natural accent:** a deep muted green for meaningful actions, with a soft olive accent used only as a brand signature.

The interface must feel crafted, not decorated. Every visible element should earn its place.

### The one-sentence visual test

> The artwork should be expressive; the application around it should be quiet, exact, and beautifully organised.

### What this means in practice

- Prefer a clean warm-white and graphite foundation over large coloured surfaces.
- Use one primary accent colour, not a rainbow of product colours.
- Let typography and spacing create hierarchy; do not create hierarchy by putting everything in a card.
- Make the editor information-dense but visually calm.
- Use real artwork from Reverse's own template system as the main visual content.
- Make small interaction details excellent: focus, selected, hover, disabled, loading, empty, and error states.
- Keep motion purposeful and subtle.

This is a considered direction, not a claim that every product should copy the same current trend. Current product-design references increasingly reward calm information density, consistent navigation, restrained colour, legible type systems, and well-crafted interaction states. Use those principles; do not imitate another product's screens.

---

# 1. Design principles — non-negotiable

1. **Hierarchy before decoration.** Each screen has one main job, one main heading, and one dominant next action.
2. **Canvas first.** In the editor, the artwork is the focal point. Toolbars and panels must support it rather than compete with it.
3. **Quiet chrome, expressive work.** The editor UI remains neutral so that user-created artwork can contain any colour or style.
4. **Consistency is a feature.** Shared controls use shared tokens, dimensions, typography, and interaction states.
5. **Density without clutter.** Show useful controls close to the work. Avoid giant empty cards and unnecessary explanatory copy.
6. **Progressive disclosure.** Keep frequent actions visible; reveal advanced controls only when relevant.
7. **Real content only.** Use actual templates, actual saved designs, and actual app states. Never invent user counts, ratings, testimonials, activity feeds, or fake performance metrics.
8. **Preserve product behaviour.** A visual change must not remove or break Fabric.js interactions, save/load, keyboard shortcuts, undo/redo, Prompt Studio, Composition DNA, Template Studio, layers, Inspector, or exports.
9. **No UI kit autopilot.** Do not accept default component-library styling as the final design. Tune every component to this system.
10. **Finish the details.** Hover, focus, selected, pressed, disabled, empty, loading, validation, and error states are part of the design—not optional polish.
11. **Responsive by intent.** Reorganise workflows for smaller screens. Do not shrink a desktop application until it becomes unusable.
12. **Accessible by default.** Colour is never the only status indicator; text and controls must remain legible and keyboard accessible.

---

# 2. Brand and visual identity

## 2.1 Brand personality

Reverse is:

- confident, not loud;
- intelligent, not academic;
- creative, not childish;
- technical, not cold;
- minimal, not empty;
- premium, not luxurious for show;
- precise, not rigid.

## 2.2 Brand expression

The brand should come from:

- the wordmark and typography;
- a consistent deep-green action colour;
- a small olive signature detail;
- well-composed examples of generated layouts;
- the Composition DNA concept, presented as a real product capability;
- confident product copy.

Do not invent a complicated brand mark, gradient mesh, 3D orb, abstract AI sparkle, or decorative geometry if the existing logo already works.

## 2.3 Visual references — learn principles, do not clone

Use these products as quality references for specific reasons:

| Reference | Study this | Do not copy |
|---|---|---|
| Linear | Calm navigation, restrained colour, consistent controls, precise interaction states | Its exact dark palette, issue tracker metaphors, or layout |
| Figma | Professional canvas workflows, contextual controls, selection and editing patterns | Its exact toolbar or component styling |
| Stripe Dashboard | Hierarchy, form quality, clear data presentation, quiet surfaces | Finance dashboard patterns that do not fit a creative tool |
| Notion | Progressive disclosure, content-first hierarchy, simple empty states | Its exact typography or block editor patterns |
| Apple HIG | Legibility, semantic colour, accessibility, predictable behaviour | Native-only patterns that do not suit a web editor |

**Reference rule:** A screenshot is not a design specification. Understand why a reference works, then solve Reverse's own user problem.

---

# 3. Colour system

## 3.1 Palette strategy

Use approximately:

- **85–90% neutral surfaces and text**
- **8–12% muted secondary surfaces and borders**
- **1–3% brand/action colour**

These percentages are a visual guide, not a literal CSS calculation. The user's artwork will introduce its own colours; do not let the application chrome compete with it.

## 3.2 Core tokens

Use these values as the initial system palette. If an existing value differs, migrate it deliberately and remove the old duplicate rather than adding another competing token.

| Token | Value | Purpose |
|---|---|---|
| `--rv-bg` | `#F7F7F4` | Main page background; warm, near-white |
| `--rv-surface` | `#FFFFFF` | Main cards, panels, menus, dialogs |
| `--rv-surface-2` | `#F1F2EE` | Secondary surface, inputs, quiet sections |
| `--rv-surface-3` | `#E9EBE5` | Hover fills, selected neutral rows, inset areas |
| `--rv-ink` | `#1D2420` | Primary text |
| `--rv-ink-2` | `#3D4741` | Secondary headings and strong supporting text |
| `--rv-muted` | `#707A73` | Supporting copy, metadata, placeholders |
| `--rv-subtle` | `#909990` | Tertiary text and disabled iconography only |
| `--rv-line` | `#E1E5DF` | Standard border and divider |
| `--rv-line-strong` | `#CCD4CC` | Strong border, input boundary, table separators |
| `--rv-primary` | `#315D4B` | Main action, active control, selected accent |
| `--rv-primary-hover` | `#244B3C` | Hover / pressed primary action |
| `--rv-primary-soft` | `#EAF1EC` | Selected state, quiet primary tint |
| `--rv-olive` | `#C8D77A` | Small brand signature only |
| `--rv-olive-soft` | `#F1F4DD` | Very limited highlight surface |
| `--rv-danger` | `#B54747` | Destructive actions and errors |
| `--rv-danger-soft` | `#F8EDEC` | Error background |
| `--rv-warning` | `#98601C` | Warning text and icon |
| `--rv-warning-soft` | `#F7F0E4` | Warning background |
| `--rv-success` | `#2F7657` | Success indicator |
| `--rv-success-soft` | `#EAF3ED` | Success background |
| `--rv-info` | `#426C83` | Informational state only |
| `--rv-info-soft` | `#EAF1F5` | Informational background |

### Colour usage rules

- Primary buttons use `--rv-primary` with white text.
- A selected tab or row uses `--rv-primary-soft`, not a full saturated green block.
- `--rv-olive` must be rare: a tiny logo detail, a selected DNA marker, or a small score indicator. Do not use it as a general button colour.
- Do not use gradients for the main app surfaces.
- Do not use purple/pink/blue as extra brand accents.
- Keep semantic colours semantic. Red means destructive/error; green means success; amber means warning.
- Never communicate selected, error, or success state using colour alone. Include text, iconography, shape, or another visible cue.
- Do not use `--rv-subtle` for important body copy. It is too quiet for meaningful information.
- Avoid pure black for large text blocks and avoid low-contrast grey for small labels.

## 3.3 Editor workspace palette

The canvas stage is the one place where a darker neutral surface is appropriate. It should make the artwork easy to inspect, not make the entire editor a dark dashboard.

| Token | Value | Purpose |
|---|---|---|
| `--rv-stage` | `#252A27` | Main canvas workspace |
| `--rv-stage-raised` | `#303733` | Stage toolbar / inset floating surface |
| `--rv-stage-line` | `rgba(255,255,255,.10)` | Subtle divisions |
| `--rv-stage-grid` | `rgba(255,255,255,.045)` | Optional workspace grid |
| `--rv-stage-text` | `#F1F3F0` | Stage labels |
| `--rv-stage-muted` | `#B6BDB7` | Secondary stage labels |

The dark stage must not extend into every side panel. Keep the main property panels light for readability and visual continuity.

## 3.4 CSS colour variables

```css
:root {
  color-scheme: light;

  --rv-bg: #F7F7F4;
  --rv-surface: #FFFFFF;
  --rv-surface-2: #F1F2EE;
  --rv-surface-3: #E9EBE5;

  --rv-ink: #1D2420;
  --rv-ink-2: #3D4741;
  --rv-muted: #707A73;
  --rv-subtle: #909990;

  --rv-line: #E1E5DF;
  --rv-line-strong: #CCD4CC;

  --rv-primary: #315D4B;
  --rv-primary-hover: #244B3C;
  --rv-primary-soft: #EAF1EC;
  --rv-olive: #C8D77A;
  --rv-olive-soft: #F1F4DD;

  --rv-danger: #B54747;
  --rv-danger-soft: #F8EDEC;
  --rv-warning: #98601C;
  --rv-warning-soft: #F7F0E4;
  --rv-success: #2F7657;
  --rv-success-soft: #EAF3ED;
  --rv-info: #426C83;
  --rv-info-soft: #EAF1F5;

  --rv-stage: #252A27;
  --rv-stage-raised: #303733;
  --rv-stage-line: rgba(255,255,255,.10);
  --rv-stage-grid: rgba(255,255,255,.045);
  --rv-stage-text: #F1F3F0;
  --rv-stage-muted: #B6BDB7;
}
```

---

# 4. Typography system

## 4.1 The type decision

Use a disciplined two-family system. The current project already loads IBM Plex Sans, Instrument Serif, and Syne. Do not introduce another font family before auditing the actual font loading.

**Recommended roles:**

- **IBM Plex Sans:** all product UI, body copy, navigation, buttons, panel titles, forms, metadata, and editor controls.
- **Instrument Serif:** limited editorial accent on the landing page only—one phrase, a short statement, or a single feature callout. Never use it for control labels or dense UI.
- **Syne:** do not use as a general heading font in the redesigned product. If the existing wordmark depends on it, retain it for the wordmark only. Do not mix Syne headings with serif emphasis throughout every section.

This creates one highly readable interface voice and one controlled editorial voice. Avoid adding Inter, Geist, Manrope, Poppins, or another fashionable font just because a reference uses it.

## 4.2 Type scale

Use a consistent, restrained scale. Typography must feel confident, not oversized.

| Token | Desktop | Weight | Line height | Usage |
|---|---:|---:|---:|---|
| `--rv-type-display` | `clamp(44px, 5vw, 68px)` | 600–700 | 0.98–1.05 | Landing hero only |
| `--rv-type-h1` | 36px | 600 | 1.12 | Main page title |
| `--rv-type-h2` | 26px | 600 | 1.2 | Major section heading |
| `--rv-type-h3` | 18px | 600 | 1.3 | Card group / panel subsection |
| `--rv-type-body-lg` | 16px | 400 | 1.55 | Landing explanatory text |
| `--rv-type-body` | 14px | 400 | 1.5 | Standard UI and body |
| `--rv-type-label` | 13px | 500–600 | 1.35 | Form and control labels |
| `--rv-type-meta` | 12px | 500 | 1.35 | Metadata and helper text |
| `--rv-type-micro` | 11px | 500 | 1.3 | Rare compact metadata only |

For an editor, 13–14px controls are normal. Do not make every label 10px to look minimal. Meaningful text should generally not fall below 12px.

## 4.3 Typography rules

- Use sentence case for headings, buttons, labels, and tabs.
- Avoid all-caps labels with wide letter spacing.
- Keep heading line lengths intentional; do not let a title fill the entire screen width.
- Do not use ultra-light weights for small UI text.
- Use tabular numerals for dimensions, percentages, zoom levels, and score values.
- Use one line-height system; do not assign random `line-height: 1` to body copy.
- Never use serif for buttons, input labels, or inspector controls.
- On the landing page, Instrument Serif should be a deliberate contrast, not a second competing headline system.

## 4.4 CSS typography tokens

```css
:root {
  --rv-font-ui: "IBM Plex Sans", Inter, system-ui, sans-serif;
  --rv-font-editorial: "Instrument Serif", Georgia, serif;

  --rv-text-display: clamp(2.75rem, 5vw, 4.25rem);
  --rv-text-h1: 2.25rem;
  --rv-text-h2: 1.625rem;
  --rv-text-h3: 1.125rem;
  --rv-text-body-lg: 1rem;
  --rv-text-body: .875rem;
  --rv-text-label: .8125rem;
  --rv-text-meta: .75rem;
  --rv-text-micro: .6875rem;
}

html, body, button, input, textarea, select {
  font-family: var(--rv-font-ui);
}

body {
  color: var(--rv-ink);
  font-size: var(--rv-text-body);
  line-height: 1.5;
  font-weight: 400;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
}

.numeric, .dimension, .zoom-value, .score-value {
  font-variant-numeric: tabular-nums lining-nums;
}
```

---

# 5. Layout, grid, spacing, and shape

## 5.1 Spacing scale

Use a 4px base with a restrained set of values. Do not invent new spacing values without a measured need.

```css
:root {
  --rv-space-1: 4px;
  --rv-space-2: 8px;
  --rv-space-3: 12px;
  --rv-space-4: 16px;
  --rv-space-5: 20px;
  --rv-space-6: 24px;
  --rv-space-8: 32px;
  --rv-space-10: 40px;
  --rv-space-12: 48px;
  --rv-space-16: 64px;
  --rv-space-20: 80px;
}
```

Use:

- 8px for tight icon/control relationships;
- 12px for control groups;
- 16px for standard panel content;
- 20–24px between inspector sections;
- 32–40px between hub content groups;
- 56–80px between major landing page sections.

## 5.2 Radius system

```css
:root {
  --rv-radius-xs: 4px;
  --rv-radius-sm: 6px;
  --rv-radius-md: 8px;
  --rv-radius-lg: 12px;
  --rv-radius-xl: 16px;
  --rv-radius-pill: 999px;
}
```

Rules:

- Controls: 6px.
- Menus and popovers: 8px.
- Cards: 10–12px.
- Dialogs: 12–16px.
- Pills: only for tags, compact filters, or status chips where the pill shape helps the meaning.
- Do not give every section a 20px radius.

## 5.3 Border and elevation

```css
:root {
  --rv-shadow-popover: 0 10px 30px rgba(20, 28, 22, .12);
  --rv-shadow-dialog: 0 24px 64px rgba(20, 28, 22, .18);
  --rv-shadow-preview: 0 2px 10px rgba(20, 28, 22, .08);
  --rv-focus-ring: 0 0 0 3px rgba(49, 93, 75, .18);
}
```

- Most UI surfaces should use a border, not a shadow.
- Use shadows for floating menus, dialogs, contextual overlays, and artwork previews only where necessary.
- Do not put a shadow on every card.
- Avoid nested-card-in-card layouts.
- Separate adjacent panels with layout and borders, not heavy drop shadows.

## 5.4 Grid and alignment

- Use consistent left alignment for all page content.
- Marketing and hub content should use a max-width container of 1360–1440px.
- Landing page horizontal gutters: `clamp(24px, 5vw, 72px)`.
- Hub gutters: `clamp(20px, 3vw, 48px)`.
- Editor chrome follows the editor's fixed panel grid, not the marketing max-width.
- Use CSS Grid for template galleries and clear column relationships.
- Do not position content using arbitrary offsets to match one screenshot.
- Align headings, filters, grids, and section dividers to the same container edge.

---

# 6. Interaction and component language

## 6.1 Buttons

Only these button styles are allowed:

1. **Primary:** deep green fill, white text; use for the one key action in a region.
2. **Secondary:** white or neutral fill, subtle border, dark text.
3. **Tertiary:** transparent, no border at rest; quiet hover fill.
4. **Destructive:** neutral at rest; red only when destructive intent is clear or confirmed.
5. **Icon button:** 32–36px hit area in dense desktop UI; 40–44px on touch surfaces.

Buttons must include default, hover, pressed, focus-visible, disabled, and loading states. The button label must describe the action. Avoid vague labels such as `Continue` when a precise label is possible.

## 6.2 Inputs

- Standard input height: 38–40px.
- Compact editor input: 32–36px if space is constrained.
- Use a visible label; placeholder is not a substitute.
- Focus: border change + shared focus ring.
- Error: specific message below the affected field, not only a red border.
- Numbers and dimensions should align and use tabular numerals.
- Avoid oversized rounded search fields unless the search is the primary task on that screen.

## 6.3 Tabs and segmented controls

- Tabs should look like navigation, not a group of oversized buttons.
- Active tab: dark text plus a short underline or quiet tinted state.
- Do not colour every tab green.
- Use segmented controls for mutually exclusive values (e.g. px / % or alignment), not for navigation between large panels.

## 6.4 Cards

A card is allowed when it groups an actionable object or a distinct piece of content. It is not a default wrapper for every section.

A good card has:
- one clear purpose;
- a predictable header/body/action relationship;
- consistent padding;
- an intentional hover state only when interactive;
- minimal decoration.

Do not create a card just to put a heading and a paragraph inside it.

## 6.5 Icons

- Use one consistent outline icon family already in the project.
- Typical sizes: 16px for inline, 18px for controls, 20px for prominent actions.
- Use consistent stroke weight.
- Every icon-only control needs a tooltip and accessible label.
- Never use emoji, unicode arrows, or mixed icon packs as product UI icons.

## 6.6 Motion

- Hover/focus transition: 120–160ms.
- Popover/drawer: 180–220ms.
- Use a restrained ease-out curve.
- Avoid spring/bounce movement in routine controls.
- No parallax, rotating cards, glowing buttons, or animated blobs.
- Respect `prefers-reduced-motion`.
- Motion should clarify selection, opening, closing, save state, and drag/drop feedback.

---

# 7. Landing page `/` — an art-directed product introduction

## Goal

Explain Reverse's point of view quickly: it helps people create editable social graphics and work with the underlying composition—not simply generate a flat image from a prompt.

## Overall composition

- Light warm-neutral background.
- Restrained top navigation.
- A left-aligned editorial hero with one clear headline and two actions.
- Right side features real Reverse design previews arranged as a disciplined composition.
- The product preview must feel like a visual proof, not decoration.
- No gradient blobs, fake dashboard metrics, stock photos, giant AI sparkles, or a 3D orb.

## Recommended hero copy direction

Eyebrow: `A considered workspace for visual design`  
Headline: `Better layouts. More control.`  
Body: `Create editable social graphics, refine their hierarchy, and carry a composition across formats.`  
Primary CTA: `Open studio`  
Secondary CTA: `Explore the workflow`

Copy can be improved, but it must be concise and truthful. Do not claim AI automation, cloud collaboration, or capabilities that are not implemented.

## Hero layout

- Desktop: 5-column copy / 7-column visual proof, or similar balanced split.
- Max content width: 1360–1440px.
- Heading max width: 10–12 words per line; avoid a wall of text.
- Supporting copy max width: 480–540px.
- Primary CTA should be visible without scrolling on a standard laptop viewport.
- The visual side should show 2–3 actual designs with a clear dominant preview and small supporting previews.
- Avoid arbitrary rotations; artwork preview cards should align to a grid unless a slight offset is essential to explain variation.
- Keep enough empty space to make the composition breathe, but do not let the hero become mostly empty.

## Landing page content order

1. Navigation.
2. Hero and real product preview.
3. Prompt Studio demonstration or entry point.
4. Composition DNA explanation using a real before/after or structure visual.
5. Template gallery using actual design previews.
6. Workflow / capability section.
7. Final CTA and compact footer.

## Composition DNA section

Do not explain the algorithm in a wall of technical copy. Show a simple visual story:

- original composition;
- detected roles / structure;
- a reflowed variation;
- a concise explanation of what remained consistent and what changed.

Use real document data. If the UI cannot generate this visual, create a static diagram from real sample JSON, not a fake screenshot.

## Landing page anti-patterns

- No giant centred prompt textarea as the entire hero.
- No 3D glass orb or glowing gradient.
- No generic feature icon grid with identical cards.
- No customer logo wall unless real partnerships exist.
- No fake customer quotes, user counts, ratings, or testimonials.
- No automatic carousel if a static composition is easier to understand.
- No repeating the same CTA after every section.

---

# 8. Create hub `/create` — calm, useful workspace

## Goal

Help the user make a decision quickly: start a blank design, generate from a prompt, choose a preset/template, or reopen recent work.

## Visual structure

- Compact top bar, 60–64px.
- Main content max-width around 1400px.
- Heading: `What are we making?` or similarly direct copy.
- One short supporting sentence.
- Prompt Studio is available but does not dominate every section.
- Recent designs appear near the top when present.
- Templates are the main visual browsing surface.

## Content order

1. Page header and direct starting actions.
2. Start with a format / blank canvas.
3. Recent designs (when the user has any).
4. Prompt Studio entry or compact prompt area.
5. Template library and filters.
6. Local-storage explanation / empty state when relevant.

The exact order can change based on user state. Recent work should not be pushed below a large marketing introduction.

## Preset cards

- Show real output aspect ratios.
- Preview the dimensions with a simple graphic or a real sample design.
- Clearly label `Instagram post`, `Instagram story`, `YouTube thumbnail`, etc.
- Show pixel dimensions as secondary text.
- Use one consistent card height and spacing system.
- Hover is a border or surface change, not a large animated lift.

## Template cards

- Use actual `DesignPreview` data.
- Keep preview ratio faithful to the source design.
- Use a neutral preview background to distinguish artwork boundaries.
- Show template name and category below the preview.
- Avoid placing text on top of the artwork unless the overlay is a real functional affordance.
- Filters should be compact, readable, and easy to clear.

## Recent designs

- Show actual local preview, document title, format, and saved time only if that information exists.
- Mark designs as local: `Saved in this browser` or equivalent.
- Provide a clear open action.
- Keep delete in a contextual menu and confirm if there is no recovery.
- Do not show fake collaborators or cloud sync states.

## Empty state

An empty state should explain what is missing and provide a real action. Keep it compact. No giant illustration, no fake sample activity.

---

# 9. Editor `/edit/:id` — a professional creative instrument

The editor is the most important screen. It should feel more like a precise creative application than a dashboard with a canvas embedded in it.

## 9.1 Desktop information architecture

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ BACK   REVERSE   Document name · Saved        Undo  Redo          Export     │
├───────────┬────────────────────────────────────────────┬─────────────────────┤
│           │                                            │                     │
│ TOOL RAIL │             CANVAS WORKSPACE               │ CONTEXTUAL PANEL    │
│           │                                            │                     │
│ Select    │       [ centered design at real ratio ]    │ Design | Layout     │
│ Text      │                                            │ DNA    | Layers      │
│ Shape     │                                            │                     │
│ Image     │                                            │ Selected tab content│
│           │                                            │                     │
├───────────┴────────────────────────────────────────────┴─────────────────────┤
│ Dimensions · Selection · Zoom · Local save state                             │
└──────────────────────────────────────────────────────────────────────────────┘
```

Recommended dimensions at 1440px+:

- Top app bar: 56px.
- Tool rail: 56px.
- Right panel: 320–360px; start around 336px.
- Bottom status bar: 28–32px.
- Canvas takes all remaining width and height.

Do not squeeze the canvas to make more room for controls. Panel widths should be resizable/collapsible if the existing architecture allows it.

## 9.2 Top application bar

Order:

1. Back to library.
2. Reverse mark / compact wordmark.
3. Inline editable document title.
4. Save state adjacent to title: `Saved`, `Saving…`, `Unsaved`, `Error`.
5. Undo and redo icon buttons.
6. Primary `Export` action at the far right.

Rules:

- Do not place every editing action in the top bar.
- Keep the top bar visually quiet and compact.
- Do not display a green success badge permanently when the document is saved. Use a small icon/text state.
- Undo/redo should show disabled states clearly.

## 9.3 Left tool rail

Only display tools that are implemented:

- Select
- Text
- Rectangle
- Circle / ellipse
- Image

Each tool:
- uses one 36–40px target;
- has a tooltip and keyboard shortcut where supported;
- shows a selected state via a quiet green tint and a clear icon/text contrast;
- uses the same icon family and stroke weight;
- never uses emoji or decorative labels.

Do not add unimplemented tools such as pen, gradient, frame, video, or crop just to make the app look more complete.

## 9.4 Canvas workspace

- Use `--rv-stage` as the surrounding workspace.
- Keep the actual artwork at its correct aspect ratio.
- Centre the document in the available region.
- Show a subtle shadow around the page, not an ornamental frame.
- Keep adequate room for selection handles and guides.
- Use a very subtle grid only if it helps orientation; default to no grid if it becomes visual noise.
- Canvas overlays such as safe margins and balance guides must be toggleable and visually distinct from actual design content.
- Do not add decorative gradients or glowing halos behind the page.
- The artwork should be the strongest visual object in the editor.

## 9.5 Right panel — four clear workspaces

Use a compact top-level tab system:

| Tab | Existing component | Purpose |
|---|---|---|
| Design | `Inspector` | Properties of selection / document |
| Layout | `TemplateStudio` | Text, structure, brand and element operations |
| DNA | `CompositionLab` | Composition analysis and transformations |
| Layers | `LayersPanel` | Layer list and ordering |

Rules:

- Only one main panel is visible at a time.
- Do not delete existing component logic to achieve tabs.
- Maintain the canvas selection when switching tabs.
- Do not switch tabs unexpectedly whenever an object is selected.
- Each panel has its own scroll region.
- Panel sections use labels and dividers, not a card around every control.
- Keep the most frequent controls expanded; place advanced options behind progressive disclosure.
- A selected object summary can appear at the top: `Text · Headline`, `Image`, or `3 objects selected`.

## 9.6 Design tab

Context-sensitive content:

- No selection: document background, dimensions, preset, brand theme.
- Text selection: content, font, size, weight, alignment, line spacing / letter spacing only where supported, fill, opacity, effects.
- Shape selection: position, dimensions, rotation, fill, stroke, opacity, corner radius only where supported.
- Image selection: position, dimensions, rotation, opacity, fit/crop only if implemented, effects.
- Multiple selection: align, distribute, group/ungroup, common supported properties.

Do not show irrelevant disabled controls. Hide controls that cannot apply. Do not create new functionality purely to fill a panel.

## 9.7 Layout tab

Group Template Studio commands by intent:

1. **Content:** find/replace, role-based text rewrite, case transform.
2. **Structure:** select by role, layout swap, auto-fit headlines.
3. **Brand:** apply/shuffle theme, replace colour, extract palette.
4. **Elements:** insert element presets.
5. **Protection:** lock/unlock selection and brand frames.

Keep labels short and actions predictable. Separate destructive/large-impact actions from ordinary formatting controls.

## 9.8 DNA tab

Composition DNA is Reverse's differentiator. It must look like a thoughtful analysis workspace, not a miscellaneous button collection.

Recommended order:

1. Header: `Composition DNA` and concise explanation.
2. Main summary: balance/Atelier score with clear context.
3. Findings: concise strengths and issues.
4. Structure summary: roles, relationships, palette, geometry, hierarchy.
5. Actions: Copy DNA, Reflow Pack, Hierarchy Twin, Transplant DNA.

Design rules:

- Do not imply scientific accuracy if the score is heuristic.
- Explain what a score is based on.
- Link a finding to the affected object where possible.
- Use olive accent sparingly for one meaningful marker only.
- Explain what a transformation will change before applying it.
- Provide preview / cancel where the operation may significantly alter the layout.

## 9.9 Layers tab

- Compact rows with consistent vertical rhythm.
- Each row: visibility, type/role, layer name, contextual menu.
- Selected row gets a quiet tinted background and clear indicator.
- Keep role colours muted; never make the layer panel a rainbow.
- Truncate long names gracefully; expose full names via tooltip or title.
- Visibility and lock states must have accessible labels.
- Drag handles should appear on hover/focus, not clutter every row at rest.

## 9.10 Bottom status bar

Show only low-priority operational details:

- document dimensions;
- zoom percentage and fit action;
- selection count/type;
- concise local save status if needed.

Do not repeat the complete top-bar content.

---

# 10. Prompt Studio — AI-like workflow without generic AI chrome

Prompt Studio is a feature of Reverse, not a separate chatbot product.

- Put the prompt field close to the user's task and generated results.
- Use a clear label and concise prompt hint.
- Format and mood controls are optional refinements, grouped compactly.
- The Generate action is the one primary button in the prompt region.
- Example prompts are text chips or short example rows; avoid a wall of bright pills.
- Display generated designs as real editable previews, not fake image cards.
- Show relevant metadata: format, mood, template source where available.
- Each result has a direct `Open` action.
- If generation is local and template-scored, do not imply a cloud AI model generated the output.
- Do not add a chat bubble, AI avatar, sparkle badge, or floating assistant panel unless a real conversational workflow exists.

### Prompt result layout

- Desktop: 3–4 columns depending on preview ratio and available width.
- Mobile: 1–2 columns.
- Use a uniform card structure with preview first and compact metadata below.
- The preview should take priority over the card chrome.

---

# 11. Template Studio, Composition Lab, and advanced tools

The editor must not feel like every feature has been inserted as a separate mini-app.

## Template Studio

- Use grouped sections, not a long flat menu.
- Show current context and selected object count when relevant.
- Use compact controls and precise labels.
- Put irreversible or broad operations behind confirmation or preview.
- Explain whether an operation changes text, structure, colour, or geometry.

## Composition Lab

- Visualise the composition in a structured way.
- Keep the score secondary to meaningful findings.
- Make DNA copy/paste affordances clear and predictable.
- Use plain language alongside technical role names.
- Explain when Reflow Pack may move, scale, wrap, or crop elements.

## Command palette

- Trigger with the existing Ctrl/Cmd+K shortcut.
- Search actions by clear verbs and nouns.
- Group commands by category.
- Show shortcuts aligned to the right.
- Keep search focus automatically when opened.
- Support arrow navigation, Enter, Escape, and visible focus.
- Do not add commands that have no working handler.

---

# 12. Responsive behaviour

## Desktop — 1280px and above

- Full editor: tool rail + canvas + right panel.
- The canvas consumes the flexible area.
- The right panel should be 320–360px and collapsible.
- Hub grid: 4–5 columns only when previews remain large enough to judge.

## Tablet / compact desktop — 768px to 1279px

- Tool rail remains compact.
- Right panel narrows to 280–320px or becomes a drawer.
- Header labels collapse before primary actions.
- Hub grid uses 2–3 columns.
- Do not let toolbar content wrap into several unplanned rows.

## Mobile — below 768px

Mobile editor is a compact mode, not a scaled desktop editor:

- Header: back, short document title/save state, export menu.
- Tool rail becomes a bottom bar or horizontal tool strip.
- Inspector / Layout / DNA / Layers become a bottom sheet or drawer with tabs.
- Canvas receives the remaining viewport height and maintains the document ratio.
- Never stack every editor panel underneath the canvas.
- Touch targets should be at least 44px where practical.
- No hover-only actions.
- Hub: 1–2 columns depending on preview size.
- Landing hero stacks copy and real product preview in a deliberate order.

---

# 13. Accessibility and quality standards

- Meet WCAG AA contrast for standard text and controls wherever possible.
- Do not use colour as the sole method of conveying state.
- Provide visible `:focus-visible` treatment.
- Every icon-only button needs an accessible name and tooltip.
- Inputs need persistent labels.
- Menus, tabs, dialogs, and drawers must be keyboard operable.
- Selection states must be visible without relying only on subtle colour.
- Support `prefers-reduced-motion`.
- Avoid low-contrast text and overly small metadata.
- Test the editor with keyboard-only navigation.
- Do not use a 10px font for functional information.

---

# 14. Frontend implementation rules for Cursor

Before changing code:

1. Inspect the current page, component tree, CSS and existing handlers.
2. Identify the actual shared styling system and current font imports.
3. Make a brief implementation plan listing exact files.
4. Keep feature logic separate from presentation changes.
5. Reuse existing components where possible; do not duplicate a second button/input system.
6. Implement tokens first, then shared components, then page layouts.
7. Make one route visually correct before copying patterns to another route.
8. Run the build and available tests after each phase.
9. Inspect the rendered UI at desktop and mobile sizes.
10. Do not claim the design is complete until screenshots have been reviewed.

## Do not

- Replace a functioning editor with a static mockup.
- Remove controls to make a screenshot look cleaner.
- introduce an additional component library without need.
- add a new font or colour without updating this document and explaining why.
- add fake user data, fake charts, fake testimonials, or fake cloud statuses.
- create cards around every section.
- use large gradients, glassmorphism, glows, floating blobs, neon accents, or random 3D art.
- use arbitrary animation to make the page appear premium.
- redesign document serialization, Fabric bridge, Composition DNA logic, or persistence while performing a styling task.
- add an unimplemented feature to the visible toolbar.

## Recommended implementation order

### Design pass 1 — Foundation

- Consolidate tokens in the global stylesheet.
- Simplify typography to IBM Plex Sans + limited Instrument Serif.
- Standardise button, input, tab, card, popover, and icon-button styles.
- Remove contradictory route-level palette values.
- Ensure focus/hover/disabled states are consistent.

### Design pass 2 — Editor

- Rework the app header hierarchy.
- Establish the compact left tool rail.
- Keep canvas centre stage.
- Consolidate right-side tools into Design / Layout / DNA / Layers tabs.
- Refine Layers, Inspector, Template Studio, and Composition Lab spacing.
- Add responsive drawer/bottom-sheet behaviour.

### Design pass 3 — Create hub

- Reorder content around starting, recent work, and template discovery.
- Use real `DesignPreview` output.
- Refine preset and template card proportions.
- Implement useful empty and local-save states.

### Design pass 4 — Landing page

- Create the editorial hero with real output previews.
- Explain Composition DNA visually.
- Show real workflows instead of generic feature cards.
- Refine CTA and footer hierarchy.

### Design pass 5 — Visual QA

- Capture screenshots at 1440×900, 1280×800, 1024×768, 768×1024, and 390×844.
- Review alignment, text wrapping, density, overflow, and visual hierarchy.
- Test common interactions and all component states.
- Fix actual defects; do not add decoration to hide them.

---

# 15. Cursor prompts — use one task at a time

## Master instruction — paste once at the start

```text
Read REVERSE_DESIGN_DIRECTION_V2.md completely before making any frontend changes.

You are acting as a senior product designer and frontend engineer responsible for a premium creative application. Follow the document's Quiet Precision art direction. Do not invent a new visual style.

The existing product already has working features. Preserve all handlers, routes, editor state, Fabric.js interactions, save/load, keyboard shortcuts, Prompt Studio, Composition DNA, Template Studio, layers, Inspector, undo/redo, and export behaviour.

First inspect the existing code and report:
1. Current design inconsistencies against the guide.
2. Exact files that need changes.
3. Any current design tokens/components that can be reused.
4. Risks to existing functionality.

Do not edit files until you provide this short plan. Then implement only the task I specify next.
```

## Task 1 — Design foundation

```text
Implement Design Pass 1 from REVERSE_DESIGN_DIRECTION_V2.md.

Consolidate the colour, typography, spacing, radius, border, shadow, and motion tokens. Use IBM Plex Sans for the product UI and Instrument Serif only for restrained editorial accents on the landing page. Do not introduce new fonts.

Standardise shared buttons, inputs, tabs, icon buttons, popovers, and focus states. Remove conflicting route-level styles and duplicated values.

Do not redesign page layouts yet. Do not change business logic. Show the files changed and provide before/after screenshots of the shared components.
```

## Task 2 — Editor redesign

```text
Redesign only /edit/:id using the Editor section of REVERSE_DESIGN_DIRECTION_V2.md.

Create a professional editor hierarchy: compact top bar, left tool rail, dominant canvas workspace, and right panel with Design / Layout / DNA / Layers tabs. Preserve all existing functionality and selection state. Reuse the existing components and handlers.

Do not invent new tools. Do not remove any existing commands. Make the panel independently scrollable and implement responsive tablet/mobile behaviour.

After implementation, test selection, text editing, shape editing, image upload, layers visibility/order, Template Studio actions, Composition Lab actions, undo/redo, save/reload, and export. Report which tests actually passed.
```

## Task 3 — Create hub redesign

```text
Redesign only /create using the Create Hub section of REVERSE_DESIGN_DIRECTION_V2.md.

Prioritise a clear starting action, actual recent designs, real presets, and a useful template library. Use existing DesignPreview components and IndexedDB data. Keep local-first status explicit. Do not add fake data or cloud collaboration UI.

Make the layout responsive. Preserve all route navigation and design-open behaviour. Provide screenshots and test opening a preset, opening a template, reopening a saved design, and deleting a design.
```

## Task 4 — Landing redesign

```text
Redesign only / using the Landing Page section of REVERSE_DESIGN_DIRECTION_V2.md.

Create an art-directed but restrained editorial landing page. Use real Reverse templates/design previews. Explain Prompt Studio and Composition DNA with real product capabilities. Avoid gradient blobs, fake testimonials, made-up numbers, stock photos, and generic AI illustrations.

Keep the main CTA obvious and preserve navigation to /create and the editor. Provide desktop and mobile screenshots. Verify every CTA and link.
```

## Task 5 — Design critique / visual QA

```text
Act as a strict design director reviewing Reverse against REVERSE_DESIGN_DIRECTION_V2.md.

Inspect screenshots and the running application at 1440×900, 1280×800, 1024×768, 768×1024, and 390×844.

Score each route from 1–5 on:
- visual hierarchy;
- typography;
- colour restraint;
- spacing and alignment;
- component consistency;
- canvas focus;
- responsive quality;
- accessibility;
- product identity;
- interaction-state completeness.

List specific defects with route, component, and location. Fix only verified defects. Do not add decorative elements to increase the score. Retest the affected flows and provide final screenshots.
```

---

# 16. Final design acceptance checklist

A route is not complete until all relevant items pass.

## Brand and visual system

- [ ] The palette uses warm neutrals, graphite, one deep-green action colour, and rare olive accent.
- [ ] IBM Plex Sans drives the UI; Instrument Serif is a limited editorial accent.
- [ ] Typography uses a clear scale and readable line heights.
- [ ] Spacing follows the documented scale.
- [ ] Borders and shadows are restrained and consistent.
- [ ] No random gradients, glass cards, glowing buttons, or decorative blobs.

## Landing page

- [x] The product purpose is clear without scrolling.
- [x] Hero preview uses actual Reverse output.
- [x] Prompt Studio and Composition DNA are explained accurately.
- [x] Main CTA works.
- [x] No fake proof, invented metrics, or stock-image filler.
- [x] Full-bleed studio hero (dark stage) is an accepted evolution of Quiet Precision for `/` only; app chrome elsewhere stays light.

## Create hub

- [ ] User can start a design quickly.
- [ ] Preset ratios are correct.
- [ ] Recent designs show actual local data.
- [ ] Template previews use correct aspect ratios.
- [ ] Empty state explains local storage clearly.
- [ ] No overflow at tablet/mobile widths.

## Editor

- [ ] Canvas is the main visual focus.
- [ ] Top bar is compact and ordered by importance.
- [ ] Tool rail contains only working tools.
- [ ] Right panel has clear Design / Layout / DNA / Layers navigation.
- [ ] Selected states are clear without heavy saturation.
- [ ] Existing editing operations still work.
- [ ] Side panel scroll is independent.
- [ ] Mobile editor uses drawers/sheets rather than stacked panels.

## Interaction and accessibility

- [ ] Hover, pressed, focus, disabled, loading, empty, and error states exist where relevant.
- [ ] Keyboard navigation works for menus, tabs, dialogs, and command palette.
- [ ] Icon-only buttons have accessible names.
- [ ] Colour is not the only status cue.
- [ ] Text remains legible at supported viewport sizes.
- [ ] Reduced-motion preference is respected.

## Engineering quality

- [ ] No existing feature handlers were removed.
- [ ] No fake or placeholder data was introduced.
- [ ] Build passes.
- [ ] Relevant tests pass.
- [ ] Before/after screenshots are saved.
- [ ] All visible controls have a working action or are clearly disabled with an explanation.

---

# 17. Design research and reference notes

The following current references informed this direction. They are principles and examples, not rules to copy literally. Web trends change; do not chase a trend unless it improves Reverse's usability or product identity.

1. **Figma Learn — Define your design system:** foundations such as colour, typography, spacing, accessibility, layouts, and documentation.  
   https://help.figma.com/hc/en-us/articles/14552740206743-Lesson-2-Define-your-design-system

2. **Figma — Typography systems:** consistent text styles and reusable hierarchy across an interface.  
   https://www.figma.com/best-practices/typography-systems-in-figma/

3. **Linear — UI refresh, March 12, 2026:** a calmer, more consistent interface, improved scanability, consistent headers/navigation/view controls, and quieter sidebars.  
   https://linear.app/changelog/2026-03-12-ui-refresh

4. **SaaS UI Design — 7 SaaS UI Design Trends for 2026:** calm design, progressive disclosure, and hiding non-essential controls until needed. Treat as an industry observation, not an absolute rule.  
   https://www.saasui.design/blog/7-saas-ui-design-trends-2026

5. **AYDesign — SaaS UI design trends to watch in 2026:** calm density, inline AI, keyboard-first workflows, editorial typography, and accessible motion. Use only patterns that serve Reverse's workflow.  
   https://www.aydesign.ai/blog/saas-ui-design-trends-2026

6. **Apple Human Interface Guidelines — Typography:** legibility, hierarchy, limited typeface families, and avoiding overly light weights.  
   https://developer.apple.com/design/human-interface-guidelines/typography

7. **Apple Human Interface Guidelines — Color:** use colour consistently and avoid relying only on colour to communicate state.  
   https://developer.apple.com/design/human-interface-guidelines/color

**Research accessed:** 20 November 2026.

---

# Final instruction

Build Reverse like a carefully art-directed professional creative tool—not like a landing-page template and not like a generic AI dashboard. The design should be quiet enough to let artwork lead, precise enough for serious editing, distinctive enough to be remembered, and consistent enough that every new feature feels like it belongs.
