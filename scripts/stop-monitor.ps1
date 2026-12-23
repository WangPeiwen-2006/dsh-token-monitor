$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dataDir = Join-Path $root 'data'
$pidFile = Join-Path $dataDir 'monitor.pid'
if (-not (Test-Path -LiteralPath $pidFile)) {
  Write-Host 'monitor.pid not found. The monitor may not be running.'
  exit 0
}
$monitorPid = [int](Get-Content -LiteralPath $pidFile -Raw).Trim()
$process = Get-CimInstance Win32_Process -Filter "ProcessId = $monitorPid" -ErrorAction SilentlyContinue
if (-not $process) {
  Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
  Write-Host "PID $monitorPid is gone; removed stale PID file."
  exit 0
}
if ($process.CommandLine -notmatch 'cli\.mjs') {
  throw "PID $monitorPid does not look like DSH Account Monitor. Refusing to stop it."
}
Stop-Process -Id $monitorPid -Force
Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
Write-Host "Stopped DSH Account Monitor (PID $monitorPid). Session logs were not changed."
