'use strict';
// Real HTTP/PostgreSQL, synthetic schools only. The two lock gates below alter
// no schema: they hold ordinary SHARE table locks in this fresh QA database.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'artifacts/Upgrade479');
assert.equal(path.basename(root),'SchoolManagement_475_Full_Source_20261102');
const mode=process.argv[2],attempt=process.argv[3]||'R1';assert(['before','after'].includes(mode));assert(/^R[1-9][0-9]*$/.test(attempt));
const qa=path.join(area,'ServerConcurrency-'+mode+'-'+attempt),data=path.join(qa,'data'),resultFile=path.join(qa,'SERVER_CONCURRENCY479.json');
assert(!fs.existsSync(qa),'Preserve prior attempt');
const backend=path.resolve(process.argv[4]||path.join(root,mode==='before'?'artifacts/Upgrade478/BackendFinal':'artifacts/Upgrade479/BackendFinal'));
assert(path.relative(path.join(root,'artifacts'),backend)&&!path.relative(path.join(root,'artifacts'),backend).startsWith('..'));
const pg=path.join(root,'Dependencies/PostgreSQL/bin'),pgPort=55479,apiPort=51479,api='http://127.0.0.1:'+apiPort+'/api/sync';
const dbName='school_qa479_'+mode+'_'+attempt.toLowerCase(),pgUser='qa479';
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),hash=p=>sha(fs.readFileSync(p)),copy=structuredClone;
const D=require(path.join(root,'Resources/Raw/operation-delta250.js'));
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const sourceFiles=['ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.Ack.cs','ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.cs','ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.Cohort.cs','SchoolSqliteSyncOutbox.cs','Resources/Raw/operation-delta250.js'];
const report={ok:false,mode,version:479,syntheticOnly:true,productionTouched:false,schemaChanged:false,harnessSha256:hash(__filename),backend,backendSha256:hash(path.join(backend,'SchoolManagement.SyncApi.dll')),sourceHashes:sourceFiles.map(file=>({file,sha256:hash(path.join(root,file))})),checks:[],timings:[],cleanup:{},startedUtc:new Date().toISOString()};
const bootstrap='SYNTHETIC479-'+crypto.randomUUID(),password='Synthetic-only479-'+crypto.randomUUID();
let server,pgPid,ownedPg=false,logFd,errFd;const gates=[];
function save(){fs.writeFileSync(resultFile,JSON.stringify(report,null,2));}
function check(value,name,evidence){report.checks.push({name,ok:!!value,evidence});save();console.log((value?'PASS ':'FAIL ')+name);assert(value,name);}
function command(exe,args,options={}){let fd;const config={cwd:root,windowsHide:true,encoding:'utf8',timeout:60000,...options};if(path.basename(exe)==='pg_ctl.exe'){fd=fs.openSync(path.join(qa,'pg-control.log'),'a');config.stdio=['ignore',fd,fd];}let out;try{out=cp.spawnSync(exe,args,config);}finally{if(fd!==undefined)fs.closeSync(fd);}if(out.error||out.status!==0)throw Error(path.basename(exe)+': '+(out.error?.message||out.stderr||out.stdout));return (out.stdout||'').trim();}
function listeners(){return command(path.join(process.env.WINDIR,'System32/netstat.exe'),['-a','-n','-o','-p','TCP']).split(/\r?\n/).flatMap(line=>{const f=line.trim().split(/\s+/);return f.length>=5&&f[0]==='TCP'&&/:(?:51479|55479)$/.test(f[1])&&/:0$/.test(f[2])?[{port:Number(f[1].split(':').pop()),pid:Number(f.at(-1))}]:[];});}
assert.deepEqual(listeners(),[],'Exclusive QA ports must be unused');
const sqlArgs=['-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,'-d',dbName];
function sql(text){return command(path.join(pg,'psql.exe'),[...sqlArgs,'-c',text],{timeout:15000,env:{...process.env,PGOPTIONS:'-c statement_timeout=10000'}});}
const q=s=>"'"+String(s).replaceAll("'","''")+"'";
function sqlJson(text){return JSON.parse(sql(text)||'null');}
async function post(packet,route=api){const started=performance.now();const response=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json',...(route.includes('/internal/')?{'X-Bootstrap-Key':bootstrap}:{})},body:JSON.stringify(packet),signal:AbortSignal.timeout(120000)});const value={http:response.status,...await response.json()};report.timings.push({action:packet.action||'native-import',elapsedMs:performance.now()-started,http:response.status});return value;}
async function until(read,predicate,label,limit=15000){const start=performance.now();let value;while(performance.now()-start<limit){value=read();if(predicate(value))return value;await new Promise(r=>setTimeout(r,80));}throw Error('Timed out waiting for '+label+': '+JSON.stringify(value));}
function blocked(){return sqlJson("SELECT COALESCE(json_agg(row_to_json(x)),'[]'::json)::text FROM (SELECT pid,wait_event_type,wait_event,left(query,380) AS query FROM pg_stat_activity WHERE datname="+q(dbName)+" AND pid<>pg_backend_pid() AND state='active' AND wait_event_type='Lock') x");}
async function gate(table,label){
 assert(['native_operations','native_changes'].includes(table));
 const child=cp.spawn(path.join(pg,'psql.exe'),sqlArgs,{cwd:qa,windowsHide:true,stdio:['pipe','pipe','pipe']});
 const row={label,table,pid:child.pid,output:'',error:'',released:false,child};gates.push(row);
 child.stdout.on('data',b=>row.output+=b.toString());child.stderr.on('data',b=>row.error+=b.toString());
 row.closed=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>{row.exitCode=code;resolve(code);});});
 child.stdin.write('BEGIN; LOCK TABLE '+table+' IN SHARE MODE; SELECT '+q('GATE479-'+label)+';\n');
 await until(()=>row.output,x=>x.includes('GATE479-'+label),label+' gate');
 return row;
}
async function release(g){if(g.released)return;g.released=true;g.child.stdin.end('ROLLBACK;\n\\q\n');let timer;try{const code=await Promise.race([g.closed,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Gate release timeout: '+g.label)),5000);})]);assert.equal(code,0,g.error);}finally{clearTimeout(timer);}}
function operation(changes,revision,id='OP-'+crypto.randomUUID(),transaction){const payload={changes,...transaction},payloadJson=JSON.stringify(canonical(payload));return{operationId:id,entityType:'settings',entityId:'schoolName',action:'Update',payload,payloadJson,payloadHash:sha(payloadJson),createdAt:new Date().toISOString(),baseRevision:revision};}
function operations(changes,revision){if(changes.length<=50)return[operation(changes,revision)];const id='TX-'+crypto.randomUUID(),count=Math.ceil(changes.length/50);return Array.from({length:count},(_,index)=>operation(changes.slice(index*50,(index+1)*50),revision,undefined,{transactionId:id,partCount:count,partIndex:index,commit:index===count-1}));}
function secure(user){const salt=crypto.randomBytes(16).toString('hex');return{...copy(user),password:'',temporaryPassword:'',passwordSalt:salt,passwordHash:'PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',passwordChangedAt:new Date().toISOString(),firstLoginCompletedAt:new Date().toISOString(),passwordVersion:2,passwordSetupVersion:2,mustChangePassword:false,forcePasswordChange:false};}
const fixture=JSON.parse(fs.readFileSync(path.join(root,'artifacts/LastUpdate465/Registration/REGISTRATION_INSTALLMENTS465.json'),'utf8')).fixtures.find(f=>f.name==='registration-paid-50000');assert(fixture);
async function school(suffix,withOtherUser=false){
 const schoolId='SCH-QA479-'+suffix+'-'+crypto.randomBytes(3).toString('hex').toUpperCase(),before=copy(fixture.input.before),admin=secure(before.users.find(u=>u.isFullAdmin)),token='SYNTHETIC-479-'+crypto.randomUUID();
 before.users=before.users.map(u=>String(u.id)===String(admin.id)?copy(admin):u);before.settings.schoolCode=schoolId;before.v12.tenant={...before.v12.tenant,schoolId,registered:true,revision:1};
 const other=withOtherUser?secure({...admin,id:'OTHER479',username:'other479'}):null;if(other)before.users.push(other);
 const imported=await post({format:'school-ack317-export337',meta:{schoolId,revision:1,tokenHash:sha(token)},database:before,operations:[],transactions:[],parts:[],changes:[],devices:{},deviceCommands:[]},'http://127.0.0.1:'+apiPort+'/api/internal/native-import');check(imported.ok,'import synthetic '+suffix);
 async function login(device,user=admin){const installationId='SYNTHETIC-479-'+device+'-'+schoolId;const value=await post({action:'account_login',schoolId,username:user.username,password,installationId,deviceId:installationId,managerCredential375Version:1,passwordOnlyLogin461Version:1});check(value.ok&&value.managerCredential375,'authenticate '+suffix+' '+device);return{schoolId,token,username:user.username,password,installationId,deviceId:installationId,managerCredential375:value.managerCredential375};}
 return{schoolId,before,admin,a:await login('WINDOWS'),b:await login('ANDROID'),other:other?await login('OTHER',other):null};
}
function receipt(s,id){return sqlJson('SELECT row_to_json(x)::text FROM (SELECT school_id,operation_id,user_id,payload_hash,status,result_revision,transaction_id,error_code,retryable FROM native_operations WHERE school_id='+q(s)+' AND operation_id='+q(id)+') x');}
async function verifyRace(){
 const c=await school('RACE'),name=c.before.settings.schoolName,id='OP-'+crypto.randomUUID(),aNext=copy(c.before),bNext=copy(c.before);aNext.settings.schoolName='Rejected479';bNext.settings.schoolName='Accepted479';
 const bad=operation(D.diff(c.before,aNext),999999,id),good=operation(D.diff(c.before,bNext),1,id);
 assert.notEqual(bad.payloadHash,good.payloadHash);
 const receiptsGate=await gate('native_operations','receipt'),changesGate=await gate('native_changes','changes');
 const a=post({...c.a,action:'sync_push',operations:[bad]});a.catch(error=>{report.concurrentRequestError=error.message;save();});
 const firstWait=await until(blocked,rows=>rows.some(x=>x.query.includes('INSERT INTO native_operations')),'failed-receipt writer');
 check(true,'failed receipt is blocked at SQL insert before the second request',firstWait);
 const b=post({...c.b,action:'sync_push',operations:[good]});b.catch(error=>{report.concurrentRequestError=error.message;save();});
 const secondWait=await until(blocked,rows=>rows.some(x=>x.query.includes('INSERT INTO native_changes'))||rows.some(x=>x.query.includes('SELECT id FROM schools')),'second request serialization point');
 const bypassedLock=secondWait.some(x=>x.query.includes('INSERT INTO native_changes'));
 report.race={schoolId:c.schoolId,operationId:id,userId:String(c.admin.id),failedPayloadHash:bad.payloadHash,validPayloadHash:good.payloadHash,failedBaseRevision:bad.baseRevision,validBaseRevision:good.baseRevision,bypassedFailedReceiptSchoolLock:bypassedLock,firstWait,secondWait};save();
 await release(receiptsGate);
 if(bypassedLock){
  // The foreign key itself now waits for the competing writer's school row.
  // Releasing its changes gate allows the receipt writer to close the real
  // lock cycle. Do not hold that gate while awaiting the rejected HTTP call.
  report.race.foreignKeyWait=await until(blocked,rows=>rows.some(x=>x.query.includes('INSERT INTO native_operations')&&x.wait_event==='transactionid'),'failed receipt foreign-key lock');save();
 }
 await release(changesGate);const [rejected,competing]=await Promise.all([a,b]);
 const row=receipt(c.schoolId,id),remote=await post({...c.b,action:'pull'}),status=await post({...c.a,action:'sync_status',operationIds:[id]});
 const accepted=competing.acknowledgedOperationIds?.includes(id)===true,changed=remote.database?.settings?.schoolName==='Accepted479';
 report.race.rejectedRequestResponse={http:rejected.http,ok:rejected.ok,code:rejected.code,rejectedOperations:rejected.rejectedOperations};report.race.competingResponse={http:competing.http,ok:competing.ok,code:competing.code,acknowledgedOperationIds:competing.acknowledgedOperationIds,rejectedOperations:competing.rejectedOperations,operations:competing.operations};report.race.finalSqlReceipt=row;report.race.finalStatus=status;report.race.finalSchoolName=remote.database?.settings?.schoolName;report.race.finalRevision=remote.revision;
 const apiLog=fs.readFileSync(path.join(qa,'api.log'),'utf8');report.deadlockObserved=/40P01|deadlock detected/i.test(apiLog);report.race.sqlState=report.deadlockObserved?'40P01':null;
 report.vulnerabilityObserved=accepted&&changed&&row?.status==='Applied'&&row.payload_hash!==good.payloadHash;save();
 check(!report.vulnerabilityObserved,'committed business operation must never carry another payload hash in its durable receipt',{accepted,changed,submittedHash:good.payloadHash,storedHash:row?.payload_hash,storedUser:row?.user_id});
 check(!report.deadlockObserved&&rejected.http<500&&competing.http<500,'concurrent conflicting operation IDs complete without a database deadlock or HTTP500',{firstHttp:rejected.http,secondHttp:competing.http,sqlState:report.race.sqlState});
 check(rejected.ok&&rejected.rejectedOperations?.some(x=>x.operationId===id&&x.errorCode==='SYNC_CURSOR_AHEAD'),'first request is durably rejected with its original identity');
 check(!accepted&&!changed&&competing.rejectedOperations?.some(x=>x.errorCode==='OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD'),'same ID with a different immutable payload is rejected before business changes');
 check(row.status==='Failed'&&row.payload_hash===bad.payloadHash&&row.user_id===String(c.admin.id)&&row.result_revision===0&&remote.revision===1&&remote.database.settings.schoolName===name,'original failed receipt and second-device data remain exact');
 check(!bypassedLock,'failed receipt serialization retains the school lock until its receipt is durable');
}
async function duplicateFinancial(){
 const c=await school('FIN'),after=copy(fixture.input.after);after.users=copy(c.before.users);after.settings.schoolCode=c.schoolId;after.v12.tenant=copy(c.before.v12.tenant);
 const originals=operations(D.diff(c.before,after),1);assert(originals.length<=20);
 const sent=JSON.stringify(originals),responses=await Promise.all([post({...c.a,action:'sync_push',operations:originals}),post({...c.b,action:'sync_push',operations:originals})]);
 check(responses.every(x=>x.ok&&!x.rejectedOperations.length&&originals.every(o=>x.acknowledgedOperationIds.includes(o.operationId))),'simultaneous identical financial pushes both recover the same original receipts');
 const remote=await post({...c.b,action:'pull'}),invoice=remote.database.invoices.find(x=>x.id==='INV-REG-QA465');
 check(invoice.total===100000&&invoice.paid===50000&&remote.database.enrollments.filter(x=>x.studentId==='S2'&&String(x.yearId)==='1').length===1,'second replica receives one enrollment and one50000 financial payment');
 const counts=sqlJson('SELECT row_to_json(x)::text FROM (SELECT (SELECT count(*) FROM native_operations WHERE school_id='+q(c.schoolId)+') AS receipts,(SELECT count(*) FROM native_changes WHERE school_id='+q(c.schoolId)+" AND jsonb_array_length(changes)>0) AS business_revisions) x");
 check(Number(counts.receipts)===originals.length&&Number(counts.business_revisions)===1&&remote.revision===1+originals.length,'duplicate financial batches create one business revision and one receipt per original');
 check(originals.every(o=>{const row=receipt(c.schoolId,o.operationId);return row.status==='Applied'&&row.payload_hash===o.payloadHash&&row.user_id===String(c.admin.id);})&&JSON.stringify(originals)===sent,'all durable financial hashes users and submitted bytes remain exact');
 const priorRevision=remote.revision,retry=await post({...c.a,action:'sync_push',operations:originals}),delta=await post({...c.b,action:'sync_pull',after:priorRevision});
 check(retry.ok&&!retry.rejectedOperations.length&&delta.revision===priorRevision&&delta.changes.length===0,'lost-response retry has no extra financial effect or revision');
 report.financial={schoolId:c.schoolId,parts:originals.length,revision:remote.revision,invoiceTotal:invoice.total,paid:invoice.paid,counts};save();
}
async function appliedWins(){
 const c=await school('APPLIED'),after=copy(c.before),invalid=copy(c.before),id='OP-'+crypto.randomUUID();after.settings.schoolName='Applied winner479';invalid.settings.schoolName='Rejected loser479';
 const good=operation(D.diff(c.before,after),1,id),bad=operation(D.diff(c.before,invalid),999999,id),changesGate=await gate('native_changes','applied-first');
 const acceptedPromise=post({...c.b,action:'sync_push',operations:[good]});
 await until(blocked,rows=>rows.some(x=>x.query.includes('INSERT INTO native_changes')),'accepted request before receipt commit');
 const rejectedPromise=post({...c.a,action:'sync_push',operations:[bad]});
 const wait=await until(blocked,rows=>rows.some(x=>x.query.includes('SELECT id FROM schools')),'losing request waits for accepted school transaction');
 await release(changesGate);const [accepted,rejected]=await Promise.all([acceptedPromise,rejectedPromise]);
 check(accepted.http===200&&accepted.acknowledgedOperationIds?.includes(id)&&rejected.http===200&&rejected.rejectedOperations?.some(x=>x.errorCode==='OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD'),'accepted-first collision is serialized and rejected without HTTP500');
 const row=receipt(c.schoolId,id),remote=await post({...c.a,action:'pull'});
 check(row.status==='Applied'&&row.payload_hash===good.payloadHash&&row.user_id===String(c.admin.id)&&row.result_revision===2&&row.error_code===null&&!row.retryable&&remote.revision===2&&remote.database.settings.schoolName===after.settings.schoolName,'late failed receipt cannot overwrite the accepted original hash user phase revision or business data');
 report.appliedFirst={schoolId:c.schoolId,operationId:id,submittedHash:good.payloadHash,rejectedHash:bad.payloadHash,wait,finalSqlReceipt:row};save();
}
async function partialGroup(){
 const c=await school('PARTS'),after=copy(c.before);after.settings.schoolName='Completed parts479';after.settings.schoolPhone='555-479';
 const changes=D.diff(c.before,after);assert.equal(changes.length,2);const tx='TX-'+crypto.randomUUID();
 const first=operation([changes[0]],1,undefined,{transactionId:tx,partIndex:0,partCount:2,commit:false}),last=operation([changes[1]],1,undefined,{transactionId:tx,partIndex:1,partCount:2,commit:true});
 const missing=await post({...c.a,action:'sync_push',operations:[last]});check(missing.rejectedOperations?.some(x=>x.errorCode==='MISSING_TRANSACTION_PARTS'&&x.retryable),'early final fragment is a retryable rejection without a business commit');
 const prepared=await post({...c.a,action:'sync_push',operations:[first]}),state=await post({...c.b,action:'sync_status',operationIds:[first.operationId,last.operationId]}),beforeCommit=await post({...c.b,action:'pull'});
 check(prepared.acknowledgedOperationIds.includes(first.operationId)&&state.operations.some(x=>x.operationId===first.operationId&&x.phase==='Prepared')&&state.operations.some(x=>x.operationId===last.operationId&&x.phase==='Failed'),'prepared and failed receipts keep their distinct durable phases');
 check(beforeCommit.database.settings.schoolName===c.before.settings.schoolName&&beforeCommit.database.settings.schoolPhone===c.before.settings.schoolPhone,'partial transaction exposes no business change to the second replica');
 const repeated=await post({...c.b,action:'sync_push',operations:[first]}),ping=await post({...c.a,action:'ping'});check(repeated.acknowledgedOperationIds.includes(first.operationId)&&ping.revision===beforeCommit.revision,'repeated prepared fragment retains its original revision');
 const conflict=copy(first);conflict.operationId='OP-'+crypto.randomUUID();const refused=await post({...c.b,action:'sync_push',operations:[conflict]});check(refused.rejectedOperations?.some(x=>x.errorCode==='TRANSACTION_PART_CONFLICT'),'different operation cannot overwrite a prepared part index');
 const [one,two]=await Promise.all([post({...c.a,action:'sync_push',operations:[last]}),post({...c.b,action:'sync_push',operations:[last]})]);
 check([one,two].every(x=>x.ok&&!x.rejectedOperations.length&&x.acknowledgedOperationIds.includes(last.operationId)),'concurrent final-fragment retries converge on the original commit');
 const final=await post({...c.b,action:'pull'}),receipts=await post({...c.b,action:'sync_status',operationIds:[first.operationId,last.operationId]});
 check(final.database.settings.schoolName===after.settings.schoolName&&final.database.settings.schoolPhone===after.settings.schoolPhone&&final.revision===beforeCommit.revision+1,'both changes reach the second replica in one final business revision');
 check(receipts.operations.every(x=>x.phase==='Applied')&&receipt(c.schoolId,first.operationId).payload_hash===first.payloadHash&&receipt(c.schoolId,last.operationId).payload_hash===last.payloadHash,'all original fragment hashes survive rejection preparation retry and final apply');
 report.partial={schoolId:c.schoolId,transactionId:tx,firstOperationId:first.operationId,lastOperationId:last.operationId,revision:final.revision};save();
}
async function tenantIsolation(){
 const a=await school('TENANTA'),b=await school('TENANTB'),id='OP-'+crypto.randomUUID();const make=(c,text)=>{const next=copy(c.before);next.settings.schoolName=text;return operation(D.diff(c.before,next),1,id);};
 const ao=make(a,'TenantA479'),bo=make(b,'TenantB479');
 const out=await Promise.all([post({...a.a,action:'sync_push',operations:[ao]}),post({...b.a,action:'sync_push',operations:[bo]})]);
 check(out.every(x=>x.ok&&!x.rejectedOperations.length),'the same operation ID remains isolated between different schools');
 const states=await Promise.all([post({...a.b,action:'pull'}),post({...b.b,action:'pull'})]);
 check(states[0].database.settings.schoolName==='TenantA479'&&states[1].database.settings.schoolName==='TenantB479'&&receipt(a.schoolId,id).payload_hash===ao.payloadHash&&receipt(b.schoolId,id).payload_hash===bo.payloadHash,'both second replicas and durable receipt hashes stay within their schools');
}
async function userIsolation(){
 const c=await school('USERS',true),after=copy(c.before);after.settings.schoolName='Original user479';const original=operation(D.diff(c.before,after),1);
 const accepted=await post({...c.a,action:'sync_push',operations:[original]});check(accepted.acknowledgedOperationIds?.includes(original.operationId),'original user owns the applied immutable operation');
 const before=receipt(c.schoolId,original.operationId),foreign=await post({...c.other,action:'sync_push',operations:[original]}),status=await post({...c.other,action:'sync_status',operationIds:[original.operationId]});
 check(foreign.http===200&&!foreign.acknowledgedOperationIds.length&&foreign.rejectedOperations?.some(x=>x.errorCode==='OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD'),'another full manager cannot claim the same operation ID and exact payload hash');
 check(JSON.stringify(receipt(c.schoolId,original.operationId))===JSON.stringify(before)&&status.operations.every(x=>x.phase!=='Applied'&&x.status!=='Applied'),'cross-user rejected receipt preserves original ownership and hides its applied status');
 report.userIsolation={schoolId:c.schoolId,operationId:original.operationId,hash:original.payloadHash,originalUser:before.user_id,foreignUser:'OTHER479',finalSqlReceipt:receipt(c.schoolId,original.operationId)};save();
}
(async()=>{try{
 fs.mkdirSync(qa,{recursive:true});save();
 command(path.join(pg,'initdb.exe'),['-D',data,'-U',pgUser,'-A','trust','--encoding=UTF8','--locale=C']);
 command(path.join(pg,'pg_ctl.exe'),['-D',data,'-l',path.join(qa,'postgres.log'),'-o','-h 127.0.0.1 -p '+pgPort,'-w','-t','30','start']);ownedPg=true;pgPid=Number(fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').split(/\r?\n/)[0]);
 check(listeners().some(x=>x.port===pgPort&&x.pid===pgPid),'owned isolated PostgreSQL listener');
 command(path.join(pg,'createdb.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,dbName]);
 for(const file of fs.readdirSync(path.join(backend,'Sql')).filter(x=>/^\d+.*\.sql$/.test(x)).sort())command(path.join(pg,'psql.exe'),[...sqlArgs,'-f',path.join(backend,'Sql',file)]);
 logFd=fs.openSync(path.join(qa,'api.log'),'wx');errFd=fs.openSync(path.join(qa,'api.stderr.log'),'wx');
 server=cp.spawn(path.join(backend,'SchoolManagement.SyncApi.exe'),[],{cwd:backend,windowsHide:true,stdio:['ignore',logFd,errFd],env:{...process.env,ASPNETCORE_URLS:'http://127.0.0.1:'+apiPort,ASPNETCORE_ENVIRONMENT:'Development',SCHOOL_DB_CONNECTION:'Host=127.0.0.1;Port='+pgPort+';Database='+dbName+';Username='+pgUser+';Maximum Pool Size=12',SCHOOL_BOOTSTRAP_KEY:bootstrap,NativeApi__Enabled:'true',NativeApi__AllowSchoolRegistration:'true',Supabase__Enabled:'false',SyncV2__RowStorageEnabled:'true'}});
 server.on('error',e=>{report.spawnError=e.message;save();});let healthy=false;
 for(let i=0;i<150;i++){if(server.exitCode!==null)throw Error('Isolated API exited');try{healthy=(await fetch('http://127.0.0.1:'+apiPort+'/health',{signal:AbortSignal.timeout(1000)})).ok;if(healthy)break;}catch(error){report.lastHealthError=error.name;}await new Promise(r=>setTimeout(r,200));}
 check(healthy&&listeners().some(x=>x.port===apiPort&&x.pid===server.pid),'owned loopback-only ASP.NET API listener');
 await verifyRace();
 if(mode==='after'){await appliedWins();await duplicateFinancial();await partialGroup();await tenantIsolation();await userIsolation();}
 report.ok=true;
}catch(error){report.error=error.stack;process.exitCode=1;console.error(error.message);}
finally{
 for(const g of gates)try{await release(g);}catch(error){report.cleanup.gateError=error.message;g.child.kill();report.ok=false;process.exitCode=1;}
 report.cleanup.gates=gates.map(({label,table,pid,released,exitCode})=>({label,table,pid,released,exitCode}));
 try{if(server&&server.exitCode===null&&server.signalCode===null){assert(listeners().filter(x=>x.port===apiPort).every(x=>x.pid===server.pid));server.kill();await new Promise(r=>{server.once('exit',r);setTimeout(r,5000);});}report.cleanup.apiStopped=!server||server.exitCode!==null||server.signalCode!==null;report.cleanup.apiExit=server?{exitCode:server.exitCode,signalCode:server.signalCode}:null;}catch(error){report.cleanup.apiError=error.message;report.ok=false;process.exitCode=1;}
 for(const fd of [logFd,errFd])if(fd!==undefined)fs.closeSync(fd);
 try{const pidFile=path.join(data,'postmaster.pid');if(!ownedPg&&fs.existsSync(pidFile)){const details=fs.readFileSync(pidFile,'utf8').split(/\r?\n/);assert.equal(path.resolve(details[1]).toLowerCase(),data.toLowerCase());pgPid=Number(details[0]);ownedPg=true;}if(ownedPg&&pgPid){assert.equal(Number(fs.readFileSync(pidFile,'utf8').split(/\r?\n/)[0]),pgPid);assert(listeners().filter(x=>x.port===pgPort).every(x=>x.pid===pgPid));command(path.join(pg,'pg_ctl.exe'),['-D',data,'-m','fast','-w','-t','30','stop']);}report.cleanup.postgresStopped=!fs.existsSync(pidFile);report.cleanup.listenersAfter=listeners();assert.equal(report.cleanup.listenersAfter.length,0);}catch(error){report.cleanup.postgresError=error.message;report.ok=false;process.exitCode=1;}
 report.sourceUnchanged=report.sourceHashes.every(x=>hash(path.join(root,x.file))===x.sha256);report.backendUnchanged=hash(path.join(backend,'SchoolManagement.SyncApi.dll'))===report.backendSha256;
 if(!report.sourceUnchanged||!report.backendUnchanged){report.ok=false;process.exitCode=1;}
 report.finishedUtc=new Date().toISOString();save();console.log(JSON.stringify({ok:report.ok,mode,vulnerabilityObserved:report.vulnerabilityObserved,checks:report.checks.length,resultFile,cleanup:report.cleanup}));
}
})();
