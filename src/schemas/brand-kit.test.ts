import { describe, expect, it } from 'vitest'
import { BrandKitSchema, toBrandKitSummary } from './brand-kit'

function validKit() {
  return {
    formatVersion: 1 as const,
    id: 'brand_1',
    name: 'Launch palette',
    createdAt: '2026-12-11T00:00:00.000Z',
    colors: { primary: '#3d70e8', secondary: '#2c58be', background: '#f6f8f6', foreground: '#17252c' },
    fontFamily: 'Inter Variable' as const,
    logoAsset: null,
    logoPlacement: null,
  }
}

describe('BrandKitSchema', () => {
  it('accepts a local color and typography kit without a logo', () => {
    expect(BrandKitSchema.parse(validKit())).toMatchObject({ name: 'Launch palette', logoAsset: null })
  })

  it('accepts a bounded logo asset with independently normalized composition dimensions', () => {
    const kit = {
      ...validKit(),
      logoAsset: {
        id: 'logo_1',
        name: 'brand-mark.png',
        kind: 'logo' as const,
        mime: 'image/png' as const,
        width: 400,
        height: 200,
        blob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
        createdAt: '2026-12-11T00:00:00.000Z',
      },
      logoPlacement: { xRatio: 0.88, yRatio: 0.12, widthRatio: 0.16, heightRatio: 0.08, rotation: 0 },
    }
    expect(BrandKitSchema.parse(kit).logoPlacement).toEqual(kit.logoPlacement)
  })

  it('preserves very small and independently scaled logo proportions', () => {
    const placement = { xRatio: 0.88, yRatio: 0.12, widthRatio: 0.000005, heightRatio: 0.4, rotation: 0 }
    expect(BrandKitSchema.parse({
      ...validKit(),
      logoAsset: {
        id: 'logo_1', name: 'brand-mark.png', kind: 'logo', mime: 'image/png', width: 1, height: 8192,
        blob: new Blob([new Uint8Array([1])], { type: 'image/png' }), createdAt: '2026-12-11T00:00:00.000Z',
      },
      logoPlacement: placement,
    }).logoPlacement).toEqual(placement)
  })

  it('rejects invalid colors, fonts, and unmatched logo metadata', () => {
    expect(() => BrandKitSchema.parse({ ...validKit(), colors: { ...validKit().colors, primary: 'blue' } })).toThrow()
    expect(() => BrandKitSchema.parse({ ...validKit(), fontFamily: 'Comic Sans' })).toThrow()
    expect(() => BrandKitSchema.parse({ ...validKit(), logoPlacement: { xRatio: 0.8, yRatio: 0.1, widthRatio: 0.1, heightRatio: 0.1, rotation: 0 } })).toThrow(/logo must include/)
  })

  it('returns list metadata without exposing the stored logo Blob', () => {
    const kit = BrandKitSchema.parse(validKit())
    const summary = toBrandKitSummary(kit)
    expect(summary).toMatchObject({ id: 'brand_1', name: 'Launch palette', hasLogo: false })
    expect(summary).not.toHaveProperty('logoAsset')
    expect(summary).not.toHaveProperty('logoPlacement')
  })
})
