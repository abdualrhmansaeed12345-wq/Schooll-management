[CmdletBinding()]
param([ValidateSet('Prepare','Start','CopyProfile','Test')][string]$Action='Prepare',[string]$SchoolId='',[string]$LanIPv4='',[switch]$CheckOnly)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
. (Join-Path $PSScriptRoot 'LocalHostRuntime435.ps1')
$pg=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'Dependencies\PostgreSQL\bin'
$bridge=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'DistributionTools\school-bridge-windows-x64.exe'
$updatedBridge=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'artifacts\Network437\Binaries\school-bridge-windows-x64.exe'
if(Test-Path -LiteralPath $updatedBridge -PathType Leaf){$bridge=$updatedBridge}
$pgReady=@('initdb.exe','pg_ctl.exe','psql.exe','createdb.exe' | Where-Object {!(Test-Path -LiteralPath (Join-Path $pg $_) -PathType Leaf)}).Count -eq 0
$backend='';$backendIssue=''
try{$build=Find-SchoolPreparedBuild435 -ProjectRoot $root -Target BackendWindows;$backend=Join-Path $build 'Backend';if(!(Test-Path -LiteralPath (Join-Path $backend 'SchoolManagement.SyncApi.exe') -PathType Leaf)){throw 'The local backend build is incomplete.'}}catch{$backendIssue=$_.Exception.Message;$backend=''}
$configured=@()
$hostArea=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'artifacts\LocalHost435'
$selectedFile=Join-Path $hostArea 'selected-school.json'
if(Test-Path -LiteralPath $hostArea -PathType Container){
 foreach($item in (Get-ChildItem -LiteralPath $hostArea -Directory)){
  if($item.Name -notmatch '^SCH-[A-Z2-9]{6,24}$'){continue}
  $safe=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $item.FullName -Area 'artifacts\LocalHost435'
  if((Test-Path -LiteralPath (Join-Path $safe 'host.json')) -and (Test-Path -LiteralPath (Join-Path $safe 'postgres-data\PG_VERSION')) -and (Test-Path -LiteralPath (Join-Path $safe 'bridge\school-connection.public.json'))){$configured+=$item.Name}
 }
}
if($CheckOnly){[pscustomobject]@{project=$root;backendReady=[bool]$backend;backend=$backend;backendIssue=$backendIssue;postgresRuntimeReady=$pgReady;expectedPostgresBin=$pg;bridgeReady=(Test-Path -LiteralPath $bridge -PathType Leaf);databaseCreated=($configured.Count -gt 0);configuredSchools=$configured;serviceStarted=$null;serviceCheck='Use Test-This-Local-Connection.cmd to verify live HTTPS';cloudReplicaReady=$false}|ConvertTo-Json -Depth 4;return}
if(!$SchoolId -and $Action -ne 'Prepare' -and (Test-Path -LiteralPath $selectedFile)){
 $selected=Get-Content -LiteralPath $selectedFile -Raw -Encoding UTF8|ConvertFrom-Json
 if($selected.schoolId -in $configured){$SchoolId=$selected.schoolId}
}
if(!$SchoolId -and $Action -ne 'Prepare' -and $configured.Count -eq 1){$SchoolId=$configured[0]}
if($Action -eq 'Prepare'){
    if(!$backend){throw $backendIssue}
    if(!$pgReady){throw ('PostgreSQL runtime is missing INSIDE this project. Place the complete portable PostgreSQL runtime, including bin/lib/share, under '+(Join-Path $root 'Dependencies\PostgreSQL')+'. No other folder was inspected or modified.')}
}
if(!$SchoolId){$SchoolId=(Read-Host 'School code from the application, starting with SCH-').Trim().ToUpperInvariant()}
$SchoolId=$SchoolId.Trim().ToUpperInvariant()
if($SchoolId -notmatch '^SCH-[A-Z2-9]{6,24}$'){throw 'Invalid school code. Do not generate a different code; use the code shown by the school application.'}
$hostRoot=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path ('artifacts\LocalHost435\'+$SchoolId) -Area 'artifacts\LocalHost435'
if($Action -eq 'Prepare'){
    if(!(Get-Command node -ErrorAction SilentlyContinue)){throw 'Install Node.js to verify the school HTTPS certificate before setup. No database was created.'}
    if($SchoolId -in $configured){
        $existing=Get-Content -LiteralPath (Join-Path $hostRoot 'host.json') -Raw -Encoding UTF8|ConvertFrom-Json
        if($existing.schoolId -ne $SchoolId){throw 'Existing host identity mismatch. No data was changed.'}
        Write-Host 'Reusing the existing school service and its data.'
    }else{
        if(Test-Path -LiteralPath $hostRoot){throw 'A partial setup exists for this school. It was preserved; inspect its logs before continuing.'}
        if(!$LanIPv4){$LanIPv4=(Read-Host 'Actual IPv4 address of the computer on its school Wi-Fi network').Trim()}
        $reserved=@(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue|ForEach-Object {[int]$_.LocalPort})
        foreach($id in $configured){$other=Get-Content -LiteralPath (Join-Path $hostArea ($id+'\host.json')) -Raw -Encoding UTF8|ConvertFrom-Json;$reserved+=@([int]$other.databasePort,[int]$other.apiPort,[int]$other.tlsPort)}
        $ports=Select-SchoolLocalPorts435 -ReservedPorts $reserved
        Write-Host 'Preparing a new local school service. Existing schools will not be replaced or imported.'
        & (Join-Path $root 'Deployment\Hybrid435\Initialize-LocalSchool435.ps1') -SchoolId $SchoolId -LanIPv4 $LanIPv4 -PgBin $pg -PublishedBackend $backend -BridgeExe $bridge -HostRoot $hostRoot -AcceptPreviewLimits @ports
    }
    $ready=Start-SchoolLocalBackground435 -ProjectRoot $root -HostRoot $hostRoot
    [IO.File]::WriteAllText($selectedFile,(@{schoolId=$SchoolId}|ConvertTo-Json),[Text.UTF8Encoding]::new($false))
    $profile=Join-Path $hostRoot 'bridge\school-connection.public.json'
    $publicText=Get-Content -LiteralPath $profile -Raw -Encoding UTF8
    try{Set-Clipboard -Value $publicText;Write-Host 'Public connection profile copied. Paste it in the application local-network panel.'}catch{Write-Warning ('Clipboard is unavailable. Open and copy only: '+$profile)}
    Write-Host ('School service is running and its HTTPS identity was verified: '+$ready.localEndpoint)
    Write-Host ('Public connection file: '+$profile)
    if($ready.schoolRegistered){Write-Host 'The school is already registered. Existing records were preserved.'}
    else{Write-Host 'In the application: approve the pasted connection, test it, then choose Create school space using your existing manager account. The server is ready; registration has not yet been confirmed.'}
    Write-Host ('For phone access on the same Wi-Fi, run as administrator: powershell -File "'+(Join-Path $PSScriptRoot 'Allow-LocalSchoolPhones435.ps1')+'" -SchoolId '+$SchoolId)
}elseif($Action -eq 'Start'){
    $ready=Start-SchoolLocalBackground435 -ProjectRoot $root -HostRoot $hostRoot
    Write-Host ('School service is running: '+$ready.localEndpoint)
}elseif($Action -eq 'Test'){
    Test-SchoolLocalReady435 -ProjectRoot $root -HostRoot $hostRoot|ConvertTo-Json
}else{
    $profile=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $hostRoot 'bridge\school-connection.public.json') -Area 'artifacts\LocalHost435'
    if(!(Test-Path -LiteralPath $profile -PathType Leaf)){throw 'Public connection file does not exist. Complete preparation first.'}
    $text=Get-Content -LiteralPath $profile -Raw -Encoding UTF8
    $parsed=$text | ConvertFrom-Json
    if($parsed.schoolId -ne $SchoolId){throw 'Public connection file belongs to a different school.'}
    Set-Clipboard -Value $text
    Write-Host 'PUBLIC connection JSON copied. Paste it into the school local-network form. No password or private configuration was copied.'
}
