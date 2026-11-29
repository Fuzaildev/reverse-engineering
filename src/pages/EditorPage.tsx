import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FabricCanvas } from '../canvas/FabricCanvas'
import { CommandPalette } from '../components/CommandPalette'
import { CompositionLab } from '../components/CompositionLab'
import { Inspector } from '../components/Inspector'
import { LayersPanel } from '../components/LayersPanel'
import { PagesPanel } from '../components/PagesPanel'
import { TemplateStudio } from '../components/TemplateStudio'
import { EditorStatusBar, Toolbar, ToolRail } from '../components/Toolbar'
import type { DesignDocument } from '../lib/designSchema'
import { openDesign, type DesignOpenResult } from '../lib/db'
import { downloadOriginalDesignRecord, saveErrorUserMessage } from '../lib/designSave'
import {
  bindDesignSaveBroadcast,
  flushPendingSave,
  useEditorStore,
} from '../store/editorStore'

type PanelTab = 'design' | 'layout' | 'dna' | 'layers'

const PANEL_TABS: { id: PanelTab; label: string }[] = [
  { id: 'design', label: 'Design' },
  { id: 'layout', label: 'Layout' },
  { id: 'dna', label: 'DNA' },
  { id: 'layers', label: 'Layers' },
]

const COMPACT_QUERY = '(max-width: 900px)'

export function EditorPage() {
  const { id } = useParams()
  const [design, setDesign] = useState<DesignDocument | null>(null)
  const [loadFailure, setLoadFailure] = useState<Extract<
    DesignOpenResult,
    { status: 'missing' | 'migration_failed' }
  > | null>(null)
  const [findOpen, setFindOpen] = useState(false)
  const [panel, setPanel] = useState<PanelTab>('design')
  const [panelOpen, setPanelOpen] = useState(true)
  const [compact, setCompact] = useState(false)
  const setDocument = useEditorStore((s) => s.setDocument)
  const externalConflict = useEditorStore((s) => s.externalConflict)
  const saveStatus = useEditorStore((s) => s.saveStatus)
  const saveErrorCode = useEditorStore((s) => s.saveErrorCode)
  const saveErrorMessage = useEditorStore((s) => s.saveErrorMessage)
  const persist = useEditorStore((s) => s.persist)
  const acknowledgeExternalConflict = useEditorStore((s) => s.acknowledgeExternalConflict)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const meta = event.ctrlKey || event.metaKey
      if (meta && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setFindOpen(true)
        return
      }
      if (event.key === 'Escape' && compact && panelOpen) {
        event.preventDefault()
        setPanelOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [compact, panelOpen])

  useEffect(() => {
    return bindDesignSaveBroadcast()
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia(COMPACT_QUERY)
    const apply = () => {
      const next = mq.matches
      setCompact(next)
      setPanelOpen(!next)
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [])

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const state = useEditorStore.getState()
      if (
        state.dirty ||
        state.saveStatus === 'pending' ||
        state.saveStatus === 'saving'
      ) {
        event.preventDefault()
        event.returnValue = ''
        void flushPendingSave()
      }
    }
    const onPageHide = () => {
      void flushPendingSave()
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [])

  useEffect(() => {
    let alive = true
    const load = async () => {
      if (!id) {
        setLoadFailure({ status: 'missing' })
        return
      }
      const opened = await openDesign(id)
      if (!alive) return
      if (opened.status === 'ok') {
        setLoadFailure(null)
        setDesign(opened.document)
        setDocument(opened.document)
        return
      }
      setDesign(null)
      setDocument(null)
      setLoadFailure(opened)
    }
    void load()
    return () => {
      alive = false
      void flushPendingSave()
      setDocument(null)
    }
  }, [id, setDocument])

  if (loadFailure?.status === 'migration_failed') {
    return (
      <div className="loading-shell">
        <div className="loading-panel" role="alert">
          <h1>Could not open this design</h1>
          <p>
            Migration or validation failed. The original record is still in local storage and has
            not been overwritten.
          </p>
          <p className="muted">{loadFailure.message}</p>
          <div className="save-conflict-actions">
            <button
              type="button"
              className="primary"
              onClick={() =>
                downloadOriginalDesignRecord(loadFailure.originalRecord, loadFailure.id)
              }
            >
              Download original JSON
            </button>
            <Link to="/create" className="landing-cta">
              Back to create
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (loadFailure?.status === 'missing') {
    return (
      <div className="loading-shell">
        <div className="loading-panel">
          <h1>{id ? 'Design not found' : 'Missing design id'}</h1>
          <Link to="/create" className="landing-cta">
            Back to create
          </Link>
        </div>
      </div>
    )
  }

  if (!design) {
    return (
      <div className="loading-shell">
        <p>Loading design…</p>
      </div>
    )
  }

  const sheetOpen = !compact || panelOpen

  return (
    <div className="editor-shell">
      <Toolbar onFind={() => setFindOpen(true)} />
      {externalConflict ? (
        <div className="save-conflict-banner" role="alert">
          <p>{saveErrorUserMessage('conflict', saveErrorMessage)}</p>
          <div className="save-conflict-actions">
            <button
              type="button"
              onClick={() => {
                window.location.reload()
              }}
            >
              Reload other version
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                acknowledgeExternalConflict()
                void persist({ force: true })
              }}
            >
              Overwrite with this tab
            </button>
          </div>
        </div>
      ) : null}
      {!externalConflict && saveStatus === 'error' ? (
        <div className="save-error-banner" role="alert">
          <p>{saveErrorUserMessage(saveErrorCode, saveErrorMessage)}</p>
          <div className="save-conflict-actions">
            <button type="button" className="primary" onClick={() => void persist()}>
              Retry save
            </button>
          </div>
        </div>
      ) : null}
      <div className={`editor-body${compact ? ' is-compact' : ''}`}>
        <ToolRail />
        <main className="editor-main">
          <FabricCanvas design={design} />
          <PagesPanel />
        </main>
        {compact && panelOpen ? (
          <button
            type="button"
            className="panel-sheet-backdrop"
            aria-label="Close panel"
            onClick={() => setPanelOpen(false)}
          />
        ) : null}
        <aside
          className={`side-panel${sheetOpen ? ' is-open' : ' is-collapsed'}`}
          aria-label="Editor panel"
        >
          {compact ? (
            <div className="panel-sheet-bar">
              <button
                type="button"
                className="panel-sheet-toggle"
                aria-expanded={sheetOpen}
                onClick={() => setPanelOpen((open) => !open)}
              >
                {sheetOpen ? 'Hide panel' : 'Show panel'}
              </button>
              {sheetOpen ? (
                <span className="panel-sheet-label">
                  {PANEL_TABS.find((tab) => tab.id === panel)?.label}
                </span>
              ) : null}
            </div>
          ) : null}
          {sheetOpen ? (
            <>
              <div
                className="panel-tabs"
                role="tablist"
                aria-label="Editor panels"
                onKeyDown={(event) => {
                  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
                  event.preventDefault()
                  const current = PANEL_TABS.findIndex((tab) => tab.id === panel)
                  if (current < 0) return
                  const delta = event.key === 'ArrowRight' ? 1 : -1
                  const next = PANEL_TABS[(current + delta + PANEL_TABS.length) % PANEL_TABS.length]
                  setPanel(next.id)
                  if (compact) setPanelOpen(true)
                  queueMicrotask(() => {
                    document.getElementById(`editor-tab-${next.id}`)?.focus()
                  })
                }}
              >
                {PANEL_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`editor-tab-${tab.id}`}
                    aria-selected={panel === tab.id}
                    aria-controls={`editor-panel-${tab.id}`}
                    tabIndex={panel === tab.id ? 0 : -1}
                    className={panel === tab.id ? 'panel-tab is-active' : 'panel-tab'}
                    onClick={() => {
                      setPanel(tab.id)
                      if (compact) setPanelOpen(true)
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div
                className="panel-scroll"
                role="tabpanel"
                id={`editor-panel-${panel}`}
                aria-labelledby={`editor-tab-${panel}`}
              >
                {panel === 'design' ? <Inspector /> : null}
                {panel === 'layout' ? <TemplateStudio /> : null}
                {panel === 'dna' ? <CompositionLab /> : null}
                {panel === 'layers' ? <LayersPanel /> : null}
              </div>
            </>
          ) : null}
        </aside>
      </div>
      <EditorStatusBar />
      <CommandPalette open={findOpen} onClose={() => setFindOpen(false)} />
    </div>
  )
}
