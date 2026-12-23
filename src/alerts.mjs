import { DAY_MS, HOUR_MS, localDayBounds } from './util.mjs'

function n(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function fmt(value) {
  return Math.round(n(value)).toLocaleString('en-US')
}

/**
 * Deterministic threshold alerts. No model is invoked and no report is injected
 * into a conversation; alerts exist only in the monitor's own API/dashboard.
 */
export function computeAlerts(db, config, snapshot, now = Date.now()) {
  const t = config.thresholds ?? {}
  const offset = snapshot.range.offsetMinutes
  const alerts = []
  const add = (severity, code, title, detail, value, threshold, unit = '') => {
    alerts.push({ severity, code, title, detail, value, threshold, unit })
  }
  const day = localDayBounds(now, offset)
  const daily = db.prepare(`
    SELECT COALESCE(SUM(tokens_total),0) AS total,
      COALESCE(SUM(tokens_in),0) AS input_tokens,
      COALESCE(SUM(tokens_cache_read),0) AS cache_read_tokens
    FROM events WHERE has_usage=1 AND time BETWEEN ? AND ?
  `).get(day.from, day.to)
  const dailyTotal = n(daily.total)
  if (Number(t.dailyTokens) > 0 && dailyTotal >= Number(t.dailyTokens)) {
    add(dailyTotal >= 2 * Number(t.dailyTokens) ? 'critical' : 'warn', 'daily_tokens',
      '今日 token 用量超过阈值',
      `今日累计 ${fmt(dailyTotal)} tokens；阈值 ${fmt(t.dailyTokens)}。`,
      dailyTotal, Number(t.dailyTokens), 'tokens')
  }
  const hourly = db.prepare('SELECT COALESCE(SUM(tokens_total),0) AS total FROM events WHERE has_usage=1 AND time BETWEEN ? AND ?')
    .get(now - HOUR_MS, now)
  if (Number(t.hourlyTokens) > 0 && n(hourly.total) >= Number(t.hourlyTokens)) {
    add(n(hourly.total) >= 2 * Number(t.hourlyTokens) ? 'critical' : 'warn', 'hourly_tokens',
      '最近 1 小时 token 用量超过阈值',
      `最近 60 分钟累计 ${fmt(hourly.total)} tokens；阈值 ${fmt(t.hourlyTokens)}。`,
      n(hourly.total), Number(t.hourlyTokens), 'tokens')
  }
  if (Number(t.cacheShare) > 0 && dailyTotal >= Number(t.cacheShareMinTokens || 0)) {
    const share = n(daily.cache_read_tokens) / dailyTotal
    if (share >= Number(t.cacheShare)) {
      add('info', 'cache_share', '缓存重读占比偏高',
        `今日缓存重读占 ${(share * 100).toFixed(2)}%，对应 ${fmt(daily.cache_read_tokens)} 个重读 tokens。该指标只描述 token 结构，不等于账单金额。`,
        share, Number(t.cacheShare))
    }
  }
  if (Number(t.maxSingleStep) > 0) {
    const row = db.prepare(`
      SELECT tokens_total, session_id, time FROM events
      WHERE type='assistant/message' AND has_usage=1 AND time BETWEEN ? AND ?
      ORDER BY tokens_total DESC LIMIT 1
    `).get(now - DAY_MS, now)
    if (row && n(row.tokens_total) >= Number(t.maxSingleStep)) {
      add('warn', 'single_step_tokens', '单个模型步骤用量异常高',
        `最近 24 小时最大单步 ${fmt(row.tokens_total)} tokens（会话 ${row.session_id}）。`,
        n(row.tokens_total), Number(t.maxSingleStep), 'tokens')
    }
  }
  if (Number(t.repeatToolErrors) > 0) {
    const since = now - Math.max(1, Number(t.repeatToolErrorMinutes) || 30) * 60_000
    const rows = db.prepare(`
      SELECT session_id, name, COUNT(*) AS count FROM tool_calls
      WHERE is_error=1 AND started_at >= ? GROUP BY session_id, name
      HAVING COUNT(*) >= ? ORDER BY count DESC LIMIT 5
    `).all(since, Number(t.repeatToolErrors))
    for (const row of rows) {
      add('warn', 'repeat_tool_errors', '同一工具反复失败',
        `${Math.round((now - since) / 60_000)} 分钟内 ${row.name} 在会话 ${row.session_id} 失败 ${row.count} 次。`,
        n(row.count), Number(t.repeatToolErrors), '次')
    }
  }
  if (Number(t.maxDirectToolCallsPerTurn) > 0) {
    const row = db.prepare(`
      SELECT session_id, turn, COUNT(*) AS count FROM tool_calls
      WHERE kind='direct' AND turn IS NOT NULL AND started_at BETWEEN ? AND ?
      GROUP BY session_id, turn ORDER BY count DESC LIMIT 1
    `).get(now - DAY_MS, now)
    if (row && n(row.count) >= Number(t.maxDirectToolCallsPerTurn)) {
      add('warn', 'tool_calls_per_turn', '单回合直接工具调用过多',
        `最近 24 小时会话 ${row.session_id} 第 ${row.turn} 回合有 ${row.count} 次直接工具调用。`,
        n(row.count), Number(t.maxDirectToolCallsPerTurn), '次')
    }
  }
  if (Number(t.pendingToolMinutes) > 0) {
    const cutoff = now - Number(t.pendingToolMinutes) * 60_000
    const row = db.prepare(`
      SELECT COUNT(*) AS count FROM tool_calls WHERE status='pending' AND started_at < ?
    `).get(cutoff)
    if (n(row.count) > 0) {
      add('warn', 'pending_tools', '存在长时间未闭合的工具调用',
        `${row.count} 次工具调用超过 ${t.pendingToolMinutes} 分钟仍无结果，可能是进程崩溃或日志尚未落盘。`,
        n(row.count), 0, '次')
    }
  }
  const recentCollectorErrors = (snapshot.health?.collector?.errors ?? []).filter((e) => now - e.time < 10 * 60_000)
  if (recentCollectorErrors.length > 0) {
    add('warn', 'collector_errors', '采集器遇到日志异常',
      `最近 10 分钟有 ${recentCollectorErrors.length} 条采集错误：${recentCollectorErrors[0].message}`,
      recentCollectorErrors.length, 0, '条')
  }
  const bal = snapshot.balance
  if (!config.disableBalance && bal.state?.lastAttemptOk === false) {
    add('warn', 'balance_error', '余额接口刷新失败',
      `${bal.state.lastError ?? '未知错误'}${bal.lastSuccess ? `；当前展示的是 ${new Date(bal.lastSuccess.fetchedAt).toLocaleString('zh-CN')} 的成功结果。` : ''}`,
      null, null)
  }
  const latestOk = bal.latest?.ok ? bal.latest : null
  if (latestOk) {
    const preferred = config.pricing?.currency ?? 'CNY'
    const wallet = latestOk.balances.find((w) => w.currency === preferred)
      ?? latestOk.balances.find((w) => w.currency === 'CNY') ?? latestOk.balances[0]
    if (!latestOk.isAvailable) {
      add('critical', 'balance_unavailable', 'API 账户当前不可用',
        'DeepSeek 余额接口返回 is_available=false，请检查余额或账户状态。', 0, null)
    }
    if (wallet && Number(t.lowBalance) > 0) {
      const total = Number(wallet.total_balance)
      if (Number.isFinite(total) && total < Number(t.lowBalance)) {
        add('warn', 'low_balance', '账户余额低于阈值',
          `${wallet.currency} 总余额 ${wallet.total_balance}，低于设定阈值 ${t.lowBalance}。`,
          total, Number(t.lowBalance), wallet.currency)
      }
    }
  }
  const rank = { critical: 0, warn: 1, info: 2 }
  return alerts.sort((a, b) => rank[a.severity] - rank[b.severity])
}
