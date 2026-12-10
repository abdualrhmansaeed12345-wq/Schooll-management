'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../ProfileEdits512/fixture.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
const clone=x=>structuredClone(x);
function fixture(){
 const source=Q.fee('update').canonical;
 source.settings.schoolCode='SYNTHETIC734';
 source.v12.auditChain=[];
 source._localSyncAck317={operations:[{operationId:'OP-SYNTHETIC734',status:'Rejected',payloadJson:'original immutable payload'}],groups:[]};
 return P.harness({data:clone(source)});
}
function changeFee(h){h.context.SchoolFeeSettings292.saveDefinition(h.data,h.context.currentUser,{...h.data.feePlans[0],amount:1400});return h.context.saveDb('Synthetic fee update734');}
for(const table of ['feeSettingsAudit292','operationLedger'])test('missing checked '+table+' history is restored before the next fee save without rewriting originals',()=>{
 const h=fixture(),before=clone(h.data.v12[table]),queue=h.data._localSyncAck317,original=JSON.stringify(queue);
 h.data.v12[table]=h.data.v12[table].slice(1);
 assert.doesNotThrow(()=>changeFee(h));
 assert.deepEqual(clone(h.data.v12[table].filter(r=>before.some(x=>x.id===r.id))),before);
 assert.equal(h.data._localSyncAck317,queue);assert.equal(JSON.stringify(queue),original);
 assert.equal(h.data.feePlans[0].amount,1400);
 assert.equal(h.writes.length,1);
});
test('fee audit recovery keeps new entries and is idempotent',()=>{
 const h=fixture(),saved=clone(h.data.v12.feeSettingsAudit292),audit={id:'FEE-AUDIT-NEW734',recordId:'FUTURE734'};
 h.data.v12.feeSettingsAudit292=[h.data.v12.feeSettingsAudit292[1],audit];
 h.context.SchoolLocalValidation512.prepareAuditHistory(h.data);
 assert.deepEqual(clone(h.data.v12.feeSettingsAudit292),[...saved,audit]);
 const once=clone(h.data.v12.feeSettingsAudit292);h.context.SchoolLocalValidation512.prepareAuditHistory(h.data);
 assert.deepEqual(clone(h.data.v12.feeSettingsAudit292),once);
});
test('a changed historical fee audit is retained for rejection, never silently replaced',()=>{
 const h=fixture();h.data.v12.feeSettingsAudit292[0].after.amount=999;
 h.context.SchoolLocalValidation512.prepareAuditHistory(h.data);
 assert.equal(h.data.v12.feeSettingsAudit292[0].after.amount,999);
 assert.throws(()=>changeFee(h),/سجل تدقيق الرسوم السابق ثابت/);
 assert.equal(h.writes.length,0);
});
for(const foreign of ['object','actor','school','epoch'])test('missing history cannot be restored into a different '+foreign+' context',()=>{
 const h=fixture(),target=foreign==='object'?clone(h.data):h.data;
 target.v12.feeSettingsAudit292=[];
 if(foreign==='actor')h.context.currentUser={...h.context.currentUser,id:'FOREIGN734'};
 if(foreign==='school')target.settings.schoolCode='FOREIGN734';
 if(foreign==='epoch')h.context.__workspaceEpoch=777;
 h.context.SchoolLocalValidation512.prepareAuditHistory(target);
 assert.deepEqual(clone(target.v12.feeSettingsAudit292),[]);
});
test('duplicate or invalid audit identities do not qualify for automatic history recovery',()=>{
 for(const invalid of [null,{id:''},{id:{}},{id:NaN},{id:false}]){
  const h=fixture(),row=h.data.v12.feeSettingsAudit292[1];
  h.data.v12.feeSettingsAudit292=invalid?[row,invalid]:[row,row];
  const before=clone(h.data.v12.feeSettingsAudit292);
  h.context.SchoolLocalValidation512.prepareAuditHistory(h.data);
  assert.deepEqual(clone(h.data.v12.feeSettingsAudit292),before);
 }
});
