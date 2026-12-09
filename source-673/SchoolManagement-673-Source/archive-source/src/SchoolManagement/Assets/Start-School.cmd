@echo off
if not exist "%~dp0Start-School.ps1" (
  echo Extract the COMPLETE Windows ZIP before starting the program.
  pause
  exit /b 1
)
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0Start-School.ps1"
if errorlevel 1 pause
