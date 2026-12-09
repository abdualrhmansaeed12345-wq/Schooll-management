[CmdletBinding()]
param(
    [ValidateSet('Windows','AndroidDebug','AndroidDeviceUpdate','BackendWindows','BackendLinux','Bridge')][string]$Target='Windows',
    [string]$OutputRoot='',
    [string]$SchoolId='',
    [switch]$GenericClient
)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
. (Join-Path $PSScriptRoot 'BuildProfile440.ps1')
$publicProfile=$null
if($GenericClient -and $SchoolId){throw 'GenericClient cannot include a school identity.'}
if(!$GenericClient -and $Target -in @('Windows','AndroidDebug','AndroidDeviceUpdate')){$publicProfile=Get-SchoolBuildProfile440 -ProjectRoot $root -SchoolId $SchoolId}
if(!$OutputRoot){$OutputRoot=Join-Path (Join-Path $root 'artifacts\Build435') ($Target+'-'+[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss',[Globalization.CultureInfo]::InvariantCulture)+'-'+[Guid]::NewGuid().ToString('N').Substring(0,6))}
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputRoot -Area 'artifacts\Build435'
& (Join-Path $PSScriptRoot 'Check-Environment435.ps1') -Target $Target
if(Test-Path -LiteralPath $output){throw 'Output already exists. Choose a new directory; no existing program or SchoolData is overwritten.'}
$volume=[IO.Path]::GetPathRoot($output)
$drive=[IO.DriveInfo]::new($volume)
if($drive.IsReady -and $drive.AvailableFreeSpace -lt 2GB){throw ('Not enough free space on '+$volume+'. Free space on this project drive; output is restricted to this project. At least 2 GB is required. Nothing was built.')}
New-Item -ItemType Directory -Path $output -Force | Out-Null
$intermediate=(Join-Path $output 'obj').Replace('\','/')+'/'
$binary=(Join-Path $output 'bin').Replace('\','/')+'/'
$report=[ordered]@{target=$Target;source=$root;output=$output;startedUtc=[DateTime]::UtcNow.ToString('o');buildSucceeded=$false;installed=$false;schoolDataModified=$false;physicalDeviceTested=$false;independentCloudReplication=$false}
$profileArguments=@()
if($GenericClient){$profileArguments=@('-p:SchoolGenericBuild=true')}
if($publicProfile){
    $publicCopy=Join-Path $output 'school-connection.public.json'
    Copy-Item -LiteralPath $publicProfile.Path -Destination $publicCopy
    if((Get-SchoolPublicProfileHash440 $publicCopy) -ne $publicProfile.Sha256){throw 'Public profile changed during build preparation.'}
    $profileArguments=@('-p:SchoolLocalProfile435='+$publicCopy)
    $report.publicSchoolId=$publicProfile.SchoolId
    $report.publicProfileSha256=$publicProfile.Sha256
    Write-Host ('Building for selected local school '+$publicProfile.SchoolId+' using its public pinned connection.')
}
$log=Join-Path $output 'build.log'
function Run-DotNet([string[]]$CommandArguments) {
    $oldPreference=$ErrorActionPreference
    try {$ErrorActionPreference='Continue'; & dotnet @CommandArguments @profileArguments ('-p:BaseIntermediateOutputPath='+$intermediate) ('-p:MSBuildProjectExtensionsPath='+$intermediate) ('-p:BaseOutputPath='+$binary) '-p:UseSharedCompilation=false' '-nr:false' 2>&1 | Tee-Object -FilePath $log -Append; $nativeExitCode=$LASTEXITCODE}
    finally {$ErrorActionPreference=$oldPreference}
    if($nativeExitCode -ne 0){throw "dotnet failed. See $log. No deployment or installation was performed."}
}
# Build-generated temporary files and tool state stay in the selected project.
$stateRoot=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'artifacts\ToolState435'
$environment=@{TEMP=(Join-Path $output 'temp');TMP=(Join-Path $output 'temp');DOTNET_CLI_HOME=(Join-Path $stateRoot 'dotnet');NUGET_PACKAGES=(Join-Path $stateRoot 'nuget-packages');NUGET_HTTP_CACHE_PATH=(Join-Path $stateRoot 'nuget-http');NUGET_PLUGINS_CACHE_PATH=(Join-Path $stateRoot 'nuget-plugins');GOCACHE=(Join-Path $stateRoot 'go-cache');GOPATH=(Join-Path $stateRoot 'go');GOMODCACHE=(Join-Path $stateRoot 'go-mod');DOTNET_CLI_TELEMETRY_OPTOUT='1';DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1';DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE='true';DOTNET_NOLOGO='1'}
$savedEnvironment=@{}
foreach($name in $environment.Keys){$savedEnvironment[$name]=[Environment]::GetEnvironmentVariable($name,'Process')}
Push-Location $root
try {
    foreach($name in $environment.Keys){if($name -notmatch '^DOTNET_(CLI_TELEMETRY|SKIP_FIRST|CLI_WORKLOAD|NOLOGO)'){New-Item -ItemType Directory -Path $environment[$name] -Force | Out-Null};[Environment]::SetEnvironmentVariable($name,$environment[$name],'Process')}

    $client=Join-Path $root 'SchoolManagement.Mobile.csproj'
    $server=Join-Path $root 'ServerV2\SchoolManagement.SyncApi\SchoolManagement.SyncApi.csproj'
    switch($Target) {
        'Windows' {
            Run-DotNet -CommandArguments @('publish',$client,'-c','Release','-p:SchoolDesktop=true','-p:RuntimeIdentifierOverride=win-x64','--self-contained','true','-o',(Join-Path $output 'Windows'))
            foreach($name in @('SchoolManagement.Mobile.exe','SchoolManagement.Mobile.dll','coreclr.dll','resources.pri')) {
                if(!(Test-Path -LiteralPath (Join-Path $output ('Windows\'+$name)))){throw "Publish incomplete: $name"}
            }
        }
        'AndroidDebug' {
            # Existing QA identity prevents replacing the customer's production application.
            Run-DotNet -CommandArguments @('build',$client,'-c','Debug','-p:SchoolDesktop=false','-p:SchoolDesktopQA=true','-p:AndroidPackageFormats=apk')
            $apk=Get-ChildItem -LiteralPath (Join-Path $output 'bin\Debug') -Recurse -Filter '*qa326native*-Signed.apk' -ErrorAction SilentlyContinue | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
            if(!$apk){throw 'The isolated signed Debug APK was not found. Inspect build.log; no production APK was created.'}
            Copy-Item -LiteralPath $apk.FullName -Destination (Join-Path $output $apk.Name)
            Write-Warning 'ISOLATED TEST APPLICATION ONLY: this is not an update for the production school application.'
        }
        'AndroidDeviceUpdate' {
            # Existing package identity, signed by the installed Android debug toolchain.
            # The installer MUST compare signer certificates with the connected app.
            Run-DotNet -CommandArguments @('build',$client,'-c','Debug','-p:SchoolDesktop=false','-p:SchoolDesktopQA=false','-p:AndroidPackageFormats=apk')
            $apk=Get-ChildItem -LiteralPath (Join-Path $output 'bin\Debug') -Recurse -Filter 'com.alhumairi.schoolmanagement-Signed.apk' | Sort-Object LastWriteTimeUtc -Descending | Select-Object -First 1
            if(!$apk){throw 'Signed app update not found; no application was installed.'}
            Copy-Item -LiteralPath $apk.FullName -Destination (Join-Path $output $apk.Name)
            Write-Warning 'LOCAL DEVICE UPDATE WITH DEBUG SIGNING: not a Google Play release. Install only after exact signer comparison. Never uninstall or clear data to force an update.'
        }
        {$_ -in @('BackendWindows','BackendLinux')} {
            $rid=if($Target -eq 'BackendWindows'){'win-x64'}else{'linux-x64'}
            $backendPublishArguments=@('publish',$server,'-c','Release','-r',$rid,'--self-contained','true','-o',(Join-Path $output 'Backend'))
            if($Target -eq 'BackendWindows'){$backendPublishArguments+=@('-p:UseAppHost=true','-p:PublishSingleFile=false','-p:PublishTrimmed=false')}
            Run-DotNet -CommandArguments $backendPublishArguments
            if(!(Test-Path -LiteralPath (Join-Path $output 'Backend\SchoolManagement.SyncApi.dll'))){throw 'Backend executable assembly is missing.'}
            $count=@(Get-ChildItem -LiteralPath (Join-Path $output 'Backend\Sql') -Filter '*.sql').Count
            if($count -ne 7){throw "Expected 7 original database migrations in published Backend; found $count."}
        }
        'Bridge' {
            Push-Location (Join-Path $root 'Tools\Hybrid435\bridge')
            $oldOS=$env:GOOS;$oldArch=$env:GOARCH;$oldCGO=$env:CGO_ENABLED
            try {
                & go test -count=1 ./... 2>&1 | Tee-Object -FilePath $log -Append
                if($LASTEXITCODE -ne 0){throw 'Bridge tests failed. No binaries accepted.'}
                $env:CGO_ENABLED='0';$env:GOARCH='amd64'
                foreach($os in @('windows','linux')) {
                    $env:GOOS=$os;$name=if($os -eq 'windows'){'school-bridge-windows-x64.exe'}else{'school-bridge-linux-amd64'}
                    & go build -trimpath '-ldflags=-s -w' -o (Join-Path $output $name) . 2>&1 | Tee-Object -FilePath $log -Append
                    if($LASTEXITCODE -ne 0){throw "Bridge build failed: $os"}
                }
            } finally {$env:GOOS=$oldOS;$env:GOARCH=$oldArch;$env:CGO_ENABLED=$oldCGO;Pop-Location}
        }
    }
    $report.buildSucceeded=$true
    Write-Host ('Build finished: '+$output)
    Write-Warning 'Build success does not prove phone/LAN compatibility or independent offline/cloud replication. Read README_AR.md before testing.'
} catch {
    $report.error=$_.Exception.Message
    throw
} finally {
    $report.finishedUtc=[DateTime]::UtcNow.ToString('o')
    [IO.File]::WriteAllText((Join-Path $output 'BUILD_RESULT.json'),($report|ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
    foreach($name in $savedEnvironment.Keys){[Environment]::SetEnvironmentVariable($name,$savedEnvironment[$name],'Process')}
    Pop-Location
}
