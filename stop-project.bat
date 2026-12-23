@echo off
setlocal enabledelayedexpansion
title AI Study Planner - Stopper

echo ===================================================
echo   AI Study Planner - Stopping Services
echo ===================================================
echo.

set "PROJECT_ROOT=%~dp0"

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ports = @(8080, 3000, 8081); foreach ($port in $ports) { $pids = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique; if ($pids) { foreach ($p in $pids) { $proc = Get-Process -Id $p -ErrorAction SilentlyContinue; $name = if ($proc) { $proc.ProcessName } else { 'Unknown' }; Write-Host ('  [STOP] Port ' + $port + ' is in use by PID ' + $p + ' (' + $name + '). Terminating...') -ForegroundColor Yellow; & taskkill /F /T /PID $p 2>$null | Out-Null; Start-Sleep -Milliseconds 300; if (Get-Process -Id $p -ErrorAction SilentlyContinue) { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue } } } else { Write-Host ('  [OK]   Port ' + $port + ' is already free.') -ForegroundColor Green } }; $backendLock = Join-Path $env:PROJECT_ROOT 'backend\data\studyplanner.lock.db'; if (Test-Path $backendLock) { Remove-Item -Force $backendLock -ErrorAction SilentlyContinue }; $sw = [System.Diagnostics.Stopwatch]::StartNew(); while ($sw.Elapsed.TotalSeconds -lt 10) { $busy = Get-NetTCPConnection -LocalPort 8080,3000,8081 -State Listen -ErrorAction SilentlyContinue; if (-not $busy) { break }; Start-Sleep -Milliseconds 500 }; $final = Get-NetTCPConnection -LocalPort 8080,3000,8081 -State Listen -ErrorAction SilentlyContinue; Write-Host ''; if (-not $final) { Write-Host '===================================================' -ForegroundColor Green; Write-Host '  All AI Study Planner ports (8080, 3000, 8081) are free!' -ForegroundColor Green; Write-Host '===================================================' -ForegroundColor Green } else { Write-Host '  [WARN] Some ports are still occupied.' -ForegroundColor Red }"

echo.
