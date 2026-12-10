'use strict';
// Run only against the completed, verified generic SchoolSetup extraction.
// Does not install the application or use production school data.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'artifacts/Release462-20261028'),marker=path.join(area,'SetupBuild/HTTP_READY462.json');
const lock=path.join(area,'PACKAGE_HTTP462_ATTEMPT3_ONCE.json'),output=path.join(area,'PACKAGE_HTTP462_ATTEMPT3.log'),resultFile=path.join(area,'PACKAGE_HTTP462_ATTEMPT3_RESULT.json');
const state={format:'verified-package-http-driver462',startedAtUtc:new Date().toISOString(),pid:process.pid,ok:false,productionTouched:false};
const fd=fs.openSync(lock,'wx');fs.writeFileSync(fd,JSON.stringify(state,null,2)+'\n');fs.closeSync(fd);
function hash(file){const h=crypto.createHash('sha256'),f=fs.openSync(file,'r'),b=Buffer.alloc(1024*1024);try{for(;;){const n=fs.readSync(f,b,0,b.length,null);if(!n)break;h.update(b.subarray(0,n));}}finally{fs.closeSync(f);}return h.digest('hex');}
const save=()=>fs.writeFileSync(resultFile,JSON.stringify(state,null,2)+'\n');
(async()=>{let log;try{
 save();console.log('Waiting for fully verified generic SchoolSetup package.');
 const until=Date.now()+30*60*1000;
 while(!fs.existsSync(marker)){if(Date.now()>until)throw Error('Verified SchoolSetup readiness marker did not arrive in 30 minutes.');await new Promise(r=>setTimeout(r,2000));}
 const ready=JSON.parse(fs.readFileSync(marker,'utf8').replace(/^\uFEFF/,''));assert.equal(ready.ok,true);
 const extract=fs.realpathSync(ready.extractionRoot),artifacts=path.join(root,'artifacts')+path.sep;
 assert(extract.toLowerCase().startsWith(artifacts.toLowerCase()),'Only a project artifact extraction can be tested');
 assert.equal(path.basename(extract),'SourceFree-Release462-New','Only this release generic extraction is accepted');
 const dll=path.join(extract,'artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll'),manifest=path.join(extract,'payload-manifest.json');
 assert.equal(ready.backendDllSha256,'5524471402bd9bef26388381f6f7b5491c44147a646d9a002fe3283adc0d9957');
 assert.equal(hash(dll),ready.backendDllSha256);assert.equal(hash(manifest),ready.manifestSha256);
 const packagePath=fs.realpathSync(ready.packagePath);assert(packagePath.toLowerCase().startsWith(artifacts.toLowerCase()));assert.equal(hash(packagePath),ready.packageSha256);
 const test=path.join(__dirname,'package-http.cjs');state.sourceTestSha256=hash(test);state.ready=ready;state.testingStartedAtUtc=new Date().toISOString();save();
 log=fs.openSync(output,'w');const child=cp.spawn(process.execPath,[test,extract],{cwd:root,windowsHide:true,stdio:['ignore',log,log]});state.testPid=child.pid;save();
 const code=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>resolve({code,signal}));});
 fs.closeSync(log);log=undefined;state.childExit=code;assert.equal(code.code,0,'Packaged HTTP checks failed; see PACKAGE_HTTP462_ATTEMPT3.log');assert.equal(code.signal,null);
 const lines=fs.readFileSync(output,'utf8').trim().split(/\r?\n/);const last=lines.reverse().find(x=>x.startsWith('{"result":'));assert(last,'Final test result is missing');
 const summary=JSON.parse(last);assert(summary.success&&summary.closedPorts&&summary.productionTouched===false);
 const result=fs.realpathSync(summary.result);assert(result.toLowerCase().startsWith((area+path.sep+'PackageApiFixture462-').toLowerCase()));
 const proof=JSON.parse(fs.readFileSync(result,'utf8'));assert.equal(proof.backendDllSha256,ready.backendDllSha256);assert.equal(proof.manifestSha256,ready.manifestSha256);
 assert.equal(hash(test),state.sourceTestSha256,'Test source changed during execution');assert.equal(hash(manifest),ready.manifestSha256,'Packaged manifest changed during execution');assert.equal(hash(dll),ready.backendDllSha256);
 state.fixtureResult=result;state.passed=summary.passed;state.cleanup=proof.cleanup;state.ok=true;
}catch(e){state.error=e.stack||e.message;process.exitCode=1;console.error(state.error);}finally{
 if(log!==undefined)fs.closeSync(log);state.finishedAtUtc=new Date().toISOString();save();fs.writeFileSync(lock,JSON.stringify({...state,completed:true},null,2)+'\n');console.log(JSON.stringify({result:resultFile,ok:state.ok,passed:state.passed}));
}})();
