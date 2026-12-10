'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness,D,copy}=require('./harness.cjs');
test('authoritative preview does not alter data, contact operation status or manufacture receipts',async()=>{
 const h=await harness(),before=JSON.stringify(h.db),review=await h.preview();
 assert.equal(review.mode,'server512');assert.equal(review.counts.rejected,1);assert.equal(review.confirmedCount,0);
 assert.equal(JSON.stringify(h.db),before);assert.deepEqual(h.requests.map(x=>x.action),['pull']);assert.equal(h.backups.length,0);
});
test('explicit phrase, school and quarantine agreement are all required before any backup/write',async()=>{
 for(const input of [{},{schoolId:'other',phrase:'استعادة نسخة الخادم',quarantineConfirmed:true},{schoolId:'SCH-SNAPSHOT489',phrase:'استعادة نسخة الخادم'}]){
  const h=await harness(),review=await h.preview(),before=JSON.stringify(h.db);
  await assert.rejects(h.api.applyServerRestore512(review.token,input),{code:'SERVER_RESTORE_CONFIRMATION_REQUIRED'});
  assert.equal(JSON.stringify(h.db),before);assert.equal(h.backups.length,0);
 }
});
for(const [name,mutate] of [
 ['wrong school',out=>({...out,schoolId:'SCH-OTHER512'})],['partial',out=>({...out,partial:true})],
 ['unfinished page',out=>({...out,hasMore:true})],['missing manager proof',out=>({...out,adminKeyVerified:false})],
 ['scoped role',out=>({...out,scoped:true})],['missing authentication',out=>({...out,accountAuthenticated:false})],
 ['different account',out=>({...out,user:{...out.user,id:'OTHER512'}})],['noninteger revision',out=>({...out,revision:1.5})],
 ['server ahead',out=>({...out,serverRevision:4})],['embedded local queue',out=>({...out,database:{...out.database,_localSyncAck317:{operations:[]}}})]
])test(name+' is refused without changing the local database',async()=>{
 const h=await harness({mutatePull:mutate}),before=JSON.stringify(h.db);await assert.rejects(h.preview());
 assert.equal(JSON.stringify(h.db),before);assert.equal(h.backups.length,0);assert.equal(h.snapshots.length,0);
});
test('server restore preserves originals in backup and replaces active state without sending or acknowledging them',async()=>{
 const h=await harness();h.db.settings.syncToken='LOCAL-PRIVATE-SYNTHETIC512';h.db.settings.localWorkspace435={version:1,authorityId:'LOCAL512'};
 h.db._localDeviceCommands326={command:{operationId:'DEVICE-OLD512',status:'Pending'}};
 const before=copy(h.db),review=await h.preview(),out=await h.apply(review);
 assert.equal(out.authoritativeRestore512,true);assert.equal(out.originalOperationsAcknowledged,0);assert.equal(out.quarantined.operations,1);
 assert.equal(h.backups[0].request.kind,'backup-server512');assert.deepEqual(h.backups[0].database._localSyncAck317,before._localSyncAck317);
 assert.equal(h.db._localSyncAck317.operations.length,0);assert.equal(h.db._localSyncAck317.groups.length,0);
 assert.deepEqual(copy(h.db._localDeviceCommands326),{});assert.equal(h.db.users[1].name,'Latest server teacher');
 assert.equal(h.db.settings.syncToken,'LOCAL-PRIVATE-SYNTHETIC512');assert.deepEqual(copy(h.db.settings.localWorkspace435),before.settings.localWorkspace435);
 assert.equal(h.db._localSyncV2.authoritativeRestore512.backupId,out.backupId);assert.equal(h.api.baseline().revision,3);
 assert.equal(h.snapshots.at(-1)._localSync302.changes.length,0);assert.equal(h.requests.some(x=>x.action==='sync_push'),false);
 const reopened=await harness({database:h.snapshots.at(-1)}),draft=await reopened.w.SchoolSyncAck317.createJournal(reopened.endpoint,{schoolId:reopened.schoolId,deviceId:'INSTALL489'},reopened.api.baseline(),reopened.db);
 assert.equal(draft.operations.length,0);assert.equal(reopened.db._localSyncAck317.operations.length,0);
});
test('ordinary approved download still retains a rejected original and local changes',async()=>{
 const h=await harness({receipt:op=>({operationId:op.operationId,status:'Failed',phase:'Failed',revision:0,payloadHash:op.payloadHash,errorCode:'BUSINESS_RULE_REJECTED',retryable:false})});
 h.remote.users[1].permissions.attendance=false;const old=JSON.stringify(h.journal),review=await h.api.previewApprovedDownload489();
 await h.api.applyApprovedDownload489(review.token);assert.equal(JSON.stringify(h.journal),old);assert.equal(h.db.users[1].permissions.attendance,true);
});
test('a missing local baseline is recoverable only by the explicit complete-server restore route',async()=>{
 const h=await harness({noBaseline:true});await assert.rejects(h.api.previewApprovedDownload489(),{code:'SYNC_BASELINE_REQUIRED'});
 const review=await h.preview();assert.equal((await h.apply(review)).ok,true);assert.equal(h.api.baseline().revision,3);
});
for(const options of [{backupFailure:true},{incompleteBackup:true}])test('backup refusal or missing native outbox proof cannot replace local work '+JSON.stringify(options),async()=>{
 const h=await harness(options),review=await h.preview(),before=copy(h.db);await assert.rejects(h.apply(review));
 assert.equal(D.operationEqual(h.db,before),true);assert.deepEqual(copy(h.db._localSyncAck317),before._localSyncAck317);
 assert.equal(h.api.baseline().revision,1);
});
test('local edit while backing up invalidates restore and keeps the newer record',async()=>{
 const h=await harness({onBackup:({db})=>db.students.push({id:'AFTER-REVIEW512',name:'Newer local edit'})}),review=await h.preview();
 await assert.rejects(h.apply(review),{code:'SNAPSHOT_REVIEW_CHANGED'});assert.equal(h.db.students[0].id,'AFTER-REVIEW512');assert.equal(h.db._localSyncAck317.operations.length,1);
});
test('server advance after backup keeps old state and a selectable saved quarantine copy',async()=>{
 let calls=0;const h=await harness({onRequest:({action})=>{if(action==='ping'&&++calls===2)throw Object.assign(Error('Server advanced'),{code:'SNAPSHOT_SERVER_CHANGED'});}}),review=await h.preview();
 await assert.rejects(h.apply(review),{code:'SNAPSHOT_SERVER_CHANGED'});assert.equal(h.db.users[1].name,'Old teacher');assert.equal(h.db._localSyncAck317.operations.length,1);
 assert.equal(h.db._localSyncV2.approvedSnapshots489[0].applied,false);
});
test('failure at native save rolls back data and exact originals; saved backup remains selectable',async()=>{
 const h=await harness({onCommit:({calls})=>{if(calls===1)throw Object.assign(Error('Synthetic disk failure'),{code:'LOCAL_SAVE_FAILED'});}}),review=await h.preview(),original=copy(h.journal);
 await assert.rejects(h.apply(review),{code:'LOCAL_SAVE_FAILED'});assert.equal(h.db.users[1].name,'Old teacher');assert.deepEqual(copy(h.db._localSyncAck317),original);
 assert.equal(h.api.baseline().revision,1);assert.equal(h.db._localSyncV2.approvedSnapshots489[0].applied,false);
});
test('a newer edit during failed persistence survives rollback and cannot become a false restore success',async()=>{
 const h=await harness({onCommit:({calls,db})=>{if(calls===1){db.students.push({id:'NEWEST512',name:'Latest local input'});throw Object.assign(Error('Lost callback'),{code:'LOCAL_SAVE_FAILED'});}}}),review=await h.preview();
 await assert.rejects(h.apply(review));assert.equal(h.db.students.some(x=>x.id==='NEWEST512'),true);assert.equal(h.db.students.some(x=>x.id==='ST-SERVER489'),false);
 assert.equal(h.db._localSyncAck317.operations.length,1);assert.equal(h.api.baseline().revision,1);
});
test('a fresh install/session mismatch invalidates the confirmed preview',async()=>{
 const h=await harness(),review=await h.preview();h.w.__workspaceEpoch='CHANGED512';await assert.rejects(h.apply(review),{code:'SNAPSHOT_REVIEW_CHANGED'});assert.equal(h.backups.length,0);
});
test('opening quarantined history cannot start automatic sending',async()=>{
 const h=await harness();h.db._localSyncV2={quarantineReviewOnly512:true};assert.equal(await h.api.run(true),false);assert.equal(h.requests.length,0);
});
test('successful durable restoration and compensation notify the local validator with the corresponding saved state',async()=>{
 const success=await harness({captureEvents:true});await success.apply(await success.preview());assert.equal(success.appliedEvents.length,1);assert.equal(success.appliedEvents[0].revision,3);
 const failed=await harness({captureEvents:true,onCommit:({calls})=>{if(calls===1)throw Object.assign(Error('First save failed'),{code:'LOCAL_SAVE_FAILED'});}});
 await assert.rejects(failed.apply(await failed.preview()));assert.equal(failed.appliedEvents.length,1);assert.equal(failed.appliedEvents[0].restorationRolledBack512,true);assert.equal(failed.appliedEvents[0].revision,1);
 assert.equal(failed.snapshots.at(-1)._localSyncV2.rollbackRestore512.backupId,failed.db._localSyncV2.approvedSnapshots489[0].backupId);
});
test('refused compensating write cannot announce a durable rollback or trigger a second unguarded save',async()=>{
 const h=await harness({captureEvents:true,onCommit:()=>{throw Object.assign(Error('Concurrent database changed'),{code:'LOCAL_SAVE_FAILED'});}});
 await assert.rejects(h.apply(await h.preview()),error=>error.repairRollbackSaveFailed461===true&&error.serverRestoreRollbackAttempted512===true);
 assert.equal(h.appliedEvents.length,0);assert.equal(h.snapshots.length,2);assert.ok(h.snapshots[1]._localSyncV2.rollbackRestore512);
 assert.equal(h.db._localSyncAck317.operations.length,1);
});
test('a separate quarantine review cannot manually download or reauthorize its old sending queue',async()=>{
 const h=await harness();h.db._localSyncV2={quarantineReviewOnly512:true};await assert.rejects(h.preview(),{code:'QUARANTINE_READ_ONLY512'});assert.equal(h.requests.length,0);
});
