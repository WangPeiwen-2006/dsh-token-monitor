/* Account Monitor — dependency-free dashboard for local DSH telemetry. */
const $ = (id) => document.getElementById(id)
const HOUR = 3_600_000
const DAY = 86_400_000
const APP_VERSION = '2.0.0'
const RANGE_KEYS = ['1h', 'today', '24h', '7d', 'all']
const TOOLS_PREVIEW = 8
const query = new URLSearchParams(location.search)
const storage = {
  get(key) { try { return localStorage.getItem(key) } catch { return null } },
  set(key, value) { try { localStorage.setItem(key, value) } catch { /* storage can be disabled */ } },
}

const DICTS = {
  zh: {
    docTitle: 'Account Monitor · DeepSeek Harness 用量与成本',
    skip: '跳到主要内容',
    refresh: '立即刷新', refreshing: '刷新中…', refreshed: '已重新扫描日志并刷新余额', refreshFailed: '刷新失败：{error}',
    live: '实时', connecting: '连接中…', disconnected: '连接断开 · 正在重试',
    switchTheme: '切换明暗主题', switchToLight: '切换到浅色主题', switchToDark: '切换到深色主题', switchLang: 'Switch to English',
    eyebrow: '本机只读 · 零模型调用',
    heroLead: '每一笔 token，', heroAccent: '都有迹可循。',
    heroSub: '本机发现 <strong>{sessions}</strong> 个会话 · 最近落盘 {lastEvent} · 最近扫描 {lastScan}{balanceNote}',
    balanceRecoverySuffix: ' · 余额接口待恢复', loadingHero: '正在读取本机 DSH 日志和当前 API 余额…', loadingCard: '正在加载…',
    range_1h: '近 1 小时', range_today: '今天', range_24h: '近 24 小时', range_7d: '近 7 天', range_all: '全部历史',
    earliest: '最早记录', timezone: '时区 {tz}', rangeLine: '{title} · {from} → {to}',
    allClearTitle: '确定性阈值检查全部通过', allClearDetail: '未发现越过用量、上下文、工具错误或余额阈值的情况。',
    kpiTotal: '本机日志累计 tokens', kpiCache: '缓存重读', kpiInput: '未缓存输入', kpiOutput: '模型输出', kpiAssistant: '助手消息', kpiTools: '直接工具调用', kpiTurns: '模型回合', kpiUsers: '真实用户输入',
    subTotal: '助手 <b>{assistant}</b> + 上下文压缩 <b>{compaction}</b>', subTokens: '<b>{tokens}</b> tokens · {share}', shareOfTotal: '占总量 {share}',
    unitMessages: '条', unitCalls: '次', unitTurns: '个', subAssistant: '带用量 <b>{used}</b> · 缺失 <b>{missing}</b> · 请求尝试 {attempts}', subTools: '错误 <b>{errors}</b> · 未闭合 <b>{pending}</b> · PTC 子调用 <b>{ptc}</b>', subTurns: '模型步骤 <b>{steps}</b> · 回合错误 <b>{errors}</b> · 压缩 <b>{compactions}</b>', subUsers: 'user-role 共 <b>{all}</b> · 其他来源 {other}',
    tokenTitle: 'Token 构成与成本归因', tokenDesc: '来自本机现存会话实际落盘的 usage 字段，包含助手消息与上下文压缩；不含其他客户端、已删除记录或平台账户级用量。',
    tokenCache: '缓存重读', tokenInput: '未缓存输入', tokenOutput: '模型输出', tokenWrite: '缓存写入', tokenTotal: '总量', tokensLower: 'tokens',
    costEstimate: '按 DeepSeek 官方峰谷牌价估算 · 非官方账单', costNote: '工作日 09:00–12:00 / 14:00–18:00 为高峰，其余为空闲；未计优惠、赠金、节假日调休与未落盘费用。', costPeriods: '高峰 {peak}（{peakEvents} 条） · 空闲 {offpeak}（{offEvents} 条）', costFallback: '其中 {events} 条未知模型事件按 {models} → flash 牌价暂估。', costDisabled: '价格表已关闭（全部单价为 0），因此这里只显示 token 与结构占比，不把总 tokens 冒充成金额。可在 config.json 的 pricing.models 修改牌价。', costEstimateShort: '牌价估算',
    balanceTitle: 'DeepSeek API 账户余额', balanceDesc: '使用当前 DSH 已配置的 API，只读调用官方 /user/balance；密钥不出本机进程。',
    available: '可用', unavailable: '不可用', walletCaption: '钱包 total_balance', walletTotal: '总额', walletTopUp: '充值', walletGranted: '赠金', noWallets: '接口没有返回钱包明细',
    balanceUpdated: '成功刷新 {time}（{ago}）', balanceSource: '凭据：{source}', balancePoll: '每 {sec} 秒轮询', balanceLatency: '耗时 {latency}', balanceDisabled: '余额查询已在配置中关闭。日志用量与工具监控仍正常工作。', balanceNoSnapshot: '还没有成功的余额快照。', balanceWaiting: '等待首次刷新', balanceRefreshing: '刷新中', balanceWaitingState: '等待', balanceCredSource: '凭据来源：{source}', balanceApiState: '接口状态：{state}', balanceStale: '刷新失败：{error}；以下为上一次成功快照（{time}）。', sparkAria: '余额历史曲线，从 {from} 到 {to}',
    chartTitle: '用量与调用节奏', chartDesc: '横轴为本地时间；悬停柱形可查看该时段完整分项。统计粒度随范围自动调整。', tokenUsage: 'Token 用量', buckets: '{n} 个时段', toolActivity: '工具调用', toolSummary: '直接 {direct} · PTC {ptc}', directTools: '直接工具调用', ptcCalls: 'PTC 子调用', emptyTokens: '所选时段没有 token 用量记录', emptyCalls: '所选时段没有工具调用记录', ariaTokens: '各时段 token 用量堆叠柱状图', ariaCalls: '各时段工具调用次数柱状图', chartTokenTip: '{bucket} · 总量 {total} tokens｜缓存重读 {cache} · 未缓存 {input} · 输出 {output} · 缓存写入 {write}｜助手消息 {messages} · 回合 {turns}', chartToolTip: '{bucket} · 直接调用 {direct} 次 · PTC 子调用 {ptc} 次',
    sessionsTitle: '会话', sessionsDesc: '本机发现 {n} 个会话；用量为所选时段的数值，最近活动不等同于进程级运行状态。', exportSessions: '导出会话 CSV', colSession: '会话', colModel: '最新模型', colAssistant: '助手消息', colTokens: 'tokens', colCacheShare: '缓存占比', colToolCalls: '工具调用', colLastActive: '最近活动', recentActive: '最近活跃', childSession: '子会话', modelUnknown: '未记录', turnsShort: '{n} 回合', filterSession: '只看此会话 →', ptcShort: 'PTC {n} · 错 {e}', emptySessions: '还没有发现 DSH 会话日志', sessionAria: '聚焦会话 {title} 的事件',
    toolsTitle: '工具明细', toolsDesc: '直接工具按 tool/call → tool/result 配对；PTC 子调用按 dispatch-start → dispatch 配对。返回字符只统计文本块，图片另计。', exportTools: '导出工具 CSV', colTool: '工具', colCalls: '调用', colErrors: '错误', colPending: '未闭合', colAvg: '平均耗时', colMax: '最大耗时', colReturn: '返回文本', colLastCall: '最近调用', kindDirect: '直接工具', kindPtc: 'PTC 子调用', toolsShowing: '显示 {shown} / {total} 个工具组，按调用次数排序', showAllTools: '显示全部 {total} 个', showTopTools: '收起，仅看前 {shown} 个', images: '图片 {n}', emptyTools: '所选时段没有工具调用记录', errorTitle: '错误',
    modelsTitle: '模型与路由', modelsDesc: '按用量事件记录的 provider / model 归因，区分官方 API 路由与其他路由的消耗。', colModelRoute: '模型 / 路由', colUsageEvents: '用量事件', colUncached: '未缓存输入', colOutput: '模型输出', colTotal: '总 tokens', emptyModels: '所选时段没有带用量的模型事件',
    compositionTitle: '事件构成', compositionDesc: '覆盖所选范围的全部事件；user-role 消息按 source.kind 拆分，监控自动上报单独归类。', inputSources: 'user-role 消息来源 · {n} 条', eventTypes: '事件类型 · {kinds} 种 · {count} 条', none: '无', errorShort: '错 {n}',
    eventsTitle: '事件明细', eventsDesc: '只保存摘要与截断预览，不复制完整对话或图片；点击会话列可聚焦该会话。自动刷新只更新最新一页。', exportFilteredCsv: '导出筛选 CSV', exportSnapshot: '导出快照 JSON', filterSession: '会话', filterType: '事件类型', filterInput: '输入来源', allSessions: '全部会话（{n}）', allEvents: '全部事件', allSources: '全部来源', resetFilters: '重置筛选', eventTime: '时间', eventSession: '会话', eventType: '事件类型', eventSummary: '摘要', eventTokens: 'tokens', eventDuration: '耗时', eventChars: '字符', noSummary: '（无摘要）', noEvents: '当前筛选下没有事件', eventsLoadError: '读取事件失败：{error}', eventsCount: '共 {total} 条，已显示 {shown} 条', loadMore: '载入更多', eventSeq: '#{n}', eventTurn: '回合 {n}', eventStep: '步骤 {n}', eventTokenTip: '缓存重读 {cache} · 未缓存 {input} · 输出 {output} · 缓存写 {write}', filterSessionWarn: '会话', exactTypes: '精确事件类型', catUsage: '按类别：带用量模型调用', catTools: '按类别：工具事件', catMessages: '按类别：用户/上下文消息', catAssistant: '按类别：助手消息', catLifecycle: '按类别：回合/步骤/配置', catJobs: '按类别：后台任务', catCompaction: '按类别：上下文压缩', catErrors: '仅错误事件',
    healthTitle: '数据口径与系统健康', healthSummary: '只读本地日志 · 心跳由浏览器定时请求体现', viewDetails: '查看详情', needsAttention: '需检查', healthIntro: '监控独立运行、只读原始日志；心跳由浏览器定时请求 /api/snapshot 体现。无模型调用、无会话注入。',
    hStatus: '采集状态', hOk: '正常 · 只读扫描', hCheck: '需检查：{error}', hLastScan: '最近扫描', hPeriod: '扫描周期', hPeriodVal: '{ms} ms · 已完成 {count} 次', hFiles: '扫描文件', hFilesVal: '{files} 个 · 读取帧 {frames}', hRecords: '已解析记录', hIndexed: '数据库事件总数', hNewIndexed: '本次运行新索引', hMalformed: '格式错误', hCollectorErrors: '采集错误', hRows: '{n} 行', hCount: '{n} 条', hCred: '余额凭证', hNotChecked: '未检查', hPoll: '余额轮询', hPollVal: '{sec} 秒 · {state}', hNoErrors: '无错误', hDb: '本地数据库', hLogsDir: '日志目录', hRecentErrors: '最近采集错误', hErrorItem: '{time} · {source} · 次数 {count} · {message}',
    footer: '口径说明：仅统计本机现存 DSH 会话日志中带用量的模型调用（助手消息与上下文压缩）；未缓存输入 = <code>inputTokens</code>，缓存重读 = <code>cacheReadTokens</code>，输出 = <code>outputTokens</code>。它不等于 DeepSeek 平台账户级总用量或官方账单：已删除会话、其他客户端及同账户其他来源不在本机日志中，费用只是按配置牌价估算。余额来自当前 DSH 配置的 DeepSeek API。监控只读本机日志，不修改会话、不调用模型、不自动向任何会话发消息。',
    agoNow: '刚刚', agoSeconds: '{n} 秒前', agoMinutes: '{n} 分钟前', agoHours: '{n} 小时前', agoDays: '{n} 天前', noValue: '—',
  },
  en: {
    docTitle: 'Account Monitor · Usage & cost for DeepSeek Harness',
    skip: 'Skip to main content',
    refresh: 'Refresh', refreshing: 'Refreshing…', refreshed: 'Logs rescanned and balance refreshed', refreshFailed: 'Refresh failed: {error}',
    live: 'Live', connecting: 'Connecting…', disconnected: 'Connection lost · retrying',
    switchTheme: 'Toggle color theme', switchToLight: 'Switch to light theme', switchToDark: 'Switch to dark theme', switchLang: '切换到中文',
    eyebrow: 'LOCAL-FIRST OBSERVABILITY',
    heroLead: 'Every token, every tool call —', heroAccent: 'accounted for.',
    heroSub: '<strong>{sessions}</strong> local sessions · last event {lastEvent} · last scan {lastScan}{balanceNote}',
    balanceRecoverySuffix: ' · balance API recovering', loadingHero: 'Reading local DSH logs and current API balance…', loadingCard: 'Loading…',
    range_1h: 'Last hour', range_today: 'Today', range_24h: 'Last 24 hours', range_7d: 'Last 7 days', range_all: 'All time',
    earliest: 'first record', timezone: '{tz}', rangeLine: '{title} · {from} → {to}',
    allClearTitle: 'All deterministic threshold checks pass', allClearDetail: 'No usage, context, tool-error or balance threshold was crossed.',
    kpiTotal: 'Tokens in local logs', kpiCache: 'Cache reads', kpiInput: 'Uncached input', kpiOutput: 'Model output', kpiAssistant: 'Assistant messages', kpiTools: 'Direct tool calls', kpiTurns: 'Model turns', kpiUsers: 'Real user messages',
    subTotal: '<b>{assistant}</b> assistant + <b>{compaction}</b> compaction', subTokens: '<b>{tokens}</b> tokens · {share}', shareOfTotal: '{share} of total',
    unitMessages: 'msgs', unitCalls: 'calls', unitTurns: 'turns', subAssistant: '<b>{used}</b> with usage · <b>{missing}</b> missing · {attempts} attempts', subTools: '<b>{errors}</b> errors · <b>{pending}</b> pending · <b>{ptc}</b> PTC sub-calls', subTurns: '<b>{steps}</b> steps · <b>{errors}</b> turn errors · <b>{compactions}</b> compactions', subUsers: '<b>{all}</b> user-role total · {other} other sources',
    tokenTitle: 'Token mix & cost attribution', tokenDesc: 'Built from usage persisted by sessions still on this machine, including assistant messages and context compaction. Other clients, deleted records and account-wide provider usage are not included.',
    tokenCache: 'Cache reads', tokenInput: 'Uncached input', tokenOutput: 'Model output', tokenWrite: 'Cache writes', tokenTotal: 'Total', tokensLower: 'tokens',
    costEstimate: 'Estimated with DeepSeek peak/off-peak rates · not a bill', costNote: 'Peak: weekdays 09:00–12:00 and 14:00–18:00 Beijing time; all other hours are off-peak. Discounts, grants, holiday shifts and unflushed usage are excluded.', costPeriods: 'Peak {peak} ({peakEvents}) · Off-peak {offpeak} ({offEvents})', costFallback: '{events} unknown-model events were estimated with the {models} → flash rate.', costDisabled: 'The price table is disabled (all rates are zero), so only token structure is shown rather than presenting tokens as money. Restore rates in pricing.models in config.json.', costEstimateShort: 'Rate estimate',
    balanceTitle: 'DeepSeek API balance', balanceDesc: 'Read-only call to the official /user/balance endpoint using the API configured in DSH. The key never leaves the local process.',
    available: 'Available', unavailable: 'Unavailable', walletCaption: 'wallet total_balance', walletTotal: 'Total', walletTopUp: 'Top-up', walletGranted: 'Granted', noWallets: 'The API returned no wallet details',
    balanceUpdated: 'Refreshed {time} ({ago})', balanceSource: 'Credential: {source}', balancePoll: 'Polled every {sec}s', balanceLatency: 'Took {latency}', balanceDisabled: 'Balance polling is disabled in config. Usage and tool monitoring still work.', balanceNoSnapshot: 'No successful balance snapshot yet.', balanceWaiting: 'Waiting for first refresh', balanceRefreshing: 'Refreshing', balanceWaitingState: 'Waiting', balanceCredSource: 'Credential source: {source}', balanceApiState: 'API state: {state}', balanceStale: 'Refresh failed: {error}. Showing the last successful snapshot ({time}).', sparkAria: 'Balance history from {from} to {to}',
    chartTitle: 'Usage & tool activity', chartDesc: 'The x-axis uses local time. Hover a bar for the full breakdown. Bucket size adapts to the selected range.', tokenUsage: 'Token usage', buckets: '{n} intervals', toolActivity: 'Tool calls', toolSummary: 'Direct {direct} · PTC {ptc}', directTools: 'Direct tool calls', ptcCalls: 'PTC sub-calls', emptyTokens: 'No token usage in this range', emptyCalls: 'No tool calls in this range', ariaTokens: 'Stacked bar chart of token usage by interval', ariaCalls: 'Bar chart of tool calls by interval', chartTokenTip: '{bucket} · {total} tokens total | cache read {cache} · uncached {input} · output {output} · cache write {write} | {messages} assistant messages · {turns} turns', chartToolTip: '{bucket} · {direct} direct calls · {ptc} PTC sub-calls',
    sessionsTitle: 'Sessions', sessionsDesc: '{n} local sessions. Usage covers the selected range; recent activity is not a live process status.', exportSessions: 'Export sessions CSV', colSession: 'Session', colModel: 'Latest model', colAssistant: 'Assistant msgs', colTokens: 'Tokens', colCacheShare: 'Cache share', colToolCalls: 'Tool calls', colLastActive: 'Last activity', recentActive: 'Recently active', childSession: 'Child session', modelUnknown: 'Not recorded', turnsShort: '{n} turns', filterSession: 'View session events →', ptcShort: 'PTC {n} · {e} errors', emptySessions: 'No DSH session logs discovered yet', sessionAria: 'Focus events for session {title}',
    toolsTitle: 'Tool breakdown', toolsDesc: 'Direct tools pair tool/call → tool/result; PTC sub-calls pair dispatch-start → dispatch. Returned characters count text blocks only; images are separate.', exportTools: 'Export tools CSV', colTool: 'Tool', colCalls: 'Calls', colErrors: 'Errors', colPending: 'Pending', colAvg: 'Avg time', colMax: 'Max time', colReturn: 'Text returned', colLastCall: 'Last call', kindDirect: 'Direct tool', kindPtc: 'PTC sub-call', toolsShowing: 'Showing {shown} of {total} tool groups, sorted by calls', showAllTools: 'Show all {total}', showTopTools: 'Collapse to top {shown}', images: '{n} images', emptyTools: 'No tool calls in this range', errorTitle: 'Error',
    modelsTitle: 'Models & routes', modelsDesc: 'Attribution from provider and model on every usage event, separating the official API route from other routes.', colModelRoute: 'Model / route', colUsageEvents: 'Usage events', colUncached: 'Uncached input', colOutput: 'Model output', colTotal: 'Total tokens', emptyModels: 'No model usage events in this range',
    compositionTitle: 'Event composition', compositionDesc: 'Every event in the selected range. User-role messages are split by source.kind; automated monitor reports are classified separately.', inputSources: 'user-role message sources · {n}', eventTypes: 'Event types · {kinds} kinds · {count} events', none: 'None', errorShort: '{n} errors',
    eventsTitle: 'Event stream', eventsDesc: 'Only summaries and truncated previews are stored — never full conversations or images. Click a session to focus its events. Auto-refresh updates only the latest page.', exportFilteredCsv: 'Export filtered CSV', exportSnapshot: 'Export snapshot JSON', filterSession: 'Session', filterType: 'Event type', filterInput: 'Input source', allSessions: 'All sessions ({n})', allEvents: 'All events', allSources: 'All sources', resetFilters: 'Reset filters', eventTime: 'Time', eventSession: 'Session', eventType: 'Event type', eventSummary: 'Summary', eventTokens: 'Tokens', eventDuration: 'Duration', eventChars: 'Chars', noSummary: '(no summary)', noEvents: 'No events match these filters', eventsLoadError: 'Could not load events: {error}', eventsCount: '{total} events · showing {shown}', loadMore: 'Load more', eventSeq: '#{n}', eventTurn: 'turn {n}', eventStep: 'step {n}', eventTokenTip: 'cache read {cache} · uncached {input} · output {output} · cache write {write}', filterSessionWarn: 'Session', exactTypes: 'Exact event types', catUsage: 'Category: model calls with usage', catTools: 'Category: tool events', catMessages: 'Category: user / context messages', catAssistant: 'Category: assistant messages', catLifecycle: 'Category: turns / steps / config', catJobs: 'Category: background jobs', catCompaction: 'Category: context compaction', catErrors: 'Errors only',
    healthTitle: 'Data provenance & system health', healthSummary: 'Local logs only · heartbeat is the dashboard\'s polling request', viewDetails: 'View details', needsAttention: 'Needs attention', healthIntro: 'The monitor runs independently and reads raw logs only. Its heartbeat is the browser\'s periodic /api/snapshot request. No model calls, no session injection.',
    hStatus: 'Collector status', hOk: 'Healthy · read-only scan', hCheck: 'Check: {error}', hLastScan: 'Last scan', hPeriod: 'Scan interval', hPeriodVal: '{ms} ms · {count} scans', hFiles: 'Files scanned', hFilesVal: '{files} files · {frames} frames read', hRecords: 'Records parsed', hIndexed: 'Indexed events', hNewIndexed: 'Indexed this run', hMalformed: 'Malformed lines', hCollectorErrors: 'Collector errors', hRows: '{n} lines', hCount: '{n}', hCred: 'Balance credential', hNotChecked: 'Not checked', hPoll: 'Balance polling', hPollVal: 'every {sec}s · {state}', hNoErrors: 'No errors', hDb: 'Local database', hLogsDir: 'Log directory', hRecentErrors: 'Recent collector errors', hErrorItem: '{time} · {source} · {count}× · {message}',
    footer: 'Scope: only model calls with usage in DSH session logs still present on this machine (assistant messages and context compaction). Uncached input = <code>inputTokens</code>; cache reads = <code>cacheReadTokens</code>; output = <code>outputTokens</code>. This is not the account-wide DeepSeek platform total or an official bill: deleted sessions, other clients and other sources on the same account are not in these logs. Cost is a rate estimate from your configured price table. Balance comes from the DeepSeek API configured in DSH. The monitor only reads local logs — it never edits sessions, calls models or messages them.',
    agoNow: 'just now', agoSeconds: '{n}s ago', agoMinutes: '{n}m ago', agoHours: '{n}h ago', agoDays: '{n}d ago', noValue: '—',
  },
}

const TYPE_NAMES = {
  zh: {
    'assistant/message': '助手消息', 'user/message': '用户/上下文', 'tool/call': '工具调用', 'tool/result': '工具结果', 'tool/ptc-dispatch-start': 'PTC 子调用开始', 'tool/ptc-dispatch': 'PTC 子调用', 'turn/start': '回合开始', 'turn/end': '回合结束', 'step/start': '模型步骤开始', 'step/end': '模型步骤结束', 'compaction/summary': '上下文压缩', 'compaction/start': '压缩开始', 'compaction/end': '压缩结束', 'compaction/prune': '上下文裁剪', 'job/registered': '后台任务登记', 'job/settled': '后台任务结束', 'approval/asked': '请求授权', 'approval/decided': '授权结果', 'session/title': '会话标题', 'model/selection': '模型切换', 'request/context': '请求上下文', 'session/title-llm-request': '标题模型请求', 'web/deepseek-search-llm-request': '搜索模型请求', 'assistant/attempt': '模型请求尝试', 'agent/inbox/spliced': '消息入队/插入', 'command/run': '命令开始', 'command/done': '命令完成', 'goal/change': '目标变更', 'session-log-deepseek/delivery-accepted': '会话日志投递确认',
  },
  en: {
    'assistant/message': 'Assistant message', 'user/message': 'User / context', 'tool/call': 'Tool call', 'tool/result': 'Tool result', 'tool/ptc-dispatch-start': 'PTC call started', 'tool/ptc-dispatch': 'PTC sub-call', 'turn/start': 'Turn started', 'turn/end': 'Turn ended', 'step/start': 'Model step started', 'step/end': 'Model step ended', 'compaction/summary': 'Context compaction', 'compaction/start': 'Compaction started', 'compaction/end': 'Compaction ended', 'compaction/prune': 'Context pruned', 'job/registered': 'Job registered', 'job/settled': 'Job settled', 'approval/asked': 'Approval requested', 'approval/decided': 'Approval decided', 'session/title': 'Session title', 'model/selection': 'Model switched', 'request/context': 'Request context', 'session/title-llm-request': 'Title model request', 'web/deepseek-search-llm-request': 'Search model request', 'assistant/attempt': 'Model request attempt', 'agent/inbox/spliced': 'Inbox message inserted', 'command/run': 'Command started', 'command/done': 'Command finished', 'goal/change': 'Goal changed', 'session-log-deepseek/delivery-accepted': 'Log delivery accepted',
  },
}

const INPUT_NAMES = {
  zh: { user: '真实用户输入', 'auto-report': '监控自动上报', 'user-approval': '授权回执', 'runtime-context': '运行时上下文', 'skill-catalog': '技能目录', 'time-context': '时间上下文', 'ptc-mode': 'PTC 模式', 'cua-activity': 'CUA 活动', goal: 'Goal 自动回合', 'compact-checkpoint': '压缩检查点', schedule: '计划任务输入', 'tool-jobs': '后台任务通知', unknown: '未知来源' },
  en: { user: 'Real user input', 'auto-report': 'Automated monitor report', 'user-approval': 'Approval receipt', 'runtime-context': 'Runtime context', 'skill-catalog': 'Skill catalog', 'time-context': 'Time context', 'ptc-mode': 'PTC mode', 'cua-activity': 'CUA activity', goal: 'Goal auto-turn', 'compact-checkpoint': 'Compaction checkpoint', schedule: 'Scheduled task input', 'tool-jobs': 'Background job notice', unknown: 'Unknown source' },
}

const ICONS = {
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
  cache: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  input: '<path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M4 20h16"/>',
  output: '<path d="M12 21V9"/><path d="m7 13 5-5 5 5"/><path d="M4 4h16"/>',
  message: '<path d="M21 11.5a8.4 8.4 0 0 1-8.4 8.4H5L3 22V11.5A8.4 8.4 0 0 1 11.4 3h1.2A8.4 8.4 0 0 1 21 11.4v.1Z"/><path d="M8 10h8M8 14h5"/>',
  tools: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/>',
  turns: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2Z"/><circle cx="16.5" cy="14.5" r="1"/>',
  chart: '<path d="M5 20v-6M12 20V6M19 20V11"/><path d="M3 20h18"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  download: '<path d="M12 3v12m0 0-4-4m4 4 4-4M5 20h14"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z"/>',
}

const state = {
  lang: ['zh', 'en'].includes(query.get('lang')) ? query.get('lang') : (['zh', 'en'].includes(storage.get('dsh-am-lang')) ? storage.get('dsh-am-lang') : (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en'),
  theme: ['light', 'dark'].includes(query.get('theme')) ? query.get('theme') : (storage.get('dsh-am-theme') || (matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')),
  range: RANGE_KEYS.includes(query.get('range')) ? query.get('range') : 'today',
  offsetMinutes: -new Date().getTimezoneOffset(),
  snapshot: null, events: [], eventTotal: 0, eventSession: '', eventType: '', eventInput: '',
  eventsBusy: false, eventsSeq: 0, eventsShellLang: '', filterSignature: '', showAllTools: false, healthOpen: false,
  seq: 0, eventSeq: 0, refreshing: false, connected: false, lastOkAt: null, lastError: null,
}

function t(key, vars) {
  let text = DICTS[state.lang]?.[key] ?? DICTS.en[key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v))
  return text
}
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]))
}
function n(value) { return typeof value === 'number' && Number.isFinite(value) ? value : (Number.isFinite(Number(value)) ? Number(value) : 0) }
function pad2(value) { return String(value).padStart(2, '0') }
function intl() { return state.lang === 'zh' ? 'zh-CN' : 'en-US' }
function fmtInt(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—'
  return new Intl.NumberFormat(intl(), { maximumFractionDigits: 0 }).format(Math.round(Number(value)))
}
function compactParts(value) {
  const x = n(value), abs = Math.abs(x)
  if (state.lang === 'zh') {
    if (abs >= 1e8) return { value: (x / 1e8).toFixed(abs >= 1e10 ? 1 : 2), unit: '亿' }
    if (abs >= 1e4) return { value: (x / 1e4).toFixed(abs >= 1e6 ? 0 : 2), unit: '万' }
    return { value: fmtInt(x), unit: '' }
  }
  if (abs >= 1e9) return { value: `${(x / 1e9).toFixed(abs >= 1e10 ? 1 : 2)}B`, unit: '' }
  if (abs >= 1e6) return { value: `${(x / 1e6).toFixed(abs >= 1e8 ? 1 : 2)}M`, unit: '' }
  if (abs >= 1e3) return { value: `${(x / 1e3).toFixed(abs >= 1e5 ? 0 : 1)}K`, unit: '' }
  return { value: fmtInt(x), unit: '' }
}
function fmtCompact(value) { const parts = compactParts(value); return parts.unit ? `${parts.value}${parts.unit}` : parts.value }
function fmtShare(value, digits = 2) { return `${(n(value) * 100).toFixed(digits)}%` }
function fmtDuration(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(Number(ms))) return '—'
  const v = Math.max(0, Number(ms))
  if (v < 1000) return `${Math.round(v)} ms`
  if (v < 60_000) return `${(v / 1000).toFixed(v < 10_000 ? 2 : 1)} s`
  const m = Math.floor(v / 60_000), s = Math.round((v % 60_000) / 1000)
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m`
  return `${m}m ${s}s`
}
function fmtTime(ms) {
  if (!ms) return '—'
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}
function fmtShortTime(ms) {
  if (!ms) return '—'
  const d = new Date(ms)
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
}
function fmtClock(ms) { const d = new Date(ms); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}` }
function fmtAgo(ms, now = Date.now()) {
  if (!ms) return '—'
  const delta = Math.max(0, now - ms)
  if (delta < 15_000) return t('agoNow')
  if (delta < 60_000) return t('agoSeconds', { n: Math.round(delta / 1000) })
  if (delta < HOUR) return t('agoMinutes', { n: Math.floor(delta / 60_000) })
  if (delta < DAY) return t('agoHours', { n: Math.floor(delta / HOUR) })
  return t('agoDays', { n: Math.floor(delta / DAY) })
}
function fmtBytes(bytes) {
  const x = n(bytes)
  if (x < 1024) return `${x} B`
  if (x < 1024 ** 2) return `${(x / 1024).toFixed(1)} KB`
  if (x < 1024 ** 3) return `${(x / 1024 ** 2).toFixed(1)} MB`
  return `${(x / 1024 ** 3).toFixed(2)} GB`
}
function fmtMoney(value, symbol = '¥') {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—'
  const x = Number(value), digits = x !== 0 && Math.abs(x) < 0.01 ? 4 : 2
  return `${symbol}${x.toFixed(digits)}`
}
function fmtTimeShortAgo(ms) { return ms ? `${fmtClock(ms)}` : '—' }
function icon(name, cls = '') { return `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.layers}</svg>` }
function cardTitle(iconName, text) { return `<h2 class="card-title"><span class="card-title-icon">${icon(iconName)}</span>${esc(text)}</h2>` }
function typeLabel(type) { return TYPE_NAMES[state.lang]?.[type] || type }
function inputLabel(cls) { return INPUT_NAMES[state.lang]?.[cls] || cls || t('unknown') }

function rangeBounds() {
  const now = Date.now()
  let from = now
  if (state.range === '1h') from = now - HOUR
  else if (state.range === '24h') from = now - DAY
  else if (state.range === '7d') from = now - 7 * DAY
  else if (state.range === 'all') from = 0
  else { const d = new Date(now); d.setHours(0, 0, 0, 0); from = d.getTime() }
  return { from, to: now }
}
function baseRangeParams(extra = {}) {
  const { from, to } = rangeBounds()
  const params = new URLSearchParams({ from: String(from), to: String(to), offsetMinutes: String(state.offsetMinutes) })
  for (const [key, value] of Object.entries(extra)) if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  return params
}
function exportUrl(dataset, format = 'csv', extra = {}) { return `/api/export?${baseRangeParams({ dataset, format, ...extra })}` }
async function getJson(url) {
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) {
    let message = `HTTP ${response.status}`
    try { message = (await response.json()).error || message } catch { /* non-JSON error */ }
    throw new Error(message)
  }
  return response.json()
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', state.theme === 'dark' ? '#07130f' : '#f3f5f0')
  const button = $('themeToggle')
  const label = state.theme === 'dark' ? t('switchToLight') : t('switchToDark')
  button.innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon')
  button.title = label
  button.setAttribute('aria-label', label)
}
function setRefreshing(busy) {
  const button = $('refreshNow')
  button.disabled = busy
  const svg = button.querySelector('svg')
  if (svg) svg.classList.toggle('spin', busy)
  $('refreshLabel').textContent = busy ? t('refreshing') : t('refresh')
  button.setAttribute('aria-label', busy ? t('refreshing') : t('refresh'))
  button.title = t('refresh')
}
function applyStaticI18n() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en'
  document.title = t('docTitle')
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('docTitle'))
  const skip = document.querySelector('.skip-link'); if (skip) skip.textContent = t('skip')
  $('eyebrowCopy').textContent = t('eyebrow')
  $('heroTitle').innerHTML = `<span>${esc(t('heroLead'))}</span> <span class="hero-accent">${esc(t('heroAccent'))}</span>`
  if (!state.snapshot) $('heroSub').textContent = t('loadingHero')
  $('footerCopy').innerHTML = t('footer')
  const rangeLabels = { '1h': '1h', today: t('range_today'), '24h': '24h', '7d': '7d', all: t('range_all') === '全部历史' ? '全部' : 'All' }
  document.querySelectorAll('#rangeButtons button').forEach((button) => { button.textContent = rangeLabels[button.dataset.range] || button.dataset.range })
  $('refreshNow').title = t('refresh')
  const langButton = $('langToggle'); langButton.textContent = state.lang === 'zh' ? 'EN' : '中文'; langButton.title = t('switchLang'); langButton.setAttribute('aria-label', t('switchLang'))
  applyTheme()
  if (!state.refreshing) setRefreshing(false)
  if (state.connected) setConnection(true, t('live'))
  else if (state.lastError) setConnection(false, t('disconnected'))
}
function setConnection(kind, text) {
  const el = $('connection')
  el.className = `status-pill ${kind === true ? 'status-ok' : kind === false ? 'status-bad' : 'status-wait'}`
  el.querySelector('span').textContent = text
  state.connected = kind === true
}
function showToast(text) {
  const el = $('toast'); el.textContent = text; el.classList.add('show'); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => el.classList.remove('show'), 3200)
}

function renderAlerts(s) {
  const target = $('alerts')
  if (!s.alerts || s.alerts.length === 0) {
    target.innerHTML = `<div class="alert alert-ok"><span class="alert-icon">✓</span><div><span class="alert-title">${esc(t('allClearTitle'))}</span><span class="alert-detail">${esc(t('allClearDetail'))}</span></div></div>`
    return
  }
  const icons = { critical: '!', warn: '!', info: 'i' }
  target.innerHTML = s.alerts.map((a) => `<div class="alert alert-${esc(a.severity)}"><span class="alert-icon">${icons[a.severity] || 'i'}</span><div class="alert-main"><div class="alert-title">${esc(a.title)}</div><div class="alert-detail">${esc(a.detail)}</div></div></div>`).join('')
}

function kpiCard({ label, value, unit = '', sub = '', raw = '', tone = 'tone-teal', iconName = 'layers', featured = false }) {
  return `<div class="kpi ${tone}${featured ? ' kpi-featured' : ''}" title="${esc(raw || label)}">
    <div class="kpi-top"><span class="kpi-label">${esc(label)}</span><span class="kpi-icon">${icon(iconName)}</span></div>
    <div class="kpi-value">${esc(value)}${unit ? `<span class="kpi-unit">${esc(unit)}</span>` : ''}</div>
    <div class="kpi-sub">${sub}</div>
  </div>`
}
function renderKpis(s) {
  const x = s.totals
  const total = compactParts(x.totalTokens), output = compactParts(x.outputTokens)
  const cards = [
    kpiCard({ label: t('kpiTotal'), value: total.value, unit: total.unit || (state.lang === 'en' ? 'tokens' : ''), raw: `${fmtInt(x.totalTokens)} tokens`, sub: t('subTotal', { assistant: esc(fmtCompact(x.assistantTokens)), compaction: esc(fmtCompact(x.compactionTokens)) }), iconName: 'layers', featured: true }),
    kpiCard({ label: t('kpiCache'), value: fmtShare(x.shares.cacheRead), raw: `${fmtInt(x.cacheReadTokens)} tokens`, sub: t('subTokens', { tokens: esc(fmtInt(x.cacheReadTokens)), share: esc(t('shareOfTotal', { share: fmtShare(x.shares.cacheRead) })) }), tone: 'tone-teal', iconName: 'cache' }),
    kpiCard({ label: t('kpiInput'), value: fmtShare(x.shares.input), raw: `${fmtInt(x.inputTokens)} tokens`, sub: t('subTokens', { tokens: esc(fmtInt(x.inputTokens)), share: esc(t('shareOfTotal', { share: fmtShare(x.shares.input) })) }), tone: 'tone-blue', iconName: 'input' }),
    kpiCard({ label: t('kpiOutput'), value: output.value, unit: output.unit, raw: `${fmtInt(x.outputTokens)} tokens`, sub: t('subTokens', { tokens: esc(fmtInt(x.outputTokens)), share: esc(t('shareOfTotal', { share: fmtShare(x.shares.output) })) }), tone: 'tone-amber', iconName: 'output' }),
    kpiCard({ label: t('kpiAssistant'), value: fmtInt(x.assistantMessages), unit: t('unitMessages'), raw: t('subAssistant', { used: fmtInt(x.assistantMessagesWithUsage), missing: fmtInt(x.assistantMessagesMissingUsage), attempts: fmtInt(n(x.requestAttempts)) }), sub: t('subAssistant', { used: fmtInt(x.assistantMessagesWithUsage), missing: fmtInt(x.assistantMessagesMissingUsage), attempts: fmtInt(n(x.requestAttempts)) }), tone: 'tone-violet', iconName: 'message' }),
    kpiCard({ label: t('kpiTools'), value: fmtInt(x.directToolCalls), unit: t('unitCalls'), raw: t('subTools', { errors: fmtInt(x.directToolErrors), pending: fmtInt(x.directToolPending), ptc: fmtInt(x.nestedPtcCalls) }), sub: t('subTools', { errors: fmtInt(x.directToolErrors), pending: fmtInt(x.directToolPending), ptc: fmtInt(x.nestedPtcCalls) }), tone: 'tone-blue', iconName: 'tools' }),
    kpiCard({ label: t('kpiTurns'), value: fmtInt(x.turns), unit: t('unitTurns'), raw: t('subTurns', { steps: fmtInt(x.stepStarts), errors: fmtInt(x.turnErrors), compactions: fmtInt(x.compactions) }), sub: t('subTurns', { steps: fmtInt(x.stepStarts), errors: fmtInt(x.turnErrors), compactions: fmtInt(x.compactions) }), tone: 'tone-amber', iconName: 'turns' }),
    kpiCard({ label: t('kpiUsers'), value: fmtInt(x.realUserMessages), unit: t('unitMessages'), raw: t('subUsers', { all: fmtInt(x.userRoleMessages), other: fmtInt(x.syntheticUserMessages) }), sub: t('subUsers', { all: fmtInt(x.userRoleMessages), other: fmtInt(x.syntheticUserMessages) }), tone: 'tone-rose', iconName: 'user' }),
  ]
  $('kpis').innerHTML = cards.join('')
}

const COLORS = { cache: 'var(--c-cache)', input: 'var(--c-input)', output: 'var(--c-output)', write: 'var(--c-write)', direct: 'var(--c-direct)', ptc: 'var(--c-ptc)' }

function renderTokenCard(s) {
  const x = s.totals, total = Math.max(1, n(x.totalTokens))
  const rows = [
    { key: 'cache', label: t('tokenCache'), value: x.cacheReadTokens, share: x.shares.cacheRead },
    { key: 'input', label: t('tokenInput'), value: x.inputTokens, share: x.shares.input },
    { key: 'output', label: t('tokenOutput'), value: x.outputTokens, share: x.shares.output },
    { key: 'write', label: t('tokenWrite'), value: x.cacheWriteTokens, share: x.shares.cacheWrite },
  ]
  const bar = rows.filter((row) => n(row.value) > 0).map((row) => `<span class="stack-seg seg-${row.key}" style="width:${(n(row.value) / total * 100).toFixed(4)}%" title="${esc(`${row.label}: ${fmtInt(row.value)} tokens · ${fmtShare(n(row.value) / total)}`)}"></span>`).join('')
  const list = rows.map((row) => `<div class="legend-row"><span class="legend-dot" style="background:${COLORS[row.key]}"></span><span class="legend-name">${esc(row.label)}</span><span class="legend-count">${esc(fmtCompact(row.value))} <small>${esc(t('tokensLower'))}</small></span><span class="legend-pct">${esc(fmtShare(row.share))}</span></div>`).join('')
    + `<div class="legend-row total"><span class="legend-name">${esc(t('tokenTotal'))}</span><span></span><span class="legend-count">${esc(fmtCompact(x.totalTokens))} <small>${esc(t('tokensLower'))}</small></span><span class="legend-pct">100%</span></div>`
  let cost = ''
  if (s.costs?.configured) {
    const c = s.costs, symbol = c.symbol || '¥', peak = c.byPeriod?.peak, offPeak = c.byPeriod?.offPeak
    const chip = (label, value) => `<span class="cost-chip">${esc(label)} <b>${esc(fmtMoney(value, symbol))}</b></span>`
    const fallback = c.fallbackEvents > 0 ? ` ${t('costFallback', { events: esc(fmtInt(c.fallbackEvents)), models: esc((c.unknownModels || []).join(', ')) })}` : ''
    const periods = t('costPeriods', { peak: esc(fmtMoney(peak?.total ?? 0, symbol)), peakEvents: esc(fmtInt(peak?.events)), offpeak: esc(fmtMoney(offPeak?.total ?? 0, symbol)), offEvents: esc(fmtInt(offPeak?.events)) })
    cost = `<div class="cost-panel">
      <div><div class="cost-label">${esc(t('costEstimate'))}</div><div class="cost-total">${esc(fmtMoney(c.total, symbol))}<small>${esc(c.currency || '')}</small></div></div>
      <div class="cost-chips">${chip(t('tokenInput'), c.uncachedInput)}${chip(t('tokenCache'), c.cacheRead)}${chip(t('tokenOutput'), c.output)}${chip(t('tokenWrite'), c.cacheWrite)}</div>
      <div class="cost-note">${esc(t('costNote'))} ${periods}${fallback}</div>
    </div>`
  } else {
    cost = `<div class="cost-panel"><div class="cost-off">${esc(t('costDisabled'))}</div></div>`
  }
  $('tokenCard').innerHTML = `<div class="card-head"><div>${cardTitle('layers', t('tokenTitle'))}<p class="card-desc">${esc(t('tokenDesc'))}</p></div></div>
    <div class="stack-bar" aria-label="${esc(t('tokenTitle'))}">${bar || '<span class="stack-seg" style="width:100%;background:var(--surface-3)"></span>'}</div>
    <div class="legend-rows">${list}</div>${cost}`
}

function balanceSeries(history, currency) {
  const rows = Array.isArray(history) ? history : []
  return rows.map((item) => item?.record || item).filter((r) => r && r.ok !== false && Array.isArray(r.balances) && r.fetchedAt).map((r) => {
    const wallet = r.balances.find((w) => w.currency === currency) || r.balances[0]
    const v = wallet ? Number(wallet.total_balance) : NaN
    return { at: r.fetchedAt, value: Number.isFinite(v) ? v : null }
  }).filter((p) => p.value !== null).slice(-32)
}
function sparklineMarkup(points) {
  if (points.length < 2) return ''
  const W = 320, H = 56, pad = 4
  const values = points.map((p) => p.value), min = Math.min(...values), max = Math.max(...values), span = max - min || Math.max(1, Math.abs(max) * 0.02)
  const coords = points.map((p, i) => ({ x: pad + (W - pad * 2) * (points.length === 1 ? 0 : i / (points.length - 1)), y: pad + (H - pad * 2) * (1 - (p.value - min) / span) }))
  const line = coords.map((c, i) => `${i ? 'L' : 'M'}${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
  const area = `${line} L${coords[coords.length - 1].x.toFixed(1)} ${H} L${coords[0].x.toFixed(1)} ${H} Z`
  return `<div class="sparkline-wrap"><svg class="sparkline" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(t('sparkAria', { from: fmtShortTime(points[0].at), to: fmtShortTime(points[points.length - 1].at) }))}"><defs><linearGradient id="balanceArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--brand)" stop-opacity=".24"/><stop offset="100%" stop-color="var(--brand)" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#balanceArea)"/><path class="line" d="${line}" vector-effect="non-scaling-stroke"/></svg><div class="sparkline-axis"><span>${esc(fmtShortTime(points[0].at))}</span><span>${esc(fmtShortTime(points[points.length - 1].at))}</span></div></div>`
}
function renderBalanceCard(s) {
  const b = s.balance || {}, st = b.state || {}, target = $('balanceCard')
  const head = `<div class="card-head"><div>${cardTitle('wallet', t('balanceTitle'))}<p class="card-desc">${esc(t('balanceDesc'))}</p></div></div>`
  if (st.disabled) { target.innerHTML = `${head}<div class="balance-empty">${esc(t('balanceDisabled'))}</div>`; return }
  const latest = b.latest, good = latest && latest.ok ? latest : b.lastSuccess
  if (!good) {
    const detail = latest?.error || st.lastError || t('balanceWaiting')
    target.innerHTML = `${head}<div class="balance-empty">${esc(t('balanceNoSnapshot'))}</div><div class="balance-error">${esc(detail)}</div><div class="balance-meta"><span>${esc(t('balanceCredSource', { source: st.credentialSource || t('hNotChecked') }))}</span><span>${esc(t('balanceApiState', { state: st.refreshing ? t('balanceRefreshing') : t('balanceWaitingState') }))}</span></div>`
    return
  }
  const preferred = s.pricing?.currency || 'CNY'
  const primary = good.balances.find((w) => w.currency === preferred) || good.balances.find((w) => w.currency === 'CNY') || good.balances[0]
  const stale = latest && !latest.ok
  const extraError = stale ? `<div class="balance-error">${esc(t('balanceStale', { error: latest.error || 'unknown', time: fmtShortTime(good.fetchedAt) }))}</div>` : ''
  const availability = good.isAvailable ? `<span class="badge badge-ok">● ${esc(t('available'))} · is_available=true</span>` : `<span class="badge badge-bad">● ${esc(t('unavailable'))} · is_available=false</span>`
  const wallets = (good.balances || []).map((w) => `<div class="wallet-row"><span class="wallet-cur"><i></i>${esc(w.currency)}</span><span class="wallet-vals"><span>${esc(t('walletTotal'))} <b>${esc(w.total_balance ?? '—')}</b></span><span>${esc(t('walletTopUp'))} <b>${esc(w.topped_up_balance ?? '—')}</b></span><span>${esc(t('walletGranted'))} <b>${esc(w.granted_balance ?? '—')}</b></span></span></div>`).join('') || `<div class="empty">${esc(t('noWallets'))}</div>`
  const trend = sparklineMarkup(balanceSeries(b.history, primary?.currency || preferred))
  target.innerHTML = `${head}
    <div class="balance-top"><div><div class="balance-amount">${esc(primary?.total_balance ?? '—')}<span class="balance-currency">${esc(primary?.currency || '')}</span></div><div class="balance-caption">${esc(t('walletCaption'))}</div></div><div>${availability}</div></div>
    ${extraError}${trend}<div class="wallet-list">${wallets}</div>
    <div class="balance-foot"><span>${esc(t('balanceUpdated', { time: fmtTime(good.fetchedAt), ago: fmtAgo(good.fetchedAt) }))}</span><span>${esc(t('balanceSource', { source: st.credentialSource || '—' }))}</span><span>${esc(t('balancePoll', { sec: Math.round((s.health?.balanceIntervalMs || 60000) / 1000) }))}</span>${good.latencyMs !== null && good.latencyMs !== undefined ? `<span>${esc(t('balanceLatency', { latency: fmtDuration(good.latencyMs) }))}</span>` : ''}</div>`
}

function bucketLabel(ms, bucketMs, spanMs) {
  const d = new Date(ms)
  if (bucketMs >= DAY) return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
  if (spanMs > DAY) return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}
function svgTokenBars(series, bucketMs, spanMs) {
  const W = 800, H = 260, left = 54, right = 14, top = 14, bottom = 34
  const plotW = W - left - right, plotH = H - top - bottom
  const max = Math.max(1, ...series.map((x) => n(x.totalTokens)))
  const step = plotW / Math.max(1, series.length)
  const barW = Math.max(2, Math.min(30, step * 0.62))
  const grid = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
    const y = top + plotH * (1 - fraction), value = max * fraction
    return `<line class="${fraction === 0 ? 'axis-line' : 'grid-line'}" x1="${left}" y1="${y.toFixed(1)}" x2="${W - right}" y2="${y.toFixed(1)}"/><text class="axis-text" x="${left - 9}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${esc(fraction === 0 ? '0' : fmtCompact(value))}</text>`
  }).join('')
  const tickEvery = Math.max(1, Math.ceil(series.length / 6))
  const ticks = series.map((point, i) => ({ point, i })).filter(({ i }) => i % tickEvery === 0 || i === series.length - 1).map(({ point, i }) => `<text class="axis-text" x="${(left + step * i + step / 2).toFixed(1)}" y="${H - 9}" text-anchor="middle">${esc(bucketLabel(point.start, bucketMs, spanMs))}</text>`).join('')
  const bars = series.map((point, i) => {
    const x = left + step * i + (step - barW) / 2
    let y = top + plotH
    const segments = [['cacheReadTokens', 'bar-cache'], ['inputTokens', 'bar-input'], ['outputTokens', 'bar-output'], ['cacheWriteTokens', 'bar-write']].map(([key, cls]) => {
      const h = n(point[key]) / max * plotH
      if (h <= 0) return ''
      y -= h
      return `<rect class="${cls}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${barW.toFixed(2)}" height="${Math.max(0.3, h).toFixed(2)}" rx="${Math.min(3, barW / 3).toFixed(2)}" opacity=".94"/>`
    }).join('')
    const tip = t('chartTokenTip', { bucket: bucketLabel(point.start, bucketMs, spanMs), total: fmtInt(point.totalTokens), cache: fmtInt(point.cacheReadTokens), input: fmtInt(point.inputTokens), output: fmtInt(point.outputTokens), write: fmtInt(point.cacheWriteTokens), messages: fmtInt(point.assistantMessages), turns: fmtInt(point.turns) })
    return `<g class="bar-group"><title>${esc(tip)}</title>${segments}<rect x="${(left + step * i).toFixed(2)}" y="${top}" width="${Math.max(1, step).toFixed(2)}" height="${plotH}" fill="transparent"/></g>`
  }).join('')
  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('ariaTokens'))}">${grid}${bars}${ticks}</svg>`
}
function svgToolBars(series, bucketMs, spanMs) {
  const W = 360, H = 260, left = 38, right = 10, top = 14, bottom = 34
  const plotW = W - left - right, plotH = H - top - bottom
  const max = Math.max(1, ...series.map((x) => n(x.directCalls) + n(x.ptcCalls)))
  const step = plotW / Math.max(1, series.length)
  const barW = Math.max(2, Math.min(22, step * 0.62))
  const grid = [0, 0.5, 1].map((fraction) => {
    const y = top + plotH * (1 - fraction)
    return `<line class="${fraction === 0 ? 'axis-line' : 'grid-line'}" x1="${left}" y1="${y.toFixed(1)}" x2="${W - right}" y2="${y.toFixed(1)}"/><text class="axis-text" x="${left - 7}" y="${(y + 3.5).toFixed(1)}" text-anchor="end">${esc(fraction === 0 ? '0' : fmtCompact(Math.round(max * fraction)))}</text>`
  }).join('')
  const tickEvery = Math.max(1, Math.ceil(series.length / 4))
  const ticks = series.map((point, i) => ({ point, i })).filter(({ i }) => i % tickEvery === 0 || i === series.length - 1).map(({ point, i }) => `<text class="axis-text" x="${(left + step * i + step / 2).toFixed(1)}" y="${H - 9}" text-anchor="middle">${esc(bucketLabel(point.start, bucketMs, spanMs))}</text>`).join('')
  const bars = series.map((point, i) => {
    const x = left + step * i + (step - barW) / 2
    const hd = n(point.directCalls) / max * plotH, hp = n(point.ptcCalls) / max * plotH
    const yD = top + plotH - hd, yP = yD - hp
    const tip = t('chartToolTip', { bucket: bucketLabel(point.start, bucketMs, spanMs), direct: fmtInt(point.directCalls), ptc: fmtInt(point.ptcCalls) })
    return `<g class="bar-group"><title>${esc(tip)}</title>${hp > 0 ? `<rect class="bar-ptc" x="${x.toFixed(2)}" y="${yP.toFixed(2)}" width="${barW.toFixed(2)}" height="${Math.max(0.4, hp).toFixed(2)}" rx="${Math.min(2.5, barW / 3).toFixed(2)}" opacity=".94"/>` : ''}${hd > 0 ? `<rect class="bar-direct" x="${x.toFixed(2)}" y="${yD.toFixed(2)}" width="${barW.toFixed(2)}" height="${Math.max(0.4, hd).toFixed(2)}" rx="${Math.min(2.5, barW / 3).toFixed(2)}" opacity=".94"/>` : ''}<rect x="${(left + step * i).toFixed(2)}" y="${top}" width="${Math.max(1, step).toFixed(2)}" height="${plotH}" fill="transparent"/></g>`
  }).join('')
  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('ariaCalls'))}">${grid}${bars}${ticks}</svg>`
}
function legend(color, text) { return `<span><i style="--legend-color:${color}"></i>${esc(text)}</span>` }
function renderChartCard(s) {
  const series = s.series || [], bucketMs = s.range.bucketMs, spanMs = s.range.to - s.range.from
  const hasTokens = series.some((x) => n(x.totalTokens) > 0), hasCalls = series.some((x) => n(x.directCalls) + n(x.ptcCalls) > 0)
  $('chartCard').innerHTML = `<div class="card-head"><div>${cardTitle('chart', t('chartTitle'))}<p class="card-desc">${esc(t('chartDesc'))}</p></div></div>
    <div class="chart-layout">
      <div class="chart-panel"><div class="chart-title"><strong>${esc(t('tokenUsage'))}</strong><span>${esc(t('buckets', { n: fmtInt(series.length) }))}</span></div>${hasTokens ? svgTokenBars(series, bucketMs, spanMs) : `<div class="chart-empty">${esc(t('emptyTokens'))}</div>`}
        <div class="chart-legend">${legend(COLORS.cache, t('tokenCache'))}${legend(COLORS.input, t('tokenInput'))}${legend(COLORS.output, t('tokenOutput'))}${legend(COLORS.write, t('tokenWrite'))}</div></div>
      <div class="chart-panel"><div class="chart-title"><strong>${esc(t('toolActivity'))}</strong><span>${esc(t('toolSummary', { direct: fmtInt(s.totals.directToolCalls), ptc: fmtInt(s.totals.nestedPtcCalls) }))}</span></div>${hasCalls ? svgToolBars(series, bucketMs, spanMs) : `<div class="chart-empty">${esc(t('emptyCalls'))}</div>`}
        <div class="chart-legend">${legend(COLORS.direct, t('directTools'))}${legend(COLORS.ptc, t('ptcCalls'))}</div></div>
    </div>`
}

function renderSessionsCard(s) {
  const rows = (s.sessions || []).map((x) => {
    const shortId = x.id.length > 24 ? `${x.id.slice(0, 18)}…` : x.id
    const title = String(x.title ?? ''), initial = Array.from(title.trim())[0]?.toUpperCase() || 'S'
    const badges = [x.activity === 'recent' ? `<span class="badge badge-ok">${esc(t('recentActive'))}</span>` : '', x.origin ? `<span class="badge badge-purple">${esc(x.origin)}</span>` : '', x.parentSession ? `<span class="badge">${esc(t('childSession'))}</span>` : ''].filter(Boolean).join(' ')
    return `<tr>
      <td class="session-cell"><div class="session-top"><span class="session-avatar" aria-hidden="true">${esc(initial)}</span><div style="min-width:0"><span class="session-name" title="${esc(title)}">${esc(title || t('modelUnknown'))}</span><span class="session-id" title="${esc(x.id)}">${esc(shortId)}</span></div></div></td>
      <td><span class="strong">${esc(x.modelName || t('modelUnknown'))}</span><span class="session-sub">${esc(x.modelProvider || '—')}${x.reasoningEffort ? ` · ${esc(x.reasoningEffort)}` : ''}${x.contextWindow ? ` · ${esc(fmtCompact(x.contextWindow))} ctx` : ''}</span>${badges ? `<span class="session-sub">${badges}</span>` : ''}</td>
      <td class="num">${esc(fmtInt(x.assistantMessages))}<span class="session-sub">${esc(t('turnsShort', { n: fmtInt(x.turns) }))}</span></td>
      <td class="num"><span class="strong">${esc(fmtCompact(x.totalTokens))}</span><span class="session-sub">${esc(fmtInt(x.totalTokens))} tokens</span></td>
      <td class="num">${esc(fmtShare(x.cacheShare, 1))}<span class="mini-bar" title="${esc(t('colCacheShare'))}"><i style="width:${Math.min(100, Math.max(0, n(x.cacheShare) * 100)).toFixed(1)}%"></i></span></td>
      <td class="num">${esc(fmtInt(x.directToolCalls))}<span class="session-sub">${esc(t('ptcShort', { n: fmtInt(x.nestedPtcCalls), e: fmtInt(x.toolErrors) }))}</span></td>
      <td><span class="strong nowrap">${esc(fmtAgo(x.lastEventAt))}</span><span class="session-sub" title="${esc(fmtTime(x.lastEventAt))}">${esc(fmtShortTime(x.lastEventAt))}</span><div style="margin-top:4px"><button class="row-action" type="button" data-session-filter="${esc(x.id)}" aria-label="${esc(t('sessionAria', { title }))}">${esc(t('filterSession'))}</button></div></td>
    </tr>`
  }).join('')
  $('sessionsCard').innerHTML = `<div class="card-head"><div>${cardTitle('folder', t('sessionsTitle'))}<p class="card-desc">${esc(t('sessionsDesc', { n: fmtInt(s.sessions?.length) }))}</p></div><div class="card-tools"><a class="btn btn-ghost btn-small" href="${esc(exportUrl('sessions', 'csv'))}" download>${icon('download', 'btn-svg')}${esc(t('exportSessions'))}</a></div></div>
    <div class="table-wrap wide"><table><thead><tr><th>${esc(t('colSession'))}</th><th>${esc(t('colModel'))}</th><th class="num">${esc(t('colAssistant'))}</th><th class="num">${esc(t('colTokens'))}</th><th class="num">${esc(t('colCacheShare'))}</th><th class="num">${esc(t('colToolCalls'))}</th><th>${esc(t('colLastActive'))}</th></tr></thead><tbody>${rows || `<tr><td colspan="7" class="empty">${esc(t('emptySessions'))}</td></tr>`}</tbody></table></div>`
}

function renderToolsCard(s) {
  const tools = [...(s.tools || [])].sort((a, b) => n(b.calls) - n(a.calls))
  const limit = state.showAllTools ? tools.length : Math.min(tools.length, TOOLS_PREVIEW)
  const rows = tools.slice(0, limit).map((x) => {
    const isPtc = x.kind === 'ptc'
    return `<tr>
      <td><div class="tool-cell"><span class="tool-glyph${isPtc ? ' ptc' : ''}" aria-hidden="true">${isPtc ? 'P' : 'D'}</span><div style="min-width:0"><span class="tool-name" title="${esc(x.name)}">${esc(x.name)}</span><span class="tool-kind">${esc(isPtc ? t('kindPtc') : t('kindDirect'))}</span></div></div></td>
      <td class="num"><span class="strong">${esc(fmtInt(x.calls))}</span>${n(x.pending) ? `<span class="session-sub">${esc(t('colPending'))} ${esc(fmtInt(x.pending))}</span>` : ''}</td>
      <td class="num"><span class="badge ${x.errors > 0 ? 'badge-bad' : ''}">${esc(fmtInt(x.errors))} · ${esc(fmtShare(x.errorRate, 1))}</span></td>
      <td class="num">${x.timed ? esc(fmtDuration(x.avgDurationMs)) : '—'}</td>
      <td class="num">${x.timed ? esc(fmtDuration(x.maxDurationMs)) : '—'}</td>
      <td class="num">${esc(fmtCompact(x.resultChars))}${x.resultImages ? `<span class="session-sub">${esc(t('images', { n: fmtInt(x.resultImages) }))}</span>` : ''}</td>
      <td><span class="nowrap">${esc(fmtShortTime(x.lastAt))}</span></td>
    </tr>`
  }).join('')
  const pager = tools.length > TOOLS_PREVIEW ? `<div class="pager"><span class="pager-note">${esc(t('toolsShowing', { shown: fmtInt(limit), total: fmtInt(tools.length) }))}</span><button class="btn btn-ghost btn-small" type="button" data-toggle-tools>${esc(t(state.showAllTools ? 'showTopTools' : 'showAllTools', { total: fmtInt(tools.length), shown: fmtInt(TOOLS_PREVIEW) }))}</button></div>` : ''
  $('toolsCard').innerHTML = `<div class="card-head"><div>${cardTitle('tools', t('toolsTitle'))}<p class="card-desc">${esc(t('toolsDesc'))}</p></div><div class="card-tools"><a class="btn btn-ghost btn-small" href="${esc(exportUrl('tools', 'csv'))}" download>${icon('download', 'btn-svg')}${esc(t('exportTools'))}</a></div></div>
    <div class="table-wrap medium"><table><thead><tr><th>${esc(t('colTool'))}</th><th class="num">${esc(t('colCalls'))}</th><th class="num">${esc(t('colErrors'))}</th><th class="num">${esc(t('colAvg'))}</th><th class="num">${esc(t('colMax'))}</th><th class="num">${esc(t('colReturn'))}</th><th>${esc(t('colLastCall'))}</th></tr></thead><tbody>${rows || `<tr><td colspan="7" class="empty">${esc(t('emptyTools'))}</td></tr>`}</tbody></table></div>${pager}`
}

function renderModelsCard(s) {
  const total = Math.max(1, n(s.totals?.totalTokens))
  const rows = (s.models || []).map((m) => `<tr>
    <td><span class="strong">${esc(m.model || '—')}</span><span class="session-sub">${esc(m.provider || '—')}</span></td>
    <td class="num">${esc(fmtInt(m.events))}</td>
    <td class="num">${esc(fmtCompact(m.inputTokens))}</td>
    <td class="num">${esc(fmtCompact(m.cacheReadTokens))}</td>
    <td class="num">${esc(fmtCompact(m.outputTokens))}</td>
    <td class="num"><span class="strong">${esc(fmtCompact(m.totalTokens))}</span><span class="session-sub">${esc(fmtShare(n(m.totalTokens) / total))}</span><span class="mini-bar" title="${esc(t('shareOfTotal', { share: fmtShare(n(m.totalTokens) / total) }))}"><i style="width:${Math.min(100, n(m.totalTokens) / total * 100).toFixed(1)}%"></i></span></td>
  </tr>`).join('')
  $('modelsCard').innerHTML = `<div class="card-head"><div>${cardTitle('cpu', t('modelsTitle'))}<p class="card-desc">${esc(t('modelsDesc'))}</p></div></div>
    <div class="table-wrap compact"><table><thead><tr><th>${esc(t('colModelRoute'))}</th><th class="num">${esc(t('colUsageEvents'))}</th><th class="num">${esc(t('colUncached'))}</th><th class="num">${esc(t('tokenCache'))}</th><th class="num">${esc(t('colOutput'))}</th><th class="num">${esc(t('colTotal'))}</th></tr></thead><tbody>${rows || `<tr><td colspan="6" class="empty">${esc(t('emptyModels'))}</td></tr>`}</tbody></table></div>`
}

function renderCompositionCard(s) {
  const inputs = (s.inputClasses || []).map((x) => `<span class="chip" title="${esc(x.class)}"><span>${esc(inputLabel(x.class))}</span><b>${esc(fmtInt(x.count))}</b><span class="chip-meta">${esc(x.class)}</span></span>`).join('')
  const types = (s.typeCounts || []).map((x) => `<span class="chip" title="${esc(x.type)}"><span>${esc(typeLabel(x.type))}</span><b>${esc(fmtInt(x.count))}</b>${x.errors ? `<span class="chip-err">${esc(t('errorShort', { n: fmtInt(x.errors) }))}</span>` : ''}</span>`).join('')
  $('compositionCard').innerHTML = `<div class="card-head"><div>${cardTitle('grid', t('compositionTitle'))}<p class="card-desc">${esc(t('compositionDesc'))}</p></div></div>
    <div class="composition-block"><div class="subhead">${esc(t('inputSources', { n: fmtInt(s.totals.userRoleMessages) }))}</div><div class="chips">${inputs || `<span class="muted">${esc(t('none'))}</span>`}</div></div>
    <div class="composition-block"><div class="subhead">${esc(t('eventTypes', { kinds: fmtInt((s.typeCounts || []).length), count: fmtInt(s.totals.eventCount) }))}</div><div class="chips">${types || `<span class="muted">${esc(t('none'))}</span>`}</div></div>`
}

function eventTone(type) {
  if (type === 'assistant/message' || type === 'compaction/summary') return 'badge-purple'
  if (type === 'user/message') return 'badge-ok'
  if (type.startsWith('tool/')) return 'badge-blue'
  if (type.startsWith('job/') || type.startsWith('approval/')) return 'badge-warn'
  return ''
}
function filterSignature(s) {
  return JSON.stringify({ sessions: (s.sessions || []).map((x) => [x.id, x.title]), types: (s.typeCounts || []).map((x) => x.type), inputs: (s.inputClasses || []).map((x) => x.class) })
}
function ensureEventsShell() {
  if (state.eventsShellLang === state.lang) return
  state.eventsShellLang = state.lang
  state.filterSignature = ''
  $('eventsCard').innerHTML = `<div class="card-head"><div>${cardTitle('list', t('eventsTitle'))}<p class="card-desc">${esc(t('eventsDesc'))}</p></div><div class="card-tools"><a id="exportEventsCsv" class="btn btn-ghost btn-small" href="#" download>${icon('download', 'btn-svg')}<span>${esc(t('exportFilteredCsv'))}</span></a><a id="exportSnapshot" class="btn btn-ghost btn-small" href="#" download>${icon('download', 'btn-svg')}<span>${esc(t('exportSnapshot'))}</span></a></div></div>
    <div class="event-controls">
      <div class="field"><label for="evSession">${esc(t('filterSession'))}</label><select id="evSession" class="select"><option value="">—</option></select></div>
      <div class="field"><label for="evType">${esc(t('filterType'))}</label><select id="evType" class="select"><option value="">—</option></select></div>
      <div class="field"><label for="evInput">${esc(t('filterInput'))}</label><select id="evInput" class="select"><option value="">—</option></select></div>
      <button id="evReset" class="btn btn-ghost btn-small" type="button">${esc(t('resetFilters'))}</button>
    </div>
    <div class="table-wrap wide"><table class="event-table"><thead><tr><th>${esc(t('eventTime'))}</th><th>${esc(t('eventSession'))}</th><th>${esc(t('eventType'))}</th><th>${esc(t('eventSummary'))}</th><th class="num">${esc(t('eventTokens'))}</th><th class="num">${esc(t('eventDuration'))}</th><th class="num">${esc(t('eventChars'))}</th></tr></thead><tbody id="evBody"><tr><td colspan="7" class="empty">${esc(t('loadingCard'))}</td></tr></tbody></table></div>
    <div class="pager"><span id="evCount" class="pager-note">—</span><button id="evMore" class="btn btn-ghost btn-small" type="button">${esc(t('loadMore'))}</button></div>`
}
function populateEventFilters(s) {
  ensureEventsShell()
  if (!s) return
  const sessions = s.sessions || [], types = s.typeCounts || [], inputs = s.inputClasses || []
  $('evSession').innerHTML = `<option value="">${esc(t('allSessions', { n: fmtInt(sessions.length) }))}</option>` + sessions.map((x) => `<option value="${esc(x.id)}">${esc(x.title.length > 34 ? `${x.title.slice(0, 34)}…` : x.title)}</option>`).join('')
  const groups = [['cat:usage', 'catUsage'], ['cat:tools', 'catTools'], ['cat:messages', 'catMessages'], ['cat:assistant', 'catAssistant'], ['cat:lifecycle', 'catLifecycle'], ['cat:jobs', 'catJobs'], ['cat:compaction', 'catCompaction'], ['errors', 'catErrors']]
  $('evType').innerHTML = `<option value="">${esc(t('allEvents'))}</option>` + groups.map(([value, key]) => `<option value="${value}">${esc(t(key))}</option>`).join('') + `<optgroup label="${esc(t('exactTypes'))}">` + types.map((x) => `<option value="type:${esc(x.type)}">${esc(typeLabel(x.type))} · ${esc(x.type)} (${esc(fmtInt(x.count))})</option>`).join('') + '</optgroup>'
  $('evInput').innerHTML = `<option value="">${esc(t('allSources'))}</option>` + inputs.map((x) => `<option value="${esc(x.class)}">${esc(inputLabel(x.class))} · ${esc(x.class)} (${esc(fmtInt(x.count))})</option>`).join('')
  $('evSession').value = sessions.some((x) => x.id === state.eventSession) ? state.eventSession : ''
  if ($('evSession').value !== state.eventSession) state.eventSession = $('evSession').value
  const validType = Array.from($('evType').options).some((o) => o.value === state.eventType)
  $('evType').value = validType ? state.eventType : ''
  if ($('evType').value !== state.eventType) state.eventType = ''
  const validInput = Array.from($('evInput').options).some((o) => o.value === state.eventInput)
  $('evInput').value = validInput ? state.eventInput : ''
  if ($('evInput').value !== state.eventInput) state.eventInput = ''
}
function parseEventTypeFilter(value) {
  if (value === 'errors') return { errorsOnly: true }
  if (value.startsWith('cat:')) return { category: value.slice(4) }
  if (value.startsWith('type:')) return { type: value.slice(5) }
  return {}
}
function updateExportLinks() {
  ensureEventsShell()
  const extra = { sessionId: state.eventSession, inputClass: state.eventInput, ...parseEventTypeFilter(state.eventType) }
  const events = $('exportEventsCsv'), snapshot = $('exportSnapshot')
  if (events) events.href = exportUrl('events', 'csv', extra)
  if (snapshot) snapshot.href = exportUrl('snapshot', 'json')
}
function renderEventRows() {
  const body = $('evBody'); if (!body) return
  if (!state.events.length) {
    body.innerHTML = `<tr><td colspan="7" class="empty">${esc(t('noEvents'))}</td></tr>`
  } else {
    body.innerHTML = state.events.map((e) => {
      const token = e.hasUsage ? `<span title="${esc(t('eventTokenTip', { cache: fmtInt(e.cacheRead), input: fmtInt(e.tokensIn), output: fmtInt(e.tokensOut), write: fmtInt(e.cacheWrite) }))}">${esc(fmtCompact(e.totalTokens))}</span>` : '<span class="muted">—</span>'
      const sourceBadge = e.inputClass ? `<span class="source-tag" title="${esc(e.inputClass)}">${esc(inputLabel(e.inputClass))}</span>` : ''
      const sessionTitle = e.sessionTitle || ''
      const displayTitle = sessionTitle.length > 20 ? `${sessionTitle.slice(0, 20)}…` : sessionTitle
      const meta = [t('eventSeq', { n: fmtInt(e.seq) }), e.turn !== null && e.turn !== undefined ? t('eventTurn', { n: fmtInt(e.turn) }) : '', e.step !== null && e.step !== undefined ? t('eventStep', { n: fmtInt(e.step) }) : '', e.name ? String(e.name) : ''].filter(Boolean).join(' · ')
      return `<tr>
        <td class="event-time" title="${esc(fmtTime(e.time))}">${esc(fmtShortTime(e.time))}</td>
        <td><button class="row-action event-session" type="button" data-event-session="${esc(e.sessionId)}" title="${esc(sessionTitle)}">${esc(displayTitle || t('eventSession'))}</button></td>
        <td><span class="badge ${eventTone(e.type)}" title="${esc(e.type)}">${esc(typeLabel(e.type))}</span></td>
        <td>${e.isError ? `<span class="error-dot" title="${esc(t('errorTitle'))}"></span>` : ''}${sourceBadge}<span class="event-summary" title="${esc(e.summary || '')}">${esc(e.summary || t('noSummary'))}</span><span class="event-meta" title="${esc(meta)}">${esc(meta)}</span></td>
        <td class="num">${token}</td>
        <td class="num">${e.durationMs !== null && e.durationMs !== undefined ? esc(fmtDuration(e.durationMs)) : '—'}</td>
        <td class="num">${e.chars !== null && e.chars !== undefined ? esc(fmtInt(e.chars)) : '—'}</td>
      </tr>`
    }).join('')
  }
  $('evCount').textContent = t('eventsCount', { total: fmtInt(state.eventTotal), shown: fmtInt(state.events.length) })
  $('evMore').disabled = state.events.length >= state.eventTotal || state.events.length === 0
  $('evMore').style.display = state.events.length >= state.eventTotal ? 'none' : ''
  $('evMore').textContent = t('loadMore')
  updateExportLinks()
}
async function reloadEvents(append = false, limit = null) {
  const seq = ++state.eventSeq
  state.eventsBusy = true
  const take = limit ?? (append ? 24 : Math.min(60, Math.max(12, state.events.length || 12)))
  const params = baseRangeParams({ limit: take, offset: append ? state.events.length : 0, sessionId: state.eventSession, inputClass: state.eventInput, ...parseEventTypeFilter(state.eventType) })
  try {
    const data = await getJson(`/api/events?${params}`)
    if (seq !== state.eventSeq) return
    state.events = append ? [...state.events, ...(data.items || [])] : (data.items || [])
    state.eventTotal = data.total || 0
    ensureEventsShell()
    renderEventRows()
  } catch (error) {
    if (seq === state.eventSeq && !append) {
      state.events = []; state.eventTotal = 0
      ensureEventsShell()
      if ($('evBody')) $('evBody').innerHTML = `<tr><td colspan="7" class="empty">${esc(t('eventsLoadError', { error: error.message }))}</td></tr>`
    }
  } finally {
    if (seq === state.eventSeq) state.eventsBusy = false
  }
}

function renderHealthCard(s) {
  const c = s.health.collector || {}, errors = c.errors || [], apiMs = 0
  const items = [
    [t('hStatus'), c.lastError ? `<span class="bad">${esc(t('hCheck', { error: c.lastError }))}</span>` : `<span class="good">${esc(t('hOk'))}</span>`],
    [t('hLastScan'), `${esc(fmtShortTime(c.lastScanEnd))} · ${esc(fmtDuration(n(c.durationMs)))}`],
    [t('hPeriod'), esc(t('hPeriodVal', { ms: fmtInt(s.health.scanIntervalMs), count: fmtInt(c.scanCount) }))],
    [t('hFiles'), esc(t('hFilesVal', { files: fmtInt(c.filesSeen), frames: fmtInt(c.framesTotal) }))],
    [t('hRecords'), esc(fmtInt(c.recordsTotal))],
    [t('hIndexed'), esc(fmtInt(s.health.indexedEvents))],
    [t('hNewIndexed'), esc(fmtInt(c.eventsInsertedTotal))],
    [t('hMalformed'), `<span class="${c.parseErrorsTotal || c.malformedLinesTotal ? 'bad' : ''}">${esc(t('hRows', { n: fmtInt(n(c.parseErrorsTotal) + n(c.malformedLinesTotal)) }))}</span>`],
    [t('hCollectorErrors'), `<span class="${errors.length ? 'bad' : ''}">${esc(t('hCount', { n: fmtInt(errors.length) }))}</span>`],
    [t('hCred'), esc(s.health.apiCredentialSource || t('hNotChecked'))],
    [t('hPoll'), `${esc(t('hPollVal', { sec: Math.round((s.health.balanceIntervalMs || 60000) / 1000), state: '' }))}${s.health.apiError ? `<span class="bad">${esc(s.health.apiError)}</span>` : esc(t('hNoErrors'))}`],
    [t('hDb'), esc(fmtBytes(s.health.dbBytes))],
    [t('hLogsDir'), `<span class="mono">${esc(s.health.sessionsRoot || '—')}</span>`],
  ]
  const errorList = errors.length ? `<div class="subhead">${esc(t('hRecentErrors'))}</div><div class="health-errors">${errors.slice(0, 8).map((e) => `<div class="health-error">${esc(t('hErrorItem', { time: fmtTime(e.time), source: e.source, count: fmtInt(e.count), message: e.message }))}</div>`).join('')}</div>` : ''
  $('healthCard').innerHTML = `<details class="disclosure"${state.healthOpen ? ' open' : ''}><summary><span class="summary-lead"><span class="summary-mark${c.lastError ? ' is-warn' : ''}">${icon('shield')}</span><span class="summary-copy"><strong>${esc(t('healthTitle'))}</strong><small>${esc(t('healthSummary'))}</small></span></span><span class="summary-side"><span>${esc(c.lastError ? t('needsAttention') : t('viewDetails'))}</span>${icon('chevron', 'summary-chevron')}</span></summary><div class="health-body"><p class="health-intro">${esc(t('healthIntro'))}</p><div class="health-grid">${items.map(([label, value]) => `<div class="health-item"><div class="health-key">${esc(label)}</div><div class="health-val">${value}</div></div>`).join('')}</div>${errorList}</div></details>`
  $('healthCard').querySelector('details')?.addEventListener('toggle', (event) => { state.healthOpen = event.currentTarget.open })
  void apiMs
}

function renderAll(s) {
  const c = s.health?.collector || {}
  const title = t(`range_${state.range}`)
  $('rangeLabel').textContent = t('rangeLine', { title, from: s.range.from === 0 ? t('earliest') : fmtShortTime(s.range.from), to: fmtShortTime(s.range.to) })
  const tz = `UTC${state.offsetMinutes >= 0 ? '+' : '-'}${pad2(Math.floor(Math.abs(state.offsetMinutes) / 60))}:${pad2(Math.abs(state.offsetMinutes) % 60)}`
  $('tzLabel').textContent = t('timezone', { tz })
  const balanceNote = s.health?.apiError ? esc(t('balanceRecoverySuffix')) : ''
  $('heroSub').innerHTML = t('heroSub', { sessions: esc(fmtInt((s.sessions || []).length)), lastEvent: esc(s.totals.lastEventAt ? fmtAgo(s.totals.lastEventAt) : t('noValue')), lastScan: esc(fmtAgo(c.lastScanEnd)), balanceNote })
  document.querySelectorAll('#rangeButtons button').forEach((button) => button.classList.toggle('active', button.dataset.range === state.range))
  renderAlerts(s); renderKpis(s); renderTokenCard(s); renderBalanceCard(s); renderChartCard(s); renderSessionsCard(s); renderToolsCard(s); renderModelsCard(s); renderCompositionCard(s)
  ensureEventsShell()
  const sig = filterSignature(s)
  if (sig !== state.filterSignature) { state.filterSignature = sig; populateEventFilters(s) }
  renderEventRows(); updateExportLinks(); renderHealthCard(s)
}

async function refresh({ manual = false } = {}) {
  if (state.refreshing) return false
  state.refreshing = true
  const seq = ++state.seq
  let ok = false
  try {
    const snapshot = await getJson(`/api/snapshot?${baseRangeParams({ eventLimit: 80 })}`)
    if (seq !== state.seq) return false
    state.snapshot = snapshot
    state.lastOkAt = Date.now()
    state.lastError = null
    renderAll(snapshot)
    if (!state.eventsBusy) await reloadEvents(false, manual ? 12 : (state.events.length || 12))
    if (seq === state.seq) { setConnection(true, `${t('live')} · ${fmtClock(state.lastOkAt)}`); ok = true }
  } catch (error) {
    state.lastError = error.message || String(error)
    setConnection(false, t('disconnected'))
    if (!state.snapshot) $('alerts').innerHTML = `<div class="alert alert-critical"><span class="alert-icon">!</span><div class="alert-main"><div class="alert-title">${esc(t('disconnected'))}</div><div class="alert-detail">${esc(state.lastError)}</div></div></div>`
  } finally {
    if (seq === state.seq) state.refreshing = false
    if (manual) setRefreshing(false)
  }
  return ok
}
async function manualRefresh() {
  if (state.refreshing) return
  state.refreshing = true
  setRefreshing(true)
  try {
    const response = await fetch('/api/refresh', { method: 'POST' })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
  } catch (error) {
    state.refreshing = false
    setRefreshing(false)
    showToast(t('refreshFailed', { error: error.message }))
    // A failed balance refresh should not block reading logs; fall through to a snapshot pull.
  }
  state.refreshing = false
  setRefreshing(false)
  const ok = await refresh({ manual: true })
  if (ok) showToast(t('refreshed'))
  else if (state.lastError) showToast(t('refreshFailed', { error: state.lastError }))
}

function changeFilter() {
  state.events = []
  updateExportLinks()
  reloadEvents(false, 12)
}
$('refreshNow').addEventListener('click', manualRefresh)
$('themeToggle').addEventListener('click', () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark'
  storage.set('dsh-am-theme', state.theme); applyTheme()
})
$('langToggle').addEventListener('click', () => {
  state.lang = state.lang === 'zh' ? 'en' : 'zh'
  storage.set('dsh-am-lang', state.lang)
  applyStaticI18n()
  if (state.snapshot) renderAll(state.snapshot)
  else { $('heroSub').textContent = t('loadingHero'); $('alerts').innerHTML = ''; $('kpis').innerHTML = Array.from({ length: 8 }, () => '<div class="kpi-skeleton"></div>').join('') }
})
document.querySelectorAll('#rangeButtons button').forEach((button) => {
  button.addEventListener('click', () => {
    if (state.range === button.dataset.range) return
    state.range = button.dataset.range
    state.events = []
    state.showAllTools = false
    document.querySelectorAll('#rangeButtons button').forEach((b) => b.classList.toggle('active', b.dataset.range === state.range))
    refresh({ manual: true })
  })
})
$('eventsCard').addEventListener('change', (event) => {
  const target = event.target
  if (target.id === 'evSession') state.eventSession = target.value
  else if (target.id === 'evType') state.eventType = target.value
  else if (target.id === 'evInput') state.eventInput = target.value
  else return
  changeFilter()
})
$('eventsCard').addEventListener('click', (event) => {
  if (event.target.closest('#evReset')) {
    state.eventSession = ''; state.eventType = ''; state.eventInput = ''
    if (state.snapshot) populateEventFilters(state.snapshot)
    changeFilter(); return
  }
  if (event.target.closest('#evMore')) {
    if (!state.eventsBusy) reloadEvents(true)
    return
  }
  const eventButton = event.target.closest('[data-event-session]')
  if (eventButton) {
    state.eventSession = eventButton.dataset.eventSession; state.eventType = ''; state.eventInput = ''
    if (state.snapshot) populateEventFilters(state.snapshot)
    changeFilter(); return
  }
  const sessionButton = event.target.closest('[data-session-filter]')
  if (sessionButton) {
    state.eventSession = sessionButton.dataset.sessionFilter; state.eventType = ''; state.eventInput = ''
    if (state.snapshot) populateEventFilters(state.snapshot)
    changeFilter()
    $('eventsCard').scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
})
document.addEventListener('click', (event) => {
  if (event.target.closest('[data-toggle-tools]')) { state.showAllTools = !state.showAllTools; if (state.snapshot) renderToolsCard(state.snapshot) }
})
document.addEventListener('visibilitychange', () => { if (!document.hidden) { state.refreshing = false; refresh() } })
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.activeElement?.tagName === 'SELECT') document.activeElement.blur()
})

applyTheme()
applyStaticI18n()
setConnection(null, t('connecting'))
$('heroSub').textContent = t('loadingHero')
$('kpis').innerHTML = Array.from({ length: 8 }, () => '<div class="kpi-skeleton"></div>').join('')
for (const id of ['tokenCard', 'balanceCard', 'chartCard', 'sessionsCard', 'toolsCard', 'modelsCard', 'compositionCard', 'eventsCard', 'healthCard']) $(id).innerHTML = `<div class="skeleton">${esc(t('loadingCard'))}</div>`
refresh({ manual: true })
setInterval(() => { if (!document.hidden && !state.refreshing) refresh() }, 2000)
