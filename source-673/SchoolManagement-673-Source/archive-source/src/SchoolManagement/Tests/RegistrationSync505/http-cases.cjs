'use strict';
const crypto=require('node:crypto'),assert=require('node:assert/strict'),F=require('./fixtures.cjs');
module.exports=async function(h){
 const {copy,post,check,D}=h,evidence={ok:false,scenarios:[],coverage:['real prior-year close','immutable failed operation recovery','second device','idempotency','financial guard negatives']};
 const school=()=> 'SCH-QA505'+crypto.randomBytes(7).toString('hex').toUpperCase();
 const equal=(a,b)=>JSON.stringify(h.canonical(a))===JSON.stringify(h.canonical(b));
 async function prepare(name,f){
  const row={name,ok:false};evidence.scenarios.push(row);
  const auth=await h.imported(copy(f.before),school()),initial=await post({...auth.a,action:'pull'});
  check(initial.ok&&initial.revision===1,name+' starts with imported original');
  const operations=h.wires(f.input.changes,initial.revision);check(operations.length===1,name+' original atomic operation fits one group');
  return {row,f,auth,initial,operations,wire:JSON.stringify(operations)};
 }
 const cases=[
  await prepare('management automatic installments',F.management()),
  await prepare('electronic parentId siblings',F.electronic({parentIds:true}))
 ];
 const messages=['إصدار خطة الأقساط يجب أن يتزايد مع التعديل المحلي.','أثر التسجيل غير مطابق: discount'];
 if(h.hasBaselineBackend){
  for(let i=0;i<cases.length;i++){
   const s=cases[i],old=await post({...s.auth.a,action:'sync_push',operations:s.operations});
   check(old.ok&&old.rejectedOperations?.some(x=>x.errorCode==='BUSINESS_RULE_REJECTED'&&x.message===messages[i]),s.row.name+' accepted Release60 reproduces exact reported rejection');
   const stored=await post({...s.auth.a,action:'sync_status',operationIds:s.operations.map(x=>x.operationId)});
   check(stored.ok&&stored.operations.every(x=>x.status==='Failed'&&x.revision===0&&!x.retryable),s.row.name+' rejection remains a failed receipt, never an ACK');
   const unchanged=await post({...s.auth.b,action:'pull'});check(unchanged.revision===s.initial.revision&&equal(unchanged.database.invoices,s.initial.database.invoices)&&equal(unchanged.database.v12.installmentPlans,s.initial.database.v12.installmentPlans),s.row.name+' failed original has no financial side effects');
   s.row.baselineRejection=messages[i];
  }
  await h.upgradeBackend();
 }
 async function accepted(s){
  if(s.row.baselineRejection){const status=await post({...s.auth.a,action:'sync_status',operationIds:s.operations.map(x=>x.operationId)});check(status.ok&&status.operations.every(x=>x.status==='Failed'&&x.revision===0&&x.retryable===true&&x.guardRetryVersion346===1),s.row.name+' repaired server offers original-ID retry without issuing ACK');}
  const out=await post({...s.auth.a,action:'sync_push',operations:JSON.parse(s.wire)});
  check(out.ok&&!(out.rejectedOperations||[]).length,s.row.name+' exact original passes every business guard');
  const status=await post({...s.auth.a,action:'sync_status',operationIds:s.operations.map(x=>x.operationId)});
  check(status.ok&&status.operations.length===s.operations.length&&status.operations.every(x=>x.status==='Applied'&&x.revision>0),s.row.name+' original ACK durably stored');
  const second=await post({...s.auth.b,action:'pull'}),db=second.database;
  check(second.ok&&second.revision>s.initial.revision,s.row.name+' second device receives new revision');
  for(const key of ['invoices','enrollments','openingBalances'])check(equal(db[key],s.f.db[key]),s.row.name+' exact '+key+' on second device');
  for(const key of ['installmentPlans','yearClosings','journalEntries','journalLines'])check(equal(db.v12[key],s.f.db.v12[key]),s.row.name+' exact '+key+' on second device');
  check(equal(db.students.map(x=>x.id).sort(),s.initial.database.students.map(x=>x.id).sort()),s.row.name+' historical student identities unchanged');
  const retry=await post({...s.auth.a,action:'sync_push',operations:JSON.parse(s.wire)}),last=await post({...s.auth.b,action:'pull'});
  check(retry.ok&&!(retry.rejectedOperations||[]).length&&last.revision===second.revision&&equal(last.database,db),s.row.name+' repeated original has no duplicate registration, payment or revision');
  assert.equal(JSON.stringify(s.operations),s.wire);s.row.originalHashes=s.operations.map(x=>({id:x.operationId,sha256:x.payloadHash}));s.row.ok=true;
 }
 for(const s of cases)await accepted(s);
 for(const [name,options]of [
  ['electronic automatic installments',{autoInstallments:true}],
  ['electronic guardian links',{links:true}],
  ['cancelled sibling excluded',{cancelledSibling:{cancelled:true}}],
  ['dated cancellation excluded',{cancelledSibling:{cancelledAt:'2026-10-01T00:00:00Z'}}],
  ['non-sibling merit discount retained',{parentIds:true,merit:true}]
 ])await accepted(await prepare(name,F.electronic(options)));
 for(const [name,make,mutate]of [
  ['tampered invoice discount',()=>F.electronic({parentIds:true}),f=>{f.db.invoices.find(x=>x.id===f.out.invoice.id).discount++;}],
  ['tampered invoice total',()=>F.electronic({parentIds:true}),f=>{f.db.invoices.find(x=>x.id===f.out.invoice.id).total++;}],
  ['invalid plan version',()=>F.management(),f=>{f.db.v12.installmentPlans[0].version=0;}],
  ['changed installment amount',()=>F.management(),f=>{f.db.v12.installmentPlans[0].schedule[0].amountCents++;}]
 ]){
  const f=make();mutate(f);f.input.changes=D.diff(f.before,f.db);const s=await prepare(name,f),out=await post({...s.auth.a,action:'sync_push',operations:s.operations});
  check(out.ok&&out.rejectedOperations?.some(x=>x.errorCode==='BUSINESS_RULE_REJECTED'),name+' remains rejected');
  const second=await post({...s.auth.b,action:'pull'});check(second.revision===s.initial.revision&&equal(second.database,s.initial.database),name+' rejection leaves all prior records intact');s.row.ok=true;
 }
 evidence.ok=evidence.scenarios.every(x=>x.ok);return evidence;
};
