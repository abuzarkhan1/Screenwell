import type { Project } from '../../schemas/project'

/**
 * One list of canvas sizes, shared by the toolbar ratio menu, the export dialog and settings
 * (G070, G123, G157). Rows carry the ratio the reference shows and the pixel size we produce, so a
 * label never disagrees with the file it downloads.
 */
export interface CanvasSizePreset {
  id: string
  label: string
  width: number
  height: number
  group: 'social' | 'web' | 'device' | 'print'
}

export const CANVAS_SIZE_PRESETS: readonly CanvasSizePreset[] = [
  { id: 'post', label: 'Post', width: 1080, height: 1080, group: 'social' },
  { id: 'portrait', label: 'Portrait', width: 1080, height: 1350, group: 'social' },
  { id: 'story', label: 'Story', width: 1080, height: 1920, group: 'social' },
  { id: 'landscape', label: 'Landscape', width: 1920, height: 1080, group: 'social' },
  { id: 'wide', label: 'Wide', width: 1600, height: 900, group: 'web' },
  { id: 'hero', label: 'Hero', width: 2880, height: 1620, group: 'web' },
  { id: 'og', label: 'Open Graph', width: 1200, height: 630, group: 'web' },
  { id: 'slide', label: 'Slide', width: 1920, height: 1080, group: 'web' },
  { id: 'desktop', label: 'Desktop', width: 1920, height: 1200, group: 'device' },
  { id: 'tablet', label: 'Tablet', width: 1640, height: 2360, group: 'device' },
  { id: 'phone', label: 'Phone', width: 1170, height: 2532, group: 'device' },
  { id: 'a4', label: 'A4', width: 2480, height: 3508, group: 'print' },
]

/** Integer ratio shorthand, or pixel dimensions when the ratio does not reduce small. */
export function ratioLabel(width: number, height: number): string {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))
  const divisor = gcd(width, height) || 1
  const ratioWidth = width / divisor
  const ratioHeight = height / divisor
  return ratioWidth <= 20 && ratioHeight <= 20
    ? `${ratioWidth}:${ratioHeight}`
    : `${width} × ${height}`
}

export function canvasUsesSize(canvas: Project['canvas'], preset: CanvasSizePreset): boolean {
  return canvas.width === preset.width && canvas.height === preset.height
}
