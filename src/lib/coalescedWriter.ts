/**
 * Coalesce rapid writes so only the latest value is persisted.
 * If a write is in flight, newer values replace the pending slot and
 * run immediately after the current write finishes.
 */
export function createCoalescedWriter<T>(write: (value: T) => Promise<void>) {
  let pending: T | null = null
  let inFlight = false
  let chain: Promise<void> = Promise.resolve()

  async function drain() {
    if (inFlight) return
    inFlight = true
    try {
      while (pending !== null) {
        const value = pending
        pending = null
        await write(value)
      }
    } finally {
      inFlight = false
    }
    // A value may have been enqueued in the finally window — pick it up.
    if (pending !== null) await drain()
  }

  function enqueue(value: T): Promise<void> {
    pending = value
    chain = chain.then(drain, drain)
    return chain
  }

  function hasWork() {
    return pending !== null || inFlight
  }

  function flush(): Promise<void> {
    return chain
  }

  return { enqueue, flush, hasWork }
}
