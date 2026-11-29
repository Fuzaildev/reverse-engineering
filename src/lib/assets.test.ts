import { describe, expect, it } from 'vitest'
import { clampImageCrop, dataUrlToBlob } from './assets'
import { fullImageCrop } from './designSchema'

describe('assets helpers', () => {
  it('parses a PNG data URL into a typed blob', () => {
    // 1×1 transparent PNG
    const dataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const blob = dataUrlToBlob(dataUrl)
    expect(blob.type).toBe('image/png')
    expect(blob.size).toBeGreaterThan(10)
  })

  it('clamps crop rectangles inside the natural bounds', () => {
    expect(clampImageCrop({ x: -10, y: 5, width: 500, height: 20 }, 100, 80)).toEqual({
      x: 0,
      y: 5,
      width: 100,
      height: 20,
    })
  })

  it('builds a full-frame crop from natural size', () => {
    expect(fullImageCrop(640, 480)).toEqual({ x: 0, y: 0, width: 640, height: 480 })
  })
})
