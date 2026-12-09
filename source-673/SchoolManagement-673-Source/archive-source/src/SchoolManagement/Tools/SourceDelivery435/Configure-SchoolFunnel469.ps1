[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$SchoolId)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$OutputEncoding=[Text.UTF8Encoding]::new($false)
. (Join-Path $PSScriptRoot 'TailscaleClient460.ps1')
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$check=Get-TailscaleClientReadiness460 -Prepare -InstallIfMissing
if(!$check.clientConnected){throw 'يلزم تسجيل دخول عميل الكمبيوتر وتفعيل صلاحية Funnel في حساب مالك الشبكة؛ الهاتف لا يحتاج VPN.'}
$cli=(Get-TailscalePaths460).Cli
& (Join-Path $root 'Dependencies\Node\node.exe') (Join-Path $root 'Tools\SchoolSetup\funnel469.cjs') $root $SchoolId $cli
if($LASTEXITCODE-ne0){throw 'لم يتأكد إعداد Funnel. أكمل صلاحية Funnel وHTTPS في حساب الكمبيوتر ثم أعد المحاولة. لم تتغير قاعدة المدرسة أو هوية ربطها، ولا تُلغِ إعداد خدمة أخرى.'}
