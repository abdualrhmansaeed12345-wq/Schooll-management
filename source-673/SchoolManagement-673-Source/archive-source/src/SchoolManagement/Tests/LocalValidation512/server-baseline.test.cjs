'use strict';
// Production form/persist/rules/merge code with a synthetic trusted-response
// boundary. Ownership is granted only to the exact response object installed
// by this fixture, matching the sync adapter's ownsBaseline431 contract.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness,fixture,copy}=require('../ProfileEdits512/fixture.cjs');
const Merge=require('../../Resources/Raw/sync-merge.js');

function environment({data=fixture(),remoteData=null,revision=0}={}){
 const h=harness({data,originalPersist:true,preflight:false}),c=h.context,owned=new WeakSet();
 let known={database:copy(remoteData||c.db),revision};owned.add(known.database);
 c.__workspaceEpoch='SYNTHETIC-WORKSPACE512';c.SchoolSyncMerge=Merge;
 c.SchoolAutoSync={baseline:()=>known,ownsBaseline431:value=>owned.has(value)};
 for(const name of ['local-business-rules512','local-validation512-core','local-validation512'])h.load(name);
 return{h,c,initial:copy(c.db),get known(){return known;},response(database,nextRevision,{trusted=true}={}){known={database:copy(database),revision:nextRevision};if(trusted)owned.add(known.database);return known;},fire:name=>h.document.dispatch(name),save:reason=>c.saveDb(reason)};
}
function saveA(e){e.c.db.staff[0].phone='000512';assert.equal(e.save('Synthetic valid local A'),true);assert.equal(e.h.writes.length,1);return copy(e.c.db);}
function verifiedRemote(e,before,edit){const proposed=copy(before);edit(proposed);return e.h.rules.validate(before,proposed).database;}
function installMerged(e,base,remote){const merged=Merge.mergeAcknowledged327(base,e.c.db,remote);assert.equal(merged.ok,true,'The production incoming merge must succeed for this fixture');e.c.db=merged.database;e.c.currentUser=e.c.db.users[0];}
function rejectB(e,writeCount,expectedPhone,expectedJob){
 const originalTotal=e.initial.invoices[0].total;
 assert.throws(()=>e.save('Synthetic invalid newer invoice B'),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');
 assert.equal(e.h.writes.length,writeCount,'No invalid write reaches disk');assert.equal(e.c.db.invoices[0].total,originalTotal);
 assert.equal(e.c.db.staff[0].phone,expectedPhone,'The accepted local profile must be retained');
 if(expectedJob!==undefined)assert.equal(e.c.db.staff[0].jobTitle,expectedJob,'The verified remote edit must be retained');
}
const marker=(database,id,revision)=>({applied:true,restoreId:id,schoolId:database.settings.schoolCode,revision});

test('owned server response never blesses newer invalid live B and keeps pending valid A plus remote changes',async()=>{
 const e=environment(),base=copy(e.initial);saveA(e);e.c.db.invoices[0].total+=1;
 const remote=verifiedRemote(e,base,d=>{d.staff[0].jobTitle='Synthetic accepted remote job512';});
 installMerged(e,base,remote);e.response(remote,1);await e.fire('school-sync-applied');
 assert.equal(e.c.db.invoices[0].total,base.invoices[0].total+1,'The response event itself does not overwrite the live draft');
 rejectB(e,1,'000512','Synthetic accepted remote job512');
});
test('valid newer local B remains editable after an independent verified server response',async()=>{
 const e=environment(),base=copy(e.initial);saveA(e);e.c.db.staff[0].phone='000513';
 const remote=verifiedRemote(e,base,d=>{d.staff[0].jobTitle='Synthetic accepted remote job512';});
 installMerged(e,base,remote);e.response(remote,1);await e.fire('school-sync-applied');
 assert.equal(e.save('Synthetic valid newer local B'),true);assert.equal(e.h.writes.length,2);assert.equal(e.c.db.staff[0].phone,'000513');assert.equal(e.c.db.staff[0].jobTitle,'Synthetic accepted remote job512');
 assert.doesNotThrow(()=>e.h.rules.validate(remote,e.h.writes[1]));
});
test('an earlier Applied ACK keeps a newer edit to the same profile field for its next save',async()=>{
 const e=environment(),base=copy(e.initial),accepted=saveA(e),remote=e.h.rules.validate(base,accepted).database;
 e.c.db.staff[0].phone='000513';installMerged(e,accepted,remote);e.response(remote,1);await e.fire('school-sync-applied');
 assert.equal(e.save('Synthetic later same-field change'),true);assert.equal(e.h.writes.length,2);assert.equal(e.c.db.staff[0].phone,'000513');
 assert.doesNotThrow(()=>e.h.rules.validate(remote,e.h.writes[1]));
});
test('new db and currentUser references in the same epoch and school do not adopt an invalid draft',async()=>{
 const e=environment(),base=copy(e.initial);saveA(e);e.c.db.invoices[0].total+=1;
 e.c.db=copy(e.c.db);e.c.currentUser=e.c.db.users[0];await e.fire('pointerdown');await e.fire('school:session');
 const remote=verifiedRemote(e,base,d=>{d.staff[0].jobTitle='Synthetic accepted remote job512';});
 installMerged(e,base,remote);e.response(remote,1);await e.fire('school-sync-applied');rejectB(e,1,'000512','Synthetic accepted remote job512');
});
test('an unowned response and matching restore marker cannot approve a live invalid invoice',async()=>{
 const e=environment();saveA(e);e.c.db.invoices[0].total+=1;
 const claimed=copy(e.c.db);e.response(claimed,1,{trusted:false});e.c.db._localSyncV2={authoritativeRestore512:marker(e.c.db,'UNOWNED-RESTORE512',1)};
 assert.equal(e.c.SchoolLocalValidation512.adoptServerState(),false);await e.fire('school-sync-applied');rejectB(e,1,'000512');
});
test('a historical restore marker present at startup cannot discard a later valid pending local edit',async()=>{
 const prior=environment(),accepted=saveA(prior),oldMarker=marker(prior.initial,'RESTORE-OLD512',4);
 accepted._localSyncV2={authoritativeRestore512:oldMarker};
 const e=environment({data:accepted,remoteData:prior.initial,revision:4});e.c.db.invoices[0].total+=1;
 await e.fire('school-sync-applied');rejectB(e,0,'000512');assert.deepEqual(copy(e.c.db._localSyncV2.authoritativeRestore512),oldMarker);
});
test('a new verified restore marker establishes only the owned server image as the comparison baseline',async()=>{
 const e=environment(),base=copy(e.initial),acceptedA=saveA(e);
 const remote=verifiedRemote(e,base,d=>{d.staff[0].jobTitle='Synthetic authoritative restored job512';});
 e.c.db=copy(remote);e.c.currentUser=e.c.db.users[0];e.c.db._localSyncV2={authoritativeRestore512:marker(e.c.db,'RESTORE-NEW512',7)};
 e.c.db.invoices[0].total+=1;e.response(remote,7);const originalKnown=copy(e.known.database);await e.fire('school-sync-applied');
 rejectB(e,1,base.staff[0].phone,'Synthetic authoritative restored job512');assert.deepEqual(copy(e.known.database),originalKnown,'The trusted response must not be rewritten');
 assert.equal(acceptedA.staff[0].phone,'000512','The independent previous local snapshot remains intact');
});
test('a new restore marker with the wrong revision cannot reset valid pending local work',async()=>{
 const e=environment(),base=copy(e.initial);saveA(e);e.c.db.invoices[0].total+=1;
 e.response(base,7);e.c.db._localSyncV2={authoritativeRestore512:marker(e.c.db,'RESTORE-WRONG-REV512',8)};
 await e.fire('school-sync-applied');rejectB(e,1,'000512');
});
test('repeating an already consumed verified restore marker preserves work saved after that restoration',async()=>{
 const e=environment(),base=copy(e.initial),remote=verifiedRemote(e,base,d=>{d.staff[0].jobTitle='Synthetic authoritative restored job512';});
 e.c.db=copy(remote);e.c.currentUser=e.c.db.users[0];e.c.db._localSyncV2={authoritativeRestore512:marker(e.c.db,'RESTORE-ONCE512',7)};e.response(remote,7);await e.fire('school-sync-applied');
 saveA(e);await e.fire('school-sync-applied');e.c.db.invoices[0].total+=1;
 rejectB(e,1,'000512','Synthetic authoritative restored job512');
});
