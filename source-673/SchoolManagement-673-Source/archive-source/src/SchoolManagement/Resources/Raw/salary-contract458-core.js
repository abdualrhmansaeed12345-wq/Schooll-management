/* Contract salary schedule uses the existing salarySchedules and salaryAccrualPolicies435.
   Pure planning only: it never posts vouchers or changes a database. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSalaryContract458=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[];
const str=x=>String(x??'').trim();
const round=x=>Math.round((Number(x)+Number.EPSILON)*100)/100;
const validDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(str(s)))return false;const d=new Date(s+'T00:00:00.000Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===s;};
const yyyyMM=s=>s.slice(0,7);
const daysInMonth=s=>new Date(Date.UTC(Number(s.slice(0,4)),Number(s.slice(5)),0)).getUTCDate();
const fromDay=s=>Date.parse(s+'T00:00:00.000Z')/86400000;
const same=(a,b)=>String(a??'')===String(b??'');
function error(code,message){throw Object.assign(Error(message),{code});}
function year(d,id){const y=rows(d,'years').find(x=>same(x.id,id));if(!y||!validDate(y.start)||!validDate(y.end)||y.start>y.end)error('CONTRACT_YEAR_INVALID','اختر سنة دراسية لها بداية ونهاية صحيحتان.');return y;}
function closed(d,y){
 return y.closed===true||y.locked===true||y.archived===true||['closed','archived','locked','مقفلة','مغلقة','مؤرشفة'].includes(str(y.status).toLowerCase())||
 rows(d.settings,'closedYearIds').some(id=>same(id,y.id))||
 rows(d.v12,'yearClosings').some(c=>c.active!==false&&!c.deletedAt&&c.status==='posted'&&same(c.fromYearId,y.id));
}
function firstTerm(d,y){
 const terms=rows(d,'terms').filter(t=>t.active!==false&&!t.deletedAt&&same(t.yearId??t.academicYearId,y.id)&&
  (Number(t.order)===1||/الفصل\s*الأول|الفصل\s*الاول|first/i.test(str(t.name??t.title??t.term))));
 if(terms.length!==1||!validDate(terms[0].start)||!validDate(terms[0].end))error('CONTRACT_TERM_INVALID','يجب تعريف فصل دراسي أول واحد بتواريخ صحيحة قبل استخدام خيار الفصل الأول.');
 const t=terms[0];
 if(t.start<y.start||t.end>y.end||t.start>t.end)error('CONTRACT_TERM_INVALID','تواريخ الفصل الأول تقع خارج السنة الدراسية.');
 return {from:t.start,to:t.end,label:str(t.name||'الفصل الأول')};
}
function monthsBetween(from,to){
 const a=Number(from.slice(0,4))*12+Number(from.slice(5,7))-1,b=Number(to.slice(0,4))*12+Number(to.slice(5,7))-1;
 if(!Number.isFinite(a)||!Number.isFinite(b)||b<a||b-a>24)error('CONTRACT_RANGE_INVALID','مدة العقد غير صالحة أو أطول من المسموح.');
 const out=[];for(let n=a;n<=b;n++)out.push(String(Math.floor(n/12)).padStart(4,'0')+'-'+String(n%12+1).padStart(2,'0'));
 return out;
}
function plan(d,person,input={},payroll=null){
 if(!person?.id||person.active===false||person.deletedAt)error('CONTRACT_STAFF_INVALID','اختر معلمًا أو موظفًا فعالًا.');
 const y=year(d,input.yearId??d.settings?.academicYearId);
 if(closed(d,y))error('CONTRACT_YEAR_CLOSED','السنة الدراسية مقفلة؛ لا يجوز تعديل عقدها أو رواتبها بأثر رجعي.');
 const mode=str(input.mode||'dates'),rule=str(input.partialRule||'days'),base=Number(input.monthlyBase);
 if(!['dates','firstTerm'].includes(mode)||!['days','half'].includes(rule))error('CONTRACT_MODE_INVALID','اختر نوع العقد وطريقة احتساب الشهر الجزئي.');
 if(!Number.isFinite(base)||base<0||base>1e12)error('CONTRACT_SALARY_INVALID','حدد الراتب الأساسي الشهري بمبلغ صالح.');
 const term=mode==='firstTerm'?firstTerm(d,y):null,from=term?.from??str(input.from),to=term?.to??str(input.to);
 if(!validDate(from)||!validDate(to)||from>to||from<y.start||to>y.end)error('CONTRACT_DATES_INVALID','حدد تاريخ بداية ونهاية داخل سنة واحدة دون تجاوز السنة.');
 const months=monthsBetween(from,to),current=Array.isArray(person.salarySchedules)?person.salarySchedules:[],
 policies=Array.isArray(person.salaryAccrualPolicies435)?person.salaryAccrualPolicies435:[];
 if(policies.filter(p=>same(p.yearId,y.id)).length>1)error('CONTRACT_DUPLICATE_POLICY','يوجد أكثر من سياسة رواتب للسنة؛ صحح التكرار قبل تعديل العقد.');
 const values=[],desired=new Map(),now=new Date().toISOString();
 for(const month of months){
  const first=month+'-01',last=month+'-'+String(daysInMonth(month)).padStart(2,'0');
  const begin=from>first?from:first,finish=to<last?to:last,covered=fromDay(finish)-fromDay(begin)+1,days=daysInMonth(month);
  if(covered<1||covered>days)error('CONTRACT_DAYS_INVALID','تعذر حساب عدد أيام العمل للشهر.');
  if(rule==='half'&&covered!==days&&(covered<13||covered>17))error('CONTRACT_HALF_MONTH_INVALID','اختيار نصف شهر 50% يتطلب مدة بين 13 و17 يومًا؛ أو اختر الاحتساب بالأيام الفعلية.');
  const fraction=covered===days?1:rule==='half'?.5:covered/days,basic=round(base*fraction);
  const old=current.filter(s=>s.month===month&&!s.deletedAt);if(old.length>1)error('CONTRACT_DUPLICATE_SCHEDULE','يوجد تعريف راتب شهري مكرر؛ صححه قبل إنشاء العقد.');
  values.push({month,from:begin,to:finish,days:covered,monthDays:days,fraction,basic});
  desired.set(month,basic);
 }
 // Every existing original payroll entry remains untouched. A paid month may not
 // be retroactively re-priced or excluded by a new contract: reconcile separately.
 if(payroll?.model){
  const historic=payroll.model(d,person,{from:yyyyMM(y.start),to:yyyyMM(y.end),yearId:y.id});
  for(const line of historic.list){
   const changed=Math.abs(Number(line.basic||0)-Number(desired.get(line.month)||0))>0.001;
   if(changed&&(Number(line.paid||0)>0||Number(line.advances||0)>0||line.entries?.some(e=>e.kind==='due')))
    error('CONTRACT_MONTH_SETTLED','يوجد راتب أو سلفة أو استحقاق مسجل لشهر '+line.month+'؛ لا يجوز إعادة احتسابه تلقائيًا. راجع تسوية الموظف.');
  }
 }
 const updated=JSON.parse(JSON.stringify(person)),actorId=str(input.actorId),note='عقد '+from+' إلى '+to+(rule==='half'?' · نصف شهر 50%':' · حسب أيام العمل');
 const priorPolicies=Array.isArray(updated.salaryAccrualPolicies435)?updated.salaryAccrualPolicies435:[];
 updated.salaryAccrualPolicies435=priorPolicies.filter(p=>!same(p.yearId,y.id));
 updated.salaryAccrualPolicies435.push({yearId:y.id,months:months.slice(),updatedBy:actorId,updatedAt:now});
 updated.salarySchedules=Array.isArray(updated.salarySchedules)?updated.salarySchedules:[];
 for(const value of values){
  const prior=updated.salarySchedules.find(s=>s.month===value.month&&!s.deletedAt),entry=prior||{month:value.month};
  if(!prior)updated.salarySchedules.push(entry);
  entry.baseSalary=value.basic;entry.note=(note+(prior?.note?' · '+str(prior.note):'')).slice(0,250);
  entry.active=true;entry.updatedAt=now;entry.updatedBy=actorId;
 }
 return {yearId:y.id,from,to,mode,rule,monthlyBase:round(base),months,rows:values,updatedStaff:updated,totalBasic:round(values.reduce((n,v)=>n+v.basic,0)),changed:true};
}
return {plan,year,closed,firstTerm,monthsBetween,validDate};
});
