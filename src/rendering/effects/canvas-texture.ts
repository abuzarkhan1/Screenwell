export type CanvasTextureKind = 'paper' | 'linen'
export const CANVAS_TEXTURE_SIZE = 256
const DEFAULT_TEXTURE_SEED = 0x317a2d4b

function createRandom(seed: number): () => number {
  let state = seed >>> 0 || DEFAULT_TEXTURE_SEED
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return state >>> 0
  }
}

export function createCanvasTexturePixels(
  kind: CanvasTextureKind,
  size = CANVAS_TEXTURE_SIZE,
  seed = DEFAULT_TEXTURE_SEED,
): Uint8ClampedArray {
  if (!Number.isInteger(size) || size < 1 || size > 1024) {
    throw new RangeError('Canvas texture size must be an integer between 1 and 1024 pixels.')
  }
  if (!Number.isInteger(seed)) throw new RangeError('Canvas texture seed must be an integer.')

  const pixels = new Uint8ClampedArray(size * size * 4)
  const random = createRandom(seed)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const randomOffset = kind === 'paper' ? (random() % 97) - 48 : (random() % 9) - 4
      const weave = kind === 'linen'
        ? (x % 12 === 4 ? 42 : x % 12 === 5 ? 20 : x % 12 === 0 ? -42 : 0)
          + (y % 12 === 8 ? 42 : y % 12 === 9 ? 20 : y % 12 === 0 ? -42 : 0)
        : 0
      const luminance = Math.max(0, Math.min(255, 128 + randomOffset + weave))
      const index = (y * size + x) * 4
      pixels[index] = luminance
      pixels[index + 1] = luminance
      pixels[index + 2] = luminance
      pixels[index + 3] = 255
    }
  }
  return pixels
}

export function createCanvasTexture(kind: CanvasTextureKind): HTMLCanvasElement {
  if (typeof document === 'undefined') throw new Error('Canvas textures require a browser document.')

  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_TEXTURE_SIZE
  canvas.height = CANVAS_TEXTURE_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas texture could not be initialized in this browser.')

  const imageData = context.createImageData(CANVAS_TEXTURE_SIZE, CANVAS_TEXTURE_SIZE)
  imageData.data.set(createCanvasTexturePixels(kind))
  context.putImageData(imageData, 0, 0)
  return canvas
}
