'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Q=require('../Update534/fixture.cjs');
const H=require('../Inventory495/harness.cjs');
const C=require('../../Resources/Raw/recurring-expenses534-core.js');
const U=require('../../Resources/Raw/school-uniform555-core.js');
const I=require('../../Resources/Raw/inventory-management292-core.js');
const copy=structuredClone;

test('unposted due can change amount and date in its month while history/audit replay remains authoritative',()=>{
 const d=Q.fixture();Q.define(d);Q.schedule(d);const original=copy(d),id='RENT534:2026-11';
 Q.run(d,'adjustDue',{dueId:id,amount:120000,dueDate:'2026-11-25'});
 assert.equal(d.recurringDues534.find(x=>x.id===id).amountCents,12000000);
 assert.equal(d.recurringDues534.find(x=>x.id===id).dueDate,'2026-11-25');
 assert.equal(d.v12.operationLedger.length,original.v12.operationLedger.length+1);
 assert.deepEqual(d.v12.operationLedger.slice(0,original.v12.operationLedger.length),original.v12.operationLedger);
});
test('a due may be deleted without touching paid / voucher / audit data and cannot reappear on rescheduling',()=>{
 const d=Q.fixture();Q.define(d);Q.schedule(d);const id='RENT534:2026-11',before=copy(d);
 Q.run(d,'deleteDue',{dueId:id,reason:'استحقاق مكرر تمت مراجعته'});
 const row=d.recurringDues534.find(x=>x.id===id);
 assert(row.deletedAt&&row.active===false);
 assert(!C.report(d,d.users[0]).dues.some(x=>x.id===id));
 assert.deepEqual(d.v12.operationLedger.slice(0,before.v12.operationLedger.length),before.v12.operationLedger);
 assert.deepEqual(d.financialVouchers,before.financialVouchers);
 Q.schedule(d);assert.equal(d.recurringDues534.filter(x=>x.id===id).length,1);
});
test('cannot delete recognized or historically allocated due, even if a payment was cancelled',()=>{
 for(const mode of ['recognized','paid']){const d=Q.fixture();Q.define(d);Q.schedule(d);const id='RENT534:2026-11';
  if(mode==='recognized')Q.recognize(d);else Q.pay(d,[['2026-11',1000]]);
  const before=copy(d);assert.throws(()=>C.apply(d,d.users[0],Q.command('deleteDue',{dueId:id,reason:'محاولة غير مصرح بها'})),/قيد|سداد/);
  assert.deepEqual(d,before);
 }
});
test('invalid due edits and deletion requests leave ledger and data unchanged',()=>{
 for(const cmd of [Q.command('adjustDue',{dueId:'MISSING',amount:12}),Q.command('deleteDue',{dueId:'RENT534:2026-11',reason:'no'}),Q.command('adjustDue',{dueId:'RENT534:2026-11',amount:10,dueDate:'2026-12-01'})]){
 const d=Q.fixture();Q.define(d);Q.schedule(d);const before=copy(d);assert.throws(()=>C.apply(d,d.users[0],cmd));assert.deepEqual(d,before);
 }
});
test('grade uniform policy uses existing guarded inventory definitions with audit and no duplicate components',()=>{
 const f=H.fixture();f.db.gradeLevels292=[{id:'GRADE1',name:'الأول الابتدائي',active:true}];const b=copy(f.db);
 const r=U.save(f.db,f.actor,{gradeId:'GRADE1',price:16000,components:['قميص','بنطال','حزام']});
 assert.equal(r.components.length,3);assert.equal(r.parent?.salePrice,16000);
 f.validate(f.packet(b,f.db));
 const previous=copy(f.db);U.save(f.db,f.actor,{gradeId:'GRADE1',price:17000,components:['قميص','بنطال']});
 f.validate(f.packet(previous,f.db));
 assert.equal(U.details(f.db,'GRADE1').components.length,2);
 assert.equal(f.db.schoolSupplies.find(x=>x.name==='حزام').active,false);
 assert.equal(f.db.schoolSupplies.filter(x=>x.id===r.parent.id).length,1);
});
test('uniform cannot spoof grade, price, permissions, or mutate audited history on invalid input',()=>{
 const f=H.fixture();f.db.gradeLevels292=[{id:'GRADE2',name:'الثاني الابتدائي',active:true}];
 for(const input of [{gradeId:'G-ABSENT',price:1,components:['زي']},{gradeId:'GRADE2',price:-1,components:['زي']},{gradeId:'GRADE2',price:500,components:['قميص','قميص']},{gradeId:'GRADE2',price:200,components:[]}]){
  const before=copy(f.db);assert.throws(()=>U.save(f.db,f.actor,input));assert.deepEqual(f.db,before);
 }
});
test('service item is a non-stock catalog entry and cannot create a stock-reservation invoice',()=>{
 const f=H.fixture(),b=copy(f.db),row=I.itemSave(f.db,f.actor,{id:'SERVICE555',name:'خدمة طباعة شعار',sku:'SV555',type:'service',salePrice:500});
 assert.equal(row.type,'service');assert.equal(row.reorderLevel,0);f.validate(f.packet(b,f.db));
 assert.throws(()=>I.createItemInvoice(f.db,f.actor,{studentId:'S1',itemType:'supply',itemId:'SERVICE555',warehouseId:'W1',unitPrice:500}),/الصنف الخدمي/);
});
test('global audit chain remains independent of inventory definition guard: only new append marker is permitted',()=>{
 const f=H.fixture();f.db.v12.auditChain=[];const before=copy(f.db);I.itemSave(f.db,f.actor,{id:'UNIFORM555',name:'زي تجريبي',sku:'UNF-555',type:'uniform',salePrice:500});
 const p=f.packet(before,f.db),chain={id:'CHAIN-555',hash:'fake',at:'2026-11-23T00:00:00.000Z'};
 const add={path:['v12','auditChain',{id:chain.id}],beforeExists:false,afterExists:true,after:chain};
 p.changes.push(add);p.after=f.D.apply(p.before,p.changes);
 assert.doesNotThrow(()=>f.ctx.SchoolNativeInventory463.validate(p));
 assert.throws(()=>f.validate(p),/تدقيق|سلسلة|بصمة|قيد|hash|سجل/);
 const invalid=copy(p);invalid.changes.at(-1).beforeExists=true;
 assert.throws(()=>f.ctx.SchoolNativeInventory463.validate(invalid),/المسار غير المتوقع/);
});
test('school manager may select a genuine tailor supplier with measured address, preserving server replay',()=>{
 const f=H.fixture();f.db.gradeLevels292=[{id:'GRADE3',name:'الثالث الابتدائي'}];f.db.suppliers.push({id:'TAILOR555',name:'خياط تجريبي',active:true});const b=copy(f.db);
 const saved=U.save(f.db,f.actor,{gradeId:'GRADE3',price:20000,components:['قميص','بنطال'],tailorSupplierId:'TAILOR555',measurementAddress:'شارع المدرسة - ورشة التفصيل',measurementInstructions:'الحضور بعد تأكيد موعد القياس'});
 assert.equal(saved.parent.tailorSupplierId,'TAILOR555');assert.equal(saved.parent.measurementAddress,'شارع المدرسة - ورشة التفصيل');
 f.validate(f.packet(b,f.db));
});
test('school uniform forbids imaginary or inactive tailor and cannot mutate previous audits',()=>{
 const f=H.fixture();f.db.gradeLevels292=[{id:'GRADE4',name:'الرابع الابتدائي'}];const before=copy(f.db);
 assert.throws(()=>U.save(f.db,f.actor,{gradeId:'GRADE4',price:4000,components:['قميص'],tailorSupplierId:'UNKNOWN555'}),/الخياط/);
 assert.deepEqual(f.db,before);
});
test('service definitions cannot create phantom physical inventory movements or reservations',()=>{
 const f=H.fixture();I.itemSave(f.db,f.actor,{id:'NO-STOCK555',name:'صنف خدمة',sku:'SVC-NO-STOCK',type:'service',salePrice:250});
 const before=copy(f.db);
 for(const call of [()=>I.postMovement(f.db,f.actor,{itemType:'supply',itemId:'NO-STOCK555',warehouseId:'W1',movementType:'receipt',quantity:2}),()=>I.reserveStock(f.db,f.actor,{itemType:'supply',itemId:'NO-STOCK555',warehouseId:'W1',quantity:2})])assert.throws(call,/الخدمي/);
 assert.deepEqual(f.db,before);
});