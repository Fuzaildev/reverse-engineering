import type { DesignDocument, DesignObject, ImageObject, TextObject } from '../designSchema'
import { flattenLeafNodes } from '../sceneGraph'
import { inferRole } from '../compositionLab'

export type BulkFieldKind = 'text' | 'image'

export interface BulkFieldTarget {
  /** Stable key used for mapping (layer name, else role, else id). */
  key: string
  kind: BulkFieldKind
  nodeId: string
  role: string
  label: string
  sample: string
}

export type BulkColumnMapping = Record<string, string | null>

function fieldKeyFor(obj: DesignObject, role: string): string {
  const named = obj.name?.trim()
  if (named) return named
  if (role && role !== 'auto') return role
  return obj.id
}

export function collectBulkFieldTargets(doc: DesignDocument): BulkFieldTarget[] {
  const leaves = flattenLeafNodes(doc.objects)
  const targets: BulkFieldTarget[] = []
  const used = new Set<string>()

  for (const obj of leaves) {
    if (obj.type === 'text') {
      const role = inferRole(obj, leaves, doc.width, doc.height)
      let key = fieldKeyFor(obj, role)
      let n = 2
      while (used.has(key.toLowerCase())) {
        key = `${fieldKeyFor(obj, role)}_${n}`
        n += 1
      }
      used.add(key.toLowerCase())
      targets.push({
        key,
        kind: 'text',
        nodeId: obj.id,
        role,
        label: obj.name?.trim() || role || 'Text',
        sample: obj.text.slice(0, 48),
      })
    } else if (obj.type === 'image') {
      const role = inferRole(obj, leaves, doc.width, doc.height)
      let key = fieldKeyFor(obj, role || 'media')
      let n = 2
      while (used.has(key.toLowerCase())) {
        key = `${key}_${n}`
        n += 1
      }
      used.add(key.toLowerCase())
      const image = obj as ImageObject
      targets.push({
        key,
        kind: 'image',
        nodeId: obj.id,
        role,
        label: obj.name?.trim() || 'Image',
        sample: image.assetId || image.legacySrc || '(image)',
      })
    }
  }

  return targets
}

function normalizeHeader(value: string) {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_')
}

/** Auto-map document field keys to CSV headers when names roughly match. */
export function autoMapColumns(
  targets: BulkFieldTarget[],
  headers: string[],
): BulkColumnMapping {
  const mapping: BulkColumnMapping = {}
  const unused = new Set(headers)

  for (const target of targets) {
    const want = normalizeHeader(target.key)
    let match: string | null = null
    for (const header of unused) {
      const got = normalizeHeader(header)
      if (
        got === want ||
        got === normalizeHeader(target.label) ||
        got === normalizeHeader(target.role) ||
        got.includes(want) ||
        want.includes(got)
      ) {
        match = header
        break
      }
    }
    if (match) unused.delete(match)
    mapping[target.key] = match
  }

  return mapping
}

export function mappingCoverage(
  targets: BulkFieldTarget[],
  mapping: BulkColumnMapping,
): { mapped: number; total: number; unmappedKeys: string[] } {
  const unmappedKeys = targets
    .filter((target) => !mapping[target.key])
    .map((target) => target.key)
  return {
    mapped: targets.length - unmappedKeys.length,
    total: targets.length,
    unmappedKeys,
  }
}

export type { TextObject }
