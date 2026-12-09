@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Tools\SourceDelivery435\Local-Host435.ps1" -Action Test %*
set "result=%ERRORLEVEL%"
echo.
if not "%result%"=="0" echo Connection was not verified. Read the message above.
if not defined SCHOOL_NO_PAUSE pause
exit /b %result%
