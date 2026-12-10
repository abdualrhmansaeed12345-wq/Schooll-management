(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolFinanceCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const Y326=()=>typeof module==='object'&&module.exports?require('./financial-year326-core.js'):globalThis.SchoolFinancialYear326;
const rows=(d,k)=>Array.isArray(d[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),name=x=>x?.fullName||x?.name||x?.employeeName||'',round=n=>Math.round(n*100)/100,status=x=>String(x?.status||'').trim().toLowerCase(),active=x=>!!x&&x.cancelled!==true&&x.active!==false&&!String(x.deletedAt??'').trim()&&!/^(cancelled|canceled|voided|deleted|ملغى|ملغي|محذوف)$/.test(status(x)),find=(d,k,id)=>find484(d,k,id),totalOf=x=>Number(x?.total??x?.grandTotal??x?.netTotal??x?.net??x?.amount??0)||0,salaryOf=x=>Number(x?.salary??x?.monthlySalary??x?.baseSalary??x?.basicSalary??x?.wage??0)||0;
const userRole=u=>String(u?.role||'').replace(/[\s_-]/g,'').toLowerCase(),scopedUser=u=>['accountant','cashier','محاسب','امينصندوق','أمينصندوق'].includes(userRole(u)),boundAccount=u=>u?.financialAccountId||u?.cashboxId||u?.assignedFinancialAccountId||u?.accountId||'';
const allowedAccounts=u=>[...new Set([boundAccount(u),...(Array.isArray(u?.allowedFinancialAccountIds)?u.allowedFinancialAccountIds:[])].filter(Boolean).map(String))];
const canPurgeAll=u=>{const role=userRole(u),username=String(u?.username||'').toLowerCase();return !!u&&u.active!==false&&!u.deletedAt&&!scopedUser(u)&&(u.isFullAdmin===true||username==='admin'||['admin','manager','financialmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه','مديرمالي'].includes(role));};
let journalReplay484=null;
function replayJournals484(d,work){
 // Synchronous, owned replay only. Existing heads are immutable; legacy
 // replacement swaps the array and therefore rebuilds this local index.
 const previous=journalReplay484;journalReplay484={data:d,list:null,count:0,types:new Map()};
 try{return work();}finally{journalReplay484=previous;}
}
function sourceJournal484(d,type,id){
 const list=rows(d.v12||{},'journalEntries'),owner=journalReplay484?.data===d?journalReplay484:null;
 if(!owner||id==null)return list.find(j=>j.sourceType===type&&same(j.sourceId,id));
 if(owner.list!==list||list.length<owner.count){owner.list=list;owner.count=0;owner.types=new Map();}
 while(owner.count<list.length){const row=list[owner.count++];if(row.sourceId==null)continue;let ids=owner.types.get(row.sourceType);if(!ids){ids=new Map();owner.types.set(row.sourceType,ids);}const key=String(row.sourceId);if(!ids.has(key))ids.set(key,row);}
 return owner.types.get(type)?.get(String(id));
}
let voucherReplay484=null;
function find484(d,key,id){
 const owner=voucherReplay484?.data===d?voucherReplay484:null;if(!owner||id==null)return rows(d,key).find(row=>same(row.id,id));
 const list=rows(d,key);let index=owner.records.get(key);
 if(!index||index.list!==list){const values=new Map();for(const row of list)if(row.id!=null&&!values.has(String(row.id)))values.set(String(row.id),row);index={list,values};owner.records.set(key,index);}
 return index.values.get(String(id));
}
function replayVouchers484(d,work){
 // The caller owns this image and only invokes post while the scope is live.
 // Normal UI writes, corrections, cancellations and management replay do not
 // opt into this synchronous, append-only read scope.
 const previous=voucherReplay484,values=[...rows(d,'financialAccounts').map(r=>Number(r.openingBalance||0)),...['financialVouchers','payments','expenses'].flatMap(k=>rows(d,k).map(r=>Number(r.accountAmount??r.amount??0)))];
 const cacheBalance=!rows(d.v12||{},'journalEntries').some(j=>['manualJournal','reversal','partnerContribution250','upperAdministrationSupply250'].includes(j.sourceType)||j.reversesJournalId)&&values.every(Number.isSafeInteger)&&values.reduce((sum,v)=>sum+Math.abs(v),0)<1e12;
 voucherReplay484={data:d,records:new Map(),numbers:null,balances:new Map(),cacheBalance,balanceBudget:values.reduce((sum,v)=>sum+Math.abs(v),0)};
 try{return replayJournals484(d,work);}finally{voucherReplay484=previous;}
}
function numberUsed484(d,number,year,type){
 const owner=voucherReplay484?.data===d?voucherReplay484:null,folded=number.trim().toLowerCase();
 if(!owner)return ['financialVouchers','payments','expenses'].some(key=>rows(d,key).some(row=>String(row.number||'').toLowerCase()===folded&&Y326().numberScope(d,row,year,type)));
 if(!owner.numbers){owner.numbers=new Map();for(const key of ['financialVouchers','payments','expenses'])for(const row of rows(d,key)){const name=String(row.number||'').toLowerCase(),list=owner.numbers.get(name)||[];list.push(row);owner.numbers.set(name,list);}}
 return (owner.numbers.get(folded)||[]).some(row=>Y326().numberScope(d,row,year,type));
}
function posted484(d,row,owner){
 if(!owner)return;
 const index=owner.records.get('financialVouchers');if(index&&!index.values.has(String(row.id)))index.values.set(String(row.id),row);
 if(owner.numbers){const name=String(row.number||'').toLowerCase(),list=owner.numbers.get(name)||[];list.push(row);owner.numbers.set(name,list);}
 const amount=Number(row.accountAmount??row.amount??0);owner.balanceBudget+=Math.abs(amount);if(!Number.isSafeInteger(amount)||owner.balanceBudget>=1e12){owner.cacheBalance=false;owner.balances.clear();}
 const key=String(row.accountId||row.financialAccountId);if(owner.cacheBalance&&owner.balances.has(key))owner.balances.set(key,round(owner.balances.get(key)+(row.type==='receipt'?1:-1)*Number(row.accountAmount??row.amount??0)));
}
const authorizationClock453=Date;
function activeActor453(user){const P=typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core;return P?.activeUser?P.activeUser(user):!!user&&user.active!==false&&!user.deletedAt&&!['deleted','disabled'].includes(user.accountStatus)&&user.roleTemplateActive!==false&&!(authorizationClock453.parse(user.blockedUntil||'')>authorizationClock453.now());}
function financialUser(user){if(!activeActor453(user))throw Error('جلسة المستخدم غير فعالة.');if(['student','parent','guardian','teacher','classhead','طالب','معلم','وليالامر','وليالأمر'].includes(userRole(user)))throw Error('هذه العملية تتطلب صلاحية مالية.');}
function requireAction453(d,user,action){
 financialUser(user);const E=typeof module==='object'&&module.exports?require('./erp-core.js'):globalThis.SchoolErpCore;
 if(!E?.can||!E.can(d,user,'finance','view')||!E.can(d,user,'finance',action))throw Error('ليست لديك صلاحية لهذه العملية المالية.');
}
function assertYearOpen(d,user,yearId){const closed=(Array.isArray(d.settings?.closedYearIds)?d.settings.closedYearIds:[]).some(id=>same(id,yearId))||(Array.isArray(d.v12?.yearClosings)?d.v12.yearClosings:[]).some(row=>row&&row.active!==false&&!row.deletedAt&&row.status==='posted'&&same(row.fromYearId,yearId));if(!closed&&!Y326().closed(d,yearId))return;throw Error('السنة الدراسية مقفلة وللقراءة فقط؛ نفّذ إعادة فتح السنة بسبب موثق قبل تعديل السندات أو القيود.');}
function assertFinancialDateOpen(d,value,yearId=d.settings?.academicYearId){
 const day=String(value||new Date().toISOString()).slice(0,10);
 const valid=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
 if(!valid(day))throw Error('حدد تاريخ عملية صحيحاً قبل الحفظ.');
 const selected=rows(d,'years').find(y=>same(y.id,yearId));
 // Legacy undated years keep their existing policy. Once either bound is
 // configured both must be valid. Never silently move an old document into
 // the year currently selected in the user interface.
 if(selected&&(selected.start||selected.end)){
  const from=String(selected.start||'').slice(0,10),to=String(selected.end||'').slice(0,10);
  if(!valid(from)||!valid(to)||from>to)throw Object.assign(Error('تاريخ بداية أو نهاية سنة المستند غير صالح؛ راجع إعداد السنة قبل الحفظ.'),{code:'ACADEMIC_YEAR_BOUNDS_INVALID',details:{yearId:selected.id,retryable:false}});
  if(day<from||day>to)throw Object.assign(Error('تاريخ المستند خارج حدود سنته الدراسية: '+from+' إلى '+to+'. لم تُحفظ العملية.'),{code:'FINANCIAL_DATE_OUTSIDE_YEAR',details:{yearId:selected.id,date:day,from,to,retryable:false}});
 }
 const closed=(d.v12?.ledger250?.periods||[]).find(p=>p.status==='closed'&&day>=p.from&&day<=p.to);
 const closedYear=rows(d,'years').find(y=>y.start&&y.end&&day>=y.start&&day<=y.end&&Y326().closed(d,y.id));
 if(closedYear)throw Object.assign(Error('تاريخ العملية داخل سنة دراسية مقفلة: '+(closedYear.name||closedYear.id)+'. اختر تاريخ السنة المفتوحة أو أعد الفتح رسميًا.'),{code:'ACADEMIC_YEAR_DATE_CLOSED',details:{yearId:closedYear.id,date:day,retryable:false}});
 if(closed)throw Object.assign(Error('الفترة المالية مقفلة: '+closed.from+' إلى '+closed.to+'. لم تنشأ العملية؛ أعد فتح الفترة بسبب موثق وبصلاحية الإدارة قبل التعديل.'),{code:'FINANCIAL_PERIOD_CLOSED',details:{periodId:closed.id,from:closed.from,to:closed.to,date:day,retryable:false}});
 return day;
}
function accountInBranch(account,branchId){
 return !!account&&(!branchId||!account.branchId||same(account.branchId,branchId));
}
function authorizeAccount(user,accountId,d){financialUser(user);if(!scopedUser(user))return;const ids=allowedAccounts(user);if(!ids.length)throw Error('لم تربط الإدارة هذا المستخدم بصندوق أو حساب بنكي.');if(!ids.includes(String(accountId)))throw Error('لا يمكنك تنفيذ عملية على صندوق أو حساب مستخدم آخر.');if(d&&user.branchId&&!accountInBranch(find(d,'financialAccounts',accountId),user.branchId))throw Error('الصندوق أو الحساب المالي خارج نطاق الفرع المصرح للمستخدم.');}
function authorizeVoucher(user,v,d){financialUser(user);if(!scopedUser(user))return;if(!v||!allowedAccounts(user).includes(String(v.accountId||v.financialAccountId))||!same(v.createdBy,user.id)||!accountInBranch(v,user.branchId))throw Error('هذه العملية تخص صندوقاً أو محاسباً آخر.');authorizeAccount(user,v.accountId||v.financialAccountId,d);}
function isLinked(v,x){const a=v.accountId||v.financialAccountId,b=x.financialAccountId||x.accountId;if(!x.voucherId&&a!=null&&a!==''&&b!=null&&b!==''&&!same(a,b))return false;return same(v.id,x.voucherId)||!x.voucherId&&!!v.number&&v.number===x.number&&same(v.date||'',x.date||'')&&(v.yearId==null||x.yearId==null||v.yearId===''||x.yearId===''||same(v.yearId,x.yearId))&&same(v.studentId||v.staffId||v.partyId||'',x.studentId||x.staffId||x.partyId||'')&&same(v.invoiceId||'',x.invoiceId||'')&&Number(v.amount)===Number(x.amount);}
// A read owns its index: never reuse it across edits or a yield. Narrow by the
// original ID/number alternatives, then retain every legacy linking condition.
function linkedLookup403(vouchers){
 const ids=new Map(),numbers=new Map();
 const add=(map,key,row)=>{const found=map.get(key);if(found)found.push(row);else map.set(key,[row]);};
 for(const voucher of vouchers){if(voucher.id!=null)add(ids,String(voucher.id),voucher);if(voucher.number)add(numbers,voucher.number,voucher);}
 return row=>(row.voucherId!=null&&(ids.get(String(row.voucherId))||[]).some(v=>isLinked(v,row)))||!row.voucherId&&(numbers.get(row.number)||[]).some(v=>isLinked(v,row));
}
function amount(v){const n=Number(v);if(!Number.isFinite(n)||round(n)<=0||n>1e12)throw Error('أدخل مبلغاً موجباً صالحاً.');return round(n);}
function method(v){return /bank|transfer|بنك|تحويل|بطاق|فيزا/i.test(String(v))?'bank':'cash';}
function remaining(i){return Math.max(0,round(totalOf(i)-Number(i.paid||0)));}
// Read-only receivables: do not subtract unrelated receipts, duplicate
// settlement vouchers, staff repayments or overpayments on other invoices.
function dashboardReceivables575(d,yearId){
 const accounting=typeof module==='object'&&module.exports?require('./accounting-v56-core.js'):globalThis.SchoolAccountingV56Core;
 const base=(row,value)=>accounting.baseValue(d,row,value);
 const invoices=rows(d,'invoices').filter(i=>active(i)&&status(i)!=='ملغاة'&&!String(i.cancelledAt??'').trim()&&!String(i.canceledAt??'').trim()&&(!yearId||i.yearId==null||String(i.yearId)===String(yearId)));
 let billed=0,due=0,invoicePaid=0;
 for(const i of invoices){billed+=base(i,totalOf(i));invoicePaid+=base(i,Number(i.paid||0));due+=base(i,remaining(i));}
 return {invoices,billed:round(billed),invoicePaid:round(invoicePaid),due:round(due)};
}

// Caller-authorized scope only; totals are in the base currency.
function scopedDocumentTotals595(d,invoices,vouchers,purchases){
 const A=typeof module==='object'&&module.exports?require('./accounting-v56-core.js'):globalThis.SchoolAccountingV56Core;
 if(!A?.baseValue)throw Error('خدمة تحويل العملات غير جاهزة.');
 const base=(row,value)=>A.baseValue(d,row,value),amount=row=>row.baseAmount!=null&&row.baseAmount!==''?Number(row.baseAmount):base(row,row.amount??row.total??0);
 const sum=(list,read)=>round(list.reduce((n,x)=>n+read(x),0));
 const issued=invoices.filter(active),moves=vouchers.filter(active),bought=purchases.filter(active),receipts=moves.filter(x=>x.type==='receipt'),payments=moves.filter(x=>x.type==='payment');
 return {invoiceTotal:sum(issued,x=>base(x,totalOf(x))),invoiceCount:issued.length,invoiceRemaining:sum(issued,x=>base(x,remaining(x))),receiptTotal:sum(receipts,amount),receiptCount:receipts.length,paymentTotal:sum(payments,amount),purchaseTotal:sum(bought,x=>base(x,totalOf(x)))};
}
function inRange(row,from,to){const value=String(row?.date||row?.createdAt||'').slice(0,10);return (!from||value>=from)&&(!to||value<=to);}
function salaryCommitment524(d,filters={}){
 const P=typeof module==='object'&&module.exports?require('./payroll-v57-core.js'):globalThis.SchoolPayrollV57;
 if(!P?.model)throw Error('خدمة حساب الرواتب غير جاهزة؛ أعد فتح الملخص بعد اكتمال التحميل.');
 const yearId=filters.yearId??d.settings?.academicYearId,year=rows(d,'years').find(y=>same(y.id,yearId));
 let month=String(filters.month||filters.to||filters.from||new Date().toISOString()).slice(0,7);
 if(!filters.month){if(year?.start&&month<year.start.slice(0,7))month=year.start.slice(0,7);if(year?.end&&month>year.end.slice(0,7))month=year.end.slice(0,7);}
 const list=rows(d,'staff').filter(active).filter(s=>P.yearStaffEligible465(d,s,yearId)).map(staff=>({staff,month:P.model(d,staff,{month,yearId}).list.find(x=>x.month===month)})).filter(x=>x.month?.teachingMonth435&&(x.month.basic>0||x.month.allowances>0));
 return {salaryMonth:month,salaryCommitment:round(list.reduce((n,x)=>n+x.month.basic,0)),salaryNetCommitment:round(list.reduce((n,x)=>n+x.month.netSalary,0)),salariedStaffCount:list.length};
}
 function unifiedTotals(d,filters={}){init(d);const accounting=typeof module==='object'&&module.exports?require('./accounting-v56-core.js'):window.SchoolAccountingV56Core,asBase=(row,value)=>accounting?.baseValue?accounting.baseValue(d,row,value):Number(value)||0;const from=filters.from||'',to=filters.to||'',accountId=filters.accountId||'',yearId=filters.yearId??d.settings?.academicYearId??'',explicitYear=Object.prototype.hasOwnProperty.call(filters,'yearId');
  const selectedYear=rows(d,'years').find(y=>same(y.id,yearId)),inYear=x=>{if(!explicitYear||!yearId)return true;if(x?.yearId!=null&&x.yearId!=='')return same(x.yearId,yearId);const day=String(x?.date||x?.createdAt||'').slice(0,10);return !!(selectedYear?.start&&selectedYear?.end&&day>=selectedYear.start&&day<=selectedYear.end);},inAccount=x=>!accountId||same(x?.accountId||x?.financialAccountId,accountId),eligible=x=>active(x)&&inRange(x,from,to)&&inYear(x);
  const invoices=rows(d,'invoices').filter(eligible),vouchers=rows(d,'financialVouchers').filter(x=>eligible(x)&&inAccount(x));
  const receipts=vouchers.filter(x=>x.type==='receipt'),payments=vouchers.filter(x=>x.type==='payment');
  const linked=linkedLookup403(vouchers),legacyReceipts=rows(d,'payments').filter(x=>eligible(x)&&inAccount(x)&&!linked(x)),legacyPayments=rows(d,'expenses').filter(x=>eligible(x)&&inAccount(x)&&!linked(x));
  const purchases=rows(d,'bookPurchases').filter(eligible),purchasePayments=vouchers.filter(x=>x.type==='payment'&&x.purchaseId),expenseRows=[...payments,...legacyPayments].filter(x=>!x.purchaseId),salaryLike=x=>/راتب|salary|driverMonthly|staffSalary/i.test([x?.expenseKind,x?.category,x?.description,x?.type].join(' ')),advanceLike=x=>/سلف|advance|staffAdvance/i.test([x?.expenseKind,x?.category,x?.description,x?.type].join(' '));
  const salaryPayments=expenseRows.filter(x=>salaryLike(x)&&!advanceLike(x)),advancePayments=expenseRows.filter(advanceLike),otherPayments=expenseRows.filter(x=>!salaryPayments.includes(x)&&!advancePayments.includes(x));
  const standaloneSalaries=rows(d,'salaryTransactions').filter(x=>eligible(x)&&inAccount(x)&&!linked(x)&&!legacyPayments.some(e=>same(e.voucherId,x.voucherId)||same(e.id,x.expenseId))).filter(x=>!advanceLike(x));
  const allReceipts=[...receipts,...legacyReceipts],studentCollected=allReceipts.filter(x=>x.invoiceId).reduce((n,x)=>n+Number(x.baseAmount??x.amount??0),0),otherRevenue=allReceipts.filter(x=>!x.invoiceId&&x.receiptKind!=='staffRepayment').reduce((n,x)=>n+Number(x.baseAmount??x.amount??0),0);
  const salarySummary524=salaryCommitment524(d,filters),salaryCommitment=salarySummary524.salaryCommitment;
  const invoiceTotal=invoices.reduce((n,x)=>n+asBase(x,totalOf(x)),0),invoicePaid=invoices.reduce((n,x)=>n+asBase(x,Number(x.paid||0)),0),invoiceRemaining=invoices.reduce((n,x)=>n+asBase(x,remaining(x)),0),bookPurchases=purchases.reduce((n,x)=>n+asBase(x,totalOf(x)),0),purchasePaid=purchases.reduce((n,x)=>n+asBase(x,Number(x.paid||0)),0),purchaseRemaining=purchases.reduce((n,x)=>n+asBase(x,Math.max(0,totalOf(x)-Number(x.paid||0))),0),salaries=[...salaryPayments,...standaloneSalaries].reduce((n,x)=>n+Number(x.baseAmount??x.amount??x.total??0),0),staffAdvances=advancePayments.reduce((n,x)=>n+Number(x.baseAmount??x.amount??0),0),otherExpenses=otherPayments.reduce((n,x)=>n+Number(x.baseAmount??x.amount??0),0),totalRevenue=studentCollected+otherRevenue,totalExpenses=bookPurchases+salaries+otherExpenses;
  const accounts=rows(d,'financialAccounts').filter(x=>!x.deletedAt&&(!accountId||same(x.id,accountId))),financialBalance=accounts.reduce((n,x)=>n+asBase(x,balance(d,x.id,explicitYear?{to,yearId}:{to})),0),operationCount=invoices.length+allReceipts.length+expenseRows.length+purchasePayments.length+purchases.length+standaloneSalaries.length;
  const cashPaid=round([...payments,...legacyPayments,...standaloneSalaries].reduce((n,x)=>n+Number(x.baseAmount??asBase(x,x.amount??x.total??0)),0)),comparison524=accounting?.profitComparison524?.(d,explicitYear?{from,to,yearId}:{from,to}),accrual=comparison524?.accrual||accounting?.businessTotals?.(d,explicitYear?{from,to,yearId}:{from,to}),cash524=comparison524?.cash;
  return {...salarySummary524,cashRevenue:cash524?.revenue??totalRevenue,cashExpenses:cash524?.expenses??cashPaid,cashProfit:cash524?.profit??round(totalRevenue-cashPaid),accrualProfit:accrual?.profit??0,accrualExpenses:accrual?.expenses??0,cashPaid,cashNet:round(totalRevenue-cashPaid),accrualRevenue:accrual?.revenue??invoiceTotal+otherRevenue,from,to,accountId,yearId,invoiceTotal,salesInvoiceTotal:invoiceTotal,invoicePaid,invoiceRemaining,studentCollected,otherRevenue,totalRevenue,bookPurchases,purchasePaid,purchaseRemaining,purchasePaymentCount:purchasePayments.length,salaries,salaryCommitment,staffAdvances,otherExpenses,totalExpenses:accrual?.expenses??totalExpenses,bookSales:accrual?.bookSales??0,bookCostOfSales:accrual?.bookCostOfSales??0,bookProfit:accrual?.bookMarginProof547?.verified===false?null:accrual?.bookProfit??0,bookProfitVerified547:accrual?.bookMarginProof547?.verified===true,bookMarginReasons547:accrual?.bookMarginProof547?.reasons||[],bookMarginProof547:accrual?.bookMarginProof547||null,unvaluedBookSales:accrual?.unvaluedBookSales??0,financialBalance,operationCount,profitLoss:cash524?.profit??round(totalRevenue-cashPaid),invoiceCount:invoices.length,receiptCount:allReceipts.length,voucherCount:vouchers.length,paymentCount:expenseRows.length+purchasePayments.length,salaryCount:salaryPayments.length+standaloneSalaries.length,salariedStaffCount:salarySummary524.salariedStaffCount,purchaseCount:purchases.length,accountCount:accounts.length};
 }
function balance(d,id,filter={}){const owner=voucherReplay484?.data===d&&voucherReplay484.cacheBalance&&Object.keys(filter).length===0?voucherReplay484:null,key=String(id);if(owner?.balances.has(key))return owner.balances.get(key);const value=balanceRead484(d,id,filter);if(owner)owner.balances.set(key,value);return value;}
function balanceRead484(d,id,filter={}){const account=find(d,'financialAccounts',id),yearId=filter.yearId,year=yearId?rows(d,'years').find(y=>same(y.id,yearId)):null,day=x=>String(x.date||x.createdAt||'').slice(0,10),inYear=x=>{if(!yearId)return true;if(x.yearId!=null&&x.yearId!=='')return same(x.yearId,yearId);const at=day(x);return !!(year?.start&&year?.end&&at>=year.start&&at<=year.end);},eligible=x=>active(x)&&inYear(x)&&(!filter.to||day(x)<=filter.to);let total=0;if(yearId){const opening=rows(d,'openingBalances').filter(x=>active(x)&&same(x.accountId,id)&&same(x.yearId,yearId));if(opening.length)total=opening.reduce((n,x)=>n+(x.side==='credit'?-1:1)*Number(x.amount||0),0);else if(year?.start){const first=rows(d,'years').filter(y=>y.start).slice().sort((a,b)=>String(a.start).localeCompare(String(b.start)))[0];if(first&&same(first.id,yearId))total=Number(account?.openingBalance)||0;else{const before=new Date(year.start+'T12:00:00Z');before.setUTCDate(before.getUTCDate()-1);total=balance(d,id,{to:before.toISOString().slice(0,10)});}}else{const first=rows(d,'years').slice().sort((a,b)=>String(a.start||a.name||'').localeCompare(String(b.start||b.name||'')))[0];total=!first||same(first.id,yearId)?Number(account?.openingBalance)||0:0;}}else total=(!filter.to||!account?.openingDate||account.openingDate<=filter.to)?Number(account?.openingBalance)||0:0;const vouchers=rows(d,'financialVouchers'),linked=linkedLookup403(vouchers);for(const v of vouchers)if(eligible(v)&&same(v.accountId||v.financialAccountId,id))total+=(v.type==='receipt'?1:-1)*Number(v.accountAmount??v.amount??0);for(const [key,sign]of [['payments',1],['expenses',-1]])for(const x of rows(d,key))if(eligible(x)&&same(x.financialAccountId||x.accountId,id)&&!linked(x))total+=sign*Number(x.accountAmount??x.amount??0);const ledger=typeof module==='object'&&module.exports?require('./accounting-v56-core.js'):window.SchoolAccountingV56Core;total+=ledger?.accountMovements?.(d,id,filter)||0;return round(total);}
function init(d){d.settings=d.settings||{};const defaults={allowNegativeFinancialBalance:false,requireVoucherReference:false,requireVoucherDescription:false,allowBackdatedFinancialOperations:true,defaultFinancialMethod:'cash',defaultFinancialAccountId:'',notifyAffectedUsersOnFinancialDelete:true,permanentDeleteRequiresDoubleConfirmation:true};for(const [key,value]of Object.entries(defaults))if(d.settings[key]==null)d.settings[key]=value;for(const k of ['financialAccounts','financialVouchers','payments','expenses','salaryTransactions'])if(!Array.isArray(d[k]))d[k]=[];d.v12=d.v12||{};for(const k of ['journalEntries','journalLines'])if(!Array.isArray(d.v12[k]))d.v12[k]=[];}
function journal(d,type,id,date,description,lines,year,user){if(sourceJournal484(d,type,id))return;const jid='JF-'+type+'-'+id,total=round(lines.reduce((n,l)=>n+(l.debit||0),0));if(total!==round(lines.reduce((n,l)=>n+(l.credit||0),0)))throw Error('القيد المالي غير متوازن.');d.v12.journalEntries.push({id:jid,number:jid,date,description,sourceType:type,sourceId:id,status:'posted',total,yearId:year,createdBy:user.id,createdAt:new Date().toISOString()});lines.forEach((l,i)=>d.v12.journalLines.push({debit:0,credit:0,...l,id:jid+'-'+i,journalId:jid,line:i+1,yearId:year,memo:description}));}
function assertInvoiceAccounts(d,invoice){
 const chart=[...rows(d.v12||{},'accounts'),...rows(d.v12||{},'chartAccounts')],builtIn=new Set(['1103-AR','4101-FEES','4102-BOOKS','4103-OTHER']);
 const check=(id,label,kind)=>{const account=chart.find(a=>same(a.id,id)),invalid=account&&(!active(account)||account.isPosting===false||account.posting===false||account.type&&account.type!==kind);
  if(invalid||!account&&!builtIn.has(id))throw Object.assign(Error('الحساب المحاسبي '+(name(account)||id)+' ('+id+') للبند «'+label+'» غير موجود أو موقوف أو ليس حساب '+(kind==='revenue'?'إيراد':'ذمم طلاب')+' صالحاً للترحيل. راجع دليل الحسابات وتعريف البند قبل حفظ الفاتورة.'),{code:'INVALID_INVOICE_ACCOUNT',details:{accountId:id,itemName:label,invoiceId:invoice?.id||'',retryable:false}});
 };
 check('1103-AR','ذمم الطالب '+(invoice?.studentName||invoice?.studentId||''),'asset');
 const items=Array.isArray(invoice?.items)&&invoice.items.length?invoice.items:[{name:'رسوم الفاتورة'}];for(const item of items)check(String(item.revenueAccountId||(item.type==='book'?'4102-BOOKS':'4101-FEES')),item.name||item.feePlanId||item.bookId||'بند الفاتورة','revenue');return true;
}
function invoiceRevenueLines(invoice,value){const items=Array.isArray(invoice?.items)?invoice.items:[],totals=new Map();
 const eligible=item=>(item.type==='fee'||(!item.type&&!/بيع كتب|book sale/i.test(invoice.term||'')))&&item.allowDiscount!==false;
 const grossOf=item=>Number(item.quantity||1)*Number(item.unitPrice||0);
 const eligibleGross=items.filter(eligible).reduce((sum,item)=>sum+grossOf(item),0);
 const policyDiscount=invoice.feePolicy250?.tuitionAllocation703?Math.min(eligibleGross,Number(invoice.feePolicy250.discountAmount)||0):0;
 for(const item of items){const raw=grossOf(item)*(policyDiscount>0&&eligible(item)?1-policyDiscount/eligibleGross:1);if(!Number.isFinite(raw)||raw<=0)continue;const account=String(item.revenueAccountId||(item.type==='book'?'4102-BOOKS':'4101-FEES'));totals.set(account,(totals.get(account)||0)+raw);}if(!totals.size)return[{accountId:'4101-FEES',credit:value,studentId:invoice?.studentId}];const gross=[...totals.values()].reduce((n,x)=>n+x,0),entries=[...totals.entries()],lines=[];let assigned=0;entries.forEach(([accountId,raw],index)=>{const available=round(value-assigned);const credit=index===entries.length-1?available:Math.min(available,round(value*raw/gross));assigned=round(assigned+credit);if(credit)lines.push({accountId,credit,studentId:invoice?.studentId});});return lines;}
function postPurchaseJournal(d,user,purchase,exchangeRate=1,revision=0){
 init(d);financialUser(user);
 if(!purchase?.id||purchase.supplierId&&!active(find(d,'suppliers',purchase.supplierId))||!purchase.supplierId&&(!purchase.paymentPlan||Number(purchase.paymentPlan.credit)!==0||Math.abs(Number(purchase.paymentPlan.cash||0)+Number(purchase.paymentPlan.bank||0)-Number(purchase.total))>.01))throw Error('حدد مورداً فعالاً قبل ترحيل فاتورة الشراء.');
 const rate=Number(exchangeRate),book=round((purchase.lines||[]).filter(l=>l.itemType!=='other').reduce((n,l)=>n+Number(l.quantity||0)*Number(l.unitCost||0),0)*rate),other=round((purchase.lines||[]).filter(l=>l.itemType==='other').reduce((n,l)=>n+Number(l.quantity||0)*Number(l.unitCost||0),0)*rate),total=round(book+other);
 if(!Number.isFinite(total)||total<=0||!Number.isFinite(rate)||rate<=0)throw Error('قيمة فاتورة الشراء أو سعر الصرف غير صالح.');
 const date=String(purchase.date||purchase.createdAt||new Date().toISOString()).slice(0,10),lines=[];
 const priorType=revision?'purchase-amendment':'purchase',priorId=revision?purchase.id+'-'+revision:purchase.id,prior=sourceJournal484(d,priorType,priorId);if(prior)return prior;assertFinancialDateOpen(d,date,purchase.yearId||d.settings?.academicYearId);
 if(book)lines.push({accountId:'1104-BOOKS',debit:book,supplierId:purchase.supplierId});
 if(other)lines.push({accountId:purchase.uniformProduction708?.accounting708===true?'1104-BOOKS':'5102-GENERAL',debit:other,supplierId:purchase.supplierId,...(purchase.uniformProduction708?.accounting708===true?{uniformStage708:'wip',uniformReference708:purchase.uniformProduction708.reference,warehouseId:purchase.warehouseId,itemId:purchase.uniformProduction708.productId,currency:String(d.settings.baseCurrency||'YER')}: {})});
 lines.push({accountId:'2101-AP',credit:total,supplierId:purchase.supplierId});
 const sourceType=revision?'purchase-amendment':'purchase',sourceId=revision?purchase.id+'-'+revision:purchase.id;
 journal(d,sourceType,sourceId,date,'فاتورة شراء '+(purchase.number||purchase.id),lines,purchase.yearId||d.settings.academicYearId,user);
 return sourceJournal484(d,sourceType,sourceId);
}
// New school stock flow keeps one inventory control account and explicit stage
// dimensions. Historic purchase/stock journals are never rewritten.
function postUniformStockJournal708(d,user,input){
 const {kind,sourceId,amount:value,at,yearId,currency,reference,itemId,warehouseId}=input;
 if(!['raw','ready','issue','finish','delivery','return','gift','giftReturn'].includes(kind)||!sourceId||currency!==String(d.settings?.baseCurrency||'YER')||!Number.isFinite(value)||value<=0||round(value)!==value||!Number.isSafeInteger(Math.round(value*100))||!Number.isFinite(Date.parse(at)))throw Error('قيمة أو عملة قيد مخزون الزي غير صالحة.');
 init(d);assertFinancialDateOpen(d,at.slice(0,10),yearId);
 const type='uniformStock708-'+kind,id=String(sourceId),prior=sourceJournal484(d,type,id);
 if(prior)return prior;
 const stages={raw:['raw','expense'],ready:['finished','expense'],issue:['wip','raw'],finish:['finished','wip'],delivery:['cogs','finished'],return:['finished','cogs'],gift:['freeDistribution','finished'],giftReturn:['finished','freeDistribution']},[debitStage,creditStage]=stages[kind];
 const jid='JF-'+type+'-'+id,description=({raw:'رسملة استلام القماش',ready:'رسملة استلام الزي الجاهز',issue:'تحويل خامات إلى تشغيل الزي',finish:'استلام الزي التام',delivery:'تكلفة الزي المسلم',return:'عكس تكلفة الزي المرتجع',gift:'توزيع زي مجاني',giftReturn:'مرتجع توزيع زي مجاني'})[kind]+' — '+reference;
 const entry={id:jid,number:jid,date:at.slice(0,10),description,sourceType:type,sourceId:id,status:'posted',total:value,yearId,createdBy:user.id,createdAt:at,uniformAccounting708:true,currency};
 const line=(stage,index,debit,credit)=>({id:jid+'-'+index,journalId:jid,line:index+1,yearId,memo:description,accountId:['expense','cogs','freeDistribution'].includes(stage)?'5102-GENERAL':'1104-BOOKS',debit,credit,uniformStage708:stage,uniformReference708:reference,itemId,warehouseId,currency});
 d.v12.journalEntries.push(entry);d.v12.journalLines.push(line(debitStage,0,value,0),line(creditStage,1,0,value));return entry;
}
function reversePurchaseJournal(d,user,purchase){
 init(d);financialUser(user);
 const revision=Number(purchase.accountingRevision||0),type=revision?'purchase-amendment':'purchase',sourceId=revision?purchase.id+'-'+revision:purchase.id;
 const original=d.v12.journalEntries.find(j=>j.sourceType===type&&same(j.sourceId,sourceId));
 if(!original)throw Error('قيد فاتورة الشراء غير موجود؛ راجع الحسابات قبل التصحيح.');
 if(d.v12.journalEntries.some(j=>same(j.reversesJournalId,original.id)))throw Error('قيد فاتورة الشراء معكوس بالفعل.');
 const originalLines=d.v12.journalLines.filter(l=>same(l.journalId,original.id));
 if(originalLines.length<2||round(originalLines.reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0))!==0)throw Error('قيد الشراء غير متوازن؛ راجعه قبل التصحيح.');
 journal(d,'purchase-reversal',original.id,new Date().toISOString().slice(0,10),'عكس فاتورة شراء '+(purchase.number||purchase.id),originalLines.map(l=>({accountId:l.accountId,debit:Number(l.credit||0),credit:Number(l.debit||0),supplierId:l.supplierId||purchase.supplierId})),purchase.yearId||d.settings.academicYearId,user);
 const reversed=d.v12.journalEntries.find(j=>j.sourceType==='purchase-reversal'&&same(j.sourceId,original.id));reversed.reversesJournalId=original.id;return reversed;
}
// 737 opt-in invoices carry their purchase cost in base currency. Persist the
// same invoice-time cost that the legacy ledger used to project only on reads.
// A replay of an older invoice never creates a new historical journal.
function bookCostPlan737(d,invoice){
 if(invoice?.accountingVersion737!==737)return null;
 const base=String(d.settings?.baseCurrency||'YER').toUpperCase(),lines=[];let missing=0,totalCents=0;
 for(const item of invoice.items||[]){
  if(item.type!=='book')continue;
  const snap=item.bookCost737,quantity=Number(item.quantity??1);
  if(!snap||snap.version!==737||typeof snap.known!=='boolean'||snap.baseCurrency!==base||!Number.isFinite(quantity)||quantity<=0)throw Error('لقطة تكلفة الكتاب غير صالحة؛ أعد اختيار الكتاب قبل حفظ الفاتورة.');
  if(!snap.known){missing++;continue;}
  const unitCost=snap.unitCost,cents=Math.round(quantity*unitCost*100);
  if(typeof unitCost!=='number'||!Number.isFinite(unitCost)||unitCost<0||!Number.isSafeInteger(cents)||cents<0||cents>1e14)throw Error('تكلفة الكتاب المثبتة غير صالحة.');
  totalCents+=cents;if(!Number.isSafeInteger(totalCents)||totalCents>1e14)throw Error('إجمالي تكلفة الكتب خارج النطاق المسموح.');
  if(!cents)continue;
  const dimensions={studentId:invoice.studentId,invoiceId:invoice.id,bookId:item.bookId,warehouseId:item.warehouseId||invoice.warehouseId||'',activity737:'books'};
  lines.push({...dimensions,accountId:'5102-GENERAL',debit:cents/100,credit:0},{...dimensions,accountId:'1104-BOOKS',debit:0,credit:cents/100});
 }
 if(totalCents){
  const chart=[...rows(d.v12||{},'accounts'),...rows(d.v12||{},'chartAccounts')];
  for(const [id,kind]of [['5102-GENERAL','expense'],['1104-BOOKS','asset']]){
   const a=chart.find(row=>same(row.id,id));
   if(a&&(!active(a)||a.isPosting===false||a.posting===false||a.type&&a.type!==kind))throw Error('الحساب '+id+' غير صالح لترحيل تكلفة الكتب؛ راجع دليل الحسابات.');
  }
 }
 return {lines,total:totalCents/100,missing,baseCurrency:base};
}
function postBookCost737(d,user,invoice,prepared){
 if(invoice?.accountingVersion737!==737)return null;
 if(['pending','rejected'].includes(invoice.approvalStatus))return null;
 const prior=sourceJournal484(d,'bookCost',invoice.id);if(prior)return prior;
 const plan=prepared||bookCostPlan737(d,invoice);if(!plan?.total)return null;
 const day=String(invoice.date||invoice.createdAt||'').slice(0,10),yearId=invoice.yearId||d.settings?.academicYearId;
 assertFinancialDateOpen(d,day,yearId);
 journal(d,'bookCost',invoice.id,day,'تكلفة كتب الفاتورة '+(invoice.number||invoice.id),plan.lines,yearId,user);
 const entry=sourceJournal484(d,'bookCost',invoice.id);
 Object.assign(entry,{invoiceId:invoice.id,accountingVersion737:737,currency:plan.baseCurrency,bookCostIncomplete737:plan.missing});
 return entry;
}
function reverseBookCost737(d,user,invoice,input={}){
 if(invoice?.accountingVersion737!==737)return null;
 const original=sourceJournal484(d,'bookCost',invoice.id);if(!original)return null;
 const prior=sourceJournal484(d,'bookCost-reversal',invoice.id);if(prior)return prior;
 const originalLines=rows(d.v12||{},'journalLines').filter(l=>same(l.journalId,original.id));
 if(original.accountingVersion737!==737||originalLines.length<2||round(originalLines.reduce((sum,l)=>sum+Number(l.debit||0)-Number(l.credit||0),0))!==0)throw Error('قيد تكلفة الكتب الأصلي غير صالح للعكس؛ راجع المستند الأصلي.');
 const day=String(input.date||new Date().toISOString()).slice(0,10),yearId=original.yearId||invoice.yearId||d.settings?.academicYearId;
 assertFinancialDateOpen(d,day,yearId);
 const lines=originalLines.map(l=>({accountId:l.accountId,debit:Number(l.credit||0),credit:Number(l.debit||0),studentId:l.studentId,invoiceId:invoice.id,bookId:l.bookId,warehouseId:l.warehouseId||'',activity737:'books'}));
 journal(d,'bookCost-reversal',invoice.id,day,'عكس تكلفة كتب الفاتورة '+(invoice.number||invoice.id)+(input.reason?' — '+String(input.reason):''),lines,yearId,user);
 const entry=sourceJournal484(d,'bookCost-reversal',invoice.id);
 Object.assign(entry,{invoiceId:invoice.id,reversesJournalId:original.id,accountingVersion737:737,currency:original.currency,bookCostIncomplete737:original.bookCostIncomplete737||0});
 return entry;
}
function postInvoiceJournal(d,user,invoice,exchangeRate=1){
 if(invoice?.accountingVersion737===737&&['pending','rejected'].includes(invoice.approvalStatus))return null;
 init(d);if(!invoice||!invoice.id||!invoice.studentId)throw Error('فاتورة الطالب غير صالحة للقيد المحاسبي.');
 const value=round(totalOf(invoice)*Number(exchangeRate));if(!Number.isFinite(value)||value<0)throw Error('قيمة قيد الفاتورة غير صالحة.');if(value===0)return null;
 const date=String(invoice.date||invoice.createdAt||new Date().toISOString()).slice(0,10);
 const prior=sourceJournal484(d,'invoice',invoice.id);if(prior)return prior;assertFinancialDateOpen(d,date,invoice.yearId||d.settings?.academicYearId);assertInvoiceAccounts(d,invoice);
 const bookCost737=bookCostPlan737(d,invoice);
 journal(d,'invoice',invoice.id,date,'فاتورة '+(invoice.number||invoice.id),[{accountId:'1103-AR',debit:value,studentId:invoice.studentId},...invoiceRevenueLines(invoice,value)],invoice.yearId||d.settings.academicYearId,user);
 if(bookCost737)postBookCost737(d,user,invoice,bookCost737);
 return sourceJournal484(d,'invoice',invoice.id);
}
function postLegacy326(d,user,input,settlement326){
 if(!user||user.active===false||user.deletedAt)throw Error('جلسة المستخدم غير فعالة.');
 if(['student','parent','guardian','teacher','classhead','طالب','معلم','وليالامر','وليالأمر'].includes(userRole(user)))throw Error('هذه العملية تتطلب صلاحية مالية.');
 if(!input||!['receipt','payment'].includes(input.type))throw Error('حدد نوع سند قبض أو سند صرف صالح.');
 authorizeAccount(user,input.accountId,d);const prior=find(d,'financialVouchers',input.id);
 if(prior){authorizeVoucher(user,prior,d);if(!active(prior))throw Error('السند السابق ملغى؛ لا تعِد استخدام معرفه.');
 const sameRequest=prior.type===input.type&&same(prior.accountId,input.accountId)&&Number(prior.receivedAmount??prior.amount)===amount(input.amount)&&String(prior.number)===String(input.number||'').trim()&&String(prior.date)===String(input.date)&&same(prior.invoiceId||'',input.invoiceId||'')&&same(prior.purchaseId||'',input.purchaseId||'')&&same(prior.staffId||'',input.staffId||'');
 const currencyMismatch=input.currency&&String(input.currency).toUpperCase()!==String(prior.receivedCurrency||prior.currency||d.settings?.baseCurrency||'YER').toUpperCase(),rateMismatch=input.exchangeRate!=null&&Number(input.exchangeRate)!==Number(prior.exchangeRate),methodMismatch=method(input.method)!==method(prior.method),ownerMismatch=prior.createdBy!=null&&!same(prior.createdBy,user.id);if(!sameRequest||currencyMismatch||rateMismatch||methodMismatch||ownerMismatch||input.studentId&&!same(input.studentId,prior.studentId)||['description','category','expenseKind','expensePeriod','reference','costCenterId'].some(key=>input[key]!=null&&String(input[key])!==String(prior[key]||''))||input.invoiceExchangeRate!=null&&Number(input.invoiceExchangeRate)!==Number(prior.invoiceExchangeRate)||input.accountExchangeRate!=null&&Number(input.accountExchangeRate)!==Number(prior.accountExchangeRate))throw Error('معرف العملية مستخدم بمحتوى مختلف. راجع السند الأصلي قبل إعادة الإرسال.');return prior;}
const type=input.type==='payment'?'payment':'receipt',entered=amount(input.amount),account=find(d,'financialAccounts',input.accountId),kind=method(input.method),invoice=input.invoiceId?find(d,'invoices',input.invoiceId):null,purchase=input.purchaseId?find(d,'bookPurchases',input.purchaseId):null;assertYearOpen(d,user,invoice?.yearId||purchase?.yearId||d.settings?.academicYearId);
 if(!account||!active(account)||account.type!==kind)throw Error(kind==='cash'?'اختر صندوقاً نقدياً فعالاً.':'اختر حساباً بنكياً فعالاً.');
  const baseCurrency=d.settings?.baseCurrency||'YER',currency=input.currency||invoice?.currency||purchase?.currency||account.currency||baseCurrency,rate=currency===baseCurrency?1:Number(input.exchangeRate),invoiceCurrency=invoice?.currency||purchase?.currency||d.settings?.legacyCurrency||baseCurrency,invoiceRate=!invoice&&!purchase||invoiceCurrency===baseCurrency?1:currency===invoiceCurrency?rate:Number(input.invoiceExchangeRate),accountCurrency=account.currency||baseCurrency,accountRate=accountCurrency===baseCurrency?1:currency===accountCurrency?rate:Number(input.accountExchangeRate);if(![rate,invoiceRate,accountRate].every(x=>Number.isFinite(x)&&x>0))throw Error('حدد سعر صرف موجب للعملة المستلمة وعملة الفاتورة والحساب.');const baseAmount=round(entered*rate),value=invoice||purchase?round(baseAmount/invoiceRate):baseAmount,accountAmount=round(baseAmount/accountRate);if(![baseAmount,value,accountAmount].every(x=>x>0&&x<=1e12))throw Error('القيمة بعد التحويل غير صالحة.');
 if(!String(input.id??'').trim())throw Error('تعذر تحديد معرف العملية. أعد فتح نموذج السند ثم احفظه.');
 if(typeof input.number!=='string'||!input.number.trim())throw Error('أدخل رقم السند قبل الحفظ.');
 if(numberUsed484(d,input.number,invoice?.yearId||purchase?.yearId||d.settings?.academicYearId,type))
  throw Error(type==='receipt'?'رقم سند القبض مستخدم في هذه السنة. راجع سند القبض السابق أو أدخل رقماً جديداً.':'رقم سند الصرف مستخدم في هذه السنة. راجع سند الصرف السابق أو أدخل رقماً جديداً.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(input.date||'')||Number.isNaN(Date.parse(input.date+'T12:00:00Z'))||new Date(input.date+'T12:00:00Z').toISOString().slice(0,10)!==input.date)throw Error('حدد تاريخ سند صحيحاً.');
 assertFinancialDateOpen(d,input.date,invoice?.yearId||purchase?.yearId||d.settings?.academicYearId);if(invoice&&!sourceJournal484(d,'invoice',invoice.id)){assertFinancialDateOpen(d,invoice.date||invoice.createdAt,invoice.yearId||d.settings?.academicYearId);assertInvoiceAccounts(d,invoice);}if(d.settings.allowBackdatedFinancialOperations===false&&input.date!==new Date().toISOString().slice(0,10))throw Error('سياسة النظام تمنع السندات بتاريخ سابق أو لاحق. استخدم تاريخ اليوم أو فعّل السماح من الإعدادات.');
 if(d.settings.requireVoucherReference===true&&!String(input.reference||'').trim())throw Error('مرجع المستند أو البنك مطلوب حسب إعدادات النظام.');
 if(d.settings.requireVoucherDescription===true&&!String(input.description||'').trim())throw Error('بيان السند مطلوب حسب إعدادات النظام.');
  if(input.invoiceId&&(!invoice||!active(invoice)))throw Error('الفاتورة غير متاحة.');
  for(const document of [invoice,purchase].filter(Boolean)){const t=Number(document.total??document.grandTotal??document.netTotal??document.amount),paid=Number(document.paid??0);if(!Number.isFinite(t)||t<0||!Number.isFinite(paid)||paid<0)throw Error('تحتوي الفاتورة مبالغ غير صالحة؛ راجعها قبل التحصيل.');}
  if(input.purchaseId&&(!purchase||!active(purchase)))throw Error('فاتورة الشراء غير متاحة.');
  const sid=invoice?.studentId||input.studentId,student=sid?find(d,'students',sid):null,staff=input.staffId?find(d,'staff',input.staffId):null,supplier=purchase?.supplierId?find(d,'suppliers',purchase.supplierId):null;
 if(input.studentId&&invoice&&!same(input.studentId,invoice.studentId))throw Error('الفاتورة لا تخص الطالب المحدد.');
 if(input.staffId&&!staff||sid&&!student)throw Error('اختر طرفاً مسجلاً.');if(input.receiptKind==='staffRepayment'&&(type!=='receipt'||!staff||invoice||sid))throw Error('سداد السلفة يحتاج موظفاً، ولا يرتبط بفواتير الطلاب.');

  if(type==='payment'&&invoice)throw Error('سند الصرف لا يرتبط بتحصيل فاتورة طالب.');
  if(type==='receipt'&&purchase)throw Error('سند القبض لا يرتبط بفاتورة شراء.');
  if(invoice&&value>remaining(invoice)+.001)throw Error('المبلغ أكبر من المتبقي على الفاتورة.');
  if(invoice&&Number(invoice.minimumPayment||0)>0&&value+0.001<Number(invoice.minimumPayment)&&value+0.001<remaining(invoice))throw Error('الدفعة أقل من الحد الأدنى المحدد للفاتورة: '+Number(invoice.minimumPayment));
  if(invoice&&kind==='bank'){const linked=[...new Set((invoice.items||[]).map(line=>String(line.collectionAccountId||'')).filter(Boolean))];if(linked.length&&!linked.includes(String(account.id)))throw Error('استخدم الحساب البنكي المرتبط بتعريفات رسوم الفاتورة.');}
  if(type==='payment'&&purchase&&value>Math.max(0,round(totalOf(purchase)-Number(purchase.paid||0)))+.001)throw Error('المبلغ أكبر من المتبقي على فاتورة الشراء.');
 if(type==='payment'&&/^staffadvance$/i.test(String(input.expenseKind||''))&&!staff)throw Error('اختر الموظف صاحب السلفة.');
 if(type==='payment'&&staff&&/سلف|advance/i.test([input.category,input.expenseKind].join(' '))){const payroll=typeof module==='object'&&module.exports?require('./payroll-v57-core.js'):window.SchoolPayrollV57;if(!payroll?.model)throw Error('كشف راتب الموظف غير متاح.');const salaryMonth=String(input.date).slice(0,7),available=Number(payroll.model(d,staff,{month:salaryMonth}).current?.remaining);if(!Number.isFinite(available))throw Error('تعذر التحقق من مستحق راتب الموظف.');if(available>.001)throw Error('لا تتاح السلفة قبل استنفاد مستحق راتب شهر '+salaryMonth+'. المتبقي: '+available+'؛ اصرف المستحق أولاً.');}
 if(type==='payment'&&staff&&input.expenseKind==='driverMonthly'&&rows(d,'recurringDues534').some(r=>active(r)&&r.status==='recognized'&&same(r.hireDriver695,staff.id)&&r.period===input.expensePeriod))throw Error('أجرة السائق معتمدة في النقل. استخدم سداد الاستحقاق المرتبط بالحافلة.');
 if(type==='payment'&&staff&&['staffSalary','driverMonthly'].includes(String(input.expenseKind||''))){const month=String(input.expensePeriod||'');if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('حدد شهر استحقاق الراتب.');const payroll=typeof module==='object'&&module.exports?require('./payroll-v57-core.js'):window.SchoolPayrollV57;if(!payroll?.model)throw Error('كشف راتب الموظف غير متاح.');const available=payroll.model(d,staff,{month}).current?.remaining||0;const configured=Number(staff.salary??staff.monthlySalary??staff.baseSalary??0)>0||(staff.salarySchedules||[]).some(x=>x.month===month&&x.active!==false);if(configured&&baseAmount>available+.001)throw Error('المبلغ يتجاوز مستحق راتب هذا الشهر؛ سجّل الزيادة كسلفة للشهر التالي. المتاح: '+available);}
 if(type==='payment'&&d.settings.allowNegativeFinancialBalance!==true&&accountAmount>balance(d,account.id)+.001)throw Error('رصيد الحساب غير كافٍ للصرف. راجع الرصيد الافتتاحي أو فعّل السماح بالرصيد السالب من الإعدادات.');
  const partyName=name(student)||name(staff)||name(supplier)||purchase?.supplier||String(input.partyName||'').trim();if(!partyName)throw Error('حدد اسم المستلم أو الدافع.');
  if(type==='receipt'&&student&&invoice){postInvoiceJournal(d,user,invoice,invoiceRate);settlement326={currency:invoiceCurrency,baseAmount:Y326().settlementBookValue(d,'invoice',invoice.id,value)};}
  if(type==='payment'&&purchase&&invoiceCurrency!==baseCurrency)settlement326={currency:invoiceCurrency,baseAmount:Y326().purchaseBookValue(d,purchase.id,value)};
  const settlementBase326=settlement326?Number(settlement326.baseAmount):baseAmount,realizedFx326=settlement326?round(type==='payment'?settlementBase326-baseAmount:baseAmount-settlementBase326):0,fx326=Y326().fxLines(d,realizedFx326);
  const yearId=invoice?.yearId||purchase?.yearId||d.settings.academicYearId,at=new Date().toISOString(),methodCode=String(input.paymentMethodCode||input.method||kind).replace(/^(?:cash|bank)-/,'')||kind,v={id:input.id,number:input.number.trim(),type,amount:value,baseAmount,accountAmount,currency:invoice||purchase?invoiceCurrency:baseCurrency,receivedCurrency:currency,receivedAmount:entered,exchangeRate:rate,invoiceExchangeRate:invoiceRate,accountCurrency,accountExchangeRate:accountRate,date:input.date,accountId:account.id,financialAccountId:account.id,costCenterId:String(input.costCenterId||''),paymentMethod:kind,paymentMethodCode:methodCode,method:kind==='cash'?'نقدي':'بنكي',partyType:student?'student':staff?'staff':supplier?'supplier':'other',partyName,partyId:student?.id||staff?.id||supplier?.id||'',studentId:student?.id||'',staffId:staff?.id||'',supplierId:supplier?.id||input.supplierId||'',invoiceId:invoice?.id||'',purchaseId:purchase?.id||'',category:input.category||'',receiptKind:String(input.receiptKind||''),expenseKind:String(input.expenseKind||''),expensePeriod:String(input.expensePeriod||''),description:input.description||'',reference:input.reference||'',yearId,status:'posted',createdAt:at,updatedAt:at,createdBy:user.id,createdByName:name(user)||user.username};
 if(settlement326)Object.assign(v,{settlementVersion326:1,settledBaseAmount326:settlementBase326,realizedFx326});
 init(d);d.financialVouchers.unshift(v);const cash=kind==='cash'?'1101-CASH':'1102-BANK';let source='voucher',record=v;
 if(type==='receipt'&&student){record={...v,id:'P-'+v.id,voucherId:v.id};d.payments.push(record);source='payment';if(invoice){invoice.paid=round(Number(invoice.paid||0)+value);invoice.paidCash=round(Number(invoice.paidCash||0)+(kind==='cash'?value:0));invoice.paidBank=round(Number(invoice.paidBank||0)+(kind==='bank'?value:0));invoice.remaining=Math.max(0,round(totalOf(invoice)-Number(invoice.paid||0)));invoice.paymentStatus=invoice.remaining<=.001?'paid':invoice.paid>0?'partial':'credit';invoice.updatedAt=at;const invoiceValue=round(totalOf(invoice)*invoiceRate);journal(d,'invoice',invoice.id,invoice.date,'فاتورة '+invoice.number,[{accountId:'1103-AR',debit:invoiceValue,studentId:student.id},...invoiceRevenueLines(invoice,invoiceValue)],yearId,user);}}
  if(type==='payment'){record={...v,id:'E-'+v.id,voucherId:v.id};d.expenses.push(record);source='expense';if(staff)d.salaryTransactions.push({...v,id:'S-'+v.id,voucherId:v.id,type:v.category||'صرف موظف'});if(purchase){purchase.paid=round(Number(purchase.paid||0)+value);purchase.paidCash=round(Number(purchase.paidCash||0)+(kind==='cash'?value:0));purchase.paidBank=round(Number(purchase.paidBank||0)+(kind==='bank'?value:0));purchase.credit=Math.max(0,round(totalOf(purchase)-Number(purchase.paid||0)));purchase.paymentStatus=purchase.credit<=.001?'paid':purchase.paid>0?'partial':'credit';purchase.updatedAt=at;}}
  const opposite=type==='payment'?(purchase?'2101-AP':staff&&/سلف|advance/i.test([v.category,v.expenseKind].join(' '))?'1105-ADVANCES':staff&&/راتب|مكافأ|salary/i.test([v.category,v.expenseKind].join(' '))?'5101-SALARY':'5102-GENERAL'):student?'1103-AR':staff&&input.receiptKind==='staffRepayment'?'1105-ADVANCES':'4103-OTHER';
  journal(d,source,record.id,v.date,(type==='receipt'?'سند قبض ':'سند صرف ')+v.number,type==='receipt'?[{accountId:cash,debit:baseAmount,financialAccountId:account.id},{accountId:opposite,credit:settlementBase326,studentId:student?.id||'',costCenterId:v.costCenterId,...(settlement326?{originalCurrency326:settlement326.currency}:{})},...fx326].filter(l=>Number(l.debit||0)>0||Number(l.credit||0)>0):[{accountId:opposite,debit:settlementBase326,staffId:staff?.id||'',supplierId:supplier?.id||'',costCenterId:v.costCenterId,...(settlement326?{originalCurrency326:settlement326.currency}:{})},{accountId:cash,credit:baseAmount,financialAccountId:account.id},...fx326].filter(l=>Number(l.debit||0)>0||Number(l.credit||0)>0),yearId,user);v.journalSourceType=source;v.journalSourceId=record.id;return v;
}
function cancelLegacy326(d,user,id){financialUser(user);init(d);const v=find(d,'financialVouchers',id);authorizeVoucher(user,v,d);if(!v||!active(v))return false;assertYearOpen(d,user,v.yearId||d.settings?.academicYearId);assertFinancialDateOpen(d,v.date||v.createdAt,v.yearId||d.settings?.academicYearId);const at=new Date().toISOString(),i=find(d,'invoices',v.invoiceId),p=find(d,'bookPurchases',v.purchaseId);if(v.type==='receipt'&&i){i.paid=Math.max(0,round(Number(i.paid||0)-Number(v.amount)));i.paidCash=Math.max(0,round(Number(i.paidCash||0)-(v.paymentMethod==='cash'?Number(v.amount):0)));i.paidBank=Math.max(0,round(Number(i.paidBank||0)-(v.paymentMethod==='bank'?Number(v.amount):0)));i.remaining=Math.max(0,round(totalOf(i)-Number(i.paid||0)));i.paymentStatus=i.remaining<=.001?'paid':i.paid>0?'partial':'credit';i.updatedAt=at;}if(v.type==='payment'&&p){p.paid=Math.max(0,round(Number(p.paid||0)-Number(v.amount)));p.paidCash=Math.max(0,round(Number(p.paidCash||0)-(v.paymentMethod==='cash'?Number(v.amount):0)));p.paidBank=Math.max(0,round(Number(p.paidBank||0)-(v.paymentMethod==='bank'?Number(v.amount):0)));p.credit=Math.max(0,round(totalOf(p)-Number(p.paid||0)));p.paymentStatus=p.credit<=.001?'paid':p.paid>0?'partial':'credit';p.updatedAt=at;}Object.assign(v,{status:'cancelled',cancelled:true,cancelledAt:at,cancelledBy:user.id,updatedAt:at});const linked=[];for(const key of ['payments','expenses','salaryTransactions'])for(const r of rows(d,key))if(isLinked(v,r)){Object.assign(r,{cancelled:true,status:'cancelled',updatedAt:at});linked.push([key==='payments'?'payment':key==='expenses'?'expense':'salary',r.id]);}
 const entries=d.v12.journalEntries.filter(j=>j.status!=='reversed'&&(j.sourceType===(v.journalSourceType||'voucher')&&same(j.sourceId,v.journalSourceId||id)||linked.some(([type,rid])=>j.sourceType===type&&same(j.sourceId,rid))));for(const j of entries){journal(d,'reversal',j.id,v.date,'إلغاء '+v.number,d.v12.journalLines.filter(l=>same(l.journalId,j.id)).map(l=>({...l,id:undefined,journalId:undefined,debit:l.credit,credit:l.debit})),v.yearId,user);j.status='reversed';j.updatedAt=at;}return true;
}
function deletionLog(d,user,kind,record){d.v12=d.v12||{};const log=d.v12.permanentDeletionLog=d.v12.permanentDeletionLog||[];log.unshift({id:'DEL-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),kind,recordId:record.id,number:record.number||'',description:record.description||record.category||'',deletedBy:user.id,deletedByName:name(user)||user.username||'',deletedAt:new Date().toISOString()});}
function notifyDeletedVoucher(d,user,v){if(d.settings.notifyAffectedUsersOnFinancialDelete===false)return;const student=rows(d,'students').find(x=>same(x.id,v.studentId)),guardianId=student?.guardianId||student?.parentId,recipients=rows(d,'users').filter(account=>v.studentId&&same(account.studentId,v.studentId)||guardianId&&same(account.guardianId,guardianId)||v.staffId&&same(account.staffId||account.teacherId,v.staffId)).map(account=>String(account.id)).filter(id=>!same(id,user.id));if(!recipients.length)return;d.v12.notifications=d.v12.notifications||[];d.v12.notifications.unshift({id:'NOT-CANCEL-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,6),type:'تحديث مالي',title:v.type==='receipt'?'تم إلغاء سند قبض':'تم إلغاء سند صرف',message:'أُلغي السند '+(v.number||v.id)+' بقيد عكسي وأعيد احتساب الرصيد مع بقاء الأصل للمراجعة.',studentId:v.studentId||'',staffId:v.staffId||'',recipients,createdAt:new Date().toISOString(),createdBy:user.id,createdByName:name(user)||user.username||'النظام',priority:'high'});}

function deleteVoucher(d,user,id){requireAction453(d,user,'delete');init(d);const v=find(d,'financialVouchers',id);authorizeVoucher(user,v,d);if(!v)throw Error('السند غير موجود.');if(!active(v))return false;assertYearOpen(d,user,v.yearId||d.settings?.academicYearId);if(v.correctsVoucherId||v.correctedByVoucherId||rows(d,'financialVouchers').some(x=>same(x.correctsVoucherId,id)||same(x.correctedByVoucherId,id)))throw Error('هذا السند ضمن سلسلة تصحيح؛ استخدم مستند تصحيح جديداً ولا تحذف السلسلة.');if(!cancel(d,user,id))throw Error('تعذر إلغاء السند وعكس قيده.');d.v12=d.v12||{};d.v12.operationLedger=d.v12.operationLedger||[];const at=new Date().toISOString();d.v12.operationLedger.push({id:'FIN-CANCEL-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),operationId:'FIN-CANCEL-'+id,kind:'financialCancellation292',action:'cancel',table:'financialVouchers',recordId:id,userId:user.id,userName:name(user)||user.username||'',at,before:null,after:{id:v.id,status:v.status,cancelledAt:v.cancelledAt}});notifyDeletedVoucher(d,user,v);return true;}
function snapshot(d){return globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.cloneJson(d):JSON.parse(JSON.stringify(d));}
function restore(d,value){for(const key of Object.keys(d))delete d[key];Object.assign(d,value);}
function deleteAllFinancialOperations(){throw Error('تصفير العمليات المالية محظور. استخدم الإلغاء والقيد العكسي أو مستند التصحيح مع بقاء سجل التدقيق.');}
function correct(d,user,id,input){
 for(const action of ['edit','delete','add'])requireAction453(d,user,action);
 init(d);const old=find(d,'financialVouchers',id);authorizeVoucher(user,old,d);
 if(!old||!active(old))throw Error('لا يمكن تعديل سند ملغى أو غير موجود.');assertYearOpen(d,user,old.yearId||d.settings?.academicYearId);
 if(!input||!input.id||same(input.id,id)||find(d,'financialVouchers',input.id))throw Error('معرّف سند التصحيح غير صالح أو مستخدم.');
 const number=String(input.number||'').trim();
 if(!number||number===String(old.number||'')||rows(d,'financialVouchers').some(v=>!same(v.id,id)&&v.number===number&&Y326().numberScope(d,v,old.yearId||d.settings?.academicYearId,old.type))||rows(d,'payments').some(v=>v.number===number&&Y326().numberScope(d,v,old.yearId||d.settings?.academicYearId,old.type))||rows(d,'expenses').some(v=>v.number===number&&Y326().numberScope(d,v,old.yearId||d.settings?.academicYearId,old.type)))throw Error('استخدم رقماً جديداً لسند التصحيح؛ رقم السند الأصلي يبقى محفوظاً للمراجعة.');
 const before=snapshot(d),reason=String(input.correctionReason||'تصحيح سند من واجهة الإدارة').trim();
 try{
  if(!cancel(d,user,id))throw Error('تعذر عكس السند الأصلي.');
  const next=post(d,user,{...input,number});
  Object.assign(next,{correctsVoucherId:old.id,correctsVoucherNumber:old.number,correctionReason:reason,updatedAt:new Date().toISOString()});
  Object.assign(old,{correctedByVoucherId:next.id,correctionReason:reason,updatedAt:next.updatedAt});
  return next;
 }catch(error){restore(d,before);throw error;}
}function orphaned(d){const linked=linkedLookup403(rows(d,'financialVouchers'));return ['payments','expenses'].flatMap(key=>rows(d,key).filter(active).filter(x=>!linked(x)).map(record=>({key,record})));}
function link(d,user,key,id,accountId){requireAction453(d,user,'edit');authorizeAccount(user,accountId,d);if(!['payments','expenses'].includes(key))throw Error('نوع حركة غير صالح.');const row=find(d,key,id),a=find(d,'financialAccounts',accountId);if(row)amount(row.amount);if(!active(row)||!active(a)||a.type!==method(row.method))throw Error('اختر حساباً فعالاً متوافقاً مع طريقة الدفع.');assertYearOpen(d,user,row.yearId||d.settings?.academicYearId);init(d);if(!orphaned(d).some(x=>x.key===key&&same(x.record.id,id)))return;const v={...row,id:'LINK-'+key+'-'+id,accountId:a.id,financialAccountId:a.id,type:key==='payments'?'receipt':'payment',partyName:name(find(d,'students',row.studentId))||name(find(d,'staff',row.staffId))||row.description||'حركة سابقة',status:'posted',yearId:row.yearId||d.settings.academicYearId,journalSourceType:key==='payments'?'payment':'expense',journalSourceId:row.id,createdBy:user.id,updatedAt:new Date().toISOString()};d.financialVouchers.push(v);Object.assign(row,{voucherId:v.id,financialAccountId:a.id,accountId:a.id,updatedAt:v.updatedAt});const j=d.v12.journalEntries.find(j=>j.sourceType===v.journalSourceType&&same(j.sourceId,row.id)&&j.status!=='reversed');if(!j){const cash=a.type==='bank'?'1102-BANK':'1101-CASH',value=amount(row.amount),opposite=key==='payments'?((row.studentId||row.invoiceId)?'1103-AR':'4103-OTHER'):/راتب|salary/.test(row.category||'')?'5101-SALARY':'5102-GENERAL';journal(d,v.journalSourceType,row.id,row.date,'ربط الحركة '+(row.number||row.id),key==='payments'?[{accountId:cash,debit:value,financialAccountId:a.id},{accountId:opposite,credit:value,studentId:row.studentId}]:[{accountId:opposite,debit:value},{accountId:cash,credit:value,financialAccountId:a.id}],v.yearId,user);}if(j)for(const l of d.v12.journalLines.filter(l=>same(l.journalId,j.id)&&['1101-CASH','1102-BANK'].includes(l.accountId)))Object.assign(l,{financialAccountId:a.id,accountId:a.type==='bank'?'1102-BANK':'1101-CASH'});return v;}
function settlementContext326(){return {journal,financialUser,authorizeAccount,assertYearOpen,assertFinancialDateOpen,assertInvoiceAccounts,postInvoiceJournal,remaining,method};}
function post(d,user,input){requireAction453(d,user,'add');const owner=voucherReplay484?.data===d?voucherReplay484:null,prior=owner?find(d,'financialVouchers',input?.id):null;const result=Y326().post(d,user,input,postLegacy326,settlementContext326());if(owner&&!prior)posted484(d,result,owner);return result;}
function supplierTargets(d,supplierId,yearId=d.settings?.academicYearId,currency=''){
 return rows(d,'bookPurchases').filter(p=>active(p)&&same(p.supplierId,supplierId)&&Y326().inYear(d,p,yearId)&&(!currency||String(p.currency||d.settings?.baseCurrency||'YER')===currency))
  .map(p=>({purchaseId:p.id,remaining:remaining(p),currency:p.currency||d.settings?.baseCurrency||'YER',date:p.date||'',number:p.number||p.id}))
  .filter(p=>p.remaining>.001).sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.purchaseId).localeCompare(String(b.purchaseId)));
}
const supplierPaymentTables=Object.freeze(['bookPurchases','financialVouchers','payments','expenses','salaryTransactions','v12']);
function settleSupplier(d,user,input){
 requireAction453(d,user,'add');authorizeAccount(user,input.accountId,d);assertYearOpen(d,user,d.settings?.academicYearId);assertFinancialDateOpen(d,input.date);
 if(!/^[A-Za-z0-9_-]{4,120}$/.test(String(input.id||'')))throw Error('معرف سداد المورد غير صالح.');
 const supplier=find(d,'suppliers',input.supplierId);if(!active(supplier))throw Error('اختر مورداً فعالاً.');
 const value=amount(input.amount),currency=String(input.currency||d.settings?.baseCurrency||'YER'),prefix=input.id+'-P-',prior=rows(d,'financialVouchers').filter(v=>String(v.id).startsWith(prefix));
 if(prior.length){
  const total=round(prior.reduce((n,v)=>n+Number(v.receivedAmount??v.amount),0));
  if(Math.abs(total-value)>.001||prior.some(v=>!active(v)||!same(v.supplierId,input.supplierId)||!same(v.createdBy,user.id)||!same(v.accountId,input.accountId)||!same(v.yearId,d.settings?.academicYearId)||v.date!==input.date||v.receivedCurrency!==currency||v.paymentMethod!==method(input.method)||Number(v.exchangeRate)!==Number(input.exchangeRate||1)||!(String(v.number)===String(input.number)||String(v.number).startsWith(String(input.number)+'/')&&/^\d+$/.test(String(v.number).slice(String(input.number).length+1)))))throw Error('معرف السداد مستخدم بعملية مختلفة أو ملغاة؛ راجع السند الأصلي.');
  return {amount:total,vouchers:prior,replayed:true};
 }
 const targets=supplierTargets(d,input.supplierId,d.settings?.academicYearId,currency),due=round(targets.reduce((n,p)=>n+p.remaining,0));
 if(value>due+.001)throw Error('مبلغ السداد يتجاوز إجمالي المورد المستحق في السنة والعملة المختارتين.');
 // Validate and post on a private transaction image: no partial supplier payment
 // survives if a later invoice has an invalid journal, account or historical rate.
 // Posting changes purchase header balances and appends vouchers, expenses and journal rows.
 // Keep the batch isolated without copying personal documents or prior journal contents.
 const draft=Object.create(d);
 draft.settings={...d.settings};
 draft.v12={...d.v12,journalEntries:(d.v12?.journalEntries||[]).slice(),journalLines:(d.v12?.journalLines||[]).slice()};
 for(const key of ['financialVouchers','payments','expenses','salaryTransactions'])draft[key]=rows(d,key).slice();
 const targetIds=new Set(targets.map(t=>String(t.purchaseId)));
 draft.bookPurchases=rows(d,'bookPurchases').map(p=>targetIds.has(String(p.id))?{...p}:p);
 const vouchers=[];let left=value,index=0;
 for(const target of targets){if(left<=.001)break;const allocated=round(Math.min(left,target.remaining));
  vouchers.push(post(draft,user,{...input,id:prefix+target.purchaseId,type:'payment',purchaseId:target.purchaseId,number:String(input.number)+(targets.length>1?'/'+(++index):''),amount:allocated,invoiceExchangeRate:1,category:'سداد مشتريات',expenseKind:'schoolPurchase'}));left=round(left-allocated);
 }
 if(left>.001||!vouchers.length)throw Error('تعذر توزيع سداد المورد؛ لم تتغير البيانات.');
 for(const key of supplierPaymentTables)if(Object.prototype.hasOwnProperty.call(draft,key))d[key]=draft[key];
 return {amount:value,vouchers,replayed:false};
}
function cancel(d,user,id){requireAction453(d,user,'delete');return Y326().cancel(d,user,id,cancelLegacy326,settlementContext326());}
function openingRemaining(d,id){return Y326().openingRemaining(d,id);}
function studentTargets(d,id,yearId){return Y326().studentTargets(d,id,yearId);}
function allocationPlan(d,id,amount,input){return Y326().allocationPlan(d,id,amount,input);}
function applyStudentCredit(d,user,input){requireAction453(d,user,'edit');return Y326().applyCredit(d,user,input,settlementContext326());}
function canSettleAll392(user){return activeActor453(user)&&(user.isFullAdmin===true||!user.branchId&&['admin','manager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(userRole(user)));}
function invoiceSettlementTargets392(d,user){
 if(!canSettleAll392(user))throw Error('دفع جميع فواتير الطلاب متاح لمدير النظام فقط.');
 const year=d.settings?.academicYearId;Y326().assertOpen(d,year);
 return rows(d,'invoices').filter(i=>active(i)&&i.studentId&&Y326().inYear(d,i,year)&&!i.yearLocked&&remaining(i)>.001).map(i=>({invoiceId:String(i.id),studentId:String(i.studentId),number:i.number||i.id,yearId:String(year),currency:Y326().currency(d,i),total:totalOf(i),amount:remaining(i)}));
}
function invoiceSettlementInput392(d,user,target,input){
 if(!canSettleAll392(user))throw Error('دفع جميع فواتير الطلاب متاح لمدير النظام فقط.');
 if(!same(target.yearId,d.settings?.academicYearId))throw Error('تغيرت السنة؛ أعد معاينة السداد.');
 const invoice=find(d,'invoices',target.invoiceId),account=find(d,'financialAccounts',input.accountId);
 if(!active(invoice)||invoice.yearLocked||!same(invoice.studentId,target.studentId)||!Y326().inYear(d,invoice,target.yearId)||Y326().currency(d,invoice)!==target.currency||totalOf(invoice)!==target.total||remaining(invoice)!==target.amount)throw Error('تغير رصيد الفاتورة '+target.number+'؛ أعد معاينة السداد.');
 if(!active(account)||String(account.currency||d.settings.baseCurrency)!==target.currency)throw Error('اختر صندوقًا أو بنكًا بعملة الفاتورة '+target.currency+'.');
 Y326().assertOpen(d,target.yearId);assertFinancialDateOpen(d,input.date,target.yearId);
 return {...input,type:'receipt',invoiceId:invoice.id,studentId:invoice.studentId,amount:target.amount,currency:target.currency,method:account.type==='bank'?'bank':'cash',accountExchangeRate:input.exchangeRate,invoiceExchangeRate:invoice.exchangeRate||input.exchangeRate,description:input.description||'سداد جماعي — فاتورة '+target.number};
}
return {postBookCost737,reverseBookCost737,postUniformStockJournal708,scopedDocumentTotals595,dashboardReceivables575,replayJournals484,replayVouchers484,accountInBranch,authorizeAccount,canSettleAll392,invoiceSettlementTargets392,invoiceSettlementInput392,assertInvoiceAccounts,assertFinancialDateOpen,linked:isLinked,rows,same,name,round,amount,method,totalOf,salaryOf,remaining,balance,active,invoiceRevenueLines,postInvoiceJournal,postPurchaseJournal,reversePurchaseJournal,post,supplierTargets,supplierPaymentTables,settleSupplier,cancel,deleteVoucher,deleteAllFinancialOperations,correct,orphaned,link,unifiedTotals,salaryCommitment524,openingRemaining,studentTargets,allocationPlan,applyStudentCredit};
});
