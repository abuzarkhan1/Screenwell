import { z } from 'zod'
import { ProjectSchema, type Project } from '../schemas/project'
import { collectReferencedAssetIds, validateEncodedImageMetadata, validateProject, validateProjectAssetInput } from './validation'
import {
  MAX_ASSET_BYTES,
  MAX_ASSET_DIMENSION,
  MAX_BUNDLE_ASSETS,
  MAX_BUNDLE_FILE_BYTES,
  MAX_BUNDLE_TOTAL_ASSET_BYTES,
  PersistenceError,
  SUPPORTED_ASSET_MIME_TYPES,
  type ParsedProjectBundle,
  type ProjectAssetInput,
} from './types'

export const PROJECT_BUNDLE_FORMAT = 'screenwell'
export const LEGACY_PROJECT_BUNDLE_FORMAT = 'launchstudio'
export const PROJECT_BUNDLE_VERSION = 1
export const PROJECT_BUNDLE_MIME_TYPE = 'application/vnd.screenwell.project+json'

export function getProjectBundleFilename(project: Pick<Project, 'name'>): string {
  const safeName = project.name
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .slice(0, 80)
    .replace(/[. ]+$/g, '')

  return `${safeName || 'project'}.screenwell`
}

const bundleAssetSchema = z.object({
  id: z.string().min(1).max(256),
  kind: z.enum(['screenshot', 'background', 'logo', 'video', 'audio']),
  mime: z.enum(SUPPORTED_ASSET_MIME_TYPES),
  name: z.string().min(1).max(255).optional(),
  width: z.number().int().min(1).max(MAX_ASSET_DIMENSION),
  height: z.number().int().min(1).max(MAX_ASSET_DIMENSION),
  createdAt: z.string().datetime(),
  contentHash: z.string().max(256).optional(),
  data: z.string().min(4).max(Math.ceil(MAX_ASSET_BYTES / 3) * 4),
}).strict()

const bundleEnvelopeSchema = z.object({
  format: z.enum([PROJECT_BUNDLE_FORMAT, LEGACY_PROJECT_BUNDLE_FORMAT]),
  formatVersion: z.literal(PROJECT_BUNDLE_VERSION),
  project: z.unknown(),
  assets: z.array(bundleAssetSchema).max(MAX_BUNDLE_ASSETS),
}).strict()

type EncodedBundleAsset = z.infer<typeof bundleAssetSchema>

export async function exportProjectBundle(
  projectValue: unknown,
  assetValues: readonly ProjectAssetInput[],
): Promise<Blob> {
  const projectResult = ProjectSchema.safeParse(projectValue)
  if (!projectResult.success) {
    throw new PersistenceError('invalid-project', 'Cannot export an invalid project.')
  }
  const project = projectResult.data
  const references = collectReferencedAssetIds(project)
  const availableAssets = new Map<string, ProjectAssetInput>()

  for (const asset of assetValues) {
    if (typeof asset !== 'object' || asset === null || typeof asset.id !== 'string' || !references.has(asset.id)) {
      continue
    }
    if (availableAssets.has(asset.id)) {
      throw new PersistenceError('invalid-asset', `Asset ID "${asset.id}" occurs more than once.`)
    }
    availableAssets.set(asset.id, asset)
  }

  if (references.size > MAX_BUNDLE_ASSETS) {
    throw new PersistenceError('bundle-too-large', `A project bundle may contain at most ${MAX_BUNDLE_ASSETS} linked assets.`)
  }

  let totalAssetBytes = 0
  const encodedAssets: EncodedBundleAsset[] = []
  for (const id of [...references].sort()) {
    const input = availableAssets.get(id)
    if (!input) {
      throw new PersistenceError('invalid-asset', `Project references missing asset "${id}".`)
    }

    const asset = validateProjectAssetInput(input)
    totalAssetBytes += asset.blob.size
    if (totalAssetBytes > MAX_BUNDLE_TOTAL_ASSET_BYTES) {
      throw new PersistenceError('bundle-too-large', 'Linked assets exceed the 40 MB total bundle asset limit.')
    }

    const bytes = new Uint8Array(await asset.blob.arrayBuffer())
    validateEncodedImageMetadata(asset.id, asset.mime, asset.width, asset.height, bytes)
    encodedAssets.push({
      id: asset.id,
      kind: asset.kind,
      mime: asset.mime,
      width: asset.width,
      height: asset.height,
      ...(asset.name === undefined ? {} : { name: asset.name }),
      createdAt: asset.createdAt,
      ...(asset.contentHash === undefined ? {} : { contentHash: asset.contentHash }),
      data: encodeBase64(bytes),
    })
  }

  const json = JSON.stringify({
    format: PROJECT_BUNDLE_FORMAT,
    formatVersion: PROJECT_BUNDLE_VERSION,
    project,
    assets: encodedAssets,
  })
  const encodedSize = new TextEncoder().encode(json).byteLength
  if (encodedSize > MAX_BUNDLE_FILE_BYTES) {
    throw new PersistenceError('bundle-too-large', 'The exported project bundle exceeds the 64 MB file limit.')
  }

  return new Blob([json], { type: PROJECT_BUNDLE_MIME_TYPE })
}

export async function parseProjectBundle(input: Blob | string): Promise<ParsedProjectBundle> {
  const json = await readBoundedText(input)
  let decoded: unknown
  try {
    decoded = JSON.parse(json)
  } catch (cause) {
    throw new PersistenceError('invalid-bundle', 'The project bundle is not valid JSON.', cause)
  }

  const envelopeResult = bundleEnvelopeSchema.safeParse(decoded)
  if (!envelopeResult.success) {
    const detail = envelopeResult.error.issues[0]?.message ?? 'The bundle manifest is invalid.'
    throw new PersistenceError('invalid-bundle', detail)
  }

  let project: Project
  try {
    project = validateProject(envelopeResult.data.project)
  } catch (error) {
    if (error instanceof PersistenceError && error.code === 'invalid-project') {
      throw new PersistenceError('invalid-project', 'The bundle contains an invalid or unsupported project schema.', error)
    }
    throw error
  }

  const seenAssetIds = new Set<string>()
  let totalAssetBytes = 0
  const assets: ProjectAssetInput[] = []
  for (const encodedAsset of envelopeResult.data.assets) {
    if (seenAssetIds.has(encodedAsset.id)) {
      throw new PersistenceError('invalid-bundle', `Asset ID "${encodedAsset.id}" occurs more than once in the bundle.`)
    }
    seenAssetIds.add(encodedAsset.id)

    const byteLength = decodedBase64Length(encodedAsset.data)
    if (byteLength < 1 || byteLength > MAX_ASSET_BYTES) {
      throw new PersistenceError('invalid-asset', `Asset "${encodedAsset.id}" must be between 1 byte and 25 MB.`)
    }
    totalAssetBytes += byteLength
    if (totalAssetBytes > MAX_BUNDLE_TOTAL_ASSET_BYTES) {
      throw new PersistenceError('bundle-too-large', 'The bundle exceeds the 40 MB total asset limit.')
    }

    const bytes = decodeBase64(encodedAsset.data)
    validateEncodedImageMetadata(encodedAsset.id, encodedAsset.mime, encodedAsset.width, encodedAsset.height, bytes)
    const asset = validateProjectAssetInput({
      id: encodedAsset.id,
      kind: encodedAsset.kind,
      mime: encodedAsset.mime,
      width: encodedAsset.width,
      height: encodedAsset.height,
      ...(encodedAsset.name === undefined ? {} : { name: encodedAsset.name }),
      createdAt: encodedAsset.createdAt,
      ...(encodedAsset.contentHash === undefined ? {} : { contentHash: encodedAsset.contentHash }),
      blob: new Blob([bytes], { type: encodedAsset.mime }),
    })
    assets.push(asset)
  }

  const referencedIds = collectReferencedAssetIds(project)
  for (const id of referencedIds) {
    if (!seenAssetIds.has(id)) {
      throw new PersistenceError('invalid-bundle', `The project references missing asset "${id}".`)
    }
  }

  return { project, assets }
}

async function readBoundedText(input: Blob | string): Promise<string> {
  if (typeof input === 'string') {
    if (input.length > MAX_BUNDLE_FILE_BYTES
      || new TextEncoder().encode(input).byteLength > MAX_BUNDLE_FILE_BYTES) {
      throw new PersistenceError('bundle-too-large', 'The project bundle exceeds the 64 MB file limit.')
    }
    return input
  }

  if (typeof Blob === 'undefined' || !(input instanceof Blob)) {
    throw new PersistenceError('invalid-bundle', 'Import a .screenwell file or bundle text.')
  }
  if (input.size > MAX_BUNDLE_FILE_BYTES) {
    throw new PersistenceError('bundle-too-large', 'The project bundle exceeds the 64 MB file limit.')
  }

  try {
    const text = await input.text()
    if (new TextEncoder().encode(text).byteLength > MAX_BUNDLE_FILE_BYTES) {
      throw new PersistenceError('bundle-too-large', 'The project bundle exceeds the 64 MB file limit.')
    }
    return text
  } catch (cause) {
    if (cause instanceof PersistenceError) throw cause
    throw new PersistenceError('invalid-bundle', 'The project bundle could not be read.', cause)
  }
}

function encodeBase64(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const chunkBytes = 24 * 1024
  const chunks: string[] = []

  for (let offset = 0; offset < bytes.length; offset += chunkBytes) {
    const end = Math.min(offset + chunkBytes, bytes.length)
    let encoded = ''
    for (let index = offset; index < end; index += 3) {
      const first = bytes[index]
      const hasSecond = index + 1 < end
      const hasThird = index + 2 < end
      const second = hasSecond ? bytes[index + 1] : 0
      const third = hasThird ? bytes[index + 2] : 0
      encoded += alphabet[first >> 2]
      encoded += alphabet[((first & 3) << 4) | (second >> 4)]
      encoded += hasSecond ? alphabet[((second & 15) << 2) | (third >> 6)] : '='
      encoded += hasThird ? alphabet[third & 63] : '='
    }
    chunks.push(encoded)
  }

  return chunks.join('')
}

function decodedBase64Length(value: string): number {
  if (value.length % 4 !== 0
    || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new PersistenceError('invalid-bundle', 'An asset contains malformed base64 data.')
  }

  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0
  return (value.length / 4) * 3 - padding
}

function decodeBase64(value: string): Uint8Array {
  const decodedLength = decodedBase64Length(value)
  const bytes = new Uint8Array(decodedLength)
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let outputIndex = 0

  for (let index = 0; index < value.length; index += 4) {
    const first = alphabet.indexOf(value[index])
    const second = alphabet.indexOf(value[index + 1])
    const third = value[index + 2] === '=' ? 0 : alphabet.indexOf(value[index + 2])
    const fourth = value[index + 3] === '=' ? 0 : alphabet.indexOf(value[index + 3])
    bytes[outputIndex++] = (first << 2) | (second >> 4)
    if (value[index + 2] !== '=') bytes[outputIndex++] = ((second & 15) << 4) | (third >> 2)
    if (value[index + 3] !== '=') bytes[outputIndex++] = ((third & 3) << 6) | fourth
  }

  return bytes
}
