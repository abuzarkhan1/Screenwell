import { describe, expect, it } from 'vitest'
import { BrandKitSchema, type BrandKit } from '../schemas/brand-kit'
import { TEXT_FONT_FAMILIES } from '../schemas/project'
import { exportBrandKitBundle, getBrandKitFilename, parseBrandKitBundle } from './brand-kit-bundle'
import { PersistenceError } from './types'

function makeKit(logo: boolean): BrandKit {
  return BrandKitSchema.parse({
    formatVersion: 1,
    id: 'brand_1',
    name: 'Acme',
    createdAt: '2026-01-01T00:00:00.000Z',
    colors: { primary: '#112233', secondary: '#445566', background: '#ffffff', foreground: '#000000' },
    fontFamily: TEXT_FONT_FAMILIES[0],
    logoAsset: logo
      ? {
          id: 'logo_1',
          name: 'Acme mark',
          kind: 'logo',
          mime: 'image/png',
          width: 64,
          height: 32,
          createdAt: '2026-01-01T00:00:00.000Z',
          blob: new Blob([new Uint8Array([1, 2, 3, 4, 250, 249, 248])], { type: 'image/png' }),
        }
      : null,
    logoPlacement: logo
      ? { xRatio: 0.9, yRatio: 0.1, widthRatio: 0.12, heightRatio: 0.06, rotation: 0 }
      : null,
  })
}

describe('brand kit bundles', () => {
  it('round-trips a brand kit with its logo bytes', async () => {
    const kit = makeKit(true)
    const blob = await exportBrandKitBundle(kit)
    const parsed = await parseBrandKitBundle(blob)
    expect(parsed.name).toBe('Acme')
    expect(parsed.logoPlacement).toEqual(kit.logoPlacement)
    expect(parsed.logoAsset?.id).toBe('logo_1')
    expect(new Uint8Array(await parsed.logoAsset!.blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3, 4, 250, 249, 248]))
  })

  it('round-trips a brand kit without a logo', async () => {
    const parsed = await parseBrandKitBundle(await exportBrandKitBundle(makeKit(false)))
    expect(parsed.logoAsset).toBeNull()
    expect(parsed.colors.primary).toBe('#112233')
  })

  it('rejects unsupported envelopes, bad logo data and invalid fields', async () => {
    await expect(parseBrandKitBundle('not json')).rejects.toMatchObject({ code: 'invalid-bundle' })
    await expect(parseBrandKitBundle(JSON.stringify({ format: 'other', formatVersion: 1, brandKit: {} }))).rejects.toBeInstanceOf(PersistenceError)
    const text = await (await exportBrandKitBundle(makeKit(true))).text()
    const tampered = JSON.parse(text) as { brandKit: { logoAsset: { data: string } } }
    tampered.brandKit.logoAsset.data = '***'
    await expect(parseBrandKitBundle(JSON.stringify(tampered))).rejects.toMatchObject({ code: 'invalid-bundle' })
    const invalid = JSON.parse(text) as { brandKit: { colors: { primary: string } } }
    invalid.brandKit.colors.primary = 'blue'
    await expect(parseBrandKitBundle(JSON.stringify(invalid))).rejects.toMatchObject({ code: 'invalid-project' })
    expect(getBrandKitFilename({ name: 'Acme Kit/1' })).toBe('Acme Kit-1.screenwell-brandkit.json')
  })
})
