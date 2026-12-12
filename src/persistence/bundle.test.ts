import { describe, expect, it, vi } from 'vitest'
import { createEmptyProject, type Project } from '../schemas/project'
import { exportProjectBundle, getProjectBundleFilename, parseProjectBundle } from './bundle'
import { collectReferencedAssetIds, validateEncodedImageMetadata } from './validation'
import {
  MAX_ASSET_BYTES,
  MAX_BUNDLE_FILE_BYTES,
  type ProjectAssetInput,
} from './types'

function makeAsset(id: string, bytes = pngBytes(2, 2)): ProjectAssetInput {
  return {
    id,
    kind: 'screenshot',
    mime: 'image/png',
    width: 2,
    height: 2,
    blob: new Blob([bytes], { type: 'image/png' }),
    createdAt: '2026-12-10T12:00:00.000Z',
  }
}

function makeVideoAsset(id: string, bytes: Uint8Array = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x93])): ProjectAssetInput {
  return {
    id,
    kind: 'video',
    mime: 'video/webm',
    width: 320,
    height: 180,
    blob: new Blob([bytes], { type: 'video/webm' }),
    createdAt: '2026-12-10T12:00:00.000Z',
  }
}

function makeReferencedProject(): Project {
  const project = createEmptyProject()
  project.name = 'Launch 🎛️'
  project.canvas.background = { type: 'image', assetId: 'background-1' }
  project.layers = [{
    id: 'layer-1',
    name: 'Screenshot',
    type: 'image',
    assetId: 'screen-1',
    visible: true,
    locked: false,
    transform: { x: 600, y: 337.5, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
    radius: 0,
    shadow: { blur: 0, offsetX: 0, offsetY: 0, opacity: 0, color: '#000000' },
  }]
  return project
}

describe('project bundle codec', () => {
  it('creates a safe .screenwell download filename', () => {
    expect(getProjectBundleFilename({ name: '  Launch/Preview  ' })).toBe('Launch-Preview.screenwell')
    expect(getProjectBundleFilename({ name: '   ' })).toBe('project.screenwell')
  })

  it('round-trips the project and referenced Blob assets in a bounded UTF-8 bundle', async () => {
    const project = makeReferencedProject()
    const screenBytes = pngBytes(2, 2, new Uint8Array([1, 2, 3, 4]))
    const assets = [makeAsset('screen-1', screenBytes), makeAsset('background-1')]

    const bundle = await exportProjectBundle(project, assets)
    const text = await bundle.text()
    const parsed = await parseProjectBundle(bundle)

    expect(bundle.type).toBe('application/vnd.screenwell.project+json')
    expect(new TextEncoder().encode(text).byteLength).toBe(bundle.size)
    expect(parsed.project).toEqual(project)
    expect(parsed.assets.map(({ id }) => id)).toEqual(['background-1', 'screen-1'])
    expect(Array.from(new Uint8Array(await parsed.assets[1].blob.arrayBuffer()))).toEqual(Array.from(screenBytes))
  })

  it('round-trips WebM clip assets with their project layer reference', async () => {
    const project = createEmptyProject()
    project.timeline = { version: 1, duration: 2, frameRate: 30, tracks: [] }
    project.layers = [{
      id: 'clip-1', name: 'Launch clip', type: 'video', assetId: 'video-asset-1', visible: true, locked: false,
      transform: { x: 600, y: 337.5, scaleX: 0.5, scaleY: 0.5, rotation: 0 },
      width: 320, height: 180, duration: 2,
      shadow: { blur: 20, offsetX: 0, offsetY: 12, opacity: 0.16, color: '#273b45' },
    }]
    const bytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x93, 0x42, 0x86])
    const bundle = await exportProjectBundle(project, [makeVideoAsset('video-asset-1', bytes)])
    const parsed = await parseProjectBundle(bundle)
    expect(parsed.project).toEqual(project)
    expect(parsed.assets[0]?.mime).toBe('video/webm')
    expect(Array.from(new Uint8Array(await parsed.assets[0]!.blob.arrayBuffer()))).toEqual(Array.from(bytes))
    await expect(exportProjectBundle(project, [makeVideoAsset('video-asset-1', new Uint8Array([0, 1, 2, 3]))]))
      .rejects.toMatchObject({ code: 'invalid-asset' })
  })

  it('round-trips text, shape, and canvas effects without introducing media references', async () => {
    const project = createEmptyProject()
    project.effects = { grain: 35, vignette: 20, texture: 'linen', textureIntensity: 54 }
    project.layers = [
      {
        id: 'text-1', name: 'Headline', type: 'text', visible: true, locked: false,
        transform: { x: 600, y: 300, scaleX: 1, scaleY: 1, rotation: -4 },
        text: 'Built to ship', width: 720, height: 130, fontFamily: 'Instrument Serif',
        fontSize: 78, fontWeight: 'bold', lineHeight: 1.2, align: 'center', color: '#17252c',
      },
      {
        id: 'shape-1', name: 'Callout', type: 'shape', visible: true, locked: false,
        transform: { x: 760, y: 440, scaleX: 1, scaleY: 1, rotation: 8 },
        kind: 'arrow', width: 320, height: 110, fill: 'transparent', stroke: '#4e74d8',
        strokeWidth: 6, opacity: 0.85, cornerRadius: 0,
      },
    ]
    const bundle = await exportProjectBundle(project, [])
    const parsed = await parseProjectBundle(bundle)
    expect(parsed.project).toEqual(project)
    expect(parsed.assets).toEqual([])
  })

  it('rejects invalid projects and linked assets that are missing', async () => {
    const project = makeReferencedProject()

    await expect(exportProjectBundle({ ...project, schemaVersion: 2 }, []))
      .rejects.toMatchObject({ code: 'invalid-project' })
    await expect(exportProjectBundle(project, [makeAsset('screen-1')]))
      .rejects.toThrow('background-1')
  })

  it('validates schema version and references while parsing an imported bundle', async () => {
    const project = makeReferencedProject()
    const projectWithOneReference = {
      ...project,
      canvas: { ...project.canvas, background: { type: 'solid' as const, color: '#ffffff' } },
    }
    const validBundle = await exportProjectBundle(projectWithOneReference, [makeAsset('screen-1')])
    const envelope = JSON.parse(await validBundle.text())
    envelope.project.canvas.background = { type: 'image', assetId: 'background-1' }

    await expect(parseProjectBundle(JSON.stringify(envelope))).rejects.toThrow('background-1')
    await expect(parseProjectBundle(JSON.stringify({
      ...envelope,
      project: { ...envelope.project, schemaVersion: 2 },
    }))).rejects.toMatchObject({ code: 'invalid-project' })
  })

  it('checks JPEG and WebP encoded dimensions as well as PNG', () => {
    expect(() => validateEncodedImageMetadata('jpeg-1', 'image/jpeg', 2, 3, jpegBytes(2, 3))).not.toThrow()
    expect(() => validateEncodedImageMetadata('webp-1', 'image/webp', 2, 3, webpBytes(2, 3))).not.toThrow()
  })

  it('reads GIF, APNG and BMP dimensions from their headers', () => {
    const gif = new Uint8Array([...'GIF89a'].map((character) => character.charCodeAt(0)))
    const gifBytes = new Uint8Array(13)
    gifBytes.set(gif, 0)
    gifBytes[6] = 0x40
    gifBytes[7] = 0x01
    gifBytes[8] = 0xf0
    gifBytes[9] = 0x00
    expect(() => validateEncodedImageMetadata('gif-1', 'image/gif', 320, 240, gifBytes)).not.toThrow()
    expect(() => validateEncodedImageMetadata('gif-1', 'image/gif', 321, 240, gifBytes)).toThrow('321')

    const bmp = new Uint8Array(30)
    bmp[0] = 0x42
    bmp[1] = 0x4d
    bmp[18] = 0x80
    bmp[22] = 0x40
    expect(() => validateEncodedImageMetadata('bmp-1', 'image/bmp', 128, 64, bmp)).not.toThrow()

    const apng = new Uint8Array(24)
    apng.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
    apng[11] = 13
    apng.set([...'IHDR'].map((character) => character.charCodeAt(0)), 12)
    apng[19] = 4
    apng[23] = 6
    expect(() => validateEncodedImageMetadata('apng-1', 'image/apng', 4, 6, apng)).not.toThrow()
  })

  it('reads AVIF dimensions from the ispe box and rejects other brands', () => {
    const build = (brands: string[]) => {
      const brandBytes = new TextEncoder().encode(brands.join(''))
      const ftypSize = 8 + brandBytes.length + 4
      const ispe = 20
      const ipco = 8 + ispe
      const iprp = 8 + ipco
      const meta = 12 + iprp
      const total = ftypSize + meta
      const bytes = new Uint8Array(total)
      const view = new DataView(bytes.buffer)
      const ascii = (offset: number, text: string) => {
        bytes.set(new TextEncoder().encode(text), offset)
      }
      view.setUint32(0, ftypSize)
      ascii(4, 'ftyp')
      ascii(8, brands[0]!)
      view.setUint32(ftypSize, meta)
      ascii(ftypSize + 4, 'meta')
      const iprpAt = ftypSize + 12
      view.setUint32(iprpAt, iprp)
      ascii(iprpAt + 4, 'iprp')
      const ipcoAt = iprpAt + 8
      view.setUint32(ipcoAt, ipco)
      ascii(ipcoAt + 4, 'ipco')
      const ispeAt = ipcoAt + 8
      view.setUint32(ispeAt, ispe)
      ascii(ispeAt + 4, 'ispe')
      view.setUint32(ispeAt + 12, 64)
      view.setUint32(ispeAt + 16, 48)
      return bytes
    }

    const avif = build(['avif', 'mif1'])
    expect(() => validateEncodedImageMetadata('avif-1', 'image/avif', 64, 48, avif)).not.toThrow()
    expect(() => validateEncodedImageMetadata('avif-1', 'image/avif', 65, 48, avif)).toThrow('65')

    const generic = build(['mif1', 'heic'])
    expect(() => validateEncodedImageMetadata('avif-2', 'image/avif', 64, 48, generic))
      .toThrow('do not match the declared image/avif')
  })

  it('rejects declared image dimensions that disagree with the encoded image header', async () => {
    const project = makeReferencedProject()
    project.canvas.background = { type: 'solid', color: '#ffffff' }
    const asset = makeAsset('screen-1')
    asset.width = 3

    await expect(exportProjectBundle(project, [asset])).rejects.toThrow('image header is 2×2px')
  })

  it('rejects malformed manifests and base64 instead of returning partial data', async () => {
    await expect(parseProjectBundle('{')).rejects.toMatchObject({ code: 'invalid-bundle' })

    const envelope = {
      format: 'screenwell',
      formatVersion: 1,
      project: createEmptyProject(),
      assets: [{
        id: 'asset-1', kind: 'screenshot', mime: 'image/png', width: 2, height: 2,
        createdAt: '2026-12-10T12:00:00.000Z', data: '====',
      }],
    }
    await expect(parseProjectBundle(JSON.stringify(envelope))).rejects.toMatchObject({ code: 'invalid-bundle' })
  })

  it('keeps backward compatibility when importing legacy .launchstudio bundles', async () => {
    const project = makeReferencedProject()
    project.canvas.background = { type: 'solid', color: '#ffffff' }
    const bundle = await exportProjectBundle(project, [makeAsset('screen-1')])
    const legacyEnvelope = { ...(JSON.parse(await bundle.text()) as Record<string, unknown>), format: 'launchstudio' }
    const parsed = await parseProjectBundle(JSON.stringify(legacyEnvelope))
    expect(parsed.project).toEqual(project)
    expect(parsed.assets).toHaveLength(1)
  })

  it('enforces declared asset byte limits before reading or allocating the payload', async () => {
    const oversizedAsset = makeAsset('asset-1')
    oversizedAsset.blob = new ReportedSizeBlob(MAX_ASSET_BYTES + 1)
    await expect(exportProjectBundle({
      ...createEmptyProject(),
      canvas: { ...createEmptyProject().canvas, background: { type: 'image', assetId: 'asset-1' } },
    }, [oversizedAsset])).rejects.toMatchObject({ code: 'invalid-asset' })

    const text = vi.fn(async () => '')
    const oversizedBundle = new ReportedSizeBlob(MAX_BUNDLE_FILE_BYTES + 1, text)
    await expect(parseProjectBundle(oversizedBundle)).rejects.toMatchObject({ code: 'bundle-too-large' })
    expect(text).not.toHaveBeenCalled()
  })

  it('finds image, background, and future device-screen asset references defensively', () => {
    expect(collectReferencedAssetIds({
      canvas: { background: { type: 'image', assetId: 'background-1' } },
      layers: [
        { type: 'image', assetId: 'image-1' },
        { type: 'device', screen: { assetId: 'device-screen-1' } },
      ],
    })).toEqual(new Set(['background-1', 'image-1', 'device-screen-1']))
  })
})

function jpegBytes(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(21)
  bytes.set([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8], 0)
  bytes[7] = (height >>> 8) & 0xff
  bytes[8] = height & 0xff
  bytes[9] = (width >>> 8) & 0xff
  bytes[10] = width & 0xff
  bytes[11] = 3
  return bytes
}

function webpBytes(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(30)
  bytes.set([0x52, 0x49, 0x46, 0x46], 0)
  bytes[4] = 22
  bytes.set([0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58], 8)
  bytes[16] = 10
  const widthMinusOne = width - 1
  const heightMinusOne = height - 1
  bytes[24] = widthMinusOne & 0xff
  bytes[25] = (widthMinusOne >>> 8) & 0xff
  bytes[26] = (widthMinusOne >>> 16) & 0xff
  bytes[27] = heightMinusOne & 0xff
  bytes[28] = (heightMinusOne >>> 8) & 0xff
  bytes[29] = (heightMinusOne >>> 16) & 0xff
  return bytes
}

function pngBytes(width: number, height: number, suffix = new Uint8Array()): Uint8Array {
  const bytes = new Uint8Array(24 + suffix.length)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  bytes.set([0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 8)
  bytes[16] = (width >>> 24) & 0xff
  bytes[17] = (width >>> 16) & 0xff
  bytes[18] = (width >>> 8) & 0xff
  bytes[19] = width & 0xff
  bytes[20] = (height >>> 24) & 0xff
  bytes[21] = (height >>> 16) & 0xff
  bytes[22] = (height >>> 8) & 0xff
  bytes[23] = height & 0xff
  bytes.set(suffix, 24)
  return bytes
}

class ReportedSizeBlob extends Blob {
  private readonly reportedSize: number
  private readonly textReader?: () => Promise<string>

  constructor(reportedSize: number, textReader?: () => Promise<string>) {
    super([], { type: 'image/png' })
    this.reportedSize = reportedSize
    this.textReader = textReader
  }

  override get size(): number {
    return this.reportedSize
  }

  override async text(): Promise<string> {
    return this.textReader ? this.textReader() : super.text()
  }
}
