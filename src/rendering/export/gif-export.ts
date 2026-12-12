import { combineGifPaletteSamples, getGifPaletteFrameIndices, sampleGifPalettePixels } from './gif-palette'

export const MAX_GIF_DIMENSION = 800
export const MAX_GIF_PIXELS = 480_000
export const MAX_GIF_DURATION = 12
export const MAX_GIF_OUTPUT_BYTES = 32 * 1024 * 1024
export const GIF_FRAME_RATES = [10, 15, 20] as const
export const GIF_COLOR_COUNTS = [64, 128, 256] as const

export type GifFrameRate = typeof GIF_FRAME_RATES[number]
export type GifColorCount = typeof GIF_COLOR_COUNTS[number]

export interface TimelineGifExportOptions {
  width: number
  height: number
  duration: number
  frameRate: GifFrameRate
  colorCount: GifColorCount
  signal?: AbortSignal
  renderFrame: (time: number, canvas: HTMLCanvasElement, context: CanvasRenderingContext2D) => Promise<void>
  onProgress?: (progress: number) => void
}

export interface TimelineGifExportResult {
  blob: Blob
  width: number
  height: number
  duration: number
  frameRate: GifFrameRate
  format: 'gif'
  codec: 'gif'
}

interface GifWorkerRequest {
  type: 'ready' | 'palette' | 'frame' | 'done' | 'error'
  message?: string
  buffer?: ArrayBuffer
}

type GifWorkerCommand =
  | { type: 'start'; width: number; height: number; colorCount: GifColorCount }
  | { type: 'palette'; pixels: ArrayBuffer }
  | { type: 'frame'; pixels: ArrayBuffer; delay: number }
  | { type: 'finish' }

export function fitGifDimensions(width: number, height: number): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new RangeError('GIF source dimensions must be positive finite numbers.')
  }
  const scale = Math.min(
    MAX_GIF_DIMENSION / width,
    MAX_GIF_DIMENSION / height,
    Math.sqrt(MAX_GIF_PIXELS / (width * height)),
  )
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  }
}

export function validateGifExportOptions(options: Pick<TimelineGifExportOptions, 'width' | 'height' | 'duration' | 'frameRate' | 'colorCount'>): void {
  if (!Number.isSafeInteger(options.width) || !Number.isSafeInteger(options.height) || options.width < 1 || options.height < 1) {
    throw new RangeError('GIF dimensions must be positive whole numbers.')
  }
  if (options.width > MAX_GIF_DIMENSION || options.height > MAX_GIF_DIMENSION || options.width * options.height > MAX_GIF_PIXELS) {
    throw new RangeError(`GIF dimensions must stay within ${MAX_GIF_DIMENSION}px per side and ${MAX_GIF_PIXELS.toLocaleString()} pixels total.`)
  }
  if (!Number.isFinite(options.duration) || options.duration < 0.25 || options.duration > MAX_GIF_DURATION) {
    throw new RangeError(`GIF duration must be between 0.25 and ${MAX_GIF_DURATION} seconds.`)
  }
  if (!(GIF_FRAME_RATES as readonly number[]).includes(options.frameRate)) {
    throw new RangeError('GIF frame rate must be 10, 15, or 20 fps.')
  }
  if (!(GIF_COLOR_COUNTS as readonly number[]).includes(options.colorCount)) {
    throw new RangeError('GIF color count must be 64, 128, or 256.')
  }
  if (Math.ceil(options.duration * options.frameRate) > MAX_GIF_DURATION * 20) {
    throw new RangeError('GIF export cannot exceed 240 frames.')
  }
}

function abortError(): Error {
  const error = new Error('GIF export was cancelled.')
  error.name = 'AbortError'
  return error
}

function requestWorker(
  worker: Worker,
  command: GifWorkerCommand,
  expected: 'ready' | 'palette' | 'frame' | 'done',
  signal?: AbortSignal,
  transfer: Transferable[] = [],
): Promise<GifWorkerRequest> {
  return new Promise((resolve, reject) => {
    let settled = false
    const cleanup = () => {
      worker.removeEventListener('message', onMessage)
      worker.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
    }
    const finish = (callback: () => void) => {
      if (settled) return
      settled = true
      cleanup()
      callback()
    }
    const onMessage = (event: MessageEvent<GifWorkerRequest>) => {
      const response = event.data
      if (response.type === 'error') {
        finish(() => reject(new Error(response.message || 'The GIF encoder failed.')))
      } else if (response.type === expected) {
        finish(() => resolve(response))
      }
    }
    const onError = (event: ErrorEvent) => finish(() => reject(new Error(event.message || 'The GIF encoding worker failed.')))
    const onAbort = () => finish(() => reject(abortError()))

    worker.addEventListener('message', onMessage)
    worker.addEventListener('error', onError)
    signal?.addEventListener('abort', onAbort, { once: true })
    if (signal?.aborted) onAbort()
    else worker.postMessage(command, transfer)
  })
}

export async function exportTimelineGif(options: TimelineGifExportOptions): Promise<TimelineGifExportResult> {
  validateGifExportOptions(options)
  if (options.signal?.aborted) throw abortError()
  if (typeof document === 'undefined' || typeof Worker === 'undefined') {
    throw new Error('GIF export requires browser canvas and Web Worker support.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = options.width
  canvas.height = options.height
  const context = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  if (!context) throw new Error('The browser could not create a GIF frame canvas.')

  const worker = new Worker(new URL('./gif-export.worker.ts', import.meta.url), { type: 'module' })
  try {
    await requestWorker(worker, { type: 'start', width: options.width, height: options.height, colorCount: options.colorCount }, 'ready', options.signal)
    const frameDuration = 1 / options.frameRate
    const frameCount = Math.ceil(options.duration * options.frameRate)
    const encodedDelayMs = Math.max(20, Math.round(frameDuration * 100) * 10)
    const renderFramePixels = async (frame: number): Promise<Uint8ClampedArray> => {
      if (options.signal?.aborted) throw abortError()
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      await options.renderFrame(frame * frameDuration, canvas, context)
      if (options.signal?.aborted) throw abortError()
      return context.getImageData(0, 0, canvas.width, canvas.height).data
    }

    const paletteSamples: Uint8ClampedArray[] = []
    for (const frame of getGifPaletteFrameIndices(frameCount)) {
      paletteSamples.push(sampleGifPalettePixels(await renderFramePixels(frame)))
    }
    const palettePixels = combineGifPaletteSamples(paletteSamples)
    const paletteBuffer = palettePixels.buffer as ArrayBuffer
    await requestWorker(worker, { type: 'palette', pixels: paletteBuffer }, 'palette', options.signal, [paletteBuffer])

    for (let frame = 0; frame < frameCount; frame += 1) {
      const pixels = await renderFramePixels(frame)
      const buffer = pixels.buffer as ArrayBuffer
      await requestWorker(
        worker,
        { type: 'frame', pixels: buffer, delay: encodedDelayMs },
        'frame',
        options.signal,
        [buffer],
      )
      options.onProgress?.((frame + 1) / frameCount)
    }

    const completed = await requestWorker(worker, { type: 'finish' }, 'done', options.signal)
    if (!completed.buffer || completed.buffer.byteLength === 0) throw new Error('The GIF encoder produced an empty file.')
    const actualDuration = frameCount * encodedDelayMs / 1000
    return {
      blob: new Blob([completed.buffer], { type: 'image/gif' }),
      width: options.width,
      height: options.height,
      duration: actualDuration,
      frameRate: options.frameRate,
      format: 'gif',
      codec: 'gif',
    }
  } finally {
    worker.terminate()
  }
}
