'use strict';
// Windows-only owned fixture. Adapted from the proven Intake450 host: ephemeral
// loopback ports, a fresh PG cluster in Temp, and exact process/data ownership.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process'),net=require('node:net'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),H=require('./backend-fixtures.cjs'),J=require('../SyncIntake450/fixtures.cjs'),D=H.D,sha=x=>crypto.createHash('sha256').update(x).digest('hex'),copy=x=>structuredClone(x);
assert.equal(process.platform,'win32','This owned PG fixture is Windows only');assert(process.env.LOCALAPPDATA);
const backend=path.resolve(process.argv[2]||''),buildRoot=path.join(root,'artifacts/Build435')+path.sep,ownedTempBuild=path.resolve(process.env.LOCALAPPDATA,'Temp/SchoolManagement-Regression451-Build/Backend451');
const tempBuild=backend.toLowerCase()===ownedTempBuild.toLowerCase();
assert(tempBuild||backend.toLowerCase().startsWith(buildRoot.toLowerCase())&&/451/.test(backend),'Explicit built451 artifact or exact owned Temp build only');
if(tempBuild)assert(/^[a-f0-9]{64}$/i.test(process.argv[3]||''),'Expected fresh backend SHA256 is required');
const dll=path.join(backend,'SchoolManagement.SyncApi.dll'),dllHash=sha(fs.readFileSync(dll));
if(process.argv[3])assert.equal(dllHash,process.argv[3],'The expected built app hash changed');
const pgRoot=path.join(root,'artifacts/SchoolSetup/SourceFree-Release462-New'),pgBin=path.join(pgRoot,'Dependencies/PostgreSQL/bin'),packageManifest=JSON.parse(fs.readFileSync(path.join(pgRoot,'payload-manifest.json'),'utf8').replace(/^\uFEFF/,''));
for(const file of ['postgres.exe','pg_ctl.exe','initdb.exe','createdb.exe','psql.exe'])assert.equal(sha(fs.readFileSync(path.join(pgBin,file))),packageManifest['Dependencies/PostgreSQL/bin/'+file],'Packaged PG binary '+file);
const sourceHashes={};function freeze(relative){sourceHashes[relative]=sha(fs.readFileSync(path.join(root,relative)));}
function freezeCs(dir){for(const e of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){if(e.isDirectory()&&!['bin','obj'].includes(e.name))freezeCs(dir+'/'+e.name);else if(e.isFile()&&e.name.endsWith('.cs'))freeze(dir+'/'+e.name);}}
freezeCs('ServerV2/SchoolManagement.SyncApi');
const registry=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8').match(/_sources = new\[\] \{([\s\S]*?)\}\.Select/);assert(registry);
for(const [,name]of registry[1].matchAll(/"([^"]+)"/g)){const file=name+'.js',relative=fs.existsSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',file))?'ServerV2/SchoolManagement.SyncApi/BusinessRules/'+file:'Resources/Raw/'+file;freeze(relative);assert.equal(sha(fs.readFileSync(path.join(backend,'BusinessRules',file))),sourceHashes[relative],'Published rule matches frozen source '+file);}
for(const file of ['Resources/Raw/operation-batch305.js','Resources/Raw/sync-ack317.js','Tests/Regression451/backend-fixtures.cjs','Tests/Regression451/notification-fixtures451.cjs','Tests/Regression451/backend-http.cjs'])freeze(file);
const runId=new Date().toISOString().replace(/\D/g,'')+'-'+crypto.randomBytes(3).toString('hex'),area=path.join(process.env.LOCALAPPDATA,'Temp/SchoolManagement-Regression451-Sync/Http-'+runId),data=path.join(area,'pg-data'),reportPath=path.join(root,'artifacts/Regression451-20261029/Sync/HTTP451-'+runId+'.json');
fs.mkdirSync(area,{recursive:true});fs.mkdirSync(path.dirname(reportPath),{recursive:true});
const result={protocol:1,syntheticOnly:true,productionTouched:false,area,backend,backendDllSha256:dllHash,sourceHashes,sourceSnapshotSha256:sha(JSON.stringify(sourceHashes)),tests:[],requests:[],scenarios:[],performance:[],cleanup:{},ok:false};const save=()=>fs.writeFileSync(reportPath,JSON.stringify(result,null,2));
let pgPort,apiPort,api,exited;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const port=s.address().port;s.close(e=>e?reject(e):resolve(port));});});}
async function closed(port){return new Promise(resolve=>{const s=net.createConnection({host:'127.0.0.1',port});s.setTimeout(1500);s.once('connect',()=>{s.destroy();resolve(false);});s.once('timeout',()=>{s.destroy();resolve(false);});s.once('error',e=>resolve(e.code==='ECONNREFUSED'));});}
function run(label,exe,args){const file=path.join(area,label+'.log'),fd=fs.openSync(file,'wx');let r;try{r=cp.spawnSync(exe,args,{cwd:root,windowsHide:true,timeout:45000,stdio:['ignore',fd,fd]});}finally{fs.closeSync(fd);}if(r.error||r.status!==0)throw Error(label+' failed '+(r.error?.code||r.status));}
function pgOwner(){const lines=fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').trim().split(/\r?\n/);assert.equal(path.resolve(lines[1]).toLowerCase(),path.resolve(data).toLowerCase());assert.equal(Number(lines[3]),pgPort);if(result.pgPid)assert.equal(Number(lines[0]),result.pgPid);return Number(lines[0]);}
function note(name,ok=true){assert(ok,name);result.tests.push(name);save();}
async function post(packet,label){const raw=JSON.stringify(packet),start=performance.now(),r=await fetch('http://127.0.0.1:'+apiPort+'/api/sync',{method:'POST',headers:{'Content-Type':'application/json','X-School-Performance425':'1'},body:raw,redirect:'error',signal:AbortSignal.timeout(45000)}),text=await r.text(),value=JSON.parse(text),ms=performance.now()-start;result.requests.push({label,action:packet.action,schoolId:packet.schoolId,http:r.status,ok:value.ok,code:value.code,message:value.message,revision:value.revision,rejected:value.rejectedOperations,requestBytes:Buffer.byteLength(raw),responseBytes:Buffer.byteLength(text),requestHash:sha(raw),responseHash:sha(text),serverTiming:r.headers.get('server-timing'),ms:Math.round(ms)});save();return {body:value,ms,timing:r.headers.get('server-timing')};}
const ctx=J.context();
async function seed(before,name){
 const base=copy(before),alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',school='SCH-'+Array.from({length:12},()=>alphabet[crypto.randomInt(alphabet.length)]).join(''),password='Synthetic451-'+crypto.randomBytes(16).toString('hex'),salt=crypto.randomBytes(16).toString('hex'),hash='PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex');
 base.settings.schoolCode=school;base.settings.schoolName='Synthetic Regression451';base.v12=base.v12||{};base.v12.tenant={schoolId:school,registered:false,revision:0};
 for(const [i,u]of base.users.entries())Object.assign(u,{username:u.username||'synthetic451-'+i,passwordSalt:salt,passwordHash:hash,passwordAlgorithm:'pbkdf2-sha256',passwordVersion:1,passwordChangedAt:new Date().toISOString(),firstLoginCompletedAt:new Date().toISOString(),mustChangePassword:false});
 const owner=base.users[0],reg=(await post({action:'register_school',schoolId:school,token:crypto.randomBytes(32).toString('hex'),username:owner.username,password,deviceId:'SYNTHETIC451-REG-'+school,installationId:'SYNTHETIC451-REG-'+school,schoolName:base.settings.schoolName,database:base},name+' registration')).body;
 assert.equal(reg.ok,true,reg.code||reg.message);assert.equal(reg.roundtripVerified,true);
 async function login(device){const identity={schoolId:school,username:owner.username,password,installationId:device,deviceId:device},r=(await post({...identity,action:'account_login',managerCredential375Version:1,passwordOnlyLogin461Version:1},name+' '+device)).body;assert.equal(r.ok,true,r.code||r.message);assert(r.database);return {auth:{...identity,managerCredential375:r.managerCredential375},database:r.database};}
 const first=await login('QA451-A-'+school),second=await login('QA451-B-'+school);assert.notEqual(first.auth.managerCredential375,second.auth.managerCredential375);
 return {name,school,first,second,revision:reg.revision,database:first.database};
}
async function runJournal(s,after,{multipart=false}={}){
 let journal=await J.journal(ctx,s.database,after,s.first.auth,s.revision),ops=journal.operations.map(ctx.SchoolSyncAck317.wireOperation);assert(ops.length);
 if(multipart&&ops.length===1){const original=ops[0],changes=original.payload.changes;assert(changes.length>2);const tx='TX451-'+crypto.randomUUID(),cut=Math.ceil(changes.length/2);ops=[changes.slice(0,cut),changes.slice(cut)].map((part,i)=>{const payload={transactionId:tx,partCount:2,partIndex:i,commit:i===1,changes:part},payloadJson=JSON.stringify(payload);return {...original,operationId:'OP-'+crypto.randomUUID(),payload,payloadJson,payloadHash:sha(payloadJson)};});}
 const replies=[];let prepared;
 if(multipart){assert(ops.length>=2);prepared=(await post({...s.first.auth,action:'sync_push',operations:ops.slice(0,-1)},s.name+' durable prepare')).body;assert(prepared.operations.every(r=>r.status==='Prepared'));const pull=(await post({...s.second.auth,action:'sync_pull',after:s.revision},s.name+' before commit')).body;assert.equal(pull.ok,true);assert.equal(pull.changes.length,0,'Prepared parts cannot expose business effects');note(s.name+' Prepared parts have no business effects');replies.push(await post({...s.first.auth,action:'sync_push',operations:ops.slice(-1)},s.name+' final ACK'));}
 else for(let i=0;i<ops.length;i+=20)replies.push(await post({...s.first.auth,action:'sync_push',operations:ops.slice(i,i+20)},s.name+' actual-client packet'));
 const rejected=replies.flatMap(r=>r.body.rejectedOperations||[]);assert.equal(rejected.length,0,JSON.stringify(rejected));
 const status=(await post({...s.first.auth,action:'sync_status',operationIds:ops.map(o=>o.operationId)},s.name+' durable status')).body,receipts=status.operations||[];
 note(s.name+' exact durable Applied receipt hashes',ops.every(op=>receipts.some(r=>r.operationId===op.operationId&&r.phase==='Applied'&&r.status==='Applied'&&r.payloadHash===op.payloadHash&&r.revision>s.revision)));
 const pulled=(await post({...s.second.auth,action:'sync_pull',after:s.revision},s.name+' independent pull')).body;assert.equal(pulled.ok,true);const received=D.apply(s.database,pulled.changes),revision=pulled.revision;
 for(const group of journal.groups)for(const change of group.changes){if(change.path.at(-1)==='updatedAt')continue;assert(D.operationEqual(D.apply(received,[{...change,beforeExists:false}]),received),'Independent reader missing '+JSON.stringify(change.path));}
 note(s.name+' independently pulled exact requested business effect');
 for(let i=0;i<ops.length;i+=20){const retry=(await post({...s.first.auth,action:'sync_push',operations:ops.slice(i,i+20)},s.name+' exact immutable retry')).body;assert.equal(retry.rejectedOperations.length,0);assert(ops.slice(i,i+20).every(op=>retry.acknowledgedOperationIds.includes(op.operationId)));}
 const again=(await post({...s.second.auth,action:'sync_pull',after:revision},s.name+' unchanged after retry')).body;note(s.name+' immutable retry adds no revision or duplicate effect',again.revision===revision&&again.changes.length===0);
 const record={name:s.name,schoolId:s.school,operationCount:ops.length,changes:journal.groups.reduce((n,g)=>n+g.changes.length,0),finalAckMs:replies.at(-1).ms,serverTiming:replies.at(-1).timing,receipts,prepared:prepared?.operations,revision,idsAndHashes:ops.map(o=>({id:o.operationId,payloadHash:o.payloadHash}))};result.scenarios.push(record);save();return {received,record,ops,revision};
}
async function scenario(name,input,options){
 const s=await seed(input.before,name),after=D.apply(s.database,input.changes),proof=await runJournal(s,after,options);
 if(name==='appointment')note('appointment family and employee notices are atomically committed',proof.received.v12.notifications.some(n=>n.sourceType==='v12.appointments'&&n.studentId==='S1'&&n.recipients.includes('P1'))&&proof.received.v12.notifications.some(n=>n.sourceType==='v12.appointments'&&n.staffId==='ST1'&&n.recipients.includes('TU1')));
 if(name==='manual_student')note('manual notice remains inside selected pupil family',proof.received.v12.notifications.find(n=>n.id==='N1').recipients.every(id=>['P1','P2','U1'].includes(String(id))));
 if(name.startsWith('book_delivery')){
  const notices=proof.received.v12.notifications.filter(n=>n.sourceType==='bookDistributions'&&n.type==='book_delivery451'),first=notices.filter(n=>n.studentId==='S1'),second=notices.filter(n=>n.studentId==='S2');
  assert.equal(second.length,1);assert.deepEqual([...second[0].recipients].sort(),['P2']);
  if(name.endsWith('_denied'))assert.equal(first.length,0,'Live explicit deny, inactive template and branch scope suppress S1 recipients');else{assert.equal(first.length,1);assert.deepEqual([...first[0].recipients].sort(),['P1','P3','U1']);}
  assert(notices.every(n=>!n.recipients.includes('ADMIN')&&/Synthetic book B1/.test(n.message)&&/Synthetic book B2/.test(n.message)&&/Synthetic book B3/.test(n.message)&&n.message.includes('الكتب المستلمة (2)')&&n.message.includes('الكتب المتبقية (1)')));
  if(name==='book_delivery_update')assert.deepEqual(notices.map(n=>n.id).sort(),input.before.v12.notifications.map(n=>n.id).sort(),'Existing pupil/batch notices update without changing identity');
  note(name+' canonical books notice preserves authoritative account permissions and student family');
 }
 return proof;
}
async function rejectedNeighbor(){
 const s=await seed(H.base(),'rejected-neighbor'),badAfter=copy(s.database),goodAfter=copy(s.database);H.actions.evaluation(badAfter);badAfter.evaluations[0].score=101;H.actions.manual_student(goodAfter);
 const bad=(await J.journal(ctx,s.database,badAfter,s.first.auth,s.revision)).operations.map(ctx.SchoolSyncAck317.wireOperation),good=(await J.journal(ctx,s.database,goodAfter,s.first.auth,s.revision)).operations.map(ctx.SchoolSyncAck317.wireOperation);assert.equal(bad.length,1);assert.equal(good.length,1);
 const sent=(await post({...s.first.auth,action:'sync_push',operations:[bad[0],good[0]]},'invalid evaluation then valid selected-student notice')).body;
 note('one rejected operation does not obstruct its valid neighbor',sent.rejectedOperations.some(r=>r.operationId===bad[0].operationId&&r.errorCode==='BUSINESS_RULE_REJECTED')&&sent.acknowledgedOperationIds.includes(good[0].operationId));
 const pulled=(await post({...s.second.auth,action:'sync_pull',after:s.revision},'rejected neighbor independent pull')).body,received=D.apply(s.database,pulled.changes);
 note('rejected operation has zero business effects while neighbor commits',received.evaluations.length===0&&received.v12.notifications.some(n=>n.id==='N1'));
 const changed=copy(good[0]);changed.payload.changes[0].after.title='Tampered same identity';changed.payloadJson=JSON.stringify(changed.payload);changed.payloadHash=sha(changed.payloadJson);
 const denied=(await post({...s.first.auth,action:'sync_push',operations:[changed]},'same ID different hash denied')).body;note('same operation ID cannot be reused with changed wire',denied.rejectedOperations.some(r=>r.errorCode==='OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD'));
}
async function main(){
 pgPort=await freePort();do{apiPort=await freePort();}while(apiPort===pgPort);Object.assign(result,{pgPort,apiPort});save();
 run('initdb',path.join(pgBin,'initdb.exe'),['-D',data,'-U','postgres','--encoding=UTF8','--locale=C','--auth=trust']);run('pg-start',path.join(pgBin,'pg_ctl.exe'),['-D',data,'-l',path.join(area,'postgres.log'),'-o','-h 127.0.0.1 -p '+pgPort+' -c max_connections=20 -c shared_buffers=32MB','-w','-t','20','start']);result.pgPid=pgOwner();save();
 run('create-db',path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','postgres','-X','-v','ON_ERROR_STOP=1','-c','CREATE DATABASE regression451qa']);
 for(const f of fs.readdirSync(path.join(backend,'Sql')).filter(x=>/^\d.*\.sql$/.test(x)).sort())run('migration-'+f,path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','regression451qa','-X','-v','ON_ERROR_STOP=1','-f',path.join(backend,'Sql',f)]);
 const env={...process.env};for(const k of Object.keys(env))if(/^(SCHOOL_|SUPABASE_)/i.test(k))delete env[k];Object.assign(env,{ASPNETCORE_URLS:'http://127.0.0.1:'+apiPort,DOTNET_ENVIRONMENT:'Development',SCHOOL_DB_CONNECTION:'Host=127.0.0.1;Port='+pgPort+';Database=regression451qa;Username=postgres;Pooling=true;Maximum Pool Size=8;Timeout=5;Command Timeout=20',SCHOOL_BOOTSTRAP_KEY:'SYNTHETIC451-'+crypto.randomBytes(24).toString('hex'),NativeApi__Enabled:'true',NativeApi__AllowSchoolRegistration:'true',SchoolDirectory__Enabled:'false',Supabase__Enabled:'false',SyncV2__RowStorageEnabled:'true'});
 const fd=fs.openSync(path.join(area,'api.log'),'wx');api=cp.spawn(path.join(backend,'SchoolManagement.SyncApi.exe'),[],{cwd:backend,env,windowsHide:true,stdio:['ignore',fd,fd]});fs.closeSync(fd);result.apiPid=api.pid;exited=new Promise(resolve=>api.once('exit',(code,signal)=>resolve({code,signal})));save();
 let ready=false;for(let i=0;i<100;i++){if(api.exitCode!==null||api.signalCode!==null)throw Error('Owned API exited early');try{const r=await fetch('http://127.0.0.1:'+apiPort+'/health',{signal:AbortSignal.timeout(5000)});if(r.ok){ready=true;break;}}catch{}await sleep(150);}assert(ready);
 for(const [name,input]of Object.entries(H.all()))await scenario(name,input);
 const before=H.base();before.v12.portalFeedback=Array.from({length:81},(_,i)=>({...before.v12.portalFeedback[0],id:'FB'+i}));const after=copy(before);H.actions.feedback_delete(after);await scenario('feedback_bulk_multipart',H.makeInput(before,after),{multipart:true});
 await rejectedNeighbor();
 for(const backorder of [true,false])for(const history of [0,1000]){const proof=await scenario('receipt-backorder-'+backorder+'-history-'+history,H.receiptFixture(history,backorder).input,{multipart:true});result.performance.push({historyInvoices:history+1,offlineSalesBackorder:backorder,...proof.record});save();}
 note('source stayed frozen throughout actual HTTP run',Object.entries(sourceHashes).every(([file,hash])=>sha(fs.readFileSync(path.join(root,file)))===hash));note('actual backend assembly stayed unchanged',sha(fs.readFileSync(dll))===dllHash);result.ok=true;
}
main().catch(error=>{result.failure={message:error.message,stack:error.stack};process.exitCode=1;}).finally(async()=>{
 try{if(api){if(api.exitCode===null&&api.signalCode===null)api.kill();await Promise.race([exited,sleep(5000)]);assert(api.exitCode!==null||api.signalCode!==null);assert(await closed(apiPort));result.cleanup.apiStopped=true;}}catch(e){result.cleanup.apiError=e.message;result.ok=false;process.exitCode=1;}
 try{if(fs.existsSync(path.join(data,'postmaster.pid'))){pgOwner();run('pg-stop',path.join(pgBin,'pg_ctl.exe'),['-D',data,'-m','fast','-w','-t','20','stop']);assert(!fs.existsSync(path.join(data,'postmaster.pid')));}assert(!pgPort||await closed(pgPort));result.cleanup.pgStopped=true;}catch(e){result.cleanup.pgError=e.message;result.ok=false;process.exitCode=1;}
 result.finishedAt=new Date().toISOString();save();console.log(JSON.stringify({ok:result.ok,report:reportPath,tests:result.tests.length,scenarios:result.scenarios.map(x=>({name:x.name,finalAckMs:x.finalAckMs,revision:x.revision})),performance:result.performance.map(x=>({historyInvoices:x.historyInvoices,offlineSalesBackorder:x.offlineSalesBackorder,finalAckMs:x.finalAckMs,serverTiming:x.serverTiming})),failure:result.failure,cleanup:result.cleanup}));
});
