@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Tools\SourceDelivery435\Local-Host435.ps1" -Action Prepare -CheckOnly %*
set "result=%ERRORLEVEL%"
echo.
if not "%result%"=="0" echo Operation did not complete. Read the message above.
pause
exit /b %result%
