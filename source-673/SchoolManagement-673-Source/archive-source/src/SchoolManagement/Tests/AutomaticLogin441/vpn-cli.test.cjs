'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),cp=require('node:child_process'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),script=path.join(root,'Tools/Network437/Prepare-PrivateNetwork437.ps1');
const fixture=path.join(__dirname,'FakeVpn441.cs'),state=path.join(root,'artifacts/AutomaticLogin441/VpnCliTests',crypto.randomUUID());
fs.mkdirSync(state,{recursive:true});
const client=path.join(state,'fake-vpn.exe');
const quote=value=>"'"+value.replaceAll("'","''")+"'";
function ps(code,env={}){return cp.spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-Command',"$ErrorActionPreference='Stop'; "+code],{cwd:root,encoding:'utf8',windowsHide:true,timeout:15000,env:{...process.env,...env}});}
const built=ps(`Add-Type -TypeDefinition ([IO.File]::ReadAllText(${quote(fixture)})) -OutputAssembly ${quote(client)} -OutputType ConsoleApplication`);
assert.equal(built.status,0,built.stderr);
const load=`$tokens=$null;$errors=$null;$ast=[Management.Automation.Language.Parser]::ParseFile(${quote(script)},[ref]$tokens,[ref]$errors);if($errors.Count){throw 'Script parse failed'};$fn=$ast.Find({param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Resolve-SchoolPrivateAddress441'},$true);if(!$fn){throw 'Missing bounded VPN helper'};Invoke-Expression $fn.Extent.Text; `;
test('VPN CLI returns an IPv4 from the bounded child and correct arguments',()=>{const result=ps(load+`Resolve-SchoolPrivateAddress441 -ClientPath ${quote(client)}`,{SCHOOL_FAKE_VPN441_MODE:'success'});assert.equal(result.status,0,result.stderr);assert.equal(result.stdout.trim(),'100.64.0.2');});
test('VPN CLI exit56 returns an actionable diagnostic without staging changes',()=>{const result=ps(load+`Resolve-SchoolPrivateAddress441 -ClientPath ${quote(client)}`,{SCHOOL_FAKE_VPN441_MODE:'failure'});assert.notEqual(result.status,0);assert.match(result.stderr,/exit code 56/);assert.match(result.stderr,/Sign the computer into its authorized private network/);assert.match(result.stderr,/No school configuration was changed/);});
test('VPN CLI timeout stops only its own child within the bounded deadline',()=>{
 const sentinel=cp.spawn(client,['ip','-4'],{cwd:root,windowsHide:true,stdio:'ignore',env:{...process.env,SCHOOL_FAKE_VPN441_MODE:'timeout'}});
 try {
  const pidFile=path.join(state,'timeout.pid'),started=Date.now();
  const result=ps(load+`Resolve-SchoolPrivateAddress441 -ClientPath ${quote(client)} -TimeoutMilliseconds 350`,{SCHOOL_FAKE_VPN441_MODE:'timeout',SCHOOL_FAKE_VPN441_PIDFILE:pidFile});
  assert.notEqual(result.status,0);assert.match(result.stderr,/timed out/);assert.match(result.stderr,/Tailscale is not ready/);assert(Date.now()-started<5000,'timeout must not wait for the hung fake CLI');
  const pid=Number(fs.readFileSync(pidFile,'utf8'));
  assert.notEqual(pid,sentinel.pid);
  const isolation=ps(`if(Get-Process -Id ${pid} -ErrorAction SilentlyContinue){throw 'Created child is still running'};if(!(Get-Process -Id ${sentinel.pid} -ErrorAction SilentlyContinue)){throw 'Another fake VPN client was stopped'}`);
  assert.equal(isolation.status,0,isolation.stderr);
 } finally {sentinel.kill();}
});
test('explicit private IP bypasses CLI lookup and missing client',()=>{const result=ps(load+`Resolve-SchoolPrivateAddress441 -PrivateAddress '100.64.0.9' -ClientPath ${quote(path.join(state,'not-installed.exe'))}`);assert.equal(result.status,0,result.stderr);assert.equal(result.stdout.trim(),'100.64.0.9');});
test('VPN CLI empty result gives a diagnostic instead of Trim on null',()=>{const result=ps(load+`Resolve-SchoolPrivateAddress441 -ClientPath ${quote(client)}`,{SCHOOL_FAKE_VPN441_MODE:'empty'});assert.notEqual(result.status,0);assert.match(result.stderr,/returned no IPv4 address/);});
