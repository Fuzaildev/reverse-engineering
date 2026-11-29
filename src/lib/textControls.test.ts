import { describe, expect, it } from 'vitest'
import { TEXT_STYLE_PRESETS, getEffectiveSize, type TextObject } from './designSchema'

describe('text controls (M9)', () => {
  it('ships named text style presets for social parity', () => {
    expect(TEXT_STYLE_PRESETS.map((item) => item.id)).toEqual([
      'title',
      'subtitle',
      'body',
      'label',
      'cta',
    ])
    for (const preset of TEXT_STYLE_PRESETS) {
      expect(preset.fontSize).toBeGreaterThan(0)
      expect(preset.boxWidth).toBeGreaterThan(0)
      expect(preset.lineHeight).toBeGreaterThan(0)
    }
  })

  it('uses boxWidth for effective text size when present', () => {
    const text: TextObject = {
      id: 't1',
      type: 'text',
      left: 0,
      top: 0,
      angle: 0,
      scaleX: 1,
      scaleY: 1,
      flipX: false,
      flipY: false,
      text: 'Wrapped headline copy',
      fontSize: 48,
      fill: '#111',
      boxWidth: 400,
      lineHeight: 1.2,
    }
    const size = getEffectiveSize(text)
    expect(size.width).toBe(400)
    expect(size.height).toBeCloseTo(48 * 1.2, 5)
  })
})
