/** @vitest-environment happy-dom */
import { Circle, Ellipse, Rect } from 'fabric'
import { describe, expect, it } from 'vitest'
import { TRANSFORM_DEFAULTS, type DesignObject } from './designSchema'
import { designObjectToFabric, fabricToDesignObject } from './fabricBridge'

async function roundTrip(obj: DesignObject): Promise<DesignObject> {
  const fabric = await designObjectToFabric(obj)
  expect(fabric).not.toBeNull()
  const back = fabricToDesignObject(fabric!)
  expect(back).not.toBeNull()
  return back!
}

/** Minimal Fabric-like object for serialize-path tests that need DOM text metrics. */
function fakeTextFabric(fields: {
  left: number
  top: number
  angle: number
  scaleX: number
  scaleY: number
  flipX: boolean
  flipY: boolean
  text: string
  fontSize: number
}) {
  const props: Record<string, unknown> = {
    ocId: 'text-fake',
    ocType: 'text',
    ocLocked: false,
    ocRole: 'auto',
    ocName: '',
    ...fields,
    opacity: 1,
    visible: true,
    fill: '#111111',
    textAlign: 'left',
    fontFamily: 'sans-serif',
    fontWeight: 'normal',
    stroke: undefined,
    strokeWidth: 0,
    globalCompositeOperation: 'source-over',
    shadow: null,
  }
  return {
    ...props,
    get(key: string) {
      return props[key]
    },
  } as never
}

describe('fabricBridge transform round-trip', () => {
  it('preserves text scale, rotation and flips on serialize', () => {
    const back = fabricToDesignObject(
      fakeTextFabric({
        left: 140,
        top: 90,
        angle: 27,
        scaleX: 1.4,
        scaleY: 0.7,
        flipX: true,
        flipY: false,
        text: 'Round trip',
        fontSize: 48,
      }),
    )
    expect(back).not.toBeNull()
    expect(back!.type).toBe('text')
    expect(back!.left).toBeCloseTo(140)
    expect(back!.top).toBeCloseTo(90)
    expect(back!.angle).toBeCloseTo(27)
    expect(back!.scaleX).toBeCloseTo(1.4)
    expect(back!.scaleY).toBeCloseTo(0.7)
    expect(back!.flipX).toBe(true)
    expect(back!.flipY).toBe(false)
    if (back!.type === 'text') {
      expect(back!.fontSize).toBe(48)
      expect(back!.text).toBe('Round trip')
    }
  })

  it('preserves rect base size and non-uniform scale separately', async () => {
    const source: DesignObject = {
      id: 'rect-rt',
      type: 'rect',
      left: 400,
      top: 300,
      ...TRANSFORM_DEFAULTS,
      scaleX: 1.4,
      scaleY: 0.7,
      flipX: false,
      flipY: true,
      width: 120,
      height: 80,
      fill: '#c6a15b',
      rx: 8,
      ry: 8,
    }
    const back = await roundTrip(source)
    expect(back.type).toBe('rect')
    expect(back.scaleX).toBeCloseTo(1.4)
    expect(back.scaleY).toBeCloseTo(0.7)
    expect(back.flipY).toBe(true)
    if (back.type === 'rect') {
      expect(back.width).toBeCloseTo(120)
      expect(back.height).toBeCloseTo(80)
    }
  })

  it('preserves circle non-uniform scale without baking into radius', async () => {
    const source: DesignObject = {
      id: 'circle-rt',
      type: 'circle',
      left: 250,
      top: 250,
      ...TRANSFORM_DEFAULTS,
      scaleX: 1.4,
      scaleY: 0.7,
      radius: 60,
      fill: '#0b6e4f',
    }
    const back = await roundTrip(source)
    expect(back.type).toBe('circle')
    expect(back.scaleX).toBeCloseTo(1.4)
    expect(back.scaleY).toBeCloseTo(0.7)
    if (back.type === 'circle') {
      expect(back.radius).toBeCloseTo(60)
    }
  })

  it('preserves ellipse scale and flips', async () => {
    const source: DesignObject = {
      id: 'ellipse-rt',
      type: 'ellipse',
      left: 500,
      top: 200,
      ...TRANSFORM_DEFAULTS,
      scaleX: 1.1,
      scaleY: 0.9,
      flipX: true,
      flipY: true,
      rx: 70,
      ry: 40,
      fill: '#10241f',
    }
    const back = await roundTrip(source)
    expect(back.type).toBe('ellipse')
    expect(back.flipX).toBe(true)
    expect(back.flipY).toBe(true)
    expect(back.scaleX).toBeCloseTo(1.1)
    expect(back.scaleY).toBeCloseTo(0.9)
    if (back.type === 'ellipse') {
      expect(back.rx).toBeCloseTo(70)
      expect(back.ry).toBeCloseTo(40)
    }
  })

  it('reads transform fields from live Fabric shapes without folding scale', () => {
    const rect = new Rect({
      left: 10,
      top: 20,
      width: 100,
      height: 50,
      scaleX: 2,
      scaleY: 0.5,
      flipX: true,
      angle: 15,
      originX: 'center',
      originY: 'center',
      fill: '#000',
    })
    rect.set({ ocId: 'live-rect', ocType: 'rect' })
    const design = fabricToDesignObject(rect)
    expect(design).not.toBeNull()
    expect(design!.scaleX).toBeCloseTo(2)
    expect(design!.scaleY).toBeCloseTo(0.5)
    expect(design!.flipX).toBe(true)
    expect(design!.angle).toBeCloseTo(15)
    if (design!.type === 'rect') {
      expect(design!.width).toBeCloseTo(100)
      expect(design!.height).toBeCloseTo(50)
    }

    const circle = new Circle({
      left: 0,
      top: 0,
      radius: 40,
      scaleX: 1.5,
      scaleY: 0.5,
      originX: 'center',
      originY: 'center',
      fill: '#111',
    })
    circle.set({ ocId: 'live-circle', ocType: 'circle' })
    const circleDesign = fabricToDesignObject(circle)
    expect(circleDesign?.type).toBe('circle')
    expect(circleDesign?.scaleX).toBeCloseTo(1.5)
    expect(circleDesign?.scaleY).toBeCloseTo(0.5)
    if (circleDesign?.type === 'circle') expect(circleDesign.radius).toBeCloseTo(40)

    const ellipse = new Ellipse({
      left: 1,
      top: 2,
      rx: 30,
      ry: 20,
      scaleX: 1.3,
      scaleY: 0.8,
      originX: 'center',
      originY: 'center',
    })
    ellipse.set({ ocId: 'live-ellipse', ocType: 'ellipse' })
    const ellipseDesign = fabricToDesignObject(ellipse)
    expect(ellipseDesign?.type).toBe('ellipse')
    expect(ellipseDesign?.scaleX).toBeCloseTo(1.3)
    expect(ellipseDesign?.scaleY).toBeCloseTo(0.8)
  })
})
