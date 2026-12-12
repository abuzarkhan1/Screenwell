export const GIF_PALETTE_SAMPLE_FRAME_LIMIT = 4
export const GIF_PALETTE_MAX_SAMPLES_PER_FRAME = 4_096
export const MAX_GIF_PALETTE_SAMPLE_BYTES = GIF_PALETTE_SAMPLE_FRAME_LIMIT * GIF_PALETTE_MAX_SAMPLES_PER_FRAME * 4

export function getGifPaletteFrameIndices(frameCount: number, sampleLimit = GIF_PALETTE_SAMPLE_FRAME_LIMIT): number[] {
  if (!Number.isSafeInteger(frameCount) || frameCount < 1) return []
  if (!Number.isSafeInteger(sampleLimit) || sampleLimit < 1) return []
  const sampleCount = Math.min(frameCount, sampleLimit)
  if (sampleCount === 1) return [0]
  return Array.from({ length: sampleCount }, (_, index) => Math.round(index * (frameCount - 1) / (sampleCount - 1)))
}

export function sampleGifPalettePixels(
  pixels: Uint8ClampedArray,
  maxSamples = GIF_PALETTE_MAX_SAMPLES_PER_FRAME,
): Uint8ClampedArray {
  if (pixels.length % 4 !== 0) throw new RangeError('GIF palette sampling requires RGBA pixel data.')
  if (!Number.isSafeInteger(maxSamples) || maxSamples < 1) throw new RangeError('GIF palette sample count must be a positive whole number.')

  const pixelCount = pixels.length / 4
  const stride = Math.max(1, Math.ceil(pixelCount / maxSamples))
  const sampleCount = Math.ceil(pixelCount / stride)
  const samples = new Uint8ClampedArray(sampleCount * 4)
  let sampleIndex = 0
  for (let pixelIndex = 0; pixelIndex < pixelCount; pixelIndex += stride) {
    const source = pixelIndex * 4
    samples[sampleIndex++] = pixels[source]!
    samples[sampleIndex++] = pixels[source + 1]!
    samples[sampleIndex++] = pixels[source + 2]!
    samples[sampleIndex++] = pixels[source + 3]!
  }
  return samples
}

export function combineGifPaletteSamples(samples: readonly Uint8ClampedArray[]): Uint8ClampedArray {
  const byteLength = samples.reduce((total, sample) => total + sample.byteLength, 0)
  if (byteLength > MAX_GIF_PALETTE_SAMPLE_BYTES) {
    throw new RangeError('GIF palette samples exceed the bounded memory limit.')
  }
  const combined = new Uint8ClampedArray(byteLength)
  let offset = 0
  for (const sample of samples) {
    if (sample.length % 4 !== 0) throw new RangeError('GIF palette samples must contain complete RGBA pixels.')
    combined.set(sample, offset)
    offset += sample.length
  }
  return combined
}
