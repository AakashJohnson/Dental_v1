@echo off
setlocal enabledelayedexpansion
title DantaDrishti - Start All
color 0B

rem ── repo root = parent of this scripts\ folder ──────────────
set "ROOT=%~dp0.."
pushd "%ROOT%"
set "ROOT=%CD%"

echo ============================================================
echo   DantaDrishti - Local Demo Startup
echo   Root: %ROOT%
echo ============================================================
echo.

rem ── 1. Node.js ──────────────────────────────────────────────
where node >nul 2>&1
if errorlevel 1 (
  echo [FAIL] Node.js not found. Install from https://nodejs.org and re-run.
  goto :fail
)
for /f "delims=" %%v in ('node -v') do echo [ OK ] Node.js %%v

rem ── 2. Python ───────────────────────────────────────────────
where python >nul 2>&1
if errorlevel 1 (
  echo [FAIL] Python not found. Install Python 3.10+ and re-run.
  goto :fail
)
for /f "delims=" %%v in ('python --version') do echo [ OK ] %%v

rem ── 3. MongoDB reachable on 27017 ───────────────────────────
powershell -NoProfile -Command "if((Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -WarningAction SilentlyContinue).TcpTestSucceeded){exit 0}else{exit 1}" >nul 2>&1
if errorlevel 1 (
  echo [WARN] MongoDB not reachable on 127.0.0.1:27017 - trying to start service...
  net start MongoDB >nul 2>&1
  powershell -NoProfile -Command "if((Test-NetConnection -ComputerName 127.0.0.1 -Port 27017 -WarningAction SilentlyContinue).TcpTestSucceeded){exit 0}else{exit 1}" >nul 2>&1
  if errorlevel 1 (
    echo [FAIL] MongoDB still not reachable. Start it manually:
    echo        - Windows service:  net start MongoDB   ^(run as Administrator^)
    echo        - or Docker:        docker compose up -d mongo
    goto :fail
  )
)
echo [ OK ] MongoDB reachable on 27017

rem ── 4. .env files (copy from .env.example if missing) ───────
if not exist "%ROOT%\backend\.env" (
  copy /Y "%ROOT%\backend\.env.example" "%ROOT%\backend\.env" >nul
  echo [ .. ] Created backend\.env from .env.example
)
if not exist "%ROOT%\detection-service\.env" (
  copy /Y "%ROOT%\detection-service\.env.example" "%ROOT%\detection-service\.env" >nul
  echo [ .. ] Created detection-service\.env from .env.example
)

rem ── 5. Backend dependencies ─────────────────────────────────
if not exist "%ROOT%\backend\node_modules" (
  echo [ .. ] Installing backend dependencies ^(npm install^)...
  pushd "%ROOT%\backend" && call npm install && popd
) else (
  echo [ OK ] Backend dependencies present
)

rem ── 6. Frontend dependencies ────────────────────────────────
if not exist "%ROOT%\frontend\node_modules" (
  echo [ .. ] Installing frontend dependencies ^(npm install^)...
  pushd "%ROOT%\frontend" && call npm install && popd
) else (
  echo [ OK ] Frontend dependencies present
)

rem ── 7-8. Detection-service python deps ──────────────────────
rem  Prefer the global interpreter if it already has the full stack;
rem  otherwise create / use a venv and install (incl. CUDA torch).
set "DETPY=python"
python -c "import torch,transformers,fastapi,uvicorn,supervision,cv2,rapidfuzz,dotenv,PIL,torchvision" >nul 2>&1
if errorlevel 1 (
  echo [ .. ] Global Python missing detection deps - using venv...
  if not exist "%ROOT%\detection-service\.venv\Scripts\python.exe" (
    echo [ .. ] Creating venv at detection-service\.venv ...
    python -m venv "%ROOT%\detection-service\.venv"
    echo [ .. ] Installing CUDA torch ^(this is a large, one-time download^)...
    "%ROOT%\detection-service\.venv\Scripts\python.exe" -m pip install --upgrade pip
    "%ROOT%\detection-service\.venv\Scripts\python.exe" -m pip install torch torchvision --index-url https://download.pytorch.org/whl/cu124
    echo [ .. ] Installing detection-service requirements...
    "%ROOT%\detection-service\.venv\Scripts\python.exe" -m pip install -r "%ROOT%\detection-service\requirements.txt"
  )
  set "DETPY=.venv\Scripts\python.exe"
) else (
  echo [ OK ] Detection-service dependencies present ^(global Python^)
)

echo.
echo ============================================================
echo   Launching services in separate windows...
echo ============================================================

rem ── 9. Start the three services ─────────────────────────────
start "DantaDrishti Detection" cmd /k "cd /d %ROOT%\detection-service && %DETPY% main.py"
echo [ .. ] Detection-service starting on :8000 ^(model load ~10s on GPU^)...
timeout /t 10 /nobreak >nul

start "DantaDrishti Backend" cmd /k "cd /d %ROOT%\backend && node src/server.js"
echo [ .. ] Backend starting on :5000 ...
timeout /t 5 /nobreak >nul

start "DantaDrishti Frontend" cmd /k "cd /d %ROOT%\frontend && npm run dev"
echo [ .. ] Frontend starting on :5273 ...
timeout /t 6 /nobreak >nul

echo.
echo ============================================================
echo   All services launched.
echo     Frontend  : http://localhost:5273
echo     Backend   : http://localhost:5000/health
echo     Detection : http://localhost:8000/health
echo.
echo   Demo login : inspector@dantasetu.gov.in  /  inspect123
echo   ^(first run only: seed the DB once -^> cd backend ^&^& npm run seed^)
echo ============================================================
echo.
echo Opening browser...
timeout /t 2 /nobreak >nul
start "" http://localhost:5273

echo.
echo Leave the 3 service windows open. Run scripts\stop-all.bat to stop.
goto :done

:fail
echo.
echo Startup aborted. Fix the issue above and re-run start-all.bat.
:done
popd
echo.
pause
endlocal