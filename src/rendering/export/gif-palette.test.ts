import { describe, expect, it } from 'vitest'
import {
  combineGifPaletteSamples,
  getGifPaletteFrameIndices,
  GIF_PALETTE_MAX_SAMPLES_PER_FRAME,
  GIF_PALETTE_SAMPLE_FRAME_LIMIT,
  MAX_GIF_PALETTE_SAMPLE_BYTES,
  sampleGifPalettePixels,
} from './gif-palette'

describe('GIF multi-frame palette sampling', () => {
  it('chooses deterministic, evenly spaced source frames', () => {
    expect(getGifPaletteFrameIndices(1)).toEqual([0])
    expect(getGifPaletteFrameIndices(3)).toEqual([0, 1, 2])
    expect(getGifPaletteFrameIndices(100)).toEqual([0, 33, 66, 99])
    expect(getGifPaletteFrameIndices(0)).toEqual([])
    expect(getGifPaletteFrameIndices(10, 0)).toEqual([])
  })

  it('bounds samples per frame and preserves complete RGBA pixels', () => {
    const pixels = new Uint8ClampedArray(480_000 * 4)
    for (let index = 0; index < pixels.length; index += 4) {
      pixels[index] = (index / 4) % 251
      pixels[index + 1] = 120
      pixels[index + 2] = 240
      pixels[index + 3] = 255
    }

    const samples = sampleGifPalettePixels(pixels)

    expect(samples.length / 4).toBeLessThanOrEqual(GIF_PALETTE_MAX_SAMPLES_PER_FRAME)
    expect(samples.length % 4).toBe(0)
    expect(samples[3]).toBe(255)
  })

  it('combines at most four frame samples within a fixed memory budget', () => {
    const frames = Array.from({ length: GIF_PALETTE_SAMPLE_FRAME_LIMIT }, (_, frame) => new Uint8ClampedArray([frame * 30, 40, 50, 255]))
    const combined = combineGifPaletteSamples(frames)

    expect(combined).toEqual(new Uint8ClampedArray([0, 40, 50, 255, 30, 40, 50, 255, 60, 40, 50, 255, 90, 40, 50, 255]))
    expect(combined.byteLength).toBeLessThanOrEqual(MAX_GIF_PALETTE_SAMPLE_BYTES)
    expect(() => combineGifPaletteSamples([new Uint8ClampedArray(MAX_GIF_PALETTE_SAMPLE_BYTES + 4)])).toThrow(/memory limit/)
    expect(() => combineGifPaletteSamples([new Uint8ClampedArray([1, 2, 3])])).toThrow(/complete RGBA/)
  })
})
