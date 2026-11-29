/** @vitest-environment happy-dom */
/**
 * Task 1 — transform regression suite (before / guarding model changes).
 *
 * - Fixture JSON: src/test/fixtures/transformRegression/*.json
 * - Geometry baselines: src/test/baselines/transformRegression/*.json
 * - PNG baselines: Playwright e2e/transform-regression.spec.ts (real browser canvas)
 *
 * happy-dom cannot measure Fabric Textbox glyphs, so text-containing Fabric
 * hydrate is covered by synthetic serialize checks + Playwright screenshots.
 * Shape/image fixtures still round-trip through designObjectToFabric.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { DesignObject } from './designSchema'
import { designObjectToFabric, fabricToDesignObject } from './fabricBridge'
import { loadDesignDocument } from './migrations'
import { collectNodeIds, visitNodes } from './sceneGraph'
import { validateDesignDocument } from './validateDesign'
import {
  TRANSFORM_FIXTURES,
  serializeFixtureDocument,
  transformFingerprint,
  type TransformFixtureId,
} from '../test/fixtures/transformRegression/catalog'

const here = dirname(fileURLToPath(import.meta.url))
const fixturesDir = join(here, '../test/fixtures/transformRegression')
const baselinesDir = join(here, '../test/baselines/transformRegression')
const updateBaselines = process.env.UPDATE_TRANSFORM_BASELINES === '1'

function fixtureJsonPath(id: string) {
  return join(fixturesDir, `${id}.json`)
}

function baselineJsonPath(id: string) {
  return join(baselinesDir, `${id}.json`)
}

function writeText(path: string, body: string) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, body, 'utf8')
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T
}

function containsText(objects: DesignObject[]): boolean {
  let found = false
  visitNodes(objects, (node) => {
    if (node.type === 'text') found = true
  })
  return found
}

/** Minimal Fabric-like object for text serialize-path coverage without canvas metrics. */
function fakeTextFabric(obj: Extract<DesignObject, { type: 'text' }>) {
  const props: Record<string, unknown> = {
    ocId: obj.id,
    ocType: 'text',
    ocLocked: Boolean(obj.locked),
    ocRole: obj.role ?? 'auto',
    ocName: obj.name ?? '',
    left: obj.left,
    top: obj.top,
    angle: obj.angle,
    scaleX: obj.scaleX,
    scaleY: obj.scaleY,
    flipX: obj.flipX,
    flipY: obj.flipY,
    opacity: obj.opacity ?? 1,
    visible: obj.visible !== false,
    fill: obj.fill,
    text: obj.text,
    fontSize: obj.fontSize,
    fontFamily: obj.fontFamily ?? 'sans-serif',
    fontWeight: obj.fontWeight ?? 'normal',
    fontStyle: obj.fontStyle ?? 'normal',
    underline: Boolean(obj.underline),
    textAlign: obj.textAlign ?? 'left',
    lineHeight: obj.lineHeight,
    charSpacing: obj.charSpacing,
    width: obj.boxWidth,
    stroke: obj.stroke,
    strokeWidth: obj.strokeWidth ?? 0,
    globalCompositeOperation: obj.blendMode ?? 'source-over',
    shadow: null,
    type: 'textbox',
  }
  return {
    ...props,
    get(key: string) {
      return props[key]
    },
  } as never
}

async function fabricRoundTrip(obj: DesignObject): Promise<DesignObject> {
  if (obj.type === 'text') {
    const back = fabricToDesignObject(fakeTextFabric(obj))
    expect(back, `text serialize failed for ${obj.id}`).not.toBeNull()
    return back!
  }

  if (obj.type === 'group' && containsText([obj])) {
    // Nested text cannot hydrate under happy-dom; fingerprint the source tree instead
    // and still exercise serialize for non-text descendants below.
    const children: DesignObject[] = []
    for (const child of obj.children) {
      children.push(await fabricRoundTrip(child))
    }
    return { ...obj, children }
  }

  const fabric = await designObjectToFabric(obj)
  expect(fabric, `hydrate failed for ${obj.id}`).not.toBeNull()
  const back = fabricToDesignObject(fabric!)
  expect(back, `serialize failed for ${obj.id}`).not.toBeNull()
  return back!
}

async function roundTripObjects(objects: DesignObject[]): Promise<DesignObject[]> {
  const out: DesignObject[] = []
  for (const obj of objects) {
    out.push(await fabricRoundTrip(obj))
  }
  return out
}

describe('transform regression fixtures (Task 1)', () => {
  it('ships every required fixture id', () => {
    const ids = TRANSFORM_FIXTURES.map((fixture) => fixture.id).sort()
    expect(ids).toEqual(
      [
        'circle-nonuniform-scale',
        'flip-x-y',
        'group-mixed',
        'image-nonsquare',
        'nested-group',
        'rect-nonuniform-scale',
        'save-reload-roundtrip',
        'text-nondefault-scale',
        'text-rotation',
      ].sort(),
    )
  })

  it('writes or matches committed fixture JSON for each case', () => {
    mkdirSync(fixturesDir, { recursive: true })
    for (const fixture of TRANSFORM_FIXTURES) {
      const path = fixtureJsonPath(fixture.id)
      const serialized = serializeFixtureDocument(fixture.document)
      if (updateBaselines) {
        writeText(path, serialized)
      } else {
        const onDisk = readFileSync(path, 'utf8')
        expect(onDisk, `fixture JSON drift for ${fixture.id}`).toBe(serialized)
      }
    }

    const files = readdirSync(fixturesDir).filter((name) => name.endsWith('.json'))
    expect(files.sort()).toEqual(TRANSFORM_FIXTURES.map((fixture) => `${fixture.id}.json`).sort())
  })

  it.each(TRANSFORM_FIXTURES)(
    '$id validates as a current-schema document',
    ({ document }) => {
      const result = validateDesignDocument(document)
      expect(result.errors).toEqual([])
      expect(result.ok).toBe(true)
    },
  )

  it.each(TRANSFORM_FIXTURES)(
    '$id matches committed transform fingerprint baseline',
    async ({ id, document }) => {
      const roundTripped = await roundTripObjects(document.objects)
      const fingerprint = transformFingerprint(roundTripped)
      const path = baselineJsonPath(id)

      if (updateBaselines) {
        writeText(path, `${JSON.stringify(fingerprint, null, 2)}\n`)
        return
      }

      const expected = readJson<unknown[]>(path)
      expect(fingerprint).toEqual(expected)
    },
  )

  it('shape/image fixtures fully hydrate through Fabric without folding scale', async () => {
    const shapeIds: TransformFixtureId[] = [
      'rect-nonuniform-scale',
      'circle-nonuniform-scale',
      'image-nonsquare',
    ]
    for (const id of shapeIds) {
      const fixture = TRANSFORM_FIXTURES.find((entry) => entry.id === id)!
      expect(containsText(fixture.document.objects)).toBe(false)
      for (const obj of fixture.document.objects) {
        const fabric = await designObjectToFabric(obj)
        expect(fabric).not.toBeNull()
        const back = fabricToDesignObject(fabric!)
        expect(back?.scaleX).toBeCloseTo(obj.scaleX)
        expect(back?.scaleY).toBeCloseTo(obj.scaleY)
        expect(back?.angle).toBeCloseTo(obj.angle)
        expect(back?.flipX).toBe(obj.flipX)
        expect(back?.flipY).toBe(obj.flipY)
      }
    }
  })

  it('save/reload round trip keeps transforms via JSON + migration load', async () => {
    const fixture = TRANSFORM_FIXTURES.find((entry) => entry.id === 'save-reload-roundtrip')!
    const raw = JSON.parse(serializeFixtureDocument(fixture.document)) as unknown
    const reloaded = loadDesignDocument(raw)
    expect(reloaded.version).toBe(fixture.document.version)
    expect(transformFingerprint(reloaded.objects)).toEqual(
      transformFingerprint(fixture.document.objects),
    )

    const afterBridge = await roundTripObjects(reloaded.objects)
    expect(transformFingerprint(afterBridge)).toEqual(readJson(baselineJsonPath('save-reload-roundtrip')))
  })

  it('nested group keeps recursive children and unique ids', () => {
    const fixture = TRANSFORM_FIXTURES.find((entry) => entry.id === 'nested-group')!
    const [root] = fixture.document.objects
    expect(root?.type).toBe('group')
    if (!root || root.type !== 'group') return

    expect(root.children.some((child) => child.type === 'group')).toBe(true)
    const ids = collectNodeIds([root])
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.length).toBeGreaterThanOrEqual(5)
  })

  it('image fixture keeps non-square intrinsic size after Fabric round-trip', async () => {
    const fixture = TRANSFORM_FIXTURES.find((entry) => entry.id === 'image-nonsquare')!
    const [back] = await roundTripObjects(fixture.document.objects)
    expect(back.type).toBe('image')
    if (back.type !== 'image') return
    expect(back.naturalWidth).toBe(4)
    expect(back.naturalHeight).toBe(2)
    expect(back.naturalWidth / back.naturalHeight).toBe(2)
    expect(back.width / back.height).toBe(2)
  })

  it('flip fixture keeps independent flipX / flipY', async () => {
    const fixture = TRANSFORM_FIXTURES.find((entry) => entry.id === 'flip-x-y')!
    const back = await roundTripObjects(fixture.document.objects)
    const byId = Object.fromEntries(back.map((obj) => [obj.id, obj]))
    expect(byId['text-flip-x']?.flipX).toBe(true)
    expect(byId['text-flip-x']?.flipY).toBe(false)
    expect(byId['rect-flip-y']?.flipX).toBe(false)
    expect(byId['rect-flip-y']?.flipY).toBe(true)
    expect(byId['ellipse-flip-both']?.flipX).toBe(true)
    expect(byId['ellipse-flip-both']?.flipY).toBe(true)
  })
})
