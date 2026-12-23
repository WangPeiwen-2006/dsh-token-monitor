import {
  clip,
  compactJson,
  contentPreview,
  inspectArguments,
  inspectContent,
  int,
  shadow,
} from './util.mjs'

const INSERT_EVENT = `
INSERT OR IGNORE INTO events (
  session_id, seq, type, time, turn, step, name, role, input_class, has_usage,
  tokens_in, tokens_out, tokens_cache_read, tokens_cache_write, tokens_total,
  duration_ms, is_error, chars, summary, meta_json
) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`

/**
 * Converts one durable DSH v4 event into compact, queryable facts.
 * It never stores raw message bodies, images, or credentials. Previews are clipped.
 */
export class SessionIngestor {
  constructor(db, config = {}) {
    this.db = db
    this.preview = config.previewChars ?? 280
    this.insertEvent = db.prepare(INSERT_EVENT)
    this.touchSession = db.prepare(`
      UPDATE sessions SET last_event_at = MAX(COALESCE(last_event_at, 0), ?),
        event_count = event_count + 1, updated_at = ? WHERE id = ?`)
    this.upsertSession = db.prepare(`
      INSERT INTO sessions (
        id, title, cwd, parent_session, origin, delegation_depth, agent_preset,
        created_at, last_event_at, event_count, source_path, updated_at
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        cwd=excluded.cwd, parent_session=excluded.parent_session, origin=excluded.origin,
        delegation_depth=excluded.delegation_depth, agent_preset=excluded.agent_preset,
        created_at=COALESCE(sessions.created_at, excluded.created_at),
        source_path=excluded.source_path, updated_at=excluded.updated_at`)
    this.setTitle = db.prepare('UPDATE sessions SET title=?, updated_at=? WHERE id=?')
    this.setModel = db.prepare(`UPDATE sessions SET model_provider=?, model_name=?,
      reasoning_effort=COALESCE(?, reasoning_effort), updated_at=? WHERE id=?`)
    this.setContext = db.prepare('UPDATE sessions SET context_window=?, updated_at=? WHERE id=?')

    this.startDirect = db.prepare(`
      INSERT INTO tool_calls (
        session_id, kind, call_id, name, turn, step, started_at, status,
        args_chars, args_preview, seq_start
      ) VALUES (?, 'direct', ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
      ON CONFLICT(session_id, kind, call_id) DO UPDATE SET
        name=excluded.name, turn=COALESCE(tool_calls.turn, excluded.turn),
        step=COALESCE(tool_calls.step, excluded.step),
        args_chars=COALESCE(tool_calls.args_chars, excluded.args_chars),
        args_preview=COALESCE(tool_calls.args_preview, excluded.args_preview)`)
    this.updateDirect = db.prepare(`
      UPDATE tool_calls SET ended_at=?, duration_ms=?, status=?, is_error=?,
        result_chars=?, result_images=?, result_preview=?, seq_end=COALESCE(seq_end, ?)
      WHERE session_id=? AND kind='direct' AND call_id=?`)
    this.startPtc = db.prepare(`
      INSERT INTO tool_calls (
        session_id, kind, call_id, name, turn, step, root_call_id, parent_call_id,
        started_at, status, args_chars, args_preview, seq_start
      ) VALUES (?, 'ptc', ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)
      ON CONFLICT(session_id, kind, call_id) DO UPDATE SET
        name=excluded.name, turn=COALESCE(tool_calls.turn, excluded.turn),
        step=COALESCE(tool_calls.step, excluded.step),
        root_call_id=excluded.root_call_id, parent_call_id=excluded.parent_call_id,
        args_chars=COALESCE(tool_calls.args_chars, excluded.args_chars),
        args_preview=COALESCE(tool_calls.args_preview, excluded.args_preview)`)
    this.updatePtc = db.prepare(`
      UPDATE tool_calls SET ended_at=?, duration_ms=?, status=?, is_error=?,
        result_chars=?, result_images=?, result_preview=?, seq_end=COALESCE(seq_end, ?)
      WHERE session_id=? AND kind='ptc' AND call_id=?`)
    this.callName = db.prepare(`
      SELECT name, started_at FROM tool_calls
      WHERE session_id=? AND kind='direct' AND call_id=?`)
    this.ptcCall = db.prepare(`
      SELECT started_at FROM tool_calls
      WHERE session_id=? AND kind='ptc' AND call_id=?`)
    this.rootCall = db.prepare(`
      SELECT turn, step FROM tool_calls
      WHERE session_id=? AND kind='direct' AND call_id=?`)
    this.stepStart = db.prepare(`
      SELECT time FROM events WHERE session_id=? AND type='step/start' AND turn=? AND step=?
      ORDER BY seq DESC LIMIT 1`)
    this.turnStart = db.prepare(`
      SELECT time FROM events WHERE session_id=? AND type='turn/start' AND turn=?
      ORDER BY seq DESC LIMIT 1`)
  }

  /** Remove all derived rows for a rewritten/replaced session generation. */
  clearSession(sessionId) {
    this.db.prepare('DELETE FROM events WHERE session_id=?').run(sessionId)
    this.db.prepare('DELETE FROM tool_calls WHERE session_id=?').run(sessionId)
    this.db.prepare('DELETE FROM sessions WHERE id=?').run(sessionId)
    this.db.prepare('DELETE FROM cursors WHERE session_id=?').run(sessionId)
  }

  ingestHeader(sessionId, header, sourcePath) {
    this.upsertSession.run(
      shadow(header.id, sessionId),
      header.cwd ?? null,
      header.parentSession ?? null,
      header.origin ?? null,
      int(header.delegationDepth) ?? 0,
      header.agentPreset ?? null,
      int(header.createdAt),
      sourcePath,
      Date.now(),
    )
  }

  /** Returns true when a new event row was inserted, false for a duplicate. */
  ingestRecord(sessionId, r, sourcePath, stats = {}) {
    if (!r || typeof r !== 'object' || typeof r.type !== 'string') {
      stats.malformed = (stats.malformed ?? 0) + 1
      return false
    }
    if (r.type === 'session') {
      this.ingestHeader(sessionId, r, sourcePath)
      return false
    }
    const seq = int(r.seq)
    if (seq === null) {
      stats.malformed = (stats.malformed ?? 0) + 1
      return false
    }
    const type = r.type
    const d = r.data && typeof r.data === 'object' ? r.data : {}
    const time = int(r.time)
    const now = Date.now()
    const event = {
      turn: null,
      step: null,
      name: null,
      role: null,
      inputClass: null,
      hasUsage: 0,
      tokensIn: null,
      tokensOut: null,
      cacheRead: null,
      cacheWrite: null,
      tokensTotal: null,
      durationMs: null,
      isError: null,
      chars: null,
      summary: '',
      meta: {},
    }
    const max = this.preview

    switch (type) {
      case 'user/message': {
        const info = inspectContent(d.content)
        const sourceKind = shadow(d.source?.kind, 'unknown')
        let kind = sourceKind
        let reportOrigin = null
        if (sourceKind === 'user') {
          const report = /^【([^】]{1,90})】/.exec(info.text.trim())
          if (report && report[1].includes('自动上报')) {
            kind = 'auto-report'
            reportOrigin = report[1]
          }
        }
        event.role = 'user'
        event.inputClass = kind
        event.chars = info.textChars
        event.summary = clip(contentPreview(info, max) || `[${kind}] 非文本消息`, 320)
        event.meta = {
          sourceKind,
          blockTypes: info.types,
          images: info.images,
          reasoningChars: info.reasoningChars,
          ...(reportOrigin ? { reportOrigin } : {}),
        }
        break
      }
      case 'assistant/message': {
        event.turn = int(d.turn)
        event.step = int(d.step)
        event.role = 'assistant'
        const info = inspectContent(d.message?.content)
        event.chars = info.textChars
        event.summary = clip(contentPreview(info, max) || '（空回复）', 320)
        event.meta = {
          provider: d.message?.source?.provider ?? null,
          model: d.message?.source?.model ?? null,
          messageId: d.message?.id ?? null,
          blockTypes: info.types,
          reasoningChars: info.reasoningChars,
          toolCalls: info.toolCalls,
          interrupted: Boolean(d.interrupted),
        }
        this.readUsage(d.usage, event)
        break
      }
      case 'compaction/summary': {
        event.name = 'compaction'
        event.role = 'summary'
        const shadowed = int(d.shadowedTokenCount)
        event.summary = clip(`上下文压缩 · ${d.provider ?? '?'} / ${d.model ?? '?'} · 遮蔽 ${shadowed ?? '?'} tokens`, 320)
        event.meta = {
          compactionId: d.compactionId ?? null,
          provider: d.provider ?? null,
          model: d.model ?? null,
          shadowedTokenCount: shadowed,
          turn: int(d.turn),
        }
        this.readUsage(d.usage, event)
        break
      }
      case 'tool/call': {
        event.turn = int(d.turn)
        event.step = int(d.step)
        event.name = shadow(d.name, '(unknown-tool)')
        const args = inspectArguments(d.arguments)
        event.chars = args.chars
        event.summary = clip(`${event.name} ${args.text}`, 320)
        event.meta = { callId: d.callId ?? null }
        const callId = shadow(d.callId)
        if (callId) {
          this.startDirect.run(
            sessionId, callId, event.name, event.turn, event.step, time,
            args.chars, clip(args.text, max), seq,
          )
        }
        break
      }
      case 'tool/result': {
        event.turn = int(d.turn)
        event.step = int(d.step)
        event.role = 'tool'
        const message = d.message ?? {}
        const callId = shadow(message.toolCallId ?? message.source?.callId)
        const info = inspectContent(message.content)
        const errorText = this.errorText(d.error)
        event.isError = Boolean(message.isError || d.error) ? 1 : 0
        event.chars = info.textChars
        event.summary = clip(errorText || info.text || `工具返回 ${info.textChars} 字符`, 320)
        event.meta = {
          callId,
          blockTypes: info.types,
          images: info.images,
        }
        if (callId) {
          const known = this.callName.get(sessionId, callId)
          event.name = known?.name ?? '(unmatched)'
          const started = known?.started_at ?? time
          const duration = time !== null && started !== null ? Math.max(0, time - started) : null
          let changed = this.updateDirect.run(
            time, duration, event.isError ? 'error' : 'ok', event.isError,
            info.textChars, info.images, clip(errorText || info.text, max), seq, sessionId, callId,
          ).changes
          if (changed === 0) {
            this.startDirect.run(sessionId, callId, event.name, event.turn, event.step, started, null, null, seq)
            changed = this.updateDirect.run(
              time, duration, event.isError ? 'error' : 'ok', event.isError,
              info.textChars, info.images, clip(errorText || info.text, max), seq, sessionId, callId,
            ).changes
          }
          event.durationMs = duration
        }
        break
      }
      case 'tool/ptc-dispatch-start': {
        const callId = shadow(d.subCallId)
        const args = inspectArguments(d.arguments)
        const label = ptcLabel(d)
        const root = this.rootCall.get(sessionId, shadow(d.rootCallId))
        event.name = label
        event.turn = root?.turn ?? null
        event.step = root?.step ?? null
        event.chars = args.chars
        event.summary = clip(`PTC ${label} ${args.text}`, 320)
        event.meta = { rootCallId: d.rootCallId ?? null, parentCallId: d.parentCallId ?? null, subCallId: callId }
        if (callId) {
          this.startPtc.run(
            sessionId, callId, label, event.turn, event.step,
            d.rootCallId ?? null, d.parentCallId ?? null, time,
            args.chars, clip(args.text, max), seq,
          )
        }
        break
      }
      case 'tool/ptc-dispatch': {
        const callId = shadow(d.subCallId)
        const info = inspectContent(d.content)
        const label = ptcLabel(d)
        const known = this.ptcCall.get(sessionId, callId)
        const started = known?.started_at ?? time
        const duration = time !== null && started !== null ? Math.max(0, time - started) : null
        event.name = label
        event.role = 'tool'
        event.isError = d.isError ? 1 : 0
        event.chars = info.textChars
        event.durationMs = duration
        const errorText = this.errorText(d.error)
        event.summary = clip(errorText || info.text || `PTC ${label} 返回 ${info.textChars} 字符`, 320)
        event.meta = {
          rootCallId: d.rootCallId ?? null,
          parentCallId: d.parentCallId ?? null,
          subCallId: callId,
          blockTypes: info.types,
          images: info.images,
        }
        if (callId) {
          this.updatePtc.run(
            time, duration, event.isError ? 'error' : 'ok', event.isError,
            info.textChars, info.images, clip(errorText || info.text, max), seq, sessionId, callId,
          )
        }
        break
      }
      case 'step/start': {
        event.turn = int(d.turn)
        event.step = int(d.step)
        event.summary = `第 ${event.turn ?? '?'} 回合 · 第 ${event.step ?? '?'} 步开始`
        break
      }
      case 'step/end': {
        event.turn = int(d.turn)
        event.step = int(d.step)
        const started = this.stepStart.get(sessionId, event.turn, event.step)?.time
        if (time !== null && started !== null && started !== undefined) {
          event.durationMs = Math.max(0, time - started)
        }
        event.summary = `第 ${event.turn ?? '?'} 回合 · 第 ${event.step ?? '?'} 步结束`
        break
      }
      case 'turn/start': {
        event.turn = int(d.turn)
        event.summary = `第 ${event.turn ?? '?'} 回合开始`
        break
      }
      case 'turn/end': {
        event.turn = int(d.turn)
        const started = this.turnStart.get(sessionId, event.turn)?.time
        if (time !== null && started !== null && started !== undefined) {
          event.durationMs = Math.max(0, time - started)
        }
        event.meta = { reason: d.reason?.kind ?? null, error: this.errorText(d.reason?.error) }
        event.isError = d.reason?.kind === 'error' ? 1 : 0
        event.summary = `第 ${event.turn ?? '?'} 回合结束 · ${d.reason?.kind ?? 'unknown'}`
        if (event.meta.error) event.summary += ` · ${event.meta.error}`
        break
      }
      case 'session/title': {
        const title = clip(d.title, 200)
        this.setTitle.run(title, now, sessionId)
        event.summary = `会话标题：${title}`
        event.meta = { title }
        break
      }
      case 'model/selection': {
        this.setModel.run(d.provider ?? null, d.model ?? null, d.reasoningEffort ?? null, now, sessionId)
        event.summary = `切换模型：${d.provider ?? '?'} / ${d.model ?? '?'} · ${d.reasoningEffort ?? 'default'}`
        event.meta = { provider: d.provider ?? null, model: d.model ?? null, reasoningEffort: d.reasoningEffort ?? null }
        break
      }
      case 'request/context': {
        this.setContext.run(int(d.contextWindow), now, sessionId)
        event.summary = `请求上下文：${d.provider ?? '?'} / ${d.model ?? '?'} · ${d.contextWindow ?? '?'} tokens`
        event.meta = {
          provider: d.provider ?? null, model: d.model ?? null,
          contextWindow: int(d.contextWindow), systemPromptUpdate: d.systemPromptUpdate ?? null,
        }
        break
      }
      case 'job/registered':
      case 'job/settled': {
        event.name = d.kind ?? 'job'
        event.role = 'job'
        const label = clip(d.label ?? d.jobId ?? '', 220)
        event.meta = {
          jobId: d.jobId ?? null, status: d.status ?? null, kind: d.kind ?? null,
          owner: d.owner ?? null, label, startedAt: int(d.startedAt), finishedAt: int(d.finishedAt),
          cause: d.cause ?? null,
          toolCall: d.toolCall ?? null,
        }
        if (type === 'job/settled') {
          event.durationMs = int(d.finishedAt) !== null && int(d.startedAt) !== null
            ? Math.max(0, int(d.finishedAt) - int(d.startedAt)) : null
          event.isError = d.status === 'failed' ? 1 : 0
          event.summary = `后台任务 ${d.status ?? '?'} · ${d.kind ?? '?'} · ${label}`
        } else {
          event.summary = `后台任务登记 · ${d.kind ?? '?'} · ${label}`
        }
        break
      }
      case 'approval/asked': {
        event.role = 'approval'
        event.name = d.toolName ?? 'approval'
        event.summary = `请求授权：${d.toolName ?? '?'} · ${clip(d.reason, 180)}`
        event.meta = { id: d.id ?? null, toolName: d.toolName ?? null, callId: d.callId ?? null }
        break
      }
      case 'approval/decided': {
        event.role = 'approval'
        event.summary = `授权决定：${d.outcome ?? 'unknown'}`
        event.meta = { id: d.id ?? null, outcome: d.outcome ?? null }
        break
      }
      case 'goal/change': {
        event.role = 'control'
        event.summary = `目标变更：${d.operation ?? '?'} · ${d.kind ?? '?'}`
        event.meta = {
          operation: d.operation ?? null, kind: d.kind ?? null, version: int(d.version),
          roundsStarted: int(d.roundsStarted), cleared: Boolean(d.cleared),
        }
        break
      }
      case 'command/run':
      case 'command/done': {
        event.name = d.name ?? 'command'
        event.role = 'command'
        event.summary = type === 'command/run'
          ? `命令：${d.name ?? '?'} ${clip(d.args, 180)}`
          : `命令完成：${d.kind ?? d.name ?? '?'} · ${clip(d.text, 180)}`
        event.meta = { commandId: d.commandId ?? null, name: d.name ?? null, kind: d.kind ?? null }
        break
      }
      case 'compaction/start':
      case 'compaction/end': {
        event.name = 'compaction'
        event.role = 'summary'
        event.summary = `${type === 'compaction/start' ? '压缩开始' : '压缩结束'} · ${d.compactionId ?? ''}`
        event.meta = { compactionId: d.compactionId ?? null, turn: int(d.turn) }
        break
      }
      case 'compaction/prune': {
        event.name = 'compaction'
        event.role = 'summary'
        event.chars = int(d.shadowedTokenCount)
        event.summary = `上下文裁剪：遮蔽 ${d.shadowedTokenCount ?? '?'} tokens，${Array.isArray(d.shadowedSeqs) ? d.shadowedSeqs.length : 0} 条事件`
        event.meta = {
          shadowedTokenCount: int(d.shadowedTokenCount),
          shadowedEvents: Array.isArray(d.shadowedSeqs) ? d.shadowedSeqs.length : 0,
        }
        break
      }
      case 'web/deepseek-search-llm-request': {
        event.name = 'web-search'
        event.role = 'request'
        event.summary = `联网搜索模型请求：${d.endpoint ?? '?'} ${d.apiVersion ?? ''}`.trim()
        event.meta = { endpoint: d.endpoint ?? null, apiVersion: d.apiVersion ?? null }
        break
      }
      case 'session/title-llm-request': {
        event.name = 'title-llm'
        event.role = 'request'
        event.summary = `标题生成模型请求：${d.titleProvider ?? d.route?.provider ?? '?'}`
        event.meta = { route: d.route ?? null, titleProvider: d.titleProvider ?? null }
        break
      }
      case 'assistant/attempt': {
        event.turn = int(d.turn)
        event.step = int(d.step)
        event.role = 'assistant'
        event.summary = '模型请求尝试（非最终用量事件）'
        event.meta = { turn: event.turn, step: event.step, streamChunks: Array.isArray(d.stream) ? d.stream.length : 0 }
        break
      }
      case 'agent/inbox/spliced': {
        const inserted = Array.isArray(d.inserted) ? d.inserted : []
        event.chars = inserted.length
        event.summary = `消息入队/插入：${inserted.length} 条${d.outcome ? ` · ${d.outcome}` : ''}`
        event.meta = {
          inserted: inserted.length,
          insertedSources: inserted.slice(0, 8).map((m) => m?.source?.kind ?? 'unknown'),
          outcome: d.outcome ?? null,
        }
        break
      }
      default: {
        event.summary = clip(type, 240)
        if (d && Object.keys(d).length > 0) {
          event.meta = { keys: Object.keys(d).slice(0, 24) }
        }
      }
    }

    const changed = this.insertEvent.run(
      sessionId, seq, type, time, event.turn, event.step, event.name, event.role, event.inputClass,
      event.hasUsage, event.tokensIn, event.tokensOut, event.cacheRead, event.cacheWrite,
      event.tokensTotal, event.durationMs, event.isError, event.chars, event.summary,
      compactJson(event.meta),
    ).changes
    if (changed === 0) return false
    this.touchSession.run(time, now, sessionId)
    return true
  }

  readUsage(usage, event) {
    if (!usage || typeof usage !== 'object') return
    const tokensIn = int(usage.inputTokens)
    const tokensOut = int(usage.outputTokens)
    const cacheRead = int(usage.cacheReadTokens)
    const cacheWrite = int(usage.cacheWriteTokens)
    const explicitTotal = int(usage.totalTokens)
    const fields = [tokensIn, tokensOut, cacheRead, cacheWrite]
    if (fields.every((value) => value === null) && explicitTotal === null) return
    event.hasUsage = 1
    event.tokensIn = tokensIn ?? 0
    event.tokensOut = tokensOut ?? 0
    event.cacheRead = cacheRead ?? 0
    event.cacheWrite = cacheWrite ?? 0
    event.tokensTotal = explicitTotal ?? (event.tokensIn + event.tokensOut + event.cacheRead + event.cacheWrite)
  }

  errorText(error) {
    if (!error) return ''
    if (typeof error === 'string') return clip(error, 240)
    if (typeof error !== 'object') return String(error)
    return clip([error.name, error.code, error.message].filter(Boolean).join(' · '), 240)
  }
}

function ptcLabel(d) {
  const base = shadow(d.name, 'ptc')
  const method = d.arguments && typeof d.arguments === 'object'
    ? (d.arguments.method ?? d.arguments.name ?? null)
    : null
  return method ? `${base}:${shadow(method)}` : base
}
