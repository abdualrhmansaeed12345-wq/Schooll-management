(function(w,d){
'use strict';
const D=()=>w.db||{},U=()=>w.currentUser||{},same=(a,b)=>String(a??'')===String(b??'');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>Math.round(Number(v)*100)/100;
const staff=()=>Array.isArray(D().staff)?D().staff.filter(x=>x.active!==false&&!x.deletedAt&&w.SchoolPayrollV57.yearStaffEligible465(D(),x,D().settings?.academicYearId)):[];
const selected=()=>staff().find(x=>same(x.id,d.getElementById('salary292Staff')?.value));
const month=()=>d.getElementById('salary292Month')?.value||'';
function allowed(){return !!w.SchoolWorkspaceCore?.admin?.(U());}
function renderPolicies(){
 const host=d.getElementById('salary292Policies');if(!host)return;
 if(!allowed()){host.textContent='لا تملك صلاحية عرض سياسات الرواتب.';return;}
 const policies=staff().flatMap(person=>(Array.isArray(person.salarySchedules)?person.salarySchedules:[]).filter(row=>row&&!row.deletedAt&&/^\d{4}-(0[1-9]|1[0-2])$/.test(row.month)).map(row=>({person,row}))).sort((a,b)=>b.row.month.localeCompare(a.row.month)||String(a.person.fullName||a.person.name||a.person.id).localeCompare(String(b.person.fullName||b.person.name||b.person.id),'ar'));
 host.innerHTML=policies.length?'<div class="sp-table-wrap"><table class="sp-table"><thead><tr>'+['الموظف / المعلم','الشهر','الأساسي','البدل','المكافأة','الخصم','الملاحظة','الحالة','الإجراء'].map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+policies.map(({person,row})=>'<tr><td>'+esc(person.fullName||person.name||person.id)+'</td><td>'+esc(row.month)+'</td>'+['baseSalary','allowance','bonus','deduction'].map(key=>'<td>'+esc(money(row[key]||0))+'</td>').join('')+'<td>'+esc(row.note||'—')+'</td><td>'+(row.active===false?'موقوفة':'نشطة')+'</td><td><button type="button" data-salary292="edit" data-staff-id="'+esc(person.id)+'" data-month="'+esc(row.month)+'">عرض / تعديل</button></td></tr>').join('')+'</tbody></table></div>':'<p>لا توجد سياسات شهرية مسجلة. اختر الموظف والشهر لحفظ سياسة جديدة.</p>';
}
function edit(staffId,period){
 if(!allowed())throw Error('لا تملك صلاحية تعديل سياسة الرواتب.');
 const person=staff().find(x=>same(x.id,staffId)),policy=(person?.salarySchedules||[]).find(x=>x.month===period&&!x.deletedAt);
 if(!policy)throw Error('سياسة الراتب لم تعد متاحة؛ حدّث القائمة.');
 d.getElementById('salary292Staff').value=String(person.id);d.getElementById('salary292Month').value=period;fill();
 if(policy.active===false)for(const [id,key] of Object.entries({Base:'baseSalary',Allowance:'allowance',Bonus:'bonus',Deduction:'deduction',Note:'note'})){const input=d.getElementById('salary292'+id);input.value=id==='Note'?(policy[key]||''):(Number(policy[key]||0)===0?'':policy[key]);}
 const error=d.getElementById('salary292Error');if(error)error.textContent='';d.getElementById('salary292Base')?.focus();
}
function fill(){
 const person=selected(),old=(person?.salarySchedules||[]).find(x=>x.month===month()&&x.active!==false);
 for(const [id,value] of Object.entries({Base:old?.baseSalary??person?.salary??person?.monthlySalary??0,Allowance:old?.allowance??0,Bonus:old?.bonus??0,Deduction:old?.deduction??0,Note:old?.note??''})){
  const input=d.getElementById('salary292'+id);if(input)input.value=id==='Note'?value:(Number(value)===0?'':value);
 }
 const preview=d.getElementById('salary292Preview');
 if(preview)preview.textContent=person?'مستحق الشهر قبل الصرف: '+(w.SchoolPayrollV57?.model?.(D(),person,{month:month()}).current?.remaining??0):'اختر موظفاً.';
}
function open(){
 if(!allowed())throw Error('سياسة الرواتب متاحة لمدير النظام.');
 d.getElementById('salary292Dialog')?.remove();
 const box=d.createElement('div');box.id='salary292Dialog';box.className='sp-dialog-mask';box.innerHTML='<section class="sp-dialog" role="dialog" aria-modal="true" dir="rtl"><div class="sp-dialog-head"><h2>سياسة راتب شهر محدد</h2><button type="button" data-salary292="close">إغلاق</button></div><form id="salary292Form" class="cfg-grid"><label>الموظف / المعلم<select id="salary292Staff" required><option value="">اختر الموظف</option>'+staff().map(x=>'<option value="'+esc(x.id)+'">'+esc(x.fullName||x.name||x.id)+'</option>').join('')+'</select></label><label>شهر الاستحقاق<input id="salary292Month" type="month" required value="'+new Date().toISOString().slice(0,7)+'"></label><label>الراتب الأساسي<input id="salary292Base" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></label><label>البدل / العلاوة<input id="salary292Allowance" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></label><label>زيادة أو مكافأة<input id="salary292Bonus" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></label><label>خصم آخر<input id="salary292Deduction" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0"></label><label>ملاحظة<input id="salary292Note" inputmode="text" maxlength="250"></label><p id="salary292Preview"></p><p id="salary292Error" role="alert"></p><button type="submit" class="sp-primary">حفظ سياسة الشهر</button></form></section>';
 box.querySelector('section').insertAdjacentHTML('beforeend','<section aria-labelledby="salary292ListTitle"><h3 id="salary292ListTitle">سياسات الرواتب المسجلة</h3><div id="salary292Policies"></div></section>');
 box.querySelector('#salary292ListTitle').closest('section').insertAdjacentHTML('beforebegin',contractMarkup458());
 d.body.appendChild(box);box.querySelector('#salary292Staff').focus();fill();renderPolicies();contractFill458('start');
}
function contractMarkup458(){
 const years=Array.isArray(D().years)?D().years:[],activeYear=D().settings?.academicYearId;
 return '<section class="sw-card" aria-labelledby="salary458Title"><h3 id="salary458Title">عقد التدريس ومدة استحقاق الراتب</h3><p class="sw-muted">للشهر أو الشهرين أو الفصل الأول أو جزء من شهر. لا يغير قيد السنة المقفلة، ولا يسدد الراتب السابق تلقائيًا. تبدأ المعالجة بعد اعتماد الحفظ المحلي.</p><form id="salary458ContractForm" class="cfg-grid">'
 +'<label>المعلم / الموظف<select id="salary458Staff" required><option value="">اختر المعلم</option>'+staff().map(x=>'<option value="'+esc(x.id)+'">'+esc(x.fullName||x.name||x.id)+'</option>').join('')+'</select></label>'
 +'<label>السنة الدراسية<select id="salary458Year" required>'+years.map(y=>'<option value="'+esc(y.id)+'" '+(same(y.id,activeYear)?'selected':'')+'>'+esc(y.name||y.id)+'</option>').join('')+'</select></label>'
 +'<label>نوع مدة العقد<select id="salary458Mode"><option value="dates">مدة محددة بالتاريخ (شهر/شهران/جزء شهر)</option><option value="firstTerm">الفصل الدراسي الأول حسب تواريخه</option></select></label>'
 +'<label>من تاريخ<input id="salary458From" type="date" required></label><label>إلى تاريخ<input id="salary458To" type="date" required></label>'
 +'<label>الراتب الشهري عند العمل شهرًا كاملًا<input id="salary458Monthly" type="number" inputmode="decimal" min="0" max="1000000000000" step="0.01" required></label>'
 +'<label>احتساب الشهر غير الكامل<select id="salary458Rule"><option value="days">بحسب الأيام الفعلية من الشهر</option><option value="half">نصف شهر = 50% (13 إلى 17 يومًا)</option></select></label>'
 +'<p class="sw-muted" style="grid-column:1/-1">تُحفظ أشهر العقد والراتب النسبي في سياسة الرواتب الحالية. البدلات والخصومات المسجلة سابقًا لا تُمس تلقائيًا، وتحتاج مراجعتها منفصلة.</p>'
 +'<div id="salary458Preview" role="status" aria-live="polite" style="grid-column:1/-1"></div><button type="button" data-salary292="contract-preview">معاينة أيام وأشهر العقد</button><button type="submit" class="sp-primary">حفظ عقد التدريس</button></form></section>';
}
function contractFields458(){return {yearId:d.getElementById("salary458Year")?.value,mode:d.getElementById("salary458Mode")?.value,from:d.getElementById("salary458From")?.value,to:d.getElementById("salary458To")?.value,partialRule:d.getElementById("salary458Rule")?.value,monthlyBase:d.getElementById("salary458Monthly")?.value,actorId:U()?.id};}
function contractFill458(kind=""){
 const p=d.getElementById("salary458Staff"),yearId=d.getElementById("salary458Year")?.value,year=(D().years||[]).find(y=>same(y.id,yearId));if(!p||!year)return;
 const person=staff().find(x=>same(x.id,p.value)),from=d.getElementById("salary458From"),to=d.getElementById("salary458To"),mode=d.getElementById("salary458Mode")?.value;
 if(kind==="person"||kind==="start"){const salary=person?.salary??person?.monthlySalary??person?.baseSalary??person?.basicSalary??0;d.getElementById("salary458Monthly").value=salary;}
 if(kind==="year"||kind==="mode"||kind==="start"){
  if(mode==="firstTerm"){try{const t=w.SchoolSalaryContract458.firstTerm(D(),year);from.value=t.from;to.value=t.to;}catch(error){from.value="";to.value="";d.getElementById("salary458Preview").textContent=error.message;return;}}
  else{from.value=String(year.start||"").slice(0,10);to.value=String(year.end||"").slice(0,10);}
 }
 if(kind!=="start")d.getElementById("salary458Preview").textContent="اختر المدة ثم اضغط معاينة؛ لن تتغير رواتب المعلم قبل الحفظ.";
}
function contractPreview458(){
 if(!allowed())throw Error("لا تملك صلاحية تعديل العقود.");
 const person=staff().find(x=>same(x.id,d.getElementById("salary458Staff")?.value));
 const result=w.SchoolSalaryContract458.plan(D(),person,contractFields458(),w.SchoolPayrollV57);
 const box=d.getElementById("salary458Preview");if(box)box.innerHTML='<p>مدة العقد: '+esc(result.from)+' إلى '+esc(result.to)+' · '+result.months.length+' شهر · إجمالي الراتب الأساسي: '+money(result.totalBasic).toLocaleString("en-US")+'</p><div class="sw-table"><table><thead><tr><th>الشهر</th><th>أيام الاستحقاق</th><th>الأساسي المستحق</th></tr></thead><tbody>'+result.rows.map(r=>'<tr><td>'+esc(r.month)+'</td><td>'+r.days+' / '+r.monthDays+'</td><td>'+money(r.basic).toLocaleString("en-US")+'</td></tr>').join("")+'</tbody></table></div>';
 return result;
}
async function contractSave458(e){
 e.preventDefault();const form=e.target,info=d.getElementById("salary458Preview"),db=D(),actor=U();let started=false;
 if(form.dataset.busy==="1")return;
 const person=staff().find(x=>same(x.id,d.getElementById("salary458Staff")?.value));
 try{if(!allowed())throw Error("عقود التدريس متاحة للإدارة فقط.");
  const plan=contractPreview458();if(!person||D()!==db||U()!==actor)throw Error("تغيرت جلسة الإدارة.");
  // Revalidate against the original closed-year and historical payroll rules.
  w.SchoolPayrollV57?.validateTeachingPolicies435?.(db,plan.updatedStaff,person);
  const before={schedules:person.salarySchedules,hasSchedules:Object.hasOwn(person,"salarySchedules"),policies:person.salaryAccrualPolicies435,hasPolicies:Object.hasOwn(person,"salaryAccrualPolicies435")};
  form.dataset.busy="1";const button=form.querySelector("button[type=submit]");if(button)button.disabled=true;
  person.salarySchedules=plan.updatedStaff.salarySchedules;person.salaryAccrualPolicies435=plan.updatedStaff.salaryAccrualPolicies435;
  try{if(typeof w.saveDb!=="function"||w.saveDb("تحديث عقد تدريس "+(person.fullName||person.name||person.id))===false)throw Error("لم يبدأ حفظ سياسة العقد محليًا.");started=true;}
  catch(error){if(!started){if(before.hasSchedules)person.salarySchedules=before.schedules;else delete person.salarySchedules;if(before.hasPolicies)person.salaryAccrualPolicies435=before.policies;else delete person.salaryAccrualPolicies435;}throw error;}
  if(w.__schoolNativeHost){if(typeof w.SchoolOfflineData?.committed!=="function")throw Error("تعذر التحقق من تثبيت الحفظ المحلي؛ راجع الحالة قبل الإعادة.");await w.SchoolOfflineData.committed();}
  if(D()!==db||U()!==actor)throw Error("حُفظ العقد على الجهاز، لكن تغيّرت جلسة المدير؛ تحقق من المدرسة الحالية.");
  if(info)info.textContent="تم حفظ سياسة عقد التدريس محليًا؛ إرسال التغيير عبر المزامنة تلقائيًا عند توفر الاتصال.";
  renderPolicies();w.SchoolAutoSync?.saved?.();w.toast?.("تم حفظ عقد التدريس في قاعدة المدرسة.");
 }catch(error){if(info)info.textContent=(started?"قُبل الحفظ محليًا ولم يتأكد إقراره النهائي؛ لا تكرر العملية قبل الفحص. ":"")+String(error.message||error);}
 finally{form.dataset.busy="0";const button=form.querySelector("button[type=submit]");if(button&&button.isConnected)button.disabled=false;}
}
function save(e){
 e.preventDefault();const error=d.getElementById('salary292Error');try{
  if(!allowed())throw Error('لا تملك صلاحية تعديل سياسة الرواتب.');
  const person=selected(),period=month();if(!person||!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw Error('اختر موظفاً وشهراً صحيحين.');
  const values={};for(const key of ['Base','Allowance','Bonus','Deduction']){const raw=d.getElementById('salary292'+key).value.trim(),n=raw===''?0:Number(raw);if(!Number.isFinite(n)||n<0||n>1e12)throw Error('أدخل مبلغاً صالحاً لكل حقل.');values[key]=money(n);}
  const previous=w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(person.salarySchedules||[]):structuredClone(person.salarySchedules||[]),list=person.salarySchedules=Array.isArray(person.salarySchedules)?person.salarySchedules:[];
  let row=list.find(x=>x.month===period);if(!row){row={month:period};list.push(row);}
  Object.assign(row,{baseSalary:values.Base,allowance:values.Allowance,bonus:values.Bonus,deduction:values.Deduction,note:d.getElementById('salary292Note').value.trim(),active:true,updatedBy:U().id,updatedAt:new Date().toISOString()});
  try{if(typeof w.saveDb!=='function'||w.saveDb('سياسة راتب '+period+' للموظف '+(person.fullName||person.name||person.id))===false)throw Error('تعذر حفظ سياسة الراتب على الجهاز.');}catch(saveError){person.salarySchedules=previous;throw saveError;}
  if(error)error.textContent='';fill();renderPolicies();w.toast?.('حُفظت سياسة الشهر. يمكنك عرضها وتعديلها من القائمة.');
 }catch(x){if(error)error.textContent=x.message||String(x);}
}
d.addEventListener('click',e=>{const target=e.target.closest('[data-salary292]');if(!target)return;e.preventDefault();try{if(target.dataset.salary292==='close')d.getElementById('salary292Dialog')?.remove();else if(target.dataset.salary292==='open')open();else if(target.dataset.salary292==='edit')edit(target.dataset.staffId,target.dataset.month);else if(target.dataset.salary292==='contract-preview')contractPreview458();}catch(x){w.toast?.(x.message);}});
d.addEventListener('change',e=>{if(['salary292Staff','salary292Month'].includes(e.target.id))fill();if(['salary458Staff','salary458Year','salary458Mode'].includes(e.target.id))contractFill458(({salary458Staff:'person',salary458Year:'year',salary458Mode:'mode'})[e.target.id]);});
d.addEventListener('submit',e=>{if(e.target.id==='salary292Form')save(e);else if(e.target.id==='salary458ContractForm')void contractSave458(e);});
w.SchoolSalaryPolicy292={open,fill,edit,renderPolicies,contractPreview458,contractSave458};
})(window,document);
