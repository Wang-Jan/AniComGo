# TC-31 production deployment acceptance checks for the Docker Compose stack.
# Verifies Nginx entry (8088), /api reverse proxy, SPA deep-link fallback, static gallery,
# and upload -> Nginx /uploads/ serving through the shared uploads volume.
# Usage: powershell -ExecutionPolicy Bypass -File deploy\scripts\verify.ps1
param(
    [string]$BaseUrl = 'http://127.0.0.1:8088',
    [string]$WslDistro = 'Ubuntu-24.04'
)

$ErrorActionPreference = 'Continue'
$scriptDir = $PSScriptRoot
$deployDir = Split-Path -Parent $scriptDir
$repoRoot = Split-Path -Parent $deployDir
$failures = 0

function Check {
    param([string]$Name, [bool]$Condition, [string]$Detail = '')
    if ($Condition) {
        Write-Host ("PASS | $Name" + $(if ($Detail) { " | $Detail" } else { '' }))
    } else {
        $script:failures++
        Write-Host ("FAIL | $Name" + $(if ($Detail) { " | $Detail" } else { '' }))
    }
}

function Get-Json {
    param([string]$Path, [string]$Token = '')
    $headers = @{}
    if ($Token) { $headers['Authorization'] = "Bearer $Token" }
    return Invoke-RestMethod -Uri "$BaseUrl$Path" -Headers $headers -Method Get -TimeoutSec 10
}

try {
    Write-Host "=== TC-31 deployment verification: $BaseUrl ==="

    # 1. Nginx entry + healthz
    $healthz = Invoke-WebRequest -Uri "$BaseUrl/healthz" -UseBasicParsing -TimeoutSec 10
    Check 'Nginx entry /healthz returns 200' ($healthz.StatusCode -eq 200 -and $healthz.Content.Trim() -eq 'ok')

    # 2. /api reverse proxy -> backend /health
    $apiHealth = Get-Json '/api/health'
    Check '/api/health proxied to backend' ($apiHealth.code -eq 200 -and $apiHealth.data.status -eq 'UP') ("status=" + $apiHealth.data.status + ", database=" + $apiHealth.data.database + ", redis=" + $apiHealth.data.redis)
    Check 'MySQL and Valkey containers healthy' ($apiHealth.data.database -eq 'UP' -and $apiHealth.data.redis -eq 'UP' -and $apiHealth.data.service -eq 'AniComGo backend')

    # 3. SPA static entry + deep links (refresh /anime/1 etc. must return index.html)
    $homePage = Invoke-WebRequest -Uri "$BaseUrl/" -UseBasicParsing -TimeoutSec 10
    Check 'GET / returns SPA index' ($homePage.StatusCode -eq 200 -and $homePage.Content -match 'AniComGo' -and $homePage.Content -match 'id="root"')
    foreach ($deepLink in @('/anime/1', '/season', '/search?q=%E8%8A%99%E8%8E%89%E8%8E%B2', '/admin/users', '/profile')) {
        $deep = Invoke-WebRequest -Uri "$BaseUrl$deepLink" -UseBasicParsing -TimeoutSec 10
        Check "SPA deep link $deepLink returns index.html" ($deep.StatusCode -eq 200 -and $deep.Content -match 'id="root"' -and $deep.Content -match 'AniComGo')
    }

    # 4. Public API through /api + static gallery assets
    $animes = Get-Json '/api/animes?page=1&size=2'
    Check '/api/animes reverse proxy with query params' ($animes.code -eq 200 -and $animes.data.total -eq 5 -and $animes.data.records.Count -eq 2) ("total=" + $animes.data.total)
    $detail = Get-Json '/api/animes/3'
    Check '/api/animes/3 returns related data' ($detail.code -eq 200 -and $detail.data.id -eq 3 -and $detail.data.posterUrl -match '^/gallery/' -and $detail.data.characters.Count -gt 0)
    $gallery = Invoke-WebRequest -Uri "$BaseUrl/gallery/anime/frieren.jpg" -UseBasicParsing -TimeoutSec 10
    Check '/gallery static image served by Nginx' ($gallery.StatusCode -eq 200 -and $gallery.RawContentLength -gt 10000) ("bytes=" + $gallery.RawContentLength)

    # 5. Login via /api + upload via /api/upload -> Nginx /uploads/ from shared uploads volume
    $loginBody = @{ username = 'demo'; password = 'Demo@123456' } | ConvertTo-Json
    $login = Invoke-RestMethod -Uri "$BaseUrl/api/auth/login" -Method Post -ContentType 'application/json' -Body $loginBody -TimeoutSec 10
    Check '/api/auth/login via Nginx' ($login.code -eq 200 -and $login.data.token.Length -gt 20)
    $token = $login.data.token

    $imagePath = Join-Path $repoRoot 'frontend\public\gallery\anime\frieren.jpg'
    $curlExe = Join-Path $env:SystemRoot 'System32\curl.exe'
    if (-not (Test-Path -LiteralPath $curlExe)) { $curlExe = 'curl.exe' }
    $uploadRaw = & $curlExe -s -X POST "$BaseUrl/api/upload" -H "Authorization: Bearer $token" -F 'type=common' -F "file=@$imagePath;type=image/jpeg"
    $upload = $uploadRaw | ConvertFrom-Json
    $uploadOk = ($upload.code -eq 200 -and $upload.data -match '^/uploads/common/\d{4}/[0-9a-f-]+\.jpg$')
    Check 'POST /api/upload via Nginx returns /uploads URL' $uploadOk ("url=" + $upload.data)

    if ($uploadOk) {
        $uploaded = Invoke-WebRequest -Uri "$BaseUrl$($upload.data)" -UseBasicParsing -TimeoutSec 10
        $expectedLength = (Get-Item -LiteralPath $imagePath).Length
        Check 'Uploaded image served by Nginx /uploads/' ($uploaded.StatusCode -eq 200 -and $uploaded.RawContentLength -eq $expectedLength) ("bytes=" + $uploaded.RawContentLength)

        $relative = $upload.data -replace '^/uploads/', ''
        if ($relative -notmatch '\.\.') {
            $drive = $repoRoot.Substring(0, 1).ToLower()
            $wslRepo = "/mnt/$drive" + $repoRoot.Substring(2).Replace('\', '/')
            $cleanupScript = "cd '$wslRepo' && docker compose -f deploy/docker-compose.yml exec -T backend rm -f '/app/uploads/$relative' >/dev/null 2>&1 || true"
            $b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($cleanupScript))
            & wsl.exe -d $WslDistro -u root -- bash -lc "echo $b64 | base64 -d | bash" 2>$null | Out-Null
        }

        $missing = & $curlExe -s -o NUL -w '%{http_code}' "$BaseUrl/uploads/common/does-not-exist.jpg"
        Check 'Missing upload returns 404 from Nginx' ([string]$missing -eq '404') ("http=" + $missing)
    }
} catch {
    $failures++
    Write-Host ("FAIL | unexpected exception | " + $_.Exception.Message)
}

Write-Host "=== TC-31 summary: failures=$failures ==="
if ($failures -eq 0) {
    Write-Host 'RESULT | TC-31 PASS'
    exit 0
}
Write-Host 'RESULT | TC-31 FAIL'
exit 1
