/**
 * Deterministic Design QA Engine.
 * Objective checks only — balance heuristics stay separate in compositionLab.
 */
import type { BrandKit } from './brandKit'
import type { DesignDocument, DesignObject, TextObject } from './designSchema'
import { DESIGN_SCHEMA_VERSION, TRANSFORM_DEFAULTS } from './designSchema'
import { ensurePagedDocument, withActiveObjects } from './designPages'
import {
  aspectRatio,
  outsideSafeArea,
  rectsOverlap,
  worldBounds,
  type RectBounds,
} from './geometry'
import { flattenLeafNodes, mapNodes } from './sceneGraph'
import { inferRole } from './compositionLab'

export type IssueSeverity = 'error' | 'warning' | 'info'
export type IssueStatus = 'open' | 'ignored' | 'fixed'
export type IssueConfidence = 'high' | 'medium' | 'low'

export type QaFixActionId =
  | 'move-into-canvas'
  | 'nudge-safe-margin'
  | 'boost-font-size'
  | 'set-fit-contain'
  | 'improve-text-contrast'

export interface DesignIssue {
  id: string
  ruleId: string
  severity: IssueSeverity
  status: IssueStatus
  nodeIds: string[]
  title: string
  explanation: string
  measured?: number | string
  expected?: number | string
  fixAction?: QaFixActionId
  confidence: IssueConfidence
  category: 'geometry' | 'text' | 'contrast' | 'images' | 'layout' | 'brand' | 'content' | 'export'
}

export interface DesignQaReport {
  documentId: string
  analyzedAt: number
  issues: DesignIssue[]
  errorCount: number
  warningCount: number
  infoCount: number
}

export interface DesignQaOptions {
  brandKit?: BrandKit | null
  /** Safe margin as fraction of the shorter canvas side. */
  safeMarginRatio?: number
  ignoredIssueIds?: ReadonlySet<string>
  /** Export multiplier used for low-res checks (default 2). */
  exportMultiplier?: number
}

const MIN_READABLE_FONT = 14
const MIN_HEADLINE_FONT = 22

function issueId(ruleId: string, nodeIds: string[]): string {
  return `${ruleId}:${nodeIds.slice().sort().join(',') || 'doc'}`
}

function relativeLuminance(hex: string): number {
  const raw = hex.replace('#', '').trim()
  if (raw.length < 6) return 0.5
  const channel = (value: number) => {
    const s = value / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const r = channel(Number.parseInt(raw.slice(0, 2), 16))
  const g = channel(Number.parseInt(raw.slice(2, 4), 16))
  const b = channel(Number.parseInt(raw.slice(4, 6), 16))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2.2 contrast ratio between two sRGB hex colors. */
export function wcagContrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground)
  const l2 = relativeLuminance(background)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

function isLargeText(fontSize: number, fontWeight?: string | number): boolean {
  const weight = typeof fontWeight === 'number' ? fontWeight : fontWeight === 'bold' ? 700 : 400
  // WCAG large text: 18pt+ (~24px) regular or 14pt+ (~18.66px) bold — use CSS px approx.
  if (weight >= 700) return fontSize >= 18.66
  return fontSize >= 24
}

function normalizeHex(color: string): string | null {
  const raw = color.trim().toLowerCase()
  if (!raw.startsWith('#')) return null
  if (raw.length === 4) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`
  }
  if (raw.length >= 7) return raw.slice(0, 7)
  return null
}

function solidRectBehindText(
  text: TextObject,
  textBounds: RectBounds,
  leaves: DesignObject[],
): string | null {
  let best: { area: number; fill: string } | null = null
  for (const obj of leaves) {
    if (obj.id === text.id) continue
    if (obj.type !== 'rect' && obj.type !== 'ellipse' && obj.type !== 'circle') continue
    if (!('fill' in obj) || typeof obj.fill !== 'string') continue
    const fill = normalizeHex(obj.fill)
    if (!fill) continue
    const bounds = worldBounds(obj, textBounds.width + textBounds.left + 1)
    // Use document-relative check via overlap with text bounds.
    if (!rectsOverlap(bounds, textBounds, -2)) continue
    const area = bounds.width * bounds.height
    if (!best || area < best.area) best = { area, fill }
  }
  return best?.fill ?? null
}

function isMostlyInside(
  bounds: RectBounds,
  width: number,
  height: number,
): boolean {
  return (
    bounds.left >= -1 &&
    bounds.top >= -1 &&
    bounds.left + bounds.width <= width + 1 &&
    bounds.top + bounds.height <= height + 1
  )
}

export function analyzeDesignQa(
  doc: DesignDocument,
  options: DesignQaOptions = {},
): DesignQaReport {
  const ignored = options.ignoredIssueIds ?? new Set<string>()
  const marginRatio = options.safeMarginRatio ?? 0.04
  const exportMultiplier = options.exportMultiplier ?? 2
  const leaves = flattenLeafNodes(doc.objects)
  const issues: DesignIssue[] = []

  const push = (issue: Omit<DesignIssue, 'id' | 'status'> & { id?: string }) => {
    const id = issue.id ?? issueId(issue.ruleId, issue.nodeIds)
    issues.push({
      ...issue,
      id,
      status: ignored.has(id) ? 'ignored' : 'open',
    })
  }

  // --- Geometry ---
  for (const obj of leaves) {
    const bounds = worldBounds(obj, doc.width)
    if (!isMostlyInside(bounds, doc.width, doc.height)) {
      push({
        ruleId: 'geometry.off-canvas',
        category: 'geometry',
        severity: 'error',
        nodeIds: [obj.id],
        title: 'Content outside canvas',
        explanation: `${obj.type} extends beyond the ${doc.width}×${doc.height} artboard.`,
        measured: `${Math.round(bounds.left)},${Math.round(bounds.top)} ${Math.round(bounds.width)}×${Math.round(bounds.height)}`,
        expected: `within 0,0 ${doc.width}×${doc.height}`,
        fixAction: 'move-into-canvas',
        confidence: 'high',
      })
    } else if (outsideSafeArea(bounds, doc.width, doc.height, marginRatio)) {
      push({
        ruleId: 'geometry.unsafe-margin',
        category: 'geometry',
        severity: 'warning',
        nodeIds: [obj.id],
        title: 'Unsafe margin',
        explanation: `${obj.type} sits inside the platform-safe edge zone (~${Math.round(marginRatio * 100)}% margin).`,
        measured: `margin breach`,
        expected: `≥ ${Math.round(marginRatio * 100)}% inset`,
        fixAction: 'nudge-safe-margin',
        confidence: 'medium',
      })
    }
  }

  // --- Text ---
  const texts = leaves.filter((obj): obj is TextObject => obj.type === 'text')
  for (const text of texts) {
    if (!text.text.trim()) {
      push({
        ruleId: 'text.empty',
        category: 'text',
        severity: 'warning',
        nodeIds: [text.id],
        title: 'Empty text layer',
        explanation: 'A text layer has no copy. Fill it or remove the layer.',
        confidence: 'high',
      })
      continue
    }
    const role = inferRole(text, leaves, doc.width, doc.height)
    const minFont =
      role === 'headline' || role === 'subhead' ? MIN_HEADLINE_FONT : MIN_READABLE_FONT
    if (text.fontSize < minFont) {
      push({
        ruleId: 'text.too-small',
        category: 'text',
        severity: role === 'headline' ? 'error' : 'warning',
        nodeIds: [text.id],
        title: 'Text too small',
        explanation: `Font size ${text.fontSize}px is below the ${minFont}px readability floor for ${role}.`,
        measured: text.fontSize,
        expected: `≥ ${minFont}`,
        fixAction: 'boost-font-size',
        confidence: 'high',
      })
    }
    const bounds = worldBounds(text, doc.width)
    if (bounds.width > doc.width * 0.96) {
      push({
        ruleId: 'text.overflow',
        category: 'text',
        severity: 'warning',
        nodeIds: [text.id],
        title: 'Possible text overflow',
        explanation:
          'Measured text width is nearly as wide as the canvas and may clip when rendered.',
        measured: Math.round(bounds.width),
        expected: `≤ ${Math.round(doc.width * 0.92)}`,
        confidence: 'medium',
      })
    }
  }

  // --- Contrast (only when background is measurable) ---
  for (const text of texts) {
    const fg = normalizeHex(text.fill)
    if (!fg) {
      push({
        ruleId: 'contrast.unknown-fill',
        category: 'contrast',
        severity: 'info',
        nodeIds: [text.id],
        title: 'Contrast not checked',
        explanation: 'Text fill is not a solid hex colour, so WCAG contrast was skipped.',
        confidence: 'low',
      })
      continue
    }
    const textBounds = worldBounds(text, doc.width)
    const behind = solidRectBehindText(text, textBounds, leaves)
    const bg = behind ?? normalizeHex(doc.background)
    if (!bg) {
      push({
        ruleId: 'contrast.complex-background',
        category: 'contrast',
        severity: 'info',
        nodeIds: [text.id],
        title: 'Contrast not checked',
        explanation:
          'Background is not a measurable solid colour (or sits on complex media). No WCAG claim made.',
        confidence: 'low',
      })
      continue
    }
    // If overlapping an image, don't claim WCAG from canvas average.
    const overImage = leaves.some(
      (obj) =>
        obj.type === 'image' &&
        obj.id !== text.id &&
        rectsOverlap(worldBounds(obj, doc.width), textBounds, -2),
    )
    if (overImage && !behind) {
      push({
        ruleId: 'contrast.complex-background',
        category: 'contrast',
        severity: 'info',
        nodeIds: [text.id],
        title: 'Contrast not checked over image',
        explanation:
          'Text overlaps an image without a solid backing shape. WCAG contrast cannot be asserted automatically.',
        confidence: 'low',
      })
      continue
    }

    const ratio = wcagContrastRatio(fg, bg)
    const large = isLargeText(text.fontSize, text.fontWeight)
    const required = large ? 3 : 4.5
    if (ratio + 1e-9 < required) {
      push({
        ruleId: 'contrast.wcag-aa',
        category: 'contrast',
        severity: 'error',
        nodeIds: [text.id],
        title: 'Insufficient text contrast',
        explanation: `WCAG 2.2 AA requires ${required}:1 for ${large ? 'large' : 'normal'} text against a solid background.`,
        measured: `${ratio.toFixed(2)}:1`,
        expected: `≥ ${required}:1`,
        fixAction: 'improve-text-contrast',
        confidence: behind ? 'high' : 'medium',
      })
    }
  }

  // --- Images ---
  for (const obj of leaves) {
    if (obj.type !== 'image') continue
    if (!obj.assetId && !obj.legacySrc) {
      push({
        ruleId: 'images.missing-asset',
        category: 'images',
        severity: 'error',
        nodeIds: [obj.id],
        title: 'Missing image asset',
        explanation: 'Image node has no assetId or legacySrc. Relink media before export.',
        confidence: 'high',
      })
    }
    if (obj.fit === 'stretch') {
      push({
        ruleId: 'images.stretch',
        category: 'images',
        severity: 'warning',
        nodeIds: [obj.id],
        title: 'Image may be distorted',
        explanation: 'Fit mode is stretch. Prefer contain/cover to preserve aspect ratio.',
        measured: obj.fit,
        expected: 'contain | cover',
        fixAction: 'set-fit-contain',
        confidence: 'high',
      })
    }
    const displayW = Math.abs(obj.width * obj.scaleX)
    const needed = displayW * exportMultiplier
    if (obj.naturalWidth > 0 && obj.naturalWidth < needed * 0.9) {
      push({
        ruleId: 'images.low-resolution',
        category: 'images',
        severity: 'warning',
        nodeIds: [obj.id],
        title: 'Low-resolution image',
        explanation: `Source is ${obj.naturalWidth}px wide but display×${exportMultiplier} needs ~${Math.round(needed)}px.`,
        measured: obj.naturalWidth,
        expected: `≥ ${Math.round(needed)}`,
        confidence: 'high',
      })
    }
    const frameAspect = aspectRatio(obj.width, obj.height)
    const cropAspect = aspectRatio(obj.crop.width, obj.crop.height)
    if (obj.fit === 'stretch' && Math.abs(frameAspect - cropAspect) > 0.08) {
      push({
        ruleId: 'images.aspect-mismatch',
        category: 'images',
        severity: 'warning',
        nodeIds: [obj.id],
        title: 'Frame/crop aspect mismatch',
        explanation: 'Frame aspect differs from crop aspect while fit is stretch.',
        measured: frameAspect.toFixed(2),
        expected: cropAspect.toFixed(2),
        fixAction: 'set-fit-contain',
        confidence: 'high',
      })
    }
  }

  // --- Layout collisions (skip frames / intentional large backgrounds) ---
  for (let i = 0; i < leaves.length; i += 1) {
    for (let j = i + 1; j < leaves.length; j += 1) {
      const a = leaves[i]!
      const b = leaves[j]!
      const roleA = inferRole(a, leaves, doc.width, doc.height)
      const roleB = inferRole(b, leaves, doc.width, doc.height)
      if (roleA === 'frame' || roleB === 'frame') continue
      if (a.type === 'image' && b.type === 'image') continue
      const ba = worldBounds(a, doc.width)
      const bb = worldBounds(b, doc.width)
      if (!rectsOverlap(ba, bb, -6)) continue
      // Text on solid backing is often intentional — lower severity.
      const intentionalTextBacking =
        (a.type === 'text' && (b.type === 'rect' || b.type === 'ellipse')) ||
        (b.type === 'text' && (a.type === 'rect' || a.type === 'ellipse'))
      push({
        ruleId: 'layout.collision',
        category: 'layout',
        severity: intentionalTextBacking ? 'info' : 'warning',
        nodeIds: [a.id, b.id],
        title: intentionalTextBacking ? 'Overlapping text and shape' : 'Possible collision',
        explanation: intentionalTextBacking
          ? 'Text overlaps a shape. Ignore if this is a deliberate label/backing.'
          : `${a.type} overlaps ${b.type}. Ignore if decorative.`,
        confidence: intentionalTextBacking ? 'medium' : 'medium',
      })
    }
  }

  // --- Content ---
  const hasCta = texts.some((text) => inferRole(text, leaves, doc.width, doc.height) === 'cta')
  if (texts.length > 0 && !hasCta) {
    push({
      ruleId: 'content.missing-cta',
      category: 'content',
      severity: 'info',
      nodeIds: [],
      title: 'No CTA detected',
      explanation: 'No text layer is classified as a CTA. Add one if this is a promo layout.',
      confidence: 'medium',
    })
  }

  // --- Brand ---
  const kit = options.brandKit
  if (kit) {
    const brandColors = new Set(kit.colors.map((c) => normalizeHex(c)).filter(Boolean) as string[])
    const brandFonts = new Set(kit.fonts.map((f) => f.toLowerCase()))
    for (const obj of leaves) {
      if ('fill' in obj && typeof obj.fill === 'string') {
        const fill = normalizeHex(obj.fill)
        if (fill && brandColors.size > 0 && !brandColors.has(fill)) {
          push({
            ruleId: 'brand.unapproved-color',
            category: 'brand',
            severity: 'warning',
            nodeIds: [obj.id],
            title: 'Colour outside brand kit',
            explanation: `${fill} is not in brand kit “${kit.name}”.`,
            measured: fill,
            expected: kit.colors.join(', '),
            confidence: 'medium',
          })
        }
      }
      if (obj.type === 'text' && obj.fontFamily) {
        const font = obj.fontFamily.toLowerCase()
        if (brandFonts.size > 0 && ![...brandFonts].some((allowed) => font.includes(allowed.toLowerCase()) || allowed.toLowerCase().includes(font))) {
          push({
            ruleId: 'brand.unapproved-font',
            category: 'brand',
            severity: 'info',
            nodeIds: [obj.id],
            title: 'Font outside brand kit',
            explanation: `“${obj.fontFamily}” is not listed in brand kit fonts.`,
            measured: obj.fontFamily,
            expected: kit.fonts.join(', '),
            confidence: 'low',
          })
        }
      }
    }
  }

  const open = issues.filter((issue) => issue.status === 'open')
  return {
    documentId: doc.id,
    analyzedAt: Date.now(),
    issues,
    errorCount: open.filter((issue) => issue.severity === 'error').length,
    warningCount: open.filter((issue) => issue.severity === 'warning').length,
    infoCount: open.filter((issue) => issue.severity === 'info').length,
  }
}

function findNode(doc: DesignDocument, id: string): DesignObject | null {
  return flattenLeafNodes(doc.objects).find((obj) => obj.id === id) ?? null
}

/** Deterministic, reversible document transforms for one-click fixes. */
export function applyQaFix(
  doc: DesignDocument,
  issue: DesignIssue,
): DesignDocument | null {
  if (!issue.fixAction || issue.nodeIds.length === 0) return null
  const primaryId = issue.nodeIds[0]!
  const primary = findNode(doc, primaryId)
  if (!primary) return null

  if (issue.fixAction === 'move-into-canvas') {
    const bounds = worldBounds(primary, doc.width)
    let dx = 0
    let dy = 0
    if (bounds.left < 0) dx = -bounds.left
    if (bounds.top < 0) dy = -bounds.top
    if (bounds.left + bounds.width > doc.width) dx = doc.width - (bounds.left + bounds.width)
    if (bounds.top + bounds.height > doc.height) dy = doc.height - (bounds.top + bounds.height)
    return withActiveObjects(
      doc,
      mapNodes(doc.objects, (obj) =>
        obj.id === primaryId ? { ...obj, left: obj.left + dx, top: obj.top + dy } : obj,
      ),
    )
  }

  if (issue.fixAction === 'nudge-safe-margin') {
    const margin = Math.min(doc.width, doc.height) * 0.04
    const bounds = worldBounds(primary, doc.width)
    let left = primary.left
    let top = primary.top
    if (bounds.left < margin) left += margin - bounds.left
    if (bounds.top < margin) top += margin - bounds.top
    if (bounds.left + bounds.width > doc.width - margin) {
      left -= bounds.left + bounds.width - (doc.width - margin)
    }
    if (bounds.top + bounds.height > doc.height - margin) {
      top -= bounds.top + bounds.height - (doc.height - margin)
    }
    return withActiveObjects(
      doc,
      mapNodes(doc.objects, (obj) =>
        obj.id === primaryId ? { ...obj, left, top } : obj,
      ),
    )
  }

  if (issue.fixAction === 'boost-font-size' && primary.type === 'text') {
    const role = inferRole(primary, flattenLeafNodes(doc.objects), doc.width, doc.height)
    const minFont =
      role === 'headline' || role === 'subhead' ? MIN_HEADLINE_FONT : MIN_READABLE_FONT
    return withActiveObjects(
      doc,
      mapNodes(doc.objects, (obj) =>
        obj.id === primaryId && obj.type === 'text'
          ? { ...obj, fontSize: Math.max(obj.fontSize, minFont) }
          : obj,
      ),
    )
  }

  if (issue.fixAction === 'set-fit-contain' && primary.type === 'image') {
    return withActiveObjects(
      doc,
      mapNodes(doc.objects, (obj) =>
        obj.id === primaryId && obj.type === 'image' ? { ...obj, fit: 'contain' } : obj,
      ),
    )
  }

  if (issue.fixAction === 'improve-text-contrast' && primary.type === 'text') {
    const bg = normalizeHex(doc.background) ?? '#ffffff'
    const dark = '#111111'
    const light = '#f7f7f5'
    const pick =
      wcagContrastRatio(dark, bg) >= wcagContrastRatio(light, bg) ? dark : light
    return withActiveObjects(
      doc,
      mapNodes(doc.objects, (obj) =>
        obj.id === primaryId && obj.type === 'text' ? { ...obj, fill: pick } : obj,
      ),
    )
  }

  return null
}

/** Build a deliberately broken fixture used by unit tests. */
export function createBrokenQaFixture(): DesignDocument {
  const now = Date.now()
  return ensurePagedDocument({
    version: DESIGN_SCHEMA_VERSION,
    id: 'qa-fixture',
    name: 'QA Fixture',
    presetId: 'ig-post',
    pages: [],
    activePageId: '',
    width: 1080,
    height: 1080,
    background: '#ffffff',
    createdAt: now,
    updatedAt: now,
    objects: [
      {
        id: 'off-canvas-text',
        type: 'text',
        left: -80,
        top: 40,
        ...TRANSFORM_DEFAULTS,
        text: 'Off canvas',
        fontSize: 36,
        fill: '#eeeeee',
        role: 'headline',
      },
      {
        id: 'tiny-text',
        type: 'text',
        left: 200,
        top: 200,
        ...TRANSFORM_DEFAULTS,
        text: 'Tiny',
        fontSize: 10,
        fill: '#f0f0f0',
        role: 'body',
      },
      {
        id: 'missing-image',
        type: 'image',
        left: 540,
        top: 700,
        ...TRANSFORM_DEFAULTS,
        assetId: '',
        naturalWidth: 64,
        naturalHeight: 64,
        width: 600,
        height: 400,
        fit: 'stretch',
        crop: { x: 0, y: 0, width: 64, height: 64 },
        role: 'media',
      },
    ],
  })
}
