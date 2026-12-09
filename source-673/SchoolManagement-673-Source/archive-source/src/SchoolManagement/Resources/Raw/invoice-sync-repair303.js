/* Complete only invoice-created transport audit entries before upload. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolInvoiceSyncRepair303=api;})(typeof window==='undefined'?globalThis:window,function(w){
'use strict';
function repair(db,user,base){
 if(!base||!user)return 0;
 const T=w.SchoolTransportManagement292Core||(typeof require==='function'?require('./transport-management292-core.js'):null),D=w.SchoolDelta250||(typeof require==='function'?require('./operation-delta250.js'):null);
 if(!T?.audit||!D)return 0;
 const oldLedger=new Set((base.v12?.operationLedger||[]).map(x=>String(x.id))),audited=new Set((db.v12?.operationLedger||[]).filter(x=>!oldLedger.has(String(x.id))&&x.kind==='transportManagement292'&&String(x.userId)===String(user.id)&&x.table==='transportAssignments').map(x=>String(x.recordId)));
 const assignments=new Map((base.transportAssignments||[]).map(x=>[String(x.id),x])),invoices=new Map((base.invoices||[]).map(x=>[String(x.id),x]));
 const allowed=new Set(['id','studentId','busId','routeId','fee','paid','active','status','yearId','invoiceId','driverId','driverName','driverPhone','updatedAt']);let count=0;
 for(const row of db.transportAssignments||[]){
  const before=assignments.get(String(row.id));if(audited.has(String(row.id))||D.operationEqual(before,row))continue;
  const invoice=(db.invoices||[]).find(x=>String(x.id)===String(row.invoiceId)),prior=invoice&&invoices.get(String(invoice.id));
  if(!invoice||invoice.deletedAt||invoice.active===false||before&&prior&&D.operationEqual(prior,invoice)||String(invoice.studentId)!==String(row.studentId)||String(invoice.yearId)!==String(row.yearId))continue;
  const line=(invoice.items||[]).find(x=>x.isTransport===true&&String(x.busId)===String(row.busId)&&String(x.routeId)===String(row.routeId)&&Number(x.unitPrice)===Number(row.fee));
  if(!line||row.active!==true||row.status!=='active'||Object.keys(row).some(k=>!allowed.has(k)&&!D.equal(row[k],before?.[k])))continue;
  if(invoice.cancelled||invoice.status==='cancelled')Object.assign(row,{active:false,status:'cancelled',cancelledAt:invoice.cancelledAt||new Date().toISOString(),cancelledBy:user.id,updatedAt:new Date().toISOString()});
  T.audit(db,user,'invoice_subscription_repair','transportAssignments',row.id,before||null,row,'استكمال سجل اشتراك النقل المرتبط بالفاتورة المحلية '+invoice.id);count++;
 }
 return count;
}
return {repair};
});
