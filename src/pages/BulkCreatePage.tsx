import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { DesignPreview } from '../components/DesignPreview'
import { ReverseMark } from '../components/ReverseMark'
import {
  autoMapColumns,
  buildBatchQaReport,
  collectBulkFieldTargets,
  failedRowIndexes,
  generateBatchVariants,
  mappingCoverage,
  parseTabularText,
  validateBulkRows,
  type BatchQaReport,
  type BulkColumnMapping,
  type BulkFieldTarget,
} from '../lib/bulkCreate'
import type { DesignDocument } from '../lib/designSchema'
import { getDesign, listDesigns, saveDesign } from '../lib/db'
import { PRESETS, type PresetId } from '../lib/presets'
import { mapWithConcurrency } from '../lib/asyncPool'

type Step = 'master' | 'data' | 'map' | 'preview' | 'report'

const SAMPLE_CSV = `headline,offer,cta
Spring archive,40% off,Shop now
Night session,Doors 19:00,RSVP
Quiet issue,Vol. 12,Read more`

export function BulkCreatePage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [step, setStep] = useState<Step>('master')
  const [designs, setDesigns] = useState<DesignDocument[]>([])
  const [master, setMaster] = useState<DesignDocument | null>(null)
  const [paste, setPaste] = useState(SAMPLE_CSV)
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<Record<string, string>[]>([])
  const [importWarnings, setImportWarnings] = useState<string[]>([])
  const [targets, setTargets] = useState<BulkFieldTarget[]>([])
  const [mapping, setMapping] = useState<BulkColumnMapping>({})
  const [presetIds, setPresetIds] = useState<PresetId[]>(['ig-post'])
  const [previewCount, setPreviewCount] = useState(3)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [statusTone, setStatusTone] = useState<'info' | 'error' | 'success'>('info')
  const [report, setReport] = useState<BatchQaReport | null>(null)
  const [lastFailedRows, setLastFailedRows] = useState<number[]>([])
  const [masterNotice, setMasterNotice] = useState<string | null>(null)
  const [loadingDesigns, setLoadingDesigns] = useState(true)

  useEffect(() => {
    void listDesigns()
      .then(setDesigns)
      .finally(() => setLoadingDesigns(false))
  }, [])

  useEffect(() => {
    const id = params.get('master')
    if (!id) return
    void getDesign(id).then((doc) => {
      if (!doc) {
        setMasterNotice(
          'That master design wasn’t found in this browser. Pick another saved design below.',
        )
        return
      }
      setMasterNotice(null)
      selectMaster(doc)
    })
  }, [params])

  const coverage = useMemo(
    () => mappingCoverage(targets, mapping),
    [targets, mapping],
  )

  const previewDocs = useMemo(() => {
    if (!master || rows.length === 0 || targets.length === 0) return []
    const count = Math.min(previewCount, rows.length)
    const variants = generateBatchVariants({
      master,
      rows: rows.slice(0, count),
      targets,
      mapping,
      presetIds: presetIds.slice(0, 1),
      rowIndexes: Array.from({ length: count }, (_, i) => i),
    })
    return variants
  }, [master, rows, targets, mapping, previewCount, presetIds])

  const rowIssues = useMemo(
    () => validateBulkRows(rows, targets, mapping),
    [rows, targets, mapping],
  )

  function selectMaster(doc: DesignDocument) {
    setMaster(doc)
    const nextTargets = collectBulkFieldTargets(doc)
    setTargets(nextTargets)
    setPresetIds([doc.presetId])
    setReport(null)
    setStep('data')
  }

  function parseData() {
    const table = parseTabularText(paste)
    setHeaders(table.headers)
    setRows(table.rows)
    setImportWarnings(table.warnings)
    if (table.headers.length && targets.length) {
      setMapping(autoMapColumns(targets, table.headers))
    }
    if (table.rows.length) setStep('map')
  }

  function togglePreset(id: PresetId) {
    setPresetIds((current) => {
      if (current.includes(id)) {
        if (current.length === 1) return current
        return current.filter((item) => item !== id)
      }
      return [...current, id]
    })
  }

  async function runGenerate(rowIndexes?: number[]) {
    if (!master) return
    if (coverage.mapped === 0) {
      setStatusTone('error')
      setStatus('Map at least one spreadsheet column to a design field before generating.')
      return
    }
    setBusy(true)
    setStatusTone('info')
    setStatus('Generating variants…')
    try {
      const variants = generateBatchVariants({
        master,
        rows,
        targets,
        mapping,
        presetIds,
        rowIndexes,
        namePrefix: master.name,
      })
      setStatus(`Saving ${variants.length} designs…`)
      await mapWithConcurrency(variants, 4, async (variant) => {
        await saveDesign(variant.document)
        return variant.document.id
      })
      const nextReport = buildBatchQaReport(variants)
      setReport(nextReport)
      setLastFailedRows(failedRowIndexes(nextReport))
      setStatusTone(nextReport.failed > 0 ? 'error' : 'success')
      setStatus(
        nextReport.failed > 0
          ? `Saved ${nextReport.total} designs. ${nextReport.passed} look clean; ${nextReport.failed} need a quick check.`
          : `Saved ${nextReport.total} designs. All passed the local quality check.`,
      )
      setStep('report')
      setDesigns(await listDesigns())
    } catch (error) {
      setStatusTone('error')
      setStatus(
        error instanceof Error
          ? error.message
          : 'Couldn’t finish bulk create. Free some browser storage and try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  const mapBlockedReason =
    coverage.mapped === 0
      ? 'Map at least one column to a field first.'
      : targets.length === 0
        ? 'This master has no mappable text fields. Open it in the editor and name layers, or pick another design.'
        : undefined

  return (
    <div className="create bulk-create">
      <header className="create-bar">
        <Link to="/create" className="create-mark">
          <ReverseMark />
          Reverse
        </Link>
        <nav className="create-bar-meta" aria-label="Bulk Create">
          <span>Bulk Create</span>
          <Link to="/create">Library</Link>
        </nav>
      </header>

      <div className="create-body">
        <header className="create-intro">
          <p className="landing-kicker">Campaign</p>
          <h1>Bulk Create</h1>
          <p className="create-lede">
            Map spreadsheet rows onto a master design. Variants are saved locally; the master
            stays untouched. Design QA runs on every output.
          </p>
        </header>

        <ol className="bulk-steps" aria-label="Bulk create steps">
          {(
            [
              ['master', 'Master'],
              ['data', 'Data'],
              ['map', 'Map'],
              ['preview', 'Preview'],
              ['report', 'Report'],
            ] as const
          ).map(([id, label]) => (
            <li key={id} className={step === id ? 'is-active' : undefined}>
              <button
                type="button"
                disabled={
                  (id === 'data' && !master) ||
                  (id === 'map' && rows.length === 0) ||
                  (id === 'preview' && rows.length === 0) ||
                  (id === 'report' && !report)
                }
                onClick={() => setStep(id)}
              >
                {label}
              </button>
            </li>
          ))}
        </ol>

        {step === 'master' ? (
          <section className="create-section">
            <h2>Choose master design</h2>
            <p className="create-section-note">
              Prefer designs with named layers (field keys) or clear roles like headline / cta.
            </p>
            {masterNotice ? (
              <p className="ui-notice ui-notice-inline ui-notice-warning" role="status">
                {masterNotice}
              </p>
            ) : null}
            {loadingDesigns ? (
              <p className="muted">Loading your local designs…</p>
            ) : designs.length === 0 ? (
              <div className="create-empty-card">
                <strong>No saved designs yet</strong>
                <p>
                  Open the library, create or customize a layout, then come back here to multiply it
                  across rows.
                </p>
                <Link to="/create" className="landing-text-link">
                  Go to library
                </Link>
              </div>
            ) : (
              <div className="bulk-master-grid">
                {designs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    className={`bulk-master-card ${master?.id === doc.id ? 'is-active' : ''}`}
                    onClick={() => {
                      setMasterNotice(null)
                      selectMaster(doc)
                    }}
                  >
                    <DesignPreview
                      width={doc.width}
                      height={doc.height}
                      background={doc.background}
                      objects={doc.objects}
                      className="bulk-master-preview"
                      fit="meet"
                      title={doc.name}
                    />
                    <strong>{doc.name}</strong>
                    <span>
                      {doc.width}×{doc.height} · {doc.pages?.length ?? 1}{' '}
                      {(doc.pages?.length ?? 1) === 1 ? 'page' : 'pages'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {step === 'data' && master ? (
          <section className="create-section">
            <h2>Paste CSV / TSV</h2>
            <p className="create-section-note">
              Master: <strong>{master.name}</strong> · {targets.length} mappable fields
            </p>
            {targets.length === 0 ? (
              <p className="ui-notice ui-notice-inline ui-notice-warning" role="status">
                This design doesn’t expose mappable text fields yet. Edit it in the library (name
                layers or keep headline / CTA roles), then choose it again.
              </p>
            ) : null}
            <textarea
              className="bulk-paste"
              rows={12}
              value={paste}
              onChange={(event) => setPaste(event.target.value)}
              spellCheck={false}
              aria-label="CSV or TSV data"
            />
            <div className="bulk-actions">
              <button type="button" className="primary" onClick={parseData}>
                Parse table
              </button>
              <button type="button" onClick={() => setPaste(SAMPLE_CSV)}>
                Load sample
              </button>
            </div>
            {importWarnings.length > 0 ? (
              <ul className="bulk-warnings">
                {importWarnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {step === 'map' && master ? (
          <section className="create-section">
            <h2>Map columns → fields</h2>
            <p className="create-section-note">
              {coverage.mapped}/{coverage.total} fields mapped · {rows.length} rows
            </p>
            <div className="bulk-map-table">
              {targets.map((target) => (
                <label key={target.key} className="bulk-map-row">
                  <span>
                    <strong>{target.key}</strong>
                    <em>
                      {target.kind} · {target.role}
                    </em>
                  </span>
                  <select
                    value={mapping[target.key] ?? ''}
                    onChange={(event) =>
                      setMapping((current) => ({
                        ...current,
                        [target.key]: event.target.value || null,
                      }))
                    }
                  >
                    <option value="">— skip —</option>
                    {headers.map((header) => (
                      <option key={header} value={header}>
                        {header}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <h3 className="bulk-subhead">Output formats</h3>
            <div className="filter-row" role="group" aria-label="Output presets">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={presetIds.includes(preset.id) ? 'filter active' : 'filter'}
                  aria-pressed={presetIds.includes(preset.id)}
                  onClick={() => togglePreset(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {rowIssues.issues.length > 0 ? (
              <ul className="bulk-warnings">
                {rowIssues.issues.slice(0, 8).map((issue) => (
                  <li key={`${issue.rowIndex}-${issue.fieldKey}-${issue.message}`}>
                    Row {issue.rowIndex + 1}: {issue.message}
                  </li>
                ))}
              </ul>
            ) : null}

            {coverage.mapped === 0 ? (
              <p className="ui-notice ui-notice-inline ui-notice-info" role="status">
                Map at least one spreadsheet column to a design field, then you can preview.
              </p>
            ) : null}

            <div className="bulk-actions">
              <button
                type="button"
                className="primary"
                disabled={coverage.mapped === 0}
                title={mapBlockedReason}
                onClick={() => setStep('preview')}
              >
                Preview rows
              </button>
              <button
                type="button"
                onClick={() => setMapping(autoMapColumns(targets, headers))}
              >
                Auto-map
              </button>
            </div>
          </section>
        ) : null}

        {step === 'preview' && master ? (
          <section className="create-section">
            <h2>Preview</h2>
            <label className="bulk-preview-count">
              Rows to preview
              <input
                type="number"
                min={1}
                max={Math.min(10, rows.length)}
                value={previewCount}
                onChange={(event) => setPreviewCount(Number(event.target.value))}
              />
            </label>
            <div className="bulk-preview-grid">
              {previewDocs.map((variant) => (
                <figure key={`${variant.rowIndex}-${variant.presetId}`} className="bulk-preview-card">
                  <DesignPreview
                    width={variant.document.width}
                    height={variant.document.height}
                    background={variant.document.background}
                    objects={variant.document.objects}
                    fit="meet"
                    title={variant.document.name}
                  />
                  <figcaption>
                    Row {variant.rowIndex + 1} · {variant.presetId}
                  </figcaption>
                </figure>
              ))}
            </div>
            <div className="bulk-actions">
              <button
                type="button"
                className="primary"
                disabled={busy || coverage.mapped === 0}
                title={coverage.mapped === 0 ? mapBlockedReason : undefined}
                onClick={() => void runGenerate()}
              >
                {busy ? 'Working…' : `Generate ${rows.length} × ${presetIds.length}`}
              </button>
              <button type="button" onClick={() => setStep('map')}>
                Back to mapping
              </button>
            </div>
            {status ? (
              <p className={`bulk-status bulk-status-${statusTone}`} role="status">
                {status}
              </p>
            ) : null}
          </section>
        ) : null}

        {step === 'report' && report ? (
          <section className="create-section">
            <h2>Batch QA report</h2>
            <p className="create-section-note">
              {report.passed} passed · {report.failed} with errors · {report.total} total
            </p>
            <div className="bulk-report-list">
              {report.entries.map((entry) => (
                <article
                  key={entry.designId}
                  className={`bulk-report-row ${entry.failed ? 'is-failed' : ''}`}
                >
                  <div>
                    <strong>{entry.name}</strong>
                    <span>
                      row {entry.rowIndex + 1} · {entry.presetId} · {entry.qa.errorCount}e /{' '}
                      {entry.qa.warningCount}w
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/edit/${entry.designId}`)}
                  >
                    Open
                  </button>
                </article>
              ))}
            </div>
            <div className="bulk-actions">
              {lastFailedRows.length > 0 ? (
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() => void runGenerate(lastFailedRows)}
                >
                  Regenerate failed rows ({lastFailedRows.length})
                </button>
              ) : null}
              <button type="button" onClick={() => navigate('/create')}>
                Back to library
              </button>
            </div>
            {status ? (
              <p className={`bulk-status bulk-status-${statusTone}`} role="status">
                {status}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  )
}
