'use strict';
const {native,database}=require('../Regression451/notification-fixtures451.cjs');
const ctx=native(),T=ctx.SchoolTransportManagement292Core,P=ctx.SchoolPayrollV57,D=ctx.SchoolDelta250;
const clone=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const d=database();d.settings.transportDate509='2026-11-11';d.settings.timezone='UTC';d.staff[0].salary=100000;d.staff[0].currency='YER';
 d.users.forEach(u=>u.username=u.username||'user-'+u.id);d.users.push({id:'DRIVER1',username:'driver-one',role:'driver',staffId:'D1',active:true,password:'SECRET-DRIVER-PASSWORD'},{id:'DRIVER2',username:'driver-two',role:'driver',staffId:'D2',active:true});
 d.staff.push({id:'D1',name:'Synthetic driver one',type:'سائق',active:true,salary:987654},{id:'D2',name:'Synthetic driver two',type:'سائق',active:true});
 T.init(d);d.salaryDeductions=[];d.routes=[{id:'R1',code:'R1',name:'Route one',busId:'B1',driverId:'D1',yearId:'Y1',capacity:20,fee:12000,active:true},{id:'R2',code:'R2',name:'Route two',busId:'B2',driverId:'D2',yearId:'Y1',capacity:20,fee:10000,active:true}];
 d.buses=[{id:'B1',name:'Bus one',plate:'SYN-1',capacity:20,driverId:'D1',active:true},{id:'B2',name:'Bus two',plate:'SYN-2',capacity:20,driverId:'D2',active:true}];d.routeStops292=[{id:'STOP1',name:'First stop',routeId:'R1',direction:'morning',order:1,active:true}];
 d.transportAssignments=[{id:'A1',studentId:'S1',yearId:'Y1',routeId:'R1',busId:'B1',stopId:'STOP1',status:'active',active:true,invoiceId:'INV1'},{id:'A2',studentId:'S2',yearId:'Y1',routeId:'R2',busId:'B2',status:'active',active:true,invoiceId:'INV2'}];
 d.invoices=[{id:'INV1',studentId:'S1',yearId:'Y1',total:33333,items:[{isTransport:true,amount:33333}]},{id:'INV2',studentId:'S2',yearId:'Y1',total:44444,items:[{isTransport:true,amount:44444}]}];
 d.students[0].medicalHistory='PRIVATE-MEDICAL-S1';d.students[0].address='PRIVATE-HOME-ADDRESS';d.students[1].name='PRIVATE-OTHER-ROUTE-STUDENT';d.grades=[{id:'G1',studentId:'S1',yearId:'Y1',private509:'PRIVATE-GRADE'}];
 d.v12.leaveRequests=[{id:'L1',studentId:'S1',yearId:'Y1',requestType:'absenceExcuse',status:'معتمد',from:'2026-11-11',to:'2026-11-11',approvedBy:'ADMIN',decidedAt:'2026-11-11T06:00:00Z',reason:'PRIVATE-LEAVE-REASON'},{id:'L2',studentId:'S2',yearId:'Y1',requestType:'absenceExcuse',status:'معتمد',from:'2026-11-11',to:'2026-11-11',approvedBy:'ADMIN',decidedAt:'2026-11-11T06:00:00Z'}];
 return d;
}
function request(d,actor=d.users.find(u=>u.id==='T1')){return T.requestStaffTransport509(d,actor,{id:'REQ509',staffId:'ST1',routeId:'R1',stopId:'STOP1',yearId:'Y1',salaryMonth:'2026-11',at:'2026-11-01T06:00:00Z'});}
function approve(d){return T.approveStaffTransport509(d,d.users[0],'REQ509',{fee:12000,currency:'YER',confirmPayrollDeduction:true,isOnline:true,at:'2026-11-01T07:00:00Z'});}
function validate(before,after,actor=before.users[0]){return ctx.SchoolNativeTransport337.validate(before,after,actor);}
function input(before,after,actor=before.users[0]){return {before,after,actor,changes:D.diff(before,after),operationId:'TEST-TRANSPORT509',serverTime451:'2026-11-11T08:00:00Z'};}

module.exports={ctx,T,P,D,fixture,request,approve,validate,input,clone};
