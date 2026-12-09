@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Tools\SourceDelivery435\Build.ps1" -Target BackendWindows %*
set "result=%ERRORLEVEL%"
echo.
if not "%result%"=="0" echo FAILED - read the message above. No installed program was replaced.
if not defined SCHOOL_NO_PAUSE pause
exit /b %result%
