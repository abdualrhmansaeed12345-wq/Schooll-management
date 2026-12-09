'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./harness.cjs');
test('saved review stays visible with zero pending operations and never changes school records',async()=>{
 const h=harness(),oldStudents=JSON.stringify(h.db.students);
 h.db.v12.tenant.requiresReview=true;
 assert.equal(await h.api.run(),false);
 assert.match(h.db.v12.tenant.status,/علامة مراجعة محفوظة/);
 assert.equal(h.db._localSyncAck317?.operations?.length||0,0);
 assert.equal(h.db.v12.tenant.requiresReview,true);
 assert.equal(JSON.stringify(h.db.students),oldStudents);
});
test('missing login baseline has a safe diagnosis without modifying school records',async()=>{
 const h=harness(),original=JSON.stringify(h.db.students);
 h.transport(async()=>{throw Object.assign(Error('No signed sync baseline for the current device'),{code:'SYNC_BASELINE_REQUIRED'});});
 assert.equal(await h.api.run(),false);
 assert.equal(h.db.v12.tenant.lastDiagnostic.title,'يلزم التحقق من أساس مزامنة هذا الجهاز');
 assert.match(h.db.v12.tenant.lastDiagnostic.solution,/لا تعِد إنشاء المدرسة/);
 assert.equal(JSON.stringify(h.db.students),original);
});
