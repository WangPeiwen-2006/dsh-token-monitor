import { createHash } from 'node:crypto'
import path from 'node:path'

export const HOUR_MS = 3_600_000
export const DAY_MS = 86_400_000

export function num(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function int(value) {
  const n = num(Number(value))
  return n !== null && Number.isSafeInteger(n) ? n : null
}

export function shadow(value, fallback = '') {
  return value === undefined || value === null ? fallback : String(value)
}

export function clip(value, max = 280) {
  const text = shadow(value).replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, Math.max(0, max - 1))}…` : text
}

export function compactJson(value) {
  try {
    return JSON.stringify(value)
  } catch {
    return '{}'
  }
}

export function parseJson(text, fallback = null) {
  if (typeof text !== 'string' || text.length === 0) return fallback
  try {
    return JSON.parse(text)
  } catch {
    return fallback
  }
}

/** Extract countable text and block metadata without retaining image payloads. */
export function inspectContent(content) {
  const result = {
    text: '',
    textChars: 0,
    reasoningChars: 0,
    images: 0,
    types: {},
    toolCalls: [],
    otherChars: 0,
  }
  if (!Array.isArray(content)) {
    if (typeof content === 'string') {
      result.text = content
      result.textChars = content.length
    }
    return result
  }
  for (const block of content) {
    if (!block || typeof block !== 'object') continue
    const type = shadow(block.type, 'unknown')
    result.types[type] = (result.types[type] ?? 0) + 1
    if (type === 'text') {
      const text = shadow(block.text)
      result.text += text
      result.textChars += text.length
    } else if (type === 'reasoning') {
      result.reasoningChars += shadow(block.text).length
    } else if (type === 'image') {
      result.images += 1
    } else if (type === 'tool-call') {
      result.toolCalls.push({
        id: shadow(block.id),
        name: shadow(block.name),
        argumentsChars: shadow(block.arguments).length,
      })
      result.otherChars += shadow(block.arguments).length
    } else {
      result.otherChars += shadow(block.text ?? block.name ?? block.content).length
    }
  }
  return result
}

export function inspectArguments(args) {
  if (typeof args === 'string') {
    return { text: args, chars: args.length }
  }
  if (args === undefined || args === null) return { text: '', chars: 0 }
  const text = compactJson(args)
  return { text, chars: text.length }
}

export function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

/** Never include credential material in a persisted or returned error message. */
export function safeError(error, secrets = []) {
  let message = error instanceof Error ? error.message : String(error ?? 'unknown error')
  for (const secret of secrets) {
    if (typeof secret === 'string' && secret.length > 0) {
      message = message.split(secret).join('[redacted]')
    }
  }
  return clip(message, 360)
}

export function resolvePath(base, candidate) {
  return path.isAbsolute(candidate) ? candidate : path.resolve(base, candidate)
}

export function contentPreview(info, max = 280) {
  if (info.text) return clip(info.text, max)
  if (info.toolCalls.length > 0) {
    return `工具调用：${info.toolCalls.map((call) => call.name).join(', ')}`
  }
  if (info.images > 0) return `[图片 × ${info.images}]`
  return ''
}

/** Normalizes the documented GET /user/balance response; preserves decimal strings. */
export function normalizeBalance(payload) {
  if (!payload || typeof payload !== 'object' || typeof payload.is_available !== 'boolean'
      || !Array.isArray(payload.balance_infos)) {
    throw new Error('余额接口返回格式不符合官方 /user/balance 结构')
  }
  const wallets = payload.balance_infos.map((wallet) => {
    if (!wallet || typeof wallet !== 'object') throw new Error('余额接口中的钱包项不是对象')
    const currency = shadow(wallet.currency).trim()
    if (!currency) throw new Error('余额接口缺少 currency')
    const clean = {}
    for (const field of ['total_balance', 'granted_balance', 'topped_up_balance']) {
      const value = wallet[field]
      if (value === undefined) {
        clean[field] = null
      } else if (typeof value === 'string' && value.length > 0) {
        clean[field] = value
      } else {
        throw new Error(`余额接口字段 ${field} 不是十进制字符串`)
      }
    }
    return { currency, ...clean }
  })
  return { is_available: payload.is_available, balance_infos: wallets }
}

export function localDayBounds(now = Date.now(), offsetMinutes = -new Date().getTimezoneOffset()) {
  const shifted = now + offsetMinutes * 60_000
  const startShifted = Math.floor(shifted / DAY_MS) * DAY_MS
  const start = startShifted - offsetMinutes * 60_000
  return { from: start, to: start + DAY_MS - 1 }
}
