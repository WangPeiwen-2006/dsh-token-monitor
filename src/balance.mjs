import fs from 'node:fs'
import { normalizeBalance, safeError } from './util.mjs'

/**
 * Reads only the named reference from the top-level `refs` block of DSH's
 * local credentials store. The value is returned to the HTTP client in memory
 * and is never logged, persisted, or included in API responses.
 */
export function credentialFromStore(yaml, keyName) {
  const lines = String(yaml ?? '').split(/\r?\n/)
  let inRefs = false
  let refsIndent = 0
  for (const line of lines) {
    if (!inRefs) {
      const header = /^(\s*)refs:\s*(?:#.*)?$/.exec(line)
      if (header) {
        inRefs = true
        refsIndent = header[1].length
      }
      continue
    }
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue
    const indent = line.length - line.trimStart().length
    if (indent <= refsIndent) break
    const match = /^\s+(?:-\s+)?(["']?)([A-Za-z0-9_]+)\1:\s*(.*?)\s*$/.exec(line)
    if (!match || match[2] !== keyName) continue
    let value = match[3]
    if (value.startsWith("'") && value.endsWith("'")) {
      value = value.slice(1, -1).replace(/''/g, "'")
    } else if (value.startsWith('"') && value.endsWith('"')) {
      try { value = JSON.parse(value) } catch { value = value.slice(1, -1) }
    } else {
      value = value.replace(/\s+#.*$/, '').trim()
    }
    return value || null
  }
  return null
}

export function resolveDeepSeekKey(config, options = {}) {
  const env = options.env ?? process.env
  const keyName = config.apiKeyEnv ?? 'DEEPSEEK_API_KEY'
  try {
    const yaml = fs.readFileSync(config.credentialsFile, 'utf8')
    const stored = credentialFromStore(yaml, keyName)
    if (stored) return { key: stored, source: `DSH 凭据存储 refs.${keyName}` }
  } catch {
    // An absent/unreadable store is reported below; fall back to the environment.
  }
  const fromEnv = env[keyName]
  if (typeof fromEnv === 'string' && fromEnv.trim()) {
    return { key: fromEnv.trim(), source: `环境变量 ${keyName}` }
  }
  return { key: null, source: '未找到（DSH refs 与环境变量均无）' }
}

export class BalanceService {
  constructor(db, config, options = {}) {
    this.db = db
    this.config = config
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch
    this.now = options.now ?? Date.now
    this.environment = options.env ?? process.env
    this.timer = null
    this.pending = null
    this.refreshing = false
    this.state = {
      startedAt: null,
      lastAttemptAt: null,
      lastAttemptOk: null,
      lastSuccessAt: null,
      lastError: null,
      latencyMs: null,
      credentialSource: '未检查',
      configured: false,
      disabled: Boolean(config.disableBalance),
      refreshing: false,
    }
  }

  start() {
    if (this.timer || this.config.disableBalance) return
    this.state.startedAt = this.now()
    this.pending = this.refreshOnce()
    this.timer = setInterval(() => { void this.refreshOnce() }, this.config.balanceIntervalMs)
  }

  async stop() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    if (this.pending) await this.pending.catch(() => {})
  }

  refreshOnce() {
    if (this.config.disableBalance) return Promise.resolve()
    if (this.refreshing) return this.pending
    this.refreshing = true
    this.state.refreshing = true
    this.pending = this.doRefresh().finally(() => {
      this.refreshing = false
      this.state.refreshing = false
    })
    return this.pending
  }

  async doRefresh() {
    const fetchedAt = this.now()
    const started = this.now()
    let key = null
    let keySource = '未检查'
    try {
      const resolved = resolveDeepSeekKey(this.config, { env: this.environment })
      key = resolved.key
      keySource = resolved.source
      this.state.credentialSource = keySource
      this.state.configured = Boolean(key)
      if (!key) throw new Error(`未找到 ${this.config.apiKeyEnv}；请确认 DSH 已配置该 API`)

      const url = new URL(this.config.balanceUrl)
      if (!['https:', 'http:'].includes(url.protocol)) throw new Error('余额接口只接受 HTTP(S)')
      const response = await this.fetchImpl(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${key}`,
          Accept: 'application/json',
          'User-Agent': 'dsh-account-monitor/1.0',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(this.config.balanceTimeoutMs),
      })
      const text = await response.text()
      if (!response.ok) throw new Error(`余额接口返回 HTTP ${response.status}`)
      let payload
      try { payload = JSON.parse(text) } catch { throw new Error('余额接口返回的不是有效 JSON') }
      const normalized = normalizeBalance(payload)
      const latency = this.now() - started
      this.db.prepare(`
        INSERT INTO balance_samples(fetched_at, ok, http_status, is_available, balances_json, error, latency_ms)
        VALUES (?, 1, ?, ?, ?, NULL, ?)
      `).run(fetchedAt, response.status, normalized.is_available ? 1 : 0, JSON.stringify(normalized.balance_infos), latency)
      this.state.lastAttemptAt = fetchedAt
      this.state.lastAttemptOk = true
      this.state.lastSuccessAt = fetchedAt
      this.state.lastError = null
      this.state.latencyMs = latency
    } catch (error) {
      const latency = this.now() - started
      const message = safeError(error, [key])
      this.db.prepare(`
        INSERT INTO balance_samples(fetched_at, ok, http_status, is_available, balances_json, error, latency_ms)
        VALUES (?, 0, NULL, NULL, NULL, ?, ?)
      `).run(fetchedAt, message, latency)
      this.state.lastAttemptAt = fetchedAt
      this.state.lastAttemptOk = false
      this.state.lastError = message
      this.state.latencyMs = latency
    }
  }
}
