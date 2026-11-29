import { describe, expect, it } from 'vitest'
import { mapWithConcurrency } from './asyncPool'

describe('mapWithConcurrency', () => {
  it('preserves order with a bounded worker count', async () => {
    const startedOrder: number[] = []
    const results = await mapWithConcurrency([1, 2, 3, 4, 5], 2, async (value) => {
      startedOrder.push(value)
      await new Promise((resolve) => setTimeout(resolve, value === 1 ? 20 : 1))
      return value * 10
    })
    expect(results).toEqual([10, 20, 30, 40, 50])
    expect(startedOrder).toHaveLength(5)
  })

  it('returns an empty array for empty input', async () => {
    await expect(mapWithConcurrency([], 4, async (value) => value)).resolves.toEqual([])
  })
})
