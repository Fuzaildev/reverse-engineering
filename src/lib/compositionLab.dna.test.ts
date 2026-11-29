import { describe, expect, it } from 'vitest'
import {
  DESIGN_SCHEMA_VERSION,
  TRANSFORM_DEFAULTS,
  type DesignDocument,
  type ImageObject,
  type TextObject,
} from './designSchema'
import { ensurePagedDocument } from './designPages'
import { buildReflowPack, extractDNA, normalizeDNA, reflowDNA } from './compositionLab'

function sampleDoc(): DesignDocument {
  const headline: TextObject = {
    id: 'h1',
    type: 'text',
    left: 120,
    top: 160,
    ...TRANSFORM_DEFAULTS,
    text: 'Long enough headline to stress reflow',
    fontSize: 64,
    fill: '#111',
    role: 'headline',
  }
  const image: ImageObject = {
    id: 'm1',
    type: 'image',
    left: 700,
    top: 500,
    ...TRANSFORM_DEFAULTS,
    assetId: 'asset-1',
    naturalWidth: 600,
    naturalHeight: 1200,
    width: 240,
    height: 480,
    fit: 'contain',
    crop: { x: 0, y: 0, width: 600, height: 1200 },
    role: 'media',
  }
  const now = Date.now()
  return ensurePagedDocument({
    version: DESIGN_SCHEMA_VERSION,
    id: 'doc-1',
    name: 'DNA Fixture',
    presetId: 'ig-post',
    pages: [],
    activePageId: '',
    width: 1080,
    height: 1080,
    background: '#ffffff',
    objects: [headline, image],
    createdAt: now,
    updatedAt: now,
  })
}

describe('Composition DNA v2', () => {
  it('extracts structure, content, and relationships separately', () => {
    const dna = extractDNA(sampleDoc())
    expect(dna.version).toBe(2)
    expect(dna.composition).toHaveLength(2)
    expect(Object.keys(dna.content).length).toBe(2)
    expect(dna.relationships.length).toBeGreaterThan(0)
    expect(dna.composition[0]?.contentRef.startsWith('content:')).toBe(true)
  })

  it('reflows into a story size without stretching portrait media into a square', () => {
    const dna = extractDNA(sampleDoc())
    const result = reflowDNA(dna, 'ig-story')
    const image = result.document.objects.find((obj) => obj.type === 'image')
    expect(image?.type).toBe('image')
    if (image?.type !== 'image') return
    expect(image.width / image.height).toBeCloseTo(0.5, 2)
    expect(image.fit).toBe('contain')
    expect(result.document.id).not.toBe('doc-1')
    expect(result.diff.length).toBeGreaterThan(0)
  })

  it('builds a reflow pack with per-variant warnings and never returns the source id', () => {
    const pack = buildReflowPack(sampleDoc())
    expect(pack.results.length).toBe(pack.variants.length)
    expect(pack.variants.every((variant) => variant.id !== 'doc-1')).toBe(true)
    expect(pack.dna.version).toBe(2)
  })

  it('normalizes legacy v1 clipboard DNA into v2', () => {
    const modern = extractDNA(sampleDoc())
    const legacy = {
      ...modern,
      version: 1 as const,
      composition: undefined,
      content: undefined,
      relationships: undefined,
    }
    const normalized = normalizeDNA(legacy as never)
    expect(normalized.version).toBe(2)
    expect(normalized.composition.length).toBe(modern.genes.length)
  })
})
