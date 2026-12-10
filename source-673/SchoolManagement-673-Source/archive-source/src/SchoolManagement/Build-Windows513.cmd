@echo off
setlocal
cd /d "%~dp0"
node Tools\LocalValidation512\generate.cjs --check
if errorlevel 1 exit /b 1
dotnet publish SchoolManagement.Mobile.csproj -c Release -p:SchoolDesktop=true -p:SchoolGenericBuild=true -p:RuntimeIdentifierOverride=win-x64 --self-contained true -p:UseSharedCompilation=false -p:PublishReadyToRun=false -p:DebugType=None -p:DebugSymbols=false -m:1 -nr:false -o artifacts\Local513\Windows
exit /b %errorlevel%
