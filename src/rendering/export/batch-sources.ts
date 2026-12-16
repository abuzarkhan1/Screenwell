import type { Project } from '../../schemas/project'
import type { LocalImageAsset, LocalMediaAsset } from '../../features/import/image-import'

export const MAX_BATCH_ITEMS = 50
export const MAX_BATCH_OUTPUT_BYTES = 256 * 1024 * 1024

export function getBatchImageSources(
  project: Project,
  assets: Readonly<Record<string, LocalMediaAsset>>,
): LocalImageAsset[] {
  const seen = new Set<string>()
  const sources: LocalImageAsset[] = []
  for (const layer of project.layers) {
    if (layer.type !== 'image' || seen.has(layer.assetId)) continue
    const asset = assets[layer.assetId]
    if (!asset || asset.kind !== 'screenshot') continue
    seen.add(asset.id)
    sources.push(asset)
  }
  return sources
}

export function validateBatchCapacity(width: number, height: number, count: number): void {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
    throw new RangeError('Batch output dimensions must be positive whole numbers.')
  }
  if (count < 2) throw new RangeError('Add at least two screenshot layers to generate a batch.')
  if (count > MAX_BATCH_ITEMS) throw new RangeError(`A batch can contain at most ${MAX_BATCH_ITEMS} screenshots.`)

  const estimatedBytes = width * height * 4 * count
  if (!Number.isSafeInteger(estimatedBytes) || estimatedBytes > MAX_BATCH_OUTPUT_BYTES) {
    throw new RangeError('This batch could exceed the 256 MB in-memory ZIP limit. Reduce the output size or batch fewer screenshots.')
  }
}

export interface BatchFailure {
  name: string
  message: string
}

/** Human summary for the export notice; failed items are named instead of hidden. */
export function describeBatchResult(result: { count: number; format: 'png' | 'jpeg' | 'webp'; failures: readonly BatchFailure[] }): string {
  const base = `${result.count} ${result.format.toUpperCase()} ${result.count === 1 ? 'image' : 'images'} downloaded as ZIP.`
  if (result.failures.length === 0) return base
  const names = result.failures.map((failure) => failure.name).join(', ')
  return `${base} ${result.failures.length} failed: ${names}`
}
