/* Monthly salary handover: reuses the existing payroll and voucher engines. No network or bank transfer. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSalaryHandover413Core=api;})(typeof window!=='undefined'?window:globalThis,function(root){
'use strict';
const dep=(file,name)=>typeof module==='object'&&module.exports?require('./'+file+'.js'):root[name];
const F=()=>dep('finance-core','SchoolFinanceCore'),P=()=>dep('payroll-v57-core','SchoolPayrollV57'),E=()=>dep('erp-core','SchoolErpCore'),R=()=>dep('role-permissions292-core','SchoolRolePermissions292Core'),N=()=>dep('v60-core','SchoolV60Core');
const rows=(d,key)=>Array.isArray(d?.[key])?d[key]:[],same=(a,b)=>String(a??'')===String(b??''),text=x=>String(x??'').trim(),copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
const failed=(code,message)=>{throw Object.assign(Error(message),{code});};
function actor(d,user,action='view'){
 const stored=rows(d,'users').find(x=>same(x.id,user?.id));
 if(!stored||!F().active(stored)||!same(stored.username,user?.username))failed('PAYROLL_ACTOR_INVALID','أعد الدخول بحساب مالي فعال.');
 const permission=R().template(d,stored.role,true);
 const allowed=permission?R().can(d,stored,'finance',action):E().can(d,stored,'finance',action);
 if(!allowed)failed('PAYROLL_FORBIDDEN','لا توجد صلاحية مالية لهذه العملية.');
 if(action==='add'&&permission&&!R().can(d,stored,'finance','post'))failed('PAYROLL_POST_FORBIDDEN','تسليم الرواتب يحتاج صلاحية ترحيل المالية.');
 return stored;
}
function scopeAllows(d,user,row){
 if(R().isSystemAdmin(user))return true;
 if(text(user.branchId)&&!same(row.branchId,user.branchId))return false;
 const scope=R().effectiveScope(d,user);
 if(scope.branchMode!=='all'&&!text(row.branchId))return false;
 return R().recordAllowed(d,user,row,{module:'finance',dataType:'financial'});
}
function accounts(d,user){const u=actor(d,user),role=text(u.role).replace(/[\s_-]/g,'').toLowerCase(),bound=[u.financialAccountId,u.cashboxId,u.assignedFinancialAccountId,u.accountId,...(u.allowedFinancialAccountIds||[])].filter(Boolean).map(String),limited=['accountant','cashier','محاسب','امينصندوق','أمينصندوق'].includes(role);return rows(d,'financialAccounts').filter(a=>F().active(a)&&['cash','bank'].includes(a.type)&&scopeAllows(d,u,a)&&(!limited||bound.includes(String(a.id))));}
function monthValid(month){return /^\d{4}-(0[1-9]|1[0-2])$/.test(text(month));}
function yearFor(d,month){
 if(!monthValid(month))failed('PAYROLL_MONTH_INVALID','حدد شهر استحقاق صحيحاً.');
 const year=rows(d,'years').find(y=>same(y.id,d.settings?.academicYearId));
 const end=month+'-'+new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate();
 if(!year||month+'-01'>year.end||end<year.start)failed('PAYROLL_MONTH_OUTSIDE_YEAR','شهر الراتب خارج السنة الدراسية المحددة.');
 return year;
}
function preview(d,user,month){
 const u=actor(d,user),year=yearFor(d,month),seen=new Set();
 return rows(d,'staff').filter(s=>F().active(s)&&P().yearStaffEligible465(d,s,year.id)&&scopeAllows(d,u,{...s,staffId:s.id,academicYearId:year.id})).map(s=>{
  const id=String(s.id);if(seen.has(id))failed('PAYROLL_DUPLICATE_STAFF','يوجد معرف موظف مكرر؛ صححه قبل التسليم.');seen.add(id);
  const model=P().model(d,s,{month}),period=model.list.find(r=>r.month===month);
  if(!period)failed('PAYROLL_MONTH_UNAVAILABLE','تعذر حساب شهر الاستحقاق.');
  const remaining=F().round(period.remaining),due=F().round(period.due);
  if(!Number.isFinite(remaining)||!Number.isFinite(due)||remaining<0)failed('PAYROLL_AMOUNT_INVALID','كشف الراتب يحتوي قيمة غير صالحة.');
  return {staffId:s.id,name:F().name(s),job:text(s.jobTitle||s.job||s.role),month,baseSalary:model.base,due,paid:F().round(period.paid),advances:F().round(period.advances),deductions:F().round((period.absence||0)+(period.deductions||0)),remaining,eligible:remaining>0};
 });
}
function draftOf(d){
 // Copy only containers this salary path writes. Historical grades, pupils and audit rows are never serialized here.
 const draft={...d,settings:{...d.settings,numbering:copy(d.settings?.numbering)},v12:{...d.v12,schoolLicenseUsage:copy(d.v12?.schoolLicenseUsage)}};
 for(const key of ['financialVouchers','payments','expenses','salaryTransactions'])draft[key]=rows(d,key).slice();
 for(const key of ['journalEntries','journalLines'])draft.v12[key]=rows(d.v12,key).slice();
 return draft;
}
function inputChecked(d,user,input){
 const u=actor(d,user,'add'),month=text(input.month);yearFor(d,month);
 if(!/^PB413-[a-f0-9]{32}$/.test(input.batchId||''))failed('PAYROLL_BATCH_INVALID','معرف دفعة التسليم غير صالح.');
 if(!Array.isArray(input.staffIds)||!input.staffIds.length||input.staffIds.length>1000||new Set(input.staffIds.map(String)).size!==input.staffIds.length)failed('PAYROLL_SELECTION_INVALID','اختر موظفين دون تكرار، بحد أقصى ألف موظف في الدفعة.');
 const account=accounts(d,u).find(a=>same(a.id,input.accountId));if(!account)failed('PAYROLL_ACCOUNT_FORBIDDEN','اختر صندوقاً أو بنكاً فعالاً ضمن صلاحياتك.');
 const date=F().assertFinancialDateOpen(d,input.date),y=rows(d,'years').find(x=>same(x.id,d.settings.academicYearId));
 if(date<y.start||date>y.end)failed('PAYROLL_DATE_OUTSIDE_YEAR','تاريخ سند الصرف خارج السنة المختارة.');
 const base=text(d.settings.baseCurrency||'YER').toUpperCase(),accountCurrency=text(account.currency||base).toUpperCase(),rate=accountCurrency===base?1:Number(input.accountExchangeRate);
 if(!Number.isFinite(rate)||rate<=0)failed('PAYROLL_RATE_INVALID','حدد سعر العملة الأساسية لكل وحدة من عملة الحساب.');
 return {u,account,month,date,base,rate};
}
function plan(d,user,input){
 const {u,account,month,date,base,rate}=inputChecked(d,user,input),available=new Map(preview(d,u,month).map(r=>[String(r.staffId),r])),draft=draftOf(d),entries=[],skipped=[];
 for(const [index,id]of input.staffIds.entries()){
  const p=available.get(String(id));if(!p)failed('PAYROLL_STAFF_FORBIDDEN','أحد الموظفين غير فعال أو خارج صلاحياتك.');
  if(!p.eligible){skipped.push({staffId:id,reason:'لا يوجد متبقٍ لهذا الشهر'});continue;}
  const row={id:input.batchId+'-'+index,number:N().nextNumber(draft,'payment'),type:'payment',date,method:account.type,accountId:account.id,staffId:p.staffId,amount:p.remaining,currency:base,exchangeRate:1,accountExchangeRate:rate,category:'راتب موظف',expenseKind:'staffSalary',expensePeriod:month,reference:text(input.reference)||input.batchId,description:'تسليم المتبقي من راتب شهر '+month};
  F().post(draft,u,row);entries.push(row);
 }
 return {version:1,batchId:input.batchId,schoolId:text(d.settings?.schoolCode||d.v12?.tenant?.schoolId),userId:u.id,yearId:d.settings.academicYearId,month,date,accountId:account.id,accountExchangeRate:rate,staffIds:input.staffIds.slice(),entries,skipped,total:F().round(entries.reduce((n,e)=>n+e.amount,0))};
}
function execute(d,user,planValue,save){
 const p=planValue;if(p?.version!==1||!Array.isArray(p.entries)||p.entries.length>1000||!same(p.schoolId,d.settings?.schoolCode||d.v12?.tenant?.schoolId)||!same(p.yearId,d.settings?.academicYearId))failed('PAYROLL_PLAN_INVALID','تغيرت المدرسة أو السنة؛ أعد المعاينة.');
 const checked=inputChecked(d,user,p);if(!same(checked.u.id,p.userId))failed('PAYROLL_ACTOR_CHANGED','تغير حساب منفذ الدفعة.');
 const current=new Map(preview(d,checked.u,p.month).map(r=>[String(r.staffId),r])),draft=draftOf(d),seen=new Set(),result=[],fresh=[];
 for(const input of p.entries){
  if(seen.has(String(input.staffId))||!p.staffIds.some(id=>same(id,input.staffId))||input.id!==p.batchId+'-'+p.staffIds.findIndex(id=>same(id,input.staffId))||!same(input.accountId,p.accountId)||input.expensePeriod!==p.month||input.date!==p.date||input.expenseKind!=='staffSalary'||input.type!=='payment'||input.currency!==checked.base||Number(input.exchangeRate)!==1||Number(input.accountExchangeRate)!==checked.rate||input.method!==checked.account.type||input.invoiceId||input.studentId||input.supplierId)failed('PAYROLL_PLAN_INVALID','تفاصيل دفعة التسليم غير متناسقة.');seen.add(String(input.staffId));
  const person=current.get(String(input.staffId));if(!person)failed('PAYROLL_STAFF_FORBIDDEN','تغيرت صلاحية الموظف أو حالته.');
  const prior=rows(draft,'financialVouchers').find(v=>same(v.id,input.id));
  if(!prior&&Math.abs(person.remaining-Number(input.amount))>.001)failed('PAYROLL_PREVIEW_STALE','تغير المتبقي لأحد الموظفين. أعد المعاينة قبل إنشاء السندات.');
  const voucher=F().post(draft,checked.u,input);result.push(voucher);if(!prior)fresh.push(voucher);
 }
 if(!fresh.length)return {created:0,replayed:result.length,vouchers:result,skipped:p.skipped,total:0};
 const original={settings:d.settings,v12:d.v12};for(const key of ['financialVouchers','payments','expenses','salaryTransactions'])original[key]={present:Object.hasOwn(d,key),value:d[key]};
 d.settings=draft.settings;d.v12=draft.v12;for(const key of ['financialVouchers','payments','expenses','salaryTransactions'])d[key]=draft[key];
 try{if(typeof save!=='function'||save(fresh)===false)failed('PAYROLL_LOCAL_SAVE_REFUSED','لم يُقبل حفظ الدفعة محلياً؛ لم تعتمد السندات.');}
 catch(error){d.settings=original.settings;d.v12=original.v12;for(const key of ['financialVouchers','payments','expenses','salaryTransactions']){if(original[key].present)d[key]=original[key].value;else delete d[key];}throw error;}
 return {created:fresh.length,replayed:result.length-fresh.length,vouchers:result,skipped:p.skipped,total:F().round(fresh.reduce((n,v)=>n+v.baseAmount,0))};
}
return {actor,accounts,preview,plan,execute,monthValid};
});
