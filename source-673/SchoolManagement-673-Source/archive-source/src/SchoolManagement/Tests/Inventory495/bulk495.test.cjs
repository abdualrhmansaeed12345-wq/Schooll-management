'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),H=require('./harness.cjs'),{copy}=H;
test('thirty offline free book decisions retain complete bounded independent receipt groups',()=>{
 const f=H.fixture({gift:true});f.db.students=[];f.db.enrollments=[];for(let i=0;i<30;i++){f.db.students.push({id:'BULK495-'+i,name:'Synthetic bulk pupil '+i,classId:'C1',active:true});f.db.enrollments.push({id:'BULK-ENROLL495-'+i,studentId:'BULK495-'+i,classId:'C1',yearId:'Y1',active:true});}f.db.bookPurchases[0].lines[0].quantity=90;
 const before=copy(f.db);for(let i=0;i<30;i++){const stamp='2026-11-05T02:'+String(i).padStart(2,'0')+':00.000Z';f.ctx.Date=class extends Date{constructor(...a){super(...(a.length?a:[stamp]));}static now(){return Date.parse(stamp);}};f.I.deliverStudentItem(f.db,f.actor,{...f.delivery,id:'DELIVERY-BULK495-'+i,studentId:'BULK495-'+i,receiptNumber:'DLV-BULK495-'+i});}
 const changes=f.D.diff(before,f.db),original=copy(changes),groups=f.B.batches(changes,f.db,20);assert.equal(changes.length,210);assert.ok(groups.length>1);assert.ok(groups.every(group=>group.length<=200));assert.equal(groups.flat().length,changes.length);assert.equal(new Set(groups.flat()).size,changes.length);assert.deepEqual(copy(changes),original);
 let cursor=copy(before);for(const group of groups){const after=f.D.apply(cursor,group);f.validate({before:cursor,after,actor:copy(f.actor),changes:copy(group),compactValidation350:true});cursor=after;}
 assert.deepEqual(copy(f.D.diff(cursor,f.db)),[]);assert.equal(cursor.studentItemDeliveries292.length,30);assert.equal(cursor.bookDistributions.length,30);assert.equal(cursor.v12.journalEntries.filter(j=>j.sourceType==='bookGift392').length,30);assert.equal(f.E.physicalStock(cursor,'B1','W1'),60);
});
test('a same-book delivery/return/redelivery chain is never split across receipt groups',()=>{
 const f=H.fixture({gift:true}),before=copy(f.db);f.I.deliverStudentItem(f.db,f.actor,f.delivery);f.I.returnStudentItem(f.db,f.actor,f.delivery.id,{reason:'Synthetic returned copy'});f.I.deliverStudentItem(f.db,f.actor,{...f.delivery,id:'DELIVERY-SECOND495',receiptNumber:'DLV-SECOND495'});
 const changes=f.D.diff(before,f.db),groups=f.B.batches(changes,f.db,2),main=groups.filter(group=>group.some(c=>c.after?.kind==='inventoryManagement292'&&c.after.table==='studentItemDeliveries292'));assert.equal(main.length,1);assert.equal(main[0].filter(c=>c.path?.[0]==='v12'&&c.path[1]==='journalEntries').length,3);assert.equal(main[0].filter(c=>c.after?.kind==='inventoryManagement292'&&c.after.table==='studentItemDeliveries292').length,3);
 // A coalesced cycle cannot be proven by the existing final-state ERP392
 // contract; preserve it as one visible review case, never a partial success.
 assert.throws(()=>f.validate({before,after:f.D.apply(before,main[0]),actor:copy(f.actor),changes:copy(main[0]),compactValidation350:true}));
});
test('an indivisible over-limit book chain gets an explicit error without changing deltas',()=>{
 const f=H.fixture({gift:true}),before=copy(f.db);for(let i=0;i<21;i++){const row=f.I.deliverStudentItem(f.db,f.actor,{...f.delivery,id:'CHAIN495-'+i,receiptNumber:'DLV-CHAIN495-'+i});if(i<20)f.I.returnStudentItem(f.db,f.actor,row.id,{reason:'Synthetic same-book chain'});}
 const changes=f.D.diff(before,f.db),original=copy(changes),database=copy(f.db);assert.ok(changes.length>200);assert.throws(()=>f.B.batches(changes,f.db,20),e=>e.code==='INVENTORY_RECEIPT_GROUP_TOO_LARGE495');assert.deepEqual(copy(changes),original);assert.deepEqual(copy(f.db),database);
});
test('over-limit definition groups stay visible instead of becoming generic unsupported fragments',()=>{
 const f=H.fixture(),before=copy(f.db);for(let i=0;i<101;i++)f.I.itemSave(f.db,f.actor,{id:'DEFINITION495-'+i,name:'Synthetic definition '+i,sku:'DEF495-'+i});const changes=f.D.diff(before,f.db),original=copy(changes);assert.equal(changes.length,202);assert.throws(()=>f.B.batches(changes,f.db,20),e=>e.code==='INVENTORY_DEFINITION_GROUP_TOO_LARGE495');assert.deepEqual(copy(changes),original);
});
