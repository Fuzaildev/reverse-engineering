import { describe, expect, it } from 'vitest'
import { DESIGN_SCHEMA_VERSION } from './designSchema'
import { loadDesignDocument, migrateDesignDocument } from './migrations'

const legacyV1Document = {
  version: 1,
  id: 'design-1',
  name: 'Legacy',
  presetId: 'ig-post',
  width: 1080,
  height: 1080,
  background: '#ffffff',
  createdAt: 1,
  updatedAt: 2,
  objects: [
    {
      id: 'text-1',
      type: 'text',
      left: 120,
      top: 200,
      angle: 12,
      text: 'Scaled headline',
      fontSize: 64,
      fill: '#111111',
    },
    {
      id: 'rect-1',
      type: 'rect',
      left: 540,
      top: 540,
      width: 200,
      height: 100,
      fill: '#c6a15b',
    },
    {
      id: 'circle-1',
      type: 'circle',
      left: 300,
      top: 300,
      radius: 50,
      fill: '#0b6e4f',
    },
    {
      id: 'image-1',
      type: 'image',
      left: 700,
      top: 400,
      src: 'https://example.com/a.png',
      scaleX: 1.25,
      scaleY: 0.8,
    },
  ],
}

describe('migrateDesignDocument', () => {
  it('upgrades v1 documents to v2 with explicit transform fields', () => {
    const result = migrateDesignDocument(legacyV1Document, { validate: true })
    expect(result.fromVersion).toBe(1)
    expect(result.migrated).toBe(true)
    expect(result.document.version).toBe(DESIGN_SCHEMA_VERSION)
    expect(result.originalSnapshot).toBeNull()
    expect(result.validation?.ok).toBe(true)

    const text = result.document.objects.find((object) => object.id === 'text-1')!
    expect(text.scaleX).toBe(1)
    expect(text.scaleY).toBe(1)
    expect(text.flipX).toBe(false)
    expect(text.flipY).toBe(false)
    expect(text.angle).toBe(12)

    const image = result.document.objects.find((object) => object.id === 'image-1')!
    expect(image.scaleX).toBe(1.25)
    expect(image.scaleY).toBe(0.8)
    expect(image.type).toBe('image')
    if (image.type === 'image') {
      expect(image.legacySrc).toBe('https://example.com/a.png')
      expect(image.assetId).toBe('')
      expect(image.fit).toBe('contain')
      expect(image.crop.width).toBeGreaterThan(0)
      expect(image.width).toBeGreaterThan(0)
    }
  })

  it('preserves v1 baked shape sizes as base geometry with unit scale', () => {
    const result = migrateDesignDocument(legacyV1Document)
    const rect = result.document.objects.find((object) => object.id === 'rect-1')!
    expect(rect.type).toBe('rect')
    if (rect.type === 'rect') {
      expect(rect.width).toBe(200)
      expect(rect.height).toBe(100)
    }
    expect(rect.scaleX).toBe(1)
    expect(rect.scaleY).toBe(1)
  })

  it('is idempotent for already-migrated documents', () => {
    const once = migrateDesignDocument(legacyV1Document).document
    const twice = migrateDesignDocument(once)
    expect(twice.migrated).toBe(false)
    expect(twice.document).toEqual(once)
  })

  it('loadDesignDocument returns a valid current-schema document', () => {
    const document = loadDesignDocument(legacyV1Document)
    expect(document.version).toBe(DESIGN_SCHEMA_VERSION)
    expect(document.objects).toHaveLength(4)
  })

  it('keeps an original snapshot only when requested', () => {
    const withSnapshot = migrateDesignDocument(legacyV1Document, {
      preserveOriginalSnapshot: true,
      validate: false,
    })
    expect(withSnapshot.originalSnapshot).toEqual(legacyV1Document)
    expect(withSnapshot.validation).toBeNull()
  })

  it('fast-path skips remap for current-version documents', () => {
    const current = loadDesignDocument(legacyV1Document)
    const again = migrateDesignDocument(current, {
      validate: false,
      preserveOriginalSnapshot: false,
    })
    expect(again.migrated).toBe(false)
    expect(again.document).toBe(current)
  })

  it('rejects future schema versions without destroying the original record path', () => {
    expect(() =>
      migrateDesignDocument({ ...legacyV1Document, version: 99 }),
    ).toThrow(/newer than this app/)
  })

  it('migrates legacy snapshot groups into recursive children', () => {
    const legacyGroupDoc = {
      version: 2,
      id: 'g-doc',
      name: 'Grouped',
      presetId: 'ig-post',
      width: 1080,
      height: 1080,
      background: '#fff',
      createdAt: 1,
      updatedAt: 2,
      objects: [
        {
          id: 'group-1',
          type: 'group',
          left: 100,
          top: 100,
          angle: 0,
          scaleX: 1,
          scaleY: 1,
          flipX: false,
          flipY: false,
          snapshot: {
            type: 'Group',
            objects: [
              {
                type: 'rect',
                ocId: 'nested-rect',
                ocType: 'rect',
                left: 0,
                top: 0,
                width: 40,
                height: 20,
                fill: '#111',
              },
              {
                type: 'text',
                ocId: 'nested-text',
                ocType: 'text',
                left: 5,
                top: 5,
                text: 'Hi',
                fontSize: 18,
                fill: '#fff',
              },
            ],
          },
        },
      ],
    }

    const result = migrateDesignDocument(legacyGroupDoc, { validate: true })
    expect(result.document.version).toBe(DESIGN_SCHEMA_VERSION)
    const group = result.document.objects[0]
    expect(group?.type).toBe('group')
    if (group?.type !== 'group') return
    expect(group.children).toHaveLength(2)
    expect(group.children.map((child) => child.id).sort()).toEqual([
      'nested-rect',
      'nested-text',
    ])
    expect(result.validation?.ok).toBe(true)
  })
})
