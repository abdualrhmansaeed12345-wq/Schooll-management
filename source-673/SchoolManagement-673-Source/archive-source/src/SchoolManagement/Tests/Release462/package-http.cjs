'use strict';
// Tests the server EXTRACTED FROM A GENERIC SchoolSetup package.
// It owns only new loopback PostgreSQL/API processes and synthetic schools.
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto'),assert=require('assert/strict'),vm=require('vm'),{createRequire}=require('module');
const root=path.resolve(__dirname,'../..'),extract=process.argv[2]&&fs.realpathSync(path.resolve(process.argv[2]));
if(!extract||!extract.toLowerCase().startsWith(path.join(root,'artifacts').toLowerCase()+path.sep))throw Error('Pass a verified extraction root inside this project artifacts; no installed school is accepted.');
const backend=path.join(extract,'artifacts/Build435/Runtime/Backend'),manifest=JSON.parse(fs.readFileSync(path.join(extract,'payload-manifest.json'),'utf8').replace(/^\uFEFF/,'')),sha=x=>crypto.createHash('sha256').update(x).digest('hex'),digest=f=>sha(fs.readFileSync(f));
const dll=path.join(backend,'SchoolManagement.SyncApi.dll'),dllKey='artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll';assert.equal(digest(dll),manifest[dllKey],'Packaged DLL manifest mismatch');
const pgBin=path.join(extract,'Dependencies/PostgreSQL/bin'),ps=path.join(process.env.WINDIR||'C:/Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
const pgBinaries=['postgres.exe','pg_ctl.exe','initdb.exe','createdb.exe','psql.exe'].map(name=>{const sha256=digest(path.join(pgBin,name));assert.equal(sha256,manifest['Dependencies/PostgreSQL/bin/'+name],'Packaged PostgreSQL manifest mismatch: '+name);return {file:name,sha256};});
const apiPort=51462,pgPort=55462,api='http://127.0.0.1:'+apiPort+'/api/sync',pgUser='qa462',pgDb='school_fixture462',bootstrap='SYNTHETIC-462-BOOTSTRAP-ONLY';
function command(exe,args,opts={}){const x=cp.spawnSync(exe,args,{cwd:root,encoding:'utf8',windowsHide:true,timeout:60000,...opts});if(x.error||x.status!==0)throw Error(path.basename(exe)+' failed: '+(x.error?.message||x.stderr||x.stdout));return x.stdout;}
function parseListenerSnapshot462(output){
 const rows=[];
 for(const line of output.split(/\r?\n/)){
  const fields=line.trim().split(/\s+/);if(fields.length<5||fields[0].toUpperCase()!=='TCP')continue;
  const local=/:(\d+)$/.exec(fields[1]);if(!local||![apiPort,pgPort].includes(Number(local[1])))continue;
  const foreign=/:(\d+)$/.exec(fields[2]);assert(foreign,'Unrecognized remote endpoint in native listener snapshot');
  // netstat -a (without -q) lists listening TCP endpoints with remote port zero.
  // This also works with localized LISTENING text; established connections are excluded.
  if(Number(foreign[1])!==0)continue;
  const owner=Number(fields[fields.length-1]);assert(Number.isSafeInteger(owner)&&owner>=0,'Unrecognized native listener owner');
  rows.push({LocalPort:Number(local[1]),OwningProcess:owner});
 }
 return rows;
}
function listeners(){
 const native=path.join(process.env.WINDIR||'C:/Windows','System32/netstat.exe');
 return parseListenerSnapshot462(command(native,['-a','-n','-o','-p','TCP'],{timeout:10000}));
}
assert.deepEqual(listeners(),[],'Fixture ports must be unused; no existing process is stopped.');
const runName='PackageApiFixture462-'+new Date().toISOString().replace(/[-:.TZ]/g,'')+'-'+crypto.randomBytes(3).toString('hex'),area=path.join(root,'artifacts/Release462-20261028',runName),data=path.join(area,'data');fs.mkdirSync(area,{recursive:true});
const report={format:'generic-schoolsetup-package-http462',startedAtUtc:new Date().toISOString(),clientTimezone:'Asia/Riyadh',extractedPackage:extract,backendDllSha256:digest(dll),packagedPostgresqlBinaries:pgBinaries,manifestSha256:digest(path.join(extract,'payload-manifest.json')),apiPort,pgPort,syntheticOnly:true,productionTouched:false,checks:[],cleanup:{},success:false};
const resultFile=path.join(area,'results.json');const save=()=>fs.writeFileSync(resultFile,JSON.stringify(report,null,2)+'\n');
const check=(condition,name)=>{assert(condition,name);report.checks.push(name);console.log('PASS '+name);save();};
let pgStarted=false,server=null,apiOut,apiErr;
function ownedPgPid462(){
 const rows=fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').trim().split(/\r?\n/),pid=Number(rows[0]);
 assert(Number.isSafeInteger(pid)&&pid>0,'Invalid fixture PostgreSQL PID');
 assert.equal(path.resolve(rows[1]).toLowerCase(),path.resolve(data).toLowerCase(),'PG data directory ownership changed');
 assert.equal(Number(rows[3]),pgPort,'PG port ownership changed');
 if(report.pgPid)assert.equal(pid,report.pgPid,'PG process ownership changed');
 return pid;
}
function pgControl462(action){
 const file=path.join(area,'pg_ctl-'+action+'.log'),fd=fs.openSync(file,'a');
 const args=action==='start'?['-D',data,'-l',path.join(area,'postgres.log'),'-o','-h 127.0.0.1 -p '+pgPort+' -c max_connections=20 -c shared_buffers=32MB','-w','-t','30','start']:['-D',data,'-m','fast','-w','-t','30','stop'];
 let result;try{result=cp.spawnSync(path.join(pgBin,'pg_ctl.exe'),args,{cwd:root,windowsHide:true,timeout:40000,stdio:['ignore',fd,fd]});}finally{fs.closeSync(fd);}
 // A daemon must not inherit the synchronous caller's output pipes.
 if(result.error||result.status!==0)throw Error('Packaged pg_ctl '+action+' failed: '+(result.error?.message||result.status)+'; '+fs.readFileSync(file,'utf8').slice(-3000));
}
const copy=x=>structuredClone(x),canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const raw=path.join(root,'Resources/Raw'),financeFile=path.join(raw,'finance-core.js'),financeSource=fs.readFileSync(financeFile,'utf8'),anchor='return {authorizeAccount,';
assert.equal(financeSource.split(anchor).length,2);assert.equal(digest(financeFile),digest(path.join(backend,'BusinessRules/finance-core.js')),'Test finance must equal packaged finance');
const financeModule={exports:{}};vm.runInNewContext(financeSource.replace(anchor,'return {init,authorizeAccount,'),{module:financeModule,exports:financeModule.exports,require:createRequire(financeFile),structuredClone,Date,console,Intl,setTimeout,clearTimeout},{filename:financeFile});
const F=financeModule.exports,D=require(path.join(raw,'operation-delta250.js'));
const tag=crypto.randomBytes(5).toString('hex').toUpperCase().replace(/0/g,'A').replace(/1/g,'B'),schoolA='SCH-PACKA'+tag,schoolB='SCH-PACKB'+tag;
function protectedUser(id,username,password,role){const salt=crypto.randomBytes(16).toString('hex');return {id,username,role,name:'Synthetic '+role,active:true,passwordSalt:salt,passwordHash:'PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',passwordVersion:1,passwordChangedAt:new Date().toISOString(),firstLoginCompletedAt:new Date().toISOString(),mustChangePassword:false,...(role==='admin'?{isFullAdmin:true}:{staffId:'STAFF462'})};}
function seed(school,password){const y={id:'Y462',name:'Synthetic current year',start:'2026-01-01',end:'2026-12-31',active:true,status:'open'};const database={settings:{schoolCode:school,schoolName:school,schoolPhone:'555-462',academicYearId:y.id,baseCurrency:'YER',workspaceOfficialAuthenticated:true},users:[protectedUser('admin462','sameadmin',password,'admin'),protectedUser('teacher462','sameteacher',password+'-teacher','teacher')],staff:[{id:'STAFF462',name:'Synthetic staff',active:true}],students:[],classes:[],years:[copy(y)],financialAccounts:[{id:'CASH462',name:'Synthetic cash',type:'cash',currency:'YER',active:true,openingBalance:0}],v12:{tenant:{schoolId:school,registered:false,revision:0},years:[copy(y)],notifications:[]}};F.init(database);return {action:'register_school',schoolId:school,token:crypto.randomBytes(32).toString('hex'),username:'sameadmin',password,deviceId:'SYNTHETIC-462-OWNER-'+school,installationId:'SYNTHETIC-462-OWNER-'+school,schoolName:school,database};}
const passA='Synthetic-A-462',passB='Synthetic-B-462',exportA=seed(schoolA,passA),exportB=seed(schoolB,passB);
async function post(packet,route=api,internal=false){const response=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json',...(internal?{'X-Bootstrap-Key':bootstrap}:{})},body:JSON.stringify(packet),signal:AbortSignal.timeout(30000)});return {http:response.status,...await response.json()};}
const loginPacket=(school,password,device)=>({action:'account_login',schoolId:school,username:'sameadmin',password,installationId:device,deviceId:device,managerCredential375Version:1,passwordOnlyLogin461Version:1});
const withGrant=(school,password,device,grant)=>({schoolId:school,username:'sameadmin',password,installationId:device,deviceId:device,managerCredential375:grant});
function wire(changes,baseRevision,entityType='settings',entityId=''){const payload={changes},payloadJson=JSON.stringify(canonical(payload));return {operationId:'OP-'+crypto.randomUUID(),entityType,entityId,action:entityType==='financialVouchers'?'Create':'Update',payload,payloadJson,payloadHash:sha(payloadJson),createdAt:new Date().toISOString(),baseRevision};}
const delta=(name,before,after)=>({path:['settings',name],beforeExists:true,before,afterExists:true,after});
function metric(db,id){const vouchers=(db.financialVouchers||[]).filter(x=>x.id===id),entries=(db.v12.journalEntries||[]).filter(x=>x.sourceType==='voucher'&&x.sourceId===id),lines=(db.v12.journalLines||[]).filter(x=>entries.some(j=>j.id===x.journalId));return {vouchers:vouchers.length,entries:entries.length,lines:lines.length,amount:vouchers.reduce((n,x)=>n+x.amount,0),debit:lines.reduce((n,x)=>n+Number(x.debit||0),0),credit:lines.reduce((n,x)=>n+Number(x.credit||0),0),cash:F.balance(db,'CASH462')};}
(async()=>{try{
 save();command(path.join(pgBin,'initdb.exe'),['-D',data,'-U',pgUser,'--encoding=UTF8','--locale=C','--auth=trust'],{timeout:120000});
 report.pgStartAttempted=true;save();
 try{pgControl462('start');}finally{if(fs.existsSync(path.join(data,'postmaster.pid'))){report.pgPid=ownedPgPid462();pgStarted=true;save();}}
 assert(pgStarted,'Packaged PostgreSQL did not create its owned PID file');
 const startedListeners=listeners().filter(x=>x.LocalPort===pgPort);assert(startedListeners.length>0&&startedListeners.every(x=>x.OwningProcess===report.pgPid),'Packaged PostgreSQL listener ownership mismatch');
 command(path.join(pgBin,'createdb.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,pgDb]);
 const sqlDir=path.join(backend,'Sql'),sqlFiles=fs.readdirSync(sqlDir).filter(n=>/^\d+.*\.sql$/.test(n)).sort();assert.equal(sqlFiles.length,7);report.sql=[];
 for(const name of sqlFiles){const f=path.join(sqlDir,name),key='artifacts/Build435/Runtime/Backend/Sql/'+name;assert.equal(digest(f),manifest[key]);command(path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,'-d',pgDb,'-v','ON_ERROR_STOP=1','-f',f]);report.sql.push({file:name,sha256:digest(f)});}
 const env={...process.env};for(const key of Object.keys(env))if(/^SCHOOL_/i.test(key))delete env[key];
 Object.assign(env,{ASPNETCORE_URLS:'http://127.0.0.1:'+apiPort,ASPNETCORE_ENVIRONMENT:'Development',SCHOOL_DB_CONNECTION:'Host=127.0.0.1;Port='+pgPort+';Database='+pgDb+';Username='+pgUser+';Maximum Pool Size=10',SCHOOL_BOOTSTRAP_KEY:bootstrap,NativeApi__Enabled:'true',NativeApi__AllowSchoolRegistration:'true',Supabase__Enabled:'false',SyncV2__RowStorageEnabled:'true'});
 apiOut=fs.openSync(path.join(area,'api.stdout.log'),'a');apiErr=fs.openSync(path.join(area,'api.stderr.log'),'a');server=cp.spawn(path.join(backend,'SchoolManagement.SyncApi.exe'),[],{cwd:backend,env,windowsHide:true,stdio:['ignore',apiOut,apiErr]});server.on('error',e=>{report.apiSpawnError=e.message;});assert(server.pid);report.apiPid=server.pid;save();
 let health;for(let i=0;i<30;i++){try{health=await post({action:'health'});if(health.ok)break;}catch{}await new Promise(resolve=>setTimeout(resolve,250));}
 check(health?.ok&&health.rejectedRepair461Version===1&&health.schoolRegistrationEnabled===true,'packaged API is ready with real registration and repair capabilities');
 const owners=listeners();assert(owners.some(x=>x.LocalPort===apiPort&&x.OwningProcess===server.pid),'Packaged API listener must belong to the spawned binary');assert(owners.some(x=>x.LocalPort===pgPort&&x.OwningProcess===report.pgPid),'Fixture PG listener ownership');
 check((await post({...exportA,password:'Incorrect-Synthetic-Owner462'})).code==='OWNER_LOGIN_FAILED','new school registration requires its local owner password');
 const registeredA=await post(exportA),registeredB=await post(exportB);
 check(registeredA.roundtripVerified===true,'first school registers through the normal customer registration API');
 check(registeredB.roundtripVerified===true,'second school registers independently with the same user and record IDs');
 const registerRetry=await post(exportA);check(registerRetry.alreadyRegistered===true&&registerRetry.revision===registeredA.revision,'registration retry preserves school data and original revision');
 const la=await post(loginPacket(schoolA,passA,'SYNTHETIC-462-A1')),la2=await post(loginPacket(schoolA,passA,'SYNTHETIC-462-A2')),lb=await post(loginPacket(schoolB,passB,'SYNTHETIC-462-B1'));
 check(la.ok&&la.database&&la.passwordOnlyLogin461Version===1&&la.syncAuthorized,'school A logs in and downloads with exactly school/username/password');
 check(lb.ok&&lb.database&&lb.database.settings.schoolCode===schoolB&&la.database.settings.schoolCode===schoolA,'same username in two schools returns only its own school database');
 check(la2.ok&&la2.managerCredential375!==la.managerCredential375,'a second installation receives a separate authenticated grant');
 const initialA=copy(la.database),baseA=Number(registeredA.revision),baseB=Number(registeredB.revision);assert(Number.isSafeInteger(baseA)&&baseA>=0&&Number.isSafeInteger(baseB)&&baseB>=0);
 const teacherLogin=await post({...loginPacket(schoolA,passA+'-teacher','SYNTHETIC-462-TEACHER'),username:'sameteacher'});
 check(teacherLogin.ok&&teacherLogin.user?.role==='teacher'&&teacherLogin.scoped===true&&!JSON.stringify(teacherLogin).includes(exportA.token),'registered teacher logs in without a fourth approval and receives no manager token');
 check((await post(loginPacket(schoolB,passA,'SYNTHETIC-462-WRONG'))).code==='LOGIN_FAILED','credentials from school A cannot log into school B');
 const aa=withGrant(schoolA,passA,'SYNTHETIC-462-A1',la.managerCredential375),aa2=withGrant(schoolA,passA,'SYNTHETIC-462-A2',la2.managerCredential375),bb=withGrant(schoolB,passB,'SYNTHETIC-462-B1',lb.managerCredential375);
 check((await post({...bb,action:'ping',managerCredential375:la.managerCredential375})).code==='SCHOOL_TOKEN_INVALID','school A grant cannot authorize school B even with its correct password');
 const bad=wire([delta('schoolPhone','incorrect prior value','rejected change')],baseA,'settings','schoolPhone'),good=wire([delta('schoolName',schoolA,'Synthetic school A updated')],baseA,'settings','schoolName');
 const push=await post({...aa,action:'sync_push',operations:[bad,good]});
 check(push.ok&&push.acknowledgedOperationIds?.includes(good.operationId)&&push.rejectedOperations?.some(x=>x.operationId===bad.operationId),'one rejected setting does not block the following independent valid operation');
 const states=await post({...aa,action:'sync_status',operationIds:[bad.operationId,good.operationId]});
 const rejected=states.operations.find(x=>x.operationId===bad.operationId),applied=states.operations.find(x=>x.operationId===good.operationId);
 check(rejected.phase==='Failed'&&rejected.revision===0&&rejected.payloadHash===bad.payloadHash,'rejected original retains exact hash and has no false server revision');
 check(applied.phase==='Applied'&&applied.revision>baseA&&applied.payloadHash===good.payloadHash,'accepted original receives an actual matching server receipt');
 const pulled=await post({...aa2,action:'sync_pull',after:baseA}),current=D.apply(copy(initialA),pulled.changes);
 check(pulled.ok&&current.settings.schoolName==='Synthetic school A updated'&&current.settings.schoolPhone==='555-462','second installation downloads only accepted setting effects');
 const other=await post({...bb,action:'sync_pull',after:baseB});check(other.ok&&other.revision===baseB&&other.changes.length===0,'school B revision and data are unchanged by school A writes');
 const local=copy(current),receipt=F.post(local,local.users[0],{id:'V-PACKAGE462',number:'R-PACKAGE462-100',type:'receipt',amount:100,accountId:'CASH462',method:'cash',date:'2026-10-27',currency:'YER',partyName:'Synthetic payer',description:'Generic package replay proof'});
 const fin=wire(D.diff(current,local),pulled.revision,'financialVouchers',receipt.id),posted=await post({...aa,action:'sync_push',operations:[fin]});
 check(posted.ok&&posted.rejectedOperations.length===0&&posted.acknowledgedOperationIds.includes(fin.operationId),'real Finance.post receipt passes complete packaged server validation');
 const receiptStatus=(await post({...aa,action:'sync_status',operationIds:[fin.operationId]})).operations[0];check(receiptStatus.phase==='Applied'&&receiptStatus.payloadHash===fin.payloadHash,'receipt has genuine immutable Applied evidence');
 const secondDelta=await post({...aa2,action:'sync_pull',after:pulled.revision}),synced=D.apply(current,secondDelta.changes),expected={vouchers:1,entries:1,lines:2,amount:100,debit:100,credit:100,cash:100};
 assert.deepEqual(metric(synced,receipt.id),expected);check(true,'second installation reconstructs exactly one balanced receipt and balance100');
 const retry=await post({...aa,action:'sync_push',operations:[good,fin]});check(retry.ok&&retry.rejectedOperations.length===0&&retry.acknowledgedOperationIds.includes(fin.operationId)&&retry.acknowledgedOperationIds.includes(good.operationId),'old exact outbox originals can be retried safely');
 const unchanged=await post({...aa2,action:'sync_pull',after:secondDelta.revision});check(unchanged.revision===secondDelta.revision&&unchanged.changes.length===0,'replay creates neither a new business revision nor a repeated financial effect');
 const full=await post({...aa2,action:'sync_pull',after:baseA});assert.deepEqual(metric(D.apply(copy(initialA),full.changes),receipt.id),expected);check(true,'full reconstruction after replay still has stable counts and amounts');
 const isolated=await post({...bb,action:'sync_pull',after:baseB});check(isolated.revision===baseB&&isolated.changes.length===0,'financial writes and replay remain isolated from the second school');
 report.financial={metrics:expected,appliedRevision:receiptStatus.revision,finalRevision:full.revision,operationId:fin.operationId,payloadHash:fin.payloadHash};report.success=true;
}catch(e){report.error=e.stack||e.message;console.error(e.stack||e);process.exitCode=1;}finally{
 const cleanupErrors=[];
 const capture=(label,e)=>{const message=label+': '+(e.stack||e.message||String(e));cleanupErrors.push(message);console.error(message);process.exitCode=1;};
 try{
  if(server&&server.exitCode===null&&server.signalCode===null){
   const own=listeners().filter(x=>x.LocalPort===apiPort);assert(own.every(x=>x.OwningProcess===server.pid),'API ownership changed; no termination');
   server.kill();await new Promise(resolve=>{if(server.exitCode!==null||server.signalCode!==null)return resolve();server.once('exit',resolve);setTimeout(resolve,5000);});
   report.cleanup.apiStopped=server.exitCode!==null||server.signalCode!==null;
   assert(report.cleanup.apiStopped,'Owned API did not stop');
  }else report.cleanup.apiStopped=true;
 }catch(e){capture('API cleanup',e);}
 for(const handle of [apiOut,apiErr])if(handle!==undefined){try{fs.closeSync(handle);}catch(e){capture('Log handle cleanup',e);}}
 try{
  if(fs.existsSync(path.join(data,'postmaster.pid'))){
   const pidNow=ownedPgPid462();if(!report.pgPid)report.pgPid=pidNow;
   assert(listeners().filter(x=>x.LocalPort===pgPort).every(x=>x.OwningProcess===pidNow),'PG listener ownership changed');
   pgControl462('stop');report.cleanup.postgresStopped=!fs.existsSync(path.join(data,'postmaster.pid'));
   assert(report.cleanup.postgresStopped,'Owned PostgreSQL PID file remains after stop');
  }else{
   assert.equal(listeners().filter(x=>x.LocalPort===pgPort).length,0,'PG listener exists without the owned fixture PID file');
   report.cleanup.postgresStopped=true;
  }
 }catch(e){capture('PostgreSQL cleanup',e);}
 try{report.cleanup.listenersAfter=listeners();assert.equal(report.cleanup.listenersAfter.length,0,'Fixture ports still have listeners');}catch(e){capture('Final listener check',e);}
 report.cleanup.errors=cleanupErrors;report.cleanup.dataPreserved=true;report.finishedAtUtc=new Date().toISOString();
 if(cleanupErrors.length)report.success=false;save();console.log(JSON.stringify({result:resultFile,passed:report.checks.length,success:report.success,closedPorts:report.cleanup.listenersAfter?.length===0,productionTouched:false}));
}})();
