import { describe, expect, it } from 'vitest'
import { resolutionLabel } from './export-presets'

describe('export resolution labels', () => {
  it('names an output by its real width instead of a marketing tier', () => {
    expect(resolutionLabel(1200)).toBe('1,200 px')
    expect(resolutionLabel(3600)).toBe('3,600 px')
  })

  it('never labels a 3600 px output as 6K, since 6K is 6144 px wide', () => {
    expect(resolutionLabel(3600)).not.toContain('6K')
  })
})
