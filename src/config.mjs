import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { resolvePath } from './util.mjs'
import { officialPricingConfig } from './pricing.mjs'

export function defaultConfig(home = os.homedir()) {
  const offset = -new Date().getTimezoneOffset()
  const dshHome = process.env.DSH_HOME || path.join(home, '.dsh')
  return {
    host: '127.0.0.1',
    port: 18765,
    dshHome,
    sessionsDir: path.join(dshHome, 'sessions'),
    credentialsFile: path.join(dshHome, '.credentials.yaml'),
    dataDir: './data',
    scanIntervalMs: 1000,
    balanceIntervalMs: 60_000,
    balanceTimeoutMs: 15_000,
    disableBalance: false,
    apiKeyEnv: 'DEEPSEEK_API_KEY',
    balanceUrl: 'https://api.deepseek.com/user/balance',
    previewChars: 280,
    timezoneOffsetMinutes: offset,
    thresholds: {
      dailyTokens: 50_000_000,
      hourlyTokens: 20_000_000,
      cacheShare: 0.98,
      cacheShareMinTokens: 10_000_000,
      maxSingleStep: 2_000_000,
      repeatToolErrors: 5,
      repeatToolErrorMinutes: 30,
      maxDirectToolCallsPerTurn: 80,
      pendingToolMinutes: 15,
      lowBalance: 10,
    },
    pricing: officialPricingConfig(),
  }
}

function mergeKnown(base, override) {
  const out = { ...base }
  for (const [key, value] of Object.entries(override ?? {})) {
    if (!(key in base)) continue
    if (value && typeof value === 'object' && !Array.isArray(value) && base[key] && typeof base[key] === 'object') {
      out[key] = mergeKnown(base[key], value)
    } else if (value !== undefined && value !== null) {
      out[key] = value
    }
  }
  return out
}

function mergeRates(base, override) {
  if (Array.isArray(override)) return override
  if (override && typeof override === 'object') {
    const out = { ...(base && typeof base === 'object' ? base : {}) }
    for (const [key, value] of Object.entries(override)) {
      out[key] = mergeRates(out[key], value)
    }
    return out
  }
  return override ?? base
}

export function loadConfig({ configPath, cwd = process.cwd(), override = {} } = {}) {
  const cfg = defaultConfig()
  let fileConfig = {}
  if (configPath) {
    fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'))
  }
  const merged = mergeKnown(mergeKnown(cfg, fileConfig), override)
  const modelSources = [cfg.pricing.models, fileConfig.pricing?.models, override.pricing?.models]
  const rebuiltModels = {}
  for (const source of modelSources) {
    for (const [model, rates] of Object.entries(source ?? {})) {
      rebuiltModels[model] = mergeRates(rebuiltModels[model] ?? {}, rates)
    }
  }
  merged.pricing.models = rebuiltModels
  merged.cwd = cwd
  merged.configPath = configPath ? resolvePath(cwd, configPath) : null
  merged.sessionsDir = resolvePath(cwd, merged.sessionsDir)
  merged.credentialsFile = resolvePath(cwd, merged.credentialsFile)
  merged.dataDir = resolvePath(cwd, merged.dataDir)
  merged.dbFile = path.join(merged.dataDir, 'monitor.db')
  merged.host = '127.0.0.1'
  merged.port = Number(merged.port)
  if (!Number.isInteger(merged.port) || merged.port < 0 || merged.port > 65535) {
    throw new Error(`无效端口：${merged.port}`)
  }
  merged.scanIntervalMs = Math.max(250, Number(merged.scanIntervalMs) || 1000)
  merged.balanceIntervalMs = Math.max(5000, Number(merged.balanceIntervalMs) || 60_000)
  merged.balanceTimeoutMs = Math.max(1000, Number(merged.balanceTimeoutMs) || 15_000)
  merged.previewChars = Math.max(80, Math.min(1000, Number(merged.previewChars) || 280))
  merged.timezoneOffsetMinutes = Number.isFinite(Number(merged.timezoneOffsetMinutes))
    ? Number(merged.timezoneOffsetMinutes) : -new Date().getTimezoneOffset()
  return merged
}

export function publicConfig(config) {
  return {
    host: config.host,
    port: config.port,
    sessionsDir: config.sessionsDir,
    dataDir: config.dataDir,
    scanIntervalMs: config.scanIntervalMs,
    balanceIntervalMs: config.balanceIntervalMs,
    balanceTimeoutMs: config.balanceTimeoutMs,
    disableBalance: config.disableBalance,
    apiKeyEnv: config.apiKeyEnv,
    balanceUrl: config.balanceUrl,
    previewChars: config.previewChars,
    timezoneOffsetMinutes: config.timezoneOffsetMinutes,
    thresholds: config.thresholds,
    pricing: config.pricing,
  }
}
