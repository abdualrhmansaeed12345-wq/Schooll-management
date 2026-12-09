@echo off
if not exist "%~dp0Install-Windows.ps1" (
  echo Extract the COMPLETE Windows ZIP before installation.
  pause
  exit /b 1
)
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0Install-Windows.ps1"
if errorlevel 1 pause
