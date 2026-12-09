'use strict';
// Exercise the full loaded coordinator. Only the native storage boundary is
// synthetic; its receipts, lost callback and concurrent edits are controlled.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../..'),D=require(path.join(root,'Resources/Raw/operation-delta250.js'));
const source=fs.readFileSync(path.join(root,'Resources/Raw/admin-auto-sync.js'),'utf8');
function harness(options={}){
 const endpoint='https://fixture.invalid/api/sync',schoolId='SCH-REPAIR461',storage=new Map(),snapshots=[],timers=new Map();
 const user={id:'ADMIN-461',username:'administrator',role:'admin',active:true};
 const base={settings:{schoolCode:schoolId,syncUrl:endpoint,theme:'blue'},users:[user],students:[{id:'ST-461',name:'Server value'}],invoices:[{id:'INV-461',amount:100}],v12:{tenant:{revision:1,registered:true}}};
 const database=structuredClone(base);database.students[0].name='Rejected value';database.settings.theme='bad';database.invoices.push({id:'INV-UNSENT',amount:50});
 const journal=database._localSyncAck317={operations:[{operationId:'OP-461',payloadHash:'exact-original',status:'Rejected'}],groups:[{id:'GROUP-461',operationIds:['OP-461'],completed:false}],repair461:{id:'REPAIR-461',serverConfirmed:true}};
 let calls=0,sequence=0,serial=0,staged=0;
 const window={db:database,currentUser:user,SchoolDelta250:D,navigator:{onLine:true},addEventListener(){},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},__schoolNativeHost:true,__schoolNativeInstallationId:'DEVICE-461',__schoolNativeSaveGeneration:0,__schoolNativeSaveSeq:0,
 SchoolSyncProfileCore:{config:db=>({endpoint:db.settings.syncUrl,schoolId:db.settings.schoolCode,token:''}),schoolValid:()=>true,assertResponse:({database:db},cfg)=>{if(db.settings.schoolCode!==cfg.schoolId)throw Object.assign(Error('wrong school'),{code:'SCHOOL_MISMATCH'});}},
 SchoolRolePermissions292Core:{isSystemAdmin:u=>u?.role==='admin'&&u?.active!==false}};
 const document={readyState:'loading',hidden:false,addEventListener(){},getElementById(){return null;},querySelector(){return null;}};
 const context=vm.createContext({window,document,structuredClone,console,Date,performance,setTimeout:(f,n)=>{const id=++serial;timers.set(id,{f,n});return id;},clearTimeout:id=>timers.delete(id),setInterval:()=>0,clearInterval(){}});
 vm.runInContext(source,context,{filename:'admin-auto-sync.js'});
 const api=window.SchoolAutoSync;api.rememberLogin(base,1,{endpoint,schoolId});
 window.v139NativeSaveJson=json=>{
  ++sequence;window.__schoolNativeSaveGeneration=sequence;window.__schoolNativeSaveSeq=sequence;window.__schoolNativeSaveDispatchedGeneration=sequence;window.__schoolNativeSavePending=true;window.__schoolNativeSaveFailed=false;
  // The real native bridge embeds the staged baseline into the same payload.
  snapshots.push(JSON.parse(api.prepareLocalJson(json)));return true;
 };
 window.SchoolOfflineData={committed:async()=>{
  ++calls;await options.onCommit?.({window,database,journal,api,calls,snapshots});
  window.__schoolNativeSavePending=false;window.__schoolNativeSaveFailed=false;
  window.__schoolNativeSaveAck={ok:true,current:true,generation:window.__schoolNativeSaveGeneration,seq:window.__schoolNativeSaveSeq};
 }};
 const remote=structuredClone(base),candidate=D.uploadSnapshot346(database);candidate.students[0].name='Corrected value';candidate.settings.theme='green';
 const request={database,user,endpoint,schoolId,journal,remote,candidate,revision:2,serverRevision:2,
 validate:phase=>journal.operations[0].payloadHash==='exact-original'&&journal.operations[0].status===(phase==='before'?'Rejected':'Skipped')&&options.validate?.(phase)!==false,
 stage:()=>{++staged;const owner={op:journal.operations[0],group:journal.groups[0]};owner.op.status='Skipped';owner.op.repairKind326='CorrectedData461';owner.group.completed=true;return owner;},
 rollback:owner=>{if(owner?.op!==journal.operations[0]||owner.op.status!=='Skipped')return false;owner.op.status='Rejected';delete owner.op.repairKind326;owner.group.completed=false;return true;}};
 return{window,api,database,journal,base,request,snapshots,storage,timers,calls:()=>calls,staged:()=>staged,run:()=>api.commitRepair461(request)};
}
test('repair stores candidate, original journal, remote baseline and revision in one native snapshot',async()=>{
 const h=harness(),out=await h.run();assert.equal(out.repairCommitted461,true);assert.equal(out.journalCommitted317,true);assert.equal(h.snapshots.length,1);
 const disk=h.snapshots[0];assert.equal(disk.students[0].name,'Corrected value');assert.equal(disk.invoices.length,2);assert.equal(disk._localSync302.baseDatabase.students[0].name,'Server value');assert.equal(disk._localSync302.revision,2);assert.equal(disk._localSyncAck317.operations[0].status,'Skipped');assert.equal(disk._localSyncAck317.operations[0].payloadHash,'exact-original');assert.equal(h.api.baseline().revision,2);assert.equal(h.api.localWritesWaiting402(),false);assert.equal(h.api.diagnostics326().skippedCount,0);
});
test('native save failure restores old local data, original journal and old baseline',async()=>{
 const h=harness({onCommit:({calls})=>{if(calls===1)throw Object.assign(Error('disk failure'),{code:'LOCAL_SAVE_FAILED'});}});
 await assert.rejects(h.run(),{code:'LOCAL_SAVE_FAILED'});assert.equal(h.database.students[0].name,'Rejected value');assert.equal(h.database.settings.theme,'bad');assert.equal(h.database.invoices.length,2);assert.equal(h.journal.operations[0].status,'Rejected');assert.equal(h.api.baseline().revision,1);assert.equal(h.snapshots.at(-1)._localSync302.revision,1);assert.equal(h.snapshots.at(-1)._localSyncAck317.operations[0].status,'Rejected');assert.equal(h.journal.repair461.serverConfirmed,true);assert.equal(h.api.localWritesWaiting402(),false);
});
test('a later edit and row created during the storage wait survive correction rollback',async()=>{
 const h=harness({onCommit:({database,calls})=>{if(calls===1){database.students[0].name='Newest user edit';database.invoices.push({id:'INV-LATEST',amount:75});}}});
 await assert.rejects(h.run(),{code:'SYNC_REPAIR_SAVE_CHANGED'});assert.equal(h.database.students[0].name,'Newest user edit');assert.equal(h.database.settings.theme,'bad');assert.equal(h.database.invoices.length,3);assert.equal(h.journal.operations[0].status,'Rejected');assert.equal(h.api.baseline().revision,1);assert.equal(h.snapshots.at(-1).students[0].name,'Newest user edit');
});
test('lost callback and failure of rollback storage remain explicit and preserve recovery intent',async()=>{
 const h=harness({onCommit:()=>{throw Object.assign(Error('callback unavailable'),{code:'LOCAL_SAVE_TIMEOUT'});}});
 await assert.rejects(h.run(),e=>e.code==='LOCAL_SAVE_TIMEOUT'&&e.repairRollbackSaveFailed461===true);assert.equal(h.database.students[0].name,'Rejected value');assert.equal(h.journal.operations[0].status,'Rejected');assert.equal(h.journal.repair461.serverConfirmed,true);assert.equal(h.api.localWritesWaiting402(),false);
});
test('replacement of the school session during save cannot overwrite the new workspace',async()=>{
 let replacement;const h=harness({onCommit:({window,calls})=>{if(calls===1){replacement={settings:{schoolCode:'SCH-OTHER461',syncUrl:'https://other.invalid/api/sync'},students:[{id:'OTHER',name:'Keep'}]};window.db=replacement;window.currentUser={id:'OTHER-USER',username:'other',role:'admin'};}}});
 await assert.rejects(h.run(),{code:'SESSION_CHANGED'});assert.equal(h.window.db,replacement);assert.equal(replacement.students[0].name,'Keep');assert.equal(h.snapshots.length,1);
});
test('a changed immutable original during the native wait rolls back instead of reporting success',async()=>{
 const h=harness({onCommit:({journal,calls})=>{if(calls===1)journal.operations[0].payloadHash='changed';}});
 await assert.rejects(h.run(),{code:'SYNC_REPAIR_CHANGED'});assert.equal(h.database.students[0].name,'Rejected value');assert.equal(h.journal.operations[0].payloadHash,'changed');assert.equal(h.api.baseline().revision,1);
});
for(const [label,alter,code]of [
 ['nonadmin',h=>h.window.currentUser.role='teacher','SESSION_CHANGED'],
 ['inactive administrator',h=>h.window.currentUser.active=false,'SESSION_CHANGED'],
 ['wrong endpoint',h=>h.request.endpoint='https://other.invalid/api/sync','SYNC_REPAIR_INVALID'],
 ['wrong school',h=>h.request.schoolId='SCH-OTHER461','SYNC_REPAIR_INVALID'],
 ['absent journal',h=>{h.request.journal=undefined;delete h.database._localSyncAck317;},'SYNC_REPAIR_INVALID'],
 ['malformed journal',h=>h.journal.groups=null,'SYNC_REPAIR_INVALID'],
 ['stale revision',h=>h.request.revision=0,'SYNC_REPAIR_BASE_CHANGED'],
 ['unsafe revision',h=>h.request.revision=Number.MAX_SAFE_INTEGER+1,'SYNC_REPAIR_INVALID'],
 ['live candidate',h=>h.request.candidate=h.database,'SYNC_REPAIR_INVALID'],
 ['remote from another school',h=>h.request.remote.settings.schoolCode='SCH-OTHER461','SCHOOL_MISMATCH'],
 ['changed original before staging',h=>h.journal.operations[0].payloadHash='changed','SYNC_REPAIR_CHANGED']
])test(label+' is rejected before a staged mutation or native write',async()=>{const h=harness();alter(h);await assert.rejects(h.run(),{code});assert.equal(h.staged(),0);assert.equal(h.snapshots.length,0);assert.equal(h.database.students[0].name,'Rejected value');assert.equal(h.api.localWritesWaiting402(),false);});
test('failed staged validation restores metadata and retains the original pending local data',async()=>{
 const h=harness({validate:phase=>phase!=='staged'});await assert.rejects(h.run(),{code:'SYNC_REPAIR_CHANGED'});assert.equal(h.journal.operations[0].status,'Rejected');assert.equal(h.database.students[0].name,'Rejected value');assert.equal(h.api.baseline().revision,1);
});
test('two concurrent repair commits cannot stage against the same journal',async()=>{
 let release,entered;const waiting=new Promise(resolve=>entered=resolve);const h=harness({onCommit:async({calls})=>{if(calls===1){entered();await new Promise(resolve=>release=resolve);}}});
 const first=h.run();await waiting;await assert.rejects(h.run(),{code:'SYNC_REPAIR_BUSY'});release();assert.equal((await first).repairCommitted461,true);assert.equal(h.staged(),1);
});
test('one permission edit emits one field delta, without other users or the whole database',()=>{
 const base={settings:{schoolCode:'SCH-DELTA461'},students:Array.from({length:1000},(_,i)=>({id:'ST-'+i,name:'Synthetic '+i})),users:Array.from({length:200},(_,i)=>({id:'USER-'+i,permissions:Object.fromEntries(Array.from({length:250},(_,j)=>['right'+j,j%2===0]))}))};
 const local=D.copy(base);local.users[73].permissions.right3=true;const changes=D.diff(base,local);assert.equal(changes.length,1);assert.deepEqual(changes[0].path,['users',{id:'USER-73'},'permissions','right3']);assert.equal(changes[0].before,false);assert.equal(changes[0].after,true);assert(Buffer.byteLength(JSON.stringify(changes))<250);assert.deepEqual(D.apply(base,changes),local);
});
