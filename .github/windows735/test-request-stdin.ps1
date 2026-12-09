[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
if($PSVersionTable.PSEdition -ne 'Desktop'){throw 'This regression requires the actual Windows PowerShell5 transport.'}
$validator=Join-Path $env:GITHUB_WORKSPACE '.github/windows725/Inspect/bin/Release/net10.0/Inspect.dll'
if(!(Test-Path -LiteralPath $validator)){throw 'The linked production admission parser has not been compiled.'}
$Reports=Join-Path $env:RUNNER_TEMP 'windows725-request-stdin'
[void][IO.Directory]::CreateDirectory($Reports)
$tokens=$null;$parseErrors=$null
$ast=[Management.Automation.Language.Parser]::ParseFile((Join-Path $PSScriptRoot 'desktop-smoke.ps1'),[ref]$tokens,[ref]$parseErrors)
if($parseErrors.Count){throw 'The actual desktop verification script is not valid PowerShell.'}
$functions=@($ast.FindAll({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'ValidateRequest'},$true))
if($functions.Count -ne 1){throw 'The actual desktop request transport is ambiguous.'}
. ([scriptblock]::Create($functions[0].Extent.Text))
function EncodeFixture([object]$Value){
 $json=$Value | ConvertTo-Json -Compress -Depth 5
 return [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($json)).TrimEnd('=').Replace('+','-').Replace('/','_')
}
function FixtureRequest([string]$School,[string]$Scope='school-data-device'){
 # Only a public-format synthetic request: no device key, signed approval or user data.
 $data='SDEV476.'+(EncodeFixture ([ordered]@{version=1;appId='INTEGRATED-SCHOOL-MANAGEMENT';purpose=$Scope;scope=$Scope;schoolId=$School;deviceFingerprint=('1'*64);dataDigest=('2'*64)}))
 return 'SAPP481.'+(EncodeFixture ([ordered]@{version=1;appId='com.alhumairi.schoolmanagement';purpose='school-app-approval';hostRequest='';dataRequest=$data}))
}
function OriginalWriterResult([string]$Request){
 $info=New-Object Diagnostics.ProcessStartInfo
 $info.FileName='dotnet';$info.Arguments='"'+$validator+'" --admission-request SCH-FRTEST725'
 $info.UseShellExecute=$false;$info.CreateNoWindow=$true
 $info.RedirectStandardInput=$true;$info.RedirectStandardOutput=$true;$info.RedirectStandardError=$true
 $process=[Diagnostics.Process]::Start($info)
 try{
  $outTask=$process.StandardOutput.ReadToEndAsync();$errTask=$process.StandardError.ReadToEndAsync()
  $writerEncoding=$process.StandardInput.Encoding
  $preamble=$writerEncoding.GetPreamble().Length
  $process.StandardInput.Write($Request);$process.StandardInput.Close()
  if(!$process.WaitForExit(30000)){$process.Kill();throw 'The request transport regression timed out.'}
  $out=$outTask.GetAwaiter().GetResult();$null=$errTask.GetAwaiter().GetResult()
  return [pscustomobject]@{exitCode=$process.ExitCode;preambleBytes=$preamble
   preambleHex=[BitConverter]::ToString($writerEncoding.GetPreamble());encodingCodePage=$writerEncoding.CodePage;encodingWebName=$writerEncoding.WebName
   consoleInputCodePage=[Console]::InputEncoding.CodePage;consoleInputWebName=[Console]::InputEncoding.WebName
   consoleInputPreambleBytes=[Console]::InputEncoding.GetPreamble().Length;consoleInputPreambleHex=[BitConverter]::ToString([Console]::InputEncoding.GetPreamble())
   proof=($out | ConvertFrom-Json)}
 }finally{$process.Dispose()}
}
function Refused([string]$Request){
 $rejected=$false
 try{ValidateRequest $Request}catch{
  if($_.Exception.Message -ne 'The actual app produced an invalid or wrong-school admission request.'){throw}
  $rejected=$true
 }
 if(!$rejected){throw 'The corrected transport weakened the admission parser.'}
}
$previousEncoding=[Console]::InputEncoding
$checks=New-Object Collections.Generic.List[string]
try{
 [Console]::InputEncoding=[Text.UTF8Encoding]::new($true)
 $valid=FixtureRequest 'SCH-FRTEST725'
 $original=OriginalWriterResult $valid
 $originalFlags=[ordered]@{
  format=1;sourceCommit=$env:GITHUB_SHA;phase='original-writer';powerShellEdition=$PSVersionTable.PSEdition
  powerShellVersion=$PSVersionTable.PSVersion.ToString();clrVersion=[Environment]::Version.ToString()
  originalExitCode=$original.exitCode;preambleBytes=$original.preambleBytes;preambleHex=$original.preambleHex
  encodingCodePage=$original.encodingCodePage;encodingWebName=$original.encodingWebName
  consoleInputCodePage=$original.consoleInputCodePage;consoleInputWebName=$original.consoleInputWebName
  consoleInputPreambleBytes=$original.consoleInputPreambleBytes;consoleInputPreambleHex=$original.consoleInputPreambleHex
  productionRequestParser=$original.proof.productionRequestParser;valid=$original.proof.valid
  reason=$original.proof.reason;leadingByteOrderMark=$original.proof.leadingByteOrderMark;exceptionType=$original.proof.exceptionType
  inputCodePage=$original.proof.inputCodePage;expectedPrefixPresent=$original.proof.expectedPrefixPresent
  expectedPreambleObserved=($original.preambleBytes -eq 3);parserRejected=($original.exitCode -ne 0)
  leadingBomObserved=($original.proof.leadingByteOrderMark -eq $true);parseStageRejected=($original.proof.reason -eq 'parse-request')
 }
 [IO.File]::WriteAllText((Join-Path $Reports 'ORIGINAL_WRITER725.json'),($originalFlags | ConvertTo-Json -Depth 4),[Text.UTF8Encoding]::new($false))
 if($original.preambleBytes -ne 3 -or $original.exitCode -ne 1 -or $original.proof.reason -ne 'parse-request'){
  throw 'The original Windows PowerShell5 writer parse-stage rejection was not reproduced.'
 }
 $checks.Add('Original Framework UTF-8 writer with BOM reproduces a parse-stage rejection')
 ValidateRequest $valid
 $checks.Add('Actual corrected desktop function passes the unchanged production parser')
 if([Console]::InputEncoding.GetPreamble().Length -ne 3){throw 'The request helper failed to restore caller encoding.'}
 $checks.Add('Caller console encoding is restored')
 Refused (FixtureRequest 'SCH-OTHER234')
 $checks.Add('Wrong school remains rejected')
 Refused (FixtureRequest 'SCH-FRTEST725' 'school-license-clock')
 $checks.Add('Wrong data scope remains rejected')
 Refused 'SAPP481.invalid'
 $checks.Add('Malformed envelope remains rejected')
 Refused ('A'*65537)
 $checks.Add('Oversized input remains rejected')
 $report=[ordered]@{format=1;sourceCommit=$env:GITHUB_SHA;passed=$true;checks=$checks.ToArray();productionParserUnchanged=$true;actualApplicationTested=$false;syntheticRequestOnly=$true;privateKeyUsed=$false}
 [IO.File]::WriteAllText((Join-Path $Reports 'REQUEST_STDIN725.json'),($report | ConvertTo-Json -Depth 5),[Text.UTF8Encoding]::new($false))
 Write-Output ('PASS: Windows PowerShell5 request transport, '+$checks.Count+' checks; no approval issued.')
}finally{[Console]::InputEncoding=$previousEncoding}
