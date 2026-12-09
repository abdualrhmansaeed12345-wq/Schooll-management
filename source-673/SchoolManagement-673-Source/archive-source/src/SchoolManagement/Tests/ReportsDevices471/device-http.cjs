'use strict';
// A stopped, previously verified QA cluster only; no production configuration.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict');

const root=path.resolve(__dirname,'../..'),area=path.resolve(process.argv[2]),candidate=path.join(area,'Backend'),baseline=path.join(root,'artifacts/SyncMutations470/Backend');
const name=process.argv[3]||'R1';assert(/^R[1-9][0-9]*$/.test(name));
const reportPath=path.join(area,'HTTP471_'+name+'.json');assert(!fs.existsSync(reportPath),'Retain previous attempts');
const prior=path.join(root,'artifacts/SyncHttp463/PackageApiFixture462-20261030050002414-f1b10a'),data=path.join(prior,'data'),proof=JSON.parse(fs.readFileSync(path.join(prior,'results.json')));
assert(proof.syntheticOnly&&proof.success&&proof.cleanup.postgresStopped&&proof.cleanup.listenersAfter.length===0);assert(!fs.existsSync(path.join(data,'postmaster.pid')));
const pg=path.join(root,'Dependencies/PostgreSQL/bin'),pgPort=55465,apiPort=51465,pgUser='qa462',dbName='school_qa471_'+name.toLowerCase(),api='http://127.0.0.1:'+apiPort+'/api/sync';
const bootstrap='SYNTHETIC471-'+crypto.randomUUID(),password='Synthetic-only471-'+crypto.randomUUID();
const hash=x=>crypto.createHash('sha256').update(x).digest('hex'),digest=p=>hash(fs.readFileSync(p));
assert.equal(digest(path.join(baseline,'SchoolManagement.SyncApi.dll')),'c972a861a8c5153f898c8672d4e8c3dc87991e5f04fd5263af4c29aff005f110','baseline must be the delivered 470 server');
const report={ok:false,syntheticOnly:true,productionTouched:false,dbName,baselineHash:digest(path.join(baseline,'SchoolManagement.SyncApi.dll')),candidateHash:digest(path.join(candidate,'SchoolManagement.SyncApi.dll')),checks:[],cases:[],cleanup:{}};
const save=()=>fs.writeFileSync(reportPath,JSON.stringify(report,null,2));
function check(value,label){assert(value,label);report.checks.push(label);save();console.log('PASS '+label);}
function command(exe,args){const ctl=path.basename(exe)==='pg_ctl.exe',fd=ctl?fs.openSync(path.join(area,'pg-control471-'+name+'.log'),'a'):undefined;let r;try{r=cp.spawnSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8',timeout:60000,...(ctl?{stdio:['ignore',fd,fd]}:{})});}finally{if(fd!==undefined)fs.closeSync(fd);}if(r.error||r.status!==0)throw Error(path.basename(exe)+': '+(r.error?.message||r.stderr||r.stdout));return r.stdout||'';}
function listeners(){return command(path.join(process.env.WINDIR,'System32/netstat.exe'),['-a','-n','-o','-p','TCP']).split(/\r?\n/).flatMap(line=>{const f=line.trim().split(/\s+/);return f.length>=5&&f[0]==='TCP'&&/:(?:51465|55465)$/.test(f[1])&&/:0$/.test(f[2])?[{port:Number(f[1].split(':').pop()),pid:Number(f.at(-1))}]:[];});}
const pause=ms=>new Promise(r=>setTimeout(r,ms));let server,pgPid,ownedPg=false,apiLog;
async function post(packet,route=api){const response=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json',...(route.endsWith('native-import')?{'X-Bootstrap-Key':bootstrap}:{})},body:JSON.stringify(packet),signal:AbortSignal.timeout(45000)});return {http:response.status,...await response.json()};}
async function start(backend,label){apiLog=fs.openSync(path.join(area,'api471-'+name+'-'+label+'.log'),'wx');server=cp.spawn(path.join(backend,'SchoolManagement.SyncApi.exe'),[],{cwd:backend,windowsHide:true,stdio:['ignore',apiLog,apiLog],env:{...process.env,ASPNETCORE_URLS:'http://127.0.0.1:'+apiPort,ASPNETCORE_ENVIRONMENT:'Development',SCHOOL_DB_CONNECTION:'Host=127.0.0.1;Port='+pgPort+';Database='+dbName+';Username='+pgUser+';Maximum Pool Size=10',SCHOOL_BOOTSTRAP_KEY:bootstrap,NativeApi__Enabled:'true',NativeApi__AllowSchoolRegistration:'true',Supabase__Enabled:'false',SyncV2__RowStorageEnabled:'true'}});server.on('error',e=>{report.spawnError=e.message;save();});
 for(let i=0;i<150;i++){if(server.exitCode!==null)throw Error('Owned API exited');try{if((await fetch('http://127.0.0.1:'+apiPort+'/health',{signal:AbortSignal.timeout(1000)})).ok){check(listeners().some(r=>r.port===apiPort&&r.pid===server.pid),'owned '+label+' API is ready');return;}}catch{}await pause(200);}throw Error('Owned API health timeout');}
async function stop(){if(server&&server.exitCode===null){server.kill();await new Promise(resolve=>{if(server.exitCode!==null||server.signalCode!==null)return resolve();server.once('close',resolve);});}if(apiLog!==undefined){fs.closeSync(apiLog);apiLog=undefined;}server=undefined;}
const school='SCH-FAMILYXYZ',other='SCH-FAMILYABC';
const device=d=>'SYNTHETIC-471-PHONE-'+d;
function auth(user='parent',d='FIRST',sid=school){return {schoolId:sid,username:user,password,...(user==='admin'?{token:'SYNTHETIC471-'+sid}:{}),installationId:device(d),deviceId:device(d),managerCredential375Version:1,passwordOnlyLogin461Version:1};}
async function login(user='parent',d='FIRST',extra={}){return post({...auth(user,d),action:'account_login',...extra});}
function sql(query){return command(path.join(pg,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,'-d',dbName,'-v','ON_ERROR_STOP=1','-Atc',query]).trim();}
function seed(sid){return {format:'school-ack317-export337',meta:{schoolId:sid,revision:1,tokenHash:hash('SYNTHETIC471-'+sid)},database:{settings:{schoolCode:sid,schoolName:'Synthetic device QA',academicYearId:'Y471',workspaceOfficialAuthenticated:true},users:[['admin','admin'],['teacher','teacher'],['parent','parent'],['student','student'],['guardian','guardian'],['arabic','ولي الأمر'],['arabicstudent','طالب'],['approved','parent'],['revoked','parent']].map(([id,role])=>({id,username:id,password,role,active:true,...(id==='admin'?{isFullAdmin:true}:{})})),students:[],classes:[],staff:[],v12:{tenant:{schoolId:sid,registered:true,revision:1},years:[{id:'Y471',active:true}],notifications:[]}},operations:[],transactions:[],parts:[],changes:[],devices:{},deviceCommands:[]};}
async function action(name,user='parent',d='FIRST',extra={}){return post({...auth(user,d),action:name,...extra});}
async function request(user='parent',d='FIRST'){return action('device_access_request',user,d,{reason:'Synthetic extra phone permission'});}
async function decide(id,decision='approved',extra={}){return action('device_access_decide','admin','ADMIN',{requestId:id,decision,...extra,...(extra.schoolId?{token:'SYNTHETIC471-'+extra.schoolId}:{})});}
(async()=>{try{
 assert.deepEqual(listeners(),[]);save();command(path.join(pg,'pg_ctl.exe'),['-D',data,'-l',path.join(area,'postgres471-'+name+'.log'),'-o','-h 127.0.0.1 -p '+pgPort,'-w','-t','30','start']);ownedPg=true;pgPid=Number(fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').split(/\r?\n/)[0]);check(listeners().some(r=>r.port===pgPort&&r.pid===pgPid),'owned synthetic PostgreSQL');
 command(path.join(pg,'createdb.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,dbName]);for(const file of fs.readdirSync(path.join(candidate,'Sql')).filter(n=>/^\d+.*\.sql$/.test(n)).sort())command(path.join(pg,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,'-d',dbName,'-v','ON_ERROR_STOP=1','-f',path.join(candidate,'Sql',file)]);
 await start(baseline,'baseline470');for(const sid of [school,other])check((await post(seed(sid),'http://127.0.0.1:'+apiPort+'/api/internal/native-import')).roundtripVerified,'import synthetic school '+sid);
 check((await login()).ok,'baseline first parent phone works');check((await login('parent','LEGACY')).ok,'baseline reproduces unapproved second parent phone');
 const subscription=await action('notifications_subscribe','parent','LEGACY');check(subscription.notificationSession?.token,'baseline legacy notification session issued');
 for(const user of ['approved','revoked']){
  check((await login(user)).ok,'legacy primary '+user);const req=await request(user);check(req.ok,'legacy permission requested '+user);check((await decide(req.requestId)).ok,'legacy permission approved '+user);check((await login(user,'EXTRA')).ok,'legacy approved extra '+user);
 }
 sql("UPDATE native_devices SET binding_payload=jsonb_set(binding_payload,'{additionalDevices,0,active}','false') WHERE school_id='"+school+"' AND user_id='revoked'");
 const original=sql("SELECT binding_payload->'additionalDevices' FROM native_devices WHERE school_id='"+school+"' AND user_id='parent'");
 await stop();await start(candidate,'candidate471');
 check((await login()).deviceBinding?.requiresDeviceApproval===true,'first phone now reports required approval');
 for(const flags of [{},{passwordOnlyLogin461Version:0},{role:'admin',isFullAdmin:true,deviceBinding:{maxDevices:99},approved:true}])check((await login('parent','LEGACY',flags)).code==='ACCOUNT_DEVICE_ALREADY_BOUND','legacy second phone denied even with forged flags');
 check((await action('device_access_mine','parent','LEGACY')).code==='ACCOUNT_DEVICE_ALREADY_BOUND','unapproved phone cannot request or inspect devices');
 check((await action('pull','parent','LEGACY')).code==='ACCOUNT_DEVICE_ALREADY_BOUND','unapproved phone cannot read portal');
 const poll={action:'notifications_poll',schoolId:school,userId:'parent',installationId:device('LEGACY'),notificationToken:subscription.notificationSession.token};check((await post(poll)).code==='NOTIFICATION_SESSION_REVOKED','old extra-phone notification session is revoked');
 check(sql("SELECT binding_payload->'additionalDevices' FROM native_devices WHERE school_id='"+school+"' AND user_id='parent'")===original,'denied legacy phone history is retained byte-equivalent');
 const req=await request();check(req.ok&&req.status==='pending','first phone can request extra');check((await request()).requestId===req.requestId,'request retry reuses pending approval');
 check((await login('parent','SECOND')).code==='ACCOUNT_DEVICE_ALREADY_BOUND','pending is not approval');
 check((await decide(req.requestId,'approved',{schoolId:other})).code==='DEVICE_REQUEST_NOT_FOUND','approval cannot cross schools');
 check((await action('device_access_decide','parent','FIRST',{requestId:req.requestId,decision:'approved'})).http===403,'parent cannot self-approve');
 const approved=await decide(req.requestId);check(approved.ok&&approved.maxDevices===2,'administrator grants exactly one extra slot');check((await decide(req.requestId)).maxDevices===2,'decision retry does not grant another slot');
 const race=await Promise.all([login('parent','SECOND'),login('parent','THIRD')]);check(race.filter(r=>r.ok).length===1&&race.filter(r=>r.code==='ACCOUNT_DEVICE_ALREADY_BOUND').length===1,'two phones racing consume a single approved permission');
 const winner=race[0].ok?'SECOND':'THIRD';check((await login('parent',winner)).ok,'approved extra can log in again');check((await login()).ok,'first phone stays usable');check((await login('parent','LEGACY')).code==='ACCOUNT_DEVICE_ALREADY_BOUND','old unlimited phone does not inherit consumed permission');
 const mine=await action('device_access_mine');check(mine.binding?.maxDevices===2&&mine.binding.activeDevices===2,'device counts exclude unapproved legacy phones');
 const req2=await request();check(req2.ok,'next approval can be requested');check((await decide(req2.requestId,'rejected')).ok,'administrator can reject');check((await login('parent','FOURTH')).code==='ACCOUNT_DEVICE_ALREADY_BOUND','rejected request grants no device');
 check((await decide(req2.requestId)).code==='DEVICE_REQUEST_DECIDED','rejected decision cannot be silently reversed');
 const req3=await request();check((await decide(req3.requestId)).maxDevices===3,'second separate permission grants third total device');check((await login('parent','FOURTH')).ok,'third permitted device logs in');check((await request()).code==='DEVICE_LIMIT_REACHED','existing three-device limit retained');
 check((await login('approved','EXTRA')).ok,'historical genuinely approved extra remains usable');check((await login('approved','UNKNOWN')).code==='ACCOUNT_DEVICE_ALREADY_BOUND','historical approval cannot be reused');
 check((await login('revoked','EXTRA')).code==='ACCOUNT_DEVICE_REVOKED','explicitly revoked approved device remains revoked');check((await login('revoked','UNKNOWN')).code==='ACCOUNT_DEVICE_ALREADY_BOUND','revoked permission is not recycled');
 for(const user of ['student','guardian','arabic','arabicstudent']){check((await login(user)).ok,'family role primary '+user);check((await login(user,'OTHER')).code==='ACCOUNT_DEVICE_ALREADY_BOUND','family role additional denied '+user);}
 for(const user of ['teacher','admin'])for(const d of ['FIRST','B','C','D'])check((await login(user,d)).ok,'existing unrestricted non-family behavior '+user+' '+d);
 check((await login('parent','HACK',{password:'wrong'})).code==='LOGIN_FAILED','password authentication remains required');
 const commandId='DC-'+crypto.randomBytes(16).toString('hex');const reset=await action('reset_device_binding','admin','ADMIN',{commandId,targetUserId:'parent',reason:'Synthetic replacement of lost phone'});check(reset.ok,'existing explicit manager reset works');check((await action('pull')).code==='DEVICE_REBIND_LOGIN_REQUIRED','read cannot silently rebind after reset');
 check((await login('parent','REPLACEMENT')).ok,'first correct login after manager reset becomes primary');check((await login()).code==='ACCOUNT_DEVICE_ALREADY_BOUND','old primary no longer authorized after reset');check((await action('reset_device_binding','admin','ADMIN',{commandId,targetUserId:'parent',reason:'Synthetic replacement of lost phone'})).alreadyApplied,'reset command keeps durable idempotency');
 report.ok=true;
}catch(error){report.error=error.stack;process.exitCode=1;}finally{
 await stop();report.cleanup.apiStopped=!server;
 if(ownedPg){const actual=fs.existsSync(path.join(data,'postmaster.pid'))?Number(fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').split(/\r?\n/)[0]):null;assert.equal(actual,pgPid,'stop only the owned QA cluster');command(path.join(pg,'pg_ctl.exe'),['-D',data,'-m','fast','-w','-t','30','stop']);report.cleanup.postgresStopped=!fs.existsSync(path.join(data,'postmaster.pid'));}
 report.cleanup.listenersAfter=listeners();report.finishedUtc=new Date().toISOString();save();console.log(JSON.stringify({ok:report.ok,checks:report.checks.length,error:report.error,cleanup:report.cleanup}));
}})();
