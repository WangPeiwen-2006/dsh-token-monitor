import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import zlib from 'node:zlib'
import { defaultConfig } from '../src/config.mjs'

export function makeTempDir(prefix = 'dsh-monitor-test-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

export function testConfig(tmp, override = {}) {
  const base = defaultConfig(tmp)
  const cfg = {
    ...base,
    sessionsDir: path.join(tmp, 'sessions'),
    credentialsFile: path.join(tmp, '.credentials.yaml'),
    dataDir: path.join(tmp, 'data'),
    dbFile: path.join(tmp, 'data', 'monitor.db'),
    disableBalance: true,
    thresholds: {
      ...base.thresholds,
      dailyTokens: 0, hourlyTokens: 0, cacheShare: 0, maxSingleStep: 0,
      repeatToolErrors: 0, maxDirectToolCallsPerTurn: 0, pendingToolMinutes: 0,
      lowBalance: 0,
    },
    ...override,
  }
  if (override.thresholds) cfg.thresholds = { ...base.thresholds, ...override.thresholds }
  fs.mkdirSync(cfg.sessionsDir, { recursive: true })
  fs.mkdirSync(cfg.dataDir, { recursive: true })
  return cfg
}

export function frame(records) {
  const text = records.map((r) => JSON.stringify(r)).join('\n') + '\n'
  return zlib.zstdCompressSync(Buffer.from(text, 'utf8'))
}

export function sessionPath(config, sessionId, compressed = true) {
  const dir = path.join(config.sessionsDir, '--proj--', sessionId)
  fs.mkdirSync(dir, { recursive: true })
  return path.join(dir, compressed ? 'session.v4.jsonl.zstd' : 'session.v4.jsonl')
}

export function buildFixture(now = Date.now()) {
  const sid = 'session-11111111-2222-3333-4444-555555555555'
  const base = now - 3_600_000
  const records = []
  let seq = 0
  const add = (type, offset, data, extra = {}) => {
    records.push({ type, seq: seq++, time: base + offset, data, ...extra })
  }
  const header = {
    type: 'session', version: 4, id: sid, createdAt: base - 1000,
    cwd: 'C:\\work\\demo', isSeeded: false, delegationDepth: 0, agentPreset: 'standard',
  }
  records.push(header)
  add('model/selection', 10, { provider: 'deepseek-official', model: 'deepseek-flash', reasoningEffort: 'low' })
  add('request/context', 20, { provider: 'deepseek-official', model: 'deepseek-flash', contextWindow: 1048576 })
  add('session/title', 25, { title: '离线夹具会话', source: { kind: 'test' } })
  add('user/message', 100, {
    role: 'user', id: 'u1', source: { kind: 'user', rpcId: 'r1', clientTimeZone: 'Asia/Shanghai' },
    content: [{ type: 'text', text: '请分析这个问题' }],
  })
  add('user/message', 110, {
    role: 'user', id: 'u2', source: { kind: 'runtime-context', form: 'full' },
    content: [{ type: 'text', text: '合成运行时上下文' }],
  })
  add('user/message', 120, {
    role: 'user', id: 'u3', source: { kind: 'schedule' },
    content: [{ type: 'text', text: '定时输入，不是真实用户输入' }],
  })
  add('user/message', 125, {
    role: 'user', id: 'u4', source: { kind: 'user', rpcId: 'r2', clientTimeZone: 'Asia/Shanghai' },
    content: [{ type: 'text', text: '【Qoder 监控 · 自动上报】这是监控自动上报，不是用户亲口输入。' }],
  })
  add('turn/start', 130, { turn: 1 })
  add('step/start', 140, { turn: 1, step: 1 })
  add('assistant/message', 200, {
    turn: 1, step: 1,
    message: {
      role: 'assistant', id: 'a1', source: { kind: 'model', provider: 'deepseek-official', model: 'deepseek-flash' },
      content: [{ type: 'text', text: '好的，我先读文件。' }],
    },
    usage: { inputTokens: 100, outputTokens: 20, cacheReadTokens: 300, cacheWriteTokens: 5, totalTokens: 425 },
  })
  add('tool/call', 300, { turn: 1, step: 1, callId: 'call_read', name: 'read', arguments: '{"path":"a.txt"}' })
  add('tool/result', 350, {
    turn: 1, step: 1,
    message: { role: 'tool', source: { kind: 'tool', callId: 'call_read' }, toolCallId: 'call_read', isError: false, content: [{ type: 'text', text: 'x'.repeat(40) }] },
  })
  add('tool/call', 360, { turn: 1, step: 1, callId: 'call_patch', name: 'apply_patch', arguments: '{"patch":"*** Begin Patch"}' })
  add('tool/result', 430, {
    turn: 1, step: 1, error: { name: 'PatchError', code: 'PATCH_FAILED' },
    message: { role: 'tool', source: { kind: 'tool', callId: 'call_patch' }, toolCallId: 'call_patch', isError: true, content: [{ type: 'text', text: 'patch failed' }] },
  })
  add('tool/call', 500, { turn: 1, step: 1, callId: 'call_root', name: 'cua_run_code', arguments: '{"code":"await cua.click()"}' })
  add('tool/ptc-dispatch-start', 510, {
    rootCallId: 'call_root', parentCallId: 'call_root', subCallId: 'sub_click_1', name: 'cua',
    arguments: { method: 'click', params: { x: 10, y: 20 } },
  })
  add('tool/ptc-dispatch', 590, {
    rootCallId: 'call_root', parentCallId: 'call_root', subCallId: 'sub_click_1', name: 'cua',
    arguments: { method: 'click', params: { x: 10, y: 20 } }, isError: false,
    content: [{ type: 'text', text: 'click ok' }],
  })
  add('tool/result', 600, {
    turn: 1, step: 1,
    message: { role: 'tool', source: { kind: 'tool', callId: 'call_root' }, toolCallId: 'call_root', isError: false, content: [{ type: 'text', text: 'cua root done' }] },
  })
  add('assistant/message', 700, {
    turn: 1, step: 2,
    message: {
      role: 'assistant', id: 'a2', source: { kind: 'model', provider: 'deepseek-official', model: 'deepseek-flash' },
      content: [{ type: 'text', text: '第二步回复' }],
    },
    usage: { inputTokens: 50, outputTokens: 10, cacheReadTokens: 1000, cacheWriteTokens: 0, totalTokens: 1060 },
  })
  add('assistant/message', 800, {
    turn: 1, step: 3,
    message: {
      role: 'assistant', id: 'a3', source: { kind: 'model', provider: 'deepseek-official', model: 'deepseek-flash' },
      content: [{ type: 'text', text: '没有 usage 的回复' }],
    },
  })
  add('compaction/summary', 900, {
    compactionId: 'c1', provider: 'deepseek-official', model: 'deepseek-flash', llmStreamCall: true,
    shadowedTokenCount: 2000, summary: 'should not be stored', rawOutput: 'should not be stored',
    usage: { inputTokens: 200, outputTokens: 30, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 230 },
  })
  add('step/end', 1100, { turn: 1, step: 1 })
  add('turn/end', 1120, { turn: 1, reason: { kind: 'completed' } })
  return { sid, records, base }
}

export function nextTurnFixture(sid, now = Date.now(), startSeq = 100) {
  const base = now - 10_000
  let seq = startSeq
  const records = []
  const add = (type, offset, data) => records.push({ type, seq: seq++, time: base + offset, data })
  add('turn/start', 10, { turn: 2 })
  add('step/start', 20, { turn: 2, step: 1 })
  add('assistant/message', 120, {
    turn: 2, step: 1,
    message: { role: 'assistant', id: 'a4', source: { kind: 'model', provider: 'deepseek-official', model: 'deepseek-flash' }, content: [{ type: 'text', text: '增量追加成功' }] },
    usage: { inputTokens: 1, outputTokens: 2, cacheReadTokens: 3, cacheWriteTokens: 4, totalTokens: 10 },
  })
  add('step/end', 220, { turn: 2, step: 1 })
  add('turn/end', 230, { turn: 2, reason: { kind: 'completed' } })
  return { records }
}
