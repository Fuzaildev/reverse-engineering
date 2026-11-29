import {
  concatTransformationMatrix,
  PDFDocument,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  StandardFonts,
} from 'pdf-lib'
import {
  ActiveSelection,
  Canvas,
  Circle,
  Ellipse,
  FabricImage,
  FabricObject,
  FabricText,
  Group,
  Rect,
  util,
} from 'fabric'
import { DESIGN_SCHEMA_VERSION, type DesignDocument, type DesignPage } from './designSchema'
import { getAsset } from './assets'
import { exportDataUrl, hydrateCanvas } from './fabricBridge'

export type PdfExportMode = 'flattened' | 'vector'

export const PDF_VECTOR_LIMITATIONS = [
  'Custom fonts are substituted with Helvetica / Helvetica-Bold.',
  'Non-Latin and special characters may become “?”.',
  'Shadows, blend modes, and some effects are omitted.',
  'Image crop / cover clipping may differ from the editor.',
] as const

export interface PdfExportOptions {
  mode?: PdfExportMode
  /** Raster scale for flattened mode (default 2). */
  multiplier?: number
  /** Limit to these page ids (default: all pages). */
  pageIds?: string[]
}

export type RasterExportScope = 'current' | 'all'

function color(input: unknown) {
  const raw = String(input ?? '#111827')
  const hex = raw.trim().replace('#', '')
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map((c) => c + c)
          .join('')
      : hex.slice(0, 6)
  const n = Number.parseInt(full, 16)
  if (!Number.isFinite(n) || full.length < 6) return rgb(0.1, 0.12, 0.16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

function leaves(objects: FabricObject[], into: FabricObject[]) {
  for (const obj of objects) {
    if (obj instanceof Group && !(obj instanceof ActiveSelection)) {
      leaves(obj.getObjects(), into)
    } else {
      into.push(obj)
    }
  }
}

function dataUrlBytes(src: string): Uint8Array | null {
  const comma = src.indexOf(',')
  if (comma < 0) return null
  const binary = atob(src.slice(comma + 1))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** Reliable fidelity: rasterize the canvas and embed one image per page. Text is not selectable. */
export async function exportDesignPdfFlattened(
  canvas: Canvas,
  name: string,
  pageWidth: number,
  pageHeight: number,
  multiplier = 2,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(name || 'Design')
  pdf.setCreator('Reverse editor')
  pdf.setSubject('Flattened PDF export (raster). Text is not selectable.')
  const page = pdf.addPage([pageWidth, pageHeight])

  const dataUrl = exportDataUrl(canvas, 'png', multiplier, pageWidth)
  const bytes = dataUrlBytes(dataUrl)
  if (!bytes) {
    throw new Error('Failed to rasterize canvas for flattened PDF export')
  }
  const image = await pdf.embedPng(bytes)
  page.drawImage(image, {
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
  })
  return pdf.save()
}

/**
 * Best-effort vector/text PDF. See PDF_VECTOR_LIMITATIONS — do not treat as print-accurate.
 */
export async function exportDesignPdfVector(
  canvas: Canvas,
  name: string,
  pageWidth: number,
  pageHeight: number,
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(name || 'Design')
  pdf.setCreator('Reverse editor')
  pdf.setSubject(
    `Vector PDF (limited). ${PDF_VECTOR_LIMITATIONS.join(' ')}`,
  )
  const page = pdf.addPage([pageWidth, pageHeight])
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)

  const bg = String(canvas.backgroundColor ?? '#ffffff')
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
    color: color(bg),
  })

  const items: FabricObject[] = []
  leaves(canvas.getObjects(), items)

  for (const obj of items) {
    const placed = util.qrDecompose(obj.calcTransformMatrix())
    const cx = placed.translateX
    const cy = pageHeight - placed.translateY
    const radians = (-placed.angle * Math.PI) / 180
    const cos = Math.cos(radians)
    const sin = Math.sin(radians)
    const opacity = obj.opacity ?? 1

    page.pushOperators(
      pushGraphicsState(),
      concatTransformationMatrix(cos, sin, -sin, cos, cx, cy),
    )

    if (obj instanceof FabricText) {
      const size = (obj.fontSize ?? 32) * Math.abs(placed.scaleX || 1)
      const weight = String(obj.fontWeight ?? '')
      const face = weight === 'bold' || Number(weight) >= 600 ? bold : font
      const lines = String(obj.text ?? '').split('\n')
      const lineHeight = size * 1.2
      const block = lineHeight * lines.length
      lines.forEach((line, index) => {
        // Helvetica cannot encode arbitrary Unicode — substitute visibly.
        const safe = line.replace(/[^\u0020-\u007e]/g, '?')
        const width = face.widthOfTextAtSize(safe, size)
        const align = obj.textAlign ?? 'left'
        const x =
          align === 'center' ? -width / 2 : align === 'right' ? -width : -width / 2
        page.drawText(safe, {
          x,
          y: block / 2 - lineHeight * (index + 1) + size * 0.2,
          size,
          font: face,
          color: color(obj.fill),
          opacity,
        })
      })
    } else if (obj instanceof Rect) {
      const w = (obj.width ?? 0) * Math.abs(placed.scaleX || 1)
      const h = (obj.height ?? 0) * Math.abs(placed.scaleY || 1)
      page.drawRectangle({
        x: -w / 2,
        y: -h / 2,
        width: w,
        height: h,
        color: color(obj.fill),
        opacity,
      })
    } else if (obj instanceof Ellipse || obj instanceof Circle) {
      const rx =
        obj instanceof Ellipse
          ? (obj.rx ?? 0) * Math.abs(placed.scaleX || 1)
          : (obj.radius ?? 0) * Math.abs(placed.scaleX || 1)
      const ry =
        obj instanceof Ellipse
          ? (obj.ry ?? 0) * Math.abs(placed.scaleY || 1)
          : (obj.radius ?? 0) * Math.abs(placed.scaleY || 1)
      page.drawEllipse({
        x: 0,
        y: 0,
        xScale: rx,
        yScale: ry,
        color: color(obj.fill),
        opacity,
      })
    } else if (obj instanceof FabricImage) {
      if (!obj.get('ocMissingAsset')) {
        const assetId = String(obj.get('ocAssetId') ?? '')
        let bytes: Uint8Array | null = null
        let mime = ''
        if (assetId) {
          try {
            const asset = await getAsset(assetId)
            if (asset) {
              bytes = new Uint8Array(await asset.blob.arrayBuffer())
              mime = asset.mimeType
            }
          } catch {
            bytes = null
          }
        }
        if (!bytes) {
          const src =
            (typeof obj.getSrc === 'function' ? obj.getSrc() : '') ||
            String(obj.get('src') ?? '')
          if (src.startsWith('data:')) {
            bytes = dataUrlBytes(src)
            mime = src
          }
        }
        if (bytes) {
          try {
            const isJpeg =
              mime.includes('image/jpeg') ||
              mime.includes('image/jpg') ||
              mime.includes('/jpeg') ||
              mime.includes('/jpg')
            const image = isJpeg ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes)
            const w = (obj.width ?? image.width) * Math.abs(placed.scaleX || 1)
            const h = (obj.height ?? image.height) * Math.abs(placed.scaleY || 1)
            page.drawImage(image, {
              x: -w / 2,
              y: -h / 2,
              width: w,
              height: h,
              opacity,
            })
          } catch {
            // Skip images the PDF library cannot embed.
          }
        }
      }
    }

    page.pushOperators(popGraphicsState())
  }

  return pdf.save()
}

/** Default export entry — flattened is the reliable fidelity path. */
export async function exportDesignPdf(
  canvas: Canvas,
  name: string,
  pageWidth: number,
  pageHeight: number,
  options: PdfExportOptions = {},
): Promise<Uint8Array> {
  const mode = options.mode ?? 'flattened'
  if (mode === 'vector') {
    return exportDesignPdfVector(canvas, name, pageWidth, pageHeight)
  }
  return exportDesignPdfFlattened(
    canvas,
    name,
    pageWidth,
    pageHeight,
    options.multiplier ?? 2,
  )
}

function pagesToExport(doc: DesignDocument, pageIds?: string[]): DesignPage[] {
  if (!pageIds || pageIds.length === 0) return doc.pages
  const wanted = new Set(pageIds)
  return doc.pages.filter((page) => wanted.has(page.id))
}

async function withOffscreenPageCanvas<T>(
  page: DesignPage,
  run: (canvas: Canvas) => Promise<T>,
): Promise<T> {
  const host = document.createElement('canvas')
  const canvas = new Canvas(host, {
    width: page.width,
    height: page.height,
    backgroundColor: page.background,
    preserveObjectStacking: true,
    renderOnAddRemove: false,
  })
  try {
    await hydrateCanvas(canvas, {
      version: DESIGN_SCHEMA_VERSION,
      id: 'export-temp',
      name: page.name,
      presetId: 'ig-post',
      pages: [page],
      activePageId: page.id,
      width: page.width,
      height: page.height,
      background: page.background,
      objects: page.objects,
      createdAt: 0,
      updatedAt: 0,
    })
    return await run(canvas)
  } finally {
    canvas.dispose()
  }
}

/**
 * Multi-page PDF. Flattened mode rasterizes each page for reliable fidelity.
 * Vector mode draws each page independently (same font/effect limits).
 */
export async function exportDocumentPdf(
  doc: DesignDocument,
  liveCanvas: Canvas | null,
  options: PdfExportOptions = {},
): Promise<Uint8Array> {
  const mode = options.mode ?? 'flattened'
  const multiplier = options.multiplier ?? 2
  const selected = pagesToExport(doc, options.pageIds)
  if (selected.length === 0) {
    throw new Error('No pages selected for PDF export')
  }

  if (selected.length === 1 && liveCanvas && selected[0]!.id === doc.activePageId) {
    return exportDesignPdf(
      liveCanvas,
      doc.name,
      selected[0]!.width,
      selected[0]!.height,
      { mode, multiplier },
    )
  }

  const pdf = await PDFDocument.create()
  pdf.setTitle(doc.name || 'Design')
  pdf.setCreator('Reverse editor')
  pdf.setSubject(
    mode === 'vector'
      ? `Multi-page vector PDF (limited). ${PDF_VECTOR_LIMITATIONS.join(' ')}`
      : 'Multi-page flattened PDF export (raster). Text is not selectable.',
  )

  for (const page of selected) {
    const useLive = liveCanvas && page.id === doc.activePageId
    if (mode === 'flattened') {
      const dataUrl = useLive
        ? exportDataUrl(liveCanvas!, 'png', multiplier, page.width)
        : await withOffscreenPageCanvas(page, async (canvas) =>
            exportDataUrl(canvas, 'png', multiplier, page.width),
          )
      const bytes = dataUrlBytes(dataUrl)
      if (!bytes) throw new Error(`Failed to rasterize page “${page.name}”`)
      const image = await pdf.embedPng(bytes)
      const pdfPage = pdf.addPage([page.width, page.height])
      pdfPage.drawImage(image, {
        x: 0,
        y: 0,
        width: page.width,
        height: page.height,
      })
    } else {
      const pageBytes = useLive
        ? await exportDesignPdfVector(liveCanvas!, doc.name, page.width, page.height)
        : await withOffscreenPageCanvas(page, (canvas) =>
            exportDesignPdfVector(canvas, doc.name, page.width, page.height),
          )
      const sourced = await PDFDocument.load(pageBytes)
      const [copied] = await pdf.copyPages(sourced, [0])
      pdf.addPage(copied)
    }
  }

  return pdf.save()
}

/** Rasterize one or all pages to downloadable data URLs. */
export async function exportDocumentRasters(
  doc: DesignDocument,
  liveCanvas: Canvas | null,
  format: 'png' | 'jpeg',
  multiplier: number,
  scope: RasterExportScope = 'current',
): Promise<Array<{ page: DesignPage; index: number; dataUrl: string }>> {
  const selected =
    scope === 'current'
      ? doc.pages.filter((page) => page.id === doc.activePageId)
      : doc.pages
  const results: Array<{ page: DesignPage; index: number; dataUrl: string }> = []

  for (let index = 0; index < selected.length; index += 1) {
    const page = selected[index]!
    const absoluteIndex = doc.pages.findIndex((item) => item.id === page.id)
    const dataUrl =
      liveCanvas && page.id === doc.activePageId
        ? exportDataUrl(liveCanvas, format, multiplier, page.width)
        : await withOffscreenPageCanvas(page, async (canvas) =>
            exportDataUrl(canvas, format, multiplier, page.width),
          )
    results.push({ page, index: absoluteIndex >= 0 ? absoluteIndex : index, dataUrl })
  }

  return results
}
