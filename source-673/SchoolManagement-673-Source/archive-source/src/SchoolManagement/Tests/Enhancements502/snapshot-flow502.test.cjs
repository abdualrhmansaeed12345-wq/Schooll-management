'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness,D}=require('./snapshot-harness502.cjs');
test('native pre-backup flush and durable review commit complete in order',async()=>{
 const h=await harness({onBackup:async({api})=>assert.equal(await api.flushLocal400(),true)}),r=await h.preview();
 const out=await h.apply(r);assert.equal(out.ok,true);assert.equal(h.snapshots.length,3);
 assert.equal(h.snapshots[0].users[1].name,'Old teacher');assert.equal(h.snapshots[1]._localSyncV2.approvedSnapshots489[0].applied,false);
 assert.equal(h.snapshots[2].users[1].name,'Latest server teacher');assert.equal(h.api.baseline().revision,3);
});
test('rejected local operations survive the complete native flush and download',async()=>{
 const h=await harness({receipt:(_op,row)=>({...row,status:'Failed',phase:'Failed',revision:0,code:'BUSINESS_RULE_REJECTED',message:'Synthetic rejection'}),onBackup:async({api})=>api.flushLocal400()}),r=await h.preview();
 const out=await h.apply(r);assert.equal(out.pendingCount,1);assert.equal(h.journal.operations.length,1);
 assert.deepEqual(structuredClone(h.journal.operations.map(h.w.SchoolSyncAck317.wireOperation)),h.originals);assert.equal(h.journal.groups[0].completed,false);
});
test('failed native pre-backup save leaves business and journal unchanged',async()=>{
 const h=await harness({onBackup:async({api})=>api.flushLocal400(),onCommit:async()=>{throw Error('Synthetic disk failure');}}),r=await h.preview(),before=structuredClone(h.db);
 await assert.rejects(h.apply(r),/Synthetic disk failure/);assert.equal(D.operationEqual(h.db,before),true);
 assert.equal(h.api.baseline().revision,1);assert.equal(h.db._localSyncV2?.approvedSnapshots489,undefined);assert.equal(h.api.state().running,false);
});
test('missing native reply times out without applying and a late receipt is ignored',async()=>{
 const h=await harness();let request;h.w.location={set href(url){request=h.api.snapshotNativeRequest489(new URL(url).searchParams.get('id'));}};
 const r=await h.preview(),before=structuredClone(h.db),applying=h.apply(r);const rejected=assert.rejects(applying,{code:'SNAPSHOT_BACKUP_TIMEOUT'});
 for(let i=0;i<30&&!request;i++)await new Promise(resolve=>setImmediate(resolve));assert.ok(request);
 const timer=[...h.timers.values()].find(x=>x.n===300000);assert.ok(timer);timer.f();await rejected;
 assert.equal(h.api.completeSnapshotNative489(request.id,{ok:true}),false);assert.equal(h.api.state().running,false);
 assert.equal(D.operationEqual(h.db,before),true);assert.equal(h.snapshots.length,0);assert.equal(h.api.baseline().revision,1);
});
