import { describe, expect, it } from 'vitest'
import { captureDataUrlToFile, isExtensionCaptureMessage } from './extension-capture'

const PNG_DATA_URL = `data:image/png;base64,${btoa(String.fromCharCode(137, 80, 78, 71, 13, 10, 26, 10))}`

describe('extension tab capture messages', () => {
  it('accepts the extension envelope for supported image types', () => {
    const message = { source: 'screenwell-extension', type: 'screenwell-capture', dataUrl: PNG_DATA_URL }
    expect(isExtensionCaptureMessage(message)).toBe(true)
    expect(isExtensionCaptureMessage({ ...message, dataUrl: 'data:image/jpeg;base64,AAAA' })).toBe(true)
  })

  it('rejects other window messages and non-image payloads', () => {
    expect(isExtensionCaptureMessage(null)).toBe(false)
    expect(isExtensionCaptureMessage({ source: 'other', type: 'screenwell-capture', dataUrl: PNG_DATA_URL })).toBe(false)
    expect(isExtensionCaptureMessage({ source: 'screenwell-extension', type: 'screenwell-capture', dataUrl: 'data:text/html;base64,AAAA' })).toBe(false)
    expect(isExtensionCaptureMessage({ source: 'screenwell-extension', type: 'screenwell-capture', dataUrl: 'https://example.com/a.png' })).toBe(false)
  })

  it('converts a capture data URL into a decodable File', async () => {
    const file = captureDataUrlToFile(PNG_DATA_URL)
    expect(file.name).toBe('captured-tab.png')
    expect(file.type).toBe('image/png')
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]))
    expect(captureDataUrlToFile('data:image/webp;base64,AAAA', 'shot.png').name).toBe('shot.webp')
    expect(() => captureDataUrlToFile('data:image/gif;base64,AAAA')).toThrow(/not a supported image/)
  })
})
