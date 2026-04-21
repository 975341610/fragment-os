@echo off
setlocal

set SCRIPT_DIR=%~dp0
cd /d "%SCRIPT_DIR%"

echo [FragmentOS] ????...
where node >nul 2>nul
if errorlevel 1 (
  echo [FragmentOS] ??? node????? Node.js ??? PATH?
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [FragmentOS] ??? npm????? Node.js/npm ??? PATH?
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%start-fragment-os.ps1"
if errorlevel 1 (
  echo [FragmentOS] ?????
  pause
  exit /b 1
)

endlocal
