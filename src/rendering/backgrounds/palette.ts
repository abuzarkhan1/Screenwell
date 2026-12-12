const MAX_SAMPLE_PIXELS = 96 * 96

interface ColorBucket {
  count: number
  red: number
  green: number
  blue: number
}

export function extractPaletteFromPixels(pixels: Uint8ClampedArray, maxColors = 6): string[] {
  const buckets = new Map<number, ColorBucket>()
  const totalPixels = Math.floor(pixels.length / 4)
  const sampleStride = Math.max(1, Math.floor(totalPixels / MAX_SAMPLE_PIXELS))
  let pixelIndex = 0

  for (let offset = 0; offset + 3 < pixels.length; offset += 4, pixelIndex += 1) {
    if (pixelIndex % sampleStride !== 0 || pixels[offset + 3]! < 32) continue
    const red = pixels[offset]!
    const green = pixels[offset + 1]!
    const blue = pixels[offset + 2]!
    const key = ((red >> 3) << 10) | ((green >> 3) << 5) | (blue >> 3)
    const bucket = buckets.get(key) ?? { count: 0, red: 0, green: 0, blue: 0 }
    bucket.count += 1
    bucket.red += red
    bucket.green += green
    bucket.blue += blue
    buckets.set(key, bucket)
  }

  const ranked = [...buckets.entries()]
    .sort(([leftKey, left], [rightKey, right]) => right.count - left.count || leftKey - rightKey)
    .slice(0, Math.max(1, Math.min(8, Math.trunc(maxColors))))

  const colors = new Set<string>()
  for (const [, bucket] of ranked) {
    const red = Math.round(bucket.red / bucket.count)
    const green = Math.round(bucket.green / bucket.count)
    const blue = Math.round(bucket.blue / bucket.count)
    colors.add(`#${red.toString(16).padStart(2, '0')}${green.toString(16).padStart(2, '0')}${blue.toString(16).padStart(2, '0')}`)
  }
  return [...colors]
}

export async function suggestPaletteFromImage(image: HTMLImageElement, maxColors = 6): Promise<string[]> {
  if (!image.complete || image.naturalWidth < 1 || image.naturalHeight < 1) {
    throw new Error('The selected screen is not ready for color analysis.')
  }

  const scale = Math.min(1, 96 / image.naturalWidth, 96 / image.naturalHeight)
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('This browser cannot read image colors from canvas.')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
  const syncPixels = new Uint8ClampedArray(pixels)
  const workerPixels = new Uint8ClampedArray(pixels)

  if (typeof Worker === 'undefined') return extractPaletteFromPixels(syncPixels, maxColors)

  let worker: Worker
  try {
    worker = new Worker(new URL('./palette.worker.ts', import.meta.url), { type: 'module' })
  } catch {
    return extractPaletteFromPixels(syncPixels, maxColors)
  }

  return new Promise((resolve) => {
    let settled = false
    const finish = (colors: string[]) => {
      if (settled) return
      settled = true
      worker.terminate()
      resolve(colors)
    }
    worker.onmessage = (event: MessageEvent<string[]>) => finish(event.data)
    worker.onerror = () => finish(extractPaletteFromPixels(syncPixels, maxColors))
    worker.postMessage({ pixels: workerPixels.buffer, maxColors }, [workerPixels.buffer])
  })
}
