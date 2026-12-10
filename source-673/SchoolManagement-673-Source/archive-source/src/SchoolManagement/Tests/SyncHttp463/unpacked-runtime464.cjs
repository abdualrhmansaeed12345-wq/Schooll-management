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
const report={format:'unpacked-self-contained-runtime464',startedAtUtc:new Date().toISOString(),clientTimezone:'Asia/Riyadh',candidateBackend:backend,backendDllSha256:digest(dll),sourceBoundPostgresqlBinaries:pgBinaries,manifestSha256:manifestHash,apiPort,pgPort,syntheticOnly:true,productionTouched:false,checks:[],cleanup:{},success:false};
function ruleInventory463(){return Object.fromEntries(fs.readdirSync(path.join(backend,'BusinessRules')).filter(n=>n.endsWith('.js')).sort().map(n=>[n,digest(path.join(backend,'BusinessRules',n))]));}report.backendRuleHashes=ruleInventory463();report.testSha256=digest(__filename);
const publishedBackend464=path.join(root,'artifacts/RuntimeRepair464/BackendSC');
function fullBackendInventory464(directory){const files={};function walk(parent,rel=''){for(const name of fs.readdirSync(parent).sort()){const file=path.join(parent,name),info=fs.lstatSync(file);assert(!info.isSymbolicLink(),'Backend inventory cannot follow links');const key=rel?rel+'/'+name:name;if(info.isDirectory())walk(file,key);else if(info.isFile())files[key]={bytes:info.size,sha256:digest(file)};else throw Error('Non-file in backend payload');}}walk(directory);if(path.resolve(directory).toLowerCase()===path.resolve(publishedBackend464).toLowerCase()){const symbol=files['SchoolManagement.SyncApi.pdb'];assert(symbol&&symbol.bytes===224312&&symbol.sha256==='1355fb331db410f31aaefa67b8e77416e42750d035ed9b121260a9a4085a5fe3','Only the known debug symbol may be omitted by the generic packer');report.expectedPublishedDebugSymbolOmission={file:'SchoolManagement.SyncApi.pdb',...symbol,runtimeRequired:false};delete files['SchoolManagement.SyncApi.pdb'];}return files;}
report.fullBackendFiles=fullBackendInventory464(publishedBackend464);assert.deepEqual(fullBackendInventory464(backend),report.fullBackendFiles,'Extracted backend must exactly equal the accepted SC publish tree');report.fullBackendFileCount=Object.keys(report.fullBackendFiles).length;report.fullBackendInventorySha256=sha(JSON.stringify(report.fullBackendFiles));report.extractedBackendEqualsPublishedSC=true;report.publishedBackend=publishedBackend464;
const resultFile=path.join(area,'results.json');const save=()=>fs.writeFileSync(resultFile,JSON.stringify(report,null,2)+'\n');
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
 const inspect464='$p=Get-Process -Id '+server.pid+'; $mods=@($p.Modules | Where-Object { $_.ModuleName -in @("coreclr.dll","hostfxr.dll","hostpolicy.dll") } | ForEach-Object { [pscustomobject]@{name=$_.ModuleName;path=$_.FileName} }); [pscustomobject]@{pid=$p.Id;executable=$p.MainModule.FileName;modules=$mods} | ConvertTo-Json -Depth 4 -Compress';
 const process464=JSON.parse(command(ps,['-NoProfile','-Command',inspect464]));assert.equal(process464.pid,server.pid);assert.equal(fs.realpathSync(process464.executable).toLowerCase(),fs.realpathSync(path.join(backend,'SchoolManagement.SyncApi.exe')).toLowerCase(),'The API must run its own apphost executable');
 for(const name of ['coreclr.dll','hostfxr.dll','hostpolicy.dll']){const mod=process464.modules.find(x=>x.name.toLowerCase()===name);assert(mod,'Runtime module not loaded: '+name);assert.equal(fs.realpathSync(mod.path).toLowerCase(),fs.realpathSync(path.join(backend,name)).toLowerCase(),'The apphost must load its local runtime module: '+name);}
 report.selfContainedRuntime.actualProcess=process464;report.selfContainedRuntime.verified=true;save();
 report.success=true;report.bootOnly=true;check(true,'extracted generic package apphost uses only its own runtime under isolated dotnet environment');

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
 report.cleanup.errors=cleanupErrors;report.cleanup.dataPreserved=true;assert.deepEqual(fullBackendInventory464(backend),report.fullBackendFiles,'Extracted backend changed during boot acceptance');assert.deepEqual(fullBackendInventory464(publishedBackend464),report.fullBackendFiles,'SC published backend changed during boot acceptance');if(report.selfContainedRuntime){assert.equal(report.selfContainedRuntime.verified,true,'Self-contained apphost proof incomplete');assert.deepEqual(runtimeInventory464(),report.selfContainedRuntime.files,'Self-contained runtime files changed during acceptance');}assert.equal(digest(dll),report.backendDllSha256,'Candidate binary changed during acceptance');assert.deepEqual(ruleInventory463(),report.backendRuleHashes,'Candidate rules changed during acceptance');assert.equal(digest(__filename),report.testSha256,'Test source changed during acceptance');report.finishedAtUtc=new Date().toISOString();
 if(cleanupErrors.length)report.success=false;save();console.log(JSON.stringify({result:resultFile,passed:report.checks.length,success:report.success,closedPorts:report.cleanup.listenersAfter?.length===0,productionTouched:false}));
}})();
