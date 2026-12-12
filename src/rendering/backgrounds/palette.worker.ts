import { extractPaletteFromPixels } from './palette'

interface PaletteRequest {
  pixels: ArrayBuffer
  maxColors: number
}

const workerScope = globalThis as unknown as {
  addEventListener: (type: 'message', listener: (event: MessageEvent<PaletteRequest>) => void) => void
  postMessage: (message: string[]) => void
}

workerScope.addEventListener('message', (event) => {
  const pixels = new Uint8ClampedArray(event.data.pixels)
  workerScope.postMessage(extractPaletteFromPixels(pixels, event.data.maxColors))
})
