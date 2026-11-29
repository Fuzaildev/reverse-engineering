import { describe, expect, it } from 'vitest'
import {
  DESIGN_SCHEMA_VERSION,
  TRANSFORM_DEFAULTS,
  createEmptyDesign,
  getEffectiveSize,
  getNodeTransform,
  type CircleObject,
  type ImageObject,
  type RectObject,
  type TextObject,
} from './designSchema'

function text(partial: Partial<TextObject> & Pick<TextObject, 'id' | 'text' | 'fontSize' | 'fill'>): TextObject {
  return {
    type: 'text',
    left: 100,
    top: 80,
    ...TRANSFORM_DEFAULTS,
    textAlign: 'left',
    ...partial,
  }
}

function rect(partial: Partial<RectObject> & Pick<RectObject, 'id' | 'width' | 'height' | 'fill'>): RectObject {
  return {
    type: 'rect',
    left: 200,
    top: 200,
    ...TRANSFORM_DEFAULTS,
    ...partial,
  }
}

function circle(partial: Partial<CircleObject> & Pick<CircleObject, 'id' | 'radius' | 'fill'>): CircleObject {
  return {
    type: 'circle',
    left: 150,
    top: 150,
    ...TRANSFORM_DEFAULTS,
    ...partial,
  }
}

function image(
  partial: Partial<ImageObject> & Pick<ImageObject, 'id' | 'assetId' | 'width' | 'height'>,
): ImageObject {
  const width = partial.width
  const height = partial.height
  return {
    type: 'image',
    left: 300,
    top: 300,
    ...TRANSFORM_DEFAULTS,
    naturalWidth: width,
    naturalHeight: height,
    fit: 'contain',
    crop: { x: 0, y: 0, width, height },
    ...partial,
  }
}

describe('design schema transform helpers', () => {
  it('creates empty designs at current schema version', () => {
    const doc = createEmptyDesign('ig-post', 1080, 1080)
    expect(doc.version).toBe(DESIGN_SCHEMA_VERSION)
    expect(doc.objects).toEqual([])
    expect(doc.pages).toHaveLength(1)
    expect(doc.activePageId).toBe(doc.pages[0]!.id)
  })

  it('exposes a canonical NodeTransform for every object', () => {
    const obj = text({
      id: 't1',
      text: 'Hello',
      fontSize: 48,
      fill: '#000',
      angle: 27,
      scaleX: 1.4,
      scaleY: 0.7,
      flipX: true,
      flipY: false,
    })
    expect(getNodeTransform(obj)).toEqual({
      x: 100,
      y: 80,
      rotation: 27,
      scaleX: 1.4,
      scaleY: 0.7,
      flipX: true,
      flipY: false,
    })
  })

  it('keeps base geometry and scale separate for shapes', () => {
    const r = rect({ id: 'r1', width: 100, height: 50, fill: '#fff', scaleX: 1.4, scaleY: 0.7 })
    expect(getEffectiveSize(r)).toEqual({ width: 140, height: 35 })

    const c = circle({ id: 'c1', radius: 40, fill: '#fff', scaleX: 1.4, scaleY: 0.7 })
    expect(getEffectiveSize(c)).toEqual({ width: 112, height: 56 })
  })

  it('applies independent image scales using the display frame', () => {
    const img = image({
      id: 'i1',
      assetId: 'asset-1',
      width: 400,
      height: 200,
      scaleX: 2,
      scaleY: 0.5,
    })
    expect(getEffectiveSize(img)).toEqual({ width: 800, height: 100 })
  })
})
