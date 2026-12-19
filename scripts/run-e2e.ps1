# Run the Playwright E2E suite against a throwaway MySQL database and local Vite dev server.
# Prerequisites: MySQL 8.0 root/123456 (override via MYSQL_PWD / MYSQL_CLIENT), WSL Ubuntu-24.04 with Valkey, Edge.
param(
    [switch]$SkipBackendBuild,
    [switch]$KeepDatabase
)

$ErrorActionPreference = 'Continue'

$repoRoot = Split-Path -Parent $PSScriptRoot
$frontendDir = Join-Path $repoRoot 'frontend'
$backendDir = Join-Path $repoRoot 'backend'
$databaseDir = Join-Path $repoRoot 'database'
$jarPath = Join-Path $backendDir 'target\anicomgo-backend-0.0.1-SNAPSHOT.jar'
$mysql = if ($env:MYSQL_CLIENT) { $env:MYSQL_CLIENT } else { 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe' }
$dbPassword = if ($env:MYSQL_PWD) { $env:MYSQL_PWD } else { '123456' }
$dbName = if ($env:E2E_DB_NAME) { $env:E2E_DB_NAME } else { 'anicomgo_e2e_test' }
$baseUrl = 'http://127.0.0.1:5173'
$apiUrl = 'http://127.0.0.1:8080'

if (-not (Test-Path -LiteralPath $mysql)) {
    throw "MySQL client not found: $mysql (set MYSQL_CLIENT)"
}

$busyPorts = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -in 8080, 5173 }
if ($busyPorts) {
    throw 'Ports 8080/5173 are already in use. Stop existing backend/Vite processes first.'
}

$tempRoot = Join-Path $env:TEMP ('anicomgo_e2e_' + [guid]::NewGuid().ToString('N'))
$uploadDir = Join-Path $tempRoot 'uploads'
New-Item -ItemType Directory -Path $uploadDir -Force | Out-Null
$backendOut = Join-Path $tempRoot 'backend.out.log'
$backendErr = Join-Path $tempRoot 'backend.err.log'
$viteOut = Join-Path $tempRoot 'vite.out.log'
$viteErr = Join-Path $tempRoot 'vite.err.log'

$wslKeep = $null
$backendProcess = $null
$frontendProcess = $null
$exitCode = 1

try {
    # 1. Fresh E2E database from database/schema.sql + database/seed.sql
    $env:MYSQL_PWD = $dbPassword
    & $mysql -uroot -e "DROP DATABASE IF EXISTS $dbName; CREATE DATABASE $dbName DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
    if ($LASTEXITCODE -ne 0) { throw 'Failed to create E2E database' }
    $schemaPath = (Join-Path $databaseDir 'schema.sql') -replace '\\', '/'
    $seedPath = (Join-Path $databaseDir 'seed.sql') -replace '\\', '/'
    & $mysql -uroot --default-character-set=utf8mb4 -D $dbName -e "SOURCE $schemaPath"
    if ($LASTEXITCODE -ne 0) { throw 'Failed to apply database/schema.sql' }
    & $mysql -uroot --default-character-set=utf8mb4 -D $dbName -e "SOURCE $seedPath"
    if ($LASTEXITCODE -ne 0) { throw 'Failed to apply database/seed.sql' }
    $seedSummary = & $mysql -uroot -N -D $dbName -e "SELECT CONCAT('users=', (SELECT COUNT(*) FROM users), ', animes=', (SELECT COUNT(*) FROM animes));"
    Write-Host "[e2e] database ready: $dbName ($seedSummary)"

    # 2. Keep WSL alive and make sure Valkey is reachable.
    $wslKeep = Start-Process -FilePath 'wsl.exe' -ArgumentList '-d', 'Ubuntu-24.04', '-u', 'root', '--', 'sleep', 'infinity' -PassThru -WindowStyle Hidden
    Start-Sleep -Seconds 2
    $ping = & wsl.exe -d Ubuntu-24.04 -u root -- bash -lc "systemctl start valkey-server >/dev/null 2>&1 || true; valkey-cli ping" 2>$null
    if (($ping -join '') -notmatch 'PONG') {
        throw 'Valkey is not available in WSL Ubuntu-24.04 (wsl -d Ubuntu-24.04 -u root -- systemctl start valkey-server)'
    }
    Write-Host '[e2e] Valkey PONG'

    # 3. Build backend jar if needed.
    if (-not $SkipBackendBuild -or -not (Test-Path -LiteralPath $jarPath)) {
        Write-Host '[e2e] building backend jar (skip tests)...'
        Push-Location $backendDir
        try {
            & mvn -s .mvn\local-settings.xml -DskipTests package 2>&1 | Select-Object -Last 12
            if ($LASTEXITCODE -ne 0) { throw 'Backend build failed' }
        } finally {
            Pop-Location
        }
    }
    if (-not (Test-Path -LiteralPath $jarPath)) {
        throw "Backend jar not found: $jarPath"
    }

    # 4. Start backend against the E2E database.
    $env:DB_URL = "jdbc:mysql://localhost:3306/${dbName}?useUnicode=true&characterEncoding=utf-8&serverTimezone=Asia/Shanghai"
    if (-not $env:DB_USERNAME) { $env:DB_USERNAME = 'root' }
    $env:DB_PASSWORD = $dbPassword
    $env:UPLOAD_SAVE_PATH = $uploadDir
    $env:UPLOAD_BASE_URL = '/uploads/'
    $backendProcess = Start-Process -FilePath 'java' -ArgumentList '-jar', $jarPath -WorkingDirectory $backendDir -PassThru -WindowStyle Hidden -RedirectStandardOutput $backendOut -RedirectStandardError $backendErr
    $backendReady = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Milliseconds 600
        try {
            $health = Invoke-WebRequest -Uri "$apiUrl/health" -UseBasicParsing -TimeoutSec 2
            if ($health.StatusCode -eq 200) {
                $healthBody = $health.Content | ConvertFrom-Json
                if ($healthBody.data.status -eq 'UP') { $backendReady = $true; break }
            }
        } catch { }
        if ($backendProcess.HasExited) { break }
    }
    if (-not $backendReady) {
        $logTail = if (Test-Path -LiteralPath $backendOut) { (Get-Content -LiteralPath $backendOut -Tail 30) -join "`n" } else { '' }
        throw "Backend did not become healthy. Log tail:`n$logTail"
    }
    Write-Host "[e2e] backend healthy: $apiUrl"

    # 5. Start Vite dev server (proxies /api and /uploads to backend).
    $frontendProcess = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm run dev -- --host 127.0.0.1 --port 5173' -WorkingDirectory $frontendDir -PassThru -WindowStyle Hidden -RedirectStandardOutput $viteOut -RedirectStandardError $viteErr
    $viteReady = $false
    for ($i = 0; $i -lt 60; $i++) {
        Start-Sleep -Milliseconds 600
        try {
            $web = Invoke-WebRequest -Uri "$baseUrl/" -UseBasicParsing -TimeoutSec 2
            if ($web.StatusCode -eq 200) { $viteReady = $true; break }
        } catch { }
        if ($frontendProcess.HasExited) { break }
    }
    if (-not $viteReady) {
        $logTail = if (Test-Path -LiteralPath $viteOut) { (Get-Content -LiteralPath $viteOut -Tail 20) -join "`n" } else { '' }
        throw "Vite dev server did not become ready. Log tail:`n$logTail"
    }
    Write-Host "[e2e] Vite ready: $baseUrl"

    # 6. Run Playwright.
    $env:E2E_BASE_URL = $baseUrl
    $env:E2E_API_BASE_URL = $apiUrl
    Push-Location $frontendDir
    try {
        & cmd.exe /c 'npx playwright test'
        $exitCode = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    Write-Host "[e2e] Playwright exit code: $exitCode"
}
catch {
    Write-Error $_.Exception.Message
    $exitCode = 1
}
finally {
    foreach ($proc in @($frontendProcess, $backendProcess)) {
        if ($proc -and -not $proc.HasExited) {
            & taskkill.exe /PID $proc.Id /T /F 2>$null | Out-Null
        }
    }
    Start-Sleep -Milliseconds 500
    Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
        Where-Object { $_.LocalPort -in 8080, 5173 } |
        ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
    & wsl.exe -d Ubuntu-24.04 -u root -- valkey-cli FLUSHALL 2>$null | Out-Null
    if ($wslKeep -and -not $wslKeep.HasExited) {
        & taskkill.exe /PID $wslKeep.Id /T /F 2>$null | Out-Null
    }
    if (Test-Path -LiteralPath $tempRoot) {
        Remove-Item -LiteralPath $tempRoot -Recurse -Force -ErrorAction SilentlyContinue
    }
    if (-not $KeepDatabase) {
        & $mysql -uroot -e "DROP DATABASE IF EXISTS $dbName;" 2>$null | Out-Null
    }
    Write-Host '[e2e] cleanup done'
}

exit $exitCode
