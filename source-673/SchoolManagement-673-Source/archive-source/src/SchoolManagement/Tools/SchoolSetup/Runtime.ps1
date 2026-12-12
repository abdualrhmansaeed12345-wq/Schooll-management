[CmdletBinding()]
param([ValidateSet('Preflight','InstallFiles','ValidateInstallFiles','Prepare','PreparePending481','ResumeApproved481','Test','PhoneTest','PhoneTestVpn','Vpn','VpnStatus','VpnRepair','VpnOpen')][string]$Action='Preflight',
      [string]$SchoolId='', [string]$LanIPv4='',[switch]$RepairMovedBridge766)
$ErrorActionPreference='Stop'
# When Windows PowerShell 5.1 is spawned from pwsh 7 (including Windows CI),
# PSModulePath may prioritize Core-only binary modules. Prefer Desktop's own
# signed built-ins first, without modifying machine-wide module settings.
if ($PSVersionTable.PSEdition -eq 'Desktop') {
 $windowsModuleRoot=Join-Path $PSHOME 'Modules'
 $inheritedModules=@($env:PSModulePath -split ';' | Where-Object {
   $_ -and $_.TrimEnd([char]92) -ine $windowsModuleRoot.TrimEnd([char]92) -and
   $_ -notmatch '(?i)[\\/]PowerShell[\\/]7[\\/]Modules'
 })
 $env:PSModulePath=(@($windowsModuleRoot)+$inheritedModules) -join ';'
}
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$OutputEncoding=[Text.UTF8Encoding]::new($false)
$SchoolId=$SchoolId.Trim().ToUpperInvariant()
$root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..')).TrimEnd('\')
$env:PATH=(Join-Path $root 'Dependencies\Node')+';'+$env:PATH
. (Join-Path $root 'Tools\SourceDelivery435\ProjectPaths435.ps1')
. (Join-Path $root 'Tools\SourceDelivery435\LocalHostRuntime435.ps1')
$packageArch=Get-SchoolPackageArchitecture435 $root
$bridgeFile="DistributionTools\school-bridge-windows-$packageArch.exe"
$vcFile="Dependencies\VCRuntime\vc_redist.$packageArch.exe"
$webViewFile="Dependencies\WebView2\MicrosoftEdgeWebView2RuntimeInstaller$($packageArch.ToUpperInvariant()).exe"
$vpnArch=if($packageArch -eq 'x86'){'x86'}else{'amd64'}
function WriteJson($path,$value){[IO.File]::WriteAllText($path,($value|ConvertTo-Json -Depth 8),[Text.UTF8Encoding]::new($false))}
function RequireAdmin {
 $principal=New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
 if(!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){throw 'شغّل معالج الإعداد بصلاحيات المسؤول.'}
}
# Compatibility is limited to this setup process and child script scopes. The
# original modules remain preferred; no adapter, prefix, MAC or gateway is invented.
$script:SetupNativeIp722=Get-Command 'NetTCPIP\Get-NetIPAddress' -ErrorAction SilentlyContinue
$script:SetupNativeTcp722=Get-Command 'NetTCPIP\Get-NetTCPConnection' -ErrorAction SilentlyContinue
function Invoke-SetupHelper722([string[]]$Arguments){
 # These helper arguments are command names, mode names, service names and IPs;
 # they contain no spaces or shell syntax. FileName is passed independently.
 # Start-Process -PassThru can lose ExitCode on Windows PowerShell 5.1 after a
 # short-lived helper exits. Own the native Process and both redirected pipes.
 if(!$Arguments.Count -or @($Arguments|Where-Object {$_ -cnotmatch '\A[A-Za-z0-9.*:-]+\z'}).Count){throw 'وسائط فحص المثبت غير صالحة.'}
 $start=[Diagnostics.ProcessStartInfo]::new()
 $start.FileName=Join-Path $root 'SchoolSetup.exe';$start.Arguments=$Arguments -join ' '
 $start.WorkingDirectory=$root;$start.UseShellExecute=$false;$start.CreateNoWindow=$true
 $start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
 $start.StandardOutputEncoding=[Text.UTF8Encoding]::new($false)
 $start.StandardErrorEncoding=[Text.UTF8Encoding]::new($false)
 $process=[Diagnostics.Process]::new();$process.StartInfo=$start
 try{
  if(!$process.Start()){throw 'تعذر تشغيل فحص المثبت.'}
  # Drain both pipes concurrently before waiting; diagnostic output must never
  # fill a pipe and deadlock the parent. Keep every wait bounded.
  $stdout=$process.StandardOutput.ReadToEndAsync();$stderr=$process.StandardError.ReadToEndAsync()
  if(!$process.WaitForExit(15000)){
   try{$process.Kill();[void]$process.WaitForExit(1000)}catch{Write-Debug ('تعذر إنهاء فحص المثبت: '+$_.Exception.GetType().Name)}
   throw 'انتهت مهلة فحص الشبكة أو مدير الخدمات. لم يثبت نجاح الفحص؛ أعد المحاولة.'
  }
  $exitCode=$process.ExitCode
  if(!$stdout.Wait(2000) -or !$stderr.Wait(2000)){throw 'انتهت مهلة قراءة نتيجة فحص المثبت؛ لم يثبت نجاحه.'}
  $text=$stdout.GetAwaiter().GetResult();$failure=$stderr.GetAwaiter().GetResult().Trim()
  if($null -eq $exitCode -or $exitCode -ne 0){throw ('فشل فحص المثبت ('+$exitCode+'): '+$failure)}
  if([string]::IsNullOrWhiteSpace($text)){throw 'لم يعد المثبت نتيجة تحقق مفهومة؛ لم يستكمل الإجراء.'}
  return ($text|ConvertFrom-Json)
 }finally{
  $process.Dispose()
 }
}
function Test-SetupLan722([string]$Address){
 $proof=Invoke-SetupHelper722 @('--network-probe',$Address,'Lan')
 if($proof.Success -ne $true -or [string]$proof.Address -cne $Address){throw 'لم تثبت إمكانية ربط خدمة المزامنة بعنوان الشبكة المحدد.'}
 return $proof
}
function Get-NetIPAddress {
 [CmdletBinding()]param([string]$AddressFamily='IPv4',[string]$IPAddress='')
 if($AddressFamily -ne 'IPv4'){throw 'فحص المثبت البديل مخصص لعناوين IPv4 فقط.'}
 $wanted=if($IPAddress){$IPAddress}else{$LanIPv4}
 if($script:SetupNativeIp722){
  try{
   $parameters=@{AddressFamily='IPv4';ErrorAction='Stop'};if($IPAddress){$parameters.IPAddress=$IPAddress}
   $found=@(& $script:SetupNativeIp722 @parameters)
   if(@($found|Where-Object {$_.IPAddress -eq $wanted -and $_.AddressState -eq 'Preferred'}).Count){return $found}
  }catch{Write-Debug ('تعذر فحص NetTCPIP؛ سيختبر المثبت ربط العنوان فعليًا: '+$_.Exception.Message)}
 }
 # This compatibility record means the exact address passed a bind/roundtrip,
 # not that Wine supplied Windows adapter metadata. It has no guessed prefix;
 # the unchanged firewall path uses its own LocalSubnet restriction.
 [void](Test-SetupLan722 $wanted)
 [pscustomobject]@{IPAddress=$wanted;AddressState='Preferred';ValidationSource722='ExactSocketBindAndRoundTrip'}
}
function Test-SetupPorts722([int[]]$Ports){
 $sockets=@()
 try{
  foreach($port in $Ports){
   if($port -lt 1024 -or $port -gt 65535){throw 'منفذ خدمة المدرسة خارج المجال المسموح.'}
   $socket=[Net.Sockets.Socket]::new([Net.Sockets.AddressFamily]::InterNetwork,[Net.Sockets.SocketType]::Stream,[Net.Sockets.ProtocolType]::Tcp)
   $sockets+=,$socket;$socket.ExclusiveAddressUse=$true
   $socket.Bind([Net.IPEndPoint]::new([Net.IPAddress]::Any,$port));$socket.Listen(1)
  }
  return $true
 }catch [Net.Sockets.SocketException]{
  # Windows may report WSAEACCES for an exclusively owned or reserved port.
  # Either result proves this candidate cannot be used; try the next tuple.
  $socketError=$_.Exception
  while($socketError -and $socketError -isnot [Net.Sockets.SocketException]){$socketError=$socketError.InnerException}
  if($socketError -and $socketError.SocketErrorCode -in @([Net.Sockets.SocketError]::AddressAlreadyInUse,[Net.Sockets.SocketError]::AccessDenied)){return $false}
  throw ('تعذر اختبار منافذ الخدمة فعليًا: '+$_.Exception.Message)
 }finally{foreach($socket in $sockets){$socket.Dispose()}}
}
function Get-NetTCPConnection {
 [CmdletBinding()]param([int[]]$LocalPort=@(),[string]$State='Listen')
 if($State -ne 'Listen'){throw 'فحص المثبت البديل مخصص لمنافذ الاستماع فقط.'}
 if($script:SetupNativeTcp722){
  try{
   $parameters=@{State='Listen';ErrorAction='Stop'};if($LocalPort.Count){$parameters.LocalPort=$LocalPort}
   $connections=@(& $script:SetupNativeTcp722 @parameters)
   if($connections.Count){return $connections}
  }catch{Write-Debug ('تعذر فحص منافذ NetTCPIP: '+$_.Exception.Message)}
 }
 try{
  $listeners=[Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
  foreach($listener in $listeners){if(!$LocalPort.Count -or $listener.Port -in $LocalPort){[pscustomobject]@{LocalAddress=$listener.Address.ToString();LocalPort=$listener.Port;State='Listen'}}}
 }catch{
  if(!$LocalPort.Count){throw ('تعذر تعداد المنافذ المفتوحة: '+$_.Exception.Message)}
  foreach($port in $LocalPort){if(!(Test-SetupPorts722 @($port))){[pscustomobject]@{LocalPort=$port;State='PortInUse';ValidationSource722='ExclusiveSocketBind'}}}
 }
}
function Select-SetupPorts722 {
 # Holding all three sockets together proves the selected tuple is available,
 # even when Wine has no TCP-management provider. The initializer checks again.
 for($offset=0;$offset -le 10000;$offset+=10){
  $ports=@(5155+$offset;5153+$offset;7443+$offset)
  if(Test-SetupPorts722 $ports){return @{DatabasePort=$ports[0];ApiPort=$ports[1];TlsPort=$ports[2]}}
 }
 throw 'لم توجد ثلاثة منافذ متاحة لخدمة المدرسة؛ لم تتغير الخدمات القائمة.'
}
function Get-SetupService722([string]$Name){
 try{
  $service=Get-CimInstance Win32_Service -Filter ("Name='"+$Name+"'") -ErrorAction Stop
  if($null -ne $service){return $service}
  # Some Wine CIM providers return no rows without reporting unsupported data.
  # Only the native service manager may confirm absence in that case.
 }
 catch{Write-Debug ('تعذر CIM؛ سيقرأ المثبت مدير الخدمات مباشرة: '+$_.Exception.Message)}
 $service=Invoke-SetupHelper722 @('--setup-service-info',$Name)
 if($service.Exists -eq $true){return $service}
 if($service.Exists -ne $false){throw 'لم يثبت وجود خدمة المدرسة أو غيابها؛ لم يتغير التثبيت.'}
}
function Get-SetupSchoolServices722 {
 try{
  $services=@(Get-CimInstance Win32_Service -ErrorAction Stop|Where-Object {$_.Name -like 'IntegratedSchool-*'})
  if($services.Count){return $services}
  # An empty provider result is not sufficient evidence to create another host.
 }
 catch{Write-Debug ('تعذر تعداد خدمات المدرسة بواسطة CIM: '+$_.Exception.Message)}
 return @(Invoke-SetupHelper722 @('--setup-service-info','*'))
}
function Get-SetupBackendProcesses722 {
 try{
  $running=@(Get-CimInstance Win32_Process -Filter "Name='SchoolManagement.SyncApi.exe'" -ErrorAction Stop)
  if($running.Count){return $running}
 }
 catch{Write-Debug ('تعذر CIM؛ سيقرأ المثبت قائمة العمليات الفعلية: '+$_.Exception.Message)}
 $processes=[Diagnostics.Process]::GetProcessesByName('SchoolManagement.SyncApi')
 try{foreach($process in $processes){[pscustomobject]@{ProcessId=$process.Id;Name='SchoolManagement.SyncApi.exe'}}}
 finally{foreach($process in $processes){$process.Dispose()}}
}
function Require-SetupFirewall722 {
 try{
  foreach($name in @('Get-NetFirewallProfile','Get-NetFirewallRule','New-NetFirewallRule','Remove-NetFirewallRule','Get-NetFirewallPortFilter','Get-NetFirewallAddressFilter','Get-NetFirewallApplicationFilter')){
   if(!(Get-Command ('NetSecurity\'+$name) -ErrorAction Stop)){throw ('الأداة غير متاحة: '+$name)}
  }
  if(!@(NetSecurity\Get-NetFirewallProfile -ErrorAction Stop).Count){throw 'لم يُرجع النظام إعدادات جدار حماية قابلة للتحقق.'}
 }catch{throw ('هذا النظام لا يتيح فحص قواعد جدار حماية خدمة المدرسة بأمان: '+$_.Exception.Message+'. لم تُفتح منافذ عامة ولم تُنشأ قاعدة جديدة. استخدم وضع هذا الجهاز فقط أو الاستضافة الخارجية إذا كانت بيئة Wine لا تدعم هذه الحماية.')}
}
function RequireHostApproval481 {
 $approvalOut=[IO.Path]::GetTempFileName();$approvalError=[IO.Path]::GetTempFileName();$approvalCheck=$null
 try {
  $approvalCheck=Start-Process -FilePath (Join-Path $root 'SchoolSetup.exe') -ArgumentList @('--verify-owned-installation',$SchoolId) -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput $approvalOut -RedirectStandardError $approvalError
  # -Wait owns the completed process result; Refresh must not invalidate it.
  $approvalExit=$approvalCheck.ExitCode
  if($null -eq $approvalExit){throw 'تعذر تأكيد نتيجة فحص تصريح الجهاز؛ لم تبدأ خدمة المدرسة. أعد الفحص من المعالج.'}
  if($approvalExit -ne 0){throw 'يلزم إكمال تصريح الجهاز من داخل برنامج المدرسة قبل بدء الخدمة. تبقى التهيئة والبيانات محفوظة.'}
 } finally { if($approvalCheck){$approvalCheck.Dispose()};Remove-Item -LiteralPath @($approvalOut,$approvalError) -Force -ErrorAction SilentlyContinue }
}
function CheckFiles {
 foreach($file in @('SchoolSetup.exe','Client\SchoolManagement.Mobile.exe','Client\coreclr.dll','Client\resources.pri',
 'Dependencies\Node\node.exe','Dependencies\PostgreSQL\bin\initdb.exe','Dependencies\PostgreSQL\bin\postgres.exe',
 'Dependencies\PostgreSQL\bin\pg_ctl.exe','Dependencies\PostgreSQL\bin\psql.exe','Dependencies\PostgreSQL\bin\createdb.exe',
 'Dependencies\PostgreSQL\bin\pg_isready.exe','artifacts\Build435\Runtime\Backend\SchoolManagement.SyncApi.exe',
 'artifacts\Build435\Runtime\Backend\coreclr.dll',$bridgeFile)){
  if(!(Test-Path -LiteralPath (Join-Path $root $file) -PathType Leaf)){throw ('ملف تشغيل مفقود: '+$file)}
 }
 $migrationFolder=Join-Path $root 'ServerV2\SchoolManagement.SyncApi\Sql'
 foreach($name in @('001_init.sql','002_school_accounts.sql','003_record_storage.sql','004_export_budget.sql','005_native_ack.sql','006_native_registration.sql','007_online_proofs.sql')){
  if(!(Test-Path -LiteralPath (Join-Path $migrationFolder $name) -PathType Leaf)){throw ('ملف تهيئة قاعدة البيانات مفقود: '+$name)}
 }
 $runtimeOut=[IO.Path]::GetTempFileName()
 $runtimeError=[IO.Path]::GetTempFileName();$runtimeCheck=$null
 try {
  $runtimeCheck=Start-Process -FilePath (Join-Path $root 'SchoolSetup.exe') -ArgumentList @('--verify-runtime',('"'+$root+'"')) -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput $runtimeOut -RedirectStandardError $runtimeError
  $runtimeExit=$runtimeCheck.ExitCode
  if($null -eq $runtimeExit){throw 'تعذر تأكيد نتيجة فحص ملفات التشغيل؛ لم يستكمل التثبيت. أعد الفحص من المعالج.'}
  $runtimeText=Get-Content -LiteralPath $runtimeOut -Raw -Encoding UTF8
  $runtimeFailure=Get-Content -LiteralPath $runtimeError -Raw -Encoding UTF8
  if($runtimeText){Write-Output $runtimeText}
  Write-Output ('رمز نتيجة فحص ملفات التشغيل: '+$runtimeExit)
  if($runtimeExit -ne 0){throw ('حزمة ملفات التشغيل غير مكتملة أو غير مطابقة. '+$runtimeFailure)}
 } finally {
  if($runtimeCheck){$runtimeCheck.Dispose()}
  Remove-Item -LiteralPath @($runtimeOut,$runtimeError) -Force -ErrorAction SilentlyContinue
 }
}
function ValidateInstallPayload464 {
 foreach($spec in @(
  @($vcFile,'O=Microsoft Corporation'),
  @($webViewFile,'O=Microsoft Corporation'),
  @("Tools\SchoolSetup\Vpn\tailscale-setup-$vpnArch.msi",'O=Tailscale Inc\.')
 )){
  $file=Join-Path $root $spec[0]
  $sig=Get-AuthenticodeSignature -LiteralPath $file
  if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch $spec[1]){throw ('توقيع متطلبات التشغيل المرفقة غير صالح: '+$spec[0])}
 }
}
function Test-PairedListener766($profile766){
 $file766=Join-Path $hostRoot 'bridge\local-host.json'
 if(!(Test-Path -LiteralPath $file766 -PathType Leaf)){return $false}
 $config766=Get-Content -LiteralPath $file766 -Raw -Encoding UTF8|ConvertFrom-Json
 $uri766=[Uri]$profile766.localEndpoint
 return ($profile766.schoolId -ceq $SchoolId -and $uri766.Scheme -eq 'https' -and
  $profile766.mode -ceq 'local-relay' -and $profile766.certificateSha256 -cmatch '^[0-9a-f]{64}$' -and
  $profile766.authorityId -cmatch '^LAN435-[0-9a-f]{32}$' -and
  $config766.listen -ceq ('0.0.0.0:'+$uri766.Port) -and
  $config766.profile.schoolId -ceq $SchoolId -and
  $config766.profile.authorityId -ceq $profile766.authorityId -and
  $config766.profile.localEndpoint -ceq $profile766.localEndpoint -and
  $config766.profile.certificateSha256 -ceq $profile766.certificateSha256)
}
function GetLan {
 $ip=$null
 if(![Net.IPAddress]::TryParse($LanIPv4,[ref]$ip) -or $ip.AddressFamily -ne [Net.Sockets.AddressFamily]::InterNetwork){throw 'اختر عنوان IPv4 لشبكة المدرسة.'}
 $b=$ip.GetAddressBytes()
 if(!($b[0] -eq 10 -or ($b[0] -eq 172 -and $b[1] -ge 16 -and $b[1] -le 31) -or ($b[0] -eq 192 -and $b[1] -eq 168))){throw 'يلزم عنوان شبكة محلية خاص.'}
 [void](Test-SetupLan722 $ip.ToString())
 $addresses=@(Get-NetIPAddress -AddressFamily IPv4 -IPAddress $ip.ToString() | Where-Object {$_.IPAddress -eq $ip.ToString() -and $_.AddressState -eq 'Preferred'})
 if(!$addresses.Count){throw 'لم تثبت صلاحية عنوان المدرسة على هذا الجهاز. أدخل عنوان الوايرليس الفعلي ثم أعد الفحص.'}
 return $addresses[0]
}
function CheckIdentity {
 if($SchoolId -cnotmatch '^SCH-[A-Z2-9]{6,24}$'){throw 'رمز المدرسة مفقود أو غير صالح. افتح برنامج المدرسة وسجّل الدخول بحساب المدير، ثم انسخ رمز SCH- كاملًا إلى خانة رمز المدرسة في المعالج. استخدم رمز المدرسة القائمة.'}
 $area=Join-Path $root 'artifacts\LocalHost435'
 if(Test-Path $area){foreach($folder in Get-ChildItem $area -Directory){if($folder.Name -cmatch '^SCH-' -and $folder.Name -cne $SchoolId){throw 'هذا التثبيت مرتبط بمدرسة أخرى. لم تنشأ نسخة إضافية ولم تتغير المدرسة القائمة.'}}}
 $selection=Join-Path $area 'selected-school.json'
 if(Test-Path $selection){$s=Get-Content $selection -Raw -Encoding UTF8|ConvertFrom-Json;if($s.schoolId -cne $SchoolId){throw 'رمز المدرسة لا يطابق التثبيت القائم.'}}
}
function WebViewReady {
 foreach($key in @('HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
 'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}',
 'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}')){
  $v=(Get-ItemProperty -LiteralPath $key -ErrorAction SilentlyContinue).pv
  if($v -and $v -ne '0.0.0.0'){return $true}
 }
 return $false
}
function VcRuntimeVersion {
 $best=[version]'0.0'
 foreach($key in @("HKLM:\SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\$packageArch","HKLM:\SOFTWARE\WOW6432Node\Microsoft\VisualStudio\14.0\VC\Runtimes\$packageArch")){
  $value=Get-ItemProperty -LiteralPath $key -ErrorAction SilentlyContinue
  if($value.Installed -eq 1 -and $value.Version){$version=[version]([string]$value.Version).TrimStart('v');if($version -gt $best){$best=$version}}
 }
 return $best
}
function CheckPlatform {
 # The bundled PostgreSQL Windows tools cannot re-execute under non-ASCII
 # installation paths on every system locale. Refuse NEW cluster creation
 # before writing any private host state. Existing prepared schools remain intact.
 $preparedHost=Join-Path $root ('artifacts\LocalHost435\'+$SchoolId+'\host.json')
 if($root -cmatch '[^\x20-\x7e]' -and !(Test-Path -LiteralPath $preparedHost -PathType Leaf)){
  throw 'INSTALL_PATH_UNSUPPORTED515: لتهيئة مدرسة جديدة استخدم مسار تثبيت بحروف إنجليزية مثل C:\IntegratedSchool. لم تنشأ قاعدة جديدة. لا تنقل أو تحذف بيانات مدرسة موجودة.'
 }
 [void](GetLan)
 if([Environment]::OSVersion.Version.Build -lt 19041){throw 'يلزم Windows 10 إصدار 2004 أو أحدث.'}
 if(([IO.DriveInfo]::new([IO.Path]::GetPathRoot($root))).AvailableFreeSpace -lt 3GB){throw 'يلزم 3 جيجابايت متاحة على الأقل لبيانات المدرسة.'}
 Require-SetupFirewall722
 [void](Get-SetupSchoolServices722)
 try{
  $wifi=@(Get-NetAdapter -IncludeHidden -ErrorAction Stop | Where-Object {$_.NdisPhysicalMedium -eq 9 -or $_.PhysicalMediaType -match '802.11|Wireless'})
  Write-Output ('بطاقات Wi-Fi المكتشفة: '+$wifi.Count+'. نجاح الربط المحلي لا يثبت وصول جهاز آخر؛ أكمل اختبار الهاتف.')
 }catch{Write-Output ('خصائص كرت الشبكة غير متاحة في هذه البيئة؛ نجح اختبار ربط العنوان الفعلي. يلزم اختبار جهاز آخر على الوايرليس. تفاصيل التعداد: '+$_.Exception.Message)}
 Write-Output 'فحص Windows والمساحة والشبكة وملفات التشغيل: ناجح.'
}
function InstallShortcuts([string]$menu,[string]$desktop){
 # Use Unicode shell APIs: WScript automation loses Arabic paths on ANSI hosts.
 . (Join-Path $PSScriptRoot 'Shortcuts515.ps1')
 [string]$target=[IO.Path]::Combine($root,'SchoolSetup.exe')
 [string]$client=[IO.Path]::Combine($root,'Client')
 [string]$icon=[IO.Path]::Combine($client,'SchoolManagement.Mobile.exe')
 foreach($folder in @($menu,$desktop)){
  if([string]::IsNullOrWhiteSpace($folder)){throw 'تعذر تحديد مجلد اختصارات Windows.'}
  [void][IO.Directory]::CreateDirectory($folder)
 }
 [SchoolSetupUnicodeShortcut515]::Save([IO.Path]::Combine($menu,'إعداد خدمة المدرسة.lnk'),$target,'',$root,'')
 [SchoolSetupUnicodeShortcut515]::Save([IO.Path]::Combine($desktop,'نظام إدارة المدارس المتكامل.lnk'),$target,'--launch-client',$client,$icon)
 [SchoolSetupUnicodeShortcut515]::Save([IO.Path]::Combine($menu,'برنامج المدرسة.lnk'),$target,'--launch-client',$client,$icon)
}
$mutex=New-Object Threading.Mutex($false,'Global\IntegratedSchoolSetup')
$locked=$false
try {
 try{$locked=$mutex.WaitOne(0)}catch [Threading.AbandonedMutexException]{$locked=$true}
 if(!$locked){throw 'توجد تهيئة أخرى قيد التشغيل؛ انتظر انتهاء المعالج الآخر.'}
 CheckFiles
 if($Action -in @('InstallFiles','ValidateInstallFiles')){
  ValidateInstallPayload464
  if($Action -eq 'ValidateInstallFiles'){Write-Output 'اجتاز مسار التحقق الفعلي لخطوة تثبيت الملفات فحص البصمات والمكونات والتواقيع؛ لم تتغير إعدادات Windows أو بيانات المدرسة.';exit 0}
 }
 if($Action -eq 'InstallFiles'){
  RequireAdmin
  $vc=Join-Path $root $vcFile
  $signature=Get-AuthenticodeSignature -LiteralPath $vc
  if($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation'){throw 'تعذر التحقق من توقيع حزمة Microsoft Visual C++.'}
  $versionText=[regex]::Match((Get-Item -LiteralPath $vc).VersionInfo.ProductVersion,'\d+\.\d+\.\d+(?:\.\d+)?').Value
  if(!$versionText){throw 'تعذر قراءة إصدار Microsoft Visual C++ المرفق.'}
  $requiredVersion=[version]$versionText
  if((VcRuntimeVersion) -lt $requiredVersion){
   $vcProcess=Start-Process $vc -ArgumentList '/install /quiet /norestart' -WindowStyle Hidden -Wait -PassThru
   $vcExit=$vcProcess.ExitCode;$vcProcess.Dispose()
   if($null -eq $vcExit){throw 'لم يؤكد Windows نتيجة مثبت Microsoft Visual C++؛ لم يستكمل التثبيت.'}
   if($vcExit -notin @(0,3010,1638) -or (VcRuntimeVersion) -lt $requiredVersion){throw 'لم يكتمل تثبيت Microsoft Visual C++.'}
   if($vcExit -eq 3010){Write-Output 'تحتاج متطلبات Microsoft إعادة تشغيل Windows قبل إكمال تهيئة الخدمة.'}
  }
  $data=Join-Path $root 'Client\SchoolData';New-Item -ItemType Directory -Force $data|Out-Null
  & icacls.exe $data /grant '*S-1-5-32-545:(OI)(CI)M' | Out-Null
  if($LASTEXITCODE -ne 0){throw 'تعذر منح حسابات Windows صلاحية حفظ بيانات التطبيق.'}
  if(!(WebViewReady)){
   $installer=Join-Path $root $webViewFile
   $sig=Get-AuthenticodeSignature -LiteralPath $installer
   if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'O=Microsoft Corporation'){throw 'تعذر التحقق من توقيع مثبت WebView2 الرسمي.'}
   $process=Start-Process $installer -ArgumentList '/silent /install' -WindowStyle Hidden -Wait -PassThru
   $webViewExit=$process.ExitCode;$process.Dispose()
   if($null -eq $webViewExit){throw 'لم يؤكد Windows نتيجة مثبت WebView2؛ لم يستكمل التثبيت.'}
   if($webViewExit -notin @(0,3010) -or !(WebViewReady)){throw 'لم يكتمل تثبيت WebView2؛ راجع سجل Microsoft وأعد تشغيل المعالج.'}
  }
  $menu=Join-Path ([Environment]::GetFolderPath('CommonPrograms')) 'نظام إدارة المدارس المتكامل'
  # Public desktop is shared by Windows users, including when UAC uses another administrator account.
  $desktop=[Environment]::GetFolderPath('CommonDesktopDirectory')
  InstallShortcuts $menu $desktop
  # Remember verified installation roots for a later delivery/UAC run; never relocate school data.
  $registryView=if([Environment]::Is64BitOperatingSystem){[Microsoft.Win32.RegistryView]::Registry64}else{[Microsoft.Win32.RegistryView]::Registry32}
  $machineKey=[Microsoft.Win32.RegistryKey]::OpenBaseKey([Microsoft.Win32.RegistryHive]::LocalMachine,$registryView)
  try {
   $registration=$machineKey.CreateSubKey('SOFTWARE\AlHumairi\IntegratedSchool')
   try {
    $roots=@(@($registration.GetValue('InstallRoots',@()))+@($root)|Where-Object {$_ -is [string] -and $_}|Select-Object -Unique)
    $registration.SetValue('InstallRoots',[string[]]$roots,[Microsoft.Win32.RegistryValueKind]::MultiString)
   } finally {$registration.Dispose()}
  } finally {$machineKey.Dispose()}
  Write-Output 'ملفات البرنامج والمتطلبات جاهزة. للمدرسة الجديدة تابع حجز رمزها وتهيئة الخدمة من المعالج قبل أول تشغيل. للمدرسة القائمة احتفظ برمزها الحالي وسجّل الدخول بحساب مديرها.'
  exit 0
 }
 if($Action -in @('VpnStatus','VpnRepair','VpnOpen')){
  . (Join-Path $root 'Tools\SourceDelivery435\TailscaleClient460.ps1')
  if($Action -eq 'VpnOpen'){Show-TailscaleClient460;exit 0}
  if($Action -eq 'VpnRepair'){RequireAdmin;$vpn=Get-TailscaleClientReadiness460 -Prepare -InstallIfMissing}else{$vpn=Get-TailscaleClientReadiness460}
  WriteJson (Join-Path $root 'vpn-client-readiness.json') $vpn
  Write-Output $vpn.message
  if($Action -eq 'VpnRepair'-and$vpn.code-eq'LOGIN_REQUIRED'){Show-TailscaleClient460}
  exit 0
 }
 RequireAdmin
 if($Action -eq 'Preflight' -and [string]::IsNullOrWhiteSpace($SchoolId)){
  CheckPlatform
  $ports=Select-SetupPorts722
  Write-Output ('المنافذ المتاحة لتهيئة جديدة عند الحاجة: PostgreSQL '+$ports.DatabasePort+'، API '+$ports.ApiPort+'، HTTPS '+$ports.TlsPort)
  Write-Output 'اكتمل فحص المتطلبات العامة فقط. أدخل رمز المدرسة لفحص خدمتها أو تهيئتها. لم تُنشأ قاعدة أو شهادة أو خدمة.'
  exit 0
 }
 CheckIdentity
 if($Action -eq 'Vpn'){
  & (Join-Path $root 'Tools\SourceDelivery435\Configure-SchoolVpn459.ps1') -SchoolId $SchoolId
  exit 0
 }
 $hostRoot=Resolve-SchoolProjectPath435 -ProjectRoot $root -Path ('artifacts\LocalHost435\'+$SchoolId)
 $serviceName='IntegratedSchool-'+$SchoolId
 $serviceCommand='"'+(Join-Path $root 'SchoolSetup.exe')+'" --service '+$SchoolId
 $existing=Get-SetupService722 $serviceName
 if($existing -and ($existing.PathName -cne $serviceCommand -or $existing.StartName -notin @('NT AUTHORITY\LocalService','NT AUTHORITY\Local Service'))){throw 'توجد خدمة بالاسم نفسه من مسار أو حساب آخر. لم تتغير.'}
 $pendingApproval481=$Action -eq 'PreparePending481'
 if($pendingApproval481 -and $existing -and $existing.State -ne 'Stopped'){throw 'الخدمة تعمل أو يتغير وضعها. لم تتغير تهيئتها؛ أكمل تصريح الجهاز من برنامج المدرسة أو انتظر توقف الخدمة.'}
 if($Action -eq 'ResumeApproved481'){
  $resumeProfile=Join-Path $hostRoot 'bridge\school-connection.public.json'
  if(!(Test-Path -LiteralPath $resumeProfile -PathType Leaf)){throw 'حُفظ تصريح الجهاز. أكمل تهيئة المدرسة من المعالج أولًا؛ لم تُنشأ قاعدة بديلة.'}
  $profile481=Get-Content -LiteralPath $resumeProfile -Raw -Encoding UTF8|ConvertFrom-Json
  if($profile481.schoolId -cne $SchoolId){throw 'هوية الاتصال المحفوظة لا تطابق المدرسة المعتمدة.'}
  $LanIPv4=([Uri]$profile481.localEndpoint).Host
  # With a verified wildcard listener the logical TLS address need not
  # still be assigned to a NIC. Never guess between new LANs.
  if(Test-PairedListener766 $profile481){
   $live766=@([Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
    Where-Object {$_.OperationalStatus -eq 'Up'} |
    ForEach-Object {$_.GetIPProperties().UnicastAddresses} |
    ForEach-Object {$_.Address.ToString()} |
    Where-Object {$_ -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)'} | Sort-Object -Unique)
   if($LanIPv4 -notin $live766){
    if($live766.Count -ne 1){throw 'تغيّر عنوان الشبكة. اختر عنوان الشبكة المحلية الحالي في المعالج ثم تابع تهيئة المدرسة برمزها المحفوظ.'}
    $LanIPv4=$live766[0]
   }
  }
 }
 if($Action -in @('Prepare','ResumeApproved481')){RequireHostApproval481}
 if($Action -in @('Preflight','Prepare','PreparePending481','ResumeApproved481')){
  CheckPlatform
  if(Test-Path $hostRoot){
   foreach($relative in @('host.json','postgres-data\PG_VERSION','database.private','bootstrap.private','bridge\school-connection.public.json')){
    if(!(Test-Path (Join-Path $hostRoot $relative))){throw 'توجد تهيئة سابقة غير مكتملة؛ حُفظت كما هي. راجع سجلات مجلد الخدمة قبل المتابعة.'}
   }
   $c=Get-Content (Join-Path $hostRoot 'host.json') -Raw -Encoding UTF8|ConvertFrom-Json
   $p=Get-Content (Join-Path $hostRoot 'bridge\school-connection.public.json') -Raw -Encoding UTF8|ConvertFrom-Json
   if($c.schoolId -cne $SchoolId -or $p.schoolId -cne $SchoolId){throw 'هوية الخدمة غير مطابقة.'}
   if(([Uri]$p.localEndpoint).Host -ne $LanIPv4){
    if(!(Test-PairedListener766 $p)){throw 'لم تتطابق تهيئة الخدمة مع شهادة المدرسة. استخدم عنوانها السابق أو انقل الاتصال بطريقة موثقة.'}
    Write-Output 'تغيّر عنوان الشبكة. بقيت هوية المدرسة وشهادتها وعنوانها المنطقي كما هي. اختبر اتصال الهاتف من الشبكة الجديدة.'
   }
   Write-Output 'سيُعاد استخدام قاعدة المدرسة وشهادتها القائمتين دون إعادة إنشائهما.'
  }else{
   $otherApi=@(Get-SetupBackendProcesses722)
   $otherServices=@(Get-SetupSchoolServices722|Where-Object {$_.Name -ne $serviceName})
   if($otherApi.Count -or $otherServices.Count){throw 'يوجد خادم مدرسة آخر على هذا الكمبيوتر. راجع التثبيت القائم أولًا؛ لم تُنشأ قاعدة أو خدمة ثانية.'}
   $ports=Select-SetupPorts722
   Write-Output ('المنافذ المتاحة: PostgreSQL '+$ports.DatabasePort+'، API '+$ports.ApiPort+'، HTTPS '+$ports.TlsPort)
  }
  if($Action -eq 'Preflight'){exit 0}
  if(!(Test-Path $hostRoot)){
   if($Action -eq 'ResumeApproved481'){throw 'ملفات الخدمة المحفوظة غير موجودة. أكمل التهيئة من المعالج؛ لم تُنشأ قاعدة بديلة.'}
   & (Join-Path $root 'Deployment\Hybrid435\Initialize-LocalSchool435.ps1') -SchoolId $SchoolId -LanIPv4 $LanIPv4 -PgBin (Join-Path $root 'Dependencies\PostgreSQL\bin') -PublishedBackend (Join-Path $root 'artifacts\Build435\Runtime\Backend') -BridgeExe (Join-Path $root $bridgeFile) -HostRoot $hostRoot -AcceptPreviewLimits @ports
  }
  & icacls.exe $hostRoot /grant '*S-1-5-19:(OI)(CI)M' | Out-Null
  if($LASTEXITCODE -ne 0){throw 'تعذر منح حساب الخدمة المقيد صلاحية المجلد الخاص.'}
  # This public subnet-scoped gateway survives DHCP/interface restarts. Exact TLS pin remains unchanged.
  $config=Join-Path $hostRoot 'bridge\local-host.json';$bridgeConfig=Get-Content $config -Raw -Encoding UTF8|ConvertFrom-Json
  $bridgeConfig.listen='0.0.0.0:'+([Uri]$bridgeConfig.profile.localEndpoint).Port
  WriteJson $config $bridgeConfig
  & (Join-Path $root 'Tools\SourceDelivery435\Allow-LocalSchoolPhones435.ps1') -SchoolId $SchoolId -FollowLocalSubnets -RepairMovedBridge766:$RepairMovedBridge766
  if(!$existing){
   # Structured CIM arguments preserve the quoted executable path in Windows PowerShell 5.1.
   $startMode481=if($pendingApproval481){'Manual'}else{'Automatic'}
   $created=$null
   try{$created=Invoke-CimMethod -ClassName Win32_Service -MethodName Create -Arguments @{Name=$serviceName;DisplayName=('School '+$SchoolId);PathName=$serviceCommand;ServiceType=[byte]16;ErrorControl=[byte]1;StartMode=$startMode481;DesktopInteract=$false;StartName='NT AUTHORITY\LocalService';StartPassword=''} -ErrorAction Stop}
   catch{
    # Re-read after a provider failure: it may have created the service before
    # losing its reply. Never retry creation over an existing service.
    Write-Debug ('تعذر إنشاء الخدمة بواسطة CIM: '+$_.Exception.Message)
    $after=Get-SetupService722 $serviceName
    if(!$after){$approvalMode722=if($pendingApproval481){'Pending'}else{'Approved'};[void](Invoke-SetupHelper722 @('--setup-create-service',$SchoolId,$approvalMode722))}
   }
   if($created -and $created.ReturnValue -ne 0){throw ('تعذر إنشاء خدمة Windows: '+$created.ReturnValue+'. بيانات التهيئة محفوظة لإعادة المحاولة.')}
   $installedService=Get-SetupService722 $serviceName
   if(!$installedService -or $installedService.PathName -cne $serviceCommand -or $installedService.StartName -notin @('NT AUTHORITY\LocalService','NT AUTHORITY\Local Service') -or $installedService.State -ne 'Stopped'){throw 'لم تثبت مطابقة مسار الخدمة وحسابها المقيد وحالتها المتوقفة؛ لم تتغير طريقة تشغيلها.'}
   & sc.exe failure $serviceName reset= 86400 actions= restart/15000/restart/30000/restart/60000 | Out-Null
   if($LASTEXITCODE -ne 0){throw 'تعذر ضبط إعادة تشغيل الخدمة.'}
  }
  $serviceStart481=if($pendingApproval481){'demand'}else{'delayed-auto'}
  & sc.exe config $serviceName start= $serviceStart481 | Out-Null
  if($LASTEXITCODE -ne 0){throw 'تعذر ضبط طريقة بدء خدمة المدرسة.'}
  WriteJson (Join-Path $root 'artifacts\LocalHost435\selected-school.json') @{schoolId=$SchoolId}
  $public=Join-Path $root 'Public';New-Item -ItemType Directory -Force $public|Out-Null
  # The owned LocalService publisher updates public receipts only; its key stays in the separate protected provisioning folder.
  & icacls.exe $public /grant '*S-1-5-19:(OI)(CI)M' | Out-Null
  if($LASTEXITCODE -ne 0){throw 'تعذر منح خدمة المدرسة صلاحية تحديث إيصال دليل الدخول العام.'}
  Copy-Item (Join-Path $hostRoot 'bridge\school-connection.public.json') (Join-Path $public 'school-connection.public.json') -Force
  if($pendingApproval481){
   Write-Output 'حُفظت تهيئة المدرسة وملف اتصالها. الخدمة متوقفة وبدؤها يدوي حتى إكمال تصريح الإدارة من داخل برنامج المدرسة.'
   exit 0
  }
  Start-Service $serviceName
 }
 if($Action -in @('Prepare','ResumeApproved481','Test')){
  $ready=$null;$last=''
  for($attempt=0;$attempt -lt 40;$attempt++){
   try{$ready=Test-SchoolLocalReady435 -ProjectRoot $root -HostRoot $hostRoot -HostLocal;break}catch{$last=$_.Exception.Message;if($attempt -lt 39){Start-Sleep -Milliseconds $(if($attempt -lt 4){350}else{2200})}}
  }
  if(!$ready){throw ('تعذر إثبات سلامة الخدمة: '+$last+'. راجع service.log داخل مجلد المدرسة.')}
  WriteJson (Join-Path $hostRoot 'setup-readiness.json') $ready
  Write-Output 'نجح التحقق من شهادة HTTPS وهوية المدرسة وقاعدة البيانات والخادم.'
  if($ready.schoolRegistered){Write-Output 'تسجيل المدرسة في الخدمة: مثبت. يلزم إكمال اختبار الحسابات والمزامنة على الهاتف.'}
  else{Write-Output 'الخدمة جاهزة لكن تسجيل المدرسة لم يكتمل بعد. افتح برنامج المدرسة وأكمل حساب المدير، ثم أنشئ المساحة وزامن المستخدمين. التهيئة الجديدة تجهز اتصالها المحلي تلقائيًا.'}
 }
 if($Action -in @('PhoneTest','PhoneTestVpn')){
  Require-SetupFirewall722
  $profile=Join-Path $hostRoot 'bridge\school-connection.public.json'
  if(!(Test-Path $profile)){throw 'أكمل تهيئة المدرسة أولًا.'}
  $p=Get-Content $profile -Raw -Encoding UTF8|ConvertFrom-Json
  $listener=[Net.Sockets.TcpListener]::new([Net.IPAddress]::Any,0);$listener.Start();$port=$listener.LocalEndpoint.Port;$listener.Stop()
  $mode=if($Action-eq'PhoneTestVpn'){'vpn'}else{'lan'}
  $remoteScope=if($mode-eq'vpn'){'100.64.0.0/10'}else{'LocalSubnet'}
  if($mode-eq'vpn'-and!$p.privateEndpoint){throw 'أكمل ربط VPN وتأكيد نشر مساره قبل اختبار الهاتف البعيد.'}
  $rule='IntegratedSchool-PhoneTest-'+[Guid]::NewGuid().ToString('N')
  try{
   New-NetFirewallRule -Name $rule -DisplayName 'School temporary phone test' -Direction Inbound -Action Allow -Program (Join-Path $root 'Dependencies\Node\node.exe') -Protocol TCP -LocalPort $port -RemoteAddress $remoteScope -Profile Any|Out-Null
   & (Join-Path $root 'Dependencies\Node\node.exe') (Join-Path $PSScriptRoot 'phone-test.cjs') $hostRoot $port $mode
   if($LASTEXITCODE -ne 0){throw 'لم يكتمل اختبار الهاتف. يوضح السجل هل وصلت الصفحة أو غاب تأكيدها أو تعذر الوصول؛ لا تحذف بيانات المدرسة.'}
  }finally{Remove-NetFirewallRule -Name $rule -ErrorAction Stop}
 }
}catch{
 if($_.Exception.Message -match '^Firewall conflict \[([a-z]+)\]'){
  $fields766=@{program='مسار البرنامج';filters='عدد المرشحات';state='حالة القاعدة أو اتجاهها';profile='ملف الشبكة';ports='المنافذ أو البروتوكول';addresses='العناوين';scope='نطاق الأجهزة'}
  [Console]::Error.WriteLine('تختلف قاعدة جدار الحماية في '+$fields766[$Matches[1]]+'. راجع القاعدة المحددة مع مسؤول الشبكة دون تعطيل الحماية. لم تُغيّر حدود الوصول.')
 }
 [Console]::Error.WriteLine($_.Exception.Message)
 if($env:SCHOOL_SETUP_DIAGNOSTICS -eq '1'){
  [Console]::Error.WriteLine('SETUP_ERROR_TYPE='+$_.Exception.GetType().FullName)
  [Console]::Error.WriteLine('SETUP_ERROR_LINE='+$_.InvocationInfo.ScriptLineNumber)
  [Console]::Error.WriteLine('SETUP_ERROR_STACK='+$_.ScriptStackTrace)
 }
 exit 1
}finally{if($locked){$mutex.ReleaseMutex()};$mutex.Dispose()}

