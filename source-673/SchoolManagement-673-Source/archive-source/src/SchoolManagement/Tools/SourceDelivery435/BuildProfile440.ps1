# Resolve public routing for the chosen school. Never alter the source default or trust store.
function Get-SchoolPublicProfileHash440([string]$Path) {
    $stream=[IO.File]::OpenRead($Path);$hash=[Security.Cryptography.SHA256]::Create()
    try{return [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-','').ToLowerInvariant()}finally{$hash.Dispose();$stream.Dispose()}
}
function Get-SchoolBuildProfile440 {
    param([Parameter(Mandatory=$true)][string]$ProjectRoot,[string]$SchoolId='')
    $selected=Join-Path $ProjectRoot 'artifacts\LocalHost435\selected-school.json'
    if(!$SchoolId -and (Test-Path -LiteralPath $selected -PathType Leaf)){$SchoolId=[string](Get-Content -LiteralPath $selected -Raw -Encoding UTF8 | ConvertFrom-Json).schoolId}
    if(!$SchoolId){return $null}
    if($SchoolId -cnotmatch '^SCH-[A-Z2-9]{6,24}$'){throw 'Invalid selected school code; no application was built.'}
    $path=Resolve-SchoolProjectPath435 -ProjectRoot $ProjectRoot -Path ('artifacts\LocalHost435\'+$SchoolId+'\bridge\school-connection.public.json') -Area 'artifacts\LocalHost435'
    if(!(Test-Path -LiteralPath $path -PathType Leaf)){throw 'The selected school public connection file is missing. Prepare that school first.'}
    if((Get-Item -LiteralPath $path).Length -gt 6000){throw 'Oversized public connection profile.'}
    $profile=Get-Content -LiteralPath $path -Raw -Encoding UTF8 | ConvertFrom-Json
    $allowed=@('version','schoolId','authorityId','certificateSha256','localEndpoint','cloudEndpoint','privateEndpoint','mode')
    foreach($name in $profile.PSObject.Properties.Name){if($name -cnotin $allowed){throw 'Only public school connection fields may be packaged.'}}
    if($profile.version -ne 1 -or $profile.schoolId -cne $SchoolId -or $profile.authorityId -cnotmatch '^LAN435-[a-f0-9]{32}$' -or $profile.certificateSha256 -cnotmatch '^[a-f0-9]{64}$' -or $profile.mode -cne 'local-relay'){throw 'School public identity is invalid or mismatched.'}
    foreach($name in @('localEndpoint','cloudEndpoint','privateEndpoint')){
        $value=[string]$profile.$name
        if(!$value -and $name -ne 'localEndpoint'){continue}
        $uri=$null
        if($value.Length -gt 1024 -or $value -match '[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069]' -or ![Uri]::TryCreate($value,[UriKind]::Absolute,[ref]$uri) -or $uri.Scheme -ne 'https' -or $uri.UserInfo -or $uri.Query -or $uri.Fragment -or $uri.IsLoopback){throw 'School public route must use HTTPS without credentials.'}
        $address=$null;$private=$false;$overlay=$false
        if([Net.IPAddress]::TryParse($uri.Host,[ref]$address) -and $address.AddressFamily -eq [Net.Sockets.AddressFamily]::InterNetwork){$b=$address.GetAddressBytes();$private=($b[0] -eq 10 -or ($b[0] -eq 172 -and $b[1] -ge 16 -and $b[1] -le 31) -or ($b[0] -eq 192 -and $b[1] -eq 168));$overlay=$private -or ($b[0] -eq 100 -and $b[1] -ge 64 -and $b[1] -le 127)}
        if($name -eq 'localEndpoint' -and (!$private -or $uri.IsDefaultPort -or $uri.AbsolutePath -cne '/api/sync')){throw 'Local school route must use private IPv4, a dedicated port and /api/sync.'}
        if($name -eq 'privateEndpoint' -and (!$overlay -or $uri.Port -lt 1024 -or $uri.AbsolutePath -cne '/api/sync' -or $value -eq $profile.localEndpoint)){throw 'Private school route must be a distinct VPN address with a dedicated port.'}
        if($name -eq 'cloudEndpoint' -and ($uri.HostNameType -ne [UriHostNameType]::Dns -or !$uri.Host.Contains('.') -or $uri.Host.EndsWith('.local',[StringComparison]::OrdinalIgnoreCase) -or $uri.AbsolutePath -cne ('/hybrid435/'+$SchoolId+'/api/sync'))){throw 'Cloud school route must use the paired relay path for this school.'}
    }
    return [pscustomobject]@{SchoolId=$SchoolId;Path=$path;Sha256=(Get-SchoolPublicProfileHash440 $path)}
}
