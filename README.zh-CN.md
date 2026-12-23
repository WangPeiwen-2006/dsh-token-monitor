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
[![Bilingual UI](https://img.shields.io/badge/UI-中文%20%7C%20English-D97706?style=flat-square)](README.md#english)
[![MIT License](https://img.shields.io/badge/license-MIT-475569?style=flat-square)](LICENSE)

[English](README.md) · [中文完整 README](README.zh-CN.md) · [新手指南：原理、共享 Key 与适用边界](docs/INTRO.zh-CN.md) · [数据来源与统计口径](docs/DATA-PROVENANCE.md)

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

## 为什么值得装进 DSH？

DSH 已经在本地会话日志中记录详细用量，但这些记录散落在多条事件流里，想看一段时间内的整体情况并不直观。DSH Token Monitor 将它们整理成一个清晰、耐看的工作台：

- **一眼看清用量** —— 未缓存输入、缓存重读、缓存写入、模型输出、助手消息、直接工具调用、模型回合、真实用户输入八项核心指标。
- **透明的成本归因** —— 可配置峰谷时段与模型单价，按 token 类型展示估算成本，并明确说明它是估算，不是官方账单。
- **会话与工具洞察** —— 单个会话的 token 构成、缓存占比、活动时间；直接工具调用与 PTC 子调用的次数、错误、耗时、返回文本量。
- **实时 API 余额** —— 可选地使用 DSH 已配置的 API 密钥只读调用 DeepSeek 官方 `/user/balance`，展示充值/赠金与余额趋势。
- **确定性告警** —— token 阈值、缓存占比、工具失败、未关闭调用、超长单步、低余额等规则；不调用模型做判断。
- **事件浏览器** —— 按会话、类型、类别、输入来源筛选和搜索，支持分页及 CSV/JSON 导出。
- **视觉与可达性** —— 浅色/深色主题、中英文界面、键盘焦点样式、减少动效偏好支持、从宽屏到 390 px 手机宽度的响应式布局。
- **两个界面，一套引擎** —— DSH 右侧栏里有一个紧凑面板，独立端口有完整看板。

| 深色 · 英文 | 手机 · 中文 |
| --- | --- |
| ![深色主题合成数据看板](docs/assets/dashboard-dark.png) | ![移动端响应式合成数据看板](docs/assets/dashboard-mobile.png) |

## 先看这里：数字代表什么

DSH Token Monitor 是**本机日志观测工具**，不是服务商账单系统的连接器。

- **tokens 与估算成本只来自本机现存 DSH 会话日志中的 usage 字段。** 总计 = 未缓存输入 + 缓存重读 + 缓存写入 + 模型输出，统计助手消息以及上下文压缩（compaction）落盘的用量，不猜测缺失记录。
- **DSH 内置 token 统计只累计助手消息。** DSH Token Monitor 额外纳入 `compaction/summary` 的落盘 usage，因为压缩同样消耗真实 token。因此两个本机数字可能相差一个 compaction 的量。
- **它不是账户总用量，也不是官方账单。** 已从磁盘删除的会话、其他 profile 或机器、同一账号下其他客户端的用量、服务商侧调整，都无法从本机日志看到。DeepSeek 平台用量页与这里不同是正常的，不能据此断言任何一方“漏算”。
- **成本是估算。** 按配置中的牌价、峰谷时段和 token 类型相乘得出；优惠、赠金、节假日、计费取整、重试或调价都可能使结果与官方费用不同。
- **余额与用量是两回事。** 余额卡片显示官方接口返回的钱包余额，而不是由本地 tokens 推算。
- **Key 是谁的，不改变本地 token 算法。** 即使 API Key 是别人共享给你的，只要你的 DSH 正常把 usage 写进本机日志，DSH Token Monitor 就能统计**你这台电脑上的 DSH 用量**。它无法看到同一 Key 在其他客户端、其他电脑或别人手里的消耗；共享余额也可能包含他人消费。

界面在 KPI 上明确标注“本机日志累计 tokens”，在构成卡片下方与页脚解释上述口径。精确公式、核对方法和差异排查见 [docs/DATA-PROVENANCE.md](docs/DATA-PROVENANCE.md)。

## 功能概览

| 区域 | 内容 |
| --- | --- |
| 总览 | 1 小时、今天、24 小时、7 天、全部；实时状态、最近事件、最近扫描、阈值告警 |
| Token 构成 | 四类 token 占比、总量、助手与压缩拆分、缓存比例 |
| 成本 | 峰谷价格表、按模型/时段估算、未定价模型提示 |
| 账户余额 | 官方余额、可用性、充值与赠金拆分、刷新耗时、历史走势、异常时保留旧值提示 |
| 活动趋势 | token 堆叠柱状图与工具调用柱状图，时间桶随范围自适应 |
| 会话 | 标题、最近模型/路由、助手数、回合数、tokens、缓存占比、工具次数、最近活动 |
| 工具 | 直接调用与 PTC 配对、成功/错误/未关闭数、平均/最大耗时、返回文本量 |
| 模型与路由 | 按 provider/model 归因事件次数与各 token 桶 |
| 事件构成与明细 | 按事件类型、用户来源分类；筛选、仅看错误、分页、导出 CSV/JSON |
| 系统健康 | 采集器状态、扫描周期、已处理记录、索引事件数、坏行数、凭据来源、数据库大小 |

## 环境要求与兼容性

| 组件 | 状态 |
| --- | --- |
| DSH 插件 | 面向 DSH `0.3.0-rc.4` 与 `0.3.0-rc.5`，在 **Windows DSH Desktop + Node 24** 实际加载验证 |
| 独立监控服务 | Node.js **24+**，运行时零 npm 依赖；附带 Windows 启停脚本 |
| 看板 | 现代常青浏览器；已在无头 Chrome 的 1440、1040、390 px 宽度验证浅色、深色、中文、英文 |
| 其他平台 | 服务端只使用 Node 内置模块，非 Windows 可直接 `node src/cli.mjs`；macOS/Linux 与其他 DSH 版本尚未实测 |

兼容性提示：

- Windows PowerShell 若禁止运行 `npm.ps1`，请用 `npm.cmd test` 或直接 `node --test ...`。
- `.cmd` / `.ps1` 辅助脚本仅适用于 Windows；其他系统直接运行 `node src/cli.mjs`。
- DSH 插件 API 仍处在 1.0 之前。未来版本若有变化，欢迎带 DSH 版本和截图提 issue。

## 备用安装方式：本地目录

**日常使用请优先用上面的 GitHub 地址直装。** 需要离线保存或参与开发时，可以克隆仓库，然后在 DSH 的 **插件 → 添加插件** 中粘贴克隆目录的绝对路径：

```bash
git clone https://github.com/WangPeiwen-2006/dsh-token-monitor.git
# 然后在 DSH 的“添加插件”输入框中粘贴 dsh-token-monitor 文件夹的绝对路径
```

安装完成后启用 **DSH Token Monitor**。在任意会话右侧栏顶部的“＋”菜单里打开它；也可以从插件管理页的插件卡片打开。Host 桥接默认连接 `http://127.0.0.1:18765`，需要时会用 DSH 自带的 Node 运行时拉起本地监控服务。独立看板也一直可以在这个地址访问。

Host 桥接环境变量：

| 变量 | 作用 |
| --- | --- |
| `DSH_ACCOUNT_MONITOR_AUTOSTART=0` | 禁止自动启动本地服务，由你自行启动 |
| `DSH_ACCOUNT_MONITOR_URL` | 指向另一个正在运行的本地监控实例 |

插件只负责右侧栏 UI 与同源桥接。禁用插件不会删除 DSH 原始会话日志或监控数据库；如需停止后台服务，在 Windows 可运行 `stop-monitor.cmd`。

> **尚未发布到 npm 或 DSH 社区市场。** 目前以 GitHub 仓库为准；请在 DSH 的“添加插件”里输入上方 GitHub 地址，或使用本地克隆目录。

## 独立运行

```bash
# 在仓库根目录
node src/cli.mjs
# 打开 http://127.0.0.1:18765/
```

服务始终只监听 `127.0.0.1`。常用参数：

```text
--config <file>       JSON 配置文件；默认读取当前目录存在的 config.json
--port <number>       监听端口，默认 18765
--data-dir <dir>      本地 SQLite 数据库和运行时文件目录
--sessions-dir <dir>  DSH 会话日志根目录
--no-balance          不请求 DeepSeek 余额
--help                显示帮助
```

Windows 也可直接双击 `start-monitor.cmd` 后台启动、`stop-monitor.cmd` 停止；`scripts/status-monitor.ps1` 查看状态。首次启动默认在 `./data/monitor.db` 创建本地索引，并增量扫描 `%USERPROFILE%\.dsh\sessions`（或 `DSH_HOME` 下的 `sessions`）。

### 免真实数据预览：合成演示

```bash
npm run demo
# 或：node scripts/demo.mjs --port 18766 --no-open
```

打开终端显示的地址（默认 `http://127.0.0.1:18766/?range=all&lang=zh`）。Demo 用真实看板静态资源连接内存中的虚构数据：四个虚构会话、虚构事件、余额和估算成本。它**不读取日志或凭据、不访问外网、不向磁盘写监控数据**，也是生成截图的推荐方式。

## 配置

复制 [`config.example.json`](config.example.json) 为运行目录的 `config.json`（或使用 `--config`）。只合并已知键。

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `port` | `18765` | 仅本机；可用 `--port` 覆盖 |
| `sessionsDir` | `<DSH_HOME>/sessions` | 包含 `session.v4.jsonl.zstd` 的日志根目录 |
| `dataDir` | `./data` | 本地 SQLite 与运行时文件，已从 Git 排除 |
| `scanIntervalMs` | `1000` | 最小 250 |
| `balanceIntervalMs` | `60000` | 最小 5000 |
| `balanceTimeoutMs` | `15000` | 余额请求超时 |
| `disableBalance` | `false` | 为 true 时完全不请求余额 |
| `apiKeyEnv` | `DEEPSEEK_API_KEY` | 首先检查的环境变量名 |
| `previewChars` | `280` | 事件摘要截断长度，80–1000 |
| `thresholds` | 见示例 | 日/小时 tokens、缓存占比、单步、重复工具错误、未关闭调用、低余额阈值 |
| `pricing` | `src/pricing.mjs` 中可配置的默认表 | 币种、工作日、峰时窗口、节假日、各模型每百万 tokens 单价 |

### 密钥与隐私

- 余额功能是可选的：`--no-balance` 或 `disableBalance: true` 可全程离线。
- 开启时，服务依次读取指定环境变量和 DSH 本地凭据文件（默认 `~/.dsh/.credentials.yaml`），密钥只用于本地进程直连 DeepSeek 官方 `/user/balance`，不会出现在 API 响应、页面 HTML、日志或导出中。
- 如果这是别人共享的 Key、受限 Key，或来自不提供 DeepSeek 官方余额接口的第三方中转站，余额查询可能失败或含义不同。它不影响本地日志统计，也可以用 `--no-balance` 关闭余额请求。详细边界见 [项目介绍与适用范围](docs/INTRO.zh-CN.md)。
- 采集器只读取会话日志，不写入原始日志，不调用模型来生产监控数据，也不向会话发送消息。
- 独立端口的 API **没有登录认证**，因此只绑定回环地址。请不要做端口转发或公网反向代理。DSH 插件桥接则经过 DSH 自身登录校验。
- 提交前确认不要纳入 `data/`、`config.json`、`.env`、`*.db` 或真实截图。`.gitignore` 已排除常见本地文件；不要上传真实数据库或包含真实余额、会话标题的截图。

## 测试

```bash
node --test test/monitor.test.mjs test/plugin.test.mjs
# 或：npm test
```

测试覆盖日志读取/归一化、聚合与成本计算、幂等、HTTP 接口与导出、插件清单与前端契约。

## 目录结构

```text
index.js                  DSH Host 插件：认证桥接与按需启动
client.js                 DSH 右侧栏客户端
locale/                   插件元数据（中文、英文）
cordis.patch.yml          DSH bundle 注入补丁
public/                   独立看板 HTML/CSS/零依赖 JS/图标
src/                      采集、存储、查询、定价、告警、余额、HTTP、配置
scripts/                  Windows 服务脚本与离线合成 Demo
docs/                     数据口径文档与合成演示截图
test/                     Node 测试
```

## 参与贡献

欢迎 issue 与 PR。适合入手的方向：其他 DSH 版本/平台的兼容性实测、带官方来源的牌价更新、可达性与翻译改进。报告问题时请附复现步骤、系统、DSH 版本，并只使用**合成或脱敏**的数据截图。

## 许可证与声明

[MIT](LICENSE)。这是社区项目，不是 DeepSeek 官方产品；文中提及 DeepSeek 与 DeepSeek Harness 仅用于说明兼容对象。
