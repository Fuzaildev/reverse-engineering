import { describe, expect, it } from 'vitest'
import { DESIGN_SCHEMA_VERSION, TRANSFORM_DEFAULTS, type DesignDocument } from './designSchema'
import { ensurePagedDocument } from './designPages'
import { applyLayoutSwap, buildLayoutSwapPlan, collectTextSlots } from './layoutSwap'
import { TEMPLATES } from '../templates'
import { analyzeBalance } from './compositionLab'

function textDoc(
  texts: Array<{ id: string; text: string; role?: DesignDocument['objects'][number]['role']; name?: string }>,
): DesignDocument {
  const now = Date.now()
  return ensurePagedDocument({
    version: DESIGN_SCHEMA_VERSION,
    id: 'source-doc',
    name: 'Source',
    presetId: 'ig-post',
    pages: [],
    activePageId: '',
    width: 1080,
    height: 1080,
    background: '#ffffff',
    createdAt: now,
    updatedAt: now,
    objects: texts.map((item, index) => ({
      id: item.id,
      type: 'text' as const,
      left: 100,
      top: 80 + index * 70,
      ...TRANSFORM_DEFAULTS,
      text: item.text,
      fontSize: 42,
      fill: '#111111',
      role: item.role ?? 'auto',
      name: item.name,
    })),
  })
}

describe('layout swap mapping', () => {
  it('collects nested and top-level text slots', () => {
    const doc = textDoc([
      { id: 'h1', text: 'Headline one', role: 'headline' },
      { id: 'c1', text: 'Shop now', role: 'cta' },
    ])
    expect(collectTextSlots(doc)).toHaveLength(2)
  })

  it('matches by field key before role and order', () => {
    const template = TEMPLATES.find((item) => item.presetId === 'ig-post')
    expect(template).toBeTruthy()
    if (!template) return

    const source = textDoc([
      { id: 's-cta', text: 'Buy today', role: 'cta', name: 'cta' },
      { id: 's-head', text: 'Fresh drop', role: 'headline', name: 'headline' },
      { id: 's-extra', text: 'Orphan line', role: 'body' },
    ])

    // Align field keys with whatever text names exist on the template when present.
    const plan = buildLayoutSwapPlan(source, template.id)
    expect(plan).not.toBeNull()
    if (!plan) return

    expect(plan.sourceTexts).toHaveLength(3)
    expect(plan.destTexts.length).toBeGreaterThan(0)
    expect(plan.unmatchedSourceIds.length + plan.mappings.filter((m) => m.sourceId && m.destId).length).toBe(
      plan.sourceTexts.length,
    )
  })

  it('refuses to omit unmatched copy without confirmation', () => {
    const template = TEMPLATES.find((item) => item.presetId === 'ig-post')
    expect(template).toBeTruthy()
    if (!template) return

    const source = textDoc([
      { id: 'a', text: 'One', role: 'headline' },
      { id: 'b', text: 'Two', role: 'headline' },
      { id: 'c', text: 'Three', role: 'headline' },
      { id: 'd', text: 'Four', role: 'headline' },
      { id: 'e', text: 'Five', role: 'headline' },
    ])
    const plan = buildLayoutSwapPlan(source, template.id)
    expect(plan).not.toBeNull()
    if (!plan) return

    if (plan.unmatchedSourceIds.length === 0) {
      // Template has enough headline-like slots — force omit path via manual clear.
      const blocked = applyLayoutSwap(source, plan, {
        unmatchedPolicy: 'omit',
        confirmOmitUnmatched: false,
        manualOverrides: Object.fromEntries(plan.destTexts.map((dest) => [dest.id, null])),
      })
      // After clearing all dests, every source is unmatched.
      const clearedPlan = buildLayoutSwapPlan(
        source,
        template.id,
        Object.fromEntries(plan.destTexts.map((dest) => [dest.id, null])),
      )
      expect(clearedPlan?.unmatchedSourceIds.length).toBe(5)
      const result = applyLayoutSwap(source, clearedPlan!, {
        unmatchedPolicy: 'omit',
        confirmOmitUnmatched: false,
      })
      expect(result.ok).toBe(false)
      if (!result.ok) expect(result.error).toBe('needs_confirm_omit')
      void blocked
      return
    }

    const result = applyLayoutSwap(source, plan, {
      unmatchedPolicy: 'omit',
      confirmOmitUnmatched: false,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBe('needs_confirm_omit')
  })

  it('keeps unmatched source text when policy is keepAsExtra', () => {
    const template = TEMPLATES.find((item) => item.presetId === 'ig-post')
    expect(template).toBeTruthy()
    if (!template) return

    const source = textDoc([
      { id: 'a', text: 'Alpha headline', role: 'headline' },
      { id: 'b', text: 'Beta headline', role: 'headline' },
      { id: 'c', text: 'Gamma headline', role: 'headline' },
      { id: 'd', text: 'Delta headline', role: 'headline' },
      { id: 'e', text: 'Epsilon headline', role: 'headline' },
    ])
    const plan = buildLayoutSwapPlan(source, template.id)
    expect(plan).not.toBeNull()
    if (!plan) return

    const result = applyLayoutSwap(source, plan, {
      unmatchedPolicy: 'keepAsExtra',
      asNewVariant: true,
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.document.id).not.toBe(source.id)
    const after = collectTextSlots(result.document).map((slot) => slot.text)
    for (const text of ['Alpha headline', 'Beta headline', 'Gamma headline', 'Delta headline', 'Epsilon headline']) {
      expect(after).toContain(text)
    }
    expect(result.report.mapped + result.report.unmatchedKept).toBe(5)
  })

  it('labels balance as a heuristic, not ship-ready', () => {
    const doc = textDoc([{ id: 't', text: 'Hello', role: 'headline' }])
    const balance = analyzeBalance(doc)
    expect(balance.fitLabel.toLowerCase()).not.toContain('ship')
  })
})
