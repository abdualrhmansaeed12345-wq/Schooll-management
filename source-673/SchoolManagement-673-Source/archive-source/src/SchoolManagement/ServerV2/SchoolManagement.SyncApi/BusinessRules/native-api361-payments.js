(function(root){'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??''),copy=x=>JSON.parse(JSON.stringify(x));
const O=()=>root.SchoolOnlineRegistration,D=()=>root.SchoolDelta250;
function submit(d,u,op,verified){
 if(!['student','parent'].includes(root.SchoolPortalCore.profileRole(u)))throw Error('الدفعة مخصصة للطالب أو ولي الأمر.');
 if(!root.SchoolPortalCore.can(d,u,'finance','view'))throw Error('عرض وإرسال الدفعة غير مسموح لهذا الحساب.');
 if(!verified||verified!==op.payload?.proofId)throw Error('إثبات التحويل لم يُتحقق منه.');
 O().init(d);const old=rows(d.v12,'onlinePaymentRequests').find(r=>same(r.id,op.payload.requestId));
 if(old)throw Error('معرف طلب الدفعة مستخدم سابقًا؛ استعد إقرار العملية الأصلية.');
 const row=O().submitPayment(d,u,op.payload);row.clientOperationId=op.id;row.createdAt=op.createdAt;row.studentName=rows(d,'students').find(s=>same(s.id,row.studentId))?.name||'';
 // No attachment body enters the delta or the administrative download.
 d.v12.operationLedger.push({id:'AUD-'+op.id,operationId:op.id,recordId:row.id,table:'v12.onlinePaymentRequests',kind:'online_payment_request',action:'add',userId:u.id,at:op.createdAt,before:null,after:copy(row)});
 for(const n of rows(d.v12,'notifications').filter(n=>same(n.sourceId,row.id)))Object.assign(n,{yearId:row.yearId,sourceType:'onlinePaymentRequests',targetRoute:'onlinePaymentRequests'});
 return row;
}
function validate(x){
 const b=x.before,a=x.after,u=x.actor,changes=x.changes||[];
 if(!changes.some(c=>c.path?.[0]==='v12'&&c.path?.[1]==='onlinePaymentRequests'))return;
 const verifiedInvoices393=[],ids=new Set();for(const c of changes.filter(c=>c.path?.[0]==='v12'&&c.path?.[1]==='onlinePaymentRequests')){if(c.path.length===2&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0)continue;if(c.path.length<3||typeof c.path[2]!=='object')throw Error('طلبات الدفعات تحتاج مسار سجل مستقل.');ids.add(String(c.path[2].id));}
 for(const id of ids){
  const old=rows(b.v12,'onlinePaymentRequests').find(r=>same(r.id,id)),next=rows(a.v12,'onlinePaymentRequests').find(r=>same(r.id,id));if(!next)throw Error('حذف طلب دفعة تاريخي غير مسموح.');
  if(!old){
   if(!same(next.clientOperationId,x.operationId)||next.status!=='pending'||!same(next.userId,u.id))throw Error('الطلب الجديد يجب أن يأتي من عملية البوابة المتحققة.');
   const image=copy(b);O().init(image);const expected=O().submitPayment(image,u,{...next,requestId:next.id});
   for(const key of Object.keys(expected).filter(k=>k!=='createdAt'))if(!D().equal(expected[key]??null,next[key]??null))throw Error('بيانات طلب الدفعة لا تطابق الحارس: '+key);
   continue;
  }
  const image=copy(b);O().init(image);let expected;
  if(old.status!=='pending')throw Error('طلب الدفعة المقفل لا يُعدّل.');
  const clock=next.status==='approved'?next.approvedAt:next.rejectedAt,stamp=Date.parse(clock);
  if(!Number.isFinite(stamp))throw Error('توقيت قرار الدفعة غير صالح.');
  let replayStamp=stamp;
  if(!old.deviceOperationId&&next.deviceOperationId){
   const tail=String(next.operationId||next.id).slice(-12),template=root.SchoolV60Core.uid('DEVICE',u.id,0,tail),prefix=template.slice(0,template.indexOf('-0-'+tail)+1),suffix='-'+tail;
   const key=String(next.deviceOperationId),generated=Number.parseInt(key.slice(prefix.length,-suffix.length),36);
   if(!Number.isFinite(generated)||Math.abs(generated-stamp)>60000||root.SchoolV60Core.uid('DEVICE',u.id,generated,tail)!==key)throw Error('هوية تدقيق قرار الدفعة لا تطابق منفذه وتوقيته.');
   replayStamp=generated;
  }
  const RealDate=root.Date;class ReplayDate extends RealDate{constructor(...args){super(...(args.length?args:[replayStamp]));}static now(){return replayStamp;}}
  try{root.Date=ReplayDate;
  if(next.status==='approved'){
   const v=rows(a,'financialVouchers').find(v=>same(v.id,next.voucherId));if(!v)throw Error('اعتماد الدفعة يحتاج سند القبض الأصلي.');
   const result=O().approvePayment(image,u,id,{transferVerified:true,exchangeRate:v.exchangeRate,invoiceExchangeRate:v.invoiceExchangeRate,accountExchangeRate:v.accountExchangeRate});expected=result.request;
   for(const item of [result.voucher,result.additionalInvoice,result.additionalVoucher].filter(Boolean)){
    const table=item===result.additionalInvoice?'invoices':'financialVouchers',actual=rows(a,table).find(r=>same(r.id,item.id));if(!actual)throw Error('اعتماد جزئي للدفعة غير مسموح.');
    for(const k of ['id','studentId','invoiceId','accountId','amount','currency','date','type','total','paid','allocations','allocationRequest326'])if(!D().equal(item[k]??null,actual[k]??null))throw Error('أثر الدفعة لا يطابق سندها: '+k);
    if(item===result.additionalInvoice){
     // A free-form charge is valid only when this exact pending bank request
     // regenerates its invoice and both receipts. It is not a general fee-plan
     // exception. Keep all line/account/source fields under the replay guard.
     const clocks=new Set(['createdAt','updatedAt','feeSettingsSnapshotAt','stockCheckedAt']);
     for(const k of new Set([...Object.keys(item),...Object.keys(actual)]))if(k!=='number'&&!clocks.has(k)&&!D().equal(item[k]??null,actual[k]??null))throw Error('فاتورة المبلغ الإضافي لا تطابق طلب التحويل: '+k);
     if(typeof actual.number!=='string'||!actual.number.trim()||actual.number.length>100)throw Error('رقم فاتورة المبلغ الإضافي غير صالح.');
     for(const key of clocks)if(actual[key]!=null&&(!Number.isFinite(Date.parse(actual[key]))||Math.abs(Date.parse(actual[key])-stamp)>60000))throw Error('توقيت فاتورة المبلغ الإضافي لا يطابق الاعتماد.');
     verifiedInvoices393.push(String(actual.id));
    }
   }
  }else if(next.status==='rejected')expected=O().reject(image,u,'payment',id,next.rejectionReason);
  else throw Error('تعديل طلب الدفعة يحتاج انتقالًا معتمدًا.');
  }finally{root.Date=RealDate;}
  // updatedAt is excluded by the existing immutable wire delta. Decision
  // clocks are validated above; every identity, actor and monetary field stays exact.
  const ignored=new Set(['approvedAt','rejectedAt','updatedAt']);
  for(const k of new Set([...Object.keys(expected),...Object.keys(next)]))if(!ignored.has(k)&&!D().equal(expected[k]??null,next[k]??null))throw Error('انتقال طلب الدفعة غير مطابق: '+k);
 }
 return verifiedInvoices393;
}
root.SchoolNativePayments361={submit,validate};
})(globalThis);
