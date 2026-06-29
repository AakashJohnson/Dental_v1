@echo off
setlocal

set "ROOT=%~dp0"

echo Starting DCI portal services...
echo.
echo Backend window: npm install, seed, seed:demo, then npm run dev
echo Frontend window: npm run dev in frontend
echo.

start "DCI Portal Backend" cmd /k "pushd ""%ROOT%backend"" && npm install && npm run seed && npm run seed:demo && npm run dev"
start "DCI Portal Frontend" cmd /k "pushd ""%ROOT%frontend"" && npm run dev"

echo Both services are starting in separate windows.
echo Frontend URL: http://localhost:5273
echo.
pause
