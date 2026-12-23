import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { LogCollector } from '../src/collector.mjs'
import { MonitorDB } from '../src/db.mjs'
import { buildSnapshot } from '../src/queries.mjs'
import { buildFixture, frame, makeTempDir, sessionPath, testConfig } from './helpers.mjs'

const root = path.resolve(import.meta.dirname, '..')

test('DSH bundle manifest and display resources describe the right-sidebar monitor', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.name, 'dsh-account-monitor')
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.version, '2.1.0')
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./client'], './client.js')
  assert.equal(pkg.exports['./icon'], './icon.svg')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.equal(pkg.engines.dsh, '^0.3.0-rc.4')
  assert.ok(pkg.files.includes('client.js') && pkg.files.includes('src') && pkg.files.includes('locale/*.json'))
  const patch = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8')
  assert.match(patch, /id: dsh-account-monitor/)
  assert.match(patch, /name: dsh-account-monitor/)
  for (const readme of ['README.md', 'README.zh-CN.md']) {
    const text = fs.readFileSync(path.join(root, readme), 'utf8')
    const installGuide = text.indexOf('## 立即安装到 DSH')
    const firstScreenshot = text.indexOf('docs/assets/dashboard-light.png')
    assert.ok(installGuide > 0 && installGuide < firstScreenshot, `${readme}: install guide must appear before screenshots`)
    assert.match(text, /```text\nhttps:\/\/github\.com\/WangPeiwen-2006\/dsh-token-monitor\n```/)
    assert.doesNotMatch(text, /内部包 ID|无需重装|旧链接|旧 GitHub|internal package ID|upgrade compatibility|older local package/i)
  }
  const productTitles = {
    zh: 'DSH Token Monitor — DeepSeek Harness 用量监控',
    en: 'DSH Token Monitor — DeepSeek Harness Usage Monitoring',
  }
  for (const locale of ['zh', 'en']) {
    const meta = JSON.parse(fs.readFileSync(path.join(root, 'locale', `${locale}.json`), 'utf8')).meta
    assert.equal(meta.title, productTitles[locale])
    assert.doesNotMatch(meta.title, /v\d+\.\d+/)
    assert.ok(meta.description)
  }
  const icon = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8')
  assert.match(icon, /^<svg[^>]+xmlns="http:\/\/www.w3.org\/2000\/svg"/)
  assert.ok(Buffer.byteLength(icon) < 256 * 1024)
  const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
  assert.match(client, /id: 'dsh-account-monitor'/)
  assert.match(client, /const PLUGIN_NAME = 'dsh-account-monitor'/)
  assert.match(client, /ctx\.sidebarRightTabs\.register/)
  assert.match(client, /sidebar\.right\.pane\.tab/)
  assert.match(client, /conversation\.composer\.dock/)
  assert.match(client, /useState\('all'\)/)
})

test('host plugin bridges snapshot and refresh to the local monitor with same-origin routes', async () => {
  const requests = []
  const backend = http.createServer((req, res) => {
    requests.push(`${req.method} ${req.url}`)
    res.setHeader('content-type', 'application/json')
    if (req.url.startsWith('/api/refresh')) {
      res.end(JSON.stringify({ ok: true, refreshed: true }))
      return
    }
    if (req.url.startsWith('/api/health')) {
      res.end(JSON.stringify({ ok: true }))
      return
    }
    res.end(JSON.stringify({ ok: true, url: req.url, probe: 'snapshot' }))
  })
  await new Promise((resolve) => backend.listen(0, '127.0.0.1', resolve))
  const previousUrl = process.env.DSH_ACCOUNT_MONITOR_URL
  const previousAuto = process.env.DSH_ACCOUNT_MONITOR_AUTOSTART
  process.env.DSH_ACCOUNT_MONITOR_URL = `http://127.0.0.1:${backend.address().port}`
  process.env.DSH_ACCOUNT_MONITOR_AUTOSTART = '0'
  try {
    const plugin = await import(`../index.js?bridge-test=${Date.now()}`)
    const routes = new Map()
    const disposers = []
    const ctx = {
      effect(fn) { const value = fn(); if (typeof value === 'function') disposers.push(value) },
      webServer: {
        register(route) { routes.set(route.path, route); return () => routes.delete(route.path) },
      },
    }
    plugin.apply(ctx)
    assert.deepEqual([...routes.keys()].sort(), ['/__dsh-account-monitor/refresh', '/__dsh-account-monitor/snapshot'])
    const snapshot = routes.get('/__dsh-account-monitor/snapshot')
    assert.equal(snapshot.resource instanceof Function, true)
    const response = await snapshot.resource(new Request('http://placeholder/__dsh-account-monitor/snapshot?from=0&to=123&eventLimit=8'))
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { ok: true, url: '/api/snapshot?from=0&to=123&eventLimit=8', probe: 'snapshot' })
    const refresh = routes.get('/__dsh-account-monitor/refresh')
    let status = null
    let body = ''
    const res = {
      writeHead(code) { status = code },
      end(chunk) { body += chunk || '' },
    }
    await refresh.handler({ method: 'POST' }, res)
    assert.equal(status, 200)
    assert.deepEqual(JSON.parse(body), { ok: true, refreshed: true })
    let rejectedStatus = null
    await refresh.handler({ method: 'GET' }, { writeHead(code) { rejectedStatus = code }, end() {} })
    assert.equal(rejectedStatus, 405)
    assert.ok(requests.includes('GET /api/snapshot?from=0&to=123&eventLimit=8'))
    assert.ok(requests.includes('POST /api/refresh'))
    for (const dispose of disposers) dispose()
  } finally {
    if (previousUrl === undefined) delete process.env.DSH_ACCOUNT_MONITOR_URL
    else process.env.DSH_ACCOUNT_MONITOR_URL = previousUrl
    if (previousAuto === undefined) delete process.env.DSH_ACCOUNT_MONITOR_AUTOSTART
    else process.env.DSH_ACCOUNT_MONITOR_AUTOSTART = previousAuto
    await new Promise((resolve) => backend.close(resolve))
  }
})

test('client panel renders the real bundle against a snapshot without runtime errors', async () => {
  const tmp = makeTempDir()
  const now = Date.now()
  const config = testConfig(tmp)
  const fixture = buildFixture(now)
  const file = sessionPath(config, fixture.sid)
  fs.writeFileSync(file, frame(fixture.records))
  const db = new MonitorDB(config.dbFile)
  const collector = new LogCollector(db, config)
  await collector.scanOnce()
  const snapshot = buildSnapshot(db, config, collector, { state: { disabled: true } }, {
    from: 0, to: now + 1000, offsetMinutes: 480, eventLimit: 8,
  })
  db.close()

  // A tiny deterministic React-hook harness: enough to execute every render
  // function in the real client bundle, without needing a browser framework.
  let hookStore = []
  let hookIndex = 0
  let injectedMonitorState = null
  class Component {
    constructor(props) { this.props = props; this.state = {} }
    setState(next) { this.state = { ...this.state, ...(typeof next === 'function' ? next(this.state) : next) } }
  }
  const React = {
    Component,
    useState(initial) {
      const index = hookIndex++
      if (!(index in hookStore)) hookStore[index] = typeof initial === 'function' ? initial() : initial
      return [hookStore[index], (value) => { hookStore[index] = typeof value === 'function' ? value(hookStore[index]) : value }]
    },
    useEffect() {},
    createElement(type, props, ...children) {
      return { type, props: { ...(props || {}), children: children.length === 1 ? children[0] : children } }
    },
  }
  function renderNode(node) {
    if (node === null || node === undefined || typeof node === 'boolean') return null
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(renderNode).join('')
    if (typeof node.type === 'string') return renderNode(node.props?.children ?? null)
    if (typeof node.type === 'function') {
      if (node.type.prototype instanceof Component) {
        const instance = new node.type(node.props || {})
        return renderNode(instance.render())
      }
      const previousStore = hookStore
      const previousIndex = hookIndex
      if (node.type.name === 'MonitorPanel' && injectedMonitorState) {
        hookStore = ['zh-CN', 'all', 0, { loading: false, snapshot: injectedMonitorState, error: null }, false]
      } else {
        hookStore = []
      }
      hookIndex = 0
      const output = node.type(node.props || {})
      hookStore = previousStore
      hookIndex = previousIndex
      return renderNode(output)
    }
    return ''
  }

  let registration = null
  const sandbox = {
    window: { __ModuleLoader__: { load(value) { registration = value } } },
    Intl, Date, URLSearchParams, JSON, Math, String, Number, Object, Array, Map, Set,
    setTimeout, clearTimeout, setInterval, clearInterval,
  }
  vm.runInNewContext(fs.readFileSync(path.join(root, 'client.js'), 'utf8'), sandbox, { filename: 'client.js' })
  assert.equal(registration.id, 'dsh-account-monitor')
  const plugin = registration.factory((name) => {
    assert.equal(name, 'react')
    return React
  })
  assert.ok(plugin.inject.includes('sidebarRightTabs'))

  const dictionaries = new Map()
  const slots = new Map()
  const tabs = []
  let openedKind = null
  const ctx = {
    locale: {
      register(namespace, language, dict) { dictionaries.set(`${namespace}:${language}`, dict); return () => {} },
      bind(namespace) {
        return (key, params = {}) => {
          const dict = dictionaries.get(`${namespace}:zh`) || {}
          return String(dict[key] ?? key).replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? `{${name}}`))
        }
      },
      getLocale() { return { active: 'zh-CN' } },
      subscribe() { return () => {} },
    },
    sidebarRightTabs: { register(definition) { tabs.push(definition); return () => {} } },
    sidebarRight: { openTab(kind) { openedKind = kind } },
    slots: {
      inject(_owner, callback) { return callback() },
      register(definition, component) { slots.set(definition.name, { definition, component }); return () => {} },
    },
    effect(fn) { return fn() },
  }
  plugin.apply(ctx)
  assert.equal(tabs[0].kind, 'dsh-account-monitor')
  assert.equal(tabs[0].guide[0].order, 22)
  assert.ok(slots.has('sidebar.right.pane.tab'))
  assert.ok(slots.has('conversation.composer.dock'))
  assert.ok(dictionaries.has('dshAccountMonitor:zh'))
  assert.ok(dictionaries.has('dshAccountMonitor:en'))

  injectedMonitorState = snapshot
  const bodyOutput = slots.get('sidebar.right.pane.tab').component()
  const text = renderNode(bodyOutput)
  assert.match(text, /DSH Token Monitor/)
  assert.match(text, /Token 构成/)
  assert.match(text, /预估费用/)
  assert.match(text, /全部历史|缓存重读/)
  assert.match(text, /API 余额/)
  assert.match(text, /运行摘要/)
  assert.match(text, /模型与路由/)
  assert.match(text, /会话用量/)
  assert.match(text, /工具调用 Top/)
  assert.match(text, /最近事件/)
  assert.match(text, /按 DeepSeek 官方峰谷牌价估算/)
  assert.match(text, /离线夹具会话/)
  assert.doesNotMatch(text, /undefined|\{n\}|\{time\}|\{range\}/)
})
