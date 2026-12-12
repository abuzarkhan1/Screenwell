import { describe, expect, it } from 'vitest'
import { fitGifDimensions, MAX_GIF_DURATION, MAX_GIF_DIMENSION, MAX_GIF_PIXELS, validateGifExportOptions } from './gif-export'

function validGifOptions() {
  return { width: 800, height: 450, duration: 12, frameRate: 20 as const, colorCount: 256 as const }
}

describe('timeline GIF export limits', () => {
  it('fits preset artboards into bounded dimensions without changing aspect ratio materially', () => {
    expect(fitGifDimensions(1200, 675)).toEqual({ width: 800, height: 450 })
    expect(fitGifDimensions(1080, 1920)).toEqual({ width: 450, height: 800 })
    expect(fitGifDimensions(1080, 1080)).toEqual({ width: 692, height: 692 })
  })

  it('accepts maximum safe dimensions, duration, frame rate and palette', () => {
    expect(() => validateGifExportOptions(validGifOptions())).not.toThrow()
    expect(MAX_GIF_DIMENSION).toBe(800)
    expect(MAX_GIF_PIXELS).toBe(480_000)
    expect(MAX_GIF_DURATION).toBe(12)
  })

  it('rejects unbounded dimensions, duration, frame rates, palettes and frame counts', () => {
    expect(() => validateGifExportOptions({ ...validGifOptions(), width: 801 })).toThrow(/800px per side/)
    expect(() => validateGifExportOptions({ ...validGifOptions(), width: 800, height: 801 })).toThrow(/800px per side/)
    expect(() => validateGifExportOptions({ ...validGifOptions(), width: 800, height: 800 })).toThrow(/pixels total/)
    expect(() => validateGifExportOptions({ ...validGifOptions(), duration: 12.1 })).toThrow(/between 0.25 and 12/)
    expect(() => validateGifExportOptions({ ...validGifOptions(), frameRate: 30 as never })).toThrow(/10, 15, or 20/)
    expect(() => validateGifExportOptions({ ...validGifOptions(), colorCount: 32 as never })).toThrow(/64, 128, or 256/)
  })
})
