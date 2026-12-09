'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const {harness,D,copy}=require('./harness.cjs'),batch=require('../../Resources/Raw/operation-batch305.js'),fixture=require('./journal-fixture.cjs');

test('browser restore fixture contains two real queued originals, one pending and one rejected, preserved by authoritative restore',async()=>{
 fixture.verifyOrder(path.resolve(__dirname,'../../Resources/Raw'));
 const h=await harness();h.w.SchoolOperationBatch305=batch;
 h.base.students.push({id:'STUDENT512',name:'اسم الطالب المعتمد سابقًا'});
 h.db.students.push({id:'STUDENT512',name:'تعديل الطالب المرفوض محليًا'});
 h.api.rememberLogin(h.base,1,{endpoint:h.endpoint,schoolId:h.schoolId});
 const journal=await fixture.create(h.w.SchoolSyncAck317,h.endpoint,{schoolId:h.schoolId,deviceId:'INSTALL489'},{database:h.base,revision:1},h.db);
 assert.equal(journal.operations.length,2);assert.equal(journal.groups.length,2);
 assert.deepEqual(copy(journal.operations.map(op=>op.status).sort()),['Pending','Rejected']);
 assert.deepEqual(copy(journal.operations.map(op=>op.entityType).sort()),['students','users']);
 assert.equal(new Set(journal.operations.map(op=>op.operationId)).size,2);
 let projected=copy(h.base);
 for(const [index,op] of journal.operations.entries()){
  assert.equal(crypto.createHash('sha256').update(op.payloadJson).digest('hex'),op.payloadHash);
  assert.deepEqual(JSON.parse(op.payloadJson),copy(op.payload));
  assert.deepEqual(copy(journal.groups[index].operationIds),[op.operationId]);
  assert.deepEqual(copy(journal.groups[index].changes),copy(op.payload.changes));
  assert.ok(op.payload.changes.every(change=>change.path[0]===op.entityType));
  projected=D.apply(projected,op.payload.changes);
 }
 assert.equal(D.operationEqual(projected,h.db),true);
 // Preserve the harness's journal identity, as native backup closes over it.
 Object.assign(h.journal,journal);const original=copy(h.journal);
 const review=await h.preview();assert.equal(review.counts.pending,1);assert.equal(review.counts.rejected,1);assert.equal(review.counts.operations,2);
 const result=await h.apply(review);assert.equal(result.quarantined.operations,2);assert.equal(result.originalOperationsAcknowledged,0);
 assert.deepEqual(h.backups[0].database._localSyncAck317,original);assert.equal(h.db._localSyncAck317.operations.length,0);
});
