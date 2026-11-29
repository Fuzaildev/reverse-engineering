import { describe, expect, it } from 'vitest'
import { createCoalescedWriter } from './coalescedWriter'

describe('createCoalescedWriter', () => {
  it('keeps only the latest value when enqueues land before the first write starts', async () => {
    const seen: number[] = []
    const writer = createCoalescedWriter<number>(async (value) => {
      seen.push(value)
    })

    writer.enqueue(1)
    writer.enqueue(2)
    await writer.enqueue(3)

    expect(seen).toEqual([3])
  })

  it('writes again with the latest value after an in-flight write', async () => {
    const seen: number[] = []
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let firstEntered = false

    const writer = createCoalescedWriter<number>(async (value) => {
      if (!firstEntered) {
        firstEntered = true
        await gate
      }
      seen.push(value)
    })

    const first = writer.enqueue(1)
    // Wait until the first write is actually in flight.
    await Promise.resolve()
    await Promise.resolve()
    writer.enqueue(2)
    writer.enqueue(3)
    release()
    await first
    await writer.flush()

    expect(seen[0]).toBe(1)
    expect(seen.at(-1)).toBe(3)
    expect(seen).toEqual([1, 3])
  })

  it('reports work while a write is pending or in flight', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const writer = createCoalescedWriter<string>(async () => {
      await gate
    })

    const done = writer.enqueue('a')
    expect(writer.hasWork()).toBe(true)
    release()
    await done
    expect(writer.hasWork()).toBe(false)
  })

  it('surfaces write failures to the caller', async () => {
    const writer = createCoalescedWriter<number>(async () => {
      throw new Error('boom')
    })
    await expect(writer.enqueue(1)).rejects.toThrow('boom')
  })
})
