(function(w,d){
 'use strict';
 const D=()=>w.db||{}, U=()=>w.currentUser||{}, rows=k=>Array.isArray(D()[k])?D()[k]:[];
 const core=()=>w.SchoolPortalCore||w.SchoolWorkspaceCore;
 const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
 const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const role=()=>String(U().role||U().userRole||'').toLowerCase();
 const isTeacher=()=>['teacher','مدرس','معلم','المعلم'].includes(role())&&!!(U().staffId||U().teacherId);
 const teacherId=()=>U().staffId||U().teacherId||'';
 const year=()=>core()?.year?.(D())?.id||D().settings?.academicYearId||D().academicYearId||'';
 const today=()=>{const x=new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
 const shiftDate=n=>{const x=new Date();x.setDate(x.getDate()+n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
 const nameOf=(list,id,fields)=>{const x=list.find(a=>same(a.id,id));return x?fields.map(k=>x[k]).find(Boolean)||x.name||x.title||'غير محدد':'غير محدد'};
 const classOf=s=>{const c=core();return c&&typeof c.classId==='function'?c.classId(D(),s):s.classId||s.class||s.gradeId};
 const studentsIn=classId=>rows('students').filter(s=>same(classOf(s),classId)&&s.active!==false&&!['withdrawn','deleted','منسحب'].includes(String(s.status||'').toLowerCase()));
 const assignments=()=>{const c=core();if(c&&typeof c.assignments==='function')return c.assignments(D(),U())||[];return rows('classSubjects').filter(x=>same(x.staffId,teacherId()))};
 const className=id=>nameOf(rows('classes'),id,['name','title','label']);
 const subjectName=id=>nameOf(rows('subjects'),id,['name','title','label']);
 const teacherHomeworks=()=>rows('homeworks').filter(h=>!h.deletedAt&&same(h.staffId,teacherId())&&(!year()||!h.yearId||same(h.yearId,year())));
 const submissions=()=>rows('homeworkSubmissions');
 const feedback=msg=>{if(w.SchoolPortal?.notify)w.SchoolPortal.notify(msg);else w.toast?.(msg)};
 function queue(entries){
   const p=w.SchoolPortal;
   if(p&&typeof p.enqueueMany==='function')p.enqueueMany(entries);
   else if(p&&typeof p.enqueue==='function')entries.forEach(x=>p.enqueue(x.type,x.payload));
   else if(typeof w.saveDb==='function')w.saveDb('حفظ أدوات المعلم');
 }
 function stats(hw){
   const list=studentsIn(hw.classId), set=new Set(submissions().filter(x=>same(x.homeworkId,hw.id)&&x.received===true).map(x=>String(x.studentId)));
   return {total:list.length,received:list.filter(s=>set.has(String(s.id))).length};
 }
 function trackerMarkup(){
    const list=teacherHomeworks().slice().sort((a,b)=>String(b.dueDate||b.createdAt||'').localeCompare(String(a.dueDate||a.createdAt||''))).slice(0,100), policy=w.SchoolTeacherHomeworkScores?.policy(D())||{mode:'manual',max:10,points:1}, groups=new Map();
    for(const hw of list){const day=String(hw.dueDate||hw.createdAt||'').slice(0,10);if(!groups.has(day))groups.set(day,[]);groups.get(day).push(hw)}
    const body=[...groups].map(([day,items])=>'<details class="tt-score-day"><summary>'+esc(day||'بدون تاريخ')+' · '+items.length+' واجبات</summary>'+items.map(hw=>{const st=stats(hw);return '<div class="sp-list-row tt-homework-row"><div><strong>'+esc(hw.title||'واجب دراسي')+'</strong><small>'+esc(className(hw.classId))+' | '+esc(subjectName(hw.subjectId))+' | '+esc(hw.submissionType||'حضوري')+'</small></div><div class="tt-homework-meta"><b>'+st.received+' / '+st.total+'</b><button class="sp-primary" data-tt-action="open-submissions" data-tt-homework="'+esc(hw.id)+'">الاستلام والدرجات</button><button type="button" data-hw-edit="'+esc(hw.id)+'">تعديل</button></div></div>'}).join('')+'</details>').join('');
    return '<section class="sp-card tt-homework-tracker" data-tt-homework><div class="sp-card-head"><div><h3>درجات الواجبات واستلامها</h3><p>السياسة: '+esc(policy.mode==='on_receipt'?'تلقائية عند الاستلام: '+policy.points+' درجة':policy.mode==='proportional'?'درجات الواجبات الفعلية تحول نسبياً إلى مكون الشهر':'الدرجة يحددها المعلم يدوياً')+' · حد الواجبات '+policy.max+'</p></div><span class="sp-badge">المعلم</span></div><div data-tt-list>'+(body||'<div class="sp-empty">لا توجد واجبات مسجلة لهذا المعلم.</div>')+'</div></section>';
  }
 function renderTracker(){
   if(!isTeacher())return;
   const root=d.querySelector('#schoolPortal .sp-main');if(!root)return;
   let box=root.querySelector('[data-tt-homework]');
   if(!box){root.insertAdjacentHTML('beforeend',trackerMarkup());box=root.querySelector('[data-tt-homework]');bindTracker(box)}
   else{const list=box.querySelector('[data-tt-list]');if(list){const fresh=d.createElement('div');fresh.innerHTML=trackerMarkup();const next=fresh.querySelector('[data-tt-list]');if(next&&list.innerHTML!==next.innerHTML)list.replaceWith(next)}}
 }
 function bindTracker(box){
   if(!box||box.dataset.ttBound)return;box.dataset.ttBound='1';
   box.addEventListener('click',e=>{const b=e.target.closest('[data-tt-action="open-submissions"]');if(b)showSubmissionDialog(b.dataset.ttHomework)});
 }
 function showSubmissionDialog(id){
    const hw=teacherHomeworks().find(x=>same(x.id,id));if(!hw)return;
    const students=studentsIn(hw.classId),saved=submissions(),policy=w.SchoolTeacherHomeworkScores?.policy(D(),hw)||{mode:'manual',max:10,points:1};
    closeDialog();const mask=d.createElement('div');mask.id='ttDialog';mask.className='sp-dialog-mask';
    mask.innerHTML='<div class="sp-dialog" role="dialog" aria-modal="true"><div class="sp-dialog-head"><h3>استلام ودرجات: '+esc(hw.title||'واجب')+'</h3><button type="button" class="sp-icon-btn" data-tt-close>×</button></div><p class="sp-muted">'+esc(className(hw.classId))+' | '+esc(subjectName(hw.subjectId))+' · '+esc(policy.mode==='on_receipt'?'الدرجة تلقائية عند الاستلام':'أدخل درجة كل واجب يدوياً')+'</p><input type="search" data-tt-search placeholder="ابحث عن طالب" aria-label="بحث عن طالب"><div class="sp-dialog-actions"><button type="button" class="sp-btn" data-tt-select-all>تحديد الكل</button><button type="button" class="sp-btn" data-tt-clear-all>إلغاء تحديد الكل</button></div><div class="tt-submission-list">'+(students.map(student=>{const previous=saved.find(x=>same(x.homeworkId,hw.id)&&same(x.studentId,student.id)&&same(x.yearId,year())),received=previous?.received===true,value=previous?.score??(policy.mode==='on_receipt'?policy.points:''),label=student.name||student.fullName||student.studentName||'طالب';return '<div class="sp-check-row tt-score-row" data-tt-name="'+esc(label)+'"><label><input type="checkbox" data-tt-student="'+esc(student.id)+'" '+(received?'checked':'')+'><span>'+esc(label)+'</span></label><input type="number" inputmode="decimal" min="0" max="'+policy.max+'" step="0.5" placeholder="الدرجة" data-tt-score="'+esc(student.id)+'" value="'+esc(value)+'" '+(policy.mode==='on_receipt'?'readonly':'')+' aria-label="درجة واجب '+esc(label)+'"><small>من '+policy.max+'</small></div>'}).join('')||'<div class="sp-empty">لا يوجد طلاب في الفصل المحدد.</div>')+'</div><div class="sp-dialog-actions"><button type="button" class="sp-btn" data-tt-close>إلغاء</button><button type="button" class="sp-btn sp-primary" data-tt-save-submissions>حفظ الاستلام والدرجات</button></div></div>';
    d.body.appendChild(mask);mask.addEventListener('input',e=>{if(e.target.matches('[data-tt-search]')){const q=e.target.value.trim().toLocaleLowerCase('ar');mask.querySelectorAll('[data-tt-name]').forEach(row=>row.hidden=!row.dataset.ttName.toLocaleLowerCase('ar').includes(q));}});
    mask.addEventListener('click',e=>{if(e.target.closest('[data-tt-select-all],[data-tt-clear-all]')){const checked=!!e.target.closest('[data-tt-select-all]');mask.querySelectorAll('[data-tt-student]:not(:disabled)').forEach(x=>x.checked=checked);return;}if(e.target===mask||e.target.closest('[data-tt-close]'))closeDialog();if(e.target.closest('[data-tt-save-submissions]'))saveSubmissions(hw,mask)});
  }
 function closeDialog(){const x=d.getElementById('ttDialog');if(x)x.remove()}
 function saveSubmissions(hw,mask){
    if(!isTeacher()||!teacherHomeworks().some(x=>same(x.id,hw.id)))return;
    const policy=w.SchoolTeacherHomeworkScores?.policy(D(),hw);if(!policy)return feedback('خدمة درجات الواجب غير متاحة. حدّث التطبيق.');
    const before={homeworkSubmissions:submissions().map(x=>({...x})),monthlyAssessments:rows('monthlyAssessments').map(x=>({...x})),grades:rows('grades').map(x=>({...x}))},now=new Date().toISOString(),ops=[];
    try{
      D().homeworkSubmissions=Array.isArray(D().homeworkSubmissions)?D().homeworkSubmissions:[];
      for(const student of studentsIn(hw.classId)){
        const check=Array.from(mask.querySelectorAll('[data-tt-student]')).find(x=>same(x.dataset.ttStudent,student.id));if(!check)continue;
        const input=Array.from(mask.querySelectorAll('[data-tt-score]')).find(x=>same(x.dataset.ttScore,student.id)),received=check.checked,score=received?(policy.mode==='on_receipt'?policy.points:Number(input?.value)):0;
        if(received&&policy.mode!=='on_receipt'&&String(input?.value??'').trim()==='')throw Error('أدخل درجة الواجب للطالب '+(student.name||student.fullName||'')+'؛ الصفر درجة صحيحة عند إدخاله صراحة.');
        if(!Number.isFinite(score)||score<0||score>policy.max)throw Error('درجة '+(student.name||student.fullName||'الطالب')+' خارج الحد المسموح.');
        const found=D().homeworkSubmissions.find(x=>same(x.homeworkId,hw.id)&&same(x.studentId,student.id)&&same(x.yearId,year()));
        if(!found&&!received||found&&found.received===received&&Number(found.score||0)===score)continue;
        const row=found||{id:'HWS-'+hw.id+'-'+student.id+'-'+year(),homeworkId:hw.id,studentId:student.id,classId:hw.classId,subjectId:hw.subjectId,staffId:teacherId(),yearId:year()};
        Object.assign(row,{received,score,receivedAt:received?(row.receivedAt||now):null,markedBy:U().id||'',updatedAt:now});
        if(!found)D().homeworkSubmissions.push(row);
        w.SchoolGradePolicyCore?.assertWritable(D(),hw);const grades=w.SchoolTeacherHomeworkScores.apply(D(),student.id,hw);for(const g of grades)if(!(g.homeworkSource==='proportional'&&g.total===null))core()?.gradeCheck?.(D(),U(),g);
        ops.push({type:'homework_submission',payload:{...row}});
      }
      if(!ops.length){closeDialog();return feedback('لا توجد تغييرات جديدة.')}
      queue(ops);closeDialog();renderTracker();feedback('حُفظت درجات '+ops.length+' طالب على الجهاز وتنتظر تأكيد المزامنة.');
    }catch(error){for(const [key,value]of Object.entries(before))D()[key]=value;feedback(error.message||String(error));}
  }
 function audienceSelect(name){
   return '<label class="sp-field"><span>إرسال إلى</span><select name="'+name+'"><option value="both">أولياء الأمور والطلاب</option><option value="parents">أولياء الأمور فقط</option><option value="students">الطلاب فقط</option><option value="all">كل المستفيدين</option></select></label>';
 }
 function lessonControls(){
   return '<div class="sw-toolbar tt-lesson-tools" data-tt-lessons><label class="sp-inline-field">المستهدف <select data-tt-lesson-audience><option value="both">أولياء الأمور والطلاب</option><option value="parents">أولياء الأمور فقط</option><option value="students">الطلاب فقط</option><option value="all">كل المستفيدين</option></select></label><button class="sp-primary" data-tt-action="notify-lessons" data-tt-offset="0">إرسال دروس اليوم</button><button class="sp-secondary" data-tt-action="notify-lessons" data-tt-offset="1">إرسال دروس الغد</button><button class="sp-secondary" data-tt-action="open-note">إضافة مهم أو مراجعة</button></div>';
 }
 function patchOffice(){
   const office=w.SchoolOffice;if(!office||typeof office.lessonsMarkup!=='function'||office.lessonsMarkup.__tt)return;
   const base=office.lessonsMarkup;
   const wrapped=function(){const html=base.apply(this,arguments);return isTeacher()?html.replace('</section>',lessonControls()+'</section>'):html};
   wrapped.__tt=true;office.lessonsMarkup=wrapped;
 }
 function localNotice(x){
   D().v12=D().v12||{};D().v12.notifications=Array.isArray(D().v12.notifications)?D().v12.notifications:[];
   if(D().v12.notifications.some(n=>same(n.id,x.id)))return;
   const recipients=typeof w.recipientsFor==='function'?w.recipientsFor(x):[];
   D().v12.notifications.unshift(Object.assign({},x,{recipients:recipients,createdAt:x.createdAt||new Date().toISOString(),createdBy:U().id||''}));
   if(typeof w.saveDb==='function')w.saveDb('إضافة إشعار المعلم');
 }
 function sendNotice(x){if(!isTeacher()||!assignments().some(a=>same(a.classId,x.classId)&&(!x.subjectId||same(a.subjectId,x.subjectId))))throw Error('الصف أو المادة خارج تكليفك.');localNotice(x);queue([{type:'teacher_notice',payload:x}]);}
 function sendLessons(offset,audience){
   const date=shiftDate(offset), list=rows('lessonPlans').filter(x=>same(x.staffId,teacherId())&&x.date===date&&(!year()||!x.yearId||same(x.yearId,year())));
   const groups={};list.forEach(x=>{const key=String(x.classId||'');if(key)(groups[key]||(groups[key]=[])).push(x)});
   const keys=Object.keys(groups);if(!keys.length){feedback('لا توجد دروس مسجلة للتاريخ المحدد');return}
   keys.forEach(classId=>{
     const lines=groups[classId].map(x=>'- '+subjectName(x.subjectId)+': '+(x.title||'درس')+(x.objectives?' | '+x.objectives:'')+(x.resources?' | المطلوب: '+x.resources:''));
     sendNotice({id:'TL-'+teacherId()+'-'+crypto.randomUUID(),type:offset?'lesson_tomorrow':'lesson_today',title:offset?'دروس الغد':'دروس اليوم',message:lines.join('\n'),body:lines.join('\n'),classId:classId,subjectId:'',staffId:teacherId(),yearId:year(),audience:audience,createdAt:new Date().toISOString()});
   });
   feedback('حُفظت دروس '+(offset?'الغد':'اليوم')+' للإرسال؛ تكتمل الإشعارات عند نجاح المزامنة.');
 }
 function showNoteDialog(){
   const as=assignments(), options=as.map((a,i)=>'<option value="'+i+'">'+esc(className(a.classId))+' | '+esc(subjectName(a.subjectId))+'</option>').join('');
   closeDialog();const mask=d.createElement('div');mask.id='ttDialog';mask.className='sp-dialog-mask';
   mask.innerHTML='<div class="sp-dialog" role="dialog" aria-modal="true"><div class="sp-dialog-head"><h3>إرسال مهم أو مراجعة</h3><button type="button" class="sp-icon-btn" data-tt-close>×</button></div><form class="sp-form" data-tt-note-form><label class="sp-field"><span>الصف والمادة</span><select name="assignment" required>'+options+'</select></label><label class="sp-field"><span>التصنيف</span><select name="category"><option value="important">مهم</option><option value="review">مراجعة</option></select></label><label class="sp-field"><span>العنوان</span><input name="title" required maxlength="120" placeholder="مثال: مراجعة درس الكسور"></label><label class="sp-field"><span>التفاصيل</span><textarea name="message" required rows="4" placeholder="اكتب المهم أو المطلوب مراجعته"></textarea></label>'+audienceSelect('audience')+'<div class="sp-dialog-actions"><button type="button" class="sp-btn" data-tt-close>إلغاء</button><button class="sp-btn sp-primary">إرسال</button></div></form></div>';
   d.body.appendChild(mask);
   const form=mask.querySelector('[data-tt-note-form]');form.addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(form),a=as[Number(fd.get('assignment'))]||{};const title=String(fd.get('title')||''),message=String(fd.get('message')||'');sendNotice({id:'TN-'+Date.now()+'-'+teacherId(),type:String(fd.get('category')||'important'),title:title,message:message,body:message,classId:a.classId||'',subjectId:a.subjectId||'',staffId:teacherId(),yearId:year(),audience:String(fd.get('audience')||'both'),createdAt:new Date().toISOString()});closeDialog();feedback('حُفظ الإشعار للإرسال عند المزامنة.')});
 }
 function bindGlobal(){
   d.addEventListener('click',e=>{
     if(e.target.closest('[data-tt-close]')){closeDialog();return;}
     const b=e.target.closest('[data-tt-action]');if(!b||!isTeacher())return;
     const action=b.dataset.ttAction;
     if(action==='notify-lessons'){const box=b.closest('[data-tt-lessons]');sendLessons(Number(b.dataset.ttOffset||0),box?.querySelector('[data-tt-lesson-audience]')?.value||'both')}
     if(action==='open-note')showNoteDialog();
     if(action==='close')closeDialog();
   });
 }
 function enhance(page){
   if(!isTeacher())return;
   if(page==='homeworkScores')renderTracker();
 }
 function install(){bindGlobal();}
 w.SchoolTeacherTools={enhance,lessonControls};
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install);else install();
})(window,document);
