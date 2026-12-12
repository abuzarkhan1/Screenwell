import type { CanvasBackground } from '../../schemas/project'

export interface MagicBackgroundVariant {
  id: string
  name: string
  background: CanvasBackground
}

interface RGB { red: number; green: number; blue: number }

function parseColor(value: string): RGB | null {
  const match = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(value.trim())
  if (!match) return null
  const digits = match[1]!.length === 3
    ? [...match[1]!].map((digit) => `${digit}${digit}`).join('')
    : match[1]!
  return {
    red: Number.parseInt(digits.slice(0, 2), 16),
    green: Number.parseInt(digits.slice(2, 4), 16),
    blue: Number.parseInt(digits.slice(4, 6), 16),
  }
}

function toHex({ red, green, blue }: RGB): string {
  return `#${[red, green, blue].map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`
}

function mixColors(foreground: string, background: string, amount: number): string {
  const first = parseColor(foreground)!
  const second = parseColor(background)!
  const weight = Math.min(1, Math.max(0, amount))
  return toHex({
    red: first.red + (second.red - first.red) * weight,
    green: first.green + (second.green - first.green) * weight,
    blue: first.blue + (second.blue - first.blue) * weight,
  })
}

export function generateMagicBackgrounds(colors: readonly string[]): MagicBackgroundVariant[] {
  const palette = colors.map(parseColor).flatMap((color, index) => color ? [{ source: colors[index]!, color }] : [])
  if (palette.length === 0) return []

  const primary = palette[0]!.source
  const secondary = palette[1]?.source ?? mixColors(primary, '#dbeafe', 0.2)
  const tertiary = palette[2]?.source ?? mixColors(primary, '#ffe3d2', 0.28)
  const cool = mixColors(secondary, '#ffffff', 0.82)
  const warm = mixColors(tertiary, '#ffffff', 0.84)
  const softPrimary = mixColors(primary, '#ffffff', 0.88)
  const deepPrimary = mixColors(primary, '#101827', 0.48)
  const deepSecondary = mixColors(secondary, '#101827', 0.62)

  return [
    {
      id: 'aurora',
      name: 'Aurora',
      background: {
        type: 'radial',
        centerX: 0.48,
        centerY: 0.42,
        radius: 1.08,
        stops: [
          { offset: 0, color: softPrimary },
          { offset: 0.62, color: cool },
          { offset: 1, color: warm },
        ],
      },
    },
    {
      id: 'color-wash',
      name: 'Color wash',
      background: {
        type: 'linear',
        angle: 138,
        stops: [
          { offset: 0, color: mixColors(primary, '#ffffff', 0.82) },
          { offset: 0.52, color: cool },
          { offset: 1, color: warm },
        ],
      },
    },
    {
      id: 'night-studio',
      name: 'Night studio',
      background: {
        type: 'radial',
        centerX: 0.5,
        centerY: 0.42,
        radius: 1.24,
        stops: [
          { offset: 0, color: deepPrimary },
          { offset: 0.68, color: deepSecondary },
          { offset: 1, color: '#101827' },
        ],
      },
    },
    {
      id: 'soft-paper',
      name: 'Soft paper',
      background: { type: 'solid', color: mixColors(primary, '#ffffff', 0.94) },
    },
  ]
}

export function magicBackgroundPreview(background: CanvasBackground): string {
  if (background.type === 'solid') return background.color
  if (background.type === 'linear') {
    const stops = background.stops.map((stop) => `${stop.color} ${Math.round(stop.offset * 100)}%`).join(', ')
    return `linear-gradient(${background.angle}deg, ${stops})`
  }
  if (background.type === 'radial') {
    const stops = background.stops.map((stop) => `${stop.color} ${Math.round(stop.offset * 100)}%`).join(', ')
    return `radial-gradient(circle ${Math.round(background.radius * 62)}% at ${Math.round(background.centerX * 100)}% ${Math.round(background.centerY * 100)}%, ${stops})`
  }
  return 'transparent'
}
