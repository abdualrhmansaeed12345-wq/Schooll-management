'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {harness,copy}=require('../AutoSync493/harness.cjs');

test('automatic conflict recovery keeps a local cash account when no common baseline exists',async()=>{
 const h=harness({remember:false});
 h.db.v12.tenant.registered=false;
 const remote=copy(h.db);
 h.db.financialAccounts=[{id:'local-cash',name:'Cash',openingBalance:0}];
 h.transport(async action=>{
  assert.equal(action,'pull');
  return {ok:true,schoolId:h.db.settings.schoolCode,revision:2,database:remote};
 });
 assert.equal(await h.api.resolveConflict('merge'),false);
 assert.equal(h.db.financialAccounts[0].id,'local-cash');
 assert.equal(h.db.v12.tenant.requiresReview,true);
 assert.equal(h.db.v12.tenant.revision,1);
 assert.equal(h.writes.length,0);
});

test('a stale remote head cannot roll back a local account during conflict review',async()=>{
 const h=harness(),remote=copy(h.db);
 h.db.financialAccounts=[{id:'local-bank',name:'Bank'}];
 h.transport(async()=>({ok:true,schoolId:h.db.settings.schoolCode,revision:0,database:remote}));
 await assert.rejects(h.api.resolveConflict('merge'),{code:'SYNC_CURSOR_AHEAD'});
 assert.equal(h.db.financialAccounts[0].id,'local-bank');
 assert.equal(h.writes.length,0);
});

test('a local preparation failure reports its stage and code on the normal sync screen',async()=>{
 const h=harness();
 h.transport(async()=>{throw Object.assign(Error('تعذّرت قراءة صفحة محلية'),{code:'LOCAL_RECORD_PAGE_UNAVAILABLE725',backgroundTask:'journal368'});});
 assert.equal(await h.api.run(true),false);
 const diagnostic=h.db.v12.tenant.lastDiagnostic;
 assert.match(diagnostic.title,/على الجهاز/);
 assert.match(diagnostic.cause,/journal368 \/ LOCAL_RECORD_PAGE_UNAVAILABLE725/);
});
