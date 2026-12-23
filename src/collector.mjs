import fs from 'node:fs'
import {
  decodeZstdFrame,
  discoverSessionFiles,
  readRange,
  scanZstdFrames,
  splitCompleteLines,
} from './log-reader.mjs'
import { SessionIngestor } from './ingest.mjs'
import { safeError, sha256 } from './util.mjs'

/**
 * Incrementally tails immutable DSH session generations.
 * All writes are derived metrics; source logs are opened read-only.
 */
export class LogCollector {
  constructor(db, config, options = {}) {
    this.db = db
    this.config = config
    this.ingestor = new SessionIngestor(db, config)
    this.discover = options.discover ?? discoverSessionFiles
    this.now = options.now ?? Date.now
    this.yield = options.yield ?? (() => new Promise((resolve) => setImmediate(resolve)))
    this.timer = null
    this.scanning = false
    this.pending = Promise.resolve()
    this.decodeFailures = new Map()
    this.state = {
      startedAt: this.now(),
      lastScanAt: null,
      lastScanEnd: null,
      durationMs: null,
      scanCount: 0,
      filesSeen: 0,
      framesThisScan: 0,
      recordsThisScan: 0,
      insertedThisScan: 0,
      framesTotal: 0,
      recordsTotal: 0,
      eventsInsertedTotal: 0,
      malformedLinesTotal: 0,
      parseErrorsTotal: 0,
      errors: [],
      lastError: null,
      files: [],
      scanning: false,
    }
    this.updateCursor = db.prepare(`
      INSERT INTO cursors(path, session_id, offset, size, mtime_ms, identity, tail_hash, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(path) DO UPDATE SET
        session_id=excluded.session_id, offset=excluded.offset, size=excluded.size,
        mtime_ms=excluded.mtime_ms, identity=excluded.identity,
        tail_hash=excluded.tail_hash, updated_at=excluded.updated_at`)
    this.getCursor = db.prepare('SELECT * FROM cursors WHERE path=?')
  }

  start() {
    if (this.timer) return
    this.timer = setInterval(() => { void this.scanOnce() }, this.config.scanIntervalMs)
    this.pending = this.scanOnce()
  }

  async stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    await this.pending.catch(() => {})
  }

  scanOnce() {
    if (this.scanning) return this.pending
    this.scanning = true
    this.pending = this.runScan().finally(() => {
      this.scanning = false
      this.state.scanning = false
    })
    return this.pending
  }

  async runScan() {
    const startedAt = this.now()
    const scan = {
      frames: 0, records: 0, inserted: 0, malformed: 0, parseErrors: 0, errors: [],
    }
    this.state.scanning = true
    this.state.lastScanAt = startedAt
    try {
      const files = this.discover(this.config.sessionsDir)
      this.state.filesSeen = files.length
      for (const file of files) {
        await this.scanFile(file, scan)
      }
      this.state.lastError = null
    } catch (error) {
      const message = safeError(error)
      this.state.lastError = message
      this.noteError('scan', message)
      scan.errors.push(message)
    } finally {
      const end = this.now()
      this.state.lastScanEnd = end
      this.state.durationMs = end - startedAt
      this.state.scanCount += 1
      this.state.framesThisScan = scan.frames
      this.state.recordsThisScan = scan.records
      this.state.insertedThisScan = scan.inserted
      this.state.framesTotal += scan.frames
      this.state.recordsTotal += scan.records
      this.state.eventsInsertedTotal += scan.inserted
      this.state.malformedLinesTotal += scan.malformed
      this.state.parseErrorsTotal += scan.parseErrors
    }
  }

  noteError(source, message) {
    const entry = this.state.errors[0]
    if (entry && entry.source === source && entry.message === message && this.now() - entry.time < 60_000) {
      entry.count += 1
      entry.time = this.now()
      return
    }
    this.state.errors.unshift({ source, message, time: this.now(), count: 1 })
    if (this.state.errors.length > 20) this.state.errors.length = 20
  }

  async scanFile(file, scan) {
    let stat
    try {
      stat = fs.statSync(file.path)
    } catch (error) {
      this.noteError(file.path, safeError(error))
      return
    }
    if (!stat.isFile()) return
    this.state.files = [...this.state.files.filter((x) => x.path !== file.path), {
      path: file.path,
      sessionId: file.sessionId,
      size: stat.size,
      mtimeMs: stat.mtimeMs,
      compressed: file.compressed,
    }].slice(-80)
    const sessionId = file.sessionId
    const identity = `${stat.ino ?? ''}:${stat.birthtimeMs ?? ''}`
    let cursor = this.getCursor.get(file.path)
    let start = 0
    let reset = !cursor

    if (cursor) {
      if (cursor.session_id !== sessionId || cursor.identity !== identity || stat.size < cursor.offset) {
        reset = true
      } else if (stat.size === cursor.offset) {
        // Same bytes: skip. Same size with a new mtime means a repair/rewrite happened.
        if (Math.abs(cursor.mtime_ms - stat.mtimeMs) < 1) return
        reset = true
      } else {
        const tailLength = Math.min(64, cursor.offset)
        const tail = tailLength > 0 ? readRange(file.path, cursor.offset - tailLength, tailLength) : Buffer.alloc(0)
        if (sha256(tail) !== cursor.tail_hash) reset = true
        else start = cursor.offset
      }
    }

    if (reset) {
      this.ingestor.clearSession(sessionId)
      for (const key of this.decodeFailures.keys()) {
        if (key.startsWith(`${file.path}@`)) this.decodeFailures.delete(key)
      }
      cursor = null
      start = 0
    }
    if (stat.size <= start) return

    const buffer = readRange(file.path, start, stat.size - start)
    if (buffer.length === 0) return
    if (!file.compressed && file.path.endsWith('.jsonl')) {
      await this.scanPlain(file, buffer, start, stat, scan)
    } else {
      await this.scanCompressed(file, buffer, start, stat, scan)
    }
  }

  async scanPlain(file, buffer, start, stat, scan) {
    const text = buffer.toString('utf8')
    const { lines, consumedChars } = splitCompleteLines(text)
    if (lines.length === 0) return
    // DSH logs are UTF-8; for normal ASCII-compatible JSON the byte boundary is last newline.
    const consumedBytes = buffer.lastIndexOf(0x0A) + 1
    if (consumedBytes <= 0) return
    let inserted = 0
    this.db.exec('BEGIN IMMEDIATE')
    try {
      scan.frames += 1
      for (const line of lines) {
        scan.records += 1
        let r
        try { r = JSON.parse(line) } catch {
          scan.parseErrors += 1
          continue
        }
        if (this.ingestor.ingestRecord(file.sessionId, r, file.path, scan)) inserted += 1
      }
      this.updateCursor.run(
        file.path, file.sessionId, start + consumedBytes, stat.size, stat.mtimeMs, `${stat.ino}:${stat.birthtimeMs}`,
        sha256(readRange(file.path, Math.max(0, start + consumedBytes - 64), Math.min(64, start + consumedBytes))),
        this.now(),
      )
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      this.noteError(file.path, safeError(error))
      return
    }
    scan.inserted += inserted
    if (consumedChars < text.length) scan.malformed += 0
  }

  async scanCompressed(file, buffer, start, stat, scan) {
    let framing
    try {
      framing = scanZstdFrames(buffer)
    } catch (error) {
      const message = safeError(error)
      scan.errors.push(message)
      this.noteError(file.path, message)
      return
    }
    if (framing.frames.length === 0) return

    let open = false
    let batchFrames = 0
    let lastGoodOffset = start
    let fileInserted = 0
    try {
      this.db.exec('BEGIN IMMEDIATE')
      open = true
      for (const frame of framing.frames) {
        const failKey = `${file.path}@${start + frame.start}`
        let text
        try {
          text = decodeZstdFrame(buffer.subarray(frame.start, frame.end))
        } catch (error) {
          const message = safeError(error)
          scan.errors.push(message)
          // A frame being appended can look structurally complete for a few
          // milliseconds while its checksum/payload is not fully flushed.
          // Retry silently once; report only when it persists beyond 2.5 s.
          const pending = this.decodeFailures.get(failKey)
          if (!pending) {
            this.decodeFailures.set(failKey, { since: this.now(), attempts: 1 })
          } else {
            pending.attempts += 1
            if (this.now() - pending.since >= 2500) {
              this.noteError(file.path, `解压失败 @ ${start + frame.start}（连续 ${pending.attempts} 次）: ${message}`)
            }
          }
          break
        }
        this.decodeFailures.delete(failKey)
        scan.frames += 1
        for (const line of text.split('\n')) {
          if (!line) continue
          scan.records += 1
          let r
          try {
            r = JSON.parse(line)
          } catch {
            scan.parseErrors += 1
            continue
          }
          if (this.ingestor.ingestRecord(file.sessionId, r, file.path, scan)) {
            scan.inserted += 1
            fileInserted += 1
          }
        }
        lastGoodOffset = start + frame.end
        batchFrames += 1
        if (batchFrames >= 200) {
          this.commitCursor(file, stat, lastGoodOffset)
          this.db.exec('COMMIT')
          this.db.exec('BEGIN IMMEDIATE')
          batchFrames = 0
          await this.yield()
        }
      }
      this.commitCursor(file, stat, lastGoodOffset)
      this.db.exec('COMMIT')
      open = false
    } catch (error) {
      if (open) {
        try { this.db.exec('ROLLBACK') } catch { /* already closed */ }
      }
      this.noteError(file.path, safeError(error))
    }
    scan.inserted += 0
    this.state.eventsInsertedTotal += 0
    void fileInserted
  }

  commitCursor(file, stat, offset) {
    if (offset <= 0) return
    const tail = readRange(file.path, Math.max(0, offset - 64), Math.min(64, offset))
    this.updateCursor.run(
      file.path, file.sessionId, offset, stat.size, stat.mtimeMs, `${stat.ino}:${stat.birthtimeMs}`,
      sha256(tail), this.now(),
    )
  }
}
