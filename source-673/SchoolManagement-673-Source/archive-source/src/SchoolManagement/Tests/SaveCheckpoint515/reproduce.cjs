'use strict';
const path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict');
const root=path.resolve(process.env.SCHOOL_SOURCE515||path.join(__dirname,'../qa515-input/SchoolManagement_Source514'));
const {harness,fixture,copy}=require(path.join(root,'Tests/ProfileEdits512/fixture.cjs'));
const Merge=require(path.join(root,'Resources/Raw/sync-merge.js'));
function environment(){
 const h=harness({data:fixture(),originalPersist:true,preflight:false}),c=h.context,owned=new WeakSet();
 let known={database:copy(c.db),revision:0},frame=null;owned.add(known.database);
 c.__workspaceEpoch='SYNTHETIC-SAVE515';c.SchoolSyncMerge=Merge;
 c.SchoolAutoSync={baseline:()=>known,ownsBaseline431:v=>owned.has(v),acknowledgedCheckpoint515:()=>frame};
 for(const name of ['local-business-rules512','local-validation512-core','local-validation512'])h.load(name);
 return {h,c,initial:copy(c.db),response(database,revision,anchor=null,{trusted=true}={}){const before=known;known={database:copy(database),revision};if(trusted)owned.add(known.database);frame=anchor?{token:{},before:before.database,predicted:copy(anchor),priorRevision:before.revision,remote:known.database,revision}:null;return known;},fire:()=>h.document.dispatch('school-sync-applied')};
}
for(const newer of ['same-field','different-field'])test('save remains available after earlier ACK while a newer '+newer+' operation is already saved',async()=>{
 const e=environment(),{c,h}=e,original=copy(e.initial);
 c.db.staff[0].phone='0005151';assert.equal(c.saveDb('Synthetic first saved profile change'),true);const first=copy(c.db);
 if(newer==='same-field')c.db.staff[0].phone='0005152';else c.db.staff[0].jobTitle='Synthetic second saved job515';
 assert.equal(c.saveDb('Synthetic later saved profile change'),true);
 const remote=h.rules.validate(original,first).database;
 const merged=Merge.mergeAcknowledged327(first,c.db,remote);assert.equal(merged.ok,true,'Existing sync can rebase the later local edit against the acknowledged first image');
 c.db=merged.database;c.currentUser=c.db.users[0];e.response(remote,1,first);await e.fire();
 assert.equal(c.SchoolLocalValidation512.state().reviewRequired,false,'A confirmed earlier local save is not a concurrent remote conflict');
 c.db.staff[0].phone='0005153';assert.equal(c.saveDb('Synthetic third save without logout'),true);
 assert.equal(h.writes.length,3);assert.equal(c.db.staff[0].phone,'0005153');
 assert.deepEqual(copy(original.invoices),copy(c.db.invoices),'Historical financial rows are untouched');
});
test('plain response without acknowledged projection cannot release a real same-field conflict',async()=>{
 const e=environment(),{c,h}=e;c.db.staff[0].phone='LOCAL515';c.saveDb('Synthetic local change');
 const remote=copy(e.initial);remote.staff[0].phone='OTHER-DEVICE515';e.response(remote,1);await e.fire();
 assert.equal(c.SchoolLocalValidation512.state().reviewRequired,true);
 assert.throws(()=>c.saveDb('Must not overwrite concurrent remote edit'),e=>e.code==='LOCAL_VALIDATION_SERVER_CONFLICT');assert.equal(h.writes.length,1);
});
test('unowned response with matching fake checkpoint cannot approve an invalid financial draft',async()=>{
 const e=environment(),{c,h}=e;const before=copy(c.db);c.db.invoices[0].total+=7;e.response(c.db,1,before,{trusted:false});await e.fire();
 assert.throws(()=>c.saveDb('Invalid financial draft'),e=>e.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.equal(h.writes.length,0);assert.equal(c.db.invoices[0].total,before.invoices[0].total);
});
test('valid checkpoint preserves newer saved profile but never blesses an unsaved financial mutation',async()=>{
 const e=environment(),{c,h}=e,original=copy(c.db);c.db.staff[0].phone='A515';c.saveDb('First');const first=copy(c.db);c.db.staff[0].phone='B515';c.saveDb('Second');
 const remote=h.rules.validate(original,first).database;c.db.invoices[0].total+=9;const merged=Merge.mergeAcknowledged327(first,c.db,remote);assert.ok(merged.ok);c.db=merged.database;c.currentUser=c.db.users[0];
 e.response(remote,1,first);await e.fire();assert.equal(c.SchoolLocalValidation512.state().reviewRequired,false);
 assert.throws(()=>c.saveDb('Invalid new invoice'),e=>e.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.equal(h.writes.length,2);assert.equal(c.db.staff[0].phone,'B515');assert.equal(c.db.invoices[0].total,original.invoices[0].total);
});
test('repeated ACK event cannot discard an edit saved after its first delivery',async()=>{
 const e=environment(),{c,h}=e,base=copy(c.db);c.db.staff[0].phone='A515';c.saveDb('First');const first=copy(c.db),remote=h.rules.validate(base,first).database;
 e.response(remote,1,first);await e.fire();c.db.staff[0].phone='B515';c.saveDb('Second');await e.fire();c.db.staff[0].phone='C515';assert.equal(c.saveDb('Third'),true);assert.equal(c.db.staff[0].phone,'C515');assert.equal(h.writes.length,3);
});
