[CmdletBinding()]
param([string]$LanIPv4,[string]$ExtractedFixture='',[switch]$ReuseEmptyTestCluster,
      [string]$SetupExecutable='artifacts\SchoolSetup\Delivery\SchoolSetup.exe',
      [string]$ResultFile='artifacts\SchoolSetup\SOURCE_FREE_RESULT.json')
$ErrorActionPreference='Stop'
$project=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$fixture=Join-Path $project ('artifacts\SchoolSetup\SourceFree-'+[Guid]::NewGuid().ToString('N'))
. (Join-Path $project 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$setup=Resolve-SchoolProjectPath435 -ProjectRoot $project -Path $SetupExecutable
$resultPath=Resolve-SchoolProjectPath435 -ProjectRoot $project -Path $ResultFile
if($ExtractedFixture){
 $fixture=[IO.Path]::GetFullPath($ExtractedFixture)
 if(!$fixture.StartsWith((Join-Path $project 'artifacts\SchoolSetup\SourceFree-'),[StringComparison]::OrdinalIgnoreCase)){throw 'Only an isolated extracted fixture is allowed.'}
 $extract=Start-Process $setup -ArgumentList @('--verify-package',('"'+$fixture+'"')) -WindowStyle Hidden -Wait -PassThru
}else{$extract=Start-Process $setup -ArgumentList @('--extract-test',('"'+$fixture+'"')) -WindowStyle Hidden -Wait -PassThru}
if($extract.ExitCode -ne 0){throw 'Single-file extraction or verification failed.'}
if(Get-ChildItem $fixture -Recurse -File -Include '*.csproj','*.sln'){throw 'Installer carried project source.'}
if(!$ReuseEmptyTestCluster -and (Get-ChildItem $fixture -Recurse -File -Include '*.db3','*.private','*.pem')){throw 'Installer carried existing school state.'}
$env:PATH=(Join-Path $fixture 'Dependencies\Node')+';'+$env:PATH
. (Join-Path $fixture 'Tools\SourceDelivery435\LocalHostRuntime435.ps1')
$ports=Select-SchoolLocalPorts435 -ReservedPorts @(Get-NetTCPConnection -State Listen|ForEach-Object {[int]$_.LocalPort})
$id='SCH-QASETUP';$fixtureHost=Join-Path $fixture ('artifacts\LocalHost435\'+$id)
if($ReuseEmptyTestCluster){
 if(!$ExtractedFixture){throw 'An explicitly isolated test fixture is required to resume.'}
 $previous=Get-Content (Join-Path $fixtureHost 'host.json') -Raw|ConvertFrom-Json
 if($previous.schoolId -ne $id -or $previous.home -ne $fixtureHost){throw 'Wrong test identity.'}
 $ports=@{DatabasePort=[int]$previous.databasePort;ApiPort=[int]$previous.apiPort;TlsPort=[int]$previous.tlsPort}
 if(Test-Path (Join-Path $fixtureHost 'console-stop.request')){Remove-Item -LiteralPath (Join-Path $fixtureHost 'console-stop.request')}
 # The HTTP test asserts SCHOOL_NOT_REGISTERED before creating any fixture data.
}else{& (Join-Path $fixture 'Deployment\Hybrid435\Initialize-LocalSchool435.ps1') -SchoolId $id -LanIPv4 $LanIPv4 -PgBin (Join-Path $fixture 'Dependencies\PostgreSQL\bin') -PublishedBackend (Join-Path $fixture 'artifacts\Build435\Runtime\Backend') -BridgeExe (Join-Path $fixture 'DistributionTools\school-bridge-windows-x64.exe') -HostRoot $fixtureHost -AcceptPreviewLimits @ports}
$config=Join-Path $fixtureHost 'bridge\local-host.json';$value=Get-Content $config -Raw|ConvertFrom-Json;$value.listen='0.0.0.0:'+$ports.TlsPort
[IO.File]::WriteAllText($config,($value|ConvertTo-Json -Depth 8),[Text.UTF8Encoding]::new($false))
$publicFile=Join-Path $fixtureHost 'bridge\school-connection.public.json'
$before=(Get-FileHash $publicFile).Hash
$child=$null
function StartFixture {
 $script:child=Start-Process (Join-Path $fixture 'SchoolSetup.exe') -ArgumentList @('--console-service',$id) -WindowStyle Hidden -PassThru -RedirectStandardError (Join-Path $fixtureHost 'console-error.log')
 for($i=0;$i -lt 90;$i++){
  $script:child.Refresh();if($script:child.HasExited){throw 'Console service stopped during startup.'}
  if(Get-NetTCPConnection -LocalPort $ports.TlsPort -State Listen -ErrorAction SilentlyContinue){return}
  Start-Sleep -Seconds 1
 }
 throw 'Console service startup timeout.'
}
function StopFixture {
 if($script:child -and !$script:child.HasExited){
  [IO.File]::WriteAllText((Join-Path $fixtureHost 'console-stop.request'),'test complete')
  if(!$script:child.WaitForExit(45000)){throw 'Console service failed graceful shutdown; inspect this isolated fixture.'}
  if($script:child.ExitCode -ne 0){throw 'Console service reported a failed shutdown.'}
 }
 if(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue|Where-Object {$_.LocalPort -in @($ports.DatabasePort,$ports.ApiPort,$ports.TlsPort)}){throw 'A fixture port remained open after service shutdown.'}
}
try {
 StartFixture
 & node (Join-Path $project 'Tests\SchoolSetup\source-free-integration.cjs') $fixtureHost
 if($LASTEXITCODE -ne 0){throw 'Source-free HTTPS integration failed.'}
 StopFixture
 Remove-Item -LiteralPath (Join-Path $fixtureHost 'console-stop.request')
 StartFixture
 $r=Test-SchoolLocalReady435 -ProjectRoot $fixture -HostRoot $fixtureHost -HostLocal
 if(!$r.schoolRegistered -or (Get-FileHash $publicFile).Hash -ne $before){throw 'Restart did not preserve the registered school and certificate.'}
 $duplicate=$false
 try{& (Join-Path $fixture 'Deployment\Hybrid435\Initialize-LocalSchool435.ps1') -SchoolId $id -LanIPv4 $LanIPv4 -PgBin (Join-Path $fixture 'Dependencies\PostgreSQL\bin') -PublishedBackend (Join-Path $fixture 'artifacts\Build435\Runtime\Backend') -BridgeExe (Join-Path $fixture 'DistributionTools\school-bridge-windows-x64.exe') -HostRoot $fixtureHost -AcceptPreviewLimits @ports}catch{if($_.Exception.Message -like '*Target folder exists*'){$duplicate=$true}else{throw}}
 if(!$duplicate -or (Get-FileHash $publicFile).Hash -ne $before){throw 'Duplicate initialization guard failed.'}
 # A second synthetic bridge must get a different authority and TLS key.
 $other=Join-Path $fixture 'artifacts\SecondSyntheticBridge'
 & (Join-Path $fixture 'DistributionTools\school-bridge-windows-x64.exe') init --school SCH-QASECOND --lan-ip $LanIPv4 --port ($ports.TlsPort+1) --out $other
 if($LASTEXITCODE -ne 0){throw 'Second certificate generation failed.'}
 $p1=Get-Content $publicFile -Raw|ConvertFrom-Json;$p2=Get-Content (Join-Path $other 'school-connection.public.json') -Raw|ConvertFrom-Json
 if($p1.certificateSha256 -eq $p2.certificateSha256 -or $p1.authorityId -eq $p2.authorityId){throw 'School identity isolation failed.'}
 $report=@{ok=$true;fixture=$fixture;sourceRequired=$false;restartPreservedSchool=$true;duplicateInitRefused=$true;distinctSchoolCertificates=$true;scmTested=$false;firewallTested=$false;phoneTested=$false;checkedUtc=[DateTime]::UtcNow.ToString('o')}
 [IO.File]::WriteAllText($resultPath,($report|ConvertTo-Json),[Text.UTF8Encoding]::new($false))
 $report|ConvertTo-Json
}finally{StopFixture}
