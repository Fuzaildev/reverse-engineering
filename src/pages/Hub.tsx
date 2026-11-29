import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { DesignPreview } from '../components/DesignPreview'
import { PromptStudio } from '../components/PromptStudio'
import { ReverseMark } from '../components/ReverseMark'
import {
  createEmptyDesign,
  templateToDesign,
  type DesignDocument,
  type TemplateCategory,
} from '../lib/designSchema'
import { deleteDesign, listDesigns, saveDesign } from '../lib/db'
import type { GeneratedDesign } from '../lib/promptDesign'
import { PRESETS, type PresetId } from '../lib/presets'
import { TEMPLATES } from '../templates'

const CATEGORIES: Array<TemplateCategory | 'all'> = [
  'all',
  'Launch',
  'Editorial',
  'Promo',
  'Quote',
  'Story',
  'Thumbnail',
  'Social',
]

function isPresetId(value: string): value is PresetId {
  return PRESETS.some((preset) => preset.id === value)
}

export function Hub() {
  const navigate = useNavigate()
  const [params, setSearchParams] = useSearchParams()
  const searchRef = useRef<HTMLInputElement>(null)
  const [designs, setDesigns] = useState<DesignDocument[]>([])
  const [presetFilter, setPresetFilter] = useState<PresetId | 'all'>('all')
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('all')
  const [query, setQuery] = useState('')
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [queryNotice, setQueryNotice] = useState<string | null>(null)
  const [loadingDesigns, setLoadingDesigns] = useState(true)

  const refresh = async () => {
    setDesigns(await listDesigns())
  }

  useEffect(() => {
    void refresh().finally(() => setLoadingDesigns(false))
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && pendingDelete) {
        setPendingDelete(null)
        return
      }
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      event.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pendingDelete])

  const templates = useMemo(() => {
    const q = query.trim().toLowerCase()
    return TEMPLATES.filter((template) => {
      if (presetFilter !== 'all' && template.presetId !== presetFilter) return false
      if (category !== 'all' && template.category !== category) return false
      if (!q) return true
      const preset = PRESETS.find((p) => p.id === template.presetId)?.label ?? ''
      return [template.name, template.category, template.summary, preset]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [presetFilter, category, query])

  const startBlank = async (presetId: PresetId) => {
    const preset = PRESETS.find((p) => p.id === presetId)!
    const doc = createEmptyDesign(presetId, preset.width, preset.height, `Untitled ${preset.label}`)
    await saveDesign(doc)
    navigate(`/edit/${doc.id}`)
  }

  const startTemplate = async (templateId: string) => {
    const template = TEMPLATES.find((t) => t.id === templateId)
    if (!template) return
    const doc = templateToDesign(template)
    await saveDesign(doc)
    navigate(`/edit/${doc.id}`)
  }

  const startGenerated = async (generated: GeneratedDesign) => {
    await saveDesign(generated.document)
    navigate(`/edit/${generated.document.id}`)
  }

  useEffect(() => {
    const templateId = params.get('template')
    const presetParam = params.get('preset')
    if (!templateId && !presetParam) return

    let cancelled = false

    void (async () => {
      // Allow React Strict Mode remount to cancel the first pass before work starts.
      await Promise.resolve()
      if (cancelled) return

      if (templateId) {
        const template = TEMPLATES.find((item) => item.id === templateId)
        if (!template) {
          setQueryNotice(`Template “${templateId}” was not found.`)
          setSearchParams({}, { replace: true })
          return
        }
        const doc = templateToDesign(template)
        await saveDesign(doc)
        if (cancelled) {
          await deleteDesign(doc.id).catch(() => undefined)
          return
        }
        navigate(`/edit/${doc.id}`, { replace: true })
        return
      }

      if (presetParam) {
        if (!isPresetId(presetParam)) {
          setQueryNotice(`Format “${presetParam}” was not found.`)
          setSearchParams({}, { replace: true })
          return
        }
        const preset = PRESETS.find((item) => item.id === presetParam)!
        const doc = createEmptyDesign(
          preset.id,
          preset.width,
          preset.height,
          `Untitled ${preset.label}`,
        )
        await saveDesign(doc)
        if (cancelled) {
          await deleteDesign(doc.id).catch(() => undefined)
          return
        }
        navigate(`/edit/${doc.id}`, { replace: true })
      }
    })()

    return () => {
      cancelled = true
    }
  }, [params, navigate, setSearchParams])

  const remove = async (id: string) => {
    await deleteDesign(id)
    setPendingDelete(null)
    await refresh()
  }

  return (
    <div className="create">
      <header className="create-bar">
        <Link to="/" className="create-mark">
          <ReverseMark />
          Reverse
        </Link>
        <nav className="create-bar-meta" aria-label="Create">
          <span>{designs.length === 0 ? 'Local workspace' : `${designs.length} saved locally`}</span>
          <Link to="/bulk">Bulk Create</Link>
          <Link to="/validate">Validate</Link>
        </nav>
      </header>

      <div className="create-body">
        <header className="create-intro">
          <h1>What are we making?</h1>
          <p className="create-lede">
            Start blank, reopen recent work, or pick a template. Everything stays in this browser.
          </p>
          {queryNotice ? (
            <p className="create-query-notice" role="status">
              {queryNotice}{' '}
              <button type="button" className="ghost" onClick={() => setQueryNotice(null)}>
                Dismiss
              </button>
            </p>
          ) : null}
        </header>

        <section className="create-section create-section-lead">
          <div className="create-section-head">
            <h2>Start with a format</h2>
          </div>
          <div className="preset-grid">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="preset-card"
                data-preset={preset.id}
                onClick={() => void startBlank(preset.id)}
              >
                <div className="preset-frame" data-preset={preset.id}>
                  <span className="preset-plus" aria-hidden>
                    +
                  </span>
                  <span className="preset-ratio">{preset.description}</span>
                </div>
                <div className="preset-copy">
                  <strong>{preset.label}</strong>
                  <span className="preset-size">
                    {preset.width} × {preset.height}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="create-section">
          <div className="create-section-head">
            <div>
              <h2>Recent designs</h2>
              <p className="create-section-note">Saved in this browser</p>
            </div>
          </div>
          {loadingDesigns ? (
            <p className="muted" role="status">
              Loading your local designs…
            </p>
          ) : designs.length === 0 ? (
            <div className="create-empty-card">
              <strong>Nothing saved yet</strong>
              <p>Open a blank size or customize a template. It will show up here after the first save.</p>
            </div>
          ) : (
            <div className="design-grid">
              {designs.map((design) => (
                <article key={design.id} className="design-card">
                  <Link to={`/edit/${design.id}`} className="design-thumb-link">
                    {design.objects.length > 0 ? (
                      <DesignPreview
                        className="design-preview"
                        width={design.width}
                        height={design.height}
                        background={design.background}
                        objects={design.objects}
                        title={design.name}
                      />
                    ) : (
                      <div
                        className="design-preview design-preview-empty"
                        style={{ background: design.background }}
                      >
                        <span>Blank</span>
                      </div>
                    )}
                  </Link>
                  <div className="design-meta">
                    <strong>{design.name}</strong>
                    <Link className="design-bulk-link" to={`/bulk?master=${design.id}`}>
                      Bulk Create
                    </Link>
                    <span className="muted">
                      {design.width} × {design.height} · {formatUpdated(design.updatedAt)}
                    </span>
                    <div className="design-actions">
                      <Link to={`/edit/${design.id}`}>Open</Link>
                      {pendingDelete === design.id ? (
                        <>
                          <button
                            type="button"
                            className="ghost danger"
                            onClick={() => void remove(design.id)}
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            className="ghost"
                            onClick={() => setPendingDelete(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="ghost danger"
                          onClick={() => setPendingDelete(design.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="create-section">
          <PromptStudio onOpen={startGenerated} compact />
        </section>

        <section className="create-section create-section-last">
          <div className="create-section-head">
            <div>
              <h2>Templates</h2>
              <p className="create-section-note">
                {templates.length} of {TEMPLATES.length} · press / to search
              </p>
            </div>
            <label className="template-search">
              <span className="sr-only">Search templates</span>
              <input
                ref={searchRef}
                value={query}
                placeholder="Search name, format, or use"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>
          <div className="filter-row" role="group" aria-label="Template formats">
            <button
              type="button"
              aria-pressed={presetFilter === 'all'}
              className={presetFilter === 'all' ? 'filter active' : 'filter'}
              onClick={() => setPresetFilter('all')}
            >
              All formats
            </button>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={presetFilter === p.id}
                className={presetFilter === p.id ? 'filter active' : 'filter'}
                onClick={() => setPresetFilter(p.id)}
              >
                {p.label.replace('Instagram ', '').replace('YouTube ', '').replace('X / Twitter ', 'X ')}
              </button>
            ))}
          </div>
          <div className="filter-row filter-row-categories" role="group" aria-label="Template categories">
            {CATEGORIES.map((item) => (
              <button
                key={item}
                type="button"
                aria-pressed={category === item}
                className={category === item ? 'filter active' : 'filter'}
                onClick={() => setCategory(item)}
              >
                {item === 'all' ? 'All uses' : item}
              </button>
            ))}
          </div>
          {templates.length === 0 ? (
            <p className="create-empty">No templates match that search. Clear a filter and try again.</p>
          ) : (
            <div className="template-grid">
              {templates.map((template) => {
                const preset = PRESETS.find((p) => p.id === template.presetId)
                return (
                  <button
                    key={template.id}
                    type="button"
                    className="template-card"
                    data-preset={template.presetId}
                    onClick={() => void startTemplate(template.id)}
                  >
                    <div className="template-visual">
                      <DesignPreview
                        className="template-preview"
                        width={template.document.width}
                        height={template.document.height}
                        background={template.document.background}
                        objects={template.document.objects}
                        title={template.name}
                      />
                      <span className="template-open">Open</span>
                    </div>
                    <div className="template-meta">
                      <strong>{template.name}</strong>
                      <span>
                        {template.category}
                        {preset ? ` · ${preset.label}` : ''}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function formatUpdated(timestamp: number) {
  const minutes = Math.round((Date.now() - timestamp) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 14) return `${days}d ago`
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
