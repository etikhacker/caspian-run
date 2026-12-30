@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22.14 or newer.
  pause
  exit /b 1
)
node tools\serve.mjs
if errorlevel 1 pause
