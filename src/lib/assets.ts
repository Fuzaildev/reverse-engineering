/**
 * Local media asset store (IndexedDB `assets` object store).
 * Design documents reference assets by id — never embed large binary payloads.
 */
import { mapNodes } from './sceneGraph'
import type { DesignDocument, DesignObject, ImageCrop, ImageObject } from './designSchema'
import { fullImageCrop } from './designSchema'

const DATABASE_NAME = 'reverse-engineered'
const DATABASE_VERSION = 2
const ASSETS_STORE = 'assets'
const DESIGNS_STORE = 'designs'

export interface AssetRecord {
  id: string
  blob: Blob
  mimeType: string
  byteLength: number
  width: number
  height: number
  checksum: string
  createdAt: number
  name?: string
}

let sharedDatabasePromise: Promise<IDBDatabase> | null = null
const objectUrlCache = new Map<string, string>()

function openAssetDatabase(): Promise<IDBDatabase> {
  if (sharedDatabasePromise) return sharedDatabasePromise

  sharedDatabasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(DESIGNS_STORE)) {
        const designs = database.createObjectStore(DESIGNS_STORE, { keyPath: 'id' })
        designs.createIndex('updatedAt', 'updatedAt')
      }
      if (!database.objectStoreNames.contains(ASSETS_STORE)) {
        const assets = database.createObjectStore(ASSETS_STORE, { keyPath: 'id' })
        assets.createIndex('checksum', 'checksum', { unique: false })
        assets.createIndex('createdAt', 'createdAt')
      }
    }
    request.onsuccess = () => {
      const database = request.result
      database.onversionchange = () => {
        database.close()
        sharedDatabasePromise = null
      }
      database.onclose = () => {
        sharedDatabasePromise = null
      }
      resolve(database)
    }
    request.onerror = () => {
      sharedDatabasePromise = null
      reject(request.error)
    }
  })

  return sharedDatabasePromise
}

/** Shared open used by db.ts so designs + assets stay on one connection. */
export function openReverseDatabase(): Promise<IDBDatabase> {
  return openAssetDatabase()
}

export async function checksumBlob(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', buffer)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) throw new Error('Invalid data URL')
  const header = dataUrl.slice(0, comma)
  const data = dataUrl.slice(comma + 1)
  const mimeMatch = /data:([^;]+)/.exec(header)
  const mimeType = mimeMatch?.[1] ?? 'application/octet-stream'
  if (header.includes(';base64')) {
    const binary = atob(data)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }
    return new Blob([bytes], { type: mimeType })
  }
  return new Blob([decodeURIComponent(data)], { type: mimeType })
}

export function readImageDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const image = new Image()
    image.onload = () => {
      const width = image.naturalWidth || 1
      const height = image.naturalHeight || 1
      URL.revokeObjectURL(url)
      resolve({ width, height })
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to decode image for dimensions'))
    }
    image.src = url
  })
}

async function findAssetIdByChecksum(checksum: string): Promise<string | null> {
  const database = await openAssetDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(ASSETS_STORE, 'readonly')
    const index = transaction.objectStore(ASSETS_STORE).index('checksum')
    const request = index.get(checksum)
    request.onsuccess = () => {
      const record = request.result as AssetRecord | undefined
      resolve(record?.id ?? null)
    }
    request.onerror = () => reject(request.error)
  })
}

export async function putAsset(
  source: Blob | File,
  options: { name?: string; id?: string } = {},
): Promise<AssetRecord> {
  const blob: Blob = source
  const checksum = await checksumBlob(blob)
  const existingId = await findAssetIdByChecksum(checksum)
  if (existingId) {
    const existing = await getAsset(existingId)
    if (existing) return existing
  }

  const { width, height } = await readImageDimensions(blob)
  const record: AssetRecord = {
    id: options.id ?? crypto.randomUUID(),
    blob,
    mimeType: blob.type || 'application/octet-stream',
    byteLength: blob.size,
    width,
    height,
    checksum,
    createdAt: Date.now(),
    name: options.name ?? (source instanceof File ? source.name : undefined),
  }

  const database = await openAssetDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(ASSETS_STORE, 'readwrite')
    transaction.oncomplete = () => resolve()
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('Asset write transaction failed'))
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Asset write transaction aborted'))
    transaction.objectStore(ASSETS_STORE).put(record)
  })

  return record
}

export async function getAsset(id: string): Promise<AssetRecord | null> {
  if (!id) return null
  const database = await openAssetDatabase()
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(ASSETS_STORE, 'readonly')
    const request = transaction.objectStore(ASSETS_STORE).get(id)
    request.onsuccess = () => resolve((request.result as AssetRecord | undefined) ?? null)
    request.onerror = () => reject(request.error)
  })
}

export async function deleteAsset(id: string): Promise<void> {
  revokeAssetObjectUrl(id)
  const database = await openAssetDatabase()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(ASSETS_STORE, 'readwrite')
    transaction.oncomplete = () => resolve()
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('Asset delete transaction failed'))
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Asset delete transaction aborted'))
    transaction.objectStore(ASSETS_STORE).delete(id)
  })
}

export async function getAssetObjectUrl(assetId: string): Promise<string | null> {
  const cached = objectUrlCache.get(assetId)
  if (cached) return cached
  const asset = await getAsset(assetId)
  if (!asset) return null
  const url = URL.createObjectURL(asset.blob)
  objectUrlCache.set(assetId, url)
  return url
}

export function revokeAssetObjectUrl(assetId: string) {
  const url = objectUrlCache.get(assetId)
  if (!url) return
  URL.revokeObjectURL(url)
  objectUrlCache.delete(assetId)
}

export function revokeAllAssetObjectUrls() {
  for (const url of objectUrlCache.values()) URL.revokeObjectURL(url)
  objectUrlCache.clear()
}

export function clampImageCrop(
  crop: ImageCrop,
  naturalWidth: number,
  naturalHeight: number,
): ImageCrop {
  const maxW = Math.max(1, naturalWidth)
  const maxH = Math.max(1, naturalHeight)
  const x = Math.min(Math.max(0, crop.x), maxW - 1)
  const y = Math.min(Math.max(0, crop.y), maxH - 1)
  const width = Math.min(Math.max(1, crop.width), maxW - x)
  const height = Math.min(Math.max(1, crop.height), maxH - y)
  return { x, y, width, height }
}

/**
 * Move embedded data-URL image sources into the asset store.
 * Remote http(s) sources stay as legacySrc until the user relinks (CORS-safe).
 */
export async function materializeDesignAssets(
  document: DesignDocument,
): Promise<{ document: DesignDocument; changed: boolean }> {
  let changed = false

  async function materializeNode(node: DesignObject): Promise<DesignObject> {
    if (node.type === 'group') {
      const children = []
      for (const child of node.children) {
        children.push(await materializeNode(child))
      }
      const childrenChanged = children.some((child, index) => child !== node.children[index])
      if (childrenChanged) changed = true
      return childrenChanged ? { ...node, children } : node
    }
    if (node.type !== 'image') return node
    return materializeImage(node)
  }

  async function materializeImage(image: ImageObject): Promise<ImageObject> {
    if (image.assetId && !image.legacySrc) {
      const asset = await getAsset(image.assetId)
      if (asset) return image
      // Missing asset — keep node; hydrate shows placeholder.
      return image
    }

    const source = image.legacySrc
    if (!source) return image

    if (source.startsWith('data:')) {
      try {
        const blob = dataUrlToBlob(source)
        const record = await putAsset(blob)
        changed = true
        const crop =
          image.crop.width > 0 && image.crop.height > 0
            ? clampImageCrop(image.crop, record.width, record.height)
            : fullImageCrop(record.width, record.height)
        const { legacySrc: _removed, ...rest } = image
        return {
          ...rest,
          assetId: record.id,
          naturalWidth: record.width,
          naturalHeight: record.height,
          width: image.width > 0 ? image.width : record.width,
          height: image.height > 0 ? image.height : record.height,
          crop,
        }
      } catch (error) {
        console.warn('Failed to materialize embedded image asset', error)
        return image
      }
    }

    // http(s) or blob: — leave legacySrc for hydrate; do not fetch blindly (CORS).
    return image
  }

  const pages =
    Array.isArray(document.pages) && document.pages.length > 0
      ? await Promise.all(
          document.pages.map(async (page) => {
            const objects = []
            for (const root of page.objects) {
              objects.push(await materializeNode(root))
            }
            const pageChanged = objects.some((obj, index) => obj !== page.objects[index])
            return pageChanged ? { ...page, objects } : page
          }),
        )
      : null

  if (pages) {
    const active = pages.find((page) => page.id === document.activePageId) ?? pages[0]!
    return {
      document: changed
        ? {
            ...document,
            pages,
            activePageId: active.id,
            width: active.width,
            height: active.height,
            background: active.background,
            objects: active.objects,
          }
        : document,
      changed,
    }
  }

  const nextObjects: DesignObject[] = []
  for (const root of document.objects) {
    nextObjects.push(await materializeNode(root))
  }
  return {
    document: changed ? { ...document, objects: nextObjects } : document,
    changed,
  }
}

/** Collect every asset id referenced by a document (including nested groups). */
export function collectAssetIds(document: DesignDocument): string[] {
  const ids = new Set<string>()
  const roots =
    Array.isArray(document.pages) && document.pages.length > 0
      ? document.pages.flatMap((page) => page.objects)
      : document.objects
  mapNodes(roots, (node) => {
    if (node.type === 'image' && node.assetId) ids.add(node.assetId)
    return node
  })
  return [...ids]
}
