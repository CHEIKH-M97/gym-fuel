// Minimal ZIP reader. It reads only the parts it needs, so a 140 MB file doesn't fill the phone's memory.

export interface ZipEntry {
  /** File name without folders. */
  name: string
  size: number
  read: () => Promise<ArrayBuffer>
}

/** Lists the files in a ZIP. Throws if it isn't one. */
export async function readZip(file: Blob): Promise<ZipEntry[]> {
  // The index's position is in a record at the very end, possibly followed by a comment of up to 64 KB.
  const tail = new DataView(await file.slice(Math.max(0, file.size - 65_557)).arrayBuffer())
  let end = tail.byteLength - 22
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw new Error('Not a ZIP file.')
  const indexSize = tail.getUint32(end + 12, true)
  const indexStart = tail.getUint32(end + 16, true)
  const index = new DataView(await file.slice(indexStart, indexStart + indexSize).arrayBuffer())

  const entries: ZipEntry[] = []
  for (let p = 0; p + 46 <= index.byteLength && index.getUint32(p, true) === 0x02014b50; ) {
    const method = index.getUint16(p + 10, true)
    const packedSize = index.getUint32(p + 20, true)
    const size = index.getUint32(p + 24, true)
    const nameLength = index.getUint16(p + 28, true)
    const extraLength = index.getUint16(p + 30, true) + index.getUint16(p + 32, true)
    const offset = index.getUint32(p + 42, true)
    const path = new TextDecoder().decode(new Uint8Array(index.buffer, index.byteOffset + p + 46, nameLength))
    p += 46 + nameLength + extraLength
    if (path.endsWith('/') || path.startsWith('__MACOSX/')) continue
    entries.push({
      name: path.slice(path.lastIndexOf('/') + 1),
      size,
      read: async () => {
        const header = new DataView(await file.slice(offset, offset + 30).arrayBuffer())
        const start = offset + 30 + header.getUint16(26, true) + header.getUint16(28, true)
        const packed = file.slice(start, start + packedSize)
        if (method === 0) return packed.arrayBuffer()
        if (method !== 8) throw new Error('Unsupported compression.')
        return new Response(packed.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()
      },
    })
  }
  return entries
}
