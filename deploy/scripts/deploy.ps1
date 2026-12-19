# AniComGo full-stack deployment helper (Windows PowerShell 5.1+ / PowerShell 7+).
# Builds backend jar and frontend dist on the host, then runs Docker Compose inside WSL Ubuntu-24.04.
# Usage:
#   powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action up
#   powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action status
#   powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action verify
#   powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action down
#   powershell -ExecutionPolicy Bypass -File deploy\scripts\deploy.ps1 -Action reset   # drop volumes and restart fresh
param(
    [ValidateSet('up', 'down', 'reset', 'status', 'logs', 'verify')]
    [string]$Action = 'up',
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Continue'

$scriptDir = $PSScriptRoot
$deployDir = Split-Path -Parent $scriptDir
$repoRoot = Split-Path -Parent $deployDir
$frontendDir = Join-Path $repoRoot 'frontend'
$backendDir = Join-Path $repoRoot 'backend'
$wslDistro = if ($env:WSL_DISTRO) { $env:WSL_DISTRO } else { 'Ubuntu-24.04' }
$webUrl = 'http://127.0.0.1:8088'
$keepAlivePidFile = Join-Path $env:TEMP 'anicomgo_wsl_keepalive.pid'

$drive = $repoRoot.Substring(0, 1).ToLower()
$rest = $repoRoot.Substring(2).Replace('\', '/')
$wslRepo = "/mnt/$drive$rest"
$composeFile = 'deploy/docker-compose.yml'

function Invoke-WslBash {
    param([string]$Bash)
    $b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($Bash))
    & wsl.exe -d $wslDistro -u root -- bash -lc "echo $b64 | base64 -d | bash" 2>&1 | ForEach-Object { Write-Host $_ }
    return $LASTEXITCODE
}

function Invoke-Compose {
    param([string]$ComposeArgs)
    $code = Invoke-WslBash "cd '$wslRepo' && docker compose -f $composeFile $ComposeArgs"
    if ($code -ne 0) {
        throw "docker compose $ComposeArgs failed (exit code $code)"
    }
}

function Start-WslKeepAlive {
    $alive = $false
    if (Test-Path -LiteralPath $keepAlivePidFile) {
        $existingPid = (Get-Content -LiteralPath $keepAlivePidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
        if ($existingPid -match '^\d+$') {
            $proc = Get-Process -Id ([int]$existingPid) -ErrorAction SilentlyContinue
            if ($proc -and -not $proc.HasExited) { $alive = $true }
        }
    }
    if (-not $alive) {
        $proc = Start-Process -FilePath 'wsl.exe' -ArgumentList '-d', $wslDistro, '-u', 'root', '--', 'sleep', 'infinity' -PassThru -WindowStyle Hidden
        Set-Content -LiteralPath $keepAlivePidFile -Value $proc.Id -Encoding ASCII
        Start-Sleep -Seconds 2
    }
}

function Stop-WslKeepAlive {
    if (Test-Path -LiteralPath $keepAlivePidFile) {
        $existingPid = (Get-Content -LiteralPath $keepAlivePidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
        if ($existingPid -match '^\d+$') {
            $proc = Get-Process -Id ([int]$existingPid) -ErrorAction SilentlyContinue
            if ($proc -and -not $proc.HasExited) {
                & taskkill.exe /PID $proc.Id /T /F 2>$null | Out-Null
            }
        }
        Remove-Item -LiteralPath $keepAlivePidFile -Force -ErrorAction SilentlyContinue
    }
}

function Ensure-Docker {
    $code = Invoke-WslBash "systemctl start docker >/dev/null 2>&1 || true; for i in `$(seq 1 20); do docker info >/dev/null 2>&1 && exit 0; sleep 1; done; echo 'Docker daemon is not ready'; exit 1"
    if ($code -ne 0) { throw 'Docker Engine inside WSL is not ready. Run: wsl -d Ubuntu-24.04 -u root -- systemctl start docker' }
}

function Build-Artifacts {
    Write-Host '[deploy] building backend jar (mvn -DskipTests package)...'
    Push-Location $backendDir
    try {
        & mvn -s .mvn\local-settings.xml -DskipTests package 2>&1 | Select-Object -Last 8 | ForEach-Object { Write-Host $_ }
        if ($LASTEXITCODE -ne 0) { throw 'Backend Maven build failed' }
    } finally { Pop-Location }

    Write-Host '[deploy] building frontend dist (npm run build)...'
    $previousNodeEnv = $env:NODE_ENV
    $env:NODE_ENV = 'production'
    Push-Location $frontendDir
    try {
        & npm run build 2>&1 | Select-Object -Last 8 | ForEach-Object { Write-Host $_ }
        if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed' }
    } finally {
        Pop-Location
        $env:NODE_ENV = $previousNodeEnv
    }
}

function Wait-Healthy {
    Write-Host "[deploy] waiting for $webUrl/api/health ..."
    $ready = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Seconds 2
        try {
            $response = Invoke-WebRequest -Uri "$webUrl/api/health" -UseBasicParsing -TimeoutSec 3
            if ($response.StatusCode -eq 200) {
                $json = $response.Content | ConvertFrom-Json
                if ($json.code -eq 200 -and $json.data.status -eq 'UP') { $ready = $true; break }
            }
        } catch { }
    }
    if (-not $ready) {
        Invoke-Compose 'ps' | Out-Null
        throw "Stack did not become healthy at $webUrl. Check logs: deploy\scripts\deploy.ps1 -Action logs"
    }
    Write-Host "[deploy] stack is healthy: $webUrl"
}

function Start-Stack {
    param([switch]$RecreateVolumes, [switch]$ForceBuild)
    Ensure-Docker
    Start-WslKeepAlive
    if ($RecreateVolumes) {
        Invoke-Compose 'down -v --remove-orphans'
    }
    if (-not $SkipBuild -or $ForceBuild) {
        Build-Artifacts
    }
    $jar = Join-Path $backendDir 'target\anicomgo-backend-0.0.1-SNAPSHOT.jar'
    $dist = Join-Path $frontendDir 'dist\index.html'
    if (-not (Test-Path -LiteralPath $jar)) { throw "Missing backend jar: $jar (run without -SkipBuild)" }
    if (-not (Test-Path -LiteralPath $dist)) { throw "Missing frontend dist: $dist (run without -SkipBuild)" }
    Invoke-Compose 'up -d --build --remove-orphans'
    Wait-Healthy
    Invoke-Compose 'ps'
}

try {
    switch ($Action) {
        'up' {
            Start-Stack
            Write-Host "[deploy] open $webUrl  (admin: admin / Admin@123456, demo: demo / Demo@123456)"
            Write-Host '[deploy] run deployment acceptance: powershell -ExecutionPolicy Bypass -File deploy\scripts\verify.ps1'
        }
        'reset' {
            Start-Stack -RecreateVolumes -ForceBuild
            Write-Host '[deploy] volumes were recreated; database and uploads are back to seed state'
        }
        'down' {
            Ensure-Docker
            Invoke-Compose 'down --remove-orphans'
            Stop-WslKeepAlive
            Write-Host '[deploy] containers stopped (volumes kept; use -Action reset to drop data)'
        }
        'status' {
            Ensure-Docker
            Invoke-Compose 'ps'
            try {
                $health = Invoke-RestMethod -Uri "$webUrl/api/health" -TimeoutSec 5
                Write-Host ("[deploy] health: " + ($health.data | ConvertTo-Json -Compress))
            } catch {
                Write-Host "[deploy] health check failed: $($_.Exception.Message)"
            }
        }
        'logs' {
            Ensure-Docker
            Invoke-Compose 'logs --tail=120'
        }
        'verify' {
            $verifyScript = Join-Path $scriptDir 'verify.ps1'
            & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $verifyScript
            exit $LASTEXITCODE
        }
    }
} catch {
    Write-Error $_.Exception.Message
    exit 1
}
exit 0
