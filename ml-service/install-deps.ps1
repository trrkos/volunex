# Python deps: long timeouts (slow/unstable link to PyPI).
# Run: cd ml-service ; .\install-deps.ps1

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here

$pip = Join-Path $here 'venv\Scripts\pip.exe'
if (-not (Test-Path $pip)) {
  Write-Host 'Creating venv...'
  py -3.11 -m venv venv 2>$null
  if (-not (Test-Path $pip)) { python -m venv venv }
  $pip = Join-Path $here 'venv\Scripts\pip.exe'
}

Remove-Item Env:SSL_CERT_FILE -ErrorAction SilentlyContinue
Remove-Item Env:REQUESTS_CA_BUNDLE -ErrorAction SilentlyContinue

$base = @(
  'install',
  '--default-timeout', '300',
  '--retries', '15',
  '--trusted-host', 'pypi.org',
  '--trusted-host', 'pypi.python.org',
  '--trusted-host', 'files.pythonhosted.org'
)

Write-Host 'pip: PyPI index, timeout 300s, 15 retries' -ForegroundColor Cyan
& $pip @base '-r' 'requirements.txt'
if ($LASTEXITCODE -eq 0) { exit 0 }

Write-Host "`nRetry with Tsinghua mirror (if PyPI.org is blocked or very slow)..." -ForegroundColor Yellow
& $pip @base '-i' 'https://pypi.tuna.tsinghua.edu.cn/simple' '-r' 'requirements.txt'
exit $LASTEXITCODE
