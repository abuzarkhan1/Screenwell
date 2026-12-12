import type { CanvasBackground } from '../../schemas/project'

function sortedStops(background: Extract<CanvasBackground, { type: 'linear' | 'radial' }>): string {
  return background.stops
    .slice()
    .sort((left, right) => left.offset - right.offset)
    .map((stop) => `${stop.color} ${Math.round(stop.offset * 1000) / 10}%`)
    .join(', ')
}

/** CSS approximation of a project background, used for previews outside the canvas. */
export function backgroundToCss(background: CanvasBackground): string {
  if (background.type === 'solid') return background.color
  if (background.type === 'transparent') return 'transparent'
  if (background.type === 'linear') {
    return `linear-gradient(${background.angle + 90}deg, ${sortedStops(background)})`
  }
  if (background.type === 'radial') {
    return `radial-gradient(circle at ${Math.round(background.centerX * 100)}% ${Math.round(background.centerY * 100)}%, ${sortedStops(background)})`
  }
  return 'linear-gradient(135deg, #ededed, #d9d9d9)'
}
