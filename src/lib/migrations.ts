import {
  DESIGN_SCHEMA_VERSION,
  TRANSFORM_DEFAULTS,
  fullImageCrop,
  isImageFit,
  type DesignDocument,
  type DesignObject,
  type DesignPage,
  type ImageCrop,
  type ImageFit,
} from './designSchema'
import { wrapSurfaceAsPages } from './designPages'
import { validateDesignDocument, type ValidationResult } from './validateDesign'

/** Untyped design payload as stored in IndexedDB or imported JSON. */
export type StoredDesignRecord = Record<string, unknown>

export interface MigrationOptions {
  /** Deep-clone the pre-migration payload (expensive; use on editor open only). */
  preserveOriginalSnapshot?: boolean
  /** Full structural validation (skip on hub listing for scale). */
  validate?: boolean
}

export interface MigrationResult {
  document: DesignDocument
  fromVersion: number
  migrated: boolean
  /** Present only when preserveOriginalSnapshot was requested. */
  originalSnapshot: StoredDesignRecord | null
  validation: ValidationResult | null
}

function toFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function toBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function hasCompleteTransform(raw: Record<string, unknown>): boolean {
  return (
    typeof raw.scaleX === 'number' &&
    typeof raw.scaleY === 'number' &&
    typeof raw.flipX === 'boolean' &&
    typeof raw.flipY === 'boolean' &&
    typeof raw.angle === 'number'
  )
}

/**
 * Convert a Fabric `toObject()` child payload into a DesignObject.
 * Used only when migrating legacy group snapshots (pre-v3).
 */
function migrateFabricSerializedChild(raw: Record<string, unknown>): DesignObject {
  const fabricType = String(raw.ocType ?? raw.type ?? 'rect').toLowerCase()
  const normalizedType =
    fabricType === 'i-text' || fabricType === 'textbox' || fabricType === 'text'
      ? 'text'
      : fabricType === 'group'
        ? 'group'
        : fabricType === 'image' || fabricType === 'imageimpl'
          ? 'image'
          : fabricType === 'circle'
            ? 'circle'
            : fabricType === 'ellipse'
              ? 'ellipse'
              : 'rect'

  return migrateDesignObjectToCurrent({
    ...raw,
    type: normalizedType,
    id: typeof raw.ocId === 'string' ? raw.ocId : raw.id,
    role: raw.ocRole ?? raw.role,
    name: raw.ocName ?? raw.name,
    locked: raw.ocLocked ?? raw.locked,
  })
}

function migrateLegacyGroupChildren(raw: Record<string, unknown>): DesignObject[] {
  if (Array.isArray(raw.children)) {
    return raw.children.map((child) => {
      if (!child || typeof child !== 'object') {
        return migrateDesignObjectToCurrent({
          type: 'rect',
          left: 0,
          top: 0,
          width: 10,
          height: 10,
          fill: '#ccc',
        })
      }
      return migrateDesignObjectToCurrent(child as Record<string, unknown>)
    })
  }

  const snapshot =
    raw.snapshot && typeof raw.snapshot === 'object'
      ? (raw.snapshot as Record<string, unknown>)
      : null
  const fabricObjects = Array.isArray(snapshot?.objects) ? snapshot.objects : []
  return fabricObjects
    .filter((child): child is Record<string, unknown> => Boolean(child) && typeof child === 'object')
    .map((child) => migrateFabricSerializedChild(child))
}

function migrateDesignObjectToCurrent(raw: Record<string, unknown>): DesignObject {
  const type = String(raw.type ?? 'rect')
  const base = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : crypto.randomUUID(),
    left: toFiniteNumber(raw.left, 0),
    top: toFiniteNumber(raw.top, 0),
    angle: toFiniteNumber(raw.angle, TRANSFORM_DEFAULTS.angle),
    scaleX: toFiniteNumber(raw.scaleX, TRANSFORM_DEFAULTS.scaleX),
    scaleY: toFiniteNumber(raw.scaleY, TRANSFORM_DEFAULTS.scaleY),
    flipX: toBoolean(raw.flipX, TRANSFORM_DEFAULTS.flipX),
    flipY: toBoolean(raw.flipY, TRANSFORM_DEFAULTS.flipY),
    opacity: typeof raw.opacity === 'number' ? raw.opacity : undefined,
    locked: typeof raw.locked === 'boolean' ? raw.locked : undefined,
    visible: typeof raw.visible === 'boolean' ? raw.visible : undefined,
    name: typeof raw.name === 'string' ? raw.name : undefined,
    role: raw.role as DesignObject['role'],
    shadow: (raw.shadow as DesignObject['shadow']) ?? undefined,
    blendMode: raw.blendMode as DesignObject['blendMode'],
    stroke: typeof raw.stroke === 'string' ? raw.stroke : undefined,
    strokeWidth: typeof raw.strokeWidth === 'number' ? raw.strokeWidth : undefined,
  }

  switch (type) {
    case 'text':
      return {
        ...base,
        type: 'text',
        text: typeof raw.text === 'string' ? raw.text : '',
        fontSize: toFiniteNumber(raw.fontSize, 32),
        fontFamily: typeof raw.fontFamily === 'string' ? raw.fontFamily : undefined,
        fontWeight: raw.fontWeight as string | number | undefined,
        fontStyle:
          raw.fontStyle === 'italic' || raw.fontStyle === 'oblique' ? 'italic' : 'normal',
        underline: raw.underline === true,
        boxWidth:
          typeof raw.boxWidth === 'number' && raw.boxWidth > 0
            ? raw.boxWidth
            : undefined,
        lineHeight:
          typeof raw.lineHeight === 'number' && raw.lineHeight > 0
            ? raw.lineHeight
            : undefined,
        charSpacing:
          typeof raw.charSpacing === 'number' && Number.isFinite(raw.charSpacing)
            ? raw.charSpacing
            : undefined,
        fill: typeof raw.fill === 'string' ? raw.fill : '#000000',
        textAlign: raw.textAlign as 'left' | 'center' | 'right' | undefined,
      }
    case 'circle':
      return {
        ...base,
        type: 'circle',
        radius: Math.max(0.5, toFiniteNumber(raw.radius, 40)),
        fill: typeof raw.fill === 'string' ? raw.fill : '#cccccc',
      }
    case 'ellipse':
      return {
        ...base,
        type: 'ellipse',
        rx: Math.max(0.5, toFiniteNumber(raw.rx, 40)),
        ry: Math.max(0.5, toFiniteNumber(raw.ry, 40)),
        fill: typeof raw.fill === 'string' ? raw.fill : '#cccccc',
      }
    case 'image': {
      const naturalWidth = Math.max(
        1,
        toFiniteNumber(
          raw.naturalWidth,
          toFiniteNumber(raw.width, 240),
        ),
      )
      const naturalHeight = Math.max(
        1,
        toFiniteNumber(
          raw.naturalHeight,
          toFiniteNumber(raw.height, 240),
        ),
      )
      const crop = migrateImageCrop(raw.crop, naturalWidth, naturalHeight)
      const assetId = typeof raw.assetId === 'string' ? raw.assetId : ''
      const legacySrc =
        typeof raw.legacySrc === 'string' && raw.legacySrc
          ? raw.legacySrc
          : typeof raw.src === 'string' && raw.src
            ? raw.src
            : undefined
      const fit: ImageFit = isImageFit(raw.fit) ? raw.fit : 'contain'
      return {
        ...base,
        type: 'image',
        assetId,
        naturalWidth,
        naturalHeight,
        width: Math.max(1, toFiniteNumber(raw.width, crop.width)),
        height: Math.max(1, toFiniteNumber(raw.height, crop.height)),
        fit,
        crop,
        ...(legacySrc ? { legacySrc } : {}),
      }
    }
    case 'group':
      return {
        ...base,
        type: 'group',
        children: migrateLegacyGroupChildren(raw),
      }
    case 'rect':
    default:
      return {
        ...base,
        type: 'rect',
        width: Math.max(0.5, toFiniteNumber(raw.width, 100)),
        height: Math.max(0.5, toFiniteNumber(raw.height, 100)),
        fill: typeof raw.fill === 'string' ? raw.fill : '#cccccc',
        rx: typeof raw.rx === 'number' ? raw.rx : undefined,
        ry: typeof raw.ry === 'number' ? raw.ry : undefined,
      }
  }
}

function readSchemaVersion(record: StoredDesignRecord): number {
  const version = record.version
  return typeof version === 'number' && Number.isFinite(version) ? version : 1
}

function isCurrentDesignDocument(value: unknown): value is DesignDocument {
  if (!value || typeof value !== 'object') return false
  const document = value as DesignDocument
  return (
    document.version === DESIGN_SCHEMA_VERSION &&
    typeof document.id === 'string' &&
    typeof document.width === 'number' &&
    typeof document.height === 'number' &&
    typeof document.activePageId === 'string' &&
    Array.isArray(document.pages) &&
    document.pages.length > 0 &&
    Array.isArray(document.objects)
  )
}

function migrateStoredPage(
  raw: Record<string, unknown>,
  fallbackWidth: number,
  fallbackHeight: number,
  fallbackBackground: string,
  fallbackName: string,
): DesignPage {
  const objectsRaw = Array.isArray(raw.objects) ? raw.objects : []
  const objects = objectsRaw.map((item) => {
    if (!item || typeof item !== 'object') {
      return migrateDesignObjectToCurrent({
        type: 'rect',
        left: 0,
        top: 0,
        width: 10,
        height: 10,
        fill: '#ccc',
      })
    }
    return migrateDesignObjectToCurrent(item as Record<string, unknown>)
  })
  return {
    id:
      typeof raw.id === 'string' && raw.id ? raw.id : crypto.randomUUID(),
    name: typeof raw.name === 'string' && raw.name ? raw.name : fallbackName,
    width: toFiniteNumber(raw.width, fallbackWidth),
    height: toFiniteNumber(raw.height, fallbackHeight),
    background:
      typeof raw.background === 'string' ? raw.background : fallbackBackground,
    objects,
  }
}

function migrateImageCrop(
  rawCrop: unknown,
  naturalWidth: number,
  naturalHeight: number,
): ImageCrop {
  if (!rawCrop || typeof rawCrop !== 'object') {
    return fullImageCrop(naturalWidth, naturalHeight)
  }
  const crop = rawCrop as Record<string, unknown>
  const x = toFiniteNumber(crop.x, 0)
  const y = toFiniteNumber(crop.y, 0)
  const width = Math.max(1, toFiniteNumber(crop.width, naturalWidth))
  const height = Math.max(1, toFiniteNumber(crop.height, naturalHeight))
  return {
    x: Math.min(Math.max(0, x), Math.max(0, naturalWidth - 1)),
    y: Math.min(Math.max(0, y), Math.max(0, naturalHeight - 1)),
    width: Math.min(width, naturalWidth),
    height: Math.min(height, naturalHeight),
  }
}

function isCurrentImageObject(object: DesignObject): boolean {
  if (object.type !== 'image') return true
  return (
    typeof object.assetId === 'string' &&
    typeof object.naturalWidth === 'number' &&
    typeof object.naturalHeight === 'number' &&
    typeof object.width === 'number' &&
    typeof object.height === 'number' &&
    isImageFit(object.fit) &&
    object.crop != null &&
    typeof object.crop.width === 'number' &&
    typeof object.crop.height === 'number' &&
    !('src' in object && typeof (object as { src?: unknown }).src === 'string')
  )
}

/** Ensure a node matches the current schema without remapping valid objects. */
function ensureObjectMatchesCurrentSchema(object: DesignObject): DesignObject {
  if (object.type === 'group') {
    if (!Array.isArray(object.children)) {
      return migrateDesignObjectToCurrent(object as unknown as Record<string, unknown>)
    }
    let childrenChanged = false
    const children = object.children.map((child) => {
      const nextChild = ensureObjectMatchesCurrentSchema(child)
      if (nextChild !== child) childrenChanged = true
      return nextChild
    })
    if (!hasCompleteTransform(object as unknown as Record<string, unknown>)) {
      return { ...object, ...TRANSFORM_DEFAULTS, angle: object.angle ?? 0, children }
    }
    return childrenChanged ? { ...object, children } : object
  }
  if (object.type === 'image' && !isCurrentImageObject(object)) {
    return migrateDesignObjectToCurrent(object as unknown as Record<string, unknown>)
  }
  if (hasCompleteTransform(object as unknown as Record<string, unknown>)) {
    return object
  }
  return migrateDesignObjectToCurrent(object as unknown as Record<string, unknown>)
}

/**
 * Migrate any stored design into the current schema version.
 * Opt into snapshot/validation only when needed — hub lists must stay light.
 */
export function migrateDesignDocument(
  input: unknown,
  options: MigrationOptions = {},
): MigrationResult {
  const preserveOriginalSnapshot = options.preserveOriginalSnapshot === true
  const shouldValidate = options.validate !== false

  if (!input || typeof input !== 'object') {
    throw new Error('Design record is missing or not an object')
  }

  const storedRecord = input as StoredDesignRecord
  const fromVersion = readSchemaVersion(storedRecord)
  const originalSnapshot = preserveOriginalSnapshot
    ? (structuredClone(input) as StoredDesignRecord)
    : null

  if (fromVersion > DESIGN_SCHEMA_VERSION) {
    throw new Error(
      `Design schema version ${fromVersion} is newer than this app (supports ≤ ${DESIGN_SCHEMA_VERSION}). Export the original JSON before upgrading.`,
    )
  }

  // Hot path: current-version docs skip remapping unless nodes need a patch.
  if (fromVersion === DESIGN_SCHEMA_VERSION && isCurrentDesignDocument(input)) {
    let changed = false
    const pages = input.pages.map((page) => {
      let pageChanged = false
      const objects = page.objects.map((object) => {
        const next = ensureObjectMatchesCurrentSchema(object)
        if (next !== object) pageChanged = true
        return next
      })
      if (pageChanged) changed = true
      return pageChanged ? { ...page, objects } : page
    })
    const active = pages.find((page) => page.id === input.activePageId) ?? pages[0]!
    const document = changed
      ? {
          ...input,
          pages,
          activePageId: active.id,
          width: active.width,
          height: active.height,
          background: active.background,
          objects: active.objects,
        }
      : input
    const validation = shouldValidate ? validateDesignDocument(document) : null
    return {
      document,
      fromVersion,
      migrated: false,
      originalSnapshot,
      validation,
    }
  }

  const width = toFiniteNumber(storedRecord.width, 1080)
  const height = toFiniteNumber(storedRecord.height, 1080)
  const background =
    typeof storedRecord.background === 'string' ? storedRecord.background : '#ffffff'

  let pages: DesignPage[]
  let activePageId: string
  let objects: DesignObject[]

  if (Array.isArray(storedRecord.pages) && storedRecord.pages.length > 0) {
    pages = storedRecord.pages.map((item, index) => {
      if (!item || typeof item !== 'object') {
        return migrateStoredPage({}, width, height, background, `Page ${index + 1}`)
      }
      return migrateStoredPage(
        item as Record<string, unknown>,
        width,
        height,
        background,
        `Page ${index + 1}`,
      )
    })
    const preferred =
      typeof storedRecord.activePageId === 'string' ? storedRecord.activePageId : ''
    activePageId = pages.some((page) => page.id === preferred)
      ? preferred
      : pages[0]!.id
    const active = pages.find((page) => page.id === activePageId) ?? pages[0]!
    objects = active.objects
  } else {
    const storedObjects = Array.isArray(storedRecord.objects) ? storedRecord.objects : []
    objects = storedObjects.map((item) => {
      if (!item || typeof item !== 'object') {
        return migrateDesignObjectToCurrent({
          type: 'rect',
          left: 0,
          top: 0,
          width: 10,
          height: 10,
          fill: '#ccc',
        })
      }
      return migrateDesignObjectToCurrent(item as Record<string, unknown>)
    })
    const wrapped = wrapSurfaceAsPages({
      width,
      height,
      background,
      objects,
      pageName: 'Page 1',
    })
    pages = wrapped.pages
    activePageId = wrapped.activePageId
  }

  const active = pages.find((page) => page.id === activePageId) ?? pages[0]!

  const document: DesignDocument = {
    version: DESIGN_SCHEMA_VERSION,
    id:
      typeof storedRecord.id === 'string' && storedRecord.id
        ? storedRecord.id
        : crypto.randomUUID(),
    name: typeof storedRecord.name === 'string' ? storedRecord.name : 'Untitled',
    presetId: (typeof storedRecord.presetId === 'string'
      ? storedRecord.presetId
      : 'ig-post') as DesignDocument['presetId'],
    pages,
    activePageId: active.id,
    width: active.width,
    height: active.height,
    background: active.background,
    objects: active.objects,
    createdAt: toFiniteNumber(storedRecord.createdAt, Date.now()),
    updatedAt: toFiniteNumber(storedRecord.updatedAt, Date.now()),
  }

  const validation = shouldValidate ? validateDesignDocument(document) : null
  return {
    document,
    fromVersion,
    migrated: true,
    originalSnapshot,
    validation,
  }
}

/** Editor open: validate and keep a pre-migration snapshot for recovery. */
export function loadDesignDocument(input: unknown): DesignDocument {
  const result = migrateDesignDocument(input, {
    preserveOriginalSnapshot: true,
    validate: true,
  })
  if (result.validation && !result.validation.ok) {
    const details = result.validation.errors.slice(0, 5).join('; ')
    throw new Error(`Design failed validation after migration: ${details}`)
  }
  return result.document
}

/** Hub listing: migrate without deep clone or full validation. */
export function migrateDesignForListing(input: unknown): DesignDocument {
  return migrateDesignDocument(input, {
    preserveOriginalSnapshot: false,
    validate: false,
  }).document
}
