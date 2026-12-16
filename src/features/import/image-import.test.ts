import { describe, expect, it } from 'vitest'
import { getImageFileError, getVideoFileError, MAX_IMAGE_BYTES } from './image-import'

function imageFile(name: string, type: string, size = 12): File {
  return new File([new Uint8Array(size)], name, { type })
}

describe('getVideoFileError', () => {
  it('accepts MP4 and WebM and rejects unrelated codecs and files over the local limit', () => {
    expect(getVideoFileError(imageFile('clip.mp4', 'video/mp4'))).toBeNull()
    expect(getVideoFileError(imageFile('clip.webm', 'video/webm'))).toBeNull()
    expect(getVideoFileError(imageFile('clip.mov', 'video/quicktime'))).toBeNull()
    expect(getVideoFileError(imageFile('clip.m4v', 'video/x-m4v'))).toBeNull()
    expect(getVideoFileError(imageFile('clip.avi', 'video/x-msvideo'))).toContain('MP4, WebM, MOV, or M4V')
    expect(getVideoFileError(imageFile('large.webm', 'video/webm', MAX_IMAGE_BYTES + 1))).toContain('25 MB')
    expect(getVideoFileError(imageFile('empty.webm', 'video/webm', 0))).toContain('empty')
  })
})

describe('getImageFileError', () => {
  it('accepts the supported raster formats', () => {
    expect(getImageFileError(imageFile('screen.png', 'image/png'))).toBeNull()
    expect(getImageFileError(imageFile('screen.jpg', 'image/jpeg'))).toBeNull()
    expect(getImageFileError(imageFile('screen.webp', 'image/webp'))).toBeNull()
  })

  it('rejects SVG and unknown formats', () => {
    expect(getImageFileError(imageFile('art.svg', 'image/svg+xml'))).toContain('SVG')
    expect(getImageFileError(imageFile('file.bin', 'application/octet-stream'))).toContain('PNG, APNG, GIF, JPEG, WebP, BMP, or AVIF')
  })

  it('rejects empty and oversized files before decoding', () => {
    expect(getImageFileError(imageFile('empty.png', 'image/png', 0))).toContain('empty')
    expect(getImageFileError(imageFile('large.png', 'image/png', MAX_IMAGE_BYTES + 1))).toContain('25 MB')
  })
})
