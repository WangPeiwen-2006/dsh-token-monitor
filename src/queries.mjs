import fs from 'node:fs'
import { computeAlerts } from './alerts.mjs'
import { computeCosts } from './pricing.mjs'
import { DAY_MS, HOUR_MS, localDayBounds, parseJson } from './util.mjs'

function n(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function normalizeRange(from, to, now = Date.now()) {
  const end = Number.isFinite(Number(to)) ? Number(to) : now
  let start = Number.isFinite(Number(from)) ? Number(from) : localDayBounds(now).from
  if (start > end) start = end
  return { from: Math.trunc(start), to: Math.trunc(end) }
}

function chooseBucket(from, to) {
  const span = Math.max(1, to - from)
  if (span <= 2 * HOUR_MS) return 60_000
  if (span <= 3 * DAY_MS) return HOUR_MS
  return DAY_MS
}

export function tableSummary(db, from, to) {
  const row = db.prepare(`
    SELECT
      COUNT(*) AS event_count,
      SUM(CASE WHEN type='assistant/message' THEN 1 ELSE 0 END) AS assistant_messages,
      SUM(CASE WHEN type='assistant/message' AND has_usage=1 THEN 1 ELSE 0 END) AS assistant_messages_with_usage,
      SUM(CASE WHEN type='assistant/message' AND has_usage=0 THEN 1 ELSE 0 END) AS assistant_messages_missing_usage,
      SUM(CASE WHEN type='step/start' THEN 1 ELSE 0 END) AS step_starts,
      SUM(CASE WHEN type='turn/start' THEN 1 ELSE 0 END) AS turns,
      SUM(CASE WHEN type='user/message' THEN 1 ELSE 0 END) AS user_role_messages,
      SUM(CASE WHEN type='user/message' AND input_class='user' THEN 1 ELSE 0 END) AS real_user_messages,
      SUM(CASE WHEN type='user/message' AND input_class IS NOT 'user' THEN 1 ELSE 0 END) AS synthetic_user_messages,
      SUM(CASE WHEN type='compaction/summary' THEN 1 ELSE 0 END) AS compactions,
      SUM(CASE WHEN type='compaction/prune' THEN 1 ELSE 0 END) AS compaction_prunes,
      SUM(CASE WHEN type='turn/end' AND is_error=1 THEN 1 ELSE 0 END) AS turn_errors,
      SUM(CASE WHEN type='assistant/attempt' THEN 1 ELSE 0 END) AS request_attempts,
      SUM(CASE WHEN type='approval/asked' THEN 1 ELSE 0 END) AS approvals_asked,
      SUM(CASE WHEN type='job/settled' THEN 1 ELSE 0 END) AS jobs_settled,
      SUM(CASE WHEN type='job/settled' AND is_error=1 THEN 1 ELSE 0 END) AS jobs_failed,
      SUM(CASE WHEN type IN ('session/title-llm-request','web/deepseek-search-llm-request') THEN 1 ELSE 0 END) AS auxiliary_requests,
      SUM(CASE WHEN has_usage=1 THEN 1 ELSE 0 END) AS usage_events,
      SUM(CASE WHEN has_usage=1 THEN tokens_in ELSE 0 END) AS input_tokens,
      SUM(CASE WHEN has_usage=1 THEN tokens_out ELSE 0 END) AS output_tokens,
      SUM(CASE WHEN has_usage=1 THEN tokens_cache_read ELSE 0 END) AS cache_read_tokens,
      SUM(CASE WHEN has_usage=1 THEN tokens_cache_write ELSE 0 END) AS cache_write_tokens,
      SUM(CASE WHEN has_usage=1 THEN tokens_total ELSE 0 END) AS total_tokens,
      SUM(CASE WHEN type='assistant/message' THEN tokens_total ELSE 0 END) AS assistant_tokens,
      SUM(CASE WHEN type='compaction/summary' THEN tokens_total ELSE 0 END) AS compaction_tokens,
      MAX(CASE WHEN type='assistant/message' AND has_usage=1 THEN tokens_total END) AS max_step_tokens,
      AVG(CASE WHEN has_usage=1 THEN tokens_total END) AS avg_usage_event_tokens,
      MIN(CASE WHEN has_usage=1 THEN time END) AS first_usage_at,
      MAX(CASE WHEN has_usage=1 THEN time END) AS last_usage_at,
      MAX(CASE WHEN time IS NOT NULL THEN time END) AS last_event_at
    FROM events WHERE time BETWEEN ? AND ?
  `).get(from, to)
  const tools = db.prepare(`
    SELECT kind,
      COUNT(*) AS calls,
      SUM(CASE WHEN is_error=1 THEN 1 ELSE 0 END) AS errors,
      SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN duration_ms IS NOT NULL THEN 1 ELSE 0 END) AS timed,
      AVG(duration_ms) AS avg_duration_ms,
      MAX(duration_ms) AS max_duration_ms,
      SUM(duration_ms) AS total_duration_ms,
      SUM(COALESCE(result_chars,0)) AS result_chars,
      SUM(COALESCE(result_images,0)) AS result_images
    FROM tool_calls WHERE started_at BETWEEN ? AND ? GROUP BY kind
  `).all(from, to)
  const direct = tools.find((row) => row.kind === 'direct') ?? {}
  const ptc = tools.find((row) => row.kind === 'ptc') ?? {}
  const total = n(row.total_tokens)
  const cacheRead = n(row.cache_read_tokens)
  const input = n(row.input_tokens)
  const output = n(row.output_tokens)
  const cacheWrite = n(row.cache_write_tokens)
  return {
    eventCount: n(row.event_count),
    assistantMessages: n(row.assistant_messages),
    assistantMessagesWithUsage: n(row.assistant_messages_with_usage),
    assistantMessagesMissingUsage: n(row.assistant_messages_missing_usage),
    stepStarts: n(row.step_starts),
    turns: n(row.turns),
    userRoleMessages: n(row.user_role_messages),
    realUserMessages: n(row.real_user_messages),
    syntheticUserMessages: n(row.synthetic_user_messages),
    compactions: n(row.compactions),
    compactionPrunes: n(row.compaction_prunes),
    turnErrors: n(row.turn_errors),
    requestAttempts: n(row.request_attempts),
    approvalsAsked: n(row.approvals_asked),
    jobsSettled: n(row.jobs_settled),
    jobsFailed: n(row.jobs_failed),
    auxiliaryRequests: n(row.auxiliary_requests),
    usageEvents: n(row.usage_events),
    inputTokens: input,
    outputTokens: output,
    cacheReadTokens: cacheRead,
    cacheWriteTokens: cacheWrite,
    totalTokens: total,
    assistantTokens: n(row.assistant_tokens),
    compactionTokens: n(row.compaction_tokens),
    maxStepTokens: n(row.max_step_tokens),
    avgUsageEventTokens: n(row.avg_usage_event_tokens),
    firstUsageAt: row.first_usage_at ?? null,
    lastUsageAt: row.last_usage_at ?? null,
    lastEventAt: row.last_event_at ?? null,
    shares: {
      cacheRead: total > 0 ? cacheRead / total : 0,
      input: total > 0 ? input / total : 0,
      output: total > 0 ? output / total : 0,
      cacheWrite: total > 0 ? cacheWrite / total : 0,
    },
    directToolCalls: n(direct.calls),
    directToolErrors: n(direct.errors),
    directToolPending: n(direct.pending),
    directToolTimed: n(direct.timed),
    directToolAvgMs: n(direct.avg_duration_ms),
    directToolMaxMs: n(direct.max_duration_ms),
    directToolTotalMs: n(direct.total_duration_ms),
    directToolResultChars: n(direct.result_chars),
    directToolResultImages: n(direct.result_images),
    nestedPtcCalls: n(ptc.calls),
    nestedPtcErrors: n(ptc.errors),
    nestedPtcPending: n(ptc.pending),
    nestedPtcAvgMs: n(ptc.avg_duration_ms),
    nestedPtcMaxMs: n(ptc.max_duration_ms),
    nestedPtcResultChars: n(ptc.result_chars),
  }
}

function getModelBreakdown(db, from, to) {
  return db.prepare(`
    SELECT
      COALESCE(json_extract(meta_json, '$.provider'), 'unknown') AS provider,
      COALESCE(json_extract(meta_json, '$.model'), 'unknown') AS model,
      COUNT(*) AS events,
      SUM(tokens_in) AS input_tokens,
      SUM(tokens_cache_read) AS cache_read_tokens,
      SUM(tokens_cache_write) AS cache_write_tokens,
      SUM(tokens_out) AS output_tokens,
      SUM(tokens_total) AS total_tokens
    FROM events
    WHERE has_usage=1 AND time BETWEEN ? AND ?
    GROUP BY provider, model ORDER BY total_tokens DESC
  `).all(from, to).map((row) => ({
    provider: row.provider, model: row.model, events: n(row.events),
    inputTokens: n(row.input_tokens), cacheReadTokens: n(row.cache_read_tokens),
    cacheWriteTokens: n(row.cache_write_tokens), outputTokens: n(row.output_tokens),
    totalTokens: n(row.total_tokens),
  }))
}

function getSeries(db, from, to, bucketMs, offsetMinutes) {
  const offsetMs = offsetMinutes * 60_000
  const rows = db.prepare(`
    SELECT CAST((time + ?) / ? AS INTEGER) AS idx,
      SUM(CASE WHEN has_usage=1 THEN tokens_in ELSE 0 END) AS input_tokens,
      SUM(CASE WHEN has_usage=1 THEN tokens_out ELSE 0 END) AS output_tokens,
      SUM(CASE WHEN has_usage=1 THEN tokens_cache_read ELSE 0 END) AS cache_read_tokens,
      SUM(CASE WHEN has_usage=1 THEN tokens_cache_write ELSE 0 END) AS cache_write_tokens,
      SUM(CASE WHEN has_usage=1 THEN tokens_total ELSE 0 END) AS total_tokens,
      SUM(CASE WHEN type='assistant/message' THEN 1 ELSE 0 END) AS assistant_messages,
      SUM(CASE WHEN type='turn/start' THEN 1 ELSE 0 END) AS turns,
      SUM(CASE WHEN type='user/message' AND input_class='user' THEN 1 ELSE 0 END) AS user_messages,
      SUM(CASE WHEN type='tool/call' THEN 1 ELSE 0 END) AS direct_calls,
      SUM(CASE WHEN type='tool/ptc-dispatch' THEN 1 ELSE 0 END) AS ptc_calls
    FROM events
    WHERE time BETWEEN ? AND ?
    GROUP BY idx ORDER BY idx
  `).all(offsetMs, bucketMs, from, to)
  const map = new Map(rows.map((row) => [Number(row.idx), row]))
  const firstIdx = Math.floor((from + offsetMs) / bucketMs)
  const lastIdx = Math.floor((to + offsetMs) / bucketMs)
  const series = []
  const maxBuckets = 800
  const startIdx = lastIdx - firstIdx + 1 > maxBuckets ? lastIdx - maxBuckets + 1 : firstIdx
  for (let idx = startIdx; idx <= lastIdx; idx += 1) {
    const row = map.get(idx) ?? {}
    series.push({
      start: idx * bucketMs - offsetMs,
      end: (idx + 1) * bucketMs - offsetMs - 1,
      inputTokens: n(row.input_tokens),
      outputTokens: n(row.output_tokens),
      cacheReadTokens: n(row.cache_read_tokens),
      cacheWriteTokens: n(row.cache_write_tokens),
      totalTokens: n(row.total_tokens),
      assistantMessages: n(row.assistant_messages),
      turns: n(row.turns),
      userMessages: n(row.user_messages),
      directCalls: n(row.direct_calls),
      ptcCalls: n(row.ptc_calls),
    })
  }
  return { bucketMs, series }
}

function getTypeCounts(db, from, to) {
  return db.prepare(`
    SELECT type, COUNT(*) AS count, SUM(CASE WHEN is_error=1 THEN 1 ELSE 0 END) AS errors
    FROM events WHERE time BETWEEN ? AND ? GROUP BY type ORDER BY count DESC
  `).all(from, to).map((r) => ({ type: r.type, count: n(r.count), errors: n(r.errors) }))
}

function getInputClasses(db, from, to) {
  return db.prepare(`
    SELECT input_class AS class, COUNT(*) AS count FROM events
    WHERE type='user/message' AND time BETWEEN ? AND ? GROUP BY input_class ORDER BY count DESC
  `).all(from, to).map((r) => ({ class: r.class ?? 'unknown', count: n(r.count) }))
}

export function listSessions(db, from, to, now = Date.now()) {
  const rows = db.prepare(`
    SELECT s.*,
      COALESCE(e.event_count,0) AS range_events,
      COALESCE(e.assistant_messages,0) AS assistant_messages,
      COALESCE(e.input_tokens,0) AS input_tokens,
      COALESCE(e.cache_read_tokens,0) AS cache_read_tokens,
      COALESCE(e.cache_write_tokens,0) AS cache_write_tokens,
      COALESCE(e.output_tokens,0) AS output_tokens,
      COALESCE(e.total_tokens,0) AS total_tokens,
      COALESCE(e.turns,0) AS turns,
      COALESCE(e.real_user_messages,0) AS real_user_messages,
      COALESCE(t.direct_calls,0) AS direct_calls,
      COALESCE(t.ptc_calls,0) AS ptc_calls,
      COALESCE(t.tool_errors,0) AS tool_errors,
      COALESCE(t.result_chars,0) AS result_chars
    FROM sessions s
    LEFT JOIN (
      SELECT session_id, COUNT(*) AS event_count,
        SUM(CASE WHEN type='assistant/message' THEN 1 ELSE 0 END) AS assistant_messages,
        SUM(CASE WHEN has_usage=1 THEN tokens_in ELSE 0 END) AS input_tokens,
        SUM(CASE WHEN has_usage=1 THEN tokens_cache_read ELSE 0 END) AS cache_read_tokens,
        SUM(CASE WHEN has_usage=1 THEN tokens_cache_write ELSE 0 END) AS cache_write_tokens,
        SUM(CASE WHEN has_usage=1 THEN tokens_out ELSE 0 END) AS output_tokens,
        SUM(CASE WHEN has_usage=1 THEN tokens_total ELSE 0 END) AS total_tokens,
        SUM(CASE WHEN type='turn/start' THEN 1 ELSE 0 END) AS turns,
        SUM(CASE WHEN type='user/message' AND input_class='user' THEN 1 ELSE 0 END) AS real_user_messages
      FROM events WHERE time BETWEEN ? AND ? GROUP BY session_id
    ) e ON e.session_id=s.id
    LEFT JOIN (
      SELECT session_id,
        SUM(CASE WHEN kind='direct' THEN 1 ELSE 0 END) AS direct_calls,
        SUM(CASE WHEN kind='ptc' THEN 1 ELSE 0 END) AS ptc_calls,
        SUM(CASE WHEN is_error=1 THEN 1 ELSE 0 END) AS tool_errors,
        SUM(COALESCE(result_chars,0)) AS result_chars
      FROM tool_calls WHERE started_at BETWEEN ? AND ? GROUP BY session_id
    ) t ON t.session_id=s.id
    ORDER BY COALESCE(s.last_event_at,0) DESC
  `).all(from, to, from, to)
  return rows.map((r) => {
    const total = n(r.total_tokens)
    return {
      id: r.id, title: r.title || '（未命名会话）', cwd: r.cwd ?? null, parentSession: r.parent_session ?? null,
      origin: r.origin ?? null, delegationDepth: n(r.delegation_depth), agentPreset: r.agent_preset ?? null,
      createdAt: r.created_at ?? null, lastEventAt: r.last_event_at ?? null,
      modelProvider: r.model_provider ?? null, modelName: r.model_name ?? null,
      reasoningEffort: r.reasoning_effort ?? null, contextWindow: r.context_window ?? null,
      eventCount: n(r.event_count), rangeEventCount: n(r.range_events),
      assistantMessages: n(r.assistant_messages), turns: n(r.turns),
      realUserMessages: n(r.real_user_messages), directToolCalls: n(r.direct_calls),
      nestedPtcCalls: n(r.ptc_calls), toolErrors: n(r.tool_errors),
      resultChars: n(r.result_chars), inputTokens: n(r.input_tokens),
      outputTokens: n(r.output_tokens), cacheReadTokens: n(r.cache_read_tokens),
      cacheWriteTokens: n(r.cache_write_tokens), totalTokens: total,
      cacheShare: total > 0 ? n(r.cache_read_tokens) / total : 0,
      ageMs: r.last_event_at ? Math.max(0, now - r.last_event_at) : null,
      activity: r.last_event_at && now - r.last_event_at < 120_000 ? 'recent' : 'idle',
    }
  })
}

function listTools(db, from, to) {
  return db.prepare(`
    SELECT kind, name, COUNT(*) AS calls,
      SUM(CASE WHEN is_error=1 THEN 1 ELSE 0 END) AS errors,
      SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN duration_ms IS NOT NULL THEN 1 ELSE 0 END) AS timed,
      AVG(duration_ms) AS avg_duration_ms, MAX(duration_ms) AS max_duration_ms,
      SUM(duration_ms) AS total_duration_ms,
      SUM(COALESCE(args_chars,0)) AS args_chars,
      SUM(COALESCE(result_chars,0)) AS result_chars,
      SUM(COALESCE(result_images,0)) AS result_images,
      MIN(started_at) AS first_at, MAX(started_at) AS last_at
    FROM tool_calls WHERE started_at BETWEEN ? AND ?
    GROUP BY kind, name ORDER BY calls DESC, name
  `).all(from, to).map((r) => ({
    kind: r.kind, name: r.name, calls: n(r.calls), errors: n(r.errors), pending: n(r.pending),
    timed: n(r.timed), avgDurationMs: n(r.avg_duration_ms), maxDurationMs: n(r.max_duration_ms),
    totalDurationMs: n(r.total_duration_ms), argsChars: n(r.args_chars),
    resultChars: n(r.result_chars), resultImages: n(r.result_images),
    errorRate: n(r.calls) > 0 ? n(r.errors) / n(r.calls) : 0,
    firstAt: r.first_at ?? null, lastAt: r.last_at ?? null,
  }))
}

const EVENT_SELECT = `
  SELECT e.id, e.session_id, s.title AS session_title, e.seq, e.type, e.time,
    e.turn, e.step, e.name, e.role, e.input_class, e.has_usage,
    e.tokens_in, e.tokens_out, e.tokens_cache_read, e.tokens_cache_write, e.tokens_total,
    e.duration_ms, e.is_error, e.chars, e.summary, e.meta_json,
    COUNT(*) OVER() AS total_count
  FROM events e LEFT JOIN sessions s ON s.id=e.session_id`

function mapEvent(r) {
  const m = parseJson(r.meta_json, {}) ?? {}
  return {
    id: r.id, sessionId: r.session_id, sessionTitle: r.session_title || '（未命名会话）',
    seq: r.seq, type: r.type, time: r.time, turn: r.turn, step: r.step,
    name: r.name, role: r.role, inputClass: r.input_class,
    hasUsage: Boolean(r.has_usage), tokensIn: r.tokens_in, tokensOut: r.tokens_out,
    cacheRead: r.tokens_cache_read, cacheWrite: r.tokens_cache_write, totalTokens: r.tokens_total,
    durationMs: r.duration_ms, isError: r.is_error === 1, chars: r.chars,
    summary: r.summary, meta: m, totalCount: n(r.total_count),
  }
}

export function listEvents(db, filters = {}) {
  const where = []
  const params = []
  if (Number.isFinite(Number(filters.from))) { where.push('e.time >= ?'); params.push(Number(filters.from)) }
  if (Number.isFinite(Number(filters.to))) { where.push('e.time <= ?'); params.push(Number(filters.to)) }
  if (filters.sessionId) { where.push('e.session_id = ?'); params.push(String(filters.sessionId)) }
  if (filters.inputClass) { where.push('e.input_class = ?'); params.push(String(filters.inputClass)) }
  if (filters.errorsOnly === true || filters.errorsOnly === '1') where.push('e.is_error = 1')
  switch (filters.category) {
    case 'usage': where.push("e.type IN ('assistant/message','compaction/summary') AND e.has_usage=1"); break
    case 'tools': where.push("e.type IN ('tool/call','tool/result','tool/ptc-dispatch-start','tool/ptc-dispatch')"); break
    case 'messages': where.push("e.type='user/message'"); break
    case 'assistant': where.push("e.type='assistant/message'"); break
    case 'lifecycle': where.push("e.type IN ('turn/start','turn/end','step/start','step/end','session/title','model/selection','request/context')"); break
    case 'jobs': where.push("e.type LIKE 'job/%'"); break
    case 'compaction': where.push("e.type LIKE 'compaction/%'"); break
    default: break
  }
  if (filters.type) { where.push('e.type = ?'); params.push(String(filters.type)) }
  const limit = filters.exportAll
    ? 100_000
    : Math.max(1, Math.min(500, Number(filters.limit) || 80))
  const offset = Math.max(0, Number(filters.offset) || 0)
  const sql = `${EVENT_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY e.time DESC, e.id DESC LIMIT ? OFFSET ?`
  params.push(limit, offset)
  const rows = db.prepare(sql).all(...params)
  return {
    items: rows.map(mapEvent),
    total: rows[0]?.total_count ? n(rows[0].total_count) : 0,
    limit, offset,
  }
}

function getBalance(db, state) {
  const latest = db.prepare('SELECT * FROM balance_samples ORDER BY id DESC LIMIT 1').get()
  const lastOk = db.prepare('SELECT * FROM balance_samples WHERE ok=1 ORDER BY id DESC LIMIT 1').get()
  const historyRows = db.prepare(`
    SELECT fetched_at, is_available, balances_json FROM balance_samples
    WHERE ok=1 ORDER BY id DESC LIMIT 30
  `).all().reverse()
  const mapSample = (row) => row ? {
    id: row.id, fetchedAt: row.fetched_at, ok: row.ok === 1, httpStatus: row.http_status,
    isAvailable: row.is_available === 1, balances: parseJson(row.balances_json, []) ?? [],
    error: row.error, latencyMs: row.latency_ms,
  } : null
  return {
    latest: mapSample(latest),
    lastSuccess: mapSample(lastOk),
    history: historyRows.map((r) => ({
      fetchedAt: r.fetched_at, isAvailable: r.is_available === 1,
      balances: parseJson(r.balances_json, []) ?? [],
    })),
    state: { ...state },
  }
}

function getDbFileSize(config) {
  try { return fs.statSync(config.dbFile).size } catch { return 0 }
}

function countRows(db, table) {
  try { return n(db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c) } catch { return 0 }
}

export function buildSnapshot(db, config, collector, balanceService, options = {}) {
  const now = options.now ?? Date.now()
  const offsetMinutes = Number.isFinite(Number(options.offsetMinutes))
    ? Number(options.offsetMinutes) : config.timezoneOffsetMinutes
  const { from, to } = normalizeRange(options.from, options.to, now)
  const bucketMs = Number(options.bucketMs) > 0 ? Number(options.bucketMs) : chooseBucket(from, to)
  const totals = tableSummary(db, from, to)
  const costs = computeCosts(db, from, to, config.pricing)
  const series = getSeries(db, from, to, bucketMs, offsetMinutes)
  const tools = listTools(db, from, to)
  const sessions = listSessions(db, from, to, now)
  const recent = listEvents(db, { from, to, limit: options.eventLimit ?? 80 })
  const balance = getBalance(db, balanceService.state)
  const snapshot = {
    generatedAt: now,
    range: { from, to, offsetMinutes, bucketMs },
    totals,
    costs,
    pricing: config.pricing,
    models: getModelBreakdown(db, from, to),
    series: series.series,
    tools,
    sessions,
    events: recent.items,
    eventsTotal: recent.total,
    typeCounts: getTypeCounts(db, from, to),
    inputClasses: getInputClasses(db, from, to),
    balance,
    health: {
      collector: collector.state,
      dbBytes: getDbFileSize(config),
      sessionsRoot: config.sessionsDir,
      dataDir: config.dataDir,
      apiConfigured: balance.state.configured,
      apiCredentialSource: balance.state.credentialSource,
      apiError: balance.state.lastError,
      scanIntervalMs: config.scanIntervalMs,
      balanceIntervalMs: config.balanceIntervalMs,
      indexedEvents: countRows(db, 'events'),
      indexedToolCalls: countRows(db, 'tool_calls'),
      indexedSessions: countRows(db, 'sessions'),
    },
    config: {
      thresholds: config.thresholds,
      pricing: config.pricing,
      timezoneOffsetMinutes: config.timezoneOffsetMinutes,
    },
  }
  snapshot.alerts = computeAlerts(db, config, snapshot, now)
  return snapshot
}

export function buildHealth(db, config, collector, balanceService, now = Date.now()) {
  const lastEvent = db.prepare('SELECT MAX(time) AS t FROM events').get()?.t ?? null
  return {
    ok: !collector.state.lastError,
    at: now,
    collector: collector.state,
    balance: { ...balanceService.state },
    lastEventAt: lastEvent,
    dbBytes: getDbFileSize(config),
    sessionsRoot: config.sessionsDir,
    readOnlySource: true,
  }
}
