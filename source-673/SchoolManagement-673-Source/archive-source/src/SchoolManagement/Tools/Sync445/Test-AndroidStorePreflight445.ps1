[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$fixture=Join-Path $root ('artifacts\Sync445\StorePreflight-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixture -Force|Out-Null
$inputBundle=Join-Path $fixture 'invalid-test-input.aab'
# This deliberately invalid input tests rejection gates; no signing key or
# valid application bundle is created, modified or read by a Java process.
[IO.File]::WriteAllBytes($inputBundle,[byte[]]@())
$environmentName='SCHOOL_STORE_PREFLIGHT_TEST445'
$previous=[Environment]::GetEnvironmentVariable($environmentName,'Process')
$results=[Collections.Generic.List[object]]::new()
$base=@{UnsignedBundle=$inputBundle;KeyStorePath=$PSCommandPath;KeyAlias='unused-test-alias';ExpectedUploadCertificateSha256=('a'*64);LastPublishedVersionCode=400;JavaDirectory='unused';BundleToolPath=$PSCommandPath;StorePasswordEnvironment=$environmentName;KeyPasswordEnvironment=$environmentName;WhatIf=$true}
function Reject445([string]$name,[hashtable]$changes,[string]$expected){
 $arguments=$base.Clone();foreach($k in $changes.Keys){$arguments[$k]=$changes[$k]}
 $failure=$null
 try{& (Join-Path $PSScriptRoot 'Sign-AndroidStore445.ps1') @arguments|Out-Null}catch{$failure=$_.Exception.Message}
 if(!$failure -or $failure -notlike ('*'+$expected+'*')){throw ('Preflight case failed: '+$name)}
 $results.Add([pscustomobject]@{case=$name;passed=$true})
}
try{
 [Environment]::SetEnvironmentVariable($environmentName,$null,'Process')
 Reject445 'missing-bundle' @{UnsignedBundle=(Join-Path $fixture 'absent.aab')} 'existing reviewed unsigned AAB'
 Reject445 'missing-original-key' @{KeyStorePath=(Join-Path $fixture 'absent.key')} 'original Google Play upload keystore is missing'
 Reject445 'blank-alias' @{KeyAlias=' '} 'original upload key alias is required'
 Reject445 'multiline-alias' @{KeyAlias="bad`nname"} 'original upload key alias is required'
 Reject445 'debug-key-alias' @{KeyAlias='androiddebugkey'} 'Android Debug key cannot sign'
 Reject445 'malformed-reference-fingerprint' @{ExpectedUploadCertificateSha256='wrong'} 'SHA-256 upload certificate'
 Reject445 'unsafe-environment-name' @{StorePasswordEnvironment='bad-name'} 'plain identifiers'
 Reject445 'missing-local-password-environment' @{} 'local environment variable'
 # Exercise tool-path gates without any credential and without invoking Java.
 [Environment]::SetEnvironmentVariable($environmentName,'preflight-only-not-a-password','Process')
 Reject445 'missing-jdk-tools' @{} 'JDK tools and Android bundletool.jar paths'
 # The remaining report gates need existing tool filenames, so use inert files.
 $fakeJava=Join-Path $fixture 'tools\bin';New-Item -ItemType Directory -Path $fakeJava -Force|Out-Null
 foreach($name in @('java.exe','keytool.exe','jarsigner.exe')){[IO.File]::WriteAllBytes((Join-Path $fakeJava $name),[byte[]]@())}
 $base.JavaDirectory=Split-Path -Parent $fakeJava
 Reject445 'missing-build-report' @{} 'BUILD_RESULT.json'
 $report=@{target='AndroidStoreUnsigned';buildSucceeded=$true;unsigned=$true;applicationId='com.alhumairi.schoolmanagement';applicationVersion='439';bundleSha256=('b'*64)}
 [IO.File]::WriteAllText((Join-Path $fixture 'BUILD_RESULT.json'),($report|ConvertTo-Json))
 Reject445 'bundle-hash-mismatch' @{} 'hash or original application build identity'
 $report.bundleSha256=(Get-FileHash -LiteralPath $inputBundle -Algorithm SHA256).Hash.ToLowerInvariant()
 [IO.File]::WriteAllText((Join-Path $fixture 'BUILD_RESULT.json'),($report|ConvertTo-Json))
 Reject445 'missing-content-verification' @{} 'Verify-AndroidStore445.ps1'
 [IO.File]::WriteAllText((Join-Path $fixture 'STORE_BUNDLE_VERIFIED.json'),'{}')
 Reject445 'incomplete-content-verification' @{} 'contents were not verified'
 $content=@{ok=$true;unsigned=$true;bundletoolValidated=$false;bundleSha256=$report.bundleSha256;applicationId=$report.applicationId}
 [IO.File]::WriteAllText((Join-Path $fixture 'STORE_BUNDLE_VERIFIED.json'),($content|ConvertTo-Json))
 Reject445 'bundletool-verification-required' @{} 'contents were not verified'
 if(@(Get-ChildItem -LiteralPath $fixture -Recurse -File -Filter '*SIGNED*').Count){throw 'Preflight unexpectedly produced a signed file.'}
 $summary=[ordered]@{passed=$results.Count;failed=0;cases=$results;javaInvoked=$false;keyGenerated=$false;realKeystoreRead=$false;realBundleChanged=$false;positiveSigningTested=$false;scriptSha256=(Get-FileHash -LiteralPath (Join-Path $PSScriptRoot 'Sign-AndroidStore445.ps1') -Algorithm SHA256).Hash.ToLowerInvariant()}
 [IO.File]::WriteAllText((Join-Path $root 'artifacts\Sync445\STORE_PREFLIGHT_TESTS.json'),($summary|ConvertTo-Json -Depth 5),[Text.UTF8Encoding]::new($false))
 Write-Output ('PASS '+$results.Count+' rejection gates; no key generation, signing or Java execution.')
}finally{
 [Environment]::SetEnvironmentVariable($environmentName,$previous,'Process')
 $allowed=[IO.Path]::GetFullPath((Join-Path $root 'artifacts\Sync445'))+[IO.Path]::DirectorySeparatorChar
 if(![IO.Path]::GetFullPath($fixture).StartsWith($allowed,[StringComparison]::OrdinalIgnoreCase)){throw 'Refusing cleanup outside the test fixture directory.'}
 Remove-Item -LiteralPath $fixture -Recurse -Force
}
