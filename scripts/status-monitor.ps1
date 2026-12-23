$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$runtimeFile = Join-Path $root 'data\runtime.json'
if (-not (Test-Path -LiteralPath $runtimeFile)) {
  Write-Host 'Not started: data/runtime.json is missing.'
  exit 0
}
$runtime = Get-Content -LiteralPath $runtimeFile -Encoding UTF8 -Raw | ConvertFrom-Json
$health = Invoke-RestMethod -Uri ($runtime.url.TrimEnd('/') + '/api/health') -TimeoutSec 10
$snap = Invoke-RestMethod -Uri ($runtime.url.TrimEnd('/') + '/api/snapshot') -TimeoutSec 30
Write-Host "Dashboard: $($runtime.url)"
Write-Host "PID: $($runtime.pid)"
if ($health.collector.lastScanEnd) {
  $scanTime = [DateTimeOffset]::FromUnixTimeMilliseconds([int64]$health.collector.lastScanEnd).ToLocalTime().ToString('yyyy-MM-dd HH:mm:ss')
} else {
  $scanTime = 'not yet'
}
Write-Host "Healthy: $($health.ok) | last scan: $scanTime"
Write-Host "Indexed events (database): $($snap.health.indexedEvents) | new events this run: $($health.collector.eventsInsertedTotal)"
Write-Host "Parse errors: $($health.collector.parseErrorsTotal) | collector errors: $($health.collector.errors.Count)"
Write-Host "Balance API ok: $($health.balance.lastAttemptOk) | credential: $($health.balance.credentialSource)"
