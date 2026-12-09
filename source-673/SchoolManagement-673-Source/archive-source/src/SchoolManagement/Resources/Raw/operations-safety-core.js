/* Administrative reversals and financial batch preview. Never invoked automatically. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolOperationsSafety=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),clone=x=>JSON.parse(JSON.stringify(x));
const normalized=u=>String(u?.role||'').replace(/[\s_-]/g,'').toLowerCase();
const admin=u=>!!u&&u.active!==false&&(u.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(normalized(u)));
function requireAdmin(u){if(!admin(u))throw Error('هذه العملية متاحة لمدير النظام أو مدير المدرسة فقط.');}
function audit(d,u,action,info){d.v12=d.v12||{};d.v12.operationLedger=rows(d.v12,'operationLedger');d.v12.operationLedger.push({id:'AUD-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),action,userId:u.id,userName:u.name||u.fullName||u.username||'',at:new Date().toISOString(),...info});}
function reasonText(reason){const s=String(reason||'').trim();if(s.length<3)throw Error('اكتب سبب إلغاء الترحيل للمراجعة.');return s;}
function unpostStaff(d,u,date,reason){requireAdmin(u);reason=reasonText(reason);const y=d.settings?.academicYearId,days=rows(d,'staffAttendanceDays').filter(x=>x.date===date&&(!x.yearId||same(x.yearId,y))),posted=days.filter(x=>x.locked||x.finalized);if(!posted.length)throw Error('حافظة هذا التاريخ غير مرحّلة.');const at=new Date().toISOString(),list=rows(d,'staffAttendance').filter(x=>x.date===date&&(!x.yearId||same(x.yearId,y))),ids=new Set(list.map(x=>String(x.id))),keys=new Set(list.map(x=>'STAFF-ATT-'+x.date+'-'+x.staffId));let reversed=0;
 for(const x of rows(d,'staffDeductions'))if((!x.yearId||same(x.yearId,y))&&(ids.has(String(x.attendanceId))||keys.has(String(x.sourceKey)))){if(x.active!==false)reversed+=Number(x.amount||0);Object.assign(x,{active:false,status:'reversed',reversedAt:at,reversedBy:u.id,reversalReason:reason});}
 for(const x of list)Object.assign(x,{finalized:false,submitted:false,locked:false,postingState:'draft',deductionAmount:0,absenceDeduction:0,lateDeduction:0,updatedAt:at,updatedBy:u.id});
 for(const x of posted)Object.assign(x,{locked:false,finalized:false,reopenedAt:at,reopenedBy:u.id,reopenReason:reason});
 audit(d,u,'unpostStaffAttendance',{date,yearId:y,reason,count:list.length,reversedAmount:reversed});return{count:list.length,reversedAmount:reversed};
}
function unpostClass(d,u,cid,date,reason,attendanceCore){requireAdmin(u);reason=reasonText(reason);const y=d.settings?.academicYearId,locks=rows(d,'attendanceLocks').filter(x=>same(x.classId,cid)&&x.date===date&&(!x.yearId||same(x.yearId,y))&&x.locked);if(!locks.length)throw Error('تحضير هذا الفصل والتاريخ غير مرحّل.');const lock=locks[locks.length-1],roster=attendanceCore.students(d,u,cid),stored=Array.isArray(lock.rosterIds)?lock.rosterIds.map(String):null;
 if(!stored&&lock.storageMode==='exceptions-only'&&Number(lock.rosterCount)!==roster.length)throw Error('تغيرت قائمة طلاب الفصل منذ الترحيل؛ يلزم مراجعة الحافظة القديمة قبل إعادة إنشاء الحضور.');
 const ids=stored||roster.map(s=>String(s.id)),at=new Date().toISOString();d.attendance=rows(d,'attendance');
 for(const sid of ids){let a=d.attendance.find(x=>same(x.studentId,sid)&&same(x.classId,cid)&&x.date===date&&(!x.yearId||same(x.yearId,y)));if(!a&&lock.storageMode==='exceptions-only'){a={id:'ATT-REOPEN-'+y+'-'+cid+'-'+date+'-'+sid,studentId:sid,classId:cid,date,yearId:y,status:'حاضر',note:'',source:'admin'};d.attendance.push(a);}if(a&&!a.excused&&!['غائب بعذر','بعذر'].includes(a.status))Object.assign(a,{submitted:false,locked:false,finalized:false,updatedAt:at,updatedBy:u.id});}
 for(const l of locks)Object.assign(l,{locked:false,reopenedAt:at,reopenedBy:u.id,reopenReason:reason});attendanceCore.refresh(d);audit(d,u,'unpostStudentAttendance',{classId:cid,date,yearId:y,reason,count:ids.length});return{count:ids.length};
}
const financialActive=x=>!!x&&x.active!==false&&!x.deletedAt&&!x.cancelled&&!['cancelled','deleted'].includes(String(x.status||'').toLowerCase());
const financialTables=['financialVouchers','invoices','bookPurchases','payments','expenses','salaryTransactions','salaryPayments','staffPayments','employeePayments','teacherPayments'];
const financialV12=['journalEntries','journalLines','permanentDeletionLog','operationLedger','notifications'];
function snapshot(d){return{settings:{academicYearId:d.settings?.academicYearId,schoolCode:d.settings?.schoolCode},...Object.fromEntries(financialTables.map(k=>[k,clone(rows(d,k))])),v12:Object.fromEntries(financialV12.map(k=>[k,clone(rows(d.v12,k))]))};}
function fingerprint(d){return JSON.stringify(financialTables.map(k=>rows(d,k)).concat([rows(d.v12,'journalEntries'),rows(d.v12,'journalLines')]));}
function plan(d,u,kind,selection=[],filter={}){requireAdmin(u);const chosen=new Set(selection.map(String)),byScope=x=>financialActive(x)&&(!filter.yearId||!x.yearId||same(x.yearId,filter.yearId))&&(!filter.from||String(x.date||x.createdAt||'').slice(0,10)>=filter.from)&&(!filter.to||String(x.date||x.createdAt||'').slice(0,10)<=filter.to),take=(list,k)=>list.filter(x=>byScope(x)&&(kind==='all'||kind===k&&(!selection.length||chosen.has(String(x.id))))).map(x=>String(x.id));if(!['all','voucher','invoice','purchase','journal'].includes(kind))throw Error('نوع عملية الحذف غير صالح.');
 const p={kind,vouchers:take(rows(d,'financialVouchers'),'voucher'),invoices:take(rows(d,'invoices'),'invoice'),purchases:take(rows(d,'bookPurchases'),'purchase'),journals:take(rows(d.v12,'journalEntries').filter(x=>x.sourceType==='manualJournal'),'journal'),filter:{...filter},before:fingerprint(d)};
 const linked=rows(d,'financialVouchers').filter(v=>financialActive(v)&&(p.invoices.includes(String(v.invoiceId))||p.purchases.includes(String(v.purchaseId))));p.vouchers=[...new Set(p.vouchers.concat(linked.map(v=>String(v.id))))];p.count=p.vouchers.length+p.invoices.length+p.purchases.length+p.journals.length;return p;
}
function simulate(d,u,p,api){requireAdmin(u);if(!p?.count)throw Error('لا توجد عمليات محددة للحذف.');if(p.before!==fingerprint(d))throw Error('تغيرت العمليات منذ المعاينة؛ افتح نافذة الحذف مجدداً.');const next=globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.cloneJson(d):clone(d);if(!api?.finance?.deleteVoucher||!api?.erp?.deleteInvoice||!api?.erp?.deletePurchase)throw Error('خدمات عكس الأثر المالي غير مكتملة؛ تم إيقاف الحذف.');
 for(const id of p.vouchers)api.finance.deleteVoucher(next,u,id);
 for(const id of p.invoices)api.erp.deleteInvoice(next,u,id);
 for(const id of p.purchases)api.erp.deletePurchase(next,u,id);
 const remove=new Set(p.journals);let more=true;while(more){more=false;for(const j of rows(next.v12,'journalEntries'))if(j.sourceType==='reversal'&&(remove.has(String(j.sourceId))||remove.has(String(j.reversesJournalId)))&&!remove.has(String(j.id))){remove.add(String(j.id));more=true;}}
 for(const id of p.journals){const j=rows(next.v12,'journalEntries').find(x=>same(x.id,id));if(!j||j.sourceType!=='manualJournal')throw Error('لا يجوز حذف قيد مولّد آلياً دون حذف مستنده الأصلي.');}
 next.v12=next.v12||{};next.v12.journalEntries=rows(next.v12,'journalEntries').filter(x=>!remove.has(String(x.id)));next.v12.journalLines=rows(next.v12,'journalLines').filter(x=>!remove.has(String(x.journalId)));
 audit(next,u,'deleteFinancialBatch',{kind:p.kind,count:p.count,yearId:p.filter.yearId||'all',recordIds:{vouchers:p.vouchers,invoices:p.invoices,purchases:p.purchases,journals:p.journals}});return next;
}
function applyFinancial(d,next){for(const k of financialTables)if(Array.isArray(next[k]))d[k]=clone(next[k]);d.v12=d.v12||{};for(const k of financialV12)if(Array.isArray(next.v12?.[k]))d.v12[k]=clone(next.v12[k]);}
return{admin,requireAdmin,audit,unpostStaff,unpostClass,plan,simulate,snapshot,fingerprint,applyFinancial};
});
