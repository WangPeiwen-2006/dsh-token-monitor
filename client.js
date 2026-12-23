window.__ModuleLoader__.load({
  id: 'dsh-account-monitor',
  factory(require) {
    const React = require('react')
    const { useEffect, useState } = React
    const h = React.createElement
    const NS = 'dshAccountMonitor'
    const TAB_ID = 'dsh-account-monitor/page'
    const TAB_KIND = 'dsh-account-monitor'
    const PLUGIN_NAME = 'dsh-account-monitor'
    const TAB_PREFERENCES_URL = '/__custom-plugins-hub/tab-preferences'
    const SNAPSHOT_URL = '/__dsh-account-monitor/snapshot'
    const REFRESH_URL = '/__dsh-account-monitor/refresh'
    const HOUR = 3_600_000
    const DAY = 86_400_000

    const DICTS = {
      zh: {
        tabTitle: '账号监控',
        guideDescription: '全历史 tokens、预估价格、余额与工具明细',
        heading: 'Account Monitor',
        brandTagline: 'DeepSeek Harness 用量与成本中心',
        tokensBreakdown: 'Token 构成',
        live: '实时',
        offline: '离线',
        refresh: '刷新',
        loading: '正在连接本机监控…',
        loadingHint: '首次启动会扫描历史日志，通常数秒内完成。',
        loadError: '无法读取监控数据',
        loadErrorHint: '本机监控服务可能尚未启动。请确认后台监控已运行，然后重试。',
        retry: '重试',
        stale: '连接暂时中断，显示的是上一份快照。',
        rangeAll: '全部',
        rangeToday: '今天',
        range24h: '24 小时',
        range7d: '7 天',
        range1h: '1 小时',
        costLabel: '预估费用 · {range}',
        costNote: '按 DeepSeek 官方峰谷牌价估算，非官方账单',
        peak: '高峰',
        offPeak: '空闲',
        eventCount: '{n} 条',
        costOff: '价格表已关闭，仅显示 token 用量。',
        costFallback: '未知模型事件 {n} 条，暂按 Flash 价估算',
        costModelNote: '按事件发生时间（北京时间）套用工作日 09–12 / 14–18 高峰价，其余为空闲价；未计优惠、赠金、节假日调休与未落盘费用。',
        totalTokens: '总 tokens',
        cacheRead: '缓存重读',
        uncachedInput: '未缓存输入',
        output: '输出',
        tokensMix: '助手 {a} · 压缩 {b}',
        tokensExact: '{n} tokens',
        shareOfTotal: '占总 tokens {p}',
        balance: 'API 余额',
        balanceAvailable: '可用',
        balanceUnavailable: '不可用',
        balanceWaiting: '等待首次余额刷新',
        balanceFailed: '余额刷新失败',
        balanceDisabled: '余额查询已在后台配置中关闭',
        balanceNoKey: '尚未找到可用的 DeepSeek API 凭据',
        balanceUpdated: '成功刷新 {time}',
        toppedUp: '充值',
        granted: '赠金',
        balanceSource: '来源：DSH 已配置 API · /user/balance',
        operations: '运行摘要',
        assistantMessages: '助手消息',
        withUsage: '带用量 {n}',
        missingUsage: '缺失用量 {n}',
        turns: '模型回合',
        stepCount: '{n} 个模型步骤',
        directTools: '直接工具调用',
        toolErrors: '错误 {n} · 未闭合 {m}',
        ptcCalls: 'PTC 子调用',
        ptcErrors: '错误 {n}',
        realInputs: '真实用户输入',
        otherInputs: '其他来源 {n} 条',
        autoReports: '监控自动上报',
        autoReportsSub: 'user-role 模板识别',
        moreCounts: '压缩 {c} · 回合错误 {e} · 用量事件 {u}',
        alerts: '告警',
        alertCount: '{n} 条需要留意',
        noAlerts: '当前阈值内无告警',
        moreAlerts: '还有 {n} 条',
        models: '模型与路由',
        sessions: '会话用量',
        tools: '工具调用 Top',
        recent: '最近事件',
        noData: '所选时段没有数据',
        calls: '调用',
        errors: '错误',
        avgTime: '平均',
        direct: '直接',
        ptc: 'PTC',
        allHistory: '全部历史',
        snapshotTime: '更新于 {time}',
        footerHealth: '日志：{events} 条事件 · 解析错误 {parseErrors} · 采集错误 {errors}',
        footerHealthBad: '采集需检查：{error}',
        footerSource: '只读本机日志与当前 API 余额；刷新监控不调用模型，也不写入会话。',
        agoNow: '刚刚',
        agoSeconds: '{n} 秒前',
        agoMinutes: '{n} 分钟前',
        agoHours: '{n} 小时前',
        balanceCNY: '人民币',
      },
      en: {
        tabTitle: 'Account monitor',
        guideDescription: 'All-history tokens, estimated cost, balance and tool details',
        heading: 'Account Monitor',
        brandTagline: 'Usage & cost center for DeepSeek Harness',
        tokensBreakdown: 'Token composition',
        live: 'Live',
        offline: 'Offline',
        refresh: 'Refresh',
        loading: 'Connecting to the local monitor…',
        loadingHint: 'The first start indexes historical logs and usually takes a few seconds.',
        loadError: 'Could not read monitor data',
        loadErrorHint: 'The local monitor may not be running. Confirm the background monitor is up, then retry.',
        retry: 'Retry',
        stale: 'Connection interrupted; showing the last snapshot.',
        rangeAll: 'All',
        rangeToday: 'Today',
        range24h: '24 hours',
        range7d: '7 days',
        range1h: '1 hour',
        costLabel: 'Estimated cost · {range}',
        costNote: 'Estimated from DeepSeek official peak/off-peak list prices. Not a bill.',
        peak: 'Peak',
        offPeak: 'Off-peak',
        eventCount: '{n} events',
        costOff: 'Price table is disabled; showing token usage only.',
        costFallback: '{n} unknown-model events are estimated at Flash prices',
        costModelNote: 'Uses the event time (Beijing) with weekday 09–12 / 14–18 peak rates and off-peak otherwise. Discounts, credits, holiday calendars and unpersisted charges are not included.',
        totalTokens: 'Total tokens',
        cacheRead: 'Cache read',
        uncachedInput: 'Uncached input',
        output: 'Output',
        tokensMix: 'Assistant {a} · Compaction {b}',
        tokensExact: '{n} tokens',
        shareOfTotal: '{p} of total tokens',
        balance: 'API balance',
        balanceAvailable: 'Available',
        balanceUnavailable: 'Unavailable',
        balanceWaiting: 'Waiting for the first balance refresh',
        balanceFailed: 'Balance refresh failed',
        balanceDisabled: 'Balance lookup is disabled in the background config',
        balanceNoKey: 'No usable DeepSeek API credential found yet',
        balanceUpdated: 'Successful refresh {time}',
        toppedUp: 'Topped up',
        granted: 'Granted',
        balanceSource: 'Source: configured DSH API · /user/balance',
        operations: 'At a glance',
        assistantMessages: 'Assistant messages',
        withUsage: '{n} with usage',
        missingUsage: '{n} missing usage',
        turns: 'Model turns',
        stepCount: '{n} model steps',
        directTools: 'Direct tool calls',
        toolErrors: '{n} errors · {m} pending',
        ptcCalls: 'PTC child calls',
        ptcErrors: '{n} errors',
        realInputs: 'Human inputs',
        otherInputs: '{n} other sources',
        autoReports: 'Monitor auto-reports',
        autoReportsSub: 'user-role template match',
        moreCounts: 'Compactions {c} · turn errors {e} · usage events {u}',
        alerts: 'Alerts',
        alertCount: '{n} need attention',
        noAlerts: 'No alert within current thresholds',
        moreAlerts: '{n} more',
        models: 'Models and routes',
        sessions: 'Session usage',
        tools: 'Top tool calls',
        recent: 'Recent events',
        noData: 'No data in the selected range',
        calls: 'Calls',
        errors: 'Errors',
        avgTime: 'Avg',
        direct: 'Direct',
        ptc: 'PTC',
        allHistory: 'All history',
        snapshotTime: 'Updated {time}',
        footerHealth: 'Logs: {events} events · parse errors {parseErrors} · collector errors {errors}',
        footerHealthBad: 'Collector needs attention: {error}',
        footerSource: 'Reads local logs and the configured API balance only. Refreshing never calls a model or writes to a session.',
        agoNow: 'just now',
        agoSeconds: '{n}s ago',
        agoMinutes: '{n}m ago',
        agoHours: '{n}h ago',
        balanceCNY: 'CNY',
      },
    }

    const CSS = `
      .dsh-am-panel {
        height: 100%;
        overflow-y: auto;
        box-sizing: border-box;
        padding: 14px 14px 28px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
        background: transparent;
        color: var(--dsw-alias-label-primary);
        font-family: inherit;
        font-size: 12px;
        line-height: 1.45;
      }
      .dsh-am-panel > * {
        width: 100%;
        max-width: 720px;
        flex: none;
      }
      .dsh-am-panel * { box-sizing: border-box; }
      .dsh-am-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-bottom: 9px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
      .dsh-am-heading { margin: 0; font-size: 16px; font-weight: 650; letter-spacing: -0.015em; }
      .dsh-am-header-sub { margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 10.5px; }
      .dsh-am-head-actions { display: flex; align-items: center; gap: 6px; flex: none; }
      .dsh-am-live { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-state-success-primary); font-size: 10px; white-space: nowrap; }
      .dsh-am-live i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; display: inline-block; }
      .dsh-am-refresh { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); border-radius: 7px; padding: 3px 8px; font: inherit; font-size: 10.5px; cursor: pointer; white-space: nowrap; }
      .dsh-am-refresh:hover { background: var(--dsw-alias-bg-layer-2); }
      .dsh-am-refresh:disabled { opacity: .55; cursor: default; }
      .dsh-am-segment { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 9px; background: var(--dsw-alias-bg-layer-1); }
      .dsh-am-segment button { flex: 1 1 auto; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); border-radius: 6px; padding: 4px 7px; font: inherit; font-size: 10.5px; cursor: pointer; white-space: nowrap; }
      .dsh-am-segment button:hover { color: var(--dsw-alias-label-primary); }
      .dsh-am-segment button[data-active="true"] { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); box-shadow: 0 1px 2px rgba(0,0,0,.08); font-weight: 600; }
      .dsh-am-cost { border: 0; border-left: 3px solid var(--dsw-alias-brand-primary); border-radius: 0; padding: 2px 0 2px 11px; background: transparent; }
      .dsh-am-cost-label { color: var(--dsw-alias-label-secondary); font-size: 11px; }
      .dsh-am-cost-amount { margin-top: 4px; font-size: 32px; line-height: 1.12; font-weight: 660; letter-spacing: -0.035em; font-variant-numeric: tabular-nums; }
      .dsh-am-cost-currency { font-size: 12px; font-weight: 500; letter-spacing: 0; color: var(--dsw-alias-label-secondary); margin-left: 5px; }
      .dsh-am-cost-note { margin-top: 4px; color: var(--dsw-alias-label-secondary); font-size: 10.5px; }
      .dsh-am-cost-split { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 9px; }
      .dsh-am-chip { display: inline-flex; align-items: baseline; gap: 4px; border: 1px solid var(--dsw-alias-border-l1); background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 75%, transparent); border-radius: 7px; padding: 3px 6px; font-size: 10px; color: var(--dsw-alias-label-secondary); }
      .dsh-am-chip b { color: var(--dsw-alias-label-primary); font-weight: 600; font-variant-numeric: tabular-nums; }
      .dsh-am-cost-foot { margin-top: 8px; color: var(--dsw-alias-label-secondary); font-size: 10px; }
      .dsh-am-card { border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 10px 11px; background: var(--dsw-alias-bg-layer-1); min-width: 0; }
      .dsh-am-card-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 7px; }
      .dsh-am-card-title { margin: 0; font-size: 11px; font-weight: 650; color: var(--dsw-alias-label-secondary); letter-spacing: .02em; }
      .dsh-am-card-meta { color: var(--dsw-alias-label-secondary); font-size: 10px; }
      .dsh-am-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
      .dsh-am-metric { min-width: 0; border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); border-radius: 10px; padding: 8px 9px; }
      .dsh-am-metric-label { color: var(--dsw-alias-label-secondary); font-size: 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-am-metric-value { margin-top: 2px; font-size: 17px; line-height: 1.2; font-weight: 650; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-am-metric-sub { margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 9.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-am-stack { display: flex; gap: 2px; height: 7px; margin: 2px 0 9px; border-radius: 4px; overflow: hidden; background: var(--dsw-alias-bg-layer-2); }
      .dsh-am-stack i { display: block; height: 100%; min-width: 0; }
      .dsh-am-stack .cache { background: var(--dsw-alias-brand-primary); }
      .dsh-am-stack .input { background: var(--dsw-alias-state-idle-primary); }
      .dsh-am-stack .output { background: var(--dsw-alias-state-success-primary); }
      .dsh-am-stack .write { background: var(--dsw-alias-state-warn-primary); }
      .dsh-am-balance-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
      .dsh-am-balance-amount { font-size: 22px; font-weight: 660; letter-spacing: -0.025em; font-variant-numeric: tabular-nums; }
      .dsh-am-balance-currency { margin-left: 4px; color: var(--dsw-alias-label-secondary); font-size: 10px; font-weight: 400; letter-spacing: 0; }
      .dsh-am-badge { display: inline-flex; align-items: center; padding: 1px 6px; border-radius: 999px; border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); font-size: 9.5px; white-space: nowrap; }
      .dsh-am-badge.ok { color: var(--dsw-alias-state-success-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 35%, var(--dsw-alias-border-l1)); }
      .dsh-am-badge.bad { color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, var(--dsw-alias-border-l1)); }
      .dsh-am-badge.brand { color: var(--dsw-alias-brand-primary); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, var(--dsw-alias-border-l1)); }
      .dsh-am-small { color: var(--dsw-alias-label-secondary); font-size: 10px; }
      .dsh-am-error { border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, var(--dsw-alias-bg-layer-1)); border-radius: 10px; padding: 9px 10px; color: var(--dsw-alias-label-primary); font-size: 11px; }
      .dsh-am-error strong { display: block; margin-bottom: 3px; color: var(--dsw-alias-state-error-primary); }
      .dsh-am-warn { border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 38%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, var(--dsw-alias-bg-layer-1)); border-radius: 9px; padding: 7px 9px; color: var(--dsw-alias-label-primary); font-size: 10.5px; }
      .dsh-am-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 0; border-top: 1px solid var(--dsw-alias-border-l1); min-width: 0; }
      .dsh-am-row:first-of-type { border-top: 0; padding-top: 0; }
      .dsh-am-row:last-of-type { padding-bottom: 0; }
      .dsh-am-row-main { min-width: 0; flex: 1; }
      .dsh-am-row-title { font-size: 11px; font-weight: 550; color: var(--dsw-alias-label-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-am-row-sub { margin-top: 1px; font-size: 9.5px; color: var(--dsw-alias-label-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-am-row-right { flex: none; text-align: right; font-size: 10px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; max-width: 48%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-am-row-right b { display: block; color: var(--dsw-alias-label-primary); font-size: 11px; font-weight: 600; }
      .dsh-am-alert-item { display: flex; align-items: flex-start; gap: 6px; padding: 4px 0; border-top: 1px solid var(--dsw-alias-border-l1); }
      .dsh-am-alert-item:first-of-type { border-top: 0; padding-top: 0; }
      .dsh-am-alert-dot { flex: none; width: 6px; height: 6px; margin-top: 4px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary); }
      .dsh-am-alert-dot.critical { background: var(--dsw-alias-state-error-primary); }
      .dsh-am-alert-dot.info { background: var(--dsw-alias-brand-primary); }
      .dsh-am-alert-title { font-size: 10.5px; color: var(--dsw-alias-label-primary); }
      .dsh-am-alert-detail { margin-top: 1px; font-size: 9.5px; color: var(--dsw-alias-label-secondary); line-height: 1.4; overflow-wrap: anywhere; }
      .dsh-am-footer { margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 9.5px; line-height: 1.55; }
      .dsh-am-footer p { margin: 0 0 4px; }
      .dsh-am-spinner { display: inline-block; width: 9px; height: 9px; border: 1.5px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: dsh-am-spin .8s linear infinite; vertical-align: -1px; }
      @keyframes dsh-am-spin { to { transform: rotate(360deg); } }
      .dsh-am-empty { color: var(--dsw-alias-label-secondary); font-size: 10.5px; padding: 4px 0; }
      .dsh-am-panel::-webkit-scrollbar { width: 6px; }
      .dsh-am-panel::-webkit-scrollbar-thumb { background: var(--dsw-alias-border-l2); border-radius: 3px; }
      .dsh-am-panel::-webkit-scrollbar-track { background: transparent; }
      @media (prefers-reduced-motion: reduce) { .dsh-am-spinner { animation: none; } }

      /* v2 — calm, emerald, high-contrast surfaces that follow DSH light/dark tokens */
      .dsh-am-panel {
        --am-accent: #0f9d7f;
        --am-accent-ink: color-mix(in srgb, #0b9477 68%, var(--dsw-alias-label-primary));
        background: radial-gradient(900px 340px at 14% -130px, color-mix(in srgb, var(--am-accent) 9%, transparent), transparent 72%);
        padding: 16px 16px 30px;
        gap: 10px;
      }
      .dsh-am-panel > * { max-width: 760px; }
      .dsh-am-header { align-items: flex-start; gap: 10px; padding-bottom: 2px; border-bottom: 0; }
      .dsh-am-identity { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
      .dsh-am-identity > div:last-child { min-width: 0; }
      .dsh-am-brandmark {
        flex: none; width: 38px; height: 38px; display: flex; align-items: flex-end; justify-content: center; gap: 3px;
        padding: 9px 8px 8px; box-sizing: border-box; border-radius: 12px;
        background: linear-gradient(140deg, #12a587 0%, #076653 100%);
        box-shadow: 0 7px 16px -7px rgba(8, 119, 95, .6), inset 0 1px 0 rgba(255, 255, 255, .22);
      }
      .dsh-am-brandmark i { display: block; width: 4px; border-radius: 3px; background: rgba(255, 255, 255, .94); }
      .dsh-am-brandmark i:nth-child(1) { height: 8px; opacity: .66; }
      .dsh-am-brandmark i:nth-child(2) { height: 13px; opacity: .84; }
      .dsh-am-brandmark i:nth-child(3) { height: 18px; }
      .dsh-am-heading { margin: 0; font-size: 18px; font-weight: 720; line-height: 1.12; letter-spacing: -.025em; }
      .dsh-am-header-sub { margin-top: 4px; font-size: 10px; letter-spacing: .005em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .dsh-am-head-actions { align-items: center; gap: 6px; flex: none; padding-top: 2px; }
      .dsh-am-live {
        display: inline-flex; align-items: center; gap: 5px; padding: 5px 9px; border-radius: 999px;
        color: var(--am-accent-ink); background: color-mix(in srgb, var(--am-accent) 10%, var(--dsw-alias-bg-layer-1));
        border: 1px solid color-mix(in srgb, var(--am-accent) 22%, var(--dsw-alias-border-l1));
        font-size: 10px; font-weight: 650;
      }
      .dsh-am-live i { width: 6px; height: 6px; box-shadow: 0 0 0 3px color-mix(in srgb, var(--am-accent) 16%, transparent); animation: dsh-am-pulse 2.4s ease-in-out infinite; }
      .dsh-am-live.is-offline { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 25%, var(--dsw-alias-border-l1)); }
      .dsh-am-live.is-offline i { background: currentColor; box-shadow: none; animation: none; }
      .dsh-am-refresh {
        display: inline-flex; align-items: center; gap: 5px; padding: 6px 10px; border: 0; border-radius: 10px;
        color: #fff; background: linear-gradient(135deg, #0e9377, #096c59);
        box-shadow: 0 6px 13px -8px rgba(8, 108, 88, .7); font-size: 10.5px; font-weight: 650; transition: transform .15s, filter .15s;
      }
      .dsh-am-refresh:hover { color: #fff; background: linear-gradient(135deg, #10a082, #0a7b66); filter: brightness(1.03); transform: translateY(-1px); }
      .dsh-am-refresh:focus-visible, .dsh-am-segment button:focus-visible { outline: 2px solid var(--am-accent); outline-offset: 2px; }
      .dsh-am-refresh-icon { display: inline-block; font-size: 14px; line-height: 1; }
      .dsh-am-segment {
        gap: 3px; padding: 4px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 13px;
        background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 84%, transparent);
        box-shadow: 0 1px 2px rgba(7, 35, 25, .03);
      }
      .dsh-am-segment button { padding: 6px 8px; border-radius: 9px; font-size: 10.5px; font-weight: 550; transition: color .15s, background .15s, box-shadow .15s; }
      .dsh-am-segment button:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--am-accent) 6%, transparent); }
      .dsh-am-segment button[data-active="true"] {
        color: #fff; background: linear-gradient(135deg, #0e9175, #086b58);
        box-shadow: 0 4px 10px -5px rgba(8, 108, 88, .65); font-weight: 650;
      }
      .dsh-am-segment button[data-active="true"]:hover { color: #fff; }
      .dsh-am-cost.dsh-am-hero {
        position: relative; overflow: hidden; margin: 0; padding: 16px 17px 15px;
        border: 1px solid color-mix(in srgb, var(--am-accent) 27%, var(--dsw-alias-border-l1)); border-radius: 17px;
        background:
          radial-gradient(360px 160px at 100% 0%, color-mix(in srgb, var(--am-accent) 16%, transparent), transparent 70%),
          linear-gradient(145deg, color-mix(in srgb, var(--am-accent) 9%, var(--dsw-alias-bg-layer-1)), var(--dsw-alias-bg-layer-1) 72%);
        box-shadow: 0 10px 30px -24px rgba(7, 35, 25, .36);
      }
      .dsh-am-hero::after {
        content: ''; position: absolute; right: -38px; top: -54px; width: 150px; height: 150px; border-radius: 50%;
        border: 25px solid color-mix(in srgb, var(--am-accent) 6%, transparent); pointer-events: none;
      }
      .dsh-am-hero > * { position: relative; z-index: 1; }
      .dsh-am-cost-label { display: flex; align-items: center; gap: 6px; font-size: 10.5px; font-weight: 650; color: var(--am-accent-ink); letter-spacing: .035em; }
      .dsh-am-cost-label::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--am-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--am-accent) 15%, transparent); }
      .dsh-am-cost-amount { margin-top: 6px; font-size: 36px; line-height: 1.08; font-weight: 730; letter-spacing: -.045em; font-variant-numeric: tabular-nums; }
      .dsh-am-cost-currency { margin-left: 6px; font-size: 12px; font-weight: 550; letter-spacing: .03em; color: var(--dsw-alias-label-secondary); }
      .dsh-am-cost-note { margin-top: 4px; font-size: 10px; }
      .dsh-am-cost-split { gap: 6px; margin-top: 10px; }
      .dsh-am-chip {
        align-items: center; gap: 5px; padding: 4px 8px; border-radius: 9px; font-size: 10px;
        background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 78%, transparent);
        border-color: color-mix(in srgb, var(--dsw-alias-border-l1) 85%, var(--am-accent));
      }
      .dsh-am-chip b { color: var(--am-accent-ink); font-weight: 680; }
      .dsh-am-card {
        border: 1px solid var(--dsw-alias-border-l1); border-radius: 16px; padding: 13px 14px;
        background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 95%, transparent);
        box-shadow: 0 1px 2px rgba(7, 35, 25, .03), 0 12px 28px -24px rgba(7, 35, 25, .22);
      }
      .dsh-am-card-head { margin-bottom: 10px; }
      .dsh-am-card-title { color: var(--dsw-alias-label-primary); font-size: 12px; font-weight: 680; letter-spacing: -.005em; }
      .dsh-am-card-meta { font-size: 10px; }
      .dsh-am-tokens .dsh-am-stack {
        height: 9px; gap: 2px; margin: 0 0 11px; border-radius: 99px;
        background: color-mix(in srgb, var(--dsw-alias-border-l1) 48%, transparent);
      }
      .dsh-am-tokens .dsh-am-stack i { border-radius: 99px; }
      .dsh-am-tokens .dsh-am-stack .cache { background: #0d9a7d; }
      .dsh-am-tokens .dsh-am-stack .input { background: #5f8be6; }
      .dsh-am-tokens .dsh-am-stack .output { background: #dba13c; }
      .dsh-am-tokens .dsh-am-stack .write { background: #c56c9f; }
      .dsh-am-grid2 { gap: 8px; }
      .dsh-am-metric {
        position: relative; padding: 9px 11px 10px; border-radius: 12px;
        background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 55%, transparent);
        border-color: color-mix(in srgb, var(--dsw-alias-border-l1) 88%, transparent);
      }
      .dsh-am-metric-label { font-size: 10px; font-weight: 550; letter-spacing: .005em; }
      .dsh-am-metric-value { margin-top: 3px; font-size: 18px; line-height: 1.18; font-weight: 700; letter-spacing: -.028em; }
      .dsh-am-metric-sub { margin-top: 3px; font-size: 9.5px; }
      .dsh-am-metric.is-hero {
        overflow: hidden; border-color: transparent; color: #fff;
        background: linear-gradient(140deg, #0b8870 0%, #075b4c 100%);
        box-shadow: 0 9px 18px -12px rgba(6, 89, 72, .68), inset 0 1px 0 rgba(255, 255, 255, .12);
      }
      .dsh-am-metric.is-hero::after {
        content: ''; position: absolute; right: -18px; top: -28px; width: 76px; height: 76px; border-radius: 50%;
        border: 13px solid rgba(255, 255, 255, .07); pointer-events: none;
      }
      .dsh-am-metric.is-hero > * { position: relative; z-index: 1; }
      .dsh-am-metric.is-hero .dsh-am-metric-label, .dsh-am-metric.is-hero .dsh-am-metric-sub { color: rgba(255, 255, 255, .7); }
      .dsh-am-balance-amount { font-size: 26px; font-weight: 720; letter-spacing: -.035em; }
      .dsh-am-balance-currency { margin-left: 5px; font-size: 10.5px; }
      .dsh-am-badge { padding: 3px 8px; font-size: 9.8px; font-weight: 600; }
      .dsh-am-badge.ok { color: var(--am-accent-ink); background: color-mix(in srgb, var(--am-accent) 8%, transparent); border-color: color-mix(in srgb, var(--am-accent) 26%, var(--dsw-alias-border-l1)); }
      .dsh-am-badge.bad { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent); }
      .dsh-am-row { padding: 7px 0; gap: 10px; }
      .dsh-am-row-title { font-size: 11.3px; font-weight: 590; }
      .dsh-am-row-sub { margin-top: 2px; font-size: 9.7px; }
      .dsh-am-row-right { font-size: 9.8px; }
      .dsh-am-row-right b { font-size: 11.3px; font-weight: 680; }
      .dsh-am-alert-item { gap: 8px; padding: 6px 0; }
      .dsh-am-alert-dot { width: 7px; height: 7px; margin-top: 4px; box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 10%, transparent); }
      .dsh-am-alert-title { font-size: 11px; font-weight: 560; }
      .dsh-am-alert-detail { margin-top: 2px; font-size: 9.8px; line-height: 1.5; }
      .dsh-am-small { font-size: 10px; }
      .dsh-am-footer { padding: 5px 3px 0; font-size: 9.5px; line-height: 1.65; }
      .dsh-am-footer p { margin-bottom: 5px; }
      @keyframes dsh-am-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .55; } }
      @media (prefers-reduced-motion: reduce) { .dsh-am-live i { animation: none; } .dsh-am-refresh { transition: none; } }
    `

    function pad2(n) { return String(n).padStart(2, '0') }
    function toNumber(v) { return typeof v === 'number' && Number.isFinite(v) ? v : 0 }

    function rangeBounds(key) {
      const now = Date.now()
      if (key === 'all') return { from: 0, to: now }
      if (key === '1h') return { from: now - HOUR, to: now }
      if (key === '24h') return { from: now - DAY, to: now }
      if (key === '7d') return { from: now - 7 * DAY, to: now }
      const start = new Date(now)
      start.setHours(0, 0, 0, 0)
      return { from: start.getTime(), to: now }
    }

    function useLocaleCode(locale) {
      const [code, setCode] = useState(() => String(locale.getLocale().active || 'zh-CN'))
      useEffect(() => locale.subscribe(() => setCode(String(locale.getLocale().active || 'zh-CN'))), [locale])
      return code
    }

    function makeFormatters(localeCode) {
      const intFormat = new Intl.NumberFormat(localeCode)
      const compactFormat = new Intl.NumberFormat(localeCode, { notation: 'compact', maximumFractionDigits: 2 })
      const timeFormat = new Intl.DateTimeFormat(localeCode, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      const dateTimeFormat = new Intl.DateTimeFormat(localeCode, { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      return {
        int: (n) => intFormat.format(toNumber(n)),
        compact: (n) => compactFormat.format(toNumber(n)),
        time: (ms) => ms ? timeFormat.format(new Date(ms)) : '—',
        dateTime: (ms) => ms ? dateTimeFormat.format(new Date(ms)) : '—',
        money: (value, currency) => {
          if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—'
          const v = Number(value)
          try {
            return new Intl.NumberFormat(localeCode, {
              style: 'currency', currency: currency || 'CNY', currencyDisplay: 'narrowSymbol',
              minimumFractionDigits: v !== 0 && Math.abs(v) < 0.01 ? 4 : 2,
              maximumFractionDigits: v !== 0 && Math.abs(v) < 0.01 ? 4 : 2,
            }).format(v)
          } catch {
            return `${currency || 'CNY'} ${v.toFixed(2)}`
          }
        },
      }
    }

    function formatAgo(ms, t) {
      if (!ms) return '—'
      const delta = Math.max(0, Date.now() - ms)
      if (delta < 15_000) return t('agoNow')
      if (delta < 60_000) return t('agoSeconds', { n: Math.round(delta / 1000) })
      if (delta < HOUR) return t('agoMinutes', { n: Math.floor(delta / 60_000) })
      return t('agoHours', { n: Math.floor(delta / HOUR) })
    }

    function rangeName(key, t) {
      return t({ all: 'rangeAll', today: 'rangeToday', '24h': 'range24h', '7d': 'range7d', '1h': 'range1h' }[key] || 'rangeAll')
    }

    function SectionHead({ title, meta }) {
      return h('div', { className: 'dsh-am-card-head' },
        h('h3', { className: 'dsh-am-card-title' }, title),
        meta ? h('span', { className: 'dsh-am-card-meta' }, meta) : null)
    }

    function Metric({ label, value, sub, title, tone }) {
      return h('div', { className: `dsh-am-metric${tone ? ` is-${tone}` : ''}`, title: title || undefined },
        h('div', { className: 'dsh-am-metric-label' }, label),
        h('div', { className: 'dsh-am-metric-value' }, value),
        sub ? h('div', { className: 'dsh-am-metric-sub' }, sub) : null)
    }

    function AlertList({ alerts, t, limit }) {
      if (!alerts || alerts.length === 0) {
        return h('div', { className: 'dsh-am-card' },
          h('div', { className: 'dsh-am-row' },
            h('span', { className: 'dsh-am-badge ok' }, '✓'),
            h('div', { className: 'dsh-am-row-main' }, h('div', { className: 'dsh-am-row-title' }, t('noAlerts')))))
      }
      const shown = limit ? alerts.slice(0, limit) : alerts
      return h('div', { className: 'dsh-am-card' },
        h(SectionHead, { title: t('alerts'), meta: t('alertCount', { n: alerts.length }) }),
        shown.map((a, i) => h('div', { className: 'dsh-am-alert-item', key: `${a.code}-${i}` },
          h('span', { className: `dsh-am-alert-dot ${a.severity}` }),
          h('div', null,
            h('div', { className: 'dsh-am-alert-title' }, a.title),
            h('div', { className: 'dsh-am-alert-detail' }, a.detail)))),
        limit && alerts.length > limit
          ? h('div', { className: 'dsh-am-small', style: { marginTop: '5px' } }, t('moreAlerts', { n: alerts.length - limit }))
          : null)
    }

    function PanelHeader({ snap, refreshing, onRefresh, t, fmt, error }) {
      const updated = snap?.generatedAt ? t('snapshotTime', { time: fmt.time(snap.generatedAt) }) : t('loading')
      return h('div', { className: 'dsh-am-header' },
        h('div', { className: 'dsh-am-identity' },
          h('span', { className: 'dsh-am-brandmark', 'aria-hidden': true }, h('i'), h('i'), h('i')),
          h('div', null,
            h('h2', { className: 'dsh-am-heading' }, t('heading')),
            h('div', { className: 'dsh-am-header-sub', title: `${t('brandTagline')} · ${updated}` }, `${t('brandTagline')} · ${updated}`))),
        h('div', { className: 'dsh-am-head-actions' },
          h('span', { className: `dsh-am-live${error ? ' is-offline' : ''}` }, h('i'), error ? t('offline') : t('live')),
          h('button', { className: 'dsh-am-refresh', type: 'button', onClick: onRefresh, disabled: refreshing },
            refreshing ? h('span', { className: 'dsh-am-spinner' }) : h('span', { className: 'dsh-am-refresh-icon', 'aria-hidden': true }, '↻'),
            t('refresh'))))
    }

    function CostCard({ snap, range, t, fmt }) {
      const c = snap.costs || {}
      if (!c.configured) {
        return h('div', { className: 'dsh-am-card' },
          h('div', { className: 'dsh-am-small' }, t('costOff')))
      }
      const peak = c.byPeriod?.peak || {}
      const offPeak = c.byPeriod?.offPeak || {}
      const displayRange = range === 'all' ? t('allHistory') : rangeName(range, t)
      return h('div', { className: 'dsh-am-cost dsh-am-hero' },
        h('div', { className: 'dsh-am-cost-label' }, t('costLabel', { range: displayRange })),
        h('div', { className: 'dsh-am-cost-amount' }, fmt.money(c.total, c.currency),
          h('span', { className: 'dsh-am-cost-currency' }, c.currency || 'CNY')),
        h('div', { className: 'dsh-am-cost-note', title: t('costModelNote') }, t('costNote')),
        h('div', { className: 'dsh-am-cost-split' },
          h('span', { className: 'dsh-am-chip' }, t('peak'), h('b', null, fmt.money(peak.total || 0, c.currency)), `· ${t('eventCount', { n: fmt.int(peak.events) })}`),
          h('span', { className: 'dsh-am-chip' }, t('offPeak'), h('b', null, fmt.money(offPeak.total || 0, c.currency)), `· ${t('eventCount', { n: fmt.int(offPeak.events) })}`)),
        c.fallbackEvents > 0 ? h('div', { className: 'dsh-am-cost-foot' }, t('costFallback', { n: fmt.int(c.fallbackEvents) })) : null)
    }

    function TokensCard({ snap, t, fmt }) {
      const totals = snap.totals
      const shares = totals.shares || {}
      const segments = [
        ['cache', shares.cacheRead || 0], ['input', shares.input || 0],
        ['output', shares.output || 0], ['write', shares.cacheWrite || 0],
      ].filter(([, value]) => value > 0)
      return h('div', { className: 'dsh-am-card dsh-am-tokens' },
        h(SectionHead, { title: t('tokensBreakdown'), meta: t('eventCount', { n: fmt.int(totals.usageEvents) }) }),
        h('div', { className: 'dsh-am-stack', 'aria-label': t('totalTokens') },
          segments.map(([kind, value]) => h('i', { key: kind, className: kind, style: { width: `${(value * 100).toFixed(4)}%` } }))),
        h('div', { className: 'dsh-am-grid2' },
          h(Metric, {
            label: t('totalTokens'), value: fmt.compact(totals.totalTokens), tone: 'hero',
            sub: t('tokensMix', { a: fmt.compact(totals.assistantTokens), b: fmt.compact(totals.compactionTokens) }),
            title: `${fmt.int(totals.totalTokens)} tokens`,
          }),
          h(Metric, {
            label: t('cacheRead'), value: `${((shares.cacheRead || 0) * 100).toFixed(1)}%`,
            sub: t('tokensExact', { n: fmt.int(totals.cacheReadTokens) }),
            title: `${fmt.int(totals.cacheReadTokens)} tokens`,
          }),
          h(Metric, {
            label: t('uncachedInput'), value: fmt.compact(totals.inputTokens),
            sub: t('shareOfTotal', { p: `${((shares.input || 0) * 100).toFixed(1)}%` }),
            title: `${fmt.int(totals.inputTokens)} tokens`,
          }),
          h(Metric, {
            label: t('output'), value: fmt.compact(totals.outputTokens),
            sub: t('shareOfTotal', { p: `${((shares.output || 0) * 100).toFixed(1)}%` }),
            title: `${fmt.int(totals.outputTokens)} tokens`,
          })))
    }

    function BalanceCard({ snap, t, fmt }) {
      const b = snap.balance || {}
      const st = b.state || {}
      if (st.disabled) return h('div', { className: 'dsh-am-card' }, h('div', { className: 'dsh-am-small' }, t('balanceDisabled')))
      const latest = b.latest
      const good = latest && latest.ok ? latest : b.lastSuccess
      const preferred = snap.pricing?.currency || 'CNY'
      const primary = good?.balances?.find((x) => x.currency === preferred) || good?.balances?.find((x) => x.currency === 'CNY') || good?.balances?.[0]
      return h('div', { className: 'dsh-am-card' },
        h(SectionHead, { title: t('balance'), meta: good ? t('balanceUpdated', { time: fmt.time(good.fetchedAt) }) : null }),
        good
          ? h('div', null,
            h('div', { className: 'dsh-am-balance-row' },
              h('div', { className: 'dsh-am-balance-amount' }, primary?.total_balance ?? '—',
                h('span', { className: 'dsh-am-balance-currency' }, primary?.currency || '')),
              h('span', { className: `dsh-am-badge ${good.isAvailable ? 'ok' : 'bad'}` },
                good.isAvailable ? t('balanceAvailable') : t('balanceUnavailable'))),
            good.balances?.length > 1
              ? h('div', { className: 'dsh-am-small', style: { marginTop: '4px' } },
                good.balances.map((w) => `${w.currency} ${w.total_balance}`).join(' · '))
              : null,
            primary ? h('div', { className: 'dsh-am-small', style: { marginTop: '4px' } },
              `${t('toppedUp')} ${primary.topped_up_balance ?? '—'} · ${t('granted')} ${primary.granted_balance ?? '—'}`) : null)
          : h('div', { className: 'dsh-am-small' }, st.configured === false ? t('balanceNoKey') : t('balanceWaiting')),
        latest && !latest.ok
          ? h('div', { className: 'dsh-am-error', style: { marginTop: '7px', padding: '6px 8px' } },
            h('strong', null, t('balanceFailed')), latest.error)
          : null,
        h('div', { className: 'dsh-am-card-meta', style: { marginTop: '6px' } }, t('balanceSource')))
    }

    function OperationsCard({ snap, t, fmt }) {
      const x = snap.totals
      const auto = (snap.inputClasses || []).find((item) => item.class === 'auto-report')?.count || 0
      return h('div', { className: 'dsh-am-card' },
        h(SectionHead, { title: t('operations'), meta: `${fmt.int(x.turns)} ${t('turns')}` }),
        h('div', { className: 'dsh-am-grid2' },
          h(Metric, { label: t('assistantMessages'), value: fmt.int(x.assistantMessages), sub: `${t('withUsage', { n: fmt.int(x.assistantMessagesWithUsage) })} · ${t('missingUsage', { n: fmt.int(x.assistantMessagesMissingUsage) })}` }),
          h(Metric, { label: t('turns'), value: fmt.int(x.turns), sub: t('stepCount', { n: fmt.int(x.stepStarts) }) }),
          h(Metric, { label: t('directTools'), value: fmt.int(x.directToolCalls), sub: t('toolErrors', { n: fmt.int(x.directToolErrors), m: fmt.int(x.directToolPending) }) }),
          h(Metric, { label: t('ptcCalls'), value: fmt.int(x.nestedPtcCalls), sub: t('ptcErrors', { n: fmt.int(x.nestedPtcErrors) }) }),
          h(Metric, { label: t('realInputs'), value: fmt.int(x.realUserMessages), sub: t('otherInputs', { n: fmt.int(x.syntheticUserMessages) }) }),
          h(Metric, { label: t('autoReports'), value: fmt.int(auto), sub: t('autoReportsSub') })),
        h('div', { className: 'dsh-am-small', style: { marginTop: '8px' } },
          t('moreCounts', { c: fmt.int(x.compactions), e: fmt.int(x.turnErrors), u: fmt.int(x.usageEvents) })))
    }

    function ModelsCard({ snap, t, fmt }) {
      const models = snap.models || []
      if (models.length === 0) return h('div', { className: 'dsh-am-card' }, h(SectionHead, { title: t('models') }), h('div', { className: 'dsh-am-empty' }, t('noData')))
      const costMap = new Map((snap.costs?.byModel || []).map((item) => [item.model, item]))
      return h('div', { className: 'dsh-am-card' },
        h(SectionHead, { title: t('models'), meta: `${models.length}` }),
        models.slice(0, 5).map((m) => {
          const cost = costMap.get(m.model)
          return h('div', { className: 'dsh-am-row', key: `${m.provider}/${m.model}` },
            h('div', { className: 'dsh-am-row-main' },
              h('div', { className: 'dsh-am-row-title' }, m.model),
              h('div', { className: 'dsh-am-row-sub' }, `${m.provider} · ${t('eventCount', { n: fmt.int(m.events) })}`)),
            h('div', { className: 'dsh-am-row-right' },
              h('b', null, fmt.compact(m.totalTokens)),
              cost ? fmt.money(cost.cost, snap.costs.currency) : ''))
        }))
    }

    function SessionsCard({ snap, t, fmt }) {
      const sessions = [...(snap.sessions || [])].sort((a, b) => toNumber(b.totalTokens) - toNumber(a.totalTokens)).slice(0, 4)
      return h('div', { className: 'dsh-am-card' },
        h(SectionHead, { title: t('sessions'), meta: `${snap.sessions?.length || 0}` }),
        sessions.length === 0 ? h('div', { className: 'dsh-am-empty' }, t('noData'))
          : sessions.map((s) => h('div', { className: 'dsh-am-row', key: s.id },
            h('div', { className: 'dsh-am-row-main' },
              h('div', { className: 'dsh-am-row-title', title: s.title }, s.title),
              h('div', { className: 'dsh-am-row-sub' }, `${s.modelName || '—'} · ${t('assistantMessages')} ${fmt.int(s.assistantMessages)} · ${t('calls')} ${fmt.int(s.directToolCalls)}`)),
            h('div', { className: 'dsh-am-row-right' }, h('b', null, fmt.compact(s.totalTokens)), `${((s.cacheShare || 0) * 100).toFixed(1)}%`))))
    }

    function ToolsCard({ snap, t, fmt }) {
      const tools = (snap.tools || []).slice(0, 6)
      return h('div', { className: 'dsh-am-card' },
        h(SectionHead, { title: t('tools'), meta: `${snap.tools?.length || 0}` }),
        tools.length === 0 ? h('div', { className: 'dsh-am-empty' }, t('noData'))
          : tools.map((tool) => h('div', { className: 'dsh-am-row', key: `${tool.kind}:${tool.name}` },
            h('div', { className: 'dsh-am-row-main' },
              h('div', { className: 'dsh-am-row-title' }, tool.name),
              h('div', { className: 'dsh-am-row-sub' }, `${tool.kind === 'ptc' ? t('ptc') : t('direct')} · ${t('errors')} ${fmt.int(tool.errors)}/${fmt.int(tool.calls)} · ${t('avgTime')} ${tool.timed ? fmtAgoDuration(tool.avgDurationMs) : '—'}`)),
            h('div', { className: 'dsh-am-row-right' }, h('b', null, fmt.int(tool.calls)), t('calls')))))
    }

    function fmtAgoDuration(ms) {
      const v = Math.max(0, toNumber(ms))
      if (v < 1000) return `${Math.round(v)} ms`
      if (v < 60_000) return `${(v / 1000).toFixed(v < 10_000 ? 2 : 1)} s`
      return `${Math.floor(v / 60_000)}m ${Math.round((v % 60_000) / 1000)}s`
    }

    function RecentCard({ snap, t, fmt }) {
      const events = (snap.events || []).slice(0, 8)
      return h('div', { className: 'dsh-am-card' },
        h(SectionHead, { title: t('recent'), meta: snap.eventsTotal ? fmt.int(snap.eventsTotal) : null }),
        events.length === 0 ? h('div', { className: 'dsh-am-empty' }, t('noData'))
          : events.map((event) => h('div', { className: 'dsh-am-row', key: event.id },
            h('div', { className: 'dsh-am-row-main' },
              h('div', { className: 'dsh-am-row-title', title: event.summary }, `${event.isError ? '● ' : ''}${event.summary || event.type}`),
              h('div', { className: 'dsh-am-row-sub' }, `${fmt.time(event.time)} · ${event.type}${event.sessionTitle ? ` · ${event.sessionTitle}` : ''}`)),
            h('div', { className: 'dsh-am-row-right' }, event.hasUsage ? fmt.compact(event.totalTokens) : ''))))
    }

    function MonitorPanel({ t, locale }) {
      const localeCode = useLocaleCode(locale)
      const fmt = makeFormatters(localeCode)
      const [range, setRange] = useState('all')
      const [tick, setTick] = useState(0)
      const [state, setState] = useState({ loading: true, snapshot: null, error: null })
      const [refreshing, setRefreshing] = useState(false)

      useEffect(() => {
        let alive = true
        let controller = null
        async function load() {
          controller?.abort()
          controller = new AbortController()
          const bounds = rangeBounds(range)
          const params = new URLSearchParams({
            from: String(bounds.from), to: String(bounds.to),
            offsetMinutes: String(-new Date().getTimezoneOffset()), eventLimit: '8',
          })
          try {
            const response = await fetch(`${SNAPSHOT_URL}?${params}`, {
              cache: 'no-store', credentials: 'same-origin', signal: controller.signal,
            })
            let data
            try { data = await response.json() } catch { data = null }
            if (!response.ok) throw new Error(data?.error || `HTTP ${response.status}`)
            if (alive) setState({ loading: false, snapshot: data, error: null })
          } catch (error) {
            if (error?.name === 'AbortError' || !alive) return
            setState((previous) => ({ loading: false, snapshot: previous.snapshot, error: String(error?.message || error) }))
          }
        }
        load()
        const timer = setInterval(() => { if (!document.hidden) load() }, 2000)
        return () => { alive = false; clearInterval(timer); controller?.abort() }
      }, [range, tick])

      async function refreshNow() {
        if (refreshing) return
        setRefreshing(true)
        try {
          const response = await fetch(REFRESH_URL, { method: 'POST', credentials: 'same-origin', cache: 'no-store' })
          let data = null
          try { data = await response.json() } catch { data = null }
          if (!response.ok || data?.ok === false) throw new Error(data?.error || `HTTP ${response.status}`)
          setTick((value) => value + 1)
        } catch (error) {
          setState((previous) => ({ ...previous, error: String(error?.message || error) }))
        } finally {
          setRefreshing(false)
        }
      }

      const snap = state.snapshot
      if (!snap && state.loading) {
        return h('div', { className: 'dsh-am-panel' },
          h('style', null, CSS),
          h(PanelHeader, { t, fmt, refreshing, onRefresh: refreshNow, error: state.error }),
          h('div', { className: 'dsh-am-card' },
            h('div', { className: 'dsh-am-row-title' }, h('span', { className: 'dsh-am-spinner' }), ` ${t('loading')}`),
            h('div', { className: 'dsh-am-small', style: { marginTop: '4px' } }, t('loadingHint'))))
      }
      if (!snap) {
        return h('div', { className: 'dsh-am-panel' },
          h('style', null, CSS),
          h(PanelHeader, { t, fmt, refreshing, onRefresh: refreshNow, error: state.error }),
          h('div', { className: 'dsh-am-error' },
            h('strong', null, t('loadError')),
            h('div', null, state.error || t('loadErrorHint')),
            h('div', { className: 'dsh-am-small', style: { marginTop: '5px' } }, t('loadErrorHint')),
            h('button', { className: 'dsh-am-refresh', type: 'button', style: { marginTop: '7px' }, onClick: () => setTick((v) => v + 1) }, t('retry'))))
      }

      const ranges = ['all', 'today', '24h', '7d', '1h']
      return h('div', { className: 'dsh-am-panel' },
        h('style', null, CSS),
        h(PanelHeader, { t, fmt, refreshing, onRefresh: refreshNow, error: state.error }),
        state.error ? h('div', { className: 'dsh-am-warn' }, `${t('stale')} ${state.error}`) : null,
        h('div', { className: 'dsh-am-segment', role: 'tablist' },
          ranges.map((key) => h('button', {
            key, type: 'button', role: 'tab', 'data-active': range === key ? 'true' : 'false',
            'aria-selected': range === key,
            onClick: () => { if (key !== range) { setState((prev) => ({ loading: true, snapshot: null, error: null })); setRange(key) } },
          }, rangeName(key, t)))),
        h(CostCard, { snap, range, t, fmt }),
        h(TokensCard, { snap, t, fmt }),
        h(BalanceCard, { snap, t, fmt }),
        h(OperationsCard, { snap, t, fmt }),
        h(AlertList, { alerts: snap.alerts, t, limit: 2 }),
        h(ModelsCard, { snap, t, fmt }),
        h(SessionsCard, { snap, t, fmt }),
        h(ToolsCard, { snap, t, fmt }),
        h(RecentCard, { snap, t, fmt }),
        h('div', { className: 'dsh-am-footer' },
          h('p', null, snap.health?.collector?.lastError
            ? t('footerHealthBad', { error: snap.health.collector.lastError })
            : t('footerHealth', {
              events: fmt.int(snap.health?.indexedEvents),
              parseErrors: fmt.int(snap.health?.collector?.parseErrorsTotal),
              errors: fmt.int(snap.health?.collector?.errors?.length),
            })),
          h('p', null, t('footerSource'))))
    }

    class MonitorErrorBoundary extends React.Component {
      constructor(props) { super(props); this.state = { error: null } }
      static getDerivedStateFromError(error) { return { error: String(error && (error.stack || error.message) || error) } }
      render() {
        if (this.state.error) {
          return h('pre', {
            style: { padding: '16px', whiteSpace: 'pre-wrap', color: 'var(--dsw-alias-state-error-primary)', fontSize: '11px' },
          }, this.state.error)
        }
        return this.props.children
      }
    }

    const startupTabState = { allowedPromise: null, opened: false, cleanedSessions: new Set() }
    function OpenMonitorOnMount(props) {
      const sessionKey = props.sessionId ? String(props.sessionId) : 'active'
      useEffect(() => {
        let disposed = false
        let attempts = 0
        let timer = null
        function tryOpen() {
          if (disposed || startupTabState.opened) return
          try {
            props.openTab(TAB_KIND)
            startupTabState.opened = true
          } catch {
            attempts += 1
            if (attempts < 20) timer = setTimeout(tryOpen, 500)
          }
        }
        if (!startupTabState.allowedPromise) {
          startupTabState.allowedPromise = fetch(TAB_PREFERENCES_URL, { credentials: 'same-origin', cache: 'no-store' })
            .then(response => response.json().then(payload => response.ok && payload && payload.ok === true && payload.preferences && payload.preferences[PLUGIN_NAME] !== false))
            .catch(() => false)
        }
        startupTabState.allowedPromise.then(allowed => {
          if (disposed) return
          if (allowed) {
            timer = setTimeout(tryOpen, 1100)
          } else if (!startupTabState.cleanedSessions.has(sessionKey)) {
            startupTabState.cleanedSessions.add(sessionKey)
            timer = setTimeout(() => { if (!disposed) props.closeOwnTabs(sessionKey) }, 60)
          }
        })
        return () => { disposed = true; if (timer !== null) clearTimeout(timer) }
      }, [sessionKey])
      return null
    }

    function GuideIcon() {
      return h('svg', { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 3, y: 12, width: 4, height: 8, rx: 1.5, fill: 'currentColor', opacity: .55 }),
        h('rect', { x: 9.5, y: 7, width: 4, height: 13, rx: 1.5, fill: 'currentColor', opacity: .8 }),
        h('rect', { x: 16, y: 3, width: 4, height: 17, rx: 1.5, fill: 'currentColor' }),
        h('path', { d: 'M3 5.5h7M3 5.5l2-2M3 5.5l2 2', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', opacity: .8 }))
    }

    return {
      inject: ['slots', 'locale', 'sidebarRight', 'sidebarRightTabs'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, 'zh', DICTS.zh))
        ctx.effect(() => ctx.locale.register(NS, 'en', DICTS.en))
        const t = ctx.locale.bind(NS)

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TAB_ID,
          kind: TAB_KIND,
          title: () => t('tabTitle'),
          guide: [{
            id: 'account-usage',
            order: 22,
            title: () => t('tabTitle'),
            description: () => t('guideDescription'),
            icon: GuideIcon,
          }],
        }))

        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
        }, () => h(MonitorErrorBoundary, null, h(MonitorPanel, { t, locale: ctx.locale })))))

        // Invisible opener; only opens the tab when explicitly enabled in the hub.
        ctx.effect(() => ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'dsh-account-monitor-opener',
          order: 12,
          label: () => t('tabTitle'),
        }, (props) => h(OpenMonitorOnMount, {
          ...props,
          openTab: (kind) => ctx.sidebarRight.openTab(kind),
          closeOwnTabs: (sessionId) => {
            try {
              if (typeof ctx.sidebarRight.tabsIn !== 'function' || typeof ctx.sidebarRight.closeIn !== 'function') return
              for (const tab of ctx.sidebarRight.tabsIn(sessionId)) {
                if (tab.kind === TAB_KIND) ctx.sidebarRight.closeIn(sessionId, tab.id)
              }
            } catch (error) {
              console.warn('Account monitor: startup tab cleanup failed', error)
            }
          },
        }))))
      },
    }
  },
})
