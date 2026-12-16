const CAPTURE_DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/i

export interface ExtensionCaptureMessage {
  source: 'screenwell-extension'
  type: 'screenwell-capture'
  dataUrl: string
}

/** Accepts only the capture envelope posted by the Screenwell Capture content script. */
export function isExtensionCaptureMessage(value: unknown): value is ExtensionCaptureMessage {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return record.source === 'screenwell-extension'
    && record.type === 'screenwell-capture'
    && typeof record.dataUrl === 'string'
    && CAPTURE_DATA_URL.test(record.dataUrl)
}

export function captureDataUrlToFile(dataUrl: string, name = 'captured-tab.png'): File {
  const match = CAPTURE_DATA_URL.exec(dataUrl)
  if (!match) throw new Error('The tab capture is not a supported image.')
  const mime = match[1]!.toLowerCase()
  const binary = atob(match[2]!)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  const extension = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png'
  return new File([bytes], name.replace(/\.[a-z0-9]+$/i, `.${extension}`), { type: mime })
}
