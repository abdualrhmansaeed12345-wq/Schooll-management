param(
 [Parameter(Mandatory=$true)][string]$Original630,
 [Parameter(Mandatory=$true)][string]$Output
)
$ErrorActionPreference='Stop'
$m=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'patch.json') -Raw | ConvertFrom-Json
if($m.format -ne 1 -or $m.old_sha256 -ne '7e16d90730b635c29cc25054e58d46873880db7568813b0de30afeddc1869819' -or $m.new_sha256 -notmatch '^[a-f0-9]{64}$'){throw 'Invalid delta manifest'}
$old=(Resolve-Path -LiteralPath $Original630).Path
if((Get-FileHash -LiteralPath $old -Algorithm SHA256).Hash.ToLowerInvariant() -ne $m.old_sha256){throw 'Original 630 installer does not match; download the exact original or full new installer.'}
$target=[IO.Path]::GetFullPath($Output)
if(Test-Path -LiteralPath $target){throw 'Output already exists; choose a new filename.'}
if([IO.Path]::GetExtension($target) -ne '.exe'){throw 'Output must end in .exe'}
$partial=$target+'.partial-'+[Guid]::NewGuid().ToString('N')
$o=$null;$n=$null;$w=$null
try{
 $o=[IO.File]::OpenRead($old);$n=[IO.File]::OpenRead((Join-Path $PSScriptRoot 'new.bin'))
 $w=[IO.File]::Open($partial,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
 $buf=New-Object byte[] 1048576
 [long]$written=0
 foreach($part in $m.parts){
  if($part.source -eq 'old'){$s=$o}elseif($part.source -eq 'new'){$s=$n}else{throw 'Invalid delta source'}
  [long]$offset=$part.offset;[long]$left=$part.length
  if($offset -lt 0 -or $left -le 0 -or $offset -gt $s.Length -or $left -gt ($s.Length-$offset) -or $left -gt ([long]$m.new_length-$written)){throw 'Invalid delta bounds'}
  $s.Position=$offset
  while($left -gt 0){
   $count=$s.Read($buf,0,[int][Math]::Min($buf.Length,$left))
   if($count -le 0){throw 'Unexpected EOF'}
   $w.Write($buf,0,$count);$left-=$count;$written+=$count
  }
 }
 if($written -ne [long]$m.new_length){throw 'Output length mismatch'}
 $w.Dispose();$w=$null
 if((Get-FileHash -LiteralPath $partial -Algorithm SHA256).Hash.ToLowerInvariant() -ne $m.new_sha256){throw 'Output integrity mismatch'}
 [IO.File]::Move($partial,$target)
 Write-Host 'Rebuilt exact installer. No installed files were changed. Open the new installer and select the existing installation update.'
}finally{
 if($w){$w.Dispose()};if($n){$n.Dispose()};if($o){$o.Dispose()}
 if(Test-Path -LiteralPath $partial){Remove-Item -LiteralPath $partial -Force}
}
