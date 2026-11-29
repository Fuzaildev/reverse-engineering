/**
 * Task 1 transform regression fixtures (docs/REVERSE_COMPLETE_IMPLEMENTATION_GUIDE).
 * Each entry is a single-page DesignDocument used for JSON baselines and round-trips.
 */
import {
  DESIGN_SCHEMA_VERSION,
  TRANSFORM_DEFAULTS,
  type DesignDocument,
  type DesignObject,
  type DesignPage,
} from '../../../lib/designSchema'

/** Stable 4×2 PNG (non-square) used by the image fixture. */
export const NON_SQUARE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEklEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH/oAAAAAElFTkSuQmCC'

export type TransformFixtureId =
  | 'text-nondefault-scale'
  | 'text-rotation'
  | 'rect-nonuniform-scale'
  | 'circle-nonuniform-scale'
  | 'image-nonsquare'
  | 'flip-x-y'
  | 'group-mixed'
  | 'nested-group'
  | 'save-reload-roundtrip'

export interface TransformFixture {
  id: TransformFixtureId
  description: string
  document: DesignDocument
}

const PAGE_ID = 'fixture-page-1'
const CREATED_AT = 1_700_000_000_000
const UPDATED_AT = 1_700_000_000_100

function page(objects: DesignObject[], background = '#f4f1ea'): DesignPage {
  return {
    id: PAGE_ID,
    name: 'Page 1',
    width: 1080,
    height: 1080,
    background,
    objects,
  }
}

function document(
  fixtureId: TransformFixtureId,
  name: string,
  objects: DesignObject[],
  background?: string,
): DesignDocument {
  const artboard = page(objects, background)
  return {
    version: DESIGN_SCHEMA_VERSION,
    id: `fixture-${fixtureId}`,
    name,
    presetId: 'ig-post',
    pages: [artboard],
    activePageId: artboard.id,
    width: artboard.width,
    height: artboard.height,
    background: artboard.background,
    objects: artboard.objects,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
  }
}

export const TRANSFORM_FIXTURES: TransformFixture[] = [
  {
    id: 'text-nondefault-scale',
    description: 'text with non-default scale',
    document: document('text-nondefault-scale', 'Text non-default scale', [
      {
        id: 'text-scale',
        type: 'text',
        left: 200,
        top: 180,
        ...TRANSFORM_DEFAULTS,
        scaleX: 1.4,
        scaleY: 0.7,
        text: 'Scaled headline',
        fontSize: 64,
        fontFamily: 'Georgia, serif',
        fontWeight: 700,
        fill: '#10241f',
        textAlign: 'left',
        boxWidth: 520,
        lineHeight: 1.1,
      },
    ]),
  },
  {
    id: 'text-rotation',
    description: 'text with rotation',
    document: document('text-rotation', 'Text rotation', [
      {
        id: 'text-rotate',
        type: 'text',
        left: 420,
        top: 360,
        ...TRANSFORM_DEFAULTS,
        angle: 27,
        text: 'Rotated copy',
        fontSize: 48,
        fontFamily: 'Georgia, serif',
        fontWeight: 600,
        fill: '#0b6e4f',
        textAlign: 'left',
        boxWidth: 400,
      },
    ]),
  },
  {
    id: 'rect-nonuniform-scale',
    description: 'rectangle with non-uniform scale',
    document: document('rect-nonuniform-scale', 'Rect non-uniform scale', [
      {
        id: 'rect-scale',
        type: 'rect',
        left: 540,
        top: 540,
        ...TRANSFORM_DEFAULTS,
        scaleX: 1.4,
        scaleY: 0.7,
        width: 220,
        height: 140,
        fill: '#c6a15b',
        rx: 12,
        ry: 12,
      },
    ]),
  },
  {
    id: 'circle-nonuniform-scale',
    description: 'circle with non-uniform scale',
    document: document('circle-nonuniform-scale', 'Circle non-uniform scale', [
      {
        id: 'circle-scale',
        type: 'circle',
        left: 540,
        top: 540,
        ...TRANSFORM_DEFAULTS,
        scaleX: 1.4,
        scaleY: 0.7,
        radius: 90,
        fill: '#0b6e4f',
      },
    ]),
  },
  {
    id: 'image-nonsquare',
    description: 'image with non-square intrinsic dimensions',
    document: document('image-nonsquare', 'Image non-square', [
      {
        id: 'image-wide',
        type: 'image',
        left: 540,
        top: 420,
        ...TRANSFORM_DEFAULTS,
        assetId: '',
        naturalWidth: 4,
        naturalHeight: 2,
        width: 480,
        height: 240,
        fit: 'contain',
        crop: { x: 0, y: 0, width: 4, height: 2 },
        legacySrc: NON_SQUARE_PNG_DATA_URL,
      },
    ]),
  },
  {
    id: 'flip-x-y',
    description: 'flip X and flip Y',
    document: document('flip-x-y', 'Flip X and Y', [
      {
        id: 'text-flip-x',
        type: 'text',
        left: 260,
        top: 280,
        ...TRANSFORM_DEFAULTS,
        flipX: true,
        flipY: false,
        text: 'Flip X',
        fontSize: 56,
        fill: '#10241f',
        boxWidth: 280,
      },
      {
        id: 'rect-flip-y',
        type: 'rect',
        left: 720,
        top: 560,
        ...TRANSFORM_DEFAULTS,
        flipX: false,
        flipY: true,
        width: 160,
        height: 100,
        fill: '#c6a15b',
        rx: 8,
        ry: 8,
      },
      {
        id: 'ellipse-flip-both',
        type: 'ellipse',
        left: 540,
        top: 780,
        ...TRANSFORM_DEFAULTS,
        flipX: true,
        flipY: true,
        rx: 90,
        ry: 50,
        fill: '#0b6e4f',
      },
    ]),
  },
  {
    id: 'group-mixed',
    description: 'group containing text/image/shape',
    document: document('group-mixed', 'Mixed group', [
      {
        id: 'group-mixed-root',
        type: 'group',
        left: 540,
        top: 500,
        ...TRANSFORM_DEFAULTS,
        children: [
          {
            id: 'group-text',
            type: 'text',
            left: -80,
            top: -90,
            ...TRANSFORM_DEFAULTS,
            text: 'Grouped',
            fontSize: 36,
            fill: '#10241f',
            boxWidth: 200,
          },
          {
            id: 'group-rect',
            type: 'rect',
            left: 40,
            top: 20,
            ...TRANSFORM_DEFAULTS,
            width: 120,
            height: 70,
            fill: '#c6a15b',
            rx: 6,
            ry: 6,
          },
          {
            id: 'group-image',
            type: 'image',
            left: -40,
            top: 70,
            ...TRANSFORM_DEFAULTS,
            assetId: '',
            naturalWidth: 4,
            naturalHeight: 2,
            width: 160,
            height: 80,
            fit: 'cover',
            crop: { x: 0, y: 0, width: 4, height: 2 },
            legacySrc: NON_SQUARE_PNG_DATA_URL,
          },
        ],
      },
    ]),
  },
  {
    id: 'nested-group',
    description: 'nested group',
    document: document('nested-group', 'Nested group', [
      {
        id: 'outer-group',
        type: 'group',
        left: 540,
        top: 540,
        ...TRANSFORM_DEFAULTS,
        angle: 8,
        scaleX: 1.05,
        scaleY: 0.95,
        children: [
          {
            id: 'outer-rect',
            type: 'rect',
            left: -60,
            top: -40,
            ...TRANSFORM_DEFAULTS,
            width: 100,
            height: 60,
            fill: '#10241f',
          },
          {
            id: 'inner-group',
            type: 'group',
            left: 50,
            top: 30,
            ...TRANSFORM_DEFAULTS,
            children: [
              {
                id: 'inner-circle',
                type: 'circle',
                left: -20,
                top: 0,
                ...TRANSFORM_DEFAULTS,
                radius: 28,
                fill: '#0b6e4f',
              },
              {
                id: 'inner-text',
                type: 'text',
                left: 20,
                top: -18,
                ...TRANSFORM_DEFAULTS,
                text: 'Nest',
                fontSize: 28,
                fill: '#c6a15b',
                boxWidth: 120,
              },
            ],
          },
        ],
      },
    ]),
  },
  {
    id: 'save-reload-roundtrip',
    description: 'save/reload round trip (combined transforms)',
    document: document('save-reload-roundtrip', 'Save reload round trip', [
      {
        id: 'rt-text',
        type: 'text',
        left: 160,
        top: 120,
        ...TRANSFORM_DEFAULTS,
        angle: 12,
        scaleX: 1.2,
        scaleY: 0.85,
        flipX: true,
        text: 'Persist me',
        fontSize: 52,
        fill: '#10241f',
        boxWidth: 360,
      },
      {
        id: 'rt-rect',
        type: 'rect',
        left: 700,
        top: 280,
        ...TRANSFORM_DEFAULTS,
        scaleX: 1.4,
        scaleY: 0.7,
        flipY: true,
        width: 180,
        height: 110,
        fill: '#c6a15b',
        rx: 10,
        ry: 10,
      },
      {
        id: 'rt-circle',
        type: 'circle',
        left: 320,
        top: 680,
        ...TRANSFORM_DEFAULTS,
        scaleX: 1.3,
        scaleY: 0.6,
        radius: 70,
        fill: '#0b6e4f',
      },
      {
        id: 'rt-image',
        type: 'image',
        left: 780,
        top: 760,
        ...TRANSFORM_DEFAULTS,
        angle: -15,
        assetId: '',
        naturalWidth: 4,
        naturalHeight: 2,
        width: 240,
        height: 120,
        fit: 'contain',
        crop: { x: 0, y: 0, width: 4, height: 2 },
        legacySrc: NON_SQUARE_PNG_DATA_URL,
      },
      {
        id: 'rt-group',
        type: 'group',
        left: 540,
        top: 500,
        ...TRANSFORM_DEFAULTS,
        children: [
          {
            id: 'rt-group-rect',
            type: 'rect',
            left: -30,
            top: 0,
            ...TRANSFORM_DEFAULTS,
            width: 80,
            height: 50,
            fill: '#10241f',
          },
          {
            id: 'rt-group-text',
            type: 'text',
            left: 40,
            top: -20,
            ...TRANSFORM_DEFAULTS,
            text: 'G',
            fontSize: 32,
            fill: '#ffffff',
            boxWidth: 60,
          },
        ],
      },
    ]),
  },
]

export function getTransformFixture(id: TransformFixtureId): TransformFixture {
  const fixture = TRANSFORM_FIXTURES.find((entry) => entry.id === id)
  if (!fixture) throw new Error(`Unknown transform fixture: ${id}`)
  return fixture
}

/** Stable JSON for baselines — sorted keys, fixed timestamps already in fixtures. */
export function serializeFixtureDocument(document: DesignDocument): string {
  return `${JSON.stringify(document, null, 2)}\n`
}

/** Geometry fingerprint used as the committed JSON baseline after round-trips. */
export function transformFingerprint(objects: DesignObject[]): unknown[] {
  return objects.map((obj) => fingerprintNode(obj))
}

function fingerprintNode(obj: DesignObject): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: obj.id,
    type: obj.type,
    left: round(obj.left),
    top: round(obj.top),
    angle: round(obj.angle),
    scaleX: round(obj.scaleX),
    scaleY: round(obj.scaleY),
    flipX: obj.flipX,
    flipY: obj.flipY,
  }

  switch (obj.type) {
    case 'text':
      return {
        ...base,
        text: obj.text,
        fontSize: round(obj.fontSize),
        boxWidth: obj.boxWidth != null ? round(obj.boxWidth) : undefined,
      }
    case 'rect':
      return {
        ...base,
        width: round(obj.width),
        height: round(obj.height),
      }
    case 'circle':
      return { ...base, radius: round(obj.radius) }
    case 'ellipse':
      return { ...base, rx: round(obj.rx), ry: round(obj.ry) }
    case 'image':
      return {
        ...base,
        naturalWidth: obj.naturalWidth,
        naturalHeight: obj.naturalHeight,
        width: round(obj.width),
        height: round(obj.height),
        fit: obj.fit,
        crop: obj.crop,
      }
    case 'group':
      return {
        ...base,
        children: obj.children.map((child) => fingerprintNode(child)),
      }
  }
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000
}
