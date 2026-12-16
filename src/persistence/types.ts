import type { Project } from '../schemas/project'

export const MAX_ASSET_BYTES = 25 * 1024 * 1024
export const MAX_ASSET_DIMENSION = 8_192
export const MAX_ASSET_PIXELS = 48_000_000
export const MAX_BUNDLE_FILE_BYTES = 64 * 1024 * 1024
export const MAX_BUNDLE_TOTAL_ASSET_BYTES = 40 * 1024 * 1024
export const MAX_BUNDLE_ASSETS = 101

export const SUPPORTED_ASSET_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/apng', 'image/bmp', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v', 'audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/webm', 'audio/ogg'] as const

export type AssetKind = 'screenshot' | 'background' | 'logo' | 'video' | 'audio'
export type SupportedAssetMimeType = (typeof SUPPORTED_ASSET_MIME_TYPES)[number]

export interface ProjectAssetInput {
  id: string
  kind: AssetKind
  mime: SupportedAssetMimeType
  name?: string
  width: number
  height: number
  blob: Blob
  createdAt?: string
  contentHash?: string
}

export interface StoredProjectAsset extends Omit<ProjectAssetInput, 'createdAt'> {
  projectId: string
  createdAt: string
}

export interface ParsedProjectBundle {
  project: Project
  assets: ProjectAssetInput[]
}

export interface ProjectTemplateSummary {
  id: string
  name: string
  createdAt: string
  canvasWidth: number
  canvasHeight: number
  layerCount: number
}

export interface StoredProjectTemplate extends ProjectTemplateSummary {
  formatVersion: 1
  bundle: Blob
}

export type PersistenceErrorCode =
  | 'unavailable'
  | 'quota-exceeded'
  | 'not-found'
  | 'invalid-project'
  | 'invalid-asset'
  | 'invalid-bundle'
  | 'bundle-too-large'
  | 'database'

export class PersistenceError extends Error {
  readonly code: PersistenceErrorCode

  constructor(code: PersistenceErrorCode, message: string, cause?: unknown) {
    super(message, cause === undefined ? undefined : { cause })
    this.name = 'PersistenceError'
    this.code = code
  }
}
