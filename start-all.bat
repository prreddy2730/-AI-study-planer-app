@echo off
setlocal
title AI Study Planner - Full Stack Launcher (Backend + Web + Mobile)

set "PROJECT_ROOT=%~dp0"
set "BACKEND_DIR=%PROJECT_ROOT%backend"
set "FRONTEND_DIR=%PROJECT_ROOT%frontend"
set "MOBILE_DIR=%PROJECT_ROOT%mobile"
set "ANDROID_DIR=%PROJECT_ROOT%mobile\android"

set "BACKEND_PROFILE=%~1"
if "%BACKEND_PROFILE%"=="" set "BACKEND_PROFILE=local"

echo ==================================================================
echo   AI Study Planner - Full Stack Launcher (Backend + Web + Mobile)
echo   Backend Profile: %BACKEND_PROFILE%
echo ==================================================================
echo.

echo [1/6] Killing processes on ports 8080 (Backend), 3000 (Web), 8081 (Metro)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ports = @(8080, 3000, 8081); foreach ($port in $ports) { $pids = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; if ($pids) { foreach ($p in $pids) { $proc = Get-Process -Id $p -ErrorAction SilentlyContinue; $name = if ($proc) { $proc.ProcessName } else { 'Unknown' }; Write-Host ('  [KILL] Port ' + $port + ' PID ' + $p + ' (' + $name + ')') -ForegroundColor Yellow; & taskkill /F /T /PID $p 2>$null | Out-Null; Start-Sleep -Milliseconds 300; if (Get-Process -Id $p -ErrorAction SilentlyContinue) { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue } } } else { Write-Host ('  [OK]   Port ' + $port + ' is free.') -ForegroundColor Green } }; $backendLock = Join-Path $env:PROJECT_ROOT 'backend\data\studyplanner.lock.db'; if (Test-Path $backendLock) { Remove-Item -Force $backendLock -ErrorAction SilentlyContinue }; $sw = [System.Diagnostics.Stopwatch]::StartNew(); while ($sw.Elapsed.TotalSeconds -lt 10) { $busy = Get-NetTCPConnection -LocalPort 8080,3000,8081 -State Listen -ErrorAction SilentlyContinue; if (-not $busy) { break }; Start-Sleep -Milliseconds 400 }; $stillBusy = Get-NetTCPConnection -LocalPort 8080,3000,8081 -State Listen -ErrorAction SilentlyContinue; if ($stillBusy) { Write-Host '  [ERROR] Could not free all ports (8080, 3000, 8081).' -ForegroundColor Red; exit 1 }; Write-Host '  [OK]   All ports (8080, 3000, 8081) are verified free.' -ForegroundColor Green"
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] Port cleanup failed. Aborting startup.
    exit /b 1
)

echo.
echo [2/6] Checking Java 17 and Android SDK paths...
if not defined JAVA_HOME (
    for /d %%D in ("C:\Program Files\Eclipse Adoptium\jdk-17*") do set "JAVA_HOME=%%~fD"
)
if defined JAVA_HOME (
    set "PATH=%JAVA_HOME%\bin;%PATH%"
    echo   [OK] JAVA_HOME=%JAVA_HOME%
) else (
    echo   [WARN] JAVA_HOME not detected automatically; relying on system PATH.
)

if not defined ANDROID_HOME (
    if exist "%LOCALAPPDATA%\Android\Sdk" set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
)
set "ADB="
if defined ANDROID_HOME (
    if exist "%ANDROID_HOME%\platform-\adb.exe" set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
    set "PATH=%ANDROID_HOME%\platform-tools;%PATH%"
    echo   [OK] ANDROID_HOME=%ANDROID_HOME%
)

echo.
echo [3/6] Launching Spring Boot Backend (profile: %BACKEND_PROFILE%)...
start "AI Study Planner - Backend (%BACKEND_PROFILE%)" /D "%BACKEND_DIR%" powershell -NoExit -NoProfile -ExecutionPolicy Bypass -Command "if (Test-Path '.env') { Get-Content '.env' | Where-Object { $_ -match '^[A-Za-z0-9_]+=' } | ForEach-Object { $p = $_.Split('=', 2); [System.Environment]::SetEnvironmentVariable($p[0].Trim(), $p[1].Trim(), 'Process') } }; [System.Environment]::SetEnvironmentVariable('SPRING_PROFILES_ACTIVE', '%BACKEND_PROFILE%', 'Process'); & '.\mvnw.cmd' 'spring-boot:run'"

echo   Waiting for Backend health at http://localhost:8080/actuator/health...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$healthUrl = 'http://localhost:8080/actuator/health'; $maxWaitSec = 120; $sw = [System.Diagnostics.Stopwatch]::StartNew(); $ready = $false; Write-Host '  Polling backend' -NoNewline -ForegroundColor Cyan; while ($sw.Elapsed.TotalSeconds -lt $maxWaitSec) { try { $resp = Invoke-RestMethod -Uri $healthUrl -Method Get -TimeoutSec 2 -ErrorAction Stop; if ($resp.status -eq 'UP') { $ready = $true; break } } catch {}; Start-Sleep -Seconds 2; Write-Host -NoNewline '.' -ForegroundColor DarkGray }; Write-Host ''; if ($ready) { Write-Host ('  [OK] Backend is UP (took ' + [math]::Round($sw.Elapsed.TotalSeconds, 1) + 's)') -ForegroundColor Green; exit 0 } else { Write-Host ('  [ERROR] Backend did not report UP within ' + $maxWaitSec + 's. Check Backend window.') -ForegroundColor Red; exit 1 }"
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERROR] Backend startup failed. Aborting remaining launches.
    exit /b 1
)

echo.
echo [4/6] Launching Next.js Frontend on http://localhost:3000...
if not exist "%FRONTEND_DIR%\.next\BUILD_ID" (
    echo   Building Next.js production bundle for fast local load...
    pushd "%FRONTEND_DIR%"
    call npm run build
    popd
)
start "AI Study Planner - Frontend" /D "%FRONTEND_DIR%" cmd /k "npm run start"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$maxWaitSec = 30; $sw = [System.Diagnostics.Stopwatch]::StartNew(); $ready = $false; Write-Host '  Waiting for frontend' -NoNewline -ForegroundColor Cyan; while ($sw.Elapsed.TotalSeconds -lt $maxWaitSec) { $tcp = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue; if ($tcp) { try { $r = Invoke-WebRequest -Uri 'http://localhost:3000' -Method Get -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400) { $ready = $true; break } } catch { $ready = $true; break } }; Start-Sleep -Milliseconds 500; Write-Host -NoNewline '.' -ForegroundColor DarkGray }; Write-Host ''; if ($ready) { Write-Host ('  [OK] Frontend is UP (took ' + [math]::Round($sw.Elapsed.TotalSeconds, 1) + 's)') -ForegroundColor Green; Start-Process 'http://localhost:3000' } else { Write-Host '  [WARN] Frontend took longer than expected; opening http://localhost:3000 anyway...' -ForegroundColor Yellow; Start-Process 'http://localhost:3000' }"

echo.
echo [5/6] Launching React Native Metro Bundler on port 8081...
start "AI Study Planner - Metro Bundler" /D "%MOBILE_DIR%" cmd /k "npx react-native start"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$metroUrl = 'http://localhost:8081/status'; $maxWait = 30; $sw = [System.Diagnostics.Stopwatch]::StartNew(); $ready = $false; Write-Host '  Waiting for Metro' -NoNewline -ForegroundColor Cyan; while ($sw.Elapsed.TotalSeconds -lt $maxWait) { try { $r = Invoke-RestMethod -Uri $metroUrl -Method Get -TimeoutSec 2 -ErrorAction Stop; if ($r -match 'packager-status:running') { $ready = $true; break } } catch {}; Start-Sleep -Milliseconds 500; Write-Host -NoNewline '.' -ForegroundColor DarkGray }; Write-Host ''; if ($ready) { Write-Host ('  [OK] Metro is UP (took ' + [math]::Round($sw.Elapsed.TotalSeconds, 1) + 's)') -ForegroundColor Green } else { Write-Host '  [WARN] Metro did not respond within 30s (still starting in its window).' -ForegroundColor Yellow }"

echo.
echo [6/6] Checking for connected Android device/emulator...
if "%ADB%"=="" (
    for /f "delims=" %%A in ('where adb 2^>nul') do if not defined ADB set "ADB=%%A"
)
if "%ADB%"=="" (
    echo   [WARN] ADB not found. Backend, Web, and Metro are running; install skipped.
    goto :summary
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$adb = '%ADB%'; $lines = & $adb devices 2>$null; $unauth = $false; $devices = @(); foreach ($l in $lines) { $t = $l.Trim(); if (-not $t -or $t.StartsWith('List of') -or $t.StartsWith('*')) { continue }; $p = -split $t; if ($p.Length -ge 2) { if ($p[1] -eq 'unauthorized') { $unauth = $true } elseif ($p[1] -eq 'device') { $devices += $p[0] } } }; if ($unauth) { Write-Host '  [WARN] Android device is unauthorized. Accept USB debugging on your phone, then run run-mobile.bat.' -ForegroundColor Yellow; exit 2 }; if ($devices.Count -eq 0) { Write-Host '  [INFO] No Android phone or emulator connected. Backend, Web, and Metro are running. Plug in a phone or start an emulator and run run-mobile.bat.' -ForegroundColor Yellow; exit 3 }; Write-Host ('  [OK] Connected Android device: ' + ($devices -join ', ')) -ForegroundColor Green; exit 0"
set "DEV_RC=%ERRORLEVEL%"
if %DEV_RC% neq 0 goto :summary

echo   Configuring ADB port forwarding (8081, 8080, 3000)...
"%ADB%" reverse tcp:8081 tcp:8081
"%ADB%" reverse tcp:8080 tcp:8080
"%ADB%" reverse tcp:3000 tcp:3000

echo   Installing debug APK on device...
if exist "%ANDROID_DIR%\app\build\outputs\apk\debug\app-debug.apk" (
    "%ADB%" install -r -t "%ANDROID_DIR%\app\build\outputs\apk\debug\app-debug.apk"
    if %ERRORLEVEL% equ 0 goto :launch_mobile
    echo   [WARN] Fast adb install returned non-zero; trying Gradle installDebug...
)
pushd "%ANDROID_DIR%"
call gradlew.bat app:installDebug --no-daemon --max-workers=2
set "GRADLE_RC=%ERRORLEVEL%"
popd
if %GRADLE_RC% neq 0 (
    echo   [WARN] Gradle app:installDebug failed with exit code %GRADLE_RC%.
    goto :summary
)

:launch_mobile

echo   Launching com.study.planner/.MainActivity...
"%ADB%" shell am start -n com.study.planner/.MainActivity

:summary
echo.
echo ==================================================================
echo   AI Study Planner - All Services Launched
echo ==================================================================
echo   Backend  : http://localhost:8080  (profile: %BACKEND_PROFILE%)
echo   Web App  : http://localhost:3000
echo   Metro    : http://localhost:8081
echo   Stop All : .\stop-project.bat
echo ==================================================================
echo.