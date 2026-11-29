/** @vitest-environment happy-dom */
import { describe, expect, it } from 'vitest'
import { downloadOriginalDesignRecord } from './designSave'
import type { DesignOpenResult } from './db'

describe('design load recovery', () => {
  it('shapes migration_failed results with an original record for export', () => {
    const failure: DesignOpenResult = {
      status: 'migration_failed',
      id: 'broken-1',
      message: 'Design failed validation after migration: objects[0].id is required',
      originalRecord: {
        version: 1,
        id: 'broken-1',
        name: 'Broken legacy',
        objects: [{ type: 'text', text: 'hi' }],
      },
    }
    expect(failure.status).toBe('migration_failed')
    expect(failure.originalRecord).toMatchObject({ id: 'broken-1', version: 1 })
  })

  it('downloadOriginalDesignRecord writes a JSON file via anchor click', () => {
    const clicks: string[] = []
    const originalCreate = document.createElement.bind(document)
    document.createElement = ((tag: string) => {
      const el = originalCreate(tag)
      if (tag === 'a') {
        const anchor = el as HTMLAnchorElement
        anchor.click = () => {
          clicks.push(anchor.download)
        }
      }
      return el
    }) as typeof document.createElement

    try {
      downloadOriginalDesignRecord(
        { version: 1, id: 'x', name: 'Legacy Design', objects: [] },
        'fallback',
      )
      expect(clicks[0]).toMatch(/Legacy_Design-original\.json/)
    } finally {
      document.createElement = originalCreate
    }
  })
})
