import type { DesignDocument } from './designSchema'
import { DESIGN_SCHEMA_VERSION } from './designSchema'
import { materializeDesignAssets, openReverseDatabase } from './assets'
import { DesignSaveError, classifySaveError } from './designSave'
import { migrateDesignDocument } from './migrations'

const DESIGNS_STORE = 'designs'

/** Result of opening a design for the editor (preserves original on migration failure). */
export type DesignOpenResult =
  | { status: 'ok'; document: DesignDocument }
  | { status: 'missing' }
  | {
      status: 'migration_failed'
      id: string
      message: string
      originalRecord: unknown
    }

function rejectAsSaveError(error: unknown): never {
  throw classifySaveError(error)
}

/**
 * Persist upgraded docs in the background so hub lists stay fast after the first pass.
 * Coalesced by id to avoid write stampedes when many legacy rows appear at once.
 */
const pendingSchemaUpgrades = new Map<string, DesignDocument>()
let schemaUpgradeTimer: ReturnType<typeof setTimeout> | null = null

function scheduleSchemaUpgradeWrite(document: DesignDocument) {
  pendingSchemaUpgrades.set(document.id, document)
  if (schemaUpgradeTimer != null) return

  schemaUpgradeTimer = setTimeout(() => {
    schemaUpgradeTimer = null
    const documentsToWrite = [...pendingSchemaUpgrades.values()]
    pendingSchemaUpgrades.clear()

    void (async () => {
      try {
        const database = await openReverseDatabase()
        await new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(DESIGNS_STORE, 'readwrite')
          transaction.oncomplete = () => resolve()
          transaction.onerror = () =>
            reject(transaction.error ?? new Error('IndexedDB transaction failed'))
          transaction.onabort = () =>
            reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
          const store = transaction.objectStore(DESIGNS_STORE)
          for (const document of documentsToWrite) store.put(document)
        })
      } catch (error) {
        console.error('Background schema upgrade write failed', error)
      }
    })()
  }, 250)
}

function migrateListedDesign(storedValue: unknown): DesignDocument | null {
  if (!storedValue) return null
  try {
    const result = migrateDesignDocument(storedValue, {
      preserveOriginalSnapshot: false,
      validate: false,
    })
    if (result.migrated) scheduleSchemaUpgradeWrite(result.document)
    return result.document
  } catch (error) {
    console.error('Failed to migrate design; original record left intact in IndexedDB', error)
    return null
  }
}

export async function listDesigns(): Promise<DesignDocument[]> {
  const database = await openReverseDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DESIGNS_STORE, 'readonly')
    const request = transaction.objectStore(DESIGNS_STORE).getAll()
    request.onsuccess = () => {
      const designs = (request.result as unknown[])
        .map((storedValue) => migrateListedDesign(storedValue))
        .filter((document): document is DesignDocument => Boolean(document))
        .sort((left, right) => right.updatedAt - left.updatedAt)
      resolve(designs)
    }
    request.onerror = () => reject(request.error)
  })
}

/** Open a design with structured migration failure (keeps original IndexedDB row). */
export async function openDesign(id: string): Promise<DesignOpenResult> {
  const database = await openReverseDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DESIGNS_STORE, 'readonly')
    const request = transaction.objectStore(DESIGNS_STORE).get(id)
    request.onsuccess = () => {
      void (async () => {
        const storedValue = request.result
        if (!storedValue) {
          resolve({ status: 'missing' })
          return
        }
        // Untouched copy for recovery if migration/validation fails.
        let originalRecord: unknown = storedValue
        try {
          originalRecord =
            typeof structuredClone === 'function'
              ? structuredClone(storedValue)
              : JSON.parse(JSON.stringify(storedValue))
          const result = migrateDesignDocument(storedValue, {
            preserveOriginalSnapshot: true,
            validate: true,
          })
          if (result.originalSnapshot) originalRecord = result.originalSnapshot
          if (result.validation && !result.validation.ok) {
            throw new Error(
              `Design failed validation after migration: ${result.validation.errors
                .slice(0, 5)
                .join('; ')}`,
            )
          }
          const materialized = await materializeDesignAssets(result.document)
          if (result.migrated || materialized.changed) {
            scheduleSchemaUpgradeWrite(materialized.document)
          }
          resolve({ status: 'ok', document: materialized.document })
        } catch (error) {
          console.error('Failed to migrate design; original record left intact in IndexedDB', error)
          const message =
            error instanceof Error ? error.message : 'Design could not be migrated or validated.'
          resolve({
            status: 'migration_failed',
            id,
            message,
            originalRecord,
          })
        }
      })()
    }
    request.onerror = () => reject(request.error)
  })
}

/** Convenience wrapper for callers that only need the document or null. */
export async function getDesign(id: string): Promise<DesignDocument | null> {
  const opened = await openDesign(id)
  return opened.status === 'ok' ? opened.document : null
}

/** Latest committed `updatedAt` for conflict checks (null if missing). */
export async function getDesignUpdatedAt(id: string): Promise<number | null> {
  const database = await openReverseDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(DESIGNS_STORE, 'readonly')
    const request = transaction.objectStore(DESIGNS_STORE).get(id)
    request.onsuccess = () => {
      const record = request.result as { updatedAt?: unknown } | undefined
      if (!record) {
        resolve(null)
        return
      }
      resolve(typeof record.updatedAt === 'number' ? record.updatedAt : null)
    }
    request.onerror = () => reject(request.error)
  })
}

/**
 * Persist a design and resolve only after the IndexedDB transaction commits.
 * Returns the exact record that was written (including committed updatedAt).
 */
export async function saveDesign(document: DesignDocument): Promise<DesignDocument> {
  try {
    const materialized = await materializeDesignAssets(document)
    const committed: DesignDocument = {
      ...materialized.document,
      version: DESIGN_SCHEMA_VERSION,
      updatedAt: Date.now(),
    }
    const database = await openReverseDatabase()
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DESIGNS_STORE, 'readwrite')
      // Handlers must be registered before the request settles.
      transaction.oncomplete = () => resolve()
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('IndexedDB transaction failed'))
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
      transaction.objectStore(DESIGNS_STORE).put(committed)
    })
    return committed
  } catch (error) {
    rejectAsSaveError(error)
  }
}

export async function deleteDesign(id: string): Promise<void> {
  try {
    const database = await openReverseDatabase()
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(DESIGNS_STORE, 'readwrite')
      transaction.oncomplete = () => resolve()
      transaction.onerror = () =>
        reject(transaction.error ?? new Error('IndexedDB transaction failed'))
      transaction.onabort = () =>
        reject(transaction.error ?? new Error('IndexedDB transaction aborted'))
      transaction.objectStore(DESIGNS_STORE).delete(id)
    })
  } catch (error) {
    if (error instanceof DesignSaveError) throw error
    rejectAsSaveError(error)
  }
}
