# Data provenance and accuracy

DSH Token Monitor is designed to make its numbers inspectable. This page explains where each number comes from, what it includes, and what it cannot represent.

## 1. Three different totals

| Source | What it covers | What it is useful for |
| --- | --- | --- |
| **DSH Token Monitor — “Tokens in local logs”** | Every persisted usage record the collector can read in the configured local DSH sessions directory: assistant messages **and** context-compaction summaries | Understanding what this DSH installation has spent in tokens on the sessions still on disk |
| **DSH built-in token meter** | Its persisted `tokenUsage` projection, which counts assistant-message usage only | Checking the assistant portion of local usage against DSH itself |
| **DeepSeek platform account usage** | Provider-side account-wide usage and billing | The authoritative record for money owed or credits consumed across all clients |

These scopes are not interchangeable. A local dashboard cannot query an account-wide ledger; the official balance endpoint reports the wallet balance, not historical account usage.

## 2. Token buckets

For each usage record:

```text
bucket total   = uncached input + cache-read input + cache-write input + output
assistant      = sum of the four buckets over assistant messages
compaction     = sum of the four buckets over context-compaction summaries
local log total = assistant + compaction
```

Bucket names follow DSH's token projection: `uncachedInputTokens`, `cacheReadTokens`, `cacheWriteTokens`, `outputTokens` (mapped from provider usage fields such as prompt/completion and cache hit/miss counts). Each persisted usage record is ingested once and tracked by a stable event key so repeated scans do not add duplicates. Records without usage data are not guessed or estimated.

The dashboard labels:

- the hero KPI **“本机日志累计 tokens / Tokens in local logs”**;
- the assistant versus compaction split beneath it;
- the explanatory text under the token-mix card and in the page footer.

## 3. Why DSH Token Monitor can differ from DSH's own number

DSH's built-in token projection aggregates assistant-message usage. DSH Token Monitor adds usage persisted for `compaction/summary` events, because that is a real model call with recorded token counts.

During development we reconciled the numbers against the installed DSH runtime on a live local profile:

- DSH `0.3.0-rc.5` projected approximately **1.240 billion** assistant tokens at the time of sampling.
- DSH Token Monitor's assistant portion matched that projection up to ordinary live-write timing.
- DSH Token Monitor's total was larger by the persisted compaction usage (about **2.36 million** at that sample).
- No assistant or compaction usage records were missing from the monitor's ingest at that check. A previous apparent difference was caused by comparing the monitor's “all history” total with a much smaller, differently scoped total during a live session.

The exact values change continuously while a session is active, so treat these as an explanation of the reconciliation, not fixed statistics. You can repeat the comparison with the installed DSH token-usage projection and the monitor's local API.

## 4. Why a provider account page can show even more

If the DeepSeek platform shows a larger cumulative total than this dashboard, plausible reasons include:

- other sessions, profiles, machines or clients using the same account;
- sessions deleted from local disk or created before the currently retained logs;
- provider-side usage that has no matching local DSH session record;
- a different time window or whether today's ongoing requests are included.

These are explanations, not accusations of an error in either number. DSH Token Monitor intentionally says **local logs** and does not present its total as an account-wide audit. To reconcile with the provider page, use the provider's per-request or per-day usage ledger if available and compare the same time window and scope.

## 5. Cost estimate

The cost figure is derived locally from the configured price table and the token buckets:

```text
estimated cost = sum over models and buckets of
                 (tokens / 1,000,000) × configured rate for that bucket
```

The default table is a configurable estimate based on DeepSeek's published peak/off-peak pricing. Peak discount windows are evaluated in the configured timezone; holidays and effective dates are configuration, not guarantees. Cache-write price is zero when the configured model has no separate cache-write rate. Models missing from the table are surfaced as unpriced rather than silently assigned a price.

The estimate is not an invoice. Discounts, grants, promotions, rounded billing units, retries, provider price changes or billing corrections can make the official charge different. The dashboard labels it “estimated / not an official bill” and exposes the rate breakdown.

## 6. Balance is separate and optional

When enabled, the balance poller reads the API key configured for DSH (the configured environment variable or DSH's local credentials file), and calls the official balance endpoint directly from the local Node process. The key never enters browser responses or exported usage data. The card shows:

- `total_balance`, `granted_balance`, `topped_up_balance` and availability as returned;
- the credential source label, success time, latency and polling interval;
- a rolling balance history in the local SQLite database.

Disable it with `--no-balance` or `disableBalance: true` for fully offline operation. A failed balance request never fabricates a number; it surfaces a stale/error state.

### Shared keys and delegated API access

Usage accounting and balance lookup have different scopes when the API key is shared or borrowed:

- Token counts come from **your local DSH session logs**. They do not depend on who owns or pays for the key, as long as the configured DSH installation records compatible `usage` fields.
- The balance endpoint reports the **wallet attached to that key**. On a shared or team key it can include other people's top-ups and consumption, or change as they use the key. It is not a personal bill or an allocation of costs.
- A third-party relay or custom gateway may not implement DeepSeek's `/user/balance`, or may assign a different meaning to it. Local usage can still work if the gateway's responses lead DSH to persist compatible usage; otherwise fields may be missing. Missing usage is never guessed.
- Usage from other clients, machines or people using the same key cannot be read from this machine's DSH logs. Use the provider's account ledger for account-wide questions, or disable balance polling with `--no-balance` / `disableBalance: true` if the shared key should not be read by the optional poller.

## 7. Local storage, privacy and exports

- Session logs are only read. The collector stores an incremental local index in the configured data directory (default `./data/monitor.db`), not copies of whole conversations.
- Event previews are truncated for display (`previewChars`, default 280) and the browser receives summaries needed by the UI.
- The API is unauthenticated and binds to `127.0.0.1` for local use. Do not expose it to a LAN or the public internet. The DSH plugin bridge is authenticated by DSH.
- CSV/JSON exports contain what the dashboard shows. Treat them as private: they can include session titles, working directories, prompts snippets and balance history.
- The repository does not include a real monitor database, credentials, logs or real-data screenshots.

## 8. Reproducing the screenshots safely

The screenshots in this README come from `npm run demo` or `node scripts/demo.mjs --no-open`. The demo is a separate in-memory dataset with four fictional sessions and a fixed synthetic wallet. It serves the real dashboard assets, does not read DSH logs or credentials, and makes no outbound requests.

```bash
node scripts/demo.mjs --port 18766 --no-open
# open http://127.0.0.1:18766/?range=all&lang=zh&theme=light
```

For your own screenshots, prefer the demo; otherwise review the image for private session titles, paths, wallet balance and prompts before sharing it.

## 9. Verification checklist for a discrepancy report

1. State OS, DSH version and DSH Token Monitor version.
2. Use the same range on both dashboards (for example all history) and refresh both.
3. In DSH Token Monitor, note assistant, compaction and total separately.
4. Compare DSH Token Monitor's assistant portion with DSH's local projection.
5. Compare the local total with the provider page only after acknowledging the scope differences in section 4.
6. Share counts with redacted screenshots or synthetic data; never share API keys, databases or raw session logs publicly.
