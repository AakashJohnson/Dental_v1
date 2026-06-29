@echo off
title DantaDrishti - Stop All
color 0C
echo ============================================================
echo   DantaDrishti - Stopping all services
echo ============================================================
echo.

rem ── Close the named service windows ─────────────────────────
taskkill /FI "WINDOWTITLE eq DantaDrishti Detection*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq DantaDrishti Backend*"   /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq DantaDrishti Frontend*"  /T /F >nul 2>&1

rem ── Kill by process command line (covers detached children) ─
powershell -NoProfile -Command ^
  "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -match 'server\.js|vite' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue };" ^
  "Get-CimInstance Win32_Process -Filter \"Name='python.exe'\" | Where-Object { $_.CommandLine -match 'main\.py|uvicorn' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }" >nul 2>&1

rem ── Free the ports if anything still holds them ─────────────
for %%P in (8000 5000 5273) do (
  powershell -NoProfile -Command ^
    "$c = Get-NetTCPConnection -LocalPort %%P -State Listen -ErrorAction SilentlyContinue; if($c){ $c | Select-Object -Expand OwningProcess -Unique | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue } }" >nul 2>&1
)

echo [ OK ] Frontend  (:5273) stopped
echo [ OK ] Backend   (:5000) stopped
echo [ OK ] Detection (:8000) stopped
echo.
echo Note: MongoDB is left running (shared Windows service).
echo.
pause