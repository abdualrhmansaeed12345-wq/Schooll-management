'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {examples,perform,copy}=require('./fixtures.cjs');
const cases=examples('SCH-UNIFORM710');
for(const c of cases)test(c.name+' validates the source, effects and queue',()=>perform(c));
test('duplicate free delivery, parent invoices and returns keep distinct effects',()=>{
 const c=cases.find(x=>x.name==='grade-uniform-gift'),{f,result}=perform(c),before=copy(f.db);
 assert.equal(c.act(f).id,result.id);assert.deepEqual(copy(f.db),before);
 assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),id:'GIFT-BILLED',invoiceId:'',freeDelivery:true,reason:'منحة دراسية'}),/فاتورة/);
 assert.throws(()=>f.I.deliverStudentItem(f.db,f.actor,{...f.delivery(),id:'NO-ENTITLEMENT',studentId:'S2',invoiceId:''}),/فاتورة/);
 assert.deepEqual(copy(f.db),before);
});
test('inventory revenue report over eleven school years with 5,001 girls and 5,001 boys',()=>{
 const c=cases.find(x=>x.name==='grade-uniform-gift'),f=c.make();c.prepare(f);
 const year=f.db.settings.academicYearId,students=f.db.students,issued=f.db.invoices[0];
 const references=[];for(let i=0;i<10002;i++){
  const id='SCALE710-'+i,yearId='YEAR710-'+(i%11);students.push({id,gender:i%2?'female':'male',active:true});
  for(const type of ['photo','guardian-id','birth-certificate'])references.push({id:id+'-'+type,studentId:id,type,blobId:'synthetic-'+type+'-'+i});
  f.db.invoices.push({...issued,id:'INV710-'+i,studentId:id,yearId,items:issued.items});
 }
 f.db.studentAttachments292=references;
 const report=f.U.stockFinance708(f.db,f.actor,{yearId:year});assert.equal(report.rows.length,1);assert.equal(report.totals.billed,1500);
 assert.equal(f.db.studentAttachments292.length,30006);
});
