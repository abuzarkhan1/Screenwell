import { ProjectSchema, type Project } from '../schemas/project'
import { migrateProjectDocument } from './migrations'
import {
  MAX_ASSET_BYTES,
  MAX_ASSET_DIMENSION,
  MAX_ASSET_PIXELS,
  PersistenceError,
  SUPPORTED_ASSET_MIME_TYPES,
  type ProjectAssetInput,
  type StoredProjectAsset,
} from './types'

const ASSET_ID_MAX_LENGTH = 256
const CONTENT_HASH_MAX_LENGTH = 256

export function validateProject(value: unknown): Project {
  const result = ProjectSchema.safeParse(migrateProjectDocument(value))
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'project'}: ${issue.message}`)
      .join('; ')
    throw new PersistenceError('invalid-project', `The project is invalid. ${detail}`)
  }

  return result.data
}

export function collectReferencedAssetIds(project: unknown): Set<string> {
  const references = new Set<string>()
  const projectRecord = asRecord(project)
  const canvas = asRecord(projectRecord?.canvas)
  const background = asRecord(canvas?.background)

  if (background?.type === 'image' && typeof background.assetId === 'string') {
    references.add(background.assetId)
  }

  const audio = asRecord(projectRecord?.audio)
  if (typeof audio?.assetId === 'string') references.add(audio.assetId)

  if (Array.isArray(projectRecord?.layers)) {
    for (const layer of projectRecord.layers) {
      const layerRecord = asRecord(layer)
      if (typeof layerRecord?.assetId === 'string') references.add(layerRecord.assetId)

      const screen = asRecord(layerRecord?.screen)
      // Blank device slots carry an empty id and reference nothing.
      if (typeof screen?.assetId === 'string' && screen.assetId) references.add(screen.assetId)
    }
  }

  return references
}

export function validateEncodedImageMetadata(
  assetId: string,
  mime: ProjectAssetInput['mime'],
  width: number,
  height: number,
  bytes: Uint8Array,
): void {
  if (mime.startsWith('audio/')) return
  if (mime.startsWith('video/')) {
    const validContainer = mime === 'video/webm'
      ? bytes.length >= 4 && startsWithBytes(bytes, 0, [0x1a, 0x45, 0xdf, 0xa3])
      : ['video/mp4', 'video/quicktime', 'video/x-m4v'].includes(mime)
        && bytes.length >= 12 && matchesAscii(bytes, 4, 'ftyp')
    if (!validContainer) {
      throw new PersistenceError('invalid-asset', `Asset "${assetId}" bytes do not match the declared ${mime} container.`)
    }
    return
  }

  const actual = readImageDimensions(mime, bytes)
  if (!actual) {
    throw new PersistenceError('invalid-asset', `Asset "${assetId}" bytes do not match the declared ${mime} image format.`)
  }
  if (actual.width !== width || actual.height !== height) {
    throw new PersistenceError(
      'invalid-asset',
      `Asset "${assetId}" declares ${width}×${height}px, but its image header is ${actual.width}×${actual.height}px.`,
    )
  }
}

export function validateProjectAssetInput(asset: ProjectAssetInput): ProjectAssetInput & { createdAt: string } {
  const value = validateAssetFields(asset)
  return {
    ...value,
    createdAt: normalizeDate(value.createdAt, 'Asset createdAt'),
  }
}

export function validateStoredProjectAsset(projectId: string, asset: ProjectAssetInput): StoredProjectAsset {
  if (!projectId.trim() || projectId.length > ASSET_ID_MAX_LENGTH) {
    throw new PersistenceError('invalid-asset', 'The asset project ID must contain 1–256 characters.')
  }

  const value = validateProjectAssetInput(asset)
  return { ...value, projectId }
}

function validateAssetFields(asset: ProjectAssetInput): Omit<ProjectAssetInput, 'createdAt'> & { createdAt?: string } {
  if (typeof asset !== 'object' || asset === null) {
    throw new PersistenceError('invalid-asset', 'The asset record is invalid.')
  }

  if (typeof asset.id !== 'string' || !asset.id.trim() || asset.id.length > ASSET_ID_MAX_LENGTH) {
    throw new PersistenceError('invalid-asset', 'Asset IDs must contain 1–256 non-whitespace characters.')
  }

  if (asset.kind !== 'screenshot' && asset.kind !== 'background' && asset.kind !== 'logo' && asset.kind !== 'video' && asset.kind !== 'audio') {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" has an unsupported kind.`)
  }

  const mime = typeof asset.mime === 'string' ? asset.mime.toLowerCase() : ''
  if (!SUPPORTED_ASSET_MIME_TYPES.includes(mime as (typeof SUPPORTED_ASSET_MIME_TYPES)[number])) {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" must be PNG, APNG, GIF, JPEG, WebP, BMP, AVIF, MP4, WebM, MOV, M4V, or a supported audio format.`)
  }
  if ((asset.kind === 'video') !== mime.startsWith('video/')) {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" kind and MIME type do not match.`)
  }
  if ((asset.kind === 'audio') !== mime.startsWith('audio/')) {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" kind and MIME type do not match.`)
  }

  if (!Number.isInteger(asset.width) || !Number.isInteger(asset.height)
    || asset.width < 1 || asset.height < 1
    || asset.width > MAX_ASSET_DIMENSION || asset.height > MAX_ASSET_DIMENSION
    || asset.width * asset.height > MAX_ASSET_PIXELS) {
    throw new PersistenceError(
      'invalid-asset',
      `Asset "${asset.id}" dimensions must be at most ${MAX_ASSET_DIMENSION}px per side and ${MAX_ASSET_PIXELS.toLocaleString()} pixels total.`,
    )
  }

  if (typeof Blob === 'undefined' || !(asset.blob instanceof Blob)) {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" must contain a Blob.`)
  }

  if (asset.blob.size < 1) {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" is empty.`)
  }

  if (asset.blob.size > MAX_ASSET_BYTES) {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" exceeds the 25 MB asset limit.`)
  }

  if (asset.blob.type && asset.blob.type.toLowerCase() !== mime) {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" Blob MIME type does not match its metadata.`)
  }

  const name = typeof asset.name === 'string' ? asset.name.trim() : undefined
  if (name !== undefined && (!name || name.length > 255 || /[\u0000-\u001f]/.test(name))) {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" has an invalid name.`)
  }

  if (asset.contentHash !== undefined
    && (typeof asset.contentHash !== 'string' || asset.contentHash.length > CONTENT_HASH_MAX_LENGTH)) {
    throw new PersistenceError('invalid-asset', `Asset "${asset.id}" has invalid content hash metadata.`)
  }

  return {
    id: asset.id,
    kind: asset.kind,
    mime: mime as (typeof SUPPORTED_ASSET_MIME_TYPES)[number],
    width: asset.width,
    height: asset.height,
    blob: asset.blob,
    ...(name === undefined ? {} : { name }),
    ...(asset.createdAt === undefined ? {} : { createdAt: asset.createdAt }),
    ...(asset.contentHash === undefined ? {} : { contentHash: asset.contentHash }),
  }
}

interface ImageDimensions {
  width: number
  height: number
}

function readImageDimensions(mime: ProjectAssetInput['mime'], bytes: Uint8Array): ImageDimensions | null {
  if (mime === 'image/png' || mime === 'image/apng') return readPngDimensions(bytes)
  if (mime === 'image/jpeg') return readJpegDimensions(bytes)
  if (mime === 'image/gif') return readGifDimensions(bytes)
  if (mime === 'image/bmp') return readBmpDimensions(bytes)
  if (mime === 'image/avif') return readAvifDimensions(bytes)
  return readWebpDimensions(bytes)
}

function readGifDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 10) return null
  const header = String.fromCharCode(...bytes.subarray(0, 6))
  if (header !== 'GIF87a' && header !== 'GIF89a') return null
  return {
    width: bytes[6]! | (bytes[7]! << 8),
    height: bytes[8]! | (bytes[9]! << 8),
  }
}

function readAvifDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 16 || !matchesAscii(bytes, 4, 'ftyp')) return null
  const brandLength = readUint32BigEndian(bytes, 0)
  let branded = false
  for (let offset = 8; offset + 4 <= Math.min(bytes.length, brandLength); offset += 4) {
    if (matchesAscii(bytes, offset, 'avif') || matchesAscii(bytes, offset, 'avis')) {
      branded = true
      break
    }
  }
  if (!branded) return null

  const findIspe = (start: number, end: number, depth: number): ImageDimensions | null => {
    let offset = start
    while (offset + 8 <= end) {
      const size = readUint32BigEndian(bytes, offset)
      if (size < 8 || offset + size > end) return null
      const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8))
      if (type === 'ispe' && size >= 20) {
        return {
          width: readUint32BigEndian(bytes, offset + 12),
          height: readUint32BigEndian(bytes, offset + 16),
        }
      }
      if (depth < 6 && ['meta', 'iprp', 'ipco'].includes(type)) {
        const nested = findIspe(offset + (type === 'meta' ? 12 : 8), offset + size, depth + 1)
        if (nested) return nested
      }
      offset += size
    }
    return null
  }

  return findIspe(0, bytes.length, 0)
}

function readBmpDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 26 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) return null
  const readInt32 = (offset: number) => (
    bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16) | (bytes[offset + 3]! << 24)
  )
  const width = Math.abs(readInt32(18))
  const height = Math.abs(readInt32(22))
  return width > 0 && height > 0 ? { width, height } : null
}

function readPngDimensions(bytes: Uint8Array): ImageDimensions | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length < 24 || !startsWithBytes(bytes, 0, signature)
    || readUint32BigEndian(bytes, 8) !== 13 || !matchesAscii(bytes, 12, 'IHDR')) {
    return null
  }
  return { width: readUint32BigEndian(bytes, 16), height: readUint32BigEndian(bytes, 20) }
}

function readJpegDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null

  let offset = 2
  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) return null
    while (offset < bytes.length && bytes[offset] === 0xff) offset += 1
    if (offset >= bytes.length) return null

    const marker = bytes[offset++]
    if (marker === 0x00) return null
    if (marker === 0xd9 || marker === 0xda) return null
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue
    if (offset + 2 > bytes.length) return null

    const segmentLength = readUint16BigEndian(bytes, offset)
    if (segmentLength < 2 || offset + segmentLength > bytes.length) return null
    if (isJpegStartOfFrame(marker)) {
      if (segmentLength < 7) return null
      return {
        height: readUint16BigEndian(bytes, offset + 3),
        width: readUint16BigEndian(bytes, offset + 5),
      }
    }
    offset += segmentLength
  }

  return null
}

function readWebpDimensions(bytes: Uint8Array): ImageDimensions | null {
  if (bytes.length < 20 || !matchesAscii(bytes, 0, 'RIFF') || !matchesAscii(bytes, 8, 'WEBP')) return null
  const riffLength = readUint32LittleEndian(bytes, 4)
  if (riffLength < 12 || riffLength + 8 > bytes.length) return null

  let offset = 12
  const containerEnd = riffLength + 8
  while (offset + 8 <= containerEnd) {
    const chunkType = readAscii(bytes, offset, 4)
    const chunkLength = readUint32LittleEndian(bytes, offset + 4)
    const dataOffset = offset + 8
    const chunkEnd = dataOffset + chunkLength
    if (chunkEnd > containerEnd || chunkEnd > bytes.length) return null

    if (chunkType === 'VP8X' && chunkLength >= 10) {
      return {
        width: 1 + readUint24LittleEndian(bytes, dataOffset + 4),
        height: 1 + readUint24LittleEndian(bytes, dataOffset + 7),
      }
    }
    if (chunkType === 'VP8L' && chunkLength >= 5 && bytes[dataOffset] === 0x2f) {
      const bits1 = bytes[dataOffset + 1]
      const bits2 = bytes[dataOffset + 2]
      const bits3 = bytes[dataOffset + 3]
      const bits4 = bytes[dataOffset + 4]
      return {
        width: 1 + ((bits2 & 0x3f) << 8) + bits1,
        height: 1 + ((bits2 & 0xc0) >> 6) + (bits3 << 2) + ((bits4 & 0x0f) << 10),
      }
    }
    if (chunkType === 'VP8 ' && chunkLength >= 10
      && bytes[dataOffset + 3] === 0x9d
      && bytes[dataOffset + 4] === 0x01
      && bytes[dataOffset + 5] === 0x2a) {
      return {
        width: ((bytes[dataOffset + 7] & 0x3f) << 8) | bytes[dataOffset + 6],
        height: ((bytes[dataOffset + 9] & 0x3f) << 8) | bytes[dataOffset + 8],
      }
    }

    offset = chunkEnd + (chunkLength & 1)
  }

  return null
}

function isJpegStartOfFrame(marker: number): boolean {
  return marker === 0xc0 || marker === 0xc1 || marker === 0xc2 || marker === 0xc3
    || marker === 0xc5 || marker === 0xc6 || marker === 0xc7
    || marker === 0xc9 || marker === 0xca || marker === 0xcb
    || marker === 0xcd || marker === 0xce || marker === 0xcf
}

function startsWithBytes(bytes: Uint8Array, offset: number, expected: readonly number[]): boolean {
  return expected.every((byte, index) => bytes[offset + index] === byte)
}

function matchesAscii(bytes: Uint8Array, offset: number, expected: string): boolean {
  return readAscii(bytes, offset, expected.length) === expected
}

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let value = ''
  for (let index = 0; index < length; index += 1) value += String.fromCharCode(bytes[offset + index])
  return value
}

function readUint16BigEndian(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] << 8) | bytes[offset + 1]
}

function readUint32BigEndian(bytes: Uint8Array, offset: number): number {
  return bytes[offset] * 0x1000000 + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3]
}

function readUint32LittleEndian(bytes: Uint8Array, offset: number): number {
  return bytes[offset] + (bytes[offset + 1] << 8) + (bytes[offset + 2] << 16) + bytes[offset + 3] * 0x1000000
}

function readUint24LittleEndian(bytes: Uint8Array, offset: number): number {
  return bytes[offset] + (bytes[offset + 1] << 8) + (bytes[offset + 2] << 16)
}

function normalizeDate(value: string | undefined, label: string): string {
  const date = value === undefined ? new Date() : new Date(value)
  if (!Number.isFinite(date.getTime())) {
    throw new PersistenceError('invalid-asset', `${label} must be a valid date.`)
  }
  return date.toISOString()
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}
