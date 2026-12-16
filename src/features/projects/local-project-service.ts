import type { LocalAssetKind, LocalMediaAsset } from '../import/image-import'
import type { SupportedImageMimeType } from '../import/image-import'
import type { SupportedVideoMimeType } from '../import/image-import'
import { disposeLocalAsset, restoreLocalImageAsset, restoreLocalVideoAsset } from '../import/image-import'
import { IndexedDbProjectRepository } from '../../persistence/indexeddb-repository'
import { collectReferencedAssetIds } from '../../persistence/validation'
import type { Project } from '../../schemas/project'
import type { ProjectAssetInput } from '../../persistence/types'

export const localProjectRepository = new IndexedDbProjectRepository()

export function toProjectAssetInputs(assets: Readonly<Record<string, LocalMediaAsset>>): ProjectAssetInput[] {
  return Object.values(assets).map((asset) => ({
    id: asset.id,
    kind: asset.kind,
    mime: asset.mime,
    name: asset.name,
    width: asset.width,
    height: asset.height,
    blob: asset.blob,
    createdAt: asset.createdAt,
  }))
}

export async function restoreProjectAssets(projectId: string, project: Project): Promise<LocalMediaAsset[]> {
  const referencedIds = collectReferencedAssetIds(project)
  const storedAssets = await localProjectRepository.listAssets(projectId)
  const assetsById = new Map(storedAssets.map((asset) => [asset.id, asset]))
  const missing = [...referencedIds].filter((id) => !assetsById.has(id))
  if (missing.length) {
    throw new Error(`Saved project media is missing (${missing.join(', ')}). Import a .screenwell backup to recover it.`)
  }

  const restored: LocalMediaAsset[] = []
  try {
    for (const id of referencedIds) {
      const asset = assetsById.get(id)
      if (!asset) continue
      // Audio is restored on demand by the editor, not as a canvas media asset.
      if (asset.kind === 'audio') continue
      if (asset.kind === 'video') {
        if (!['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'].includes(asset.mime)) throw new Error(`Saved video "${id}" has an invalid MIME type.`)
        restored.push(await restoreLocalVideoAsset({ ...asset, kind: 'video', mime: asset.mime as SupportedVideoMimeType }))
      } else {
        if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/apng', 'image/bmp', 'image/avif'].includes(asset.mime)) throw new Error(`Saved image "${id}" has an invalid MIME type.`)
        restored.push(await restoreLocalImageAsset({ ...asset, kind: asset.kind as LocalAssetKind, mime: asset.mime as SupportedImageMimeType }))
      }
    }
    return restored
  } catch (error) {
    restored.forEach(disposeLocalAsset)
    throw error
  }
}
