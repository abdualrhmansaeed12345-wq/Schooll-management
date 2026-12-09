'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../Regression452/HistoricalBackend/fixtures.cjs'),{H,D}=F;
test('568 acceptance: 10,000 distinct historical pupils and 60,000 grade records in bounded batches',{timeout:1200000},()=>{
 let db=F.base();
 const initial=structuredClone({invoices:db.invoices,payments:db.payments,financialVouchers:db.financialVouchers,expenses:db.expenses,financialYears:db.financialYears});
 const subjectNames=Array.from({length:6},(_,i)=>'Synthetic subject '+(i+1));
 const validate=F.nativeRules();
 for(let batch=0;batch<10;batch++){
  const names=Array.from({length:1000},(_,i)=>'Synthetic pupil '+String(batch*1000+i).padStart(5,'0')+' Family '+(batch*1000+i));
  const year=db.years.find(y=>y.historical);
  const req=F.request(db,{names,subjects:subjectNames,yearId:year?.id,className:'الصف الرابع '+String(batch+1),sheetName:'Synthetic section '+(batch+1),commandId:'HIST452-568-SCALE-'+batch,fileName:'synthetic568-'+batch+'.xlsx'});
  req.sheets[0].students.forEach((s,i)=>s.number='ACAD:QA568-'+String(batch*1000+i).padStart(5,'0'));
  const plan=H.prepare(db,db.users[0],req);
  assert.equal(plan.summary.gradeCount,6000);
  const input=F.input(db,plan.after);
  assert.equal(validate(input).historicalImport452,true);
  db=input.after;
  console.log('BATCH '+(batch+1)+' pupils='+db.students.length+' grades='+db.grades.length+' rssMiB='+Math.round(process.memoryUsage().rss/1048576));
 }
 assert.equal(db.students.filter(s=>String(s.studentNo||'').startsWith('QA568-')).length,10000);
 assert.equal(new Set(db.students.filter(s=>String(s.studentNo||'').startsWith('QA568-')).map(s=>s.studentNo)).size,10000);
 assert.equal(db.grades.filter(g=>g.historicalImport452===1).length,60000);
 for(const k of Object.keys(initial))assert.deepEqual(db[k],initial[k]);
 assert.equal(db.settings.academicYearId,'Y2026');
});