import { applyPalette, GIFEncoder, quantize } from 'gifenc'
import { MAX_GIF_DIMENSION, MAX_GIF_OUTPUT_BYTES, MAX_GIF_PIXELS, type GifColorCount } from './gif-export'
import { MAX_GIF_PALETTE_SAMPLE_BYTES } from './gif-palette'

interface StartMessage {
  type: 'start'
  width: number
  height: number
  colorCount: GifColorCount
}

interface PaletteMessage {
  type: 'palette'
  pixels: ArrayBuffer
}

interface FrameMessage {
  type: 'frame'
  pixels: ArrayBuffer
  delay: number
}

interface FinishMessage { type: 'finish' }
type GifCommand = StartMessage | PaletteMessage | FrameMessage | FinishMessage

type GifReply = { type: 'ready' | 'palette' | 'frame' } | { type: 'done'; buffer: ArrayBuffer } | { type: 'error'; message: string }

interface GifWorkerScope {
  addEventListener(type: 'message', listener: (event: MessageEvent<GifCommand>) => void): void
  postMessage(message: GifReply, transfer?: Transferable[]): void
}

const workerScope = self as unknown as GifWorkerScope
let encoder: ReturnType<typeof GIFEncoder> | null = null
let width = 0
let height = 0
let colorCount: GifColorCount = 256
let frameCount = 0
let palette: ReturnType<typeof quantize> | null = null


workerScope.addEventListener('message', (event) => {
  try {
    const message = event.data
    if (message.type === 'start') {
      if (!Number.isSafeInteger(message.width) || !Number.isSafeInteger(message.height)
        || message.width < 1 || message.height < 1
        || message.width > MAX_GIF_DIMENSION || message.height > MAX_GIF_DIMENSION
        || message.width * message.height > MAX_GIF_PIXELS) {
        throw new RangeError('The GIF frame size exceeds the safe encoding limits.')
      }
      width = message.width
      height = message.height
      colorCount = message.colorCount
      frameCount = 0
      palette = null
      encoder = GIFEncoder({ initialCapacity: 64 * 1024 })
      workerScope.postMessage({ type: 'ready' })
      return
    }

    if (!encoder) throw new Error('The GIF encoder is not initialized.')
    if (message.type === 'palette') {
      if (palette) throw new Error('The GIF palette has already been initialized.')
      if (message.pixels.byteLength < 4 || message.pixels.byteLength > MAX_GIF_PALETTE_SAMPLE_BYTES || message.pixels.byteLength % 4 !== 0) {
        throw new Error('The GIF palette sample data is invalid or exceeds the memory limit.')
      }
      palette = quantize(new Uint8ClampedArray(message.pixels), colorCount, { format: 'rgb444' })
      if (palette.length < 1 || palette.length > colorCount) throw new Error('The GIF palette could not be generated.')
      workerScope.postMessage({ type: 'palette' })
      return
    }
    if (message.type === 'frame') {
      if (message.pixels.byteLength !== width * height * 4) throw new Error('A GIF frame arrived with invalid pixel data.')
      if (!palette) throw new Error('The GIF palette must be initialized before encoding frames.')
      const rgba = new Uint8ClampedArray(message.pixels)
      const indexedPixels = applyPalette(rgba, palette, 'rgb444')
      encoder.writeFrame(indexedPixels, width, height, {
        ...(frameCount === 0 ? { palette } : {}),
        delay: message.delay,
        repeat: frameCount === 0 ? 0 : undefined,
        dispose: 1,
      })
      frameCount += 1
      if (encoder.bytesView().byteLength > MAX_GIF_OUTPUT_BYTES) {
        throw new Error(`GIF export exceeded ${Math.round(MAX_GIF_OUTPUT_BYTES / 1024 / 1024)} MB. Reduce the palette, dimensions, or frame rate.`)
      }
      workerScope.postMessage({ type: 'frame' })
      return
    }

    if (message.type === 'finish') {
      if (frameCount < 1) throw new Error('A GIF needs at least one rendered frame.')
      encoder.finish()
      const bytes = encoder.bytes()
      const exactBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
      encoder = null
      workerScope.postMessage({ type: 'done', buffer: exactBuffer }, [exactBuffer])
    }
  } catch (error) {
    encoder = null
    palette = null
    workerScope.postMessage({ type: 'error', message: error instanceof Error ? error.message : 'The GIF encoder failed.' })
  }
})
