import { describe, expect, it } from 'vitest'
import {
  DesignSaveError,
  classifySaveError,
  saveErrorUserMessage,
  saveStatusLabel,
} from './designSave'

describe('designSave helpers', () => {
  it('classifies quota errors', () => {
    const error = classifySaveError(
      Object.assign(new Error('Quota exceeded'), { name: 'QuotaExceededError' }),
    )
    expect(error).toBeInstanceOf(DesignSaveError)
    expect(error.code).toBe('quota')
  })

  it('classifies abort errors', () => {
    expect(classifySaveError(Object.assign(new Error('aborted'), { name: 'AbortError' })).code).toBe(
      'aborted',
    )
  })

  it('passes through DesignSaveError codes', () => {
    const original = new DesignSaveError('conflict', 'tab conflict')
    expect(classifySaveError(original)).toBe(original)
  })

  it('labels save statuses for the toolbar', () => {
    expect(saveStatusLabel('saving', true, null)).toBe('Saving…')
    expect(saveStatusLabel('pending', true, null)).toBe('Unsaved')
    expect(saveStatusLabel('saved', false, null)).toBe('Saved')
    expect(saveStatusLabel('error', true, 'quota')).toBe('Storage full')
    expect(saveStatusLabel('error', true, 'conflict')).toBe('Changed elsewhere')
    expect(saveStatusLabel('error', true, 'unknown')).toBe('Couldn’t save')
  })

  it('explains save errors in plain language', () => {
    expect(saveErrorUserMessage('quota')).toMatch(/storage space/i)
    expect(saveErrorUserMessage('conflict')).toMatch(/another tab/i)
    expect(saveErrorUserMessage('unknown', 'Custom detail')).toBe('Custom detail')
  })
})
