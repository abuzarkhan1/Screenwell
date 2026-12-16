export const MAX_EXPORT_DIMENSION = 6000
export const MAX_EXPORT_PIXELS = 32_000_000

export type StaticImageFormat = 'png' | 'jpeg' | 'webp'
export type StaticImageMimeType = 'image/png' | 'image/jpeg' | 'image/webp'

const MIME_TYPE_BY_FORMAT: Record<StaticImageFormat, StaticImageMimeType> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
}

const FORMAT_BY_MIME_TYPE: Record<StaticImageMimeType, StaticImageFormat> = {
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/webp': 'webp',
}

export function getMimeTypeForFormat(format: StaticImageFormat): StaticImageMimeType {
  return MIME_TYPE_BY_FORMAT[format]
}

export function validateOutputDimensions(width: number, height: number): void {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0) {
    throw new RangeError('Export width and height must be positive whole numbers.')
  }

  if (width > MAX_EXPORT_DIMENSION || height > MAX_EXPORT_DIMENSION) {
    throw new RangeError(`Export dimensions cannot exceed ${MAX_EXPORT_DIMENSION} pixels per side.`)
  }

  if (width * height > MAX_EXPORT_PIXELS) {
    throw new RangeError(`Export cannot exceed ${MAX_EXPORT_PIXELS.toLocaleString()} pixels.`)
  }
}

export function validateSourceDimensions(width: number, height: number): void {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new RangeError('Source artboard width and height must be positive finite numbers.')
  }
}

export function validateQuality(quality: number | undefined): void {
  if (quality !== undefined && (!Number.isFinite(quality) || quality < 0 || quality > 1)) {
    throw new RangeError('Export quality must be a number between 0 and 1.')
  }
}

export function getEncodedMimeType(blobType: string): StaticImageMimeType {
  const normalizedType = blobType.trim().toLowerCase().split(';', 1)[0]

  // Canvas encoding falls back to PNG when the requested MIME type is unsupported.
  if (!normalizedType) return 'image/png'
  if (normalizedType === 'image/jpg') return 'image/jpeg'

  if (normalizedType === 'image/png' || normalizedType === 'image/jpeg' || normalizedType === 'image/webp') {
    return normalizedType
  }

  throw new Error(`Image encoding returned an unsupported MIME type: ${normalizedType}`)
}

export function getFormatForMimeType(mimeType: StaticImageMimeType): StaticImageFormat {
  return FORMAT_BY_MIME_TYPE[mimeType]
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: StaticImageMimeType,
  quality?: number,
  signal?: AbortSignal,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const encode = canvas.toBlob
    if (typeof encode !== 'function') {
      reject(new Error('This browser does not support asynchronous canvas image encoding.'))
      return
    }

    let settled = false
    const cleanup = () => signal?.removeEventListener('abort', abort)
    const abort = () => {
      if (settled) return
      settled = true
      cleanup()
      const error = new Error('Image export was cancelled.')
      error.name = 'AbortError'
      reject(error)
    }
    const finish = (blob: Blob | null) => {
      if (settled) return
      settled = true
      cleanup()

      if (blob === null) {
        reject(new Error('The browser could not encode this image.'))
      } else {
        resolve(blob)
      }
    }

    if (signal?.aborted) {
      abort()
      return
    }
    signal?.addEventListener('abort', abort, { once: true })

    try {
      encode.call(canvas, finish, mimeType, quality)
    } catch (cause) {
      if (settled) return
      settled = true
      cleanup()
      reject(cause instanceof Error ? cause : new Error(String(cause)))
    }
  })
}
