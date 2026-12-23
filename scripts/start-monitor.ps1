param(
  [switch]$Detach,
  [int]$Port = 0,
  [switch]$NoBalance,
  [string]$Config = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

function Resolve-Node {
  $bundled = Join-Path $env:USERPROFILE '.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
  if (Test-Path -LiteralPath $bundled) { return $bundled }
  $command = Get-Command node -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }
  throw 'Node.js 24+ not found. Start DSH once or add the bundled node.exe to PATH.'
}

$node = Resolve-Node
$cli = Join-Path $root 'src\cli.mjs'
$argsList = @($cli)
if (-not $Config -and (Test-Path -LiteralPath (Join-Path $root 'config.json'))) {
  $Config = Join-Path $root 'config.json'
}
if ($Config) { $argsList += @('--config', $Config) }
if ($Port -gt 0) { $argsList += @('--port', [string]$Port) }
if ($NoBalance) { $argsList += '--no-balance' }

$dataDir = Join-Path $root 'data'
New-Item -ItemType Directory -Path $dataDir -Force | Out-Null

if ($Detach) {
  $stdout = Join-Path $dataDir 'monitor.stdout.log'
  $stderr = Join-Path $dataDir 'monitor.stderr.log'
  $quotedArgs = $argsList | ForEach-Object { if ($_ -match '\s') { '"' + $_ + '"' } else { $_ } }
  $process = Start-Process -FilePath $node -ArgumentList $quotedArgs -WorkingDirectory $root `
    -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
  Write-Host "DSH Account Monitor started in background. PID=$($process.Id)"
  Write-Host "Log: $stdout"
  Write-Host "Open the URL printed in the log (default port 18765; config.json may override it)."
} else {
  & $node @argsList
  exit $LASTEXITCODE
}
