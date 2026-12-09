'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), cp=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const area=fs.mkdtempSync(path.join(root,'artifacts/SchoolSetup/RuntimeValidation-'));
const selected=path.join(area,'artifacts/LocalHost435'); fs.mkdirSync(selected,{recursive:true});
const runtime=path.join(root,'Tools/SchoolSetup/Runtime.ps1');
const quote=s=>"'"+s.replaceAll("'","''")+"'";
// Execute the actual Runtime.ps1 control flow with OS and provisioning boundaries replaced.
// The test process never invokes installers, services, SQL, certificates or firewall commands.
const harness=`[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$ErrorActionPreference='Stop'
$root=${quote(area)}
$ast=[Management.Automation.Language.Parser]::ParseFile(${quote(runtime)},[ref]$null,[ref]$null)
foreach($fn in $ast.EndBlock.Statements|Where-Object {$_ -is [Management.Automation.Language.FunctionDefinitionAst]}){. ([scriptblock]::Create($fn.Extent.Text))}
function RequireAdmin {Write-Output 'CHECK_ADMIN'}
function CheckFiles {Write-Output 'CHECK_FILES'}
function CheckPlatform {Write-Output 'CHECK_PLATFORM'}
function Get-NetTCPConnection {return @()}
function Select-SchoolLocalPorts435 {return @{DatabasePort=5439;ApiPort=5165;TlsPort=7453}}
function Get-CimInstance {throw 'UNEXPECTED_MACHINE_QUERY'}
function Resolve-SchoolProjectPath435 {throw 'UNEXPECTED_PROVISIONING_PATH'}
function New-NetFirewallRule {throw 'UNEXPECTED_FIREWALL'}
function Start-Service {throw 'UNEXPECTED_SERVICE'}
$Action=$env:SETUP_TEST_ACTION
$SchoolId=$env:SETUP_TEST_CODE
$SchoolId=$SchoolId.Trim().ToUpperInvariant()
$LanIPv4='192.168.56.1'
$mutex=New-Object Threading.Mutex($false)
$locked=$false
. ([scriptblock]::Create($ast.EndBlock.Statements[-1].Extent.Text))
`;
const file=path.join(area,'harness.ps1');fs.writeFileSync(file,'\ufeff'+harness);
function run(action,code=''){
 const p=cp.spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',file],{encoding:'utf8',windowsHide:true,env:{...process.env,SETUP_TEST_ACTION:action,SETUP_TEST_CODE:code},timeout:30000});
 assert(!p.error,String(p.error)); return p;
}
test('blank-code prerequisite check completes without school provisioning',()=>{
 const p=run('Preflight');assert.equal(p.status,0,p.stderr);assert.match(p.stdout,/CHECK_PLATFORM/);assert.match(p.stdout,/المتطلبات العامة/);assert(!fs.existsSync(path.join(area,'Public')));
});
for(const action of ['Prepare','Test','PhoneTest']) test(`${action} rejects missing code with a single useful error`,()=>{
 const p=run(action);assert.equal(p.status,1);assert.match(p.stderr,/رمز المدرسة مفقود/);assert.equal(p.stderr.trim().split(/\r?\n/).length,1);assert.doesNotMatch(p.stderr,/WriteErrorException|CategoryInfo|UNEXPECTED/);
});
test('security code is rejected as a school identity',()=>{const p=run('Prepare','SK-ABCDEFGH2345-ABCDEFGH2345');assert.equal(p.status,1);assert.match(p.stderr,/رمز المدرسة مفقود أو غير صالح/);});
test('a different selected school is rejected before service operations',()=>{
 fs.writeFileSync(path.join(selected,'selected-school.json'),JSON.stringify({schoolId:'SCH-QASETUP'}));
 const p=run('Prepare','SCH-OTHERABC');assert.equal(p.status,1);assert.match(p.stderr,/لا يطابق التثبيت القائم/);assert.doesNotMatch(p.stderr,/UNEXPECTED/);
});
