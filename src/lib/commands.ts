import { ActiveSelection, FabricImage, FabricObject, FabricText, Group, Rect } from 'fabric'
import type {
  DesignObject,
  ImageFit,
  ImageObject,
  TextStylePresetId,
} from './designSchema'
import { fullImageCrop, TEXT_STYLE_PRESETS } from './designSchema'
import { clampImageCrop, getAssetObjectUrl, putAsset } from './assets'
import { applyLock, designObjectToFabric, fabricToDesignObject, hydrateCanvas, serializeCanvas } from './fabricBridge'
import { applyThemeToDocument, type DesignMood } from './promptDesign'
import { cloneNodeWithFreshIds } from './sceneGraph'
import { useEditorStore } from '../store/editorStore'

let clipboard: DesignObject[] = []
let pasteIndex = 0

function canvasOf() {
  return useEditorStore.getState().canvas
}

function commit() {
  const history = useEditorStore.getState().history
  history?.commit()
  history?.syncSelection()
}

/** Clone with fresh IDs for every descendant, then offset the top-level node. */
function shifted(obj: DesignObject, offset: number): DesignObject {
  const cloned = cloneNodeWithFreshIds(obj)
  return {
    ...cloned,
    left: cloned.left + offset,
    top: cloned.top + offset,
  }
}

export async function insertDesignObjects(objects: DesignObject[], offset: number) {
  const canvas = canvasOf()
  if (!canvas || objects.length === 0) return
  const state = useEditorStore.getState()
  state.beginBatch()
  const created: FabricObject[] = []
  try {
    for (const obj of objects) {
      const fabricObj = await designObjectToFabric(shifted(obj, offset))
      if (!fabricObj) continue
      canvas.add(fabricObj)
      created.push(fabricObj)
    }
  } finally {
    state.endBatch()
  }
  if (created.length === 1) canvas.setActiveObject(created[0])
  else if (created.length > 1) {
    canvas.setActiveObject(new ActiveSelection(created, { canvas }))
  }
  canvas.requestRenderAll()
  commit()
}

export function copySelection() {
  const canvas = canvasOf()
  if (!canvas) return
  const objects = canvas
    .getActiveObjects()
    .map(fabricToDesignObject)
    .filter((obj): obj is DesignObject => obj !== null)
  if (!objects.length) return
  clipboard = objects
  pasteIndex = 0
}

export async function pasteClipboard() {
  if (!clipboard.length) return
  pasteIndex += 1
  await insertDesignObjects(clipboard, 24 * pasteIndex)
}

export async function duplicateSelection() {
  const canvas = canvasOf()
  if (!canvas) return
  const objects = canvas
    .getActiveObjects()
    .map(fabricToDesignObject)
    .filter((obj): obj is DesignObject => obj !== null)
  await insertDesignObjects(objects, 24)
}

export function groupSelection() {
  const canvas = canvasOf()
  if (!canvas) return
  const active = canvas.getActiveObject()
  if (!(active instanceof ActiveSelection)) return
  const objects = [...active.getObjects()]
  if (objects.length < 2) return
  const state = useEditorStore.getState()
  state.beginBatch()
  canvas.discardActiveObject()
  objects.forEach((obj) => canvas.remove(obj))
  const group = new Group(objects)
  group.set({ ocId: crypto.randomUUID(), ocType: 'group' })
  canvas.add(group)
  canvas.setActiveObject(group)
  state.endBatch()
  canvas.requestRenderAll()
  commit()
}

export function ungroupSelection() {
  const canvas = canvasOf()
  if (!canvas) return
  const active = canvas.getActiveObject()
  if (!(active instanceof Group) || active instanceof ActiveSelection) return
  const state = useEditorStore.getState()
  state.beginBatch()
  const objects = active.removeAll()
  canvas.remove(active)
  objects.forEach((obj) => canvas.add(obj))
  state.endBatch()
  if (objects.length > 1) {
    canvas.setActiveObject(new ActiveSelection(objects, { canvas }))
  } else if (objects[0]) {
    canvas.setActiveObject(objects[0])
  }
  canvas.requestRenderAll()
  commit()
}

export function patchActive(patch: {
  fill?: string
  opacity?: number
  text?: string
  fontSize?: number
  fontFamily?: string
  fontWeight?: string | number
  fontStyle?: 'normal' | 'italic'
  underline?: boolean
  textAlign?: 'left' | 'center' | 'right'
  lineHeight?: number
  charSpacing?: number
  boxWidth?: number
  locked?: boolean
  role?: import('./designSchema').LayerRole
}) {
  const canvas = canvasOf()
  if (!canvas) return
  const targets = canvas.getActiveObjects()
  if (!targets.length) return
  for (const obj of targets) {
    if (patch.opacity != null) obj.set('opacity', patch.opacity)
    if (patch.locked != null) applyLock(obj, patch.locked)
    if (patch.role != null) obj.set('ocRole', patch.role)
    if (patch.fill != null) obj.set('fill', patch.fill)
    if (obj instanceof FabricText) {
      if (patch.text != null) obj.set('text', patch.text)
      if (patch.fontSize != null) obj.set('fontSize', patch.fontSize)
      if (patch.fontFamily != null) obj.set('fontFamily', patch.fontFamily)
      if (patch.fontWeight != null) obj.set('fontWeight', patch.fontWeight)
      if (patch.fontStyle != null) obj.set('fontStyle', patch.fontStyle)
      if (patch.underline != null) obj.set('underline', patch.underline)
      if (patch.textAlign != null) {
        obj.set('textAlign', patch.textAlign)
        obj.set(
          'originX',
          patch.textAlign === 'center'
            ? 'center'
            : patch.textAlign === 'right'
              ? 'right'
              : 'left',
        )
      }
      if (patch.lineHeight != null) obj.set('lineHeight', patch.lineHeight)
      if (patch.charSpacing != null) obj.set('charSpacing', patch.charSpacing)
      if (patch.boxWidth != null && 'width' in obj) {
        obj.set('width', Math.max(40, patch.boxWidth))
      }
      const maybeInit = obj as FabricText & { initDimensions?: () => void }
      maybeInit.initDimensions?.()
    }
    obj.setCoords()
  }
  canvas.requestRenderAll()
  commit()
}

/** Apply a named text style preset to the active text selection. */
export function applyTextStylePreset(presetId: TextStylePresetId) {
  const preset = TEXT_STYLE_PRESETS.find((item) => item.id === presetId)
  if (!preset) return
  patchActive({
    fontSize: preset.fontSize,
    fontWeight: preset.fontWeight,
    lineHeight: preset.lineHeight,
    boxWidth: preset.boxWidth,
    fontStyle: 'normal',
  })
}

const SNAP = 8

export interface SnapGuideLines {
  x: number[]
  y: number[]
}

export function snapMoving(
  target: FabricObject,
  logicalWidth: number,
  logicalHeight: number,
): SnapGuideLines {
  const empty: SnapGuideLines = { x: [], y: [] }
  const canvas = target.canvas
  if (!canvas || target.get('ocLocked')) return empty
  const width = target.getScaledWidth()
  const height = target.getScaledHeight()
  const guidesX = [0, logicalWidth / 2, logicalWidth]
  const guidesY = [0, logicalHeight / 2, logicalHeight]
  for (const other of canvas.getObjects()) {
    if (other === target) continue
    const ow = other.getScaledWidth()
    const oh = other.getScaledHeight()
    const ol = other.left ?? 0
    const ot = other.top ?? 0
    guidesX.push(ol - ow / 2, ol, ol + ow / 2)
    guidesY.push(ot - oh / 2, ot, ot + oh / 2)
  }
  const activeX: number[] = []
  const activeY: number[] = []
  const snapAxis = (value: number, size: number, guides: number[], into: number[]) => {
    const points = [value - size / 2, value, value + size / 2]
    let best = value
    let bestDist = SNAP + 1
    let bestGuide: number | null = null
    for (const point of points) {
      for (const guide of guides) {
        const dist = Math.abs(point - guide)
        if (dist <= SNAP && dist < bestDist) {
          bestDist = dist
          best = value + (guide - point)
          bestGuide = guide
        }
      }
    }
    if (bestGuide != null) into.push(bestGuide)
    return best
  }
  target.set({
    left: snapAxis(target.left ?? 0, width, guidesX, activeX),
    top: snapAxis(target.top ?? 0, height, guidesY, activeY),
  })
  return { x: [...new Set(activeX)], y: [...new Set(activeY)] }
}

export async function applyDocumentTheme(mood: Exclude<DesignMood, 'auto'>) {
  const state = useEditorStore.getState()
  const canvas = state.canvas
  const document = state.document
  if (!canvas || !document) return
  state.beginBatch()
  try {
    const current = serializeCanvas(canvas, document)
    const themed = applyThemeToDocument(current, mood)
    await hydrateCanvas(canvas, themed)
    state.setDocument(themed)
  } finally {
    state.endBatch()
  }
  commit()
  state.markDirty()
}

function activeImage(): FabricImage | null {
  const canvas = canvasOf()
  const active = canvas?.getActiveObject()
  if (!active || canvas?.getActiveObjects().length !== 1) return null
  if (!(active instanceof FabricImage) && active.get('ocType') !== 'image') return null
  return active as FabricImage
}

function readImageModel(image: FabricImage): ImageObject {
  const naturalWidth = Math.max(1, Number(image.get('ocNaturalWidth')) || image.width || 1)
  const naturalHeight = Math.max(1, Number(image.get('ocNaturalHeight')) || image.height || 1)
  const crop = clampImageCrop(
    {
      x: image.cropX ?? 0,
      y: image.cropY ?? 0,
      width: image.width ?? naturalWidth,
      height: image.height ?? naturalHeight,
    },
    naturalWidth,
    naturalHeight,
  )
  const fitRaw = image.get('ocFit')
  const fit: ImageFit =
    fitRaw === 'cover' || fitRaw === 'stretch' || fitRaw === 'contain' ? fitRaw : 'contain'
  return {
    id: String(image.get('ocId') ?? ''),
    type: 'image',
    left: image.left ?? 0,
    top: image.top ?? 0,
    angle: image.angle ?? 0,
    scaleX: 1,
    scaleY: 1,
    flipX: Boolean(image.flipX),
    flipY: Boolean(image.flipY),
    assetId: String(image.get('ocAssetId') ?? ''),
    naturalWidth,
    naturalHeight,
    width: Math.max(1, Number(image.get('ocFrameWidth')) || crop.width),
    height: Math.max(1, Number(image.get('ocFrameHeight')) || crop.height),
    fit,
    crop,
  }
}

function applyCropAndFitToActive(image: FabricImage, model: ImageObject) {
  const crop = clampImageCrop(model.crop, model.naturalWidth, model.naturalHeight)
  const fitScaleX =
    model.fit === 'stretch'
      ? model.width / Math.max(1, crop.width)
      : model.fit === 'cover'
        ? Math.max(model.width / Math.max(1, crop.width), model.height / Math.max(1, crop.height))
        : Math.min(model.width / Math.max(1, crop.width), model.height / Math.max(1, crop.height))
  const fitScaleY =
    model.fit === 'stretch'
      ? model.height / Math.max(1, crop.height)
      : fitScaleX

  image.set({
    cropX: crop.x,
    cropY: crop.y,
    width: crop.width,
    height: crop.height,
    scaleX: fitScaleX,
    scaleY: fitScaleY,
    ocFit: model.fit,
    ocFrameWidth: model.width,
    ocFrameHeight: model.height,
    ocNaturalWidth: model.naturalWidth,
    ocNaturalHeight: model.naturalHeight,
  })

  if (model.fit === 'cover') {
    image.clipPath = new Rect({
      left: 0,
      top: 0,
      width: model.width,
      height: model.height,
      originX: 'center',
      originY: 'center',
      absolutePositioned: false,
    })
  } else {
    image.clipPath = undefined
  }
  image.setCoords()
}

export function setActiveImageFit(fit: ImageFit) {
  const image = activeImage()
  const canvas = canvasOf()
  if (!image || !canvas) return
  const model = { ...readImageModel(image), fit }
  applyCropAndFitToActive(image, model)
  canvas.requestRenderAll()
  commit()
}

/** Resize the image display frame (not source crop) and re-apply fit. */
export function setActiveImageFrameSize(width: number, height: number) {
  const image = activeImage()
  const canvas = canvasOf()
  if (!image || !canvas) return
  const model = readImageModel(image)
  applyCropAndFitToActive(image, {
    ...model,
    width: Math.max(8, width),
    height: Math.max(8, height),
  })
  canvas.requestRenderAll()
  commit()
}

/** Nudge crop window inside the source (focal pan), keeping crop size. */
export function panActiveImageCrop(dxFraction: number, dyFraction: number) {
  const image = activeImage()
  const canvas = canvasOf()
  if (!image || !canvas) return
  const model = readImageModel(image)
  const nextX = model.crop.x + model.naturalWidth * dxFraction
  const nextY = model.crop.y + model.naturalHeight * dyFraction
  applyCropAndFitToActive(image, {
    ...model,
    crop: clampImageCrop(
      {
        x: nextX,
        y: nextY,
        width: model.crop.width,
        height: model.crop.height,
      },
      model.naturalWidth,
      model.naturalHeight,
    ),
  })
  canvas.requestRenderAll()
  commit()
}

/** Inset crop from each edge as a fraction of natural size (0–0.45). */
export function setActiveImageCropInsets(insets: {
  top: number
  right: number
  bottom: number
  left: number
}) {
  const image = activeImage()
  const canvas = canvasOf()
  if (!image || !canvas) return
  const model = readImageModel(image)
  const clampInset = (value: number) => Math.min(0.45, Math.max(0, value))
  const top = clampInset(insets.top)
  const right = clampInset(insets.right)
  const bottom = clampInset(insets.bottom)
  const left = clampInset(insets.left)
  const x = model.naturalWidth * left
  const y = model.naturalHeight * top
  const width = model.naturalWidth * (1 - left - right)
  const height = model.naturalHeight * (1 - top - bottom)
  applyCropAndFitToActive(image, {
    ...model,
    crop: clampImageCrop({ x, y, width, height }, model.naturalWidth, model.naturalHeight),
  })
  canvas.requestRenderAll()
  commit()
}

export function resetActiveImageCrop() {
  const image = activeImage()
  const canvas = canvasOf()
  if (!image || !canvas) return
  const model = readImageModel(image)
  applyCropAndFitToActive(image, {
    ...model,
    crop: fullImageCrop(model.naturalWidth, model.naturalHeight),
  })
  canvas.requestRenderAll()
  commit()
}

export async function relinkActiveImageFromFile(file: File) {
  const image = activeImage()
  const canvas = canvasOf()
  if (!image || !canvas) return

  const record = await putAsset(file)
  const objectUrl = await getAssetObjectUrl(record.id)
  if (!objectUrl) return

  const previous = readImageModel(image)
  const replacement = await FabricImage.fromURL(objectUrl, { crossOrigin: 'anonymous' })
  const crop = fullImageCrop(record.width, record.height)
  const frameWidth = previous.width > 0 ? previous.width : record.width
  const frameHeight = previous.height > 0 ? previous.height : record.height

  replacement.set({
    left: image.left,
    top: image.top,
    angle: image.angle,
    flipX: image.flipX,
    flipY: image.flipY,
    opacity: image.opacity,
    originX: 'center',
    originY: 'center',
    ocId: image.get('ocId'),
    ocType: 'image',
    ocRole: image.get('ocRole') ?? 'media',
    ocName: image.get('ocName') ?? '',
    ocLocked: image.get('ocLocked'),
    ocAssetId: record.id,
    ocNaturalWidth: record.width,
    ocNaturalHeight: record.height,
    ocFit: previous.fit,
    ocFrameWidth: frameWidth,
    ocFrameHeight: frameHeight,
    ocMissingAsset: false,
    ocLegacySrc: '',
  })
  applyCropAndFitToActive(replacement, {
    ...previous,
    assetId: record.id,
    naturalWidth: record.width,
    naturalHeight: record.height,
    width: frameWidth,
    height: frameHeight,
    crop,
  })

  const index = canvas.getObjects().indexOf(image)
  canvas.remove(image)
  if (index >= 0) canvas.insertAt(index, replacement)
  else canvas.add(replacement)
  canvas.setActiveObject(replacement)
  canvas.requestRenderAll()
  commit()
}
