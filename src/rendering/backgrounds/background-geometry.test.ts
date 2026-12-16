import { describe, expect, it } from 'vitest'
import { getKonvaGradientStops, getLinearGradientEndpoints, getRadialGradientGeometry } from './background-geometry'

describe('background geometry', () => {
  it('matches CSS gradient axes for horizontal and vertical gradients', () => {
    expect(getLinearGradientEndpoints(1200, 600, 90)).toMatchObject({ startX: 0, startY: 300, endX: 1200, endY: 300 })
    expect(getLinearGradientEndpoints(1200, 600, 180)).toMatchObject({ startX: 600, startY: 0, endX: 600, endY: 600 })
  })

  it('starts the default 135 degree gradient at the top left, as the reference does', () => {
    const endpoints = getLinearGradientEndpoints(1200, 900, 135)
    expect(endpoints.startX).toBeLessThan(600)
    expect(endpoints.startY).toBeLessThan(450)
    expect(endpoints.endX).toBeGreaterThan(600)
    expect(endpoints.endY).toBeGreaterThan(450)
  })

  it('orders gradient stops by normalized offset for the renderer', () => {
    expect(getKonvaGradientStops({
      type: 'linear',
      angle: 0,
      stops: [
        { offset: 1, color: '#ffffff' },
        { offset: 0, color: '#000000' },
      ],
    })).toEqual([0, '#000000', 1, '#ffffff'])
  })

  it('converts normalized radial center and radius into canvas coordinates', () => {
    expect(getRadialGradientGeometry(1200, 600, {
      type: 'radial',
      centerX: 0.25,
      centerY: 0.75,
      radius: 0.5,
      stops: [{ offset: 0, color: '#ffffff' }, { offset: 1, color: '#000000' }],
    })).toEqual({ centerX: 300, centerY: 450, radius: 600 })
  })
})
