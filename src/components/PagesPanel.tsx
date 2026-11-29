import { useEditorStore } from '../store/editorStore'
import { DesignPreview } from './DesignPreview'

export function PagesPanel() {
  const document = useEditorStore((s) => s.document)
  const switchPage = useEditorStore((s) => s.switchPage)
  const addPage = useEditorStore((s) => s.addPage)
  const duplicateActivePage = useEditorStore((s) => s.duplicateActivePage)
  const deleteActivePage = useEditorStore((s) => s.deleteActivePage)
  const renameActivePage = useEditorStore((s) => s.renameActivePage)
  const movePage = useEditorStore((s) => s.movePage)
  const undoPageStructure = useEditorStore((s) => s.undoPageStructure)
  const redoPageStructure = useEditorStore((s) => s.redoPageStructure)
  const pageHistoryCanUndo = useEditorStore((s) => s.pageHistoryCanUndo)
  const pageHistoryCanRedo = useEditorStore((s) => s.pageHistoryCanRedo)

  if (!document) return null

  const pages = document.pages
  const activeIndex = pages.findIndex((page) => page.id === document.activePageId)

  return (
    <section className="pages-panel" aria-label="Pages">
      <div className="pages-panel-toolbar">
        <span className="pages-panel-title">
          Pages · {pages.length}
        </span>
        <div className="pages-panel-actions">
          <button
            type="button"
            className="ghost"
            title="Undo page change"
            disabled={!pageHistoryCanUndo}
            onClick={() => void undoPageStructure()}
          >
            ↶
          </button>
          <button
            type="button"
            className="ghost"
            title="Redo page change"
            disabled={!pageHistoryCanRedo}
            onClick={() => void redoPageStructure()}
          >
            ↷
          </button>
          <button type="button" onClick={() => void addPage()}>
            Add
          </button>
          <button type="button" onClick={() => void duplicateActivePage()}>
            Duplicate
          </button>
          <button
            type="button"
            disabled={pages.length <= 1}
            onClick={() => {
              if (pages.length <= 1) return
              if (window.confirm('Delete this page?')) void deleteActivePage()
            }}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="pages-strip" role="list">
        {pages.map((page, index) => {
          const active = page.id === document.activePageId
          return (
            <div
              key={page.id}
              className={`page-thumb ${active ? 'is-active' : ''}`}
              role="listitem"
            >
              <button
                type="button"
                className="page-thumb-hit"
                aria-pressed={active}
                aria-label={`${page.name}, page ${index + 1}`}
                onClick={() => void switchPage(page.id)}
              >
                <DesignPreview
                  width={page.width}
                  height={page.height}
                  background={page.background}
                  objects={page.objects}
                  className="page-thumb-preview"
                  fit="meet"
                  title={page.name}
                />
                <span className="page-thumb-index">{index + 1}</span>
              </button>
              {active ? (
                <input
                  className="page-thumb-name"
                  aria-label="Page name"
                  value={page.name}
                  onChange={(event) => renameActivePage(event.target.value)}
                />
              ) : (
                <span className="page-thumb-name is-static">{page.name}</span>
              )}
              <div className="page-thumb-reorder">
                <button
                  type="button"
                  className="ghost"
                  disabled={index === 0}
                  aria-label="Move page earlier"
                  onClick={() => void movePage(index, index - 1)}
                >
                  ←
                </button>
                <button
                  type="button"
                  className="ghost"
                  disabled={index === pages.length - 1}
                  aria-label="Move page later"
                  onClick={() => void movePage(index, index + 1)}
                >
                  →
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {activeIndex >= 0 ? (
        <p className="pages-panel-hint">
          Editing page {activeIndex + 1} of {pages.length}
          {pages.length > 1 ? ' · carousel / multi-page ready' : ''}
        </p>
      ) : null}
    </section>
  )
}
