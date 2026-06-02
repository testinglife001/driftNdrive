param(
  [string]$PythonExe = "py -3.11",
  [string]$VenvDir = ".venv",
  [ValidateSet("local", "production")]
  [string]$EnvProfile = "local",
  [switch]$ForceVenv,
  [switch]$ForceEnv,
  [switch]$SkipPlaywright,
  [switch]$SkipSuperuser,
  [switch]$StartRedisDocker,
  [string]$RedisContainerName = "drift-redis",
  [int]$RedisHostPort = 6380,
  [switch]$StartServices,
  [string]$Host = "127.0.0.1",
  [int]$Port = 8000,
  [string]$WorkerPool = "solo"
)

$ErrorActionPreference = "Stop"

function Write-Step([string]$Message) {
  Write-Host "[bootstrap] $Message" -ForegroundColor Cyan
}

function Resolve-VenvPython([string]$Root, [string]$Dir) {
  return Join-Path $Root (Join-Path $Dir "Scripts\python.exe")
}

function Resolve-VenvPip([string]$Root, [string]$Dir) {
  return Join-Path $Root (Join-Path $Dir "Scripts\pip.exe")
}

function Copy-EnvTemplate([string]$Profile) {
  $template = if ($Profile -eq "production") { ".env.production.example" } else { ".env.local.example" }
  if (!(Test-Path $template)) {
    throw "Template not found: $template"
  }
  if (Test-Path ".env" -and -not $ForceEnv) {
    Write-Step ".env already exists; preserving current file"
    return
  }
  Write-Step "Creating .env from $template"
  Copy-Item -Force $template ".env"
}

function Ensure-Redis([string]$Name, [int]$HostPort) {
  if (-not $StartRedisDocker) { return }
  if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw "docker not found on PATH. Install Docker or omit -StartRedisDocker."
  }
  Write-Step "Ensuring Redis container '$Name' is running on host port $HostPort"
  $existing = docker ps -a --format "{{.Names}}" | Where-Object { $_ -eq $Name }
  if ($existing) {
    docker start $Name | Out-Null
  } else {
    docker run -d --name $Name -p "$HostPort`:6379" redis:7 | Out-Null
  }
}

function Start-BackendServices([string]$Py, [string]$Host, [int]$Port, [string]$Pool) {
  Write-Step "Starting Django on http://$Host`:$Port"
  $django = Start-Process -FilePath $Py -ArgumentList @("manage.py", "runserver", "$Host`:$Port", "--noreload") -PassThru -WindowStyle Hidden

  Write-Step "Starting Celery worker"
  $worker = Start-Process -FilePath $Py -ArgumentList @("-m", "celery", "-A", "config", "worker", "-l", "info", "-P", $Pool) -PassThru -WindowStyle Hidden

  Write-Step "Starting Celery beat"
  $beat = Start-Process -FilePath $Py -ArgumentList @("-m", "celery", "-A", "config", "beat", "-l", "info") -PassThru -WindowStyle Hidden

  Write-Host "Django PID: $($django.Id)" -ForegroundColor Green
  Write-Host "Worker PID: $($worker.Id)" -ForegroundColor Green
  Write-Host "Beat PID:   $($beat.Id)" -ForegroundColor Green
  Write-Host "Press Ctrl+C to stop all processes..." -ForegroundColor Cyan

  try {
    while ($true) { Start-Sleep -Seconds 2 }
  }
  finally {
    foreach ($p in @($django, $worker, $beat)) {
      if ($p -and (Get-Process -Id $p.Id -ErrorAction SilentlyContinue)) {
        Stop-Process -Id $p.Id -Force
      }
    }
    Write-Host "All processes stopped." -ForegroundColor Yellow
  }
}

Write-Step "Starting backend bootstrap in $PWD"

if (!(Test-Path "manage.py")) {
  throw "manage.py not found. Run this script from the backend directory."
}

if (Test-Path $VenvDir) {
  if ($ForceVenv) {
    Write-Step "Removing existing virtualenv because -ForceVenv was provided"
    Remove-Item -Recurse -Force $VenvDir
  }
} else {
  Write-Step "Virtualenv not found; it will be created"
}

if (!(Test-Path $VenvDir)) {
  Write-Step "Creating virtualenv: $VenvDir"
  Invoke-Expression "$PythonExe -m venv $VenvDir"
}

$Py = Resolve-VenvPython -Root $PWD.Path -Dir $VenvDir
$Pip = Resolve-VenvPip -Root $PWD.Path -Dir $VenvDir

if (!(Test-Path $Py)) {
  throw "Virtualenv python not found at $Py"
}

Write-Step "Upgrading pip/setuptools/wheel"
& $Py -m pip install --upgrade pip setuptools wheel

Write-Step "Installing requirements"
& $Pip install -r requirements.txt

Write-Step "Installing OCR helpers"
& $Pip install pytesseract opencv-python-headless

if (-not $SkipPlaywright) {
  Write-Step "Installing Playwright Chromium"
  & $Py -m playwright install chromium
} else {
  Write-Step "Skipping Playwright install"
}

Copy-EnvTemplate -Profile $EnvProfile

if (!(Test-Path "token.js") -and !(Test-Path "token.json")) {
  Write-Step "Creating placeholder token.js"
  @"
{
  "token": "placeholder",
  "refresh_token": "placeholder",
  "token_uri": "https://oauth2.googleapis.com/token",
  "client_id": "placeholder",
  "client_secret": "placeholder",
  "scopes": []
}
"@ | Set-Content -Path "token.js"
}

Ensure-Redis -Name $RedisContainerName -HostPort $RedisHostPort

Write-Step "Running makemigrations"
& $Py manage.py makemigrations

Write-Step "Running migrate"
& $Py manage.py migrate

if (-not $SkipSuperuser) {
  Write-Step "Creating superuser (interactive)"
  & $Py manage.py createsuperuser
} else {
  Write-Step "Skipping superuser creation"
}

Write-Step "Running system checks"
& $Py manage.py check
& $Py manage.py makemigrations --check --dry-run

Write-Step "Running publish readiness check"
& $Py manage.py check_publish_readiness

Write-Step "Running AI smoke test"
& $Py manage.py ai_smoke

Write-Step "Bootstrap completed successfully"
Write-Host "Environment is ready." -ForegroundColor Green

if ($StartServices) {
  Start-BackendServices -Py $Py -Host $Host -Port $Port -Pool $WorkerPool
} else {
  Write-Host "Use .\run-all.ps1 to start Django + Celery worker + beat." -ForegroundColor Yellow
}
