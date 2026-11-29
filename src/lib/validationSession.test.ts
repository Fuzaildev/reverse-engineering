/** @vitest-environment happy-dom */
import { beforeEach, describe, expect, it } from 'vitest'
import {
  createEmptySession,
  deleteValidationSession,
  loadValidationSessions,
  saveValidationSessions,
  upsertValidationSession,
} from './validationSession'

describe('validation sessions', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('creates, upserts, and lists sessions locally', () => {
    const session = createEmptySession({
      participantLabel: 'P1',
      role: 'freelancer',
      tool: 'reverse',
    })
    upsertValidationSession(session)
    expect(loadValidationSessions()).toHaveLength(1)
    expect(loadValidationSessions()[0]?.participantLabel).toBe('P1')

    upsertValidationSession({
      ...session,
      metrics: { ...session.metrics, payIntent: 'maybe' },
    })
    expect(loadValidationSessions()[0]?.metrics.payIntent).toBe('maybe')

    deleteValidationSession(session.id)
    expect(loadValidationSessions()).toHaveLength(0)
  })

  it('round-trips JSON via save/load', () => {
    const a = createEmptySession({ participantLabel: 'A' })
    const b = createEmptySession({ participantLabel: 'B', tool: 'canva' })
    saveValidationSessions([a, b])
    expect(loadValidationSessions().map((s) => s.participantLabel)).toEqual(['A', 'B'])
  })
})
