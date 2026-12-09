@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Tools\SourceDelivery435\Start-School435.ps1" %*
if errorlevel 1 (
  echo.
  echo School startup failed. Existing school data was preserved.
  pause
  exit /b 1
)
endlocal
