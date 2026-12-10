param([Parameter(Mandatory=$true)][string]$Fixture,
      [string]$SetupExecutable='', [string]$ReportDirectory='',
      [int]$ExpectedClientRelease=1, [int]$ExpectedSyncRelease=1)
$ErrorActionPreference='Stop'
$project=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$Fixture=[IO.Path]::GetFullPath($Fixture)
if(!$Fixture.StartsWith((Join-Path $project 'artifacts\SchoolSetup\SourceFree-'),[StringComparison]::OrdinalIgnoreCase)){throw 'Only an existing synthetic source-free fixture is allowed'}
$schoolRoot=Join-Path $Fixture 'artifacts\LocalHost435\SCH-QASETUP'
$config=Get-Content (Join-Path $schoolRoot 'host.json') -Raw|ConvertFrom-Json
if($config.schoolId -ne 'SCH-QASETUP' -or $config.home -ne $schoolRoot){throw 'Wrong synthetic identity'}
if(Test-Path (Join-Path $schoolRoot 'postgres-data\postmaster.pid')){throw 'Test database must be stopped before update'}
$reportDir=if($ReportDirectory){[IO.Path]::GetFullPath($ReportDirectory)}else{Join-Path $project 'artifacts\SchoolSetup\Release1'}
$setup=if($SetupExecutable){[IO.Path]::GetFullPath($SetupExecutable)}else{Join-Path $reportDir 'Delivery\SchoolSetup.exe'}
foreach($path in @($reportDir,$setup)){if(!$path.StartsWith((Join-Path $project 'artifacts\SchoolSetup\'),[StringComparison]::OrdinalIgnoreCase)){throw 'Installer and report must stay inside SchoolSetup artifacts'}}
New-Item -ItemType Directory -Path $reportDir -Force|Out-Null
$before=@{}
foreach($file in Get-ChildItem -LiteralPath $schoolRoot -Recurse -File){$before[$file.FullName]=(Get-FileHash $file.FullName).Hash}
$update=Start-Process $setup -ArgumentList @('--update-application',('"'+$Fixture+'"'),'All') -WindowStyle Hidden -Wait -PassThru -RedirectStandardError (Join-Path $reportDir 'actual-update-error.log')
if($update.ExitCode -ne 0){throw ('Update failed: '+(Get-Content (Join-Path $reportDir 'actual-update-error.log') -Raw))}
foreach($file in $before.Keys){if((Get-FileHash -LiteralPath $file).Hash -ne $before[$file]){throw 'Update changed a school data/identity file'}}
$metadata=Get-Content (Join-Path $Fixture 'school-release.json') -Raw|ConvertFrom-Json
if($metadata.Components.Client.Number -ne $ExpectedClientRelease -or $metadata.Components.Sync.Number -ne $ExpectedSyncRelease){throw 'Release metadata not updated'}
$beforeCertificate=(Get-FileHash (Join-Path $schoolRoot 'bridge\school-connection.public.json')).Hash
$stopFile=Join-Path $schoolRoot 'console-stop.request'
if(Test-Path -LiteralPath $stopFile){Remove-Item -LiteralPath $stopFile}
$service=$null
try{
 $service=Start-Process (Join-Path $Fixture 'SchoolSetup.exe') -ArgumentList @('--console-service','SCH-QASETUP') -WindowStyle Hidden -PassThru -RedirectStandardError (Join-Path $reportDir 'actual-update-service-error.log')
 $ready=$false
 for($i=0;$i -lt 90;$i++){
  $service.Refresh();if($service.HasExited){throw 'Updated console service exited'}
  & (Join-Path $Fixture 'Dependencies\Node\node.exe') (Join-Path $Fixture 'Tools\SourceDelivery435\verify-local-connection435.cjs') (Join-Path $schoolRoot 'bridge\school-connection.public.json') --host-local 2> (Join-Path $reportDir 'actual-update-probe-error.log') | Set-Content (Join-Path $reportDir 'actual-update-health.json')
  if($LASTEXITCODE -eq 0){$ready=$true;break}
  Start-Sleep -Seconds 1
 }
 if(!$ready){throw 'Updated service did not become ready'}
 $health=Get-Content (Join-Path $reportDir 'actual-update-health.json') -Raw|ConvertFrom-Json
 if(!$health.schoolRegistered -or !$health.certificateVerified -or (Get-FileHash (Join-Path $schoolRoot 'bridge\school-connection.public.json')).Hash -ne $beforeCertificate){throw 'Existing school/certificate not preserved after startup'}
 $result=@{ok=$true;schoolFilesUnchangedDuringUpdate=$before.Count;existingRegistrationPreserved=$true;certificatePreserved=$true;newBackendReady=$true;actualInstallerUsed=$true;installerSha256=(Get-FileHash $setup).Hash.ToLowerInvariant();clientRelease=$metadata.Components.Client.Number;syncRelease=$metadata.Components.Sync.Number;scmTested=$false;fixture=$Fixture}
 [IO.File]::WriteAllText((Join-Path $reportDir 'actual-update-result.json'),($result|ConvertTo-Json),[Text.UTF8Encoding]::new($false))
 $result|ConvertTo-Json
}finally{
 if($service -and !$service.HasExited){[IO.File]::WriteAllText($stopFile,'test finished');if(!$service.WaitForExit(45000)){throw 'Test service failed graceful shutdown'};if($service.ExitCode -ne 0){throw 'Test service failed shutdown'}}
}
