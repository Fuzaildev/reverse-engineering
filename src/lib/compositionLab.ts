import type {
  DesignDocument,
  DesignObject,
  ImageObject,
  LayerRole,
  TextObject,
} from './designSchema'
import {
  DESIGN_SCHEMA_VERSION,
  TRANSFORM_DEFAULTS,
  type GroupObject,
} from './designSchema'
import {
  aspectRatio,
  containSize,
  measureTextLineWidth,
  outsideSafeArea,
  rectsOverlap,
  worldBounds,
  type RectBounds,
} from './geometry'
import { cloneNodeWithFreshIds, flattenLeafNodes, mapNodes } from './sceneGraph'
import { PRESETS, type PresetId } from './presets'

export const ROLE_OPTIONS: { id: LayerRole; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'headline', label: 'Headline' },
  { id: 'subhead', label: 'Subhead' },
  { id: 'kicker', label: 'Kicker' },
  { id: 'cta', label: 'CTA' },
  { id: 'body', label: 'Body' },
  { id: 'accent', label: 'Accent' },
  { id: 'frame', label: 'Frame' },
  { id: 'media', label: 'Media' },
]

/** @deprecated Prefer CompositionGene — kept for clipboard / transplant compatibility. */
export interface Gene {
  id: string
  role: Exclude<LayerRole, 'auto'>
  type: DesignObject['type']
  nx: number
  ny: number
  nw: number
  nh: number
  mass: number
  angle: number
  opacity: number
  fill?: string
  text?: string
  fontSize: number
  fontFamily?: string
  fontWeight?: string | number
  textAlign?: TextObject['textAlign']
  rx?: number
  source: DesignObject
}

export type GeneConstraint = {
  keepAspectRatio?: boolean
  minWidth?: number
  minHeight?: number
  minFontSize?: number
  maxFontSize?: number
  safeArea?: boolean
  keepWithParent?: boolean
  allowCrop?: boolean
}

export type ContentPayload =
  | {
      kind: 'text'
      text: string
      fontSize: number
      fontFamily?: string
      fontWeight?: string | number
      textAlign?: TextObject['textAlign']
      fill: string
    }
  | {
      kind: 'image'
      assetId: string
      naturalWidth: number
      naturalHeight: number
      width: number
      height: number
      fit: ImageObject['fit']
      crop: ImageObject['crop']
      legacySrc?: string
    }
  | {
      kind: 'shape'
      fill: string
      rx?: number
      radius?: number
      shapeWidth?: number
      shapeHeight?: number
      ellipseRx?: number
      ellipseRy?: number
    }
  | {
      kind: 'group'
      source: GroupObject
    }

export interface CompositionGene {
  sourceNodeId: string
  role: Exclude<LayerRole, 'auto'>
  nodeType: DesignObject['type']
  parentId?: string
  zOrder: number
  normalizedFrame: { x: number; y: number; width: number; height: number }
  rotation: number
  opacity: number
  aspectRatio: number
  mass: number
  constraints: GeneConstraint
  contentRef: string
}

export type LayoutRelationshipKind =
  | 'stack-below'
  | 'align-left'
  | 'align-center'
  | 'keep-together'
  | 'safe-anchor'

export interface LayoutRelationship {
  kind: LayoutRelationshipKind
  fromId: string
  toId: string
  gap?: number
}

export type ReflowWarningCode =
  | 'text-too-small'
  | 'text-overflow'
  | 'image-aspect-changed'
  | 'collision'
  | 'outside-safe-area'
  | 'unmapped-content'

export interface ReflowWarning {
  code: ReflowWarningCode
  nodeId?: string
  message: string
}

export type ReflowDiffKind = 'moved' | 'resized' | 'rewrapped' | 'recropped' | 'unmatched'

export interface ReflowDiffEntry {
  kind: ReflowDiffKind
  sourceNodeId: string
  targetNodeId?: string
  detail: string
}

export interface CompositionDNA {
  version: 2
  name: string
  sourceDesignId?: string
  sourcePresetId: PresetId
  width: number
  height: number
  background: string
  palette: string[]
  /** v2 structure genes */
  composition: CompositionGene[]
  content: Record<string, ContentPayload>
  relationships: LayoutRelationship[]
  /** Legacy flat genes for transplant / older UI lists */
  genes: Gene[]
  balance: BalanceReport
  extractedAt: number
}

export interface BalanceReport {
  cx: number
  cy: number
  score: number
  biasX: 'left' | 'center' | 'right'
  biasY: 'top' | 'middle' | 'bottom'
  contrast: number
  safeMargin: number
  fitLabel: string
}

export interface ReflowResult {
  document: DesignDocument
  warnings: ReflowWarning[]
  diff: ReflowDiffEntry[]
  dnaVersion: 2
  sourceDesignId?: string
  targetPresetId: PresetId
}

export interface ReflowPackResult {
  sourceId: string
  variants: DesignDocument[]
  results: ReflowResult[]
  dna: CompositionDNA
}

const DNA_KEY = 'reverse.composition-dna'
const MIN_HEADLINE_FONT = 22
const MIN_BODY_FONT = 14

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function luminance(hex: string) {
  const raw = hex.replace('#', '')
  if (raw.length !== 6) return 0.5
  const r = parseInt(raw.slice(0, 2), 16) / 255
  const g = parseInt(raw.slice(2, 4), 16) / 255
  const b = parseInt(raw.slice(4, 6), 16) / 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function opticalMass(obj: DesignObject, bounds: RectBounds, canvasArea: number) {
  const area = Math.max(1, bounds.width * bounds.height)
  const fillL = 'fill' in obj && typeof obj.fill === 'string' ? luminance(obj.fill) : 0.5
  const contrast = Math.abs(fillL - 0.5) * 2
  const typeBoost =
    obj.type === 'text' ? 1.55 : obj.type === 'image' ? 1.2 : obj.type === 'circle' ? 1.05 : 1
  const sizeBoost = obj.type === 'text' ? clamp(obj.fontSize / 72, 0.6, 2.4) : 1
  return (area / canvasArea) * (0.55 + contrast) * typeBoost * sizeBoost * (obj.opacity ?? 1)
}

export function inferRole(
  obj: DesignObject,
  all: DesignObject[],
  w: number,
  h: number,
): Exclude<LayerRole, 'auto'> {
  if (obj.role && obj.role !== 'auto') return obj.role
  if (obj.type === 'image') return 'media'
  if (obj.type === 'rect' || obj.type === 'circle' || obj.type === 'ellipse') {
    const b = worldBounds(obj, w)
    const coverage = (b.width * b.height) / (w * h)
    if (coverage > 0.28 || b.width > w * 0.85 || b.height > h * 0.85) return 'frame'
    return 'accent'
  }
  if (obj.type !== 'text') return 'body'

  const texts = all.filter((item): item is TextObject => item.type === 'text')
  const maxSize = Math.max(...texts.map((t) => t.fontSize), obj.fontSize)
  const ratio = obj.fontSize / maxSize
  const y = obj.top / h
  const len = obj.text.trim().length

  if (ratio > 0.82) return 'headline'
  if (ratio > 0.55 && len < 48) return 'subhead'
  if (obj.fontSize <= 28 && y < 0.28) return 'kicker'
  if (obj.fontSize <= 30 && y > 0.72) return 'cta'
  if (len > 60) return 'body'
  if (y > 0.65) return 'cta'
  return 'body'
}

export function analyzeBalance(doc: DesignDocument): BalanceReport {
  const canvasArea = doc.width * doc.height
  let mx = 0
  let my = 0
  let mass = 0
  let minContrast = 1
  let edgePressure = 0

  const leaves = flattenLeafNodes(doc.objects)
  for (const obj of leaves) {
    const b = worldBounds(obj, doc.width)
    const m = opticalMass(obj, b, canvasArea)
    mx += b.cx * m
    my += b.cy * m
    mass += m
    if ('fill' in obj && typeof obj.fill === 'string') {
      minContrast = Math.min(minContrast, Math.abs(luminance(obj.fill) - luminance(doc.background)))
    }
    if (outsideSafeArea(b, doc.width, doc.height)) edgePressure += 1
  }

  const cx = mass > 0 ? mx / mass / doc.width : 0.5
  const cy = mass > 0 ? my / mass / doc.height : 0.5
  const drift = Math.hypot(cx - 0.5, cy - 0.48)
  const score = clamp(Math.round(100 - drift * 160 - edgePressure * 4 + minContrast * 18), 1, 99)

  const biasX = cx < 0.42 ? 'left' : cx > 0.58 ? 'right' : 'center'
  const biasY = cy < 0.4 ? 'top' : cy > 0.62 ? 'bottom' : 'middle'
  const safeMargin = clamp(1 - edgePressure / Math.max(1, leaves.length), 0, 1)
  const contrast = clamp(minContrast, 0, 1)
  const fitLabel =
    score >= 82
      ? 'Balanced estimate'
      : score >= 65
        ? 'Slightly tipped'
        : score >= 45
          ? 'Needs air'
          : 'Crowded / tipped'

  return { cx, cy, score, biasX, biasY, contrast, safeMargin, fitLabel }
}

function contentFromObject(obj: DesignObject): ContentPayload {
  if (obj.type === 'text') {
    return {
      kind: 'text',
      text: obj.text,
      fontSize: obj.fontSize,
      fontFamily: obj.fontFamily,
      fontWeight: obj.fontWeight,
      textAlign: obj.textAlign,
      fill: obj.fill,
    }
  }
  if (obj.type === 'image') {
    return {
      kind: 'image',
      assetId: obj.assetId,
      naturalWidth: obj.naturalWidth,
      naturalHeight: obj.naturalHeight,
      width: obj.width,
      height: obj.height,
      fit: obj.fit,
      crop: { ...obj.crop },
      ...(obj.legacySrc ? { legacySrc: obj.legacySrc } : {}),
    }
  }
  if (obj.type === 'group') {
    return { kind: 'group', source: obj }
  }
  if (obj.type === 'circle') {
    return { kind: 'shape', fill: obj.fill, radius: obj.radius }
  }
  if (obj.type === 'ellipse') {
    return { kind: 'shape', fill: obj.fill, ellipseRx: obj.rx, ellipseRy: obj.ry }
  }
  return {
    kind: 'shape',
    fill: obj.fill,
    shapeWidth: obj.width,
    shapeHeight: obj.height,
    rx: obj.rx,
  }
}

function defaultConstraints(obj: DesignObject, role: Exclude<LayerRole, 'auto'>): GeneConstraint {
  if (obj.type === 'image') {
    return {
      keepAspectRatio: true,
      allowCrop: obj.fit === 'cover',
      safeArea: true,
      minWidth: 48,
      minHeight: 48,
    }
  }
  if (obj.type === 'text') {
    const minFont =
      role === 'headline' || role === 'subhead' ? MIN_HEADLINE_FONT : MIN_BODY_FONT
    return {
      minFontSize: minFont,
      maxFontSize: Math.max(minFont, Math.round(obj.fontSize * 1.4)),
      safeArea: true,
    }
  }
  if (role === 'frame') {
    return { keepAspectRatio: false, safeArea: false }
  }
  return { safeArea: true }
}

function buildRelationships(genes: CompositionGene[]): LayoutRelationship[] {
  const byRole = new Map<string, CompositionGene[]>()
  for (const gene of genes) {
    const list = byRole.get(gene.role) ?? []
    list.push(gene)
    byRole.set(gene.role, list)
  }
  const relationships: LayoutRelationship[] = []

  const stack = (upperRole: string, lowerRole: string) => {
    const upper = byRole.get(upperRole)?.[0]
    const lower = byRole.get(lowerRole)?.[0]
    if (!upper || !lower) return
    relationships.push({
      kind: 'stack-below',
      fromId: upper.sourceNodeId,
      toId: lower.sourceNodeId,
      gap: 0.02,
    })
    relationships.push({
      kind: 'align-left',
      fromId: upper.sourceNodeId,
      toId: lower.sourceNodeId,
    })
  }

  stack('kicker', 'headline')
  stack('headline', 'subhead')
  stack('subhead', 'body')
  stack('body', 'cta')
  stack('headline', 'cta')

  const media = byRole.get('media')?.[0]
  const headline = byRole.get('headline')?.[0]
  if (media && headline) {
    relationships.push({
      kind: 'keep-together',
      fromId: headline.sourceNodeId,
      toId: media.sourceNodeId,
    })
  }

  return relationships
}

function geneFromComposition(
  composition: CompositionGene,
  content: ContentPayload,
  source: DesignObject,
): Gene {
  return {
    id: composition.sourceNodeId,
    role: composition.role,
    type: composition.nodeType,
    nx: composition.normalizedFrame.x + composition.normalizedFrame.width / 2,
    ny: composition.normalizedFrame.y + composition.normalizedFrame.height / 2,
    nw: composition.normalizedFrame.width,
    nh: composition.normalizedFrame.height,
    mass: composition.mass,
    angle: composition.rotation,
    opacity: composition.opacity,
    fill: content.kind === 'text' || content.kind === 'shape' ? content.fill : undefined,
    text: content.kind === 'text' ? content.text : undefined,
    fontSize: content.kind === 'text' ? content.fontSize : 0,
    fontFamily: content.kind === 'text' ? content.fontFamily : undefined,
    fontWeight: content.kind === 'text' ? content.fontWeight : undefined,
    textAlign: content.kind === 'text' ? content.textAlign : undefined,
    rx: content.kind === 'shape' ? content.rx : undefined,
    source,
  }
}

export function extractDNA(doc: DesignDocument): CompositionDNA {
  const canvasArea = doc.width * doc.height
  const leaves = flattenLeafNodes(doc.objects)
  const content: Record<string, ContentPayload> = {}
  const composition: CompositionGene[] = leaves.map((obj, index) => {
    const role = inferRole(obj, leaves, doc.width, doc.height)
    const b = worldBounds(obj, doc.width)
    const contentRef = `content:${obj.id}`
    content[contentRef] = contentFromObject(obj)
    return {
      sourceNodeId: obj.id,
      role,
      nodeType: obj.type,
      zOrder: index,
      normalizedFrame: {
        x: b.left / doc.width,
        y: b.top / doc.height,
        width: b.width / doc.width,
        height: b.height / doc.height,
      },
      rotation: obj.angle ?? 0,
      opacity: obj.opacity ?? 1,
      aspectRatio: aspectRatio(b.width, b.height),
      mass: opticalMass(obj, b, canvasArea),
      constraints: defaultConstraints(obj, role),
      contentRef,
    }
  })

  const relationships = buildRelationships(composition)
  const genes = composition.map((gene) => {
    const payload = content[gene.contentRef]!
    const source = leaves.find((obj) => obj.id === gene.sourceNodeId)!
    return geneFromComposition(gene, payload, source)
  })

  const palette = [
    doc.background,
    ...genes.map((g) => g.fill).filter((c): c is string => Boolean(c)),
  ]
  const unique = [...new Set(palette.map((c) => c.toLowerCase()))]

  return {
    version: 2,
    name: doc.name,
    sourceDesignId: doc.id,
    sourcePresetId: doc.presetId,
    width: doc.width,
    height: doc.height,
    background: doc.background,
    palette: unique.slice(0, 8),
    composition,
    content,
    relationships,
    genes,
    balance: analyzeBalance(doc),
    extractedAt: Date.now(),
  }
}

/** Normalize clipboard / stored DNA that may still be v1-shaped. */
export function normalizeDNA(raw: CompositionDNA | (Omit<CompositionDNA, 'version'> & { version: 1 })): CompositionDNA {
  if (raw.version === 2 && Array.isArray(raw.composition)) return raw as CompositionDNA
  // Rebuild from legacy genes when possible.
  const legacy = raw as CompositionDNA & { genes: Gene[] }
  const content: Record<string, ContentPayload> = {}
  const composition: CompositionGene[] = legacy.genes.map((gene, index) => {
    const contentRef = `content:${gene.id}`
    content[contentRef] = contentFromObject(gene.source)
    return {
      sourceNodeId: gene.id,
      role: gene.role,
      nodeType: gene.type,
      zOrder: index,
      normalizedFrame: {
        x: gene.nx - gene.nw / 2,
        y: gene.ny - gene.nh / 2,
        width: gene.nw,
        height: gene.nh,
      },
      rotation: gene.angle,
      opacity: gene.opacity,
      aspectRatio: aspectRatio(gene.nw, gene.nh),
      mass: gene.mass,
      constraints: defaultConstraints(gene.source, gene.role),
      contentRef,
    }
  })
  return {
    version: 2,
    name: legacy.name,
    sourceDesignId: legacy.sourceDesignId,
    sourcePresetId: legacy.sourcePresetId,
    width: legacy.width,
    height: legacy.height,
    background: legacy.background,
    palette: legacy.palette,
    composition,
    content,
    relationships: buildRelationships(composition),
    genes: legacy.genes,
    balance: legacy.balance,
    extractedAt: legacy.extractedAt,
  }
}

function roleAnchor(role: Gene['role'], aspect: number): { nx: number; ny: number } {
  const tall = aspect < 0.75
  const wide = aspect > 1.35
  switch (role) {
    case 'kicker':
      return { nx: tall ? 0.18 : 0.16, ny: tall ? 0.12 : 0.14 }
    case 'headline':
      return { nx: tall ? 0.2 : wide ? 0.28 : 0.22, ny: tall ? 0.28 : 0.32 }
    case 'subhead':
      return { nx: tall ? 0.2 : 0.24, ny: tall ? 0.42 : 0.48 }
    case 'body':
      return { nx: 0.22, ny: tall ? 0.55 : 0.58 }
    case 'cta':
      return { nx: wide ? 0.22 : 0.2, ny: tall ? 0.86 : 0.84 }
    case 'media':
      return { nx: wide ? 0.72 : 0.7, ny: 0.5 }
    case 'accent':
      return { nx: wide ? 0.78 : 0.76, ny: tall ? 0.28 : 0.3 }
    case 'frame':
      return { nx: 0.5, ny: tall ? 0.62 : 0.55 }
    default:
      return { nx: 0.5, ny: 0.5 }
  }
}

function placeFromGene(
  gene: Gene,
  width: number,
  height: number,
  scale: number,
  warnings: ReflowWarning[],
  diff: ReflowDiffEntry[],
): DesignObject {
  const cx = gene.nx * width
  const cy = gene.ny * height
  const base = {
    id: crypto.randomUUID(),
    ...TRANSFORM_DEFAULTS,
    angle: gene.angle,
    opacity: gene.opacity,
    role: gene.role as LayerRole,
  }

  if (gene.type === 'text') {
    const minFont =
      gene.role === 'headline' || gene.role === 'subhead' ? MIN_HEADLINE_FONT : MIN_BODY_FONT
    const desired = Math.round(gene.fontSize * scale)
    const fontSize = Math.max(minFont, desired)
    if (desired < minFont) {
      warnings.push({
        code: 'text-too-small',
        nodeId: gene.id,
        message: `“${(gene.text ?? '').slice(0, 28)}” would shrink below ${minFont}px; clamped.`,
      })
    }
    const textForMeasure = gene.text ?? ''
    const measuredWidth = Math.max(
      24,
      ...textForMeasure.split('\n').map((line) => measureTextLineWidth(line, fontSize)),
    )
    if (measuredWidth > width * 0.92) {
      warnings.push({
        code: 'text-overflow',
        nodeId: gene.id,
        message: `Text may overflow the ${width}px frame — consider wrapping or shortening.`,
      })
    }
    diff.push({
      kind: fontSize !== gene.fontSize ? 'rewrapped' : 'moved',
      sourceNodeId: gene.id,
      targetNodeId: base.id,
      detail: `text → ${fontSize}px at (${Math.round(cx)}, ${Math.round(cy)})`,
    })
    return {
      ...base,
      type: 'text',
      left: cx,
      top: cy - fontSize * 0.15,
      text: gene.text ?? 'Text',
      fontSize,
      fontFamily: gene.fontFamily,
      fontWeight: gene.fontWeight,
      fill: gene.fill ?? '#111111',
      textAlign: gene.textAlign ?? 'left',
    }
  }

  if (gene.type === 'group') {
    const source = gene.source
    if (source?.type === 'group') {
      const cloned = cloneNodeWithFreshIds(source) as GroupObject
      diff.push({
        kind: 'moved',
        sourceNodeId: gene.id,
        targetNodeId: cloned.id,
        detail: 'group relocated',
      })
      return { ...cloned, ...base, left: cx, top: cy, id: cloned.id }
    }
    throw new Error('Cannot reflow a group without its source children')
  }

  if (gene.type === 'circle') {
    const radius = Math.max(8, (Math.min(gene.nw * width, gene.nh * height) / 2) * 0.92)
    return { ...base, type: 'circle', left: cx, top: cy, radius, fill: gene.fill ?? '#cccccc' }
  }

  if (gene.type === 'ellipse') {
    return {
      ...base,
      type: 'ellipse',
      left: cx,
      top: cy,
      rx: Math.max(8, (gene.nw * width) / 2),
      ry: Math.max(8, (gene.nh * height) / 2),
      fill: gene.fill ?? '#cccccc',
    }
  }

  if (gene.type === 'image') {
    const source = gene.source.type === 'image' ? gene.source : null
    if (!source) throw new Error('Cannot reflow an image without its source node')
    const frameW = Math.max(12, gene.nw * width)
    const frameH = Math.max(12, gene.nh * height)
    const intrinsicW = Math.max(1, source.crop.width || source.naturalWidth || source.width)
    const intrinsicH = Math.max(1, source.crop.height || source.naturalHeight || source.height)
    const fitted = containSize(intrinsicW, intrinsicH, frameW, frameH)
    if (Math.abs(frameW / frameH - intrinsicW / intrinsicH) > 0.08) {
      warnings.push({
        code: 'image-aspect-changed',
        nodeId: gene.id,
        message: 'Image frame aspect changed; contain fit preserved source proportions.',
      })
      diff.push({
        kind: 'recropped',
        sourceNodeId: gene.id,
        targetNodeId: base.id,
        detail: `contain ${Math.round(fitted.width)}×${Math.round(fitted.height)} in ${Math.round(frameW)}×${Math.round(frameH)}`,
      })
    } else {
      diff.push({
        kind: 'resized',
        sourceNodeId: gene.id,
        targetNodeId: base.id,
        detail: `image ${Math.round(fitted.width)}×${Math.round(fitted.height)}`,
      })
    }
    return {
      ...base,
      type: 'image',
      left: cx,
      top: cy,
      assetId: source.assetId,
      naturalWidth: source.naturalWidth,
      naturalHeight: source.naturalHeight,
      width: fitted.width,
      height: fitted.height,
      fit: 'contain',
      crop: { ...source.crop },
      ...(source.legacySrc ? { legacySrc: source.legacySrc } : {}),
      scaleX: 1,
      scaleY: 1,
      flipX: false,
      flipY: false,
    }
  }

  const rw = Math.max(12, gene.nw * width)
  const rh = Math.max(12, gene.nh * height)
  return {
    ...base,
    type: 'rect',
    left: cx,
    top: cy,
    width: rw,
    height: rh,
    fill: gene.fill ?? '#cccccc',
    rx: gene.rx ?? 0,
    ry: gene.rx ?? 0,
  }
}

function applyStackRelationships(
  placed: Array<{ gene: Gene; obj: DesignObject }>,
  relationships: LayoutRelationship[],
  width: number,
  height: number,
) {
  const bySource = new Map(placed.map((item) => [item.gene.id, item]))
  for (const rel of relationships) {
    if (rel.kind !== 'stack-below') continue
    const upper = bySource.get(rel.fromId)
    const lower = bySource.get(rel.toId)
    if (!upper || !lower) continue
    if (upper.obj.type !== 'text' || lower.obj.type !== 'text') continue
    const gap = (rel.gap ?? 0.02) * height
    const upperBottom = upper.obj.top + upper.obj.fontSize * 1.15
    const minTop = upperBottom + gap
    if (lower.obj.top < minTop) {
      lower.obj = { ...lower.obj, top: minTop }
    }
    const alignRel = relationships.find(
      (item) =>
        item.kind === 'align-left' &&
        item.fromId === rel.fromId &&
        item.toId === rel.toId,
    )
    if (alignRel && Math.abs(lower.obj.left - upper.obj.left) > width * 0.04) {
      lower.obj = { ...lower.obj, left: upper.obj.left }
    }
  }
}

function validatePlacement(
  objects: DesignObject[],
  width: number,
  height: number,
  warnings: ReflowWarning[],
) {
  const bounds = objects.map((obj) => ({
    obj,
    bounds: worldBounds(obj, width),
  }))
  for (const item of bounds) {
    if (outsideSafeArea(item.bounds, width, height)) {
      warnings.push({
        code: 'outside-safe-area',
        nodeId: item.obj.id,
        message: `${item.obj.type} sits near or outside the safe margin.`,
      })
    }
  }
  for (let i = 0; i < bounds.length; i += 1) {
    for (let j = i + 1; j < bounds.length; j += 1) {
      const a = bounds[i]!
      const b = bounds[j]!
      if (a.obj.role === 'frame' || b.obj.role === 'frame') continue
      if (!rectsOverlap(a.bounds, b.bounds, -4)) continue
      // Ignore large overlapping frames/media pairs lightly
      if (a.obj.type === 'image' && b.obj.type === 'image') continue
      warnings.push({
        code: 'collision',
        nodeId: a.obj.id,
        message: `Possible overlap between ${a.obj.type} and ${b.obj.type}.`,
      })
    }
  }
}

export function reflowDNA(
  dnaInput: CompositionDNA,
  presetId: PresetId,
  name?: string,
): ReflowResult {
  const dna = normalizeDNA(dnaInput)
  const preset = PRESETS.find((p) => p.id === presetId)!
  const sourceAspect = dna.width / dna.height
  const targetAspect = preset.width / preset.height
  const scale = Math.sqrt((preset.width * preset.height) / (dna.width * dna.height))
  const reflowBlend = clamp(Math.abs(Math.log(targetAspect / sourceAspect)) * 0.7, 0.12, 0.78)

  const warnings: ReflowWarning[] = []
  const diff: ReflowDiffEntry[] = []

  const placed = dna.genes.map((gene) => {
    const composition = dna.composition.find((item) => item.sourceNodeId === gene.id)
    const anchor = roleAnchor(gene.role, targetAspect)
    // Role anchors are hints — preserve measured position as the primary signal.
    const hintStrength = composition?.constraints.safeArea === false ? reflowBlend * 0.5 : reflowBlend
    const nx = gene.nx * (1 - hintStrength) + anchor.nx * hintStrength
    const ny = gene.ny * (1 - hintStrength) + anchor.ny * hintStrength
    const obj = placeFromGene(
      { ...gene, nx, ny },
      preset.width,
      preset.height,
      scale,
      warnings,
      diff,
    )
    return { gene, obj }
  })

  applyStackRelationships(placed, dna.relationships, preset.width, preset.height)
  const objects = placed.map((item) => item.obj)
  validatePlacement(objects, preset.width, preset.height, warnings)

  const now = Date.now()
  const pageId = crypto.randomUUID()
  const document: DesignDocument = {
    version: DESIGN_SCHEMA_VERSION,
    id: crypto.randomUUID(),
    name: name ?? `${dna.name} → ${preset.label}`,
    presetId,
    pages: [
      {
        id: pageId,
        name: 'Page 1',
        width: preset.width,
        height: preset.height,
        background: dna.background,
        objects,
      },
    ],
    activePageId: pageId,
    width: preset.width,
    height: preset.height,
    background: dna.background,
    objects,
    createdAt: now,
    updatedAt: now,
  }

  return {
    document,
    warnings,
    diff,
    dnaVersion: 2,
    sourceDesignId: dna.sourceDesignId,
    targetPresetId: presetId,
  }
}

export function buildReflowPack(doc: DesignDocument): ReflowPackResult {
  const dna = extractDNA(doc)
  const results = PRESETS.filter((p) => p.id !== doc.presetId).map((preset) =>
    reflowDNA(dna, preset.id, `${doc.name} · ${preset.label}`),
  )
  return {
    sourceId: doc.id,
    variants: results.map((result) => result.document),
    results,
    dna,
  }
}

/** Invert visual hierarchy — unique "twin" of the composition. */
export function inventHierarchyTwin(doc: DesignDocument): DesignDocument {
  const dna = extractDNA(doc)
  const texts = dna.genes.filter((g) => g.type === 'text').sort((a, b) => b.fontSize - a.fontSize)
  const sizes = texts.map((t) => t.fontSize)
  const mirrored = [...sizes].reverse()

  const objects = doc.objects.map((obj) => {
    if (obj.type !== 'text') {
      if (obj.type === 'rect' || obj.type === 'circle' || obj.type === 'ellipse') {
        return {
          ...obj,
          id: crypto.randomUUID(),
          left: doc.width - obj.left,
          top: doc.height - obj.top * 0.92,
        }
      }
      return { ...obj, id: crypto.randomUUID() }
    }
    const idx = texts.findIndex((g) => g.id === obj.id)
    const nextSize = idx >= 0 ? mirrored[idx] ?? obj.fontSize : obj.fontSize
    return {
      ...obj,
      id: crypto.randomUUID(),
      fontSize: nextSize,
      top: doc.height - (obj.top + obj.fontSize) * 0.9,
    }
  })

  const now = Date.now()
  const pageId = crypto.randomUUID()
  return {
    ...doc,
    id: crypto.randomUUID(),
    name: `${doc.name} · Twin`,
    pages: [
      {
        id: pageId,
        name: 'Page 1',
        width: doc.width,
        height: doc.height,
        background: doc.background,
        objects,
      },
    ],
    activePageId: pageId,
    objects,
    createdAt: now,
    updatedAt: now,
  }
}

/** Apply saved DNA structure onto current document content (structure transplant). */
export function transplantDNA(dnaInput: CompositionDNA, host: DesignDocument): DesignDocument {
  const dna = normalizeDNA(dnaInput)
  const hostDNA = extractDNA(host)
  const byRole = new Map<string, Gene[]>()
  for (const gene of hostDNA.genes) {
    const list = byRole.get(gene.role) ?? []
    list.push(gene)
    byRole.set(gene.role, list)
  }

  const used = new Set<string>()
  const warnings: ReflowWarning[] = []
  const diff: ReflowDiffEntry[] = []
  const objects = dna.genes.map((structureGene) => {
    const candidates = byRole.get(structureGene.role) ?? []
    const donor = candidates.find((candidate) => !used.has(candidate.id))
    if (donor) used.add(donor.id)
    else {
      warnings.push({
        code: 'unmapped-content',
        nodeId: structureGene.id,
        message: `No host content for role “${structureGene.role}”; keeping DNA copy.`,
      })
    }

    const merged: Gene = {
      ...structureGene,
      text: donor?.text ?? structureGene.text,
      fill: donor?.fill ?? structureGene.fill,
      fontFamily: donor?.fontFamily ?? structureGene.fontFamily,
      fontWeight: donor?.fontWeight ?? structureGene.fontWeight,
      source: donor?.source ?? structureGene.source,
    }
    return placeFromGene(merged, host.width, host.height, host.width / dna.width, warnings, diff)
  })

  const now = Date.now()
  const pageId = crypto.randomUUID()
  return {
    ...host,
    id: crypto.randomUUID(),
    name: `${host.name} · DNA`,
    background: dna.background,
    pages: [
      {
        id: pageId,
        name: 'Page 1',
        width: host.width,
        height: host.height,
        background: dna.background,
        objects,
      },
    ],
    activePageId: pageId,
    objects,
    createdAt: now,
    updatedAt: now,
  }
}

export function saveDNAToClipboard(dna: CompositionDNA) {
  localStorage.setItem(DNA_KEY, JSON.stringify(normalizeDNA(dna)))
}

export function loadDNAFromClipboard(): CompositionDNA | null {
  try {
    const raw = localStorage.getItem(DNA_KEY)
    if (!raw) return null
    return normalizeDNA(JSON.parse(raw) as CompositionDNA)
  } catch {
    return null
  }
}

export function annotateDocumentRoles(doc: DesignDocument): DesignDocument {
  const leaves = flattenLeafNodes(doc.objects)
  const objects = mapNodes(doc.objects, (obj) => ({
    ...obj,
    role: inferRole(obj, leaves, doc.width, doc.height),
  }))
  return {
    ...doc,
    objects,
    pages: doc.pages.map((page) =>
      page.id === doc.activePageId ? { ...page, objects } : page,
    ),
  }
}
