import type { DesignObject, DesignPage, LayerRole, TemplateCategory } from '../lib/designSchema'
import { TRANSFORM_DEFAULTS } from '../lib/designSchema'
import { FONT_DISPLAY, FONT_SANS, FONT_SERIF } from '../lib/fonts'
import type { PresetId } from '../lib/presets'
import type { TemplateSpec } from './layouts'

type PaletteId =
  | 'ink'
  | 'forest'
  | 'paper'
  | 'night'
  | 'berry'
  | 'coral'
  | 'sea'
  | 'chalk'
  | 'cobalt'
  | 'saffron'
  | 'rose'
  | 'leaf'
  | 'sky'
  | 'navy'
  | 'cocoa'
  | 'cyan'
type CompositionId =
  | 'poster'
  | 'panel'
  | 'quote'
  | 'split'
  | 'bands'
  | 'frame'
  | 'list'
  | 'seal'
  | 'billboard'
  | 'window'
  | 'ticket'
  | 'stack'
  | 'steps'
  | 'marquee'
  | 'duo'
  | 'stat'
  | 'columns'
  | 'spotlight'
  | 'banner'
  | 'ribbon'
  | 'mast'
  | 'wordmark'
  | 'statbar'
  | 'film'
  | 'endcap'
type Face = 'serif' | 'display'

export type StudioPaletteId = PaletteId
export type StudioComposition = CompositionId
export type StudioFace = Face
export type StudioCopy = Copy

type Palette = {
  bg: string
  ink: string
  accent: string
  paper: string
  muted: string
}

type Copy = {
  kicker: string
  headline: string
  subhead: string
  detail: string
  cta: string
}

type Campaign = {
  name: string
  category: TemplateCategory
  presetId: PresetId
  composition: CompositionId
  palette: PaletteId
  face: Face
  keywords: string
  copy: Copy
}

const PALETTES: Record<PaletteId, Palette> = {
  ink: { bg: '#14120f', ink: '#f6f1e8', accent: '#c6a15b', paper: '#f4efe6', muted: '#a3988c' },
  forest: { bg: '#10241f', ink: '#f4efe6', accent: '#e7c27a', paper: '#f4efe6', muted: '#8d9a93' },
  paper: { bg: '#f3eee6', ink: '#1c1915', accent: '#1f3d34', paper: '#ffffff', muted: '#6f675e' },
  night: { bg: '#0c121c', ink: '#f4efe6', accent: '#d7b56d', paper: '#f2efe8', muted: '#9aa3b2' },
  berry: { bg: '#1a1024', ink: '#f7f2ff', accent: '#e7c6ff', paper: '#f4efe6', muted: '#cbbcdc' },
  coral: { bg: '#1c1412', ink: '#fff6f1', accent: '#e24b2a', paper: '#fff6f1', muted: '#c4b2a8' },
  sea: { bg: '#0e2430', ink: '#e7f3f6', accent: '#7ec8c3', paper: '#f4f7f6', muted: '#8aa3ab' },
  chalk: { bg: '#f6f3ee', ink: '#161513', accent: '#111111', paper: '#111111', muted: '#6f675e' },
  cobalt: { bg: '#123a8a', ink: '#f3f7ff', accent: '#f5c542', paper: '#ffffff', muted: '#9bb0d4' },
  saffron: { bg: '#f6e7c1', ink: '#1c1408', accent: '#b45309', paper: '#fffaf0', muted: '#8a7048' },
  rose: { bg: '#7f1d3a', ink: '#fff1f4', accent: '#f9a8d4', paper: '#fff7f8', muted: '#e8b4c4' },
  leaf: { bg: '#14532d', ink: '#f0fdf4', accent: '#bef264', paper: '#ffffff', muted: '#86a892' },
  sky: { bg: '#f8fafc', ink: '#0f172a', accent: '#2563eb', paper: '#e2e8f0', muted: '#64748b' },
  navy: { bg: '#1e3a5f', ink: '#fff7ed', accent: '#fb923c', paper: '#fffaf5', muted: '#94a3b8' },
  cocoa: { bg: '#3f1d12', ink: '#fff7ed', accent: '#fdba74', paper: '#fff1e6', muted: '#c4a484' },
  cyan: { bg: '#0f172a', ink: '#ecfeff', accent: '#22d3ee', paper: '#f8fafc', muted: '#94a3b8' },
}

function text(
  id: string,
  x: number,
  y: number,
  value: string,
  fontSize: number,
  fill: string,
  role: LayerRole,
  opts: {
    weight?: number
    align?: 'left' | 'center' | 'right'
    fontFamily?: string
    boxWidth?: number
  } = {},
): DesignObject {
  return {
    id,
    type: 'text',
    left: x,
    top: y,
    ...TRANSFORM_DEFAULTS,
    text: value,
    fontSize,
    fill,
    role,
    fontWeight: opts.weight ?? 600,
    textAlign: opts.align ?? 'left',
    fontFamily: opts.fontFamily ?? FONT_SANS,
    boxWidth: opts.boxWidth,
  }
}

function rect(
  id: string,
  cx: number,
  cy: number,
  width: number,
  height: number,
  fill: string,
): DesignObject {
  return {
    id,
    type: 'rect',
    left: cx,
    top: cy,
    ...TRANSFORM_DEFAULTS,
    width,
    height,
    fill,
    role: 'frame',
  }
}

function circle(id: string, cx: number, cy: number, radius: number, fill: string): DesignObject {
  return {
    id,
    type: 'circle',
    left: cx,
    top: cy,
    ...TRANSFORM_DEFAULTS,
    radius,
    fill,
    role: 'accent',
  }
}

function faceOf(face: Face) {
  return face === 'serif' ? FONT_SERIF : FONT_DISPLAY
}

function luminance(hex: string) {
  const raw = hex.replace('#', '')
  if (raw.length !== 6) return 0.5
  const channel = (value: number) => {
    const s = value / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const r = channel(parseInt(raw.slice(0, 2), 16))
  const g = channel(parseInt(raw.slice(2, 4), 16))
  const b = channel(parseInt(raw.slice(4, 6), 16))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Text color that stays readable on a given fill. */
function onFill(fill: string, palette: Palette) {
  const dark = luminance(palette.ink) < luminance(palette.bg) ? palette.ink : palette.bg
  const light = luminance(palette.ink) > luminance(palette.bg) ? palette.ink : palette.bg
  return luminance(fill) > 0.55 ? dark : light
}

function poster(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const pad = Math.round(w * 0.08)
  const barH = Math.round(h * 0.12)
  const size = Math.round(Math.min(w, h) * (h > w * 1.2 ? 0.072 : 0.078))
  const cardW = w - pad * 1.4
  const cardH = h - barH - pad * 2.1
  const cardY = pad * 0.7 + cardH / 2
  return [
    rect('field', w / 2, cardY, cardW, cardH, p.paper),
    rect('bar', w / 2, h - barH / 2, w, barH, p.accent),
    rect('rule', w / 2, cardY + cardH * 0.18, cardW * 0.28, Math.max(2, h * 0.004), p.accent),
    text('kicker', w / 2, cardY - cardH * 0.32, c.kicker, Math.round(size * 0.28), p.accent, 'kicker', {
      align: 'center',
      weight: 700,
      boxWidth: cardW * 0.8,
    }),
    text('headline', w / 2, cardY - cardH * 0.12, c.headline, size, onFill(p.paper, p), 'headline', {
      align: 'center',
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: cardW * 0.84,
    }),
    text('sub', w / 2, cardY + cardH * 0.28, c.subhead, Math.round(size * 0.42), onFill(p.paper, p), 'subhead', {
      align: 'center',
      weight: 500,
      boxWidth: cardW * 0.72,
    }),
    text('detail', pad, h - barH * 0.62, c.detail, Math.round(barH * 0.26), onFill(p.accent, p), 'body', {
      weight: 600,
      boxWidth: w * 0.48,
    }),
    text('cta', w - pad, h - barH * 0.62, c.cta, Math.round(barH * 0.26), onFill(p.accent, p), 'cta', {
      align: 'right',
      weight: 700,
      boxWidth: w * 0.36,
    }),
  ]
}

function panel(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const cardW = w * (w > h ? 0.72 : 0.84)
  const cardH = h * (h > w ? 0.72 : 0.78)
  const size = Math.round(Math.min(cardW, cardH) * 0.12)
  return [
    rect('card', w / 2, h / 2, cardW, cardH, p.paper),
    text('kicker', w / 2, h / 2 - cardH * 0.34, c.kicker, Math.round(size * 0.24), p.accent, 'kicker', {
      align: 'center',
      weight: 700,
      boxWidth: cardW * 0.8,
    }),
    text('headline', w / 2, h / 2 - cardH * 0.16, c.headline, size, onFill(p.paper, p), 'headline', {
      align: 'center',
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: cardW * 0.82,
    }),
    text('sub', w / 2, h / 2 + cardH * 0.08, c.subhead, Math.round(size * 0.36), p.muted, 'subhead', {
      align: 'center',
      weight: 500,
      boxWidth: cardW * 0.72,
    }),
    text('detail', w / 2, h / 2 + cardH * 0.24, c.detail, Math.round(size * 0.28), onFill(p.paper, p), 'body', {
      align: 'center',
      weight: 500,
      boxWidth: cardW * 0.7,
    }),
    text('cta', w / 2, h / 2 + cardH * 0.36, c.cta, Math.round(size * 0.26), p.accent, 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: cardW * 0.6,
    }),
  ]
}

function quote(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const pad = w * 0.09
  const size = Math.round(Math.min(w, h) * 0.085)
  return [
    text('mark', pad, h * 0.08, '“', Math.round(size * 2.2), p.accent, 'accent', {
      fontFamily: FONT_SERIF,
      weight: 400,
    }),
    text('headline', pad, h * 0.28, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: 400,
      boxWidth: w - pad * 2,
    }),
    text('sub', pad, h * 0.28 + size * 1.3, c.subhead, Math.round(size * 0.72), p.ink, 'subhead', {
      fontFamily: FONT_SERIF,
      weight: 400,
      boxWidth: w - pad * 2,
    }),
    rect('rule', pad + 70, h * 0.72, 140, 2, p.accent),
    text('detail', pad, h * 0.76, c.detail, Math.round(size * 0.28), p.muted, 'body', {
      weight: 500,
      boxWidth: w * 0.7,
    }),
    text('kicker', pad, h * 0.84, c.kicker, Math.round(size * 0.22), p.accent, 'kicker', {
      weight: 700,
      boxWidth: w * 0.5,
    }),
    text('cta', w - pad, h * 0.84, c.cta, Math.round(size * 0.22), p.muted, 'cta', {
      align: 'right',
      weight: 600,
      boxWidth: w * 0.35,
    }),
  ]
}

function split(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const wide = w > h * 1.05
  const panelW = wide ? w * 0.46 : w * 0.86
  const panelH = wide ? h * 0.86 : h * 0.42
  const cx = wide ? w * 0.72 : w / 2
  const cy = wide ? h / 2 : h * 0.74
  const size = Math.round(Math.min(w, h) * (wide ? 0.09 : 0.08))
  const textX = wide ? w * 0.06 : w * 0.08
  return [
    rect('panel', cx, cy, panelW, panelH, p.paper),
    text('kicker', textX, h * 0.12, c.kicker, Math.round(size * 0.24), p.accent, 'kicker', {
      weight: 700,
      boxWidth: w * 0.4,
    }),
    text('headline', textX, h * 0.2, c.headline, size, onFill(p.bg, p), 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: wide ? w * 0.4 : panelW * 0.8,
    }),
    text('sub', wide ? textX : w / 2, wide ? h * 0.2 + size * 1.3 : cy - panelH * 0.12, c.subhead, Math.round(size * 0.38), wide ? onFill(p.bg, p) : onFill(p.paper, p), 'subhead', {
      align: wide ? 'left' : 'center',
      weight: 500,
      boxWidth: wide ? w * 0.38 : panelW * 0.78,
    }),
    text('detail', wide ? cx : w / 2, wide ? cy : cy + panelH * 0.08, c.detail, Math.round(size * 0.3), onFill(p.paper, p), 'body', {
      align: 'center',
      weight: 500,
      boxWidth: panelW * 0.75,
    }),
    text('cta', wide ? cx : w / 2, wide ? cy + panelH * 0.22 : cy + panelH * 0.22, c.cta, Math.round(size * 0.28), p.accent, 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: panelW * 0.7,
    }),
  ]
}

function bands(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const top = h * 0.22
  const size = Math.round(Math.min(w, h) * 0.095)
  return [
    rect('top', w / 2, top / 2, w, top, p.accent),
    rect('bottom', w / 2, h - top / 2, w, top, p.paper),
    text('kicker', w * 0.08, top * 0.28, c.kicker, Math.round(size * 0.22), onFill(p.accent, p), 'kicker', {
      weight: 700,
      boxWidth: w * 0.8,
    }),
    text('headline', w * 0.08, h * 0.34, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.84,
    }),
    text('sub', w * 0.08, h * 0.34 + size * 1.2, c.subhead, Math.round(size * 0.4), p.ink, 'subhead', {
      weight: 500,
      boxWidth: w * 0.75,
    }),
    text('detail', w * 0.08, h - top * 0.62, c.detail, Math.round(size * 0.26), onFill(p.paper, p), 'body', {
      weight: 600,
      boxWidth: w * 0.5,
    }),
    text('cta', w * 0.92, h - top * 0.62, c.cta, Math.round(size * 0.26), p.accent, 'cta', {
      align: 'right',
      weight: 700,
      boxWidth: w * 0.32,
    }),
  ]
}

function frame(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const inset = Math.min(w, h) * 0.06
  const size = Math.round(Math.min(w, h) * 0.09)
  return [
    rect('outer', w / 2, h / 2, w - inset, h - inset, p.accent),
    rect('inner', w / 2, h / 2, w - inset * 2.4, h - inset * 2.4, p.bg),
    text('kicker', w / 2, h * 0.28, c.kicker, Math.round(size * 0.22), p.accent, 'kicker', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.7,
    }),
    text('headline', w / 2, h * 0.38, c.headline, size, p.ink, 'headline', {
      align: 'center',
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.72,
    }),
    text('sub', w / 2, h * 0.56, c.subhead, Math.round(size * 0.38), p.ink, 'subhead', {
      align: 'center',
      weight: 500,
      boxWidth: w * 0.64,
    }),
    text('detail', w / 2, h * 0.68, c.detail, Math.round(size * 0.26), p.muted, 'body', {
      align: 'center',
      weight: 500,
      boxWidth: w * 0.6,
    }),
    text('cta', w / 2, h * 0.78, c.cta, Math.round(size * 0.24), p.accent, 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.5,
    }),
  ]
}

function list(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const pad = w * 0.08
  const size = Math.round(Math.min(w, h) * 0.075)
  const rows = [c.subhead, c.detail, c.cta]
  return [
    rect('spine', pad * 0.35, h / 2, Math.max(8, w * 0.012), h, p.accent),
    text('kicker', pad, h * 0.1, c.kicker, Math.round(size * 0.28), p.accent, 'kicker', {
      weight: 700,
      boxWidth: w - pad * 2,
    }),
    text('headline', pad, h * 0.18, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w - pad * 2,
    }),
    ...rows.flatMap((line, index) => {
      const y = h * (0.48 + index * 0.12)
      const role: LayerRole = index === 0 ? 'subhead' : index === 1 ? 'body' : 'cta'
      return [
        text(`n${index}`, pad, y, `0${index + 1}`, Math.round(size * 0.32), p.accent, 'accent', {
          fontFamily: FONT_DISPLAY,
          weight: 700,
        }),
        text(`l${index}`, pad + w * 0.1, y, line, Math.round(size * 0.36), p.ink, role, {
          weight: 500,
          boxWidth: w * 0.7,
        }),
      ]
    }),
  ]
}

function seal(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const pad = w * 0.08
  const radius = Math.min(w, h) * (w > h ? 0.16 : 0.12)
  const size = Math.round(Math.min(w, h) * 0.09)
  return [
    circle('seal', w - pad - radius * 0.2, pad + radius, radius, p.accent),
    text('seal-label', w - pad - radius * 0.2, pad + radius - size * 0.12, c.kicker, Math.round(radius * 0.28), onFill(p.accent, p), 'kicker', {
      align: 'center',
      weight: 700,
      boxWidth: radius * 1.6,
    }),
    text('headline', pad, h * 0.38, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.72,
    }),
    text('sub', pad, h * 0.38 + size * 1.25, c.subhead, Math.round(size * 0.4), p.ink, 'subhead', {
      weight: 500,
      boxWidth: w * 0.7,
    }),
    text('detail', pad, h * 0.72, c.detail, Math.round(size * 0.28), p.muted, 'body', {
      weight: 500,
      boxWidth: w * 0.7,
    }),
    text('cta', pad, h * 0.82, c.cta, Math.round(size * 0.28), p.accent, 'cta', {
      weight: 700,
      boxWidth: w * 0.6,
    }),
  ]
}

function banner(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const padX = Math.round(w * 0.07)
  const size = Math.round(h * 0.2)
  return [
    rect('rail', Math.round(w * 0.018), h / 2, Math.max(8, w * 0.008), h, p.accent),
    text('kicker', padX, h * 0.16, c.kicker, Math.round(size * 0.32), p.accent, 'kicker', {
      weight: 700,
      boxWidth: w * 0.46,
    }),
    text('headline', padX, h * 0.36, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.5,
    }),
    text('sub', padX, h * 0.66, c.subhead, Math.round(size * 0.4), p.ink, 'subhead', {
      weight: 500,
      boxWidth: w * 0.46,
    }),
    rect('chip', w * 0.8, h / 2, w * 0.28, h * 0.62, p.paper),
    text('detail', w * 0.8, h * 0.4, c.detail, Math.round(size * 0.32), onFill(p.paper, p), 'body', {
      align: 'center',
      weight: 600,
      boxWidth: w * 0.22,
    }),
    text('cta', w * 0.8, h * 0.62, c.cta, Math.round(size * 0.3), p.accent, 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.22,
    }),
  ]
}

function ribbon(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(h * 0.2)
  const bandW = w * 0.46
  return [
    rect('band', bandW / 2, h / 2, bandW, h, p.accent),
    text('kicker', w * 0.05, h * 0.18, c.kicker, Math.round(size * 0.3), onFill(p.accent, p), 'kicker', {
      weight: 700,
      boxWidth: bandW * 0.8,
    }),
    text('headline', w * 0.05, h * 0.4, c.headline, size, onFill(p.accent, p), 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: bandW * 0.82,
    }),
    text('sub', w * 0.05, h * 0.7, c.subhead, Math.round(size * 0.38), onFill(p.accent, p), 'subhead', {
      weight: 500,
      boxWidth: bandW * 0.8,
    }),
    text('detail', w * 0.72, h * 0.38, c.detail, Math.round(size * 0.36), p.ink, 'body', {
      align: 'center',
      weight: 600,
      boxWidth: w * 0.4,
    }),
    text('cta', w * 0.72, h * 0.62, c.cta, Math.round(size * 0.34), p.accent, 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.36,
    }),
  ]
}

function mast(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(h * 0.22)
  return [
    rect('rule-left', w * 0.18, h * 0.5, w * 0.1, Math.max(2, h * 0.01), p.accent),
    rect('rule-right', w * 0.82, h * 0.5, w * 0.1, Math.max(2, h * 0.01), p.accent),
    text('kicker', w / 2, h * 0.16, c.kicker, Math.round(size * 0.28), p.accent, 'kicker', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.4,
    }),
    text('headline', w / 2, h * 0.36, c.headline, size, p.ink, 'headline', {
      align: 'center',
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.62,
    }),
    text('sub', w / 2, h * 0.66, c.subhead, Math.round(size * 0.36), p.ink, 'subhead', {
      align: 'center',
      weight: 500,
      boxWidth: w * 0.5,
    }),
    text('cta', w / 2, h * 0.84, c.cta, Math.round(size * 0.26), p.accent, 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.3,
    }),
  ]
}

function billboard(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(Math.min(w, h) * (w > h * 1.6 ? 0.16 : 0.12))
  return [
    rect('slab', w * 0.22, h * 0.78, w * 0.36, h * 0.32, p.accent),
    text('kicker', w * 0.08, h * 0.14, c.kicker, Math.round(size * 0.28), p.accent, 'kicker', {
      weight: 700,
      boxWidth: w * 0.5,
    }),
    text('headline', w * 0.08, h * 0.32, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.84,
    }),
    text('sub', w * 0.08, h * 0.52, c.subhead, Math.round(size * 0.34), p.ink, 'subhead', {
      weight: 500,
      boxWidth: w * 0.62,
    }),
    text('cta', w * 0.22, h * 0.78, c.cta, Math.round(size * 0.26), onFill(p.accent, p), 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.28,
    }),
  ]
}

function windowFrame(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const wide = w > h * 1.35
  const blockH = wide ? h * 0.62 : h * 0.58
  const size = Math.round(Math.min(w, h) * (wide ? 0.14 : 0.07))
  return [
    rect('photo', w / 2, blockH / 2, w * 0.92, blockH * 0.88, p.paper),
    rect('chip', w * 0.16, blockH * 0.78, Math.min(w * 0.22, h * 0.7), Math.max(28, h * 0.08), p.accent),
    text('kicker', w * 0.16, blockH * 0.78, c.kicker, Math.round(size * 0.32), onFill(p.accent, p), 'kicker', {
      align: 'center',
      weight: 700,
      boxWidth: Math.min(w * 0.18, h * 0.6),
    }),
    text('headline', w * 0.08, wide ? h * 0.78 : blockH + (h - blockH) * 0.42, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.84,
    }),
    text('sub', w * 0.08, wide ? h * 0.9 : blockH + (h - blockH) * 0.72, c.subhead, Math.round(size * 0.4), p.muted, 'subhead', {
      weight: 500,
      boxWidth: w * 0.7,
    }),
  ]
}

function ticket(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const cardW = w * 0.88
  const cardH = h * 0.78
  const size = Math.round(Math.min(cardW, cardH) * 0.09)
  const hole = Math.min(w, h) * 0.035
  return [
    rect('card', w / 2, h / 2, cardW, cardH, p.paper),
    rect('stub', w * 0.78, h / 2, cardW * 0.28, cardH, p.accent),
    circle('hole-l', w * 0.08, h / 2, hole, p.bg),
    circle('hole-r', w * 0.92, h / 2, hole, p.bg),
    text('kicker', w * 0.16, h * 0.28, c.kicker, Math.round(size * 0.28), p.accent, 'kicker', {
      weight: 700,
      boxWidth: w * 0.4,
    }),
    text('headline', w * 0.16, h * 0.4, c.headline, size, onFill(p.paper, p), 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.46,
    }),
    text('sub', w * 0.16, h * 0.58, c.subhead, Math.round(size * 0.36), onFill(p.paper, p), 'subhead', {
      weight: 500,
      boxWidth: w * 0.42,
    }),
    text('cta', w * 0.78, h / 2, c.cta, Math.round(size * 0.32), onFill(p.accent, p), 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: cardW * 0.22,
    }),
  ]
}

function stack(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const wide = w > h * 1.4
  const band = wide ? h : h / 3
  const size = Math.round(Math.min(w, band) * (wide ? 0.28 : 0.16))
  if (wide) {
    return [
      rect('a', w / 6, h / 2, w / 3, h, p.accent),
      rect('b', w / 2, h / 2, w / 3, h, p.paper),
      rect('c', (w * 5) / 6, h / 2, w / 3, h, p.ink),
      text('kicker', w / 6, h / 2, c.kicker, Math.round(size * 0.45), onFill(p.accent, p), 'kicker', {
        align: 'center',
        weight: 700,
        boxWidth: w * 0.28,
      }),
      text('headline', w / 2, h / 2, c.headline, size, onFill(p.paper, p), 'headline', {
        align: 'center',
        fontFamily: faceOf(face),
        weight: 800,
        boxWidth: w * 0.28,
      }),
      text('cta', (w * 5) / 6, h / 2, c.cta, Math.round(size * 0.4), onFill(p.ink, p), 'cta', {
        align: 'center',
        weight: 700,
        boxWidth: w * 0.28,
      }),
    ]
  }
  return [
    rect('a', w / 2, h / 6, w, h / 3, p.accent),
    rect('b', w / 2, h / 2, w, h / 3, p.paper),
    rect('c', w / 2, (h * 5) / 6, w, h / 3, p.ink),
    text('kicker', w / 2, h / 6, c.kicker, Math.round(size * 0.4), onFill(p.accent, p), 'kicker', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.8,
    }),
    text('headline', w / 2, h / 2, c.headline, size, onFill(p.paper, p), 'headline', {
      align: 'center',
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.8,
    }),
    text('cta', w / 2, (h * 5) / 6, c.cta, Math.round(size * 0.4), onFill(p.ink, p), 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.7,
    }),
  ]
}

function steps(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const rows = [c.headline, c.subhead, c.detail]
  const size = Math.round(Math.min(w, h) * 0.045)
  const objects: DesignObject[] = [
    text('kicker', w * 0.1, h * 0.08, c.kicker, Math.round(size * 0.7), p.accent, 'kicker', {
      weight: 700,
      boxWidth: w * 0.6,
    }),
  ]
  rows.forEach((line, index) => {
    const y = h * (0.28 + index * 0.22)
    objects.push(circle(`dot-${index}`, w * 0.14, y, Math.min(w, h) * 0.04, p.accent))
    objects.push(
      text(`num-${index}`, w * 0.14, y, `0${index + 1}`, Math.round(size * 0.7), onFill(p.accent, p), 'accent', {
        align: 'center',
        weight: 700,
        boxWidth: Math.min(w, h) * 0.08,
      }),
    )
    objects.push(
      text(`line-${index}`, w * 0.24, y, line, index === 0 ? size * 1.35 : size, index === 0 ? p.ink : p.muted, index === 0 ? 'headline' : 'body', {
        fontFamily: index === 0 ? faceOf(face) : FONT_SANS,
        weight: index === 0 ? 700 : 500,
        boxWidth: w * 0.66,
      }),
    )
  })
  return objects
}

function marquee(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const bar = Math.max(h * 0.1, 36)
  const size = Math.round(Math.min(w, h) * (w > h * 1.6 ? 0.2 : 0.1))
  return [
    rect('top', w / 2, bar / 2, w, bar, p.accent),
    rect('bottom', w / 2, h - bar / 2, w, bar, p.accent),
    text('kicker', w / 2, bar / 2, c.kicker, Math.round(bar * 0.36), onFill(p.accent, p), 'kicker', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.8,
    }),
    text('headline', w / 2, h * 0.42, c.headline, size, p.ink, 'headline', {
      align: 'center',
      fontFamily: faceOf(face),
      weight: 800,
      boxWidth: w * 0.84,
    }),
    text('sub', w / 2, h * 0.62, c.subhead, Math.round(size * 0.36), p.ink, 'subhead', {
      align: 'center',
      weight: 500,
      boxWidth: w * 0.7,
    }),
    text('cta', w / 2, h - bar / 2, c.cta, Math.round(bar * 0.32), onFill(p.accent, p), 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.6,
    }),
  ]
}

function duo(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(Math.min(w / 2, h) * (w > h * 1.5 ? 0.22 : 0.12))
  return [
    rect('left', w * 0.25, h / 2, w / 2, h, p.accent),
    rect('right', w * 0.75, h / 2, w / 2, h, p.paper),
    text('kicker', w * 0.06, h * 0.28, c.kicker, Math.round(size * 0.32), onFill(p.accent, p), 'kicker', {
      weight: 700,
      boxWidth: w * 0.38,
    }),
    text('headline', w * 0.06, h * 0.42, c.headline, size, onFill(p.accent, p), 'headline', {
      fontFamily: faceOf(face),
      weight: 800,
      boxWidth: w * 0.4,
    }),
    text('sub', w * 0.56, h * 0.4, c.subhead, Math.round(size * 0.48), onFill(p.paper, p), 'subhead', {
      weight: 600,
      boxWidth: w * 0.36,
    }),
    text('cta', w * 0.56, h * 0.62, c.cta, Math.round(size * 0.32), p.accent, 'cta', {
      weight: 700,
      boxWidth: w * 0.34,
    }),
  ]
}

function stat(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(Math.min(w, h) * (w > h * 1.6 ? 0.34 : 0.22))
  return [
    text('kicker', w * 0.08, h * 0.18, c.kicker, size, p.accent, 'kicker', {
      fontFamily: faceOf(face),
      weight: 800,
      boxWidth: w * 0.84,
    }),
    rect('rule', w * 0.18, h * 0.48, w * 0.18, Math.max(3, h * 0.012), p.accent),
    text('headline', w * 0.08, h * 0.58, c.headline, Math.round(size * 0.28), p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: 700,
      boxWidth: w * 0.8,
    }),
    text('sub', w * 0.08, h * 0.74, c.subhead, Math.round(size * 0.16), p.muted, 'subhead', {
      weight: 500,
      boxWidth: w * 0.7,
    }),
  ]
}

function columns(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(Math.min(w, h) * 0.07)
  return [
    rect('rule', w * 0.46, h / 2, Math.max(2, w * 0.004), h * 0.62, p.accent),
    text('kicker', w * 0.08, h * 0.16, c.kicker, Math.round(size * 0.36), p.accent, 'kicker', {
      weight: 700,
      boxWidth: w * 0.32,
    }),
    text('headline', w * 0.08, h * 0.32, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: face === 'serif' ? 400 : 800,
      boxWidth: w * 0.34,
    }),
    text('sub', w * 0.54, h * 0.32, c.subhead, Math.round(size * 0.55), p.ink, 'subhead', {
      weight: 600,
      boxWidth: w * 0.36,
    }),
    text('detail', w * 0.54, h * 0.52, c.detail, Math.round(size * 0.4), p.muted, 'body', {
      weight: 500,
      boxWidth: w * 0.36,
    }),
    text('cta', w * 0.54, h * 0.72, c.cta, Math.round(size * 0.36), p.accent, 'cta', {
      weight: 700,
      boxWidth: w * 0.32,
    }),
  ]
}

function spotlight(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const radius = Math.min(w, h) * (w > h * 1.4 ? 0.42 : 0.34)
  const size = Math.round(radius * 0.22)
  return [
    circle('spot', w / 2, h / 2, radius, p.paper),
    circle('ring', w * 0.82, h * 0.2, radius * 0.22, p.accent),
    text('kicker', w / 2, h / 2 - radius * 0.35, c.kicker, Math.round(size * 0.45), p.accent, 'kicker', {
      align: 'center',
      weight: 700,
      boxWidth: radius * 1.4,
    }),
    text('headline', w / 2, h / 2, c.headline, size, onFill(p.paper, p), 'headline', {
      align: 'center',
      fontFamily: faceOf(face),
      weight: 800,
      boxWidth: radius * 1.5,
    }),
    text('sub', w / 2, h / 2 + radius * 0.38, c.subhead, Math.round(size * 0.4), onFill(p.paper, p), 'subhead', {
      align: 'center',
      weight: 500,
      boxWidth: radius * 1.3,
    }),
  ]
}

function wordmark(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(h * 0.28)
  return [
    rect('panel', w * 0.82, h / 2, w * 0.3, h, p.accent),
    text('headline', w * 0.05, h * 0.38, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: 800,
      boxWidth: w * 0.58,
    }),
    text('sub', w * 0.05, h * 0.68, c.subhead, Math.round(size * 0.32), p.ink, 'subhead', {
      weight: 500,
      boxWidth: w * 0.52,
    }),
    text('cta', w * 0.82, h / 2, c.cta, Math.round(size * 0.32), onFill(p.accent, p), 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.22,
    }),
  ]
}

function statbar(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(h * 0.42)
  return [
    text('kicker', w * 0.04, h * 0.48, c.kicker, size, p.accent, 'kicker', {
      fontFamily: faceOf(face),
      weight: 800,
      boxWidth: w * 0.34,
    }),
    rect('rule', w * 0.4, h / 2, Math.max(2, w * 0.003), h * 0.46, p.accent),
    text('headline', w * 0.44, h * 0.38, c.headline, Math.round(h * 0.2), p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: 700,
      boxWidth: w * 0.5,
    }),
    text('sub', w * 0.44, h * 0.66, c.subhead, Math.round(h * 0.12), p.muted, 'subhead', {
      weight: 500,
      boxWidth: w * 0.48,
    }),
  ]
}

function film(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(h * 0.2)
  const cell = h * 0.62
  const objects: DesignObject[] = []
  for (let index = 0; index < 4; index += 1) {
    const fill = index % 2 === 0 ? p.accent : p.paper
    objects.push(rect(`cell-${index}`, w * (0.08 + index * 0.09), h / 2, cell * 0.85, cell, fill))
  }
  objects.push(
    text('headline', w * 0.46, h * 0.36, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: 800,
      boxWidth: w * 0.5,
    }),
    text('sub', w * 0.46, h * 0.64, c.subhead, Math.round(size * 0.4), p.ink, 'subhead', {
      weight: 500,
      boxWidth: w * 0.48,
    }),
  )
  return objects
}

function endcap(w: number, h: number, p: Palette, c: Copy, face: Face): DesignObject[] {
  const size = Math.round(h * 0.22)
  return [
    rect('cap', w * 0.86, h / 2, w * 0.28, h, p.paper),
    text('kicker', w * 0.05, h * 0.22, c.kicker, Math.round(size * 0.36), p.accent, 'kicker', {
      weight: 700,
      boxWidth: w * 0.5,
    }),
    text('headline', w * 0.05, h * 0.46, c.headline, size, p.ink, 'headline', {
      fontFamily: faceOf(face),
      weight: 800,
      boxWidth: w * 0.58,
    }),
    text('cta', w * 0.86, h / 2, c.cta, Math.round(size * 0.36), onFill(p.paper, p), 'cta', {
      align: 'center',
      weight: 700,
      boxWidth: w * 0.2,
    }),
  ]
}

const BUILDERS: Record<CompositionId, (w: number, h: number, p: Palette, c: Copy, face: Face) => DesignObject[]> = {
  poster,
  panel,
  quote,
  split,
  bands,
  frame,
  list,
  seal,
  billboard,
  window: windowFrame,
  ticket,
  stack,
  steps,
  marquee,
  duo,
  stat,
  columns,
  spotlight,
  banner,
  ribbon,
  mast,
  wordmark,
  statbar,
  film,
  endcap,
}

export const STUDIO_PALETTE_IDS: StudioPaletteId[] = [
  'ink',
  'paper',
  'coral',
  'cobalt',
  'forest',
  'sky',
  'rose',
  'saffron',
  'sea',
  'chalk',
  'leaf',
  'navy',
  'berry',
  'cocoa',
  'night',
  'cyan',
]

export const STUDIO_FRAME_COMPOSITIONS: StudioComposition[] = [
  'billboard',
  'window',
  'ticket',
  'stack',
  'duo',
  'marquee',
  'steps',
  'spotlight',
  'stat',
  'columns',
  'poster',
  'split',
  'quote',
  'bands',
  'list',
  'seal',
  'frame',
  'panel',
]

export const STUDIO_BANNER_COMPOSITIONS: StudioComposition[] = [
  'wordmark',
  'duo',
  'statbar',
  'film',
  'endcap',
  'ribbon',
  'banner',
  'mast',
  'stack',
  'marquee',
]

export function renderStudioFrame(
  composition: StudioComposition,
  paletteId: StudioPaletteId,
  face: StudioFace,
  copy: StudioCopy,
  width: number,
  height: number,
): { background: string; objects: DesignObject[] } {
  const palette = PALETTES[paletteId]
  return {
    background: palette.bg,
    objects: BUILDERS[composition](width, height, palette, copy, face),
  }
}

export function buildDeckPages(input: {
  width: number
  height: number
  paletteId: StudioPaletteId
  face: StudioFace
  slides: StudioCopy[]
  compositions: StudioComposition[]
}): DesignPage[] {
  return input.slides.map((copy, index) => {
    const composition = input.compositions[index % input.compositions.length] ?? 'poster'
    const frame = renderStudioFrame(composition, input.paletteId, input.face, copy, input.width, input.height)
    return {
      id: `slide-${index + 1}`,
      name: `Slide ${index + 1}`,
      width: input.width,
      height: input.height,
      background: frame.background,
      objects: frame.objects.map((object) => ({
        ...object,
        id: `s${index + 1}-${object.id}`,
      })),
    }
  })
}

function campaign(
  name: string,
  category: TemplateCategory,
  presetId: PresetId,
  composition: CompositionId,
  palette: PaletteId,
  face: Face,
  keywords: string,
  kicker: string,
  headline: string,
  subhead: string,
  detail: string,
  cta: string,
): Campaign {
  return {
    name,
    category,
    presetId,
    composition,
    palette,
    face,
    keywords,
    copy: { kicker, headline, subhead, detail, cta },
  }
}

const CAMPAIGNS: Campaign[] = [
  campaign('Spring Counter', 'Launch', 'ig-post', 'poster', 'ink', 'serif', 'menu cafe coffee spring launch food', 'MENU', 'Spring menu', 'Coffee, pastry, cold brew', 'Opens Thursday', 'Order ahead'),
  campaign('Bakery Window', 'Launch', 'ig-post', 'panel', 'paper', 'serif', 'bakery bread menu cafe launch', 'TODAY', 'Fresh from the oven', 'Loaves at seven', 'Baked this morning', 'See the counter'),
  campaign('Tasting Night', 'Launch', 'ig-post', 'seal', 'forest', 'serif', 'tasting dinner launch restaurant menu', 'RSVP', 'Tasting night', 'Five courses, one table', 'Thursday 19:00', 'Reserve a seat'),
  campaign('New Roast', 'Launch', 'ig-post', 'bands', 'coral', 'display', 'coffee roast launch cafe menu', 'NEW', 'House roast', 'A brighter morning cup', 'On the bar now', 'Try a cup'),
  campaign('Studio Opening', 'Launch', 'ig-post', 'split', 'night', 'serif', 'opening launch event studio doors', 'OPENING', 'Doors open', 'A new room for the work', 'Friday evening', 'Save the date'),
  campaign('Product Drop', 'Launch', 'ig-post', 'frame', 'chalk', 'display', 'product drop launch shop release', 'DROP', 'Now available', 'The piece you waited for', 'Limited run', 'Shop the drop'),
  campaign('Class Starts', 'Launch', 'ig-post', 'list', 'sea', 'serif', 'class course launch workshop lesson', 'COURSE', 'Class starts Monday', 'Three evenings', 'Bring a notebook', 'Enrol today'),
  campaign('App Launch', 'Launch', 'ig-post', 'poster', 'berry', 'display', 'app launch product shipping software', 'LIVE', 'It is live', 'A quieter way to ship', 'On this device', 'Open the app'),
  campaign('Quiet Line', 'Quote', 'ig-post', 'quote', 'paper', 'serif', 'quote note words manifesto calm', 'NOTE', 'Make it once.', 'Make it exact.', 'Studio notes', 'Keep this'),
  campaign('Finish Line', 'Quote', 'ig-post', 'quote', 'ink', 'serif', 'quote finish work creative dark', 'NOTE', 'Finish the work.', 'Leave it clear.', 'A studio note', 'Read it twice'),
  campaign('Soft Reminder', 'Quote', 'ig-post', 'frame', 'paper', 'serif', 'quote soft calm reminder', 'REMINDER', 'Leave room', 'for the quiet part.', 'Vol. II', 'Save this'),
  campaign('Bold Claim', 'Quote', 'ig-post', 'poster', 'coral', 'display', 'quote bold claim loud statement', 'CLAIM', 'Say it plain.', 'Then stand by it.', 'For the feed', 'Share the line'),
  campaign('Archive Offer', 'Promo', 'ig-post', 'split', 'forest', 'display', 'sale promo discount archive percent offer', 'OFFER', '40 percent off', 'Archive pieces', 'Through Sunday', 'Shop the sale'),
  campaign('Member Hour', 'Promo', 'ig-post', 'seal', 'ink', 'serif', 'sale members promo exclusive offer', 'SS', 'Members hour', 'The archive, opened', 'This evening only', 'Show your note'),
  campaign('Weekend Price', 'Promo', 'ig-post', 'bands', 'coral', 'display', 'sale weekend price promo deal', 'SALE', 'Weekend price', 'Two days, one list', 'Ends Sunday', 'Use the code'),
  campaign('Last Pieces', 'Promo', 'ig-post', 'panel', 'night', 'serif', 'sale last pieces stock promo', 'LAST', 'A few pieces left', 'Not restocked', 'While they last', 'Take one home'),
  campaign('Bundle Deal', 'Promo', 'ig-post', 'list', 'paper', 'display', 'sale bundle deal promo offer', 'BUNDLE', 'Three for the set', 'Poster, card, note', 'Packed together', 'Add the set'),
  campaign('Issue Quiet', 'Editorial', 'ig-post', 'frame', 'chalk', 'serif', 'editorial magazine issue cover journal', 'ISSUE', 'The quiet issue', 'Print and screen', 'Volume twelve', 'Read the issue'),
  campaign('Field Essay', 'Editorial', 'ig-post', 'list', 'paper', 'serif', 'editorial essay journal notes', 'ESSAY', 'Notes from the desk', 'On finishing', 'A short piece', 'Continue reading'),
  campaign('Cover Line', 'Editorial', 'ig-post', 'split', 'ink', 'serif', 'editorial cover magazine headline', 'COVER', 'Held in type', 'A cover, not a poster', 'This month', 'Open the piece'),
  campaign('Chapter Four', 'Editorial', 'ig-post', 'poster', 'sea', 'serif', 'editorial chapter lesson contrast', 'CH 04', 'Color, finally', 'A short lesson on contrast', 'Twelve minutes', 'Start the chapter'),
  campaign('Noon Lecture', 'Thumbnail', 'yt-thumb', 'bands', 'coral', 'display', 'youtube thumbnail tutorial lesson', '12 MIN', 'Learn the canvas', 'A clear walkthrough', 'Chapter one', 'Watch now'),
  campaign('Versus Frame', 'Thumbnail', 'yt-thumb', 'split', 'ink', 'display', 'youtube thumbnail versus comparison', 'VS', 'Studio or feed', 'Quiet tools, loud type', 'One lesson', 'Play the cut'),
  campaign('Tool Tour', 'Thumbnail', 'yt-thumb', 'poster', 'night', 'display', 'youtube thumbnail figma tutorial tools', 'TUTORIAL', 'Figma, plainly', 'Twelve careful minutes', 'No filler', 'Start watching'),
  campaign('Type Lesson', 'Thumbnail', 'yt-thumb', 'frame', 'chalk', 'serif', 'youtube thumbnail type lesson editorial', 'TYPE', 'Set the headline', 'Then stop decorating', 'A short lesson', 'Watch it'),
  campaign('Export Walk', 'Thumbnail', 'yt-thumb', 'list', 'sea', 'display', 'youtube thumbnail export tutorial steps', 'EXPORT', 'Ship the file', 'Full size, right type', 'Three steps', 'Follow along'),
  campaign('Color Cut', 'Thumbnail', 'yt-thumb', 'seal', 'berry', 'display', 'youtube thumbnail color contrast lesson', 'COLOR', 'Contrast that holds', 'A lesson you can use', 'Chapter four', 'Watch now'),
  campaign('Shipping Today', 'Social', 'x-post', 'bands', 'forest', 'display', 'social launch shipping product post', 'TODAY', 'Shipping today', 'Files stay on this machine', 'No account', 'Read the note'),
  campaign('Four Point', 'Social', 'x-post', 'poster', 'ink', 'display', 'social stat metric result thread', 'RESULT', 'More finished work', 'From the same afternoon', 'Measured here', 'See the note'),
  campaign('Seven Parts', 'Social', 'x-post', 'list', 'paper', 'serif', 'social thread series bookmark', 'THREAD', 'Seven parts', 'On finishing the work', 'Start at one', 'Bookmark this'),
  campaign('Now Open', 'Social', 'x-post', 'split', 'coral', 'display', 'social announcement launch post', 'OPEN', 'The studio is open', 'Bring a layout', 'Local first', 'Start a file'),
  campaign('Wide Quote', 'Quote', 'x-post', 'quote', 'paper', 'serif', 'quote social post words', 'NOTE', 'Keep the structure.', 'Change the expression.', 'A working note', 'Save it'),
  campaign('Desk Banner', 'Editorial', 'x-post', 'frame', 'chalk', 'serif', 'editorial banner wide post', 'DESK', 'A wider page', 'Same care as the square', 'This quarter', 'Read across'),
  campaign('Countdown Story', 'Story', 'ig-story', 'poster', 'berry', 'display', 'story countdown launch vertical', 'COUNTDOWN', 'Three days', 'Until the doors', 'Thursday 20:00', 'Save the date'),
  campaign('Field Story', 'Story', 'ig-story', 'list', 'paper', 'serif', 'story steps notes vertical essay', 'FIELD NOTE', 'Export the file', 'you actually mean.', 'Full size', 'Do it in order'),
  campaign('Before After', 'Story', 'ig-story', 'split', 'ink', 'display', 'story before after swipe vertical', 'SWIPE', 'Before / after', 'Draft, then locked', 'Same frame', 'See the change'),
  campaign('Menu Story', 'Launch', 'ig-story', 'panel', 'forest', 'serif', 'story menu cafe launch vertical', 'MENU', 'Spring on the board', 'Coffee and something warm', 'From Thursday', 'Swipe up'),
  campaign('Sale Story', 'Promo', 'ig-story', 'bands', 'coral', 'display', 'story sale promo vertical offer', 'SALE', 'Archive, opened', 'Forty percent, this week', 'Members first', 'Shop now'),
  campaign('Quote Story', 'Quote', 'ig-story', 'quote', 'night', 'serif', 'story quote dark vertical', 'NOTE', 'Finish the work', 'in the light you have.', 'A night note', 'Hold to read'),
  campaign('Event Story', 'Launch', 'ig-story', 'seal', 'ink', 'serif', 'story event launch doors vertical', '24 MAY', 'Night session', 'Doors at nineteen', 'Studio B', 'Add it'),
  campaign('Lesson Story', 'Thumbnail', 'ig-story', 'list', 'sea', 'display', 'story tutorial lesson vertical', 'LESSON', 'Twelve minutes', 'On the canvas', 'No account', 'Start here'),
  campaign('Cover Story', 'Editorial', 'ig-story', 'frame', 'chalk', 'serif', 'story editorial cover vertical magazine', 'VOL 12', 'The quiet issue', 'For print and screen', 'Out now', 'Open it'),
  campaign('Offer Story', 'Promo', 'ig-story', 'split', 'berry', 'display', 'story promo offer vertical', 'PRIVATE', 'Members only', 'The back shelf', 'Sunday close', 'Show the note'),
  campaign('Morning Story', 'Launch', 'ig-story', 'poster', 'paper', 'serif', 'story morning cafe launch menu', 'MORNING', 'First pour', 'Before the room fills', 'From seven', 'Come by'),
  campaign('Stat Story', 'Social', 'ig-story', 'bands', 'night', 'display', 'story stat social vertical result', 'ON DEVICE', 'Finished here', 'Nothing uploaded', 'Counted locally', 'Keep going'),
  campaign('Recipe Card', 'Launch', 'ig-post', 'list', 'forest', 'serif', 'menu recipe food cafe card', 'RECIPE', 'Three ingredients', 'and a quiet hour.', 'Serves two', 'Cook it tonight'),
  campaign('Price Card', 'Promo', 'ig-post', 'seal', 'coral', 'display', 'price sale menu offer card', 'PRICE', 'One price', 'for the whole set.', 'This week', 'Take the set'),
  campaign('Lookbook', 'Editorial', 'ig-post', 'bands', 'chalk', 'serif', 'lookbook editorial fashion issue', 'LOOK', 'Issue cut', 'Cloth, type, light', 'Spring', 'Turn the page'),
  campaign('Workshop', 'Launch', 'ig-post', 'frame', 'sea', 'display', 'workshop class launch seats', 'SEATS', 'Eight seats', 'A Saturday workshop', 'Bring a file', 'Hold a seat'),
  campaign('Review Cut', 'Thumbnail', 'yt-thumb', 'split', 'forest', 'display', 'youtube thumbnail review product', 'REVIEW', 'Worth the hour', 'A plain-spoken review', 'No sponsorship', 'Watch the cut'),
  campaign('How To', 'Thumbnail', 'yt-thumb', 'panel', 'paper', 'serif', 'youtube thumbnail how to tutorial', 'HOW TO', 'Build the frame', 'Then add the type', 'Start to finish', 'Watch now'),
  campaign('Mistakes', 'Thumbnail', 'yt-thumb', 'quote', 'ink', 'serif', 'youtube thumbnail mistakes lesson', 'AVOID', 'Stop decorating', 'the thing that is already clear.', 'A short talk', 'Play it'),
  campaign('Speed Run', 'Thumbnail', 'yt-thumb', 'seal', 'coral', 'display', 'youtube thumbnail fast tutorial', 'FAST', 'Ten minutes', 'A finished post', 'No detour', 'Start the timer'),
  campaign('Palette Film', 'Thumbnail', 'yt-thumb', 'bands', 'berry', 'serif', 'youtube thumbnail palette color', 'PALETTE', 'Five colors', 'and nothing extra.', 'A working set', 'Watch it'),
  campaign('Client Cut', 'Thumbnail', 'yt-thumb', 'poster', 'chalk', 'display', 'youtube thumbnail client presentation', 'CLIENT', 'Show the work', 'Not the process', 'A tight cut', 'Play'),
  campaign('Thread Open', 'Social', 'x-post', 'quote', 'ink', 'serif', 'thread social post essay', '01 / 07', 'Start with the frame.', 'The words can wait.', 'A thread', 'Read on'),
  campaign('Metric Bar', 'Social', 'x-post', 'seal', 'sea', 'display', 'social metric stat result', '4.8×', 'Same afternoon', 'More files finished', 'Measured here', 'See how'),
  campaign('Office Note', 'Social', 'x-post', 'panel', 'paper', 'serif', 'social note update team', 'NOTE', 'A smaller meeting', 'The work was the agenda', 'Sent today', 'Reply if useful'),
  campaign('Launch Bar', 'Launch', 'x-post', 'poster', 'forest', 'display', 'launch announcement wide post', 'LIVE', 'Open for work', 'Local files, real pixels', 'From today', 'Make one'),
  campaign('Sale Bar', 'Promo', 'x-post', 'bands', 'coral', 'display', 'sale promo wide offer', 'OFFER', 'The archive is open', 'Through Sunday night', 'Members first', 'Shop it'),
  campaign('Essay Bar', 'Editorial', 'x-post', 'list', 'night', 'serif', 'editorial essay wide post', 'ESSAY', 'On leaving things out', 'Three short points', 'This week', 'Read it'),
  campaign('Night Bar', 'Launch', 'x-post', 'frame', 'berry', 'serif', 'event launch wide night', 'TONIGHT', 'Night session', 'Doors at nineteen hundred', 'Studio B', 'Hold a place'),
  campaign('Menu Bar', 'Launch', 'x-post', 'split', 'paper', 'serif', 'menu cafe wide launch food', 'BOARD', 'The spring board', 'Coffee and something baked', 'From Thursday', 'Read the list'),
  campaign('Profile Ink', 'Social', 'li-banner', 'banner', 'ink', 'serif', 'linkedin banner profile cover header', 'PROFILE', 'Your name, clearly', 'What you do next', 'Open to the work', 'Connect'),
  campaign('Profile Forest', 'Social', 'li-banner', 'ribbon', 'forest', 'display', 'linkedin banner profile cover', 'NOW', 'Shipping the work', 'Local, and finished', 'On this device', 'Follow'),
  campaign('Profile Paper', 'Social', 'li-banner', 'mast', 'paper', 'serif', 'linkedin banner profile cover', 'HELLO', 'A quieter practice', 'Design, written plainly', 'Available', 'Say hello'),
  campaign('Profile Night', 'Social', 'li-banner', 'banner', 'night', 'display', 'linkedin banner profile cover', 'ROLE', 'Product design', 'Systems and type', 'Hiring signal', 'View the work'),
  campaign('Profile Berry', 'Social', 'li-banner', 'ribbon', 'berry', 'serif', 'linkedin banner profile cover', 'STUDIO', 'Independent practice', 'Campaigns and decks', 'By brief', 'Start one'),
  campaign('Profile Coral', 'Social', 'li-banner', 'mast', 'coral', 'display', 'linkedin banner profile cover', 'LIVE', 'The new role', 'What changed this year', 'Open', 'Read the note'),
  campaign('Profile Sea', 'Social', 'li-banner', 'banner', 'sea', 'serif', 'linkedin banner profile cover', 'FOCUS', 'Research to ship', 'A clear line of work', 'This quarter', 'See the thread'),
  campaign('Profile Chalk', 'Social', 'li-banner', 'ribbon', 'chalk', 'display', 'linkedin banner profile cover', 'NOTE', 'Writing and layout', 'Published on purpose', 'New essay', 'Read it'),
  campaign('Deck Ink', 'Launch', 'ppt', 'poster', 'ink', 'serif', 'ppt powerpoint slides presentation deck', 'DECK', 'The argument', 'Twelve slides, one idea', 'Start here', 'Begin'),
  campaign('Deck Forest', 'Launch', 'ppt', 'frame', 'forest', 'serif', 'ppt powerpoint slides presentation deck', 'BRIEF', 'What we decided', 'And what we left out', 'This meeting', 'Open'),
  campaign('Deck Paper', 'Editorial', 'ppt', 'quote', 'paper', 'serif', 'ppt powerpoint slides presentation deck', 'TITLE', 'Say it once', 'Then show the proof', 'Section one', 'Next'),
  campaign('Deck Night', 'Social', 'ppt', 'split', 'night', 'display', 'ppt powerpoint slides presentation deck', '01', 'The room', 'Who this is for', 'Ten minutes', 'Continue'),
  campaign('Deck Coral', 'Promo', 'ppt', 'bands', 'coral', 'display', 'ppt powerpoint slides presentation deck', 'OFFER', 'The ask', 'What changes if yes', 'This week', 'Decide'),
  campaign('Deck Sea', 'Thumbnail', 'ppt', 'list', 'sea', 'display', 'ppt powerpoint slides presentation deck', 'PLAN', 'Three moves', 'In the order they ship', 'No detour', 'Follow'),
  campaign('Deck Berry', 'Quote', 'ppt', 'seal', 'berry', 'serif', 'ppt powerpoint slides presentation deck', 'CLOSE', 'The last line', 'Leave it in the room', 'Questions', 'Ask'),
  campaign('Deck Chalk', 'Editorial', 'ppt', 'panel', 'chalk', 'serif', 'ppt powerpoint slides presentation deck', 'NOTES', 'Held in type', 'A deck, not a poster', 'Print and screen', 'Present'),
]

export const STUDIO_SPECS: TemplateSpec[] = CAMPAIGNS.map((item) => {
  const palette = PALETTES[item.palette]
  return {
    name: item.name,
    category: item.category,
    summary: `${item.copy.headline} — ${item.copy.subhead}`,
    presetId: item.presetId,
    background: palette.bg,
    keywords: item.keywords.split(/\s+/),
    build: (w, h) => BUILDERS[item.composition](w, h, palette, item.copy, item.face),
  }
})
