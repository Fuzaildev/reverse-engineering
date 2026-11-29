import type { DesignDocument, DesignObject, DesignPage } from '../designSchema'
import { DESIGN_SCHEMA_VERSION } from '../designSchema'
import { extractDNA, reflowDNA } from '../compositionLab'
import { ensurePagedDocument, mirrorsFromPage } from '../designPages'
import { cloneNodesWithFreshIds, mapNodes } from '../sceneGraph'
import type { PresetId } from '../presets'
import type { BulkColumnMapping, BulkFieldTarget } from './fieldMapping'

function clonePage(page: DesignPage): DesignPage {
  return {
    ...page,
    id: crypto.randomUUID(),
    objects: cloneNodesWithFreshIds(page.objects),
  }
}

/** Deep-clone a master design into a new document id without mutating the original. */
export function cloneMasterDesign(
  master: DesignDocument,
  name: string,
): DesignDocument {
  const paged = ensurePagedDocument(master)
  const activeIndex = Math.max(
    0,
    paged.pages.findIndex((page) => page.id === paged.activePageId),
  )
  const pages = paged.pages.map(clonePage)
  const active = pages[activeIndex] ?? pages[0]!
  const now = Date.now()
  return {
    ...paged,
    version: DESIGN_SCHEMA_VERSION,
    id: crypto.randomUUID(),
    name,
    pages,
    ...mirrorsFromPage(active),
    createdAt: now,
    updatedAt: now,
  }
}

function applyValueToNode(
  obj: DesignObject,
  target: BulkFieldTarget,
  value: string,
): DesignObject {
  if (!value) return obj
  if (target.kind === 'text' && obj.type === 'text') {
    return { ...obj, text: value }
  }
  if (target.kind === 'image' && obj.type === 'image') {
    return {
      ...obj,
      assetId: '',
      legacySrc: value,
    }
  }
  return obj
}

function matchTarget(
  obj: DesignObject,
  targets: BulkFieldTarget[],
): BulkFieldTarget | undefined {
  const named = obj.name?.trim()
  if (named) {
    const byName = targets.find((item) => item.key === named || item.label === named)
    if (byName) return byName
  }
  const kind: BulkFieldTarget['kind'] = obj.type === 'image' ? 'image' : 'text'
  if (obj.type !== 'text' && obj.type !== 'image') return undefined
  return targets.find(
    (item) =>
      item.kind === kind &&
      item.role !== 'auto' &&
      (item.role === obj.role || item.key === obj.role),
  )
}

/** Fill mapped fields on every page of a cloned design from one data row. */
export function applyRowToDesign(
  doc: DesignDocument,
  targets: BulkFieldTarget[],
  mapping: BulkColumnMapping,
  row: Record<string, string>,
): DesignDocument {
  const pages = doc.pages.map((page) => {
    const objects = mapNodes(page.objects, (obj) => {
      const target = matchTarget(obj, targets)
      if (!target) return obj
      const column = mapping[target.key]
      if (!column) return obj
      return applyValueToNode(obj, target, (row[column] ?? '').trim())
    })
    return { ...page, objects }
  })

  const active = pages.find((page) => page.id === doc.activePageId) ?? pages[0]!
  return {
    ...doc,
    pages,
    ...mirrorsFromPage(active),
    updatedAt: Date.now(),
  }
}

export interface GenerateRowOptions {
  master: DesignDocument
  row: Record<string, string>
  rowIndex: number
  targets: BulkFieldTarget[]
  mapping: BulkColumnMapping
  /** Extra presets to reflow into (always includes master preset once). */
  presetIds: PresetId[]
  namePrefix?: string
}

export interface GeneratedVariant {
  rowIndex: number
  presetId: PresetId
  document: DesignDocument
  warnings: string[]
}

/**
 * Fill one row into clones of the master, optionally reflowing into extra presets via DNA.
 * Master document is never mutated.
 */
export function generateVariantsForRow(options: GenerateRowOptions): GeneratedVariant[] {
  const {
    master,
    row,
    rowIndex,
    targets,
    mapping,
    presetIds,
    namePrefix = master.name,
  } = options

  const filled = applyRowToDesign(
    cloneMasterDesign(master, `${namePrefix} · row ${rowIndex + 1}`),
    targets,
    mapping,
    row,
  )

  const uniquePresets = [...new Set(presetIds.length ? presetIds : [master.presetId])]
  const results: GeneratedVariant[] = []

  for (const presetId of uniquePresets) {
    if (presetId === filled.presetId) {
      results.push({
        rowIndex,
        presetId,
        document: {
          ...filled,
          id: crypto.randomUUID(),
          name: `${namePrefix} · r${rowIndex + 1} · ${presetId}`,
        },
        warnings: [],
      })
      continue
    }

    const dna = extractDNA(filled)
    const reflowed = reflowDNA(
      dna,
      presetId,
      `${namePrefix} · r${rowIndex + 1} · ${presetId}`,
    )
    results.push({
      rowIndex,
      presetId,
      document: reflowed.document,
      warnings: reflowed.warnings.map((item) => item.message),
    })
  }

  return results
}

export function generateBatchVariants(options: {
  master: DesignDocument
  rows: Record<string, string>[]
  targets: BulkFieldTarget[]
  mapping: BulkColumnMapping
  presetIds: PresetId[]
  /** When set, only these row indices are generated. */
  rowIndexes?: number[]
  namePrefix?: string
}): GeneratedVariant[] {
  const indexes =
    options.rowIndexes ?? options.rows.map((_, index) => index)
  const out: GeneratedVariant[] = []
  for (const rowIndex of indexes) {
    const row = options.rows[rowIndex]
    if (!row) continue
    out.push(
      ...generateVariantsForRow({
        master: options.master,
        row,
        rowIndex,
        targets: options.targets,
        mapping: options.mapping,
        presetIds: options.presetIds,
        namePrefix: options.namePrefix,
      }),
    )
  }
  return out
}
