'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../Regression452/HistoricalBackend/fixtures.cjs'),{H,D}=F;
const Guardians=require('../../Resources/Raw/guardian-provision292.js');
const Registration=require('../../Resources/Raw/online-registration-core.js');
const clone=structuredClone;
test('566: replay has identical effects, receipt and summary to local prepare, but cannot authorize local save',()=>{
 const before=F.base(),snapshot=clone(before),request=F.request(before),p=H.prepare(before,before.users[0],request),r=H.replay566(before,before.users[0],request);
 assert.deepEqual(r,p);assert.deepEqual(before,snapshot);
 before.v12.operationLedger.push(r.receipt);
 assert.throws(()=>H.withSave452(before,r,()=>{throw Error('must not run');}),/تغيرت معاملة/);
});
test('566: trusted delta view preserves canonical paths and value semantics; normal journal snapshots are detached',()=>{
 const before=F.base(),after=H.prepare(before,before.users[0],F.request(before)).after;
 const stable=D.diff(before,after),view=D.diffView566(before,after);
 assert.deepEqual(view,stable);assert.deepEqual(D.applyReplay566(before,view),D.apply(before,stable));
 const old=clone(stable);after.grades.at(-1).total=12;assert.deepEqual(stable,old);
});
test('566: historical indexed guardian preview agrees with ordinary preview on mixed numeric IDs and inactive links',()=>{
 const db=F.base();db.guardians.push({id:7,name:'G7',active:true},{id:8,name:'G8',active:false},{id:9,name:'G9',deletedAt:'2020-01-01'});
 db.students.push(...[7,'7',8,9,null,''].map((guardianId,i)=>({id:'P'+i,name:'Pupil '+i,guardianId,active:true})));
 const options={studentIds:db.students.map(s=>s.id),includeHistorical:true};
 assert.deepEqual(Guardians.preview(db,{...options,scopedLinks452:true}),Guardians.preview(db,options));
});
test('566: six archived years and two semesters retain one academic ID, repeater and new pupils without fees; server registry and replay agree',()=>{
 let db=F.base();const initial=clone(db),validate=F.nativeRules();let firstId;
 for(let year=2020;year<=2025;year++){
  for(let term=1;term<=2;term++){
   const old=clone(db),label=year+' / '+(year+1),existing=db.years.find(y=>y.name===label);
   const order=year<=2022?year-2019:year-2020;
   const r=F.request(db,{newYearLabel:label,academicYear:label,yearId:existing?.id,commandId:'HIST452-566-SIX-'+year+'-'+term,term:term===1?'الفصل الأول':'الفصل الثاني',fileName:'archive-'+year+'-'+term+'.xlsx',className:'الصف '+['','الأول','الثاني','الثالث','الرابع','الخامس'][order]+' الابتدائي',sheetName:'archive-main',names:['طالب تجريبي أحمد علي سالم','طالب جديد '+year+' محمد علي سالم'],subjects:['رياضيات'],total:year===2022?10:50,assessment:year===2022?5:20,final:year===2022?5:30});
   r.sheets[0].students[0].number='ACAD:000566';r.sheets[0].students[1].number='ACAD:NEW'+year;
   const p=H.prepare(db,db.users[0],r),replay=H.replay566(db,db.users[0],r);assert.deepEqual(replay,p);assert.deepEqual(db,old);
   const packet=F.input(db,p.after);assert.equal(validate(packet).historicalImport452,true);
   db=packet.after;
  }
  const pupil=db.students.find(s=>s.studentNo==='000566');firstId??=pupil.id;assert.equal(pupil.id,firstId);
  const y=db.years.find(y=>y.name===year+' / '+(year+1));const e=db.enrollments.find(e=>e.studentId===firstId&&e.yearId===y.id);assert(e);
  assert.equal(Registration.annualResult(db,e),year===2022?'failed':'passed');
 }
 assert.equal(db.academicHistory.filter(h=>h.studentId===firstId).length,6);
 assert.equal(db.grades.filter(g=>g.studentId===firstId).length,12);
 assert.equal(db.students.filter(s=>s.studentNo==='000566').length,1);
 for(const k of ['invoices','payments','financialVouchers','expenses','salaryTransactions','financialYears'])assert.deepEqual(db[k],initial[k]);
 assert.equal(db.settings.academicYearId,initial.settings.academicYearId);
 assert(db.years.filter(y=>y.historical).every(y=>y.active===false&&y.archived===true));
 const pairs=db.studentGuardians292.filter(l=>l.active!==false).map(l=>String(l.studentId)+'|'+String(l.guardianId));assert.equal(new Set(pairs).size,pairs.length);
});
test('566: existing family links and 240 pupils with six subjects produce exact same effects without duplicating guardians',()=>{
 const before=F.base(),names=Array.from({length:240},(_,i)=>'Synthetic pupil '+i+' Shared family name '+Math.floor(i/3));
 const request=F.request(before,{names,subjects:Array.from({length:6},(_,i)=>'Subject '+i),commandId:'HIST452-566-LARGE-240'});
 request.sheets[0].students.forEach((s,i)=>s.number='ACAD:QA'+i);
 const old=clone(before),p=H.prepare(before,before.users[0],request),r=H.replay566(before,before.users[0],request);
 assert.deepEqual(p,r);assert.deepEqual(before,old);assert.equal(p.summary.gradeCount,1440);
 assert.equal(F.nativeRules()(F.input(before,p.after)).historicalImport452,true);
 const first=F.input(before,p.after).after,yearId=first.years.find(y=>y.historical).id;
 const second=F.request(first,{names,subjects:Array.from({length:6},(_,i)=>'Subject '+i),yearId,term:'الفصل الثاني',commandId:'HIST452-566-LARGE-SECOND',fileName:'second-term.xlsx'});
 second.sheets[0].students.forEach((s,i)=>s.number='ACAD:QA'+i);
 const plan=H.prepare(first,first.users[0],second),delta=D.diffView566(first,plan.after);
 assert.deepEqual(D.applyReplay566(first,delta),D.apply(first,D.diff(first,plan.after)));
 assert.equal(F.nativeRules()(F.input(first,plan.after)).historicalImport452,true);
});
