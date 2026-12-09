'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),vm=require('node:vm'),fs=require('node:fs');
const S=process.env.SCHOOL_REVIEW518_ROOT||path.resolve(__dirname,'../..'),F=require(path.join(S,'Tests/StaffSync509/fixture.cjs')),D=require(path.join(S,'Resources/Raw/operation-delta250.js')),B=require(path.join(S,'Resources/Raw/local-business-rules512.js')),Merge=require(path.join(S,'Resources/Raw/sync-merge.js'));
const copy=structuredClone;
function env({authenticated=false,role=null}={}){
 const full=F.fixture({legacyAssignment:true}),listeners={},writes=[],errors=[],owned=new WeakSet();let known=null;
 const c=vm.createContext({structuredClone,queueMicrotask:cb=>cb(),console,setTimeout,clearTimeout});c.window=c;c.globalThis=c;
 c.db=copy(full);if(!authenticated)c.db.users=role?[{id:'PORTAL518',role,active:true}]:[];
 c.currentUser=authenticated?c.db.users[0]:role?c.db.users[0]:null;c.__workspaceEpoch='SYNTHETIC-BOOT518';
 c.document={readyState:'complete',addEventListener:(n,cb)=>(listeners[n]??=[]).push(cb)};c.addEventListener=(n,cb)=>(listeners['window:'+n]??=[]).push(cb);
 c.SchoolDelta250=D;c.SchoolLocalBusinessRules512=B;c.SchoolSyncMerge=Merge;c.SchoolPortalCore={isPortal:u=>['parent','teacher','driver','student'].includes(u?.role)};
 c.SchoolAutoSync={baseline:()=>known,ownsBaseline431:x=>owned.has(x)};c.SchoolSaveFeedback={rejected:message=>errors.push(message)};
 c.schoolV8Persist=()=>{c.SchoolLocalValidation512.beforeWrite(c.db);writes.push(copy(c.db));return true;};c.saveDb=reason=>c.schoolV8Persist(reason);
 function remote(data,revision=1,trusted=true){known={database:copy(data),revision};if(trusted)owned.add(known.database);return known;}
 if(authenticated)remote(full,1);
 for(const name of ['local-validation512-core.js','local-validation512.js'])vm.runInContext(fs.readFileSync(path.join(S,'Resources/Raw',name),'utf8'),c,{filename:name});
 function fire(name='school:session'){for(const cb of listeners[name]||[])cb({});}
 function login({data=copy(full),receipt=data,revision=2,trusted=true,notify=true}={}){c.db=data;c.currentUser=data.users[0];remote(receipt,revision,trusted);if(notify)fire();}
 return {c,full,writes,errors,remote,fire,login};
}
for(const prior of [null,'parent','teacher','driver'])test('owned authentication rebases '+(prior||'pre-login')+' actor image without inventing users',()=>{
 const h=env({role:prior});h.login();h.c.db.staff[0].phone='SYNTHETIC-A518';assert.equal(h.c.saveDb('Checked staff edit after authentication'),true);assert.equal(h.writes.length,1);assert.deepEqual(h.c.db.users,h.full.users);
 h.c.db.staff[0].phone='SYNTHETIC-B518';assert.equal(h.c.saveDb('Second edit without logout'),true);assert.equal(h.writes.length,2);assert.deepEqual(h.c.db.invoices,h.full.invoices);
});
test('pre-save capture recovers a completed login even when session event was missed',()=>{
 const h=env();h.login({notify:false});h.fire('pointerdown');h.c.db.staff[0].phone='CAPTURE518';assert.equal(h.c.saveDb('Captured login'),true);assert.equal(h.writes.length,1);
});
test('a locally fabricated admin and unowned response cannot manufacture an authorized baseline',()=>{
 const h=env();h.login({trusted:false});h.c.db.staff[0].phone='UNOWNED518';assert.throws(()=>h.c.saveDb('Must reject'),/حساب منفذ سياسة الطلاب غير موجود/);assert.equal(h.writes.length,0);
});
test('same-named current account cannot borrow another school authenticated image',()=>{
 const h=env(),receipt=copy(h.full);receipt.settings.schoolCode='SCH-OTHER518';receipt.v12.tenant={schoolId:'SCH-OTHER518'};h.login({receipt});h.c.db.staff[0].phone='WRONG-SCHOOL518';assert.throws(()=>h.c.saveDb('Must reject'));assert.equal(h.writes.length,0);
});
test('owned authentication cannot bless an unvalidated live invoice modification',()=>{
 const h=env(),live=copy(h.full);live.invoices[0].total+=123;h.login({data:live,receipt:h.full});assert.throws(()=>h.c.saveDb('Forged invoice after login'));assert.equal(h.writes.length,0);assert.deepEqual(h.c.db.invoices,h.full.invoices);
});
test('replacing the same principal objects cannot reset the last checked image',()=>{
 const h=env({authenticated:true}),next=copy(h.c.db);next.invoices[0].total+=456;h.c.db=next;h.c.currentUser=next.users[0];h.fire();assert.throws(()=>h.c.saveDb('Unvalidated replacement'));assert.equal(h.writes.length,0);assert.deepEqual(h.c.db.invoices,h.full.invoices);
});
test('a checked offline edit and immutable queue survive manager to parent to manager',()=>{
 const h=env({authenticated:true});h.c.db.staff[0].phone='OFFLINE518';h.c.saveDb('First checked edit');const checked=copy(h.c.db);
 checked._localSyncAck317={operations:[{operationId:'ORIGINAL518',payloadHash:'synthetic-fixed',payloadJson:'exact-original-fixture',status:'Pending'}]};
 h.c.currentUser=null;h.fire();const portal=copy(h.full);portal.users=[{id:'PARENT518',role:'parent',active:true}];h.c.db=portal;h.c.currentUser=portal.users[0];h.fire();
 h.login({data:checked,receipt:h.full,revision:2});h.c.db.staff[0].jobTitle='Checked job518';assert.equal(h.c.saveDb('Second checked edit'),true);assert.equal(h.c.db.staff[0].phone,'OFFLINE518');assert.equal(h.writes.length,2);assert.deepEqual(h.c.db._localSyncAck317,checked._localSyncAck317);
});
test('an older owned server revision cannot reset a newer checked baseline at login',()=>{
 const h=env({authenticated:true});h.remote(h.full,5);h.fire('school-sync-applied');h.c.currentUser=null;h.fire();const stale=copy(h.full);stale.staff[0].phone='OLD';h.login({receipt:stale,revision:4});assert.equal(h.c.SchoolLocalValidation512.state().serverRevision,5);h.c.db.staff[0].phone='NEW';assert.equal(h.c.saveDb('After stale response'),true);
});
test('real concurrent edits still raise a conflict instead of silently granting save',()=>{
 const h=env({authenticated:true});h.c.db.staff[0].phone='LOCAL';h.c.saveDb('Local checked edit');const local=copy(h.c.db),remote=copy(h.full);remote.staff[0].phone='REMOTE';h.c.currentUser=null;h.fire();h.login({data:local,receipt:remote,revision:2});assert.equal(h.c.SchoolLocalValidation512.state().reviewRequired,true);assert.throws(()=>h.c.saveDb('Conflict stays blocked'),e=>e.code==='LOCAL_VALIDATION_SERVER_CONFLICT');assert.equal(h.writes.length,1);
});
test('principal mutation inside a save remains rejected before any disk write',()=>{
 const h=env({authenticated:true});const original=h.c.schoolV8Persist;h.c.schoolV8Persist=function(){h.c.currentUser.id='FORGED518';return original();};h.c.SchoolLocalValidation512.install();h.c.db.staff[0].phone='EDIT';assert.throws(()=>h.c.saveDb('Principal changed mid-save'));assert.equal(h.writes.length,0);
});
