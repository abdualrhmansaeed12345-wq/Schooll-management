[CmdletBinding()]
param([switch]$PrintOnly)
$ErrorActionPreference='Stop'
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
. (Join-Path $PSScriptRoot 'LocalHostRuntime435.ps1')

# Installation is an explicit runtime choice. Never infer it from build dates,
# another running copy, or a new school setup wizard.
$pinPath=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path 'artifacts\Runtime435\windows-installed.json'
if(!(Test-Path -LiteralPath $pinPath -PathType Leaf)){throw 'لم يحدد مسار البرنامج المثبت بعد. احتفظ ببيانات المدرسة واطلب تثبيت مسار التشغيل الصحيح.'}
$pin=Get-Content -LiteralPath $pinPath -Raw -Encoding UTF8 | ConvertFrom-Json
if([string]::IsNullOrWhiteSpace([string]$pin.windowsDirectory) -or [string]$pin.schoolId -cnotmatch '^SCH-[A-Z2-9]{6,24}$'){throw 'إعداد مسار البرنامج المثبت غير صالح؛ لم تتغير بيانات المدرسة.'}
$windows=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path ([string]$pin.windowsDirectory)
$exe=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $windows 'SchoolManagement.Mobile.exe')
$database=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $windows 'SchoolData\school-management-v1393.db3')
if(!(Test-Path -LiteralPath $exe -PathType Leaf)){throw 'البرنامج المثبت أو ملف بيانات المدرسة غير موجود في المسار المحدد. لم ينشئ المشغل مدرسة أو ينسخ بيانات إلى مجلد آخر.'}
$databaseExists=Test-Path -LiteralPath $database -PathType Leaf
if(!$databaseExists){
 # Only an explicitly verified school-bound application may start its first cache.
 # The launcher never creates or imports SchoolData; the application downloads it after login.
 $firstLoginAllowed=($pin.firstLoginAllowed -is [bool] -and $pin.firstLoginAllowed)
 if(!$firstLoginAllowed){throw 'ملف بيانات المدرسة غير موجود؛ لم يُعتمد هذا المسار للدخول الأول. لم ينشئ المشغل بيانات أو ينقلها.'}
 $assembly=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $windows 'SchoolManagement.Mobile.dll')
 $expectedHash=[string]$pin.windowsAssemblySha256
 if($expectedHash -cnotmatch '^[a-fA-F0-9]{64}$' -or !(Test-Path -LiteralPath $assembly -PathType Leaf)){throw 'نسخة الدخول الأول غير متحققة؛ ملف البرنامج أو بصمته المعتمدة غير موجود. لم يبدأ التشغيل.'}
 $stream=[IO.File]::OpenRead($assembly);$hasher=[Security.Cryptography.SHA256]::Create()
 try{$actualHash=[BitConverter]::ToString($hasher.ComputeHash($stream)).Replace('-','').ToLowerInvariant()}finally{$hasher.Dispose();$stream.Dispose()}
 if($actualHash -cne $expectedHash.ToLowerInvariant()){throw 'ملفات البرنامج لا تطابق نسخة الدخول الأول المعتمدة. لم يبدأ التشغيل ولم تتغير البيانات.'}
}
$hostRoot=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path ('artifacts\LocalHost435\'+$pin.schoolId) -Area 'artifacts\LocalHost435'
$hostFile=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path (Join-Path $hostRoot 'host.json') -Area 'artifacts\LocalHost435'
if(!(Test-Path -LiteralPath $hostFile -PathType Leaf)){throw 'ملف خدمة المدرسة المثبتة غير موجود. لم ينشئ المشغل مدرسة بديلة.'}
$hostConfig=Get-Content -LiteralPath $hostFile -Raw -Encoding UTF8 | ConvertFrom-Json
if([string]$hostConfig.schoolId -cne [string]$pin.schoolId){throw 'هوية خدمة المدرسة لا تطابق مسار البرنامج المثبت؛ لم يبدأ التشغيل.'}
if($PrintOnly){
 [pscustomobject]@{schoolId=$pin.schoolId;windowsDirectory=$windows;executable=$exe;database=$database;hostRoot=$hostRoot;serviceStartRequested=$false;applicationLaunched=$false}|ConvertTo-Json
 return
}

$processes=@(Get-CimInstance -ClassName Win32_Process -Filter "Name='SchoolManagement.Mobile.exe'")
foreach($process in $processes){
 if([string]::IsNullOrWhiteSpace([string]$process.ExecutablePath) -or !([IO.Path]::GetFullPath([string]$process.ExecutablePath)).Equals($exe,[StringComparison]::OrdinalIgnoreCase)){
  throw 'برنامج المدرسة مفتوح من مجلد آخر. احفظ عملك وأغلقه بالطريقة المعتادة، ثم افتح Open-School.cmd لتشغيل النسخة المثبتة ببياناتها الصحيحة. لم يغلق المشغل أي برنامج.'
 }
}

# Starts only this existing host and verifies its HTTPS school identity. Loading
# the helper creates no school, and this entry point never calls Prepare.
$ready=Start-SchoolLocalBackground435 -ProjectRoot $root -HostRoot $hostRoot
if(!$processes.Count){
 Start-Process -FilePath $exe -WorkingDirectory $windows | Out-Null
 Write-Host 'شغلت خدمة المزامنة والبرنامج المثبت ببيانات المدرسة الحالية.'
}else{
 Write-Host 'خدمة المزامنة جاهزة والبرنامج المثبت مفتوح بالفعل؛ لم تفتح نسخة ثانية.'
}
