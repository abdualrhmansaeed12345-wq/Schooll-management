'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{harness,D,copy}=require('../ServerRestore512/harness.cjs');
test('older server restoration is available only in explicit review after a fresh encrypted rollback backup',async()=>{
 const h=await harness(),original=copy(h.db._localSyncAck317);
 h.api.rememberLogin(h.base,5,{schoolId:h.schoolId,endpoint:h.endpoint});
 await assert.rejects(h.api.previewApprovedDownload489(),{code:'SNAPSHOT_NOT_COMPLETE'});
 const review=await h.preview();
 assert.equal(review.previousRevision,5);assert.equal(review.revision,3);assert.equal(review.olderServerRestore568,true);
 await assert.rejects(h.apply(review),{code:'OLDER_SERVER_RESTORE_CONFIRMATION_REQUIRED568'});
 assert.equal(h.backups.length,0);
 const out=await h.api.applyServerRestore512(review.token,{schoolId:h.schoolId,phrase:'استعادة نسخة الخادم',quarantineConfirmed:true,olderRevisionConfirmed568:true});
 assert.equal(out.ok,true);assert.equal(out.originalOperationsAcknowledged,0);
 assert.deepEqual(h.backups[0].database._localSyncAck317,original);
 assert.equal(h.api.baseline().revision,3);assert.equal(h.db._localSyncAck317.operations.length,0);
 assert.equal(h.requests.some(x=>x.action==='sync_push'),false);
});
test('older server restoration without completed backup retains newer local base and queue',async()=>{
 const h=await harness({incompleteBackup:true});h.api.rememberLogin(h.base,5,{schoolId:h.schoolId,endpoint:h.endpoint});
 const before=copy(h.db),review=await h.preview();
 await assert.rejects(h.api.applyServerRestore512(review.token,{schoolId:h.schoolId,phrase:'استعادة نسخة الخادم',quarantineConfirmed:true,olderRevisionConfirmed568:true}));
 assert.equal(h.api.baseline().revision,5);assert.deepEqual(copy(h.db._localSyncAck317),before._localSyncAck317);assert(D.operationEqual(h.db,before));
});
