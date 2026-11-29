import { describe, expect, it } from 'vitest'
import {
  DESIGN_SCHEMA_VERSION,
  TRANSFORM_DEFAULTS,
  type DesignDocument,
} from '../designSchema'
import { ensurePagedDocument } from '../designPages'
import {
  applyRowToDesign,
  autoMapColumns,
  buildBatchQaReport,
  cloneMasterDesign,
  collectBulkFieldTargets,
  generateBatchVariants,
  parseTabularText,
} from './index'

function masterDoc(): DesignDocument {
  return ensurePagedDocument({
    version: DESIGN_SCHEMA_VERSION,
    id: 'master-1',
    name: 'Campaign Master',
    presetId: 'ig-post',
    pages: [],
    activePageId: '',
    width: 1080,
    height: 1080,
    background: '#ffffff',
    createdAt: 1,
    updatedAt: 1,
    objects: [
      {
        id: 'h1',
        type: 'text',
        left: 120,
        top: 160,
        ...TRANSFORM_DEFAULTS,
        text: 'Original headline',
        fontSize: 56,
        fill: '#111',
        role: 'headline',
        name: 'headline',
      },
      {
        id: 'c1',
        type: 'text',
        left: 120,
        top: 900,
        ...TRANSFORM_DEFAULTS,
        text: 'Original CTA',
        fontSize: 22,
        fill: '#111',
        role: 'cta',
        name: 'cta',
      },
    ],
  })
}

describe('Bulk Create', () => {
  it('parses CSV with headers and rows', () => {
    const table = parseTabularText(`headline,cta\nHello,Go\nWorld,Shop`)
    expect(table.headers).toEqual(['headline', 'cta'])
    expect(table.rows).toHaveLength(2)
    expect(table.rows[0]).toEqual({ headline: 'Hello', cta: 'Go' })
  })

  it('auto-maps columns to field keys and fills without mutating master', () => {
    const master = masterDoc()
    const targets = collectBulkFieldTargets(master)
    expect(targets.map((t) => t.key)).toEqual(expect.arrayContaining(['headline', 'cta']))

    const table = parseTabularText(`headline,cta\nSpring sale,Buy now`)
    const mapping = autoMapColumns(targets, table.headers)
    expect(mapping.headline).toBe('headline')
    expect(mapping.cta).toBe('cta')

    const filled = applyRowToDesign(
      cloneMasterDesign(master, 'Variant'),
      targets,
      mapping,
      table.rows[0]!,
    )
    expect(master.objects.find((o) => o.id === 'h1')?.type).toBe('text')
    if (master.objects[0]?.type === 'text') {
      expect(master.objects[0].text).toBe('Original headline')
    }
    const headline = filled.objects.find((o) => o.type === 'text' && o.name === 'headline')
    expect(headline?.type).toBe('text')
    if (headline?.type === 'text') expect(headline.text).toBe('Spring sale')
    expect(filled.id).not.toBe(master.id)
  })

  it('generates a batch with QA report', () => {
    const master = masterDoc()
    const targets = collectBulkFieldTargets(master)
    const table = parseTabularText(
      `headline,cta\nOne,Go\nTwo,Shop\nThree,Read`,
    )
    const mapping = autoMapColumns(targets, table.headers)
    const variants = generateBatchVariants({
      master,
      rows: table.rows,
      targets,
      mapping,
      presetIds: ['ig-post'],
    })
    expect(variants).toHaveLength(3)
    const report = buildBatchQaReport(variants)
    expect(report.total).toBe(3)
    expect(report.entries.every((entry) => entry.designId)).toBe(true)
  })
})
