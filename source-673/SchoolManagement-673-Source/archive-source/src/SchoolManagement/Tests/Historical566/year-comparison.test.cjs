'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const F=require('../Regression452/HistoricalBackend/fixtures.cjs'),{H,D}=F;
function old(){
 let d=F.base();
 const names=['Synthetic learner one long name','Synthetic learner two long name','Synthetic learner three long name','Synthetic learner four long name'];
 for(let term=1;term<=2;term++){
  const y=d.years.find(y=>y.historical),r=F.request(d,{yearId:y?.id,newYearLabel:'2024 / 2025',term:term===1?'الفصل الأول':'الفصل الثاني',fileName:'old-'+term+'.xlsx',commandId:'HIST452-566-COMPARE-'+term,className:'الصف الرابع الابتدائي',names,subjects:['رياضيات']});
  r.sheets[0].students.forEach((s,i)=>{s.number='ACAD:CMP'+i;if(i===1)s.grades=[{subject:'رياضيات',assessment:5,final:5,total:10}];});
  d=D.apply(d,D.diff(d,H.prepare(d,d.users[0],r).after));
 }
 return {d,names};
}
test('comparison distinguishes confirmed promotion, repeat, mismatch, unverified newcomer and absent pupil without mutating anything',()=>{
 const {d,names}=old(),before=structuredClone(d),sheet=(name,students)=>({name,className:name,students});
 const rows=[sheet('الصف الخامس الابتدائي',[{name:names[0],number:'ACAD:CMP0'},{name:names[2],number:'ACAD:CMP2'},{name:'New candidate from another school',number:'ACAD:NEW' }]),sheet('الصف الرابع الابتدائي',[{name:names[1],number:'ACAD:CMP1'}])];
 rows[0].className='الصف السادس الابتدائي';rows[0].students.splice(0,1);rows.push(sheet('الصف الخامس الابتدائي',[{name:names[0],number:'ACAD:CMP0'}]));
 const p=H.compareYears566(d,{newYearLabel:'2025 / 2026'},rows);
 assert.equal(p.ready,true);assert.equal(p.previousYear,'2024 / 2025');
 const by=new Map(p.rows.map(r=>[r.number,r]));
 assert.equal(by.get('CMP0').status,'promoted');assert.equal(by.get('CMP1').status,'repeated');assert.equal(by.get('CMP2').status,'mismatch');assert.equal(by.get('NEW').status,'candidateNew');
 assert.equal(p.missing.length,1);assert.equal(p.missing[0].name,names[3]);assert.equal(p.missing[0].status,'review');
 assert.deepEqual(d,before);
});
test('duplicate numbers, a name-only match, unknown results and absent selected-sheet pupils remain review only',()=>{
 const {d,names}=old();const before=structuredClone(d);
 const s={name:'الصف الخامس الابتدائي',className:'الصف الخامس الابتدائي',students:[{name:names[0],number:'ACAD:CMP0'},{name:names[1],number:'ACAD:CMP0'},{name:names[2],number:'17'}]};
 const p=H.compareYears566(d,{newYearLabel:'2025 / 2026'},[s]);
 assert(p.rows.every(r=>r.status==='review'));assert(p.rows[0].reason.includes('مكرر'));assert(p.missing.some(r=>r.name===names[3]));assert.deepEqual(d,before);
});
test('one semester cannot be treated as a confirmed promotion',()=>{
 let d=F.base();const r=F.request(d,{commandId:'HIST452-566-ONE-ONLY',newYearLabel:'2024 / 2025',className:'الصف الرابع الابتدائي'});
 r.sheets[0].students.forEach((s,i)=>s.number='ACAD:ONE'+i);d=H.prepare(d,d.users[0],r).after;
 const p=H.compareYears566(d,{newYearLabel:'2025 / 2026'},[{name:'الصف الخامس الابتدائي',className:'الصف الخامس الابتدائي',students:r.sheets[0].students}]);
 assert(p.rows.every(r=>r.status==='review'));
});
