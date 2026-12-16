import Konva from 'konva'
import type { Project } from '../../schemas/project'
import type { LocalMediaAsset } from '../../features/import/image-import'
import { getCoverCropRect } from '../devices/crop-geometry'
import { exportStaticImage } from './static-image-export'
import { createStoredZip } from './stored-zip'
import type { StoredZipEntry } from './stored-zip'
import type { StaticImageFormat } from './export-utils'
import { getBatchImageSources, MAX_BATCH_OUTPUT_BYTES, validateBatchCapacity, type BatchFailure } from './batch-sources'

export { describeBatchResult, getBatchImageSources } from './batch-sources'
export type { BatchFailure } from './batch-sources'

export interface BatchExportOptions {
  width: number
  height: number
  format: StaticImageFormat
  quality: number
  watermark?: { text: string } | null
  signal?: AbortSignal
  onProgress?: (progress: number) => void
}

export interface BatchExportResult {
  blob: Blob
  count: number
  bytes: number
  format: StaticImageFormat
  failures: BatchFailure[]
}


export async function exportBatchImageZip(
  scene: Konva.Group,
  project: Project,
  assets: Readonly<Record<string, LocalMediaAsset>>,
  targetLayerId: string,
  options: BatchExportOptions,
): Promise<BatchExportResult> {
  throwIfAborted(options.signal)
  const targetLayer = project.layers.find((layer) => layer.id === targetLayerId)
  if (!targetLayer || targetLayer.type !== 'image') {
    throw new Error('Select an image layer to use as the batch screenshot target.')
  }
  const targetAsset = assets[targetLayer.assetId]
  if (!targetAsset || targetAsset.kind !== 'screenshot') {
    throw new Error('The selected image layer no longer has a local screenshot asset.')
  }
  const sources = getBatchImageSources(project, assets)
  validateBatchCapacity(options.width, options.height, sources.length)
  if (!(scene instanceof Konva.Group)) throw new TypeError('Batch export requires a Konva Group scene.')

  const targetNodeName = `scene-layer-${targetLayer.id}`
  const sourceLayerIds = new Set(project.layers
    .filter((layer) => layer.type === 'image' && assets[layer.assetId]?.kind === 'screenshot')
    .map((layer) => layer.id))
  const zipEntries: StoredZipEntry[] = []
  const failures: BatchFailure[] = []
  let totalBytes = 0
  let outputFormat: StaticImageFormat = options.format

  for (const [index, asset] of sources.entries()) {
    throwIfAborted(options.signal)
    const sceneCopy = scene.clone({ listening: false })
    try {
      for (const layerId of sourceLayerIds) {
        if (layerId === targetLayer.id) continue
        const sourceNode = findNamedNode(sceneCopy, `scene-layer-${layerId}`)
        sourceNode?.visible(false)
      }
      const targetNode = findNamedNode(sceneCopy, targetNodeName)
      if (!(targetNode instanceof Konva.Image)) {
        throw new Error('The selected image layer is not available in the current artboard.')
      }
      const targetWidth = targetNode.width()
      const targetHeight = targetNode.height()
      targetNode.setAttrs({
        image: asset.image,
        crop: getCoverCropRect(asset.width, asset.height, targetWidth, targetHeight),
      })

      const rendered = await exportStaticImage(sceneCopy, {
        sourceWidth: project.canvas.width,
        sourceHeight: project.canvas.height,
        width: options.width,
        height: options.height,
        format: options.format,
        quality: options.quality,
        watermark: options.watermark ?? null,
        signal: options.signal,
      })
      outputFormat = rendered.format
      const data = new Uint8Array(await rendered.blob.arrayBuffer())
      totalBytes += data.byteLength
      if (totalBytes > MAX_BATCH_OUTPUT_BYTES) {
        throw new RangeError('The rendered batch exceeded the 256 MB output limit. Reduce dimensions or batch fewer screenshots.')
      }
      zipEntries.push({
        name: `${String(index + 1).padStart(2, '0')}-${sanitizeFilename(asset.name)}.${extensionFor(rendered.format)}`,
        data,
      })
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error
      if (error instanceof RangeError && /256 MB output limit/.test(error.message)) throw error
      failures.push({ name: asset.name, message: error instanceof Error ? error.message : 'This image could not be rendered.' })
    } finally {
      sceneCopy.destroy()
    }
    options.onProgress?.((index + 1) / sources.length)
  }

  throwIfAborted(options.signal)
  if (zipEntries.length === 0) {
    throw new Error(failures[0]?.message ?? 'Every screenshot in this batch failed to render.')
  }
  const blob = createStoredZip(zipEntries)
  return { blob, count: zipEntries.length, bytes: blob.size, format: outputFormat, failures }
}


function findNamedNode(scene: Konva.Group, name: string): Konva.Node | undefined {
  return scene.find((node: Konva.Node) => node.name().split(/\s+/).includes(name))[0]
}

function sanitizeFilename(name: string): string {
  const stem = name.replace(/\.[^.]+$/, '').trim()
  const safe = stem.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 64)
  return safe || 'screenshot'
}

function extensionFor(format: StaticImageFormat): string {
  return format === 'jpeg' ? 'jpg' : format
}


function throwIfAborted(signal: AbortSignal | undefined): void {
  if (!signal?.aborted) return
  const error = new Error('Batch export was cancelled.')
  error.name = 'AbortError'
  throw error
}
