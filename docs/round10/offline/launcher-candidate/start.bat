@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist "app\index.html" (
  echo Extract the entire Evac ZIP first. Open start.bat from the extracted folder.
  pause
  exit /b 1
)
powershell.exe -NoLogo -NoProfile -File "%~dp0serve-windows.ps1"
if errorlevel 1 (
  echo Evac could not start. Show the message above to the event organizer.
  pause
  exit /b 1
)
