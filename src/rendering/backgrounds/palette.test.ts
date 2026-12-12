import { describe, expect, it } from 'vitest'
import { extractPaletteFromPixels } from './palette'

describe('local screenshot palette extraction', () => {
  it('returns stable dominant colors and ignores transparent pixels', () => {
    const pixels = new Uint8ClampedArray([
      250, 8, 12, 255,
      252, 10, 12, 255,
      248, 9, 11, 255,
      3, 6, 245, 255,
      5, 7, 242, 255,
      0, 255, 0, 0,
    ])
    const first = extractPaletteFromPixels(pixels, 2)
    const second = extractPaletteFromPixels(pixels, 2)
    expect(first).toEqual(['#fa090c', '#0407f4'])
    expect(second).toEqual(first)
  })

  it('limits palette size to the supported range', () => {
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255,
    ])
    expect(extractPaletteFromPixels(pixels, 0)).toHaveLength(1)
    expect(extractPaletteFromPixels(pixels, 99)).toHaveLength(3)
  })
})
