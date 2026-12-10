'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const fixture=require('../Regression452/Historical/fixtures.cjs');
const backend=require('../Regression452/HistoricalBackend/fixtures.cjs');
const A=require(path.join(raw,'academic-structure292-core.js'));
const H=require(path.join(raw,'historical-results-v72.js'));
const I=require(path.join(raw,'student-identity-core.js'));
const clone=structuredClone;
const code=name=>name;

function acadRequest(db,{start=2022,term=1,record='000125',name='Synthetic pupil1',fileName}={}){
 const r=fixture.request({start,term,names:[name],subjects:['رياضيات']});
 r.fileName=fileName||'result-'+start+'-'+term+'.xlsx';
 r.sheets[0].students[0].number='ACAD:'+record;
 return r;
}
test('archived historical classes retain original capacity and all class fields during academic init',()=>{
 const db=fixture.fixture(),r=acadRequest(db),result=fixture.C.prepare(db,db.users[0],r),state=result.after;
 const historic=state.classes.find(c=>c.historicalOnly===true);
 assert(historic);assert.equal(historic.capacity,0);
 const before=clone(historic),beforeYear=clone(state.years.find(y=>String(y.id)===String(historic.yearId)));
 A.init(state);
 assert.deepEqual(state.classes.find(c=>String(c.id)===String(historic.id)),before);
 assert.deepEqual(state.years.find(y=>String(y.id)===String(historic.yearId)),beforeYear);
 const currentClass=state.classes.find(c=>!c.historicalOnly);
 assert(currentClass);
});
test('closed ordinary classes remain unchanged, normal active-year class gets capacity 35 if missing',()=>{
 const db=fixture.fixture(),year=db.years[0];
 const closedClass={id:'CLOSED561',name:'سنة مقفلة',yearId:'OLD561',gradeOrder:4,section:'',capacity:0,active:false,archived:true};
 const activeClass={id:'ACTIVE561',name:'سنة مفتوحة',yearId:year.id,gradeOrder:5,section:'أ',active:true};
 db.years.push({id:'OLD561',name:'2023 / 2024',start:'2023-09-01',end:'2024-06-30',closed:true,archived:true,active:false});
 db.classes.push(closedClass,activeClass);
 const snapshot=clone(closedClass);
 A.init(db);
 assert.deepEqual(closedClass,snapshot);
 assert.equal(activeClass.capacity,35);
});
test('academic record column differs from legacy row serial and preserves leading zeros',()=>{
 const sheet={name:'الخامس',rows:[
  ['كشف نتيجة العام الدراسي 2022 / 2023'],
  ['م','اسم الطالب','رقم السجل الأكاديمي الموحد','رياضيات - محصلة','رياضيات - نهاية الفصل','رياضيات - المجموع','المجموع الكلي','النتيجة'],
  ['١','Synthetic pupil1','000125',20,25,45,45,'ناجح']
 ]};
 const parsed=H.parse(sheet,'الفصل الأول');assert(parsed);
 assert.equal(parsed.students[0].number,'ACAD:000125');
 const noIdentity=clone(sheet);noIdentity.rows[1][2]='رقم الطالب في الكشف';
 assert.equal(H.parse(noIdentity,'الفصل الأول').students[0].number,'١');
 noIdentity.rows[1][2]='رقم السجل الأكاديمي';
 noIdentity.rows[2][2]='';
 assert.throws(()=>H.parse(noIdentity,'الفصل الأول'),/رقم السجل الأكاديمي/);
});
test('three sequential historical years keep one student ID and unified academic number, without activating archives',()=>{
 let db=fixture.fixture();const money=fixture.finance(db),activeYear=db.settings.academicYearId;
 let first=null;
 for(const start of [2022,2023,2024]){
  for(const term of [1,2]){
   const before=db;
   const r=acadRequest(db,{start,term});
   const prepared=fixture.C.prepare(db,db.users[0],r);
   assert.equal(prepared.after.settings.academicYearId,activeYear);
   assert.deepEqual(fixture.finance(prepared.after),money);
   db=prepared.after;
  }
  const student=db.students.find(s=>s.studentNo==='000125');
  assert(student);
  if(first)assert.equal(String(student.id),String(first.id));
  else first=student;
 }
 const years=db.years.filter(y=>y.historical).sort((a,b)=>a.start.localeCompare(b.start));
 assert.deepEqual(years.map(y=>y.name),['2022 / 2023','2023 / 2024','2024 / 2025']);
 assert(years.every(y=>y.archived===true&&y.active===false));
 assert.equal(db.students.filter(s=>s.studentNo==='000125').length,1);
 const pupils=db.enrollments.filter(e=>String(e.studentId)===String(first.id)&&years.some(y=>String(y.id)===String(e.yearId)));
 assert.equal(pupils.length,3);
 const last=I.latestEnrollment(db,first.id,activeYear);
 assert.equal(last.yearId,years[2].id);
 assert.equal(db.students.find(s=>String(s.id)===String(first.id)).studentNo,'000125');
});
test('same record different student and same name with different record fail without mutating input',()=>{
 const original=fixture.fixture(),first=fixture.C.prepare(original,original.users[0],acadRequest(original)),after=first.after;
 const r=acadRequest(after,{start:2023,name:'A different pupil',record:'000125'});
 const snapshot=clone(after);
 assert.throws(()=>fixture.C.prepare(after,after.users[0],r),/رقم السجل الأكاديمي مرتبط باسم طالب مختلف/);
 assert.deepEqual(after,snapshot);
 const swapped=acadRequest(after,{start:2023,record:'000999'});
 assert.throws(()=>fixture.C.prepare(after,after.users[0],swapped),/رقم السجل الأكاديمي لا يطابق/);
 assert.deepEqual(after,snapshot);
});
test('server-side historical replay accepts verified academic-number imports, no synthetic bypass',()=>{
 const state=backend.base(),r=backend.request(state);
 r.sheets[0].students[0].number='ACAD:000125';
 r.sheets[0].students[1].number='ACAD:000126';
 const plan=backend.H.prepare(state,state.users[0],r),validate=backend.nativeRules();
 const out=validate(backend.input(state,plan.after));
 assert.equal(out.historicalImport452,true);
 assert.equal(plan.after.students.find(x=>x.studentNo==='000126')?.historicalOnly,true);
 assert.equal(plan.after.students.find(x=>x.id==='S1')?.studentNo,'000125');
});


test('one imported term cannot promote as passed; two verified terms enable promotion, year stays archived',()=>{
 const R=require(path.join(raw,'online-registration-core.js'));
 const src=backend.base();const request1=backend.request(src,{commandId:'HIST452-YEAR561-ONE-TERM'});request1.sheets[0].students[0].number='ACAD:000125';
 let state=backend.H.prepare(src,src.users[0],request1).after;
 const historicYear=state.years.find(y=>y.historical===true), e=state.enrollments.find(row=>row.historical&&row.studentId==='S1');
 assert(e);
 assert.throws(()=>R.annualResult(state,e),/غير مكتملة|الفصلين|لا تطابق/);
 const request2=backend.request(state,{yearId:historicYear.id,term:'الفصل الثاني',commandId:'HIST452-YEAR561-SECOND-TERM',at:'2026-10-28T12:05:00.000Z'});
 request2.sheets[0].students[0].number='ACAD:000125';
 state=backend.H.prepare(state,state.users[0],request2).after;
 assert.equal(R.annualResult(state,e),'passed');
 assert.equal(state.years.find(y=>String(y.id)===String(historicYear.id)).active,false);
 assert.equal(state.students.find(s=>s.id==='S1').studentNo,'000125');
});
test('archived imported class can be previous-grade SOURCE, not an active/writable target',()=>{
 const db=fixture.fixture();
 db.years.push({id:'H561',name:'2024 / 2025',start:'2024-09-01',end:'2025-06-30',historical:true,archived:true,active:false});
 db.classes.push({id:'ARCHIVE-561',name:'الرابع الابتدائي',gradeOrder:4,yearId:'H561',historicalOnly:true,archived:true,active:false,section:'أ',gender:'mixed',capacity:0});
 const destination=db.classes.find(c=>c.yearId===db.settings.academicYearId);
 destination.gradeOrder=5;destination.name='الخامس الابتدائي';destination.section='أ';destination.gender='mixed';destination.capacity=35;
 const previous=clone(db.classes.find(c=>c.id==='ARCHIVE-561'));
 const result=A.nextClass(db,'ARCHIVE-561',db.settings.academicYearId);
 assert(result&&String(result.id)===String(destination.id));
 assert.deepEqual(db.classes.find(c=>c.id==='ARCHIVE-561'),previous);
 assert.equal(db.classes.find(c=>c.id==='ARCHIVE-561').capacity,0);
});


test('actual management promotion preview offers verified historical pupil for next operational year without changing saved data',async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const R=require(path.join(raw,'online-registration-core.js'));
 let db=backend.base();
 const first=backend.request(db,{commandId:'HIST452-PREVIEW561-FIRST',term:'الفصل الأول'});
 first.sheets[0].students[0].number='ACAD:000125';
 first.sheets[0].students[1].number='ACAD:000126';
 db=backend.H.prepare(db,db.users[0],first).after;
 const hist=db.years.find(y=>y.historical),second=backend.request(db,{yearId:hist.id,commandId:'HIST452-PREVIEW561-SECOND',term:'الفصل الثاني',at:'2026-10-28T12:10:00.000Z'});
 second.sheets[0].students[0].number='ACAD:000125';
 second.sheets[0].students[1].number='ACAD:000126';
 db=backend.H.prepare(db,db.users[0],second).after;
 const current=db.years.find(y=>y.id==='Y2026');current.start='2025-09-01';current.end='2026-06-30';current.name='2025 / 2026';
 const target=db.classes.find(c=>c.id==='C2026');target.gradeOrder=5;target.name='الخامس الابتدائي';target.gender='mixed';target.section='أ';
 const before=clone(db),actor=db.users[0];
 const window={db,currentUser:actor,SchoolOnlineRegistration:R,SchoolAcademicStructure292Core:A,SchoolStudentIdentityCore:I};
 const document={readyState:'loading',addEventListener(){},getElementById(){return null;},hidden:false};
 const script=fs.readFileSync(path.join(raw,'year-registration292.js'),'utf8');
 vm.runInNewContext(script,{window,document,console,setTimeout,clearTimeout,MutationObserver:class{}},{filename:'year-registration292.js',timeout:3500});
 const preview=await window.SchoolYearRegistration292.previewPromotion489('Y2026');
 const added=db.students.find(s=>s.studentNo==='000126');
 assert(added);
 const row=preview.items.find(item=>String(item.studentId)===String(added.id));
 assert(row,'new imported student must be visible in the real promotion preview');
 assert.equal(row.result,'passed');
 assert.equal(row.status,'ready');
 assert.equal(String(row.targetId),'C2026');
 assert.equal(row.studentNo,'000126');
 assert.deepEqual(db,before,'preview must never modify any actual school student, term, or class record');
});
