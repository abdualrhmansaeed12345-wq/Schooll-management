'use strict';
// Tests source-bound candidate and retained previous backend on new loopback-only PostgreSQL.
// It owns only new loopback PostgreSQL/API processes and synthetic schools.
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto'),assert=require('assert/strict'),vm=require('vm'),{createRequire}=require('module');
const priorTestSha464='71d5f24698a36746cc292bf3a33e2120eb0883b4d99f81da224f7dfdd98c6bbc';const root=path.resolve(__dirname,'../..'),extract=root;
if(!process.argv[2])throw Error('Pass the source-bound candidate backend path; no installed school is accepted.');
const backend=fs.realpathSync(path.resolve(process.argv[2])),sha=x=>crypto.createHash('sha256').update(x).digest('hex'),digest=f=>sha(fs.readFileSync(f));assert(backend.toLowerCase().startsWith(path.join(root,'artifacts').toLowerCase()+path.sep),'Candidate must be an isolated artifact build'); const manifest={}; for(const name of fs.readdirSync(path.join(backend,'Sql')))if(/^\d+.*\.sql$/.test(name))manifest['artifacts/Build435/Runtime/Backend/Sql/'+name]=digest(path.join(backend,'Sql',name));for(const name of ['postgres.exe','pg_ctl.exe','initdb.exe','createdb.exe','psql.exe'])manifest['Dependencies/PostgreSQL/bin/'+name]=digest(path.join(root,'Dependencies/PostgreSQL/bin',name));manifest['artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll']=digest(path.join(backend,'SchoolManagement.SyncApi.dll'));const manifestHash=sha(JSON.stringify(manifest));
const dll=path.join(backend,'SchoolManagement.SyncApi.dll'),dllKey='artifacts/Build435/Runtime/Backend/SchoolManagement.SyncApi.dll';assert.equal(digest(dll),manifest[dllKey],'Source-bound DLL manifest mismatch');
const pgBin=path.join(extract,'Dependencies/PostgreSQL/bin'),ps=path.join(process.env.WINDIR||'C:/Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
const pgBinaries=['postgres.exe','pg_ctl.exe','initdb.exe','createdb.exe','psql.exe'].map(name=>{const sha256=digest(path.join(pgBin,name));assert.equal(sha256,manifest['Dependencies/PostgreSQL/bin/'+name],'Source-bound PostgreSQL manifest mismatch: '+name);return {file:name,sha256};});
const baselinePort=51464,apiPort=51463,pgPort=55463,api='http://127.0.0.1:'+apiPort+'/api/sync',pgUser='qa462',pgDb='school_fixture462',bootstrap='SYNTHETIC-462-BOOTSTRAP-ONLY';
function command(exe,args,opts={}){const x=cp.spawnSync(exe,args,{cwd:root,encoding:'utf8',windowsHide:true,timeout:60000,...opts});if(x.error||x.status!==0)throw Error(path.basename(exe)+' failed: '+(x.error?.message||x.stderr||x.stdout));return x.stdout;}
function parseListenerSnapshot462(output){
 const rows=[];
 for(const line of output.split(/\r?\n/)){
  const fields=line.trim().split(/\s+/);if(fields.length<5||fields[0].toUpperCase()!=='TCP')continue;
  const local=/:(\d+)$/.exec(fields[1]);if(!local||![apiPort,pgPort,baselinePort].includes(Number(local[1])))continue;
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
const runName='PackageApiFixture462-'+new Date().toISOString().replace(/[-:.TZ]/g,'')+'-'+crypto.randomBytes(3).toString('hex'),area=path.join(root,'artifacts/SyncHttp463',runName),data=path.join(area,'data');fs.mkdirSync(area,{recursive:true});
const report={format:'self-contained-settings-http464',startedAtUtc:new Date().toISOString(),clientTimezone:'Asia/Riyadh',candidateBackend:backend,backendDllSha256:digest(dll),sourceBoundPostgresqlBinaries:pgBinaries,manifestSha256:manifestHash,apiPort,pgPort,syntheticOnly:true,productionTouched:false,checks:[],cleanup:{},success:false};
function ruleInventory463(){return Object.fromEntries(fs.readdirSync(path.join(backend,'BusinessRules')).filter(n=>n.endsWith('.js')).sort().map(n=>[n,digest(path.join(backend,'BusinessRules',n))]));}report.backendRuleHashes=ruleInventory463();report.testSha256=digest(__filename);const resultFile=path.join(area,'results.json');const save=()=>fs.writeFileSync(resultFile,JSON.stringify(report,null,2)+'\n');
const check=(condition,name)=>{assert(condition,name);report.checks.push(name);console.log('PASS '+name);save();};
let pgStarted=false,server=null,baselineServer=null,baselineOut,baselineErr,apiOut,apiErr;
const runtimeNames464=['SchoolManagement.SyncApi.exe','SchoolManagement.SyncApi.dll','SchoolManagement.SyncApi.runtimeconfig.json','SchoolManagement.SyncApi.deps.json','coreclr.dll','hostfxr.dll','hostpolicy.dll','System.Private.CoreLib.dll'];
function runtimeInventory464(){return Object.fromEntries(runtimeNames464.map(name=>{const file=path.join(backend,name);assert(fs.statSync(file).isFile()&&fs.statSync(file).size>0,'Required self-contained file missing: '+name);return [name,{sha256:digest(file),bytes:fs.statSync(file).size}];}));}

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
 if(result.error||result.status!==0)throw Error('Source-bound pg_ctl '+action+' failed: '+(result.error?.message||result.status)+'; '+fs.readFileSync(file,'utf8').slice(-3000));
}
const copy=x=>structuredClone(x),canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const raw=path.join(root,'Resources/Raw'),financeFile=path.join(raw,'finance-core.js'),financeSource=fs.readFileSync(financeFile,'utf8'),anchor='return {authorizeAccount,';
assert.equal(financeSource.split(anchor).length,2);assert.equal(digest(financeFile),digest(path.join(backend,'BusinessRules/finance-core.js')),'Test finance must equal source-bound finance');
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
 assert(pgStarted,'Source-bound PostgreSQL did not create its owned PID file');
 const startedListeners=listeners().filter(x=>x.LocalPort===pgPort);assert(startedListeners.length>0&&startedListeners.every(x=>x.OwningProcess===report.pgPid),'Source-bound PostgreSQL listener ownership mismatch');
 command(path.join(pgBin,'createdb.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,pgDb]);
 const sqlDir=path.join(backend,'Sql'),sqlFiles=fs.readdirSync(sqlDir).filter(n=>/^\d+.*\.sql$/.test(n)).sort();assert.equal(sqlFiles.length,7);report.sql=[];
 for(const name of sqlFiles){const f=path.join(sqlDir,name),key='artifacts/Build435/Runtime/Backend/Sql/'+name;assert.equal(digest(f),manifest[key]);command(path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,'-d',pgDb,'-v','ON_ERROR_STOP=1','-f',f]);report.sql.push({file:name,sha256:digest(f)});}
 const env={...process.env};for(const key of Object.keys(env))if(/^SCHOOL_/i.test(key))delete env[key];
 Object.assign(env,{ASPNETCORE_URLS:'http://127.0.0.1:'+apiPort,ASPNETCORE_ENVIRONMENT:'Development',SCHOOL_DB_CONNECTION:'Host=127.0.0.1;Port='+pgPort+';Database='+pgDb+';Username='+pgUser+';Maximum Pool Size=10',SCHOOL_BOOTSTRAP_KEY:bootstrap,NativeApi__Enabled:'true',NativeApi__AllowSchoolRegistration:'true',Supabase__Enabled:'false',SyncV2__RowStorageEnabled:'true'});
 const referenceEnv464={...env}; // The retained FDD R9 is a comparison oracle, not the accepted runtime.
 const fakeDotnetRoot464=path.join(area,'no-shared-dotnet-runtime');fs.mkdirSync(fakeDotnetRoot464,{recursive:true});
 for(const name of Object.keys(env))if(/^DOTNET_/i.test(name)||name.toUpperCase()==='PATH')delete env[name];
 const windir464=process.env.WINDIR||'C:/Windows';Object.assign(env,{DOTNET_ROOT:fakeDotnetRoot464,DOTNET_ROOT_X64:fakeDotnetRoot464,DOTNET_ROOT_X86:fakeDotnetRoot464,'DOTNET_ROOT(x86)':fakeDotnetRoot464,DOTNET_MULTILEVEL_LOOKUP:'0',DOTNET_ROLL_FORWARD:'Disable',PATH:[path.join(windir464,'System32'),windir464,path.join(windir464,'System32/Wbem')].join(path.delimiter)});
 assert(!env.PATH.toLowerCase().includes('dotnet'));assert.equal(fs.readdirSync(fakeDotnetRoot464).length,0);
 const runtimeConfig464=JSON.parse(fs.readFileSync(path.join(backend,'SchoolManagement.SyncApi.runtimeconfig.json'),'utf8')).runtimeOptions;
 assert(Array.isArray(runtimeConfig464.includedFrameworks)&&runtimeConfig464.includedFrameworks.some(x=>x.name==='Microsoft.NETCore.App')&&runtimeConfig464.includedFrameworks.some(x=>x.name==='Microsoft.AspNetCore.App'),'Self-contained runtimeconfig must include the Core and ASP.NET runtimes');assert(!runtimeConfig464.framework&&!(runtimeConfig464.frameworks?.length),'Shared-framework runtimeconfig is not accepted');
 report.acceptedR3TestSha256=priorTestSha464;report.selfContainedRuntime={verified:false,expectedExecutable:path.join(backend,'SchoolManagement.SyncApi.exe'),runtimeConfig:runtimeConfig464,files:runtimeInventory464(),isolatedEnvironment:{DOTNET_ROOT:env.DOTNET_ROOT,DOTNET_ROOT_X64:env.DOTNET_ROOT_X64,DOTNET_MULTILEVEL_LOOKUP:env.DOTNET_MULTILEVEL_LOOKUP,DOTNET_ROLL_FORWARD:env.DOTNET_ROLL_FORWARD,PATH:env.PATH},referenceBaselineUsesSharedRuntime:true};save();
 apiOut=fs.openSync(path.join(area,'api.stdout.log'),'a');apiErr=fs.openSync(path.join(area,'api.stderr.log'),'a');server=cp.spawn(path.join(backend,'SchoolManagement.SyncApi.exe'),[],{cwd:backend,env,windowsHide:true,stdio:['ignore',apiOut,apiErr]});server.on('error',e=>{report.apiSpawnError=e.message;});assert(server.pid);report.apiPid=server.pid;save();
 let health;for(let i=0;i<30;i++){try{health=await post({action:'health'});if(health.ok)break;}catch{}await new Promise(resolve=>setTimeout(resolve,250));}
 check(health?.ok&&health.rejectedRepair461Version===1&&health.schoolRegistrationEnabled===true,'source-bound API is ready with real registration and repair capabilities');
 const owners=listeners();assert(owners.some(x=>x.LocalPort===apiPort&&x.OwningProcess===server.pid),'Source-bound API listener must belong to the spawned binary');assert(owners.some(x=>x.LocalPort===pgPort&&x.OwningProcess===report.pgPid),'Fixture PG listener ownership');
 check((await post({...exportA,password:'Incorrect-Synthetic-Owner462'})).code==='OWNER_LOGIN_FAILED','new school registration requires its local owner password');
 const registeredA=await post(exportA),registeredB=await post(exportB);
 check(registeredA.roundtripVerified===true,'first school registers through the normal customer registration API');
 check(registeredB.roundtripVerified===true,'second school registers independently with the same user and record IDs');
 const registerRetry=await post(exportA);check(registerRetry.alreadyRegistered===true&&registerRetry.revision===registeredA.revision,'registration retry preserves school data and original revision');
 const la=await post(loginPacket(schoolA,passA,'SYNTHETIC-462-A1')),la2=await post(loginPacket(schoolA,passA,'SYNTHETIC-462-A2')),lb=await post(loginPacket(schoolB,passB,'SYNTHETIC-462-B1'));
 check(la.ok&&la.database&&la.passwordOnlyLogin461Version===1&&la.syncAuthorized,'school A logs in and downloads with exactly school/username/password');
 check(lb.ok&&lb.database&&lb.database.settings.schoolCode===schoolB&&la.database.settings.schoolCode===schoolA,'same username in two schools returns only its own school database');
 check(la2.ok&&la2.managerCredential375!==la.managerCredential375,'a second installation receives a separate authenticated grant');
 const inspect464='$p=Get-Process -Id '+server.pid+'; $mods=@($p.Modules | Where-Object { $_.ModuleName -in @("coreclr.dll","hostfxr.dll","hostpolicy.dll") } | ForEach-Object { [pscustomobject]@{name=$_.ModuleName;path=$_.FileName} }); [pscustomobject]@{pid=$p.Id;executable=$p.MainModule.FileName;modules=$mods} | ConvertTo-Json -Depth 4 -Compress';
 const process464=JSON.parse(command(ps,['-NoProfile','-Command',inspect464]));assert.equal(process464.pid,server.pid);assert.equal(fs.realpathSync(process464.executable).toLowerCase(),fs.realpathSync(path.join(backend,'SchoolManagement.SyncApi.exe')).toLowerCase(),'The API must run its own apphost executable');
 for(const name of ['coreclr.dll','hostfxr.dll','hostpolicy.dll']){const mod=process464.modules.find(x=>x.name.toLowerCase()===name);assert(mod,'Runtime module not loaded: '+name);assert.equal(fs.realpathSync(mod.path).toLowerCase(),fs.realpathSync(path.join(backend,name)).toLowerCase(),'The apphost must load its local runtime module: '+name);}
 report.selfContainedRuntime.actualProcess=process464;report.selfContainedRuntime.verified=true;save();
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
 check(posted.ok&&posted.rejectedOperations.length===0&&posted.acknowledgedOperationIds.includes(fin.operationId),'real Finance.post receipt passes complete source-bound server validation');
 const receiptStatus=(await post({...aa,action:'sync_status',operationIds:[fin.operationId]})).operations[0];check(receiptStatus.phase==='Applied'&&receiptStatus.payloadHash===fin.payloadHash,'receipt has genuine immutable Applied evidence');
 const secondDelta=await post({...aa2,action:'sync_pull',after:pulled.revision}),synced=D.apply(current,secondDelta.changes),expected={vouchers:1,entries:1,lines:2,amount:100,debit:100,credit:100,cash:100};
 assert.deepEqual(metric(synced,receipt.id),expected);check(true,'second installation reconstructs exactly one balanced receipt and balance100');
 const retry=await post({...aa,action:'sync_push',operations:[good,fin]});check(retry.ok&&retry.rejectedOperations.length===0&&retry.acknowledgedOperationIds.includes(fin.operationId)&&retry.acknowledgedOperationIds.includes(good.operationId),'old exact outbox originals can be retried safely');
 const unchanged=await post({...aa2,action:'sync_pull',after:secondDelta.revision});check(unchanged.revision===secondDelta.revision&&unchanged.changes.length===0,'replay creates neither a new business revision nor a repeated financial effect');
 const full=await post({...aa2,action:'sync_pull',after:baseA});assert.deepEqual(metric(D.apply(copy(initialA),full.changes),receipt.id),expected);check(true,'full reconstruction after replay still has stable counts and amounts');
 const isolated=await post({...bb,action:'sync_pull',after:baseB});check(isolated.revision===baseB&&isolated.changes.length===0,'financial writes and replay remain isolated from the second school');
 report.financial={metrics:expected,appliedRevision:receiptStatus.revision,finalRevision:full.revision,operationId:fin.operationId,payloadHash:fin.payloadHash};
 // Missing collection initialization keeps the original whole-array shape.
 const schoolMissing='SCH-MISS'+tag,passMissing='Synthetic-missing-463',registrationMissingPacket=seed(schoolMissing,passMissing),registrationMissing=await post(registrationMissingPacket);
 check(registrationMissing.roundtripVerified===true,'missing-stage legacy school registers normally');
 const missingLogin=await post(loginPacket(schoolMissing,passMissing,'SYNTHETIC-463-MISSING-A')),missingLogin2=await post(loginPacket(schoolMissing,passMissing,'SYNTHETIC-463-MISSING-B'));
 check(missingLogin.ok&&missingLogin2.ok,'missing-stage two installations authenticate');
 const missingBefore=copy(missingLogin.database),missingAfter=copy(missingBefore);require(path.join(raw,'academic-structure292-core.js')).init(missingAfter);missingAfter.settings.classCapacity=70;missingAfter.settings.allowWithoutBirthCertificate=true;
 const missingOperation=wire(D.diff(missingBefore,missingAfter),registrationMissing.revision,'settings','classCapacity');check(missingOperation.payload.changes.some(c=>c.path[0]==='academicStages292'&&Array.isArray(c.after)),'missing-stage operation preserves original whole-array bootstrap payload');
 const missingAuth=withGrant(schoolMissing,passMissing,'SYNTHETIC-463-MISSING-A',missingLogin.managerCredential375),missingAuth2=withGrant(schoolMissing,passMissing,'SYNTHETIC-463-MISSING-B',missingLogin2.managerCredential375),missingPush=await post({...missingAuth,action:'sync_push',operations:[missingOperation]});report.wholeArrayBootstrapResponse=copy(missingPush);save();
 check(missingPush.ok&&missingPush.acknowledgedOperationIds?.includes(missingOperation.operationId)&&missingPush.rejectedOperations.length===0,'whole-array bootstrap passes complete HTTP scope and guard without historical-selector500');
 const missingStatus=(await post({...missingAuth,action:'sync_status',operationIds:[missingOperation.operationId]})).operations[0];check(missingStatus.phase==='Applied'&&missingStatus.revision>registrationMissing.revision&&missingStatus.payloadHash===missingOperation.payloadHash,'whole-array bootstrap has matching durable Applied receipt');
 const missingPull=await post({...missingAuth2,action:'sync_pull',after:registrationMissing.revision}),missingSecond=D.apply(copy(missingBefore),missingPull.changes);assert.deepEqual(canonical(missingSecond.settings),canonical(missingAfter.settings));assert.deepEqual(canonical(missingSecond.academicStages292),canonical(missingAfter.academicStages292));check(true,'whole-array bootstrap downloads complete settings and stages to second installation');
 // An existing empty collection produces record selectors and the original domain rejection.

 const schoolC='SCH-SETC'+tag,passC='Synthetic-C-463',exportC=seed(schoolC,passC);
 for(const name of ['classes','subjects','classSubjects','terms','termStates','gradeLevels292','academicStages292'])if(!Array.isArray(exportC.database[name]))exportC.database[name]=[];
 exportC.database.settings.studyTypes250=[];for(const name of ['academicStructureAudit292','operationLedger'])if(!Array.isArray(exportC.database.v12[name]))exportC.database.v12[name]=[];
 const registeredC=await post(exportC);
 check(registeredC.roundtripVerified===true,'legacy settings school registers through the customer API');
 const lc=await post(loginPacket(schoolC,passC,'SYNTHETIC-463-C1')),lc2=await post(loginPacket(schoolC,passC,'SYNTHETIC-463-C2'));
 check(lc.ok&&lc2.ok,'two installations of legacy settings school authenticate independently');
 const cc=withGrant(schoolC,passC,'SYNTHETIC-463-C1',lc.managerCredential375),cc2=withGrant(schoolC,passC,'SYNTHETIC-463-C2',lc2.managerCredential375),initialC=copy(lc.database),after70=copy(initialC);
 const academicFile=path.join(raw,'academic-structure292-core.js');assert.equal(digest(academicFile),digest(path.join(backend,'BusinessRules/academic-structure292-core.js')),'Client academic initializer equals backend rules');
 const academic=require(academicFile);academic.init(after70);after70.settings.classCapacity=70;after70.settings.allowWithoutBirthCertificate=true;
 const settings70=wire(D.diff(initialC,after70),registeredC.revision,'settings','classCapacity');
 check(settings70.payload.changes.some(c=>c.path[0]==='academicStages292'&&c.afterExists===true),'real client initializer adds academic stages to settings operation');
 const baselineProof=JSON.parse(fs.readFileSync(path.join(root,'artifacts/SyncMediaStore454-20261029/Combined/BACKEND_BUILD454_R9.json'),'utf8'));
 const baselineBackend=fs.realpathSync(baselineProof.output);assert.equal(digest(path.join(baselineBackend,'SchoolManagement.SyncApi.dll')),baselineProof.dllSha256);report.baselineDllSha256=baselineProof.dllSha256;
 assert(!listeners().some(x=>x.LocalPort===baselinePort),'Baseline port must remain unused');
 baselineOut=fs.openSync(path.join(area,'baseline.stdout.log'),'a');baselineErr=fs.openSync(path.join(area,'baseline.stderr.log'),'a');baselineServer=cp.spawn(path.join(baselineBackend,'SchoolManagement.SyncApi.exe'),[],{cwd:baselineBackend,env:{...referenceEnv464,ASPNETCORE_URLS:'http://127.0.0.1:'+baselinePort},windowsHide:true,stdio:['ignore',baselineOut,baselineErr]});assert(baselineServer.pid);report.baselinePid=baselineServer.pid;
 const oldApi='http://127.0.0.1:'+baselinePort+'/api/sync';let oldHealth;for(let i=0;i<40;i++){try{oldHealth=await post({action:'health'},oldApi);if(oldHealth.ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}check(oldHealth?.ok,'retained previous backend starts only on its owned loopback fixture');
 check(listeners().some(x=>x.LocalPort===baselinePort&&x.OwningProcess===baselineServer.pid),'baseline API listener belongs to the owned process');
 const oldPush=await post({...cc,action:'sync_push',operations:[settings70]},oldApi);report.oldRejectionResponse=copy(oldPush);save();
 check(oldPush.rejectedOperations?.some(x=>x.operationId===settings70.operationId&&x.errorCode==='DOMAIN_GUARD_NOT_PORTED'),'old server genuinely rejects unchanged initializer/settings operation');
 const oldReceipt=(await post({...cc,action:'sync_status',operationIds:[settings70.operationId]})).operations[0];
 check(oldReceipt.phase==='Failed'&&oldReceipt.revision===0&&oldReceipt.payloadHash===settings70.payloadHash,'old rejection has durable Failed receipt and immutable hash without false revision');check(oldReceipt.academicStageInitialization463Version===1&&oldReceipt.guardRetryVersion346===1&&oldReceipt.retryable===true,'old academic rejection exposes only the checked one-shot client recovery hint');
 assert(listeners().filter(x=>x.LocalPort===baselinePort).every(x=>x.OwningProcess===baselineServer.pid));baselineServer.kill();await new Promise(r=>{if(baselineServer.exitCode!==null||baselineServer.signalCode!==null)return r();baselineServer.once('exit',r);setTimeout(r,5000);});assert(baselineServer.exitCode!==null||baselineServer.signalCode!==null);check(!listeners().some(x=>x.LocalPort===baselinePort),'old fixture backend is stopped before retry');
 const repaired70=await post({...cc,action:'sync_push',operations:[settings70]});report.retry70Response=copy(repaired70);save();
 check(repaired70.ok&&repaired70.acknowledgedOperationIds?.includes(settings70.operationId)&&repaired70.rejectedOperations.length===0,'updated server accepts original old-rejected settings/stage bootstrap at capacity70');
 const receipt70=(await post({...cc,action:'sync_status',operationIds:[settings70.operationId]})).operations[0];
 check(receipt70.phase==='Applied'&&receipt70.revision>registeredC.revision&&receipt70.payloadHash===settings70.payloadHash,'repair preserves original operation ID/hash and receives real Applied revision');
 const pull70=await post({...cc2,action:'sync_pull',after:registeredC.revision}),current70=D.apply(copy(initialC),pull70.changes);
 assert.deepEqual(canonical(current70.settings),canonical(after70.settings));assert.deepEqual(canonical(current70.academicStages292),canonical(after70.academicStages292));
 check(current70.settings.classCapacity===70&&current70.settings.allowWithoutBirthCertificate===true,'second installation receives every complete setting and stage field at capacity70');
 const next100=copy(current70);next100.settings.classCapacity=100;const settings100=wire(D.diff(current70,next100),pull70.revision,'settings','classCapacity'),push100=await post({...cc,action:'sync_push',operations:[settings100]});
 check(push100.ok&&push100.acknowledgedOperationIds?.includes(settings100.operationId)&&push100.rejectedOperations.length===0,'capacity100 update succeeds after first bootstrap');
 const receipt100=(await post({...cc,action:'sync_status',operationIds:[settings100.operationId]})).operations[0],pull100=await post({...cc2,action:'sync_pull',after:pull70.revision}),current100=D.apply(copy(current70),pull100.changes);
 assert.deepEqual(canonical(current100.settings),canonical(next100.settings));check(receipt100.phase==='Applied'&&receipt100.payloadHash===settings100.payloadHash&&current100.settings.classCapacity===100,'second setting has durable ACK and complete settings match on second installation');
 const replay=await post({...cc,action:'sync_push',operations:[settings70,settings100]}),afterReplay=await post({...cc2,action:'sync_pull',after:pull100.revision});
 check(replay.ok&&replay.rejectedOperations.length===0&&replay.acknowledgedOperationIds.includes(settings70.operationId)&&replay.acknowledgedOperationIds.includes(settings100.operationId),'both settings originals acknowledge safely on retry');
 check(afterReplay.revision===pull100.revision&&afterReplay.changes.length===0,'settings retry creates no duplicate stage or extra revision');
 const tampered=copy(current100);tampered.academicStages292[0].name='Unauthorized stage edit';const tamperOp=wire(D.diff(current100,tampered),pull100.revision,'settings','classCapacity'),tamper=await post({...cc,action:'sync_push',operations:[tamperOp]});
 check(tamper.rejectedOperations?.some(x=>x.operationId===tamperOp.operationId)&&!tamper.acknowledgedOperationIds.includes(tamperOp.operationId),'bootstrap guard rejects an arbitrary edit to an existing stage');
 const teacherSettings=wire([{path:['settings','classCapacity'],beforeExists:true,before:100,afterExists:true,after:101}],pull100.revision,'settings','classCapacity'),teacherPush=await post({schoolId:schoolC,username:'sameteacher',password:passC+'-teacher',installationId:'SYNTHETIC-463-TEACHER',deviceId:'SYNTHETIC-463-TEACHER',action:'sync_push',operations:[teacherSettings]});
 check(teacherPush.ok===false||teacherPush.rejectedOperations?.some(x=>x.operationId===teacherSettings.operationId),'teacher cannot write school settings through the bootstrap guard');
 const preserved=await post({...cc2,action:'sync_pull',after:pull100.revision});check(preserved.revision===pull100.revision&&preserved.changes.length===0,'negative structural and permission checks preserve current school data');


 report.historicalNegativeChecks=[];
 for(const [name,changes]of [
  ['malformed-historical-array',[{path:['v12','operationLedger'],beforeExists:true,before:[],afterExists:true,after:[{id:'BAD-HISTORICAL463',kind:'historicalResults452'}]}]],
  ['reserved-historical-id',[{path:['v12','operationLedger',{id:'HIST452-INVALID463'}],beforeExists:false,afterExists:true,after:[]}]]
 ]){
  const operation=wire(changes,pull100.revision,'settings',name),response=await post({...cc,action:'sync_push',operations:[operation]});report.historicalNegativeChecks.push({name,response});save();
  check(response.http!==500&&response.rejectedOperations?.some(x=>x.operationId===operation.operationId)&&!response.acknowledgedOperationIds?.includes(operation.operationId),name+' is rejected without an unhandled array-selector500');
  const status=(await post({...cc,action:'sync_status',operationIds:[operation.operationId]})).operations[0];check(status.phase==='Failed'&&status.revision===0&&status.payloadHash===operation.payloadHash,name+' retains failed original hash without application');
 }
 const afterHistoricalNegatives=await post({...cc2,action:'sync_pull',after:pull100.revision});check(afterHistoricalNegatives.revision===pull100.revision&&afterHistoricalNegatives.changes.length===0,'malformed and reserved historical inputs leave no persisted business changes');
 // Real UI/core fixtures pass through registration, C# scope, Jint and SQL receipts.
 const fixtureFile=path.join(root,'Tests/SyncAudit463/inventory-fixtures463.json'),inventoryFixtures=JSON.parse(fs.readFileSync(fixtureFile,'utf8'));
 report.inventoryFixtureSha256=digest(fixtureFile);report.inventoryChecks=[];
 for(const [index,fixtureName]of ['policy_create','category_create','unit_create'].entries()){
  const f=inventoryFixtures[fixtureName];assert(f&&f.before&&f.after&&Array.isArray(f.changes));
  const school='SCH-IN'+'ABC'[index]+tag,pass='Synthetic-inventory-463-'+index,packet=seed(school,pass),database=copy(f.before),actor=f.actor;
  database.settings={...database.settings,schoolCode:school,schoolName:school,workspaceOfficialAuthenticated:true};
  database.v12={...database.v12,tenant:{...database.v12?.tenant,schoolId:school,registered:false,revision:0}};
  // This is a NEW synthetic school, not a migration of the fixture's posted invoices.
  // Keep the inventory definitions, policy, actor IDs and exact source changes.
  const excluded=['invoices','financialVouchers','payments','expenses','salaryTransactions','bookPurchases','purchaseReturns','studentInvoiceReturns','openingBalances','journalEntries','journalLines','studentCreditApplications326','studentCreditAdjustments326','inventory','bookIssues','yearClosings','yearReopenings','inventoryCarryForwards'];
  const sourceFixtureSha256=sha(JSON.stringify(canonical(f)));for(const name of excluded){if(Array.isArray(database[name]))database[name]=[];if(Array.isArray(database.v12[name]))database.v12[name]=[];}
  for(const account of database.financialAccounts||[])account.openingBalance=0;
  if(database.v12.ledger250)for(const name of ['periods','partners','contributions','distributions','adminSupplies','analytics'])if(Array.isArray(database.v12.ledger250[name]))database.v12.ledger250[name]=[];
  report.inventorySeedAdoptions=report.inventorySeedAdoptions||[];report.inventorySeedAdoptions.push({fixture:fixtureName,sourceFixtureSha256,sourceChangesSha256:sha(JSON.stringify(canonical(f.changes))),newSchoolOnly:true,excludedFinancialDomains:excluded,sourceFixtureUnchanged:true});
  database.users=(database.users||[]).map((u,i)=>{const value={...u,...protectedUser(String(u.id),String(u.username||'fixtureuser'+i),pass+'-user'+i,String(u.role||'teacher')),name:u.name||'Synthetic fixture user',...((u.isFullAdmin===true)?{isFullAdmin:true}:{})};delete value.password;delete value.temporaryPassword;return value;});
  const user=database.users.find(u=>String(u.id)===String(actor.id));assert(user,'fixture actor must exist');Object.assign(user,protectedUser(String(actor.id),String(actor.username||user.username),pass,String(actor.role||user.role)),{name:actor.name||user.name,...(actor.isFullAdmin===true?{isFullAdmin:true}:{})});
  Object.assign(packet,{database,username:user.username,password:pass,schoolName:school});
  const registration=await post(packet);report.inventoryChecks.push({fixture:fixtureName,registration});save();check(registration.roundtripVerified===true,fixtureName+' fixture school registers normally');
  const device='SYNTHETIC-463-IN-'+index+'-A',device2='SYNTHETIC-463-IN-'+index+'-B',login=await post({...loginPacket(school,pass,device),username:user.username}),login2=await post({...loginPacket(school,pass,device2),username:user.username});
  check(login.ok&&login2.ok,fixtureName+' two installations authenticate');
  const auth={...withGrant(school,pass,device,login.managerCredential375),username:user.username},auth2={...withGrant(school,pass,device2,login2.managerCredential375),username:user.username},before=copy(login.database),revision=Number(registration.revision);
  // This after-image is reconstructed from the exact wire changes, never raw UI after.
  const wireAfter=D.apply(copy(before),copy(f.changes)),fixtureModule=require(path.join(root,'Tests/SyncAudit463/inventory-fixtures463.cjs'));
  fixtureModule.ctx.SchoolNativeApi337.validate({before:copy(before),after:copy(wireAfter),actor:copy(before.users.find(u=>String(u.id)===String(actor.id))),changes:copy(f.changes),compactValidation350:true,operationId:'OP-WIRE-SHAPE463-'+fixtureName});
  check(true,fixtureName+' exact D.apply wire image passes the unchanged full JavaScript registry');
  if(fixtureName==='policy_create'){
   const timeBefore=before.settings.inventoryManagement292,hasTime=Object.hasOwn(timeBefore,'updatedAt'),injectedChanges=copy(f.changes);injectedChanges.push({path:['settings','inventoryManagement292','updatedAt'],beforeExists:hasTime,...(hasTime?{before:timeBefore.updatedAt}:{}),afterExists:true,after:'2099-01-01T00:00:00.000Z'});
   const injected=wire(injectedChanges,revision,'settings','inventoryManagement292'),injectedResponse=await post({...auth,action:'sync_push',operations:[injected]});report.inventoryChecks.push({fixture:'injected_volatile_timestamp',response:injectedResponse});save();check(injectedResponse.rejectedOperations?.some(x=>x.operationId===injected.operationId)&&!injectedResponse.acknowledgedOperationIds?.includes(injected.operationId),'explicit injected policy timestamp is rejected while omitted wire timestamp is supported');
   const injectedStatus=(await post({...auth,action:'sync_status',operationIds:[injected.operationId]})).operations[0];check(injectedStatus.phase==='Failed'&&injectedStatus.revision===0&&injectedStatus.payloadHash===injected.payloadHash,'timestamp injection cannot gain an Applied receipt');
   for(const negativeName of ['tampered_policy','smuggled_movement']){
    const badFixture=inventoryFixtures[negativeName],negative=wire(copy(badFixture.changes),revision,'settings','inventoryManagement292'),answer=await post({...auth,action:'sync_push',operations:[negative]});
    report.inventoryChecks.push({fixture:negativeName,response:answer});save();
    check(answer.rejectedOperations?.some(x=>x.operationId===negative.operationId)&&!answer.acknowledgedOperationIds?.includes(negative.operationId),negativeName+' is rejected by full HTTP/native validation');
    const status=(await post({...auth,action:'sync_status',operationIds:[negative.operationId]})).operations[0];check(status.phase==='Failed'&&status.revision===0&&status.payloadHash===negative.payloadHash,negativeName+' retains genuine Failed receipt without applied revision');
   }
   const unchanged=await post({...auth2,action:'sync_pull',after:revision});check(unchanged.revision===revision&&unchanged.changes.length===0,'rejected inventory tampering and cross-module movement leave no persisted effect');
  }
  const operation=wire(copy(f.changes),revision,fixtureName==='policy_create'?'settings':fixtureName==='unit_create'?'inventoryUnits292':'inventoryCategories292',fixtureName==='policy_create'?'inventoryManagement292':fixtureName==='unit_create'?'UNIT463':'CAT463');
  if(fixtureName==='policy_create'){
   assert(!listeners().some(x=>x.LocalPort===baselinePort));baselineServer=cp.spawn(path.join(baselineBackend,'SchoolManagement.SyncApi.exe'),[],{cwd:baselineBackend,env:{...referenceEnv464,ASPNETCORE_URLS:'http://127.0.0.1:'+baselinePort},windowsHide:true,stdio:['ignore',baselineOut,baselineErr]});assert(baselineServer.pid);report.baselineInventoryPid=baselineServer.pid;
   let ready;for(let i=0;i<40;i++){try{ready=await post({action:'health'},oldApi);if(ready.ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}assert(ready?.ok);assert(listeners().some(x=>x.LocalPort===baselinePort&&x.OwningProcess===baselineServer.pid));
   const oldPolicy=await post({...auth,action:'sync_push',operations:[operation]},oldApi);report.oldPolicyResponse=copy(oldPolicy);save();check(oldPolicy.rejectedOperations?.some(x=>x.operationId===operation.operationId&&x.errorCode==='DOMAIN_GUARD_NOT_PORTED'),'retained old server rejects policy original with actual domain guard error');
   const failed=(await post({...auth,action:'sync_status',operationIds:[operation.operationId]})).operations[0];check(failed.phase==='Failed'&&failed.revision===0&&failed.payloadHash===operation.payloadHash,'old policy rejection is durably Failed with exact original ID/hash');check(failed.inventorySettings463Version===1&&failed.guardRetryVersion346===1&&failed.retryable===true,'old policy rejection exposes only checked inventory client recovery hint');
   assert(listeners().filter(x=>x.LocalPort===baselinePort).every(x=>x.OwningProcess===baselineServer.pid));baselineServer.kill();await new Promise(r=>{if(baselineServer.exitCode!==null||baselineServer.signalCode!==null)return r();baselineServer.once('exit',r);setTimeout(r,5000);});assert(baselineServer.exitCode!==null||baselineServer.signalCode!==null);assert(!listeners().some(x=>x.LocalPort===baselinePort));
  }
  const answer=await post({...auth,action:'sync_push',operations:[operation]});
  report.inventoryChecks.push({fixture:fixtureName,response:answer});save();
  check(answer.ok&&answer.acknowledgedOperationIds?.includes(operation.operationId)&&answer.rejectedOperations.length===0,fixtureName+' receives genuine HTTP ACK');
  const status=(await post({...auth,action:'sync_status',operationIds:[operation.operationId]})).operations[0];check(status.phase==='Applied'&&status.revision>revision&&status.payloadHash===operation.payloadHash,fixtureName+' Applied receipt preserves exact original hash');
  const pull=await post({...auth2,action:'sync_pull',after:revision}),second=D.apply(copy(before),pull.changes),expected=D.apply(copy(before),copy(f.changes));
  const roots=[...new Set(f.changes.map(c=>c.path[0]))];for(const name of roots)assert.deepEqual(canonical(second[name]),canonical(expected[name]),fixtureName+' complete root '+name);
  check(true,fixtureName+' second installation receives every touched setting/definition/audit field');
  const replay=await post({...auth,action:'sync_push',operations:[operation]}),noChange=await post({...auth2,action:'sync_pull',after:pull.revision});
  check(replay.ok&&replay.acknowledgedOperationIds?.includes(operation.operationId)&&replay.rejectedOperations.length===0&&noChange.revision===pull.revision&&noChange.changes.length===0,fixtureName+' retry has no duplicate ledger, reference or revision');
 }
 assert.equal(digest(fixtureFile),report.inventoryFixtureSha256,'Inventory fixture changed during acceptance');
 report.settings={oldRejectionCode:oldReceipt.errorCode||oldReceipt.code,operation70:settings70.operationId,hash70:settings70.payloadHash,revision70:receipt70.revision,operation100:settings100.operationId,hash100:settings100.payloadHash,revision100:receipt100.revision,settingsSha256:sha(JSON.stringify(canonical(current100.settings))),stageCount:current100.academicStages292.length,fullSettingsCompared:true};report.success=true;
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
 try{if(baselineServer&&baselineServer.exitCode===null&&baselineServer.signalCode===null){assert(listeners().filter(x=>x.LocalPort===baselinePort).every(x=>x.OwningProcess===baselineServer.pid));baselineServer.kill();await new Promise(r=>{baselineServer.once('exit',r);setTimeout(r,5000);});assert(baselineServer.exitCode!==null||baselineServer.signalCode!==null);}report.cleanup.baselineStopped=true;}catch(e){capture('Baseline cleanup',e);} for(const handle of [apiOut,apiErr,baselineOut,baselineErr])if(handle!==undefined){try{fs.closeSync(handle);}catch(e){capture('Log handle cleanup',e);}}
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
 report.cleanup.errors=cleanupErrors;report.cleanup.dataPreserved=true;if(report.selfContainedRuntime){assert.equal(report.selfContainedRuntime.verified,true,'Self-contained apphost proof incomplete');assert.deepEqual(runtimeInventory464(),report.selfContainedRuntime.files,'Self-contained runtime files changed during acceptance');}assert.equal(digest(dll),report.backendDllSha256,'Candidate binary changed during acceptance');assert.deepEqual(ruleInventory463(),report.backendRuleHashes,'Candidate rules changed during acceptance');assert.equal(digest(__filename),report.testSha256,'Test source changed during acceptance');report.finishedAtUtc=new Date().toISOString();
 if(cleanupErrors.length)report.success=false;save();console.log(JSON.stringify({result:resultFile,passed:report.checks.length,success:report.success,closedPorts:report.cleanup.listenersAfter?.length===0,productionTouched:false}));
}})();
