'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const fixture=path.resolve(process.env.SCHOOL_SETUP_TEST_FIXTURE||'');
assert(fixture.startsWith(path.join(root,'artifacts/SchoolSetup/SourceFree-')),'An isolated source-free QA fixture is required');
const setup=path.join(root,'artifacts/SchoolSetup/Fix20261026/SchoolSetup.exe');
const run=(...args)=>{const p=cp.spawnSync(setup,args,{encoding:'utf8',windowsHide:true,timeout:180000});assert(!p.error,String(p.error));return p;};
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function snapshot(){
 const files={};
 function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name),rel=path.relative(fixture,f).replaceAll('\\','/');if(rel==='SetupBackups')continue;if(e.isDirectory())walk(f);else files[rel]=hash(f);}}
 walk(fixture);return files;
}
test('a locked existing runtime prevents any repair write',async()=>{
 const area=fs.mkdtempSync(path.join(root,'artifacts/SchoolSetup/RepairLock-')),release=path.join(area,'release'),script=path.join(area,'lock.ps1');
 const quote=s=>"'"+s.replaceAll("'","''")+"'";
 fs.writeFileSync(script,`$f=[IO.File]::Open(${quote(path.join(fixture,'Tools/SchoolSetup/Runtime.ps1'))},'Open','Read','None');try{[Console]::WriteLine('READY');$deadline=[DateTime]::UtcNow.AddSeconds(300);while(!(Test-Path -LiteralPath ${quote(release)}) -and [DateTime]::UtcNow -lt $deadline){Start-Sleep -Milliseconds 100}}finally{$f.Dispose()}`);
 const before=snapshot(),child=cp.spawn('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',script],{windowsHide:true,stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('lock process timeout')),15000);child.stdout.once('data',v=>{clearTimeout(timer);String(v).includes('READY')?resolve():reject(Error(String(v)));});child.once('error',reject);});
  assert.equal(run('--update-setup-tools',fixture).status,1);
 }finally{fs.writeFileSync(release,'release');if(child.exitCode===null)await new Promise(resolve=>child.once('exit',resolve));}
 assert.deepEqual(snapshot(),before);
});
test('repair changes only installer tools and preserves every existing data/certificate/runtime file',()=>{
 const before=snapshot();assert.equal(run('--verify-package',fixture).status,0);
 assert.equal(run('--update-setup-tools',fixture).status,0);
 const after=snapshot(),changed=Object.keys(after).filter(k=>after[k]!==before[k]).sort();
 assert.deepEqual(changed,['SchoolSetup.exe','Tools/SchoolSetup/README_AR.txt','Tools/SchoolSetup/Runtime.ps1','payload-manifest.json']);
 assert.deepEqual(Object.keys(after).sort(),Object.keys(before).sort());
 assert.equal(run('--verify-package',fixture).status,0);
 const backups=fs.readdirSync(path.join(fixture,'SetupBackups'));assert.equal(backups.length,1);
 for(const relative of changed)assert.equal(hash(path.join(fixture,'SetupBackups',backups[0],relative)),before[relative]);
});
test('a repeated repair is a no-op with no new backups or duplicate school',()=>{
 const before=snapshot(),backups=fs.readdirSync(path.join(fixture,'SetupBackups'));
 assert.equal(run('--update-setup-tools',fixture).status,0);assert.deepEqual(snapshot(),before);assert.deepEqual(fs.readdirSync(path.join(fixture,'SetupBackups')),backups);
});
test('a different runtime version cannot be replaced by installer repair',()=>{
 const mf=path.join(fixture,'payload-manifest.json'),originalManifest=fs.readFileSync(mf),manifest=JSON.parse(originalManifest);
 const relative=Object.keys(manifest).find(k=>k.startsWith('ServerV2/')&&k.endsWith('.sql')),file=path.join(fixture,relative),original=fs.readFileSync(file);
 try{
  fs.appendFileSync(file,'\n-- synthetic different release\n');manifest[relative]=hash(file);fs.writeFileSync(mf,JSON.stringify(manifest));
  assert.equal(run('--verify-package',fixture).status,0);
  const before=snapshot();assert.equal(run('--update-setup-tools',fixture).status,1);assert.deepEqual(snapshot(),before);
 }finally{fs.writeFileSync(file,original);fs.writeFileSync(mf,originalManifest);}
});
test('interrupted repair marker blocks writes and preserves its recovery record',()=>{
 const marker=path.join(fixture,'setup-tools-update.pending');fs.writeFileSync(marker,'synthetic recovery marker');
 try{const before=snapshot();assert.equal(run('--update-setup-tools',fixture).status,1);assert.deepEqual(snapshot(),before);}finally{fs.unlinkSync(marker);}
});
