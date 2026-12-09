[CmdletBinding(SupportsShouldProcess=$true)]
param([Parameter(Mandatory=$true)][string]$SchoolId)
$ErrorActionPreference='Stop'
. (Join-Path $PSScriptRoot 'TailscaleClient460.ps1')
$SchoolId=$SchoolId.Trim().ToUpperInvariant()
if($SchoolId-cnotmatch'^SCH-[A-Z2-9]{6,24}$'){throw 'Invalid school code'}
$project=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
. (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
$schoolHome459=Resolve-SchoolProjectPath435 -ProjectRoot $project -Path ('artifacts\LocalHost435\'+$SchoolId) -Area 'artifacts\LocalHost435'
$profile=Get-Content -LiteralPath (Join-Path $schoolHome459 'bridge\school-connection.public.json') -Raw -Encoding UTF8|ConvertFrom-Json
if($profile.schoolId-cne$SchoolId){throw 'School identity mismatch'}
$helper=Join-Path $project 'Tools\SchoolSetup\vpn-route450.cjs'
$node=Join-Path $project 'Dependencies\Node\node.exe'
if(!(Test-Path -LiteralPath $helper -PathType Leaf)-or!(Test-Path -LiteralPath $node -PathType Leaf)){throw 'VPN_HELPER_MISSING: ملف ربط VPN غير موجود في الحزمة.'}
if($WhatIfPreference){$check=Get-TailscaleClientReadiness460}else{$check=Get-TailscaleClientReadiness460 -Prepare -InstallIfMissing}
Write-Output $check.message
if(!$check.clientConnected){if(!$WhatIfPreference-and$check.code-eq'LOGIN_REQUIRED'){Show-TailscaleClient460};throw ('VPN_'+$check.code+': '+$check.message)}
$cli=(Get-TailscalePaths460).Cli
if($PSCmdlet.ShouldProcess($SchoolId,'Verify this VPN device, enable the school endpoint and save its pinned public route')){
 # Tailscale status is eventually consistent after set. The helper polls the same node before proceeding.
 & $node $helper prepare $project $SchoolId $cli
 if($LASTEXITCODE-ne0){throw 'لم يكتمل تأكيد جهاز VPN. راجع السبب أعلاه؛ لم يتغير اتصال المدرسة.'}
 & (Join-Path $PSScriptRoot 'Allow-LocalSchoolPhones435.ps1') -SchoolId $SchoolId -FollowLocalSubnets -IncludeVpn
 # Verify HTTPS through the actual VPN address before changing public routing metadata.
 & $node $helper commit $project $SchoolId $cli
 if($LASTEXITCODE-ne0){throw 'لم يكتمل التحقق من خدمة المدرسة عبر VPN أو حفظ ربطها. حُفظت الهوية وسجلات المحاولة.'}
 Write-Output 'ثبت اتصال VPN وهوية خدمة المدرسة وشهادتها. حُفظ المسار البعيد مع العنوان المحلي نفسه. يتبقى تأكيد نشر المسار الجديد؛ افحص نتيجة النشر في المعالج.'
 Write-Output 'على الهاتف: اتصل بشبكة Tailscale نفسها ثم اختبر الدخول برمز المدرسة. عنوان VPN المباشر لا يحتاج تغيير إعداد MagicDNS.'
}
