import { describe, expect, it } from 'vitest'

/**
 * M0 smoke test — proves the unit test runner is wired up.
 * Real transform / schema fixtures land in M1.
 */
describe('test baseline', () => {
  it('runs a basic assertion', () => {
    expect(1 + 1).toBe(2)
  })
})
