param([switch]$CheckOnly)
$ErrorActionPreference='Stop'
try {
    if (-not [Environment]::Is64BitOperatingSystem) { throw '64-bit Windows is required.' }
    foreach($name in @('SchoolManagement.Mobile.exe','SchoolManagement.Mobile.dll','coreclr.dll','Microsoft.ui.xaml.dll','resources.pri')) {
        if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot $name) -PathType Leaf)) { throw "Missing $name. Extract the complete Windows package first." }
    }
    # This release includes .NET and Windows App SDK; no unrelated runtime gate.
    $id='{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}';$present=$false
    foreach($key in @("HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\$id","HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\$id","HKCU:\Software\Microsoft\EdgeUpdate\Clients\$id")) {
        $item=Get-ItemProperty -LiteralPath $key -Name pv -ErrorAction SilentlyContinue
        if ($item -and $item.pv -and $item.pv -ne '0.0.0.0') { $present=$true }
    }
    if ($CheckOnly) { [pscustomobject]@{CompletePackage=$true;WebView2Installed=$present;BundledDotNet=$true;BundledWindowsAppSdk=$true} | ConvertTo-Json -Compress; exit 0 }
    if (-not $present) {
        Add-Type -AssemblyName System.Windows.Forms
        $answer=[System.Windows.Forms.MessageBox]::Show('Microsoft WebView2 Runtime is missing. Open the official download page?','School Management','YesNo','Information')
        if ($answer -eq 'Yes') { Start-Process 'https://developer.microsoft.com/microsoft-edge/webview2/' }
        exit 1
    }
    Start-Process -FilePath (Join-Path $PSScriptRoot 'SchoolManagement.Mobile.exe') -WorkingDirectory $PSScriptRoot
} catch {
    if ($CheckOnly) { Write-Error $_.Exception.Message; exit 1 }
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.MessageBox]::Show($_.Exception.Message,'School Management','OK','Error') | Out-Null
    exit 1
}
