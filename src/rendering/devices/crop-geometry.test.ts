import { describe, expect, it } from 'vitest'
import { clampCrop, getCoverCropRect, panCrop, zoomCrop } from './crop-geometry'

describe('device screen crop geometry', () => {
  it('cover-crops a wide image into a taller screen, centered by default', () => {
    expect(getCoverCropRect(1600, 900, 800, 600)).toEqual({
      x: 200,
      y: 0,
      width: 1200,
      height: 900,
    })
  })

  it('cover-crops a tall image into a wider screen', () => {
    const crop = getCoverCropRect(900, 1600, 1280, 720)

    expect(crop?.x).toBe(0)
    expect(crop?.width).toBe(900)
    expect(crop?.height).toBeCloseTo(506.25)
    expect(crop?.y).toBeCloseTo((1600 - 506.25) / 2)
  })

  it('maps normalized focal position to the valid source crop range', () => {
    expect(getCoverCropRect(1600, 900, 800, 600, { x: 0, y: 0.5, zoom: 1 })).toEqual({
      x: 0,
      y: 0,
      width: 1200,
      height: 900,
    })
    expect(getCoverCropRect(1600, 900, 800, 600, { x: 1, y: 0.5, zoom: 1 })?.x).toBe(400)
  })

  it('zooms within the cover crop while keeping the selected focal point in view', () => {
    expect(getCoverCropRect(1600, 900, 800, 600, { x: 0.5, y: 0.5, zoom: 2 })).toEqual({
      x: 500,
      y: 225,
      width: 600,
      height: 450,
    })
  })

  it('normalizes crop values and clamps pan and zoom controls', () => {
    expect(clampCrop({ x: -2, y: 2, zoom: 0 })).toEqual({ x: 0, y: 1, zoom: 1 })
    expect(clampCrop({ x: Number.NaN, y: Number.POSITIVE_INFINITY, zoom: 20 })).toEqual({
      x: 0.5,
      y: 0.5,
      zoom: 8,
    })
    expect(panCrop({ x: 0.2, y: 0.8, zoom: 2 }, 0.9, -0.9)).toEqual({
      x: 1,
      y: 0,
      zoom: 2,
    })
    expect(zoomCrop({ x: 0.25, y: 0.75, zoom: 2 }, 1.5)).toEqual({
      x: 0.25,
      y: 0.75,
      zoom: 3,
    })
    expect(zoomCrop({ x: 0.5, y: 0.5, zoom: 2 }, 0.1).zoom).toBe(1)
    expect(zoomCrop({ x: 0.5, y: 0.5, zoom: 7 }, 2).zoom).toBe(8)
  })

  it('returns null for non-positive or non-finite dimensions', () => {
    expect(getCoverCropRect(0, 900, 800, 600)).toBeNull()
    expect(getCoverCropRect(1600, Number.POSITIVE_INFINITY, 800, 600)).toBeNull()
  })
})
