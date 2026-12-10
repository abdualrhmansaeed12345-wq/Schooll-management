/* Scoped editor is embedded in the existing grades settings, not a duplicate route. */
(function(w,d){
'use strict';
const P=w.SchoolGradePolicyCore,E=w.SchoolGradeComponentSettings323,esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),clone=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>String(a??'')===String(b??'');
const options=(rows,label)=>'<option value="">'+label+'</option>'+rows.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name||x.title||x.id)+'</option>').join('');
function html(){return '<details class="settings-fold" id="cfgScopedPolicies326"><summary><strong>سياسة مستقلة للفصل الدراسي أو الصف والمادة</strong><small>مصدر الحضور لكل فصل دراسي أو شهر</small></summary><div class="settings-fold-body" data-scope-editor326></div></details>';}
function users416(db,responsibilities={}){
 const selected=new Set(Object.values(responsibilities||{}).filter(x=>x!=null&&x!=='').map(String));
 const family=new Set(['parent','guardian','student','وليامر','وليالامر','طالب','طالبة','طالبه']);
 return (db.users||[]).filter(u=>{if(!u)return false;const role=String(u.role||'').replace(/[أإآ]/g,'ا').replace(/[\s_-]/g,'').toLowerCase();return selected.has(String(u.id))||P.active(u)&&!family.has(role);});
}
function bind(host,db,yearId){
 if(!host||host.dataset.bound)return;host.dataset.bound='1';
 const populate=()=>{if(!host.open||host.dataset.ready)return;if(w.db!==db||!same(db.settings?.academicYearId,yearId)){host.querySelector('[data-scope-editor326]').textContent='تغيرت المدرسة أو السنة؛ أعد فتح إعدادات الدرجات.';return;}host.dataset.ready='1';try{build416(host,db,yearId);}catch(error){delete host.dataset.ready;throw error;}};
 host.addEventListener('toggle',populate);populate();
}
function build416(host,db,yearId){
 const year=P.year(db,yearId),body=host.querySelector('[data-scope-editor326]');let loaded=null,base=null,dirty=false,saving=false;
 const scoped=table=>(db[table]||[]).filter(x=>P.active(x)&&(!x.yearId&&!x.academicYearId||same(x.yearId||x.academicYearId,yearId)));
 const select=(key,label,items)=>'<label>'+label+'<select data-gsp-scope="'+key+'">'+items+'</select></label>';
 body.innerHTML='<p>السنة: <strong>'+esc(year?.name||year?.label||yearId)+'</strong>. لتغيير مصدر الحضور في الفصل الثاني، اختر الفصل الثاني ثم حمّل سياسته وحدد مصدر الدرجة واحفظ تخصيصه. تبقى سياسة الفصل الأول ودرجاته محفوظة. يلزم اختيار فترة لم تُسجل لها درجات بعد؛ لا يسمح هذا الإعداد بإعادة حساب الدرجات التاريخية. تخصيص الشعبة يتقدم على الصف ثم المرحلة، مع أولوية المادة والفصل الدراسي داخل النطاق نفسه.</p><div class="cfg-grid">'+
 select('term','الفصل الدراسي','<option value="">الفصلان</option><option>الفصل الأول</option><option>الفصل الثاني</option>')+
 select('studyTypeId','المرحلة',options(scoped('academicStages292'),'كل المراحل'))+
 select('gradeLevelId','الصف',options(scoped('gradeLevels292'),'كل الصفوف'))+
 select('classId','الفصل / الشعبة',options(w.SchoolAcademicYearScope326.classes(db,yearId),'كل الفصول'))+
 select('subjectId','المادة',options((db.subjects||[]).filter(P.active),'كل المواد'))+

 '</div><details class="settings-fold" data-gsp-month-panel503><summary><strong>مصدر الحضور لشهر محدد</strong><small>يحفظ مصدر الحضور فقط دون تغيير حدود الدرجات</small></summary><div class="settings-fold-body"><p>حدد الفصل الدراسي والنطاق أعلاه، ثم اختر الشهر. لا تتغير درجات الأشهر السابقة أو المقفلة.</p><div class="cfg-grid"><label>الشهر<select data-gsp-month503></select></label><label>مصدر درجة الحضور<select data-gsp-month-source503><option value="attendance">تلقائي من الحضور المرحّل</option><option value="manual">إدخال يدوي</option></select></label></div><button type="button" data-gsp-month-save503>حفظ مصدر الحضور لهذا الشهر</button><p role="status" data-gsp-month-status503></p></div></details><div class="sw-toolbar"><button type="button" data-gsp-load>تحميل سياسة النطاق</button><select data-gsp-saved aria-label="السياسات المحفوظة"></select><button type="button" data-gsp-edit>تحرير التخصيص المحفوظ</button></div><p role="status" data-gsp-status></p><div data-gsp-form></div>';
 const q=s=>body.querySelector(s),scope=()=>Object.fromEntries([...body.querySelectorAll('[data-gsp-scope]')].filter(x=>x.value).map(x=>[x.dataset.gspScope,x.value]));
 const list=()=>{q('[data-gsp-saved]').innerHTML='<option value="">التخصيصات المحفوظة</option>'+P.scopedPolicies326(db,yearId).map(x=>'<option value="'+esc(x.id)+'">'+esc(Object.entries(x.scope).map(([k,v])=>k==='term'?v:((db[k==='classId'?'classes':k==='gradeLevelId'?'gradeLevels292':k==='studyTypeId'?'academicStages292':'subjects']||[]).find(r=>same(r.id,v))?.name||v)).join(' / '))+'</option>').join('');};
 const input=(key,label,value,type='text')=>'<label>'+label+'<input data-money="false" data-value-kind="score" data-gsp="'+key+'" type="'+type+'" value="'+esc(value)+'" '+(type==='number'?'min="0" max="2000" step="0.5"':'maxlength="120"')+'></label>';
 const choice=(key,label,value,items)=>'<label>'+label+'<select data-gsp="'+key+'">'+items.map(([k,t])=>'<option value="'+k+'" '+(same(value,k)?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
 function draw(){
  const users=[['','غير مخصص'],...users416(db,base.responsibilities).map(x=>[String(x.id),(x.fullName||x.name||x.username||String(x.id))+(P.active(x)?'':' (غير فعال — راجع الاختيار)')])];
  q('[data-gsp-form]').innerHTML='<div class="cfg-grid">'+input('monthlyPeriods','عدد الأشهر',base.monthlyPeriods,'number')+input('monthlyMaximum','مجموع الشهر',base.monthlyMaximum||100,'number')+
  choice('customMaximum','السماح بمجموع مختلف عن 100',base.allowCustomMonthlyMaximum?'yes':'no',[['no','لا'],['yes','نعم']])+
  choice('guardianVisibility','عرض ولي الأمر',base.guardianVisibility,[['monthly','الشهري والفصلي'],['term','الفصلي فقط'],['hidden','إخفاء النتائج']])+'</div><div data-gsp-components>'+base.monthlyComponents.map(E.row).join('')+'</div><button type="button" data-gsp-add>إضافة مكون</button><h4>امتحان الفصل</h4><div class="cfg-grid">'+
  input('assessmentLabel','اسم المحصلة',base.termAssessment.label)+input('assessmentMax','درجة المحصلة',base.termAssessment.max,'number')+
  choice('assessmentSource','مصدر المحصلة',base.termAssessment.source,[['approved-monthly-average','تلقائي من الأشهر المعتمدة'],['manual','إدخال يدوي']])+
  choice('assessmentOverride','السماح بالمحصلة اليدوية',base.termAssessment.allowTeacherOverride?'yes':'no',[['no','لا'],['yes','نعم']])+
  input('examLabel','اسم الاختبار',base.finalExam.label)+input('examMax','درجة الاختبار',base.finalExam.max,'number')+
  choice('entryUserId','مسؤول الإدخال',base.responsibilities?.entryUserId,users)+choice('reviewUserId','مسؤول التدقيق',base.responsibilities?.reviewUserId,users)+choice('approvalUserId','مسؤول الاعتماد',base.responsibilities?.approvalUserId,users)+'</div><button type="button" class="sw-primary" data-gsp-save>حفظ سياسة هذا النطاق محلياً</button>';
 }
 function refreshMonthly503(keepMonth=true){
  const old=keepMonth?q('[data-gsp-month503]').value:'',selected=scope(),months=selected.term?P.termMonths406(db,yearId,selected.term):null;
  q('[data-gsp-month503]').innerHTML='<option value="">اختر الشهر</option>'+(months||[]).map(month=>'<option value="'+esc(month)+'">'+esc(month)+'</option>').join('');
  q('[data-gsp-month503]').value=months?.includes(old)?old:'';readMonthly503();
 }
 function readMonthly503(){
  const month=q('[data-gsp-month503]').value,status=q('[data-gsp-month-status503]'),source=q('[data-gsp-month-source503]');
  q('[data-gsp-month-save503]').disabled=!month;source.disabled=!month;
  if(!month){status.textContent=scope().term?'اختر شهراً من تواريخ الفصل الدراسي. إذا لم تظهر الأشهر، اضبط تواريخ الفصل من إعداداته.':'اختر الفصل الدراسي أولاً لإظهار أشهره.';return;}
  try{const selected=P.validateMonthlyAttendanceScope503(db,yearId,{...scope(),month}),value=P.monthlyAttendanceSource503(db,yearId,selected);source.value=['manual','attendance'].includes(value)?value:'';status.textContent='المصدر المطبق للشهر '+month+' في النطاق المختار. يُحفظ هذا التخصيص مستقلاً عن سياسة الفصل.';}
  catch(error){source.disabled=true;q('[data-gsp-month-save503]').disabled=true;status.textContent=error.message;}
 }
 async function saveMonthly503(){
  if(saving)return;
  if(!w.SchoolWorkspaceCore.admin(w.currentUser)||w.db!==db||!same(db.settings?.academicYearId,yearId))throw Error('تغيرت الجلسة أو السنة أو الصلاحية؛ افتح الإعدادات مجدداً.');
  const selected=P.validateMonthlyAttendanceScope503(db,yearId,{...scope(),month:q('[data-gsp-month503]').value}),source=q('[data-gsp-month-source503]').value,before=clone(year.gradePolicy||{}),original=w.currentUser,button=q('[data-gsp-month-save503]');let event,installed,committed=false;
  saving=true;button.disabled=true;
  try{
   installed=P.installMonthlyAttendance503(db,yearId,selected,source,original);
   const id='GMA-AUDIT-'+w.crypto.randomUUID();event={id,operationId:id,recordId:String(yearId),table:'years',kind:'settings',action:'update',section:'monthly-attendance-source503',userId:original.id,yearId,at:new Date().toISOString(),revision:installed.revision,before:{gradePolicy:before},after:{gradePolicy:clone(year.gradePolicy)}};
   db.v12=db.v12||{};db.v12.operationLedger=db.v12.operationLedger||[];db.v12.operationLedger.push(event);
   if(typeof w.saveDb!=='function'||w.saveDb('حفظ مصدر الحضور للشهر '+selected.month)===false)throw Error('تعذر حفظ مصدر الحضور الشهري محلياً.');
   if(w.SchoolOfflineData?.committed)await w.SchoolOfflineData.committed();committed=true;
   if(w.db!==db||w.currentUser!==original)throw Error('تغيرت الجلسة أثناء الحفظ. راجع السياسة في المدرسة الأصلية.');
   q('[data-gsp-month-status503]').textContent='حُفظ مصدر الحضور للشهر '+selected.month+' على الجهاز؛ المزامنة عند توفر الاتصال.';
  }catch(error){
   if(!committed&&installed&&year.gradePolicy){const entries=year.gradePolicy.monthlyAttendanceSources503||[],index=entries.indexOf(installed);if(index>=0){const prior=(before.monthlyAttendanceSources503||[]).find(x=>P.monthlyAttendanceKey503(x.scope)===P.monthlyAttendanceKey503(installed.scope));if(prior)entries.splice(index,1,prior);else entries.splice(index,1);if(!entries.length&&!before.monthlyAttendanceSources503)delete year.gradePolicy.monthlyAttendanceSources503;if(event)db.v12.operationLedger=db.v12.operationLedger.filter(x=>x!==event);}}
   throw error;
  }finally{saving=false;button.disabled=!q('[data-gsp-month503]').value;}
 }
 function load(){
  if(dirty&&!w.confirm('توجد تغييرات غير محفوظة في التخصيص. هل تريد تركها وتحميل نطاق آخر؟'))return;
  loaded=P.validateScope326(db,yearId,scope());const saved=P.scopedPolicies326(db,yearId).find(x=>P.scopeKey326(x.scope)===P.scopeKey326(loaded));
  base=clone(saved?.policy||P.policy(db,yearId,loaded));if(Number(base.version)<3)base=P.defaults();
  draw();dirty=false;q('[data-gsp-status]').textContent=saved?'تم تحميل التخصيص المحفوظ.':'التخصيص جديد؛ يبدأ بالسياسة المطبقة على النطاق المختار ولا يغيّر السياسة العامة.';
 }
 async function save(){
  if(saving)return;
  if(!w.SchoolWorkspaceCore.admin(w.currentUser)||w.db!==db||!same(db.settings?.academicYearId,yearId))throw Error('تغيرت الجلسة أو السنة أو الصلاحية؛ افتح الإعدادات مجدداً.');
  if(!loaded||P.scopeKey326(loaded)!==P.scopeKey326(scope()))throw Error('اضغط تحميل سياسة النطاق بعد تغيير اختياراته.');
  const value=k=>q('[data-gsp="'+k+'"]').value,n=k=>P.num(value(k));
  const components=[...body.querySelectorAll('[data-component-row323]')].map((el,i)=>{
   const v=k=>el.querySelector('[data-component323="'+k+'"]'),prior=base.monthlyComponents.find(x=>x.key===el.dataset.componentRow323);
   return {key:el.dataset.componentRow323,label:v('label').value.trim(),max:P.num(v('max').value),order:P.num(v('order').value),required:v('required').checked,includeInTotal:v('includeInTotal').checked,active:v('active').checked,
    visibleToStudent:prior?.visibleToStudent!==false,visibleToGuardian:prior?.visibleToGuardian!==false,
    ...(el.dataset.legacyKey323?{legacyKey:el.dataset.legacyKey323}:{}),...(v('source326').value!=='inherit'?{source326:v('source326').value}:{})};
  });
  const responsibilities=Object.fromEntries(['entryUserId','reviewUserId','approvalUserId'].map(k=>[k,value(k)]));
  for(const id of Object.values(responsibilities))if(id&&!(db.users||[]).some(x=>same(x.id,id)&&P.active(x)))throw Error('مسؤول التقييم غير موجود أو غير فعال.');
  const next={...base,version:4,strictWorkflow:true,guardianVisibility:value('guardianVisibility'),monthlyPeriods:n('monthlyPeriods'),monthlyMaximum:n('monthlyMaximum'),allowCustomMonthlyMaximum:value('customMaximum')==='yes',monthlyComponents:components,responsibilities,
   termAssessment:{...base.termAssessment,label:value('assessmentLabel').trim(),max:n('assessmentMax'),source:value('assessmentSource'),allowTeacherOverride:value('assessmentOverride')==='yes'},
   finalExam:{...base.finalExam,label:value('examLabel').trim(),max:n('examMax')},termTotal:n('assessmentMax')+n('examMax')};
  if(!next.termAssessment.label||!next.finalExam.label)throw Error('حدد اسمي المحصلة والاختبار.');
  P.validate(next);
  const before=clone(year.gradePolicy||{}),original=w.currentUser,button=q('[data-gsp-save]');let event,installed,committed=false;
  saving=true;button.disabled=true;
  try{
   installed=P.installScope326(db,yearId,loaded,next,original);
   const id='GSP-AUDIT-'+w.crypto.randomUUID();event={id,operationId:id,recordId:String(yearId),table:'years',kind:'settings',action:'update',section:'scoped-grade-policy',userId:original.id,yearId,at:new Date().toISOString(),revision:installed.revision,before:{gradePolicy:before},after:{gradePolicy:clone(year.gradePolicy)}};
   db.v12=db.v12||{};db.v12.operationLedger=db.v12.operationLedger||[];db.v12.operationLedger.push(event);
   if(typeof w.saveDb!=='function'||w.saveDb('حفظ سياسة تقييم النطاق')===false)throw Error('تعذر حفظ سياسة التقييم محلياً.');
   if(w.SchoolOfflineData?.committed)await w.SchoolOfflineData.committed();
   committed=true;
   if(w.db!==db||w.currentUser!==original)throw Error('تغيرت الجلسة أثناء الحفظ. راجع السياسة في المدرسة الأصلية.');
   base=clone(installed.policy);dirty=false;list();q('[data-gsp-status]').textContent='حُفظت سياسة النطاق على الجهاز. المزامنة تُنفذ عند توفر الاتصال.';
  }catch(error){
   // Never roll back another operation that arrived while awaiting the disk.
   if(!committed&&installed&&year.gradePolicy){
    const entries=year.gradePolicy.scopedAssessmentPolicies326||[],index=entries.indexOf(installed);
    if(index>=0){
     const prior=(before.scopedAssessmentPolicies326||[]).find(x=>P.scopeKey326(x.scope)===P.scopeKey326(installed.scope));
     if(prior)entries.splice(index,1,prior);else entries.splice(index,1);
     if(!entries.length&&!before.scopedAssessmentPolicies326){delete year.gradePolicy.scopedAssessmentPolicies326;if(before.scopeVersion326===undefined)delete year.gradePolicy.scopeVersion326;}
     if(event)db.v12.operationLedger=db.v12.operationLedger.filter(x=>x!==event);
    }
   }
   throw error;
  }finally{saving=false;button.disabled=false;}
 }
 body.addEventListener('input',e=>{if(e.target.closest('[data-gsp-form]'))dirty=true;});
 body.addEventListener('change',e=>{if(e.target.closest('[data-gsp-form]'))dirty=true;if(e.target.matches('[data-gsp-scope]'))refreshMonthly503();if(e.target.matches('[data-gsp-month503]'))readMonthly503();});
 body.addEventListener('click',async e=>{
  const button=e.target.closest('button');if(!button)return;
  if(!button.matches('[data-gsp-load],[data-gsp-edit],[data-gsp-save],[data-gsp-add],[data-component-remove323],[data-gsp-month-save503]'))return;
  e.preventDefault();e.stopPropagation();
  try{
   if(button.hasAttribute('data-gsp-month-save503'))await saveMonthly503();
   else if(button.hasAttribute('data-gsp-load'))load();
   else if(button.hasAttribute('data-gsp-edit')){
    const entry=P.scopedPolicies326(db,yearId).find(x=>x.id===q('[data-gsp-saved]').value);if(!entry)throw Error('اختر سياسة محفوظة.');
    for(const input of body.querySelectorAll('[data-gsp-scope]'))input.value=entry.scope[input.dataset.gspScope]||'';refreshMonthly503(false);load();
   }else if(button.hasAttribute('data-gsp-save'))await save();
   else if(button.hasAttribute('data-gsp-add')){
    const count=body.querySelectorAll('[data-component-row323]').length;if(count>=24)throw Error('الحد الأقصى 24 مكوناً.');
    q('[data-gsp-components]').insertAdjacentHTML('beforeend',E.row({key:'component'+w.crypto.randomUUID().replace(/-/g,'').slice(0,16),label:'مكون جديد',max:0,source326:'manual',order:count},count));dirty=true;
   }else{button.closest('[data-component-row323]').remove();dirty=true;}
  }catch(error){q(button.hasAttribute('data-gsp-month-save503')?'[data-gsp-month-status503]':'[data-gsp-status]').textContent=error.message;}
 });
 list();refreshMonthly503(false);
}
w.SchoolGradeScopeSettings326={html,bind,users416};
})(window,document);
