import { SIZE_TARGETS } from '../layouts/canvas-sizes'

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

export const EXPORT_SIZE_PRESETS: readonly ExportSizePreset[] = SIZE_TARGETS.map(
  ({ id, label, width, height }) => ({ id, label, width, height }),
)
