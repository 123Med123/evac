@echo off
rem Evac offline launcher for Windows. Double-click this file. Nothing needs to be installed and no internet is needed.
cd /d "%~dp0"
set "EVAC_ROOT=%~dp0app"
set "EVAC_PS1=%~dp0serve.ps1"
rem 1) Windows PowerShell (part of Windows 10/11) runs serve.ps1, which compiles a tiny web server with the built-in .NET Framework.
powershell -NoProfile -Command "& ([scriptblock]::Create((Get-Content -Raw -LiteralPath $env:EVAC_PS1)))"
if not "%errorlevel%"=="9" goto :end
rem 2) Only if that failed: use Node.js when it happens to be installed.
where node >nul 2>nul
if errorlevel 1 goto :nonode
node serve.mjs
goto :end
:nonode
echo.
echo Evac could not start its built-in server on this computer.
echo Read README-OFFLINE.txt ^(section "If start.bat does not work"^).
:end
pause
