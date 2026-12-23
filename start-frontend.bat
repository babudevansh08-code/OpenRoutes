@echo off
set "PATH=C:\Program Files\nodejs;%PATH%"
cd /d "%~dp0frontend"

if not exist "package.json" (
  echo [ERROR] frontend\package.json not found.
  pause
  exit /b 1
)

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo [ERROR] Node.js not found. Ensure C:\Program Files\nodejs is installed.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing frontend dependencies...
  call npm.cmd install
  if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npm install failed.
    pause
    exit /b %ERRORLEVEL%
  )
)

echo Starting RouteOpt AI Frontend on http://127.0.0.1:5173 ...
call npm.cmd run dev -- --host 127.0.0.1 --port 5173
if %ERRORLEVEL% NEQ 0 (
  echo [ERROR] Frontend exited with code %ERRORLEVEL%.
  pause
)
