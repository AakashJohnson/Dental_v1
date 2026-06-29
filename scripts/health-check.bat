@echo off
setlocal enabledelayedexpansion
title DantaDrishti - Health Check
color 0E
echo ============================================================
echo   DantaDrishti - Service Health Check
echo ============================================================
echo.

set "PASS=0"
set "TOTAL=4"

rem ── Frontend (:5273) ────────────────────────────────────────
call :httpcheck "Frontend     " "http://localhost:5273/" 200
rem ── Backend (:5000) ─────────────────────────────────────────
call :httpcheck "Backend      " "http://127.0.0.1:5000/health" 200
rem ── Detection (:8000) ───────────────────────────────────────
call :httpcheck "Detection    " "http://127.0.0.1:8000/health" 200

rem ── MongoDB (27017) ─────────────────────────────────────────
powershell -NoProfile -Command "if((Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -WarningAction SilentlyContinue).TcpTestSucceeded){exit 0}else{exit 1}" >nul 2>&1
if errorlevel 1 (
  echo   [FAIL] MongoDB      ^| port 27017 not reachable
) else (
  echo   [PASS] MongoDB      ^| port 27017 open
  set /a PASS+=1
)

echo.
echo ------------------------------------------------------------
echo   %PASS% / %TOTAL% checks passed
echo ------------------------------------------------------------
echo.
pause
goto :eof

:httpcheck
rem  %1 = label   %2 = url   %3 = expected status
for /f "delims=" %%C in ('curl -s -o NUL -w "%%{http_code}" --max-time 5 %2 2^>NUL') do set "CODE=%%C"
if "!CODE!"=="%~3" (
  echo   [PASS] %~1 ^| %~2  -^>  !CODE!
  set /a PASS+=1
) else (
  echo   [FAIL] %~1 ^| %~2  -^>  !CODE! ^(expected %~3^)
)
goto :eof