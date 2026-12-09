'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const payroll = require('../../Resources/Raw/payroll-v57-core.js');
const staff = {id:1,salary:1000};
const attendance = {id:'a1',staffId:1,date:'2026-10-10',yearId:1,status:'غائب',deductionAmount:50};
const deduction = {id:'d1',staffId:1,attendanceId:'a1',date:'2026-10-10',salaryMonth:'2026-11',yearId:1,expenseKind:'salaryAbsenceDeduction',amount:50,voucherId:'v1'};
const voucher = {...deduction,id:'v1',type:'payment'};
const cases = [
 ['voucher carryover counts once',[attendance],[deduction],[voucher],[0,50]],
 ['cancelled voucher preserves original',[attendance],[deduction],[{...voucher,cancelled:true}],[50,0]],
 ['zero voucher preserves original',[attendance],[deduction],[{...voucher,amount:0}],[50,0]],
 ['unlinked expense does not suppress attendance',[attendance],[],[{...voucher,attendanceId:undefined,expenseKind:'rent'}],[50,0]],
 ['other employee voucher does not suppress attendance',[attendance],[],[{...voucher,staffId:2}],[50,0]],
 ['excused absence stays zero',[{...attendance,excused:true}],[deduction],[voucher],[0,0]],
 ['deduction without voucher is carried once',[attendance],[{...deduction,voucherId:undefined}],[],[0,50]],
 ['ordinary attendance remains unchanged',[attendance],[],[],[50,0]],
 ['different explicit year does not suppress original',[attendance],[],[{...voucher,yearId:2}],[50,50]]
];
for(const [name,a,d,v,expected] of cases) test(name,()=>{
 const db={staff:[staff],staffAttendance:a,staffDeductions:d,financialVouchers:v};
 const actual=['2026-10','2026-11'].map(month=>payroll.model(db,staff,{month}).current.absence);
 assert.deepEqual(actual,expected);
});
