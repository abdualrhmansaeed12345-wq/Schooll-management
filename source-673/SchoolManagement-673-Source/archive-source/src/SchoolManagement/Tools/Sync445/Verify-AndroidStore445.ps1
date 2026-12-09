[CmdletBinding()]
param(
 [string]$BuildOutput='artifacts\Build435\AndroidStore-440',
 [string]$JavaDirectory='C:\Program Files\Android\openjdk\jdk-21.0.8',
 [string]$AndroidSdkToolsDirectory=''
)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $BuildOutput -Area 'artifacts\Build435'
$build=Get-Content -LiteralPath (Join-Path $output 'BUILD_RESULT.json') -Raw|ConvertFrom-Json
if(!$build.buildSucceeded -or $build.target -ne 'AndroidStoreUnsigned'){throw 'Complete the unsigned Release build first.'}
$bundle=Join-Path $output ('school-'+$build.applicationVersion+'-release-UNSIGNED.aab')
$java=Join-Path $JavaDirectory 'bin\java.exe'
if(!$AndroidSdkToolsDirectory){
 $properties=Get-Content -LiteralPath (Join-Path $output 'obj\Release\net10.0-android36.0\build.props')
 $version=($properties|Where-Object {$_ -like 'androidnetsdkversion=*'}) -replace '^androidnetsdkversion=',''
 if($version -notmatch '^\d+\.\d+\.\d+$'){throw 'The actual Android SDK pack version is missing.'}
 $dotnetRoot=Split-Path -Parent (Get-Command dotnet).Source
 $AndroidSdkToolsDirectory=Join-Path $dotnetRoot ('packs\Microsoft.Android.Sdk.Windows\'+$version+'\tools')
}
$bundletool=Join-Path $AndroidSdkToolsDirectory 'bundletool.jar'
foreach($file in @($java,$bundletool,(Join-Path $AndroidSdkToolsDirectory 'K4os.Compression.LZ4.dll'))){if(!(Test-Path -LiteralPath $file -PathType Leaf)){throw 'The installed JDK and matching .NET Android SDK tools are required.'}}
$validation=@(& $java '-jar' $bundletool 'validate' ('--bundle='+$bundle) 2>&1)
if($LASTEXITCODE -ne 0){throw 'The unsigned AAB did not pass official bundletool validation.'}
$decoded=@(& $java '-jar' $bundletool 'dump' 'manifest' ('--bundle='+$bundle) 2>&1)
if($LASTEXITCODE -ne 0){throw 'The actual AAB manifest could not be decoded.'}
[IO.File]::WriteAllText((Join-Path $output 'manifest.decoded.xml'),($decoded -join "`n"),[Text.UTF8Encoding]::new($false))
$probe=Join-Path $output 'verifier'
$obj=(Join-Path $probe 'obj').Replace('\','/')+'/'
$bin=(Join-Path $probe 'bin').Replace('\','/')+'/'
& dotnet build (Join-Path $PSScriptRoot 'AndroidStoreVerifier\AndroidStoreVerifier.csproj') '-c' 'Release' ('-p:AndroidSdkToolsDirectory='+$AndroidSdkToolsDirectory) ('-p:BaseIntermediateOutputPath='+$obj) ('-p:MSBuildProjectExtensionsPath='+$obj) ('-p:BaseOutputPath='+$bin) '-p:UseSharedCompilation=false' '-nr:false' '--verbosity' 'minimal'
if($LASTEXITCODE -ne 0){throw 'The package/source verifier could not be built.'}
& dotnet (Join-Path $probe 'bin\Release\net10.0\AndroidStoreVerifier.dll') $root $output
if($LASTEXITCODE -ne 0){throw 'AAB contents/source verification failed.'}
$reportPath=Join-Path $output 'STORE_BUNDLE_VERIFIED.json'
$report=Get-Content -LiteralPath $reportPath -Raw|ConvertFrom-Json
$report|Add-Member -NotePropertyName bundletoolValidated -NotePropertyValue $true -Force
$report|Add-Member -NotePropertyName bundletoolSha256 -NotePropertyValue (Get-FileHash -LiteralPath $bundletool -Algorithm SHA256).Hash.ToLowerInvariant() -Force
[IO.File]::WriteAllText($reportPath,($report|ConvertTo-Json -Depth 8),[Text.UTF8Encoding]::new($false))
