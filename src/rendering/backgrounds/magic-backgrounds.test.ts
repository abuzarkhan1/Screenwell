import { describe, expect, it } from 'vitest'
import { createEmptyProject, ProjectSchema } from '../../schemas/project'
import { generateMagicBackgrounds, magicBackgroundPreview } from './magic-backgrounds'

describe('local screenshot-matched background suggestions', () => {
  it('generates deterministic editable backgrounds from a screenshot palette', () => {
    const palette = ['#fa090c', '#0407f4', '#f5b849']
    const variants = generateMagicBackgrounds(palette)

    expect(variants.map(({ id, name }) => [id, name])).toEqual([
      ['aurora', 'Aurora'],
      ['color-wash', 'Color wash'],
      ['night-studio', 'Night studio'],
      ['soft-paper', 'Soft paper'],
    ])
    expect(generateMagicBackgrounds(palette)).toEqual(variants)
    for (const variant of variants) {
      const project = createEmptyProject()
      expect(ProjectSchema.safeParse({
        ...project,
        canvas: { ...project.canvas, background: variant.background },
      }).success).toBe(true)
      expect(magicBackgroundPreview(variant.background)).not.toBe('transparent')
    }
  })

  it('creates useful variants from one dominant color and ignores invalid palette entries', () => {
    const variants = generateMagicBackgrounds(['#369', 'nope'])
    expect(variants).toHaveLength(4)
    expect(new Set(variants.map(({ background }) => JSON.stringify(background))).size).toBe(4)
    expect(generateMagicBackgrounds(['invalid', 'transparent'])).toEqual([])
  })

  it('returns independent background values so edits do not mutate the generator result', () => {
    const variants = generateMagicBackgrounds(['#123456', '#abcdef'])
    const snapshot = generateMagicBackgrounds(['#123456', '#abcdef'])
    const radial = variants[0]?.background
    if (radial?.type === 'radial') radial.stops[0]!.color = '#000000'
    expect(generateMagicBackgrounds(['#123456', '#abcdef'])).toEqual(snapshot)
  })
})
