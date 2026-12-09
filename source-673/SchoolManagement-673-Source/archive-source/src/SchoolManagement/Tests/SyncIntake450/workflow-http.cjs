'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process'),net=require('node:net'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),H=require('./fixtures.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),copy=x=>structuredClone(x),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const backend=path.resolve(process.argv[2]),mode=process.argv[3];assert(['baseline','fixed'].includes(mode));
const pgBin=path.join(root,'artifacts/SchoolSetup/SourceFree-Release462-New/Dependencies/PostgreSQL/bin'),runId=new Date().toISOString().replace(/\D/g,'')+'-'+crypto.randomBytes(3).toString('hex'),area=path.join(process.env.LOCALAPPDATA,'Temp/SchoolManagement-Regression450-Sync/Http-'+mode+'-'+runId),data=path.join(area,'pg-data');
fs.mkdirSync(area,{recursive:true});const reportPath=path.join(root,'artifacts/Regression450-20261028/Sync/HTTP_WORKFLOW450-'+runId+'.json');
const result={protocol:1,syntheticOnly:true,productionTouched:false,mode,area,backend,backendDllSha256:sha(fs.readFileSync(path.join(backend,'SchoolManagement.SyncApi.dll'))),tests:[],requests:[],scenarios:[],cleanup:{},ok:false};const save=()=>fs.writeFileSync(reportPath,JSON.stringify(result,null,2));
let pgPort,apiPort,api,exited,oldApi,oldExited,oldPort,apiEnv,sqlSeq=0;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const port=s.address().port;s.close(e=>e?reject(e):resolve(port));});});}
async function closed(port){return new Promise(resolve=>{const s=net.createConnection({host:'127.0.0.1',port});s.setTimeout(1500);s.once('connect',()=>{s.destroy();resolve(false);});s.once('timeout',()=>{s.destroy();resolve(false);});s.once('error',e=>resolve(e.code==='ECONNREFUSED'));});}
function run(label,exe,args,options={}){const file=path.join(area,label+'.log'),fd=fs.openSync(file,'wx');let r;try{r=cp.spawnSync(exe,args,{cwd:root,windowsHide:true,timeout:45000,stdio:['ignore',fd,fd],...options});}finally{fs.closeSync(fd);}if(r.error||r.status!==0)throw Error(label+' failed '+(r.error?.code||r.status));}
function pgOwner(){const lines=fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').trim().split(/\r?\n/);assert.equal(path.resolve(lines[1]).toLowerCase(),path.resolve(data).toLowerCase());assert.equal(Number(lines[3]),pgPort);if(result.pgPid)assert.equal(Number(lines[0]),result.pgPid);return Number(lines[0]);}
function note(label,ok=true){assert(ok,label);result.tests.push(label);save();}
async function post(packet,label,port=apiPort){const raw=JSON.stringify(packet),start=performance.now(),r=await fetch('http://127.0.0.1:'+port+'/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:raw,redirect:'error',signal:AbortSignal.timeout(45000)}),text=await r.text(),value=JSON.parse(text);result.requests.push({label,action:packet.action,schoolId:packet.schoolId,http:r.status,ok:value.ok,code:value.code,message:value.message,revision:value.revision,rejected:value.rejectedOperations,requestBytes:Buffer.byteLength(raw),responseBytes:Buffer.byteLength(text),requestHash:sha(raw),responseHash:sha(text),ms:Math.round(performance.now()-start)});save();return value;}
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
function operation(before,after,baseRevision,entityType){const payload={changes:D.diff(before,after)},payloadJson=JSON.stringify(canonical(payload));assert(payload.changes.length);return{operationId:'OP-'+crypto.randomUUID(),entityType,entityId:'',action:'Update',payload,payloadJson,payloadHash:sha(payloadJson),createdAt:new Date().toISOString(),baseRevision};}

const vm=require('node:vm'),oldBackend=path.join(root,'artifacts/Build435/Enrollment449-Backend-20261028/Backend');
async function register(name,port=apiPort){
 const ctx=H.context(),base=H.seed(),alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',school='SCH-'+Array.from({length:12},()=>alphabet[crypto.randomInt(alphabet.length)]).join(''),password='Synthetic450-'+crypto.randomBytes(12).toString('hex'),salt=crypto.randomBytes(16).toString('hex');
 base.settings.schoolCode=school;base.v12.tenant={schoolId:school,registered:false,revision:0};Object.assign(base.users[0],{passwordSalt:salt,passwordHash:'PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',passwordVersion:1,mustChangePassword:false,passwordChangedAt:new Date().toISOString(),firstLoginCompletedAt:new Date().toISOString()});
 const reg=await post({action:'register_school',schoolId:school,token:crypto.randomBytes(32).toString('hex'),username:base.users[0].username,password,deviceId:'REG-'+school,installationId:'REG-'+school,schoolName:base.settings.schoolName,database:base},name+' registration',port);assert.equal(reg.ok,true,reg.code||reg.message);
 const f={ctx,school,password,username:base.users[0].username,rev:reg.revision,name};
 for(const device of ['A','B']){const auth={schoolId:school,username:f.username,password,installationId:'QA450-'+device+'-'+school,deviceId:'QA450-'+device+'-'+school},login=await post({...auth,action:'account_login',managerCredential375Version:1,passwordOnlyLogin461Version:1},name+' login '+device,port);assert.equal(login.ok,true,login.code);f['auth'+device]={...auth,managerCredential375:login.managerCredential375};if(device==='A')f.current=login.database;}
 return f;
}
async function pushJournal(f,j,label,port=apiPort){
 const rejected=[];for(const packet of f.ctx.SchoolSyncAck317.operationPackets(j.operations)){const r=await post({...f.authA,action:'sync_push',operations:packet.map(f.ctx.SchoolSyncAck317.wireOperation)},label,port);assert.equal(r.ok,true,r.code);rejected.push(...r.rejectedOperations||[]);}
 const status=await post({...f.authA,action:'sync_status',operationIds:j.operations.map(o=>o.operationId)},label+' status',port);return{rejected,receipts:status.operations};
}
async function commit(f,after,label,{outOfOrder=false}={}){
 const before=copy(f.current),start=f.rev,j=await H.journal(f.ctx,before,after,f.authA,start),A=f.ctx.SchoolSyncAck317;assert(j.operations.length);
 if(outOfOrder){assert.equal(j.groups.length,1);assert(j.operations.length>1);const final=j.operations.at(-1);
  const r=await post({...f.authA,action:'sync_push',operations:[A.wireOperation(final)]},label+' final first');note(label+' missing part is retryable',r.rejectedOperations?.[0]?.errorCode==='MISSING_TRANSACTION_PARTS'&&r.rejectedOperations[0].retryable===true);
  const p=await post({...f.authB,action:'sync_pull',after:start},label+' before assembly');note(label+' no business effect before assembly',p.changes.length===0);
 }
 const sent=await pushJournal(f,j,label);assert.equal(sent.rejected.length,0,JSON.stringify(sent.rejected));note(label+' exact durable Applied receipts',j.operations.every(o=>sent.receipts.some(r=>r.operationId===o.operationId&&r.status==='Applied'&&r.phase==='Applied'&&r.payloadHash===o.payloadHash)));
 const pull=await post({...f.authB,action:'sync_pull',after:start},label+' second device');assert.equal(pull.ok,true);const received=D.apply(before,pull.changes);
 for(const c of j.groups.flatMap(g=>g.changes)){const key=c.path.filter(x=>typeof x==='string').join('/');if(/audit|Ledger|updated|passwordResetAt/i.test(key))continue;assert(D.equal(D.apply(received,[{...c,beforeExists:false}]),received),label+' missing '+key);}
 f.current=received;f.rev=pull.revision;note(label+' second device delta verified');
 const retry=await pushJournal(f,j,label+' exact replay');assert.equal(retry.rejected.length,0);const noChange=await post({...f.authB,action:'sync_pull',after:f.rev},label+' replay effect');note(label+' replay no new business effect/revision',noChange.revision===f.rev&&noChange.changes.length===0);
 result.scenarios.push({name:label,accepted:true,groups:j.groups.map(g=>g.changes.length),parts:j.operations.map(o=>({id:o.operationId,hash:o.payloadHash,changes:o.payload.changes.length})),revision:f.rev});save();return j;
}
async function rejected(f,after,label,code){
 const j=await H.journal(f.ctx,f.current,after,f.authA,f.rev);if(label==='connection school identity'){note('device connection identity omitted from actual client delta',j.operations.length===0);const payload={changes:[{path:['settings','schoolCode'],beforeExists:true,before:f.current.settings.schoolCode,afterExists:true,after:after.settings.schoolCode}]},payloadJson=JSON.stringify(canonical(payload));j.operations=[{operationId:'OP-'+crypto.randomUUID(),entityType:'settings',entityId:'',action:'Update',payload,payloadJson,payloadHash:sha(payloadJson),createdAt:new Date().toISOString(),baseRevision:f.rev}];}
 const sent=await pushJournal(f,j,label);note(label+' rejected by unchanged guard',sent.rejected.length>0&&(!code||sent.rejected.some(r=>r.errorCode===code)));
 const pull=await post({...f.authB,action:'sync_pull',after:f.rev},label+' no effect');note(label+' no revision or business effect',pull.revision===f.rev&&pull.changes.length===0);result.scenarios.push({name:label,accepted:false,expectedRejection:true,rejected:sent.rejected});save();
}
async function workflow(){
 const f=await register('gender workflow');let i=0;
 for(const gender of ['boys','girls','mixed','boys','mixed','girls','boys']){
  const after=await H.profile(f.ctx,f.current,gender,{values:{schoolCode:'OFFICIAL-450-'+i}});await commit(f,after,'profile transition '+i+' '+gender,{outOfOrder:i===0});
  assert.equal(f.current.settings.schoolProfile.educationGender,gender);assert(D.equal(f.current.settings.schoolProfile,f.current.v12.schoolProfile));
  if(i<3){await commit(f,await H.intake(f.ctx,f.current,gender==='girls'?'girls':'boys',2,String(i)),'intake '+gender);await commit(f,await H.accounts(f.ctx,f.current,String(i)),'guardians '+gender);}
  i++;
 }
 let bad=copy(f.current);bad.settings.schoolCode='SCH-OTHER450AB';await rejected(f,bad,'connection school identity','LOCAL_CONNECTION_FIELD');
 bad=copy(f.current);bad.settings.schoolProfile.syncToken='synthetic-forbidden';await rejected(f,bad,'nested connection token','BUSINESS_RULE_REJECTED');
 bad=copy(f.current);bad.settings.schoolProfile.schoolCode='x'.repeat(151);bad.v12.schoolProfile.schoolCode='x'.repeat(151);await rejected(f,bad,'official code length','BUSINESS_RULE_REJECTED');
 bad=copy(f.current);bad.settings.schoolProfile.educationGender='girls';await rejected(f,bad,'single mismatched mirror','BUSINESS_RULE_REJECTED');
 bad=copy(f.current);bad.students[0].gender='female';await rejected(f,bad,'intake wrong gender','BUSINESS_RULE_REJECTED');
 await commit(f,await H.profile(f.ctx,f.current,'boys',{values:{phone:'+1000000450'}}),'independent valid save after rejected operations');
}
async function startOld(){
 assert.equal(sha(fs.readFileSync(path.join(oldBackend,'SchoolManagement.SyncApi.dll'))),'addbc765ab4b160ff65fb8584190200e93862d22d4642bc314f0c6b3e7e2e8bb');
 oldPort=await freePort();const fd=fs.openSync(path.join(area,'old449-api.log'),'wx');oldApi=cp.spawn(path.join(oldBackend,'SchoolManagement.SyncApi.exe'),[],{cwd:oldBackend,env:{...apiEnv,ASPNETCORE_URLS:'http://127.0.0.1:'+oldPort},windowsHide:true,stdio:['ignore',fd,fd]});fs.closeSync(fd);result.oldApi={pid:oldApi.pid,port:oldPort,backend:oldBackend};oldExited=new Promise(r=>oldApi.once('exit',(code,signal)=>r({code,signal})));save();
 let ready=false;for(let i=0;i<60;i++){try{const r=await fetch('http://127.0.0.1:'+oldPort+'/health',{signal:AbortSignal.timeout(5000)});if(r.ok){ready=true;break;}}catch{}await sleep(150);}assert(ready);
}
async function legacyUpgrade(){
 await startOld();const f=await register('legacy449 profile',oldPort),before=copy(f.current),local=await H.profile(f.ctx,before,'girls'),oldPlanner=fs.readFileSync(path.join(root,'artifacts/Regression450-20261028/Before/Resources/Raw/operation-batch305.js'),'utf8');
 vm.runInContext(oldPlanner,f.ctx);const j=await H.journal(f.ctx,before,local,f.authA,f.rev),A=f.ctx.SchoolSyncAck317;assert.equal(j.groups.length,5);const sent=await pushJournal(f,j,'old449 actual planner',oldPort);
 const originalWires=copy(j.operations.map(A.wireOperation)),failed=sent.receipts.filter(r=>r.phase==='Failed'),applied=sent.receipts.filter(r=>r.phase==='Applied');assert.equal(failed.length,3);assert.equal(applied.length,2);
 for(const op of j.operations){const r=sent.receipts.find(r=>r.operationId===op.operationId);Object.assign(op,{status:r.phase==='Applied'?'Acknowledged':'Rejected',retryCount:1,receivedByServer:true,serverRevision:r.revision,lastError:r.phase==='Failed'?{code:r.errorCode,message:r.message,retryable:r.retryable}:null});}
 for(const g of j.groups)g.completed=g.operationIds.every(id=>j.operations.find(o=>o.operationId===id).status==='Acknowledged');
 const previous=await post({...f.authB,action:'sync_pull',after:f.rev},'old449 accepted defaults',oldPort),remote=D.apply(before,previous.changes);f.current=remote;f.rev=previous.revision;
 note('old449 reproduced three exact failed originals and two Applied defaults',failed.every(r=>['BUSINESS_RULE_REJECTED','LOCAL_CONNECTION_FIELD'].includes(r.errorCode)));
 vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw/operation-batch305.js'),'utf8'),f.ctx);vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw/sync-conflict305-core.js'),'utf8'),f.ctx);
 const updatedLogin=await post({...f.authA,action:'account_login',managerCredential375Version:1,passwordOnlyLogin461Version:1},'450 upgrade authenticated same school');assert(updatedLogin.ok);f.authA.managerCredential375=updatedLogin.managerCredential375;
 const corrected=await H.profile(f.ctx,local,'girls');f.ctx.db=corrected;f.ctx.currentUser=corrected.users[0];corrected._localSyncAck317=j;
 let known={database:copy(remote),revision:f.rev};const disk=[];
 f.ctx.SchoolSyncProfileCore={config:()=>({endpoint:j.endpoint,schoolId:j.schoolId})};f.ctx.SchoolAutoSync={state:()=>({running:false,paused:true}),baseline:()=>known,saveLocal370:async()=>{disk.push(sha(JSON.stringify(f.ctx.db)));},commitLocal327:async fn=>fn(),
  commitRepair461:async c=>{assert(c.validate('before'));const owner=c.stage();assert(c.validate('staged'));const meta=Object.fromEntries(Object.entries(f.ctx.db).filter(([k])=>k.startsWith('_local')));for(const k of Object.keys(f.ctx.db))delete f.ctx.db[k];Object.assign(f.ctx.db,copy(c.candidate),meta);known={database:copy(c.remote),revision:c.revision};assert(c.validate('after'));disk.push(sha(JSON.stringify(f.ctx.db)));return{repairCommitted461:true,journalCommitted317:true};}
 };
 const send=p=>post({...f.authA,...p},'450 repair '+p.action),requested=j.operations.find(o=>o.status==='Rejected'),review=await A.reviewRejected461(requested.operationId,'correct','Correct saved profile after450 upgrade',send);assert.equal(review.operationIds.length,3);
 const outcome=await A.applyRepair461(review.token,{},send);note('450 admin repair retires only exact failed originals without ACK',outcome.retired===3&&outcome.acknowledged===false&&j.operations.slice(0,5).filter(o=>o.status==='Acknowledged').length===2);
 assert.deepEqual(copy(j.operations.slice(0,5).map(A.wireOperation)),originalWires);note('all old payloads and hashes immutable including accepted defaults');
 const pending={operations:j.operations.filter(o=>o.status==='Pending'),groups:j.groups.filter(g=>!g.completed)};assert.equal(pending.groups.length,1);assert(pending.operations.every(o=>!originalWires.some(p=>p.operationId===o.operationId)));
 const final=await pushJournal(f,pending,'450 replacement real HTTP');assert.equal(final.rejected.length,0,JSON.stringify(final.rejected));note('replacement atomic multipart has real Applied exact-hash receipts',pending.operations.every(o=>final.receipts.some(r=>r.operationId===o.operationId&&r.phase==='Applied'&&r.payloadHash===o.payloadHash)));
 const pull=await post({...f.authB,action:'sync_pull',after:f.rev},'450 repair second device');const received=D.apply(remote,pull.changes);assert.equal(received.settings.schoolProfile.educationGender,'girls');assert(D.equal(received.settings.schoolProfile,received.v12.schoolProfile));assert.equal(received.settings.schoolProfile.phone,local.settings.schoolProfile.phone);note('second device receives corrected matching profile after upgrade');
 const originalRetry=await post({...f.authA,action:'sync_push',operations:originalWires},'old backup original replay');note('retired original replay cannot return as business writes',failed.every(r=>originalRetry.rejectedOperations.some(x=>x.operationId===r.operationId&&x.errorCode==='OPERATION_RETIRED461'))&&applied.every(r=>originalRetry.acknowledgedOperationIds.includes(r.operationId)));
 const noChange=await post({...f.authB,action:'sync_pull',after:pull.revision},'old backup no duplicate effect');note('old backup replay has no new revision/effect',noChange.revision===pull.revision&&noChange.changes.length===0);
 result.scenarios.push({name:'legacy449 to450 reviewed correction',accepted:true,oldFailed:failed.map(r=>({id:r.operationId,hash:r.payloadHash,code:r.errorCode})),oldApplied:applied.map(r=>({id:r.operationId,hash:r.payloadHash,revision:r.revision})),retired:outcome.retired,replacements:outcome.replacements,proofHashes:disk});save();
}
async function main(){
 if(mode==='baseline')assert.equal(result.backendDllSha256,'addbc765ab4b160ff65fb8584190200e93862d22d4642bc314f0c6b3e7e2e8bb');
 pgPort=await freePort();apiPort=await freePort();result.pgPort=pgPort;result.apiPort=apiPort;save();
 run('initdb',path.join(pgBin,'initdb.exe'),['-D',data,'-U','postgres','--encoding=UTF8','--locale=C','--auth=trust']);run('pg-start',path.join(pgBin,'pg_ctl.exe'),['-D',data,'-l',path.join(area,'postgres.log'),'-o','-h 127.0.0.1 -p '+pgPort+' -c max_connections=20 -c shared_buffers=32MB','-w','-t','20','start']);result.pgPid=pgOwner();save();
 run('create-db',path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','postgres','-X','-v','ON_ERROR_STOP=1','-c','CREATE DATABASE intake450qa']);
 for(const f of fs.readdirSync(path.join(backend,'Sql')).filter(x=>/^\d.*\.sql$/.test(x)).sort())run('migration-'+f,path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','intake450qa','-X','-v','ON_ERROR_STOP=1','-f',path.join(backend,'Sql',f)]);
 const env={...process.env};for(const k of Object.keys(env))if(/^(SCHOOL_|SUPABASE_)/i.test(k))delete env[k];Object.assign(env,{ASPNETCORE_URLS:'http://127.0.0.1:'+apiPort,DOTNET_ENVIRONMENT:'Development',SCHOOL_DB_CONNECTION:'Host=127.0.0.1;Port='+pgPort+';Database=intake450qa;Username=postgres;Pooling=true;Maximum Pool Size=8;Timeout=5;Command Timeout=20',SCHOOL_BOOTSTRAP_KEY:'SYNTHETIC450-'+crypto.randomBytes(24).toString('hex'),NativeApi__Enabled:'true',NativeApi__AllowSchoolRegistration:'true',SchoolDirectory__Enabled:'false',Supabase__Enabled:'false',SyncV2__RowStorageEnabled:'true'});
 apiEnv=env;
 const fd=fs.openSync(path.join(area,'api.log'),'wx');api=cp.spawn(path.join(backend,'SchoolManagement.SyncApi.exe'),[],{cwd:backend,env,windowsHide:true,stdio:['ignore',fd,fd]});fs.closeSync(fd);result.apiPid=api.pid;exited=new Promise(resolve=>api.once('exit',(code,signal)=>resolve({code,signal})));save();
 let ready=false;for(let i=0;i<100;i++){if(api.exitCode!==null||api.signalCode!==null)throw Error('Owned API exited early');try{const r=await fetch('http://127.0.0.1:'+apiPort+'/health',{signal:AbortSignal.timeout(5000)});if(r.ok){ready=true;break;}}catch{}await sleep(150);}assert(ready);
 await legacyUpgrade();await workflow();
 result.ok=true;
}
main().catch(error=>{result.failure={message:error.message,stack:error.stack};process.exitCode=1;}).finally(async()=>{
 try{if(oldApi){if(oldApi.exitCode===null&&oldApi.signalCode===null)oldApi.kill();await Promise.race([oldExited,sleep(5000)]);assert(await closed(oldPort));result.cleanup.oldApiStopped=true;}}catch(e){result.cleanup.oldApiError=e.message;result.ok=false;process.exitCode=1;}
 try{if(api){if(api.exitCode===null&&api.signalCode===null)api.kill();await Promise.race([exited,sleep(5000)]);assert(api.exitCode!==null||api.signalCode!==null);assert(await closed(apiPort));result.cleanup.apiStopped=true;}}catch(e){result.cleanup.apiError=e.message;result.ok=false;process.exitCode=1;}
 try{if(fs.existsSync(path.join(data,'postmaster.pid'))){pgOwner();run('pg-stop',path.join(pgBin,'pg_ctl.exe'),['-D',data,'-m','fast','-w','-t','20','stop']);assert(!fs.existsSync(path.join(data,'postmaster.pid')));}assert(!pgPort||await closed(pgPort));result.cleanup.pgStopped=true;}catch(e){result.cleanup.pgError=e.message;result.ok=false;process.exitCode=1;}
 result.finishedAt=new Date().toISOString();save();console.log(JSON.stringify({ok:result.ok,mode,report:reportPath,tests:result.tests.length,scenarios:result.scenarios.map(x=>({name:x.name,accepted:x.accepted,rejected:x.rejected})),failure:result.failure,cleanup:result.cleanup}));
});
