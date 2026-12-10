[CmdletBinding()]
param([string]$OutputRoot='artifacts\Build435\AndroidStore-440',[string]$SchoolId='')
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
. (Join-Path $root 'Tools\SourceDelivery435\BuildProfile440.ps1')
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputRoot -Area 'artifacts\Build435'
if(Test-Path -LiteralPath $output){throw 'Choose a new output directory; an existing bundle or build is never overwritten.'}
if(!(Get-Command dotnet -ErrorAction SilentlyContinue)){throw 'The .NET SDK and Android workload are required.'}
if(([IO.DriveInfo]::new([IO.Path]::GetPathRoot($output))).AvailableFreeSpace -lt 2GB){throw 'At least 2 GiB of free project-drive space is required.'}
$profile=Get-SchoolBuildProfile440 -ProjectRoot $root -SchoolId $SchoolId
if(!$profile){throw 'Select the existing school public profile before creating this school-specific bundle.'}
[xml]$project=Get-Content -LiteralPath (Join-Path $root 'SchoolManagement.Mobile.csproj') -Raw
$base=$project.Project.PropertyGroup|Where-Object {$_.ApplicationVersion}|Select-Object -First 1
if([string]$base.ApplicationId -cne 'com.alhumairi.schoolmanagement'){throw 'The original application identity must be retained.'}
New-Item -ItemType Directory -Path $output -Force|Out-Null
$profileCopy=Join-Path $output 'school-connection.public.json'
Copy-Item -LiteralPath $profile.Path -Destination $profileCopy
if((Get-SchoolPublicProfileHash440 $profileCopy) -ne $profile.Sha256){throw 'The public school profile changed while being copied.'}
$obj=(Join-Path $output 'obj').Replace('\','/')+'/'
$bin=(Join-Path $output 'bin').Replace('\','/')+'/'
$state=Join-Path $root 'artifacts\ToolState435'
$environment=@{TEMP=(Join-Path $output 'temp');TMP=(Join-Path $output 'temp');DOTNET_CLI_HOME=(Join-Path $state 'dotnet');NUGET_PACKAGES=(Join-Path $state 'nuget-packages');NUGET_HTTP_CACHE_PATH=(Join-Path $state 'nuget-http');NUGET_PLUGINS_CACHE_PATH=(Join-Path $state 'nuget-plugins');DOTNET_CLI_TELEMETRY_OPTOUT='1';DOTNET_SKIP_FIRST_TIME_EXPERIENCE='1';DOTNET_CLI_WORKLOAD_UPDATE_NOTIFY_DISABLE='true';DOTNET_NOLOGO='1'}
$saved=@{};foreach($key in $environment.Keys){$saved[$key]=[Environment]::GetEnvironmentVariable($key,'Process')}
$report=[ordered]@{target='AndroidStoreUnsigned';source=$root;output=$output;applicationId=[string]$base.ApplicationId;applicationVersion=[string]$base.ApplicationVersion;applicationDisplayVersion=[string]$base.ApplicationDisplayVersion;configuration='Release';buildSucceeded=$false;unsigned=$true;storeUploadReady=$false;productionSigningVerified=$false;publicSchoolId=$profile.SchoolId;publicProfileSha256=$profile.Sha256;installed=$false;schoolDataModified=$false;physicalDeviceTested=$false;startedUtc=[DateTime]::UtcNow.ToString('o')}
Push-Location $root
try{
 foreach($key in $environment.Keys){if($key -notmatch '^DOTNET_(CLI_TELEMETRY|SKIP_FIRST|CLI_WORKLOAD|NOLOGO)'){New-Item -ItemType Directory -Path $environment[$key] -Force|Out-Null};[Environment]::SetEnvironmentVariable($key,$environment[$key],'Process')}
 # The inspected .NET Android SDK signs the ordinary command-line Build even
 # with AndroidKeyStore=false (using its debug key). BuildApk + _CopyPackage in
 # IDE build mode creates/copies the real Release AAB without invoking _Sign.
 $arguments=@('msbuild',(Join-Path $root 'SchoolManagement.Mobile.csproj'),'-restore','-t:BuildApk,_CopyPackage','-p:Configuration=Release','-p:SchoolDesktop=false','-p:SchoolDesktopQA=false','-p:BuildingInsideVisualStudio=true','-p:AndroidPackageFormats=aab','-p:AndroidKeyStore=false',('-p:SchoolLocalProfile435='+$profileCopy),('-p:BaseIntermediateOutputPath='+$obj),('-p:MSBuildProjectExtensionsPath='+$obj),('-p:BaseOutputPath='+$bin),'-p:UseSharedCompilation=false','-nr:false','-verbosity:minimal')
 $previous=$ErrorActionPreference
 try{$ErrorActionPreference='Continue';& dotnet @arguments 2>&1|Tee-Object -FilePath (Join-Path $output 'build.log');$code=$LASTEXITCODE}finally{$ErrorActionPreference=$previous}
 if($code -ne 0){throw 'Unsigned Release AAB build failed; inspect build.log. No store signing or deployment was performed.'}
 $bundles=@(Get-ChildItem -LiteralPath (Join-Path $output 'bin\Release') -Recurse -File -Filter '*.aab')
 if($bundles.Count -ne 1 -or $bundles[0].Name -ne 'com.alhumairi.schoolmanagement.aab'){throw 'Expected exactly one original-identity unsigned Release AAB.'}
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::OpenRead($bundles[0].FullName)
 try{
  if(@($zip.Entries|Where-Object {$_.FullName -match '^META-INF/[^/]+\.(SF|RSA|DSA|EC)$'}).Count){throw 'The bundle unexpectedly contains a signer. It cannot be labelled unsigned.'}
  foreach($entry in @('BundleConfig.pb','base/manifest/AndroidManifest.xml','base/dex/classes.dex')){if(!$zip.GetEntry($entry)){throw ('Incomplete AAB: '+$entry)}}
 }finally{$zip.Dispose()}
 $destination=Join-Path $output ('school-'+$base.ApplicationVersion+'-release-UNSIGNED.aab')
 Copy-Item -LiteralPath $bundles[0].FullName -Destination $destination
 $report.bundle=$destination;$report.bundleSha256=(Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash.ToLowerInvariant();$report.bundleBytes=(Get-Item -LiteralPath $destination).Length;$report.buildSucceeded=$true
 Write-Output ('Unsigned Release AAB prepared: '+$destination)
 Write-Warning 'Not ready for Google Play upload: the original upload key, Play certificate fingerprint and latest uploaded versionCode must still be verified.'
}catch{$report.error=$_.Exception.Message;throw}
finally{
 $report.finishedUtc=[DateTime]::UtcNow.ToString('o')
 [IO.File]::WriteAllText((Join-Path $output 'BUILD_RESULT.json'),($report|ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
 foreach($key in $saved.Keys){[Environment]::SetEnvironmentVariable($key,$saved[$key],'Process')};Pop-Location
}
