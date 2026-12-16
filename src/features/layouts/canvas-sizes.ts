import type { Project } from '../../schemas/project'

export type SizePresetSurface = 'canvas' | 'export'
export type CanvasSizeGroup = 'ratio' | 'social' | 'web' | 'device' | 'print'

/** A single source of truth for both artboard formats and export targets. */
export interface CanvasSizePreset {
  id: string
  label: string
  width: number
  height: number
  group: CanvasSizeGroup
  surfaces?: readonly SizePresetSurface[]
}

export const SIZE_TARGETS: readonly CanvasSizePreset[] = [
  // Common working ratios.
  { id: 'ratio-16-9', label: '16:9', width: 1600, height: 900, group: 'ratio' },
  { id: 'ratio-3-2', label: '3:2', width: 1800, height: 1200, group: 'ratio' },
  { id: 'ratio-4-3', label: '4:3', width: 1920, height: 1440, group: 'ratio' },
  { id: 'ratio-5-4', label: '5:4', width: 1500, height: 1200, group: 'ratio' },
  { id: 'ratio-1-1', label: '1:1', width: 1080, height: 1080, group: 'ratio' },
  { id: 'ratio-4-5', label: '4:5', width: 1080, height: 1350, group: 'ratio' },
  { id: 'ratio-3-4', label: '3:4', width: 1080, height: 1440, group: 'ratio' },
  { id: 'ratio-2-3', label: '2:3', width: 1080, height: 1620, group: 'ratio' },
  { id: 'ratio-9-16', label: '9:16', width: 1080, height: 1920, group: 'ratio' },

  // Social formats.
  { id: 'post', label: 'Instagram Post', width: 1080, height: 1080, group: 'social' },
  { id: 'portrait', label: 'Instagram Portrait', width: 1080, height: 1350, group: 'social' },
  { id: 'story', label: 'Instagram Story', width: 1080, height: 1920, group: 'social' },
  { id: 'instagram-landscape', label: 'Instagram Landscape', width: 1080, height: 566, group: 'social' },
  { id: 'x-post', label: 'X Post', width: 1600, height: 900, group: 'social' },
  { id: 'x-header', label: 'X Header 3:1', width: 1500, height: 500, group: 'social' },
  { id: 'yt-thumb', label: 'YouTube Thumbnail', width: 1280, height: 720, group: 'social' },
  { id: 'yt-banner', label: 'YouTube Banner', width: 2560, height: 1440, group: 'social' },
  { id: 'yt-shorts', label: 'YouTube Shorts', width: 1080, height: 1920, group: 'social' },
  { id: 'pinterest-pin', label: 'Pinterest Pin 2:3', width: 1000, height: 1500, group: 'social' },
  { id: 'pinterest-long', label: 'Pinterest Long 10:21', width: 1000, height: 2100, group: 'social' },
  { id: 'dribbble', label: 'Dribbble 4:3', width: 1600, height: 1200, group: 'social' },
  { id: 'linkedin-post', label: 'LinkedIn Post', width: 1200, height: 627, group: 'social' },
  { id: 'linkedin-banner', label: 'LinkedIn Banner', width: 1584, height: 396, group: 'social' },
  { id: 'facebook-post', label: 'Facebook Post', width: 1200, height: 630, group: 'social' },
  { id: 'facebook-cover', label: 'Facebook Cover', width: 1640, height: 624, group: 'social' },

  // Web and presentation.
  { id: 'hero', label: 'Website Hero', width: 2880, height: 1620, group: 'web' },
  { id: 'og', label: 'Open Graph', width: 1200, height: 630, group: 'web' },
  { id: 'slide', label: 'Slide 1080p', width: 1920, height: 1080, group: 'web' },

  // Store screenshots. Portrait and landscape are separate export and artboard targets.
  { id: 'iphone-duo-outer', label: 'iPhone Duo Outer', width: 1398, height: 2034, group: 'device' },
  { id: 'iphone-duo-inner', label: 'iPhone Duo Inner', width: 2007, height: 2853, group: 'device' },
  { id: 'iphone-69', label: 'iPhone 6.9″', width: 1320, height: 2868, group: 'device' },
  { id: 'iphone-69-landscape', label: 'iPhone 6.9″ Landscape', width: 2868, height: 1320, group: 'device' },
  { id: 'iphone-63', label: 'iPhone 6.3″', width: 1206, height: 2622, group: 'device' },
  { id: 'iphone-63-landscape', label: 'iPhone 6.3″ Landscape', width: 2622, height: 1206, group: 'device' },
  { id: 'iphone-65', label: 'iPhone 6.5″', width: 1284, height: 2778, group: 'device' },
  { id: 'iphone-65-landscape', label: 'iPhone 6.5″ Landscape', width: 2778, height: 1284, group: 'device' },
  { id: 'iphone-duo-outer-landscape', label: 'iPhone Duo Outer Landscape', width: 2034, height: 1398, group: 'device' },
  { id: 'iphone-duo-inner-landscape', label: 'iPhone Duo Inner Landscape', width: 2853, height: 2007, group: 'device' },
  { id: 'ipad-pro-13', label: 'iPad Pro 13″', width: 2064, height: 2752, group: 'device' },
  { id: 'ipad-pro-13-landscape', label: 'iPad Pro 13″ Landscape', width: 2752, height: 2064, group: 'device' },
  { id: 'mac-desktop', label: 'Mac 16:10', width: 2560, height: 1600, group: 'device' },

  // Browser-supported output-only formats live here as well, so the output dialog does not
  // maintain a second, drifting list. `surfaces` keeps these out of the canvas ratio browser.
  { id: 'google-play-phone', label: 'Google Play · phone', width: 1080, height: 1920, group: 'device', surfaces: ['export'] },
  { id: 'google-play-feature', label: 'Google Play · feature', width: 1024, height: 500, group: 'device', surfaces: ['export'] },
  { id: 'app-store-legacy', label: 'App Store · legacy', width: 1290, height: 2796, group: 'device', surfaces: ['export'] },
  { id: 'website-hero-output', label: 'Website Hero · compact', width: 1600, height: 900, group: 'web', surfaces: ['export'] },
  { id: 'linkedin-output', label: 'LinkedIn · 1200 × 627', width: 1200, height: 627, group: 'social', surfaces: ['export'] },

  { id: 'a4', label: 'A4', width: 2480, height: 3508, group: 'print' },
] as const

export const CANVAS_SIZE_PRESETS = SIZE_TARGETS.filter(
  (preset) => !preset.surfaces || preset.surfaces.includes('canvas'),
)

export function ratioLabel(width: number, height: number): string {
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))
  const divisor = gcd(width, height) || 1
  const ratioWidth = width / divisor
  const ratioHeight = height / divisor
  return ratioWidth <= 21 && ratioHeight <= 21
    ? `${ratioWidth}:${ratioHeight}`
    : `${width} × ${height}`
}

export function canvasUsesSize(canvas: Project['canvas'], preset: CanvasSizePreset): boolean {
  return canvas.width === preset.width && canvas.height === preset.height
}
