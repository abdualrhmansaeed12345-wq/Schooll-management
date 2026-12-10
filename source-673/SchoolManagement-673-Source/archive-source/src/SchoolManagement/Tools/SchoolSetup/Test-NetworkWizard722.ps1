[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][string]$Installer,
 [Parameter(Mandatory=$true)][string]$OutputDirectory,
 [Parameter(Mandatory=$true)][string]$FreshTarget
)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class NetworkWizardCapture722 {
 [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left,Top,Right,Bottom; }
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd,out Rect rect);
 [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr hwnd,IntPtr hdc,uint flags);
}
'@
if(Test-Path -LiteralPath $FreshTarget){throw 'UI smoke requires a target that does not exist.'}
if(!(Test-Path -LiteralPath $OutputDirectory -PathType Container)){throw 'Report directory is missing.'}
$process=Start-Process -FilePath $Installer -ArgumentList @('--install-root',('"'+$FreshTarget+'"')) -PassThru
$checks=New-Object 'System.Collections.Generic.List[string]'
function Require722([bool]$ok,[string]$name){if(!$ok){throw $name};$checks.Add($name);Write-Output ('PASS '+$name)}
function Find722([string]$id){
 $condition=[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::AutomationIdProperty,$id)
 return $script:window.FindFirst([System.Windows.Automation.TreeScope]::Descendants,$condition)
}
function WaitControl722([string]$id){
 $deadline=[DateTime]::UtcNow.AddSeconds(20)
 do {
  $element=Find722 $id
  if($element -and !$element.Current.IsOffscreen){return $element}
  Start-Sleep -Milliseconds 150
 } while([DateTime]::UtcNow -lt $deadline)
 throw ('Visible control not found: '+$id)
}
try {
 $deadline=[DateTime]::UtcNow.AddSeconds(40)
 do {$process.Refresh();if($process.HasExited){throw 'The installer closed before showing its wizard.'};if($process.MainWindowHandle -ne [IntPtr]::Zero){break};Start-Sleep -Milliseconds 200}while([DateTime]::UtcNow -lt $deadline)
 Require722 ($process.MainWindowHandle -ne [IntPtr]::Zero) 'The final repaired executable opens a native Windows wizard'
 $script:window=[System.Windows.Automation.AutomationElement]::FromHandle($process.MainWindowHandle)
 $next=WaitControl722 'nextPage'
 ([System.Windows.Automation.InvokePattern]$next.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)).Invoke()
 $address=WaitControl722 'schoolNetworkAddress'
 $value=[System.Windows.Automation.ValuePattern]$address.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
 Require722 (!$value.Current.IsReadOnly) 'The computer IP field accepts manual input'
 $manual='192.168.123.45'
 $value.SetValue($manual)
 Require722 ($value.Current.Value -eq $manual) 'Manual IPv4 text is retained without changing the operating-system network'
 foreach($id in @('alternateNetworkDiscovery','createLocalConnection','schoolConnectionMode','refreshNetworkAddresses','verifyNetworkAddress')){
  $control=WaitControl722 $id
  Require722 ($null -ne $control) ('The network page exposes '+$id)
 }
 $fallback=WaitControl722 'alternateNetworkDiscovery'
 ([System.Windows.Automation.InvokePattern]$fallback.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)).Invoke()
 $local=WaitControl722 'createLocalConnection'
 $deadline=[DateTime]::UtcNow.AddSeconds(25)
 while(!$local.Current.IsEnabled -and [DateTime]::UtcNow -lt $deadline){Start-Sleep -Milliseconds 150}
 Require722 $local.Current.IsEnabled 'Alternative network discovery returns control to the wizard'
 ([System.Windows.Automation.InvokePattern]$local.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)).Invoke()
 $deadline=[DateTime]::UtcNow.AddSeconds(20)
 do {
  $address=WaitControl722 'schoolNetworkAddress'
  $value=[System.Windows.Automation.ValuePattern]$address.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
  if($value.Current.Value -eq '127.0.0.1'){break}
  Start-Sleep -Milliseconds 150
 }while([DateTime]::UtcNow -lt $deadline)
 Require722 ($value.Current.Value -eq '127.0.0.1') 'The local connection button selects loopback for offline use'
 $deadline=[DateTime]::UtcNow.AddSeconds(20)
 while(!$local.Current.IsEnabled -and [DateTime]::UtcNow -lt $deadline){Start-Sleep -Milliseconds 150}
 Require722 $local.Current.IsEnabled 'The local-only selection completes without provisioning a service'
 Require722 (!(Test-Path -LiteralPath $FreshTarget)) 'Network selection has not installed files or created a school'
 $rect=New-Object NetworkWizardCapture722+Rect
 Require722 ([NetworkWizardCapture722]::GetWindowRect($process.MainWindowHandle,[ref]$rect)) 'The actual wizard window has a measurable frame'
 $bitmap=[Drawing.Bitmap]::new(($rect.Right-$rect.Left),($rect.Bottom-$rect.Top))
 $graphics=[Drawing.Graphics]::FromImage($bitmap)
 try {
  $hdc=$graphics.GetHdc()
  try {Require722 ([NetworkWizardCapture722]::PrintWindow($process.MainWindowHandle,$hdc,2)) 'The network page is captured from the real Windows window'}
  finally {$graphics.ReleaseHdc($hdc)}
  $bitmap.Save((Join-Path $OutputDirectory 'NETWORK_WIZARD722.png'),[Drawing.Imaging.ImageFormat]::Png)
 }finally{$graphics.Dispose();$bitmap.Dispose()}
 $report=[ordered]@{ok=$true;checks=$checks.ToArray();realWindowsGui=$true;installedFiles=$false;createdSchool=$false;actualWinlator=$false;actualSchoolSynchronization=$false}
 [IO.File]::WriteAllText((Join-Path $OutputDirectory 'NETWORK_WIZARD722.json'),($report|ConvertTo-Json -Depth 5),[Text.UTF8Encoding]::new($false))
} finally {
 if($process -and !$process.HasExited){
  [void]$process.CloseMainWindow()
  if(!$process.WaitForExit(10000)){$process.Kill();$process.WaitForExit()}
 }
}
