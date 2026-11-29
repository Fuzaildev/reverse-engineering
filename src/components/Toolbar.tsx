import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  addImageFromFile,
  setCanvasBackground,
} from '../canvas/FabricCanvas'
import {
  IconCircle,
  IconEllipse,
  IconImage,
  IconRect,
  IconSelect,
  IconText,
} from './icons'
import { ReverseMark } from './ReverseMark'
import {
  alignSelection,
  copyObjectStyle,
  flipSelection,
  pasteObjectStyle,
  rotateSelection,
} from '../lib/advancedEdit'
import {
  duplicateSelection,
  groupSelection,
  ungroupSelection,
} from '../lib/commands'
import { downloadDesignJsonBackup, saveErrorUserMessage, saveStatusLabel } from '../lib/designSave'
import {
  exportDocumentPdf,
  exportDocumentRasters,
  PDF_VECTOR_LIMITATIONS,
} from '../lib/exportPdf'
import { downloadBytes, downloadDataUrl } from '../lib/fabricBridge'
import { PRESETS } from '../lib/presets'
import { flushPendingSave, useEditorStore, type ToolId } from '../store/editorStore'
import { showNotice } from '../store/uiNoticeStore'

const TOOLS: { id: ToolId; label: string; shortcut: string; Icon: typeof IconSelect }[] = [
  { id: 'select', label: 'Select', shortcut: 'V', Icon: IconSelect },
  { id: 'text', label: 'Text', shortcut: 'T', Icon: IconText },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', Icon: IconRect },
  { id: 'circle', label: 'Circle', shortcut: 'O', Icon: IconCircle },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'E', Icon: IconEllipse },
  { id: 'image', label: 'Image', shortcut: 'I', Icon: IconImage },
]

interface ToolbarProps {
  onFind?: () => void
}

export function Toolbar({ onFind }: ToolbarProps) {
  const navigate = useNavigate()
  const exportRef = useRef<HTMLDivElement>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const dirty = useEditorStore((s) => s.dirty)
  const saveStatus = useEditorStore((s) => s.saveStatus)
  const saveErrorCode = useEditorStore((s) => s.saveErrorCode)
  const saveErrorMessage = useEditorStore((s) => s.saveErrorMessage)
  const document = useEditorStore((s) => s.document)
  const canvas = useEditorStore((s) => s.canvas)
  const canUndo = useEditorStore((s) => s.canUndo)
  const canRedo = useEditorStore((s) => s.canRedo)
  const pageHistoryCanUndo = useEditorStore((s) => s.pageHistoryCanUndo)
  const pageHistoryCanRedo = useEditorStore((s) => s.pageHistoryCanRedo)
  const history = useEditorStore((s) => s.history)
  const undoPageStructure = useEditorStore((s) => s.undoPageStructure)
  const redoPageStructure = useEditorStore((s) => s.redoPageStructure)
  const rename = useEditorStore((s) => s.rename)
  const persist = useEditorStore((s) => s.persist)
  const pageCount = document?.pages.length ?? 1

  const statusText = saveStatusLabel(saveStatus, dirty, saveErrorCode)
  const statusClass =
    saveStatus === 'error'
      ? 'error'
      : saveStatus === 'saving'
        ? 'saving'
        : dirty || saveStatus === 'pending'
          ? 'dirty'
          : ''

  useEffect(() => {
    if (!exportOpen) return
    const onPointer = (event: MouseEvent) => {
      if (!exportRef.current?.contains(event.target as Node)) setExportOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExportOpen(false)
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [exportOpen])

  const onExport = async (
    format: 'png' | 'jpeg',
    multiplier: number,
    scope: 'current' | 'all' = 'current',
  ) => {
    if (!document) return
    try {
      const ext = format === 'jpeg' ? 'jpg' : 'png'
      const rasters = await exportDocumentRasters(
        document,
        canvas,
        format,
        multiplier,
        scope,
      )
      const base = document.name || 'design'
      for (const item of rasters) {
        const suffix =
          scope === 'all' || rasters.length > 1
            ? `-p${item.index + 1}-${multiplier}x`
            : `-${multiplier}x`
        downloadDataUrl(item.dataUrl, `${base}${suffix}.${ext}`)
      }
      setExportOpen(false)
      showNotice('success', 'Export ready — check your downloads folder.')
    } catch {
      showNotice(
        'error',
        'Couldn’t export that file. Check your browser’s download settings and try again.',
      )
    }
  }

  const onPdf = async (
    mode: 'flattened' | 'vector',
    scope: 'current' | 'all' = 'current',
  ) => {
    if (!document) return
    if (mode === 'vector') {
      const ok = window.confirm(
        `Vector PDF is limited:\n\n• ${PDF_VECTOR_LIMITATIONS.join('\n• ')}\n\nContinue anyway? Prefer Flattened PDF for faithful output.`,
      )
      if (!ok) return
    }
    try {
      const pageIds =
        scope === 'current' ? [document.activePageId] : undefined
      const bytes = await exportDocumentPdf(document, canvas, {
        mode,
        pageIds,
      })
      const suffix =
        mode === 'flattened'
          ? scope === 'all'
            ? 'all-flat'
            : 'flat'
          : scope === 'all'
            ? 'all-vector'
            : 'vector'
      downloadBytes(bytes, `${document.name || 'design'}-${suffix}.pdf`, 'application/pdf')
      setExportOpen(false)
      showNotice('success', 'PDF ready — check your downloads folder.')
    } catch {
      showNotice(
        'error',
        'Couldn’t create that PDF. Try Flattened PDF, or export PNG instead.',
      )
    }
  }

  const onUndo = () => {
    if (canUndo) history?.undo()
    else if (pageHistoryCanUndo) void undoPageStructure()
  }

  const onRedo = () => {
    if (canRedo) history?.redo()
    else if (pageHistoryCanRedo) void redoPageStructure()
  }

  return (
    <header className="toolbar">
      <div className="toolbar-row toolbar-top">
        <div className="toolbar-brand">
          <button
            type="button"
            className="ghost hub-back"
            onClick={() => {
              void (async () => {
                await flushPendingSave()
                navigate('/create')
              })()
            }}
          >
            Library
          </button>
          <span className="toolbar-sep" aria-hidden />
          <span className="toolbar-mark">
            <ReverseMark />
            Reverse
          </span>
          <input
            className="doc-name"
            aria-label="Design name"
            value={document?.name ?? ''}
            onChange={(e) => rename(e.target.value)}
            onBlur={() => void persist()}
          />
          <span
            className={`save-status ${statusClass}`}
            title={
              saveStatus === 'error'
                ? saveErrorUserMessage(saveErrorCode, saveErrorMessage)
                : undefined
            }
          >
            {statusText}
          </span>
        </div>

        <div className="toolbar-actions">
          <button
            type="button"
            className="ghost"
            disabled={!canUndo && !pageHistoryCanUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            onClick={onUndo}
          >
            Undo
          </button>
          <button
            type="button"
            className="ghost"
            disabled={!canRedo && !pageHistoryCanRedo}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            onClick={onRedo}
          >
            Redo
          </button>
          <button
            type="button"
            className="ghost"
            title="Find (Ctrl+K)"
            onClick={() => onFind?.()}
          >
            Find
          </button>
          <button
            type="button"
            onClick={() =>
              void persist({ force: saveErrorCode === 'conflict' })
            }
          >
            {saveStatus === 'error' ? 'Retry save' : 'Save'}
          </button>
          <div className="export-wrap" ref={exportRef}>
            <button
              type="button"
              className="primary"
              aria-expanded={exportOpen}
              aria-haspopup="menu"
              onClick={() => setExportOpen((open) => !open)}
            >
              Export
            </button>
            {exportOpen && (
              <div className="export-pop" role="menu">
                <button type="button" role="menuitem" onClick={() => void onExport('png', 2)}>
                  PNG · 2×
                  <span>Current page</span>
                </button>
                <button type="button" role="menuitem" onClick={() => void onExport('png', 1)}>
                  PNG · 1×
                  <span>Current page · document size</span>
                </button>
                <button type="button" role="menuitem" onClick={() => void onExport('jpeg', 2)}>
                  JPG · 2×
                  <span>Current page · smaller file</span>
                </button>
                {pageCount > 1 ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void onExport('png', 2, 'all')}
                  >
                    PNG · All pages
                    <span>{pageCount} files · 2×</span>
                  </button>
                ) : null}
                <button type="button" role="menuitem" onClick={() => void onPdf('flattened')}>
                  PDF · Flattened
                  <span>Current page · faithful raster</span>
                </button>
                {pageCount > 1 ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void onPdf('flattened', 'all')}
                  >
                    PDF · All pages
                    <span>Flattened carousel / multi-page</span>
                  </button>
                ) : null}
                <button type="button" role="menuitem" onClick={() => void onPdf('vector')}>
                  PDF · Vector (limited)
                  <span>Fonts/effects may differ</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    if (!document) return
                    downloadDesignJsonBackup(document)
                    setExportOpen(false)
                  }}
                >
                  JSON backup
                  <span>Recoverable document file</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}

export function ToolRail() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)
  const tool = useEditorStore((s) => s.tool)
  const canvas = useEditorStore((s) => s.canvas)
  const selection = useEditorStore((s) => s.selection)
  const setTool = useEditorStore((s) => s.setTool)
  const snapEnabled = useEditorStore((s) => s.snapEnabled)
  const layoutGuidesVisible = useEditorStore((s) => s.layoutGuidesVisible)
  const setSnapEnabled = useEditorStore((s) => s.setSnapEnabled)
  const setLayoutGuidesVisible = useEditorStore((s) => s.setLayoutGuidesVisible)
  const hasSelection = Boolean(selection && selection.count > 0)
  const multiSelection = Boolean(selection && selection.count > 1)
  const needSelection = 'Select something on the canvas first.'
  const needMulti = 'Select two or more objects to use this.'

  useEffect(() => {
    if (!moreOpen) return
    const onPointer = (event: MouseEvent) => {
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [moreOpen])

  const onTool = (id: ToolId) => {
    if (id === 'image') {
      fileRef.current?.click()
      return
    }
    setTool(id)
  }

  return (
    <aside className="tool-rail" aria-label="Drawing tools">
      <div className="tool-rail-tools" role="toolbar" aria-label="Tools">
        {TOOLS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={tool === item.id ? 'tool active' : 'tool'}
            title={`${item.label} (${item.shortcut})`}
            aria-label={item.label}
            aria-pressed={tool === item.id}
            onClick={() => onTool(item.id)}
          >
            <item.Icon />
          </button>
        ))}
      </div>

      <div className="tool-rail-secondary">
        <label className="bg-label tool-rail-bg" title="Canvas background">
          <span className="sr-only">Canvas background</span>
          <input
            type="color"
            value={normalizeColor(String(canvas?.backgroundColor ?? '#ffffff'))}
            onChange={(e) => setCanvasBackground(e.target.value)}
          />
        </label>
        <button
          type="button"
          className={snapEnabled ? 'tool active' : 'tool'}
          title="Snap to edges and centres (hold Alt to bypass)"
          aria-label="Snap"
          aria-pressed={snapEnabled}
          onClick={() => setSnapEnabled(!snapEnabled)}
        >
          Snap
        </button>
        <button
          type="button"
          className={layoutGuidesVisible ? 'tool active' : 'tool'}
          title="Show centre and safe-margin guides"
          aria-label="Guides"
          aria-pressed={layoutGuidesVisible}
          onClick={() => setLayoutGuidesVisible(!layoutGuidesVisible)}
        >
          Guides
        </button>

        <div className="tool-rail-more" ref={moreRef}>
          <button
            type="button"
            className={moreOpen ? 'tool active' : 'tool'}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            title="Align and edit"
            aria-label="Align and edit"
            onClick={() => setMoreOpen((open) => !open)}
          >
            More
          </button>
          {moreOpen ? (
            <div className="tool-rail-menu" role="menu">
              <button
                type="button"
                role="menuitem"
                disabled={!hasSelection}
                title={!hasSelection ? needSelection : undefined}
                onClick={() => {
                  if (!hasSelection) {
                    showNotice('info', needSelection)
                    return
                  }
                  void duplicateSelection()
                  setMoreOpen(false)
                }}
              >
                Duplicate
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!multiSelection}
                title={!multiSelection ? needMulti : undefined}
                onClick={() => {
                  if (!multiSelection) {
                    showNotice('info', needMulti)
                    return
                  }
                  groupSelection()
                  setMoreOpen(false)
                }}
              >
                Group
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!hasSelection}
                title={!hasSelection ? needSelection : undefined}
                onClick={() => {
                  if (!hasSelection) {
                    showNotice('info', needSelection)
                    return
                  }
                  ungroupSelection()
                  setMoreOpen(false)
                }}
              >
                Ungroup
              </button>
              <hr />
              {(
                [
                  ['left', 'Align left'],
                  ['center', 'Align center'],
                  ['right', 'Align right'],
                  ['top', 'Align top'],
                  ['middle', 'Align middle'],
                  ['bottom', 'Align bottom'],
                  ['distribute-h', 'Distribute H'],
                  ['distribute-v', 'Distribute V'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  role="menuitem"
                  disabled={!hasSelection}
                  title={!hasSelection ? needSelection : undefined}
                  onClick={() => {
                    if (!hasSelection) {
                      showNotice('info', needSelection)
                      return
                    }
                    alignSelection(mode)
                    setMoreOpen(false)
                  }}
                >
                  {label}
                </button>
              ))}
              <hr />
              <button
                type="button"
                role="menuitem"
                disabled={!hasSelection}
                title={!hasSelection ? needSelection : undefined}
                onClick={() => {
                  if (!hasSelection) {
                    showNotice('info', needSelection)
                    return
                  }
                  flipSelection('x')
                  setMoreOpen(false)
                }}
              >
                Flip H
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!hasSelection}
                title={!hasSelection ? needSelection : undefined}
                onClick={() => {
                  if (!hasSelection) {
                    showNotice('info', needSelection)
                    return
                  }
                  flipSelection('y')
                  setMoreOpen(false)
                }}
              >
                Flip V
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!hasSelection}
                title={!hasSelection ? needSelection : undefined}
                onClick={() => {
                  if (!hasSelection) {
                    showNotice('info', needSelection)
                    return
                  }
                  rotateSelection(90)
                  setMoreOpen(false)
                }}
              >
                Rotate 90°
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!hasSelection}
                title={!hasSelection ? needSelection : undefined}
                onClick={() => {
                  if (!hasSelection) {
                    showNotice('info', needSelection)
                    return
                  }
                  copyObjectStyle()
                  setMoreOpen(false)
                  showNotice('success', 'Style copied. Select another object, then Paste style.')
                }}
              >
                Copy style
              </button>
              <button
                type="button"
                role="menuitem"
                disabled={!hasSelection}
                title={!hasSelection ? needSelection : undefined}
                onClick={() => {
                  if (!hasSelection) {
                    showNotice('info', needSelection)
                    return
                  }
                  pasteObjectStyle()
                  setMoreOpen(false)
                }}
              >
                Paste style
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) {
            void addImageFromFile(file).then((result) => {
              if (!result.ok) showNotice('error', result.message)
            })
          }
          e.target.value = ''
          setTool('select')
        }}
      />
    </aside>
  )
}

export function EditorStatusBar() {
  const zoom = useEditorStore((s) => s.zoom)
  const setZoom = useEditorStore((s) => s.setZoom)
  const document = useEditorStore((s) => s.document)
  const dirty = useEditorStore((s) => s.dirty)
  const saveStatus = useEditorStore((s) => s.saveStatus)
  const saveErrorCode = useEditorStore((s) => s.saveErrorCode)
  const selection = useEditorStore((s) => s.selection)
  const preset = PRESETS.find((item) => item.id === document?.presetId)
  const zoomPct = Math.round(zoom * 100)
  const statusText = saveStatusLabel(saveStatus, dirty, saveErrorCode)
  const selectionLabel = !selection
    ? 'No selection'
    : selection.count > 1
      ? `${selection.count} selected`
      : selection.type === 'i-text' || selection.type === 'textbox' || selection.type === 'text'
        ? 'Text · selected'
        : selection.type === 'image'
          ? 'Image · selected'
          : '1 selected'

  return (
    <footer className="editor-status">
      <span className="doc-size">
        {preset?.label ?? 'Custom'}
        {document ? ` · ${document.width} × ${document.height}` : ''}
      </span>
      <span>{selectionLabel}</span>
      <label className="zoom-label">
        <span className="zoom-value">{zoomPct}%</span>
        <input
          type="range"
          min={0.15}
          max={1}
          step={0.05}
          value={zoom}
          aria-label="Zoom"
          onChange={(e) => setZoom(Number(e.target.value))}
        />
      </label>
      <span className="editor-status-save">{statusText}</span>
    </footer>
  )
}

function normalizeColor(value: string): string {
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value
  return '#ffffff'
}
