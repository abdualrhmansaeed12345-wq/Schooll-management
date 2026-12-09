'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const S=process.env.SCHOOL_DRIVER519_SOURCE||path.resolve(__dirname,'../..');
const {ctx,T,fixture,clone}=require(path.join(S,'Tests/Transport509/fixture.cjs'));
function one(d){return d.users.find(u=>u.id==='DRIVER1');}
function substitute(d,direction='morning'){
 d.transportAssignments[0].subscriptionType='roundTrip';
 d.transportTrips292=[{id:'SUBSTITUTE519',routeId:'R1',busId:'B1',driverId:'D2',yearId:'Y1',date:'2026-11-11',direction,status:'scheduled',active:true}];
}
test('explicit notification denial removes approved leave content while preserving assigned roster',()=>{
 const d=fixture(),u=one(d);u.v12Permissions={notifications:{view:false}};
 assert.equal(ctx.SchoolPortalCore.can(d,u,'transport','view'),true);
 assert.equal(ctx.SchoolPortalCore.can(d,u,'notifications','view'),false);
 const view=T.driverView509(d,u);assert.equal(view.students.length,1);assert.equal(view.notifications.length,0);assert.equal(view.leaves.length,0);
 const projected=ctx.SchoolNativeApi337.project({database:d,actor:u});
 assert.equal(projected.database.v12.notifications.length,0);assert.equal(projected.database.v12.leaveRequests.length,0);
 assert.equal(JSON.stringify(projected).includes('PRIVATE-LEAVE'),false);
});
test('unrestricted round-trip roster has both assigned directions without changing the financial subscription',()=>{
 const d=fixture(),before=JSON.stringify(d),v=T.driverView509(d,one(d));
 assert.deepEqual(Array.from(v.assignments[0].driverDirections519||[]),['morning','return']);
 assert.equal(JSON.stringify(d),before);assert.equal(v.assignments[0].invoiceId,undefined);
});
for(const substituted of ['morning','return'])test('substitute '+substituted+' leg survives full to scoped to offline projection without falsely showing both legs',()=>{
 const d=fixture();substitute(d,substituted);
 for(const [id,expected]of [['DRIVER1',substituted==='morning'?'return':'morning'],['DRIVER2',substituted]]){
  const u=d.users.find(x=>x.id===id),full=T.driverView509(d,u),row=full.assignments.find(a=>a.studentId==='S1');
  assert.deepEqual(Array.from(row.driverDirections519||[]),[expected]);assert.equal(row.subscriptionType,'roundTrip');
  const projected=clone(ctx.SchoolNativeApi337.project({database:d,actor:u}));
  const local=T.driverView509(projected.database,projected.user),again=local.assignments.find(a=>a.studentId==='S1');
  assert.deepEqual(Array.from(again.driverDirections519||[]),[expected]);
  assert.equal(projected.database.invoices,undefined);assert.equal(projected.database.grades,undefined);
 }
});
test('invalid or empty server-scoped directions fail closed and cannot add unauthorized directions',()=>{
 for(const value of [[],['unknown'],null,'morning']){
  const d=fixture();d.transportAssignments[0].driverDirections519=value;
  assert.equal(T.driverView509(d,one(d)).students.length,0);
 }
 const d=fixture();substitute(d,'morning');d.transportAssignments[0].driverDirections519=['morning','return'];
 assert.deepEqual(Array.from(T.driverView509(d,one(d)).assignments[0].driverDirections519||[]),['return']);
});
test('scoped staff passengers expose actual leg and no salary fields',()=>{
 const d=fixture();substitute(d,'morning');d.transportAssignments.push({id:'STAFF519',passengerKind:'staff',staffId:'ST1',staffName:'Synthetic teacher',yearId:'Y1',salaryMonth:'2026-11',routeId:'R1',busId:'B1',subscriptionType:'roundTrip',status:'active',active:true,fee:987123,deductionId:'PRIVATE-DEDUCTION519'});
 const p=ctx.SchoolNativeApi337.project({database:d,actor:one(d)}),staff=p.database.driverTransport509.staffPassengers[0];
 assert.deepEqual(Array.from(staff.driverDirections519||[]),['return']);assert.equal(staff.fee,undefined);assert.equal(staff.deductionId,undefined);
});
test('driver custom permission flags never grant financial administration or grading',()=>{
 const d=fixture(),u=one(d);u.v12Permissions={finance:{view:true,add:true},grades:{view:true,edit:true},students:{view:true},transport:{view:true,add:true,edit:true}};
 for(const [m,a]of [['finance','view'],['finance','add'],['grades','view'],['grades','edit'],['students','view'],['transport','add'],['transport','edit']])assert.equal(ctx.SchoolPortalCore.can(d,u,m,a),false,m+'.'+a);
 assert.equal(ctx.SchoolNativeApi337.project({database:d,actor:u}).financeAvailable,false);
});
