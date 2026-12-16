export const MAX_IMAGE_BYTES = 25 * 1024 * 1024
export const MAX_IMAGE_DIMENSION = 8192
export const MAX_IMAGE_PIXELS = 48_000_000

const SUPPORTED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/apng', 'image/bmp', 'image/avif'])

export type SupportedImageMimeType = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif' | 'image/apng' | 'image/bmp' | 'image/avif'
export type SupportedVideoMimeType = 'video/mp4' | 'video/webm' | 'video/quicktime' | 'video/x-m4v'
export type SupportedAudioMimeType = 'audio/mpeg' | 'audio/wav' | 'audio/mp4' | 'audio/webm' | 'audio/ogg'
export type SupportedMediaMimeType = SupportedImageMimeType | SupportedVideoMimeType
export type LocalAssetKind = 'screenshot' | 'background' | 'logo'

export interface LocalImageAsset {
  id: string
  name: string
  kind: LocalAssetKind
  mime: SupportedImageMimeType
  width: number
  height: number
  blob: Blob
  url: string
  image: HTMLImageElement
  size: number
  createdAt: string
}

export interface LocalVideoAsset {
  id: string
  name: string
  kind: 'video'
  mime: SupportedVideoMimeType
  width: number
  height: number
  duration: number
  blob: Blob
  url: string
  image: HTMLImageElement
  video: HTMLVideoElement
  size: number
  createdAt: string
}

export type LocalMediaAsset = LocalImageAsset | LocalVideoAsset

/** Image URL for previews; video assets use their decoded first-frame poster. */
export function mediaPreviewUrl(asset: LocalMediaAsset | undefined): string | undefined {
  return asset?.kind === 'video' ? asset.image.src : asset?.url
}

export class ImageImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ImageImportError'
  }
}

export class VideoImportError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'VideoImportError'
  }
}

export function getImageFileError(file: File): string | null {
  if (!SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    return 'Choose a PNG, APNG, GIF, JPEG, WebP, BMP, or AVIF image. SVG files are not supported.'
  }

  if (file.size <= 0) {
    return 'This image file is empty.'
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return 'This image is larger than 25 MB. Choose a smaller file.'
  }

  return null
}

export async function decodeImageFile(file: File, kind: LocalAssetKind = 'screenshot'): Promise<LocalImageAsset> {
  const validationMessage = getImageFileError(file)
  if (validationMessage) throw new ImageImportError(validationMessage)

  const url = URL.createObjectURL(file)
  const image = new Image()

  try {
    image.src = url
    await image.decode()

    const { naturalWidth: width, naturalHeight: height } = image
    if (!width || !height) {
      throw new ImageImportError('The selected file does not contain a readable image.')
    }

    if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || width * height > MAX_IMAGE_PIXELS) {
      throw new ImageImportError('This image has very large dimensions. Choose an image under 8,192 px per side and 48 megapixels.')
    }

    return {
      id: `asset_${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 12)}`,
      name: file.name || 'Imported image',
      kind,
      mime: file.type.toLowerCase() as SupportedImageMimeType,
      width,
      height,
      blob: file,
      url,
      image,
      size: file.size,
      createdAt: new Date().toISOString(),
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    if (error instanceof ImageImportError) throw error
    throw new ImageImportError('This image could not be decoded. Try exporting it as PNG, JPEG, or WebP and import again.')
  }
}

export function getVideoFileError(file: File): string | null {
  const mime = file.type.toLowerCase()
  const extensionSupported = /\.(mp4|webm|mov|m4v)$/i.test(file.name)
  if (!['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'].includes(mime) && !extensionSupported) {
    return 'Choose an MP4, WebM, MOV, or M4V video.'
  }
  if (file.size <= 0) return 'This video file is empty.'
  if (file.size > MAX_IMAGE_BYTES) return 'This video is larger than 25 MB. Choose a smaller file.'
  return null
}

const SUPPORTED_AUDIO_TYPES = new Set(['audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/webm', 'audio/ogg'])

export const MAX_AUDIO_BYTES = 24 * 1024 * 1024

export function getAudioFileError(file: File): string | null {
  if (!SUPPORTED_AUDIO_TYPES.has(file.type.toLowerCase())) {
    return 'Use an MP3, WAV, M4A, WebM, or Ogg audio file.'
  }
  if (file.size === 0) return 'That audio file is empty.'
  if (file.size > MAX_AUDIO_BYTES) return 'Audio files must be 24 MB or smaller.'
  return null
}

export interface DecodedAudio {
  mime: SupportedAudioMimeType
  duration: number
  url: string
  element: HTMLAudioElement
  size: number
}

export async function decodeAudioFile(file: File): Promise<DecodedAudio> {
  const validationMessage = getAudioFileError(file)
  if (validationMessage) throw new ImageImportError(validationMessage)
  if (typeof document === 'undefined') throw new ImageImportError('Audio import requires a browser document.')

  const url = URL.createObjectURL(file)
  const element = document.createElement('audio')
  element.preload = 'auto'
  element.src = url

  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const fail = () => reject(new ImageImportError('That audio file could not be decoded.'))
      element.addEventListener('loadedmetadata', () => resolve(Number.isFinite(element.duration) ? element.duration : 0), { once: true })
      element.addEventListener('error', fail, { once: true })
      element.load()
    })
    return {
      mime: file.type.toLowerCase() as SupportedAudioMimeType,
      duration,
      url,
      element,
      size: file.size,
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

export async function decodeVideoFile(file: File): Promise<LocalVideoAsset> {
  const validationMessage = getVideoFileError(file)
  if (validationMessage) throw new VideoImportError(validationMessage)
  if (typeof document === 'undefined') throw new VideoImportError('Video import requires a browser document.')

  const detectedMime = file.type.toLowerCase()
  const extensionMime = /\.mov$/i.test(file.name) ? 'video/quicktime'
    : /\.m4v$/i.test(file.name) ? 'video/x-m4v'
      : /\.webm$/i.test(file.name) ? 'video/webm' : 'video/mp4'
  const mime = (['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'].includes(detectedMime) ? detectedMime : extensionMime) as SupportedVideoMimeType
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.preload = 'auto'
  video.muted = true
  video.playsInline = true
  video.src = url

  try {
    video.load()
    await waitForVideoData(video, 'loadedmetadata')
    const width = video.videoWidth
    const height = video.videoHeight
    const duration = video.duration
    if (!Number.isFinite(duration) || duration <= 0 || duration > 600 || width < 1 || height < 1) {
      throw new VideoImportError('This video has no readable frames or duration.')
    }
    if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION || width * height > MAX_IMAGE_PIXELS) {
      throw new VideoImportError('This video has very large dimensions. Choose a clip under 8,192 px per side and 48 megapixels.')
    }

    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) await waitForVideoData(video, 'loadeddata')
    const poster = createVideoPoster(video, width, height)
    const image = new Image()
    image.src = poster.toDataURL('image/png')
    await image.decode()
    video.pause()
    video.currentTime = 0

    return {
      id: `asset_${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 12)}`,
      name: file.name || 'Imported video',
      kind: 'video',
      mime,
      width,
      height,
      duration,
      blob: file.type.toLowerCase() === mime ? file : new Blob([file], { type: mime }),
      url,
      image,
      video,
      size: file.size,
      createdAt: new Date().toISOString(),
    }
  } catch (error) {
    video.pause()
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
    if (error instanceof VideoImportError) throw error
    throw new VideoImportError('This video could not be decoded. Try a browser-supported MP4 or WebM file.')
  }
}

export async function restoreLocalVideoAsset(asset: {
  id: string
  kind: 'video'
  mime: SupportedVideoMimeType
  width: number
  height: number
  blob: Blob
  createdAt: string
  name?: string
}): Promise<LocalVideoAsset> {
  if (asset.blob.size < 1 || asset.blob.size > MAX_IMAGE_BYTES) {
    throw new VideoImportError('A saved video is empty or exceeds the 25 MB local media limit.')
  }
  const file = new File([asset.blob], asset.name || 'Saved video', { type: asset.mime })
  const restored = await decodeVideoFile(file)
  if (restored.width !== asset.width || restored.height !== asset.height) {
    disposeLocalAsset(restored)
    throw new VideoImportError('A saved video does not match its stored dimensions.')
  }
  return { ...restored, id: asset.id, name: asset.name || 'Saved video', createdAt: asset.createdAt }
}

export function disposeLocalAsset(asset: LocalMediaAsset): void {
  if (asset.kind === 'video') {
    asset.video.pause()
    asset.video.removeAttribute('src')
    asset.video.load()
  }
  URL.revokeObjectURL(asset.url)
}

function createVideoPoster(video: HTMLVideoElement, width: number, height: number): HTMLCanvasElement {
  const scale = Math.min(1, 640 / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new VideoImportError('The browser could not create a video thumbnail.')
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  return canvas
}

export function seekVideoFrame(video: HTMLVideoElement, time: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(abortVideoImport())
  const lastFrameTime = Math.max(0, video.duration - 1 / 60)
  const target = Math.max(0, Math.min(lastFrameTime, time))
  if (!video.seeking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && Math.abs(video.currentTime - target) < 0.001) {
    return Promise.resolve()
  }

  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => finish(new VideoImportError('Seeking this video frame took too long.')), 10_000)
    const finish = (error?: Error) => {
      window.clearTimeout(timeout)
      video.removeEventListener('seeked', onSeeked)
      video.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
      if (error) reject(error)
      else resolve()
    }
    const onSeeked = () => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) finish()
    }
    const onError = () => finish(new VideoImportError('The selected video frame could not be decoded.'))
    const onAbort = () => finish(abortVideoImport())
    video.addEventListener('seeked', onSeeked)
    video.addEventListener('error', onError)
    signal?.addEventListener('abort', onAbort, { once: true })
    try {
      video.currentTime = target
      if (!video.seeking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && Math.abs(video.currentTime - target) < 0.001) finish()
    } catch (error) {
      finish(error instanceof Error ? error : new VideoImportError('This video frame could not be selected.'))
    }
  })
}

function abortVideoImport(): Error {
  const error = new Error('Video operation was cancelled.')
  error.name = 'AbortError'
  return error
}

function waitForVideoData(video: HTMLVideoElement, eventName: 'loadedmetadata' | 'loadeddata'): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => finish(new VideoImportError('Reading this video took too long. Try a shorter clip.')), 15_000)
    const finish = (error?: Error) => {
      window.clearTimeout(timeout)
      video.removeEventListener(eventName, onLoaded)
      video.removeEventListener('error', onError)
      if (error) reject(error)
      else resolve()
    }
    const onLoaded = () => finish()
    const onError = () => finish(new VideoImportError('This video could not be decoded. Try a browser-supported MP4 or WebM file.'))
    video.addEventListener(eventName, onLoaded, { once: true })
    video.addEventListener('error', onError, { once: true })
    const requiredState = eventName === 'loadedmetadata' ? HTMLMediaElement.HAVE_METADATA : HTMLMediaElement.HAVE_CURRENT_DATA
    if (video.readyState >= requiredState) finish()
  })
}

export async function restoreLocalImageAsset(asset: {
  id: string
  kind: LocalAssetKind
  mime: SupportedImageMimeType
  width: number
  height: number
  blob: Blob
  createdAt: string
  name?: string
}): Promise<LocalImageAsset> {
  if (asset.blob.size < 1 || asset.blob.size > MAX_IMAGE_BYTES) {
    throw new ImageImportError('A saved image is empty or exceeds the 25 MB local asset limit.')
  }
  if (asset.width < 1 || asset.height < 1
    || asset.width > MAX_IMAGE_DIMENSION || asset.height > MAX_IMAGE_DIMENSION
    || asset.width * asset.height > MAX_IMAGE_PIXELS) {
    throw new ImageImportError('A saved image exceeds the supported dimensions.')
  }

  const url = URL.createObjectURL(asset.blob)
  const image = new Image()

  try {
    image.src = url
    await image.decode()
    if (image.naturalWidth !== asset.width || image.naturalHeight !== asset.height) {
      throw new ImageImportError('A saved image does not match its stored dimensions.')
    }

    return {
      ...asset,
      name: asset.name || 'Saved image',
      image,
      url,
      size: asset.blob.size,
    }
  } catch (error) {
    URL.revokeObjectURL(url)
    if (error instanceof ImageImportError) throw error
    throw new ImageImportError('A saved image could not be decoded. Import a portable project backup to recover it.')
  }
}
