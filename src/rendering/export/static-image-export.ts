import Konva from 'konva'
import {
  canvasToBlob,
  getEncodedMimeType,
  getFormatForMimeType,
  getMimeTypeForFormat,
  validateOutputDimensions,
  validateQuality,
  validateSourceDimensions,
} from './export-utils'
import type { StaticImageFormat, StaticImageMimeType } from './export-utils'

export interface StaticImageExportOptions {
  width: number
  height: number
  sourceWidth: number
  sourceHeight: number
  format?: StaticImageFormat
  quality?: number
  watermark?: { text: string } | null
  signal?: AbortSignal
}

export interface StaticImageExportResult {
  blob: Blob
  width: number
  height: number
  requestedFormat: StaticImageFormat
  format: StaticImageFormat
  mimeType: StaticImageMimeType
  usedFallback: boolean
}

const ARTBOARD_BACKGROUND_NAME = 'artboard-background'

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (!signal?.aborted) return
  const error = new Error('Image export was cancelled.')
  error.name = 'AbortError'
  throw error
}

function removeEditorOnlyNodes(node: Konva.Node): void {
  if (node.name().split(/\s+/).includes(ARTBOARD_BACKGROUND_NAME)) {
    node.setAttr('strokeEnabled', false)
    node.setAttr('shadowEnabled', false)
  }

  if (!(node instanceof Konva.Group)) return

  for (const child of [...node.getChildren()]) {
    if (child.getClassName() === 'Transformer') {
      child.destroy()
      continue
    }

    removeEditorOnlyNodes(child)
  }
}

function prepareFilteredImagesForExport(node: Konva.Node): void {
  if (node.getClassName() === 'Image') {
    const image = node as Konva.Image
    if ((image.filters() ?? []).length > 0) {
      const absoluteScale = image.getAbsoluteScale()
      const pixelRatio = Math.max(0.01, Math.min(1, Math.max(Math.abs(absoluteScale.x), Math.abs(absoluteScale.y))))
      const blur = image.getAttr('screenwellBlur')
      if (typeof blur === 'number') image.blurRadius(blur * pixelRatio)
      image.clearCache()
      image.cache({ pixelRatio, hitCanvasPixelRatio: 1 })
    }
  }

  if (node instanceof Konva.Group) {
    for (const child of node.getChildren()) prepareFilteredImagesForExport(child)
  }
}

function drawWatermark(canvas: HTMLCanvasElement, text: string): void {
  const context = canvas.getContext('2d')
  if (!context) return
  const size = Math.max(12, Math.round(Math.min(canvas.width, canvas.height) * 0.026))
  const paddingX = Math.round(size * 0.8)
  const paddingY = Math.round(size * 0.45)
  const margin = Math.round(Math.min(canvas.width, canvas.height) * 0.032)
  context.save()
  context.font = `500 ${size}px Inter, ui-sans-serif, system-ui, sans-serif`
  context.textBaseline = 'middle'
  const label = text.slice(0, 80)
  const width = context.measureText(label).width + paddingX * 2
  const height = size + paddingY * 2
  const x = canvas.width - margin - width
  const y = canvas.height - margin - height
  context.fillStyle = 'rgba(0, 0, 0, 0.55)'
  const radius = height / 2
  context.beginPath()
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
  context.closePath()
  context.fill()
  context.fillStyle = '#ffffff'
  context.fillText(label, x + paddingX, y + height / 2)
  context.restore()
}

export async function exportStaticImage(
  scene: Konva.Group,
  options: StaticImageExportOptions,
): Promise<StaticImageExportResult> {
  throwIfAborted(options.signal)
  validateOutputDimensions(options.width, options.height)
  validateSourceDimensions(options.sourceWidth, options.sourceHeight)
  validateQuality(options.quality)

  const requestedFormat = options.format ?? 'png'
  if (requestedFormat !== 'png' && requestedFormat !== 'jpeg' && requestedFormat !== 'webp') {
    throw new RangeError('Export format must be PNG, JPEG, or WebP.')
  }

  if (!(scene instanceof Konva.Group)) {
    throw new TypeError('Static image export requires a Konva Group scene.')
  }

  if (typeof document === 'undefined') {
    throw new Error('Static image export requires a browser document.')
  }

  const container = document.createElement('div')
  let stage: Konva.Stage | undefined
  let sceneClone: Konva.Group | undefined

  try {
    stage = new Konva.Stage({
      container,
      width: options.width,
      height: options.height,
      listening: false,
    })

    const layer = new Konva.Layer({ listening: false, hitGraphEnabled: false })
    stage.add(layer)

    if (requestedFormat === 'jpeg') {
      layer.add(new Konva.Rect({
        x: 0,
        y: 0,
        width: options.width,
        height: options.height,
        fill: '#ffffff',
        strokeEnabled: false,
        listening: false,
        perfectDrawEnabled: false,
      }))
    }

    sceneClone = scene.clone({
      x: 0,
      y: 0,
      scaleX: options.width / options.sourceWidth,
      scaleY: options.height / options.sourceHeight,
      rotation: 0,
      offsetX: 0,
      offsetY: 0,
      skewX: 0,
      skewY: 0,
      draggable: false,
      listening: false,
    })
    removeEditorOnlyNodes(sceneClone)
    layer.add(sceneClone)
    prepareFilteredImagesForExport(sceneClone)

    const canvas = stage.toCanvas({ pixelRatio: 1 })
    throwIfAborted(options.signal)
    if (canvas.width !== options.width || canvas.height !== options.height) {
      throw new Error('The browser did not create a canvas at the requested export dimensions.')
    }

    if (options.watermark?.text.trim()) drawWatermark(canvas, options.watermark.text.trim())

    const requestedMimeType = getMimeTypeForFormat(requestedFormat)
    const blob = await canvasToBlob(canvas, requestedMimeType, options.quality, options.signal)
    throwIfAborted(options.signal)
    const mimeType = getEncodedMimeType(blob.type)

    return {
      blob,
      width: options.width,
      height: options.height,
      requestedFormat,
      format: getFormatForMimeType(mimeType),
      mimeType,
      usedFallback: mimeType !== requestedMimeType,
    }
  } finally {
    try {
      sceneClone?.destroy()
    } finally {
      try {
        stage?.destroy()
      } finally {
        container.replaceChildren()
      }
    }
  }
}
