import { describe, expect, it, vi } from 'vitest'
import {
  MAX_EXPORT_DIMENSION,
  MAX_EXPORT_PIXELS,
  canvasToBlob,
  getEncodedMimeType,
  validateOutputDimensions,
} from './export-utils'

function canvasWithToBlob(encode: HTMLCanvasElement['toBlob']): HTMLCanvasElement {
  return { toBlob: encode } as HTMLCanvasElement
}

describe('static image export utilities', () => {
  it('accepts the exact maximum dimensions and pixel count', () => {
    expect(MAX_EXPORT_DIMENSION).toBe(4000)
    expect(MAX_EXPORT_PIXELS).toBe(16_000_000)
    expect(() => validateOutputDimensions(4000, 4000)).not.toThrow()
  })

  it('rejects non-integer, non-positive, over-side, and over-pixel output sizes', () => {
    expect(() => validateOutputDimensions(0, 100)).toThrow(RangeError)
    expect(() => validateOutputDimensions(10.5, 10)).toThrow(RangeError)
    expect(() => validateOutputDimensions(4001, 1)).toThrow(/4000 pixels per side/)
    expect(() => validateOutputDimensions(4000, 4001)).toThrow(/4000 pixels per side/)
  })

  it('awaits asynchronous canvas encoding and rejects a null result', async () => {
    const blob = new Blob(['image'], { type: 'image/webp' })
    const encode = vi.fn<HTMLCanvasElement['toBlob']>((callback) => {
      queueMicrotask(() => callback(blob))
    })

    await expect(canvasToBlob(canvasWithToBlob(encode), 'image/webp')).resolves.toBe(blob)
    expect(encode).toHaveBeenCalledOnce()

    await expect(canvasToBlob(canvasWithToBlob((callback) => callback(null)), 'image/png'))
      .rejects.toThrow('could not encode')
  })

  it('cancels a pending browser encoding and ignores its eventual callback', async () => {
    let finishEncoding: BlobCallback | undefined
    const encode = vi.fn<HTMLCanvasElement['toBlob']>((callback) => { finishEncoding = callback })
    const controller = new AbortController()
    const pending = canvasToBlob(canvasWithToBlob(encode), 'image/png', undefined, controller.signal)

    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    finishEncoding?.(new Blob(['discarded'], { type: 'image/png' }))
    expect(encode).toHaveBeenCalledOnce()

    const alreadyAborted = new AbortController()
    alreadyAborted.abort()
    const neverStarted = vi.fn<HTMLCanvasElement['toBlob']>()
    await expect(canvasToBlob(canvasWithToBlob(neverStarted), 'image/png', undefined, alreadyAborted.signal))
      .rejects.toMatchObject({ name: 'AbortError' })
    expect(neverStarted).not.toHaveBeenCalled()
  })

  it('rejects synchronous encoder exceptions and missing toBlob support', async () => {
    await expect(canvasToBlob(
      canvasWithToBlob(() => { throw new Error('encode failed') }),
      'image/png',
    )).rejects.toThrow('encode failed')

    await expect(canvasToBlob({} as HTMLCanvasElement, 'image/png'))
      .rejects.toThrow('does not support asynchronous')
  })

  it('detects PNG fallback and normalizes JPEG MIME values', () => {
    expect(getEncodedMimeType('image/png')).toBe('image/png')
    expect(getEncodedMimeType('')).toBe('image/png')
    expect(getEncodedMimeType(' IMAGE/JPG ')).toBe('image/jpeg')
    expect(() => getEncodedMimeType('image/avif')).toThrow(/unsupported MIME type/)
  })
})
