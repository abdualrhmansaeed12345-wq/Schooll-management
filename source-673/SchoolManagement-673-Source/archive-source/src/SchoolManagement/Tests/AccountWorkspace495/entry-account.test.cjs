'use strict';
const {webcrypto}=require('node:crypto');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const H=require('../Office495/helpers.cjs'),raw=path.resolve(__dirname,'../../Resources/Raw'),school='SCH-BBBBBB',endpoint='https://account495.fixture.invalid/api/sync',installation='INSTALL-OFFICE495';
const entry=fs.readFileSync(path.join(raw,'entry-workspace.js'),'utf8'),index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
function harness(options={}){
 const f=H.fixture(options.role||'controller');f.user.username='person';f.database.settings.schoolCode=school;f.database.settings.syncUrl=endpoint;f.database.settings.syncApiUrl=endpoint;f.database.v12.tenant.schoolId=school;
 const remote=H.clone(f.database);remote.grades=[{id:'G495',studentId:'S1',classId:'C1',yearId:'Y1',mark:10}];
 const original=H.clone(remote);original.users.push({id:'ADMIN495',username:'admin',role:'admin',active:true});original._localSync302={changes:[{id:'LOCAL-ADMIN'}]};original._localSyncAck317={operations:[{operationId:'ORIGINAL495',status:'Pending',payloadHash:'KEEP-EXACT'}]};delete original.settings.officeScoped;delete original.v12.scopedBootstrap;
 const {context:c}=H.environment({client:true,database:original,user:f.user,crypto:webcrypto});c.currentUser=null;c.document.readyState='loading';
 const calls={reads:[],remote:0,mounts:[],finish:0},initial=JSON.stringify(original),nativeAccount='school-account495-'+school+'-'+'a'.repeat(64)+'.json';
 Object.assign(c,{setTimeout,clearTimeout,queueMicrotask,URLSearchParams,URL,__schoolNativeHost:true,__schoolNativeMultiSchool489:true,__schoolNativeInstallationId:installation,__workspaceSchool:'',__workspaceAccount495:'',SchoolEntryIsolation:{native:true,demo:false,locked:()=>true,officialData:()=>true},SchoolSyncProfileCore:{schoolValid:s=>/^SCH-[A-Z2-9]{6,24}$/.test(s),schoolCode:s=>s.toUpperCase()},SchoolPassword:{matches:async()=>options.local===true},SchoolLogin:{assertCurrent490(){}},SchoolHybrid435:{prepareLogin:async()=>({schoolId:school,endpoint}),canUseLocal:()=>true},SchoolHosted489:{profile:()=>null}});
 const manager=fs.readFileSync(path.join(raw,'admin-school-link.js'),'utf8').split('\n').find(s=>s.startsWith('function manager(u)'));vm.runInContext(manager+';SchoolAdminSchoolLink={manager};',c);
 c.SchoolServer={config:x=>x,defaultEndpoint:'',login:async()=>{calls.remote++;return{ok:true,accountAuthenticated:true,schoolId:school,endpoint,revision:5,scoped:true,user:H.clone(remote.users[0]),database:H.clone(remote)};}};
 c.schoolAppNavigate=url=>{const u=new URL(url),id=u.searchParams.get('id');queueMicrotask(()=>{if(u.hostname==='workspace-school-read489'){calls.reads.push(Object.fromEntries(u.searchParams));c.SchoolWorkspaceEntry.receive(id,{ok:true,workspaceFile:nativeAccount,...(options.cache?{database:H.clone(options.cache),cacheHash:'EXACT-CACHE'}:{})});}else if(u.hostname==='workspace-school-login489'){calls.mounts.push(H.clone(c.__workspaceSchoolLogin489));c.SchoolWorkspaceEntry.receive(id,{ok:true});}else throw Error(u.hostname);});return true;};
 vm.runInContext(entry,c,{filename:'actual-entry-workspace.js'});
 return{c,calls,remote,original,initial,login:()=>c.SchoolWorkspaceEntry.loginSchool489('person',options.password||'synthetic-password495',school)};
}
test('actual controller login routes before narrowing the manager database and prepares pre-edit office baseline',async()=>{
 const h=harness(),c=h.c;c.state={loginBusy:false};c.loginInputs=()=>({username:'person',password:'synthetic-password495'});c.D=()=>c.db;c.syncConfig=()=>({schoolId:school,endpoint});c.finishLogin=()=>{h.calls.finish++;return true;};c.setLoginError=text=>{throw Error(text);};
 vm.runInContext(index.slice(index.indexOf('async function loginOneDevice(credentials)'),index.indexOf('function cfgSchoolForError436()')),c);
 assert.equal(await c.loginOneDevice({connectAccount:true,schoolId:school}),true);assert.equal(h.calls.finish,0);assert.equal(h.calls.remote,1);assert.equal(h.calls.mounts.length,1);assert.equal(JSON.stringify(h.original),h.initial);
 const next=h.calls.mounts[0].database;assert.equal(next.users.length,1);assert.equal(next._localSync302,undefined);assert.equal(next._localSyncAck317,undefined);assert.equal(next.settings.officeBaseline.grades[0].mark,10);next.grades[0].mark=20;
 const changes=c.SchoolOfficeSync.changes(next.settings.officeBaseline,c.SchoolOfficeSync.snapshot(next,next.users[0]),next);assert.equal(changes.find(x=>x.table==='grades').after.mark,20);
});
test('cached account reopens offline with exact pending operation and uncommitted business edit',async()=>{
 const seed=harness();await seed.login();const cache=seed.calls.mounts[0].database;cache.grades[0].mark=20;cache.settings.officePending={operationId:'O-ORIGINAL495',payloadHash:'UNCHANGED',changes:[{table:'grades',id:'G495'}]};const before=JSON.stringify(cache);
 const h=harness({cache,local:true});h.c.navigator.onLine=false;await h.login();assert.equal(h.calls.remote,0);assert.equal(h.calls.mounts[0].cacheHash,'EXACT-CACHE');assert.equal(JSON.stringify(h.calls.mounts[0].database),before);assert.equal(JSON.stringify(h.original),h.initial);
});
test('fresh password proof never downloads over cached baseline, pending, and unsent changes',async()=>{
 const seed=harness();await seed.login();const cache=seed.calls.mounts[0].database;cache.grades[0].mark=20;cache.settings.officePending={operationId:'O-RETRY495',payloadHash:'IMMUTABLE'};const before=JSON.stringify(cache);
 const h=harness({cache,password:'changed-password495'});await h.login();assert.equal(h.calls.remote,1);assert.equal(JSON.stringify(h.calls.mounts[0].database),before);
});
test('scoped non-office accounts never call office baseline preparation',async()=>{
 for(const role of ['teacher','parent','student']){const h=harness({role});await h.login();assert.equal(h.calls.mounts[0].database.settings.officeBaseline,undefined);assert.equal(h.calls.mounts[0].database.users[0].role,role);}
});
test('native account selection separates users while intact same-account legacy scope stays reopenable',async()=>{
 const h=harness();await h.login();const scoped=h.calls.mounts[0].database,user=scoped.users[0],requires=h.c.SchoolWorkspaceEntry.requiresAccountWorkspace495;
 assert.equal(requires('person',school,h.original.users[0],h.original),true);assert.equal(requires('person',school,user,scoped),false);
 h.c.__workspaceSchool=school;h.c.__workspaceAccount495='person';assert.equal(requires('person',school,user,scoped),false);assert.equal(requires('admin',school,{role:'admin',username:'admin'},scoped),true);assert.equal(requires('other',school,null,scoped),true);
});
test('authentication transport classification matches backend global versus branch roles',()=>{
 const {c}=harness(),manager=c.SchoolAdminSchoolLink.manager;
 for(const role of ['controller','vicePrincipal','accountant','cashier','archivist','storekeeper','parent','teacher'])assert.equal(manager({role,username:'person'}),false,role);
 for(const role of ['admin','manager','schoolmanager','مدير المدرسة']){assert.equal(manager({role,username:'person'}),true,role);assert.equal(manager({role,username:'person',branchId:'B1'}),false,role);assert.equal(manager({role,username:'person',branchId:'B1',isFullAdmin:true}),true,role);}
});
test('actual same-workspace password recheck refreshes rights without replacing office originals or local edits',async()=>{
 const seed=harness();await seed.login();const cache=seed.calls.mounts[0].database;cache.grades[0].mark=20;cache.settings.officePending={operationId:'O-EXACT495',payloadHash:'ORIGINAL-HASH',changes:[{table:'grades',id:'G495'}]};
 const h=harness(),c=h.c;c.db=cache;h.remote.users[0].officePermissions={grades:{view:true,edit:false}};h.remote.users[0].passwordVersion=2;
 const baseline=cache.settings.officeBaseline,pending=cache.settings.officePending,bytes=JSON.stringify(pending),grades=JSON.stringify(cache.grades);let persisted=0;
 c.D=()=>c.db;c.syncConfig=()=>({schoolId:school,endpoint});c.installationId=()=>installation;c.markBound=()=>{};c.SchoolSyncProfileCore.loginToken=()=>'';c.SchoolOfflineData.downloaded=async()=>{persisted++;};
 const definition=name=>index.split('\n').find(line=>line.startsWith('function '+name+'('));
 vm.runInContext(definition('administrativeLogin495')+'\n'+definition('stripScopedSecrets')+'\n'+index.slice(index.indexOf('async function remoteLogin('),index.indexOf('function canLinkSchoolHere(')),c);
 const account=await c.remoteLogin('person','changed-password495',{schoolId:school,endpoint});
 assert.equal(c.db,cache);assert.equal(cache.settings.officeBaseline,baseline);assert.equal(cache.settings.officePending,pending);assert.equal(JSON.stringify(pending),bytes);assert.equal(JSON.stringify(cache.grades),grades);assert.equal(account.officePermissions.grades.edit,false);assert.equal(account.passwordVersion,2);assert.equal(account.passwordHash,undefined);assert.equal(await c.SchoolOfficeSync.verifyOffline495(cache,account,'changed-password495',installation),true);assert.equal(await c.SchoolOfficeSync.verifyOffline495(cache,account,'synthetic-password495',installation),false);assert.equal(persisted,1);
});

test('cached handoff uses the new host capability without transferring business records again',async()=>{
 const seed=harness({role:'accountant'});seed.c.__schoolNativeCachedMount714=true;
 await seed.login();const cache=seed.calls.mounts[0].database;
 assert.ok(cache,'First mount still carries the verified account data');
 cache.invoices=Array.from({length:12000},(_,i)=>({id:'QA-'+i,amount:i+100,yearId:'Y1',note:'رسوم طالب تجريبي'}));
 cache.settings.officePending={operationId:'PENDING714',payloadHash:'ORIGINAL714'};
 const original=JSON.stringify(cache),sizes=[];
 for(const compact of [false,true]){
  const h=harness({role:'accountant',cache,local:true});h.c.__schoolNativeCachedMount714=compact;
  h.c.navigator.onLine=false;await h.login();const transfer=h.calls.mounts[0];
  assert.equal(h.calls.remote,0);assert.equal(transfer.cacheHash,'EXACT-CACHE');assert.equal(transfer.expectedCacheHash,transfer.cacheHash);
  assert.ok(transfer.workspaceFile);assert.equal(JSON.stringify(cache),original);
  if(compact){assert.equal(transfer.cachedManager,false);assert.equal(Object.hasOwn(transfer,'database'),false);}
  else assert.equal(JSON.stringify(transfer.database),original);
  sizes.push(Buffer.byteLength(JSON.stringify(transfer)));
 }
 assert.ok(sizes[0]>900000&&sizes[1]<512);
 console.log('Cached handoff bytes, same school and account:',sizes.join(' -> '));
});
test('two full managers on the same Android route to their own pending work and can switch back',()=>{
 const {c,original}=harness();
 const first={id:'ADM-720-A',username:'first',role:'admin',isFullAdmin:true,active:true};
 const second={...first,id:'ADM-720-B',username:'second'};
 original.users=[first,second];original.v12.tenant.registered=true;
 original.settings.managerCredential375={userId:first.id};
 const op={operationId:'OP-A-720',payloadHash:'01'.repeat(32),status:'Pending'};
 original._localSyncAck317={userId:first.id,operations:[op],groups:[{completed:false,operationIds:[op.operationId]}]};
 const exact=JSON.stringify(original._localSyncAck317),select=c.SchoolWorkspaceEntry.requiresAccountWorkspace495;
 assert.equal(select(second.username,school,second,original),true);
 assert.equal(select(first.username,school,first,original),false);
 const separate=structuredClone(original);delete separate._localSyncAck317;
 separate.settings.managerCredential375={userId:second.id};
 assert.equal(select(first.username,school,first,separate),true);
 assert.equal(select(second.username,school,second,separate),false);
 assert.equal(JSON.stringify(original._localSyncAck317),exact);
});
