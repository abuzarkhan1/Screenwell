import { z } from 'zod'
import { BrandKitSchema, type BrandKit } from '../schemas/brand-kit'
import { PersistenceError } from './types'

export const BRAND_KIT_BUNDLE_FORMAT = 'screenwell-brand-kit'
export const BRAND_KIT_BUNDLE_VERSION = 1
const MAX_LOGO_BYTES = 25 * 1024 * 1024
const MAX_BRAND_KIT_BUNDLE_BYTES = 40 * 1024 * 1024

const brandKitEnvelopeSchema = z.object({
  format: z.literal(BRAND_KIT_BUNDLE_FORMAT),
  formatVersion: z.literal(BRAND_KIT_BUNDLE_VERSION),
  brandKit: z.record(z.string(), z.unknown()),
}).strict()

export function getBrandKitFilename(kit: Pick<BrandKit, 'name'>): string {
  return `${sanitizeName(kit.name)}.screenwell-brandkit.json`
}

export async function exportBrandKitBundle(kitValue: BrandKit): Promise<Blob> {
  const kit = BrandKitSchema.parse(kitValue)
  let logoAsset: Record<string, unknown> | null = null
  if (kit.logoAsset) {
    const { blob, ...meta } = kit.logoAsset
    const bytes = new Uint8Array(await blob.arrayBuffer())
    if (bytes.byteLength < 1 || bytes.byteLength > MAX_LOGO_BYTES) {
      throw new PersistenceError('invalid-asset', 'The brand kit logo must be between 1 byte and 25 MB.')
    }
    logoAsset = { ...meta, data: encodeBase64(bytes) }
  }
  const json = JSON.stringify({
    format: BRAND_KIT_BUNDLE_FORMAT,
    formatVersion: BRAND_KIT_BUNDLE_VERSION,
    brandKit: { ...kit, logoAsset },
  })
  if (new TextEncoder().encode(json).byteLength > MAX_BRAND_KIT_BUNDLE_BYTES) {
    throw new PersistenceError('bundle-too-large', 'The brand kit file exceeds the 40 MB limit.')
  }
  return new Blob([json], { type: 'application/json' })
}

export async function parseBrandKitBundle(input: Blob | string): Promise<BrandKit> {
  const text = typeof input === 'string' ? input : await readInput(input)
  if (new TextEncoder().encode(text).byteLength > MAX_BRAND_KIT_BUNDLE_BYTES) {
    throw new PersistenceError('bundle-too-large', 'The brand kit file exceeds the 40 MB limit.')
  }
  let decoded: unknown
  try {
    decoded = JSON.parse(text)
  } catch {
    throw new PersistenceError('invalid-bundle', 'The brand kit file is not valid JSON.')
  }
  const envelope = brandKitEnvelopeSchema.safeParse(decoded)
  if (!envelope.success) {
    throw new PersistenceError('invalid-bundle', 'The brand kit file has an unsupported format.')
  }
  const fields: Record<string, unknown> = { ...envelope.data.brandKit }
  const rawLogo = fields.logoAsset
  if (rawLogo === null || rawLogo === undefined) {
    fields.logoAsset = null
  } else if (typeof rawLogo === 'object' && !Array.isArray(rawLogo)) {
    const logoRecord = { ...(rawLogo as Record<string, unknown>) }
    const data = logoRecord.data
    delete logoRecord.data
    if (typeof data !== 'string' || !data) {
      throw new PersistenceError('invalid-bundle', 'The brand kit logo data is missing.')
    }
    const bytes = decodeBase64(data)
    if (bytes.byteLength < 1 || bytes.byteLength > MAX_LOGO_BYTES) {
      throw new PersistenceError('invalid-asset', 'The brand kit logo must be between 1 byte and 25 MB.')
    }
    fields.logoAsset = {
      ...logoRecord,
      blob: new Blob([bytes], { type: String(logoRecord.mime ?? '') }),
    }
  }
  const result = BrandKitSchema.safeParse(fields)
  if (!result.success) {
    const detail = result.error.issues[0]?.message ?? 'The brand kit fields are invalid.'
    throw new PersistenceError('invalid-project', `The brand kit is invalid. ${detail}`)
  }
  return result.data
}

async function readInput(input: Blob): Promise<string> {
  if (typeof Blob === 'undefined' || !(input instanceof Blob)) {
    throw new PersistenceError('invalid-bundle', 'Import a brand kit file.')
  }
  if (input.size > MAX_BRAND_KIT_BUNDLE_BYTES) {
    throw new PersistenceError('bundle-too-large', 'The brand kit file exceeds the 40 MB limit.')
  }
  const text = await input.text()
  if (new TextEncoder().encode(text).byteLength > MAX_BRAND_KIT_BUNDLE_BYTES) {
    throw new PersistenceError('bundle-too-large', 'The brand kit file exceeds the 40 MB limit.')
  }
  return text
}

function sanitizeName(name: string): string {
  const safe = name.trim().replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').slice(0, 80).replace(/[. ]+$/g, '')
  return safe || 'brand-kit'
}

function encodeBase64(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const chunks: string[] = []
  const chunkBytes = 24 * 1024
  for (let offset = 0; offset < bytes.length; offset += chunkBytes) {
    const end = Math.min(offset + chunkBytes, bytes.length)
    let encoded = ''
    for (let index = offset; index < end; index += 3) {
      const first = bytes[index]!
      const hasSecond = index + 1 < end
      const hasThird = index + 2 < end
      const second = hasSecond ? bytes[index + 1]! : 0
      const third = hasThird ? bytes[index + 2]! : 0
      encoded += alphabet[first >> 2]
      encoded += alphabet[((first & 3) << 4) | (second >> 4)]
      encoded += hasSecond ? alphabet[((second & 15) << 2) | (third >> 6)] : '='
      encoded += hasThird ? alphabet[third & 63] : '='
    }
    chunks.push(encoded)
  }
  return chunks.join('')
}

function decodeBase64(value: string): Uint8Array {
  if (value.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new PersistenceError('invalid-bundle', 'The brand kit logo contains malformed data.')
  }
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0
  const bytes = new Uint8Array((value.length / 4) * 3 - padding)
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let outputIndex = 0
  for (let index = 0; index < value.length; index += 4) {
    const first = alphabet.indexOf(value[index]!)
    const second = alphabet.indexOf(value[index + 1]!)
    const third = value[index + 2] === '=' ? 0 : alphabet.indexOf(value[index + 2]!)
    const fourth = value[index + 3] === '=' ? 0 : alphabet.indexOf(value[index + 3]!)
    bytes[outputIndex++] = (first << 2) | (second >> 4)
    if (value[index + 2] !== '=') bytes[outputIndex++] = ((second & 15) << 4) | (third >> 2)
    if (value[index + 3] !== '=') bytes[outputIndex++] = ((third & 3) << 6) | fourth
  }
  return bytes
}
