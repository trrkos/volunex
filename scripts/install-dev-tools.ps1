# Dobro dev tools (Windows). Logs on D: drive.
# winget installs Node/Python/k6 into Program Files (often on C:) - normal.
# Run as user; winget may need admin for some packages.

$ErrorActionPreference = 'Continue'
$LogDir = $null
$candidates = @(
  (Join-Path $env:TEMP 'Dobro-setup'),
  (Join-Path $PSScriptRoot '..\.dobro-setup')
)
if (Test-Path 'D:\') {
  $candidates = @('D:\Dev\Dobro-setup') + $candidates
}
foreach ($candidate in $candidates) {
  try {
    New-Item -ItemType Directory -Force -Path $candidate -ErrorAction Stop | Out-Null
    $LogDir = $candidate
    break
  } catch { continue }
}
if (-not $LogDir) {
  $LogDir = Join-Path $env:TEMP 'Dobro-setup'
  New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
}
Write-Host "Log directory: $LogDir" -ForegroundColor DarkGray

Write-Host "=== Dobro: environment ($LogDir) ===" -ForegroundColor Cyan

# 1) Node.js LTS
if (Get-Command winget -ErrorAction SilentlyContinue) {
  Write-Host "`n[1/4] Node.js..."
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "Installing Node.js LTS via winget..."
    winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
  } else {
    node -v
  }
} else {
  Write-Host "winget missing. Install Node 20+ from https://nodejs.org/" -ForegroundColor Yellow
}

# 2) Python 3.11
if (Get-Command winget -ErrorAction SilentlyContinue) {
  Write-Host "`n[2/4] Python 3.11..."
  if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    winget install --id Python.Python.3.11 -e --accept-source-agreements --accept-package-agreements
  } else {
    python --version
  }
}

# 3) k6
if (Get-Command winget -ErrorAction SilentlyContinue) {
  Write-Host "`n[3/4] k6..."
  if (-not (Get-Command k6 -ErrorAction SilentlyContinue)) {
    winget install --id GrafanaLabs.k6 -e --accept-source-agreements --accept-package-agreements
  } else {
    k6 version
  }
}

# 4) SSL_CERT_FILE via certifi (fixes broken PostgreSQL CA env)
Write-Host "`n[4/4] SSL_CERT_FILE (user)..."
try {
  $certPath = & python -c "import certifi; print(certifi.where())" 2>$null
  if ($certPath -and (Test-Path $certPath)) {
    [Environment]::SetEnvironmentVariable('SSL_CERT_FILE', $certPath, 'User')
    [Environment]::SetEnvironmentVariable('REQUESTS_CA_BUNDLE', $certPath, 'User')
    Write-Host "SSL_CERT_FILE = $certPath" -ForegroundColor Green
    Write-Host "Restart terminal to apply env vars."
  }
} catch {
  Write-Host "Python/certifi not ready - run again after: pip install certifi" -ForegroundColor Yellow
}

Write-Host "`nNext: npm install in repo root, backend, ml-service venv" -ForegroundColor Cyan
Write-Host "Log: $LogDir"
Set-Content -Path (Join-Path $LogDir 'last-run.txt') -Value ("OK " + (Get-Date).ToString('s'))
