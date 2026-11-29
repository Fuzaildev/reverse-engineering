import type { DesignDocument } from './designSchema'

export type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error'

export type SaveErrorCode = 'quota' | 'conflict' | 'aborted' | 'unknown'

export class DesignSaveError extends Error {
  readonly code: SaveErrorCode

  constructor(code: SaveErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'DesignSaveError'
    this.code = code
  }
}

export function classifySaveError(error: unknown): DesignSaveError {
  if (error instanceof DesignSaveError) return error

  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name: unknown }).name)
      : ''
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Save failed'

  if (
    name === 'QuotaExceededError' ||
    /quota/i.test(message) ||
    (error &&
      typeof error === 'object' &&
      'code' in error &&
      Number((error as { code: unknown }).code) === 22)
  ) {
    return new DesignSaveError(
      'quota',
      'Storage is full. Export a JSON backup, free space, then retry.',
      { cause: error },
    )
  }

  if (name === 'AbortError' || /abort/i.test(message)) {
    return new DesignSaveError('aborted', 'Save was interrupted. Retry when ready.', {
      cause: error,
    })
  }

  return new DesignSaveError('unknown', message || 'Save failed. Retry.', { cause: error })
}

export function saveStatusLabel(
  status: SaveStatus,
  dirty: boolean,
  errorCode: SaveErrorCode | null,
): string {
  if (status === 'saving') return 'Saving…'
  if (status === 'pending') return 'Unsaved'
  if (status === 'error') {
    if (errorCode === 'conflict') return 'Changed elsewhere'
    if (errorCode === 'quota') return 'Storage full'
    return 'Couldn’t save'
  }
  if (status === 'saved' && !dirty) return 'Saved'
  if (dirty) return 'Unsaved'
  return 'Saved'
}

/** Plain-language detail for banners — safe to show to any user. */
export function saveErrorUserMessage(
  errorCode: SaveErrorCode | null,
  fallback?: string | null,
): string {
  if (errorCode === 'quota') {
    return 'This browser is out of storage space. Export a JSON backup, free some space, then tap Retry save.'
  }
  if (errorCode === 'conflict') {
    return 'This design was changed in another tab. Reload that version, or overwrite with this tab.'
  }
  if (errorCode === 'aborted') {
    return 'Saving was interrupted. Tap Retry save when you’re ready.'
  }
  if (fallback?.trim()) return fallback
  return 'Couldn’t save this design in the browser. Tap Retry save.'
}

const CHANNEL_NAME = 'reverse-design-saves'

export type DesignSaveBroadcast = {
  type: 'saved'
  id: string
  updatedAt: number
  tabId: string
}

const tabId =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `tab-${Date.now()}`

let channel: BroadcastChannel | null = null

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!channel) channel = new BroadcastChannel(CHANNEL_NAME)
  return channel
}

export function getPersistenceTabId() {
  return tabId
}

export function broadcastDesignSaved(id: string, updatedAt: number) {
  try {
    getChannel()?.postMessage({
      type: 'saved',
      id,
      updatedAt,
      tabId,
    } satisfies DesignSaveBroadcast)
  } catch {
    // BroadcastChannel can fail in private modes; conflict check still uses IDB.
  }
}

export function subscribeDesignSaved(
  listener: (message: DesignSaveBroadcast) => void,
): () => void {
  const active = getChannel()
  if (!active) return () => undefined

  const onMessage = (event: MessageEvent<DesignSaveBroadcast>) => {
    const data = event.data
    if (!data || data.type !== 'saved' || typeof data.id !== 'string') return
    if (data.tabId === tabId) return
    listener(data)
  }
  active.addEventListener('message', onMessage)
  return () => active.removeEventListener('message', onMessage)
}

function downloadJsonFile(payload: string, filename: string) {
  const blob = new Blob([payload], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = globalThis.document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Download a recoverable JSON backup of the design document (no binary assets). */
export function downloadDesignJsonBackup(design: DesignDocument) {
  const payload = JSON.stringify(design, null, 2)
  const safeName = (design.name || 'design').replace(/[^\w-]+/g, '_').slice(0, 64)
  downloadJsonFile(payload, `${safeName || 'design'}-backup.json`)
}

/**
 * Download an untouched pre-migration / failed-load record so the user can recover data.
 */
export function downloadOriginalDesignRecord(record: unknown, preferredName = 'design') {
  const payload = JSON.stringify(record, null, 2)
  const fromRecord =
    record &&
    typeof record === 'object' &&
    'name' in record &&
    typeof (record as { name: unknown }).name === 'string'
      ? String((record as { name: string }).name)
      : preferredName
  const safeName = fromRecord.replace(/[^\w-]+/g, '_').slice(0, 64)
  downloadJsonFile(payload, `${safeName || 'design'}-original.json`)
}
