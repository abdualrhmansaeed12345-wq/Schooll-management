$ErrorActionPreference='Stop'
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes,System.Windows.Forms
$root=Join-Path $env:RUNNER_TEMP 'School719'
$launcher=Start-Process (Join-Path $root 'SchoolSetup.exe') -ArgumentList '--launch-client' -PassThru
function Show-StartupDiagnostics {
    Get-Process | Where-Object { $_.MainWindowTitle -or $_.ProcessName -match 'School' } |
        Select-Object ProcessName,MainWindowTitle | Out-Host
    Get-WinEvent -FilterHashtable @{LogName='Application';StartTime=(Get-Date).AddMinutes(-5)} -ErrorAction SilentlyContinue |
        Where-Object { $_.ProviderName -in @('.NET Runtime','Application Error','Windows Error Reporting','SideBySide') } |
        Select-Object -First 5 -ExpandProperty Message | Out-Host
    $allButtons=New-Object Windows.Automation.PropertyCondition(
        [Windows.Automation.AutomationElement]::ControlTypeProperty,[Windows.Automation.ControlType]::Button)
    [Windows.Automation.AutomationElement]::RootElement.FindAll([Windows.Automation.TreeScope]::Descendants,$allButtons) |
        ForEach-Object { $_.Current.Name } | Where-Object { $_ -and $_ -notmatch 'SAPP|SDEV' } | Select-Object -First 35 | Out-Host
}
function Invoke-SchoolButton([string]$name) {
    $condition=New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::NameProperty,$name)
    for($i=0;$i -lt 120;$i++){
        $button=[Windows.Automation.AutomationElement]::RootElement.FindFirst([Windows.Automation.TreeScope]::Descendants,$condition)
        if($button -and $button.Current.IsEnabled){
            $button.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke()
            Write-Output "Matched the requested authorization control."
            return
        }
        Start-Sleep -Seconds 1
    }
    Show-StartupDiagnostics
    throw "The authorization control was not available: $name"
}
Invoke-SchoolButton 'إنشاء طلب اعتماد الجهاز'
Invoke-SchoolButton 'نسخ الطلب للإدارة'
for($i=0;$i -lt 35;$i++){
    if((Get-Clipboard -Raw) -match '^SAPP481\.'){ Write-Output 'Unified SAPP481 approval request verified';exit 0 }
    Start-Sleep -Seconds 1
}
Show-StartupDiagnostics
throw 'The installed school application did not copy its original device request.'

