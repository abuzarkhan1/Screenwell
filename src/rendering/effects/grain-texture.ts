export const FILM_GRAIN_TEXTURE_SIZE = 512
const DEFAULT_GRAIN_SEED = 0x5a17c9e3

export function createFilmGrainPixels(size = FILM_GRAIN_TEXTURE_SIZE, seed = DEFAULT_GRAIN_SEED): Uint8ClampedArray {
  if (!Number.isInteger(size) || size < 1 || size > 1024) {
    throw new RangeError('Film grain texture size must be an integer between 1 and 1024 pixels.')
  }
  if (!Number.isInteger(seed)) {
    throw new RangeError('Film grain seed must be an integer.')
  }

  const pixels = new Uint8ClampedArray(size * size * 4)
  let state = seed >>> 0
  if (state === 0) state = DEFAULT_GRAIN_SEED

  for (let index = 0; index < pixels.length; index += 4) {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    const luminance = state >>> 24
    pixels[index] = luminance
    pixels[index + 1] = luminance
    pixels[index + 2] = luminance
    pixels[index + 3] = 255
  }

  return pixels
}

export function createFilmGrainTexture(): HTMLCanvasElement {
  if (typeof document === 'undefined') {
    throw new Error('Film grain rendering requires a browser document.')
  }

  const canvas = document.createElement('canvas')
  canvas.width = FILM_GRAIN_TEXTURE_SIZE
  canvas.height = FILM_GRAIN_TEXTURE_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Film grain texture could not be initialized in this browser.')

  const imageData = context.createImageData(FILM_GRAIN_TEXTURE_SIZE, FILM_GRAIN_TEXTURE_SIZE)
  imageData.data.set(createFilmGrainPixels())
  context.putImageData(imageData, 0, 0)
  return canvas
}
