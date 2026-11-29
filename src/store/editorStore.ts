import { create } from 'zustand'
import { ActiveSelection, Group, type Canvas, type FabricObject } from 'fabric'
import type {
  BlendMode,
  DesignDocument,
  ImageFit,
  LayerRole,
  LayerShadow,
} from '../lib/designSchema'
import {
  activatePage,
  addPage,
  capturePageStructure,
  deletePage,
  duplicatePage,
  ensurePagedDocument,
  renamePage,
  reorderPages,
  restorePageStructure,
  syncActivePageIntoPages,
  type PageStructureSnapshot,
} from '../lib/designPages'
import { createCoalescedWriter } from '../lib/coalescedWriter'
import { hydrateCanvas, remeasureText, serializeCanvas } from '../lib/fabricBridge'
import {
  broadcastDesignSaved,
  classifySaveError,
  type SaveErrorCode,
  type SaveStatus,
  subscribeDesignSaved,
} from '../lib/designSave'
import { getDesignUpdatedAt, saveDesign } from '../lib/db'

export type ToolId = 'select' | 'text' | 'rect' | 'circle' | 'ellipse' | 'image'

export interface SelectionState {
  count: number
  ids: string[]
  type: string
  fill: string
  opacity: number
  text: string
  fontSize: number
  fontFamily: string
  fontWeight: string | number
  fontStyle: 'normal' | 'italic'
  underline: boolean
  textAlign: 'left' | 'center' | 'right'
  lineHeight: number
  charSpacing: number
  boxWidth: number
  locked: boolean
  role: LayerRole
  left: number
  top: number
  angle: number
  width: number
  height: number
  blendMode: BlendMode
  shadow: LayerShadow | null
  stroke: string
  strokeWidth: number
  visible: boolean
  /** Image-only fields (defaults when selection is not an image). */
  assetId: string
  imageFit: ImageFit
  naturalWidth: number
  naturalHeight: number
  frameWidth: number
  frameHeight: number
  cropX: number
  cropY: number
  cropWidth: number
  cropHeight: number
  missingAsset: boolean
}

export interface SnapGuideLines {
  x: number[]
  y: number[]
}

export interface HistoryHandlers {
  undo: () => void
  redo: () => void
  commit: () => void
  syncSelection: () => void
}

interface LayerInfo {
  id: string
  label: string
  /** Top-level canvas index (groups use the parent index for reorder). */
  index: number
  depth: number
  role: LayerRole
  visible: boolean
  isGroup: boolean
}

const AUTOSAVE_DEBOUNCE_MS = 450

interface PersistOptions {
  /** Skip multi-tab conflict check and overwrite the stored revision. */
  force?: boolean
}

const MAX_PAGE_HISTORY = 40

interface EditorState {
  canvas: Canvas | null
  document: DesignDocument | null
  tool: ToolId
  zoom: number
  layers: LayerInfo[]
  canUndo: boolean
  canRedo: boolean
  dirty: boolean
  saveStatus: SaveStatus
  saveErrorCode: SaveErrorCode | null
  saveErrorMessage: string | null
  /** updatedAt of the last revision this tab successfully loaded or saved. */
  baselineUpdatedAt: number | null
  externalConflict: boolean
  selection: SelectionState | null
  suspendHistory: number
  history: HistoryHandlers | null
  hauntDataUrl: string | null
  balanceVisible: boolean
  /** Soft centre + safe-margin layout guides over the canvas. */
  layoutGuidesVisible: boolean
  /** Edge/centre object snapping while dragging. */
  snapEnabled: boolean
  /** Active smart-guide lines while snapping (design units). */
  snapGuides: SnapGuideLines | null
  /** Bumped after page switch/structure ops so FabricCanvas rehydrates. */
  pageEpoch: number
  pageHistoryCanUndo: boolean
  pageHistoryCanRedo: boolean
  setCanvas: (canvas: Canvas | null) => void
  setDocument: (doc: DesignDocument | null) => void
  setTool: (tool: ToolId) => void
  setZoom: (zoom: number) => void
  setLayers: (layers: LayerInfo[]) => void
  setHistoryFlags: (canUndo: boolean, canRedo: boolean) => void
  setSelection: (selection: SelectionState | null) => void
  setHistory: (history: HistoryHandlers | null) => void
  setHauntDataUrl: (url: string | null) => void
  setBalanceVisible: (visible: boolean) => void
  setLayoutGuidesVisible: (visible: boolean) => void
  setSnapEnabled: (enabled: boolean) => void
  setSnapGuides: (guides: SnapGuideLines | null) => void
  beginBatch: () => void
  endBatch: () => void
  rename: (name: string) => void
  markDirty: () => void
  /** Debounced autosave — coalesces rapid edits. */
  requestAutosave: () => void
  /** Immediate save (Save button, Ctrl+S, navigation flush). */
  persist: (options?: PersistOptions) => Promise<void>
  clearSaveError: () => void
  acknowledgeExternalConflict: () => void
  /** Flush canvas into active page, switch page, rehydrate. */
  switchPage: (pageId: string) => Promise<void>
  addPage: () => Promise<void>
  duplicateActivePage: () => Promise<void>
  deleteActivePage: () => Promise<void>
  renameActivePage: (name: string) => void
  movePage: (fromIndex: number, toIndex: number) => Promise<void>
  undoPageStructure: () => Promise<void>
  redoPageStructure: () => Promise<void>
}

let pageHistoryStack: PageStructureSnapshot[] = []
let pageHistoryIndex = -1

function resetPageHistory(doc: DesignDocument | null) {
  if (!doc) {
    pageHistoryStack = []
    pageHistoryIndex = -1
    return
  }
  pageHistoryStack = [capturePageStructure(doc)]
  pageHistoryIndex = 0
}

function pushPageHistory(doc: DesignDocument) {
  const snapshot = capturePageStructure(doc)
  const next = pageHistoryStack.slice(0, pageHistoryIndex + 1)
  next.push(snapshot)
  if (next.length > MAX_PAGE_HISTORY) next.shift()
  pageHistoryStack = next
  pageHistoryIndex = next.length - 1
}

function pageHistoryFlags() {
  return {
    pageHistoryCanUndo: pageHistoryIndex > 0,
    pageHistoryCanRedo: pageHistoryIndex >= 0 && pageHistoryIndex < pageHistoryStack.length - 1,
  }
}

function commitDocument(doc: DesignDocument, options?: { recordHistory?: boolean; bumpEpoch?: boolean }) {
  const synced = syncActivePageIntoPages(ensurePagedDocument(doc))
  if (options?.recordHistory !== false) {
    pushPageHistory(synced)
  }
  useEditorStore.setState({
    document: synced,
    dirty: true,
    saveStatus: 'pending',
    pageEpoch:
      options?.bumpEpoch === false
        ? useEditorStore.getState().pageEpoch
        : useEditorStore.getState().pageEpoch + 1,
    ...pageHistoryFlags(),
  })
  useEditorStore.getState().requestAutosave()
}

async function flushCanvasIntoDocument(): Promise<DesignDocument | null> {
  const { canvas, document } = useEditorStore.getState()
  if (!document) return null
  if (!canvas) return syncActivePageIntoPages(ensurePagedDocument(document))
  return serializeCanvas(canvas, document)
}

async function rehydrateActivePage(doc: DesignDocument) {
  const { canvas, zoom, beginBatch, endBatch, history } = useEditorStore.getState()
  if (!canvas) return
  beginBatch()
  try {
    await hydrateCanvas(canvas, doc)
    remeasureText(canvas)
    canvas.setZoom(zoom)
    canvas.setDimensions({
      width: doc.width * zoom,
      height: doc.height * zoom,
    })
    canvas.discardActiveObject()
    canvas.requestRenderAll()
    refreshLayers(canvas)
    history?.syncSelection()
    history?.commit()
  } finally {
    endBatch()
  }
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null

const saveWriter = createCoalescedWriter<DesignDocument>(async (document) => {
  const state = useEditorStore.getState()
  const force = pendingForceOverwrite
  pendingForceOverwrite = false

  if (!force) {
    const remoteUpdatedAt = await getDesignUpdatedAt(document.id)
    const baseline = state.baselineUpdatedAt
    if (
      remoteUpdatedAt != null &&
      baseline != null &&
      remoteUpdatedAt > baseline
    ) {
      useEditorStore.setState({
        saveStatus: 'error',
        saveErrorCode: 'conflict',
        saveErrorMessage:
          'This design was saved in another tab. Retry to overwrite, or reload to keep the other version.',
        externalConflict: true,
        dirty: true,
      })
      return
    }
  }

  useEditorStore.setState({ saveStatus: 'saving', saveErrorCode: null, saveErrorMessage: null })
  const committed = await saveDesign(document)
  broadcastDesignSaved(committed.id, committed.updatedAt)
  useEditorStore.setState({
    document: committed,
    dirty: false,
    saveStatus: 'saved',
    saveErrorCode: null,
    saveErrorMessage: null,
    baselineUpdatedAt: committed.updatedAt,
    externalConflict: false,
  })
})

let pendingForceOverwrite = false

function clearAutosaveTimer() {
  if (autosaveTimer != null) {
    clearTimeout(autosaveTimer)
    autosaveTimer = null
  }
}

async function runPersist(options: PersistOptions = {}) {
  const { canvas, document } = useEditorStore.getState()
  if (!canvas || !document) return

  clearAutosaveTimer()
  const next = serializeCanvas(canvas, document)
  useEditorStore.setState({
    document: { ...next, updatedAt: document.updatedAt },
    dirty: true,
    saveStatus: 'saving',
  })

  if (options.force) pendingForceOverwrite = true

  try {
    await saveWriter.enqueue(next)
  } catch (error) {
    const classified = classifySaveError(error)
    useEditorStore.setState({
      dirty: true,
      saveStatus: 'error',
      saveErrorCode: classified.code,
      saveErrorMessage: classified.message,
    })
  }
}

export const useEditorStore = create<EditorState>((set, get) => ({
  canvas: null,
  document: null,
  tool: 'select',
  zoom: 0.45,
  layers: [],
  canUndo: false,
  canRedo: false,
  dirty: false,
  saveStatus: 'idle',
  saveErrorCode: null,
  saveErrorMessage: null,
  baselineUpdatedAt: null,
  externalConflict: false,
  selection: null,
  suspendHistory: 0,
  history: null,
  hauntDataUrl: null,
  balanceVisible: true,
  layoutGuidesVisible: true,
  snapEnabled: true,
  snapGuides: null,
  pageEpoch: 0,
  pageHistoryCanUndo: false,
  pageHistoryCanRedo: false,
  setCanvas: (canvas) => set({ canvas }),
  setDocument: (document) => {
    const next = document ? syncActivePageIntoPages(ensurePagedDocument(document)) : null
    resetPageHistory(next)
    set({
      document: next,
      dirty: false,
      saveStatus: next ? 'saved' : 'idle',
      saveErrorCode: null,
      saveErrorMessage: null,
      baselineUpdatedAt: next?.updatedAt ?? null,
      externalConflict: false,
      pageEpoch: next ? get().pageEpoch + 1 : 0,
      ...pageHistoryFlags(),
    })
  },
  setTool: (tool) => set({ tool }),
  setZoom: (zoom) => set({ zoom }),
  setLayers: (layers) => set({ layers }),
  setHistoryFlags: (canUndo, canRedo) => set({ canUndo, canRedo }),
  setSelection: (selection) => set({ selection }),
  setHistory: (history) => set({ history }),
  setHauntDataUrl: (hauntDataUrl) => set({ hauntDataUrl }),
  setBalanceVisible: (balanceVisible) => set({ balanceVisible }),
  setLayoutGuidesVisible: (layoutGuidesVisible) => set({ layoutGuidesVisible }),
  setSnapEnabled: (snapEnabled) => set({ snapEnabled }),
  setSnapGuides: (snapGuides) => set({ snapGuides }),
  beginBatch: () =>
    set((state) => ({ suspendHistory: state.suspendHistory + 1 })),
  endBatch: () =>
    set((state) => ({
      suspendHistory: Math.max(0, state.suspendHistory - 1),
    })),
  rename: (name) => {
    const document = get().document
    if (!document) return
    set({ document: { ...document, name }, dirty: true, saveStatus: 'pending' })
    get().requestAutosave()
  },
  markDirty: () => set({ dirty: true, saveStatus: 'pending' }),
  requestAutosave: () => {
    set({ dirty: true, saveStatus: 'pending' })
    clearAutosaveTimer()
    autosaveTimer = setTimeout(() => {
      autosaveTimer = null
      void runPersist()
    }, AUTOSAVE_DEBOUNCE_MS)
  },
  persist: async (options) => runPersist(options),
  clearSaveError: () =>
    set({ saveErrorCode: null, saveErrorMessage: null, saveStatus: get().dirty ? 'pending' : 'saved' }),
  acknowledgeExternalConflict: () => set({ externalConflict: false }),
  switchPage: async (pageId) => {
    const flushed = await flushCanvasIntoDocument()
    if (!flushed || flushed.activePageId === pageId) return
    if (!flushed.pages.some((page) => page.id === pageId)) return
    const next = activatePage(flushed, pageId)
    // Switching pages is not a structural undo step — content is already on each page.
    commitDocument(next, { recordHistory: false, bumpEpoch: true })
    await rehydrateActivePage(next)
  },
  addPage: async () => {
    const flushed = await flushCanvasIntoDocument()
    if (!flushed) return
    pushPageHistory(flushed)
    const next = addPage(flushed)
    useEditorStore.setState({
      document: next,
      dirty: true,
      saveStatus: 'pending',
      pageEpoch: get().pageEpoch + 1,
      ...pageHistoryFlags(),
    })
    get().requestAutosave()
    await rehydrateActivePage(next)
  },
  duplicateActivePage: async () => {
    const flushed = await flushCanvasIntoDocument()
    if (!flushed) return
    pushPageHistory(flushed)
    const next = duplicatePage(flushed)
    useEditorStore.setState({
      document: next,
      dirty: true,
      saveStatus: 'pending',
      pageEpoch: get().pageEpoch + 1,
      ...pageHistoryFlags(),
    })
    get().requestAutosave()
    await rehydrateActivePage(next)
  },
  deleteActivePage: async () => {
    const flushed = await flushCanvasIntoDocument()
    if (!flushed || flushed.pages.length <= 1) return
    pushPageHistory(flushed)
    const next = deletePage(flushed)
    useEditorStore.setState({
      document: next,
      dirty: true,
      saveStatus: 'pending',
      pageEpoch: get().pageEpoch + 1,
      ...pageHistoryFlags(),
    })
    get().requestAutosave()
    await rehydrateActivePage(next)
  },
  renameActivePage: (name) => {
    const document = get().document
    if (!document) return
    const next = renamePage(document, document.activePageId, name)
    set({ document: next, dirty: true, saveStatus: 'pending' })
    get().requestAutosave()
  },
  movePage: async (fromIndex, toIndex) => {
    const flushed = await flushCanvasIntoDocument()
    if (!flushed) return
    pushPageHistory(flushed)
    const next = reorderPages(flushed, fromIndex, toIndex)
    useEditorStore.setState({
      document: next,
      dirty: true,
      saveStatus: 'pending',
      ...pageHistoryFlags(),
    })
    get().requestAutosave()
  },
  undoPageStructure: async () => {
    if (pageHistoryIndex <= 0) return
    const flushed = await flushCanvasIntoDocument()
    if (flushed) {
      pageHistoryStack[pageHistoryIndex] = capturePageStructure(flushed)
    }
    pageHistoryIndex -= 1
    const snapshot = pageHistoryStack[pageHistoryIndex]
    if (!snapshot || !flushed) return
    const next = restorePageStructure(flushed, snapshot)
    useEditorStore.setState({
      document: next,
      dirty: true,
      saveStatus: 'pending',
      pageEpoch: get().pageEpoch + 1,
      ...pageHistoryFlags(),
    })
    get().requestAutosave()
    await rehydrateActivePage(next)
  },
  redoPageStructure: async () => {
    if (pageHistoryIndex >= pageHistoryStack.length - 1) return
    const flushed = await flushCanvasIntoDocument()
    if (flushed) {
      pageHistoryStack[pageHistoryIndex] = capturePageStructure(flushed)
    }
    pageHistoryIndex += 1
    const snapshot = pageHistoryStack[pageHistoryIndex]
    if (!snapshot || !flushed) return
    const next = restorePageStructure(flushed, snapshot)
    useEditorStore.setState({
      document: next,
      dirty: true,
      saveStatus: 'pending',
      pageEpoch: get().pageEpoch + 1,
      ...pageHistoryFlags(),
    })
    get().requestAutosave()
    await rehydrateActivePage(next)
  },
}))

/** Flush debounce + wait for any in-flight coalesced write to commit. */
export async function flushPendingSave(options?: PersistOptions) {
  clearAutosaveTimer()
  const state = useEditorStore.getState()
  if (state.dirty || state.saveStatus === 'pending' || state.saveStatus === 'saving') {
    await state.persist(options)
  }
  await saveWriter.flush()
}

/** Subscribe once for cross-tab save notifications while the editor is open. */
export function bindDesignSaveBroadcast() {
  return subscribeDesignSaved((message) => {
    const state = useEditorStore.getState()
    const doc = state.document
    if (!doc || doc.id !== message.id) return
    if (state.baselineUpdatedAt != null && message.updatedAt <= state.baselineUpdatedAt) {
      return
    }
    useEditorStore.setState({
      externalConflict: true,
      saveStatus: 'error',
      saveErrorCode: 'conflict',
      saveErrorMessage:
        'This design was saved in another tab. Reload to take that version, or Save to overwrite it.',
    })
  })
}

export function refreshLayers(canvas: Canvas) {
  const collectLayers = (
    objects: FabricObject[],
    depth: number,
    topLevelIndex: number,
  ): LayerInfo[] => {
    const rows: LayerInfo[] = []
    for (let index = objects.length - 1; index >= 0; index -= 1) {
      const obj = objects[index]!
      if (obj instanceof ActiveSelection) continue
      const isGroup = obj instanceof Group
      const layerIndex = depth === 0 ? index : topLevelIndex
      rows.push({
        id: (obj.get('ocId') as string) || `obj-${depth}-${index}`,
        label: layerName(obj),
        index: layerIndex,
        depth,
        role: ((obj.get('ocRole') as LayerRole) || 'auto') as LayerRole,
        visible: obj.visible !== false,
        isGroup,
      })
      if (isGroup) {
        rows.push(...collectLayers(obj.getObjects(), depth + 1, layerIndex))
      }
    }
    return rows
  }

  useEditorStore.getState().setLayers(collectLayers(canvas.getObjects(), 0, 0))
}

function layerName(obj: FabricObject): string {
  const named = String(obj.get('ocName') ?? '').trim()
  if (named) return named
  const type = (obj.get('ocType') as string) || obj.type || 'object'
  if (obj.type === 'text' || type === 'text') {
    const text = String((obj as { text?: string }).text ?? '').slice(0, 28)
    return text || 'Text'
  }
  if (type === 'group') return 'Group'
  return type.charAt(0).toUpperCase() + type.slice(1)
}
