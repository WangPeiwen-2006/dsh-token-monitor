import { parseJson } from './util.mjs'

export const OFFICIAL_PRICING_SOURCE = 'DeepSeek 模型 & 价格（官方页面，2026-12-14 模型版本）'
export const OFFICIAL_PRICING_URL = 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing/'

/**
 * DeepSeek's published list prices in CNY per million tokens. Peak hours are
 * Beijing Mon-Fri 09:00-12:00 and 14:00-18:00; all other hours are off-peak.
 * cacheWrite has no separate published rate and is kept at zero.
 */
export const OFFICIAL_MODEL_PRICES = {
  'deepseek-flash': {
    cacheReadPerM: { offPeak: 0.02, peak: 0.04 },
    cacheWritePerM: { offPeak: 0, peak: 0 },
    inputPerM: { offPeak: 1, peak: 2 },
    outputPerM: { offPeak: 4, peak: 8 },
  },
  'deepseek-v4-pro': {
    cacheReadPerM: { offPeak: 0.15, peak: 0.30 },
    cacheWritePerM: { offPeak: 0, peak: 0 },
    inputPerM: { offPeak: 4.5, peak: 9 },
    outputPerM: { offPeak: 13.5, peak: 27 },
  },
}

export function officialPricingConfig() {
  return {
    currency: 'CNY',
    symbol: '¥',
    source: OFFICIAL_PRICING_SOURCE,
    sourceUrl: OFFICIAL_PRICING_URL,
    timezoneOffsetMinutes: 480,
    peakWeekdays: [1, 2, 3, 4, 5],
    peakWindows: [['09:00', '12:00'], ['14:00', '18:00']],
    holidays: [],
    fallbackModel: 'deepseek-flash',
    models: structuredClone(OFFICIAL_MODEL_PRICES),
  }
}

function clockMinutes(text) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(text))
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

/** Peak determination uses the event timestamp in Beijing time, not collection time. */
export function pricingPeriod(time, pricing) {
  if (typeof time !== 'number' || !Number.isFinite(time)) return 'offPeak'
  const offsetMs = (Number(pricing.timezoneOffsetMinutes ?? 480)) * 60_000
  const local = new Date(time + offsetMs)
  const y = local.getUTCFullYear()
  const m = String(local.getUTCMonth() + 1).padStart(2, '0')
  const d = String(local.getUTCDate()).padStart(2, '0')
  const dateKey = `${y}-${m}-${d}`
  if (Array.isArray(pricing.holidays) && pricing.holidays.includes(dateKey)) return 'offPeak'
  const weekdays = Array.isArray(pricing.peakWeekdays) ? pricing.peakWeekdays : [1, 2, 3, 4, 5]
  if (!weekdays.includes(local.getUTCDay())) return 'offPeak'
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes()
  for (const window of pricing.peakWindows ?? [['09:00', '12:00'], ['14:00', '18:00']]) {
    const start = clockMinutes(window?.[0])
    const end = clockMinutes(window?.[1])
    if (start !== null && end !== null && minutes >= start && minutes < end) return 'peak'
  }
  return 'offPeak'
}

function resolveModelRates(model, pricing) {
  const models = pricing.models ?? OFFICIAL_MODEL_PRICES
  if (model && models[model]) return { rates: models[model], key: model, fallback: false }
  // Old names still served by the Flash snapshot are billed as Flash.
  if (typeof model === 'string' && /^deepseek-v4-flash(?:-|$)/.test(model) && models['deepseek-flash']) {
    return { rates: models['deepseek-flash'], key: 'deepseek-flash', fallback: false }
  }
  const fallback = pricing.fallbackModel ?? 'deepseek-flash'
  return { rates: models[fallback] ?? null, key: fallback, fallback: true }
}

function termCost(tokens, rateObj, period) {
  const rate = rateObj && typeof rateObj === 'object' ? Number(rateObj[period] ?? 0) : Number(rateObj ?? 0)
  return Number.isFinite(rate) ? (Number(tokens) || 0) / 1_000_000 * rate : 0
}

function ratesConfigured(pricing) {
  const models = pricing.models ?? {}
  return Object.values(models).some((model) => ['inputPerM', 'cacheReadPerM', 'cacheWritePerM', 'outputPerM']
    .some((field) => {
      const value = model?.[field]
      return value && typeof value === 'object'
        ? Number(value.peak) > 0 || Number(value.offPeak) > 0
        : Number(value) > 0
    }))
}

/**
 * Estimates list-price cost for each persisted usage event using its own model
 * and event timestamp. It is deliberately labeled an estimate, never a bill.
 */
export function computeCosts(db, from, to, pricing) {
  const emptyPeriod = () => ({
    events: 0, totalTokens: 0, total: 0, uncachedInput: 0, cacheRead: 0, cacheWrite: 0, output: 0,
  })
  const result = {
    configured: ratesConfigured(pricing),
    currency: pricing.currency ?? 'CNY',
    symbol: pricing.symbol ?? '¥',
    source: pricing.source ?? OFFICIAL_PRICING_SOURCE,
    sourceUrl: pricing.sourceUrl ?? OFFICIAL_PRICING_URL,
    total: null,
    uncachedInput: null,
    cacheRead: null,
    cacheWrite: null,
    output: null,
    pricedEvents: 0,
    fallbackEvents: 0,
    unknownModels: [],
    byPeriod: { peak: emptyPeriod(), offPeak: emptyPeriod() },
    byModel: [],
    note: '按每条用量事件的模型与发生时间（北京时间）套用 DeepSeek 官方峰谷牌价估算；不是官方账单，未计优惠、赠金扣减、节假日调休与任何未落盘费用。',
  }
  if (!result.configured) {
    result.note = '未配置价格表，只显示 token 与结构占比。'
    return result
  }
  const rows = db.prepare(`
    SELECT time, tokens_in, tokens_out, tokens_cache_read, tokens_cache_write, tokens_total, meta_json
    FROM events WHERE has_usage=1 AND time BETWEEN ? AND ?
  `).all(from, to)
  const byModel = new Map()
  const unknown = new Set()
  for (const row of rows) {
    const meta = parseJson(row.meta_json, {}) ?? {}
    const model = typeof meta.model === 'string' && meta.model ? meta.model : '(未记录模型)'
    const resolved = resolveModelRates(model, pricing)
    const period = pricingPeriod(row.time, pricing)
    const bucket = result.byPeriod[period]
    const modelKey = resolved.key ?? model
    if (!byModel.has(modelKey)) {
      byModel.set(modelKey, {
        model: modelKey, events: 0, totalTokens: 0, cost: 0, peakEvents: 0, offPeakEvents: 0, fallbackEvents: 0,
      })
    }
    const modelRow = byModel.get(modelKey)
    if (!resolved.rates) continue
    const cost = {
      uncachedInput: termCost(row.tokens_in, resolved.rates.inputPerM, period),
      cacheRead: termCost(row.tokens_cache_read, resolved.rates.cacheReadPerM, period),
      cacheWrite: termCost(row.tokens_cache_write, resolved.rates.cacheWritePerM, period),
      output: termCost(row.tokens_out, resolved.rates.outputPerM, period),
    }
    const total = cost.uncachedInput + cost.cacheRead + cost.cacheWrite + cost.output
    result.total += total
    result.uncachedInput += cost.uncachedInput
    result.cacheRead += cost.cacheRead
    result.cacheWrite += cost.cacheWrite
    result.output += cost.output
    result.pricedEvents += 1
    bucket.events += 1
    bucket.total += total
    bucket.uncachedInput += cost.uncachedInput
    bucket.cacheRead += cost.cacheRead
    bucket.cacheWrite += cost.cacheWrite
    bucket.output += cost.output
    bucket.totalTokens += Number(row.tokens_total) || 0
    modelRow.events += 1
    modelRow.totalTokens += Number(row.tokens_total) || 0
    modelRow.cost += total
    modelRow[period === 'peak' ? 'peakEvents' : 'offPeakEvents'] += 1
    if (resolved.fallback) {
      result.fallbackEvents += 1
      modelRow.fallbackEvents += 1
      unknown.add(model)
    }
  }
  if (result.total === null) result.total = 0
  result.byModel = [...byModel.values()].sort((a, b) => b.cost - a.cost)
  result.unknownModels = [...unknown].sort()
  return result
}
