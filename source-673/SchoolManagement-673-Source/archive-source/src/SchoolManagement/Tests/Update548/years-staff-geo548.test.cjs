'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Q=require('../Sync445/year-fixture.cjs'),C=require('../../Resources/Raw/year-closing292-core.js'),Card=require('../../Resources/Raw/staff-card536.js');
const raw=path.resolve(__dirname,'../../Resources/Raw');
function fixture(){
 const d=Q.fixture(),old=d.years.find(y=>String(y.id)==='1'),newer=d.years.find(y=>String(y.id)==='2');
 assert(old&&newer,'fixture should define two school years');
 old.active=false;old.status='open';newer.active=true;newer.status='active';
 d.settings.academicYearId=newer.id;d.settings.academicYearLabel=newer.name;
 return d;
}
test('switching back to an open earlier year does not migrate old grades, classes, timetable, audits or period definitions',()=>{
 const d=fixture(),snapshot=structuredClone(d),user=d.users[0],result=C.activateYear(d,user,1);
 assert.equal(String(result.id),'1');assert.equal(String(d.settings.academicYearId),'1');
 for(const k of ['timetable','gradeLevels292','academicStages292','classes','classSubjects','classCurricula','periodTimes','lessonPeriods','enrollments','grades','v6AuditLog']){
  assert.deepEqual(d[k],snapshot[k],k+' changed during year activation');
 }
 assert.deepEqual(d.v12.operationLedger.slice(0,snapshot.v12.operationLedger.length),snapshot.v12.operationLedger);
 assert.equal(d.v12.operationLedger.length,snapshot.v12.operationLedger.length+1);
 assert.equal(d.years.find(y=>String(y.id)==='2').active,false);
 const once=structuredClone(d),count=d.v12.operationLedger.length;
 C.activateYear(d,user,1);
 assert.deepEqual(d,once,'activating the currently active year must be a no-op');
 assert.equal(d.v12.operationLedger.length,count);
});
test('closed years are never reopened for writing by switching the active year',()=>{
 const d=fixture(),old=d.years.find(y=>String(y.id)==='1');d.settings.closedYearIds=[old.id];
 const before=structuredClone(d);
 assert.throws(()=>C.activateYear(d,d.users[0],old.id),/للقراءة فقط/);
 assert.deepEqual(d,before);
});
test('teacher card renders a saved staff photograph and escapes user-controlled text',()=>{
 const photo='data:image/png;base64,QUJD',html=Card.card({id:'T1',name:'<معلم>',employeeNo:'15',type:'معلم',photo},'المدرسة');
 assert.match(html,/data:image\/png;base64,QUJD/);
 assert(html.includes('&lt;معلم&gt;'));assert(!html.includes('<معلم>'));
 assert.match(html,/الرقم الوظيفي/);
});
test('staff photo picker is compressed and saves only selected images; the print action is exposed',()=>{
 const source=fs.readFileSync(path.join(raw,'staff-record-form.js'),'utf8');
 for(const text of ['SchoolStudentPhotoEditor.bind','maxFileBytes:256*1024','photoEditors548','staffPrintCard548','SchoolStaffCard536.print','selected!==undefined'])assert(source.includes(text),text);
 assert(!/patch\.photo\s*=\s*record\.photo/.test(source));
});
test('geography parent selection can be searched without changing saved records',()=>{
 const source=fs.readFileSync(path.join(raw,'geography534.js'),'utf8');
 for(const text of ['parentSearch548','localityParentSearch548','opts(p[0],selected,parentSearch.value)','opts(f.elements.parentTable.value,selected,localitySearch.value)'])assert(source.includes(text),text);
});

test('server guard accepts switching to a new open year and back without a new grade or timetable initialization',()=>{
 const F=require('../StaffSync509/fixture.cjs'),validate=(before,after)=>F.nativeRules().validate(before,after);
 const d=Q.fixture(),before=structuredClone(d),actor=d.users[0];
 C.activateYear(d,actor,2);
 assert.doesNotThrow(()=>validate(before,d),'activation to new year must pass server rules');
 const newYear=structuredClone(d);
 C.activateYear(d,actor,1);
 assert.doesNotThrow(()=>validate(newYear,d),'activation back to original year must pass server rules');
 assert.deepEqual(d.gradeLevels292,before.gradeLevels292);
 assert.deepEqual(d.timetable,before.timetable);
});
test('closed-year viewer is read-only, with no mutation of active year settings',()=>{
 const source=fs.readFileSync(path.join(raw,'year-closing292.js'),'utf8');
 for(const word of ['فتح السنة للقراءة فقط','أرشيف السنة','data-yc392-archive','جدول الحصص','مواد الشعب','الشهادات'])assert(source.includes(word),word);
});

test('compressed employee and teacher card photos are accepted as standalone audited staff profile changes',()=>{
 const F=require('../StaffSync509/fixture.cjs'),before=F.fixture(),after=structuredClone(before);
 const photo='data:image/png;base64,QUJD';
 after.staff[0].photo=photo;
 after.staff[0].idCardPhoto=photo;
 assert.doesNotThrow(()=>F.nativeRules().validate(before,after));
 assert.deepEqual(after.staffYears,before.staffYears);
 assert.deepEqual(after.classSubjects,before.classSubjects);
});
test('main active-year UI uses the detached term lookup rather than initializing old academic rows',()=>{
 const source=fs.readFileSync(path.join(raw,'index.html'),'utf8');
 assert(source.includes('termPair?.(D(),id,{readOnly:true})'));
 assert(!source.includes('termPair?.(D(),id)||{}'));
});
