@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Tools\SourceDelivery435\Open-Prepared435.ps1" -Target AndroidDebug
set "result=%ERRORLEVEL%"
if not "%result%"=="0" pause
exit /b %result%
