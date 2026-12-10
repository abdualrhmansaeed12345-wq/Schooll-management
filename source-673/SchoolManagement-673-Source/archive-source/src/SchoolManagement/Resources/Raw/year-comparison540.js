(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./financial-year326-core.js'):root.SchoolFinancialYear326);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolYearComparison540=api;})(typeof window==='undefined'?globalThis:window,function(financialYear){'use strict';
const arr=(d,key)=>Array.isArray(d?.[key])?d[key]:[];
const id=v=>String(v??'');
const visible=r=>r&&r.deletedAt==null&&r.cancelledAt==null&&!['deleted','cancelled'].includes(String(r.status||'').toLowerCase());
const isActive=r=>visible(r)&&r.active!==false;
// Historical years are included even when archived. Never mutate the records.
function compare(db,{allowRow=()=>true,invoiceTotal=i=>Number(i?.total??i?.grandTotal??i?.netTotal??i?.amount??0)||0,invoicePaid=i=>Number(i?.paid??i?.paidAmount??0)||0}={}){
 const counts=new Map(),sums=new Map();
 for(const e of arr(db,'enrollments')){
  if(!isActive(e)||!allowRow(e))continue;
  const key=id(e.yearId),sid=id(e.studentId);if(!key||!sid)continue;
  const seen=counts.get(key)||new Set();seen.add(sid);counts.set(key,seen);
 }
 for(const invoice of arr(db,'invoices')){
  if(!isActive(invoice)||(financialYear&&!financialYear.activeInvoice(invoice))||!allowRow(invoice))continue;
  const key=id(invoice.yearId);if(!key)continue;
  const old=sums.get(key)||{count:0,total:0,paid:0};
  old.count++;old.total+=Number(invoiceTotal(invoice))||0;old.paid+=Number(invoicePaid(invoice))||0;sums.set(key,old);
 }
 return arr(db,'years').filter(visible).map(year=>{
  const key=id(year.id),amount=sums.get(key)||{count:0,total:0,paid:0};
  return {yearId:key,year,students:counts.get(key)?.size||0,invoices:amount.count,total:amount.total,paid:amount.paid,remaining:amount.total-amount.paid};
 });
}
return {compare};
});
