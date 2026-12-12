/* Complete only invoice-created transport audit entries before upload. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolInvoiceSyncRepair303=api;})(typeof window==='undefined'?globalThis:window,function(w){
'use strict';
function repair(db,user,base){
 if(!base||!user)return 0;
 const T=w.SchoolTransportManagement292Core||(typeof require==='function'?require('./transport-management292-core.js'):null),D=w.SchoolDelta250||(typeof require==='function'?require('./operation-delta250.js'):null);
 if(!T?.audit||!D)return 0;
 // This hook runs on every dirty sync, including changes unrelated to
 // transport. Do not page in historical audits just to find there is no work.
 if(!db.transportAssignments?.length||!db.invoices?.length)return 0;
 const assignments=new Map();
 for(const row of base.transportAssignments||[])assignments.set(String(row.id),row);
 let invoices,liveInvoices,audited;
 function prepareInvoiceLookup(){
  // Preserve the former find() first match for live records and Map's last
  // match for the baseline even in a legacy school with duplicate IDs.
  liveInvoices=new Map();invoices=new Map();
  for(const row of db.invoices){
   const key=String(row.id);if(!liveInvoices.has(key))liveInvoices.set(key,row);
  }
  for(const row of base.invoices||[])invoices.set(String(row.id),row);
 }
 function pendingAudits(){
  const result=new Set(),wanted=new Map(),records=w.SchoolLazyRecords725;
  function scan(list,visit){
   if(records?.isArray?.(list)&&typeof records.scan==='function'){records.scan(list,visit);return;}
   for(const row of list)visit(row);
  }
  scan(db.v12?.operationLedger||[],x=>{
   if(x.kind!=='transportManagement292'||String(x.userId)!==String(user.id)||x.table!=='transportAssignments')return;
   const id=String(x.id);let ids=wanted.get(id);if(!ids)wanted.set(id,ids=[]);
   ids.push(String(x.recordId));
  });
  if(wanted.size)scan(base.v12?.operationLedger||[],x=>wanted.delete(String(x.id)));
  for(const ids of wanted.values())for(const id of ids)result.add(id);
  return result;
 }
 const allowed=new Set(['id','studentId','busId','routeId','fee','paid','active','status','yearId','invoiceId','driverId','driverName','driverPhone','updatedAt']);let count=0;
 for(const row of db.transportAssignments||[]){
  const before=assignments.get(String(row.id));if(D.operationEqual(before,row))continue;
  if(!liveInvoices)prepareInvoiceLookup();
  const invoice=liveInvoices.get(String(row.invoiceId)),prior=invoice&&invoices.get(String(invoice.id));
  if(!invoice||invoice.deletedAt||invoice.active===false||before&&prior&&D.operationEqual(prior,invoice)||String(invoice.studentId)!==String(row.studentId)||String(invoice.yearId)!==String(row.yearId))continue;
  const line=(invoice.items||[]).find(x=>x.isTransport===true&&String(x.busId)===String(row.busId)&&String(x.routeId)===String(row.routeId)&&Number(x.unitPrice)===Number(row.fee));
  if(!line||row.active!==true||row.status!=='active'||Object.keys(row).some(k=>!allowed.has(k)&&!D.equal(row[k],before?.[k])))continue;
  audited ||= pendingAudits();
  if(audited.has(String(row.id)))continue;
  if(invoice.cancelled||invoice.status==='cancelled')Object.assign(row,{active:false,status:'cancelled',cancelledAt:invoice.cancelledAt||new Date().toISOString(),cancelledBy:user.id,updatedAt:new Date().toISOString()});
  T.audit(db,user,'invoice_subscription_repair','transportAssignments',row.id,before||null,row,'استكمال سجل اشتراك النقل المرتبط بالفاتورة المحلية '+invoice.id);count++;
 }
 return count;
}
return {repair};
});
