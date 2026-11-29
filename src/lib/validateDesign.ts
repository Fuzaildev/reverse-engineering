import {
  DESIGN_SCHEMA_VERSION,
  type BlendMode,
  type DesignDocument,
  type DesignObject,
  type LayerRole,
} from './designSchema'
import { visitNodes } from './sceneGraph'

const BLEND_MODES: ReadonlySet<string> = new Set([
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
])

const ROLES: ReadonlySet<string> = new Set([
  'auto',
  'headline',
  'subhead',
  'kicker',
  'cta',
  'body',
  'accent',
  'frame',
  'media',
])

export interface ValidationResult {
  ok: boolean
  errors: string[]
  warnings: string[]
}

function requireFiniteNumber(value: unknown, label: string, errors: string[]) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push(`${label} must be a finite number`)
    return false
  }
  return true
}

function requirePositiveNumber(value: number, label: string, errors: string[]) {
  if (!(value > 0)) errors.push(`${label} must be > 0`)
}

function validateObject(
  obj: DesignObject,
  path: string,
  errors: string[],
  warnings: string[],
) {
  const prefix = path
  if (!obj.id || typeof obj.id !== 'string') errors.push(`${prefix}.id is required`)

  requireFiniteNumber(obj.left, `${prefix}.left`, errors)
  requireFiniteNumber(obj.top, `${prefix}.top`, errors)
  requireFiniteNumber(obj.angle, `${prefix}.angle`, errors)
  requireFiniteNumber(obj.scaleX, `${prefix}.scaleX`, errors)
  requireFiniteNumber(obj.scaleY, `${prefix}.scaleY`, errors)

  if (typeof obj.flipX !== 'boolean') errors.push(`${prefix}.flipX must be boolean`)
  if (typeof obj.flipY !== 'boolean') errors.push(`${prefix}.flipY must be boolean`)

  if (obj.scaleX === 0 || obj.scaleY === 0) {
    warnings.push(`${prefix} has a zero scale axis and may be invisible`)
  }

  if (obj.role && !ROLES.has(obj.role)) {
    warnings.push(`${prefix}.role "${obj.role}" is not a known LayerRole`)
  }

  if (obj.blendMode && !BLEND_MODES.has(obj.blendMode)) {
    errors.push(`${prefix}.blendMode "${obj.blendMode}" is unsupported`)
  }

  switch (obj.type) {
    case 'text':
      requireFiniteNumber(obj.fontSize, `${prefix}.fontSize`, errors)
      if (typeof obj.fontSize === 'number') {
        requirePositiveNumber(obj.fontSize, `${prefix}.fontSize`, errors)
      }
      if (typeof obj.text !== 'string') errors.push(`${prefix}.text must be a string`)
      break
    case 'rect':
      requireFiniteNumber(obj.width, `${prefix}.width`, errors)
      requireFiniteNumber(obj.height, `${prefix}.height`, errors)
      if (typeof obj.width === 'number') requirePositiveNumber(obj.width, `${prefix}.width`, errors)
      if (typeof obj.height === 'number') {
        requirePositiveNumber(obj.height, `${prefix}.height`, errors)
      }
      break
    case 'circle':
      requireFiniteNumber(obj.radius, `${prefix}.radius`, errors)
      if (typeof obj.radius === 'number') {
        requirePositiveNumber(obj.radius, `${prefix}.radius`, errors)
      }
      break
    case 'ellipse':
      requireFiniteNumber(obj.rx, `${prefix}.rx`, errors)
      requireFiniteNumber(obj.ry, `${prefix}.ry`, errors)
      if (typeof obj.rx === 'number') requirePositiveNumber(obj.rx, `${prefix}.rx`, errors)
      if (typeof obj.ry === 'number') requirePositiveNumber(obj.ry, `${prefix}.ry`, errors)
      break
    case 'image': {
      requireFiniteNumber(obj.naturalWidth, `${prefix}.naturalWidth`, errors)
      requireFiniteNumber(obj.naturalHeight, `${prefix}.naturalHeight`, errors)
      requireFiniteNumber(obj.width, `${prefix}.width`, errors)
      requireFiniteNumber(obj.height, `${prefix}.height`, errors)
      if (typeof obj.width === 'number') requirePositiveNumber(obj.width, `${prefix}.width`, errors)
      if (typeof obj.height === 'number') {
        requirePositiveNumber(obj.height, `${prefix}.height`, errors)
      }
      if (obj.fit !== 'contain' && obj.fit !== 'cover' && obj.fit !== 'stretch') {
        errors.push(`${prefix}.fit must be contain | cover | stretch`)
      }
      if (!obj.crop || typeof obj.crop !== 'object') {
        errors.push(`${prefix}.crop is required`)
      } else {
        requireFiniteNumber(obj.crop.x, `${prefix}.crop.x`, errors)
        requireFiniteNumber(obj.crop.y, `${prefix}.crop.y`, errors)
        requireFiniteNumber(obj.crop.width, `${prefix}.crop.width`, errors)
        requireFiniteNumber(obj.crop.height, `${prefix}.crop.height`, errors)
        if (typeof obj.crop.width === 'number') {
          requirePositiveNumber(obj.crop.width, `${prefix}.crop.width`, errors)
        }
        if (typeof obj.crop.height === 'number') {
          requirePositiveNumber(obj.crop.height, `${prefix}.crop.height`, errors)
        }
      }
      if (!obj.assetId && !obj.legacySrc) {
        warnings.push(`${prefix} image has no assetId or legacySrc (missing media)`)
      } else if (!obj.assetId && obj.legacySrc) {
        warnings.push(`${prefix} image still uses legacySrc; asset materialization pending`)
      }
      break
    }
    case 'group':
      if (!Array.isArray(obj.children)) {
        errors.push(`${prefix}.children must be an array`)
        break
      }
      obj.children.forEach((child, childIndex) => {
        validateObject(child, `${prefix}.children[${childIndex}]`, errors, warnings)
      })
      break
    default:
      errors.push(`${prefix} has unsupported type`)
  }
}

export function validateDesignDocument(doc: DesignDocument): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (doc.version !== DESIGN_SCHEMA_VERSION) {
    errors.push(`version must be ${DESIGN_SCHEMA_VERSION}`)
  }
  if (!doc.id) errors.push('id is required')
  requireFiniteNumber(doc.width, 'width', errors)
  requireFiniteNumber(doc.height, 'height', errors)
  if (doc.width > 0) requirePositiveNumber(doc.width, 'width', errors)
  if (doc.height > 0) requirePositiveNumber(doc.height, 'height', errors)

  if (!Array.isArray(doc.pages) || doc.pages.length === 0) {
    errors.push('pages must be a non-empty array')
  } else {
    const pageIds = new Set<string>()
    doc.pages.forEach((page, pageIndex) => {
      const prefix = `pages[${pageIndex}]`
      if (!page.id || typeof page.id !== 'string') errors.push(`${prefix}.id is required`)
      else if (pageIds.has(page.id)) errors.push(`duplicate page id "${page.id}"`)
      else pageIds.add(page.id)

      if (!page.name || typeof page.name !== 'string') {
        warnings.push(`${prefix}.name should be a non-empty string`)
      }
      requireFiniteNumber(page.width, `${prefix}.width`, errors)
      requireFiniteNumber(page.height, `${prefix}.height`, errors)
      if (typeof page.width === 'number' && page.width > 0) {
        requirePositiveNumber(page.width, `${prefix}.width`, errors)
      }
      if (typeof page.height === 'number' && page.height > 0) {
        requirePositiveNumber(page.height, `${prefix}.height`, errors)
      }
      if (typeof page.background !== 'string') {
        errors.push(`${prefix}.background must be a string`)
      }
      if (!Array.isArray(page.objects)) {
        errors.push(`${prefix}.objects must be an array`)
      } else {
        page.objects.forEach((obj, index) => {
          validateObject(obj, `${prefix}.objects[${index}]`, errors, warnings)
        })
      }
    })

    if (!doc.activePageId || !pageIds.has(doc.activePageId)) {
      errors.push('activePageId must reference a page in pages[]')
    } else {
      const active = doc.pages.find((page) => page.id === doc.activePageId)
      if (active) {
        if (active.width !== doc.width || active.height !== doc.height) {
          warnings.push('active page dimensions differ from document mirrors')
        }
        if (active.background !== doc.background) {
          warnings.push('active page background differs from document mirror')
        }
      }
    }
  }

  doc.objects.forEach((obj, index) => {
    validateObject(obj, `objects[${index}]`, errors, warnings)
  })

  // IDs must be unique within each page; cross-page reuse is allowed.
  if (Array.isArray(doc.pages)) {
    for (const page of doc.pages) {
      const ids = new Set<string>()
      visitNodes(page.objects ?? [], (obj) => {
        if (!obj.id) return
        if (ids.has(obj.id)) {
          errors.push(`duplicate object id "${obj.id}" on page "${page.id}"`)
        }
        ids.add(obj.id)
      })
    }
  } else {
    const ids = new Set<string>()
    visitNodes(doc.objects, (obj) => {
      if (!obj.id) return
      if (ids.has(obj.id)) errors.push(`duplicate object id "${obj.id}"`)
      ids.add(obj.id)
    })
  }

  return { ok: errors.length === 0, errors, warnings }
}

export function isBlendMode(value: string): value is BlendMode {
  return BLEND_MODES.has(value)
}

export function isLayerRole(value: string): value is LayerRole {
  return ROLES.has(value)
}
