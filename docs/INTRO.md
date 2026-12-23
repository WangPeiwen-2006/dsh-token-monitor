# What is DSH Token Monitor? A plain-language introduction

> **In one sentence:** DSH Token Monitor is a local, read-only usage dashboard for **DeepSeek Harness (DSH)**. It turns token usage, tool activity and estimated costs that DSH already records in local session logs into one clear Chinese/English dashboard.
>
> **It does not alter your API, proxy requests or call any model.**

**Useful search terms:** DeepSeek Harness plugin, DSH usage monitor, DeepSeek token usage dashboard, API balance viewer, cache hit rate, context compaction, tool call analytics, token cost estimator, shared API key, local-first observability.

[中文介绍](INTRO.zh-CN.md) · [Back to English README](../README.md) · [Data provenance and accuracy](DATA-PROVENANCE.md)

## 1. What problem does it solve?

When you use DeepSeek Harness for coding, agent workflows or tool calls, you may want to know:

- How many tokens did I use? How much was cache read, uncached input and model output?
- Which session, model or time window accounts for the most usage?
- Are tools failing, taking too long or being left pending?
- Why does the provider balance not match a local estimate? What might this have cost?
- If someone shared an API key with me, what is left on the key and how much did *my own* work use?

DSH writes usage into local session logs, but reading raw event streams is not convenient. DSH Token Monitor incrementally indexes those records and presents KPIs, charts, session/tool/model breakdowns, alerts and a searchable event view.

There are two front ends over the same engine:

1. a **DSH right-sidebar plugin**;
2. a **standalone dashboard**. `npm run demo` previews it with fully fictional data and reads neither real logs nor credentials.

## 2. How does it count tokens?

Think of it as a reporting layer over an existing ledger, not a meter sitting inside API traffic:

1. **Model responses come with usage metadata.** The serving API reports input/output tokens and cache read/write counts. DSH Token Monitor does not guess token counts from text length.
2. **DSH persists that metadata in local session events.** The collector reads existing `session.v4.jsonl.zstd` logs under `%USERPROFILE%\.dsh\sessions` (or `sessions` beneath `DSH_HOME`) and incrementally scans about once per second by default.
3. **Usage is normalized into four buckets.** It reads assistant messages (`assistant/message`) and context-compaction summaries (`compaction/summary`):

   ```text
   record tokens       = uncached input + cache reads + cache writes + output
   local-log token total = assistant usage + compaction usage
   ```

   Stable event keys make rescans idempotent. Records without usage are shown as missing, not guessed from price, text length or history.
4. **Cost is a local estimate.** Configurable per-model rates, peak/off-peak windows and holidays are applied to each bucket using the event time. The default table follows published DeepSeek prices, but it is **not an invoice** and may differ from discounts, grants, rounding or a third-party relay's rates.
5. **Balance is separate and optional.** When enabled, the local Node process uses DSH's configured credential to read `${balanceUrl}` (default `https://api.deepseek.com/user/balance`) and displays what the endpoint returns. It never derives balance from local tokens and never sends the key to the browser, logs or exports. `--no-balance` or `disableBalance: true` turns the feature off.

See [DATA-PROVENANCE.md](DATA-PROVENANCE.md) for formulas, the live reconciliation method and troubleshooting.

## 3. Can I use it with an API key someone shared with me?

**Yes for local usage in DSH, but keep usage and balance separate.**

If you configure someone else's key in your own DSH and run sessions:

- **Local token accounting still works.** It counts *your DSH session logs on this machine*, regardless of who pays for the key. Assistant usage, compaction, cache reads and tool activity are visible when your DSH persists them.
- **Balance is the wallet attached to that key.** With a shared team key or someone else's topped-up key, that balance can include other people's spending or change when they use it. It is **not your personal bill**.
- **A third-party relay or custom gateway may not implement DeepSeek's `/user/balance`.** Its balance may fail, return something else, or not exist. Local token statistics can still work if the relay puts compatible usage fields into your DSH logs, but support is not guaranteed.
- **A shared key cannot be split per person here.** The plugin knows what this local DSH installation used. It does not know what other people, computers or clients did with the same key, and cannot enforce quotas or divide bills.
- **Do not want the plugin to read a shared key for balance?** Use `--no-balance` / `disableBalance: true`; local log analytics still work.

So the right question is **“What did I use in DSH on this machine, and where did it go?”** — not **“What did everyone using this shared key spend, and who owes what?”**

## 4. Where else can it be used?

| Scenario | Fit | Notes |
| --- | --- | --- |
| Local DeepSeek Harness Desktop usage and tool analytics | Yes | Primary, verified use case |
| Shared, team or gifted API key configured in DSH | Yes, with limits | Local DSH usage only; balance may be shared; cost is an estimate |
| A safe project preview | Yes | `npm run demo` uses four fictional sessions, no real logs/credentials, no network |
| Another DSH profile or `DSH_HOME` | With explicit configuration | Point `--sessions-dir` / `sessionsDir` at that profile's DSH log directory; one configured directory per instance |
| macOS, Linux or another DSH release | Unverified | The Node server should be portable, but testing so far covers Windows DSH Desktop `0.3.0-rc.4` and `0.3.0-rc.5` |
| Other clients using the same key (Cursor, Cherry Studio, web/mobile chat, etc.) | No | It reads DSH logs only; it is not a provider ledger or traffic proxy |
| Fleet-wide / multi-user / multi-key billing | No | No user accounts, team rollups or server-side aggregation; each instance covers one local directory |
| Official charges, invoices, exact financial audit | No | Balance comes from the endpoint; tokens/costs are local observation and estimates, not a provider bill |
| Intercepting, changing or forwarding model calls, or managing keys | No | It is not a proxy, firewall or secret manager; DSH still sends model requests directly |
| LAN/public web access for a team | No | Standalone API has no login and binds loopback (`127.0.0.1`); do not port-forward or reverse-proxy it |

**Bottom line:** this is currently a **DSH-specific plugin**. Other tools that also support DeepSeek models are not automatically covered.

## 5. Why might my dashboard differ from official usage?

- **Different scope.** The dashboard sees retained DSH logs on this machine. A provider account page can include other clients, machines, members, deleted sessions or older history.
- **Compaction accounting.** DSH's built-in meter counts assistant usage only; DSH Token Monitor also includes persisted compaction usage because compaction is another model call. The local totals can differ by that amount.
- **Balance is not usage.** One is the wallet's current state; the other is a local historical total.
- **Cost is an estimate.** Published rates, peak/off-peak windows, holidays, discounts, grants, billing rounding, retries and relay pricing may differ.
- **Missing usage stays missing.** If a gateway does not record cache or usage fields, buckets can be zero or absent; nothing is invented.

## 6. Privacy, safety and boundaries

- Session logs are **read-only**; the SQLite index lives locally under `data/` and never rewrites source sessions.
- No model is called to produce analytics and nothing is injected into your conversations. Except for the optional balance request, no outbound network access is needed.
- The key never enters API responses, HTML, logs or CSV/JSON exports; the optional balance poller does need local access to the credential DSH configured.
- The browser receives display summaries and truncated previews. Exports can still contain session titles, paths, prompt snippets and balance history — treat them as private. Do not post real databases or unreviewed screenshots.
- Repository screenshots use synthetic demo data only.

## 7. Try it safely

Node.js 24+ is required for the standalone server/demo. From the repository root:

```bash
npm run demo
```

This starts a local dashboard with fictional sessions, balances and costs. If it is useful, follow the [English README](../README.md) to install the DSH sidebar plugin.

If you find the project useful, share it with other DSH users, open an issue or leave a Star on [GitHub](https://github.com/WangPeiwen-2006/dsh-token-monitor).
