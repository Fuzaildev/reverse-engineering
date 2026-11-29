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
  Shadow,
  Textbox,
} from 'fabric'
import type {
  BlendMode,
  DesignDocument,
  DesignObject,
  ImageFit,
  ImageObject,
  LayerShadow,
} from './designSchema'
import { TRANSFORM_DEFAULTS, fullImageCrop, isImageFit } from './designSchema'
import { writeActiveSurface } from './designPages'
import { clampImageCrop, getAssetObjectUrl } from './assets'
import { mapWithConcurrency } from './asyncPool'
import { FONT_SANS } from './fonts'

/** Cap parallel object loads so image-heavy designs do not saturate the tab. */
const CANVAS_OBJECT_LOAD_CONCURRENCY = 8

FabricObject.customProperties = [
  'ocId',
  'ocType',
  'ocLocked',
  'ocRole',
  'ocName',
  'ocAssetId',
  'ocNaturalWidth',
  'ocNaturalHeight',
  'ocFit',
  'ocFrameWidth',
  'ocFrameHeight',
  'ocMissingAsset',
  'ocLegacySrc',
]

function createObjectId(): string {
  return crypto.randomUUID()
}

export function applyBackground(canvas: Canvas, color: string) {
  canvas.backgroundColor = color
  canvas.requestRenderAll()
}

export function remeasureText(canvas: Canvas) {
  const visit = (obj: FabricObject) => {
    if (obj instanceof FabricText) {
      obj.initDimensions()
      obj.setCoords()
    }
    if (obj instanceof Group) obj.forEachObject(visit)
  }
  canvas.forEachObject(visit)
  canvas.requestRenderAll()
}

export function applyLock(obj: FabricObject, locked: boolean) {
  obj.set({
    ocLocked: locked,
    lockMovementX: locked,
    lockMovementY: locked,
    lockScalingX: locked,
    lockScalingY: locked,
    lockRotation: locked,
    hasControls: !locked,
  })
}

export async function hydrateCanvas(
  canvas: Canvas,
  doc: DesignDocument,
): Promise<{ loaded: number; failed: number }> {
  canvas.clear()
  canvas.setDimensions({ width: doc.width, height: doc.height })
  applyBackground(canvas, doc.background)

  const created = await mapWithConcurrency(
    doc.objects,
    CANVAS_OBJECT_LOAD_CONCURRENCY,
    (designObject) => designObjectToFabric(designObject),
  )

  let loaded = 0
  let failed = 0
  for (let i = 0; i < created.length; i += 1) {
    const fabricObj = created[i]
    if (fabricObj) {
      canvas.add(fabricObj)
      loaded += 1
    } else {
      failed += 1
      const source = doc.objects[i]
      console.warn('Unsupported or failed object skipped during hydrate', {
        id: source?.id,
        type: source?.type,
      })
    }
  }
  canvas.requestRenderAll()
  return { loaded, failed }
}

function fabricTransformFromNode(designObject: DesignObject) {
  return {
    left: designObject.left,
    top: designObject.top,
    angle: designObject.angle ?? TRANSFORM_DEFAULTS.angle,
    scaleX: designObject.scaleX ?? TRANSFORM_DEFAULTS.scaleX,
    scaleY: designObject.scaleY ?? TRANSFORM_DEFAULTS.scaleY,
    flipX: designObject.flipX ?? TRANSFORM_DEFAULTS.flipX,
    flipY: designObject.flipY ?? TRANSFORM_DEFAULTS.flipY,
    opacity: designObject.opacity ?? 1,
    visible: designObject.visible !== false,
  }
}

export async function designObjectToFabric(
  obj: DesignObject,
): Promise<FabricObject | null> {
  if (obj.type === 'group') {
    const childObjects = await mapWithConcurrency(
      obj.children,
      CANVAS_OBJECT_LOAD_CONCURRENCY,
      (child) => designObjectToFabric(child),
    )
    const fabricChildren = childObjects.filter((child): child is FabricObject => Boolean(child))
    if (fabricChildren.length !== obj.children.length) {
      console.warn('Group hydrate skipped unsupported child nodes', {
        groupId: obj.id,
        expected: obj.children.length,
        loaded: fabricChildren.length,
      })
    }
    if (fabricChildren.length === 0) {
      console.warn('Group has no loadable children; refusing empty placeholder', { groupId: obj.id })
      return null
    }
    const group = new Group(fabricChildren, {
      ...fabricTransformFromNode(obj),
      originX: 'center',
      originY: 'center',
      globalCompositeOperation: obj.blendMode ?? 'source-over',
      stroke: obj.stroke,
      strokeWidth: obj.strokeWidth ?? 0,
    })
    group.set({
      ocId: obj.id,
      ocType: 'group',
      ocRole: obj.role ?? 'auto',
      ocName: obj.name ?? '',
    })
    applyEffects(group, obj)
    applyLock(group, Boolean(obj.locked))
    return group
  }

  const common = {
    ...fabricTransformFromNode(obj),
    ocId: obj.id,
    ocType: obj.type,
    ocRole: obj.role ?? 'auto',
    ocName: obj.name ?? '',
    globalCompositeOperation: obj.blendMode ?? 'source-over',
    stroke: obj.stroke,
    strokeWidth: obj.strokeWidth ?? 0,
  }

  let fabricObj: FabricObject | null = null

  switch (obj.type) {
    case 'text': {
      const align = obj.textAlign ?? 'left'
      const fontSize = obj.fontSize
      const boxWidth = Math.max(
        40,
        obj.boxWidth ??
          Math.min(720, Math.max(120, Math.ceil(obj.text.length * fontSize * 0.55))),
      )
      fabricObj = new Textbox(obj.text, {
        ...common,
        originX: align === 'center' ? 'center' : align === 'right' ? 'right' : 'left',
        originY: 'top',
        width: boxWidth,
        fontSize,
        fontFamily: obj.fontFamily ?? FONT_SANS,
        fontWeight: obj.fontWeight ?? 'normal',
        fontStyle: obj.fontStyle ?? 'normal',
        underline: obj.underline === true,
        lineHeight: obj.lineHeight ?? 1.16,
        charSpacing: obj.charSpacing ?? 0,
        fill: obj.fill,
        textAlign: align,
        splitByGrapheme: false,
      })
      break
    }
    case 'rect':
      fabricObj = new Rect({
        ...common,
        originX: 'center',
        originY: 'center',
        width: obj.width,
        height: obj.height,
        fill: obj.fill,
        rx: obj.rx ?? 0,
        ry: obj.ry ?? 0,
      })
      break
    case 'circle':
      fabricObj = new Circle({
        ...common,
        originX: 'center',
        originY: 'center',
        radius: obj.radius,
        fill: obj.fill,
      })
      break
    case 'ellipse':
      fabricObj = new Ellipse({
        ...common,
        originX: 'center',
        originY: 'center',
        rx: obj.rx,
        ry: obj.ry,
        fill: obj.fill,
      })
      break
    case 'image': {
      fabricObj = await hydrateImageObject(obj, common)
      break
    }
    default:
      return null
  }

  if (fabricObj) {
    applyEffects(fabricObj, obj)
    applyLock(fabricObj, Boolean(obj.locked))
  }
  return fabricObj
}

function applyEffects(fabricObj: FabricObject, obj: DesignObject) {
  if (obj.shadow) {
    fabricObj.set(
      'shadow',
      new Shadow({
        color: obj.shadow.color,
        blur: obj.shadow.blur,
        offsetX: obj.shadow.offsetX,
        offsetY: obj.shadow.offsetY,
      }),
    )
  } else {
    fabricObj.set('shadow', null)
  }
}

function fitScaleForCrop(
  fit: ImageFit,
  frameWidth: number,
  frameHeight: number,
  cropWidth: number,
  cropHeight: number,
): { scaleX: number; scaleY: number } {
  const safeCropW = Math.max(1, cropWidth)
  const safeCropH = Math.max(1, cropHeight)
  const safeFrameW = Math.max(1, frameWidth)
  const safeFrameH = Math.max(1, frameHeight)
  if (fit === 'stretch') {
    return { scaleX: safeFrameW / safeCropW, scaleY: safeFrameH / safeCropH }
  }
  const contain = Math.min(safeFrameW / safeCropW, safeFrameH / safeCropH)
  const cover = Math.max(safeFrameW / safeCropW, safeFrameH / safeCropH)
  const uniform = fit === 'cover' ? cover : contain
  return { scaleX: uniform, scaleY: uniform }
}

function applyImageCropAndFit(image: FabricImage, designImage: ImageObject) {
  const crop = clampImageCrop(
    designImage.crop,
    designImage.naturalWidth,
    designImage.naturalHeight,
  )
  const fit = designImage.fit
  const fitScale = fitScaleForCrop(
    fit,
    designImage.width,
    designImage.height,
    crop.width,
    crop.height,
  )

  image.set({
    cropX: crop.x,
    cropY: crop.y,
    width: crop.width,
    height: crop.height,
    scaleX: fitScale.scaleX * (designImage.scaleX ?? 1),
    scaleY: fitScale.scaleY * (designImage.scaleY ?? 1),
  })

  if (fit === 'cover') {
    image.clipPath = new Rect({
      left: 0,
      top: 0,
      width: designImage.width,
      height: designImage.height,
      originX: 'center',
      originY: 'center',
      absolutePositioned: false,
    })
  } else {
    image.clipPath = undefined
  }
}

async function createMissingImagePlaceholder(
  designImage: ImageObject,
  common: Record<string, unknown>,
): Promise<FabricImage> {
  const canvasEl = document.createElement('canvas')
  const pixelW = Math.max(8, Math.round(designImage.width))
  const pixelH = Math.max(8, Math.round(designImage.height))
  canvasEl.width = pixelW
  canvasEl.height = pixelH
  const ctx = canvasEl.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#cfc8bc'
    ctx.fillRect(0, 0, pixelW, pixelH)
    ctx.strokeStyle = '#8a857c'
    ctx.lineWidth = 2
    ctx.strokeRect(1, 1, pixelW - 2, pixelH - 2)
    ctx.fillStyle = '#5c574f'
    ctx.font = `${Math.max(12, Math.round(Math.min(pixelW, pixelH) * 0.08))}px sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('Missing image', pixelW / 2, pixelH / 2)
  }
  const placeholder = await FabricImage.fromURL(canvasEl.toDataURL('image/png'))
  placeholder.set({
    ...common,
    originX: 'center',
    originY: 'center',
    ocAssetId: designImage.assetId,
    ocNaturalWidth: designImage.naturalWidth,
    ocNaturalHeight: designImage.naturalHeight,
    ocFit: designImage.fit,
    ocFrameWidth: designImage.width,
    ocFrameHeight: designImage.height,
    ocMissingAsset: true,
    ocLegacySrc: designImage.legacySrc ?? '',
    scaleX: designImage.scaleX ?? 1,
    scaleY: designImage.scaleY ?? 1,
  })
  return placeholder
}

async function resolveImageSourceUrl(designImage: ImageObject): Promise<string | null> {
  if (designImage.assetId) {
    const url = await getAssetObjectUrl(designImage.assetId)
    if (url) return url
  }
  if (designImage.legacySrc) return designImage.legacySrc
  return null
}

async function hydrateImageObject(
  designImage: ImageObject,
  common: Record<string, unknown>,
): Promise<FabricObject | null> {
  try {
    const sourceUrl = await resolveImageSourceUrl(designImage)
    if (!sourceUrl) {
      return createMissingImagePlaceholder(designImage, common)
    }

    const image = await FabricImage.fromURL(sourceUrl, { crossOrigin: 'anonymous' })
    const naturalWidth =
      designImage.naturalWidth > 0
        ? designImage.naturalWidth
        : Math.max(1, image.width ?? 1)
    const naturalHeight =
      designImage.naturalHeight > 0
        ? designImage.naturalHeight
        : Math.max(1, image.height ?? 1)
    const normalized: ImageObject = {
      ...designImage,
      naturalWidth,
      naturalHeight,
      crop:
        designImage.crop.width > 0 && designImage.crop.height > 0
          ? clampImageCrop(designImage.crop, naturalWidth, naturalHeight)
          : fullImageCrop(naturalWidth, naturalHeight),
      width: designImage.width > 0 ? designImage.width : naturalWidth,
      height: designImage.height > 0 ? designImage.height : naturalHeight,
    }

    image.set({
      ...common,
      originX: 'center',
      originY: 'center',
      ocAssetId: normalized.assetId,
      ocNaturalWidth: normalized.naturalWidth,
      ocNaturalHeight: normalized.naturalHeight,
      ocFit: normalized.fit,
      ocFrameWidth: normalized.width,
      ocFrameHeight: normalized.height,
      ocMissingAsset: false,
      ocLegacySrc: normalized.legacySrc ?? '',
    })
    applyImageCropAndFit(image, normalized)
    return image
  } catch (error) {
    console.warn('Image hydrate failed; using placeholder', {
      id: designImage.id,
      assetId: designImage.assetId,
      error,
    })
    return createMissingImagePlaceholder(designImage, common)
  }
}

function serializeImageObject(
  imageObject: FabricImage,
  base: Omit<DesignObject, 'type'> & { id: string },
): ImageObject {
  const naturalWidth = Math.max(
    1,
    Number(imageObject.get('ocNaturalWidth')) || imageObject.width || 1,
  )
  const naturalHeight = Math.max(
    1,
    Number(imageObject.get('ocNaturalHeight')) || imageObject.height || 1,
  )
  const crop = clampImageCrop(
    {
      x: imageObject.cropX ?? 0,
      y: imageObject.cropY ?? 0,
      width: imageObject.width ?? naturalWidth,
      height: imageObject.height ?? naturalHeight,
    },
    naturalWidth,
    naturalHeight,
  )
  const fitRaw = imageObject.get('ocFit')
  const fit: ImageFit = isImageFit(fitRaw) ? fitRaw : 'contain'
  const frameWidth = Math.max(
    1,
    Number(imageObject.get('ocFrameWidth')) || crop.width,
  )
  const frameHeight = Math.max(
    1,
    Number(imageObject.get('ocFrameHeight')) || crop.height,
  )
  const fitScale = fitScaleForCrop(fit, frameWidth, frameHeight, crop.width, crop.height)
  const userScaleX =
    fitScale.scaleX === 0 ? 1 : (imageObject.scaleX ?? 1) / fitScale.scaleX
  const userScaleY =
    fitScale.scaleY === 0 ? 1 : (imageObject.scaleY ?? 1) / fitScale.scaleY

  const assetId = String(imageObject.get('ocAssetId') ?? '')
  const legacySrc = String(imageObject.get('ocLegacySrc') ?? '')
  const missing = Boolean(imageObject.get('ocMissingAsset'))

  return {
    ...base,
    type: 'image',
    assetId,
    naturalWidth,
    naturalHeight,
    width: frameWidth,
    height: frameHeight,
    fit,
    crop,
    scaleX: userScaleX,
    scaleY: userScaleY,
    ...(legacySrc && (missing || !assetId) ? { legacySrc } : {}),
  }
}

function readLayerShadowFromFabric(fabricObject: FabricObject): LayerShadow | null {
  const shadow = fabricObject.shadow as Shadow | null | undefined
  if (!shadow) return null
  return {
    color: String(shadow.color ?? 'rgba(0,0,0,0.35)'),
    blur: shadow.blur ?? 0,
    offsetX: shadow.offsetX ?? 0,
    offsetY: shadow.offsetY ?? 0,
  }
}

function nodeTransformFromFabric(fabricObject: FabricObject) {
  return {
    left: fabricObject.left ?? 0,
    top: fabricObject.top ?? 0,
    angle: fabricObject.angle ?? 0,
    // Keep scale separate from base geometry — do not bake into width/radius.
    scaleX: fabricObject.scaleX ?? 1,
    scaleY: fabricObject.scaleY ?? 1,
    flipX: Boolean(fabricObject.flipX),
    flipY: Boolean(fabricObject.flipY),
  }
}

export function fabricToDesignObject(obj: FabricObject): DesignObject | null {
  if (obj instanceof Group && !(obj instanceof ActiveSelection)) {
    const children = obj
      .getObjects()
      .map((child) => fabricToDesignObject(child))
      .filter((child): child is DesignObject => child !== null)
    if (children.length === 0) {
      console.warn('Refusing to serialize group without children as a rectangle', {
        id: obj.get('ocId'),
      })
      return null
    }
    return {
      id: (obj.get('ocId') as string) || createObjectId(),
      type: 'group',
      ...nodeTransformFromFabric(obj),
      opacity: obj.opacity ?? 1,
      locked: Boolean(obj.get('ocLocked')),
      visible: obj.visible !== false,
      name: String(obj.get('ocName') ?? ''),
      role: (obj.get('ocRole') as DesignObject['role']) || 'auto',
      blendMode: (obj.globalCompositeOperation as BlendMode) || 'source-over',
      shadow: readLayerShadowFromFabric(obj),
      stroke: typeof obj.stroke === 'string' ? obj.stroke : undefined,
      strokeWidth: obj.strokeWidth ?? 0,
      children,
    }
  }

  const objectId = (obj.get('ocId') as string) || createObjectId()
  const objectTypeRaw = String(obj.get('ocType') ?? obj.type ?? '')
  const objectType = objectTypeRaw as DesignObject['type'] | 'textbox' | undefined
  const transform = nodeTransformFromFabric(obj)
  const base = {
    id: objectId,
    ...transform,
    opacity: obj.opacity ?? 1,
    locked: Boolean(obj.get('ocLocked')),
    role: (obj.get('ocRole') as DesignObject['role']) || 'auto',
    visible: obj.visible !== false,
    name: String(obj.get('ocName') ?? ''),
    blendMode: (obj.globalCompositeOperation as BlendMode) || 'source-over',
    shadow: readLayerShadowFromFabric(obj),
    stroke: typeof obj.stroke === 'string' ? obj.stroke : undefined,
    strokeWidth: obj.strokeWidth ?? 0,
  }

  if (obj instanceof FabricText || objectType === 'text' || objectType === 'textbox') {
    const textObject = obj as FabricText
    const isBox = obj instanceof Textbox || objectType === 'textbox'
    const boxWidth = isBox
      ? Math.max(40, (obj as Textbox).width ?? 0)
      : undefined
    return {
      ...base,
      type: 'text',
      text: textObject.text ?? '',
      fontSize: textObject.fontSize ?? 32,
      fontFamily: textObject.fontFamily,
      fontWeight: textObject.fontWeight,
      fontStyle:
        textObject.fontStyle === 'italic' || textObject.fontStyle === 'oblique'
          ? 'italic'
          : 'normal',
      underline: Boolean(textObject.underline),
      boxWidth,
      lineHeight: textObject.lineHeight,
      charSpacing: textObject.charSpacing,
      fill: String(textObject.fill ?? '#000000'),
      textAlign: (textObject.textAlign as 'left' | 'center' | 'right') ?? 'left',
    }
  }

  if (obj instanceof Rect || objectType === 'rect') {
    const rectObject = obj as Rect
    return {
      ...base,
      type: 'rect',
      // Unscaled base — scaleX/scaleY live on the transform fields.
      width: rectObject.width ?? 0,
      height: rectObject.height ?? 0,
      fill: String(rectObject.fill ?? '#cccccc'),
      rx: rectObject.rx,
      ry: rectObject.ry,
    }
  }

  if (obj instanceof Ellipse || objectType === 'ellipse') {
    const ellipseObject = obj as Ellipse
    return {
      ...base,
      type: 'ellipse',
      rx: ellipseObject.rx ?? 0,
      ry: ellipseObject.ry ?? 0,
      fill: String(ellipseObject.fill ?? '#cccccc'),
    }
  }

  if (obj instanceof Circle || objectType === 'circle') {
    const circleObject = obj as Circle
    return {
      ...base,
      type: 'circle',
      // Preserve non-uniform scale via scaleX/scaleY (not radius * scaleX only).
      radius: circleObject.radius ?? 0,
      fill: String(circleObject.fill ?? '#cccccc'),
    }
  }

  if (obj instanceof FabricImage || objectType === 'image') {
    return serializeImageObject(obj as FabricImage, base)
  }

  return null
}

export function serializeCanvas(
  canvas: Canvas,
  base: DesignDocument,
): DesignDocument {
  const objects: DesignObject[] = []
  for (const obj of canvas.getObjects()) {
    const design = fabricToDesignObject(obj)
    if (design) objects.push(design)
  }

  return writeActiveSurface(base, {
    width: base.width,
    height: base.height,
    background: String(canvas.backgroundColor ?? base.background),
    objects,
  })
}

export function exportDataUrl(
  canvas: Canvas,
  format: 'png' | 'jpeg',
  multiplier: number,
  logicalWidth: number,
): string {
  const pixelWidth = canvas.getWidth() || logicalWidth
  const fit = logicalWidth / pixelWidth
  return canvas.toDataURL({
    format,
    multiplier: multiplier * fit,
    quality: format === 'jpeg' ? 0.92 : 1,
  })
}

export function downloadDataUrl(dataUrl: string, filename: string) {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  a.click()
}

export function downloadBytes(bytes: Uint8Array, filename: string, mime: string) {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const blob = new Blob([copy], { type: mime })
  const url = URL.createObjectURL(blob)
  downloadDataUrl(url, filename)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
