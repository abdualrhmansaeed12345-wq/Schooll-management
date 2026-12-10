'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {host}=require('./records-host.cjs');

function fixture(){
 const h=host(16384),w=h.root,d=h.database;
 d.years=[{id:'Y5',status:'active',startDate:'2026-09-01',endDate:'2027-08-31'}];
 d.staff=[{id:'STAFF725',name:'Synthetic employee',active:true}];
 d.staffAttendance=[];d.staffAttendanceDays=[];d.staffDeductions=[];
 d.v12.operationLedger=w.SchoolLazyMedia723.cloneJson(d.monthlyAssessments);
 for(const file of ['staff-attendance-v56-core.js','operations-safety-core.js','staff-day-actions.js'])h.load(file);
 h.project=value=>JSON.parse(JSON.stringify(w.SchoolLazyMedia723.project(value)));
 return h;
}

test('a staff attendance day prepares, applies and rolls back without expanding historical audit pages',()=>{
 const h=fixture(),d=h.database,w=h.root,A=w.SchoolStaffDayActions,K=w.SchoolStaffAttendanceV56Core,S=w.SchoolOperationsSafety;
 const before=A.snapshot(d),original=d.v12.operationLedger;
 const plan=A.prepare(d,d.users[0],'2026-12-01',[{staffId:'STAFF725',status:'حاضر',checkIn:'07:30',checkOut:'13:30'}],'save',{attendance:K,safety:S});
 assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
 assert.equal(d.staffAttendance.length,0);assert.equal(original.length,16384);
 assert.deepEqual(h.project(original),h.stored.marker);
 assert.equal(plan.database.staffAttendance.length,1);assert.equal(plan.database.v12.operationLedger.length,16385);
 A.apply(d,plan.database);
 assert.equal(d.staffAttendance[0].status,'حاضر');assert.equal(d.v12.operationLedger.length,16385);
 assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
 plan.database.staffAttendance[0].status='غائب';plan.database.v12.operationLedger[16384].action='changed candidate';
 assert.equal(d.staffAttendance[0].status,'حاضر');assert.equal(d.v12.operationLedger[16384].action,'saveStaffAttendanceDay');
 A.apply(d,before);
 assert.equal(d.staffAttendance.length,0);assert.equal(d.staffAttendanceDays.length,0);assert.equal(d.staffDeductions.length,0);
 assert.deepEqual(h.project(d.v12.operationLedger),h.stored.marker);
 assert.equal(h.counts.pages,0);assert.equal(h.counts.bodies,0);
});

test('a stale school generation cannot create or apply a staff-day rollback image',()=>{
 const h=fixture(),d=h.database,A=h.root.SchoolStaffDayActions,original=d.v12.operationLedger;
 const target={staffAttendance:[{id:'KEEP-ATT'}],staffAttendanceDays:[{id:'KEEP-DAY'}],staffDeductions:[{id:'KEEP-DED'}],v12:{operationLedger:[{id:'KEEP-AUDIT'}]}};
 const originalTarget={...target,v12:{...target.v12}};
 h.root.__schoolUiGeneration313='REPLACED-SCHOOL';
 assert.throws(()=>A.snapshot(d),/مساحة|جلسة|generation/i);
 assert.throws(()=>A.apply(target,d),/مساحة|جلسة|generation/i);
 for(const key of ['staffAttendance','staffAttendanceDays','staffDeductions'])assert.equal(target[key],originalTarget[key]);
 assert.equal(target.v12.operationLedger,originalTarget.v12.operationLedger);
 assert.equal(d.v12.operationLedger,original);assert.equal(d.staffAttendance.length,0);assert.equal(h.counts.pages,0);
});
