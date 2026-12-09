'use strict';
// Synthetic schools; execute the shipped legacy initializers, fee-policy click
// handler, local business checker and current native rule sources. An alternate
// index path lets the exact same checks demonstrate the defect on the baseline.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const F=require('../StaffSync509/fixture.cjs'),D=F.D,root=F.root,raw=path.join(root,'Resources/Raw');
const html=fs.readFileSync(process.env.PERIODS513_INDEX_PATH||path.join(raw,'index.html'),'utf8');
const local=require('../../Resources/Raw/local-validation512-core.js').create({delta:D,rules:require('../../Resources/Raw/local-business-rules512.js')});
const copy=structuredClone;
function source(name){
 const start=html.indexOf('function '+name+'(');assert(start>=0,name);
 const lineEnd=html.indexOf('\n',start),line=html.slice(start,lineEnd);
 if(line.trim().endsWith('}'))return line;
 const end=html.indexOf('\n}',start);assert(end>start,name);return html.slice(start,end+2);
}
function periods(count=6,duration=45){
 let cursor=8*60;const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 return Array.from({length:count},(_,i)=>{const start=clock(cursor);cursor+=duration;return{id:'PERIOD513-'+(i+1),number:i+1,period:i+1,name:'Synthetic period '+(i+1),start,end:clock(cursor),duration,custom:{keep:true}};});
}
const shapes={
 'legacy array six':()=>periods(6),
 'legacy array eight':()=>periods(8),
 'array with extra in-memory fields':()=>Object.assign(periods(6),{info:{keep:'array field'}}),
 'stage object with different custom counts':()=>({primary:periods(6),upper:periods(8,35),info:{keep:'stage information'}}),
 'numbered legacy object with empty stages':()=>({...periods(8),primary:[],upper:[],info:{keep:true}}),
 'empty stage object':()=>({primary:[],upper:[]}),
 'empty object':()=>({}),
 'empty array':()=>[],
 'missing value':()=>undefined,
 'explicit null':()=>null
};
function environment(shape=shapes['legacy array six']){
 const rules=F.nativeRules(),c=rules.context,listeners={},messages=[],writes=[];
 Object.assign(c,{console,n:x=>Number(x)||0,today:()=> '2026-11-13',nowIso:()=> '2026-11-13T00:00:00.000Z',nextId:a=>a.length+1,getById:(a,id)=>a.find(x=>String(x.id)===String(id)),v11N:x=>Number(x)||0,v11Clone:value=>JSON.parse(JSON.stringify(value))});
 const constants=html.slice(html.indexOf('const SCHOOL_GRADE_LEVELS'),html.indexOf('function schoolCurriculumCodes'));
 assert(constants.includes('const SCHOOL_DEFAULT_PERIODS'));vm.runInContext(constants,c);
 for(const name of ['defaultDb','normalize','activeYear','schoolCoreClasses','schoolCurriculumCodes','schoolClassStage','schoolPeriodList','schoolSubjectCodeKey326','schoolSubjectNameKey326','upgradeSchoolV2','v11Minutes','v11Time','v11BuildBellSchedule','v11EnsureBellSchedule'])vm.runInContext(source(name),c,{filename:'index.html#'+name});
 const data=F.fixture({legacyAssignment:true});data.v12.tenant={registered:true,revision:1,schoolId:data.settings.schoolCode};
 c.db=c.normalize(data);c.upgradeSchoolV2();c.currentUser=c.db.users[0];c.v11Db=()=>c.db;
 const value=shape();if(value===undefined)delete c.db.periodTimes;else c.db.periodTimes=value;
 c.db.bellSchedule=periods(8).map(row=>({...row,type:'period',label:row.name}));
 c.db.lessonTimes=[{id:'HISTORICAL-LESSON513',start:'06:15',end:'07:00',metadata:{keep:true}}];
 c.db._localSyncAck317={operations:[{operationId:'OP-SYNTHETIC-REJECTED513',status:'Rejected',payload:{original:true},lastError:{code:'BUSINESS_RULE_REJECTED'}}]};
 const policy=c.SchoolFeePolicy250.save(c.db,c.currentUser,{classId:'C1',firstPercent:50,secondPercent:50,firstCount:2,secondCount:2,firstStart:'2026-09-01',secondStart:'2026-11-01',fullPaymentDiscount:0,siblingDiscount:0,siblingThreshold:2,notificationDays:3,autoInstallments:true});
 const invoice=c.db.invoices[0];c.SchoolInstallments250.save(c.db,c.currentUser,{invoiceId:invoice.id,policyId:policy.id,firstTotal:invoice.total,firstCount:2,firstStart:'2026-09-01',secondTotal:0});
 const before=copy(c.db),policyId=c.db.v12.feePolicies250[0].id;
 c.document={addEventListener:(name,fn)=>(listeners[name]??=[]).push(fn),getElementById:()=>null,querySelectorAll:()=>[]};
 c.prompt=()=> 'Synthetic policy retirement513';c.SchoolPortal={notify:message=>messages.push(message)};
 c.SchoolFinance250UI={show:()=>{}};c.SchoolOfficeSync={saved:()=>{}};
 c.saveDb=reason=>{local.assertTransition(before,c.db,c.currentUser,{reason});rules.validate(before,c.db);writes.push(copy(c.db));return true;};
 for(const name of ['local-checkpoint403','fee-policy250-ui'])vm.runInContext(fs.readFileSync(path.join(raw,name+'.js'),'utf8'),c,{filename:name+'.js'});
 return{c,rules,before,policyId,writes,messages,
  initialize(){c.db=c.normalize(c.db);c.upgradeSchoolV2();c.v11EnsureBellSchedule(false);c.currentUser=c.db.users[0];return c.db;},
  deletePolicy(){const button={dataset:{fee250:'delete-policy',id:policyId}},event={preventDefault(){},target:{closest:selector=>selector==='[data-fee250]'?button:null}};for(const fn of listeners.click||[])fn(event);}
 };
}
function assertScheduleUnchanged(actual,expected){
 for(const key of ['periodTimes','bellSchedule','lessonTimes']){
  assert.equal(Object.hasOwn(actual,key),Object.hasOwn(expected,key),key+' presence');
  assert.deepEqual(copy(actual[key]),expected[key],key+' remains byte-equivalent as data');
 }
}
for(const [name,shape]of Object.entries(shapes))test('repeated startup preserves '+name,()=>{
 const e=environment(shape);e.initialize();e.initialize();assertScheduleUnchanged(e.c.db,e.before);
 assert.deepEqual(e.c.db._localSyncAck317,e.before._localSyncAck317,'Original rejected operation is untouched');
});
for(const name of ['legacy array six','stage object with different custom counts','numbered legacy object with empty stages','missing value'])test('real delete-policy click after startup preserves schedules: '+name,()=>{
 const e=environment(shapes[name]);e.initialize();e.deletePolicy();
 assert.equal(e.writes.length,1,'A valid policy deletion must reach disk once: '+e.messages.join(' | '));
 const saved=e.writes[0],policy=saved.v12.feePolicies250.find(p=>p.id===e.policyId);
 assert.equal(policy.active,false);assert.equal(policy.deletedBy,e.before.users[0].id);assert.ok(policy.deletedAt);assert.equal(policy.deletionReason,'Synthetic policy retirement513');
 assert.ok(saved.v12.feeSettingsAudit292.some(a=>a.action==='deletePolicy'));
 assertScheduleUnchanged(saved,e.before);
 for(const key of ['invoices','payments'])assert.deepEqual(saved[key],e.before[key],key+' history stays unchanged');
 assert.ok(e.before.v12.installmentPlans.some(p=>p.policyId===e.policyId),'The fixture includes an actual plan created with this policy');
 assert.deepEqual(saved.v12.installmentPlans,e.before.v12.installmentPlans,'Deleting a policy does not cancel existing installment plans');
 assert.deepEqual(saved._localSyncAck317,e.before._localSyncAck317);
 assert.equal(D.diff(e.before,saved).some(change=>change.path[0]==='periodTimes'),false);
});
test('legacy view can display a missing bell schedule without creating a business edit',()=>{
 const e=environment();delete e.c.db.bellSchedule;const before=copy(e.c.db),rows=e.c.v11EnsureBellSchedule(false);
 assert.ok(Array.isArray(rows)&&rows.length>0,'Legacy rendering still gets usable bell rows');assert.deepEqual(copy(e.c.db),before);
 e.c.db={};assert.ok(e.c.v11EnsureBellSchedule(false).length>0);assert.deepEqual(e.c.db,{},'Read-only fallback does not materialize settings either');
});
test('new empty school retains fallback period display without persisting default times',()=>{
 const e=environment();e.c.db=e.c.defaultDb();const before=copy(e.c.db.periodTimes);e.c.upgradeSchoolV2();
 assert.deepEqual(copy(e.c.db.periodTimes),before);assert.ok(e.c.schoolPeriodList('').length>0);
});
test('missing periodTimes still has a read-only stage fallback',()=>{
 const e=environment(shapes['missing value']);const before=copy(e.c.db);assert.ok(e.c.schoolPeriodList('C1').length>0);assert.deepEqual(copy(e.c.db),before);
});
test('the unchanged server guard still rejects a disguised actual time or stage change',()=>{
 const e=environment(shapes['legacy array eight']);
 for(const changed of [d=>{d.periodTimes={...d.periodTimes,primary:periods(6),upper:[]};},d=>{d.periodTimes[0].start='09:15';},d=>{d.periodTimes.pop();}]){
  const after=copy(e.before);changed(after);assert.throws(()=>e.rules.validate(e.before,after),/تحويل صيغة أوقات الحصص/);
 }
});
test('the existing exact empty-stage conversion remains accepted by the guard',()=>{
 const e=environment(shapes['legacy array eight']),after=copy(e.before);after.periodTimes={...after.periodTimes,primary:[],upper:[]};assert.doesNotThrow(()=>e.rules.validate(e.before,after));
});
function calendarFixture(count){
 const e=environment(shapes['stage object with different custom counts']),b=e.c.db,A=e.c.SchoolAcademicCore;
 Object.assign(b.settings,{lessonCount:count,weeklyPeriods:count*5,maxSubjectPerDay:2,schoolDayStart:'07:30',lessonDurationMinutes:40,periodDuration:40,classDuration:40,breakAfterPeriod:4,breakMinutes:20});
 b.v12.schoolCalendar={weekDays:A.days.slice(0,5),lessonsPerDay:count,lessonMinutes:40,breakAfter:4,breakMinutes:20,dayStart:'07:30'};
 b.lessonPeriods=A.slots(b).map(row=>({id:row.period,number:row.period,start:row.start,end:row.end,duration:40}));b.timetable=[];
 e.c.SchoolAcademicStructure292Core.termPair(b,1);
 e.c.SchoolAcademicStructure292Core.saveTermPair(b,b.users[0],{yearId:1,firstStart:'2026-09-01',firstEnd:'2026-12-31',secondStart:'2027-01-01',secondEnd:'2027-06-30'});
 return{e,b};
}
for(const [from,to]of [[8,6],[6,8]])test('current calendar form still saves '+from+' to '+to+' without rewriting legacy schedules',async()=>{
 const {e,b}=calendarFixture(from),H=require('../SyncPeriods448/ui-periods-harness.cjs');
 const h=H.harness448({database:b,values:{lessonsPerDay:to,weeklyPeriods:to*5}}),result=await h.save();
 assert.equal(result.error,null);assert.equal(result.saveCount,1);assert.equal(result.saved.lessonPeriods.length,to);
 assert.equal(result.saved.settings.lessonCount,to);assertScheduleUnchanged(result.saved,h.before);
 assert.equal(local.assertTransition(h.before,result.saved,h.before.users[0]).ok,true);assert.doesNotThrow(()=>e.rules.validate(h.before,result.saved));
});
test('current calendar form still refuses removing a scheduled seventh period',async()=>{
 const {b}=calendarFixture(8),H=require('../SyncPeriods448/ui-periods-harness.cjs');
 b.timetable=[{id:'SCHEDULED7-513',yearId:1,classId:'C1',subjectId:'SUB1',staffId:'STAFF509',day:'الأحد',period:7,start:'11:50',end:'12:30'}];
 const h=H.harness448({database:b,values:{lessonsPerDay:6,weeklyPeriods:30}}),result=await h.save();
 assert.match(result.error,/الحصة 7/);assert.equal(result.saveCount,0);assertScheduleUnchanged(result.after,h.before);assert.deepEqual(result.after.timetable,h.before.timetable);
});
function legacyViews(e){
 const c=e.c,rendered=[],saved=[],notifications=[];
 Object.assign(c,{h:String,v11H:String,v11IsFullAdmin:()=>true,v11Audit(){},reportTable:(heads,rows)=>JSON.stringify({heads,rows}),pageHead:(title,subtitle,actions='')=>title+subtitle+actions,setContent:(title,body)=>rendered.push(body),saveDb:reason=>{saved.push(reason);return true;},toast:message=>notifications.push(message)});
 for(const name of ['showPeriodTimes','savePeriodTimes'])vm.runInContext(source(name),c,{filename:'index.html#'+name});
 for(const name of ['v11ShowBellSchedule','v11SaveBellSchedule']){
  const start=html.indexOf('window.'+name+'=function('),end=html.indexOf('\n};',start);assert(start>=0&&end>start,name);
  vm.runInContext(html.slice(start,end+3),c,{filename:'index.html#'+name});
 }
 return{rendered,saved,notifications};
}
test('both legacy entry points and stale save buttons open the current guarded calendar form',()=>{
 const e=environment(shapes['stage object with different custom counts']),view=legacyViews(e),routes=[],before=copy(e.c.db);
 e.c.SchoolSettings={show:tab=>routes.push(tab)};
 e.c.showPeriodTimes();e.c.savePeriodTimes();e.c.v11ShowBellSchedule();e.c.v11SaveBellSchedule();
 assert.deepEqual(routes,['calendar','calendar','calendar','calendar']);assert.equal(view.saved.length,0);assert.equal(view.notifications.length,0);assert.deepEqual(copy(e.c.db),before);
});
for(const name of ['missing value','explicit null','legacy array six','stage object with different custom counts'])test('unavailable calendar service leaves a safe read-only legacy view: '+name,()=>{
 const e=environment(shapes[name]),view=legacyViews(e),before=copy(e.c.db);delete e.c.SchoolSettings;
 e.c.showPeriodTimes();e.c.savePeriodTimes();e.c.v11ShowBellSchedule();e.c.v11SaveBellSchedule();
 assert.equal(view.saved.length,0);assert.equal(view.notifications.length,0);assert.deepEqual(copy(e.c.db),before);
 assert.equal(view.rendered.length,4);for(const body of view.rendered){assert.match(body,/للعرض فقط/);assert.doesNotMatch(body,/onclick="(?:savePeriodTimes|v11SaveBellSchedule)\(|<input\b/);}
});
