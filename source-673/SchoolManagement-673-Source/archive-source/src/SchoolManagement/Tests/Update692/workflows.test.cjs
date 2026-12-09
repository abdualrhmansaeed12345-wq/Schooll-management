const test=require('node:test'),assert=require('node:assert/strict'),F=require('../Transport509/fixture.cjs');
test('exam seats replay once, enforce year, enrollment, permissions and uniqueness',()=>{
 const b=F.fixture(),E=F.ctx.SchoolErpCore;E.init(b);const a=F.clone(b),x={classId:'C1',exam:'اختبار',start:1};
 E.seats(a,b.users[0],x);const before=F.clone(a);E.seats(a,b.users[0],x);assert.deepEqual(F.clone(a),before);
 const validate=(d,u)=>F.ctx.SchoolNativeExams538.validateSeats(F.input(b,d,u));
 validate(a);F.ctx.SchoolNativeApi337.validate(F.input(b,a));assert.throws(()=>validate(a,b.users.find(u=>u.role==='parent')));
 for(const change of [r=>r.number=a.examSeats[0].number,r=>r.classId='OTHER',r=>r.yearId='OLD',r=>r.studentId='OTHER']){
  const bad=F.clone(a);change(bad.examSeats[1]);assert.throws(()=>validate(bad));
 }
});
test('mixed invoice attributes only proportional transport revenue; contracts use agreed basis',()=>{
 const b=F.fixture();b.invoices=[{id:'I',yearId:'Y1',total:900,items:[{isTransport:true,quantity:1,unitPrice:200},{quantity:1,unitPrice:800}]}];
 assert.equal(F.T.reports(b).totalRevenue,180);
 const bus={driverId:'D1',contractRate692:100};assert.equal(F.T.contractEstimate({...bus,contractMode692:'monthly'},5),100);assert.equal(F.T.contractEstimate({...bus,contractMode692:'perRider'},5),500);
});
test('historical delayed post replays original amount and rejects a modified deduction',()=>{
 const b=F.fixture(),A=F.ctx.SchoolStaffDayActions,K=F.ctx.SchoolStaffAttendanceV56||require('../../Resources/Raw/staff-attendance-v56-core'),S=require('../../Resources/Raw/operations-safety-core');
 b.settings.staffAttendancePolicy={absenceDeductionAmount:250};
 const inputs=b.staff.map((s,i)=>({staffId:s.id,status:i?'حاضر':'غائب'}));
 const a=A.prepare(b,b.users[0],'2026-12-01',inputs,'post',{attendance:K,safety:S}).database;
 const audit=a.v12.operationLedger.at(-1);audit.at=new Date(Date.parse(audit.at)+45000).toISOString();
 F.ctx.SchoolNativeStaff406.validate(F.input(b,a));assert.equal(a.staffDeductions[0].amount,250);
 a.staffDeductions[0].amount++;assert.throws(()=>F.ctx.SchoolNativeStaff406.validate(F.input(b,a)));
});
test('legacy year editor checks the linked financial year and honors an explicit relink',()=>{
 const core=require('../../Resources/Raw/year-closing292-core'),b={years:[{id:'Y',start:'2025-01-01',end:'2025-12-31',financialYearId:'A'}],financialYears:[{id:'A',start:'2025-01-01',end:'2025-12-31'},{id:'B',start:'2026-01-01',end:'2026-12-31'}]};
 const proposed={id:'Y',start:'2026-02-01',end:'2026-11-01'};
 assert.throws(()=>core.assertAcademicYearPeriod(b,proposed),/المالية/);assert.equal(core.assertAcademicYearPeriod(b,{...proposed,financialYearId:'B'}).end,proposed.end);
});
test('notification recipients exclude blocked, disabled and explicitly denied users at composition time',()=>{
 const b=F.fixture(),q=F.ctx.SchoolNotificationYear312;
 for(const fields of [{blockedUntil:'2099-01-01'},{accountStatus:'disabled'},{v12Permissions:{notifications:{view:false}}},{role:'role250-missing',isFullAdmin:false}]){
  const u={...b.users[0],...fields};assert.equal(q.mayReceive(b,u,F.ctx),false);
 }
 assert.equal(q.mayReceive(b,b.users[0],F.ctx),true);
});
test('monthly bus liability posts its expense once and payment does not post it again',()=>{
 const Q=require('../Update534/fixture.cjs'),b=Q.fixture(),t=require('../../Resources/Raw/transport-management292-core');
 b.buses=[{id:'BUS1',name:'Bus',driverId:'DR',contractMode692:'perRider',contractRate692:150,active:true}];b.staff.push({id:'DR',name:'Driver',active:true});
 b.transportAssignments=['S1','S2'].map(studentId=>({studentId,busId:'BUS1',yearId:b.settings.academicYearId,active:true}));
 const day='2026-11-21',month=t.contractMonth(b,b.buses[0],day),period=day.slice(0,7),dueId=month.id+':'+period;
 assert.equal(month.amountCents,30000);assert.equal(month.id,t.contractMonth(b,b.buses[0],'2026-11-25').id);
 Q.define(b,{...month,amount:month.amountCents/100});
 const cmd={obligationId:month.id,until:day};Q.run(b,'schedule',cmd);Q.run(b,'schedule',cmd);
 assert.equal(b.recurringDues534.filter(d=>d.id===dueId).length,1);
 assert.equal(t.reports(b).totalExpenses,0);
 Q.run(b,'recognize',{date:day,dueIds:[dueId]});assert.equal(t.reports(b).totalExpenses,300);
 Q.run(b,'pay',{obligationId:month.id,date:day,accountId:'CASH1',allocations:[{dueId,amount:300}]});assert.equal(t.reports(b).totalExpenses,300);
});
