import { describe, expect, it } from 'vitest'
import { createStoredZip } from './stored-zip'

const viewOf = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

function parseStoredEntries(bytes: Uint8Array): Array<{ name: string; data: Uint8Array; checksum: number }> {
  const decoder = new TextDecoder()
  const view = viewOf(bytes)
  const entries: Array<{ name: string; data: Uint8Array; checksum: number }> = []
  let offset = 0

  while (view.getUint32(offset, true) === 0x04034b50) {
    expect(view.getUint16(offset + 6, true)).toBe(0x0800)
    expect(view.getUint16(offset + 8, true)).toBe(0)
    const checksum = view.getUint32(offset + 14, true)
    const compressedSize = view.getUint32(offset + 18, true)
    const uncompressedSize = view.getUint32(offset + 22, true)
    const nameLength = view.getUint16(offset + 26, true)
    const extraLength = view.getUint16(offset + 28, true)
    expect(compressedSize).toBe(uncompressedSize)

    const nameStart = offset + 30
    const dataStart = nameStart + nameLength + extraLength
    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameLength))
    const data = bytes.slice(dataStart, dataStart + compressedSize)
    entries.push({ name, data, checksum })
    offset = dataStart + compressedSize
  }

  return entries
}

describe('stored ZIP archive', () => {
  it('writes readable entries with UTF-8 names, valid CRCs, and a central directory', async () => {
    const firstData = new TextEncoder().encode('123456789')
    const secondData = new Uint8Array([0, 1, 2, 255])
    const blob = createStoredZip([
      { name: '01-product-screen.png', data: firstData },
      { name: '02-产品-画面.webp', data: secondData },
    ])
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const view = viewOf(bytes)
    const entries = parseStoredEntries(bytes)

    expect(blob.type).toBe('application/zip')
    expect(entries.map(({ name }) => name)).toEqual(['01-product-screen.png', '02-产品-画面.webp'])
    expect(entries[0]?.data).toEqual(firstData)
    expect(entries[0]?.checksum).toBe(0xcbf43926)
    expect(entries[1]?.data).toEqual(secondData)
    expect(view.getUint32(bytes.byteLength - 22, true)).toBe(0x06054b50)
    expect(view.getUint16(bytes.byteLength - 14, true)).toBe(2)

    const centralOffset = view.getUint32(bytes.byteLength - 6, true)
    expect(view.getUint32(centralOffset, true)).toBe(0x02014b50)
    expect(view.getUint16(centralOffset + 8, true)).toBe(0x0800)
    expect(view.getUint32(centralOffset + 42, true)).toBe(0)
  })

  it('creates a valid empty archive and rejects unsafe entry paths', async () => {
    const empty = new Uint8Array(await createStoredZip([]).arrayBuffer())
    expect(viewOf(empty).getUint32(empty.byteLength - 22, true)).toBe(0x06054b50)
    expect(viewOf(empty).getUint16(empty.byteLength - 14, true)).toBe(0)
    expect(() => createStoredZip([{ name: '../outside.png', data: new Uint8Array() }])).toThrow(/safe filename/)
    expect(() => createStoredZip([{ name: '', data: new Uint8Array() }])).toThrow(/safe filename/)
  })
})
