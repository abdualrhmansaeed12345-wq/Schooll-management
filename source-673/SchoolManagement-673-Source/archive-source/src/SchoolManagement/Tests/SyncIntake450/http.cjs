'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cp=require('node:child_process'),net=require('node:net'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),H=require('./fixtures.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),copy=x=>structuredClone(x),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const backend=path.resolve(process.argv[2]),mode=process.argv[3];assert(['baseline','fixed'].includes(mode));
const pgBin=path.join(root,'artifacts/SchoolSetup/SourceFree-Release462-New/Dependencies/PostgreSQL/bin'),runId=new Date().toISOString().replace(/\D/g,'')+'-'+crypto.randomBytes(3).toString('hex'),area=path.join(process.env.LOCALAPPDATA,'Temp/SchoolManagement-Regression450-Sync/Http-'+mode+'-'+runId),data=path.join(area,'pg-data');
fs.mkdirSync(area,{recursive:true});const reportPath=path.join(root,'artifacts/Regression450-20261028/Sync/HTTP_'+mode.toUpperCase()+'450-'+runId+'.json');
const result={protocol:1,syntheticOnly:true,productionTouched:false,mode,area,backend,backendDllSha256:sha(fs.readFileSync(path.join(backend,'SchoolManagement.SyncApi.dll'))),tests:[],requests:[],scenarios:[],cleanup:{},ok:false};const save=()=>fs.writeFileSync(reportPath,JSON.stringify(result,null,2));
let pgPort,apiPort,api,exited,sqlSeq=0;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function freePort(){return new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const port=s.address().port;s.close(e=>e?reject(e):resolve(port));});});}
async function closed(port){return new Promise(resolve=>{const s=net.createConnection({host:'127.0.0.1',port});s.setTimeout(1500);s.once('connect',()=>{s.destroy();resolve(false);});s.once('timeout',()=>{s.destroy();resolve(false);});s.once('error',e=>resolve(e.code==='ECONNREFUSED'));});}
function run(label,exe,args,options={}){const file=path.join(area,label+'.log'),fd=fs.openSync(file,'wx');let r;try{r=cp.spawnSync(exe,args,{cwd:root,windowsHide:true,timeout:45000,stdio:['ignore',fd,fd],...options});}finally{fs.closeSync(fd);}if(r.error||r.status!==0)throw Error(label+' failed '+(r.error?.code||r.status));}
function pgOwner(){const lines=fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').trim().split(/\r?\n/);assert.equal(path.resolve(lines[1]).toLowerCase(),path.resolve(data).toLowerCase());assert.equal(Number(lines[3]),pgPort);if(result.pgPid)assert.equal(Number(lines[0]),result.pgPid);return Number(lines[0]);}
function note(label,ok=true){assert(ok,label);result.tests.push(label);save();}
async function post(packet,label){const raw=JSON.stringify(packet),start=performance.now(),r=await fetch('http://127.0.0.1:'+apiPort+'/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:raw,redirect:'error',signal:AbortSignal.timeout(45000)}),text=await r.text(),value=JSON.parse(text);result.requests.push({label,action:packet.action,schoolId:packet.schoolId,http:r.status,ok:value.ok,code:value.code,message:value.message,revision:value.revision,rejected:value.rejectedOperations,requestBytes:Buffer.byteLength(raw),responseBytes:Buffer.byteLength(text),requestHash:sha(raw),responseHash:sha(text),ms:Math.round(performance.now()-start)});save();return value;}
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
function operation(before,after,baseRevision,entityType){const payload={changes:D.diff(before,after)},payloadJson=JSON.stringify(canonical(payload));assert(payload.changes.length);return{operationId:'OP-'+crypto.randomUUID(),entityType,entityId:'',action:'Update',payload,payloadJson,payloadHash:sha(payloadJson),createdAt:new Date().toISOString(),baseRevision};}
const ctx=H.context();
async function scenario(fixture,name){
 const base=copy(fixture.before),alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',school='SCH-'+Array.from({length:12},()=>alphabet[crypto.randomInt(alphabet.length)]).join(''),password='Synthetic450-'+crypto.randomBytes(16).toString('hex'),salt=crypto.randomBytes(16).toString('hex'),hash='PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex');
 base.settings.schoolCode=school;base.settings.schoolName='Synthetic Intake450';base.v12.tenant={schoolId:school,registered:false,revision:0};
 for(const u of base.users)Object.assign(u,{passwordSalt:salt,passwordHash:hash,passwordAlgorithm:'pbkdf2-sha256',passwordVersion:1,passwordChangedAt:new Date().toISOString(),firstLoginCompletedAt:new Date().toISOString(),mustChangePassword:false});
 const owner=base.users[0],registration={action:'register_school',schoolId:school,token:crypto.randomBytes(32).toString('hex'),username:owner.username,password,deviceId:'SYNTHETIC450-REG-'+school,installationId:'SYNTHETIC450-REG-'+school,schoolName:base.settings.schoolName,database:base};
 const reg=await post(registration,name+' registration');assert.equal(reg.ok,true,reg.code||reg.message);assert.equal(reg.roundtripVerified,true);
 async function login(device){const identity={schoolId:school,username:owner.username,password,installationId:device,deviceId:device},r=await post({...identity,action:'account_login',managerCredential375Version:1,passwordOnlyLogin461Version:1},name+' '+device);assert.equal(r.ok,true,r.code);assert(r.database);return {auth:{...identity,managerCredential375:r.managerCredential375},database:r.database};}
 const first=await login('QA450-A-'+school),second=await login('QA450-B-'+school);assert.notEqual(first.auth.managerCredential375,second.auth.managerCredential375);const current=first.database;
 let after;if(name.includes('profile'))after=await H.profile(ctx,current,name.split('_').at(-1));else if(name.includes('import'))after=await H.intake(ctx,current,name.endsWith('girls')?'girls':'boys');else after=await H.accounts(ctx,current);
 const journal=await H.journal(ctx,current,after,first.auth,reg.revision),ops=journal.operations,requested=new Set(ops.map(o=>o.operationId)),allChanges=journal.groups.flatMap(g=>g.changes),acknowledged=new Set(),rejected=[];
 assert(ops.length);for(const packet of ctx.SchoolSyncAck317.operationPackets(ops)){
  const pushed=await post({...first.auth,action:'sync_push',operations:packet.map(ctx.SchoolSyncAck317.wireOperation)},name+' actual-client packet');
  for(const id of pushed.acknowledgedOperationIds||[])acknowledged.add(id);
  rejected.push(...pushed.rejectedOperations||[]);
 }
 const status=await post({...first.auth,action:'sync_status',operationIds:[...requested]},name+' status');
 const receipts=status.operations||[];for(const row of receipts)if(row.status==='Applied'&&row.phase==='Applied')acknowledged.add(row.operationId);
 const accepted=[...requested].every(id=>acknowledged.has(id))&&rejected.length===0;
 result.scenarios.push({name,accounts:base.users.length,schoolId:school,accepted:!!accepted,groups:journal.groups.map(g=>({operationIds:g.operationIds,paths:g.changes.map(c=>c.path)})),operations:ops.map(o=>({operationId:o.operationId,payloadHash:o.payloadHash,changes:Array.isArray(o.payload.changes)?o.payload.changes.length:o.payload.changes,transactionId:o.payload.transactionId})),receipts,rejected});save();
 if(!accepted){if(mode==='fixed')throw Error(name+' rejected: '+JSON.stringify(rejected));return;}
 note(name+' durable Applied exact-hash receipts',ops.every(op=>receipts.some(row=>row.operationId===op.operationId&&row.phase==='Applied'&&row.status==='Applied'&&row.payloadHash===op.payloadHash&&row.revision>reg.revision)));
 const appliedRevision=Math.max(...receipts.map(r=>r.revision)),pull=await post({...second.auth,action:'sync_pull',after:reg.revision},name+' second device pull');assert(pull.ok);const received=D.apply(current,pull.changes);
 for(const change of allChanges){const pathKey=change.path.filter(x=>typeof x==='string').join('/');if(/audit|Ledger|updated|passwordResetAt/i.test(pathKey))continue;assert(D.equal(D.apply(received,[{...change,beforeExists:false}]),received),name+' missing applied field '+pathKey);}
 note(name+' second device receives changes at Applied revision',pull.revision===appliedRevision);
 for(const packet of ctx.SchoolSyncAck317.operationPackets(ops)){
  const retry=await post({...first.auth,action:'sync_push',operations:packet.map(ctx.SchoolSyncAck317.wireOperation)},name+' exact retry');note(name+' exact retry acknowledged',packet.every(op=>retry.acknowledgedOperationIds?.includes(op.operationId))&&retry.rejectedOperations.length===0);
 }
 const again=await post({...second.auth,action:'sync_pull',after:pull.revision},name+' no retry effect');note(name+' retry has no new revision/effect',again.revision===pull.revision&&again.changes.length===0);
 if(name.includes('guardian')){const created=received.users.filter(u=>!current.users.some(p=>String(p.id)===String(u.id)));note(name+' accounts retain PBKDF2 credentials',created.length>0&&created.every(u=>u.passwordHash?.startsWith('PBKDF2-SHA256$600000$')&&!u.password&&!u.temporaryPassword));}
}
async function main(){
 if(mode==='baseline')assert.equal(result.backendDllSha256,'addbc765ab4b160ff65fb8584190200e93862d22d4642bc314f0c6b3e7e2e8bb');
 pgPort=await freePort();apiPort=await freePort();result.pgPort=pgPort;result.apiPort=apiPort;save();
 run('initdb',path.join(pgBin,'initdb.exe'),['-D',data,'-U','postgres','--encoding=UTF8','--locale=C','--auth=trust']);run('pg-start',path.join(pgBin,'pg_ctl.exe'),['-D',data,'-l',path.join(area,'postgres.log'),'-o','-h 127.0.0.1 -p '+pgPort+' -c max_connections=20 -c shared_buffers=32MB','-w','-t','20','start']);result.pgPid=pgOwner();save();
 run('create-db',path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','postgres','-X','-v','ON_ERROR_STOP=1','-c','CREATE DATABASE intake450qa']);
 for(const f of fs.readdirSync(path.join(backend,'Sql')).filter(x=>/^\d.*\.sql$/.test(x)).sort())run('migration-'+f,path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','intake450qa','-X','-v','ON_ERROR_STOP=1','-f',path.join(backend,'Sql',f)]);
 const env={...process.env};for(const k of Object.keys(env))if(/^(SCHOOL_|SUPABASE_)/i.test(k))delete env[k];Object.assign(env,{ASPNETCORE_URLS:'http://127.0.0.1:'+apiPort,DOTNET_ENVIRONMENT:'Development',SCHOOL_DB_CONNECTION:'Host=127.0.0.1;Port='+pgPort+';Database=intake450qa;Username=postgres;Pooling=true;Maximum Pool Size=8;Timeout=5;Command Timeout=20',SCHOOL_BOOTSTRAP_KEY:'SYNTHETIC450-'+crypto.randomBytes(24).toString('hex'),NativeApi__Enabled:'true',NativeApi__AllowSchoolRegistration:'true',SchoolDirectory__Enabled:'false',Supabase__Enabled:'false',SyncV2__RowStorageEnabled:'true'});
 const fd=fs.openSync(path.join(area,'api.log'),'wx');api=cp.spawn(path.join(backend,'SchoolManagement.SyncApi.exe'),[],{cwd:backend,env,windowsHide:true,stdio:['ignore',fd,fd]});fs.closeSync(fd);result.apiPid=api.pid;exited=new Promise(resolve=>api.once('exit',(code,signal)=>resolve({code,signal})));save();
 let ready=false;for(let i=0;i<100;i++){if(api.exitCode!==null||api.signalCode!==null)throw Error('Owned API exited early');try{const r=await fetch('http://127.0.0.1:'+apiPort+'/health',{signal:AbortSignal.timeout(5000)});if(r.ok){ready=true;break;}}catch{}await sleep(150);}assert(ready);
 for(const size of ['small','load']){const fixtures=JSON.parse(fs.readFileSync(path.join(root,'artifacts/Regression450-20261028/Sync/FixturesBaseline2',size+'.json'),'utf8'));for(const [name,input]of Object.entries(fixtures))await scenario(input,size+'_'+name);}
 result.ok=true;
}
main().catch(error=>{result.failure={message:error.message,stack:error.stack};process.exitCode=1;}).finally(async()=>{
 try{if(api){if(api.exitCode===null&&api.signalCode===null)api.kill();await Promise.race([exited,sleep(5000)]);assert(api.exitCode!==null||api.signalCode!==null);assert(await closed(apiPort));result.cleanup.apiStopped=true;}}catch(e){result.cleanup.apiError=e.message;result.ok=false;process.exitCode=1;}
 try{if(fs.existsSync(path.join(data,'postmaster.pid'))){pgOwner();run('pg-stop',path.join(pgBin,'pg_ctl.exe'),['-D',data,'-m','fast','-w','-t','20','stop']);assert(!fs.existsSync(path.join(data,'postmaster.pid')));}assert(!pgPort||await closed(pgPort));result.cleanup.pgStopped=true;}catch(e){result.cleanup.pgError=e.message;result.ok=false;process.exitCode=1;}
 result.finishedAt=new Date().toISOString();save();console.log(JSON.stringify({ok:result.ok,mode,report:reportPath,tests:result.tests.length,scenarios:result.scenarios.map(x=>({name:x.name,accepted:x.accepted,rejected:x.rejected})),failure:result.failure,cleanup:result.cleanup}));
});
