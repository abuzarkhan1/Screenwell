export interface StoredZipEntry {
  name: string
  data: Uint8Array
}

export function createStoredZip(entries: readonly StoredZipEntry[]): Blob {
  const encoder = new TextEncoder()
  const localParts: BlobPart[] = []
  const centralParts: Uint8Array[] = []
  const timestamp = new Date()
  const dosTime = ((timestamp.getHours() & 0x1f) << 11) | ((timestamp.getMinutes() & 0x3f) << 5) | (Math.floor(timestamp.getSeconds() / 2) & 0x1f)
  const dosDate = (((timestamp.getFullYear() - 1980) & 0x7f) << 9) | ((timestamp.getMonth() + 1 & 0x0f) << 5) | (timestamp.getDate() & 0x1f)
  let localOffset = 0

  for (const entry of entries) {
    if (!entry.name || entry.name === '.' || entry.name === '..' || /[\\/\0]/.test(entry.name)) {
      throw new RangeError('ZIP entries must use a safe filename without path separators.')
    }
    const name = encoder.encode(entry.name)
    if (name.length > 0xffff || entry.data.byteLength > 0xffffffff || localOffset > 0xffffffff) {
      throw new RangeError('A batch file is too large for the ZIP container.')
    }
    const checksum = crc32(entry.data)
    const localHeader = new Uint8Array(30 + name.length)
    const localView = new DataView(localHeader.buffer)
    localView.setUint32(0, 0x04034b50, true)
    localView.setUint16(4, 20, true)
    localView.setUint16(6, 0x0800, true)
    localView.setUint16(8, 0, true)
    localView.setUint16(10, dosTime, true)
    localView.setUint16(12, dosDate, true)
    localView.setUint32(14, checksum, true)
    localView.setUint32(18, entry.data.byteLength, true)
    localView.setUint32(22, entry.data.byteLength, true)
    localView.setUint16(26, name.length, true)
    localView.setUint16(28, 0, true)
    localHeader.set(name, 30)
    localParts.push(localHeader, entry.data)

    const centralHeader = new Uint8Array(46 + name.length)
    const centralView = new DataView(centralHeader.buffer)
    centralView.setUint32(0, 0x02014b50, true)
    centralView.setUint16(4, 20, true)
    centralView.setUint16(6, 20, true)
    centralView.setUint16(8, 0x0800, true)
    centralView.setUint16(10, 0, true)
    centralView.setUint16(12, dosTime, true)
    centralView.setUint16(14, dosDate, true)
    centralView.setUint32(16, checksum, true)
    centralView.setUint32(20, entry.data.byteLength, true)
    centralView.setUint32(24, entry.data.byteLength, true)
    centralView.setUint16(28, name.length, true)
    centralView.setUint16(30, 0, true)
    centralView.setUint16(32, 0, true)
    centralView.setUint16(34, 0, true)
    centralView.setUint16(36, 0, true)
    centralView.setUint32(38, 0, true)
    centralView.setUint32(42, localOffset, true)
    centralHeader.set(name, 46)
    centralParts.push(centralHeader)
    localOffset += localHeader.byteLength + entry.data.byteLength
  }

  const centralSize = centralParts.reduce((total, part) => total + part.byteLength, 0)
  if (entries.length > 0xffff || centralSize > 0xffffffff || localOffset > 0xffffffff) {
    throw new RangeError('This batch exceeds the supported ZIP archive size.')
  }
  const end = new Uint8Array(22)
  const endView = new DataView(end.buffer)
  endView.setUint32(0, 0x06054b50, true)
  endView.setUint16(4, 0, true)
  endView.setUint16(6, 0, true)
  endView.setUint16(8, entries.length, true)
  endView.setUint16(10, entries.length, true)
  endView.setUint32(12, centralSize, true)
  endView.setUint32(16, localOffset, true)
  endView.setUint16(20, 0, true)
  return new Blob([...localParts, ...centralParts, end], { type: 'application/zip' })
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = (crc >>> 8) ^ CRC32_TABLE[(crc ^ byte) & 0xff]!
  return (crc ^ 0xffffffff) >>> 0
}

const CRC32_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index
  for (let bit = 0; bit < 8; bit += 1) value = (value & 1) ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  return value >>> 0
})
