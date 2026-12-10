# Client preparation only. No school database, account secret or VPN reset.
function Get-TailscalePaths460 {
 $base=Join-Path $env:ProgramFiles 'Tailscale'
 return @{Cli=(Join-Path $base 'tailscale.exe');Gui=(Join-Path $base 'tailscale-ipn.exe')}
}
function Invoke-TailscaleCommand460([string]$Arguments,[int]$TimeoutSeconds=12){
 $paths=Get-TailscalePaths460
 $info=New-Object Diagnostics.ProcessStartInfo;$info.FileName=$paths.Cli;$info.Arguments=$Arguments;$info.UseShellExecute=$false;$info.CreateNoWindow=$true;$info.RedirectStandardOutput=$true;$info.RedirectStandardError=$true
 $process=New-Object Diagnostics.Process;$process.StartInfo=$info
 try{
  [void]$process.Start();$stdout=$process.StandardOutput.ReadToEndAsync();$stderr=$process.StandardError.ReadToEndAsync()
  if(!$process.WaitForExit($TimeoutSeconds*1000)){
   try{$process.Kill();[void]$process.WaitForExit(2000)}catch{Write-Warning 'تعذر إنهاء أمر الفحص الخاص بهذا المعالج؛ لم تُوقف خدمة المدرسة.'}
   throw [TimeoutException]::new('VPN_SERVICE_TIMEOUT: لم تستجب خدمة Tailscale لفحص الحالة.')
  }
  $output=$stdout.GetAwaiter().GetResult();[void]$stderr.GetAwaiter().GetResult()
  if($process.ExitCode-ne0){throw 'VPN_COMMAND_FAILED: لم ينجح أمر Tailscale. راجع حالة الخدمة؛ لم تتغير قاعدة المدرسة.'}
  if($output.Length-gt4MB){throw 'VPN_STATUS_TOO_LARGE: تجاوز تقرير VPN حد الفحص.'}
  return $output
 }finally{$process.Dispose()}
}
function Get-TailscaleRebootPending460 {
 return (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Component Based Servicing\RebootPending') -or (Test-Path 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\WindowsUpdate\Auto Update\RebootRequired') -or !!(Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager' -ErrorAction SilentlyContinue).PendingFileRenameOperations
}
function Get-TailscaleService460 { return Get-Service -Name Tailscale -ErrorAction SilentlyContinue }
function Set-TailscaleServiceRunning460([switch]$Restart){
 $principal=New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
 if(!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'VPN_ADMIN_REQUIRED: افتح معالج المدرسة بزر الفأرة الأيمن واختر تشغيل كمسؤول لإصلاح خدمة Tailscale.'}
 $service=New-Object ServiceProcess.ServiceController('Tailscale')
 try{
  $service.Refresh()
  if($Restart-and$service.Status-ne'Stopped'){
   Write-Output 'إعادة تشغيل خدمة Tailscale فقط؛ تبقى هوية VPN وبيانات المدرسة محفوظتين.'
   $service.Stop();$service.WaitForStatus([ServiceProcess.ServiceControllerStatus]::Stopped,[TimeSpan]::FromSeconds(20))
  }
  $service.Refresh()
  if($service.Status-ne'Running'){$service.Start();$service.WaitForStatus([ServiceProcess.ServiceControllerStatus]::Running,[TimeSpan]::FromSeconds(20))}
  Set-Service -Name Tailscale -StartupType Automatic -ErrorAction Stop
 }finally{$service.Dispose()}
}
function Install-TailscaleClient460 {
 $project=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
 . (Join-Path $PSScriptRoot 'ProjectPaths435.ps1')
 $vpnArch=if((Get-SchoolPackageArchitecture435 $project) -eq 'x86'){'x86'}else{'amd64'}
 $installer=Join-Path $project "Tools\SchoolSetup\Vpn\tailscale-setup-$vpnArch.msi"
 if(!(Test-Path -LiteralPath $installer)){throw 'VPN_INSTALLER_MISSING: مثبت Tailscale الرسمي غير موجود في الحزمة؛ استخدم حزمة العميل الكاملة الجديدة.'}
 $sig=Get-AuthenticodeSignature -LiteralPath $installer
 if($sig.Status-ne'Valid'-or$sig.SignerCertificate.Subject-notmatch'(^|, )O=Tailscale Inc\.(,|$)'){throw 'VPN_INSTALLER_SIGNATURE: تعذر إثبات توقيع مثبت Tailscale الرسمي؛ لم يُشغّل.'}
 Write-Output 'تثبيت Tailscale الرسمي من الحزمة المحلية. لن يعاد تشغيل الكمبيوتر تلقائيًا.'
 $install=Start-Process -FilePath (Join-Path $env:SystemRoot 'System32\msiexec.exe') -ArgumentList @('/i',('"'+$installer+'"'),'/passive','/norestart') -WindowStyle Hidden -PassThru
 if(!$install.WaitForExit(180000)){throw 'VPN_INSTALLER_BUSY: التثبيت لم ينته خلال المهلة؛ راجع نافذة مثبت Windows قبل إعادة المحاولة.'}
 if($install.ExitCode-eq3010){throw 'VPN_REBOOT_REQUIRED: اكتمل تثبيت VPN ويلزم حفظ العمل وإعادة تشغيل Windows قبل المتابعة.'}
 if($install.ExitCode-ne0){throw ('VPN_INSTALLER_FAILED: لم يكتمل تثبيت Tailscale. رمز مثبت Windows: '+$install.ExitCode)}
}
function Read-TailscaleStatus460 {
 return (Invoke-TailscaleCommand460 'status --json --peers=false'|ConvertFrom-Json)
}
function Convert-TailscaleReadiness460($State,[string]$ServiceStatus='Running'){
 if(!$State-or!$State.BackendState){throw 'VPN_STATUS_INVALID: لم تُرجع الخدمة حالة VPN معروفة.'}
 $addresses=@($State.Self.TailscaleIPs|Where-Object{$_-match'^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.\d+\.\d+$'})
 $ready=$State.BackendState-ceq'Running'-and$State.Self.Online-eq$true-and$addresses.Count-eq1
 $code=if($ready){'READY'}elseif($State.BackendState-in@('NeedsLogin','NoState')){'LOGIN_REQUIRED'}elseif($State.BackendState-ceq'NeedsMachineAuth'){'DEVICE_APPROVAL_REQUIRED'}else{'NOT_CONNECTED'}
 $message=switch($code){
  'READY' {'Tailscale متصل ولديه عنوان VPN. يلزم إكمال ربط رمز المدرسة وفحص خدمتها قبل اعتماد الاتصال البعيد.'}
  'LOGIN_REQUIRED' {'خدمة Tailscale تستجيب، لكن تسجيل الدخول لم يكتمل. افتح Tailscale واضغط Log in واختر حساب شبكة المدرسة، ثم أعد الفحص. الاتصال البعيد غير جاهز بعد.'}
  'DEVICE_APPROVAL_REQUIRED' {'ينتظر هذا الكمبيوتر موافقة مسؤول شبكة VPN. وافق عليه من إدارة Tailscale ثم أعد الفحص.'}
  default {'الخدمة تستجيب لكن VPN غير متصل. شغّل Connect من Tailscale وتأكد من اتصال الإنترنت، ثم أعد الفحص.'}
 }
 return [pscustomobject]@{version=1;serviceStatus=$ServiceStatus;responding=$true;backendState=[string]$State.BackendState;code=$code;clientConnected=$ready;remoteSchoolReady=$false;vpnIPv4=if($ready){[string]$addresses[0]}else{''};message=$message}
}
function Get-TailscaleClientReadiness460([switch]$Prepare,[switch]$InstallIfMissing){
 $paths=Get-TailscalePaths460
 if(!(Test-Path -LiteralPath $paths.Cli)){
  if($Prepare-and$InstallIfMissing){Install-TailscaleClient460|Out-Host;$paths=Get-TailscalePaths460}
  else{return [pscustomobject]@{version=1;code='NOT_INSTALLED';responding=$false;clientConnected=$false;remoteSchoolReady=$false;message='Tailscale غير مثبت. اختر «فحص وإصلاح VPN» لتثبيت النسخة الرسمية المضمنة.'}}
 }
 $service=Get-TailscaleService460
 if(!$service){throw 'VPN_SERVICE_MISSING: خدمة Tailscale غير موجودة رغم وجود ملفات البرنامج؛ يلزم إصلاح المثبت الرسمي مع الاحتفاظ ببياناته.'}
 if($service.Status-ne'Running'){
  if(!$Prepare){return [pscustomobject]@{version=1;code='SERVICE_STOPPED';responding=$false;clientConnected=$false;remoteSchoolReady=$false;message='خدمة Tailscale متوقفة. اختر فحص وإصلاح VPN من معالج يعمل بصلاحيات المسؤول.'}}
  Set-TailscaleServiceRunning460|Out-Host
 }
 try{$state=Read-TailscaleStatus460}
 catch{
  if(!$Prepare){throw}
  Write-Output 'تعذر فحص VPN؛ ستُعاد خدمة Tailscale وحدها مرة واحدة مع الاحتفاظ بإعداداتها.'|Out-Host
  try{Set-TailscaleServiceRunning460 -Restart|Out-Host;$state=Read-TailscaleStatus460}
  catch{
   $pending=Get-TailscaleRebootPending460
   if($pending){throw 'VPN_REBOOT_PENDING: لم تستجب خدمة VPN بعد محاولة إصلاحها، وWindows لديه إعادة تشغيل معلّقة. احفظ عملك وأعد تشغيل الكمبيوتر ثم أعد فحص VPN؛ لم يُعتمد الاتصال البعيد.'}
   throw 'VPN_SERVICE_NOT_RESPONDING: لم تستجب خدمة Tailscale بعد إعادة تشغيلها. يلزم مراجعة تثبيت VPN؛ لم يُعتمد اتصال بعيد ولم تتغير قاعدة المدرسة.'
  }
 }
 return Convert-TailscaleReadiness460 $state
}
function Show-TailscaleClient460 {
 $paths=Get-TailscalePaths460
 if(!(Test-Path -LiteralPath $paths.Gui)){throw 'VPN_GUI_MISSING: ثبّت Tailscale من خطوة فحص وإصلاح VPN أولًا.'}
 Start-Process -FilePath $paths.Gui -WindowStyle Normal
 Write-Output 'فُتح عميل Tailscale الرسمي بجوار الساعة. تسجيل الدخول يتم في متصفح حسابك؛ المعالج لا يجمع كلمة مرور VPN.'
}
