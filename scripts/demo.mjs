#!/usr/bin/env node
/**
 * Account Monitor — zero-dependency synthetic demo.
 *
 *   node scripts/demo.mjs [--port 18766] [--no-open]
 *
 * Serves the real, unmodified dashboard UI against made-up data. No DSH
 * profile, API key, session log or network connection is read or used.
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public')
const HOUR = 3_600_000
const DAY = 86_400_000
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.ico': 'image/x-icon' }

function hash(seed) {
  let n = seed | 0
  return () => ((n = Math.imul(n ^ (n >>> 15), 1 | n) + 0x6d2b79f5 | 0), ((n ^ (n >>> 14)) >>> 0) / 4294967296)
}
function csvCell(value) { return `"${String(value ?? '').replaceAll('"', '""')}"` }

const DEMO_SESSIONS = [
  { id: 'demo-knowledge-base', title: '搭建个人知识库', modelProvider: 'deepseek', modelName: 'deepseek-v4-pro', totalTokens: 96_100_000, cacheReadTokens: 78_600_000, inputTokens: 14_200_000, outputTokens: 2_900_000, assistantMessages: 920, turns: 42, realUserMessages: 34, directToolCalls: 542, nestedPtcCalls: 1050, toolErrors: 3, resultChars: 8_940_000, cacheShare: 0.8179 },
  { id: 'demo-reading-list', title: '整理季度阅读清单', modelProvider: 'deepseek', modelName: 'deepseek-flash', totalTokens: 52_800_000, cacheReadTokens: 44_300_000, inputTokens: 6_100_000, outputTokens: 1_400_000, assistantMessages: 684, turns: 38, realUserMessages: 29, directToolCalls: 410, nestedPtcCalls: 570, toolErrors: 2, resultChars: 5_260_000, cacheShare: 0.8390 },
  { id: 'demo-weather-cli', title: '调试天气小工具', modelProvider: 'deepseek', modelName: 'deepseek-flash', totalTokens: 29_160_000, cacheReadTokens: 25_800_000, inputTokens: 3_200_000, outputTokens: 860_000, assistantMessages: 534, turns: 34, realUserMessages: 25, directToolCalls: 456, nestedPtcCalls: 590, toolErrors: 5, resultChars: 4_110_000, cacheShare: 0.8848 },
  { id: 'demo-travel-budget', title: '编写旅行预算脚本', modelProvider: 'deepseek', modelName: 'deepseek-flash', totalTokens: 8_360_000, cacheReadTokens: 7_490_000, inputTokens: 1_330_000, outputTokens: 240_000, assistantMessages: 230, turns: 14, realUserMessages: 8, directToolCalls: 172, nestedPtcCalls: 250, toolErrors: 0, resultChars: 1_760_000, cacheShare: 0.8959 },
]

const TOOL_ROWS = [
  ['direct', 'read', 642, 0, 612, 16], ['direct', 'edit', 286, 2, 248, 22], ['direct', 'pwsh', 248, 4, 246, 42], ['direct', 'grep', 146, 0, 134, 94_000], ['direct', 'apply_patch', 102, 1, 98, 31_000], ['direct', 'list', 86, 0, 84, 5_400], ['direct', 'web_search', 46, 0, 44, 64_000], ['direct', 'web_fetch', 24, 3, 23, 118_000],
  ['ptc', 'read', 820, 0, 820, 8_900_000], ['ptc', 'search', 540, 1, 540, 2_600_000], ['ptc', 'transform', 386, 0, 386, 4_200_000], ['ptc', 'summarize', 314, 0, 314, 970_000], ['ptc', 'batch', 228, 0, 228, 2_100_000], ['ptc', 'fetch', 112, 2, 112, 960_000],
]

const TYPE_COUNTS = [['assistant/message', 2368, 0], ['tool/call', 1580, 0], ['tool/result', 1575, 10], ['tool/ptc-dispatch', 2460, 0], ['user/message', 312, 0], ['turn/start', 128, 0], ['turn/end', 128, 2], ['step/start', 2410, 0], ['step/end', 2400, 0], ['compaction/summary', 8, 0], ['assistant/attempt', 14, 0], ['session/title', 4, 0], ['model/selection', 8, 0]]
const INPUT_CLASSES = [['user', 96], ['runtime-context', 88], ['time-context', 52], ['skill-catalog', 12], ['auto-report', 14], ['compact-checkpoint', 8], ['tool-jobs', 6], ['ptc-mode', 36]]

function buildDemoSnapshot(now = Date.now()) {
  const to = now
  const sessions = DEMO_SESSIONS.map((s, i) => ({
    ...s, cwd: 'C:/demo/workspace', parentSession: null, origin: i === 0 ? 'user' : 'user', delegationDepth: 0, agentPreset: 'standard',
    createdAt: now - (36 - i * 3) * DAY, lastEventAt: now - (i + 1) * 21_000, reasoningEffort: i === 0 ? 'high' : 'medium', contextWindow: 128_000,
    eventCount: 600 + i * 236, rangeEventCount: 600 + i * 236, toolErrors: s.toolErrors, ageMs: (36 - i * 3) * DAY, activity: i === 0 ? 'recent' : 'idle',
  }))
  const tools = TOOL_ROWS.map(([kind, name, calls, errors, timed, chars], i) => ({
    kind, name, calls, errors, pending: 0, timed, avgDurationMs: kind === 'ptc' ? 140 + i * 31 : 460 + i * 185, maxDurationMs: kind === 'ptc' ? 1_200 + i * 210 : 4_800 + i * 1_130,
    totalDurationMs: timed * (kind === 'ptc' ? 140 + i * 31 : 460 + i * 185), argsChars: calls * 68, resultChars: chars, resultImages: 0,
    errorRate: errors / calls, firstAt: now - 18 * DAY, lastAt: now - (i + 1) * 47_000,
  }))
  const direct = tools.filter((x) => x.kind === 'direct')
  const ptc = tools.filter((x) => x.kind === 'ptc')
  const sum = (rows, key) => rows.reduce((a, row) => a + row[key], 0)
  const inputTokens = sum(sessions, 'inputTokens'), cacheReadTokens = sum(sessions, 'cacheReadTokens'), outputTokens = sum(sessions, 'outputTokens')
  const compactionTokens = 820_000
  const totalTokens = inputTokens + cacheReadTokens + outputTokens
  const assistantTokens = totalTokens - compactionTokens
  const usageEvents = 2368
  const eventCount = sum(TYPE_COUNTS, 1)
  const realUserMessages = sum(INPUT_CLASSES.filter(([c]) => c === 'user'), 1)
  const directToolCalls = sum(direct, 'calls'), nestedPtcCalls = sum(ptc, 'calls')
  const makeBuckets = 24, bucketMs = HOUR, series = []
  const rnd = hash(20261224)
  for (let i = 0; i < makeBuckets; i++) {
    const start = now - (makeBuckets - 1 - i) * HOUR
    const wave = 0.3 + 0.7 * Math.pow(Math.sin((i / (makeBuckets - 1)) * Math.PI), 1.4)
    const grand = Math.round((inputTokens + cacheReadTokens + outputTokens) * 0.012 * wave * (0.78 + rnd() * 0.42))
    const inp = Math.round(grand * (inputTokens / totalTokens)), out = Math.round(grand * (outputTokens / totalTokens))
    series.push({ start, end: start + bucketMs, inputTokens: inp, outputTokens: out, cacheReadTokens: grand - inp - out, cacheWriteTokens: 0, totalTokens: grand, assistantMessages: Math.round(wave * 12), turns: Math.round(wave * 2), userMessages: Math.round(wave * 2), directCalls: Math.round(wave * 12 * (0.55 + rnd() * 0.5)), ptcCalls: Math.round(wave * 18 * (0.55 + rnd() * 0.5)) })
  }
  const balanceRecord = (at, value, ok = true) => ({ ok, fetchedAt: at, latencyMs: 148 + Math.round((at / 1000) % 27), isAvailable: ok, balances: [{ currency: 'CNY', total_balance: value.toFixed(2), topped_up_balance: value.toFixed(2), granted_balance: '0.00' }], ...(ok ? {} : { error: 'demo timeout' }) })
  const history = Array.from({ length: 16 }, (_, i) => balanceRecord(now - (15 - i) * 7 * 60_000, 88.6 + (15 - i) * 0.35 + Math.sin(i / 2) * 0.12))
  const latest = balanceRecord(now - 9_000, 88.6)
  history[history.length - 1] = latest
  const costs = {
    configured: true, currency: 'CNY', symbol: '¥', source: '合成演示牌价', sourceUrl: 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/', total: 42.18, uncachedInput: 19.41, cacheRead: 12.62, cacheWrite: 0, output: 10.15, pricedEvents: usageEvents, fallbackEvents: 0, unknownModels: [],
    byPeriod: { peak: { total: 23.64, events: 1180 }, offPeak: { total: 18.54, events: 1188 } },
    byModel: { 'deepseek-v4-pro': { total: 22.17, events: 920 }, 'deepseek-flash': { total: 20.01, events: 1448 } }, note: 'Synthetic demo values. Not a bill.'
  }
  const totals = {
    eventCount, assistantMessages: usageEvents, assistantMessagesWithUsage: 2360, assistantMessagesMissingUsage: 8, stepStarts: 2410, turns: 128, userRoleMessages: sum(INPUT_CLASSES, 1), realUserMessages, syntheticUserMessages: sum(INPUT_CLASSES, 1) - realUserMessages, compactions: 8, compactionPrunes: 2, turnErrors: 2, requestAttempts: 14, approvalsAsked: 6, jobsSettled: 18, jobsFailed: 1, auxiliaryRequests: 28,
    usageEvents, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens: 0, totalTokens, assistantTokens, compactionTokens, maxStepTokens: 168_420, avgUsageEventTokens: Math.round(totalTokens / usageEvents), firstUsageAt: now - 36 * DAY, lastUsageAt: now - 24_000, lastEventAt: now - 8_000,
    shares: { cacheRead: cacheReadTokens / totalTokens, input: inputTokens / totalTokens, output: outputTokens / totalTokens, cacheWrite: 0 },
    directToolCalls, directToolErrors: sum(direct, 'errors'), directToolPending: 0, directToolTimed: directToolCalls, directToolAvgMs: 920, directToolMaxMs: 9_120, directToolTotalMs: directToolCalls * 920, directToolResultChars: sum(direct, 'resultChars'), directToolResultImages: 0, nestedPtcCalls, nestedPtcErrors: sum(ptc, 'errors'), nestedPtcPending: 0, nestedPtcAvgMs: 310, nestedPtcMaxMs: 2_480, nestedPtcResultChars: sum(ptc, 'resultChars'),
  }
  const models = [
    { provider: 'deepseek', model: 'deepseek-v4-pro', events: 920, inputTokens: 14_200_000, cacheReadTokens: 78_600_000, cacheWriteTokens: 0, outputTokens: 2_900_000, totalTokens: 95_700_000 },
    { provider: 'deepseek', model: 'deepseek-flash', events: 1448, inputTokens: 10_630_000, cacheReadTokens: 77_590_000, cacheWriteTokens: 0, outputTokens: 2_500_000, totalTokens: 90_720_000 },
  ]
  const events = buildDemoEvents(now, sessions)

  return {
    generatedAt: now, range: { from: 0, to, offsetMinutes: 480, bucketMs: HOUR }, totals, costs,
    pricing: { currency: 'CNY', symbol: '¥', source: costs.source, sourceUrl: costs.sourceUrl, timezoneOffsetMinutes: 480, peakWeekdays: [1, 2, 3, 4, 5], peakWindows: [['09:00', '12:00'], ['14:00', '18:00']], holidays: [], fallbackModel: 'deepseek-flash', models: {} },
    models, series, tools, sessions, events: events.slice(0, 12), eventsTotal: events.length, typeCounts: TYPE_COUNTS.map(([type, count, errors]) => ({ type, count, errors })), inputClasses: INPUT_CLASSES.map(([cls, count]) => ({ class: cls, count })),
    balance: { latest, lastSuccess: latest, history, state: { disabled: false, refreshing: false, lastError: null, credentialSource: '合成演示 · 不读取真实凭据' } },
    health: { collector: { startedAt: now - 6 * HOUR, lastScanAt: now - 900, lastScanEnd: now - 580, durationMs: 320, scanCount: 21_624, filesSeen: 4, framesThisScan: 16, recordsThisScan: 32, insertedThisScan: 12, framesTotal: 16, recordsTotal: 32, eventsInsertedTotal: 12, malformedLinesTotal: 0, parseErrorsTotal: 0, errors: [], lastError: null, files: [], scanning: false }, dbBytes: 38_422_528, sessionsRoot: 'demo://synthetic-sessions', dataDir: 'demo://synthetic-data', apiConfigured: true, apiCredentialSource: '合成演示 · 不读取真实凭据', apiError: null, scanIntervalMs: 1000, balanceIntervalMs: 60000, indexedEvents: eventCount, indexedToolCalls: directToolCalls, indexedSessions: 4 },
    config: { thresholds: {}, pricing: {}, timezoneOffsetMinutes: 480 }, alerts: [],
  }
}

function buildDemoEvents(now, sessions) {
  const rows = []
  const rnd = hash(424242)
  const summaries = {
    'assistant/message': ['已梳理现有目录，并给出清晰的下一步计划。', '检查了边界条件，补充三组测试用例。', '已将重复逻辑抽成辅助函数，并更新说明。', '验证了输出格式，摘要与统计数据保持一致。'],
    'tool/call': ['读取 docs/guide.md', '检索项目中的配置示例', '运行单元测试并检查结果', '更新 src/utils/format.js'],
    'tool/result': ['成功返回 128 行文本', '匹配到 12 处引用', '18 项测试全部通过', '补丁已应用到工作区'],
    'user/message': ['真实用户输入', '运行时上下文', '时间上下文'],
  }
  const types = ['assistant/message', 'tool/call', 'tool/result', 'tool/call', 'tool/result', 'assistant/message', 'step/start', 'step/end']
  for (let i = 0; i < 56; i++) {
    const type = types[i % types.length], session = sessions[i % sessions.length]
    const isAssistant = type === 'assistant/message', isTool = type.startsWith('tool/')
    const time = now - 2_000 - i * 13_000
    const totalTokens = isAssistant ? 12_000 + Math.round(rnd() * 78_000) : 0
    const cacheRead = Math.round(totalTokens * 0.84), tokensIn = Math.round(totalTokens * 0.12), tokensOut = totalTokens - cacheRead - tokensIn
    const summaryPool = summaries[type] || ['模型步骤开始', '模型步骤完成']
    rows.push({ id: 9000 - i, sessionId: session.id, sessionTitle: session.title, seq: 620 - i, type, time, turn: 12 + Math.floor(i / 4), step: i % 8 + 1, name: isTool ? (type === 'tool/call' ? ['read', 'grep', 'pwsh', 'apply_patch'][i % 4] : null) : null, role: null, inputClass: type === 'user/message' ? 'user' : null, hasUsage: isAssistant ? 1 : 0, tokensIn, tokensOut, cacheRead, cacheWrite: 0, totalTokens, durationMs: isTool ? 180 + Math.round(rnd() * 1200) : null, isError: 0, chars: isTool ? 320 + Math.round(rnd() * 1800) : null, summary: summaryPool[i % summaryPool.length], meta: '', totalCount: 56 })
  }
  return rows
}

function filterEvents(events, params) {
  let items = [...events]
  if (params.get('sessionId')) items = items.filter((e) => e.sessionId === params.get('sessionId'))
  if (params.get('inputClass')) items = items.filter((e) => e.inputClass === params.get('inputClass'))
  if (params.get('type')) items = items.filter((e) => e.type === params.get('type'))
  if (params.get('errorsOnly') === 'true') items = items.filter((e) => e.isError)
  return items
}
function send(res, status, body, type = 'application/json; charset=utf-8') { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body) }

export function createDemoServer() {
  return http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    if (req.method === 'POST' && url.pathname === '/api/refresh') return send(res, 200, JSON.stringify({ ok: true, demo: true }))
    if (req.method === 'GET' && url.pathname === '/api/snapshot') return send(res, 200, JSON.stringify(buildDemoSnapshot()))
    if (req.method === 'GET' && url.pathname === '/api/events') {
      const all = filterEvents(buildDemoEvents(Date.now(), DEMO_SESSIONS), url.searchParams)
      const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit')) || 12)), offset = Math.max(0, Number(url.searchParams.get('offset')) || 0)
      return send(res, 200, JSON.stringify({ items: all.slice(offset, offset + limit), total: all.length }))
    }
    if (req.method === 'GET' && url.pathname === '/api/export') {
      const dataset = url.searchParams.get('dataset'), format = url.searchParams.get('format')
      const stamp = buildDemoSnapshot()
      if (format === 'json' || dataset === 'snapshot') return send(res, 200, JSON.stringify(stamp, null, 2), 'application/json; charset=utf-8')
      const rows = dataset === 'sessions' ? stamp.sessions : dataset === 'tools' ? stamp.tools : stamp.events
      const cols = Object.keys(rows[0] || {})
      return send(res, 200, [cols, ...rows.map((r) => cols.map((c) => r[c]))].map((r) => r.map(csvCell).join(',')).join('\r\n'), 'text/csv; charset=utf-8')
    }
    if (url.pathname.startsWith('/api/')) return send(res, 404, JSON.stringify({ error: 'Demo endpoint not found' }))
    let rel
    try { rel = decodeURIComponent(url.pathname) } catch { return send(res, 400, 'Bad request', 'text/plain; charset=utf-8') }
    const file = path.resolve(PUBLIC, '.' + (rel === '/' ? '/index.html' : rel))
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'Forbidden', 'text/plain; charset=utf-8')
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, 'Not found', 'text/plain; charset=utf-8')
      send(res, 200, data, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream')
    })
  })
}

async function main() {
  const args = process.argv.slice(2)
  const value = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined }
  const port = Number(value('--port') || process.env.DEMO_PORT || 18766)
  const host = value('--host') || '127.0.0.1'
  const server = createDemoServer()
  server.on('error', (error) => { console.error(`演示启动失败：${error.message}`); process.exitCode = 1 })
  server.listen(port, host, () => {
    const url = `http://${host}:${port}/?range=all&lang=zh`
    console.log(`Account Monitor 合成演示：${url}`)
    console.log('所有数字、会话与事件均为虚构样本；不读取真实日志、凭据或网络。Ctrl+C 停止。')
    if (!args.includes('--no-open')) {
      const command = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open'
      const openArgs = process.platform === 'win32' ? ['/c', 'start', '', url] : [url]
      const child = spawn(command, openArgs, { stdio: 'ignore', detached: true })
      child.on('error', () => {})
      child.unref()
    }
  })
  const stop = () => server.close(() => process.exit(0))
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
