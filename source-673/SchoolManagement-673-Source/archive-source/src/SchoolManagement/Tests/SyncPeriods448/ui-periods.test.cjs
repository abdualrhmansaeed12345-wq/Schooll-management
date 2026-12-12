'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const H=require('./ui-periods-harness.cjs'),B=require('../../Resources/Raw/operation-batch305.js');
const output=path.join(H.root,'artifacts/SyncPeriods448-20261028'),results=[],fixtures={};
fs.mkdirSync(output,{recursive:true});
const html=fs.readFileSync(path.join(H.raw,'index.html'),'utf8');
const academicView=db=>H.copy({settings:db.settings,calendar:db.v12.schoolCalendar,lessonPeriods:db.lessonPeriods,years:db.years,terms:db.terms,termStates:db.termStates,academicAudit:db.v12.academicStructureAudit292,ledger:db.v12.operationLedger});
async function test(name,run){try{const detail=await run();results.push({name,passed:true,...detail});}catch(error){results.push({name,passed:false,error:String(error.stack||error)});}}
// Reconstruct the seven-lesson schedule when running from a clean checkout.
function sevenLessons(){
 const h=H.harness448(),db=h.before;
 const days=h.ctx.SchoolAcademicCore.days;
 db.timetable=Array.from({length:7},(_,i)=>{
  const t=db.lessonPeriods[i%2];
  return {id:'LESSON448-'+i,yearId:'Y1',classId:'C1',subjectId:'SUB1',staffId:'TEACHER1',
   day:days[Math.floor(i/2)],period:t.number,start:t.start,end:t.end};
 });
 return db;
}
function useV9(h){
 Object.assign(h.ctx,{SchoolOperationUsage413:{plan:()=>({count:0}),accept(){},carry(){}},schoolV9ScopedDb:()=>h.ctx.db,schoolV9ReadLicense:()=>({}),schoolV9BasePersist:h.ctx.schoolV8Persist});
 for(const name of ['schoolV9RestoreDb','schoolV9Persist'])vm.runInContext(H.inlineFunction448(html,name),h.ctx,{filename:'index.html#'+name});
 h.ctx.saveDb=h.ctx.schoolV9Persist;
}
async function accepted(name,options={}){
 const h=H.harness448(options);useV9(h);const result=await h.save();assert.equal(result.error,null);assert.equal(result.saveCount,1);
 const packet=H.packet448(h.ctx,h.before,result.saved,name),validation=H.validate448(h.ctx,packet);fixtures[name]=packet;
 assert.equal(validation.accepted,true,validation.error);const batches=B.batches(packet.changes,packet.after);assert.equal(batches.length,1,'calendar graph must stay in one operation');
 return {h,result,packet,detail:{changes:packet.changes.length,serverAccepted:true,batches:batches.length}};
}
async function rejected(name,options,match){
 const h=H.harness448(options);useV9(h);const before=academicView(h.before),result=await h.save();assert(result.error,'expected local rejection');if(match)assert.match(result.error,match);assert.equal(result.saveCount,0);assert.deepEqual(academicView(h.ctx.db),before);assert.equal(h.fields.cfg_lessonsPerDay.value,String(options.values?.lessonsPerDay??6));return {message:result.error,saves:0,unchanged:true};
}
function curriculum(h,entries){
 h.ctx.document.createElement=tag=>({tag,dataset:{},setAttribute(name,value){this[name]=value;}});
 const nodes=entries.map(row=>({dataset:{subject:row.subjectId},checked:true})),oldQuery=h.ctx.document.querySelectorAll;
 Object.assign(h.fields,{acClass:{value:'C1'},acAllSubjects:{checked:false},acSubjects:{innerHTML:'',appendChild(node){if(node.id)h.fields[node.id]=node;}}});
 h.ctx.document.querySelectorAll=selector=>selector==='[data-subject]'||selector==='[data-subject]:checked'?nodes:oldQuery(selector);
 h.ctx.document.querySelector=selector=>{const match=/^\[data-periods="([^"]+)"\]$/.exec(selector);return match?{value:String(entries.find(row=>row.subjectId===match[1])?.weeklyPeriods||0)}:null;};
 h.ctx.setContent=()=>{};vm.runInContext(fs.readFileSync(path.join(H.raw,'academic.js'),'utf8'),h.ctx,{filename:'academic.js'});h.ctx.SchoolAcademic.show('classSubjectsV13107');h.curriculumBefore448=H.copy(h.ctx.db);
 const button={dataset:{ac:'save-subjects',id:''}},event={preventDefault(){},target:{closest:selector=>selector==='[data-ac]'?button:null}};
 for(const fn of h.listeners.click||[])fn(event);
}
(async()=>{
 let six;
 await test('calendar_8_to_6',async()=>{const r=await accepted('calendar_six');six=r.packet.after;assert.equal(six.lessonPeriods.length,6);assert.equal(six.lessonPeriods[5].end,'11:50');assert.equal(six.classCurricula.find(x=>x.id==='OTHER-CUR').weeklyPeriods,40);return r.detail;});
 await test('calendar_6_to_8',async()=>{const r=await accepted('calendar_eight',{database:six,values:{lessonsPerDay:8,weeklyPeriods:40}});assert.equal(r.packet.after.lessonPeriods.length,8);assert.equal(r.packet.after.lessonPeriods[7].end,'13:10');return r.detail;});
 await test('custom_45_zero_break_0800',async()=>{const r=await accepted('calendar_45_zero',{values:{lessonMinutes:45,breakMinutes:0,dayStart:'08:00'}}),s=r.packet.after.settings;assert.equal(r.packet.after.lessonPeriods[5].end,'12:30');for(const key of ['lessonDurationMinutes','periodDuration','classDuration'])assert.equal(s[key],45);assert.equal(s.schoolDayStart,'08:00');assert.equal(s.breakMinutes,0);return r.detail;});
 await test('duration_lower_bound_5',async()=>{const r=await accepted('calendar_duration_5',{values:{lessonMinutes:5}});assert.equal(r.packet.after.lessonPeriods[0].end,'07:35');return r.detail;});
 await test('duration_upper_bound_180',async()=>{const r=await accepted('calendar_duration_180',{values:{dayStart:'04:00',lessonMinutes:180}});assert.equal(r.packet.after.lessonPeriods[5].end,'22:20');return r.detail;});
 await test('current_seventh_blocked_before_save',async()=>{const base=H.harness448().before;base.timetable=[{id:'CURRENT7',yearId:'Y1',classId:'C1',subjectId:'SUB1',staffId:'TEACHER1',day:'الأحد',period:7,start:'11:50',end:'12:30'}];return rejected('current7',{database:base},/Synthetic one.*الحصة 7/);});
 await test('historical_eighth_preserved',async()=>{const base=H.harness448().before,old={id:'HISTORICAL8',yearId:'OLD',classId:'OLD-CLASS',subjectId:'OLD-SUBJECT',staffId:'OLD-TEACHER',day:'الأحد',period:8,start:'12:30',end:'13:10'};base.timetable=[old];const r=await accepted('calendar_historical',{database:base});assert.deepEqual(r.packet.after.timetable,[old]);return r.detail;});
 await test('current_sixth_preserved',async()=>{const base=H.harness448().before,row={id:'CURRENT6',yearId:'Y1',classId:'C1',subjectId:'SUB1',staffId:'TEACHER1',day:'الأحد',period:6,start:'11:10',end:'11:50'};base.timetable=[row];const r=await accepted('calendar_current_sixth',{database:base});assert.deepEqual(r.packet.after.timetable,[row]);return r.detail;});
 for(const [name,values]of [['late_day',{dayStart:'23:00'}],['weekly_capacity',{weeklyPeriods:31}],['duration_low',{lessonMinutes:4}],['duration_high',{lessonMinutes:181}],['fractional_count',{lessonsPerDay:6.5}],['break_negative',{breakMinutes:-1}],['break_high',{breakMinutes:121}],['break_after_count',{breakAfter:7}]])await test(name+'_blocked',()=>rejected(name,{values}));
 await test('closed_year_rolls_back',async()=>{const base=H.harness448().before;base.settings.closedYearIds=['Y1'];return rejected('closed',{database:base},/مقفلة/);});
 await test('failed_native_save_rolls_back_replaced_root',()=>rejected('failed-save',{failSave:true},/تعذر حفظ/));
 await test('curriculum_ui_six',async()=>{const h=H.harness448({database:six});useV9(h);curriculum(h,[{subjectId:'SUB1',weeklyPeriods:6},{subjectId:'SUB2',weeklyPeriods:4}]);assert.equal(h.saves.length,1,JSON.stringify(h.notifications));const packet=H.packet448(h.ctx,h.curriculumBefore448,h.saves[0],'curriculum_six'),v=H.validate448(h.ctx,packet);fixtures.curriculum_six=packet;assert.equal(v.accepted,true,v.error);assert.equal(packet.after.classSubjects[0].weeklyPeriods,6);assert.equal(packet.after.classCurricula.find(x=>x.id==='OTHER-CUR').weeklyPeriods,40);return {changes:packet.changes.length,serverAccepted:true};});
 await test('curriculum_ui_eight',async()=>{const h=H.harness448();useV9(h);curriculum(h,[{subjectId:'SUB1',weeklyPeriods:10},{subjectId:'SUB2',weeklyPeriods:6}]);assert.equal(h.saves.length,1,JSON.stringify(h.notifications));const packet=H.packet448(h.ctx,h.curriculumBefore448,h.saves[0],'curriculum_eight'),v=H.validate448(h.ctx,packet);fixtures.curriculum_eight=packet;assert.equal(v.accepted,true,v.error);return {changes:packet.changes.length,serverAccepted:true};});
 await test('curriculum_excess_rejected_before_save',async()=>{const h=H.harness448({database:six});useV9(h);curriculum(h,[{subjectId:'SUB1',weeklyPeriods:31}]);assert.equal(h.saves.length,0);assert.deepEqual(H.copy(h.ctx.SchoolDelta250.diff(h.curriculumBefore448,h.ctx.db)),[]);return {saves:0,unchanged:true};});
 await test('legacy_startup_preserves_45_and_zero',async()=>{
  const h=H.harness448({database:fixtures.calendar_45_zero.after}),ctx=h.ctx;
  for(const name of ['schoolV6Number','schoolV6TimeToMinutes','schoolV6MinutesToTime','schoolV6LessonDuration448','schoolV6BuildLessonPeriods','schoolV6Ensure'])vm.runInContext(H.inlineFunction448(html,name),ctx,{filename:'index.html#'+name});
  Object.assign(ctx,{SCHOOL_V6_PRODUCT_NAME:'Synthetic',schoolV6Array:key=>(ctx.db[key]||=[]),schoolV6SeedClasses(){},schoolV6SeedGeography(){},schoolV6Users:()=>[],schoolV6Students:()=>[],schoolV6Staff:()=>[],schoolV6InitializeAttendanceKeys(){}});
  ctx.schoolV6Ensure();assert.deepEqual(H.copy(ctx.db.lessonPeriods),fixtures.calendar_45_zero.after.lessonPeriods);assert.equal(ctx.db.settings.lessonDurationMinutes,45);assert.equal(ctx.db.settings.breakMinutes,0);return {periodRows:6,duration:45,breakMinutes:0};
 });
 await test('weekly_capacity_tracks_default_and_preserves_custom',async()=>{
  const h=H.harness448({values:{lessonsPerDay:8,weeklyPeriods:40}}),events={},count=h.fields.cfg_lessonsPerDay,weekly=h.fields.cfg_weeklyPeriods;
  count.addEventListener=(name,fn)=>events[name]=fn;const dayNodes=h.ctx.SchoolAcademicCore.days.slice(0,5).map(day=>({dataset:{cfgDay:day},addEventListener(){}}));
  h.ctx.document.querySelectorAll=selector=>selector==='[data-cfg-day]'||selector==='[data-cfg-day]:checked'?dayNodes:[];
  const source=fs.readFileSync(path.join(H.raw,'school-settings.js'),'utf8').replace('w.SchoolSettings={show,mount,','w.SchoolSettings={__bind448:bindCalendar448,show,mount,');
  vm.runInContext(source,h.ctx);h.ctx.SchoolSettings.__bind448();count.value='6';events.input();assert.equal(weekly.value,'30');
  count.value='8';events.input();assert.equal(weekly.value,'40');weekly.value='24';count.value='6';events.input();assert.equal(weekly.value,'24');return {default:'40 -> 30 -> 40',customPreserved:24};
 });
 await test('rollback_preserves_unrelated_fields_and_rows',async()=>{
  const h=H.harness448({failSave:true});useV9(h);const original=h.ctx.schoolV9RestoreDb;
  h.ctx.schoolV9RestoreDb=raw=>{original(raw);const current=h.ctx.db;current.settings.unrelatedSetting448='keep';current.v12.unrelated448={value:42};current.terms.push({id:'OTHER-TERM',yearId:'OLD',name:'Other year'});current.v12.academicStructureAudit292.push({id:'OTHER-AUDIT',action:'other'});current.v12.operationLedger.push({id:'OTHER-LEDGER',action:'other'});};
  const result=await h.save(),current=h.ctx.db;assert(result.error);assert.equal(current.settings.lessonCount,8);assert.equal(current.lessonPeriods.length,8);assert.equal(current.settings.unrelatedSetting448,'keep');assert.equal(current.v12.unrelated448.value,42);assert(current.terms.some(row=>row.id==='OTHER-TERM'));assert.deepEqual(H.copy(current.v12.academicStructureAudit292),[{id:'OTHER-AUDIT',action:'other'}]);assert.deepEqual(H.copy(current.v12.operationLedger),[{id:'OTHER-LEDGER',action:'other'}]);assert.deepEqual(H.copy(current.timetable),h.before.timetable);return {rollback:true,unrelatedPreserved:true};
 });
 for(const change of ['school','year','generation'])await test('rollback_does_not_touch_changed_'+change,async()=>{
  const h=H.harness448({failSave:true});useV9(h);const original=h.ctx.schoolV9RestoreDb;let expected;
  h.ctx.schoolV9RestoreDb=raw=>{original(raw);const next=H.copy(h.before);next.settings.weeklyPeriods=28;next.settings.scopeSentinel448=change;if(change==='school')next.settings.schoolCode='OTHER-SCHOOL';if(change==='year')next.settings.academicYearId='OTHER-YEAR';if(change==='generation')h.ctx.__schoolUiGeneration313=1;h.ctx.db=next;expected=H.copy(next);};
  const result=await h.save();assert(result.error);assert.deepEqual(H.copy(h.ctx.db),expected);return {scope:change,untouched:true};
 });
 for(const mode of ['seven','six','historical','unrelated','closed'])await test('curriculum_schedule_'+mode,async()=>{
  const file=path.join(output,'ServerRules/curriculum-existing-seven-fixture.json');
  const base=fs.existsSync(file)?H.copy(JSON.parse(fs.readFileSync(file,'utf8')).before):sevenLessons();
  assert.equal(base.timetable.length,7);
  if(mode==='six')base.timetable=base.timetable.slice(0,6);
  if(mode==='historical')base.timetable.forEach(row=>row.yearId='OLD');
  if(mode==='unrelated')base.timetable.forEach(row=>row.classId='C2');
  if(mode==='closed'){base.timetable=[];base.settings.closedYearIds=['Y1'];}
  const h=H.harness448({database:base});useV9(h);curriculum(h,[{subjectId:'SUB1',weeklyPeriods:6},{subjectId:'SUB2',weeklyPeriods:4}]);
  if(mode==='seven'||mode==='closed'){assert.equal(h.saves.length,0);assert.deepEqual(H.copy(h.ctx.SchoolDelta250.diff(h.curriculumBefore448,h.ctx.db)),[]);assert(h.notifications.some(text=>text.includes(mode==='closed'?'مقفلة':'نصاب')));return {saves:0,unchanged:true};}
  assert.equal(h.saves.length,1,JSON.stringify(h.notifications));const packet=H.packet448(h.ctx,h.curriculumBefore448,h.saves[0],'curriculum_'+mode),validation=H.validate448(h.ctx,packet);assert.equal(validation.accepted,true,validation.error);assert.deepEqual(packet.after.timetable,packet.before.timetable);fixtures['curriculum_'+mode]=packet;return {serverAccepted:true,timetablePreserved:true};
 });
 const report={at:new Date().toISOString(),passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length,results};
 fs.writeFileSync(path.join(output,'ui-fixtures-final.json'),JSON.stringify(fixtures));
 fs.writeFileSync(path.join(output,'ui-tests-final.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));if(report.failed)process.exitCode=1;
})().catch(error=>{console.error(error.stack);process.exitCode=1;});
