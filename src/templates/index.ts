import type { DesignTemplate } from '../lib/designSchema'
import { DESIGN_SCHEMA_VERSION } from '../lib/designSchema'
import { getPreset, type PresetId } from '../lib/presets'
import { TEMPLATE_SPECS } from './layouts'
import { STUDIO_SPECS } from './studio'

const ALL_SPECS = [...TEMPLATE_SPECS, ...STUDIO_SPECS]

export const TEMPLATES: DesignTemplate[] = ALL_SPECS.map((spec, index) => {
  const preset = getPreset(spec.presetId)
  const objects = spec.build(preset.width, preset.height).map((object) => ({
    ...object,
    id: `${spec.presetId}-${index}-${object.id}`,
  }))
  const pageId = `tpl-${index + 1}-page-1`
  return {
    id: `tpl-${index + 1}`,
    name: spec.name,
    category: spec.category,
    summary: spec.summary,
    presetId: spec.presetId,
    thumbnailBg: spec.background,
    keywords: spec.keywords,
    document: {
      version: DESIGN_SCHEMA_VERSION,
      presetId: spec.presetId,
      pages: [
        {
          id: pageId,
          name: 'Page 1',
          width: preset.width,
          height: preset.height,
          background: spec.background,
          objects,
        },
      ],
      activePageId: pageId,
      width: preset.width,
      height: preset.height,
      background: spec.background,
      objects,
    },
  }
})

export function getTemplate(id: string): DesignTemplate | undefined {
  return TEMPLATES.find((t) => t.id === id)
}

export function templatesForPreset(presetId: PresetId): DesignTemplate[] {
  return TEMPLATES.filter((t) => t.presetId === presetId)
}
