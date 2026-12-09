'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),F=require('./fixtures.cjs');
const {setup,server,apply,validate,copy,excuse,DAY}=F;
const period=(sid,extra={})=>({id:'HISTORY491-'+sid,studentId:sid,classId:'C1',yearId:1,date:DAY,period:1,subjectId:'SUB1',staffId:'TEACH479',status:'حاضر',note:'محفوظ',submitted:false,updatedBy:'ADM',updatedAt:'2026-11-01T10:00:00.000Z',...extra});
const operation=(type,payload={})=>({id:'REVIEW491-'+type,type,payload:{classId:'C1',subjectId:'SUB1',yearId:1,date:DAY,period:1,...payload}});
test('legacy unassigned period stays byte-identical in UI and native command',async()=>{
 const h=setup({period:true,role:'teacher'}),old=period('S1',{updatedBy:'TEACHER491'});delete old.subjectId;h.db.attendancePeriods=[copy(old)];const before=copy(h.db);
 h.change('S1','غائب');await h.settle();assert.deepEqual(copy(h.db.attendancePeriods),[old]);assert.equal(h.db.v12.portalQueue.length,0);
 assert.throws(()=>apply(server(),before,h.c.currentUser,operation('attendance_period',{studentId:'S1',status:'غائب',note:''})),/مرجع|مادة|معلم/);
 assert.deepEqual(before.attendancePeriods,[old]);
});
for(const type of ['attendance_period','finalize_period'])test('same physical period cannot be overwritten or finalized for another subject: '+type,()=>{
 const h=setup({period:true,role:'teacher'});h.db.attendancePeriods=['S1','S2'].map(s=>period(s,{subjectId:'SUBATT479',staffId:'OTHER',submitted:type==='finalize_period'}));const before=copy(h.db);
 assert.throws(()=>apply(server(),before,h.c.currentUser,operation(type,{studentId:'S1',status:'غائب',note:''})),/مرجع|مادة|معلم/);assert.deepEqual(copy(h.db),before);
});
test('manager lock-only mutation checks unchanged rows against timetable subject and staff',()=>{
 const h=setup({period:true});h.db.attendancePeriods=['S1','S2'].map(s=>period(s,{subjectId:'SUBATT479',staffId:'OTHER',submitted:true}));const before=copy(h.db),after=copy(before);
 after.attendancePeriodLocks=[{id:'CONFLICTLOCK491',classId:'C1',yearId:1,date:DAY,period:1,subjectId:'SUB1',staffId:'TEACH479',locked:true,rosterIds:['S1','S2'],rosterCount:2,finalizedAt:new Date().toISOString(),finalizedBy:h.c.currentUser.username}];
 h.c.SchoolAttendanceCore.refresh(after,{classId:'C1',date:DAY});assert.equal(validate(server(),before,after).accepted,false);
});
test('manager corrects a legacy yearless day without adding its missing year identity',async()=>{
 const h=setup();h.db.attendance=[{id:'YEARLESSDAY491',studentId:'S1',classId:'C1',date:DAY,status:'حاضر',note:'',submitted:false,source:'admin',updatedBy:'ADM',updatedAt:'2026-11-01T10:00:00.000Z'}];const before=copy(h.db);
 h.change('S1','غائب');await h.settle();assert.equal(h.db.attendance.length,1);assert.equal(Object.hasOwn(h.db.attendance[0],'yearId'),false);
 const v=validate(server(),before,h.db);assert(v.accepted,v.error);
});
test('yearless approved day excuse gets current year only for a genuinely new period id',async()=>{
 const h=setup({period:true}),original=excuse(h.db);delete h.db.attendance[0].yearId;delete original.yearId;const before=copy(h.db);
 h.change('S2','حاضر');await h.settle();h.click('finalize');await h.settle();assert.equal(h.db.attendancePeriodLocks.length,1,h.notices.join(';'));
 const derived=h.db.attendancePeriods.find(r=>r.studentId==='S1');assert.equal(derived.yearId,1);assert.deepEqual(h.db.attendance[0],original);const v=validate(server(),before,h.db);assert(v.accepted,v.error);
});
test('approved day excuse over an existing yearless period retains id and exact missing year',async()=>{
 const h=setup({period:true});excuse(h.db);const old=period('S1',{status:'غائب'});delete old.yearId;h.db.attendancePeriods=[old];const before=copy(h.db);
 h.change('S2','حاضر');await h.settle();h.click('finalize');await h.settle();assert.equal(h.db.attendancePeriodLocks.length,1,h.notices.join(';'));
 const derived=h.db.attendancePeriods.find(r=>r.studentId==='S1');assert.equal(derived.id,old.id);assert.equal(Object.hasOwn(derived,'yearId'),false);assert.equal(derived.status,'غائب بعذر');const v=validate(server(),before,h.db);assert(v.accepted,v.error);
});
test('daily compaction counts only current roster and preserves inactive student history',async()=>{
 const h=setup();h.db.students.find(s=>s.id==='S2').active=false;
 const inactive={id:'INACTIVEPRESENT491',studentId:'S2',classId:'C1',yearId:1,date:DAY,status:'حاضر',note:'preserve inactive pupil',source:'admin',submitted:false,updatedBy:'ADM',updatedAt:'2026-11-01T10:00:00.000Z'};h.db.attendance=[copy(inactive)];const before=copy(h.db);
 h.change('S1','حاضر');await h.settle();h.click('confirm');await h.settle();const lock=h.db.attendanceLocks[0];assert(lock,h.notices.join(';'));assert.equal(lock.rosterCount,1);assert.equal(lock.presentCount,1);assert.equal(lock.exceptionCount,0);assert.deepEqual(copy(h.db.attendance),[inactive]);const v=validate(server(),before,h.db);assert(v.accepted,v.error);
});
for(const bad of [{active:false},{deletedAt:'2026-11-01T01:00:00Z'},{cancelledAt:'2026-11-01T01:00:00Z'},{status:'cancelled'}])test('inactive day excuse is not materialized into a new lesson: '+JSON.stringify(bad),()=>{
 const h=setup({period:true});excuse(h.db);Object.assign(h.db.attendance[0],bad);const before=copy(h.db);
 assert.equal(h.c.SchoolAttendanceCore.periodExcuse491(h.db,h.db.timetable[0],'S1',DAY,'NO-COPY491'),null);assert.deepEqual(copy(h.db),before);
});
test('legacy period missing staff can be submitted unchanged without inventing its owner',async()=>{
 const h=setup({period:true});h.db.attendancePeriods=['S1','S2'].map(s=>{const p=period(s);delete p.staffId;return p;});const before=copy(h.db);
 h.click('finalize');await h.settle();assert.equal(h.db.attendancePeriodLocks.length,1,h.notices.join(';'));assert(h.db.attendancePeriods.every(r=>!Object.hasOwn(r,'staffId')));const v=validate(server(),before,h.db);assert(v.accepted,v.error);
});
for(const [name,attack]of [
 ['approved',g=>{g.approved=true;g.attendanceScore=999;}],['published',g=>{g.published=true;g.attendanceScore=999;}],
 ['status approved',g=>{g.status='approved';g.attendanceScore=999;}],['status published',g=>{g.status='published';g.attendanceScore=999;}],
 ['manual source and freeze',g=>{g.approved=true;g.attendanceSource='manual';g.total=g.attendanceScore=999;}],
 ['scope escape',g=>{g.classId='C2';g.total=g.attendanceScore=999;}]
])test('finalizing attendance cannot suppress required grade calculation with '+name,async()=>{
 const h=setup(),before=copy(h.db);h.change('S1','حاضر');await h.settle();h.change('S2','غائب');await h.settle();h.click('confirm');await h.settle();attack(h.db.monthlyAssessments.find(g=>g.id==='AUTO479'));assert.equal(validate(server(),before,h.db).accepted,false);
});
test('required automatic grade cannot be deleted while publishing its attendance lock',async()=>{
 const h=setup(),before=copy(h.db);h.change('S1','حاضر');await h.settle();h.change('S2','غائب');await h.settle();h.click('confirm');await h.settle();h.db.monthlyAssessments=h.db.monthlyAssessments.filter(g=>g.id!=='AUTO479');assert.equal(validate(server(),before,h.db).accepted,false);
});
