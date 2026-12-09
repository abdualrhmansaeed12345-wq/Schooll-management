@echo off
setlocal
:menu
cls
echo School Management - Source 441 / 13.10.249
echo Daily use: Open-School.cmd opens the configured existing workspace.
echo.
echo [1] Arabic source and school setup guide
echo [2] Verify source files
echo [3] Build Windows application
echo [4] Build isolated Android test APK
echo [5] Build local Windows backend
echo [6] Prepare a NEW local school service
echo [7] Start an existing local school service
echo [8] Copy the public school connection profile
echo [9] Run source tests
echo [0] Exit
echo.
choice /C 1234567890 /N /M "Select: "
if errorlevel 10 goto end
if errorlevel 9 goto tests
if errorlevel 8 goto profile
if errorlevel 7 goto schoolstart
if errorlevel 6 goto setup
if errorlevel 5 goto backend
if errorlevel 4 goto android
if errorlevel 3 goto windows
if errorlevel 2 goto verify
start "" notepad.exe "%~dp0README_AR.md"
goto menu
:verify
call "%~dp0Check-Source.cmd"
goto menu
:windows
call "%~dp0Build-Windows.cmd"
goto menu
:android
call "%~dp0Build-Android-Test.cmd"
goto menu
:backend
call "%~dp0Build-Backend-Windows.cmd"
goto menu
:setup
call "%~dp0Setup-Local-School.cmd"
goto menu
:schoolstart
call "%~dp0Start-Local-School.cmd"
goto menu
:profile
call "%~dp0Copy-Local-Connection.cmd"
goto menu
:tests
call "%~dp0Run-Tests.cmd"
goto menu
:end
exit /b 0
