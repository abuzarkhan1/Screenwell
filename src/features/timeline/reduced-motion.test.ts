import { afterEach, describe, expect, it, vi } from 'vitest'
import { prefersReducedMotion } from './reduced-motion'

const originalWindow = globalThis.window

afterEach(() => {
  ;(globalThis as { window?: unknown }).window = originalWindow
  vi.restoreAllMocks()
})

describe('prefersReducedMotion', () => {
  it('returns false without a browser window', () => {
    ;(globalThis as { window?: unknown }).window = undefined
    expect(prefersReducedMotion()).toBe(false)
  })

  it('reads the prefers-reduced-motion media query', () => {
    ;(globalThis as { window?: unknown }).window = {
      matchMedia: (query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)' }),
    }
    expect(prefersReducedMotion()).toBe(true)
  })
})
