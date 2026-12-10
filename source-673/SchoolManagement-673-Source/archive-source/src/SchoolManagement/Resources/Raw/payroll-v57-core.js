(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolPayrollV57=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[];
const text=v=>String(v==null?'':v),norm=v=>text(v).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
const digits=v=>text(v).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
const num=v=>{const n=Number(digits(v).replace(/[٬,\s]/g,'').replace(/٫/g,'.'));return Number.isFinite(n)?n:0;},round=v=>Math.round((num(v)+Number.EPSILON)*100)/100;
const active=x=>!!x&&x.active!==false&&!x.deletedAt&&!x.cancelled&&!x.cancelledAt&&!/cancelled|canceled|void|reversed|deleted|ملغ|مسود|مرفوض|draft|rejected/.test(norm(x.status));
const sources=['financialVouchers','salaryTransactions','salaryPayments','staffPayments','employeePayments','teacherPayments','payroll','payrolls','salaryDeductions','staffDeductions','payrollDeductions','employeeDeductions','expenses','staffAttendance'];
const staffFields=['staffId','teacherId','employeeId','userStaffId','payeeStaffId','beneficiaryStaffId','recipientStaffId','partyStaffId','targetStaffId'];
const userFields=['userId','accountUserId','loginUserId','teacherUserId','employeeUserId'];
const people=d=>['staff','teachers','employees','workers','drivers'].flatMap(k=>rows(d,k));
const present=v=>v!=null&&v!=='';
function identity(d,staff={},user={}){
 const out={_payrollIdentity:true,ids:new Set(),userIds:new Set()};
 [staff.id,staff.staffId,staff.teacherId,staff.employeeId,user.staffId,user.teacherId,user.employeeId].filter(present).forEach(v=>out.ids.add(text(v)));
 [...userFields.map(k=>staff[k]),user.id].filter(present).forEach(v=>out.userIds.add(text(v)));
 // Salary ownership is linked by identifiers, never by a person's name or the operator who entered a voucher.
 for(let pass=0;pass<4;pass++){const idsBefore432=out.ids.size,usersBefore432=out.userIds.size;for(const p of people(d)){
  const ids=[p?.id,p?.staffId,p?.teacherId,p?.employeeId].filter(present).map(text),users=userFields.map(k=>p?.[k]).filter(present).map(text);
  if(ids.some(v=>out.ids.has(v))||users.some(v=>out.userIds.has(v))){ids.forEach(v=>out.ids.add(v));users.forEach(v=>out.userIds.add(v));}
 }if(out.ids.size===idsBefore432&&out.userIds.size===usersBefore432)break;}
 return out;
}
function resolveStaff(d,user={}){
 const all=people(d),ids=[user.staffId,user.teacherId,user.employeeId].filter(present).map(text);
 return all.find(p=>ids.includes(text(p.id)))||all.find(p=>present(user.id)&&userFields.some(k=>present(p[k])&&text(p[k])===text(user.id)))||{id:ids[0]||'',name:user.fullName||user.name||user.username||'المعلم',salary:0};
}
function owns(row,staff,d,user){
 const who=staff?._payrollIdentity?staff:identity(d||{},staff||{},user||{}),explicit=staffFields.map(k=>row?.[k]).filter(present);
 if(/staff|teacher|employee|معلم|موظف/.test(norm(row?.partyType||row?.partyKind||row?.partyRole))&&present(row?.partyId))explicit.push(row.partyId); if(explicit.length)return explicit.some(v=>who.ids.has(text(v)));
 if(present(row?.partyId)&&present(row?.partyType)&&!/staff|teacher|employee|معلم|موظف/.test(norm(row.partyType)))return false;
 return userFields.some(k=>present(row?.[k])&&who.userIds.has(text(row[k])));
}
function words(row){return [row?.expenseKind,row?.category,row?.type,row?.kind,row?.deductionType,row?.description,row?.reason,row?.title,row?.paymentType].map(text).join(' ');}
function kind(row,source){
 if(row?.type==='receipt'&&row?.receiptKind==='staffRepayment')return'repayment';
 const explicit=norm(row?.expenseKind),structured=norm([row?.category,row?.type,row?.kind,row?.deductionType,row?.paymentType].join(' '));
 // An explicit non-payroll expense must not become a salary merely because it has a staff payee.
 if(explicit){if(/absence|absent|غياب|غائب/.test(explicit))return'absence';if(/deduct|late|خصم|تاخير|متاخر|جزاء|penalty/.test(explicit))return'deduction';if(/staffadvance|advance|سلف/.test(explicit))return'advance';if(/staffsalary|drivermonthly|salary|payroll|راتب/.test(explicit))return'salary';return'other';}
 const t=explicit||structured||norm(words(row));
 if(/advance|سلف/.test(t))return'advance';
 // Keep actual absence separate from late-arrival and other deductions.  The
 // payroll statement exposes both columns, and merging late minutes into the
 // absence total makes the employee/teacher balance disagree with the daily
 // attendance record.
 if(/absence|absent|غياب|غائب/.test(t))return'absence';
 if(/late|تاخير|متاخر/.test(t))return'deduction';
 if(/deduct|خصم|جزاء|penalty/.test(t)||/deduction/i.test(source))return'deduction';
 if(source==='payroll'||source==='payrolls')return row.paid===true||row.paidAt||row.paymentDate||row.paidAmount!=null?'salary':'due';
 if(/salary|payroll|راتب|اجر|مستحق|صرفموظف/.test(t)||row.salaryId||row.payrollId||row.salaryMonth)return'salary';
 if(source==='financialVouchers')return row.type==='payment'&&!row.category?'salary':'other';
 if(source==='expenses')return'other';
 if(num(row?.deductionAmount??row?.deduction??row?.discountAmount)>0)return'deduction';
 return'salary';
}
function amount(row,k){
 if(k==='due')return num(row?.grossSalary??row?.salaryAmount??row?.baseSalary??row?.dueAmount??row?.amount??row?.netSalary);
 if(k==='absence'||k==='deduction')return num(row?.deductionAmount??row?.absenceDeduction??row?.lateDeduction??row?.deduction??row?.discountAmount??row?.baseAmount??row?.amount??row?.value);
 // baseAmount is in the salary/report currency; receivedAmount can be foreign-currency cash.
 return num(row?.baseAmount??row?.paidAmount??row?.netAmount??row?.amount??row?.receivedAmount??row?.value);
}
function attendanceAmount(d,row){
 if(row?.leaveDecision==='approved'||row?.excused===true||/إجازة|مهمة رسمية/.test(text(row?.status)))return 0;
 for(const field of ['deductionAmount','absenceDeduction','lateDeduction'])if(present(row?.[field]))return Math.max(0,num(row[field]));
 const p=row?.policySnapshot||d?.settings?.staffAttendancePolicy||{},status=norm(row?.status); if(/^(غائب|absent|absence)$/.test(status))return Math.max(0,num(p.absenceDeductionAmount));
 if(!/حاضر|متاخر|present|late/.test(status)||!row?.checkIn)return 0;
 const minutes=v=>{const m=digits(v).match(/^(\d{1,2}):(\d{2})$/);return m?Number(m[1])*60+Number(m[2]):0;};
 const late=Math.max(0,minutes(row.checkIn)-minutes(p.workStart||'07:30')-Math.max(0,num(p.lateGraceMinutes??10))),value=late*Math.max(0,num(p.lateDeductionPerMinute)),cap=Math.max(0,num(p.maxLateDeduction));
 return round(cap>0?Math.min(cap,value):value);
}
const validMonth=v=>/^\d{4}-(0[1-9]|1[0-2])$/.test(text(v));
function currentMonth(){return new Date().toISOString().slice(0,7);}
function date(row){return digits(row?.date||row?.paymentDate||row?.paidAt||row?.createdAt||row?.updatedAt).slice(0,10);}
function month(row){const m=digits(row?.expensePeriod||row?.salaryMonth||row?.month||row?.paymentMonth||date(row)).slice(0,7);return validMonth(m)?m:currentMonth();}
function inRange(row,filters){
 const m=month(row);if(filters?.month)return m===filters.month;
 if(filters?.dateBasis==='month')return (!filters.from||m>=filters.from.slice(0,7))&&(!filters.to||m<=filters.to.slice(0,7));
 const v=date(row);return v?(!filters?.from||v>=filters.from)&&(!filters?.to||v<=filters.to):(!filters?.from||m>=filters.from.slice(0,7))&&(!filters?.to||m<=filters.to.slice(0,7));
}
function attendanceKey(row,source){
 if(present(row?.attendanceId))return'attendance|'+text(row.attendanceId);
 if(source==='staffAttendance'&&present(row?.id))return'attendance|'+text(row.id);
 if(row?.source==='staffAttendance'&&row?.sourceKey)return'attendance-source|'+text(row.sourceKey);
 return'';
}
function entries(d,staff,filters={}){
 return entriesForIdentity432(d,filters,identity(d,staff||{},filters.user||{}));
}
function entriesForIdentity432(d,filters,who){
 const out=[],seen=new Set(),vouchers=new Map(),linkedVouchers=new Map(),deductionKeys=new Map(),deductionDays=new Map(),attendanceById653=new Map();
 for(const v of rows(d,'financialVouchers')){if(present(v.id))vouchers.set(text(v.id),v);if(present(v.journalSourceId))linkedVouchers.set(text(v.journalSourceId),v);}
 for(const r of rows(d,'staffAttendance'))if(r&&present(r.id)&&!attendanceById653.has(text(r.id)))attendanceById653.set(text(r.id),r);
 const master653=row=>vouchers.get(text(row.voucherId||row.originalVoucherId||row.parentVoucherId||''))||vouchers.get(text(row.referenceId||row.transactionId||''))||vouchers.get(text(row.id))||linkedVouchers.get(text(row.expenseId||row.id));
 const year653=row=>text(row?.yearId||row?.academicYearId),mark653=(map,key,row)=>{if(!map.has(key))map.set(key,new Set());map.get(key).add(year653(row));},marked653=(map,key,row)=>{const years=map.get(key),year=year653(row);return !!years&&(years.has('')||!year||years.has(year));};
 const excused653=a=>a&&(!active(a)||a.leaveDecision==='approved'||a.excused===true||/إجازة|مهمة رسمية/.test(text(a.status)));
 for(const source of sources.filter(k=>k==='financialVouchers'||/deduction/i.test(k)))for(const r of rows(d,source)){
  if(!active(r)||!owns(r,who)||excused653(attendanceById653.get(text(r.attendanceId))))continue;
  // Count the authoritative posted voucher as the deduction, not its stale mirror.
  if(source==='financialVouchers'?(r.type&&r.type!=='payment'):master653(r))continue;
  const type=kind(r,source);if(!['absence','deduction'].includes(type)||round(amount(r,type))<=0)continue;
  // A valid linked deduction can have a later salary month. Suppress the
  // attendance original across months, but never across explicit year scopes.
  const k=attendanceKey(r,source);if(k)mark653(deductionKeys,k,r);
  if(k&&present(r.staffId)&&date(r))mark653(deductionDays,text(r.staffId)+'|'+date(r),r);
 }
 for(const source of sources)rows(d,source).forEach((row,index)=>{
  if(!row||!owns(row,who))return;  const voucherId=text(row.voucherId||row.originalVoucherId||row.parentVoucherId||''),ref=text(row.referenceId||row.transactionId||'');
  const master=source==='financialVouchers'?row:vouchers.get(voucherId)||vouchers.get(ref)||vouchers.get(text(row.id))||linkedVouchers.get(text(row.expenseId||row.id));
  // The original voucher wins even when cancelled or edited; a stale mirror cannot restore its amount.
  if(source!=='financialVouchers'&&master)return;
  if(filters?.closingYear526&&present(row.yearId||row.academicYearId)&&text(row.yearId||row.academicYearId)!==text(filters.yearId))return;
  if(!active(row)||!inRange(row,filters))return;
  if(source==='financialVouchers'&&row.type&&row.type!=='payment'&&row.receiptKind!=='staffRepayment')return;
  const attKey=attendanceKey(row,source);
  if(source==='staffAttendance'&&(marked653(deductionKeys,attKey,row)||marked653(deductionDays,text(row.staffId)+'|'+date(row),row)))return;
  if(row.attendanceId){const a=attendanceById653.get(text(row.attendanceId));if(excused653(a))return;}
  const k=source==='staffAttendance'
   ? (/^(غائب|absent|absence)$/.test(norm(row?.status))?'absence':'deduction')
   : kind(row,source);if(k==='other')return;
  const value=round(source==='staffAttendance'?attendanceAmount(d,row):amount(row,k));if(value<=0)return;
  const key=attKey||(source==='financialVouchers'?'voucher|'+text(row.id||index):voucherId?'voucher|'+voucherId:ref?'linked|'+ref:source+'|'+text(row.id??index));
  if(seen.has(key))return;seen.add(key);
  const label=source==='staffAttendance'?(norm(row.status)==='غائب'?'خصم غياب يوم ':'خصم تأخير يوم ')+date(row):text(row.description||row.reason||row.note||row.category||row.type||row.title||'عملية راتب');
  out.push({id:key,source,row,kind:k,type:k,amount:value,month:month(row),date:date(row),number:text(row.number||row.voucherNumber||row.id||''),label});
 });
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
function monthsBetween(from,to){
 const a=text(from).slice(0,7),b=text(to).slice(0,7);if(!validMonth(a)||!validMonth(b)||a>b)return[];
 const start=Number(a.slice(0,4))*12+Number(a.slice(5))-1,end=Number(b.slice(0,4))*12+Number(b.slice(5))-1,out=[];
 if(end-start>1199)throw Error('فترة كشف الراتب أطول من المسموح.');
 for(let n=start;n<=end;n++)out.push(String(Math.floor(n/12)).padStart(4,'0')+'-'+String(n%12+1).padStart(2,'0'));return out;
}
// A school may contract only teaching months for each staff member/year.
// Missing policy keeps the historical monthly contract. An explicit empty
// selection means no automatic salary for that year; paid originals stay.
function teachingYear435(d,month,yearId){
 const years=rows(d,'years'),explicit=yearId!=null&&String(yearId)!==''?years.find(y=>text(y.id)===text(yearId)):null;
 if(explicit)return explicit;
 const found=years.filter(y=>validMonth(String(y.start||y.startDate||'').slice(0,7))&&month>=String(y.start||y.startDate).slice(0,7)&&month<=String(y.end||y.endDate||'').slice(0,7));
 return found.length===1?found[0]:null;
}
function teachingPolicy435(d,staff,month,yearId){
 const y=teachingYear435(d,month,yearId);return y?(Array.isArray(staff?.salaryAccrualPolicies435)?staff.salaryAccrualPolicies435:[]).find(p=>text(p.yearId)===text(y.id)):null;
}
// A missing roster is legacy/scoped data, not proof that no one worked.
// An initialized empty roster deliberately selects nobody. This is evaluated
// from the current input on every model call, without a cross-save ACL cache.
function yearStaffEligible465(d,staff,yearId){
 if(!Array.isArray(d?.staffYears)||yearId==null||text(yearId)==='')return true;
 const roster=d.staffYears.filter(row=>text(row.yearId)===text(yearId));
 if(!roster.length&&!d.settings?.academicBoundariesVersion)return true;
 return roster.some(row=>text(row.staffId)===text(staff?.id)&&active(row));
}
function validateTeachingPolicies435(d,staff,previous){
 const policies=staff?.salaryAccrualPolicies435===undefined?[]:staff.salaryAccrualPolicies435;
 if(!Array.isArray(policies)||policies.length>200)throw Error('سياسة أشهر التدريس غير صالحة.');
 const seen=new Set();for(const p of policies){
  const year=rows(d,'years').find(y=>text(y.id)===text(p?.yearId)),months=year?monthsBetween(year.start||year.startDate,year.end||year.endDate):[];
  if(!year||seen.has(text(p.yearId))||!Array.isArray(p.months)||p.months.length>1200||new Set(p.months).size!==p.months.length||p.months.some(m=>!validMonth(m)||!months.includes(m))||Object.keys(p).some(k=>!['yearId','months','updatedAt','updatedBy'].includes(k)))throw Error('اختر أشهر تدريس فريدة داخل السنة المحددة.');
  seen.add(text(p.yearId));
 }
 if(previous){
  const old=Array.isArray(previous.salaryAccrualPolicies435)?previous.salaryAccrualPolicies435:[];
  for(const y of rows(d,'years')){
   const closed=y.closed===true||y.locked===true||y.archived===true||/^(closed|archived|locked|مقفلة)$/.test(text(y.status))||rows(d.settings,'closedYearIds').some(id=>text(id)===text(y.id))||rows(d.v12,'yearClosings').some(c=>text(c.fromYearId)===text(y.id)&&c.status==='posted');
   const signature=list=>{const p=list.find(p=>text(p.yearId)===text(y.id));return p?JSON.stringify([...p.months].sort()):null;};
   if(closed&&signature(old)!==signature(policies))throw Error('أعد فتح السنة المقفلة قبل تغيير أشهر استحقاق الرواتب.');
  }
 }
 return true;
}
function model(d,staff,filters={}){
 if(filters.month&&!validMonth(filters.month))throw Error('اختر شهر استحقاق صحيحاً.');
 if(filters.from&&filters.to&&filters.from>filters.to)throw Error('بداية الفترة يجب ألا تكون بعد نهايتها.');
 const base=round(staff?.salary??staff?.monthlySalary??staff?.baseSalary??staff?.basicSalary),map=new Map(),now=currentMonth();
 validateTeachingPolicies435(d,staff);
 const who432=identity(d,staff||{},filters.user||{}),all=entriesForIdentity432(d,filters,who432),paidMonths465=new Set(all.filter(e=>e.kind==='salary').map(e=>e.month));
 const accrual526=m=>!filters.closingYear526||filters.accrualFrom526<=filters.accrualTo526&&m>=text(filters.accrualFrom526).slice(0,7)&&m<=text(filters.accrualTo526).slice(0,7);
 const ensure=m=>{if(!map.has(m)){const year=teachingYear435(d,m,filters.yearId),teaching=teachingPolicy435(d,staff,m,filters.yearId),selected465=yearStaffEligible465(d,staff,year?.id),eligible=accrual526(m)&&(selected465||paidMonths465.has(m))&&(!teaching||teaching.months.includes(m)),policy=(Array.isArray(staff?.salarySchedules)?staff.salarySchedules:[]).find(x=>x.month===m&&active(x));const basic=eligible?(policy?round(policy.baseSalary):base):0,allowance=eligible&&policy?round(Math.max(0,num(policy.allowance))):0,bonus=eligible&&policy?round(Math.max(0,num(policy.bonus))):0,allowances=round(allowance+bonus),policyDeduction=eligible&&policy?round(Math.max(0,num(policy.deduction))):0;map.set(m,{month:m,teachingMonth435:eligible,basic,allowance,bonus,policyDeduction,due:round(basic+allowances),allowances,paid:0,advances:0,absence:0,deductions:policyDeduction,notes:policy?.note?[text(policy.note)]:[],entries:[]});}return map.get(m);};
 if(filters.month)ensure(filters.month);else monthsBetween(filters.from,filters.to).forEach(ensure);
 for(const e of all){const g=ensure(e.month);if(e.kind==='due'){if(accrual526(e.month))g.due=round(e.amount+g.allowances);}else if(e.kind==='salary')g.paid+=e.amount;else if(e.kind==='advance')g.advances+=e.amount;else if(e.kind==='repayment')g.advances-=e.amount;else if(e.kind==='absence')g.absence+=e.amount;else if(e.kind==='deduction')g.deductions+=e.amount;g.entries.push(e);g.notes.push(e.label);}
 if(!map.size)ensure((filters.from||filters.to||now).slice(0,7));if(!filters.month&&!filters.from&&!filters.to)ensure(now);
 const list=[...map.values()].map(g=>{
  for(const k of ['due','paid','advances','absence','deductions'])g[k]=round(g[k]);
  const totalDeductions=round(g.absence+g.deductions),totalRemoved=round(g.paid+g.advances+totalDeductions),balance=round(g.due-totalRemoved);
  let running=0;const lines=[];
  const policyLine=(key,label,value,kind='due')=>{const addition=value>0?value:0,reduction=value<0?-value:0;running=round(running+value);lines.push({id:key+'|'+g.month,date:g.month+'-01',month:g.month,number:'—',kind,label,addition,reduction,balance:running});};
  policyLine('salary','الراتب الأساسي لشهر '+g.month,g.basic);
  if(g.allowance)policyLine('allowance','العلاوة / البدل',g.allowance);
  if(g.bonus)policyLine('bonus','الزيادة / المكافأة',g.bonus);
  const adjustment=round(g.due-g.basic-g.allowances);if(adjustment)policyLine('due-adjustment','تسوية الاستحقاق المسجل',adjustment);
  if(g.policyDeduction)policyLine('policy-deduction','خصم سياسة راتب الشهر',-g.policyDeduction,'deduction');
  for(const e of g.entries.filter(e=>e.kind!=='due')){const returned=e.kind==='repayment';running=round(running+(returned?e.amount:-e.amount));lines.push({...e,addition:returned?e.amount:0,reduction:returned?0:e.amount,balance:running});}
  return {...g,notes:[...new Set(g.notes)],totalDeductions,totalRemoved,netSalary:round(g.due-totalDeductions),balance,remaining:Math.max(0,balance),overpaid:Math.max(0,-balance),lines};
 }).sort((a,b)=>b.month.localeCompare(a.month));
 const fields=['basic','allowance','bonus','due','paid','advances','absence','deductions','totalDeductions','totalRemoved','netSalary','balance','remaining','overpaid'];
 const total=Object.fromEntries(fields.map(k=>[k,round(list.reduce((n,x)=>n+x[k],0))]));total.remaining=Math.max(0,total.balance);total.overpaid=Math.max(0,-total.balance);total.allowances=round(list.reduce((n,x)=>n+x.allowances,0));
 return {staff,base,current:list.find(x=>x.month===now)||list[0],list,total,entries:all,identity:who432};
}
function statement696(d,staff,filter,opening=0){
 const year=rows(d,'years').find(y=>text(y.id)===text(filter.yearId)),start=year?.start||year?.startDate||filter.from;
 const today=filter.asOf||new Date().toISOString().slice(0,10),end=[filter.to||today,today,year?.end||year?.endDate||today].sort()[0];
 const full=model(d,staff,{yearId:filter.yearId,from:start,to:end<start?start:end});
 const total={due:0,paid:0,advances:0,absence:0,deductions:0},list=[];let carried=opening;
 for(const g of full.list){
  const lines=g.lines.filter(l=>l.date>=start&&l.date<=end);
  for(const l of lines){
   const net=round(l.addition-l.reduction);
   if(filter.from&&l.date<filter.from){carried=round(carried+net);continue;}
   if(l.kind==='due')total.due+=net;
   else if(l.kind==='salary')total.paid-=net;
   else if(l.kind==='advance'||l.kind==='repayment')total.advances-=net;
   else if(l.kind==='absence')total.absence-=net;
   else total.deductions-=net;
  }
  const visible=lines.filter(l=>!filter.from||l.date>=filter.from);
  if(visible.length)list.push({...g,lines:visible});
 }
 total.totalDeductions=round(total.absence+total.deductions);total.totalRemoved=round(total.paid+total.advances+total.totalDeductions);
 total.remaining=total.balance=round(carried+total.due-total.totalRemoved);
 return {...full,list,total,openingBalance:-carried};
}
return {statement696,sources,active,identity,resolveStaff,owns,kind,amount,date,month,currentMonth,monthsBetween,entries,model,num,round,teachingYear435,teachingPolicy435,validateTeachingPolicies435,yearStaffEligible465};
});
