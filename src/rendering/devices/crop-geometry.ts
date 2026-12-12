export interface NormalizedCrop {
  /** Normalized source-image focal point; 0 is left/top, 0.5 is center, 1 is right/bottom. */
  x: number
  y: number
  /** Additional magnification over the minimum cover scale. */
  zoom: number
}

export interface CropRect {
  x: number
  y: number
  width: number
  height: number
}

export const DEFAULT_CROP: Readonly<NormalizedCrop> = { x: 0.5, y: 0.5, zoom: 1 }
export const MIN_CROP_ZOOM = 1
export const MAX_CROP_ZOOM = 8

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback
}

export function clampCrop(crop: NormalizedCrop): NormalizedCrop {
  return {
    x: clamp(finiteOr(crop.x, DEFAULT_CROP.x), 0, 1),
    y: clamp(finiteOr(crop.y, DEFAULT_CROP.y), 0, 1),
    zoom: clamp(finiteOr(crop.zoom, DEFAULT_CROP.zoom), MIN_CROP_ZOOM, MAX_CROP_ZOOM),
  }
}

/** Moves the image focal point by normalized image-space deltas. */
export function panCrop(crop: NormalizedCrop, deltaX: number, deltaY: number): NormalizedCrop {
  const normalized = clampCrop(crop)
  return clampCrop({
    ...normalized,
    x: normalized.x + finiteOr(deltaX, 0),
    y: normalized.y + finiteOr(deltaY, 0),
  })
}

/** Applies a multiplicative zoom factor while keeping the normalized focal point fixed. */
export function zoomCrop(crop: NormalizedCrop, factor: number): NormalizedCrop {
  const normalized = clampCrop(crop)
  const safeFactor = Number.isFinite(factor) && factor > 0 ? factor : 1
  return clampCrop({ ...normalized, zoom: normalized.zoom * safeFactor })
}

/**
 * Returns the source-image rectangle that fills the viewport at the requested crop.
 * The returned values are in source-image pixels and can be passed to Konva.Image.crop.
 */
export function getCoverCropRect(
  imageWidth: number,
  imageHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  crop: NormalizedCrop = DEFAULT_CROP,
): CropRect | null {
  if (![imageWidth, imageHeight, viewportWidth, viewportHeight].every((value) => Number.isFinite(value) && value > 0)) {
    return null
  }

  const coverScale = Math.max(viewportWidth / imageWidth, viewportHeight / imageHeight)
  const normalized = clampCrop(crop)
  const width = Math.min(imageWidth, viewportWidth / coverScale / normalized.zoom)
  const height = Math.min(imageHeight, viewportHeight / coverScale / normalized.zoom)
  const maxX = Math.max(0, imageWidth - width)
  const maxY = Math.max(0, imageHeight - height)

  return {
    x: clamp(normalized.x * imageWidth - width / 2, 0, maxX),
    y: clamp(normalized.y * imageHeight - height / 2, 0, maxY),
    width,
    height,
  }
}

/** Centred aspect-fit rectangle inside the viewport, used when a screen is perspective-projected. */
export function getFitRect(
  imageWidth: number,
  imageHeight: number,
  viewportWidth: number,
  viewportHeight: number,
): CropRect {
  if (imageWidth <= 0 || imageHeight <= 0 || viewportWidth <= 0 || viewportHeight <= 0) {
    return { x: 0, y: 0, width: Math.max(1, viewportWidth), height: Math.max(1, viewportHeight) }
  }
  const scale = Math.min(viewportWidth / imageWidth, viewportHeight / imageHeight)
  const width = imageWidth * scale
  const height = imageHeight * scale
  return { x: (viewportWidth - width) / 2, y: (viewportHeight - height) / 2, width, height }
}
