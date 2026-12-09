const Q=require('../Update534/fixture.cjs');const date='2026-11-21';
function fixture(){
 const b=Q.fixture(),yearId=b.settings.academicYearId;
 b.buses=[{id:'BUS1',name:'Bus',driverId:'DR',contractMode692:'monthly',contractRate692:50000,active:true}];
 b.staff.push({id:'DR',name:'Driver',type:'سائق',active:true});
 b.settings.transportManagement292={billingCycle:'monthly',blockSensitiveOffline:false};
 b.invoices=[];b.transportAssignments=[];
 for(let i=1;i<=5;i++){
  const routeId=i<=3?'R1':'R2',id='INV'+i,studentId='S'+i;
  if(!b.students.some(s=>s.id===studentId))b.students.push({id:studentId,name:studentId,active:true});
  b.transportAssignments.push({id:'A'+i,invoiceId:id,studentId,busId:'BUS1',routeId,driverId:'DR',yearId,active:true});
  b.invoices.push({id,studentId,yearId,date,total:30000,paid:0,items:[{amount:15000},{amount:15000,isTransport:true,busId:'BUS1',routeId,driverId:'DR'}]});
 }
 return b;
}
module.exports=fixture;
