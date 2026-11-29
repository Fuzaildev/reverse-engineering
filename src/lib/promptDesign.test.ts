import { describe, expect, it } from 'vitest'
import { EXAMPLE_PROMPTS, generateDesignsFromPrompt, parsePromptIntent } from './promptDesign'

describe('parsePromptIntent', () => {
  it('uses the idea in the sentence, not the channel instructions', () => {
    const intent = parsePromptIntent(EXAMPLE_PROMPTS[0])
    expect(intent.presetId).toBe('ig-post')
    expect(intent.category).toBe('Launch')
    expect(intent.title).toBe('Coffee Shop Spring Menu Launch')
    expect(intent.title.toLowerCase()).not.toContain('post announcing')
  })

  it('keeps the subject of the other example prompts', () => {
    expect(parsePromptIntent(EXAMPLE_PROMPTS[1]).title).toBe('12 Minute Figma Tutorial')
    expect(parsePromptIntent(EXAMPLE_PROMPTS[2]).title).toBe('Finishing Creative Work')
    expect(parsePromptIntent(EXAMPLE_PROMPTS[3]).title).toContain('Design Tool')
    expect(parsePromptIntent(EXAMPLE_PROMPTS[4]).title).toContain('Archive')
    expect(parsePromptIntent(EXAMPLE_PROMPTS[5]).title).toContain('Twelve')
  })
})

describe('generateDesignsFromPrompt', () => {
  it('returns a large set of distinct finished layouts', () => {
    const { results } = generateDesignsFromPrompt(EXAMPLE_PROMPTS[0])
    expect(results.length).toBeGreaterThanOrEqual(50)
    expect(new Set(results.map((item) => item.sourceTemplateId)).size).toBe(results.length)
    expect(results[0]?.document.objects.some((object) => object.type === 'rect' || object.type === 'circle')).toBe(true)
  })

  it('writes the prompt onto every text slot', () => {
    const { results } = generateDesignsFromPrompt(EXAMPLE_PROMPTS[0], { limit: 3 })
    expect(results.length).toBeGreaterThan(0)
    for (const result of results) {
      const texts = result.document.objects.flatMap((object) =>
        object.type === 'text' ? [object.text] : [],
      )
      expect(texts.some((text) => /coffee|spring|menu/i.test(text))).toBe(true)
      expect(texts.join(' ')).not.toMatch(/form, held still|make it exact|private/i)
    }
  })
})
