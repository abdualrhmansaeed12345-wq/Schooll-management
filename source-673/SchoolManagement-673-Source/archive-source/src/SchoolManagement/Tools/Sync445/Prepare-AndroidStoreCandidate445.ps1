[CmdletBinding(SupportsShouldProcess=$true)]
param(
 [Parameter(Mandatory=$true)][string]$UnsignedBundle,
 [Parameter(Mandatory=$true)][string]$ReferenceSignedBundle,
 [Parameter(Mandatory=$true)][string]$KeyStorePath,
 [Parameter(Mandatory=$true)][string]$KeyAlias,
 [Parameter(Mandatory=$true)][string]$ExpectedHistoricalCertificateSha256,
 [Parameter(Mandatory=$true)][string]$DpapiPasswordPath,
 [string]$JavaDirectory='C:\Program Files\Android\openjdk\jdk-21.0.8',
 [string]$BundleToolPath='C:\Program Files\dotnet\packs\Microsoft.Android.Sdk.Windows\36.1.69\tools\bundletool.jar',
 [string]$OutputBundle=''
)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
$unsigned=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $UnsignedBundle
$reference=[IO.Path]::GetFullPath($ReferenceSignedBundle)
$keystore=[IO.Path]::GetFullPath($KeyStorePath)
$protectedPassword=[IO.Path]::GetFullPath($DpapiPasswordPath)
$expected=$ExpectedHistoricalCertificateSha256.Replace(':','').ToLowerInvariant()
if($expected -notmatch '^[a-f0-9]{64}$'){throw 'An independently inspected historical AAB signer SHA-256 is required, not a claim about the current Play upload key.'}
if(!$KeyAlias.Trim() -or $KeyAlias -match '[\r\n]' -or $KeyAlias -ieq 'androiddebugkey'){throw 'A non-Debug historical upload alias is required.'}
$java=Join-Path $JavaDirectory 'bin\java.exe';$keytool=Join-Path $JavaDirectory 'bin\keytool.exe';$jarsigner=Join-Path $JavaDirectory 'bin\jarsigner.exe'
foreach($file in @($unsigned,$reference,$keystore,$protectedPassword,$java,$keytool,$jarsigner,$BundleToolPath)){if(!(Test-Path -LiteralPath $file -PathType Leaf)){throw 'The reviewed AAB, historical signed AAB, existing key, CurrentUser DPAPI blob and installed Java tools must exist.'}}
if([IO.Path]::GetExtension($unsigned) -ne '.aab' -or [IO.Path]::GetExtension($reference) -ne '.aab'){throw 'Both application inputs must be AAB files.'}
$folder=[IO.Path]::GetDirectoryName($unsigned)
$build=Get-Content -LiteralPath (Join-Path $folder 'BUILD_RESULT.json') -Raw|ConvertFrom-Json
$content=Get-Content -LiteralPath (Join-Path $folder 'STORE_BUNDLE_VERIFIED.json') -Raw|ConvertFrom-Json
$unsignedHash=(Get-FileHash -LiteralPath $unsigned -Algorithm SHA256).Hash.ToLowerInvariant()
if(!$build.buildSucceeded -or !$build.unsigned -or $build.target -ne 'AndroidStoreUnsigned' -or !$content.ok -or !$content.unsigned -or !$content.bundletoolValidated -or $build.configuration -ne 'Release' -or $build.applicationId -cne 'com.alhumairi.schoolmanagement' -or $content.applicationId -cne $build.applicationId -or $build.bundleSha256 -ne $unsignedHash -or $content.bundleSha256 -ne $unsignedHash){throw 'The unsigned Release bundle must match its completed build and actual-source/content verification.'}
function Certificate445([string]$bundle){
 $raw=@(& $keytool '-J-Duser.language=en' '-J-Duser.country=US' '-printcert' '-jarfile' $bundle 2>&1)
 if($LASTEXITCODE -ne 0){throw 'The public signer certificate could not be inspected.'}
 $text=$raw -join "`n";$match=[regex]::Match($text,'SHA256:\s*([0-9A-Fa-f:]+)')
 if(!$match.Success -or $text -match '(?i)CN\s*=\s*Android Debug'){throw 'A signed non-Debug historical AAB is required.'}
 return $match.Groups[1].Value.Replace(':','').ToLowerInvariant()
}
function Manifest445([string]$bundle){
 $raw=@(& $java '-jar' $BundleToolPath 'dump' 'manifest' ('--bundle='+$bundle) 2>&1)
 if($LASTEXITCODE -ne 0){throw 'The actual AAB manifest could not be decoded.'}
 $text=$raw -join "`n";$start=$text.IndexOf('<manifest');$end=$text.LastIndexOf('</manifest>')
 if($start -lt 0 -or $end -lt $start){throw 'Invalid decoded manifest.'}
 [xml]$xml=$text.Substring($start,$end-$start+'</manifest>'.Length)
 return $xml
}
$referenceCertificate=Certificate445 $reference
if($referenceCertificate -ne $expected){throw 'Historical reference certificate does not match the independently inspected historical fingerprint.'}
$manifest=Manifest445 $unsigned;$oldManifest=Manifest445 $reference;$ns='http://schemas.android.com/apk/res/android'
$version=[int]$manifest.manifest.GetAttribute('versionCode',$ns);$oldVersion=[int]$oldManifest.manifest.GetAttribute('versionCode',$ns)
if($manifest.manifest.GetAttribute('package') -cne $build.applicationId -or $oldManifest.manifest.GetAttribute('package') -cne $build.applicationId -or $version -ne [int]$build.applicationVersion -or $oldVersion -gt $version -or $manifest.manifest.application.GetAttribute('debuggable',$ns) -eq 'true'){throw 'Historical/current application identity or reviewed Release version differs.'}
if(!$OutputBundle){$OutputBundle=Join-Path $folder ('school-'+$version+'-release-CANDIDATE-'+$expected.Substring(0,8)+'-PLAY-UNVERIFIED.aab')}
$output=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $OutputBundle -Area 'artifacts'
if(Test-Path -LiteralPath $output){throw 'The candidate output already exists; no signed bundle is overwritten.'}
if(!$PSCmdlet.ShouldProcess($output,'Prepare a historically signed candidate; current Google Play upload certificate is unverified')){return}
$temporary=$output+'.pending-'+[Guid]::NewGuid().ToString('N')+'.aab'
$environmentName='SCHOOL_AAB_CANDIDATE_'+[Guid]::NewGuid().ToString('N')
$blob=$null;$plain=$null;$password=$null;$complete=$false
try{
 Add-Type -AssemblyName System.Security
 $blob=[IO.File]::ReadAllBytes($protectedPassword)
 $plain=[Security.Cryptography.ProtectedData]::Unprotect($blob,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)
 # The historical backup uses a UTF-8 password protected with CurrentUser DPAPI.
 # Decode only in process memory, pass its environment-variable NAME to Java,
 # clear byte buffers and remove the environment value in finally.
 $password=[Text.UTF8Encoding]::new($false,$true).GetString($plain)
 if(!$password -or $password.Contains([char]0)){throw 'The historical password protection/encoding is not supported; no password was printed or saved.'}
 [Environment]::SetEnvironmentVariable($environmentName,$password,'Process');$password=$null
 [Array]::Clear($plain,0,$plain.Length);$plain=$null
 $key=@(& $keytool '-J-Duser.language=en' '-J-Duser.country=US' '-list' '-v' '-keystore' $keystore '-alias' $KeyAlias '-storepass:env' $environmentName 2>&1)
 if($LASTEXITCODE -ne 0){throw 'The saved historical keystore could not be unlocked in memory.'}
 $keyText=$key -join "`n";$fingerprint=[regex]::Match($keyText,'SHA256:\s*([0-9A-Fa-f:]+)')
 if($keyText -notmatch 'PrivateKeyEntry' -or $keyText -match '(?i)CN\s*=\s*Android Debug' -or !$fingerprint.Success -or $fingerprint.Groups[1].Value.Replace(':','').ToLowerInvariant() -ne $expected){throw 'The actual saved private-key certificate differs from the historical AAB reference.'}
 $oldCheck=@(& $jarsigner '-J-Duser.language=en' '-J-Duser.country=US' '-verify' '-strict' '-verbose' '-keystore' $keystore '-storepass:env' $environmentName $reference $KeyAlias 2>&1)
 if($LASTEXITCODE -ne 0 -or ($oldCheck -join "`n") -notmatch 'jar verified' -or ($oldCheck -join "`n") -match 'unsigned entries'){throw 'Strict historical JAR signature verification against the actual matching key failed.'}
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::OpenRead($unsigned)
 try{if(@($zip.Entries|Where-Object {$_.FullName -match '^META-INF/[^/]+\.(SF|RSA|DSA|EC)$'}).Count){throw 'The input already has a signature; it will not be replaced.'}}finally{$zip.Dispose()}
 $sign=@(& $jarsigner '-J-Duser.language=en' '-J-Duser.country=US' '-keystore' $keystore '-storepass:env' $environmentName '-keypass:env' $environmentName '-digestalg' 'SHA-256' '-signedjar' $temporary $unsigned $KeyAlias 2>&1)
 if($LASTEXITCODE -ne 0){throw 'Candidate signing failed; original bundle/key were retained.'}
 $check=@(& $jarsigner '-J-Duser.language=en' '-J-Duser.country=US' '-verify' '-strict' '-verbose' '-keystore' $keystore '-storepass:env' $environmentName $temporary $KeyAlias 2>&1)
 if($LASTEXITCODE -ne 0 -or ($check -join "`n") -notmatch 'jar verified' -or ($check -join "`n") -match 'unsigned entries'){throw 'Strict candidate JAR signature verification failed.'}
 if((Certificate445 $temporary) -ne $expected){throw 'Candidate signer differs from the verified historical signer.'}
 $valid=@(& $java '-jar' $BundleToolPath 'validate' ('--bundle='+$temporary) 2>&1)
 if($LASTEXITCODE -ne 0){throw 'Signed candidate failed official bundletool validation.'}
 function EntryHash445($entry){$stream=$entry.Open();$hash=[Security.Cryptography.SHA256]::Create();try{return [BitConverter]::ToString($hash.ComputeHash($stream))}finally{$stream.Dispose();$hash.Dispose()}}
 $left=[IO.Compression.ZipFile]::OpenRead($unsigned);$right=[IO.Compression.ZipFile]::OpenRead($temporary)
 try{
  foreach($archive in @($left,$right)){if(@($archive.Entries|Group-Object FullName|Where-Object {$_.Count -gt 1}).Count){throw 'Duplicate ZIP entries are not accepted.'}}
  foreach($entry in $left.Entries){if($entry.FullName -eq 'META-INF/MANIFEST.MF'){continue};$signed=$right.GetEntry($entry.FullName);if(!$signed -or $entry.Length -ne $signed.Length -or (EntryHash445 $entry) -ne (EntryHash445 $signed)){throw 'Signing changed reviewed application content.'}}
  foreach($entry in $right.Entries){if(!$left.GetEntry($entry.FullName) -and $entry.FullName -notmatch '^META-INF/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC))$'){throw 'Signing added unexpected application content.'}}
 }finally{$left.Dispose();$right.Dispose()}
 Move-Item -LiteralPath $temporary -Destination $output;$complete=$true
 $report=[ordered]@{artifactKind='HistoricalUploadKeyCandidate';applicationId=$build.applicationId;applicationVersion=$version;applicationDisplayVersion=$build.applicationDisplayVersion;signedBundleSha256=(Get-FileHash -LiteralPath $output -Algorithm SHA256).Hash.ToLowerInvariant();signedBundleBytes=(Get-Item -LiteralPath $output).Length;unsignedBundleSha256=$unsignedHash;historicalReference=[IO.Path]::GetFileName($reference);historicalReferenceVersionCode=$oldVersion;historicalReferenceSha256=(Get-FileHash -LiteralPath $reference -Algorithm SHA256).Hash.ToLowerInvariant();historicalReferenceCertificateSha256=$expected;candidateCertificateSha256=$expected;strictHistoricalSignatureVerified=$true;strictCandidateSignatureVerified=$true;matchesHistoricalSigner=$true;applicationPayloadUnchanged=$true;bundletoolValidated=$true;currentPlayCertificateVerified=$false;highestAllTrackVersionCodeConfirmed=$false;productionSigningVerified=$false;playAcceptanceUnverified=$true;storeUploadReady=$false;googlePlayUploaded=$false;googlePlayAcceptanceConfirmed=$false;keyCreated=$false;keyCopied=$false;passwordWrittenToFileOrLog=$false;schoolDataModified=$false;installed=$false;finishedUtc=[DateTime]::UtcNow.ToString('o')}
 [IO.File]::WriteAllText(($output+'.verification.json'),($report|ConvertTo-Json -Depth 6),[Text.UTF8Encoding]::new($false))
 Write-Output ('Historically signed candidate prepared: '+$output)
 Write-Warning 'Current Google Play upload certificate and acceptance remain UNVERIFIED. The user can submit this candidate; no upload or key reset was performed.'
}finally{
 [Environment]::SetEnvironmentVariable($environmentName,$null,'Process');$password=$null
 if($plain){[Array]::Clear($plain,0,$plain.Length)};if($blob){[Array]::Clear($blob,0,$blob.Length)}
 if(!$complete -and (Test-Path -LiteralPath $temporary -PathType Leaf)){Remove-Item -LiteralPath $temporary -Force}
}
