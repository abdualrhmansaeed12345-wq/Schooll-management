(function(root,factory){const E=typeof module==='object'?require('./erp-core.js'):root.SchoolErpCore;const api=factory(E);if(typeof module==='object')module.exports=api;else root.SchoolBillingCore=api;})(typeof window==='undefined'?globalThis:window,function(E){
'use strict';
const row=E.rows,find=E.find,same=E.same,active=E.active;
function routePrice(r){const v=r?.fee??r?.amount??r?.monthlyFee??r?.price??r?.cost;if(v==null||v==='')throw Error('حدد رسوم خط السير في التعريفات أولاً.');return E.money(v,true);}
function category(x){return /كتب|كتاب/.test(x.name||'')?'book':/باص|نقل|مواصل/.test(x.name||'')?'transport':/زي|ملابس/.test(x.name||'')?'uniform':'tuition';}
function definitions(d,cid,term){return E.feeDefinitions?E.feeDefinitions(d,cid,term):row(d,'feePlans').filter(x=>active(x)&&same(x.classId,cid)&&(!x.yearId||same(x.yearId,d.settings.academicYearId))&&(!x.term||x.term===term||x.term==='السنة كاملة'));}
function items(d,spec,sid){
 const out=[],term=spec.term;
 for(const selection of spec.selections||[]){
  if(selection.type==='book'){const b=find(d,'schoolBooks',selection.id);if(!active(b)||!same(b.classId,spec.classId))throw Error('الكتاب خارج الصف المختار.');out.push({type:'book',bookId:b.id,warehouseId:spec.warehouseId,quantity:1,unitPrice:E.bookPrice?E.bookPrice(d,b):b.price});continue;}
  if(selection.type==='transport'){
   const assignment=row(d,'transportAssignments').find(a=>active(a)&&same(a.studentId,sid)&&(!a.yearId||same(a.yearId,d.settings.academicYearId)));
   const routeId=selection.id==='auto'?assignment?.routeId:selection.id,r=find(d,'routes',routeId);
   if(!active(r))throw Error('لا يوجد خط سير معرف للطالب '+E.name(find(d,'students',sid)));
   out.push({type:'fee',name:'رسوم النقل',definitionName:r.name,routeId:r.id,term,quantity:1,unitPrice:routePrice(r)});continue;
  }
  const f=definitions(d,spec.classId,term).find(x=>same(x.id,selection.id));if(!f)throw Error('تعريف الرسوم غير متاح لهذا الصف والفصل الدراسي.');
  out.push({type:'fee',feePlanId:f.id,name:f.name,term,quantity:1,unitPrice:f.amount});
 }
 if(!out.length)throw Error('حدد بنداً واحداً على الأقل.');
 return out;
}
function batchNumber(d,base,index,total){
 const value=String(base||'').trim(),match=value.match(/^(INV-)(\d{3,})$/i);
 if(!match)return value+(total>1?'-'+String(index+1).padStart(3,'0'):'');
 const used=row(d,'invoices').map(x=>String(x.number||'').match(/^INV-(\d{3,})$/i)?.[1]).map(Number).filter(Number.isFinite);
 const start=Math.max(Number(match[2])-1,...used,0)+1;
 return match[1]+String(start+index).padStart(3,'0');
}
function additionalBookReservations(d,existingInvoices){
 const grouped=new Map(),extra=new Map();
 for(const r of row(d,'inventoryReservations292'))if(active(r)&&r.itemType==='book'&&['active','approved'].includes(r.status)){
  const key=JSON.stringify([String(r.itemId),String(r.warehouseId),String(r.sourceId||'')]),x=grouped.get(key)||{bookId:r.itemId,warehouseId:r.warehouseId,sourceId:r.sourceId,quantity:0};x.quantity+=Math.max(0,Number(r.quantity||0)-Number(r.consumedQuantity||0));grouped.set(key,x);
 }
 for(const r of grouped.values()){
  const linked=r.sourceId==null?null:existingInvoices.get(String(r.sourceId)),covered=active(linked)?(linked.items||[]).filter(l=>l.type==='book'&&same(l.bookId,r.bookId)&&same(l.warehouseId,r.warehouseId)).reduce((sum,l)=>sum+Number(l.quantity||0),0):0;
  const key=JSON.stringify([String(r.bookId),String(r.warehouseId)]);extra.set(key,(extra.get(key)||0)+Math.max(0,r.quantity-covered));
 }
 return extra;
}
function bookStock(d,spec,ids,existingInvoices){
 const demand=new Map();
 for(const sid of ids){
  if(existingInvoices.has(spec.batchId+'-'+sid))continue; // An acknowledged retry must not reserve a second copy.
  for(const line of items(d,spec,sid))if(line.type==='book'){
   const warehouse=find(d,'schoolWarehouses',line.warehouseId);if(!active(warehouse))throw Error('اختر المخزن الفعال لكتب الفصل.');
   const key=JSON.stringify([String(line.bookId),String(line.warehouseId)]),entry=demand.get(key)||{bookId:line.bookId,warehouseId:line.warehouseId,bookName:E.name(find(d,'schoolBooks',line.bookId)),warehouseName:E.name(warehouse),requested:0};
   entry.requested+=E.quantity(line.quantity);demand.set(key,entry);
  }
 }
 // Fee-only batches have no stock demand; do not scan unrelated reservations.
 if(!demand.size)return [];
 E.invalidateStock();
 const extra=additionalBookReservations(d,existingInvoices),stock=[...demand.values()].map(x=>{const key=JSON.stringify([String(x.bookId),String(x.warehouseId)]),available=E.stock(d,x.bookId,x.warehouseId)-(extra.get(key)||0);return {...x,available,remaining:available-x.requested,shortage:Math.max(0,x.requested-available)};}),shortages=stock.filter(x=>x.shortage>0);
 if(shortages.length){const error=Error('المخزون غير كافٍ؛ لم تُحفظ أي فاتورة من هذه الدفعة. '+shortages.map(x=>x.bookName+' — '+x.warehouseName+': المطلوب '+x.requested+'، المتاح '+x.available+'، الناقص '+x.shortage).join('؛ ')+'. زِد المخزون باستلام شراء أو قلّل الطلاب/الكتب المحددة ثم راجع الفواتير.');error.code='BULK_BOOK_STOCK_SHORTAGE';error.details=shortages;throw error;}
 return stock;
}
function preview(d,u,spec){
 E.requireRight(d,u,'finance','add');
 const ids=[...new Set((spec.studentIds||[]).map(String))];if(!ids.length)throw Error('حدد الطلاب المطلوب إصدار فواتيرهم.');
 if(!String(spec.batchId||'').trim())throw Error('رقم العملية مطلوب.');
 const draft={...d,settings:{...(d.settings||{}),numbering:{...(d.settings?.numbering||{})}},v12:{...(d.v12||{}),operationLedger:[...(d.v12?.operationLedger||[])],installmentPlans:[...(d.v12?.installmentPlans||[])]},invoices:[...row(d,'invoices')],transportAssignments:row(d,'transportAssignments').map(x=>({...x})),currencies:[...row(d,'currencies')]};E.assertTermOpen(draft,spec.term);const eligible=E.enrolled(draft,spec.classId),created=[];
 const eligibleById=new Map(),existingInvoices=new Map();
 for(const student of eligible)if(student.id!=null&&!eligibleById.has(String(student.id)))eligibleById.set(String(student.id),student);
 for(const invoice of draft.invoices)if(invoice.id!=null&&!existingInvoices.has(String(invoice.id)))existingInvoices.set(String(invoice.id),invoice);
 for(const id of ids)if(!eligibleById.has(id))throw Error('الطالب خارج الصف أو السنة الحالية.');
 const stock=bookStock(d,spec,ids,existingInvoices);
 const generate403=()=>{for(let i=0;i<ids.length;i++){
  const s=eligibleById.get(ids[i]);if(!s)throw Error('الطالب خارج الصف أو السنة الحالية.');
  const existing=existingInvoices.get(spec.batchId+'-'+s.id);
  const req={id:spec.batchId+'-'+s.id,number:existing?.number||E.nextDocumentNumber(draft,'invoice'),classId:spec.classId,studentId:s.id,term:spec.term,date:spec.date,dueDate:spec.dueDate,discount:spec.discount||0,...(spec.applySiblingDiscount===false?{applySiblingDiscount:false}:{}),items:items(d,spec,s.id),...(!existing||existing.request?.bulkBookStock314===true?{bulkBookStock314:true,batchId:spec.batchId}:{})};
  created.push(E.invoice(draft,u,req));
 }};
 const checkpoint403=globalThis.SchoolLocalCheckpoint403;
 if(checkpoint403)checkpoint403.run(draft,checkpoint403.capture(draft),generate403);else generate403();
 const createdIds=new Set(created.map(x=>String(x.id)));
 const plans=(draft.v12?.installmentPlans||[]).filter(p=>createdIds.has(String(p.invoiceId))).map(p=>JSON.parse(JSON.stringify(p)));
 return {invoices:created,plans,stock,total:E.round(created.reduce((n,x)=>n+x.total,0)),count:created.length};
}
function commit(d,u,spec){
 const result=preview(d,u,spec);
 d.invoices=d.invoices||[];
 d.v12=d.v12||{};
 d.v12.installmentPlans=Array.isArray(d.v12.installmentPlans)?d.v12.installmentPlans:[];
 // Call-local indexes re-read current records on every commit.
 const invoiceIds=new Set(d.invoices.filter(x=>x.id!=null).map(x=>String(x.id))),planInvoiceIds=new Set(d.v12.installmentPlans.filter(x=>x.invoiceId!=null&&x.active!==false).map(x=>String(x.invoiceId)));
 for(const x of result.invoices)if(x.id==null||!invoiceIds.has(String(x.id))){d.invoices.push(x);if(x.id!=null)invoiceIds.add(String(x.id));E.syncTransportAssignment(d,x,u);}
 for(const plan of result.plans)if(plan.invoiceId==null||!planInvoiceIds.has(String(plan.invoiceId))){d.v12.installmentPlans.push(plan);if(plan.invoiceId!=null&&plan.active!==false)planInvoiceIds.add(String(plan.invoiceId));}
 E.invalidateStock();
 return result;
}
function removeAssignments(d,u,ids){
 if(!E.admin(u))throw Error('الحذف متاح لإدارة النظام فقط.');const selected=new Set(ids.map(String)),year=d.settings.academicYearId;
 const targets=row(d,'classSubjects').filter(a=>selected.has(String(a.id))&&(!a.yearId||same(a.yearId,year)));
 if(!targets.length)throw Error('حدد التكليفات أولاً.');
 if(targets.some(a=>row(d,'timetable').some(t=>(!t.yearId||same(t.yearId,year))&&same(t.classId,a.classId)&&same(t.subjectId,a.subjectId))))throw Error('بعض التكليفات مرتبطة بحصص في الجدول. احذف حصصها أولاً.');
 const keys=new Set(targets);d.classSubjects=row(d,'classSubjects').filter(a=>!keys.has(a));return targets.length;
}
return {additionalBookReservations,routePrice,category,definitions,items,preview,commit,removeAssignments};
});

