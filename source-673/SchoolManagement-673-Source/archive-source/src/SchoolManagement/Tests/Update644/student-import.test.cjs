'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Q=require('../Sync445/year-fixture.cjs'),A=require('../../Resources/Raw/academic-structure292-core.js'),I=require('../../Resources/Raw/student-identity-core.js'),Import=require('../../Resources/Raw/student-import-core.js');
test('indexed previous enrollment agrees with original ordering and ignores inactive/current/future entries',()=>{
 const db={years:[{id:'Y1',start:'2023'},{id:'Y2',start:'2024'},{id:'Y3',start:'2025'},{id:'Y4',start:'2026'}],enrollments:[{id:'A',studentId:'S',yearId:'Y1'},{id:'B',studentId:'S',yearId:'Y2'},{id:'C',studentId:'S',yearId:'Y3',active:false},{id:'D',studentId:'S',yearId:'Y4'},{id:'E',studentId:'T',yearId:'Y2'}]};
 const before=structuredClone(db),lookup=I.enrollmentLookup644(db);
 assert.equal(lookup.latest('S','Y3').id,'B');for(const s of ['S','T','missing'])for(const y of ['','Y1','Y2','Y3','Y4','unknown'])assert.deepEqual(lookup.latest(s,y),I.latestEnrollment(db,s,y));assert.deepEqual(db,before);
});
function fixture(){const db=Q.fixture();A.init(db);db.students[0].studentNo='ACAD-0001';db.students[0].code='ACAD-0001';return db;}
function row(db,extra={}){const s=db.students[0];return {name:s.fullName||s.name,classId:s.classId||db.classes[0].id,gender:s.gender||s.sex||'male',studentNo:s.studentNo,...extra};}
test('different academic number for matching student is flagged before mutation',async()=>{
 const db=fixture(),before=structuredClone(db),p=await Import.prepare(db,[row(db,{studentNo:'DIFFERENT-644'})],{duplicates:'update',actor:db.users[0]},{yield:async()=>{}});
 assert.equal(p.stats.invalid,1);assert.match(p.preview[0].status,/رقم السجل الأكاديمي/);assert.equal(p.students[0].studentNo,'ACAD-0001');assert.deepEqual(db,before);
});
test('equivalent number spelling never replaces the stored academic number',async()=>{
 const db=fixture(),before=structuredClone(db),p=await Import.prepare(db,[row(db,{studentNo:'acad0001'})],{duplicates:'update',actor:db.users[0]},{yield:async()=>{}});
 assert.equal(p.stats.updated,1);assert.equal(p.students[0].studentNo,'ACAD-0001');assert.deepEqual(db,before);
});
test('same new pupil twice without a supplied number produces only one pupil',async()=>{
 const db=fixture(),s=row(db,{name:'طالب تجريبي جديد 644',studentNo:''}),before=structuredClone(db);
 const p=await Import.prepare(db,[s,s],{duplicates:'update',actor:db.users[0]},{yield:async()=>{}});
 assert.equal(p.stats.added,1);assert.equal(p.stats.updated,0);assert.equal(p.stats.skipped,1);assert.equal(p.students.length,before.students.length+1);assert.deepEqual(db,before);
});
