import fs from 'node:fs'
import zlib from 'node:zlib'

const ZSTD_MAGIC = 0xFD2FB528

/**
 * Structurally scan concatenated, independently decodable Zstandard frames.
 * Mirrors the installed DSH persistence container without importing DSH internals.
 * A trailing incomplete frame is left for the next poll and never partially decoded.
 */
export function scanZstdFrames(buffer) {
  const frames = []
  let offset = 0
  while (offset < buffer.length) {
    const start = offset
    if (buffer.length - offset < 4) break
    if (buffer.readUInt32LE(offset) !== ZSTD_MAGIC) {
      throw new Error(`Zstandard 帧起始标识无效 @ ${offset}`)
    }
    offset += 4
    if (offset >= buffer.length) break
    const descriptor = buffer.readUInt8(offset)
    offset += 1
    if ((descriptor & 0x18) !== 0) throw new Error(`Zstandard 保留帧头位 @ ${offset - 1}`)

    const contentSizeFlag = descriptor >>> 6
    const singleSegment = (descriptor & 0x20) !== 0
    const checksum = (descriptor & 0x04) !== 0
    const dictionaryFlag = descriptor & 0x03
    const dictionaryBytes = dictionaryFlag === 3 ? 4 : dictionaryFlag
    const contentSizeBytes = contentSizeFlag === 0
      ? (singleSegment ? 1 : 0)
      : 1 << contentSizeFlag
    const remainingHeaderBytes = (singleSegment ? 0 : 1) + dictionaryBytes + contentSizeBytes
    if (buffer.length - offset < remainingHeaderBytes) break
    offset += remainingHeaderBytes

    let complete = false
    while (offset <= buffer.length) {
      if (buffer.length - offset < 3) break
      const blockHeader = buffer.readUIntLE(offset, 3)
      offset += 3
      const lastBlock = (blockHeader & 1) !== 0
      const blockType = (blockHeader >>> 1) & 0x03
      const blockSize = blockHeader >>> 3
      if (blockType === 0x03) throw new Error(`Zstandard 保留块类型 @ ${offset - 3}`)
      const payloadBytes = blockType === 0x01 ? 1 : blockSize
      if (buffer.length - offset < payloadBytes) break
      offset += payloadBytes
      if (lastBlock) {
        complete = true
        break
      }
    }
    if (!complete) {
      offset = start
      break
    }
    if (checksum) {
      if (buffer.length - offset < 4) {
        offset = start
        break
      }
      offset += 4
    }
    frames.push({ start, end: offset })
  }
  return { frames, consumed: offset, torn: offset < buffer.length }
}

export function decodeZstdFrame(buffer) {
  return zlib.zstdDecompressSync(buffer).toString('utf8')
}

export function readRange(filePath, start, length) {
  if (length <= 0) return Buffer.alloc(0)
  const fd = fs.openSync(filePath, 'r')
  try {
    const buffer = Buffer.allocUnsafe(length)
    let read = 0
    while (read < length) {
      const n = fs.readSync(fd, buffer, read, length - read, start + read)
      if (n <= 0) break
      read += n
    }
    return read === length ? buffer : buffer.subarray(0, read)
  } finally {
    fs.closeSync(fd)
  }
}

/**
 * Split completed newline-terminated JSONL only. A final partial line is not consumed.
 */
export function splitCompleteLines(text) {
  const end = text.lastIndexOf('\n')
  if (end < 0) return { lines: [], consumedChars: 0 }
  const body = text.slice(0, end)
  return {
    lines: body.length === 0 ? [] : body.split('\n').filter((line) => line.length > 0),
    consumedChars: end + 1,
  }
}

/** DSH's active generations use session.vN.jsonl[.zstd]; choose one active file per session dir. */
export function discoverSessionFiles(root) {
  const chosen = new Map()
  if (!fs.existsSync(root)) return []
  const stack = [root]
  while (stack.length > 0) {
    const dir = stack.pop()
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      const full = `${dir}/${entry.name}`
      if (entry.isDirectory()) {
        stack.push(full)
        continue
      }
      if (!entry.isFile()) continue
      const match = /^session\.v(\d+)\.jsonl(\.zstd)?$/.exec(entry.name)
      if (!match) continue
      // This monitor is written for the installed DSH v4 event schema. Do not
      // guess at a future format; leave unsupported generations untouched.
      if (Number(match[1]) !== 4) continue
      let stat
      try {
        stat = fs.statSync(full)
      } catch {
        continue
      }
      const version = Number(match[1])
      const dirKey = dir
      const existing = chosen.get(dirKey)
      const candidate = {
        path: full,
        dir,
        sessionId: dir.split(/[\\/]/).filter(Boolean).at(-1),
        version,
        compressed: Boolean(match[2]),
        size: stat.size,
        mtimeMs: stat.mtimeMs,
        birthtimeMs: stat.birthtimeMs,
        ino: String(stat.ino ?? ''),
      }
      if (!existing
          || candidate.version > existing.version
          || (candidate.version === existing.version && candidate.compressed && !existing.compressed)
          || (candidate.version === existing.version && candidate.compressed === existing.compressed
              && candidate.mtimeMs > existing.mtimeMs)) {
        chosen.set(dirKey, candidate)
      }
    }
  }
  return [...chosen.values()].sort((a, b) => a.path.localeCompare(b.path))
}
