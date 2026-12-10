'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../Transport509/fixture.cjs'),A=require('../../Resources/Raw/staff-day-actions.js'),K=require('../../Resources/Raw/staff-attendance-v56-core.js'),S=require('../../Resources/Raw/operations-safety-core.js');
test('absent employee saved and posted after a delayed client audit has one verified deduction',()=>{
 const b=F.fixture();b.settings.staffAttendancePolicy={workStart:'07:30',workEnd:'13:30',absenceDeductionAmount:250};
 const rows=b.staff.map((s,i)=>({staffId:s.id,status:i?'حاضر':'غائب'}));
 const Real=Date;let ms=Real.parse('2026-12-01T08:00:00Z');
 const delayed={...S,audit(...args){ms+=45000;return S.audit(...args);}};
 let saved,posted;
 try{
  global.Date=class extends Real{constructor(...args){super(...(args.length?args:[ms]));}static now(){return ms;}};
  saved=A.prepare(b,b.users[0],'2026-12-01',rows,'save',{attendance:K,safety:delayed}).database;
  ms+=60000;
  posted=A.prepare(saved,b.users[0],'2026-12-01',rows,'post',{attendance:K,safety:delayed}).database;
 }finally{global.Date=Real;}
 for(const [before,after] of [[b,saved],[saved,posted],[b,posted]])F.ctx.SchoolNativeStaff406.validate(F.input(before,after));
 assert.equal(posted.staffDeductions.length,1);assert.equal(posted.staffDeductions[0].amount,250);
 const altered=F.clone(posted);altered.staffDeductions[0].amount=500;
 assert.throws(()=>F.ctx.SchoolNativeStaff406.validate(F.input(saved,altered)),/الخصم/);
});
