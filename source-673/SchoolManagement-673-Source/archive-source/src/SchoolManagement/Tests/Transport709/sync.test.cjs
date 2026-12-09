'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {native,D,clone,validate,captureClassMirror,registration}=require('./fixture.cjs');
const {fixture}=require('../TransportRepair512/ui-fixture.cjs');

test('saving a school vehicle or driver repairs only the stale class mirror and preserves every archived row',()=>{
 for(const kind of ['vehicle','driver']){
  const d=fixture(),ctx=native(),actor=d.users.find(u=>u.id==='ADMIN');ctx.db=d;
  d.v6StudentClassSnapshot=Object.fromEntries(d.students.map(s=>[s.id,'OLD-CLASS']));
  d.academicHistory=[{id:'ARCHIVE709',studentId:'S1',yearId:'OLD-YEAR',classId:'OLD-CLASS',record:{sealed:true},grades:[{subject:'MATH',score:94}]}];
  const before=clone(d);
  if(kind==='vehicle')ctx.SchoolTransportManagement292Core.saveVehicle(d,actor,{name:'حافلة المدرسة',studentCapacity:24,contractMode692:'owned',contractRate692:0});
  else ctx.SchoolTransportManagement292Core.saveDriver313(d,actor,{name:'سائق تجربة المدرسة',phone:'700000709'});
  captureClassMirror(ctx);
  assert.deepEqual(d.academicHistory,before.academicHistory);
  assert.deepEqual(d.v6StudentClassSnapshot,Object.fromEntries(d.students.map(s=>[s.id,s.classId||''])));
  const changes=D.diff(before,d);assert.ok(changes.every(c=>!['academicHistory','historicalResultImports','grades'].includes(c.path[0])));
  assert.doesNotThrow(()=>validate(before,changes,actor));
 }
});

test('the historical guard still rejects standalone fabricated or amended archives',()=>{
 const d=fixture(),actor=d.users[0],before=clone(d);d.academicHistory=[{id:'UNAUTHORIZED709',studentId:'S1',yearId:'Y1',classId:'C1',result:'passed'}];
 assert.throws(()=>validate(before,D.diff(before,d),actor),/التاريخي|التاريخية|اعتماد/);
});

test('original ninth-to-tenth decision replays after registration with exact state and no duplicate fees or enrollment',()=>{
 const f=registration();validate(f.before,f.decisionChanges,f.actor);validate(f.approved,f.registrationChanges,f.actor);
 const replay=validate(f.db,f.decisionChanges,f.actor);assert.deepEqual(replay,f.db);
 assert.equal(replay.enrollments.filter(e=>e.studentId==='S1'&&String(e.yearId)==='2').length,1);
 assert.equal(replay.invoices.filter(i=>i.studentId==='S1'&&String(i.yearId)==='2').length,1);
 const changed=clone(f.decisionChanges);changed.find(c=>c.after?.approvedBy).after.toClassId=f.stay;
 assert.throws(()=>validate(f.db,changed,f.actor),/إعادة قرار الإدارة|تعارض/);
 const another={...f.actor,id:'OTHER709',username:'other709'};f.db.users.push(another);
 assert.throws(()=>validate(f.db,f.decisionChanges,another),/هوية المنفذ/);
 const revoked={...f.actor,role:'teacher',isFullAdmin:false};f.db.users[0]=revoked;
 assert.throws(()=>validate(f.db,f.decisionChanges,revoked),/هوية المنفذ/);
});

test('complete original registration group replays with its exact actor and immutable audit payload',()=>{
 const f=registration();const accepted=validate(f.approved,f.registrationChanges,f.actor);
 const replay=validate(accepted,f.registrationChanges,f.actor);assert.deepEqual(replay,accepted);
 assert.equal(replay.v6AuditLog.filter(r=>r.id==='REG709-AUDIT').length,1);
 assert.equal(replay.v12.registrationRequests.filter(r=>r.studentId==='S1').length,1);
 for(const field of ['userId','username','createdAt','details','action']){
  const tampered=clone(f.registrationChanges),audit=tampered.find(c=>c.path[0]==='v6AuditLog'&&c.after?.id==='REG709-AUDIT');audit.after[field]='TAMPERED709';
  assert.throws(()=>validate(accepted,tampered,f.actor),/تدقيق|التاريخي|تعارض|immutable/i,field);
 }
 const another={...f.actor,id:'OTHER709',username:'other709'},otherState=clone(accepted);otherState.users.push(another);
 assert.throws(()=>validate(otherState,f.registrationChanges,another),/المنفذ|صلاحية|التدقيق/);
});

test('registration audit retry does not permit an old audit field update, deletion, or extra school history',()=>{
 const f=registration(),accepted=validate(f.approved,f.registrationChanges,f.actor);
 for(const mutate of [d=>{d.v6AuditLog[0].details='changed';},d=>{d.v6AuditLog=[];},d=>{d.academicHistory.push({id:'FORGED709',studentId:'S1',classId:f.up,yearId:2});}]){
  const after=clone(accepted);after.academicHistory=after.academicHistory||[];mutate(after);
  assert.throws(()=>validate(accepted,D.diff(accepted,after),f.actor),/تدقيق|التاريخي|التاريخية|اعتماد/);
 }
});
