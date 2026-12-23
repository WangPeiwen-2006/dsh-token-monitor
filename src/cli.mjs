import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { BalanceService } from './balance.mjs'
import { LogCollector } from './collector.mjs'
import { loadConfig, publicConfig } from './config.mjs'
import { MonitorDB } from './db.mjs'
import { createMonitorServer } from './server.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.resolve(here, '..', 'public')

function usage() {
  return [
    'DSH Account Monitor',
    '用法: node src/cli.mjs [选项]',
    '  --config <file>       JSON 配置文件',
    '  --port <number>       监听端口（默认 18765，仅 127.0.0.1）',
    '  --data-dir <dir>      数据库与运行文件目录',
    '  --sessions-dir <dir>  DSH 会话日志根目录',
    '  --no-balance          关闭 DeepSeek 余额接口',
    '  --help                显示帮助',
  ].join('\n')
}

function parseArgs(argv) {
  const override = {}
  let configPath = null
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') return { help: true }
    if (arg === '--config') { configPath = argv[++i]; continue }
    if (arg === '--port') { override.port = Number(argv[++i]); continue }
    if (arg === '--data-dir') { override.dataDir = argv[++i]; continue }
    if (arg === '--sessions-dir') { override.sessionsDir = argv[++i]; continue }
    if (arg === '--no-balance') { override.disableBalance = true; continue }
    throw new Error(`未知参数：${arg}`)
  }
  return { override, configPath }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    console.log(usage())
    return
  }
  const autoConfig = !args.configPath && fs.existsSync(path.resolve('config.json')) ? 'config.json' : null
  const config = loadConfig({ configPath: args.configPath ?? autoConfig, override: args.override })
  fs.mkdirSync(config.dataDir, { recursive: true })
  const db = new MonitorDB(config.dbFile)
  const collector = new LogCollector(db, config)
  const balance = new BalanceService(db, config)
  const server = createMonitorServer({ db, config, collector, balanceService: balance, publicDir })

  const shutdown = async () => {
    try { await collector.stop() } catch { /* ignore */ }
    try { await balance.stop() } catch { /* ignore */ }
    await new Promise((resolve) => server.close(resolve))
    try { db.close() } catch { /* ignore */ }
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(config.port, config.host, resolve)
  }).catch((error) => {
    if (error.code === 'EADDRINUSE') throw new Error(`端口 ${config.port} 已被占用；请用 --port 指定其他端口`)
    throw error
  })
  const address = server.address()
  const url = `http://${config.host}:${address.port}/`
  const info = {
    pid: process.pid, url, startedAt: Date.now(), config: publicConfig(config),
  }
  fs.writeFileSync(path.join(config.dataDir, 'runtime.json'), JSON.stringify(info, null, 2))
  fs.writeFileSync(path.join(config.dataDir, 'monitor.pid'), String(process.pid))
  console.log(`DSH Account Monitor 已启动：${url}`)
  console.log(`只读日志：${config.sessionsDir}`)
  console.log(`本地数据库：${config.dbFile}`)
  console.log('刷新监控不调用模型；Ctrl+C 停止。')

  collector.start()
  balance.start()
}

main().catch((error) => {
  console.error(`启动失败：${error.message}`)
  process.exitCode = 1
})
