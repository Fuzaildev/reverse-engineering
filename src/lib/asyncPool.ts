/**
 * Run async work with a fixed concurrency limit.
 * Used when hydrating canvas objects so image-heavy designs do not
 * start hundreds of decode/network tasks at once.
 */
export async function mapWithConcurrency<TItem, TResult>(
  items: readonly TItem[],
  concurrencyLimit: number,
  mapItem: (item: TItem, index: number) => Promise<TResult>,
): Promise<TResult[]> {
  if (items.length === 0) return []

  const workerCount = Math.max(1, Math.min(concurrencyLimit, items.length))
  const results = new Array<TResult>(items.length)
  let nextIndex = 0

  const runWorker = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex
      nextIndex += 1
      results[index] = await mapItem(items[index]!, index)
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()))
  return results
}
