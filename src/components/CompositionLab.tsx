import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { selectObjectsByIds } from '../lib/advancedEdit'
import { loadBrandKit } from '../lib/brandKit'
import {
  analyzeBalance,
  annotateDocumentRoles,
  buildReflowPack,
  extractDNA,
  inventHierarchyTwin,
  loadDNAFromClipboard,
  saveDNAToClipboard,
  transplantDNA,
  type CompositionDNA,
  type ReflowResult,
} from '../lib/compositionLab'
import {
  analyzeDesignQa,
  applyQaFix,
  type DesignIssue,
  type DesignQaReport,
} from '../lib/designQa'
import { saveDesign } from '../lib/db'
import { exportDataUrl, hydrateCanvas, serializeCanvas } from '../lib/fabricBridge'
import { useEditorStore } from '../store/editorStore'

type LabTab = 'structure' | 'balance' | 'quality' | 'brand'

const IGNORE_KEY = 'reverse.qa.ignored'

function loadIgnoredIds(): Set<string> {
  try {
    const raw = localStorage.getItem(IGNORE_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as string[]
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set()
  }
}

function saveIgnoredIds(ids: Set<string>) {
  localStorage.setItem(IGNORE_KEY, JSON.stringify([...ids]))
}

export function CompositionLab() {
  const navigate = useNavigate()
  const canvas = useEditorStore((s) => s.canvas)
  const document = useEditorStore((s) => s.document)
  const balanceVisible = useEditorStore((s) => s.balanceVisible)
  const hauntDataUrl = useEditorStore((s) => s.hauntDataUrl)
  const setBalanceVisible = useEditorStore((s) => s.setBalanceVisible)
  const setHauntDataUrl = useEditorStore((s) => s.setHauntDataUrl)
  const setDocument = useEditorStore((s) => s.setDocument)
  const markDirty = useEditorStore((s) => s.markDirty)
  const beginBatch = useEditorStore((s) => s.beginBatch)
  const endBatch = useEditorStore((s) => s.endBatch)
  const history = useEditorStore((s) => s.history)
  const [savedDNA, setSavedDNA] = useState<CompositionDNA | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [tick, setTick] = useState(0)
  const [lastPack, setLastPack] = useState<ReflowResult[] | null>(null)
  const [tab, setTab] = useState<LabTab>('quality')
  const [ignoredIds, setIgnoredIds] = useState<Set<string>>(() => loadIgnoredIds())
  const [brandKit] = useState(() => loadBrandKit())

  useEffect(() => {
    setSavedDNA(loadDNAFromClipboard())
  }, [])

  useEffect(() => {
    if (!canvas) return
    const bump = () => setTick((n) => n + 1)
    canvas.on('object:modified', bump)
    canvas.on('object:added', bump)
    canvas.on('object:removed', bump)
    return () => {
      canvas.off('object:modified', bump)
      canvas.off('object:added', bump)
      canvas.off('object:removed', bump)
    }
  }, [canvas])

  const live = useMemo(() => {
    if (!canvas || !document) return null
    void tick
    const doc = serializeCanvas(canvas, document)
    const dna = extractDNA(doc)
    const qa = analyzeDesignQa(doc, { brandKit, ignoredIssueIds: ignoredIds })
    return { doc, dna, balance: analyzeBalance(doc), qa }
  }, [canvas, document, tick, brandKit, ignoredIds])

  const replaceOnCanvas = async (nextDoc: NonNullable<typeof document>) => {
    if (!canvas) return
    beginBatch()
    try {
      await hydrateCanvas(canvas, nextDoc)
      setDocument(nextDoc)
      markDirty()
    } finally {
      endBatch()
    }
    history?.commit()
    history?.syncSelection()
  }

  const captureHaunt = () => {
    if (!canvas || !document) return
    const url = exportDataUrl(canvas, 'png', 1, document.width)
    setHauntDataUrl(url)
    setStatus('Haunt locked — ghost of this frame sits under the canvas.')
  }

  const copyDNA = () => {
    if (!live) return
    saveDNAToClipboard(live.dna)
    setSavedDNA(live.dna)
    setStatus(
      `DNA v${live.dna.version} copied · ${live.dna.composition.length} genes · ${live.dna.relationships.length} relationships`,
    )
  }

  const autoRoles = async () => {
    if (!canvas || !document) return
    const current = serializeCanvas(canvas, document)
    const next = annotateDocumentRoles(current)
    await replaceOnCanvas(next)
    setStatus('Roles inferred from type, size, and position.')
  }

  const reflowPack = async () => {
    if (!canvas || !document) return
    setBusy(true)
    setStatus('Building Reflow Pack…')
    try {
      await useEditorStore.getState().persist()
      const current = serializeCanvas(canvas, document)
      const pack = buildReflowPack(current)
      for (const variant of pack.variants) {
        await saveDesign(variant)
      }
      setLastPack(pack.results)
      const warningCount = pack.results.reduce((sum, result) => sum + result.warnings.length, 0)
      setStatus(
        `Reflow Pack saved · ${pack.variants.length} sizes · ${warningCount} warning${warningCount === 1 ? '' : 's'}. Opening first variant.`,
      )
      if (pack.variants[0]) navigate(`/edit/${pack.variants[0].id}`)
    } finally {
      setBusy(false)
    }
  }

  const twin = async () => {
    if (!canvas || !document) return
    const current = serializeCanvas(canvas, document)
    const next = inventHierarchyTwin(current)
    await saveDesign(next)
    setStatus('Hierarchy Twin saved — inverted weight + mirrored accents.')
    navigate(`/edit/${next.id}`)
  }

  const applyDNA = async () => {
    const dna = loadDNAFromClipboard()
    if (!dna || !canvas || !document) {
      setStatus('No DNA on this device yet. Copy DNA from a design first.')
      return
    }
    const current = serializeCanvas(canvas, document)
    const next = transplantDNA(dna, current)
    await replaceOnCanvas(next)
    setStatus('Structure transplant complete — DNA layout, your copy.')
  }

  const ignoreIssue = (issue: DesignIssue) => {
    const next = new Set(ignoredIds)
    next.add(issue.id)
    setIgnoredIds(next)
    saveIgnoredIds(next)
    setStatus(`Ignored “${issue.title}”.`)
  }

  const clearIgnored = () => {
    setIgnoredIds(new Set())
    saveIgnoredIds(new Set())
    setStatus('Cleared ignored QA findings.')
  }

  const fixIssue = async (issue: DesignIssue) => {
    if (!canvas || !document || !live) return
    const current = serializeCanvas(canvas, document)
    const next = applyQaFix(current, issue)
    if (!next) {
      setStatus('No automatic fix for this finding.')
      return
    }
    await replaceOnCanvas(next)
    setStatus(`Applied fix: ${issue.fixAction}`)
  }

  if (!document || !live) {
    return (
      <section className="comp-lab">
        <h2>Composition Lab</h2>
        <p className="muted">Open a design to read its DNA.</p>
      </section>
    )
  }

  const warningPreview = lastPack?.flatMap((result) =>
    result.warnings.map((warning) => ({
      preset: result.targetPresetId,
      ...warning,
    })),
  )

  const openIssues = live.qa.issues.filter((issue) => issue.status === 'open')

  return (
    <section className="comp-lab">
      <h2>Composition Lab</h2>
      <p className="comp-lab-lede">
        DNA v2 + deterministic Design QA — measured geometry, explainable findings, no silent
        distortion.
      </p>

      <div className="lab-tabs" role="tablist" aria-label="Composition Lab panels">
        {(
          [
            ['structure', 'Structure'],
            ['balance', 'Balance'],
            ['quality', 'Quality'],
            ['brand', 'Brand'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'active' : undefined}
            onClick={() => setTab(id)}
          >
            {label}
            {id === 'quality' && live.qa.errorCount + live.qa.warningCount > 0
              ? ` (${live.qa.errorCount + live.qa.warningCount})`
              : ''}
          </button>
        ))}
      </div>

      <div className="comp-lab-actions">
        <button type="button" className="comp-lab-primary" disabled={busy} onClick={() => void reflowPack()}>
          {busy ? 'Packing…' : 'Reflow Pack'}
        </button>
        <button type="button" onClick={() => void twin()}>
          Hierarchy Twin
        </button>
        <button type="button" onClick={copyDNA}>
          Copy DNA
        </button>
        <button
          type="button"
          onClick={() => void applyDNA()}
          disabled={!savedDNA}
          title={
            savedDNA
              ? 'Apply the copied DNA to this layout'
              : 'Copy DNA from a layout first, then transplant it here.'
          }
        >
          Transplant DNA
        </button>
        {!savedDNA ? (
          <p className="comp-lab-hint">Copy DNA on a layout first, then transplant it here.</p>
        ) : null}
        <button type="button" onClick={() => void autoRoles()}>
          Infer roles
        </button>
        <button type="button" onClick={captureHaunt}>
          {hauntDataUrl ? 'Refresh Haunt' : 'Haunt frame'}
        </button>
        {hauntDataUrl ? (
          <button type="button" className="ghost" onClick={() => setHauntDataUrl(null)}>
            Clear Haunt
          </button>
        ) : null}
        <button
          type="button"
          className={balanceVisible ? 'active-toggle' : undefined}
          onClick={() => setBalanceVisible(!balanceVisible)}
        >
          {balanceVisible ? 'Hide radar' : 'Show radar'}
        </button>
      </div>

      {tab === 'structure' ? (
        <div className="lab-panel">
          <ul className="dna-genes">
            {live.dna.composition.slice(0, 12).map((gene) => (
              <li key={gene.sourceNodeId}>
                <span className={`role-pill role-${gene.role}`}>{gene.role}</span>
                <span>
                  {gene.nodeType}
                  {live.dna.content[gene.contentRef]?.kind === 'text'
                    ? ` · ${String((live.dna.content[gene.contentRef] as { text: string }).text).slice(0, 22)}`
                    : ''}
                </span>
                <em>{Math.round(gene.mass * 1000)}</em>
              </li>
            ))}
          </ul>
          <p className="comp-lab-dna-note">
            DNA v{live.dna.version} · {live.dna.composition.length} genes ·{' '}
            {live.dna.relationships.length} relationships
          </p>
          {savedDNA ? (
            <p className="comp-lab-dna-note">
              Clipboard DNA: <strong>{savedDNA.name}</strong> · v{savedDNA.version}
            </p>
          ) : (
            <p className="comp-lab-dna-note">No DNA stored on this device yet.</p>
          )}
          {live.dna.relationships.length > 0 ? (
            <ul className="qa-issue-list">
              {live.dna.relationships.slice(0, 6).map((rel, index) => (
                <li key={`${rel.kind}-${rel.fromId}-${rel.toId}-${index}`}>
                  <strong>{rel.kind}</strong> · {rel.fromId.slice(0, 8)} → {rel.toId.slice(0, 8)}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {tab === 'balance' ? (
        <div className="lab-panel">
          <div className="balance-card" data-score={live.balance.score}>
            <div className="balance-score">
              <strong>{live.balance.score}</strong>
              <span>Heuristic</span>
            </div>
            <div className="balance-meta">
              <em>{live.balance.fitLabel}</em>
              <span>
                Mass centre {live.balance.biasX}/{live.balance.biasY} · estimated contrast{' '}
                {Math.round(live.balance.contrast * 100)}% · edge pressure margin{' '}
                {Math.round(live.balance.safeMargin * 100)}%
              </span>
              <span className="muted" style={{ display: 'block', marginTop: '0.25rem' }}>
                Experimental optical-balance estimate — not accessibility or shipping QA.
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {tab === 'quality' ? (
        <div className="lab-panel">
          <QaSummary report={live.qa} />
          {openIssues.length === 0 ? (
            <p className="muted" style={{ fontSize: '0.78rem' }}>
              No open objective findings. Ignored items stay hidden until cleared.
            </p>
          ) : (
            <ul className="qa-issue-list">
              {openIssues.map((issue) => (
                <li key={issue.id} className={`qa-issue qa-${issue.severity}`}>
                  <button
                    type="button"
                    className="qa-issue-main"
                    onClick={() => {
                      if (issue.nodeIds.length) selectObjectsByIds(issue.nodeIds)
                    }}
                  >
                    <span className="qa-issue-title">
                      <em>{issue.severity}</em> {issue.title}
                    </span>
                    <span className="qa-issue-body">{issue.explanation}</span>
                    <span className="qa-issue-meta">
                      {issue.ruleId}
                      {issue.measured != null ? ` · measured ${issue.measured}` : ''}
                      {issue.expected != null ? ` · expected ${issue.expected}` : ''}
                      {` · ${issue.confidence} confidence`}
                    </span>
                  </button>
                  <div className="qa-issue-actions">
                    {issue.fixAction ? (
                      <button type="button" className="magic-write-btn" onClick={() => void fixIssue(issue)}>
                        Fix
                      </button>
                    ) : null}
                    <button type="button" className="magic-write-btn" onClick={() => ignoreIssue(issue)}>
                      Ignore
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {ignoredIds.size > 0 ? (
            <button type="button" className="ghost" style={{ marginTop: '0.5rem' }} onClick={clearIgnored}>
              Clear {ignoredIds.size} ignored
            </button>
          ) : null}
          {warningPreview && warningPreview.length > 0 ? (
            <div className="reflow-diff">
              <span className="magic-write-label">Last Reflow warnings</span>
              <ul>
                {warningPreview.slice(0, 6).map((warning, index) => (
                  <li key={`${warning.preset}-${warning.code}-${index}`}>
                    <strong>{warning.preset}</strong> · {warning.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === 'brand' ? (
        <div className="lab-panel">
          <p className="comp-lab-dna-note">
            Brand kit “{brandKit.name}” · {brandKit.colors.length} colours · {brandKit.fonts.length}{' '}
            fonts
          </p>
          <div className="brand-colors" style={{ marginBottom: '0.65rem' }}>
            {brandKit.colors.map((color) => (
              <span
                key={color}
                className="brand-swatch"
                style={{ background: color }}
                title={color}
              />
            ))}
          </div>
          <ul className="qa-issue-list">
            {live.qa.issues
              .filter((issue) => issue.category === 'brand' && issue.status === 'open')
              .map((issue) => (
                <li key={issue.id} className={`qa-issue qa-${issue.severity}`}>
                  <button
                    type="button"
                    className="qa-issue-main"
                    onClick={() => {
                      if (issue.nodeIds.length) selectObjectsByIds(issue.nodeIds)
                    }}
                  >
                    <span className="qa-issue-title">{issue.title}</span>
                    <span className="qa-issue-body">{issue.explanation}</span>
                  </button>
                  <button type="button" className="magic-write-btn" onClick={() => ignoreIssue(issue)}>
                    Ignore
                  </button>
                </li>
              ))}
          </ul>
          {live.qa.issues.filter((issue) => issue.category === 'brand' && issue.status === 'open')
            .length === 0 ? (
            <p className="muted" style={{ fontSize: '0.78rem' }}>
              No open brand-policy findings for the current kit.
            </p>
          ) : null}
        </div>
      ) : null}

      {status ? <p className="comp-lab-status">{status}</p> : null}
    </section>
  )
}

function QaSummary({ report }: { report: DesignQaReport }) {
  return (
    <div className="qa-summary">
      <span className="qa-chip error">{report.errorCount} errors</span>
      <span className="qa-chip warning">{report.warningCount} warnings</span>
      <span className="qa-chip info">{report.infoCount} info</span>
    </div>
  )
}
