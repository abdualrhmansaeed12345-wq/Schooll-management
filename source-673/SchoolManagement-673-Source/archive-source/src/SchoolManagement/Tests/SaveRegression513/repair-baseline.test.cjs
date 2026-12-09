'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,D,copy}=require('./repair-fixture.cjs');

test('a verified period cancellation advances the local guard baseline without an echo or forged ACK',async()=>{
 const h=await fixture(),out=await h.cancel();
 assert.equal(out.acknowledged,false);assert.equal(out.replacements,0);assert.equal(out.localCommit.repairCommitted461,true);
 assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);assert.equal(h.original.status,'Skipped');assert.equal(h.original.repairKind326,'CancelledData461');
 assert.deepEqual(copy(h.journal.operations.map(h.A.wireOperation)),h.originalWires);
 assert.deepEqual(copy(h.journal.repairAudit461[0].originals.map(h.A.wireOperation)),h.originalWires);
 h.local.staff[0].phone='000513';assert.equal(h.save(),true);
 assert.equal(h.userWrites.length,1);assert.equal(h.local.staff[0].phone,'000513');assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);
});

test('an unrelated unvalidated edit present during cancellation is never adopted as checked data',async()=>{
 const h=await fixture(),total=h.local.invoices[0].total;h.local.invoices[0].total=total+1;
 await h.cancel();h.local.staff[0].phone='000514';
 assert.throws(()=>h.save(),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.equal(h.userWrites.length,0);
 assert.equal(h.local.invoices[0].total,total);assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);
 h.local.staff[0].phone='000514';assert.equal(h.save(),true);
});

test('replaying the repair event cannot bless a newer invalid edit and does not undo later accepted work',async()=>{
 const h=await fixture();await h.cancel();h.local.staff[0].phone='000515';assert.equal(h.save(),true);
 const total=h.local.invoices[0].total;h.local.invoices[0].total=total+1;h.fire('school-sync-applied');
 assert.throws(()=>h.save(),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');
 assert.equal(h.local.invoices[0].total,total);assert.equal(h.local.staff[0].phone,'000515');assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);
});

test('a native failure keeps the pre-repair baseline and the recoverable retirement; retry adopts only after a confirmed commit',async()=>{
 let failed=false;
 const h=await fixture({onCommit:({journal})=>{if(!failed&&journal.operations[0].status==='Skipped'){failed=true;throw Object.assign(Error('Synthetic disk failure513'),{code:'LOCAL_SAVE_FAILED'});}}});
 await assert.rejects(()=>h.cancel(),/Synthetic disk failure513/);assert.equal(h.original.status,'Rejected');assert.equal(Array.isArray(h.local.periodTimes),false);
 assert.equal(h.journal.repairIntent461.phase,'ServerRetired');assert.equal(h.journal.repairAudit461.length,0);
 h.local.staff[0].phone='000516';assert.equal(h.save(),true); // Unchanged legacy state is not a new conversion.
 await h.cancel();h.local.staff[0].phone='000517';assert.equal(h.save(),true);assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);
});

test('a user edit during native storage invalidates the repair and is not accepted as its baseline',async()=>{
 let changed=false;
 const h=await fixture({onCommit:({local,journal})=>{if(!changed&&journal.operations[0].status==='Skipped'){changed=true;local.invoices[0].total+=1;}}});
 await assert.rejects(()=>h.cancel(),error=>['SYNC_REPAIR_CHANGED','SYNC_REPAIR_SAVE_CHANGED'].includes(error.code));
 assert.equal(h.original.status,'Rejected');assert.equal(h.journal.repairIntent461.phase,'ServerRetired');
 assert.throws(()=>h.save(),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.equal(h.userWrites.length,0);assert.equal(Array.isArray(h.local.periodTimes),false);
});

test('ordinary sync events and a fabricated repair marker do not authorize reverting rejected business data',async()=>{
 const h=await fixture();h.local.periodTimes=copy(h.base.periodTimes);h.local._localSyncV2={reviewedRepair513:{applied:true,revision:1}};h.fire('school-sync-applied');
 assert.throws(()=>h.save(),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.equal(Array.isArray(h.local.periodTimes),false);assert.equal(h.original.status,'Rejected');
});

test('the committed remote field cannot be overwritten by tampering with a diagnostic read or stale event',async()=>{
 const h=await fixture();await h.cancel();
 const proof=h.api.reviewedCommit513?.();if(proof?.changes?.length)proof.changes[0].after={corrupt:true};
 h.local.periodTimes[0].start='10:00';h.fire('school-sync-applied');
 assert.throws(()=>h.save(),error=>error.code==='LOCAL_BUSINESS_RULE_REJECTED');assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);assert.equal(h.userWrites.length,0);
});

test('a changed school session during native storage cannot publish a reviewed local checkpoint',async()=>{
 let changed=false;const h=await fixture({onCommit:({context,journal})=>{if(!changed&&journal.operations[0].status==='Skipped'){changed=true;context.__workspaceEpoch='REPLACED-SYNTHETIC513';}}});
 await assert.rejects(()=>h.cancel(),error=>error.code==='SESSION_CHANGED');assert.equal(h.api.reviewedCommit513(),null);
 assert.equal(h.original.status,'Rejected');assert.equal(h.journal.repairIntent461.phase,'ServerRetired');assert.equal(h.userWrites.length,0);
});

test('a newer remote revision after review prevents retirement and leaves the original local baseline',async()=>{
 const h=await fixture(),review=await h.review();h.updateRemote(data=>{data.staff[0].phone='REMOTE513';});
 await assert.rejects(()=>h.apply(review.token),error=>error.code==='REPAIR_SERVER_CHANGED');assert.equal(h.decisions.size,0);assert.equal(h.original.status,'Rejected');assert.equal(h.api.reviewedCommit513(),null);
 h.local.staff[0].phone='000518';assert.equal(h.save(),true);assert.equal(Array.isArray(h.local.periodTimes),false);
});

test('a fabricated commit token is rejected before mutation and cannot acquire a trusted repair delta',async()=>{
 const h=await fixture(),before=copy(h.local),writes=h.disk.length;
 await assert.rejects(()=>h.api.commitRepair461({database:h.local,user:h.user,journal:h.journal,schoolId:h.base.settings.schoolCode,endpoint:h.base.settings.syncUrl,remote:copy(h.base),candidate:copy(h.base),revision:1,serverRevision:1,validate:()=>true,stage:()=>{throw Error('A fabricated witness must never stage');},rollback:()=>true,repairProof513:{}}),error=>error.code==='SYNC_REPAIR_UNPROVEN513');
 assert.deepEqual(copy(h.local),before);assert.equal(h.disk.length,writes);assert.equal(h.api.reviewedCommit513(),null);
});

test('a real repair preserves a concurrent accepted remote collection without treating local drafts as its rows',async()=>{
 const h=await fixture();h.updateRemote(data=>{data.syntheticAcceptedCollection513=[{id:'REMOTE-ROW513',value:'accepted'}];});
 await h.cancel();assert.equal(h.local.syntheticAcceptedCollection513[0].value,'accepted');
 // A subsequent ordinary valid form edit must not replay the restored shape.
 h.local.staff[0].phone='000519';assert.equal(h.save(),true);assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);
});

test('failure to dispatch a display event cannot roll back a committed repair or leave the next form on its stale baseline',async()=>{
 const h=await fixture(),dispatch=h.document.dispatchEvent;
 h.document.dispatchEvent=event=>{if(event.type==='school-sync-applied')throw Object.assign(Error('Synthetic display failure513'),{code:'DISPLAY_FAILED513'});return dispatch(event);};
 const out=await h.cancel();assert.equal(out.localCommit.repairCommitted461,true);assert.equal(out.localCommit.localValidationRefreshPending513,true);
 assert.equal(h.original.status,'Skipped');assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);
 assert.equal(h.journal.repairIntent461,undefined);assert.equal(h.journal.repairAudit461.length,1);
 assert.equal(h.disk.at(-1)._localSyncAck317.operations[0].status,'Skipped');
 h.local.staff[0].phone='000520';assert.equal(h.save(),true);assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);
});

test('a display listener throwing after local adoption cannot undo the acknowledged native correction',async()=>{
 const h=await fixture();h.document.addEventListener('school-sync-applied',()=>{throw Object.assign(Error('Synthetic late display failure513'),{code:'DISPLAY_FAILED513'});});
 const out=await h.cancel();assert.equal(out.localCommit.repairCommitted461,true);assert.equal(h.original.status,'Skipped');
 h.local.staff[0].phone='000521';assert.equal(h.save(),true);assert.deepEqual(copy(h.local.periodTimes),h.base.periodTimes);
});
