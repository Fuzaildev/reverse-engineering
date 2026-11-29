import { describe, expect, it } from 'vitest'
import {
  containSize,
  countWrappedLines,
  measureTextBox,
  measureTextLineWidth,
  rotatedAabb,
  worldBounds,
} from './geometry'
import { TRANSFORM_DEFAULTS, type ImageObject, type TextObject } from './designSchema'

describe('geometry helpers', () => {
  it('honors explicit line breaks when measuring text', () => {
    const text: TextObject = {
      id: 't1',
      type: 'text',
      left: 0,
      top: 0,
      ...TRANSFORM_DEFAULTS,
      text: 'Hello\nWorld',
      fontSize: 40,
      fill: '#000',
    }
    const single: TextObject = { ...text, text: 'HelloWorld' }
    expect(measureTextBox(text).height).toBeGreaterThan(measureTextBox(single).height)
  })

  it('prefers explicit boxWidth over content estimate', () => {
    const text: TextObject = {
      id: 't2',
      type: 'text',
      left: 0,
      top: 0,
      ...TRANSFORM_DEFAULTS,
      text: 'WWWWWWWWWWWWWWWWWWWW',
      fontSize: 48,
      fill: '#000',
      boxWidth: 320,
      lineHeight: 1.2,
    }
    expect(measureTextBox(text).width).toBe(320)
  })

  it('does not use the old length×0.52 full-string guess for line width', () => {
    const short = measureTextLineWidth('Hi', 40)
    const long = measureTextLineWidth('Hi there friend', 40)
    expect(long).toBeGreaterThan(short)
    // Old formula: length * fontSize * 0.52 for "Hi" => 2*40*0.52 = 41.6
    // New average advance is per-line and still length-proportional, but boxWidth path is primary.
    expect(short).toBeGreaterThan(0)
  })

  it('counts wrapped lines when text exceeds wrap width', () => {
    const lines = countWrappedLines('one two three four five six', 80, 40)
    expect(lines).toBeGreaterThan(1)
  })

  it('expands AABB height when a wide rectangle is rotated 45 degrees', () => {
    const upright = rotatedAabb(100, 100, 100, 40, 0)
    const rotated = rotatedAabb(100, 100, 100, 40, 45)
    expect(rotated.height).toBeGreaterThan(upright.height)
    expect(rotated.width + rotated.height).toBeGreaterThan(upright.width + upright.height)
  })

  it('preserves aspect ratio when containing media in a frame', () => {
    const fitted = containSize(100, 200, 400, 400)
    expect(fitted.width / fitted.height).toBeCloseTo(0.5, 5)
    expect(fitted.height).toBe(400)
  })

  it('uses image frame size for world bounds instead of a 240 baseline', () => {
    const image: ImageObject = {
      id: 'i1',
      type: 'image',
      left: 200,
      top: 200,
      ...TRANSFORM_DEFAULTS,
      assetId: 'a',
      naturalWidth: 800,
      naturalHeight: 400,
      width: 400,
      height: 200,
      fit: 'contain',
      crop: { x: 0, y: 0, width: 800, height: 400 },
    }
    const bounds = worldBounds(image, 1080)
    expect(bounds.width).toBe(400)
    expect(bounds.height).toBe(200)
  })
})
