@echo off
cd /d "%~dp0"

if not exist "start-backend.bat" (
  echo [ERROR] start-backend.bat not found.
  pause
  exit /b 1
)
if not exist "start-frontend.bat" (
  echo [ERROR] start-frontend.bat not found.
  pause
  exit /b 1
)

echo Launching RouteOpt AI Backend and Frontend...
start "RouteOpt AI Backend (8000)" cmd /k call "%~dp0start-backend.bat"
timeout /t 2 /nobreak >nul
start "RouteOpt AI Frontend (5173)" cmd /k call "%~dp0start-frontend.bat"

echo.
echo   Frontend : http://127.0.0.1:5173
echo   Backend  : http://127.0.0.1:8000
echo   API Docs : http://127.0.0.1:8000/docs
echo.
pause
