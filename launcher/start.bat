@echo off
rem Evac offline launcher for Windows. Double-click this file. Nothing needs to be installed and no internet is needed.
cd /d "%~dp0"
if not exist "%~dp0app\index.html" (
  echo Extract the whole ZIP first ^(right-click it, Extract All^), then open start.bat from the new folder.
  goto :end
)
set "EVAC_ROOT=%~dp0app"
rem 1) Windows PowerShell (part of Windows 10/11) runs serve.ps1, which builds a tiny web server with the .NET Framework that comes with Windows.
set "EVAC_PS1=%~dp0serve.ps1"
powershell -NoProfile -Command "& ([scriptblock]::Create((Get-Content -Raw -LiteralPath $env:EVAC_PS1)))"
if not "%errorlevel%"=="9" goto :end
rem 2) Second way, plain PowerShell without building anything.
echo.
echo That did not work here. Trying a second way...
set "EVAC_PS1=%~dp0serve-lite.ps1"
powershell -NoProfile -Command "& ([scriptblock]::Create((Get-Content -Raw -LiteralPath $env:EVAC_PS1)))"
if not "%errorlevel%"=="9" goto :end
rem 3) Last way: Node.js, only if it happens to be installed.
where node >nul 2>nul
if errorlevel 1 goto :nonode
node serve.mjs
goto :end
:nonode
echo.
echo Evac could not start its built-in server on this computer.
echo Please read README-OFFLINE.txt ^(the part called "If start.bat does not work"^).
:end
pause
