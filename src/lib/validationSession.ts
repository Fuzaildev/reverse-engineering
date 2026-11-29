/** Local-only validation session notes for M11 user research. */

const STORAGE_KEY = 'reverse.validation.sessions.v1'

export type PayIntent = 'yes' | 'maybe' | 'no' | ''

export interface ValidationMetrics {
  timeToAcceptableMinutes: number | null
  manualCorrections: number | null
  contentLossEvents: number | null
  cropFixes: number | null
  qaIssuesCaught: number | null
  exportFailures: number | null
  reuseFeature: string
  payIntent: PayIntent
  payNotes: string
}

export interface ValidationSession {
  id: string
  participantLabel: string
  role: string
  tool: 'reverse' | 'canva'
  brief: string
  startedAt: number
  updatedAt: number
  completedAt: number | null
  tasks: {
    create: boolean
    brand: boolean
    adaptFormats: boolean
    bulkVariants: boolean
    qaBeforeExport: boolean
    export: boolean
  }
  metrics: ValidationMetrics
  frictionNotes: string
  delightNotes: string
  rawNotes: string
}

export function createEmptySession(
  partial?: Partial<Pick<ValidationSession, 'participantLabel' | 'role' | 'tool'>>,
): ValidationSession {
  const now = Date.now()
  return {
    id: crypto.randomUUID(),
    participantLabel: partial?.participantLabel ?? '',
    role: partial?.role ?? '',
    tool: partial?.tool ?? 'reverse',
    brief:
      'Launch a 3-format campaign for a local studio sale: square post, story, and landscape. Keep brand consistent. Produce 3 copy variants.',
    startedAt: now,
    updatedAt: now,
    completedAt: null,
    tasks: {
      create: false,
      brand: false,
      adaptFormats: false,
      bulkVariants: false,
      qaBeforeExport: false,
      export: false,
    },
    metrics: {
      timeToAcceptableMinutes: null,
      manualCorrections: null,
      contentLossEvents: null,
      cropFixes: null,
      qaIssuesCaught: null,
      exportFailures: null,
      reuseFeature: '',
      payIntent: '',
      payNotes: '',
    },
    frictionNotes: '',
    delightNotes: '',
    rawNotes: '',
  }
}

export function loadValidationSessions(): ValidationSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ValidationSession[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveValidationSessions(sessions: ValidationSession[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions))
}

export function upsertValidationSession(session: ValidationSession) {
  const all = loadValidationSessions()
  const index = all.findIndex((item) => item.id === session.id)
  const next = { ...session, updatedAt: Date.now() }
  if (index >= 0) all[index] = next
  else all.unshift(next)
  saveValidationSessions(all)
  return next
}

export function deleteValidationSession(id: string) {
  saveValidationSessions(loadValidationSessions().filter((item) => item.id !== id))
}

export function exportSessionsJson(sessions: ValidationSession[]) {
  return JSON.stringify(sessions, null, 2)
}

export const VALIDATION_TASK_LABELS: Record<keyof ValidationSession['tasks'], string> = {
  create: '1. Create from prompt/template',
  brand: '2. Change brand kit / colours',
  adaptFormats: '3. Adapt to story + landscape',
  bulkVariants: '4. Generate variants from a table',
  qaBeforeExport: '5. Find/fix quality issues',
  export: '6. Export PNG/PDF',
}
