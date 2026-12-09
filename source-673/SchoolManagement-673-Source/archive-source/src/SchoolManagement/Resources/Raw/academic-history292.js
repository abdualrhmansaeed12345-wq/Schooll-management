(function(w,d){
'use strict';
const core=()=>w.SchoolAcademicHistory292Core,db=()=>w.db||{},user=()=>w.currentUser||{};
const toast=message=>typeof w.toast==='function'?w.toast(message):w.alert?.(message);
function model(studentId){return core().build(db(),studentId,{user:user()});}
function renderTab(studentId){return core()?core().render(model(studentId)):'<div class="empty">تعذر تحميل خدمة السجل الأكاديمي.</div>';}
function openProfile(studentId,tab='overview'){
 if(typeof w.v11OpenStudentProfile==='function')return w.v11OpenStudentProfile(studentId,tab);
 const view=model(studentId);if(!view.student)return toast('لم يتم العثور على الطالب.');w.setContent?.('ملف الطالب','<section class="v11-profile">'+renderTab(studentId)+'</section>');
}
function updatePrintFilters619(root){
 const year=root.querySelector('[data-ah292-filter="year"]')?.value||'all',term=root.querySelector('[data-ah292-filter="term"]')?.value||'all',classes=root.querySelector('[data-ah292-filter="class"]'),months=root.querySelector('[data-ah292-filter="month"]');
 if(!classes||!months)return;
 const view=model(root.dataset.ah292Student);if(!view.student||view.canView===false)return;
 const groups=view.years.find(y=>y.key===year)?.classes||[],prior=classes.value;
 classes.replaceChildren(new Option('اختر الصف',''),...groups.map(g=>new Option(g.gradeName+' / '+g.sectionName,g.key)));
 classes.value=groups.some(g=>g.key===prior)?prior:groups.length===1?groups[0].key:'';
 const group=groups.find(g=>g.key===classes.value),old=months.value,values=group&&term!=='all'?[...new Set((db().monthlyAssessments||[]).filter(r=>r.active!==false&&!r.deletedAt&&String(r.studentId)===String(view.student.id)&&String(r.yearId)===String(group.yearId)&&String(r.classId)===String(group.classId)&&core().termInfo(r.term).key===term).map(r=>String(r.month||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar',{numeric:true})):[];
 months.replaceChildren(new Option('اختر الشهر',''),...values.map(m=>new Option(m,m)));months.value=values.includes(old)?old:values.length===1?values[0]:'';
}
function applyFilters(root){
 if(!root)return;
 updatePrintFilters619(root);
 const year=root.querySelector('[data-ah292-filter="year"]')?.value||'all',term=root.querySelector('[data-ah292-filter="term"]')?.value||'all';
 root.querySelectorAll('[data-ah292-year]').forEach(section=>{const visible=year==='all'||section.dataset.ah292Year===year;section.hidden=!visible;section.querySelectorAll('[data-ah292-term]').forEach(item=>item.hidden=!visible||term!=='all'&&item.dataset.ah292Term!==term);});
 const note=root.querySelector('[data-ah292-note]');if(note)note.textContent=year==='all'&&term==='all'?'يعرض السجل جميع السنوات والفصول المرتبطة برقم الطالب نفسه.':'تم تطبيق نطاق العرض؛ استخدم زر الطباعة المطابق للنطاق المطلوب.';
}
function print(studentId,mode,root){
 const year=root?.querySelector('[data-ah292-filter="year"]')?.value||'all',term=root?.querySelector('[data-ah292-filter="term"]')?.value||'all';
 if(['monthly','term-final'].includes(mode)){
  try{const view=model(studentId),classKey=root?.querySelector('[data-ah292-filter="class"]')?.value||'',month=root?.querySelector('[data-ah292-filter="month"]')?.value||'';const html=core().documentHtml(db(),view,{mode,yearKey:year,termKey:term,classKey,month,user:user()});if(typeof w.SchoolPrint?.html!=='function')return toast('خدمة الطباعة غير متاحة.');return w.SchoolPrint.html(html,mode==='monthly'?'سجل المتابعة الشهرية':'سجل نهاية الفصل');}catch(e){return toast(e.message);}
 }
 if(mode==='year'&&year==='all')return toast('اختر سنة دراسية محددة أولاً.');if(mode==='term'&&(year==='all'||term==='all'))return toast('اختر سنة وفصلاً دراسياً محددين أولاً.');
 const filters=mode==='all'?{yearKey:'all',termKey:'all'}:mode==='year'?{yearKey:year,termKey:'all'}:{yearKey:year,termKey:term},view=model(studentId);if(!view.student||view.canView===false)return toast('لا تملك صلاحية طباعة هذا السجل الأكاديمي.');const html=core().documentHtml(db(),view,{...filters,includeAssessmentDetails:root?.querySelector('[data-ah292-print-details]')?.checked===true}),title=mode==='all'?'السجل الأكاديمي الكامل':mode==='year'?'السجل الأكاديمي السنوي':'السجل الأكاديمي الفصلي';
 if(typeof w.SchoolPrint?.html!=='function')return toast('خدمة الطباعة غير متاحة.');w.SchoolPrint.html(html,title);
}
d.addEventListener('change',event=>{const filter=event.target.closest?.('[data-ah292-filter]');if(filter&&filter.dataset.ah292Filter!=='month')applyFilters(filter.closest('.ah292-shell'));});
d.addEventListener('click',event=>{const button=event.target.closest?.('[data-ah292-print]');if(!button)return;event.preventDefault();const root=button.closest('.ah292-shell');print(root?.dataset.ah292Student,button.dataset.ah292Print,root);});
w.SchoolAcademicHistory292={model,renderTab,openProfile,applyFilters,print};
if(typeof w.schoolV6StudentDetails==='function')w.schoolV6StudentDetails=studentId=>openProfile(studentId,'overview');
d.addEventListener('click',event=>{const button=event.target.closest?.('[data-sw="edit-record"]');if(!button)return;const title=String(d.getElementById('headerTitle')?.textContent||d.querySelector('.sw-directory-toolbar h3')?.textContent||'');if(!/طالب|طلاب|student/i.test(title)||!db().students?.some(row=>String(row.id)===String(button.dataset.id)))return;event.preventDefault();event.stopImmediatePropagation();openProfile(button.dataset.id,'overview');},true);
})(window,document);
