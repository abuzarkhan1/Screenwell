import { TEXT_FONT_FAMILIES } from '../../schemas/project'

export type FontFamily = typeof TEXT_FONT_FAMILIES[number]
export type FontWeight = 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900

export interface FontDefinition {
  family: FontFamily
  label: string
  genre: 'Sans' | 'Serif' | 'Display' | 'Mono' | 'Script'
  weights: readonly FontWeight[]
  italic: boolean
  /** CSS stack used by the editor chrome, the Konva scene and encoded exports. */
  stack: string
}

const ALL_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const

export const FONT_LIBRARY: readonly FontDefinition[] = [
  { family: 'Inter Variable', label: 'Inter', genre: 'Sans', weights: ALL_WEIGHTS, italic: true, stack: '"Inter Variable", Inter, system-ui, sans-serif' },
  { family: 'Geist Variable', label: 'Geist', genre: 'Sans', weights: ALL_WEIGHTS, italic: true, stack: '"Geist Variable", Geist, system-ui, sans-serif' },
  { family: 'DM Sans Variable', label: 'DM Sans', genre: 'Sans', weights: ALL_WEIGHTS, italic: true, stack: '"DM Sans Variable", "DM Sans", system-ui, sans-serif' },
  { family: 'Archivo Variable', label: 'Archivo', genre: 'Sans', weights: ALL_WEIGHTS, italic: true, stack: '"Archivo Variable", Archivo, system-ui, sans-serif' },
  { family: 'Instrument Serif', label: 'Instrument Serif', genre: 'Serif', weights: [400], italic: true, stack: '"Instrument Serif", Instrument, Georgia, serif' },
  { family: 'Fraunces Variable', label: 'Fraunces', genre: 'Serif', weights: ALL_WEIGHTS, italic: true, stack: '"Fraunces Variable", Fraunces, Georgia, serif' },
  { family: 'Anton', label: 'Anton', genre: 'Display', weights: [400], italic: false, stack: 'Anton, Impact, sans-serif' },
  { family: 'Syne Variable', label: 'Syne', genre: 'Display', weights: ALL_WEIGHTS, italic: false, stack: '"Syne Variable", Syne, system-ui, sans-serif' },
  { family: 'JetBrains Mono Variable', label: 'JetBrains Mono', genre: 'Mono', weights: ALL_WEIGHTS, italic: true, stack: '"JetBrains Mono Variable", "JetBrains Mono", Menlo, monospace' },
  { family: 'Caveat Variable', label: 'Caveat', genre: 'Script', weights: ALL_WEIGHTS, italic: false, stack: '"Caveat Variable", Caveat, "Bradley Hand", cursive' },
] as const

export const FONT_BY_FAMILY: Record<FontFamily, FontDefinition> = Object.fromEntries(
  FONT_LIBRARY.map((font) => [font.family, font]),
) as Record<FontFamily, FontDefinition>

export function fontStack(family: string): string {
  return FONT_BY_FAMILY[family as FontFamily]?.stack ?? family
}

export function supportedWeights(family: string): readonly FontWeight[] {
  return FONT_BY_FAMILY[family as FontFamily]?.weights ?? [400, 700]
}

/** Snaps any requested weight to the nearest weight the family actually ships. */
export function resolveWeight(family: string, requested: number | 'normal' | 'bold'): FontWeight {
  const target = requested === 'normal' ? 400 : requested === 'bold' ? 700 : requested
  const weights = supportedWeights(family)
  return weights.reduce<FontWeight>((best, weight) => Math.abs(weight - target) < Math.abs(best - target) ? weight : best, weights[0] ?? 400)
}

export function fontWeightValue(value: number | 'normal' | 'bold'): number {
  return value === 'normal' ? 400 : value === 'bold' ? 700 : value
}

/**
 * Konva needs one `fontStyle` string and CSS needs separate weight/style. Both derive from here
 * so the scene, the DOM chrome and the exported bitmap agree.
 */
export function konvaFontStyle(weight: number | 'normal' | 'bold', italic?: boolean): string {
  const resolved = fontWeightValue(weight)
  const parts = [resolved === 400 ? 'normal' : String(resolved)]
  if (italic) parts.push('italic')
  return parts.join(' ')
}

export function cssFontStyle(weight: number | 'normal' | 'bold', italic?: boolean): { fontWeight: number; fontStyle: 'normal' | 'italic' } {
  return { fontWeight: fontWeightValue(weight), fontStyle: italic ? 'italic' : 'normal' }
}

const loaded = new Set<string>()

/**
 * Encoded frames must never rasterize a fallback face, so both preview paths wait for the fonts
 * they paint. `document.fonts.ready` resolves once every requested face is available.
 */
export async function ensureFonts(families: readonly string[] = TEXT_FONT_FAMILIES): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return
  await Promise.all(families.map(async (family) => {
    if (loaded.has(family)) return
    const font = FONT_BY_FAMILY[family as FontFamily]
    if (!font) return
    await Promise.all(font.weights.map((weight) => document.fonts.load(`${weight} 16px ${font.stack}`).catch(() => [])))
    if (font.italic) await document.fonts.load(`italic 400 16px ${font.stack}`).catch(() => [])
    loaded.add(family)
  }))
  await document.fonts.ready
}
