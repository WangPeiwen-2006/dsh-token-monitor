import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import test from 'node:test'
import { BalanceService, credentialFromStore } from '../src/balance.mjs'
import { LogCollector } from '../src/collector.mjs'
import { loadConfig } from '../src/config.mjs'
import { MonitorDB } from '../src/db.mjs'
import { scanZstdFrames } from '../src/log-reader.mjs'
import { OFFICIAL_MODEL_PRICES, computeCosts, officialPricingConfig, pricingPeriod } from '../src/pricing.mjs'
import { buildSnapshot } from '../src/queries.mjs'
import { createMonitorServer } from '../src/server.mjs'
import { buildFixture, frame, makeTempDir, nextTurnFixture, sessionPath, testConfig } from './helpers.mjs'

test('Zstandard frame scanner stops at torn tail and consumes complete frames only', () => {
  const a = frame([{ type: 'session', id: 's', version: 4, createdAt: 1, isSeeded: false, delegationDepth: 0 }])
  const b = frame([{ type: 'turn/start', seq: 0, time: 2, data: { turn: 1 } }])
  const full = Buffer.concat([a, b])
  const complete = scanZstdFrames(full)
  assert.equal(complete.frames.length, 2)
  assert.equal(complete.consumed, full.length)
  assert.equal(complete.torn, false)
  const torn = scanZstdFrames(full.subarray(0, full.length - 2))
  assert.equal(torn.frames.length, 1)
  assert.equal(torn.consumed, a.length)
  assert.equal(torn.torn, true)
})

test('a briefly unreadable appended frame is retried without a false persistent error', async () => {
  const tmp = makeTempDir()
  const now = Date.now()
  const config = testConfig(tmp)
  const fixture = buildFixture(now)
  const file = sessionPath(config, fixture.sid)
  const goodFrame = frame(fixture.records)
  const transientBadFrame = Buffer.from(goodFrame)
  transientBadFrame[transientBadFrame.length - 1] ^= 0xff // corrupt only the frame checksum
  fs.writeFileSync(file, transientBadFrame)
  const db = new MonitorDB(config.dbFile)
  const collector = new LogCollector(db, config)
  await collector.scanOnce()
  assert.equal(collector.state.errors.length, 0)
  let snap = buildSnapshot(db, config, collector, { state: { disabled: true } }, {
    from: fixture.base - 5000, to: now + 5000,
  })
  assert.equal(snap.totals.totalTokens, 0)
  // The writer finishes the frame before the retry interval has elapsed.
  fs.writeFileSync(file, goodFrame)
  await collector.scanOnce()
  assert.equal(collector.state.errors.length, 0)
  snap = buildSnapshot(db, config, collector, { state: { disabled: true } }, {
    from: fixture.base - 5000, to: now + 5000,
  })
  assert.equal(snap.totals.totalTokens, 1715)
  assert.equal(collector.state.parseErrorsTotal, 0)
  db.close()
})

test('collector tails frames, ignores torn tails, de-duplicates and keeps facts exact', async () => {
  const tmp = makeTempDir()
  const now = Date.now()
  const config = testConfig(tmp)
  const fixture = buildFixture(now)
  const file = sessionPath(config, fixture.sid)
  // Split the fixture across frames, including a frame carrying several records.
  fs.writeFileSync(file, Buffer.concat([
    frame(fixture.records.slice(0, 6)),
    frame(fixture.records.slice(6, 15)),
    frame(fixture.records.slice(15)),
  ]))
  const db = new MonitorDB(config.dbFile)
  const collector = new LogCollector(db, config)
  await collector.scanOnce()
  let snap = buildSnapshot(db, config, collector, { state: { disabled: true } }, {
    from: fixture.base - 5000, to: now + 5000, eventLimit: 200,
  })
  assert.equal(snap.totals.totalTokens, 1715)
  assert.equal(snap.totals.inputTokens, 350)
  assert.equal(snap.totals.cacheReadTokens, 1300)
  assert.equal(snap.totals.cacheWriteTokens, 5)
  assert.equal(snap.totals.outputTokens, 60)
  assert.equal(snap.totals.assistantMessages, 3)
  assert.equal(snap.totals.assistantMessagesWithUsage, 2)
  assert.equal(snap.totals.assistantMessagesMissingUsage, 1)
  assert.equal(snap.totals.compactions, 1)
  assert.equal(snap.totals.compactionTokens, 230)
  assert.equal(snap.totals.realUserMessages, 1)
  assert.equal(snap.totals.syntheticUserMessages, 3)
  assert.equal(snap.totals.userRoleMessages, 4)
  assert.equal(snap.totals.turns, 1)
  assert.equal(snap.totals.directToolCalls, 3)
  assert.equal(snap.totals.directToolErrors, 1)
  assert.equal(snap.totals.nestedPtcCalls, 1)
  assert.equal(snap.totals.nestedPtcErrors, 0)
  assert.equal(snap.totals.directToolResultChars, 40 + 12 + 13)
  assert.equal(snap.totals.nestedPtcResultChars, 8)
  assert.equal(snap.sessions[0].title, '离线夹具会话')
  assert.equal(snap.sessions[0].modelName, 'deepseek-flash')
  assert.equal(snap.sessions[0].contextWindow, 1048576)
  assert.deepEqual(snap.inputClasses.map((x) => [x.class, x.count]).sort(), [['auto-report', 1], ['runtime-context', 1], ['schedule', 1], ['user', 1]])
  const ptc = snap.tools.find((x) => x.kind === 'ptc')
  assert.equal(ptc.name, 'cua:click')
  assert.equal(ptc.calls, 1)
  assert.equal(ptc.avgDurationMs, 80)
  const read = snap.tools.find((x) => x.kind === 'direct' && x.name === 'read')
  assert.equal(read.avgDurationMs, 50)
  assert.equal(read.errors, 0)
  const patch = snap.tools.find((x) => x.name === 'apply_patch')
  assert.equal(patch.errors, 1)
  assert.equal(patch.avgDurationMs, 70)
  assert.equal(snap.totals.cacheReadTokens / snap.totals.totalTokens, 1300 / 1715)
  const firstCount = snap.totals.eventCount
  const rawSummary = db.db.prepare("SELECT summary FROM events WHERE type='compaction/summary'").get().summary
  assert.match(rawSummary, /上下文压缩/)
  assert.doesNotMatch(rawSummary, /should not be stored/)
  assert.equal(db.db.prepare("SELECT COUNT(*) AS c FROM events WHERE summary LIKE '%should not be stored%'").get().c, 0)

  // Exact duplicate re-read must not double count.
  const seqBefore = snap.totals.eventCount
  await collector.scanOnce()
  snap = buildSnapshot(db, config, collector, { state: { disabled: true } }, { from: fixture.base - 5000, to: now + 5000 })
  assert.equal(snap.totals.eventCount, seqBefore)
  assert.equal(snap.totals.totalTokens, 1715)

  // Append the next turn, then append a torn prefix of a third frame, then finish it.
  const next = nextTurnFixture(fixture.sid, now, 200)
  const added = frame(next.records)
  fs.appendFileSync(file, added)
  await collector.scanOnce()
  let after = buildSnapshot(db, config, collector, { state: { disabled: true } }, { from: fixture.base - 5000, to: now + 5000 })
  assert.equal(after.totals.totalTokens, 1725)
  assert.equal(after.totals.turns, 2)
  assert.equal(after.totals.assistantMessages, 4)
  assert.equal(after.totals.eventCount, firstCount + next.records.length)
  const countBeforeTorn = after.totals.eventCount
  const more = nextTurnFixture(fixture.sid, now, 300)
  more.records = more.records.map((r, i) => ({ ...r, time: (now + 1000 + i), data: { ...r.data, turn: 3 } }))
  const extra = frame(more.records)
  fs.appendFileSync(file, extra.subarray(0, extra.length - 4))
  await collector.scanOnce()
  after = buildSnapshot(db, config, collector, { state: { disabled: true } }, { from: fixture.base - 5000, to: now + 10_000 })
  assert.equal(after.totals.eventCount, countBeforeTorn)
  fs.appendFileSync(file, extra.subarray(extra.length - 4))
  await collector.scanOnce()
  after = buildSnapshot(db, config, collector, { state: { disabled: true } }, { from: fixture.base - 5000, to: now + 10_000 })
  assert.equal(after.totals.eventCount, countBeforeTorn + more.records.length)
  assert.equal(after.totals.totalTokens, 1735)
  assert.equal(after.totals.turns, 3)
  assert.equal(after.health.collector.parseErrorsTotal, 0)
  assert.equal(after.health.collector.errors.length, 0)
  db.close()
})

test('uncompressed JSONL v4 logs use complete newline-terminated lines', async () => {
  const tmp = makeTempDir()
  const now = Date.now()
  const config = testConfig(tmp)
  const fixture = buildFixture(now)
  const file = sessionPath(config, fixture.sid, false)
  const lines = fixture.records.map((r) => JSON.stringify(r))
  const last = lines.pop()
  fs.writeFileSync(file, lines.join('\n') + '\n' + last.slice(0, 20))
  const db = new MonitorDB(config.dbFile)
  const collector = new LogCollector(db, config)
  await collector.scanOnce()
  let snap = buildSnapshot(db, config, collector, { state: { disabled: true } }, {
    from: fixture.base - 5000, to: now + 5000,
  })
  // The final incomplete line (turn/end) is not consumed yet; all earlier events are.
  assert.equal(snap.totals.totalTokens, 1715)
  assert.equal(snap.totals.turns, 1)
  assert.equal(snap.health.collector.parseErrorsTotal, 0)
  const before = snap.totals.eventCount
  fs.appendFileSync(file, last.slice(20) + '\n')
  await collector.scanOnce()
  snap = buildSnapshot(db, config, collector, { state: { disabled: true } }, {
    from: fixture.base - 5000, to: now + 5000,
  })
  assert.equal(snap.totals.eventCount, before + 1)
  assert.equal(snap.totals.turnErrors, 0)
  db.close()
})

test('official pricing schedule separates Beijing weekday peak, off-peak, weekend and holidays', () => {
  const pricing = officialPricingConfig()
  assert.equal(pricingPeriod(Date.parse('2026-12-23T09:00:00+08:00'), pricing), 'peak')
  assert.equal(pricingPeriod(Date.parse('2026-12-23T10:30:00+08:00'), pricing), 'peak')
  assert.equal(pricingPeriod(Date.parse('2026-12-23T12:00:00+08:00'), pricing), 'offPeak')
  assert.equal(pricingPeriod(Date.parse('2026-12-23T14:00:00+08:00'), pricing), 'peak')
  assert.equal(pricingPeriod(Date.parse('2026-12-23T17:59:59+08:00'), pricing), 'peak')
  assert.equal(pricingPeriod(Date.parse('2026-12-23T18:00:00+08:00'), pricing), 'offPeak')
  assert.equal(pricingPeriod(Date.parse('2026-12-26T10:30:00+08:00'), pricing), 'offPeak')
  assert.equal(pricingPeriod(Date.parse('2026-12-23T10:30:00+08:00'), { ...pricing, holidays: ['2026-12-23'] }), 'offPeak')
  assert.deepEqual(OFFICIAL_MODEL_PRICES['deepseek-flash'].inputPerM, { offPeak: 1, peak: 2 })
  assert.deepEqual(OFFICIAL_MODEL_PRICES['deepseek-flash'].cacheReadPerM, { offPeak: 0.02, peak: 0.04 })
  assert.deepEqual(OFFICIAL_MODEL_PRICES['deepseek-flash'].outputPerM, { offPeak: 4, peak: 8 })
  assert.deepEqual(OFFICIAL_MODEL_PRICES['deepseek-v4-pro'].inputPerM, { offPeak: 4.5, peak: 9 })
  assert.deepEqual(OFFICIAL_MODEL_PRICES['deepseek-v4-pro'].cacheReadPerM, { offPeak: 0.15, peak: 0.30 })
  assert.deepEqual(OFFICIAL_MODEL_PRICES['deepseek-v4-pro'].outputPerM, { offPeak: 13.5, peak: 27 })
  const loaded = loadConfig({ cwd: process.cwd() })
  assert.deepEqual(loaded.pricing.models, OFFICIAL_MODEL_PRICES)
  const partial = loadConfig({
    cwd: process.cwd(),
    override: { pricing: { models: { 'deepseek-flash': { inputPerM: { peak: 3 } } } } },
  })
  assert.deepEqual(partial.pricing.models['deepseek-flash'].inputPerM, { offPeak: 1, peak: 3 })
  assert.deepEqual(partial.pricing.models['deepseek-flash'].outputPerM, { offPeak: 4, peak: 8 })
  assert.deepEqual(partial.pricing.models['deepseek-v4-pro'], OFFICIAL_MODEL_PRICES['deepseek-v4-pro'])
})

test('cost estimate prices every usage event by its own timestamp and reconciles by period/model', async () => {
  const tmp = makeTempDir()
  const now = Date.now()
  const config = testConfig(tmp)
  const fixture = buildFixture(now)
  const file = sessionPath(config, fixture.sid)
  fs.writeFileSync(file, frame(fixture.records))
  const db = new MonitorDB(config.dbFile)
  const collector = new LogCollector(db, config)
  await collector.scanOnce()
  const from = fixture.base - 5000
  const to = now + 5000
  const costs = computeCosts(db, from, to, config.pricing)
  const rows = db.db.prepare(`
    SELECT time, meta_json, tokens_in, tokens_out, tokens_cache_read, tokens_cache_write
    FROM events WHERE has_usage=1 AND time BETWEEN ? AND ?
  `).all(from, to)
  let expected = 0
  for (const row of rows) {
    const period = pricingPeriod(row.time, config.pricing)
    const rates = config.pricing.models[JSON.parse(row.meta_json).model]
    expected += row.tokens_in / 1e6 * rates.inputPerM[period]
      + row.tokens_cache_read / 1e6 * rates.cacheReadPerM[period]
      + row.tokens_out / 1e6 * rates.outputPerM[period]
  }
  assert.equal(costs.configured, true)
  assert.equal(costs.pricedEvents, rows.length)
  assert.equal(costs.fallbackEvents, 0)
  assert.ok(Math.abs(costs.total - expected) < 1e-10)
  assert.ok(Math.abs(costs.byPeriod.peak.total + costs.byPeriod.offPeak.total - costs.total) < 1e-10)
  assert.ok(Math.abs(costs.byModel.reduce((sum, item) => sum + item.cost, 0) - costs.total) < 1e-10)
  const snap = buildSnapshot(db, config, collector, { state: { disabled: true } }, { from, to })
  assert.equal(snap.costs.configured, true)
  assert.ok(Math.abs(snap.costs.total - expected) < 1e-10)
  // All zero overrides turn the estimate off rather than showing a misleading zero bill.
  const zero = structuredClone(config.pricing)
  for (const model of Object.values(zero.models)) {
    for (const field of ['inputPerM', 'cacheReadPerM', 'cacheWritePerM', 'outputPerM']) {
      model[field] = { peak: 0, offPeak: 0 }
    }
  }
  assert.equal(computeCosts(db, from, to, zero).configured, false)
  db.close()
})

test('balance reads the named DSH credential reference and never leaks it', async () => {
  const tmp = makeTempDir()
  const secret = 'sk-test-only-secret-value-1234567890'
  const config = testConfig(tmp, {
    disableBalance: false, balanceUrl: 'https://example.invalid/user/balance', balanceIntervalMs: 60000,
  })
  fs.writeFileSync(config.credentialsFile, [
    'version: 1', 'records:', '  other:', '    kind: grant', '    payload:', '      token: not-it',
    'refs:', `  DEEPSEEK_API_KEY: ${secret}`, '',
  ].join('\n'))
  assert.equal(credentialFromStore(fs.readFileSync(config.credentialsFile, 'utf8'), 'DEEPSEEK_API_KEY'), secret)
  const db = new MonitorDB(config.dbFile)
  const calls = []
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), init })
    return new Response(JSON.stringify({
      is_available: true,
      balance_infos: [{ currency: 'CNY', total_balance: '12.34', granted_balance: '2.34', topped_up_balance: '10.00' }],
    }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  const balance = new BalanceService(db, config, { fetchImpl, env: {} })
  await balance.refreshOnce()
  assert.equal(calls.length, 1)
  assert.equal(calls[0].init.headers.Authorization, `Bearer ${secret}`)
  assert.equal(balance.state.lastAttemptOk, true)
  const collector = new LogCollector(db, config)
  const snap = buildSnapshot(db, config, collector, balance, { from: 0, to: Date.now() })
  assert.equal(snap.balance.latest.ok, true)
  assert.equal(snap.balance.latest.balances[0].total_balance, '12.34')
  assert.equal(snap.balance.latest.balances[0].granted_balance, '2.34')
  assert.equal(snap.balance.latest.balances[0].topped_up_balance, '10.00')
  assert.equal(snap.balance.latest.isAvailable, true)
  const serialized = JSON.stringify(snap)
  assert.equal(serialized.includes(secret), false)
  const dbBytes = fs.readFileSync(config.dbFile).toString('latin1')
  assert.equal(dbBytes.includes(secret), false)
  assert.equal(serialized.includes('not-it'), false)
  // A failed refresh retains lastSuccess and records a sanitized error.
  balance.fetchImpl = async () => { throw new Error(`network failed while using ${secret}`) }
  await balance.refreshOnce()
  const failed = buildSnapshot(db, config, collector, balance, { from: 0, to: Date.now() })
  assert.equal(failed.balance.latest.ok, false)
  assert.equal(failed.balance.lastSuccess.ok, true)
  assert.equal(failed.balance.latest.error.includes(secret), false)
  assert.ok(failed.alerts.some((a) => a.code === 'balance_error'))
  db.close()
})

test('HTTP API serves dashboard, snapshot, filters, exports and refresh without exposing secrets', async () => {
  const tmp = makeTempDir()
  const now = Date.now()
  const config = testConfig(tmp)
  const fixture = buildFixture(now)
  const file = sessionPath(config, fixture.sid)
  fs.writeFileSync(file, frame(fixture.records))
  const db = new MonitorDB(config.dbFile)
  const collector = new LogCollector(db, config)
  await collector.scanOnce()
  const balance = new BalanceService(db, config)
  const publicDir = path.resolve(import.meta.dirname, '..', 'public')
  const server = createMonitorServer({ db, config, collector, balanceService: balance, publicDir })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = `http://127.0.0.1:${server.address().port}`
  try {
    const page = await fetch(`${base}/`)
    assert.equal(page.status, 200)
    assert.match(await page.text(), /Account Monitor for DeepSeek Harness/)
    assert.match(page.headers.get('content-security-policy'), /script-src 'self'/)
    const query = `from=${fixture.base - 5000}&to=${now + 5000}&offsetMinutes=480`
    const snapRes = await fetch(`${base}/api/snapshot?${query}`)
    assert.equal(snapRes.status, 200)
    const snap = await snapRes.json()
    assert.equal(snap.totals.totalTokens, 1715)
    assert.equal(snap.sessions.length, 1)
    const real = await fetch(`${base}/api/events?${query}&inputClass=user`)
    const realBody = await real.json()
    assert.equal(realBody.total, 1)
    assert.equal(realBody.items[0].inputClass, 'user')
    const errors = await fetch(`${base}/api/events?${query}&errorsOnly=1`)
    const errorsBody = await errors.json()
    assert.equal(errorsBody.total, 1)
    assert.equal(errorsBody.items[0].isError, true)
    assert.equal(errorsBody.items[0].summary, 'PatchError · PATCH_FAILED')
    const csv = await fetch(`${base}/api/export?dataset=events&format=csv&${query}`)
    assert.equal(csv.status, 200)
    const csvText = await csv.text()
    assert.match(csvText, /sessionId/)
    const lines = csvText.trim().split('\r\n')
    assert.ok(lines.length >= fixture.records.length)
    const snapshotExport = await (await fetch(`${base}/api/export?dataset=snapshot&format=json&${query}`)).json()
    assert.equal(snapshotExport.totals.totalTokens, 1715)
    const refresh = await fetch(`${base}/api/refresh`, { method: 'POST' })
    assert.equal(refresh.status, 200)
    const health = await (await fetch(`${base}/api/health`)).json()
    assert.equal(health.ok, true)
    assert.equal(health.readOnlySource, true)
    assert.equal((await fetch(`${base}/nope`)).status, 404)
    assert.equal((await fetch(`${base}/api/export?dataset=nope`)).status, 400)
  } finally {
    await new Promise((resolve) => server.close(resolve))
    db.close()
  }
})
