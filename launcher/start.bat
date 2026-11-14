@echo off
rem Evac offline launcher for Windows. Double-click this file.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is needed to run Evac offline. Install it from https://nodejs.org  ^(one time, then no internet is needed^).
  pause
  exit /b 1
)
node serve.mjs
pause
