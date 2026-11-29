import type { DesignObject, TextObject } from './designSchema'
import { getEffectiveSize } from './designSchema'

export interface RectBounds {
  left: number
  top: number
  width: number
  height: number
  cx: number
  cy: number
}

/**
 * Average Latin sans advance width as a fraction of em.
 * Used only when canvas measureText is unavailable (Node/happy-dom).
 * Prefer boxWidth / canvas measurement whenever possible.
 */
const LATIN_AVG_ADVANCE_EM = 0.56

function canvasMeasureWidth(
  text: string,
  fontSize: number,
  fontFamily: string,
  fontWeight: string | number,
  fontStyle: string,
): number | null {
  if (typeof document === 'undefined') return null
  try {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const weight = fontWeight ?? 'normal'
    const style = fontStyle === 'italic' || fontStyle === 'oblique' ? 'italic' : 'normal'
    const family = fontFamily || 'sans-serif'
    ctx.font = `${style} ${weight} ${fontSize}px ${family}`
    const width = ctx.measureText(text).width
    return Number.isFinite(width) ? width : null
  } catch {
    return null
  }
}

/** Content width of one text line (canvas when available, else advance estimate). */
export function measureTextLineWidth(
  line: string,
  fontSize: number,
  options: {
    fontFamily?: string
    fontWeight?: string | number
    fontStyle?: string
    charSpacing?: number
  } = {},
): number {
  const measured = canvasMeasureWidth(
    line,
    fontSize,
    options.fontFamily ?? 'sans-serif',
    options.fontWeight ?? 'normal',
    options.fontStyle ?? 'normal',
  )
  const base =
    measured != null
      ? measured
      : Math.max(1, line.length) * fontSize * LATIN_AVG_ADVANCE_EM
  const tracking = ((options.charSpacing ?? 0) / 1000) * fontSize * Math.max(0, line.length - 1)
  return Math.max(1, base + tracking)
}

/** How many visual lines after wrapping into `wrapWidth` (explicit \\n preserved). */
export function countWrappedLines(
  text: string,
  wrapWidth: number,
  fontSize: number,
  options: {
    fontFamily?: string
    fontWeight?: string | number
    fontStyle?: string
    charSpacing?: number
  } = {},
): number {
  const paragraphs = text.length ? text.split('\n') : ['']
  let total = 0
  const maxW = Math.max(fontSize, wrapWidth)
  for (const paragraph of paragraphs) {
    if (!paragraph) {
      total += 1
      continue
    }
    const words = paragraph.split(/(\s+)/)
    let line = ''
    let lines = 1
    for (const word of words) {
      const next = line + word
      const width = measureTextLineWidth(next, fontSize, options)
      if (line && width > maxW) {
        lines += 1
        line = word.trimStart()
      } else {
        line = next
      }
    }
    total += lines
  }
  return Math.max(1, total)
}

/**
 * Measure text box from document metrics.
 * Width prefers explicit boxWidth (Fabric Textbox); otherwise content measure.
 * Height uses lineHeight × wrapped line count.
 */
export function measureTextBox(obj: TextObject): { width: number; height: number } {
  const sx = Math.abs(obj.scaleX ?? 1)
  const sy = Math.abs(obj.scaleY ?? 1)
  const lineHeight = obj.lineHeight ?? 1.16
  const fontOpts = {
    fontFamily: obj.fontFamily,
    fontWeight: obj.fontWeight,
    fontStyle: obj.fontStyle,
    charSpacing: obj.charSpacing,
  }
  const lines = obj.text.length ? obj.text.split('\n') : ['']
  const contentWidth = Math.max(
    1,
    ...lines.map((line) => measureTextLineWidth(line, obj.fontSize, fontOpts)),
  )
  const boxWidth = obj.boxWidth && obj.boxWidth > 0 ? obj.boxWidth : null
  const width = (boxWidth ?? Math.max(24, contentWidth)) * sx
  const wrapAt = boxWidth ?? contentWidth
  const visualLines = countWrappedLines(obj.text, wrapAt, obj.fontSize, fontOpts)
  const height = Math.max(obj.fontSize, visualLines * obj.fontSize * lineHeight) * sy
  return { width, height }
}

/**
 * Axis-aligned bounding box for a rectangle of `width`×`height` rotated by `angleDeg`
 * around its centre `(cx, cy)`.
 */
export function rotatedAabb(
  cx: number,
  cy: number,
  width: number,
  height: number,
  angleDeg: number,
): RectBounds {
  const radians = (angleDeg * Math.PI) / 180
  const cos = Math.abs(Math.cos(radians))
  const sin = Math.abs(Math.sin(radians))
  const aabbW = width * cos + height * sin
  const aabbH = width * sin + height * cos
  return {
    left: cx - aabbW / 2,
    top: cy - aabbH / 2,
    width: aabbW,
    height: aabbH,
    cx,
    cy,
  }
}

/** Local unrotated display size for a node (base × |scale|). */
export function localSize(obj: DesignObject): { width: number; height: number } {
  if (obj.type === 'text') return measureTextBox(obj)
  if (obj.type === 'image') {
    return {
      width: Math.max(1, obj.width) * Math.abs(obj.scaleX),
      height: Math.max(1, obj.height) * Math.abs(obj.scaleY),
    }
  }
  return getEffectiveSize(obj)
}

/**
 * World-space axis-aligned bounds.
 * Text uses origin at (left, top) per schema; other nodes use centre origin.
 */
export function worldBounds(obj: DesignObject, canvasWidth: number): RectBounds {
  const size = localSize(obj)
  const angle = obj.angle ?? 0

  if (obj.type === 'text') {
    const align = obj.textAlign ?? 'left'
    const originX =
      align === 'center' ? obj.left : align === 'right' ? obj.left - size.width : obj.left
    const originY = obj.top
    const cx = originX + size.width / 2
    const cy = originY + size.height / 2
    const aabb = rotatedAabb(cx, cy, size.width, size.height, angle)
    return {
      ...aabb,
      width: Math.min(canvasWidth * 0.95, aabb.width),
    }
  }

  return rotatedAabb(obj.left, obj.top, size.width, size.height, angle)
}

export function aspectRatio(width: number, height: number): number {
  return width / Math.max(1, height)
}

/** Fit a source aspect into a target frame (contain). */
export function containSize(
  sourceW: number,
  sourceH: number,
  frameW: number,
  frameH: number,
): { width: number; height: number } {
  const scale = Math.min(frameW / Math.max(1, sourceW), frameH / Math.max(1, sourceH))
  return {
    width: Math.max(1, sourceW * scale),
    height: Math.max(1, sourceH * scale),
  }
}

export function rectsOverlap(a: RectBounds, b: RectBounds, padding = 0): boolean {
  return !(
    a.left + a.width + padding <= b.left ||
    b.left + b.width + padding <= a.left ||
    a.top + a.height + padding <= b.top ||
    b.top + b.height + padding <= a.top
  )
}

export function outsideSafeArea(
  bounds: RectBounds,
  canvasWidth: number,
  canvasHeight: number,
  marginRatio = 0.04,
): boolean {
  const marginX = canvasWidth * marginRatio
  const marginY = canvasHeight * marginRatio
  return (
    bounds.left < marginX ||
    bounds.top < marginY ||
    bounds.left + bounds.width > canvasWidth - marginX ||
    bounds.top + bounds.height > canvasHeight - marginY
  )
}
