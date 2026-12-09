'use strict';
const fs=require('node:fs'),path=process.argv[2];
const suite=JSON.parse(fs.readFileSync(path,'utf8')),fixture=require('../Sync445/year-fixture.cjs');
const {create}=require('../Update527/funds.test.cjs'),delta=require('../../Resources/Raw/operation-delta250.js');
for(const type of ['bank','cash']){
 const before=fixture.fixture(),after=structuredClone(before);
 create(after,type);
 const changes=delta.diff(before,after);
 suite.cases.push({name:'audited '+type+' definition',accepted:true,input:{before,after,changes}});
 suite.cases.push({name:type+' missing its own witness',accepted:false,input:{before,after,changes:changes.filter(c=>c.after?.kind!=='bankSettings')}});
}
{
 const before=fixture.fixture(),A=require('../../Resources/Raw/staff-day-actions'),K=require('../../Resources/Raw/staff-attendance-v56-core'),S=require('../../Resources/Raw/operations-safety-core');
 before.staff=[{id:'STAFF509',name:'Synthetic payroll',active:true}];
 before.settings.staffAttendancePolicy={workStart:'07:30',workEnd:'13:30',absenceDeductionAmount:250};
 before.staffAttendance=[];before.staffAttendanceDays=[];before.staffDeductions=[];
 const inputs=[{staffId:'STAFF509',status:'غائب'}],day='2026-12-01',deps={attendance:K,safety:S};
 const saved=A.prepare(before,before.users[0],day,inputs,'save',deps).database;
 const posted=A.prepare(saved,before.users[0],day,inputs,'post',deps).database;
 for(const [name,b,a] of [['saved absence',before,saved],['posted absence deduction',saved,posted],['offline saved and posted absence',before,posted]]){
  suite.cases.push({name,accepted:true,input:{before:b,after:a,changes:delta.diff(b,a)}});
 }
 const delayed=structuredClone(posted),audit=delayed.v12.operationLedger.at(-1);audit.at=new Date(Date.parse(audit.at)+45000).toISOString();
 suite.cases.push({name:'historical delayed attendance posting',accepted:true,input:{before:saved,after:delayed,changes:delta.diff(saved,delayed)}});
 const wrong=structuredClone(posted);wrong.staffDeductions[0].amount=500;
 suite.cases.push({name:'altered absence amount',accepted:false,input:{before:saved,after:wrong,changes:delta.diff(saved,wrong)}});
}
{
 const F=require('../Transport509/fixture.cjs'),b=fixture.fixture();F.ctx.SchoolErpCore.init(b);const a=structuredClone(b);
 F.ctx.SchoolErpCore.seats(a,b.users[0],{classId:'C1',exam:'اختبار',start:1});
 suite.cases.push({name:'allocate exam seats',accepted:true,input:{before:b,after:a,changes:delta.diff(b,a)}});
 const bad=structuredClone(a);bad.examSeats[1].number=bad.examSeats[0].number;
 suite.cases.push({name:'duplicate exam seat',accepted:false,input:{before:b,after:bad,changes:delta.diff(b,bad)}});
}
fs.writeFileSync(path,JSON.stringify(suite));
