import type { DesignDocument, DesignObject, DesignPage } from './designSchema'
import { cloneNodesWithFreshIds } from './sceneGraph'

/** Snapshot used for undo/redo of page structure ops. */
export interface PageStructureSnapshot {
  pages: DesignPage[]
  activePageId: string
  width: number
  height: number
  background: string
  objects: DesignObject[]
}

export function createDesignPage(
  width: number,
  height: number,
  name: string,
  background = '#ffffff',
  objects: DesignObject[] = [],
): DesignPage {
  return {
    id: crypto.randomUUID(),
    name,
    width,
    height,
    background,
    objects,
  }
}

/** Build active-page mirrors from a page record. */
export function mirrorsFromPage(page: DesignPage): Pick<
  DesignDocument,
  'width' | 'height' | 'background' | 'objects' | 'activePageId'
> {
  return {
    activePageId: page.id,
    width: page.width,
    height: page.height,
    background: page.background,
    objects: page.objects,
  }
}

export function getPage(doc: DesignDocument, pageId?: string): DesignPage {
  const id = pageId ?? doc.activePageId
  const found = doc.pages.find((page) => page.id === id)
  if (found) return found
  const fallback = doc.pages[0]
  if (!fallback) {
    throw new Error('Design has no pages')
  }
  return fallback
}

/** Write active mirrors into the matching pages[] entry (source of truth). */
export function syncActivePageIntoPages(doc: DesignDocument): DesignDocument {
  const pages = doc.pages.map((page) =>
    page.id === doc.activePageId
      ? {
          ...page,
          width: doc.width,
          height: doc.height,
          background: doc.background,
          objects: doc.objects,
        }
      : page,
  )
  return { ...doc, pages }
}

/** Replace active mirrors from a page id (does not mutate other pages). */
export function activatePage(doc: DesignDocument, pageId: string): DesignDocument {
  const synced = syncActivePageIntoPages(doc)
  const page = getPage(synced, pageId)
  return {
    ...synced,
    ...mirrorsFromPage(page),
    updatedAt: Date.now(),
  }
}

/** Apply canvas/surface edits onto the active page + mirrors. */
export function writeActiveSurface(
  doc: DesignDocument,
  surface: {
    width?: number
    height?: number
    background: string
    objects: DesignObject[]
  },
): DesignDocument {
  const width = surface.width ?? doc.width
  const height = surface.height ?? doc.height
  const next: DesignDocument = {
    ...doc,
    width,
    height,
    background: surface.background,
    objects: surface.objects,
    updatedAt: Date.now(),
  }
  return syncActivePageIntoPages(next)
}

export function capturePageStructure(doc: DesignDocument): PageStructureSnapshot {
  return {
    pages: structuredClone(doc.pages),
    activePageId: doc.activePageId,
    width: doc.width,
    height: doc.height,
    background: doc.background,
    objects: structuredClone(doc.objects),
  }
}

export function restorePageStructure(
  doc: DesignDocument,
  snapshot: PageStructureSnapshot,
): DesignDocument {
  return {
    ...doc,
    pages: structuredClone(snapshot.pages),
    activePageId: snapshot.activePageId,
    width: snapshot.width,
    height: snapshot.height,
    background: snapshot.background,
    objects: structuredClone(snapshot.objects),
    updatedAt: Date.now(),
  }
}

export function addPage(
  doc: DesignDocument,
  options?: { width?: number; height?: number; background?: string; name?: string },
): DesignDocument {
  const synced = syncActivePageIntoPages(doc)
  const index = synced.pages.findIndex((page) => page.id === synced.activePageId)
  const insertAt = index >= 0 ? index + 1 : synced.pages.length
  const page = createDesignPage(
    options?.width ?? synced.width,
    options?.height ?? synced.height,
    options?.name ?? `Page ${synced.pages.length + 1}`,
    options?.background ?? synced.background,
    [],
  )
  const pages = [
    ...synced.pages.slice(0, insertAt),
    page,
    ...synced.pages.slice(insertAt),
  ]
  return {
    ...synced,
    pages,
    ...mirrorsFromPage(page),
    updatedAt: Date.now(),
  }
}

export function duplicatePage(doc: DesignDocument, pageId?: string): DesignDocument {
  const synced = syncActivePageIntoPages(doc)
  const source = getPage(synced, pageId)
  const index = synced.pages.findIndex((page) => page.id === source.id)
  const copy = createDesignPage(
    source.width,
    source.height,
    `${source.name} copy`,
    source.background,
    cloneNodesWithFreshIds(source.objects),
  )
  const pages = [
    ...synced.pages.slice(0, index + 1),
    copy,
    ...synced.pages.slice(index + 1),
  ]
  return {
    ...synced,
    pages,
    ...mirrorsFromPage(copy),
    updatedAt: Date.now(),
  }
}

export function deletePage(doc: DesignDocument, pageId?: string): DesignDocument {
  const synced = syncActivePageIntoPages(doc)
  if (synced.pages.length <= 1) {
    throw new Error('Cannot delete the last page')
  }
  const targetId = pageId ?? synced.activePageId
  const index = synced.pages.findIndex((page) => page.id === targetId)
  if (index < 0) return synced
  const pages = synced.pages.filter((page) => page.id !== targetId)
  const nextActive =
    synced.activePageId === targetId
      ? pages[Math.min(index, pages.length - 1)]!
      : getPage(synced, synced.activePageId)
  const active = pages.find((page) => page.id === nextActive.id) ?? pages[0]!
  return {
    ...synced,
    pages,
    ...mirrorsFromPage(active),
    updatedAt: Date.now(),
  }
}

export function renamePage(
  doc: DesignDocument,
  pageId: string,
  name: string,
): DesignDocument {
  const trimmed = name.trim() || 'Page'
  const pages = doc.pages.map((page) =>
    page.id === pageId ? { ...page, name: trimmed } : page,
  )
  return { ...doc, pages, updatedAt: Date.now() }
}

export function reorderPages(
  doc: DesignDocument,
  fromIndex: number,
  toIndex: number,
): DesignDocument {
  const synced = syncActivePageIntoPages(doc)
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= synced.pages.length ||
    toIndex >= synced.pages.length ||
    fromIndex === toIndex
  ) {
    return synced
  }
  const pages = [...synced.pages]
  const [moved] = pages.splice(fromIndex, 1)
  pages.splice(toIndex, 0, moved!)
  return { ...synced, pages, updatedAt: Date.now() }
}

/** Wrap a flat v4-style surface into a single-page v5 document shape. */
export function wrapSurfaceAsPages(input: {
  width: number
  height: number
  background: string
  objects: DesignObject[]
  pageName?: string
}): { pages: DesignPage[]; activePageId: string } {
  const page = createDesignPage(
    input.width,
    input.height,
    input.pageName ?? 'Page 1',
    input.background,
    input.objects,
  )
  return { pages: [page], activePageId: page.id }
}

/** Ensure a document has pages[] synced from active mirrors (for builders/tests). */
export function ensurePagedDocument(doc: DesignDocument): DesignDocument {
  if (Array.isArray(doc.pages) && doc.pages.length > 0 && doc.activePageId) {
    return syncActivePageIntoPages(doc)
  }
  const wrapped = wrapSurfaceAsPages({
    width: doc.width,
    height: doc.height,
    background: doc.background,
    objects: doc.objects,
  })
  return {
    ...doc,
    version: doc.version,
    pages: wrapped.pages,
    activePageId: wrapped.activePageId,
  }
}

/** Replace active-page objects and sync into pages[]. */
export function withActiveObjects(
  doc: DesignDocument,
  objects: DesignObject[],
): DesignDocument {
  return syncActivePageIntoPages({
    ...doc,
    objects,
    updatedAt: Date.now(),
  })
}
