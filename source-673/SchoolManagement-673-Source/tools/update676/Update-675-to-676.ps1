param([string]$InstallRoot='', [switch]$NoPrompt)
$ErrorActionPreference='Stop'
$package=$PSScriptRoot
function Run-Setup([string]$exe,[string[]]$arguments){
    $p=Start-Process -FilePath $exe -ArgumentList $arguments -Wait -PassThru -NoNewWindow
    if($p.ExitCode -ne 0){throw "SchoolSetup verification/update failed (exit $($p.ExitCode)). See output above."}
}
function Hash([string]$p){(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLowerInvariant()}
function Safe([string]$root,[string]$relative){
    if($relative -match '[:\\]' -or $relative.StartsWith('/') -or ($relative.Split('/') | Where-Object {$_ -in @('','.','..')})){throw 'Unsafe package path'}
    $full=[IO.Path]::GetFullPath([IO.Path]::Combine($root,$relative))
    if(!$full.StartsWith($root.TrimEnd('\')+'\',[StringComparison]::OrdinalIgnoreCase)){throw 'Unsafe package path'}
    return $full
}
$work=$null
try {
    $admin=([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if(!$admin){
        if($NoPrompt){throw 'Administrator required for update test'}
        $args=@('-NoProfile','-ExecutionPolicy','Bypass','-File',('"{0}"' -f $PSCommandPath))
        if($InstallRoot){$args+=@('-InstallRoot',('"{0}"' -f $InstallRoot))}
        Start-Process -FilePath powershell.exe -Verb RunAs -ArgumentList $args
        exit 0
    }
    if(!$InstallRoot){
        Add-Type -AssemblyName System.Windows.Forms
        $dialog=New-Object System.Windows.Forms.FolderBrowserDialog
        $dialog.Description='Select the existing SchoolSetup.exe installation folder (675)'
        $dialog.ShowNewFolderButton=$false
        if($dialog.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK){exit 0}
        $InstallRoot=$dialog.SelectedPath
    }
    $root=[IO.Path]::GetFullPath($InstallRoot).TrimEnd('\')
    if($root -eq [IO.Path]::GetPathRoot($root).TrimEnd('\')){throw 'Select the existing school installation folder, not the drive'}
    if(!(Test-Path -LiteralPath (Join-Path $root 'Client\SchoolManagement.Mobile.exe') -PathType Leaf)){throw 'School installation not found'}
    if((Hash (Join-Path $root 'payload-manifest.json')) -ne (Hash (Join-Path $package 'base-manifest.json'))){throw 'This is not the exact original 675 installation. No update applied.'}
    $bare=Join-Path $package 'SchoolSetup676-core.exe'
    $old=Get-Content -LiteralPath (Join-Path $package 'base-manifest.json') -Raw | ConvertFrom-Json
    $new=Get-Content -LiteralPath (Join-Path $package 'target-manifest.json') -Raw | ConvertFrom-Json
    $oldMap=@{}; foreach($p in $old.PSObject.Properties){$oldMap.Add($p.Name,$p.Value)}
    $newMap=@{}; foreach($p in $new.PSObject.Properties){$newMap.Add($p.Name,$p.Value)}
    if((Hash $bare) -ne $newMap['SchoolSetup.exe']){throw 'Update engine checksum mismatch'}
    Write-Host 'Verifying original program files. School data will not be modified.'
    Run-Setup $bare @('--verify-package',('"{0}"' -f $root))
    $work=Join-Path ([IO.Path]::GetTempPath()) ('SchoolUpdate675to676-'+[guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zipPath=Join-Path $work 'payload.zip'
    $delta=[IO.Compression.ZipFile]::OpenRead((Join-Path $package 'changed-files.zip'))
    try{
        $zip=[IO.Compression.ZipFile]::Open($zipPath,[IO.Compression.ZipArchiveMode]::Create)
        try{
            foreach($key in ($newMap.Keys | Sort-Object)){
                $target=$zip.CreateEntry($key,[IO.Compression.CompressionLevel]::Fastest)
                $input=$null
                if($oldMap.ContainsKey($key) -and $oldMap[$key] -eq $newMap[$key]){
                    $input=[IO.File]::OpenRead((Safe $root $key))
                }elseif($key -eq 'SchoolSetup.exe'){
                    $input=[IO.File]::OpenRead($bare)
                }else{
                    $entry=$delta.GetEntry($key)
                    if($null -eq $entry){throw "Missing changed file: $key"}
                    $input=$entry.Open()
                }
                try{$output=$target.Open();try{$input.CopyTo($output)}finally{$output.Dispose()}}finally{$input.Dispose()}
            }
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Join-Path $package 'target-manifest.json'),'payload-manifest.json') | Out-Null
        }finally{$zip.Dispose()}
    }finally{$delta.Dispose()}
    $exe=Join-Path $work 'SchoolSetup.exe'
    Copy-Item -LiteralPath $bare -Destination $exe
    $out=[IO.File]::Open($exe,[IO.FileMode]::Append,[IO.FileAccess]::Write)
    try{
        $in=[IO.File]::OpenRead($zipPath)
        try{$in.CopyTo($out);$bytes=[BitConverter]::GetBytes([long]$in.Length);$out.Write($bytes,0,$bytes.Length)}finally{$in.Dispose()}
        $marker=[Text.Encoding]::ASCII.GetBytes('SCHOOLSETUP_PAYLOAD_V1');$out.Write($marker,0,$marker.Length)
    }finally{$out.Dispose()}
    Write-Host 'Verifying complete reconstructed payload before modifying the installation.'
    Run-Setup $exe @('--verify-self-payload')
    Run-Setup $exe @('--update-application',('"{0}"' -f $root),'All')
    Run-Setup $bare @('--verify-package',('"{0}"' -f $root))
    Write-Host 'UPDATE COMPLETED. School data and device authorization were not replaced.'
    if(!$NoPrompt){[void](Read-Host 'Press Enter to close')}
    exit 0
}catch{
    Write-Host $_.Exception.Message -ForegroundColor Red
    Write-Host 'Do not delete school data. Review the original installer update/recovery log if the transaction started.'
    if(!$NoPrompt){[void](Read-Host 'Press Enter to close')}
    exit 1
}finally{if($work -and (Test-Path -LiteralPath $work)){Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue}}
