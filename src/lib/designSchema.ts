import type { PresetId } from './presets'

/**
 * Document schema version (independent of IndexedDB DB version).
 * v1 — original left/top + type-specific geometry; scale folded into sizes; no flips.
 * v2 — explicit scaleX/scaleY/flipX/flipY on every node; base geometry kept separate.
 * v3 — groups store recursive children[] (not opaque Fabric snapshots).
 * v4 — images reference assetId + nondestructive crop/fit; no embedded binary src.
 * v5 — multi-page: pages[] is source of truth; width/height/background/objects mirror the active page.
 */
export const DESIGN_SCHEMA_VERSION = 5 as const

export type DesignObjectType =
  | 'text'
  | 'rect'
  | 'circle'
  | 'ellipse'
  | 'image'
  | 'group'

/** Semantic intent for Composition Lab (DNA / reflow / balance). */
export type LayerRole =
  | 'auto'
  | 'headline'
  | 'subhead'
  | 'kicker'
  | 'cta'
  | 'body'
  | 'accent'
  | 'frame'
  | 'media'

export interface LayerShadow {
  color: string
  blur: number
  offsetX: number
  offsetY: number
}

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'

/**
 * Canonical transform contract for every node.
 *
 * Origin conventions (do not mix):
 * - text: originX follows textAlign (left/center/right), originY = top.
 *   `left`/`top` is the Fabric text origin point.
 * - rect, circle, ellipse, image, group: originX/Y = center.
 *   `left`/`top` is the object centre.
 *
 * Base geometry (width/height/radius/rx/ry/fontSize) is stored unscaled.
 * Visual size = base × scale. Never fold scale into base on serialize.
 */
export interface NodeTransform {
  x: number
  y: number
  rotation: number
  scaleX: number
  scaleY: number
  flipX: boolean
  flipY: boolean
}

export const TRANSFORM_DEFAULTS = {
  angle: 0,
  scaleX: 1,
  scaleY: 1,
  flipX: false,
  flipY: false,
} as const

export interface DesignObjectBase {
  id: string
  type: DesignObjectType
  left: number
  top: number
  angle: number
  scaleX: number
  scaleY: number
  flipX: boolean
  flipY: boolean
  opacity?: number
  selectable?: boolean
  locked?: boolean
  visible?: boolean
  name?: string
  role?: LayerRole
  shadow?: LayerShadow | null
  blendMode?: BlendMode
  stroke?: string
  strokeWidth?: number
}

export interface TextObject extends DesignObjectBase {
  type: 'text'
  text: string
  fontSize: number
  fontFamily?: string
  fontWeight?: string | number
  /** Fabric fontStyle — italic faces must be loaded for the family. */
  fontStyle?: 'normal' | 'italic'
  underline?: boolean
  /**
   * Text box width in design units (Fabric Textbox).
   * When omitted, hydrate derives a wrap width from content.
   */
  boxWidth?: number
  /** Fabric lineHeight multiplier (default ~1.16). */
  lineHeight?: number
  /** Fabric charSpacing in 1/1000 em. */
  charSpacing?: number
  fill: string
  textAlign?: 'left' | 'center' | 'right'
}

export const TEXT_STYLE_PRESETS = [
  { id: 'title', label: 'Title', fontSize: 72, fontWeight: 700, lineHeight: 1.05, boxWidth: 720 },
  { id: 'subtitle', label: 'Subtitle', fontSize: 36, fontWeight: 600, lineHeight: 1.2, boxWidth: 640 },
  { id: 'body', label: 'Body', fontSize: 22, fontWeight: 400, lineHeight: 1.35, boxWidth: 560 },
  { id: 'label', label: 'Label', fontSize: 14, fontWeight: 600, lineHeight: 1.2, boxWidth: 320 },
  { id: 'cta', label: 'CTA', fontSize: 20, fontWeight: 700, lineHeight: 1.1, boxWidth: 280 },
] as const

export type TextStylePresetId = (typeof TEXT_STYLE_PRESETS)[number]['id']

export interface RectObject extends DesignObjectBase {
  type: 'rect'
  width: number
  height: number
  fill: string
  rx?: number
  ry?: number
}

export interface CircleObject extends DesignObjectBase {
  type: 'circle'
  radius: number
  fill: string
}

export interface EllipseObject extends DesignObjectBase {
  type: 'ellipse'
  rx: number
  ry: number
  fill: string
}

export interface GroupObject extends DesignObjectBase {
  type: 'group'
  /** Child coordinates are local to the group frame (Fabric group space). */
  children: DesignObject[]
}

/**
 * How the cropped source maps into the display frame (width × height).
 * Crop is always in source-pixel space; frame is design units.
 */
export type ImageFit = 'contain' | 'cover' | 'stretch'

/**
 * Crop rectangle in SOURCE PIXEL space (not design units, not normalized).
 * Default = full natural image. Editing crop never mutates the asset blob.
 */
export interface ImageCrop {
  x: number
  y: number
  width: number
  height: number
}

export interface ImageObject extends DesignObjectBase {
  type: 'image'
  /** IndexedDB assets store key. Empty only while legacySrc awaits materialization. */
  assetId: string
  /** Full source pixel size before crop. */
  naturalWidth: number
  naturalHeight: number
  /** Unscaled display frame in design units. */
  width: number
  height: number
  fit: ImageFit
  crop: ImageCrop
  /**
   * Transient embedded/remote source for migration / missing-asset relink.
   * Cleared once a real assetId is written. Never prefer over assetId.
   */
  legacySrc?: string
}

export function fullImageCrop(naturalWidth: number, naturalHeight: number): ImageCrop {
  return {
    x: 0,
    y: 0,
    width: Math.max(1, naturalWidth),
    height: Math.max(1, naturalHeight),
  }
}

export function isImageFit(value: unknown): value is ImageFit {
  return value === 'contain' || value === 'cover' || value === 'stretch'
}

export type DesignObject =
  | TextObject
  | RectObject
  | CircleObject
  | EllipseObject
  | ImageObject
  | GroupObject

/** One artboard inside a design (carousel slide, campaign page, etc.). */
export interface DesignPage {
  id: string
  name: string
  width: number
  height: number
  background: string
  objects: DesignObject[]
}

export interface DesignDocument {
  version: typeof DESIGN_SCHEMA_VERSION
  id: string
  name: string
  presetId: PresetId
  /** Ordered pages; source of truth for every artboard. */
  pages: DesignPage[]
  /** Currently edited page — mirrors width/height/background/objects below. */
  activePageId: string
  /**
   * Active-page mirrors (kept in sync with pages[activePageId]).
   * Existing DNA / QA / studio code reads these without page awareness.
   */
  width: number
  height: number
  background: string
  objects: DesignObject[]
  updatedAt: number
  createdAt: number
}

export type TemplateCategory =
  | 'Launch'
  | 'Editorial'
  | 'Promo'
  | 'Quote'
  | 'Story'
  | 'Thumbnail'
  | 'Social'

export interface DesignTemplate {
  id: string
  name: string
  category: TemplateCategory
  summary: string
  presetId: PresetId
  thumbnailBg: string
  /** Topic words used to rank this layout against a prompt. */
  keywords?: string[]
  document: Omit<DesignDocument, 'id' | 'name' | 'updatedAt' | 'createdAt'>
}

export function getNodeTransform(obj: DesignObject): NodeTransform {
  return {
    x: obj.left,
    y: obj.top,
    rotation: obj.angle,
    scaleX: obj.scaleX,
    scaleY: obj.scaleY,
    flipX: obj.flipX,
    flipY: obj.flipY,
  }
}

/** Axis-aligned unrotated display size (base × |scale|). */
export function getEffectiveSize(obj: DesignObject): { width: number; height: number } {
  const sx = Math.abs(obj.scaleX)
  const sy = Math.abs(obj.scaleY)
  switch (obj.type) {
    case 'rect':
      return { width: obj.width * sx, height: obj.height * sy }
    case 'circle':
      return { width: obj.radius * 2 * sx, height: obj.radius * 2 * sy }
    case 'ellipse':
      return { width: obj.rx * 2 * sx, height: obj.ry * 2 * sy }
    case 'text': {
      // Prefer explicit boxWidth. Fallback uses average Latin advance (not a hard-coded
      // glyph guess multiplied by full string length). For wrapping-aware height use
      // measureTextBox() from geometry.ts when available.
      const lineHeight = obj.lineHeight ?? 1.16
      const explicitLines = Math.max(1, obj.text.split('\n').length)
      const avgAdvance = 0.56
      const contentWidth = Math.max(
        1,
        ...obj.text.split('\n').map((line) => Math.max(1, line.length) * obj.fontSize * avgAdvance),
      )
      const width =
        (obj.boxWidth && obj.boxWidth > 0 ? obj.boxWidth : Math.max(24, contentWidth)) * sx
      const height = obj.fontSize * lineHeight * explicitLines * sy
      return { width, height }
    }
    case 'image':
      return {
        width: Math.max(1, obj.width) * sx,
        height: Math.max(1, obj.height) * sy,
      }
    case 'group': {
      if (obj.children.length === 0) return { width: 80 * sx, height: 80 * sy }
      let minLeft = Number.POSITIVE_INFINITY
      let minTop = Number.POSITIVE_INFINITY
      let maxRight = Number.NEGATIVE_INFINITY
      let maxBottom = Number.NEGATIVE_INFINITY
      for (const child of obj.children) {
        const childSize = getEffectiveSize(child)
        const childLeft =
          child.type === 'text'
            ? child.textAlign === 'center'
              ? child.left - childSize.width / 2
              : child.textAlign === 'right'
                ? child.left - childSize.width
                : child.left
            : child.left - childSize.width / 2
        const childTop = child.type === 'text' ? child.top : child.top - childSize.height / 2
        minLeft = Math.min(minLeft, childLeft)
        minTop = Math.min(minTop, childTop)
        maxRight = Math.max(maxRight, childLeft + childSize.width)
        maxBottom = Math.max(maxBottom, childTop + childSize.height)
      }
      return {
        width: Math.max(1, maxRight - minLeft) * sx,
        height: Math.max(1, maxBottom - minTop) * sy,
      }
    }
  }
}

export function createEmptyDesign(
  presetId: PresetId,
  width: number,
  height: number,
  name = 'Untitled',
): DesignDocument {
  const now = Date.now()
  const pageId = crypto.randomUUID()
  const page: DesignPage = {
    id: pageId,
    name: 'Page 1',
    width,
    height,
    background: '#ffffff',
    objects: [],
  }
  return {
    version: DESIGN_SCHEMA_VERSION,
    id: crypto.randomUUID(),
    name,
    presetId,
    pages: [page],
    activePageId: pageId,
    width,
    height,
    background: '#ffffff',
    objects: [],
    createdAt: now,
    updatedAt: now,
  }
}

export function templateToDesign(
  template: DesignTemplate,
  name?: string,
): DesignDocument {
  const now = Date.now()
  const base = template.document
  const pages =
    Array.isArray(base.pages) && base.pages.length > 0
      ? base.pages
      : [
          {
            id: crypto.randomUUID(),
            name: 'Page 1',
            width: base.width,
            height: base.height,
            background: base.background,
            objects: base.objects,
          },
        ]
  const activePageId =
    pages.some((page) => page.id === base.activePageId)
      ? base.activePageId
      : pages[0]!.id
  const active = pages.find((page) => page.id === activePageId) ?? pages[0]!
  return {
    ...base,
    version: DESIGN_SCHEMA_VERSION,
    id: crypto.randomUUID(),
    name: name ?? template.name,
    pages,
    activePageId: active.id,
    width: active.width,
    height: active.height,
    background: active.background,
    objects: active.objects,
    createdAt: now,
    updatedAt: now,
  }
}
