$ErrorActionPreference='Stop'
$dir=(Resolve-Path Tests/Update688).Path
$site=Join-Path $env:RUNNER_TEMP '688-site'
$page=if($env:SCHOOL_QA_PAGE){$env:SCHOOL_QA_PAGE}else{"$dir/page.cjs"}
node $page $site
$server=Start-Process python -WorkingDirectory $site -ArgumentList "$dir/serve.py" -PassThru
try{
 $app=Join-Path $env:RUNNER_TEMP 'WebView688'
 dotnet new winforms -n WebView688 -o $app
 Push-Location $app
 dotnet add package Microsoft.Web.WebView2 --version 1.0.2792.45
 @'
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
namespace WebView688;
class QA {
 [STAThread] static void Main() {
  ApplicationConfiguration.Initialize();
  var form=new Form();
  var web=new WebView2 {Dock=DockStyle.Fill};
  form.Controls.Add(web);
  form.Shown+=async (_,_)=>{await web.EnsureCoreWebView2Async();web.Source=new Uri("http://127.0.0.1:8688/");};
  Application.Run(form);
 }
}
'@ | Set-Content Program.cs
 dotnet build -c Release
 if ($LASTEXITCODE) {throw 'Failed to build WebView2 host'}
 $proc=Start-Process (Get-ChildItem bin/Release -Recurse -Filter WebView688.exe | Select-Object -First 1).FullName -PassThru
 try{
  $result=Join-Path $site result.txt
  for($i=0;$i -lt 90 -and !(Test-Path $result);$i++){Start-Sleep 1}
  $message=Get-Content $result -Raw
  Write-Output $message
  if(!$message.StartsWith('PASS')){throw 'Windows promotion acceptance failed'}
 }finally{if(!$proc.HasExited){$proc.Kill()}}
}finally{Stop-Process -Id $server.Id}
