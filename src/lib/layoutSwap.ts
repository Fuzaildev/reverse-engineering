import type { DesignDocument, DesignObject, TextObject } from './designSchema'
import { DESIGN_SCHEMA_VERSION, TRANSFORM_DEFAULTS } from './designSchema'
import { inferRole } from './compositionLab'
import { flattenLeafNodes, mapNodes } from './sceneGraph'
import { TEMPLATES } from '../templates'

export type LayoutMatchMethod = 'fieldKey' | 'role' | 'order' | 'manual' | 'unmatched'
export type UnmatchedCopyPolicy = 'omit' | 'keepAsExtra'

export interface TextSlotRef {
  id: string
  text: string
  role: string
  /** Stable semantic key from layer name when set. */
  fieldKey: string | null
  preview: string
}

export interface LayoutSwapMapping {
  sourceId: string | null
  destId: string | null
  method: LayoutMatchMethod
}

export interface LayoutSwapPlan {
  templateId: string
  templateName: string
  sourceWidth: number
  sourceHeight: number
  destWidth: number
  destHeight: number
  sourceTexts: TextSlotRef[]
  destTexts: TextSlotRef[]
  mappings: LayoutSwapMapping[]
  unmatchedSourceIds: string[]
  unmatchedDestIds: string[]
}

export interface LayoutSwapReport {
  mapped: number
  unmatchedOmitted: number
  unmatchedKept: number
  emptyDestinations: number
  beforeCopy: string[]
  afterCopy: string[]
}

export interface ApplyLayoutSwapOptions {
  unmatchedPolicy: UnmatchedCopyPolicy
  /** Required when policy is omit and unmatched sources exist. */
  confirmOmitUnmatched?: boolean
  /** dest template id → source id overrides. */
  manualOverrides?: Record<string, string | null>
  /** Save as a new design id/name instead of overwriting the open doc id. */
  asNewVariant?: boolean
}

export type ApplyLayoutSwapResult =
  | { ok: true; document: DesignDocument; report: LayoutSwapReport; plan: LayoutSwapPlan }
  | { ok: false; error: 'needs_confirm_omit'; unmatchedCount: number; plan: LayoutSwapPlan }
  | { ok: false; error: 'template_missing' }

function previewText(text: string) {
  const trimmed = text.replace(/\s+/g, ' ').trim()
  if (!trimmed) return '(empty)'
  return trimmed.length > 48 ? `${trimmed.slice(0, 48)}…` : trimmed
}

export function collectTextSlots(doc: DesignDocument): TextSlotRef[] {
  const leaves = flattenLeafNodes(doc.objects)
  return leaves
    .filter((obj): obj is TextObject => obj.type === 'text')
    .map((obj) => {
      const fieldKey = obj.name?.trim() ? obj.name.trim() : null
      return {
        id: obj.id,
        text: obj.text,
        role: inferRole(obj, leaves, doc.width, doc.height),
        fieldKey,
        preview: previewText(obj.text),
      }
    })
}

function buildMappings(
  sources: TextSlotRef[],
  dests: TextSlotRef[],
  manualOverrides: Record<string, string | null> = {},
): LayoutSwapMapping[] {
  const usedSources = new Set<string>()
  const mappings: LayoutSwapMapping[] = []
  const mappedDests = new Set<string>()

  for (const dest of dests) {
    if (!(dest.id in manualOverrides)) continue
    const sourceId = manualOverrides[dest.id] ?? null
    mappedDests.add(dest.id)
    if (sourceId) usedSources.add(sourceId)
    mappings.push({
      sourceId,
      destId: dest.id,
      method: 'manual',
    })
  }

  for (const dest of dests) {
    if (mappedDests.has(dest.id) || !dest.fieldKey) continue
    const source = sources.find(
      (item) => item.fieldKey === dest.fieldKey && !usedSources.has(item.id),
    )
    if (!source) continue
    usedSources.add(source.id)
    mappedDests.add(dest.id)
    mappings.push({ sourceId: source.id, destId: dest.id, method: 'fieldKey' })
  }

  for (const dest of dests) {
    if (mappedDests.has(dest.id)) continue
    const source = sources.find(
      (item) => item.role === dest.role && !usedSources.has(item.id),
    )
    if (!source) continue
    usedSources.add(source.id)
    mappedDests.add(dest.id)
    mappings.push({ sourceId: source.id, destId: dest.id, method: 'role' })
  }

  const remainingDests = dests.filter((dest) => !mappedDests.has(dest.id))
  const remainingSources = sources.filter((source) => !usedSources.has(source.id))
  remainingDests.forEach((dest, index) => {
    const source = remainingSources[index]
    if (source) {
      usedSources.add(source.id)
      mappedDests.add(dest.id)
      mappings.push({ sourceId: source.id, destId: dest.id, method: 'order' })
    } else {
      mappedDests.add(dest.id)
      mappings.push({ sourceId: null, destId: dest.id, method: 'unmatched' })
    }
  })

  for (const source of sources) {
    if (usedSources.has(source.id)) continue
    mappings.push({ sourceId: source.id, destId: null, method: 'unmatched' })
  }

  return mappings
}

export function buildLayoutSwapPlan(
  current: DesignDocument,
  templateId: string,
  manualOverrides: Record<string, string | null> = {},
): LayoutSwapPlan | null {
  const template = TEMPLATES.find((item) => item.id === templateId)
  if (!template) return null

  const sourceTexts = collectTextSlots(current)
  const destDoc: DesignDocument = {
    ...template.document,
    id: template.id,
    name: template.name,
    createdAt: 0,
    updatedAt: 0,
    version: DESIGN_SCHEMA_VERSION,
  }
  const destTexts = collectTextSlots(destDoc)
  const mappings = buildMappings(sourceTexts, destTexts, manualOverrides)

  return {
    templateId: template.id,
    templateName: template.name,
    sourceWidth: current.width,
    sourceHeight: current.height,
    destWidth: template.document.width,
    destHeight: template.document.height,
    sourceTexts,
    destTexts,
    mappings,
    unmatchedSourceIds: mappings
      .filter((item) => item.sourceId && !item.destId)
      .map((item) => item.sourceId!),
    unmatchedDestIds: mappings
      .filter((item) => item.destId && !item.sourceId)
      .map((item) => item.destId!),
  }
}

function cloneGraphWithIdMap(nodes: DesignObject[]): {
  nodes: DesignObject[]
  idMap: Map<string, string>
} {
  const idMap = new Map<string, string>()
  const clone = (node: DesignObject): DesignObject => {
    const nextId = crypto.randomUUID()
    idMap.set(node.id, nextId)
    if (node.type === 'group') {
      return { ...node, id: nextId, children: node.children.map(clone) }
    }
    return { ...node, id: nextId }
  }
  return { nodes: nodes.map(clone), idMap }
}

function findTextObject(doc: DesignDocument, id: string): TextObject | null {
  const found = flattenLeafNodes(doc.objects).find((obj) => obj.id === id)
  return found?.type === 'text' ? found : null
}

/**
 * Apply a reviewed layout-swap plan.
 * Source document is not mutated; returns a new document (same id unless asNewVariant).
 */
export function applyLayoutSwap(
  current: DesignDocument,
  plan: LayoutSwapPlan,
  options: ApplyLayoutSwapOptions,
): ApplyLayoutSwapResult {
  const template = TEMPLATES.find((item) => item.id === plan.templateId)
  if (!template) return { ok: false, error: 'template_missing' }

  const effectivePlan =
    options.manualOverrides && Object.keys(options.manualOverrides).length > 0
      ? buildLayoutSwapPlan(current, plan.templateId, options.manualOverrides) ?? plan
      : plan

  const unmatchedSources = effectivePlan.mappings.filter(
    (item) => item.sourceId && !item.destId,
  )
  if (
    unmatchedSources.length > 0 &&
    options.unmatchedPolicy === 'omit' &&
    !options.confirmOmitUnmatched
  ) {
    return {
      ok: false,
      error: 'needs_confirm_omit',
      unmatchedCount: unmatchedSources.length,
      plan: effectivePlan,
    }
  }

  const { nodes: clonedObjects, idMap } = cloneGraphWithIdMap(template.document.objects)
  const sourceById = new Map(effectivePlan.sourceTexts.map((item) => [item.id, item]))

  let objects = mapNodes(clonedObjects, (obj) => {
    if (obj.type !== 'text') return obj
    // Find original template id for this cloned node.
    let templateId: string | null = null
    for (const [fromId, toId] of idMap) {
      if (toId === obj.id) {
        templateId = fromId
        break
      }
    }
    if (!templateId) return obj
    const mapping = effectivePlan.mappings.find((item) => item.destId === templateId)
    if (!mapping?.sourceId) return obj
    const source = sourceById.get(mapping.sourceId)
    if (!source) return obj
    return { ...obj, text: source.text } satisfies TextObject
  })

  let unmatchedKept = 0
  let unmatchedOmitted = unmatchedSources.length
  if (options.unmatchedPolicy === 'keepAsExtra') {
    unmatchedOmitted = 0
    const extras: DesignObject[] = []
    unmatchedSources.forEach((mapping, index) => {
      const source = mapping.sourceId ? findTextObject(current, mapping.sourceId) : null
      if (!source) return
      unmatchedKept += 1
      extras.push({
        ...source,
        id: crypto.randomUUID(),
        left: template.document.width * 0.5,
        top: template.document.height - 48 - index * 36,
        ...TRANSFORM_DEFAULTS,
        angle: 0,
        scaleX: 1,
        scaleY: 1,
        flipX: false,
        flipY: false,
        fontSize: Math.min(source.fontSize, 28),
        name: source.name || `kept-${index + 1}`,
      })
    })
    objects = [...objects, ...extras]
  }

  const mapped = effectivePlan.mappings.filter((item) => item.sourceId && item.destId).length
  const emptyDestinations = effectivePlan.mappings.filter(
    (item) => item.destId && !item.sourceId,
  ).length

  const now = Date.now()
  const pageId = crypto.randomUUID()
  const document: DesignDocument = {
    version: DESIGN_SCHEMA_VERSION,
    id: options.asNewVariant ? crypto.randomUUID() : current.id,
    name: options.asNewVariant
      ? `${current.name} · ${template.name}`
      : current.name,
    presetId: template.document.presetId,
    pages: [
      {
        id: pageId,
        name: 'Page 1',
        width: template.document.width,
        height: template.document.height,
        background: template.document.background,
        objects,
      },
    ],
    activePageId: pageId,
    width: template.document.width,
    height: template.document.height,
    background: template.document.background,
    objects,
    createdAt: options.asNewVariant ? now : current.createdAt,
    updatedAt: now,
  }

  const afterSlots = collectTextSlots(document)
  return {
    ok: true,
    document,
    plan: effectivePlan,
    report: {
      mapped,
      unmatchedOmitted,
      unmatchedKept,
      emptyDestinations,
      beforeCopy: effectivePlan.sourceTexts.map((item) => item.preview),
      afterCopy: afterSlots.map((item) => item.preview),
    },
  }
}

/** Back-compat helper used by older call sites — builds a plan and applies with omit+confirm. */
export function swapLayoutKeepCopy(
  current: DesignDocument,
  templateId: string,
): DesignDocument | null {
  const plan = buildLayoutSwapPlan(current, templateId)
  if (!plan) return null
  const result = applyLayoutSwap(current, plan, {
    unmatchedPolicy: plan.unmatchedSourceIds.length ? 'keepAsExtra' : 'omit',
    confirmOmitUnmatched: true,
    asNewVariant: false,
  })
  return result.ok ? result.document : null
}
