[CmdletBinding(SupportsShouldProcess=$true)]
param(
    [Parameter(Mandatory=$true)][string]$UnsignedBundle,
    [Parameter(Mandatory=$true)][string]$KeyStorePath,
    [Parameter(Mandatory=$true)][string]$KeyAlias,
    [Parameter(Mandatory=$true)][string]$ExpectedUploadCertificateSha256,
    [Parameter(Mandatory=$true)][ValidateRange(1,2100000000)][int]$LastPublishedVersionCode,
    [Parameter(Mandatory=$true)][string]$JavaDirectory,
    [Parameter(Mandatory=$true)][string]$BundleToolPath,
    [string]$StorePasswordEnvironment='SCHOOL_ANDROID_UPLOAD_STOREPASS',
    [string]$KeyPasswordEnvironment='SCHOOL_ANDROID_UPLOAD_KEYPASS',
    [string]$OutputBundle=''
)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$unsigned=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $UnsignedBundle
if(!(Test-Path -LiteralPath $unsigned -PathType Leaf) -or [IO.Path]::GetExtension($unsigned) -ne '.aab'){throw 'An existing reviewed unsigned AAB is required.'}
$keystore=[IO.Path]::GetFullPath($KeyStorePath)
if(!(Test-Path -LiteralPath $keystore -PathType Leaf)){throw 'The original Google Play upload keystore is missing. No replacement key was generated.'}
if($KeyAlias -match '[\r\n]' -or !$KeyAlias.Trim()){throw 'The original upload key alias is required.'}
if($KeyAlias -ieq 'androiddebugkey'){throw 'An Android Debug key cannot sign a Google Play store update.'}
$expected=$ExpectedUploadCertificateSha256.Replace(':','').ToLowerInvariant()
if($expected -notmatch '^[a-f0-9]{64}$'){throw 'Use the SHA-256 upload certificate fingerprint from Google Play App integrity.'}
foreach($name in @($StorePasswordEnvironment,$KeyPasswordEnvironment)){if($name -notmatch '^[A-Za-z_][A-Za-z0-9_]*$'){throw 'Password environment variable names must be plain identifiers.'}}
if(![Environment]::GetEnvironmentVariable($StorePasswordEnvironment,'Process')){throw 'Set the upload keystore password in the requested local environment variable; do not put it in source or chat.'}
if(![Environment]::GetEnvironmentVariable($KeyPasswordEnvironment,'Process')){$KeyPasswordEnvironment=$StorePasswordEnvironment}
$java=Join-Path $JavaDirectory 'bin\java.exe';$keytool=Join-Path $JavaDirectory 'bin\keytool.exe';$jarsigner=Join-Path $JavaDirectory 'bin\jarsigner.exe'
foreach($file in @($java,$keytool,$jarsigner,$BundleToolPath)){if(!(Test-Path -LiteralPath $file -PathType Leaf)){throw 'The JDK tools and Android bundletool.jar paths must exist.'}}
$buildReport=Join-Path ([IO.Path]::GetDirectoryName($unsigned)) 'BUILD_RESULT.json'
if(!(Test-Path -LiteralPath $buildReport -PathType Leaf)){throw 'Keep the unsigned bundle beside its verified BUILD_RESULT.json.'}
$build=Get-Content -LiteralPath $buildReport -Raw|ConvertFrom-Json
if(!$build.buildSucceeded -or !$build.unsigned -or $build.target -ne 'AndroidStoreUnsigned' -or $build.applicationId -cne 'com.alhumairi.schoolmanagement' -or $build.bundleSha256 -ne (Get-FileHash -LiteralPath $unsigned -Algorithm SHA256).Hash.ToLowerInvariant()){throw 'Unsigned bundle hash or original application build identity does not match its build report.'}
$contentReport=Join-Path ([IO.Path]::GetDirectoryName($unsigned)) 'STORE_BUNDLE_VERIFIED.json'
if(!(Test-Path -LiteralPath $contentReport -PathType Leaf)){throw 'Run Verify-AndroidStore445.ps1 against the actual unsigned bundle before signing.'}
$content=Get-Content -LiteralPath $contentReport -Raw|ConvertFrom-Json
if(!$content.ok -or !$content.unsigned -or !$content.bundletoolValidated -or $content.bundleSha256 -ne $build.bundleSha256 -or $content.applicationId -cne $build.applicationId){throw 'The bundle contents were not verified against the reviewed source.'}
$listing=@(& $keytool '-J-Duser.language=en' '-J-Duser.country=US' '-list' '-v' '-keystore' $keystore '-alias' $KeyAlias '-storepass:env' $StorePasswordEnvironment 2>&1)
if($LASTEXITCODE -ne 0){throw 'The original upload keystore/alias could not be read. No password or private key was written to logs.'}
$listingText=$listing -join "`n"
if($listingText -notmatch 'PrivateKeyEntry'){throw 'The selected alias has no private signing key.'}
if($listingText -match '(?i)CN\s*=\s*Android Debug' -or $KeyAlias -ieq 'androiddebugkey'){throw 'An Android Debug key cannot sign a Google Play store update.'}
$match=[regex]::Match($listingText,'SHA256:\s*([0-9A-Fa-f:]+)')
if(!$match.Success -or $match.Groups[1].Value.Replace(':','').ToLowerInvariant() -ne $expected){throw 'The key certificate does not match the independently supplied Google Play upload certificate fingerprint.'}
$manifestText=@(& $java '-jar' $BundleToolPath 'dump' 'manifest' ('--bundle='+$unsigned) 2>&1)
if($LASTEXITCODE -ne 0){throw 'bundletool could not inspect the AAB manifest.'}
$manifestXml=$manifestText -join "`n";$start=$manifestXml.IndexOf('<manifest');$end=$manifestXml.LastIndexOf('</manifest>')
if($start -lt 0 -or $end -lt $start){throw 'The AAB manifest could not be decoded.'}
[xml]$manifest=$manifestXml.Substring($start,$end-$start+'</manifest>'.Length)
$ns='http://schemas.android.com/apk/res/android'
$version=[int]$manifest.manifest.GetAttribute('versionCode',$ns)
if($manifest.manifest.GetAttribute('package') -cne 'com.alhumairi.schoolmanagement' -or $version -ne [int]$build.applicationVersion){throw 'The actual AAB application ID/version differs from the reviewed build.'}
if($version -le $LastPublishedVersionCode){throw 'The bundle versionCode must exceed the latest versionCode already used in Google Play. Build a reviewed new version; do not rename the bundle to hide this.'}
if($manifest.manifest.application.GetAttribute('debuggable',$ns) -eq 'true'){throw 'The AAB is debuggable and cannot be accepted as this Release artifact.'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$unsignedZip=[IO.Compression.ZipFile]::OpenRead($unsigned)
try{if(@($unsignedZip.Entries|Where-Object {$_.FullName -match '^META-INF/[^/]+\.(SF|RSA|DSA|EC)$'}).Count){throw 'The supplied bundle already has a signer; this tool never replaces signatures.'}}finally{$unsignedZip.Dispose()}
if(!$OutputBundle){$OutputBundle=Join-Path ([IO.Path]::GetDirectoryName($unsigned)) ('school-'+$version+'-release-UPLOAD-SIGNED.aab')}
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputBundle -Area 'artifacts'
if(Test-Path -LiteralPath $output){throw 'The output already exists; no existing signed bundle is overwritten.'}
if(!$PSCmdlet.ShouldProcess($output,'Sign the reviewed AAB with the original matching Google Play upload key')){return}
$temporary=$output+'.pending-'+[Guid]::NewGuid().ToString('N')+'.aab'
$complete=$false
try{
 # Password values stay in the process environment. They never appear in the
 # command line, report, temporary file or output. apksigner is not used on AAB.
 $sign=@(& $jarsigner '-J-Duser.language=en' '-J-Duser.country=US' '-keystore' $keystore '-storepass:env' $StorePasswordEnvironment '-keypass:env' $KeyPasswordEnvironment '-digestalg' 'SHA-256' '-signedjar' $temporary $unsigned $KeyAlias 2>&1)
 if($LASTEXITCODE -ne 0){throw 'AAB signing failed; original input and key were retained.'}
 $verification=@(& $jarsigner '-J-Duser.language=en' '-J-Duser.country=US' '-verify' '-strict' '-verbose' '-keystore' $keystore '-storepass:env' $StorePasswordEnvironment $temporary $KeyAlias 2>&1)
 if($LASTEXITCODE -ne 0 -or ($verification -join "`n") -notmatch 'jar verified'){throw 'Strict signature verification against the original keystore alias failed.'}
 $signedCertificate=@(& $keytool '-J-Duser.language=en' '-J-Duser.country=US' '-printcert' '-jarfile' $temporary 2>&1)
 if($LASTEXITCODE -ne 0){throw 'The final AAB signer certificate could not be read.'}
 $signedFingerprint=[regex]::Match(($signedCertificate -join "`n"),'SHA256:\s*([0-9A-Fa-f:]+)')
 if(!$signedFingerprint.Success -or $signedFingerprint.Groups[1].Value.Replace(':','').ToLowerInvariant() -ne $expected){throw 'The final AAB signer does not match the provided Google Play upload certificate.'}
 $bundleCheck=@(& $java '-jar' $BundleToolPath 'validate' ('--bundle='+$temporary) 2>&1)
 if($LASTEXITCODE -ne 0){throw 'The signed bundle did not pass bundletool validation.'}
 function EntryHash445($entry){$stream=$entry.Open();$hash=[Security.Cryptography.SHA256]::Create();try{return [BitConverter]::ToString($hash.ComputeHash($stream))}finally{$stream.Dispose();$hash.Dispose()}}
 $left=[IO.Compression.ZipFile]::OpenRead($unsigned);$right=[IO.Compression.ZipFile]::OpenRead($temporary)
 try{
  foreach($zip in @($left,$right)){if(@($zip.Entries|Group-Object FullName|Where-Object {$_.Count -gt 1}).Count){throw 'Duplicate ZIP entries are not accepted.'}}
  foreach($entry in $left.Entries){if($entry.FullName -eq 'META-INF/MANIFEST.MF'){continue};$signed=$right.GetEntry($entry.FullName);if(!$signed -or $entry.Length -ne $signed.Length -or (EntryHash445 $entry) -ne (EntryHash445 $signed)){throw 'Signing changed application content; the result was not accepted.'}}
  foreach($entry in $right.Entries){if(!$left.GetEntry($entry.FullName) -and $entry.FullName -notmatch '^META-INF/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC))$'){throw 'Signing introduced unexpected application content.'}}
 }finally{$left.Dispose();$right.Dispose()}
 Move-Item -LiteralPath $temporary -Destination $output
 $complete=$true
 $report=[ordered]@{applicationId='com.alhumairi.schoolmanagement';applicationVersion=$version;unsignedBundleSha256=$build.bundleSha256;signedBundleSha256=(Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash.ToLowerInvariant();uploadCertificateSha256=$expected;matchesProvidedPlayUploadCertificate=$true;lastPublishedVersionCodeProvided=$LastPublishedVersionCode;strictSignatureVerified=$true;bundletoolValidated=$true;applicationPayloadUnchanged=$true;googlePlayUploaded=$false;googlePlayAcceptanceConfirmed=$false;schoolDataModified=$false;privateKeyCopied=$false;passwordsRecorded=$false;finishedUtc=[DateTime]::UtcNow.ToString('o')}
 [IO.File]::WriteAllText(($output+'.verification.json'),($report|ConvertTo-Json -Depth 5),[Text.UTF8Encoding]::new($false))
 Write-Output ('Signed bundle verified locally: '+$output)
}finally{if(!$complete -and (Test-Path -LiteralPath $temporary -PathType Leaf)){Remove-Item -LiteralPath $temporary -Force}}
