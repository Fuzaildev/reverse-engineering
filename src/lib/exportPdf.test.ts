import { describe, expect, it } from 'vitest'
import { createEmptyDesign } from './designSchema'
import { addPage, syncActivePageIntoPages } from './designPages'
import { PDF_VECTOR_LIMITATIONS } from './exportPdf'

describe('PDF export honesty', () => {
  it('documents vector-mode limitations for the UI', () => {
    expect(PDF_VECTOR_LIMITATIONS.length).toBeGreaterThanOrEqual(3)
    expect(PDF_VECTOR_LIMITATIONS.some((line) => /font/i.test(line))).toBe(true)
    expect(PDF_VECTOR_LIMITATIONS.some((line) => /non-latin|\?/i.test(line))).toBe(true)
  })

  it('keeps multi-page documents addressable for export selection', () => {
    let doc = createEmptyDesign('ig-post', 1080, 1080)
    doc = addPage(doc)
    doc = addPage(doc)
    expect(doc.pages).toHaveLength(3)
    doc = syncActivePageIntoPages(doc)
    expect(doc.pages.every((page) => typeof page.id === 'string')).toBe(true)
  })
})
