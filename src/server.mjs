import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { buildHealth, buildSnapshot, listEvents, listSessions } from './queries.mjs'
import { safeError } from './util.mjs'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
}

function sendJson(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Length': Buffer.byteLength(body),
  })
  res.end(body)
}

function csvCell(value) {
  let text = value === null || value === undefined ? ''
    : typeof value === 'object' ? JSON.stringify(value) : String(value)
  // Prevent spreadsheet formula interpretation without changing the stored facts.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function toCsv(rows, columns) {
  const lines = [columns.join(',')]
  for (const row of rows) lines.push(columns.map((column) => csvCell(row[column] ?? '')).join(','))
  return '\ufeff' + lines.join('\r\n') + '\r\n'
}

function querySnapshot(db, config, collector, balanceService, url) {
  const p = url.searchParams
  const now = Date.now()
  const options = {}
  if (p.has('from')) options.from = Number(p.get('from'))
  if (p.has('to')) options.to = Number(p.get('to'))
  if (p.has('offsetMinutes')) options.offsetMinutes = Number(p.get('offsetMinutes'))
  if (p.has('bucketMs')) options.bucketMs = Number(p.get('bucketMs'))
  if (p.has('eventLimit')) options.eventLimit = Math.min(300, Math.max(1, Number(p.get('eventLimit')) || 80))
  return buildSnapshot(db, config, collector, balanceService, { ...options, now })
}

export function createMonitorServer({ db, config, collector, balanceService, publicDir }) {
  const server = http.createServer(async (req, res) => {
    try {
      if (!req.url) return sendJson(res, 400, { error: 'missing URL' })
      const hostHeader = req.headers.host || ''
      let hostName = ''
      try { hostName = new URL(`http://${hostHeader}`).hostname.replace(/^\[|\]$/g, '') } catch { /* rejected below */ }
      if (!['127.0.0.1', 'localhost', '::1'].includes(hostName)) {
        return sendJson(res, 403, { error: '仅接受本机回环地址访问' })
      }
      if (req.method === 'POST' && req.headers.origin) {
        let originHost = ''
        try { originHost = new URL(req.headers.origin).host } catch { /* rejected */ }
        if (originHost !== hostHeader) return sendJson(res, 403, { error: '拒绝跨站刷新请求' })
      }
      const url = new URL(req.url, 'http://127.0.0.1')
      if (req.method === 'GET' && url.pathname === '/api/snapshot') {
        return sendJson(res, 200, querySnapshot(db, config, collector, balanceService, url))
      }
      if (req.method === 'GET' && url.pathname === '/api/health') {
        return sendJson(res, 200, buildHealth(db, config, collector, balanceService))
      }
      if (req.method === 'POST' && url.pathname === '/api/refresh') {
        const pending = [collector.scanOnce()]
        if (!config.disableBalance) pending.push(balanceService.refreshOnce())
        await Promise.allSettled(pending)
        return sendJson(res, 200, querySnapshot(db, config, collector, balanceService, new URL('http://127.0.0.1/api/snapshot')))
      }
      if (req.method === 'GET' && url.pathname === '/api/events') {
        const p = url.searchParams
        return sendJson(res, 200, listEvents(db, {
          from: p.has('from') ? Number(p.get('from')) : undefined,
          to: p.has('to') ? Number(p.get('to')) : undefined,
          sessionId: p.get('sessionId') || undefined,
          type: p.get('type') || undefined,
          category: p.get('category') || undefined,
          inputClass: p.get('inputClass') || undefined,
          errorsOnly: p.get('errorsOnly') === '1',
          limit: p.get('limit'),
          offset: p.get('offset'),
        }))
      }
      if (req.method === 'GET' && url.pathname === '/api/export') {
        const p = url.searchParams
        const format = p.get('format') === 'csv' ? 'csv' : 'json'
        const dataset = p.get('dataset') || 'snapshot'
        const snapshot = querySnapshot(db, config, collector, balanceService, url)
        let payload
        let columns = []
        let filename = `dsh-monitor-${dataset}`
        if (dataset === 'snapshot') {
          payload = snapshot
          filename += '.json'
        } else if (dataset === 'events') {
          const all = listEvents(db, {
            from: snapshot.range.from, to: snapshot.range.to,
            sessionId: p.get('sessionId') || undefined, category: p.get('category') || undefined,
            inputClass: p.get('inputClass') || undefined, errorsOnly: p.get('errorsOnly') === '1',
            type: p.get('type') || undefined, exportAll: true,
          })
          payload = all.items.map((e) => ({
            time: e.time, timeIso: e.time ? new Date(e.time).toISOString() : '',
            sessionId: e.sessionId, sessionTitle: e.sessionTitle, seq: e.seq, type: e.type,
            turn: e.turn, step: e.step, name: e.name, role: e.role, inputClass: e.inputClass,
            hasUsage: e.hasUsage, tokensIn: e.tokensIn, cacheRead: e.cacheRead,
            cacheWrite: e.cacheWrite, tokensOut: e.tokensOut, totalTokens: e.totalTokens,
            durationMs: e.durationMs, isError: e.isError, chars: e.chars, summary: e.summary,
          }))
          columns = ['time','timeIso','sessionId','sessionTitle','seq','type','turn','step','name','role',
            'inputClass','hasUsage','tokensIn','cacheRead','cacheWrite','tokensOut','totalTokens',
            'durationMs','isError','chars','summary']
          filename += format === 'csv' ? '.csv' : '.json'
        } else if (dataset === 'sessions') {
          payload = snapshot.sessions
          columns = ['id','title','modelProvider','modelName','createdAt','lastEventAt','assistantMessages',
            'turns','realUserMessages','directToolCalls','nestedPtcCalls','toolErrors','inputTokens',
            'cacheReadTokens','cacheWriteTokens','outputTokens','totalTokens','cacheShare','resultChars']
          filename += format === 'csv' ? '.csv' : '.json'
        } else if (dataset === 'tools') {
          payload = snapshot.tools
          columns = ['kind','name','calls','errors','errorRate','pending','avgDurationMs','maxDurationMs',
            'resultChars','resultImages','firstAt','lastAt']
          filename += format === 'csv' ? '.csv' : '.json'
        } else {
          return sendJson(res, 400, { error: 'dataset 只支持 snapshot、events、sessions、tools' })
        }
        if (format === 'csv') {
          if (dataset === 'snapshot') return sendJson(res, 400, { error: 'snapshot 仅支持 JSON' })
          const body = toCsv(Array.isArray(payload) ? payload : [], columns)
          res.writeHead(200, {
            'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store',
            'Content-Disposition': `attachment; filename="${filename}"`,
            'X-Content-Type-Options': 'nosniff', 'Content-Length': Buffer.byteLength(body),
          })
          return res.end(body)
        }
        const body = JSON.stringify(payload, null, 2)
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'X-Content-Type-Options': 'nosniff', 'Content-Length': Buffer.byteLength(body),
        })
        return res.end(body)
      }
      if (req.method === 'GET' && (url.pathname === '/' || ['/index.html', '/app.js', '/style.css', '/favicon.svg'].includes(url.pathname))) {
        const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
        const file = path.join(publicDir, name)
        const body = fs.readFileSync(file)
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(name)] ?? 'application/octet-stream',
          'Cache-Control': 'no-cache',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
          'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
          'Content-Length': body.length,
        })
        return res.end(body)
      }
      return sendJson(res, 404, { error: 'not found' })
    } catch (error) {
      if (!res.headersSent) sendJson(res, 500, { error: safeError(error) })
      else res.end()
    }
  })
  return server
}
