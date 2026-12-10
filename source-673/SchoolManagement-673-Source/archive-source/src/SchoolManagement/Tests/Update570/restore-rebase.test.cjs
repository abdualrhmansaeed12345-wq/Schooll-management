'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{harness,D,copy}=require('../ServerRestore512/harness.cjs');
const R=require('../../Resources/Raw/server-restore512-core.js');
function identity(h){return {schoolId:h.schoolId,endpoint:h.endpoint,userId:h.user.id};}
function agreement(h){return {schoolId:h.schoolId,phrase:R.phrase,quarantineConfirmed:true,olderRevisionConfirmed568:true,preserveLocal570:true};}
async function setup(options={}){
 const h=await harness({...options,mutatePull:out=>({...out,database:copy(h.base)})});
 h.api.rememberLogin(h.base,9,{schoolId:h.schoolId,endpoint:h.endpoint});
 // Actual original journal produced against the pre-restore confirmed revision.
 const j=await h.w.SchoolSyncAck317.createJournal(h.endpoint,{schoolId:h.schoolId,deviceId:'INSTALL489',userId:h.user.id},{database:h.base,revision:9},h.db);
 for(const o of j.operations){o.status='Rejected';o.lastError={code:'SYNC_CURSOR_AHEAD',message:'أساس العملية غير صالح.'};}
 h.db._localSyncAck317=j;
 return h;
}
test('restored older server base: keep ALL local fields, archive original operation and create new journal with server revision',async()=>{
 const h=await setup();
 const original=copy(h.db._localSyncAck317),before=copy(h.db);
 const review=await h.api.previewRestoreRebase570();
 assert.equal(review.rebase570,true);assert.equal(review.previousRevision,9);assert.equal(review.revision,3);assert(review.localChangeCount>0);
 await assert.rejects(h.api.applyServerRestore512(review.token,{...agreement(h),preserveLocal570:false}),{code:'RESTORE_REBASE_CONFIRMATION_REQUIRED570'});
 const out=await h.api.applyServerRestore512(review.token,agreement(h));
 assert.equal(out.preservedLocal570,true);assert.equal(out.originalOperationsAcknowledged,0);
 assert(D.operationEqual(h.db,before));assert.deepEqual(h.backups[0].database._localSyncAck317,original);
 assert.equal(h.api.baseline().revision,3);assert.equal(h.db._localSyncAck317.operations.length,0);
 const fresh=await h.w.SchoolSyncAck317.createJournal(h.endpoint,{schoolId:h.schoolId,deviceId:'INSTALL489',userId:h.user.id},h.api.baseline(),h.db);
 assert(fresh.operations.length>0);assert(fresh.operations.every(o=>o.baseRevision===3&&!original.operations.some(old=>old.operationId===o.operationId)));
 assert(D.operationEqual(D.apply(h.base,fresh.groups.flatMap(g=>g.changes)),before));
 assert.equal(h.requests.some(x=>x.action==='sync_push'),false);
});
test('restored cursor repair fails closed if encrypted backup is incomplete',async()=>{
 const h=await setup({incompleteBackup:true}),before=copy(h.db),review=await h.api.previewRestoreRebase570();
 await assert.rejects(h.api.applyServerRestore512(review.token,agreement(h)));
 assert.equal(h.api.baseline().revision,9);assert.deepEqual(copy(h.db._localSyncAck317),before._localSyncAck317);assert(D.operationEqual(h.db,before));
});
test('restored cursor repair accepts replay of exact pending snapshot only, not divergent data or license',async()=>{
 const h=await setup(),local=copy(h.db);
 const remote=copy(h.base);remote.students=[{id:'P570',classId:'C1',name:'Synthetic pupil'}];
 const b=copy(remote),v=copy(remote);v.v6StudentClassSnapshot={P570:'C1'};
 const j=await h.w.SchoolSyncAck317.createJournal(h.endpoint,{schoolId:h.schoolId,deviceId:'INSTALL489',userId:h.user.id},{database:b,revision:9},v);
 v._localSyncAck317=j;
 assert.equal(R.rebase570(v,b,{database:b,revision:3},3,identity(h),D).mode,'replay');
 const bad=copy(b);bad.students[0].name='Another server edit';assert.throws(()=>R.rebase570(v,bad,{database:bad,revision:3},3,identity(h),D),{code:'RESTORE_REBASE_REVIEW_REQUIRED570'});
 const license=copy(b);license.v12.schoolLicenseUsage={licenseId:'DIFFERENT',licenseUsed:1};assert.throws(()=>R.rebase570(v,license,{database:license,revision:3},3,identity(h),D),{code:'RESTORE_REBASE_REVIEW_REQUIRED570'});
 assert.throws(()=>R.rebase570(v,{...b,settings:{...b.settings,schoolCode:'SCH-FOREIGN'}},null,3,identity(h),D),{code:'RESTORE_REBASE_REVIEW_REQUIRED570'});
 assert(D.operationEqual(h.db,local));
});
