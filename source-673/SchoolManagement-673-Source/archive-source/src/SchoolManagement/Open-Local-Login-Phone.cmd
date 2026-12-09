@echo off
setlocal
set "apk=%~dp0artifacts\Build435\Android-LocalLogin4351\com.alhumairi.schoolmanagement.qa326native-Signed.apk"
if not exist "%apk%" (
 echo The completed local-login test APK is not present. Check the build report.
 pause
 exit /b 1
)
echo LOCAL SCHOOL TEST APPLICATION. Not a production update.
echo Keep the existing application and its data. Do not uninstall it.
start "" explorer.exe /select,"%apk%"
exit /b 0
