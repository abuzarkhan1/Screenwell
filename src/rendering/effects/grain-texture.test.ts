import { describe, expect, it } from 'vitest'
import { createFilmGrainPixels } from './grain-texture'

describe('film grain texture', () => {
  it('creates stable, opaque grayscale noise for a given seed', () => {
    const first = createFilmGrainPixels(8, 41)
    const second = createFilmGrainPixels(8, 41)

    expect(first).toEqual(second)
    expect(first).toHaveLength(8 * 8 * 4)
    expect(Array.from(first).filter((_, index) => index % 4 === 3).every((alpha) => alpha === 255)).toBe(true)
    for (let index = 0; index < first.length; index += 4) {
      expect(first[index]).toBe(first[index + 1])
      expect(first[index]).toBe(first[index + 2])
    }
  })

  it('uses a different noise field for a different seed', () => {
    expect(createFilmGrainPixels(8, 41)).not.toEqual(createFilmGrainPixels(8, 42))
  })

  it('rejects unreasonable texture sizes and non-integer seeds', () => {
    expect(() => createFilmGrainPixels(0)).toThrow(RangeError)
    expect(() => createFilmGrainPixels(1025)).toThrow(RangeError)
    expect(() => createFilmGrainPixels(8, 2.5)).toThrow(RangeError)
  })
})
