'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict'),{test}=require('node:test');
const H=require('./fixtures.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),root=path.resolve(__dirname,'../..'),copy=x=>structuredClone(x);
const fixturePath=path.join(root,'Tests/Sync461/rejected-workflow.test.cjs'),raw=fs.readFileSync(fixturePath,'utf8'),prefix=raw.slice(0,raw.indexOf("\ntest("));
const oldBatch=fs.readFileSync(require('../Release764/references.cjs').reference(path.join(root,'artifacts/Regression450-20261028/Before/Resources/Raw/operation-batch305.js'),'batch442'),'utf8'),newBatch=fs.readFileSync(path.join(root,'Resources/Raw/operation-batch305.js'),'utf8');
let source=prefix.replace("const A=window.SchoolSyncAck317,journal=","vm.runInNewContext("+JSON.stringify(oldBatch)+",ctx,{filename:'operation-batch305-old449.js'});const A=window.SchoolSyncAck317,journal=");
source=source.replace("local._localSyncAck317=journal;","local._localSyncAck317=journal;vm.runInNewContext("+JSON.stringify(newBatch)+",ctx,{filename:'operation-batch305-450.js'});");
const mod={exports:{}};new Function('require','module','exports','__dirname','__filename',source+"\nmodule.exports=fixture;")(require,mod,mod.exports,path.dirname(fixturePath),fixturePath);const fixture=mod.exports;
async function legacy(options={}){
 const ctx=H.context(),seed=H.seed();seed.settings.schoolCode='SCH-REPAIRAB';const after=await H.profile(ctx,seed,'girls'),f=await fixture({...options,setup:d=>Object.assign(d,copy(seed)),change:d=>Object.assign(d,copy(after))});
 assert.equal(f.journal.groups.length,5);let revision=1;
 for(const g of f.journal.groups){
  const o=f.journal.operations.find(x=>x.operationId===g.operationIds[0]);let error;
  try{ctx.SchoolNativeApi337.validate(H.packet(ctx,f.current,D.apply(f.current,g.changes),'old-group'));if(g.changes.some(c=>c.path[0]==='settings'&&c.path.slice(1).some(n=>['schoolCode','syncToken','fixedSecurityCode','syncUrl','syncApiUrl','syncV6'].includes(n))))error={code:'LOCAL_CONNECTION_FIELD',message:'حقول اتصال الجهاز ليست تغييرات مدرسة.'};}catch(e){error={code:'BUSINESS_RULE_REJECTED',message:e.message};}
  if(error){o.lastError={...error,retryable:false};Object.assign(f.receipts.get(o.operationId),{errorCode:error.code,message:error.message});}
  else {o.status='Acknowledged';g.completed=true;o.serverRevision=++revision;Object.assign(f.receipts.get(o.operationId),{status:'Applied',phase:'Applied',revision,errorCode:null,message:null});f.update(d=>Object.assign(d,D.apply(d,g.changes)));}
 }
 f.setKnown(f.current,revision);const corrected=await H.profile(ctx,f.local,'girls',options.unchanged?{}:{values:{name:'Corrected synthetic school',phone:'+1000000450'}});
 for(const k of Object.keys(corrected))if(!k.startsWith('_local'))f.local[k]=corrected[k];return{...f,ctx};
}
test('legacy449 profile rejection requires all failed mirrors in reviewed correction; accepted defaults remain untouched',async()=>{
 const f=await legacy(),failedCount=f.journal.operations.filter(o=>o.status==='Rejected').length,old=copy(f.journal.operations.map(f.A.wireOperation)),accepted=f.journal.operations.filter(o=>o.status==='Acknowledged'),review=await f.A.reviewRejected461(f.original.operationId,'correct','Correct saved profile after upgrade',f.send);
 if(process.env.EXPECT_UNFIXED450==='1'){assert.equal(review.operationIds.length,1);const outcome=await f.A.applyRepair461(review.token,{},f.send),pending=f.journal.groups.filter(g=>!g.completed&&g.operationIds.some(id=>f.journal.operations.find(o=>o.operationId===id)?.status==='Pending'));assert(outcome.replacements);assert.throws(()=>f.ctx.SchoolNativeApi337.validate(H.packet(f.ctx,f.current,D.apply(f.current,pending[0].changes),'old-repair')),/سياسة الطلاب مختلف/);return;}
 assert.equal(review.operationIds.length,failedCount);const outcome=await f.A.applyRepair461(review.token,{},f.send);assert.equal(outcome.retired,failedCount);assert.equal(outcome.acknowledged,false);
 assert(accepted.every(o=>o.status==='Acknowledged'));assert.deepEqual(copy(f.journal.operations.slice(0,5).map(f.A.wireOperation)),old);
 const groups=f.journal.groups.filter(g=>!g.completed);assert.equal(groups.length,1);assert(groups[0].changes.some(c=>c.path[0]==='settings'&&c.path[1]==='schoolProfile'));assert(groups[0].changes.some(c=>c.path[0]==='v12'&&c.path[1]==='schoolProfile'));
 assert.doesNotThrow(()=>f.ctx.SchoolNativeApi337.validate(H.packet(f.ctx,f.current,D.apply(f.current,groups[0].changes),'corrected')));assert(f.journal.operations.filter(o=>o.status==='Pending').every(o=>o.serverRevision===null&&!old.some(p=>p.operationId===o.operationId)));
});
for(const state of ['Prepared','Applied','wrong hash','retryable','not found','different school','different intent'])test('legacy profile review preserves uncertain or different scope: '+state,async()=>{
 if(process.env.EXPECT_UNFIXED450==='1')return;const f=await legacy(),sibling=f.journal.operations.filter(o=>o.status==='Rejected')[1],wire=copy(f.journal.operations.map(f.A.wireOperation)),r=f.receipts.get(sibling.operationId);
 if(state==='Prepared')Object.assign(r,{phase:'Prepared',status:'Prepared',revision:1});if(state==='Applied')Object.assign(r,{phase:'Applied',status:'Applied',revision:1});if(state==='wrong hash')r.payloadHash='0'.repeat(64);if(state==='retryable')r.retryable=true;if(state==='not found')Object.assign(r,{status:'NotFound',phase:null});if(state==='different school')f.journal.schoolId='SCH-OTHER450';
 if(state==='different intent'){const next=await H.profile(f.ctx,f.local,'boys',{values:{name:'Other profile intent'}}),ctx=H.context();vm.runInContext(oldBatch,ctx);const extra=await H.journal(ctx,f.local,next,{schoolId:f.journal.schoolId,deviceId:f.journal.deviceId},f.journal.operations[0].baseRevision);f.journal.groups.push(...extra.groups);f.journal.operations.push(...extra.operations);}
 await assert.rejects(()=>f.A.reviewRejected461(f.original.operationId,'correct','Correct saved profile after upgrade',f.send));assert.equal(f.decisions.size,0);assert.deepEqual(copy(f.journal.operations.slice(0,wire.length).map(f.A.wireOperation)),wire);
});

test('lost retirement response and old local backup recover exact legacy profile decision without a second retirement',async()=>{
 const f=await legacy({lostRetireResponse:true,unchanged:true});let review=await f.A.reviewRejected461(f.original.operationId,'correct','Correct saved profile after upgrade',f.send);
 await assert.rejects(()=>f.A.applyRepair461(review.token,{},f.send),/response lost/);assert.equal(f.decisions.size,1);delete f.journal.repairIntent461;
 review=await f.A.reviewRejected461(f.original.operationId,'correct','Correct saved profile after upgrade',f.send);assert.equal(review.recovering,true);
 await f.A.applyRepair461(review.token,{},f.send);assert.equal(f.decisions.size,1);assert(f.events.includes('sync_repair_status461'));
});
for(const invalid of ['wrong hash','Prepared','NotFound'])test('accepted legacy profile witness requires exact durable Applied receipt: '+invalid,async()=>{
 const f=await legacy(),g=f.journal.groups.find(g=>g.completed&&g.changes.some(c=>['settings','v12'].includes(c.path[0])&&c.path[1]==='schoolProfile'));assert(g);const op=f.journal.operations.find(o=>o.operationId===g.operationIds[0]),r=f.receipts.get(op.operationId);
 if(invalid==='wrong hash')r.payloadHash='0'.repeat(64);else r.status=r.phase=invalid;
 await assert.rejects(()=>f.A.reviewRejected461(f.original.operationId,'correct','Correct saved profile after upgrade',f.send),e=>e.code==='REPAIR_EFFECT_UNRESOLVED');assert.equal(f.decisions.size,0);assert.equal(op.status,'Acknowledged');
});

test('explicit resave of unchanged intended legacy profile rebuilds only proven split defect',async()=>{
 const f=await legacy({unchanged:true}),before=copy(D.uploadSnapshot346(f.local)),review=await f.A.reviewRejected461(f.original.operationId,'correct','Resave correct policy after450 update',f.send);
 const result=await f.A.applyRepair461(review.token,{},f.send);assert.equal(result.acknowledged,false);assert(result.replacements>0);assert(D.equal(D.uploadSnapshot346(f.local),before));
 const groups=f.journal.groups.filter(g=>!g.completed);assert.equal(groups.length,1);assert.doesNotThrow(()=>f.ctx.SchoolNativeApi337.validate(H.packet(f.ctx,f.current,D.apply(f.current,groups[0].changes),'same-intent')));
});
