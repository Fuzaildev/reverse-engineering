import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ReverseMark } from '../components/ReverseMark'
import {
  VALIDATION_TASK_LABELS,
  createEmptySession,
  deleteValidationSession,
  exportSessionsJson,
  loadValidationSessions,
  upsertValidationSession,
  type PayIntent,
  type ValidationSession,
} from '../lib/validationSession'

export function ValidationPage() {
  const [sessions, setSessions] = useState<ValidationSession[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)

  useEffect(() => {
    const loaded = loadValidationSessions()
    setSessions(loaded)
    if (loaded[0]) setActiveId(loaded[0].id)
  }, [])

  const active = useMemo(
    () => sessions.find((session) => session.id === activeId) ?? null,
    [sessions, activeId],
  )

  const completedCount = sessions.filter((session) => session.completedAt).length

  function persist(next: ValidationSession) {
    const saved = upsertValidationSession(next)
    setSessions(loadValidationSessions())
    setActiveId(saved.id)
  }

  function startSession() {
    const session = createEmptySession({ tool: 'reverse' })
    persist(session)
  }

  function patchActive(patch: Partial<ValidationSession>) {
    if (!active) return
    persist({ ...active, ...patch })
  }

  function patchMetrics(patch: Partial<ValidationSession['metrics']>) {
    if (!active) return
    persist({ ...active, metrics: { ...active.metrics, ...patch } })
  }

  function patchTask(key: keyof ValidationSession['tasks'], value: boolean) {
    if (!active) return
    persist({ ...active, tasks: { ...active.tasks, [key]: value } })
  }

  function markComplete() {
    if (!active) return
    persist({ ...active, completedAt: Date.now() })
  }

  function removeSession(id: string) {
    deleteValidationSession(id)
    const next = loadValidationSessions()
    setSessions(next)
    setActiveId(next[0]?.id ?? null)
  }

  function downloadJson() {
    const blob = new Blob([exportSessionsJson(sessions)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `reverse-validation-sessions-${Date.now()}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="create validation-page">
      <header className="create-bar">
        <Link to="/" className="create-mark">
          <ReverseMark />
          Reverse
        </Link>
        <nav className="create-bar-meta" aria-label="Validation">
          <span>M11 Validation</span>
          <Link to="/create">Library</Link>
          <Link to="/bulk">Bulk Create</Link>
        </nav>
      </header>

      <div className="create-body">
        <header className="create-intro">
          <p className="landing-kicker">Research</p>
          <h1>Validation kit</h1>
          <p className="create-lede">
            Facilitator notes for real-task sessions. Data stays in this browser.
            Target: 5–10 people who already ship social graphics. See{' '}
            <code>docs/VALIDATION_PLAYBOOK.md</code>.
          </p>
          <p className="validation-progress">
            Completed sessions: <strong>{completedCount}</strong> / 5 minimum
          </p>
        </header>

        <div className="validation-layout">
          <aside className="validation-sidebar">
            <button type="button" className="primary" onClick={startSession}>
              New session
            </button>
            <button
              type="button"
              disabled={sessions.length === 0}
              title={
                sessions.length === 0
                  ? 'Start a session first, then you can export notes as JSON.'
                  : 'Download all sessions as a JSON file'
              }
              onClick={downloadJson}
            >
              Export JSON
            </button>
            <ul className="validation-session-list">
              {sessions.map((session) => (
                <li key={session.id}>
                  <button
                    type="button"
                    className={session.id === activeId ? 'is-active' : undefined}
                    onClick={() => setActiveId(session.id)}
                  >
                    <strong>
                      {session.participantLabel || 'Untitled participant'}
                    </strong>
                    <span>
                      {session.tool} ·{' '}
                      {session.completedAt ? 'done' : 'in progress'}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section className="create-section validation-main">
            {!active ? (
              <p className="muted">Start a session to capture checklist and metrics.</p>
            ) : (
              <>
                <div className="validation-meta-grid">
                  <label>
                    Participant label
                    <input
                      value={active.participantLabel}
                      onChange={(event) =>
                        patchActive({ participantLabel: event.target.value })
                      }
                      placeholder="P3 / Alex"
                    />
                  </label>
                  <label>
                    Role
                    <input
                      value={active.role}
                      onChange={(event) => patchActive({ role: event.target.value })}
                      placeholder="Social manager / freelancer"
                    />
                  </label>
                  <label>
                    Tool
                    <select
                      value={active.tool}
                      onChange={(event) =>
                        patchActive({
                          tool: event.target.value as ValidationSession['tool'],
                        })
                      }
                    >
                      <option value="reverse">Reverse</option>
                      <option value="canva">Canva</option>
                    </select>
                  </label>
                </div>

                <label className="validation-brief">
                  Brief
                  <textarea
                    rows={3}
                    value={active.brief}
                    onChange={(event) => patchActive({ brief: event.target.value })}
                  />
                </label>

                <h2>Task checklist</h2>
                <div className="validation-tasks">
                  {(
                    Object.keys(VALIDATION_TASK_LABELS) as Array<
                      keyof ValidationSession['tasks']
                    >
                  ).map((key) => (
                    <label key={key} className="check">
                      <input
                        type="checkbox"
                        checked={active.tasks[key]}
                        onChange={(event) => patchTask(key, event.target.checked)}
                      />
                      {VALIDATION_TASK_LABELS[key]}
                    </label>
                  ))}
                </div>

                <h2>Metrics</h2>
                <div className="validation-metrics-grid">
                  <label>
                    Time to acceptable (min)
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={active.metrics.timeToAcceptableMinutes ?? ''}
                      onChange={(event) =>
                        patchMetrics({
                          timeToAcceptableMinutes: event.target.value
                            ? Number(event.target.value)
                            : null,
                        })
                      }
                    />
                  </label>
                  <label>
                    Manual corrections
                    <input
                      type="number"
                      min={0}
                      value={active.metrics.manualCorrections ?? ''}
                      onChange={(event) =>
                        patchMetrics({
                          manualCorrections: event.target.value
                            ? Number(event.target.value)
                            : null,
                        })
                      }
                    />
                  </label>
                  <label>
                    Content loss events
                    <input
                      type="number"
                      min={0}
                      value={active.metrics.contentLossEvents ?? ''}
                      onChange={(event) =>
                        patchMetrics({
                          contentLossEvents: event.target.value
                            ? Number(event.target.value)
                            : null,
                        })
                      }
                    />
                  </label>
                  <label>
                    Crop / distortion fixes
                    <input
                      type="number"
                      min={0}
                      value={active.metrics.cropFixes ?? ''}
                      onChange={(event) =>
                        patchMetrics({
                          cropFixes: event.target.value
                            ? Number(event.target.value)
                            : null,
                        })
                      }
                    />
                  </label>
                  <label>
                    QA issues caught
                    <input
                      type="number"
                      min={0}
                      value={active.metrics.qaIssuesCaught ?? ''}
                      onChange={(event) =>
                        patchMetrics({
                          qaIssuesCaught: event.target.value
                            ? Number(event.target.value)
                            : null,
                        })
                      }
                    />
                  </label>
                  <label>
                    Export failures
                    <input
                      type="number"
                      min={0}
                      value={active.metrics.exportFailures ?? ''}
                      onChange={(event) =>
                        patchMetrics({
                          exportFailures: event.target.value
                            ? Number(event.target.value)
                            : null,
                        })
                      }
                    />
                  </label>
                </div>

                <label>
                  Feature they would reuse
                  <input
                    value={active.metrics.reuseFeature}
                    onChange={(event) =>
                      patchMetrics({ reuseFeature: event.target.value })
                    }
                    placeholder="DNA / QA / Bulk / Pages / …"
                  />
                </label>

                <div className="validation-pay-row">
                  <label>
                    Would pay / commit?
                    <select
                      value={active.metrics.payIntent}
                      onChange={(event) =>
                        patchMetrics({
                          payIntent: event.target.value as PayIntent,
                        })
                      }
                    >
                      <option value="">—</option>
                      <option value="yes">Yes</option>
                      <option value="maybe">Maybe</option>
                      <option value="no">No</option>
                    </select>
                  </label>
                  <label>
                    What they use / pay for today
                    <input
                      value={active.metrics.payNotes}
                      onChange={(event) =>
                        patchMetrics({ payNotes: event.target.value })
                      }
                      placeholder="Canva Pro, agency stack, …"
                    />
                  </label>
                </div>

                <label>
                  Top friction
                  <textarea
                    rows={3}
                    value={active.frictionNotes}
                    onChange={(event) =>
                      patchActive({ frictionNotes: event.target.value })
                    }
                  />
                </label>
                <label>
                  Delight / reuse moments
                  <textarea
                    rows={3}
                    value={active.delightNotes}
                    onChange={(event) =>
                      patchActive({ delightNotes: event.target.value })
                    }
                  />
                </label>
                <label>
                  Raw notes
                  <textarea
                    rows={5}
                    value={active.rawNotes}
                    onChange={(event) => patchActive({ rawNotes: event.target.value })}
                  />
                </label>

                <div className="bulk-actions">
                  <button
                    type="button"
                    className="primary"
                    onClick={markComplete}
                    disabled={Boolean(active.completedAt)}
                    title={
                      active.completedAt
                        ? 'This session is already marked complete.'
                        : 'Mark this facilitator session as finished'
                    }
                  >
                    {active.completedAt ? 'Session complete' : 'Mark session complete'}
                  </button>
                  {pendingDelete === active.id ? (
                    <>
                      <button
                        type="button"
                        className="ghost danger"
                        onClick={() => {
                          removeSession(active.id)
                          setPendingDelete(null)
                        }}
                      >
                        Confirm delete
                      </button>
                      <button type="button" className="ghost" onClick={() => setPendingDelete(null)}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="ghost danger"
                      onClick={() => setPendingDelete(active.id)}
                    >
                      Delete session
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
