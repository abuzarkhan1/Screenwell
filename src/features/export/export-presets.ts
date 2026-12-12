export interface ExportSizePreset {
  id: string
  label: string
  width: number
  height: number
}

/** Names an output by its true pixel width, so a label never claims more resolution than the file has. */
export function resolutionLabel(width: number): string {
  return `${width.toLocaleString('en-US')} px`
}

export const EXPORT_SIZE_PRESETS: readonly ExportSizePreset[] = [
  { id: 'wide', label: 'Landscape · 16:9', width: 1200, height: 675 },
  { id: 'square', label: 'Square · 1:1', width: 1080, height: 1080 },
  { id: 'portrait', label: 'Portrait · 4:5', width: 1080, height: 1350 },
  { id: 'story', label: 'Story · 9:16', width: 1080, height: 1920 },
  { id: 'hero', label: 'Website hero', width: 1600, height: 900 },
  { id: 'instagram-post', label: 'Instagram post', width: 1080, height: 1080 },
  { id: 'instagram-portrait', label: 'Instagram portrait', width: 1080, height: 1350 },
  { id: 'instagram-story', label: 'Instagram story', width: 1080, height: 1920 },
  { id: 'x-post', label: 'X post', width: 1600, height: 900 },
  { id: 'linkedin-post', label: 'LinkedIn post', width: 1200, height: 627 },
  { id: 'app-store', label: 'App Store', width: 1290, height: 2796 },
]
