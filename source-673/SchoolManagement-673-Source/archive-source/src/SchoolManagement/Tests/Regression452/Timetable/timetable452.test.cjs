'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {root,F,core,academic,days,copy,database,project}=require('./fixtures.cjs');
const C=require('../../../Resources/Raw/portal-core.js');
const Publication=require('../../../Resources/Raw/schedule-publication289-core.js');
const {harness448,packet448,validate448}=require('../../SyncPeriods448/ui-periods-harness.cjs');

for(const [count,start] of [[6,'07:30'],[8,'08:00']])for(const userId of ['P1','P2','U1'])test('complete '+count+'-period published week, time and teacher references reach '+userId+' at '+start,()=>{
 const d=database({count,start}),expected=d.timetable.map(r=>r.id).sort(),out=project(d,userId),model=core.model(out,out.students[0],'2026-10-28');
 assert.deepEqual(model.lessons.map(r=>r.id).sort(),expected);
 assert.deepEqual(model.days.map(r=>r.name),days,'the custom school week retains its configured order');
 assert.equal(core.calendar(out).dayStart,start);
 assert.equal(academic.calendar(out).dayStart,start);
 assert.equal(model.configuredPeriodsPerDay,count);
 assert.equal(model.lessons.filter(r=>r.period===1).every(r=>r.start===start),true);
 assert.equal(model.lessons.every(r=>r.teacher.startsWith('اسم المعلم التجريبي')),true,'teacher references accompany every published lesson');
 assert.equal(core.slots(out)[3].start,count===6?'09:50':'10:20');
 const wire=JSON.stringify(out);
 for(const value of ['PRIVATE-PHONE-452','PRIVATE-HASH-452','PRIVATE-UNRELATED-452'])assert.equal(wire.includes(value),false,value+' must stay private');
 assert.deepEqual(Object.keys(out.v12.timetableTeachers[0]).sort(),['fullName','id','name']);
});

test('publishing a complete class timetable preserves every row through the native family projection',()=>{
 const d=database();for(const row of d.timetable)row.published=false;
 const result=Publication.publish(d,d.users[0],'timetable','C1');
 assert.equal(result.count,40);assert.equal(result.changed,true);
 for(const id of ['P1','P2','U1']){const out=project(d,id);assert.equal(core.model(out,out.students[0],'2026-10-28').periodCount,40);}
 assert.equal(Publication.publish(d,d.users[0],'timetable','C1').changed,false);
});

test('family scoped timetable excludes drafts, cancelled rows, other classes and old academic years',()=>{
 const d=database(),original=copy(d.timetable[0]);
 d.timetable.push({...original,id:'DRAFT452',published:false},{...original,id:'CANCELLED452',cancelled:true},{...original,id:'OTHER452',classId:'C2'},{...original,id:'OLD452',yearId:'Y0'},{...original,id:'OLD-ALIAS452',yearId:undefined,academicYearId:'Y0'});
 const out=project(d),model=core.model(out,out.students[0],'2026-10-28');
 assert.equal(model.periodCount,40);assert.equal(out.timetable.length,40);
 assert.equal(JSON.stringify(out).includes('OLD-ALIAS452'),false);
});

test('the current-year enrollment takes precedence over an older unscoped enrollment',()=>{
 const d=database();d.enrollments.unshift({id:'LEGACY452',studentId:'S1',classId:'OLD-CLASS',active:true});
 const out=project(d);assert.equal(core.classId(out,out.students[0]),'C1');assert.equal(core.model(out,out.students[0],'2026-10-28').periodCount,40);
});

test('existing settings aliases control school times when no v12 calendar exists',()=>{
 for(const start of ['07:30','08:00']){
  const d=database({count:6,start});delete d.v12.schoolCalendar;
  const out=project(d),want=copy(academic.slots(database({count:6,start})));
  assert.deepEqual(core.slots(out),want);assert.deepEqual(academic.slots(out),want);
  out.settings.breakMinutes=0;
  assert.equal(core.slots(out)[3].start,start==='08:00'?'10:00':'09:30');
 }
});

for(const start of ['07:30','08:00'])test('actual calendar form saves '+start+' locally, validates its wire operation and reaches another family device',async()=>{
 const d=database({count:6});d.timetable=[];
 const h=harness448({database:d,weekDays:days,values:{dayStart:start,lessonsPerDay:6,weeklyPeriods:30,lessonMinutes:40,breakAfter:3,breakMinutes:20}}),result=await h.save();
 assert.equal(result.error,null);assert.equal(result.saveCount,1,result.notifications.join(' | '));
 assert.equal(result.saved.settings.schoolDayStart,start);assert.equal(result.saved.v12.schoolCalendar.dayStart,start);assert.equal(result.saved.lessonPeriods[0].start,start);
 const packet=packet448(h.ctx,h.before,result.saved,'START452-'+start.replace(':',''));
 const validation=validate448(h.ctx,packet);assert.equal(validation.accepted,true,validation.error);
 const out=project(result.saved);assert.equal(core.slots(out)[0].start,start);assert.equal(academic.slots(out)[0].start,start);
});

function ui(d,userId='P1'){
 const source=fs.readFileSync(path.join(root,'Resources/Raw/portal-tabs.js'),'utf8'),calls=[],main={innerHTML:''},listeners=new Map();
 const portalRoot={dataset:{},removeAttribute(){},setAttribute(){},querySelector:selector=>selector==='.sp-main'?main:null,querySelectorAll:()=>[]};
 const document={readyState:'loading',body:null,getElementById:id=>id==='schoolPortal'?portalRoot:null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(type,fn)=>{const list=listeners.get(type)||[];list.push(fn);listeners.set(type,list);}};
 const window={db:d,currentUser:d.users.find(u=>u.id===userId),SchoolPortalCore:C,SchoolFamilyScheduleCore:core,SchoolPortal:{show:page=>calls.push(page),setSelectedChild(){},icon:()=>''},scrollX:0,scrollY:0};
 const context=vm.createContext({window,document,console,setTimeout(){},clearTimeout(){}});
 vm.runInContext(source.replace(/\}\)\(window,document\);\s*$/,`w.__timetableState452=state;previousShow();state.studentId='S1';})(window,document);`),context,{filename:'portal-tabs.js'});
 return {window,main,calls,listeners};
}

for(const userId of ['P1','U1'])test('all published days are visible initially for '+userId+' and every timetable route uses the same complete family page',()=>{
 for(const method of ['portal','tabs','openLive']){
  const out=project(database(),userId),h=ui(out,userId);
  if(method==='portal')h.window.SchoolPortal.show('timetable');
  else if(method==='tabs')h.window.SchoolPortalTabs.show('timetable');
  else h.window.SchoolPortalTabs.openLive('timetable');
  assert.equal(h.calls.includes('timetable'),false,method+' must not fall back to the legacy incomplete table');
  assert.equal(h.calls.includes('detail:timetable'),true);
  assert.equal((h.main.innerHTML.match(/<article>/g)||[]).length,40,method+' includes every published lesson');
  assert.equal((h.main.innerHTML.match(/<details class="pt-schedule-day" open/g)||[]).length,5,method+' initially exposes all school days');
  assert.match(h.main.innerHTML,/السبت/);assert.match(h.main.innerHTML,/08:00/);assert.match(h.main.innerHTML,/اسم المعلم التجريبي 1/);
 }
});

test('teacher timetable routing retains the existing teacher page',()=>{
 const h=ui(project(database(),'TU1'),'TU1');h.window.SchoolPortal.show('timetable');
 assert.deepEqual(h.calls,['timetable']);
});

module.exports={ui};
