import { describe, expect, it } from 'vitest'
import { createCanvasTexturePixels } from './canvas-texture'

describe('canvas surface textures', () => {
  it('generates deterministic paper and linen patterns', () => {
    expect(createCanvasTexturePixels('paper', 16, 7)).toEqual(createCanvasTexturePixels('paper', 16, 7))
    expect(createCanvasTexturePixels('linen', 16, 7)).toEqual(createCanvasTexturePixels('linen', 16, 7))
    expect(createCanvasTexturePixels('paper', 16, 7)).not.toEqual(createCanvasTexturePixels('paper', 16, 8))
    expect(createCanvasTexturePixels('paper', 16, 7)).not.toEqual(createCanvasTexturePixels('linen', 16, 7))
  })

  it('produces bounded opaque grayscale pixels', () => {
    const pixels = createCanvasTexturePixels('linen', 12, 11)
    expect(pixels).toHaveLength(12 * 12 * 4)
    for (let index = 0; index < pixels.length; index += 4) {
      expect(pixels[index]).toBe(pixels[index + 1])
      expect(pixels[index]).toBe(pixels[index + 2])
      expect(pixels[index + 3]).toBe(255)
    }
  })

  it('rejects invalid texture dimensions and seeds', () => {
    expect(() => createCanvasTexturePixels('paper', 0)).toThrow(RangeError)
    expect(() => createCanvasTexturePixels('linen', 1025)).toThrow(RangeError)
    expect(() => createCanvasTexturePixels('paper', 8, 0.5)).toThrow(RangeError)
  })
})
