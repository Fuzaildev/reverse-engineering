import { describe, expect, it } from 'vitest'
import { createEmptyDesign } from './designSchema'
import {
  activatePage,
  addPage,
  deletePage,
  duplicatePage,
  reorderPages,
  renamePage,
  syncActivePageIntoPages,
} from './designPages'

describe('multi-page document helpers', () => {
  it('starts with a single synced page', () => {
    const doc = createEmptyDesign('ig-post', 1080, 1080)
    expect(doc.pages).toHaveLength(1)
    expect(doc.activePageId).toBe(doc.pages[0]!.id)
    expect(doc.pages[0]!.objects).toEqual(doc.objects)
  })

  it('adds, duplicates, renames, reorders, and deletes pages', () => {
    let doc = createEmptyDesign('ig-post', 1080, 1080, 'Carousel')
    doc = {
      ...doc,
      objects: [
        {
          id: 't1',
          type: 'text',
          left: 100,
          top: 100,
          angle: 0,
          scaleX: 1,
          scaleY: 1,
          flipX: false,
          flipY: false,
          text: 'Slide 1',
          fontSize: 48,
          fill: '#111',
        },
      ],
    }
    doc = syncActivePageIntoPages(doc)

    doc = addPage(doc)
    expect(doc.pages).toHaveLength(2)
    expect(doc.objects).toEqual([])
    expect(doc.pages[0]!.objects[0]?.type).toBe('text')

    const page2Id = doc.activePageId
    doc = {
      ...doc,
      objects: [
        {
          id: 't2',
          type: 'text',
          left: 120,
          top: 120,
          angle: 0,
          scaleX: 1,
          scaleY: 1,
          flipX: false,
          flipY: false,
          text: 'Slide 2',
          fontSize: 42,
          fill: '#222',
        },
      ],
    }
    doc = syncActivePageIntoPages(doc)
    doc = duplicatePage(doc, page2Id)
    expect(doc.pages).toHaveLength(3)
    expect(doc.objects[0]?.type).toBe('text')
    if (doc.objects[0]?.type === 'text') {
      expect(doc.objects[0].text).toBe('Slide 2')
      expect(doc.objects[0].id).not.toBe('t2')
    }

    doc = renamePage(doc, doc.activePageId, 'Offer')
    expect(doc.pages.find((page) => page.id === doc.activePageId)?.name).toBe('Offer')

    doc = reorderPages(doc, 2, 0)
    expect(doc.pages[0]!.name).toBe('Offer')

    doc = activatePage(doc, doc.pages[1]!.id)
    expect(doc.activePageId).toBe(doc.pages[1]!.id)

    doc = deletePage(doc, doc.pages[0]!.id)
    expect(doc.pages).toHaveLength(2)
  })

  it('refuses to delete the last page', () => {
    const doc = createEmptyDesign('ig-post', 1080, 1080)
    expect(() => deletePage(doc)).toThrow(/last page/i)
  })
})
