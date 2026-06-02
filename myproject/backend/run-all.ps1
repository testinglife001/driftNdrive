param(
  [string]$VenvDir = ".venv",
  [string]$Host = "127.0.0.1",
  [int]$Port = 8000,
  [string]$WorkerPool = "solo",
  [switch]$StartRedisDocker,
  [string]$RedisContainerName = "drift-redis",
  [int]$RedisHostPort = 6380
)

$ErrorActionPreference = "Stop"

function Write-Step([string]$Message) {
  Write-Host "[run-all] $Message" -ForegroundColor Yellow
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

if (!(Test-Path "manage.py")) {
  throw "manage.py not found. Run this script from the backend directory."
}

$Py = Join-Path $VenvDir "Scripts\python.exe"
if (!(Test-Path $Py)) {
  throw "Virtualenv python not found at $Py. Run .\bootstrap.ps1 first."
}

Ensure-Redis -Name $RedisContainerName -HostPort $RedisHostPort

Write-Step "Starting Django on http://$Host`:$Port"
$django = Start-Process -FilePath $Py -ArgumentList @("manage.py", "runserver", "$Host`:$Port", "--noreload") -PassThru -WindowStyle Hidden

Write-Step "Starting Celery worker"
$worker = Start-Process -FilePath $Py -ArgumentList @("-m", "celery", "-A", "config", "worker", "-l", "info", "-P", $WorkerPool) -PassThru -WindowStyle Hidden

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
