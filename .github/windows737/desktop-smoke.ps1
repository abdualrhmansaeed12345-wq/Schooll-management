[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Installation,[Parameter(Mandatory=$true)][string]$Reports,[ValidateSet('737','738')][int]$PackageRevision=737)
$ErrorActionPreference='Stop'
if($env:RUNNER_ENVIRONMENT -ne 'github-hosted' -or $env:GITHUB_ACTIONS -ne 'true'){throw 'This UI check requires a disposable hosted runner or the explicit isolated local build.'}
$Installation=[IO.Path]::GetFullPath($Installation).TrimEnd('\')
$expected=[IO.Path]::GetFullPath((Join-Path $env:RUNNER_TEMP 'windows737-source/artifacts/SchoolSetup/Windows737-Fresh')).TrimEnd('\')
if($Installation -cne $expected){throw 'Refusing to open or change another installation.'}
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes,System.Windows.Forms,System.Drawing
$client=Join-Path $Installation 'Client/SchoolManagement.Mobile.exe'
$setup=Join-Path $Installation 'SchoolSetup.exe'
$build=Get-Content -LiteralPath (Join-Path $Reports 'WINDOWS737_BUILD.json') -Raw | ConvertFrom-Json
$expectedProof=if($PackageRevision -eq 738){'windows737-package738-from-verified734-and737-v1'}else{'windows737-from-verified734-carrier-v1'}
if(!$build.completed -or $build.release -ne 737 -or $build.packageRevision -ne $PackageRevision -or $build.proofType -cne $expectedProof -or $build.applicationId -cne 'com.alhumairi.schoolmanagement'){throw 'The exact installer build and upgrade checks have not passed.'}
$runs=New-Object Collections.Generic.List[object]
$script:active=$null
$completed=$false
$cleanupPassed=$false
function ExactClient {
 $found=@()
 foreach($process in Get-Process -Name 'SchoolManagement.Mobile' -ErrorAction SilentlyContinue){
  try{if($process.MainModule.FileName -ieq $client){$found+=,$process}}catch{throw 'Cannot identify a running desktop process safely.'}
 }
 if($found.Count -gt 1){throw 'Multiple processes claim this exact synthetic installation.'}
 if($found.Count -eq 1){return $found[0]}
 return $null
}
function Button([string]$Name,[datetime]$Deadline){
 while([datetime]::UtcNow -lt $Deadline){
  $process=ExactClient
  if($process){
   $script:active=$process
   $byPid=New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ProcessIdProperty,[int]$process.Id)
   $byName=New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::NameProperty,$Name)
   $byType=New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ControlTypeProperty,[Windows.Automation.ControlType]::Button)
   $both=[Windows.Automation.AndCondition]::new($byPid,[Windows.Automation.AndCondition]::new($byName,$byType))
   $elements=[Windows.Automation.AutomationElement]::RootElement.FindAll([Windows.Automation.TreeScope]::Descendants,$both)
   $visible=@($elements | Where-Object {$_.Current.IsEnabled -and !$_.Current.IsOffscreen})
   if($visible.Count -gt 1){throw 'The requested admission control is ambiguous.'}
   if($visible.Count -eq 1){return $visible[0]}
  }
  Start-Sleep -Milliseconds 500
 }
 throw ('The actual installed app did not expose the required admission control: '+$Name)
}
function Screenshot([string]$Name){
 $process=ExactClient
 if(!$process){return}
 $window=[Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle)
 if(!$window){return}
 $rect=$window.Current.BoundingRectangle
 if($rect.Width -lt 100 -or $rect.Height -lt 100){return}
 $bitmap=New-Object Drawing.Bitmap([int]$rect.Width,[int]$rect.Height)
 $graphics=[Drawing.Graphics]::FromImage($bitmap)
 try{
  $graphics.CopyFromScreen([int]$rect.X,[int]$rect.Y,0,0,$bitmap.Size)
  $bitmap.Save((Join-Path $Reports $Name),[Drawing.Imaging.ImageFormat]::Png)
 }finally{$graphics.Dispose();$bitmap.Dispose()}
}
function CloseExactClient {
 $process=ExactClient
 if(!$process){return}
 # A normal window close is issued once. Do not manufacture a successful cold
 # exit by terminating a hung application.
 if(!$process.CloseMainWindow()){throw 'The actual desktop app refused its normal close request.'}
 if(!$process.WaitForExit(30000)){throw 'The actual desktop app did not close within 30 seconds.'}
 if(ExactClient){throw 'The desktop process is still running after its close.'}
 $script:active=$null
}
function ServiceInfo {
 $info=New-Object Diagnostics.ProcessStartInfo
 $info.FileName=$setup;$info.Arguments='--setup-service-info IntegratedSchool-SCH-FRTEST725'
 $info.UseShellExecute=$false;$info.CreateNoWindow=$true;$info.RedirectStandardOutput=$true;$info.RedirectStandardError=$true
 $process=[Diagnostics.Process]::Start($info)
 try{
  $outTask=$process.StandardOutput.ReadToEndAsync();$errTask=$process.StandardError.ReadToEndAsync()
  if(!$process.WaitForExit(30000)){$process.Kill();throw 'Disposable service inspection exceeded its deadline.'}
  $out=$outTask.GetAwaiter().GetResult();$err=$errTask.GetAwaiter().GetResult()
  if($process.ExitCode -ne 0){throw 'Cannot verify the disposable pending service for cleanup.'}
  return ($out | ConvertFrom-Json)
 }finally{$process.Dispose()}
}
function ValidateRequest([string]$Request){
 $validator=Join-Path $env:GITHUB_WORKSPACE '.github/windows725/Inspect/bin/Release/net10.0/Inspect.dll'
 if(!(Test-Path -LiteralPath $validator)){throw 'The compiled production request validator is missing.'}
 $info=New-Object Diagnostics.ProcessStartInfo
 $info.FileName='dotnet';$info.Arguments='"'+$validator+'" --admission-request SCH-FRTEST725'
 $info.UseShellExecute=$false;$info.CreateNoWindow=$true
 $info.RedirectStandardInput=$true;$info.RedirectStandardOutput=$true;$info.RedirectStandardError=$true
 # Windows PowerShell5 uses Console.InputEncoding for Process.StandardInput.
 # A UTF-8 BOM there changes the request before the unchanged parser sees it.
 $previousInputEncoding=[Console]::InputEncoding
 try{
  [Console]::InputEncoding=[Text.UTF8Encoding]::new($false,$true)
  $process=[Diagnostics.Process]::Start($info)
 }finally{[Console]::InputEncoding=$previousInputEncoding}
 try{
  $outTask=$process.StandardOutput.ReadToEndAsync();$errTask=$process.StandardError.ReadToEndAsync()
  $process.StandardInput.Write($Request);$process.StandardInput.Close()
  if(!$process.WaitForExit(30000)){$process.Kill();throw 'Production request validation exceeded its deadline.'}
  $out=$outTask.GetAwaiter().GetResult();$err=$errTask.GetAwaiter().GetResult()
  if($process.ExitCode -ne 0){
   # The inspector emits only fixed reason/type flags; never retain the request.
   try{
    $failure=$out | ConvertFrom-Json
    if($failure.valid -eq $false -and $failure.productionRequestParser -eq $true){
     [IO.File]::WriteAllText((Join-Path $Reports 'admission-validator725.json'),($failure | ConvertTo-Json -Depth 4),[Text.UTF8Encoding]::new($false))
    }
   }catch{}
   throw 'The actual app produced an invalid or wrong-school admission request.'
  }
  $proof=$out | ConvertFrom-Json
  if(!$proof.valid -or !$proof.productionRequestParser -or $proof.schoolId -cne 'SCH-FRTEST725'){throw 'Admission request proof is not bound to this synthetic school.'}
 }finally{$process.Dispose()}
}
try {
 if(ExactClient){throw 'The synthetic desktop application was running before the initial check.'}
 & (Join-Path $PSScriptRoot 'test-request-stdin.ps1')
 foreach($phase in @('initial','cold')){
  $started=[datetime]::UtcNow
  $launcher=Start-Process -FilePath $setup -ArgumentList '--launch-client' -PassThru
  if(!$launcher.WaitForExit(30000) -or $launcher.ExitCode -ne 0){throw 'The real installer launcher did not complete.'}
  $button=Button 'إنشاء طلب اعتماد الجهاز' ([datetime]::UtcNow.AddSeconds(120))
  Screenshot ($phase+'-admission725.png')
  $button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
  $copy=Button 'نسخ الطلب للإدارة' ([datetime]::UtcNow.AddSeconds(120))
  [System.Windows.Forms.Clipboard]::Clear()
  $copy.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
  $requestValid=$false
  for($attempt=0;$attempt -lt 35;$attempt++){
   $request=Get-Clipboard -Raw
   if($request -match '\ASAPP481\.[A-Za-z0-9_-]+\z'){
    ValidateRequest $request
    $requestValid=$true;break
   }
   Start-Sleep -Seconds 1
  }
  if(!$requestValid){throw 'The application did not generate its genuine device admission request.'}
  [System.Windows.Forms.Clipboard]::Clear()
  $request=$null
  CloseExactClient
  $runs.Add([ordered]@{phase=$phase;passed=$true;originalAdmissionControlReached=$true;realSapp481Request=$true;exactProcessPathMatched=$true;normalCloseCompleted=$true;elapsedSeconds=[Math]::Round(([datetime]::UtcNow-$started).TotalSeconds,3)})
 }
 $dll=(Get-FileHash -LiteralPath (Join-Path $Installation 'Client/SchoolManagement.Mobile.dll') -Algorithm SHA256).Hash.ToLowerInvariant()
 if($dll -cne $build.compiledMetadata.client.sha256){throw 'The opened desktop assembly differs from the freshly compiled candidate.'}
 $completed=$true
}catch{
 try{Screenshot 'failure-admission725.png'}catch{}
 throw
}finally{
 try {
  $state=ServiceInfo
  $expectedCommand='"'+$setup+'" --service SCH-FRTEST725'
  if($state.Exists){
   if($state.PathName -cne $expectedCommand -or $state.State -ne 'Stopped' -or $state.StartName -notin @('NT AUTHORITY\LocalService','NT AUTHORITY\Local Service')){throw 'Refusing cleanup of an unexpected or running service.'}
   & sc.exe delete 'IntegratedSchool-SCH-FRTEST725' | Out-Null
   if($LASTEXITCODE){throw 'Could not remove the disposable pending school service.'}
   $removed=ServiceInfo
   if($removed.Exists){throw 'The disposable pending school service still exists after removal.'}
  }
  $cleanupPassed=$true
 }catch{Write-Warning 'Disposable pending-service cleanup could not be verified.'}
 $report=[ordered]@{
  format=1;sourceCommit=$build.sourceCommit;applicationTree=$build.applicationTree;buildRun=$build.buildRun;architecture=$build.architecture
  clientSha256=$build.compiledMetadata.client.sha256;applicationId=$build.applicationId;release=$build.release;packageRevision=$build.packageRevision
  completed=($completed -and $cleanupPassed);cleanupPassed=$cleanupPassed;phases=$runs.ToArray()
  actualAuthenticatedSchoolEdit=$false;largeSchoolCapacityTest=$false
  scope='Exact installed desktop initial and cold admission UI; genuine SAPP481 request, no fabricated approval.'
 }
 [IO.File]::WriteAllText((Join-Path $Reports 'DESKTOP737_UI.json'),($report | ConvertTo-Json -Depth 12),[Text.UTF8Encoding]::new($false))
 if(!$cleanupPassed){throw 'Desktop test service cleanup failed.'}
}
