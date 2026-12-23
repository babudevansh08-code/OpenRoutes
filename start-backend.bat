@echo off
cd /d "%~dp0"
echo Starting RouteOpt AI Backend on http://127.0.0.1:8000 ...

if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
  if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Backend exited with code %ERRORLEVEL%.
    pause
  )
  exit /b %ERRORLEVEL%
)

where py >nul 2>nul
if %ERRORLEVEL%==0 (
  py -3.14 -c "import fastapi, uvicorn, multipart, pandas, ortools" >nul 2>nul
  if %ERRORLEVEL%==0 (
    py -3.14 -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
    pause
    exit /b %ERRORLEVEL%
  )
)

if exist "%LOCALAPPDATA%\Programs\Python\Python314\python.exe" (
  "%LOCALAPPDATA%\Programs\Python\Python314\python.exe" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
  pause
  exit /b %ERRORLEVEL%
)

echo [ERROR] Compatible Python environment not found. Create .venv or install Python 3.14.
pause
exit /b 1
