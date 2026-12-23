/**
 * DSH Host half of the account monitor plugin.
 *
 * It exposes a narrow same-origin JSON bridge for the right-sidebar Client,
 * and starts the independent local monitor process if it is not already up.
 * It registers no model tools, sends no prompts, and never exposes credentials.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-account-monitor'
export const inject = ['webServer']

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const MONITOR_URL = (process.env.DSH_ACCOUNT_MONITOR_URL || 'http://127.0.0.1:18765').replace(/\/+$/, '')
const PREFIX = '/__dsh-account-monitor'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function isLoopback(hostname) {
  return hostname === 'localhost' || hostname === '::1' || /^127(?:\.\d{1,3}){3}$/.test(hostname)
}

function findNodeExecutable() {
  const bundled = path.join(os.homedir(), '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'node', 'bin', 'node.exe')
  if (fs.existsSync(bundled)) return bundled
  const fromEnv = process.env.DSH_ACCOUNT_MONITOR_NODE
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv
  return process.execPath
}

async function probe(timeoutMs = 1500) {
  try {
    const response = await fetch(`${MONITOR_URL}/api/health`, {
      signal: AbortSignal.timeout(timeoutMs), redirect: 'error', headers: { accept: 'application/json' },
    })
    return response.ok
  } catch {
    return false
  }
}

let starting = null

/** Reuse the existing detached collector; only spawn when its health endpoint is down. */
export async function ensureBackend() {
  if (await probe()) return true
  if (process.env.DSH_ACCOUNT_MONITOR_AUTOSTART === '0') return false
  if (starting) return starting
  starting = (async () => {
    let url
    try { url = new URL(MONITOR_URL) } catch { return false }
    if (!['http:', 'https:'].includes(url.protocol) || url.protocol !== 'http:' || !isLoopback(url.hostname) || url.pathname !== '/') return false
    const script = path.join(ROOT, 'src', 'cli.mjs')
    if (!fs.existsSync(script)) return false
    const port = Number(url.port || 80)
    let child
    try {
      child = spawn(findNodeExecutable(), [
        script, '--port', String(port), '--data-dir', path.join(ROOT, 'data'),
      ], {
        cwd: ROOT, detached: true, windowsHide: true, stdio: 'ignore',
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      })
      child.on('error', () => {})
      child.unref()
    } catch (error) {
      console.warn(`[dsh-account-monitor] could not start detached backend: ${error?.message ?? error}`)
      return false
    }
    for (let i = 0; i < 40; i += 1) {
      await sleep(250)
      if (await probe(1000)) return true
    }
    console.warn('[dsh-account-monitor] backend did not become healthy within 10 seconds')
    return false
  })()
  try { return await starting } finally { starting = null }
}

async function fetchMonitor(pathname, options = {}) {
  const target = `${MONITOR_URL}${pathname}`
  const init = {
    method: options.method ?? 'GET',
    headers: { accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(options.timeoutMs ?? 12000),
  }
  let response
  try {
    response = await fetch(target, init)
  } catch {
    if (!(await ensureBackend())) throw new Error('本机监控服务不可用；请运行 dsh-account-monitor/start-monitor.cmd 或重启插件。')
    response = await fetch(target, init)
  }
  const body = await response.text()
  return { status: response.status, body }
}

function bridgeError(error) {
  const message = String(error?.message ?? error ?? 'unknown error')
  return JSON.stringify({ ok: false, error: message })
}

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
}

export function apply(ctx) {
  // Start (or find) the backend in the background; failures surface in the panel.
  void ensureBackend().catch(() => {})

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${PREFIX}/snapshot`,
    async resource(request) {
      try {
        const query = new URL(request.url, 'http://127.0.0.1').search
        const result = await fetchMonitor(`/api/snapshot${query}`)
        return new Response(result.body, { status: result.status, headers: JSON_HEADERS })
      } catch (error) {
        return new Response(bridgeError(error), { status: 503, headers: JSON_HEADERS })
      }
    },
  }), 'dsh-account-monitor.snapshot-bridge')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: `${PREFIX}/refresh`,
    async handler(req, res) {
      if (req.method !== 'POST') {
        res.writeHead(405, { ...JSON_HEADERS, allow: 'POST' })
        res.end(JSON.stringify({ ok: false, error: 'method not allowed' }))
        return
      }
      try {
        const result = await fetchMonitor('/api/refresh', { method: 'POST', timeoutMs: 30000 })
        res.writeHead(result.status, JSON_HEADERS)
        res.end(result.body)
      } catch (error) {
        res.writeHead(503, JSON_HEADERS)
        res.end(bridgeError(error))
      }
    },
  }), 'dsh-account-monitor.refresh-bridge')
}
