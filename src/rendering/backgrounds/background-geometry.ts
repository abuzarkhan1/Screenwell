import type { CanvasBackground } from '../../schemas/project'

export interface GradientEndpoints {
  startX: number
  startY: number
  endX: number
  endY: number
}

export interface RadialGradientGeometry {
  centerX: number
  centerY: number
  radius: number
}

// Trig results near zero (cos(90deg) is 6e-17, not 0) would leak into endpoints.
const cleanDirection = (value: number) => (Math.abs(value) < 1e-12 ? 0 : value)

export function getLinearGradientEndpoints(width: number, height: number, angleDegrees: number): GradientEndpoints {
  const safeWidth = Math.max(1, Number.isFinite(width) ? width : 1)
  const safeHeight = Math.max(1, Number.isFinite(height) ? height : 1)
  // Matches CSS linear-gradient(angle + 90deg): 0deg points up, angles run clockwise,
  // so the screen-space vector is (sin, -cos) of the CSS angle.
  const cssRadians = (((Number.isFinite(angleDegrees) ? angleDegrees : 0) + 90) * Math.PI) / 180
  const directionX = cleanDirection(Math.sin(cssRadians))
  const directionY = cleanDirection(-Math.cos(cssRadians))
  const length = Math.abs(directionX) * safeWidth + Math.abs(directionY) * safeHeight
  const centerX = safeWidth / 2
  const centerY = safeHeight / 2
  const halfLength = length / 2
  const cleanCoordinate = (coordinate: number) => Math.abs(coordinate) < 1e-10 ? 0 : coordinate

  return {
    startX: cleanCoordinate(centerX - directionX * halfLength),
    startY: cleanCoordinate(centerY - directionY * halfLength),
    endX: cleanCoordinate(centerX + directionX * halfLength),
    endY: cleanCoordinate(centerY + directionY * halfLength),
  }
}

export function getRadialGradientGeometry(
  width: number,
  height: number,
  background: Extract<CanvasBackground, { type: 'radial' }>,
): RadialGradientGeometry {
  const safeWidth = Math.max(1, Number.isFinite(width) ? width : 1)
  const safeHeight = Math.max(1, Number.isFinite(height) ? height : 1)
  return {
    centerX: safeWidth * background.centerX,
    centerY: safeHeight * background.centerY,
    radius: Math.max(safeWidth, safeHeight) * background.radius,
  }
}

export function getKonvaGradientStops(background: Extract<CanvasBackground, { type: 'linear' | 'radial' }>): (number | string)[] {
  return background.stops
    .slice()
    .sort((left, right) => left.offset - right.offset)
    .flatMap((stop) => [stop.offset, stop.color])
}
