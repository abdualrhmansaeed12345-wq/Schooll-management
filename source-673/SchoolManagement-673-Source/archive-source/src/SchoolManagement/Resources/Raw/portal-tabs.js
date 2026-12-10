(function(w,d){
'use strict';
const DB=()=>w.db||{},U=()=>w.currentUser||{},P=()=>w.SchoolPortal||{},C=()=>w.SchoolPortalCore;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rows=key=>Array.isArray(DB()[key])?DB()[key]:[];
const vrows=key=>Array.isArray(DB().v12?.[key])?DB().v12[key]:[];
const same=(a,b)=>C()?.same?C().same(a,b):String(a??'')===String(b??'');
const role=()=>C()?.role?.(U())||String(U().role||'');
const profileRole=()=>C()?.profileRole?.(U())||role();
const icon=key=>P().icon?.(key)||'•';
const name=value=>value?.fullName||value?.name||value?.title||value?.studentName||'';
const num=value=>Number(value)||0;
const money=value=>num(value).toLocaleString('en-US');
 const financeCore=()=>w.SchoolFinanceCore||w.SchoolErpCore;
 const financialActive=value=>financeCore()?.active?financeCore().active(value):!!value&&!value.deletedAt&&value.cancelled!==true&&value.status!=='cancelled'&&value.active!==false;
 const invoiceTotal=value=>num(value?.total??value?.grandTotal??value?.netTotal??value?.amount);
 const invoiceRemaining=value=>Math.max(0,num(financeCore()?.remaining?financeCore().remaining(value):invoiceTotal(value)-num(value?.paid)));
const today=()=>C()?.today?.(DB())||new Date().toISOString().slice(0,10);
const year=()=>C()?.year?.(DB())||{};
const inYear=value=>C()?.inYear?C().inYear(DB(),value):!value?.yearId||same(value.yearId,year().id);
 const transportFor=(student,invoice)=>{const line=(invoice?.items||[]).find(x=>financeCore()?.transportLike?financeCore().transportLike(x):/نقل|مواصل|باص|حافل/.test(String(x?.name||''))),assignment=rows('transportAssignments').find(x=>financialActive(x)&&same(x.studentId,student?.id)&&inYear(x)),bus=rows('buses').find(x=>financialActive(x)&&same(x.id,line?.busId||assignment?.busId)),route=rows('routes').find(x=>financialActive(x)&&same(x.id,line?.routeId||assignment?.routeId)),driver=rows('staff').find(x=>financialActive(x)&&same(x.id,bus?.driverId||line?.driverId||assignment?.driverId));if(!line&&!assignment)return null;return {bus:line?.busName||name(bus),route:line?.routeName||name(route),driver:line?.driverName||name(driver)||bus?.driver||assignment?.driverName||'',phone:line?.driverPhone||driver?.phone||driver?.mobile||bus?.phone||assignment?.driverPhone||''};};
const classId=student=>C()?.classId?.(DB(),student)||student?.classId||'';
const students=()=>C()?.students?.(DB(),U())||[];
const subject=id=>name(rows('subjects').find(x=>same(x.id,id)))||'';
const className=id=>name(rows('classes').find(x=>same(x.id,id)))||'';
 const active=value=>financialActive(value);
const permitted=module=>!C()?.can||C().can(DB(),U(),module,'view');
const state={page:'',studentId:'',financeSection:'accountStatement',attendanceRange:'month',attendanceAnchor:''};

function selected(){
 const all=role()==='classHead'&&profileRole()==='student'&&C()?.personalStudents?C().personalStudents(DB(),U()):students();
 if(role()==='parent')return all.find(x=>same(x.id,state.studentId))||null;
 const visible=d.querySelector('#schoolPortal .sp-child.is-active')?.dataset.id;
 return all.find(x=>same(x.id,state.studentId||visible))||all[0]||null;
}
function feedbackRows(){return [...vrows('portalFeedback'),...rows('portalFeedback')].filter((x,index,list)=>x?.id&&!x.deletedAt&&list.findIndex(y=>same(y.id,x.id))===index);}
function notesFor(student){
 const keys=['studentNotes','studentObservations','observations','notes'];
 return keys.flatMap(key=>rows(key).map(x=>({...x,_source:key}))).filter(x=>active(x)&&same(x.studentId,student?.id)&&inYear(x)).sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||'')));
}
function behaviorFor(student){
  const keys=['studentBehaviors','studentBehaviour','behaviorRecords','behaviourRecords','conductRecords','disciplineRecords'];
  return keys.flatMap(key=>rows(key).map(x=>({...x,_source:key}))).filter(x=>active(x)&&same(x.studentId,student?.id)&&inYear(x)).sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||'')));
}
function audienceMatch(row,student){
 const r=role(),cid=student&&classId(student),staffId=U().staffId||U().teacherId||'';
 const teaching=['teacher','classHead'].includes(r),scope=teaching?students():student?[student]:[];
 if(row.studentId&&!scope.some(item=>same(row.studentId,item.id)))return false;
 if(row.classId&&!scope.some(item=>same(row.classId,classId(item))))return false;
 if(row.targetRole&&!['all','عام','الجميع','public'].includes(String(row.targetRole))&&C()?.role?.({role:row.targetRole})!==r)return false;
 if((r==='teacher'||r==='classHead')&&(row.staffId||row.teacherId)&&!same(row.staffId||row.teacherId,staffId))return false;
 return true;
}
function uniqueRecords(list){const seen=new Set();return list.filter(row=>{const key=String(row?.id||[row?._source,row?.date,row?.title,row?.name].join('|'));if(seen.has(key))return false;seen.add(key);return true;});}
function activitiesFor(student){
 const sources=[...vrows('morningAssembly').map(x=>({...x,_source:'الطابور الصباحي'})),...rows('radioPrograms').map(x=>({...x,_source:'الإذاعة المدرسية'})),...rows('schoolActivities').map(x=>({...x,_source:'نشاط مدرسي'})),...rows('activities').map(x=>({...x,_source:'نشاط مدرسي'}))];
 return uniqueRecords(sources).filter(x=>active(x)&&inYear(x)&&audienceMatch(x,student)).sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||'')));
}
function competitionsFor(student){
 const sources=[...rows('schoolCompetitions'),...rows('competitions'),...vrows('competitions'),...rows('announcements').filter(x=>/مسابق|منافس|بطول/.test([x.type,x.title,x.subject].join(' ')))];
 return uniqueRecords(sources).filter(x=>active(x)&&inYear(x)&&audienceMatch(x,student)).sort((a,b)=>String(b.date||b.startDate||b.createdAt||'').localeCompare(String(a.date||a.startDate||a.createdAt||'')));
}
function excellenceFor(student){
 const explicitKeys=['studentAchievements','studentAwards','excellenceRecords','honors','competitionEntries','studentCompetitions'];
 const explicit=explicitKeys.flatMap(key=>rows(key).map(x=>({...x,_source:key}))).filter(x=>active(x)&&same(x.studentId,student?.id)&&inYear(x));
 const settings=DB().settings||{},defaultMax=num(settings.monitoringMax??5)+num(settings.homeworkMax??10)+num(settings.monthlyTestMax??10)+num(settings.attendanceMax??5)+num(settings.termExamMax??20)||100;
 const gradeAwards=rows('grades').filter(x=>active(x)&&same(x.studentId,student?.id)&&inYear(x)).map(x=>{const scoreValue=x.total??x.score??x.mark??['monitoring','homework','monthlyTest','attendanceScore','termExam'].reduce((sum,key)=>sum+num(x[key]),0),maximum=num(x.maxTotal??x.maximum??x.maxScore)||defaultMax,percent=maximum>0?num(scoreValue)/maximum*100:0;return {...x,_source:'grades',scoreValue,maximum,percent};}).filter(x=>x.percent>=90);
 return uniqueRecords([...explicit,...gradeAwards]).sort((a,b)=>String(b.date||b.createdAt||b.updatedAt||'').localeCompare(String(a.date||a.createdAt||a.updatedAt||'')));
}
function examsFor(student){
 if(w.SchoolFamilyScheduleCore?.model)return w.SchoolFamilyScheduleCore.model(DB(),student,today()).exams;
 return [...vrows('examSchedules'),...rows('examSchedules')].filter((x,index,list)=>x?.id&&list.findIndex(y=>same(y.id,x.id))===index).filter(x=>active(x)&&x.published===true&&inYear(x)&&(!x.classId||same(x.classId,classId(student)))).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.start||'').localeCompare(String(b.start||'')));
}
function lessonsFor(student){
 const teacherId=U().staffId||U().teacherId||'';
 return rows('lessonPlans').filter(x=>active(x)&&inYear(x)&&(role()==='teacher'||(x.status!=='draft'&&(!x.sentStudentId||same(x.sentStudentId,student?.id))&&(!x.sentAudience||x.sentAudience==='both'||(role()==='parent'?x.sentAudience==='parents':x.sentAudience==='students'))))&&(role()==='teacher'?same(x.staffId||x.teacherId,teacherId):same(x.classId,classId(student)))).sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||String(a.start||'').localeCompare(String(b.start||'')));
}
function homeworkFor(student){
 const core=C();
 if(core?.homeworks)return core.homeworks(DB(),U(),student);
 return rows('homeworks').filter(x=>active(x)&&same(x.classId,classId(student))&&inYear(x));
}
function attendanceFor(student){return rows('attendance').filter(x=>active(x)&&same(x.studentId,student?.id)&&inYear(x));}
function attendanceAlertCount(student){const model=w.SchoolFamilyAttendanceCore?.model?.(DB(),student,{mode:'month',anchor:today()});return model?model.counts.absent+model.counts.excused+model.counts.late:attendanceFor(student).filter(x=>!/حاضر|present/i.test(String(x.status||''))).length;}
function financesFor(student){
 if(student&&C()?.studentAccount)return C().studentAccount(DB(),student.id,year()?.id);
 const unique=list=>{const seen=new Set();return list.filter(row=>{const key=String(row?.id||[row?.number,row?.date,row?.studentId,row?.invoiceId,row?.total??row?.amount,row?.type,row?.status].join('|'));if(seen.has(key))return false;seen.add(key);return true;});};
 const invoices=unique(rows('invoices').filter(x=>active(x)&&same(x.studentId,student?.id)&&inYear(x))).sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||''))||String(b.number||b.id||'').localeCompare(String(a.number||a.id||''),'ar'));
 const ids=new Set(invoices.map(x=>String(x.id)));
 const vouchers=unique(rows('financialVouchers').filter(x=>active(x)&&(same(x.studentId,student?.id)||ids.has(String(x.invoiceId)))&&inYear(x))).sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||''))||String(b.number||b.id||'').localeCompare(String(a.number||a.id||''),'ar'));
  const total=invoices.reduce((sum,x)=>sum+invoiceTotal(x),0),remaining=invoices.reduce((sum,x)=>sum+invoiceRemaining(x),0);return {invoices,vouchers,total,remaining,paid:Math.max(0,total-remaining)};
}
function tab(route,label,key,count=''){
 return '<button type="button" class="pt-tab '+(state.page===route?'is-active':'')+'" data-pt-route="'+esc(route)+'"><span class="pt-tab-icon">'+icon(key)+'</span><strong>'+esc(label)+'</strong>'+(count!==''?'<small>'+esc(count)+'</small>':'')+'</button>';
}
// These screens are rendered by the existing portal so they retain its permissions,
// selected-child controls, print actions, and complete data calculations.
const livePages={transportStaff509:'transportStaff509',accountStatement:'finance',todayLessons:'dailyPlan',homework:'homework',homeworkScores:'homeworkScores',attendance:'attendance',timetable:'timetable',grades:'grades',results:'results',request:'request',leave:'leave'};
function menu(){
 const student=selected(),r=profileRole(),account=role(),homeworks=homeworkFor(student).length,attendance=attendanceAlertCount(student),plans=lessonsFor(student).filter(x=>x.date===today()).length,exams=examsFor(student).length,notes=notesFor(student).length,behavior=behaviorFor(student).length,feedback=feedbackRows().filter(x=>same(x.userId,U().id)).length,teacherToday=w.SchoolTeacherHomeCore?.model?.(DB(),U(),today())||{slots:[],notifications:[]};
 const activities=activitiesFor(student).length,competitions=competitionsFor(student).length,excellence=excellenceFor(student).length;
 const attachmentCount=student?attachmentRows(student).length:0;
 const common=[['timetable','الجدول المدرسي','calendar','','timetable'],['exams','جدول الامتحانات','calendar',exams],['todayLessons','دروس اليوم','book',plans,'dailyPlan'],['homework','الواجبات','clipboard',homeworks,'homeworks'],['attendance','الغياب والأعذار','calendar',attendance,'attendance'],['transport','النقل المدرسي','users',''],['attachments','مرفقات الطالب','clipboard',attachmentCount],['notes','الملاحظات','edit',notes],['behavior','سلوكيات الطالب','award',behavior,'behaviors'],['activities','الأنشطة المدرسية','users',activities,'activities'],['competitions','المسابقات','award',competitions,'competitions'],['excellence','التميز حسب المادة','grades',excellence,'excellence'],['feedback','الشكاوى والمقترحات','bell',feedback],['appearance','المظهر والألوان','edit','']];
 const teacher=[...(w.SchoolOnlineRegistration?.accountant?.(U(),'view')?[['registrationReview','مراجعة التسجيل','clipboard',vrows('registrationRequests').filter(r=>r.status==='pending').length],['paymentReview','مراجعة الدفعات','bell',vrows('onlinePaymentRequests').filter(r=>r.status==='pending').length]]:[]),['todayLessons','خطة اليوم والتحضير','book',teacherToday.slots.length+' حصص · '+teacherToday.notifications.length+' إشعارات'],['homework','الواجبات','clipboard',homeworks,'homeworks'],['homeworkScores','درجات الواجب','grades','', 'homeworks'],['attendance','التحضير','calendar','','attendance'],['timetable','الجدول المدرسي','calendar','','timetable'],['grades','الدرجات','grades','','grades'],['developmentManage','النشاط والسلوك والمتابعة','edit',''],['competitions','المسابقات','award',competitions,'competitions'],['excellence','التميز حسب المادة','grades',excellence,'excellence'],['feedback','المقترحات','bell',feedback],['appearance','المظهر والألوان','edit','']];
  const teacherOnly=[...teacher,['transportStaff509','اشتراك المواصلات','users',''],['teacherOperations','عملياتي','clipboard',''],['teacherSalary','كشف راتبي','wallet','']];
  const classHeadOnly=[['attendance','تحضير الطلاب','calendar','','attendance']];
  const familyHub=['registrationFinance','التسجيل والعمليات المالية','wallet',money(financesFor(student).remaining),'finance'];
  const entries=r==='teacher'?teacherOnly:r==='classHead'?classHeadOnly:(r==='parent'?[['grades','الدرجات','grades','','grades'],['results','النتائج','award','','grades'],...common,familyHub]:[['grades','الدرجات','grades','','grades'],['results','النتائج','award','','reports'],...common.map(x=>account==='classHead'&&x[0]==='attendance'?[x[0],'التحضير اليومي',x[2],x[3],x[4]]:x),familyHub]);
 return '<section id="ptUserTabs" class="pt-tabs-shell pt-latest-tabs" aria-label="خدمات المستخدم"><div class="pt-tabs-grid">'+entries.filter(x=>r==='teacher'||x[0]==='timetable'&&['parent','student'].includes(r)||!x[4]||permitted(x[4])).map(x=>tab(...x)).join('')+'</div></section>';
}
function decorate(){
 const root=d.getElementById('schoolPortal');if(!root||root.dataset.ptCustom==='1'||state.page||!['student','parent','teacher','classHead'].includes(role()))return;
 portalHome();
}
// Use the same invoice balance as the selected student's account page.
// This is presentation only: no payments, vouchers, or stored balances are changed.
function parentBalanceMarkup(student){
 if(!student||!permitted('finance'))return '';
 const account=financesFor(student),balance=account.remaining;
 const currency=DB().settings?.currency||DB().settings?.currencyName||DB().settings?.baseCurrency||'ر.ي';
 return '<span class="pt-child-balance" data-child-balance="'+esc(student.id)+'">'+(account.groups||[{balance,currency}]).map(g=>'<span>'+(g.balance<0?'رصيد له:':'المتبقي:')+'</span> <b>'+money(Math.abs(g.balance))+' '+esc(g.currency)+'</b>').join(' · ')+'</span>';
}
function parentChildHeader(student){
 if(!student)return '';
 return '<section class="pt-selected-student" data-selected-student="'+esc(student.id)+'"><button type="button" class="sp-secondary" data-pt-route="children">كل الأبناء</button>'+(P().avatar?.(student)||icon('user'))+'<div><small>ملف الطالب المحدد</small><h2>'+esc(name(student))+'</h2>'+parentBalanceMarkup(student)+'<p>'+esc(className(classId(student))||'الفصل غير محدد')+'</p></div></section>';
}
function schoolContactMarkup(){
 const db=DB(),profile=db.v12?.schoolContact||db.v12?.schoolProfile||db.settings?.schoolProfile||{},settings=db.settings||{};
 const phone=profile.portalPhone||profile.phone||settings.schoolPhone||'',email=profile.portalEmail||profile.email||settings.schoolEmail||'',address=profile.portalAddress||profile.address||settings.schoolAddress||'',principal=profile.principalName||'',website=profile.website||'',note=profile.portalContactNote||'';
 const studentBranches=new Set(students().flatMap(s=>[s.branchId,rows('classes').find(c=>same(c.id,classId(s)))?.branchId].filter(Boolean).map(String)));
 const accounts=rows('financialAccounts').filter(a=>a?.type==='bank'&&a.active!==false&&!a.deletedAt&&!a.cancelled&&a.showToParents!==false&&a.showInParentPortal!==false&&(!a.branchId||studentBranches.has(String(a.branchId))));
 const banks=accounts.length?'<div class="pt-school-banks">'+accounts.map(a=>'<div><b>'+esc(a.bankName||a.name||'الحساب البنكي')+'</b><span>'+esc(a.accountNumber||a.accountNo||a.number||a.iban||'رقم الحساب غير مسجل')+'</span>'+(a.currency?'<small>'+esc(a.currency)+'</small>':'')+'</div>').join('')+'</div>':'';
 if(!phone&&!email&&!address&&!principal&&!website&&!note&&!banks)return '';
 return '<section class="pt-school-contact" aria-label="معلومات المدرسة"><h2>معلومات المدرسة</h2><div class="pt-school-contact-lines">'+(principal?'<span>مدير المدرسة: '+esc(principal)+'</span>':'')+(phone?'<span>هاتف المدرسة: '+esc(phone)+'</span>':'')+(email?'<span>البريد الإلكتروني: '+esc(email)+'</span>':'')+(address?'<span>العنوان: '+esc(address)+'</span>':'')+(website?'<span>الموقع الإلكتروني: '+esc(website)+'</span>':'')+(note?'<span>'+esc(note)+'</span>':'')+'</div>'+banks+'</section>';
}
function familyBalancesMarkup(all){if(!permitted('finance'))return 'عرض المالية غير متاح لهذا الحساب';const groups=new Map();for(const student of all)for(const g of financesFor(student).groups||[])groups.set(g.currency,(groups.get(g.currency)||0)+g.balance);return [...groups].map(([currency,balance])=>money(Math.abs(Math.round(balance*100)/100))+' '+esc(currency)+' '+(balance<0?'لصالح الأبناء':balance>0?'على الأبناء':'متوازن')).join(' · ')||'0';}
function parentChildrenMarkup(){
 const all=students();
 return '<section class="pt-parent-children-page"><header class="pt-parent-hero"><div><small>بوابة ولي الأمر</small><h1>مرحباً بك ولي الأمر '+esc(name(U())||U().username)+'</h1><p>أرصدة جميع الأبناء: <b>'+familyBalancesMarkup(all)+'</b></p></div><span>'+icon('users')+'</span></header><div class="pt-children-grid">'+(all.length?all.map(student=>'<button type="button" class="pt-child-card" data-pt-student="'+esc(student.id)+'">'+(P().avatar?.(student)||icon('user'))+'<span><strong>'+esc(name(student))+'</strong>'+parentBalanceMarkup(student)+'<small>'+esc(className(classId(student))||'الفصل غير محدد')+'</small><em>عرض التبويبات والعمليات ‹</em></span></button>').join(''):empty('لا يوجد أبناء مرتبطون بحسابك. راجع إدارة المدرسة.'))+'</div>'+schoolContactMarkup()+'</section>';
}
function parentChildHome(){
 const student=selected();
 return student?'<section class="pt-student-services-page">'+parentChildHeader(student)+menu()+schoolContactMarkup()+'</section>':parentChildrenMarkup();
}
function parentChildren(){
 state.page='';state.studentId='';P().setSelectedChild?.('');
 P().show?.('home');
}
function selectParentChild(id){
 if(role()!=='parent'||!students().some(x=>same(x.id,id)))return P().notify?.('الطالب غير مرتبط بحسابك.');
 state.studentId=String(id);P().setSelectedChild?.(id);custom('childHome');w.scrollTo?.(0,0);
}
function openNoticeStudent(id,kind){
  if(role()!=='parent'||!students().some(x=>same(x.id,id)))return false;
  state.studentId=String(id);P().setSelectedChild?.(id);
  const topic=String(kind||'').toLowerCase();if(/registrationrequests|online.?registration|تسجيل إلكتروني|طلب تسجيل/.test(topic)){state.financeSection='onlineRequests';custom('onlineRequests');}else if(/onlinepaymentrequests|online.?payment|دفعة بنكية/.test(topic)){state.financeSection='onlineRequests';custom('onlineRequests');}else if(/installment|invoice|payment|finance|fee|قسط|فاتور/.test(topic)){state.financeSection='accountStatement';custom('accountStatement');}else if(/permission|leave.?request|طلب إذن|طلب عذر/.test(topic))openLive('leave');else if(/attendance|absence|leave|غياب|حضور/.test(topic))custom('attendance');else if(/homework|واجب/.test(topic))custom('homework');else if(/grade|result|certificate|درجة|نتيجة|شهادة/.test(topic))openLive('results');else custom('childHome');
  return true;
 }
 function picker(student){return role()==='parent'?parentChildHeader(student):'';}

function sectionTitle(title){if(role()==='parent')return '<div class="sp-section-title pt-page-title"><button type="button" data-pt-route="childHome" class="sp-secondary">رجوع لصفحة الطالب</button><h1>'+esc(title)+'</h1></div>';return '<div class="sp-section-title pt-page-title"><button type="button" data-pt-route="home" class="sp-secondary">رجوع للخدمات</button><h1>'+esc(title)+'</h1></div>';}
function empty(text){return '<div class="sp-empty">'+icon('book')+esc(text)+'</div>';}
function table(headers,body){return '<div class="sp-table-wrap"><table class="sp-table"><thead><tr>'+headers.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';}
function card(title,key,body,tone=''){return '<section class="sp-card pt-detail-card '+tone+'"><div class="sp-card-head"><span class="sp-bubble">'+icon(key)+'</span><h2>'+esc(title)+'</h2></div><div class="sp-card-content">'+body+'</div></section>';}
function portalHome(){
 const root=d.getElementById('schoolPortal'),main=root?.querySelector('.sp-main'),r=profileRole(),account=role();if(!root||!main||!['student','parent','teacher','classHead'].includes(account))return;
 if(r==='parent'){state.page='';state.studentId='';P().setSelectedChild?.('');root.dataset.ptCustom='1';root.dataset.ptParentModern='1';root.dataset.ptParentHome='1';root.dataset.parentView='children';root.removeAttribute('data-pt-modern-detail');main.innerHTML=parentChildrenMarkup();return;}
 state.page='';
 const student=selected(),labels={parent:['بوابة ولي الأمر','خدمات أبنائي','users'],student:['بوابة الطالب','خدماتي المدرسية','award'],teacher:['بوابة المعلم','خدمات المعلم','book'],classHead:['بوابة رئيس الفصل','تحضير طلاب الفصل','clipboard']},entry=labels[r];
 root.dataset.ptCustom='1';root.dataset.ptModernHome='1';root.dataset.ptAccountRole=account;root.dataset.ptParentModern=r==='parent'?'1':'0';root.dataset.ptParentHome=r==='parent'?'1':'0';root.removeAttribute('data-pt-legacy-detail');
 const roleGreeting=r==='student'?'<div class="student-welcome250"><small>بوابة الطالب</small><h1>مرحباً بك أيها الطالب</h1><h2>'+esc(name(student)||name(U())||U().username)+'</h2><div class="student-due250">المتبقي عليك: <b>'+familyBalancesMarkup(student?[student]:[])+'</b></div></div>':r==='teacher'&&w.SchoolTeacherFinance?.greetingMarkup?w.SchoolTeacherFinance.greetingMarkup():r==='parent'?'<small>بوابة ولي الأمر</small><h1>مرحباً بك يا ولي الأمر، '+esc(name(U())||U().username)+'</h1><p>اختر أحد أبنائك لتظهر عملياته وغيابه ورسومه بشكل مستقل.</p>':'<small>'+entry[0]+'</small><h1>'+entry[1]+'</h1><p>اختر التبويب لفتح محتواه في صفحة مستقلة.</p>';
  main.innerHTML='<section class="pt-parent-home pt-role-home pt-role-'+esc(r)+'"><header class="pt-parent-hero"><div>'+roleGreeting+'</div><span>'+icon(entry[2])+'</span></header>'+(r==='parent'?picker(student):'')+menu()+(r==='student'?schoolContactMarkup():'')+'</section>';
}
const parentHome=portalHome;
function invoiceBreakdown313(invoice){const lines=invoice.items||invoice.lines||[];if(!lines.length)return '<small>'+esc(invoice.description||'فاتورة رسوم')+'</small>';const body=lines.map(item=>{const quantity=Number(item.quantity??1),price=Number(item.unitPrice??item.price??item.amount??0),total=Number(item.netTotal??item.total??quantity*price),label=item.name||item.description||(item.type==='book'?'رسوم الكتب':item.isTransport||item.type==='transport'?'رسوم النقل':'رسوم التسجيل / الدراسة');return '<tr><td>'+esc(label)+'</td><td>'+money(quantity)+'</td><td>'+money(price)+'</td><td>'+money(total)+'</td></tr>';}).join('');return '<details class="pt-invoice-details313" open><summary>بنود الفاتورة</summary>'+table(['البند','العدد','سعر الوحدة','المبلغ'],body)+(Number(invoice.discount)>0?'<small>الخصم: '+money(invoice.discount)+'</small>':'')+'<small>الإجمالي النهائي للفاتورة: '+money(invoiceTotal(invoice))+'</small></details>';}
function statementPage(student,withPicker=true){
 if(!student||!permitted('finance'))return empty('عرض المالية موقوف لهذا الحساب؛ اطلب من المدير تفعيل «عرض المالية» في صلاحيات ولي الأمر.');
  const f=financesFor(student),currency=DB().settings?.currency||DB().settings?.currencyName||DB().settings?.baseCurrency||'ر.ي',remaining=f.remaining;
 const summaryGroups=f.groups?.length?f.groups:[{currency,opening:0,total:f.total,paid:f.paid,balance:remaining,rows:[]}],overview=summaryGroups.map(g=>'<div class="pt-summary pt-account-summary" data-currency="'+esc(g.currency)+'">'+(f.openings?.length?'<div><small>المتبقي من الرصيد السابق</small><b>'+money(Math.abs(g.openingRemaining??g.opening))+'</b><span>'+esc(g.currency)+' · '+((g.openingRemaining??g.opening)<0?'للطالب':'على الطالب')+'</span></div>':'')+'<div><small>رسوم السنة الحالية</small><b>'+money(g.total)+'</b><span>'+esc(g.currency)+'</span></div><div><small>صافي السداد الحالي</small><b>'+money(g.paid)+'</b><span>'+esc(g.currency)+'</span></div><div class="pt-due"><small>'+(g.balance<0?'رصيد لصالح الطالب':'المتبقي على الطالب')+'</small><b>'+money(Math.abs(g.balance))+'</b><span>'+esc(g.currency)+'</span></div></div>').join('');
  const invoiceRows=f.invoices.map(x=>{const account=f.invoiceBalances?.[String(x.id)],t=account?.total??invoiceTotal(x),r=account?.remaining??invoiceRemaining(x),transport=transportFor(student,x);return '<tr><td><b>'+esc(x.number||x.id)+'</b><small>'+esc(x.date||'')+'</small>'+invoiceBreakdown313(x)+'</td><td>'+money(t)+'</td><td>'+money(account?.paid??(t-r))+'</td><td>'+money(r)+'</td><td>'+esc([transport?.bus&&('حافلة: '+transport.bus),transport?.route&&('المسار: '+transport.route),transport?.driver&&('السائق: '+transport.driver),transport?.phone&&('الهاتف: '+transport.phone)].filter(Boolean).join(' · ')||'—')+'</td><td>'+esc(x.status==='cancelled'?'ملغاة':'مفتوحة')+'</td></tr>';}).join('')||'<tr><td colspan="6">لا توجد رسوم مسجلة.</td></tr>';
 const plans=(DB().v12?.installmentPlans||[]).filter((p,index,list)=>p.active!==false&&f.invoices.some(x=>same(x.id,p.invoiceId))&&list.findIndex(x=>same(x.id,p.id))===index),planRows=plans.flatMap(plan=>{const invoice=f.invoices.find(x=>same(x.id,plan.invoiceId)),state=w.SchoolInstallments250?.status?.(DB(),plan);return (state?.active?state.rows:plan.schedule||[]).slice().sort((a,b)=>String(a.dueDate||'').localeCompare(String(b.dueDate||''))).map(row=>'<tr><td>'+esc(invoice?.number||invoice?.id||'')+'</td><td>'+esc(row.term||'قسط')+'</td><td>'+esc(row.dueDate||'')+'</td><td>'+money(num(row.amountCents)/100)+'</td><td>'+money(num(row.remainingCents??row.amountCents)/100)+'</td><td>'+esc(row.status==='paid'?'مسدد':row.status==='due'?'مستحق':'قادم')+'</td></tr>');}).join('');
  const openingRows=(f.openingDetails||f.openings||[]).map(x=>'<tr><td>'+esc(name(rows('years').find(y=>same(y.id,x.sourceYearId)))||x.sourceYearId||'السنة السابقة')+'</td><td>'+esc(x.side==='credit'?'دائن للطالب':'مدين على الطالب')+'</td><td>'+money(x.amount)+'</td><td>'+money(x.settled||0)+'</td><td>'+money(x.remaining??x.amount)+'</td><td>'+esc(x.currency||f.currency)+'</td></tr>').join('');
  const adjustmentRows=(f.adjustments||[]).map(x=>'<tr><td>'+esc(x.number)+'</td><td>'+esc(x.date)+'</td><td>'+esc(x.side==='credit'?'تسوية دائنة':'تسوية مدينة')+'</td><td>'+money(x.amount)+'</td><td>'+money(x.settled)+'</td><td>'+money(x.remaining)+'</td><td>'+esc(x.currency)+'</td></tr>').join('');
  const receiptRows=f.vouchers.map(x=>'<tr><td>'+esc(x.number||x.id)+'</td><td>'+esc(x.date||'')+'</td><td>'+esc(x.type==='payment'?'صرف':'قبض')+'</td><td>'+money(x.receivedAmount??x.amount??x.baseAmount)+' '+esc(x.receivedCurrency||x.currency||f.currency)+'</td><td>'+(x.allocations||[]).map(a=>'<small>'+esc(a.targetType==='opening'?'الرصيد السابق':a.targetType==='adjustment'?'تسوية يدوية '+(f.adjustments?.find(x=>same(x.id,a.targetId))?.number||a.targetId):(f.invoices.find(i=>same(i.id,a.targetId))?.number||a.targetId))+' · '+money(a.amount)+' '+esc(a.currency||x.currency)+'</small>').join('')+'</td><td>'+esc(x.status==='cancelled'?'ملغى':'مرحّل')+'</td></tr>').join('')||'<tr><td colspan="6">لا توجد سندات مرتبطة بهذا الحساب.</td></tr>';
  const movement=(f.groups||[]).map(g=>'<h3 class="pt-account-currency">دفتر الحركة · '+esc(g.currency)+'</h3>'+table(['التاريخ','المرجع','نوع الحركة','البيان / السنة المصدر','عليه','له / سداد','الرصيد'],g.rows.map(x=>'<tr'+(x.sourceYearId?' class="pt-account-opening"':'')+'><td dir="ltr">'+esc(String(x.date||'').slice(0,10)||'—')+'</td><td>'+esc(x.number||x.id||'—')+'</td><td>'+esc(x.type)+'</td><td>'+esc(x.description||'—')+'</td><td>'+money(x.debit)+'</td><td>'+money(x.credit)+'</td><td><b>'+money(Math.abs(x.balance))+'</b> '+(x.balance<0?'له':x.balance>0?'عليه':'متوازن')+'</td></tr>').join('')||'<tr><td colspan="7">لا توجد حركات في السنة الحالية.</td></tr>')).join('');
  const warnings=f.diagnostics?.length?'<p class="pt-account-warning">'+f.diagnostics.map(esc).join('<br>')+'</p>':'',actions='<div class="pt-account-actions"><button type="button" class="sp-primary" data-pt-print-statement="'+esc(student.id)+'">'+icon('clipboard')+' طباعة كشف الحساب</button><span>السنة المفعّلة: '+esc(name(year())||year().id)+' · حتى '+esc(today())+'</span></div>';
  return (withPicker?picker(student):'')+actions+'<section class="pt-account-document">'+card('كشف الحساب — '+name(student),'wallet',overview+warnings,'pt-finance')+(openingRows?card('تفاصيل الرصيد المرحّل','wallet',table(['السنة المصدر','نوع الرصيد','أصل الرصيد','المسدد / المستخدم','المتبقي','العملة'],openingRows)):'')+(adjustmentRows?card('التسويات اليدوية المرتبطة بحساب الطالب','file',table(['مرجع القيد','التاريخ','نوع التسوية','أصل المبلغ','المسدد / المستخدم','المتبقي','العملة'],adjustmentRows)):'')+card('سندات السنة وتوزيع السداد','file',table(['السند','التاريخ','النوع','المبلغ','التوزيع','الحالة'],receiptRows))+card('حركة الحساب والرصيد المتسلسل','clipboard',movement)+card('الفواتير الجديدة وتفاصيل النقل','file',table(['الفاتورة','الإجمالي','المدفوع','المتبقي','النقل والسائق','الحالة'],invoiceRows))+(plans.length?card('جدول الأقساط حسب سياسة الرسوم','calendar',table(['الفاتورة','الفصل','الاستحقاق','القسط','المتبقي','الحالة'],planRows)):'')+'</section>';
}
function printStatement(studentId){
 const student=students().find(x=>same(x.id,studentId));if(!student||!permitted('finance')||C()?.yearClosed?.(DB()))throw Error('كشف الحساب خارج صلاحية المستخدم أو السنة مقفلة.');
 const body=statementPage(student,false),html='<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كشف حساب '+esc(name(student))+'</title><style>@page{size:A4 portrait;margin:12mm}*{box-sizing:border-box}body{font-family:Tajawal,Tahoma,Arial,sans-serif;color:#111;background:#fff;font-size:12px}header{text-align:center;border-bottom:2px solid #123e65;padding-bottom:10px;margin-bottom:12px}h1{font-size:21px;margin:4px}h2{font-size:16px}h3{font-size:13px}.pt-account-actions,.sp-bubble{display:none}.sp-card{margin-bottom:14px}.pt-summary{display:flex;gap:8px}.pt-summary>div{flex:1;border:1px solid #b8cbdc;padding:8px;display:grid;gap:4px}.pt-summary b{font-size:18px}.sp-table-wrap{overflow:visible}table{width:100%;border-collapse:collapse;font-size:10px}thead{display:table-header-group}th,td{border:1px solid #9aafbf;padding:6px;text-align:right;overflow-wrap:anywhere}th{background:#e9f2f8}tr{break-inside:avoid}.pt-account-opening{background:#eef8f1}.pt-account-warning{border:1px solid #d6a752;padding:8px}.sp-card-head h2{margin:8px 0}.sp-table small{display:block}.pt-account-currency{margin-top:12px}</style></head><body><header><h1>'+esc(DB().settings?.schoolName||'المدرسة')+'</h1><h2>كشف حساب الطالب '+esc(name(student))+'</h2><p>السنة: '+esc(name(year())||year().id)+' · ولي الأمر: '+esc(name(U())||U().username)+' · تاريخ الكشف: '+esc(today())+'</p></header>'+body+'<footer>الرصيد السابق مرجع من السنة المقفلة؛ لا يعيد عرض عملياتها أو يكرر رسومها.</footer></body></html>';
 if(w.SchoolPrint?.html)return w.SchoolPrint.html(html,'كشف حساب '+name(student));
 if(w.SchoolErp?.print)return w.SchoolErp.print(html,'كشف حساب '+name(student));
 throw Error('خدمة الطباعة غير متاحة على هذا الجهاز.');
}
function registrationFinancePage(student){
 if(!student)return empty('لا يوجد طالب مرتبط بالحساب.');
 const sections=[['accountStatement','كشف الحساب','wallet'],['onlinePayment','تسجيل دفعة بنكية','wallet'],['onlineRequests','طلباتي','clipboard'],['onlineRegistration','التسجيل لطالب سابق','users']];
 return '<nav class="pt-family-finance-tabs pt-family-finance-launcher" aria-label="التسجيل والعمليات المالية">'+sections.map(x=>'<button type="button" data-pt-finance-section="'+x[0]+'"><span>'+icon(x[2])+'</span><b>'+x[1]+'</b></button>').join('')+'</nav>';
}
function lessonsPage(student){
 const plans=lessonsFor(student),homeworks=homeworkFor(student),now=today(),todayPlans=plans.filter(x=>x.date===now),upcoming=plans.filter(x=>x.date>now).slice(0,12),tasks=homeworks.filter(x=>!x.dueDate||x.dueDate>=now).slice(0,20);
 const planRows=list=>list.length?'<div class="pt-rows">'+list.map(x=>'<article><b>'+esc(x.title||x.lesson||'درس دراسي')+'</b><small>'+esc(subject(x.subjectId))+(x.date?' · '+esc(x.date):'')+(x.objectives?' · '+esc(x.objectives):'')+'</small></article>').join('')+'</div>':empty('لا توجد دروس منشورة لهذه الفترة.');
 const taskRows=tasks.length?'<div class="pt-rows">'+tasks.map(x=>'<article><b>'+esc(x.title||x.description||x.content||'واجب دراسي')+'</b><small>'+esc(subject(x.subjectId))+(x.dueDate?' · التسليم: '+esc(x.dueDate):'')+'</small></article>').join('')+'</div>':empty('لا توجد واجبات منشورة حالياً.');
 return picker(student)+card('دروس اليوم','book',planRows(todayPlans),'pt-teal')+card('الدروس القادمة','calendar',planRows(upcoming))+card('الواجبات والمراجعة','clipboard',taskRows,'pt-gold');
}
function homeworkPage(student){
 const day=state.homeworkDate||today(),classKey=classId(student),assigned=rows('classSubjects').filter(x=>active(x)&&same(x.classId,classKey)&&inYear(x)),lessons=lessonsFor(student).filter(x=>String(x.date||'').slice(0,10)===day),tasks=homeworkFor(student).filter(x=>String(x.date||x.lessonDate||x.dueDate||x.createdAt||'').slice(0,10)===day),submissions=rows('homeworkSubmissions'),subjectIds=[...new Set(assigned.concat(lessons,tasks).map(x=>String(x.subjectId||'')).filter(Boolean))];
 const daily=subjectIds.length?table(['المادة','عنوان الدرس','الواجب','الملاحظة','التسليم'],subjectIds.map(id=>{const plan=lessons.find(x=>same(x.subjectId,id)),work=tasks.find(x=>same(x.subjectId,id)),submission=work&&submissions.find(x=>same(x.homeworkId||x.taskId,work.id)&&same(x.studentId,student?.id));return '<tr><td><b>'+esc(subject(id)||id)+'</b></td><td>'+esc(plan?.title||plan?.lesson||'لا يوجد')+'</td><td>'+esc(work?.description||work?.content||work?.title||plan?.homework||'لا يوجد')+'</td><td>'+esc(work?.note||work?.instructions||plan?.note||'—')+'</td><td>'+esc(!work?'—':submission?.received===true||/تم التسليم/.test(String(submission?.status||''))?'تم التسليم':'لم يسلم')+'</td></tr>';}).join('')):empty('لا توجد مواد أو واجبات منشورة لهذا اليوم.');
 const controls='<div class="pt-homework-date"><label>اليوم والتاريخ <input id="ptHomeworkDate" type="date" value="'+esc(day)+'"></label><button type="button" data-pt-homework-day="-1" aria-label="اليوم السابق">‹</button><button type="button" data-pt-homework-day="1" aria-label="اليوم التالي">›</button></div>';
 return picker(student)+card('جدول الدروس والواجبات اليومي','clipboard',controls+daily,'pt-gold');
}

function attendancePage(student){
 const core=w.SchoolFamilyAttendanceCore,model=core?.model?.(DB(),student,{mode:state.attendanceRange,anchor:state.attendanceAnchor||today()});if(!model)return picker(student)+card('الحضور والغياب','calendar',empty('تعذر تحميل ملخص الحضور.'),'pt-teal');state.attendanceRange=model.mode;state.attendanceAnchor=model.anchor;
 const controls='<div class="pt-attendance-controls"><div><button type="button" data-pt-attendance-range="week" class="'+(model.mode==='week'?'is-active':'')+'">أسبوعي</button><button type="button" data-pt-attendance-range="month" class="'+(model.mode==='month'?'is-active':'')+'">شهري</button></div><button type="button" data-pt-attendance-move="-1" aria-label="الفترة السابقة">‹</button><label>'+esc(model.label)+'<input id="ptAttendanceAnchor" type="'+(model.mode==='week'?'date':'month')+'" value="'+esc(model.input)+'"></label><button type="button" data-pt-attendance-move="1" aria-label="الفترة التالية">›</button></div>';
 const summary='<div class="pt-summary pt-attendance-summary"><div><small>إجمالي الحضور</small><b>'+model.counts.present+'</b><span>'+esc(model.unit)+'</span></div><div class="pt-due"><small>الغياب دون عذر</small><b>'+model.counts.absent+'</b><span>'+esc(model.unit)+'</span></div><div><small>الغياب بعذر</small><b>'+model.counts.excused+'</b><span>'+esc(model.unit)+'</span></div><div><small>التأخر</small><b>'+model.counts.late+'</b><span>'+esc(model.unit)+'</span></div></div>';
 const headers=model.basis==='period'?['التاريخ','اليوم','الحصة / المادة','الحالة','الملاحظة']:['التاريخ','اليوم','الحالة','الملاحظة'],body=model.records.length?table(headers,model.records.map(x=>'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.day||'—')+'</td>'+(model.basis==='period'?'<td>'+(x.period?'الحصة '+esc(x.period)+(x.subject?' · '+esc(x.subject):''):'عذر يوم كامل')+'</td>':'')+'<td><span class="pt-attendance-status is-'+esc(x.kind)+'">'+esc(x.status)+'</span></td><td>'+esc(x.note||'—')+'</td></tr>').join('')):empty('لا توجد سجلات حضور مرحّلة في الفترة المحددة.');
 return picker(student)+card('الحضور والغياب — '+model.label,'calendar',controls+summary,'pt-teal')+card('تفاصيل الفترة المحددة','clipboard',body)+'<p class="pt-inline-note">الإجماليات مبنية على التحضير المرحّل فقط؛ ويُستعاد الحضور من قفل اليوم عندما يحفظ النظام الاستثناءات فقط.</p>';
}function timetablePage(student){
 const core=w.SchoolFamilyScheduleCore,model=core?.model?core.model(DB(),student,today()):null;
 if(!model)return picker(student)+card('الجدول المدرسي','calendar',empty('تعذر تحميل بيانات الجدول المدرسي.'),'pt-teal');
 const summary='<div class="pt-summary pt-schedule-summary"><div><small>الفصل الدراسي المفتوح</small><b>'+esc(model.term)+'</b><span>'+esc(model.yearName||'السنة الحالية')+'</span></div><div><small>الفصل</small><b>'+esc(model.className||'—')+'</b><span>الجدول المنشور فقط</span></div><div><small>الحصص المنشورة</small><b>'+esc(model.periodCount)+'</b><span>حتى '+esc(model.configuredPeriodsPerDay)+' حصص يومياً</span></div><div><small>بداية اليوم الدراسي</small><b dir="ltr">'+esc(model.dayStart)+'</b><span>حسب إعدادات المدرسة</span></div></div>';
 const days=model.days.map(day=>'<details class="pt-schedule-day" open><summary><span>'+esc(day.name)+'</span><small>'+day.lessons.length+' '+(day.lessons.length===1?'حصة':'حصص')+'</small></summary>'+(day.lessons.length?'<div class="pt-day-lessons">'+day.lessons.map(lesson=>'<article><span class="pt-period">الحصة '+esc(lesson.period||'—')+'</span><div><b>'+esc(lesson.subject)+'</b><small>المعلم: '+esc(lesson.teacher)+'</small></div><time dir="ltr">'+esc([lesson.start,lesson.end].filter(Boolean).join(' — ')||'—')+'</time></article>').join('')+'</div>':empty('لا توجد حصة منشورة في هذا اليوم.'))+'</details>').join('');
 const exams=model.exams.length?table(['التاريخ','اليوم','المادة','من','إلى','القاعة / الملاحظات'],model.exams.map(x=>'<tr><td>'+esc(x.date||'—')+'</td><td>'+esc(x.day||'—')+'</td><td>'+esc(x.subject)+'</td><td dir="ltr">'+esc(x.start||'—')+'</td><td dir="ltr">'+esc(x.end||'—')+'</td><td>'+esc(x.room||x.notes||'—')+'</td></tr>').join('')):empty('لا توجد اختبارات منشورة في '+model.term+'.');
 return picker(student)+card('الجدول المدرسي — '+model.term,'calendar',summary,'pt-teal')+card('الأسبوع الدراسي يوماً بيوم','calendar',model.periodCount?'<div class="pt-schedule-week">'+days+'</div>':empty('لم تنشر الإدارة جدول هذا الفصل بعد.'))+card('جدول الاختبارات — '+model.term,'calendar',exams,'pt-gold');
}
function gradesPage(student,results=false){
 const records=[...rows('grades'),...rows('monthlyAssessments')].filter((x,index,list)=>active(x)&&same(x.studentId,student?.id)&&inYear(x)&&list.findIndex(y=>same(y.id,x.id))===index),score=x=>num(x.total??x.score??x.mark??x.final??x.result),complete=records.filter(x=>Number.isFinite(Number(x.total??x.score??x.mark??x.final??x.result))),rating=value=>{const s=w.SchoolCertificateCore?.gradePolicy?.(DB(),year().id)||DB().settings||{};return value>=num(s.gradeExcellent??90)?'ممتاز':value>=num(s.gradeVeryGood??80)?'جيد جداً':value>=num(s.gradeGood??65)?'جيد':value>=num(s.passMark??50)?'مقبول':'راسب';};
 const average=complete.length?Math.round((complete.reduce((sum,x)=>sum+score(x),0)/complete.length)*100)/100:0,termOf=x=>String(x.term||'').includes('الثاني')?'الفصل الثاني':'الفصل الأول',monthOf=x=>x.month||x.monthName||String(x.date||x.createdAt||'').slice(0,7)||'غير محدد';
 const overview='<div class="pt-summary"><div><small>السجلات المنشورة</small><b>'+records.length+'</b><span>درجة</span></div><div><small>المعدل الحالي</small><b>'+money(average)+'</b><span>درجة</span></div><div class="pt-due"><small>التقدير</small><b>'+esc(records.length?rating(average):'—')+'</b><span>حسب إعدادات المدرسة</span></div></div>';
 const monthly=[...new Set(records.map(monthOf))].sort().map(month=>'<h4>'+esc(month)+'</h4>'+table(['المادة','الفصل','الدرجة','التقدير'],records.filter(x=>monthOf(x)===month).map(x=>'<tr><td>'+esc(subject(x.subjectId)||x.subject||'—')+'</td><td>'+esc(termOf(x))+'</td><td>'+money(score(x))+'</td><td>'+esc(x.grade||x.rating||rating(score(x)))+'</td></tr>').join(''))).join('');
 const termBlock=['الفصل الأول','الفصل الثاني'].map(term=>{const list=records.filter(x=>termOf(x)===term),avg=list.length?list.reduce((n,x)=>n+score(x),0)/list.length:0;return '<section class="pt-term-block"><h3>'+term+'</h3><div class="pt-summary"><div><small>المعدل</small><b>'+money(avg)+'</b></div><div><small>التقدير</small><b>'+esc(list.length?rating(avg):'—')+'</b></div></div>'+table(['المادة','الدرجة','التقدير'],list.map(x=>'<tr><td>'+esc(subject(x.subjectId)||x.subject||'—')+'</td><td>'+money(score(x))+'</td><td>'+esc(x.grade||x.rating||rating(score(x)))+'</td></tr>').join(''))+'</section>';}).join('');
 const subjects=[...new Set(records.map(x=>String(x.subjectId||x.subject||'')))].filter(Boolean),annual=subjects.map(id=>{const list=records.filter(x=>String(x.subjectId||x.subject||'')===id),avg=list.length?list.reduce((n,x)=>n+score(x),0)/list.length:0;return '<tr><td>'+esc(subject(id)||list[0]?.subject||'—')+'</td><td>'+money(avg)+'</td><td>'+esc(rating(avg))+'</td></tr>';}).join('');
 return picker(student)+card(results?'النتائج':'الدرجات','grades',overview,'pt-violet')+card('العرض الشهري','calendar',monthly||empty('لا توجد درجات شهرية منشورة.'))+card('الفصلان الدراسيان','file',termBlock)+card('الجدول السنوي الكامل','award',table(['المادة','المعدل السنوي','التقدير'],annual));
}
function recordsPage(student,kind){
 const isBehavior=kind==='behavior',records=isBehavior?behaviorFor(student):notesFor(student),title=isBehavior?'سلوكيات الطالب':'ملاحظات الطالب';
 const body=records.length?'<div class="pt-rows">'+records.map(x=>'<article><div><b>'+esc(x.title||x.category||x.type||(isBehavior?'سجل سلوكي':'ملاحظة'))+'</b><small>'+esc(x.date||x.createdAt||'')+(x.staffName?' · '+esc(x.staffName):'')+'</small></div><p>'+esc(x.note||x.description||x.message||x.details||'—')+'</p></article>').join('')+'</div>':empty(isBehavior?'لا توجد سلوكيات مسجلة لهذا الطالب.':'لا توجد ملاحظات منشورة لهذا الطالب.');
 return picker(student)+card(title,isBehavior?'award':'edit',body,isBehavior?'pt-violet':'pt-teal');
}
function examsPage(student){
 const model=w.SchoolFamilyScheduleCore?.model?.(DB(),student,today()),entries=model?.exams||examsFor(student),body=entries.length?table(['التاريخ','اليوم','المادة','من','إلى','القاعة / الملاحظات'],entries.map(x=>'<tr><td>'+esc(x.date||'—')+'</td><td>'+esc(x.day||'—')+'</td><td>'+esc(x.subject||subject(x.subjectId)||x.title||'—')+'</td><td dir="ltr">'+esc(x.start||'—')+'</td><td dir="ltr">'+esc(x.end||'—')+'</td><td>'+esc(x.room||x.notes||'—')+'</td></tr>').join('')):empty('لا توجد اختبارات منشورة لفصل الطالب في الفصل المفتوح.');
 return picker(student)+card('جدول الامتحانات — '+esc(model?.term||'الفصل المفتوح'),'calendar',body,'pt-gold');
}
function activitiesPage(student){
 const entries=activitiesFor(student),body=entries.length?'<div class="pt-rows">'+entries.map(x=>'<article><div><b>'+esc(x.title||x.name||x.programName||x._source)+'</b><small>'+esc(x._source)+(x.date?' · '+esc(x.date):'')+(x.time?' · '+esc(x.time):'')+'</small></div><p>'+esc(x.description||x.topics||x.content||x.notes||'تم تسجيل النشاط ضمن برنامج المدرسة.')+'</p></article>').join('')+'</div>':empty('لا توجد أنشطة منشورة لهذا الطالب أو الفصل حالياً.');
 return picker(student)+card('الأنشطة والخدمات المدرسية','users',body,'pt-teal');
}
function competitionsPage(student){
 const entries=competitionsFor(student),participations=['competitionEntries','studentCompetitions'].flatMap(key=>rows(key)).filter(x=>active(x)&&same(x.studentId,student?.id)&&inYear(x));
 const body=entries.length?'<div class="pt-rows">'+entries.map(x=>{const participation=participations.find(p=>same(p.competitionId,x.id));return '<article><div><b>'+esc(x.title||x.name||x.subject||'مسابقة مدرسية')+'</b><small>'+esc(x.date||x.startDate||x.createdAt||'')+(x.subjectId?' · '+esc(subject(x.subjectId)):'')+'</small></div><p>'+esc(x.description||x.message||x.details||x.rules||'')+'</p><span class="pt-status">'+esc(participation?(participation.rank||participation.status||'مشارك'):(x.status||'متاحة'))+'</span></article>';}).join('')+'</div>':empty('لا توجد مسابقات منشورة لهذا الطالب أو الفصل حالياً.');
 return picker(student)+card('المسابقات والمشاركات','award',body,'pt-gold');
}
function excellencePage(student){
 const entries=excellenceFor(student),body=entries.length?table(['المادة / المجال','الإنجاز','النتيجة','التاريخ'],entries.map(x=>'<tr><td>'+esc(subject(x.subjectId)||x.subject||x.category||x.field||'تميز عام')+'</td><td>'+esc(x.title||x.award||x.achievement||x.description||(x._source==='grades'?'تفوق دراسي':'إنجاز مسجل'))+'</td><td>'+esc(x.rank||x.rating||(x.percent!=null?Math.round(x.percent)+'%':x.score||'—'))+'</td><td>'+esc(x.date||String(x.createdAt||x.updatedAt||'').slice(0,10)||'—')+'</td></tr>').join('')):empty('لا توجد سجلات تميز أو درجات بنسبة 90٪ فأعلى لهذا الطالب حالياً.');
 return picker(student)+card('التميز والامتياز حسب المادة','grades',body,'pt-violet');
}
function feedbackPage(student){
 const mine=feedbackRows().filter(x=>same(x.userId,U().id)&&(role()!=='parent'||same(x.studentId,student?.id))).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
 const history=mine.length?'<div class="pt-rows">'+mine.map(x=>'<article><div><b>'+esc(x.kind==='suggestion'?'مقترح':'شكوى')+' — '+esc(x.subject||'بدون عنوان')+'</b><small>'+esc(String(x.createdAt||'').slice(0,10))+'</small></div><p>'+esc(x.message||'')+'</p><span class="pt-status">'+esc(x.status||'قيد المراجعة')+'</span>'+(x.response?'<small class="pt-response">رد الإدارة: '+esc(x.response)+'</small>':'')+'</article>').join('')+'</div>':empty('لم ترسل أي شكوى أو مقترح بعد.');
 const select=role()==='parent'&&student?'<input type="hidden" name="studentId" value="'+esc(student.id)+'"><p>الطالب: '+esc(name(student))+'</p>':'';
 const form='<form id="ptFeedbackForm" class="sp-form pt-feedback-form"><label>النوع<select name="kind"><option value="complaint">شكوى</option><option value="suggestion">مقترح</option></select></label>'+select+'<label>العنوان<input name="subject" maxlength="120" required></label><label>التفاصيل<textarea name="message" maxlength="2000" required></textarea></label><p id="ptFeedbackError" class="sp-form-error" role="alert"></p><button type="submit" class="sp-primary">إرسال للإدارة</button></form>';
 return picker(student)+card('إرسال شكوى أو مقترح','bell',form,'pt-violet')+card('طلباتي المرسلة','clipboard',history);
}
function attachmentRows(student){
 const core=w.SchoolStudentAttachments292;if(!student||!core)return [];
 try{return core.visible(DB(),U(),student.id,{includeHistory:false}).filter(row=>row.current!==false&&!row.deletedAt&&['approved','expired','needs_update'].includes(core.effectiveStatus(row)));}catch(_){return [];}
}
function attachmentsPage(student){
 const core=w.SchoolStudentAttachments292,entries=attachmentRows(student);
 if(!core)return picker(student)+card('مرفقات الطالب','clipboard',empty('تعذر تحميل خدمة المرفقات على هذا الجهاز.'));
 const body=entries.length?table(['النوع','الملف','الحالة','تاريخ الرفع','الانتهاء','الإجراء'],entries.map(row=>'<tr><td><b>'+esc(row.typeLabel||row.typeId||'مرفق')+'</b></td><td>'+esc(row.originalName||row.fileName||'ملف مرفق')+'</td><td>'+esc(core.STATUS_LABELS[core.effectiveStatus(row)]||core.effectiveStatus(row))+'</td><td>'+esc(String(row.uploadedAt||'').slice(0,10)||'—')+'</td><td>'+esc(row.expirationDate||'—')+'</td><td><button type="button" class="sp-primary" data-pt-attachment="'+esc(row.id)+'">فتح آمن</button></td></tr>').join('')):empty('لا توجد مرفقات معتمدة متاحة لهذا الطالب حالياً.');
 return picker(student)+card('مرفقات الطالب الخاصة','clipboard','<p class="sp-note">لا تُعرض الملفات إلا للحساب المرتبط بالطالب، ويفحص النظام الصلاحية مرة أخرى عند الفتح.</p>'+body,'pt-violet');
}
function transportPage(student){
 const core=w.SchoolTransportManagement292Core;if(!core||!student)return picker(student)+card('النقل المدرسي','users',empty('خدمة النقل غير متاحة على هذا الجهاز.'));
 let model;try{model=core.portalSnapshot(DB(),U(),student.id,year().id);}catch(error){return picker(student)+card('النقل المدرسي','users',empty(error.message||'بيانات النقل خارج نطاق الحساب.'));}
 const assignment=model.assignment,route=model.route,vehicle=model.vehicle,driver=model.driver,trip=model.trip,events=model.events||[],gps=model.gps;
 const summary=assignment?'<div class="pt-summary"><div><small>المسار</small><b>'+esc(route?.name||'—')+'</b><span>'+esc(route?.code||'')+'</span></div><div><small>المركبة</small><b>'+esc(vehicle?.name||'—')+'</b><span>'+esc(vehicle?.plate||'')+'</span></div><div><small>نوع الاشتراك</small><b>'+esc(assignment.subscriptionType||'ذهاب وعودة')+'</b><span>'+esc(assignment.status||'active')+'</span></div><div><small>السائق</small><b>'+esc(driver?.name||'—')+'</b><span>'+esc(driver?.phone||'الهاتف مخفي حسب سياسة المدرسة')+'</span></div></div>':empty(model.request?'حالة الطلب الحالية: '+(model.request.status||'قيد المراجعة'):'لا يوجد اشتراك نقل فعال لهذا الطالب.');
 const tripBlock=trip?'<div class="pt-summary"><div><small>الرحلة النشطة</small><b>'+esc(trip.number||trip.id)+'</b><span>'+esc(trip.direction==='return'?'عودة':'صباح')+'</span></div><div><small>الحالة</small><b>'+esc(trip.status)+'</b><span>'+esc(trip.delayReason||trip.emergencyReason||'')+'</span></div></div>'+(gps?'<div class="sp-note"><b>آخر موقع مصرح:</b> '+esc(gps.latitude)+', '+esc(gps.longitude)+' · '+esc(String(gps.deviceAt||'').replace('T',' ').slice(0,16))+'</div>':''):empty('لا توجد رحلة نشطة الآن.');
 const history=events.length?table(['الوقت','الحدث','المحطة','الملاحظة'],events.slice().reverse().map(row=>'<tr><td>'+esc(String(row.deviceAt||'').replace('T',' ').slice(0,16))+'</td><td>'+esc(row.type)+'</td><td>'+esc(rows('routeStops292').find(stop=>same(stop.id,row.stopId))?.name||'—')+'</td><td>'+esc(row.notes||'—')+'</td></tr>').join('')):empty('لا توجد أحداث مسجلة للرحلة الحالية.');
 const routes=rows('routes').filter(x=>active(x)&&(!x.yearId||same(x.yearId,year().id))),stops=rows('routeStops292').filter(active),requestAllowed=model.policy?.parentRequests&&!assignment&&!['pending','waitlisted','approved'].includes(String(model.request?.status||'')),form=requestAllowed?'<form id="ptTransportRequest" class="sp-form"><input type="hidden" name="studentId" value="'+esc(student.id)+'"><label>المسار<select name="routeId" required><option value="">اختر المسار</option>'+routes.map(row=>'<option value="'+esc(row.id)+'">'+esc(row.name||row.code||row.id)+'</option>').join('')+'</select></label><label>المحطة<select name="stopId"><option value="">تحددها الإدارة لاحقاً</option>'+stops.map(row=>'<option value="'+esc(row.id)+'" data-route="'+esc(row.routeId)+'">'+esc(row.name)+'</option>').join('')+'</select></label><label>نوع الاشتراك<select name="subscriptionType"><option value="roundTrip">ذهاب وعودة</option><option value="morning">صباح فقط</option><option value="return">عودة فقط</option></select></label><label>ملاحظات<textarea name="notes" maxlength="500"></textarea></label><p id="ptTransportError" class="sp-form-error"></p><button type="submit" class="sp-primary">إرسال طلب النقل</button></form>':'';
 return picker(student)+card('اشتراك النقل المدرسي','users',summary,'pt-teal')+card('الرحلة الحالية','calendar',tripBlock,'pt-gold')+card('سجل الصعود والنزول','clipboard',history)+(form?card('طلب خدمة النقل','edit',form,'pt-violet'):'');
}
function pageBody(page,student){
 if(role()==='parent'&&page==='childHome')return parentChildHome();
 if(role()==='parent'&&!student)return parentChildrenMarkup();
 if(page==='registrationFinance')return registrationFinancePage(student);
 if(profileRole()==='teacher'&&['developmentManage','behavior','activities'].includes(page)&&w.SchoolTeacherWorkV67?.markup)return w.SchoolTeacherWorkV67.markup(page==='activities'?'activity':'behavior');
  if(profileRole()==='teacher'&&w.SchoolTeacherInlineServices?.handles?.(page))return w.SchoolTeacherInlineServices.page(page);
 if(page==='accountStatement')return statementPage(student);
 if(page==='todayLessons')return lessonsPage(student);
 if(page==='homework')return homeworkPage(student);
 if(page==='attendance')return attendancePage(student);
 if(page==='notes'||page==='behavior')return recordsPage(student,page);
 if(page==='exams')return examsPage(student);
 if(page==='activities')return activitiesPage(student);
 if(page==='competitions')return competitionsPage(student);
 if(page==='excellence')return excellencePage(student);
 if(page==='timetable')return timetablePage(student);
 if(page==='grades')return gradesPage(student);
 if(page==='results')return gradesPage(student,true);
 if(page==='feedback')return feedbackPage(student);
 if(page==='attachments')return attachmentsPage(student);
 if(page==='transport')return transportPage(student);
 if(['onlineRegistration','onlinePayment','onlineRequests'].includes(page))return picker(student)+(w.SchoolOnlineRegistrationUI275?.renderParent?.(page,student)||empty('خدمة التسجيل غير متاحة على هذا الجهاز.'));
  if(page==='teacherOperations')return w.SchoolTeacherFinance?.operationsMarkup?.()||empty('تعذر تحميل عمليات المعلم.');
  if(page==='teacherSalary')return w.SchoolTeacherFinance?.salaryMarkup?.()||empty('تعذر تحميل كشف راتب المعلم.');
 return '';
}
function syncLiveStudent(){
 if(role()!=='parent'||!state.studentId)return;
 const child=[...d.querySelectorAll('#schoolPortal [data-sp="child"]')].find(x=>same(x.dataset.id,state.studentId));
 if(child&&!child.classList.contains('is-active'))child.click();
}
function openLive(page){
 if(page==='timetable'&&['parent','student'].includes(profileRole()))return custom(page);
 if(role()==='parent'){if(!selected()&&!['request','password','notifications'].includes(page))return parentChildren();if(selected())P().setSelectedChild?.(state.studentId);}
 const portal=P(),target=livePages[page];if(!target||!portal.show)return;
 // Use the portal's real pages; no data is copied, changed, or calculated here.
 d.getElementById('schoolPortal')?.removeAttribute('data-pt-parent-home');
 state.page='live:'+page;portal.show(target);
 const root=d.getElementById('schoolPortal');if(root){root.dataset.ptCustom='1';root.dataset.ptModernDetail='1';if(role()==='parent'){root.dataset.ptParentModern='1';syncLiveStudent();}}
}
function custom(page){
 if(role()==='parent'){if(!selected())return parentChildren();P().setSelectedChild?.(state.studentId);}
 const portal=P();if(!portal.show)return;
 d.getElementById('schoolPortal')?.removeAttribute('data-pt-parent-home');
 const previous=state.page,restoreScroll=previous===page,scrollX=w.scrollX||0,scrollY=w.scrollY||0;state.page=page;portal.show('detail:'+page);
 const root=d.getElementById('schoolPortal'),main=root?.querySelector('.sp-main');if(!root||!main)return;
 root.dataset.ptCustom='1';root.dataset.ptModernDetail='1';if(role()==='parent'){root.dataset.ptParentModern='1';root.dataset.ptParentHome='0';root.dataset.parentView=page==='childHome'?'services':'detail';}
 const student=selected(),titles={registrationFinance:'التسجيل والعمليات المالية',accountStatement:'كشف الحساب',todayLessons:'خطة اليوم والتحضير والإشعارات',homework:'الواجبات',attendance:'الغياب والأعذار',transport:'النقل المدرسي',attachments:'مرفقات الطالب',notes:'ملاحظات الطالب',behavior:'سلوكيات الطالب',activities:'الأنشطة المدرسية',competitions:'المسابقات',excellence:'التميز حسب المادة',exams:'جدول الامتحانات',timetable:'الجدول المدرسي',grades:'الدرجات',results:'النتائج',feedback:'الشكاوى والمقترحات',onlineRegistration:'التسجيل للعام الجديد',onlinePayment:'تسجيل دفعة بنكية',onlineRequests:'طلباتي',teacherOperations:'عملياتي',teacherSalary:'كشف راتبي',developmentManage:'النشاط والسلوك',notifications:'الإشعارات'},financeDetail=['accountStatement','onlineRegistration','onlinePayment','onlineRequests'].includes(page),title=financeDetail?'<div class="sp-section-title pt-page-title"><button type="button" data-pt-route="registrationFinance" class="sp-secondary">رجوع للخدمات المالية</button><h1>'+esc(titles[page])+'</h1></div>':sectionTitle(titles[page]||'خدماتي');
 main.innerHTML=(role()==='parent'&&page==='childHome'?'':title)+pageBody(page,student);if(profileRole()==='teacher')w.SchoolTeacherTools?.enhance?.(page);if(restoreScroll)w.requestAnimationFrame?.(()=>w.scrollTo(scrollX,scrollY));
 root.querySelectorAll('.sp-nav button').forEach(x=>x.classList.toggle('is-active',x.dataset.sp==='home'));
 root.querySelector('.sp-nav [data-sp="home"]')?.setAttribute('aria-current','page');
}
function saveFeedback(form){
 const error=d.getElementById('ptFeedbackError'),data=new FormData(form),message=String(data.get('message')||'').trim(),subject=String(data.get('subject')||'').trim();
 if(!subject||!message){error.textContent='اكتب عنواناً وتفاصيل الطلب.';return;}
 const db=DB();db.v12=db.v12||{};const list=db.v12.portalFeedback=db.v12.portalFeedback||[];
 const studentId=String(data.get('studentId')||''),record={id:'FB-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),kind:data.get('kind')==='suggestion'?'suggestion':'complaint',subject,message,studentId,userId:U().id,guardianId:U().guardianId||'',staffId:U().staffId||U().teacherId||'',yearId:year().id,status:'قيد المراجعة',createdAt:new Date().toISOString()};
 list.unshift(record);
 try{if(typeof P().enqueue==='function')P().enqueue('portalFeedback',record);else if(typeof w.saveDb==='function'&&w.saveDb('إرسال شكوى أو مقترح')===false)throw Error('تعذر حفظ الطلب على هذا الجهاز.');}
 catch(error){
  // Do not discard a parent request merely because a sync attempt starts while
  // the device is offline. The local history remains visible to its sender.
  try{if(typeof w.saveDb==='function'&&w.saveDb('حفظ شكوى أو مقترح بانتظار المزامنة')!==false){P().notify?.('تم حفظ الطلب على الجهاز وسيُرسل تلقائياً عند عودة المزامنة.');custom('feedback');return;}}catch(_){}
  list.shift();throw error;
 }
 P().notify?.('تم حفظ الطلب وإرساله ضمن عمليات المزامنة.');custom('feedback');
}
function admin(){return !!w.SchoolWorkspaceCore?.admin?.(U());}
let adminFeedbackKind='all',feedbackSaving451=false,feedbackOwner451=null,feedbackUser451=null;
const feedbackSelection451=new Set(),feedbackStatuses451=['قيد المراجعة','تم الحل','مرفوض'];
function adminFeedback451(kind=adminFeedbackKind){return feedbackRows().filter(x=>kind==='all'||x.kind===kind).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));}
function feedbackSelectionScope451(){
 if(feedbackOwner451!==DB()||feedbackUser451!==U()){feedbackSelection451.clear();feedbackOwner451=DB();feedbackUser451=U();}
 const live=new Set(adminFeedback451().map(x=>String(x.id)));for(const id of feedbackSelection451)if(!live.has(id))feedbackSelection451.delete(id);
}
function showAdmin(kind=adminFeedbackKind){
 if(!admin())throw Error('هذه الشاشة متاحة لمدير النظام فقط.');
 kind=['all','complaint','suggestion'].includes(kind)?kind:'all';if(kind!==adminFeedbackKind)feedbackSelection451.clear();adminFeedbackKind=kind;feedbackSelectionScope451();
 const list=adminFeedback451(),title=kind==='suggestion'?'صندوق المقترحات':kind==='complaint'?'صندوق الشكاوى':'الشكاوى والمقترحات',studentName=id=>name(rows('students').find(x=>same(x.id,id)))||'عام';
 const body='<section class="sw-page pt-admin-page"><header class="sw-hero"><h2>'+esc(title)+'</h2><p>متابعة الطلبات الواردة من الطلاب وأولياء الأمور والمعلمين.</p></header><section class="sw-card"><div class="sw-toolbar"><b>إجمالي الطلبات: '+list.length+'</b><span>المحدد: '+feedbackSelection451.size+'</span><button type="button" data-pt-admin="select-all" '+(!list.length||feedbackSaving451?'disabled':'')+'>تحديد الكل</button><button type="button" data-pt-admin="clear-selection" '+(!feedbackSelection451.size||feedbackSaving451?'disabled':'')+'>إلغاء التحديد</button><button type="button" data-pt-admin="delete-selected" class="sw-danger" '+(!feedbackSelection451.size||feedbackSaving451?'disabled':'')+'>حذف المحدد</button><button type="button" data-pt-admin="delete-all" class="sw-danger" '+(!list.length||feedbackSaving451?'disabled':'')+'>حذف الكل</button><button type="button" data-pt-admin="refresh">تحديث</button></div><div class="sw-table"><table><thead><tr><th>تحديد</th><th>النوع</th><th>الموضوع</th><th>صاحب الطلب</th><th>الطالب</th><th>التاريخ</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>'+list.map(x=>'<tr><td><input type="checkbox" data-pt-feedback-select="'+esc(x.id)+'" aria-label="تحديد '+esc(x.subject||'الطلب')+'" '+(feedbackSelection451.has(String(x.id))?'checked':'')+' '+(feedbackSaving451?'disabled':'')+'></td><td>'+esc(x.kind==='suggestion'?'مقترح':'شكوى')+'</td><td><b>'+esc(x.subject)+'</b><small>'+esc(x.message)+'</small></td><td>'+esc(name(rows('users').find(u=>same(u.id,x.userId)))||x.userId||'—')+'</td><td>'+esc(studentName(x.studentId))+'</td><td>'+esc(String(x.createdAt||'').slice(0,10))+'</td><td>'+esc(x.status||'قيد المراجعة')+'</td><td><button type="button" data-pt-admin="answer" data-id="'+esc(x.id)+'" '+(feedbackSaving451?'disabled':'')+'>رد / تحديث</button></td></tr>').join('')+(list.length?'':'<tr><td colspan="8" class="sw-empty">لا توجد طلبات حتى الآن.</td></tr>')+'</tbody></table></div></section></section>';
 w.closeDrawer?.();w.setContent?.(title,body);
}
function feedbackMutation451(record,values){
 const prior=Object.fromEntries(Object.keys(values).map(key=>[key,{exists:Object.hasOwn(record,key),value:record[key]}]));Object.assign(record,values);
 return()=>{if(Object.entries(values).every(([key,value])=>record[key]===value))for(const [key,old]of Object.entries(prior)){if(old.exists)record[key]=old.value;else delete record[key];}};
}
async function commitFeedback451(label,mutate){
 if(feedbackSaving451)return false;if(!admin())throw Error('هذه العملية متاحة لمدير النظام فقط.');
 const database=DB(),owner=U();feedbackSaving451=true;let rollback=null,committed=false;
 try{
  rollback=mutate(database,owner);
  const persist=async()=>{if(typeof w.saveDb!=='function'||await w.saveDb(label)===false)throw Error('تعذر حفظ التغيير على الجهاز.');};
  if(typeof w.SchoolAutoSync?.commitLocal327==='function'){const proof=await w.SchoolAutoSync.commitLocal327(persist);if(w.__schoolNativeHost&&!proof)throw Error('لم يكتمل تأكيد الحفظ المحلي.');}else{await persist();await w.SchoolOfflineData?.committed?.();}
  committed=true;feedbackSaving451=false;if(DB()===database&&U()===owner){feedbackSelection451.clear();w.SchoolOfficeSync?.saved?.(label);showAdmin();}return true;
 }catch(error){if(!committed)rollback?.();throw error;}finally{feedbackSaving451=false;}
}
async function updateFeedback451(id,response,status){
 const value=String(response||'').trim();if(value.length>2500)throw Error('رد الإدارة يجب ألا يتجاوز 2500 حرف.');if(!feedbackStatuses451.includes(status))throw Error('اختر حالة صحيحة للطلب.');
 return commitFeedback451('تحديث شكوى أو مقترح',(database,owner)=>{const record=feedbackRows().find(x=>same(x.id,id));if(!record)throw Error('الطلب غير موجود أو حُذف.');if(!vrows('portalFeedback').includes(record))throw Error('يلزم مزامنة سجل الطلب القديم قبل تحديثه.');return feedbackMutation451(record,{response:value,status,updatedAt:new Date().toISOString(),updatedBy:owner.id});});
}
async function deleteFeedback451(all=false){
 feedbackSelectionScope451();if(!admin())throw Error('هذه العملية متاحة لمدير النظام فقط.');
 const selected=adminFeedback451().filter(row=>all||feedbackSelection451.has(String(row.id)));if(!selected.length)return false;
 if(!w.confirm?.('حذف '+selected.length+' '+(adminFeedbackKind==='suggestion'?'مقترح':adminFeedbackKind==='complaint'?'شكوى':'طلب')+' من الصندوق؟ سيبقى سجل التدقيق محفوظًا.'))return false;
 return commitFeedback451('حذف شكاوى أو مقترحات',(database,owner)=>{
  if(selected.some(row=>row.deletedAt||!vrows('portalFeedback').includes(row)))throw Error('تغيّرت قائمة الطلبات؛ حدّث الصندوق وأعد الاختيار.');
  const at=new Date().toISOString(),ids=selected.map(row=>String(row.id)).sort(),undo=selected.map(row=>feedbackMutation451(row,{deletedAt:at,deletedBy:owner.id,updatedAt:at,updatedBy:owner.id}));
  database.v12=database.v12||{};const hadLedger=Array.isArray(database.v12.operationLedger),ledger=database.v12.operationLedger=hadLedger?database.v12.operationLedger:[],entry={id:'FEEDBACK451-delete-'+at+'-'+String(owner.id),kind:'portalFeedbackLifecycle451',action:'delete',table:'v12.portalFeedback',userId:owner.id,at,after:{ids,count:ids.length}};ledger.push(entry);
  return()=>{undo.forEach(fn=>fn());const index=ledger.indexOf(entry);if(index>=0)ledger.splice(index,1);if(!hadLedger&&database.v12.operationLedger===ledger&&!ledger.length)delete database.v12.operationLedger;};
 });
}
function answer(id){
 if(!admin()||feedbackSaving451)return;const record=feedbackRows().find(x=>same(x.id,id));if(!record)return;d.getElementById('ptFeedbackAnswer451')?.remove();
 const database=DB(),owner=U(),mask=d.createElement('div');mask.id='ptFeedbackAnswer451';mask.className='sw-dialog';mask.innerHTML='<section role="dialog" aria-modal="true" aria-label="رد الإدارة"><h2>'+esc(record.subject||'رد الإدارة')+'</h2><form><label>رد الإدارة<textarea name="response" maxlength="2500">'+esc(record.response||'')+'</textarea></label><label>حالة الطلب<select name="status">'+feedbackStatuses451.map(status=>'<option '+(status===(record.status||'قيد المراجعة')?'selected':'')+'>'+esc(status)+'</option>').join('')+'</select></label><p role="alert"></p><button type="submit" class="sw-primary">حفظ الرد والحالة</button><button type="button" data-pt-close-answer>إلغاء</button></form></section>';d.body.appendChild(mask);mask.querySelector('[data-pt-close-answer]').onclick=()=>mask.remove();
 mask.querySelector('form').onsubmit=async event=>{event.preventDefault();const form=event.target,button=form.querySelector('[type="submit"]');button.disabled=true;try{if(DB()!==database||U()!==owner)throw Error('تغيّرت جلسة المستخدم؛ أعد فتح الطلب.');const data=new FormData(form);if(await updateFeedback451(id,data.get('response'),data.get('status'))){mask.remove();w.toast?.('حُفظ الرد والحالة وجُهّزا للمزامنة.');}}catch(error){mask.querySelector('[role="alert"]').textContent=error.message||String(error);}finally{button.disabled=false;}};mask.querySelector('textarea').focus();
}
function afterPortalAction(action){if(!['transportStaff509','home','dailyPlan','leave','request','timetable','notifications','password','grades','homework','homeworkScores','attendance','results'].includes(action))return;const root=d.getElementById('schoolPortal');if(action==='home'){state.page='';root?.removeAttribute('data-pt-custom');return;}state.page='legacy:'+action;root?.removeAttribute('data-pt-parent-home');root?.setAttribute('data-pt-custom','1');root?.setAttribute('data-pt-legacy-detail','1');}
d.addEventListener('click',async event=>{
 const statement=event.target.closest('[data-pt-print-statement]');if(statement){event.preventDefault();event.stopImmediatePropagation();try{return printStatement(statement.dataset.ptPrintStatement);}catch(error){P().notify?.(error.message||String(error));return;}}
 const attachment=event.target.closest('[data-pt-attachment]');if(attachment){event.preventDefault();event.stopPropagation();try{await w.SchoolStudentFiles?.openAttachment?.(attachment.dataset.ptAttachment);}catch(error){P().notify?.(error.message||String(error));}return;}
 const financeSection=event.target.closest('[data-pt-finance-section]');if(financeSection){event.preventDefault();event.stopPropagation();state.financeSection=financeSection.dataset.ptFinanceSection;return custom(state.financeSection);}
 if(role()==='parent'){
  const child=event.target.closest('[data-pt-student],#schoolPortal [data-sp="child"]');
  if(child){event.preventDefault();event.stopImmediatePropagation();return selectParentChild(child.dataset.ptStudent||child.dataset.id);}
  const back=event.target.closest('[data-pt-route="children"],[data-pt-route="home"],#schoolPortal [data-sp="home"]');
  if(back){event.preventDefault();event.stopImmediatePropagation();return parentChildren();}
  const home=event.target.closest('[data-pt-route="childHome"]');
  if(home){event.preventDefault();event.stopImmediatePropagation();return selected()?custom('childHome'):parentChildren();}
 }
 const route=event.target.closest('[data-pt-route]');if(route){event.preventDefault();event.stopPropagation();const value=route.dataset.ptRoute,view=profileRole();if(value==='registrationReview'||value==='paymentReview')return w.go?.(value==='registrationReview'?'onlineRegistrationReview275':'onlinePaymentReview275');if(value==='home'){state.page='';return P().show?.('home');}if(role()==='classHead'&&view==='classHead'&&value!=='attendance'){w.toast?.('هذه الشاشة مخصصة لتحضير طلاب الفصل فقط.');return;}if(value==='appearance')return w.SchoolAppearance?.openPersonal?.();if(view==='teacher'&&['behavior','activities'].includes(value))return custom(value);if(['parent','student'].includes(role())&&['attendance','transport'].includes(value))return custom(value);if(view==='teacher'&&['homework','homeworkScores','attendance','grades','timetable'].includes(value)){const key=value==='attendance'?'attendanceResponsibleId':['homework','homeworkScores'].includes(value)?'homeworkResponsibleId':'';const assigned=key&&DB().settings?.[key];if(role()!=='classHead'&&assigned&&!same(assigned,U().id)){w.toast?.('هذه الصلاحية مخصصة للمستخدم الذي حددته إدارة المدرسة.');return;}return openLive(value);}if(view==='teacher'&&w.SchoolTeacherInlineServices?.handles?.(value))return custom(value);if(view==='teacher'&&value==='developmentManage')return custom(value);if(value==='developmentManage')return w.go?.('studentDevelopmentV17');if(value==='timetable'&&['parent','student'].includes(view))return custom('timetable');if(['accountStatement','onlineRegistration','onlinePayment','onlineRequests'].includes(value)){state.financeSection=value;return custom(value);}if(livePages[value])return openLive(value);if(['registrationFinance','transport','attachments','notes','behavior','activities','competitions','excellence','exams','feedback','teacherOperations','teacherSalary'].includes(value))return custom(value);state.page='legacy:'+value;P().show?.(value);return;}
 const pupil=event.target.closest('[data-pt-student]');if(pupil){event.preventDefault();state.studentId=pupil.dataset.ptStudent;if(!state.page)return P().show?.('home');const current=String(state.page||'').replace(/^(live:|legacy:)/,'');return role()==='parent'&&current==='attendance'?custom('attendance'):livePages[current]?openLive(current):custom(current||'notes');}
 const action=event.target.closest('[data-pt-admin]');if(action){event.preventDefault();if(action.dataset.ptAdmin==='answer')return answer(action.dataset.id);if(action.dataset.ptAdmin==='refresh')return showAdmin();if(!admin()||feedbackSaving451)return;if(action.dataset.ptAdmin==='select-all'){feedbackSelectionScope451();adminFeedback451().forEach(row=>feedbackSelection451.add(String(row.id)));return showAdmin();}if(action.dataset.ptAdmin==='clear-selection'){feedbackSelection451.clear();return showAdmin();}if(['delete-selected','delete-all'].includes(action.dataset.ptAdmin))return deleteFeedback451(action.dataset.ptAdmin==='delete-all').catch(error=>{w.toast?.(error.message||String(error));showAdmin();});}
 const portalAction=event.target.closest('#schoolPortal [data-sp]');if(portalAction){if(portalAction.dataset.sp==='home'||portalAction.dataset.sp==='logout')state.page='';if(portalAction.dataset.sp==='logout')state.studentId='';if(portalAction.dataset.sp==='child')state.studentId=portalAction.dataset.id||state.studentId;afterPortalAction(portalAction.dataset.sp);}
},true);
d.addEventListener('change',event=>{const target=event.target.closest?.('[data-pt-feedback-select]');if(!target||!admin()||feedbackSaving451)return;feedbackSelectionScope451();const id=String(target.dataset.ptFeedbackSelect);if(!adminFeedback451().some(row=>same(row.id,id)))return;if(target.checked)feedbackSelection451.add(id);else feedbackSelection451.delete(id);showAdmin();},true);
d.addEventListener('change',event=>{if(event.target.id!=='ptHomeworkDate')return;const value=String(event.target.value||'');if(/^\d{4}-\d{2}-\d{2}$/.test(value)){state.homeworkDate=value;custom('homework');}},true);
d.addEventListener('click',event=>{const button=event.target.closest('[data-pt-homework-day]');if(!button)return;event.preventDefault();const delta=Number(button.dataset.ptHomeworkDay);if(![-1,1].includes(delta))return;const date=new Date((state.homeworkDate||today())+'T12:00:00');date.setDate(date.getDate()+delta);state.homeworkDate=date.toISOString().slice(0,10);custom('homework');},true);
d.addEventListener('click',event=>{const range=event.target.closest('[data-pt-attendance-range]'),move=event.target.closest('[data-pt-attendance-move]');if(!range&&!move)return;event.preventDefault();if(range){state.attendanceRange=range.dataset.ptAttendanceRange==='week'?'week':'month';state.attendanceAnchor=today();}else{const delta=Number(move.dataset.ptAttendanceMove);if(![-1,1].includes(delta))return;state.attendanceAnchor=w.SchoolFamilyAttendanceCore?.shiftAnchor?.(state.attendanceRange,state.attendanceAnchor||today(),delta)||today();}custom('attendance');},true);
d.addEventListener('change',event=>{if(event.target.id!=='ptAttendanceAnchor')return;const value=String(event.target.value||'');if(state.attendanceRange==='month'&&/^\d{4}-\d{2}$/.test(value))state.attendanceAnchor=value+'-01';else if(state.attendanceRange==='week'&&/^\d{4}-\d{2}-\d{2}$/.test(value))state.attendanceAnchor=value;else return;custom('attendance');},true);
d.addEventListener('submit',event=>{if(event.target.id!=='ptFeedbackForm')return;event.preventDefault();try{saveFeedback(event.target);}catch(error){d.getElementById('ptFeedbackError').textContent=error.message||String(error);}},true);
d.addEventListener('submit',event=>{if(event.target.id!=='ptTransportRequest')return;event.preventDefault();const form=event.target,error=d.getElementById('ptTransportError'),data=new FormData(form);try{const core=w.SchoolTransportManagement292Core;if(!core)throw Error('خدمة النقل غير متاحة على هذا الجهاز.');const request=core.portalRequest(DB(),U(),{studentId:String(data.get('studentId')||''),routeId:String(data.get('routeId')||''),stopId:String(data.get('stopId')||''),subscriptionType:String(data.get('subscriptionType')||'roundTrip'),notes:String(data.get('notes')||''),yearId:year().id});if(typeof P().enqueue==='function')P().enqueue('transport_request',request);else w.saveDb?.('طلب نقل مدرسي من البوابة');P().notify?.('تم حفظ طلب النقل وإرساله للإدارة.');custom('transport');}catch(ex){if(error)error.textContent=ex.message||String(ex);}},true);
const previousShow=()=>{
 const portal=P();if(!portal||portal.__portalTabsWrapped)return;const original=portal.show;if(typeof original!=='function')return;
 portal.show=function(page){
  if(page==='timetable'&&['parent','student'].includes(profileRole()))return custom(page);
  if(page==='home')state.page='';
  if(page==='transportStaff509'&&state.page!=='live:transportStaff509')state.page='legacy:transportStaff509';
  if(role()==='parent'&&page==='notifications')state.page='legacy:notifications';
  const result=original.apply(this,arguments);
  // The original render already calls SchoolPortalTabs.home once. Repeating
  // that work here rebuilt the family balances and replaced the DOM again.
  if(page==='home')return result;
  if(role()==='parent')d.getElementById('schoolPortal')?.removeAttribute('data-pt-parent-home');
  if(!state.page)decorate();
  return result;
 };
 portal.__portalTabsWrapped=true;
};
function refreshCurrent(){if(role()==='parent'&&state.studentId&&!selected())return parentChildren();const page=String(state.page||'');if(!page)return portalHome();if(page.startsWith('live:'))return openLive(page.slice(5));if(page.startsWith('legacy:'))return decorate();return custom(page);}
let receivedRefresh446=0;
function receiveViewKey446(){const db=DB(),u=U();return JSON.stringify([w.__workspaceEpoch,db.settings?.schoolCode,db.settings?.syncUrl||db.settings?.syncApiUrl,u.id,u.username,role(),year().id,state.page,state.studentId]);}
function refreshReceived446(){
 clearTimeout(receivedRefresh446);const database=DB(),key=receiveViewKey446();
 const refresh=()=>{
  receivedRefresh446=0;if(DB()!==database||receiveViewKey446()!==key)return;
  // Receive and checkpoint in the background, then repaint only after the
  // current editor closes. Never replace a focused field with a server value.
  if(d.querySelector('#schoolPortal input:focus,#schoolPortal textarea:focus,#spDialog,#gwDialog,#atConfirm,#tdpDailyForm,#twDevelopmentForm,#twPrepForm,#or275Payment,#or275Registration')){receivedRefresh446=setTimeout(refresh,700);return;}
  refreshCurrent();
 };
 receivedRefresh446=setTimeout(refresh,0);
}
function showRequested(page){if(role()==='classHead'&&profileRole()==='classHead'&&page!=='attendance')return portalHome();if(['accountStatement','onlineRegistration','onlinePayment','onlineRequests'].includes(page)){state.financeSection=page;return custom(page);}if(page==='attendance'&&['parent','student'].includes(role()))return custom(page);if(profileRole()==='teacher'&&['todayLessons','teacherSalary','teacherOperations'].includes(page))return custom(page);return livePages[page]?openLive(page):custom(page);}
function install(){previousShow();decorate();d.addEventListener('school:session',()=>setTimeout(()=>{state.page='';state.studentId='';state.financeSection='accountStatement';state.attendanceRange='month';state.attendanceAnchor='';portalHome();},0));d.addEventListener('school:portal-synced',event=>{if(event.detail?.yearChanged){state.page='';state.studentId='';state.financeSection='accountStatement';state.attendanceRange='month';state.attendanceAnchor='';return setTimeout(portalHome,0);}if(d.getElementById('or275Payment')){w.SchoolOnlineRegistrationUI275?.updatePaymentTotalInPlace?.();return;}if(state.page==='onlineRegistration'&&d.getElementById('or275Registration')||state.page==='registrationFinance'&&d.getElementById('or275Registration')){w.SchoolOnlineRegistrationUI275?.updateRegistrationQuoteInPlace?.();return;}if(!d.querySelector('#tdpDailyForm,#twDevelopmentForm,#twPrepForm'))refreshReceived446();});if(d.body&&!d.body.dataset.ptTabsObserved){d.body.dataset.ptTabsObserved='1';new MutationObserver(()=>{const root=d.getElementById('schoolPortal');if(!state.page&&root?.querySelector('.sp-main')&&!root.querySelector('#ptUserTabs')){root.removeAttribute('data-pt-custom');decorate();}}).observe(d.getElementById('content')||d.body,{childList:true});}}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',()=>setTimeout(install,0),{once:true});else setTimeout(install,0);
w.SchoolPortalTabs={accountMarkup:statementPage,printStatement,view250:()=>({page:state.page,studentId:state.studentId,financeSection:state.financeSection||'accountStatement'}),restoreView250:v=>{if(!v)return;state.studentId=students().some(x=>same(x.id,v.studentId))?v.studentId:'';state.financeSection=['accountStatement','onlinePayment','onlineRequests','onlineRegistration'].includes(v.financeSection)?v.financeSection:'accountStatement';const page=String(v.page||'').replace(/^(live:|legacy:)/,'');if(!page)return portalHome();if(role()==='parent'&&state.studentId)P().setSelectedChild?.(state.studentId);if(['childHome','transport','attachments','timetable','exams','notes','activities','teacherSalary','registrationFinance','accountStatement','onlineRegistration','onlinePayment','onlineRequests'].includes(page)||page==='attendance'&&['parent','student'].includes(role()))return custom(page);if(livePages[page])return openLive(page);return portalHome();},parentChildren,selectParentChild,openNoticeStudent,schoolContactMarkup,selectedStudentId:()=>['parent','student'].includes(profileRole())?(selected()?.id??''):'',parentBack:()=>{if(role()!=='parent'||!state.studentId)return false;if(['accountStatement','onlineRegistration','onlinePayment','onlineRequests'].includes(state.page))custom('registrationFinance');else if(state.page==='childHome')parentChildren();else custom('childHome');return true;},decorate,home:portalHome,showAdmin,answerFeedback:answer,updateFeedback:updateFeedback451,deleteFeedback:deleteFeedback451,refresh:refreshCurrent,renderDetail:page=>((role()==='parent'&&page==='childHome')?'':sectionTitle(({todayLessons:'خطة اليوم والتحضير والإشعارات',registrationFinance:'التسجيل والعمليات المالية',transport:'النقل المدرسي',attachments:'مرفقات الطالب',teacherSalary:'كشف راتبي الشهري',teacherOperations:'عملياتي'})[page]||'خدمات المعلم'))+pageBody(page,selected()),show:showRequested,openLive};
})(window,document);
