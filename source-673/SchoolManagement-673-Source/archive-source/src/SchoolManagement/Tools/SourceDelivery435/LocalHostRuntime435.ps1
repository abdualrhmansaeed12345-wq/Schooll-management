# Shared setup operations. No database or school is changed by loading this file.
function Select-SchoolLocalPorts435 {
 param([int[]]$ReservedPorts=@())
 for($offset=0;$offset -le 10000;$offset+=10){
  $ports=@(5155+$offset;5153+$offset;7443+$offset)
  if(!@($ports|Where-Object {$_ -in $ReservedPorts}).Count){return @{DatabasePort=$ports[0];ApiPort=$ports[1];TlsPort=$ports[2]}}
 }
 throw 'No unused local school ports are available.'
}
function Get-SchoolLanSubnet435 {
 param([string]$Address,[int]$PrefixLength)
 $ip=$null
 if(![Net.IPAddress]::TryParse($Address,[ref]$ip) -or $ip.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork -or $PrefixLength -lt 20 -or $PrefixLength -gt 32){throw 'Use a specific private school IPv4 subnet /20 through /32.'}
 $bytes=$ip.GetAddressBytes()
 if(!($bytes[0] -eq 10 -or ($bytes[0] -eq 172 -and $bytes[1] -ge 16 -and $bytes[1] -le 31) -or ($bytes[0] -eq 192 -and $bytes[1] -eq 168))){throw 'Private LAN address required.'}
 for($i=0;$i -lt 4;$i++){$bits=[Math]::Max(0,[Math]::Min(8,$PrefixLength-8*$i));$mask=if($bits -eq 0){0}else{256-[Math]::Pow(2,8-$bits)};$bytes[$i]=$bytes[$i] -band [int]$mask}
 return (($bytes -join '.')+'/'+$PrefixLength)
}
function Test-SchoolFirewallSubnet435 {
 param([string[]]$Actual,[string]$Address,[int]$PrefixLength)
 if($Actual.Count -ne 1){return $false}
 $cidr=Get-SchoolLanSubnet435 -Address $Address -PrefixLength $PrefixLength
 $mask=@(for($i=0;$i -lt 4;$i++){$bits=[Math]::Max(0,[Math]::Min(8,$PrefixLength-8*$i));if($bits -eq 0){0}else{[int](256-[Math]::Pow(2,8-$bits))}})
 # Windows may return a dotted mask instead of the CIDR used to create the rule.
 return $Actual[0] -in @($cidr,($cidr.Split('/')[0]+'/'+($mask -join '.')))
}
function Test-SchoolLocalReady435 {
 param([string]$ProjectRoot,[string]$HostRoot,[switch]$HostLocal)
 if(!(Get-Command node -ErrorAction SilentlyContinue)){throw 'Node.js is required to verify the school certificate and connection. Install Node.js and run setup again; existing school data will be reused.'}
 $profile=Join-Path $HostRoot 'bridge\school-connection.public.json'
 $verifyArgs=@($profile);if($HostLocal){$verifyArgs+='--host-local'}
 $output=& node (Join-Path $ProjectRoot 'Tools\SourceDelivery435\verify-local-connection435.cjs') @verifyArgs
 if($LASTEXITCODE -ne 0){throw 'School HTTPS identity verification failed. Existing school data was not replaced.'}
 return ($output|ConvertFrom-Json)
}
function Start-SchoolLocalBackground435 {
 param([string]$ProjectRoot,[string]$HostRoot)
 if(Test-Path -LiteralPath (Join-Path $HostRoot 'bridge\migration-retired508.json')){throw 'تم تقاعد خادم هذه المدرسة أثناء النقل؛ تشغيل المصدر متوقف. راجع إيصالات النقل قبل تشغيل نسخة أخرى.'}
 $config=Get-Content -LiteralPath (Join-Path $HostRoot 'host.json') -Raw -Encoding UTF8|ConvertFrom-Json
 if(Get-NetTCPConnection -LocalPort $config.tlsPort -State Listen -ErrorAction SilentlyContinue){return Test-SchoolLocalReady435 -ProjectRoot $ProjectRoot -HostRoot $HostRoot -HostLocal}
 if(Get-NetTCPConnection -LocalPort $config.apiPort -State Listen -ErrorAction SilentlyContinue){throw 'The configured API port is occupied without a verified school gateway. Existing processes were not stopped.'}
 $launcher=Join-Path $ProjectRoot 'Deployment\Hybrid435\Start-LocalSchool435.ps1'
 $arguments='-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "'+$launcher+'" -HostRoot "'+$HostRoot+'"'
 $child=Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -WorkingDirectory $ProjectRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $HostRoot 'launcher.log') -RedirectStandardError (Join-Path $HostRoot 'launcher-error.log')
 [IO.File]::WriteAllText((Join-Path $HostRoot 'launcher-process.json'),(@{pid=$child.Id;startedUtc=[DateTime]::UtcNow.ToString('o')}|ConvertTo-Json))
 $ready=$false
 for($i=0;$i -lt 60;$i++){
  $child.Refresh();if($child.HasExited){throw ('School service stopped. See '+(Join-Path $HostRoot 'launcher-error.log'))}
  if(Get-NetTCPConnection -LocalPort $config.tlsPort -State Listen -ErrorAction SilentlyContinue){$ready=$true;break}
  Start-Sleep -Milliseconds 500
 }
 if(!$ready){throw ('School service startup is not confirmed. Review '+(Join-Path $HostRoot 'launcher.log')+' before retrying. No database was recreated.')}
 return Test-SchoolLocalReady435 -ProjectRoot $ProjectRoot -HostRoot $HostRoot -HostLocal
}
