'use strict';
const {fixture,request,approve,clone,T,D,ctx}=require('./fixture.cjs');
const cases=[];
function add(name,before,after,accepted){cases.push({name,accepted,before,after,changes:JSON.parse(JSON.stringify(D.diff(before,after)))});}
let b=fixture();request(b);let a=clone(b);approve(a);add('approve-staff-month',b,a,true);
b=fixture();a=clone(b);request(a,a.users[0]);approve(a);add('atomic-office-request-and-approval',b,a,true);
b=fixture();request(b);approve(b);a=clone(b);T.cancelStaffTransport509(a,a.users[0],'REQ509',{reason:'Synthetic unused subscription cancellation',at:'2026-11-02T08:00:00Z'});add('cancel-unpaid-subscription',b,a,true);
const cancelled=clone(a),paidBefore=clone(b);paidBefore.salaryPayments=[{id:'PAID509',staffId:'ST1',salaryMonth:'2026-11',date:'2026-11-02',amount:88000,status:'paid'}];const paidAfter=clone(cancelled);paidAfter.salaryPayments=clone(paidBefore.salaryPayments);add('reject-cancellation-after-salary-paid',paidBefore,paidAfter,false);
b=fixture();request(b);a=clone(b);approve(a);a.salaryDeductions[0].amount=1;add('reject-deduction-amount-tamper',b,a,false);
b=fixture();a=clone(b);a.salaryDeductions.push({id:'FORGED509',staffId:'ST1',month:'2026-11',amount:500});add('reject-standalone-deduction',b,a,false);
b=fixture();b.salaryDeductions=[{id:'LEGACY509',staffId:'ST1',month:'2026-10',amount:500,status:'approved'}];a=clone(b);a.salaryDeductions[0].amount=50;add('reject-unrelated-deduction-edit',b,a,false);
b=fixture();request(b);a=clone(b);approve(a);a.transportAssignments=a.transportAssignments.filter(r=>r.passengerKind!=='staff');add('reject-half-committed-subscription',b,a,false);
b=fixture();request(b);a=clone(b);approve(a);a.salaryDeductions[0].currency='USD';add('reject-incompatible-currency',b,a,false);
b=fixture();request(b);a=clone(b);approve(a);b.v12.ledger250={periods:[{id:'CLOSED509',status:'closed',from:'2026-11-01',to:'2026-11-30'}]};a.v12.ledger250=clone(b.v12.ledger250);add('reject-closed-financial-period',b,a,false);
b=fixture();a=clone(b);a.users.find(u=>u.id==='DRIVER1').staffId='MISSING-STAFF';add('reject-driver-missing-staff-link',b,a,false);
b=fixture();a=clone(b);a.users.find(u=>u.id==='DRIVER1').dataScope='school';add('reject-driver-school-wide-scope',b,a,false);
b=fixture();a=clone(b);a.users.find(u=>u.id==='DRIVER2').staffId='D1';add('reject-duplicate-driver-account-link',b,a,false);
const driverDirectionsFixture=fixture();
T.requestStaffTransport509(driverDirectionsFixture,driverDirectionsFixture.users[1],{id:'REQ-DIRECTION509',routeId:'R1',yearId:'Y1',salaryMonth:'2026-11',subscriptionType:'morning'});
T.approveStaffTransport509(driverDirectionsFixture,driverDirectionsFixture.users[0],'REQ-DIRECTION509',{fee:12000,confirmPayrollDeduction:true});
driverDirectionsFixture.transportAssignments[0].subscriptionType='morning';
for(const [id,kind]of [['S3','return'],['S4',null]]){driverDirectionsFixture.students.push({id,name:'Synthetic direction pupil '+id,classId:'C1',active:true});driverDirectionsFixture.transportAssignments.push({id:'A-'+id,studentId:id,yearId:'Y1',routeId:'R1',busId:'B1',status:'active',active:true,invoiceId:'INV-'+id,...(kind?{subscriptionType:kind}:{})});driverDirectionsFixture.invoices.push({id:'INV-'+id,studentId:id,yearId:'Y1',total:12000,items:[{isTransport:true,amount:12000}]});driverDirectionsFixture.v12.leaveRequests.push({id:'L-'+id,studentId:id,yearId:'Y1',requestType:'absenceExcuse',status:'معتمد',from:'2026-11-11',to:'2026-11-11',approvedBy:'ADMIN',decidedAt:'2026-11-11T06:00:00Z',reason:'PRIVATE-DIRECTION-REASON'});}
process.stdout.write(JSON.stringify({format:'synthetic-transport509',syntheticOnly:true,cases,driverFixture:fixture(),driverDirectionsFixture}));
