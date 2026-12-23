# DSH Token Monitor — DeepSeek Harness 用量监控

### 一眼看懂每一笔 token。

**一款本地读取、只读日志、零模型调用的 DeepSeek Harness（DSH）用量看板。** 它把散落在本机会话日志里的数据，整理成一张随时能看懂的仪表盘：**token 用量与四类构成、缓存命中率、上下文压缩开销、工具调用次数与耗时、模型回合、峰谷费用估算，以及当前 API 余额**。既能装进 DSH 右侧栏，也能在浏览器独立打开；支持中文 / 英文、浅色 / 深色，以及从宽屏到手机的响应式布局。

**无需上传对话，不调用模型，不修改会话；API Key 不会出现在页面、日志或导出文件里。**

## 立即安装到 DSH

在 DSH 里打开 **插件 → 添加插件**，把下面这个 GitHub 地址粘贴进输入框，点击 **安装**，然后启用 **DSH Token Monitor**：

```text
https://github.com/WangPeiwen-2006/dsh-token-monitor
```

不需要先克隆仓库。装好后，从任意会话右侧栏顶部的 **＋** 打开面板，也可以点击插件管理页的 **DSH Token Monitor** 卡片打开。首次安装需要联网下载仓库。该 GitHub 地址直装已在 Windows DSH Desktop `0.3.0-rc.5`（Node 24）中用 DSH 自带的插件管理器完成隔离验证。

[![Install from GitHub](https://img.shields.io/badge/DSH-Add%20plugin%20from%20GitHub-0B7A5C?style=flat-square)](#立即安装到-dsh)
[![Local-first & read-only](https://img.shields.io/badge/local--first-read--only-2563EB?style=flat-square)](#先看这里数字代表什么)
[![Zero model calls](https://img.shields.io/badge/model%20calls-zero-7C3AED?style=flat-square)](#先看这里数字代表什么)
[![Bilingual UI](https://img.shields.io/badge/UI-中文%20%7C%20English-D97706?style=flat-square)](#english)
[![MIT License](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[中文完整说明](README.zh-CN.md) · [新手指南：原理、共享 Key 与适用边界](docs/INTRO.zh-CN.md) · [数据来源与统计口径](docs/DATA-PROVENANCE.md) · [English overview ↓](#english)

![DSH Token Monitor 看板：中文、浅色主题，合成演示数据](docs/assets/dashboard-light.png)

> 截图中的会话、数值、余额和事件均由 `npm run demo` 生成，是虚构演示数据，不含真实 API Key、真实余额或私人对话。

## 30 秒看懂：为什么值得装进 DSH？

| 你想知道的事 | DSH Token Monitor 给你的答案 |
| --- | --- |
| **token 到底花在哪了？** | 把用量拆成缓存重读、未缓存输入、缓存写入和模型输出；同时列出助手消息与上下文压缩的消耗。 |
| **为什么一聊久了就变贵？** | 查看每个会话的缓存命中率、上下文压缩、模型回合、工具次数与活跃时间，找出真正吃 token 的环节。 |
| **这笔费用大概是多少？** | 按事件发生时间和可配置的峰谷牌价估算费用，并归因到模型、时段与会话；明确标注是估算，不是官方账单。 |
| **工具调用稳不稳？** | 统计直接工具调用与 PTC 子调用，查看失败、未闭合、平均 / 最大耗时与返回文本量。 |
| **共享 API Key 能统计我的用量吗？** | 能。只要你的 DSH 把 `usage` 写入本机日志，就能统计**你这台电脑上的 DSH 用量**，与 Key 归谁无关。 |
| **需要上传对话或消耗 token 来监控吗？** | 不需要。只读本机日志、不调用模型、不改会话；所有内容仅在本机查看。API 余额查询是唯一的可选联网请求。 |

**适合：** 在 Windows DSH Desktop 中使用自有 Key 或共享 Key 的用户、想审计 token 构成与工具调用的重度用户、需要中文 / 英文暗亮双主题看板的人。

**先明确边界：** 它统计的是**本机仍保留的 DSH 会话日志**，不是 DeepSeek 账号全量账单；看不到其他客户端、其他电脑、其他成员或已删除会话的消耗。共享 Key 的余额可能是多人共用的钱包，不等于你的个人消费；费用是牌价估算，不是官方扣款。详见 [中文新手指南](docs/INTRO.zh-CN.md) 与 [数据口径](docs/DATA-PROVENANCE.md)。

**适合搜索：** DeepSeek Harness 插件 / DSH Token Monitor / DSH 用量监控 / DeepSeek token 统计 / token 成本估算 / 缓存命中率 / 上下文压缩 / 工具调用监控 / API 余额看板 / 共享 API Key。

<a id="english"></a>

## English

**DSH Token Monitor turns DeepSeek Harness's local session logs into one glanceable usage dashboard.** See token composition, cache-hit efficiency, context-compaction spend, tool calls and latency, model turns, peak/off-peak cost estimates and the optional API balance. Use it in the DSH sidebar or standalone in the browser — bilingual, light/dark and responsive. It is local-first and read-only: no conversation uploads, no model calls, no session edits, and no API keys in the UI, logs or exports. Read the [plain-language guide](docs/INTRO.md) for how counting works and where the numbers stop applying.

**Install in DSH:** open **Plugins → Add plugin**, paste `https://github.com/WangPeiwen-2006/dsh-token-monitor`, choose **Install**, then enable **DSH Token Monitor**. No clone is required. This GitHub URL install was verified with DSH's bundled plugin manager on Windows DSH Desktop `0.3.0-rc.5` (Node 24). See [Install as a DSH plugin](#install-as-a-dsh-plugin) for the local-checkout option.

## Why DSH Token Monitor?

DSH already records detailed usage in local session logs, but those records are spread across event streams and are not easy to inspect over time. DSH Token Monitor turns them into one calm, glanceable workspace:

- **Usage at a glance** — uncached input, cache reads, cache writes, output, assistant messages, direct tools, turns and user messages across eight KPI cards.
- **Transparent cost attribution** — configurable peak/off-peak price table, per-token cost breakdown, per-model/per-period attribution, clearly labelled as an estimate rather than an invoice.
- **Sessions and tools** — per-session token mix, cache share and activity; paired direct tool calls and PTC sub-calls with errors, latency and returned text.
- **Live API balance** — optional read-only call to DeepSeek's official `/user/balance` using the API already configured in DSH, with a balance history sparkline.
- **Deterministic alerts** — threshold checks for token spikes, cache share, tool failures, pending calls, oversized steps and low balance. No AI judgment, no model calls.
- **Event explorer** — searchable, filterable summary table plus CSV/JSON export. Only summaries and truncated previews are indexed; full conversations and images are not copied.
- **Made to be pleasant** — light/dark themes, Chinese/English UI, keyboard focus states, reduced-motion support, responsive layouts from wide desktop to 390 px mobile.
- **Two surfaces, one engine** — a polished DSH right-sidebar panel and a full standalone dashboard served only on loopback.

| Dark · English | Mobile · Chinese |
| --- | --- |
| ![Dark theme dashboard with synthetic data](docs/assets/dashboard-dark.png) | ![Responsive mobile dashboard with synthetic data](docs/assets/dashboard-mobile.png) |

## Read this first: what the numbers mean

DSH Token Monitor is a **local log observatory**, not a connection to your provider's billing ledger.

- **Tokens and cost come only from usage fields in DSH session logs still present on this machine.** The total is `uncached input + cache reads + cache writes + output` across assistant messages **and context compaction**, each counted from persisted usage.
- **DSH's own built-in token meter counts assistant messages only.** DSH Token Monitor also includes persisted `compaction/summary` usage because those calls consume real tokens. This is why the two local totals can differ by the compaction amount.
- **It is not an account-wide total and not an official bill.** Sessions deleted from disk, other DSH profiles or machines, other clients using the same DeepSeek account, and provider-side adjustments cannot be seen in local logs. The DeepSeek platform usage page may therefore show a different total.
- **Cost is an estimate.** It multiplies recorded tokens by the price table in config, including peak/off-peak periods. Discounts, grants, holidays, retries billed differently, rounding and price-table changes are not guaranteed to match the provider invoice.
- **Balance is different from usage.** The optional balance card calls the official API and shows the provider's current account balance; it is not derived from local tokens.
- **Key ownership does not change local token accounting.** If someone shared a key with you and your DSH persists usage locally, DSH Token Monitor can still summarize *your DSH usage on this machine*. It cannot see consumption by other clients, other computers or other people using the same key, and a shared balance may include their spending.

The dashboard says this in its KPI label (“Tokens in local logs”), card description and footer. See [docs/DATA-PROVENANCE.md](docs/DATA-PROVENANCE.md) for the precise formulas and cross-check method.

## Highlights

| Area | What you get |
| --- | --- |
| Overview | Range switch (1 h, today, 24 h, 7 d, all time), live status, last scan/event, threshold alerts |
| Tokens | Four-bucket composition, total, assistant vs compaction split, cache share, compact hero numbers |
| Cost | Configurable model price table, peak/off-peak windows, per-period and per-model estimates, unpriced-model warnings |
| Balance | Official balance snapshot, top-up/granted split, availability, latency, history trend, graceful stale-state handling |
| Activity | Stacked token-usage chart and tool-call chart with adaptive time buckets |
| Sessions | Title, latest model/provider, assistant/turn counts, tokens, cache share, tool counts, activity time |
| Tools | Direct vs PTC pairing, call/error/pending counts, average/max latency, text return volume |
| Models | Provider/model route attribution across events and token buckets |
| Composition | Event-type breakdown and user-role message source classification |
| Events | Filters by session/type/category/input source, error-only view, pagination, CSV/JSON export |
| Health | Collector status, scan cadence, parsed records, indexed events, malformed lines, credential source, local DB size |

## Requirements & compatibility

| Component | Status |
| --- | --- |
| DSH plugin | Built for DSH `0.3.0-rc.4` and `0.3.0-rc.5`; verified on **Windows DSH Desktop** with Node 24 |
| Standalone monitor | Node.js **24+**, zero npm runtime dependencies; Windows convenience scripts included |
| Dashboard | Modern evergreen browsers; verified in headless Chrome at 1440, 1040 and 390 px widths |
| Other platforms | The Node server uses built-in modules only and should be portable via `node src/cli.mjs`; macOS/Linux and other DSH versions have not been verified yet |

Compatibility notes:

- On Windows, use `npm.cmd test` if PowerShell blocks `npm.ps1`.
- The `.cmd`/`.ps1` helper scripts are Windows-only. Elsewhere run `node src/cli.mjs` directly.
- DSH's plugin API is still pre-1.0. If a future DSH release changes it, open an issue with the DSH version and a screenshot of the panel.

## Install as a DSH plugin

### Recommended: install from GitHub

1. In DSH, open **Plugins → Add plugin**.
2. Paste this address into the input box and choose **Install**:

   ```text
   https://github.com/WangPeiwen-2006/dsh-token-monitor
   ```

3. Enable **DSH Token Monitor**, then open it from the right sidebar **＋** menu or its plugin card. The first installation downloads the repository and needs a network connection.

### Alternative: local directory

For offline use or development, clone the repository and paste the absolute path of the cloned folder into the same **Add plugin** input:

   ```bash
   git clone https://github.com/WangPeiwen-2006/dsh-token-monitor.git
   ```

The plugin looks for the local monitor service at `http://127.0.0.1:18765` and normally starts it on demand using DSH's bundled Node runtime. The dashboard remains available standalone at that address.

Environment overrides for the host bridge:

| Variable | Purpose |
| --- | --- |
| `DSH_ACCOUNT_MONITOR_AUTOSTART=0` | Do not auto-start the local monitor; use an instance you started yourself |
| `DSH_ACCOUNT_MONITOR_URL` | Point the plugin bridge at another already-running local monitor URL |

The plugin is a read-only UI over the same local API. Disabling it removes the sidebar surface and host bridge; it does not delete DSH session logs or the monitor database. Stop the background service with `stop-monitor.cmd` on Windows if desired.

> **Not yet on npm or the DSH community marketplace.** The GitHub repository is the source of truth: install through the GitHub address above or from a local clone.

## Run the standalone dashboard

```bash
# from the repository root
node src/cli.mjs
# open http://127.0.0.1:18765/
```

The server always binds to `127.0.0.1`. Useful options:

```text
--config <file>       JSON configuration file (default: ./config.json when present)
--port <number>       Listening port (default 18765)
--data-dir <dir>      SQLite database and runtime files directory
--sessions-dir <dir>  DSH session log root
--no-balance          Disable the DeepSeek balance request
--help                Show help
```

On Windows you can also double-click `start-monitor.cmd` (background service) and `stop-monitor.cmd`. `scripts/status-monitor.ps1` reports process/runtime status.

First startup creates a local SQLite database at `./data/monitor.db` and begins tailing `<DSH_HOME>/sessions`. By default `DSH_HOME` is `~/.dsh`, and the session directory is `~/.dsh/sessions`. Existing history is indexed incrementally.

### Try the synthetic demo — no DSH data needed

```bash
npm run demo
# or: node scripts/demo.mjs --port 18766 --no-open
```

Open the printed URL (default `http://127.0.0.1:18766/?range=all&lang=zh`). The demo serves the **real dashboard assets** against an in-memory fictional dataset: four invented sessions, invented events, invented balance and cost. It reads no logs, no credentials and makes no network calls. It is the safe way to preview the UI or take screenshots.

## Configuration

Copy [`config.example.json`](config.example.json) to `config.json` in the directory where you launch the monitor (or pass `--config`). Only known keys are merged over the defaults.

| Key | Default | Notes |
| --- | --- | --- |
| `port` | `18765` | Loopback-only; override per run with `--port` |
| `sessionsDir` | `<DSH_HOME>/sessions` | Directory containing `session.v4.jsonl.zstd` files |
| `dataDir` | `./data` | Local SQLite DB and runtime files; ignored by git |
| `scanIntervalMs` | `1000` | Minimum 250 ms |
| `balanceIntervalMs` | `60000` | Minimum 5000 ms |
| `balanceTimeoutMs` | `15000` | Balance request timeout |
| `disableBalance` | `false` | No balance network request when true |
| `apiKeyEnv` | `DEEPSEEK_API_KEY` | Environment variable checked for a key |
| `previewChars` | `280` | Truncated event summary length, clamped 80–1000 |
| `thresholds` | see example | Daily/hourly token limits, cache share floor, step limit, repeated tool errors, pending timeout, low balance |
| `pricing` | official-inspired configurable table in `src/pricing.mjs` | Currency, peak weekdays/windows, holidays, per-model per-million-token prices |

### API key and privacy

- The balance card is **optional**. Start with `--no-balance` or set `disableBalance: true` to run fully offline.
- When enabled, the service looks for the configured environment variable and then DSH's local credentials file (`~/.dsh/.credentials.yaml`). It uses the key only in a local request to the official DeepSeek `/user/balance` endpoint; the key is never included in API responses, dashboard HTML, logs or exports.
- For someone else's shared key, a restricted key or a third-party relay without DeepSeek's official balance API, the balance poll may fail or mean something different. Local log analytics still work; use `--no-balance` to disable the request. See [the introduction and scope](docs/INTRO.md) for details.
- The collector reads DSH logs only. It does not write to session files, never calls a model to produce monitoring data and never sends messages to a session.
- The HTTP API is intended for the local machine only. Do not expose port 18765 to a network or put it behind a public reverse proxy. The DSH plugin bridge is protected by DSH's own authentication; the standalone port has no authentication and binds to loopback for that reason.
- Before committing, keep `data/`, `config.json`, `.monitor-config.json`, `*.log` and `*.pid` out of version control. The included `.gitignore` does this. Never upload actual database files or screenshots containing real balances, API keys or private conversation titles.

## Data provenance and accuracy

See [docs/DATA-PROVENANCE.md](docs/DATA-PROVENANCE.md) for the complete notes. Short version:

1. The collector decodes DSH's compressed session logs incrementally, stores a local index and extracts only usage fields from model responses. Rows without usage are not guessed.
2. Token total = uncached input + cache-read + cache-write + output. The overview splits assistant and context-compaction usage.
3. DSH's built-in `tokenUsage` projection counts assistant-message usage only. An independent reconciliation on this machine found the monitor's assistant total matched that projection up to live-write timing, with the expected difference equal to persisted compaction usage.
4. The account balance API knows the wallet; it does not expose an account-wide token ledger here. Therefore the local total cannot be used to argue with a provider-side account usage page — the scopes differ. The UI explicitly labels its KPI “local logs”.

## Testing

```bash
node --test test/monitor.test.mjs test/plugin.test.mjs
# or: npm test
```

The suite covers ingest, aggregation and cost math, deduplication/idempotence, HTTP endpoints, export, and plugin manifest/client contracts.

## Project layout

```text
index.js                  DSH host plugin: exposes authenticated local bridge and auto-start
client.js                 DSH right-sidebar web client
locale/                   Plugin metadata (zh, en)
cordis.patch.yml          DSH bundle insertion patch
public/                   Standalone dashboard: HTML, CSS, dependency-free JS, SVG icon
src/
  cli.mjs                 Standalone entrypoint and option parsing
  collector.mjs           Incremental log discovery and scanning
  ingest.mjs              Event normalization, usage and tool pairing
  log-reader.mjs          zstd/frame reader for DSH logs
  db.mjs                  SQLite schema and storage
  queries.mjs             Snapshot, series, filters and exports
  pricing.mjs             Peak/off-peak price tables and cost math
  alerts.mjs              Deterministic threshold checks
  balance.mjs             Optional official balance polling and history
  server.mjs              Loopback HTTP API and static server
  config.mjs              Defaults and config merging
scripts/                  Windows service helpers and synthetic demo server
docs/                     Data notes and synthetic screenshots
test/                     Node test suite
```

## Contributing

Issues and pull requests are welcome. Good first contributions: verified compatibility reports for other DSH versions/platforms, provider price-table updates with an official source link, accessibility improvements and translations. Please include steps to reproduce, DSH version, OS and screenshots with **synthetic or redacted** data only.

## License

[MIT](LICENSE). This is a community project and is not an official DeepSeek product. “DeepSeek” and “DeepSeek Harness” are used only to describe compatibility.
