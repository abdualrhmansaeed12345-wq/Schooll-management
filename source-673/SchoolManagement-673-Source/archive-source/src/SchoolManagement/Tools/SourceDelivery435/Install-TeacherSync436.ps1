[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
$build=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'artifacts\Build435\Windows-TeacherSync436' -Area 'artifacts\Build435'
$source=Join-Path $build 'Windows'
$target=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'bin\Release\net10.0-windows10.0.19041.0\win-x64\publish'
$ready=Get-Content -LiteralPath (Join-Path $build 'BUILD_RESULT.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if($ready.buildSucceeded -ne $true -or $ready.target -ne 'Windows'){throw 'The prepared Windows update has not completed successfully.'}
$verification=Get-Content -LiteralPath (Join-Path $root 'artifacts\TeacherSync4353\PACKAGE_VERIFIED.json') -Raw -Encoding UTF8 | ConvertFrom-Json
if($verification.patch -ne 'TeacherSync436' -or $verification.resourcesMatched -ne $true){throw 'The prepared executable resources have not been verified.'}
$exe=Join-Path $target 'SchoolManagement.Mobile.exe'
if(!(Test-Path -LiteralPath $exe -PathType Leaf)){throw 'Expected in-project installed program not found. No files were changed.'}
$version=(Get-Item -LiteralPath $exe).VersionInfo.ProductVersion
if($version -ne '13.10.243'){throw ('Existing version differs ('+$version+'). Refusing to replace a different release.')}
$running=@(Get-Process -ErrorAction SilentlyContinue | Where-Object {$_.Path -and $_.Path.StartsWith($target+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)})
if($running.Count){throw 'Save your work and close the school application normally, then run this update again. No process was closed and no data was changed.'}
$files=@(Get-ChildItem -LiteralPath $source -File -Recurse)
if($files.Count -lt 100){throw 'Incomplete Windows package.'}
foreach($f in $files){
 [void](Resolve-SchoolProjectPath435 -ProjectRoot $root -Path $f.FullName -Area 'artifacts\Build435')
 $relative=$f.FullName.Substring($source.Length+1)
 if($relative -match '(^|[\\/])SchoolData([\\/]|$)|\.(db|db3|sqlite|smedb|private|jks|keystore|pfx)$'){throw 'Private/data file detected in the update; refusing installation.'}
 if($relative -eq 'SchoolManagement.Mobile.dll' -and (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash.ToLowerInvariant() -ne $verification.assemblySha256){throw 'Prepared assembly changed after verification.'}
 [void](Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $target $relative))
}
$required=($files | Measure-Object Length -Sum).Sum+150MB
$drive=[IO.DriveInfo]::new([IO.Path]::GetPathRoot($target))
if($drive.AvailableFreeSpace -lt $required){throw 'Insufficient space for a complete rollback copy. No files were changed.'}
$stamp=[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss',[Globalization.CultureInfo]::InvariantCulture)
$backup=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path ('artifacts\Maintenance435\InstallTeacherSync436-'+$stamp+'-'+[Guid]::NewGuid().ToString('N').Substring(0,6)) -Area 'artifacts\Maintenance435'
New-Item -ItemType Directory -Path $backup | Out-Null
$manifest=@();$copied=@()
try {
 foreach($f in $files){
  $relative=$f.FullName.Substring($source.Length+1);$destination=Join-Path $target $relative;$prior=Join-Path $backup $relative;$existed=Test-Path -LiteralPath $destination -PathType Leaf
  if($existed){New-Item -ItemType Directory -Path ([IO.Path]::GetDirectoryName($prior)) -Force | Out-Null;Copy-Item -LiteralPath $destination -Destination $prior;if((Get-FileHash -LiteralPath $destination).Hash -ne (Get-FileHash -LiteralPath $prior).Hash){throw 'Rollback copy verification failed.'}}
  $manifest += [pscustomobject]@{relative=$relative;existed=$existed}
 }
 $manifest | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $backup 'INSTALL_FILES.json') -Encoding UTF8
 foreach($f in $files){
  $relative=$f.FullName.Substring($source.Length+1);$destination=Join-Path $target $relative;New-Item -ItemType Directory -Path ([IO.Path]::GetDirectoryName($destination)) -Force | Out-Null
  $copied += $relative;Copy-Item -LiteralPath $f.FullName -Destination $destination -Force
  if((Get-FileHash -LiteralPath $f.FullName).Hash -ne (Get-FileHash -LiteralPath $destination).Hash){throw 'Updated file verification failed.'}
 }
 [pscustomobject]@{ok=$true;patch='TeacherSync436';target=$target;files=$files.Count;backup=$backup;schoolDataChanged=$false;serverRestarted=$false} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $backup 'INSTALL_RESULT.json') -Encoding UTF8
 Write-Host 'Windows program files updated. SchoolData, accounts, invoices and synchronization settings were not replaced.'
 Write-Host ('Rollback copy: '+$backup)
 Write-Host ('Open the usual application: '+$exe)
} catch {
 $failure=$_.Exception.Message;$rollbackErrors=@()
 foreach($relative in $copied){try{$entry=$manifest | Where-Object {$_.relative -eq $relative} | Select-Object -First 1;$destination=Join-Path $target $relative;if($entry.existed){Copy-Item -LiteralPath (Join-Path $backup $relative) -Destination $destination -Force}else{if(Test-Path -LiteralPath $destination -PathType Leaf){Remove-Item -LiteralPath $destination}}}catch{$rollbackErrors+=$relative}}
 [pscustomobject]@{ok=$false;error=$failure;rollbackFailedFiles=$rollbackErrors;backup=$backup;schoolDataChanged=$false} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $backup 'INSTALL_RESULT.json') -Encoding UTF8
 throw ('Update did not complete: '+$failure+'. Review the rollback report: '+$backup)
}
