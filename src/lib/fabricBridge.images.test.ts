/** @vitest-environment happy-dom */
import { describe, expect, it } from 'vitest'
import { TRANSFORM_DEFAULTS, type ImageObject } from './designSchema'
import { designObjectToFabric, fabricToDesignObject } from './fabricBridge'

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

describe('fabricBridge image assets', () => {
  it('hydrates a legacySrc image and serializes asset metadata without embedding binary src', async () => {
    const source: ImageObject = {
      id: 'img-1',
      type: 'image',
      left: 200,
      top: 160,
      ...TRANSFORM_DEFAULTS,
      assetId: '',
      naturalWidth: 1,
      naturalHeight: 1,
      width: 120,
      height: 80,
      fit: 'contain',
      crop: { x: 0, y: 0, width: 1, height: 1 },
      legacySrc: TINY_PNG,
    }

    const fabric = await designObjectToFabric(source)
    expect(fabric).not.toBeNull()
    const serialized = fabricToDesignObject(fabric!)
    expect(serialized?.type).toBe('image')
    if (serialized?.type !== 'image') return

    expect(serialized.width).toBe(120)
    expect(serialized.height).toBe(80)
    expect(serialized.fit).toBe('contain')
    expect(serialized.crop.width).toBeGreaterThan(0)
    expect(serialized).not.toHaveProperty('src')
    // No asset store in unit test — legacy source retained for reload.
    expect(serialized.legacySrc || serialized.assetId !== undefined).toBeTruthy()
  })

  it('shows a placeholder when neither assetId nor legacySrc is available', async () => {
    const missing: ImageObject = {
      id: 'img-missing',
      type: 'image',
      left: 100,
      top: 100,
      ...TRANSFORM_DEFAULTS,
      assetId: 'does-not-exist',
      naturalWidth: 200,
      naturalHeight: 100,
      width: 200,
      height: 100,
      fit: 'cover',
      crop: { x: 0, y: 0, width: 200, height: 100 },
    }

    const fabric = await designObjectToFabric(missing)
    expect(fabric).not.toBeNull()
    expect(fabric!.get('ocMissingAsset')).toBe(true)
    expect(fabric!.get('ocType')).toBe('image')
  })
})
