(function(w,d){
'use strict';
const D=()=>w.db||{},U=()=>w.currentUser||{},rows=k=>Array.isArray(D()[k])?D()[k]:[];
const text=v=>String(v==null?'':v),same=(a,b)=>a!=null&&b!=null&&text(a)===text(b),norm=v=>text(v).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
const number=v=>{const n=Number(text(v).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/[٬,\s]/g,'').replace(/٫/g,'.'));return Number.isFinite(n)?n:0;};
const esc=v=>text(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const role=()=>w.SchoolPortalCore?.role?.(U())||w.SchoolWorkspaceCore?.role?.(U())||text(U().role).replace(/[\s_-]/g,'').toLowerCase();
const isTeacher=()=>role()==='teacher';
const inYear=row=>w.SchoolPortalCore?.inYear?w.SchoolPortalCore.inYear(D(),row):!row?.yearId||!D().settings?.academicYearId||same(row.yearId,D().settings.academicYearId);
function payrollDb(){const out={...D()};for(const key of w.SchoolPayrollV57?.sources||financeSources)out[key]=rows(key).filter(inYear);return out;}
function openingRows(){const ids=linkedIds(),selected=D().settings?.academicYearId;return rows('openingBalances').filter(x=>active(x)&&inYear(x)&&same(x.yearId,selected)&&(ids.has(text(x.staffId))||x.partyType==='staff'&&ids.has(text(x.partyId))));}
function addOpening(model){const openings=openingRows(),carry=openings.reduce((sum,x)=>sum+(x.side==='credit'?1:-1)*Math.abs(number(x.amount)),0);return {...model,openings,carry};}
const active=x=>!!x&&x.active!==false&&!x.deletedAt&&!x.cancelled&&!x.cancelledAt&&!/cancelled|ملغ/.test(text(x.status));
const currency=()=>D().settings?.currencyName||D().settings?.currency||D().settings?.baseCurrency||'ر.ي';
const money=v=>number(v).toLocaleString('en-US',{maximumFractionDigits:2})+' '+currency();
const monthOf=x=>text(x?.expensePeriod||x?.salaryMonth||x?.month||x?.paymentMonth||x?.date||x?.paidAt||x?.paymentDate||x?.createdAt||new Date().toISOString()).slice(0,7)||new Date().toISOString().slice(0,7);
const name=x=>x?.fullName||x?.name||x?.title||x?.username||'المعلم';
function staff(){
 const u=U(),direct=[u.staffId,u.teacherId,u.employeeId].filter(v=>v!=null&&v!=='').map(text),people=[...rows('staff'),...rows('teachers'),...rows('employees')],uName=norm(u.fullName||u.name),uCode=norm(u.employeeNo||u.staffNo);
 return people.find(x=>direct.includes(text(x.id))||same(x.userId,u.id)||same(x.accountUserId,u.id)||(uCode&&[x.employeeNo,x.staffNo,x.teacherNo].some(v=>norm(v)===uCode))||(uName&&norm(x.fullName||x.name||x.employeeName)===uName))||{};
}
function teacherId(){
 const u=U(),s=staff();
 return u.staffId||u.teacherId||s.id||'';
}
function linkedIdentity(){return w.SchoolPayrollV57?.identity?.(D(),staff(),U())||{ids:new Set([teacherId()].filter(Boolean).map(text))};}
function linkedIds(){return linkedIdentity().ids;}
function owned(row,identity=linkedIdentity()){
 if(!row)return false;
 if(w.SchoolPayrollV57?.owns?.(row,identity))return true;
 const u=U();return ['userId','createdBy','createdByUserId','performedBy','markedBy','submittedBy'].some(k=>u.id!=null&&same(row[k],u.id));
}
function words(row){
 return [row?.category,row?.type,row?.kind,row?.expenseKind,row?.deductionType,row?.description,row?.reason,row?.title,row?.status,row?.paymentType].map(text).join(' ').toLowerCase();
}
function kindOf(row,source){
 const t=words(row);
 if(/advance|سلف/.test(t))return 'advance';
 if(/absence|absent|late|غياب|غائب|متأخر/.test(t)&&/deduct|خصم|absence|absent|late|غياب|غائب|متأخر/.test(t))return 'absence';
 if(/deduct|خصم|جزاء|penalty/.test(t)||number(row?.deductionAmount||row?.deduction||row?.discountAmount)>0)return 'deduction';
 if(source==='payrolls'){
   if(row?.paid===true||row?.paidAt||row?.paymentDate||row?.paidAmount!=null||/paid|مدفوع|مصروف/.test(t))return 'salary';
   return 'due';
 }
 if(source!=='financialVouchers'||/salary|راتب|أجر|payroll|مستحق/.test(t)||row?.salaryId||row?.payrollId||row?.salaryMonth)return 'salary';
 return 'financial';
}
function amountOf(row,kind){
 if(kind==='due')return number(row?.dueAmount??row?.netSalary??row?.salaryAmount??row?.grossSalary??row?.baseSalary??row?.amount);
 if(kind==='deduction'||kind==='absence')return number(row?.deductionAmount??row?.deduction??row?.amount??row?.value);
 return number(row?.paidAmount??row?.receivedAmount??row?.netAmount??row?.amount??row?.baseAmount??row?.value);
}
const financeSources=['financialVouchers','salaryTransactions','salaryPayments','staffPayments','employeePayments','teacherPayments','payrolls','salaryDeductions','staffDeductions','payrollDeductions','employeeDeductions'];
function financeEntries(){
 if(w.SchoolPayrollV57?.entries)return w.SchoolPayrollV57.entries(payrollDb(),staff(),{user:U()});
 const output=[],seen=new Set(),ids=linkedIds();
 for(const source of financeSources)rows(source).forEach((row,index)=>{
  if(!active(row)||!inYear(row)||!['staffId','teacherId','employeeId','userStaffId','payeeStaffId','beneficiaryStaffId'].some(k=>ids.has(text(row[k]))))return;
  const kind=kindOf(row,source),amount=amountOf(row,kind);if(amount<=0)return;
  const month=monthOf(row),shared=text(row.voucherId||(source==='financialVouchers'?row.id:row.referenceId||row.transactionId||row.id)||''),key=shared?'shared|'+shared+'|'+kind+'|'+amount+'|'+month:source+'|'+index+'|'+kind+'|'+amount+'|'+month;
  if(seen.has(key))return;seen.add(key);
  output.push({source,row,kind,amount,month,date:text(row.date||row.paidAt||row.paymentDate||row.createdAt||row.updatedAt).slice(0,10),label:text(row.description||row.category||row.type||row.title||'عملية مالية')});
 });
 return output;
}
function salaryModel(){
 const s=staff(),selected=w.SchoolPortalCore?.year?.(D())||rows('years').find(x=>same(x.id,D().settings?.academicYearId)),onDate=w.SchoolPortalCore?.today?.(D())||new Date().toISOString().slice(0,10);
 if(w.SchoolPortalCore?.yearClosed?.(D())||selected?.start&&onDate<selected.start||selected?.end&&onDate>selected.end)return addOpening({staff:s,base:0,current:{},list:[]});
 if(w.SchoolPayrollV57?.model)return addOpening(w.SchoolPayrollV57.model(payrollDb(),s,{user:U()}));
 const base=number(s.salary??s.monthlySalary??s.baseSalary??s.basicSalary),groups=new Map();
 const ensure=month=>{
  const key=month||new Date().toISOString().slice(0,7);
  if(!groups.has(key))groups.set(key,{month:key,due:base,paid:0,advances:0,absence:0,deductions:0,notes:[]});
  return groups.get(key);
 };
 for(const entry of financeEntries()){
  const g=ensure(entry.month);
  if(entry.kind==='due'){g.due=Math.max(g.due,entry.amount);continue;}
  if(entry.kind==='salary')g.paid+=entry.amount;
  else if(entry.kind==='advance')g.advances+=entry.amount;
  else if(entry.kind==='absence')g.absence+=entry.amount;
  else if(entry.kind==='deduction')g.deductions+=entry.amount;
  if(entry.kind!=='financial')g.notes.push(entry.label);
 }
 const currentMonth=new Date().toISOString().slice(0,7),current=ensure(currentMonth);
 const list=[...groups.values()].map(x=>Object.assign(x,{remaining:Math.max(0,x.due-x.paid-x.advances-x.absence-x.deductions)})).sort((a,b)=>b.month.localeCompare(a.month));
 return addOpening({staff:s,base,current:list.find(x=>x.month===currentMonth)||current,list});
}
function summary(){
 const model=salaryModel(),cur=model.current||{};
 return {name:name(model.staff)||name(U()),month:cur.month,basic:cur.basic??model.base??0,allowance:cur.allowance||0,bonus:cur.bonus||0,due:cur.due||0,paid:cur.paid||0,advances:cur.advances||0,absence:cur.absence||0,deductions:cur.deductions||0,totalDeductions:cur.totalDeductions??((cur.absence||0)+(cur.deductions||0)),totalRemoved:cur.totalRemoved??((cur.paid||0)+(cur.advances||0)+(cur.absence||0)+(cur.deductions||0)),opening:model.carry||0,remaining:(cur.balance??cur.remaining??0)+(model.carry||0),currency:currency()};
}
function greetingMarkup(){
 const s=summary();
 return '<small>بوابة المعلم</small><h1>مرحباً بك يا معلم</h1><p class="pt-teacher-name">'+esc(s.name)+'</p><p class="pt-teacher-balance"><span>المتبقي من راتب '+esc(s.month)+'</span><b>'+money(s.remaining)+'</b></p><p class="pt-teacher-hint">تظهر لك عمليات حسابك وتكليفاتك فقط.</p>';
}
function payrollStatementRows(model){
 const out=[];let running=0;
 (model.openings||[]).forEach(x=>{const value=(x.side==='credit'?1:-1)*Math.abs(number(x.amount));running=Math.round((running+value)*100)/100;out.push({id:x.id,date:x.date||'',month:'—',number:x.number||'—',kind:'opening',label:'رصيد مرحّل من '+(rows('years').find(y=>same(y.id,x.sourceYearId))?.name||x.sourceYearId||'السنة السابقة'),addition:Math.max(0,value),reduction:Math.max(0,-value),balance:running});});
 (model.list||[]).slice().sort((a,b)=>String(a.month||'').localeCompare(String(b.month||''))).forEach(group=>{
  const month=group.month||'';
  const lines=(Array.isArray(group.lines)&&group.lines.length)?group.lines:[{id:'salary|'+month,date:month?month+'-01':'',month,number:'—',kind:'due',label:'إجمالي الراتب المستحق لشهر '+month,addition:group.due||model.base||0,reduction:0,balance:group.due||model.base||0}];
  lines.forEach(line=>{running=Math.round((running+number(line.addition)-number(line.reduction))*100)/100;out.push({...line,balance:running,month:line.month||month});});
 });
 if(!out.length){const month=new Date().toISOString().slice(0,7),base=model.base||0;out.push({id:'salary|'+month,date:month+'-01',month,number:'—',kind:'due',label:'إجمالي الراتب المستحق لشهر '+month,addition:base,reduction:0,balance:base});}
 return out;
}
function salaryMarkup(){
 if(!isTeacher())return '<div class="sp-empty">هذه الشاشة مخصصة لحساب المعلم.</div>';
 const m=salaryModel(),s=summary(),rowsHtml=m.list.map(x=>'<tr><td>'+esc(x.month)+'</td><td>'+money(x.basic??m.base)+'</td><td>'+money(x.allowance||0)+'</td><td>'+money(x.bonus||0)+'</td><td>'+money(x.due)+'</td><td>'+money(x.paid)+'</td><td>'+money(x.advances)+'</td><td>'+money(x.absence)+'</td><td>'+money(x.deductions)+'</td><td>'+money(x.totalRemoved??((x.paid||0)+(x.advances||0)+(x.absence||0)+(x.deductions||0)))+'</td><td><b>'+money(x.remaining??x.balance??0)+'</b></td><td>'+esc([...new Set(x.notes||[])].join('، ')||'—')+'</td></tr>').join('')||'<tr><td colspan="12">لا توجد عمليات راتب لهذا الحساب.</td></tr>';
 const labels={opening:'رصيد مرحّل',salary:'سند صرف / راتب',advance:'سلفة',absence:'خصم غياب أو تأخير',deduction:'خصم',due:'راتب مستحق'};
 const details=payrollStatementRows(m).map(x=>'<tr><td>'+esc(x.date||'—')+'</td><td>'+esc(labels[x.kind]||'عملية راتب')+'</td><td>'+esc(x.number||'—')+'</td><td>'+esc(x.label||'—')+'</td><td>'+money(x.addition??(x.kind==='due'?(x.amount??0):0))+'</td><td>'+money(x.reduction??(x.kind==='due'?0:(x.amount??0)))+'</td><td><b>'+money(x.balance??0)+'</b></td><td>'+esc(x.month||'—')+'</td></tr>').join('')||'<tr><td colspan="8">لا توجد سندات أو خصومات مرتبطة بحسابك بعد.</td></tr>';
 return '<section class="pt-teacher-finance"><section class="sp-card pt-salary-summary"><div class="sp-card-head"><span class="sp-bubble sp-orange">'+(w.SchoolPortal?.icon?.('wallet')||'▦')+'</span><h2>كشف راتبي الشهري</h2></div><p class="pt-finance-owner">'+esc(s.name)+' · شهر '+esc(s.month)+' · نفس كشف حساب الإدارة</p><div class="pt-summary"><div><small>الراتب الأساسي</small><b>'+money(s.basic)+'</b></div><div><small>العلاوة / البدل</small><b>'+money(s.allowance)+'</b></div><div><small>الزيادة / المكافأة</small><b>'+money(s.bonus)+'</b></div><div><small>الراتب المستحق</small><b>'+money(s.due)+'</b></div><div><small>السندات/المستلم</small><b>'+money(s.paid)+'</b></div><div><small>السلف</small><b>'+money(s.advances)+'</b></div><div><small>خصم الغياب</small><b>'+money(s.absence)+'</b></div><div><small>خصومات أخرى</small><b>'+money(s.deductions)+'</b></div><div><small>إجمالي العمليات</small><b>'+money(s.totalRemoved)+'</b></div><div class="pt-due"><small>'+(s.remaining>=0?'المتبقي للمعلم':'المتبقي على المعلم')+'</small><b>'+money(Math.abs(s.remaining))+'</b></div></div></section><section class="sp-card"><div class="sp-card-head"><span class="sp-bubble sp-teal">'+(w.SchoolPortal?.icon?.('clipboard')||'▦')+'</span><h2>تفصيل الراتب لكل شهر</h2></div><div class="sp-table-wrap"><table class="sp-table"><thead><tr><th>الشهر</th><th>الأساسي</th><th>العلاوة / البدل</th><th>الزيادة / المكافأة</th><th>إجمالي المستحق</th><th>السندات</th><th>السلف</th><th>خصم الغياب</th><th>خصومات أخرى</th><th>إجمالي العمليات</th><th>المتبقي</th><th>البيان</th></tr></thead><tbody>'+rowsHtml+'</tbody></table></div></section><section class="sp-card"><div class="sp-card-head"><span class="sp-bubble sp-violet">'+(w.SchoolPortal?.icon?.('list')||'▦')+'</span><h2>كشف الحساب التفصيلي للراتب</h2></div><p class="pt-finance-owner">يبدأ الكشف بالراتب المستحق ثم تُطرح السندات والسلف والغياب والخصومات، ويظهر الرصيد المتبقي بعد كل عملية.</p><div class="sp-table-wrap"><table class="sp-table"><thead><tr><th>التاريخ</th><th>النوع</th><th>الرقم</th><th>البيان</th><th>الراتب/الإضافة</th><th>العملية/الخصم</th><th>الرصيد</th><th>الشهر</th></tr></thead><tbody>'+details+'</tbody></table></div></section></section>';
}
function ownOperations(){
 const identity=linkedIdentity(),all=[],add=(type,row,date,details,amount)=>{
  if(!active(row)||!inYear(row)||!owned(row,identity))return;
  all.push({type,date:text(date||row.updatedAt||row.createdAt||row.date).slice(0,10),details:text(details||row.title||row.description||row.name||'—'),amount:amount==null?'':number(amount)});
 };
 financeEntries().forEach(x=>add(x.kind==='salary'?'استلام راتب':x.kind==='advance'?'سلفة':x.kind==='absence'?'خصم غياب':x.kind==='deduction'?'خصم': 'سند مالي',x.row,x.date,x.label,x.amount));
 rows('homeworks').forEach(x=>add('واجب منشور',x,x.updatedAt||x.createdAt||x.dueDate,x.title||x.description));
 rows('lessonPlans').forEach(x=>add('تحضير درس',x,x.updatedAt||x.createdAt||x.date,x.title||x.lesson||x.subject));
 rows('grades').forEach(x=>add('إدخال درجات',x,x.updatedAt||x.createdAt,x.term||'درجات الطلاب'));
 rows('monthlyAssessments').forEach(x=>add('تقييم شهري',x,x.updatedAt||x.createdAt,x.month||x.term||'تقييم شهري'));
 rows('staffAttendance').forEach(x=>add('سجل حضور الموظف',x,x.date||x.updatedAt||x.createdAt,x.status||'حضور'));
 rows('leaveRequests').forEach(x=>add('طلب إذن',x,x.updatedAt||x.createdAt||x.from,x.reason||x.leaveType||'طلب إذن'));
 rows('dataChangeRequests').forEach(x=>add('طلب تعديل بيانات',x,x.updatedAt||x.createdAt,x.description||x.field||'طلب تعديل'));
 rows('notifications').forEach(x=>add('إشعار مرسل',x,x.createdAt||x.date,x.title||x.message));

 const v12=D().v12||{};
 ['notifications','leaveRequests','dataChangeRequests'].forEach(key=>(Array.isArray(v12[key])?v12[key]:[]).forEach(x=>add(key==='notifications'?'إشعار مرسل':key==='leaveRequests'?'طلب إذن':'طلب تعديل بيانات',x,x.updatedAt||x.createdAt||x.date,x.title||x.reason||x.description||x.field)));
 const unique=new Set();
 return all.filter(x=>{const key=[x.type,x.date,x.details,x.amount].join('|');if(unique.has(key))return false;unique.add(key);return true;}).sort((a,b)=>text(b.date).localeCompare(text(a.date))).slice(0,150);
}
function operationsMarkup(){
 if(!isTeacher())return '<div class="sp-empty">هذه الشاشة مخصصة لحساب المعلم.</div>';
 const items=ownOperations(),who=name(staff())||name(U()),body=items.length?items.map(x=>'<tr><td>'+esc(x.date||'—')+'</td><td>'+esc(x.type)+'</td><td>'+esc(x.details)+'</td><td>'+esc(x.amount===''?'—':money(x.amount))+'</td></tr>').join(''):'<tr><td colspan="4">لا توجد عمليات مرتبطة بهذا الحساب حتى الآن.</td></tr>';
 return '<section class="pt-teacher-finance"><section class="sp-card"><div class="sp-card-head"><span class="sp-bubble sp-violet">'+(w.SchoolPortal?.icon?.('clipboard')||'▦')+'</span><h2>عملياتي المرتبطة بحسابي</h2></div><p class="pt-finance-owner">'+esc(who)+' · تعرض هذه القائمة السجلات المربوطة بمعرّف المعلم أو مستخدمه فقط.</p><div class="sp-table-wrap"><table class="sp-table"><thead><tr><th>التاريخ</th><th>نوع العملية</th><th>التفاصيل</th><th>المبلغ</th></tr></thead><tbody>'+body+'</tbody></table></div></section></section>';
}
w.SchoolTeacherFinance={summary,greetingMarkup,salaryMarkup,operationsMarkup,ownOperations};
function refreshTeacherHome(){
 const root=d.getElementById('schoolPortal');
 if(isTeacher()&&root?.querySelector('#ptUserTabs'))w.SchoolPortalTabs?.home?.();
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',()=>setTimeout(refreshTeacherHome,0),{once:true});else setTimeout(refreshTeacherHome,0);
})(window,document);
