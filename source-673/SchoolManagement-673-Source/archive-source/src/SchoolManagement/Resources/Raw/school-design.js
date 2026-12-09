/* Live screen design for the existing application. No sample data, copied
   screenshots, alternative database, or permission bypasses are used here. */
(function(w,d){
'use strict';
const C=w.SchoolDesignCore,$=id=>d.getElementById(id),D=()=>w.db||{},U=()=>w.currentUser;
if(!C)return;
const esc=C.esc,rows=k=>C.rows(D(),k),nm=x=>x?.fullName||x?.name||x?.title||x?.username||'';
const admin=()=>!!U()&&U().active!==false&&!!w.SchoolWorkspaceCore?.admin(U());
const portal=()=>!!U()&&!!w.SchoolPortalCore?.isPortal(U());
const fmt=v=>Number(v||0).toLocaleString('en-US',{maximumFractionDigits:1});
const go=r=>(w.SchoolV1393Revision?.go||w.go)?.(r);
const state={route:'dashboard',headerKey:'',navKey:'',queued:false,dashboard:{yearId:'',branchId:''},reports:{yearId:'',classId:'',term:'',kind:'students',gender:'',from:'',to:'',page:0,applied:false},reportData:[],reportTitle:''};
const colors=['blue','green','purple','orange','teal','pink'];
const paths={
settings:'<path d="m10 2-1 3-3 1-3-1-2 4 2 2v3l-2 2 2 4 3-1 3 1 1 3h4l1-3 3-1 3 1 2-4-2-2v-3l2-2-2-4-3 1-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
building:'<path d="M3 22V7l9-5 9 5v15H3m6 0v-6h6v6M7 8v2m5-3v3m5-2v2M7 12v2m10-2v2"/>',
cap:'<path d="m2 8 10-5 10 5-10 5-10-5Zm4 3v7c4 3 8 3 12 0v-7M22 8v9"/>',
file:'<path d="M5 2h10l5 5v15H5V2m10 0v6h5M9 12h7m-7 4h7m-7 3h4"/>',
filter:'<path d="M2 3h20l-8 10v7l-4 2v-9L2 3Z"/>',
phone:'<path d="m7 3 3 5-3 3c2 3 4 5 7 6l3-3 5 3-2 4C10 23 1 13 3 5Z"/>',
pin:'<path d="M20 9c0 7-8 13-8 13S4 16 4 9a8 8 0 1 1 16 0Z"/><circle cx="12" cy="9" r="3"/>',
mail:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 6 10 8L22 6"/>',
briefcase:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V3h8v4M2 12c6 3 14 3 20 0M10 12h4v4h-4Z"/>',
shield:'<path d="m12 2 9 4v7c0 5-9 9-9 9s-9-4-9-9V6l9-4Z"/><path d="m7 12 3 3 7-7"/>',
bus:'<rect x="4" y="2" width="16" height="18" rx="3"/><path d="M4 7h16M4 14h16M8 2v12m8-12v12M6 20v2m12-2v2M7 17h1m8 0h1"/>',
box:'<path d="m3 6 9-4 9 4v14l-9 3-9-3V6Zm0 0 9 4 9-4M12 10v13M8 4l9 4"/>',
coins:'<ellipse cx="11" cy="5" rx="8" ry="3"/><path d="M3 5v12c0 4 16 4 16 0V5M3 9c0 4 16 4 16 0M3 13c0 4 16 4 16 0"/>',
menu:'<path d="M3 5h18M3 12h18M3 19h18"/>',
more:'<circle cx="4" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="20" cy="12" r="1.7"/>',
plus:'<path d="M12 3v18M3 12h18"/>',
print:'<path d="M6 8V2h12v6M6 18H2V8h20v10h-4M6 14h12v8H6Z"/><path d="M17 11h2"/>',
download:'<path d="M12 2v13m-5-5 5 5 5-5M3 16v6h18v-6"/>',
eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
check:'<path d="m4 12 5 5L21 5"/>',
exit:'<path d="M9 3H3v18h6m6-14 5 5-5 5M8 12h12"/>',
arrow:'<path d="m14 5-7 7 7 7"/>'
};
function icon(key){if(paths[key])return '<svg class="sd-icon" viewBox="0 0 24 24" aria-hidden="true">'+paths[key]+'</svg>';return w.SchoolPortal?.icon(key)||'<span aria-hidden="true">▦</span>';}
function bubble(key,color='blue'){return '<span class="sd-bubble sd-color-'+esc(color)+'">'+icon(key)+'</span>';}
function art(kind='school',cls=''){return '<img class="sd-school-art '+esc(cls)+'" src="ui/'+(kind==='bus'?'bus':kind==='books'?'books':'school')+'.png" alt="" aria-hidden="true" loading="eager">';}
function brand(){const s=D().settings||{},logo=s.logo||s.schoolLogo;if(typeof logo==='string'&&/^data:image\/(png|jpeg|webp);base64,/i.test(logo))return '<img class="sp-school-logo" src="'+esc(logo)+'" alt="شعار المدرسة">';return '<svg class="sp-crest" viewBox="0 0 100 105" aria-hidden="true"><g fill="#ffc536"><path d="M11 44c-10-9-10-15-4-20 0 7 3 11 4 20m-3 1c-9-4-11-10-7-15 1 6 4 9 7 15m3 13C1 54-2 49 1 43c2 6 6 10 10 15m5 12C5 68 1 65 2 58c4 5 8 8 14 12m8 11C14 84 8 82 6 75c7 3 12 5 18 6m9 9c-8 4-15 5-19-2 6 1 12 1 19 2M89 44c10-9 10-15 4-20 0 7-3 11-4 20m3 1c9-4 11-10 7-15-1 6-4 9-7 15m-3 13c10-4 13-9 10-15-2 6-6 10-10 15m-5 12c11-2 15-5 14-12-4 5-8 8-14 12m-8 11c10 3 16 1 18-6-7 3-12 5-18 6m-9 9c8 4 15 5 19-2-6 1-12 1-19 2"/></g><path d="M50 3 82 14v36c0 20-20 37-32 44-12-7-32-24-32-44V14Z" fill="#063b83" stroke="#ffc02a" stroke-width="3"/><path d="M50 38c-8-6-17-7-25-5v32c9-1 18 2 25 8 7-6 16-9 25-8V33c-8-2-17-1-25 5Z" fill="#fff"/><path d="M50 38v34M22 37v33c12-3 19 1 28 7 9-6 16-10 28-7V37" fill="none" stroke="#fff" stroke-width="2"/><g fill="#ffc536"><path d="m50 15 1.7 5 5.3.1-4.3 3.2 1.5 5-4.2-3.1-4.2 3.1 1.5-5-4.3-3.2 5.3-.1Z"/><path d="m36 23 1 3 3 .1-2.4 1.9.8 3-2.4-1.8-2.4 1.8.8-3-2.4-1.9 3-.1Z"/><path d="m64 23 1 3 3 .1-2.4 1.9.8 3-2.4-1.8-2.4 1.8.8-3-2.4-1.9 3-.1Z"/></g></svg>';}
function schoolName(){return D().settings?.schoolName||D().settings?.name||'نظام المدارس';}
function hero(title,sub='',key='building',image='school'){return '<header class="sd-hero"><div class="sd-hero-copy"><div class="sd-hero-title">'+bubble(key)+'<h1>'+esc(title)+'</h1></div>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div>'+art(image)+'</header>';}
function card(title,key,body,extra='',color='blue'){return '<section class="sd-card"><div class="sd-card-head">'+bubble(key,color)+'<h2>'+esc(title)+'</h2>'+extra+'</div>'+body+'</section>';}
function button(route,label,key='',primary=false){return '<button type="button" data-sd-route="'+esc(route)+'" class="'+(primary?'sd-primary':'sd-secondary')+'">'+(key?icon(key):'')+esc(label)+'</button>';}
function link(route,label){return '<button type="button" class="sd-link" data-sd-route="'+esc(route)+'">'+esc(label)+icon('arrow')+'</button>';}
function tile(route,title,sub,key='book',color='blue',footer='عرض التفاصيل',mini=false){const target=String(route).startsWith('v60:')?'data-v60-settings="'+esc(String(route).slice(4))+'"':'data-sd-route="'+esc(route)+'"';return '<button type="button" '+target+' class="sd-tile '+(mini?'sd-mini-tile':'')+'"><span class="sd-tile-top">'+bubble(key,color)+'<h3>'+esc(title)+'</h3></span><p>'+esc(sub)+'</p><span class="sd-tile-foot">'+esc(footer)+icon('arrow')+'</span></button>';}
function shortcut(route,title,key,color='blue'){return '<button type="button" class="sd-shortcut" data-sd-route="'+esc(route)+'">'+bubble(key,color)+'<span>'+esc(title)+'</span></button>';}
function metrics(items,three=false){return '<div class="sd-metrics '+(three?'sd-three':'')+'">'+items.map(([label,value,unit,key,color])=>'<section class="sd-metric">'+bubble(key||'users',color||'blue')+'<strong>'+esc(value==null?'—':typeof value==='number'?fmt(value):value)+'</strong><b>'+esc(label)+'</b><small>'+esc(unit||'')+'</small></section>').join('')+'</div>';}
function empty(t='لا توجد بيانات مسجلة ضمن الاختيار الحالي.'){return '<div class="sd-empty">'+esc(t)+'</div>';}
function row(title,sub,key='file',color='blue',end=''){return '<div class="sd-row">'+bubble(key,color)+'<div><strong>'+esc(title)+'</strong><small>'+esc(sub)+'</small></div>'+end+'</div>';}
function note(title,text,warn=false){return '<div class="sd-note '+(warn?'warn':'')+'">'+bubble(warn?'clock':'shield',warn?'orange':'teal')+'<div><b>'+esc(title)+'</b><small>'+esc(text)+'</small></div></div>';}
function table(head,body,label='جدول البيانات'){return '<div class="sd-table-wrap" tabindex="0" role="region" aria-label="'+esc(label)+'"><table class="sd-table"><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';}
function mount(title,html){if(!admin())return;w.closeDrawer?.();w.setContent(title,'<section class="sd-page" data-sd-screen="'+esc(state.route)+'">'+html+'</section>');enhance();}
function today(){return w.SchoolPortalCore?.today(D())||new Date().toISOString().slice(0,10);}
function currentSummary(filter={}){return C.summary(D(),{today:today(),...filter});}
function moneyLabel(snapshot){const g=snapshot.money;if(g.length>1)return [g.length,'عملات منفصلة'];return g.length?[fmt(g[0].total),g[0].currency]:['0',D().settings?.baseCurrency||''];}
function dateLabel(value){if(!value)return 'لم تُسجَّل بعد';const x=new Date(value);return Number.isFinite(x.valueOf())?x.toLocaleString('ar',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}):String(value).slice(0,60);}
function syncState(){const s=D().settings||{},t=D().v12?.tenant||{},configured=!!(s.syncUrl||s.syncApiUrl||t.endpoint),last=t.lastSyncAt||s.lastSyncAt||s.lastSync;return {configured,last,online:navigator.onLine!==false};}
function syncCard(){const x=syncState();return row('مزامنة البيانات',x.last?'آخر مزامنة مسجلة: '+dateLabel(x.last):'لم تُسجَّل مزامنة مع الخادم بعد.','sync',x.last?'green':'orange','<span class="sd-pill '+(x.last?'success':'pending')+'">'+esc(!x.online?'دون اتصال':x.last?'آخر مزامنة مسجلة':x.configured?'جاهز للمحاولة':'يلزم الإعداد')+'</span>');}
function dashboardFilter(){
 const scope=C.dashboardScope(D(),U(),state.dashboard);state.dashboard={yearId:scope.yearId,branchId:scope.branchId};return scope;
}
function dashboardScopeBar(scope){
 const yearOptions=scope.years.map(x=>'<option value="'+esc(x.id)+'" '+(C.same(x.id,scope.yearId)?'selected':'')+'>'+esc(nm(x)||x.id)+(x.active===false?' — مقفلة':'')+'</option>').join('');
 const available=scope.forced?scope.branches.filter(x=>C.same(x.id,scope.forced)):scope.branches;
 if(scope.forced&&!available.length)available.push({id:scope.forced,name:'الفرع المرتبط بالحساب'});
 const branchOptions=(scope.forced?'':'<option value="">كل الفروع</option>')+available.map(x=>'<option value="'+esc(x.id)+'" '+(C.same(x.id,scope.branchId)?'selected':'')+'>'+esc(nm(x)||x.code||x.id)+(x.active===false?' — موقوف':'')+'</option>').join('');
 const branchLabel=nm(scope.branches.find(x=>C.same(x.id,scope.branchId)))||(scope.branchId?'الفرع المحدد':'كل الفروع');
 const yearLabel=nm(scope.years.find(x=>C.same(x.id,scope.yearId)))||scope.yearId||'السنة الحالية';
 return '<section class="sd-card" aria-label="نطاق مؤشرات لوحة التحكم"><div class="sd-filters"><label>السنة الدراسية<select id="sdDashboardYear" aria-label="السنة الدراسية للوحة التحكم">'+yearOptions+'</select></label><label>الفرع<select id="sdDashboardBranch" aria-label="فرع لوحة التحكم" '+(scope.forced?'disabled':'')+'>'+branchOptions+'</select></label></div><p class="sd-muted" id="sdDashboardScope" aria-live="polite">المؤشرات الحالية: '+esc(yearLabel)+' · '+esc(branchLabel)+(scope.forced?' · النطاق مقيد بصلاحية مدير الفرع':'')+'</p></section>';
}
let dashboardCache326=null;
function invalidateDashboard326(){dashboardCache326=null;}
function dashboardSnapshot326(scope){
 if(w.SchoolYearView326?.active?.())throw Error('يلزم تحميل سجل السنوات الكامل قبل ملخص التسجيل والترقية.');
 if(!admin()){invalidateDashboard326();return null;}
 const db=D(),user=U();scope=C.dashboardScope(db,user,scope||{});const day=today(),at=Date.now(),key=JSON.stringify([db.settings?.schoolCode||db.v12?.tenant?.schoolId||'',scope.yearId,scope.branchId,scope.forced||'',day,user,w.__schoolNativeSaveGeneration||0,w.__schoolNativeSaveSeq||0,w.__schoolNativeSavePending===true,w.__schoolNativeSaveFailed===true]);
 if(dashboardCache326&&dashboardCache326.db===db&&dashboardCache326.key===key&&at-dashboardCache326.at<1500)return dashboardCache326.value;
 const s=C.dashboardSummary(db,{...scope,today:day}),value={s,counts:C.dashboardCounts(db,{...scope,today:day},s)};
 dashboardCache326={db,key,at,value};return value;
}
function observeDashboardSaves326(){
 const original=w.saveDb;if(typeof original!=='function'||original.__dashboardInvalidation326)return;
 const wrapped=function(){invalidateDashboard326();return original.apply(this,arguments);};wrapped.__dashboardInvalidation326=true;w.saveDb=wrapped;
}
for(const name of ['school:session','school-sync-applied','school:data-saved']){d.addEventListener(name,invalidateDashboard326);w.addEventListener(name,invalidateDashboard326);}
observeDashboardSaves326();
let dashboardHydrationTicket326=0;
async function hydrateDashboard326(){const token=++dashboardHydrationTicket326,identity=()=>JSON.stringify([(D().settings?.schoolCode||D().v12?.tenant?.schoolId||D().settings?.syncV6?.schoolId),U()?.id,U()?.role,U()?.active,U()?.deletedAt,U()?.branchId,U()?.dataScope,U()?.roleTemplateScope,dashboardFilter()]),key=identity();mount('الرئيسية','<section id="sdDashboardHydrate326" aria-busy="true"><h2>لوحة إدارات المدرسة</h2><p role="status">جارٍ قراءة سجل السنوات الكامل…</p></section>');const host=d.getElementById('sdDashboardHydrate326');try{await w.SchoolYearView326.hydrate('record-detail');if(token!==dashboardHydrationTicket326||host!==d.getElementById('sdDashboardHydrate326')||key!==identity()||state.route!=='dashboard')return;if(w.SchoolYearView326.active())throw Error('لم يكتمل تحميل سجل السنوات؛ أعد المحاولة.');invalidateDashboard326();dashboard();}catch(error){if(token===dashboardHydrationTicket326&&host===d.getElementById('sdDashboardHydrate326')){host.removeAttribute('aria-busy');host.innerHTML='<p role="alert">'+esc(error.message)+'</p><button type="button">إعادة المحاولة</button>';host.querySelector('button').onclick=()=>dashboard();}}}
function dashboard(){
 if(w.SchoolYearView326?.active?.()){void hydrateDashboard326();return;}
 observeDashboardSaves326();const scope=dashboardFilter(),snapshot=dashboardSnapshot326(scope);if(!snapshot)return;const {s,counts}=snapshot,m=moneyLabel(s),notice=w.SchoolPortalCore?.notices(D(),U())||[];
 const pending=notice.filter(n=>!(n.readBy||[]).some(id=>C.same(id,U().id))&&!n.read).length;
 const departments=[
  ['studentsHubV15','إدارة الطلاب',s.studentCount+' طالب وطالبة مسجلون','users','blue'],
  ['staffHubV16','الموظفون والمعلمون',s.staffCount+' موظفاً منهم '+s.teacherCount+' معلماً','briefcase','teal'],
  ['academicsHubV16','الشؤون الأكاديمية',s.subjectCount+' مادة و'+counts.classes+' فصلاً','cap','purple'],
  ['attendanceHubV15','الحضور والتواصل',s.attendanceRecordCount+' سجل حضور في النطاق الحالي','clipboard','green'],
  ['feesHubV15','الإدارة المالية',m[0]+' '+m[1]+' إجمالي الفواتير','coins','orange'],
  ['transportHubV16','إدارة المواصلات',counts.transport+' تخصيصاً في النطاق','bus','blue'],
  ['booksInventoryHubV16','الكتب والمخزون',counts.books+' كتاباً و'+counts.warehouses+' مخزناً','box','orange'],
  ['accountsSecurityHubV16','الحسابات والأمان',counts.users+' حساب مستخدم في النطاق','shield','purple'],
  ['reportsV1393R','مركز إدارة التقارير','تقارير حية قابلة للتصفية والطباعة','grades','teal']
 ];
 const audit=rows('auditLog').length?rows('auditLog'):rows('audit').length?rows('audit'):C.rows(D().v12,'auditLog');
 const scopedAudit=audit.filter(x=>(!scope.yearId||!x.yearId&&!x.academicYearId||C.same(x.yearId||x.academicYearId,scope.yearId))&&(!scope.branchId||C.same(x.branchId,scope.branchId)));
 const recent=scopedAudit.slice(-5).reverse().map(x=>row(x.action||x.description||x.message||'عملية مسجلة',dateLabel(x.createdAt||x.date||x.at),'clock','blue')).join('');
 const operational=row('طلبات التسجيل المعلقة',counts.registrationRequests+' طلب','clipboard',counts.registrationRequests?'orange':'green',link('onlineRegistrationReview275','مراجعة'))+
 row('الدفعات البنكية المعلقة',counts.onlinePaymentRequests+' دفعة','coins',counts.onlinePaymentRequests?'orange':'green',link('onlinePaymentReview275','مراجعة'))+
 row('الفواتير المتأخرة',counts.overdueInvoices+' فاتورة','clock',counts.overdueInvoices?'orange':'green',link('feesHubV15','عرض المالية'))+
 row('عمليات البوابة غير المتزامنة',counts.unsynced+' عملية','sync',counts.unsynced?'orange':'green',link('syncTenantV12','فتح المزامنة'));
 const status=row('نطاق البيانات','تتبع كل المؤشرات السنة والفرع المختارين دون تغيير السنة النشطة.','building','blue','<span class="sd-pill success">مطبق</span>')+
 row('اتصال الجهاز بالإنترنت',navigator.onLine?'توفر الشبكة لا يعني نجاح الاتصال بالخادم.':'قد تُحفظ بعض العمليات محلياً لحين الاتصال.','sync',navigator.onLine?'green':'orange','<span class="sd-pill">'+(navigator.onLine?'متصل بالشبكة':'دون اتصال')+'</span>')+
 row('خادم المدرسة',syncState().configured?'تم إعداد عنوان الخادم.':'لم يُضبط عنوان الخادم بعد.','shield','teal',link('syncTenantV12','إعداد الاتصال'));
 let body=hero('لوحة إدارات المدرسة','اختر الإدارة المطلوبة للوصول إلى بياناتها وعملياتها المباشرة.','building')+
 dashboardScopeBar(scope)+
 metrics([['الطلاب',s.studentCount,'في السنة والفرع','users','orange'],['المعلمون',s.teacherCount,'في النطاق المحدد','user','blue'],['الفصول',counts.classes,'فصول الفرع','book','purple'],['إجمالي الفواتير',m[0],m[1],'coins','green']])+
 '<div class="sd-grid sd-three sd-department-tabs">'+departments.map(x=>tile(...x,'فتح الإدارة',true)).join('')+'</div>'+
 card('التنبيهات التشغيلية','clock','<div class="sd-rows">'+operational+'</div>')+
 '<div class="sd-grid">'+card('الإشعارات الجديدة','bell',row('الإشعارات غير المقروءة',pending+' إشعار','bell','pink',link('notificationsV12','عرض')))+card('مزامنة البيانات','sync',syncCard()+link('syncTenantV12','فتح مركز المزامنة'))+'</div>'+
 '<div class="sd-grid sd-stack-phone">'+card('حالة النظام','shield','<div class="sd-rows">'+status+'</div>')+card('النشاطات الأخيرة','clock','<div class="sd-rows">'+(recent||empty('لا توجد عمليات مسجلة في سجل النشاطات حتى الآن.'))+'</div>',link('auditV12','عرض سجل العمليات'))+'</div>';
 mount('الرئيسية',body);
}
function studentHub(){
 const s=currentSummary(),students=s.students,cls=new Map(rows('classes').map(c=>[String(c.id),c.name])),latest=students.slice(-6).reverse();
 const newcomers=students.filter(x=>x.isNew===true||x.admissionYearId&&C.same(x.admissionYearId,s.yearId)||x.registrationYearId&&C.same(x.registrationYearId,s.yearId)).length;
 const transfers=rows('students').filter(x=>C.inYear(x,s.yearId)&&/transferred|منقول/.test(x.status||'')).length;
 const graduating=rows('classes').filter(c=>c.finalGrade===true||Number(c.grade||c.gradeOrder)===12).map(c=>String(c.id));
 const quick=[['studentAddV1393T','تسجيل طالب','user','blue'],['studentFiles','ملفات الطلاب','file','purple'],['guardians','أولياء الأمور','users','orange'],['usersV8','حسابات الطلاب','shield','green'],['promotionV12','النقل والترفيع','grades','teal'],['studentImportV6','استيراد الطلاب','download','blue']];
 const search='<form id="sdStudentSearchForm"><div class="sd-search">'+icon('search')+'<input id="sdStudentQuery" type="search" placeholder="ابحث عن طالب بالاسم أو الرقم الأكاديمي…" aria-label="البحث عن طالب"></div><div class="sd-filters"><label>الفصل<select id="sdStudentClass"><option value="">كل الفصول والشعب</option>'+rows('classes').map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('')+'</select></label><button class="sd-primary" type="submit">'+icon('search')+'عرض الطلاب</button></div></form>';
 const body=hero('إدارة الطلاب','إدارة بيانات الطلاب ومتابعة شؤونهم الأكاديمية.','users')+
 metrics([['إجمالي الطلاب',students.length,'طالب وطالبة','users','blue'],['الطلاب المستجدون',newcomers,'وفق البيانات المسجلة','user','green'],['المنقولون',transfers,'وفق حالة السجل','sync','purple'],['في الصف النهائي',students.filter(s=>graduating.includes(String(s.classId))).length,'وفق إعدادات الفصول','cap','orange']])+
 '<section class="sd-card">'+search+'</section>'+card('إجراءات سريعة','plus','<div class="sd-shortcuts sd-three">'+quick.map(x=>shortcut(...x)).join('')+'</div>')+
 card('أحدث سجلات الطلاب','clock',latest.length?table(['اسم الطالب','الفصل','رقم الطالب','الإجراء'],latest.map(s=>'<tr><td><div class="sd-person">'+(w.SchoolPortal?.avatar(s)||'')+'<b>'+esc(nm(s))+'</b></div></td><td>'+esc(cls.get(String(s.classId))||'—')+'</td><td class="sd-number">'+esc(s.studentNo||s.code||s.id)+'</td><td><button class="sd-link" data-sd-student="'+esc(s.id)+'">عرض الملف</button></td></tr>').join(''),'آخر الطلاب المسجلين'):empty(),link('students','عرض جميع الطلاب'));
 mount('إدارة الطلاب',body);
}
function staffHub(){
 const staff=C.selectedStaff526(D(),D().settings?.academicYearId),teachers=staff.filter(s=>/معلم|مدرس|teacher/i.test(s.type||s.jobTitle||'')),links=rows('classSubjects').filter(a=>C.alive(a)&&C.inYear(a,D().settings?.academicYearId));
 const cards=[['staffDirectoryV16','بيانات الموظفين','إدارة ملفات الموظفين الإداريين والفنيين وخدمات المدرسة.','briefcase','teal','عرض الموظفين'],['staffDirectoryV16','بيانات المعلمين','إدارة بيانات المعلمين ومؤهلاتهم وتخصصاتهم وملفاتهم.','user','blue','عرض المعلمين'],['teachingAssignmentsV12','ربط المواد بالمعلمين','إسناد المواد الدراسية للمعلمين وإدارة نصاب الحصص.','book','orange','إدارة الربط والتوزيع'],['qualificationsV12','التخصصات والمؤهلات','إدارة المؤهلات والتخصصات المسجلة لكوادر المدرسة.','cap','purple','عرض المؤهلات'],['evaluations','التقييمات والرواتب','متابعة تقييم الأداء، والوصول إلى السندات المالية للموظفين.','grades','orange','عرض تقييمات الأداء'],['staffAttendanceV1393T','الدوام والحضور','متابعة دوام الموظفين والمعلمين وسجلات الحضور والغياب.','clipboard','green','عرض سجل الحضور']];
 mount('الموظفون والمعلمون',hero('الموظفون والمعلمون','إدارة كوادر المدرسة لبناء جيل واعٍ ومتميز.','users')+
 metrics([['المعلمون',teachers.length,'معلم ومعلمة','user','blue'],['الموظفون',staff.length-teachers.length,'موظف وموظفة','users','green'],['المواد المرتبطة',new Set(links.map(a=>String(a.subjectId))).size,'مادة دراسية','book','purple'],['الحصص الأسبوعية',links.reduce((n,a)=>n+C.num(a.weeklyPeriods),0),'وفق التكليفات','calendar','orange']])+
 '<div class="sd-grid">'+cards.map(x=>tile(...x)).join('')+'</div>'+
 '<div class="sd-actions">'+button('staffImportV12','استيراد الموظفين','download')+button('staffYearV13107','موظفو السنة الدراسية','calendar')+button('financeV8','السندات والرواتب','wallet')+'</div>');
}
function schoolHub(){
 const groups=[
  ['المدرسة','بيانات المدرسة والفروع والتواصل',[['schoolSettings','بيانات المدرسة','الهوية الرسمية والشعار والترويسة وأوقات الدراسة','building','blue'],['branches250','الفروع ومديروها','بيانات الفروع وربط الفصول والمديرين','building','pink'],['geography','المواقع الإدارية','الدول والمحافظات والمديريات','pin','teal'],['phonePolicy250','أرقام الهاتف','مفاتيح الدول وقواعد أرقام الاتصال','phone','green']]],
  ['الأكاديمي','السنوات والمراحل والخطة الدراسية',[['yearsArchiveV1393R','السنوات الدراسية','السنوات والأرشيف والتواريخ','calendar','green'],['terms','الفصول الدراسية','فتح وإغلاق الفصول','calendar','purple'],['studyTypes250','المراحل وأنواع الدراسة','تعريف المراحل وأنواع الدراسة','cap','orange'],['schoolStructureV12','الصفوف والشعب','الفصول والسعة وتوزيع الطلاب','building','blue'],['subjects','المواد الدراسية','تعريف المواد المستخدمة في الدرجات','book','teal'],['classSubjectsV13107','مواد الفصل','ربط المواد بالفصول','book','purple']]],
  ['المالية','الرسوم والحسابات والعملات',[['financialInventorySettings','المالية والمخزون','حسابات الفاتورة وسياسات المخزون الموجودة','coins','orange'],['classFees','رسوم الفصول','الرسوم حسب الفصل والسنة','coins','green'],['currencySettings','العملات والصرف','العملات وأسعار الصرف','coins','teal']]],
  ['التعليم','الحضور والجداول والاختبارات',[['scheduleGeneratorV12','الجداول والحصص','الجداول المدرسية المعتمدة','calendar','blue'],['examSchedulesV12','مواعيد الاختبارات','جدول الاختبارات والأيام','calendar','purple'],['calendar','التقويم المدرسي','المواعيد والإجازات المسجلة','calendar','green']]],
  ['التطبيق والتواصل','الشاشات والإشعارات',[['notificationsV12','الإشعارات','الإشعارات المرسلة وقوالبها المتاحة','mail','pink'],['dashboardLayout','تخطيط الرئيسية','ترتيب الشاشة الرئيسية','settings','blue'],['appearanceV12','المظهر والألوان','ألوان الواجهة والخطوط','settings','purple']]],
  ['النظام والأمان','الحسابات والصلاحيات والتدقيق',[['usersV8','المستخدمون','حسابات الدخول وحالاتها','shield','blue'],['rolesPermissionsV1393R','الأدوار والصلاحيات','تحديد الوصول للشاشات والعمليات','shield','purple'],['securitySettings','الأمان والأجهزة','سياسات الدخول وربط الأجهزة','shield','orange'],['auditV12','سجل العمليات','مراجعة العمليات باسم المستخدم','file','teal'],['v60:numbering','الترقيم','ترقيم فاتورة الطالب والشراء والسندات والطلاب','file','orange'],['v60:policies','سياسات التشغيل','سياسة التشغيل دون اتصال والترويسة','settings','green']]],
  ['البيانات والاتصال','المزامنة والحفظ والاسترجاع',[['syncTenantV12','المزامنة والخادم','الاتصال وحالة المزامنة','sync','teal'],['backupV12','النسخ الاحتياطي','نسخ البيانات واستعادتها','box','pink'],['importexport','الاستيراد والتصدير','نقل البيانات عبر الملفات','download','blue'],['dataSetup','تهيئة البيانات','الإعداد الأولي للسجلات','settings','green']]]
 ];
 const sections=groups.map(([title,sub,items])=>'<section class="sd-settings-group" data-sd-settings-group><h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p><div class="sd-grid sd-three">'+items.map(([route,label,description,key,color])=>'<div data-sd-settings-item data-search="'+esc(label+' '+description+' '+title)+'">'+tile(route,label,description,key,color,'فتح الإعداد',true)+'</div>').join('')+'</div></section>').join('');
 mount('إعدادات النظام والمدرسة',hero('إعدادات النظام والمدرسة','','settings')+
 '<label class="sd-settings-search">'+icon('search')+'<input id="sdSettingsQuery" type="search" autocomplete="off" placeholder="بحث في الإعدادات" aria-label="بحث في الإعدادات"></label>'+
 '<p id="sdSettingsEmpty" class="sd-empty" hidden>لا توجد إعدادات مطابقة للبحث.</p>'+sections);
}
function filterSettings(query){
 const norm=x=>String(x||'').toLocaleLowerCase('ar').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي');
 const q=norm(query).trim();let visible=0;
 d.querySelectorAll('[data-sd-settings-group]').forEach(group=>{let count=0;group.querySelectorAll('[data-sd-settings-item]').forEach(item=>{const show=!q||norm(item.dataset.search).includes(q);item.hidden=!show;if(show){count++;visible++;}});group.hidden=!count;});
 const empty=$('sdSettingsEmpty');if(empty)empty.hidden=visible>0;
}
function academicHub(){
 const s=currentSummary(),exams=rows('examSchedules').length?rows('examSchedules'):C.rows(D().v12,'examSchedules');
 const cards=[['subjects','المواد الدراسية','إدارة المواد والمقررات.','book','blue'],['scheduleGeneratorV12','الجداول الرسمية','الجداول الدراسية والبطاقات والطباعة.','calendar','purple'],['examSchedulesV12','جدول الاختبارات','إدارة مواعيد الاختبارات.','calendar','pink'],['teachingAssignmentsV12','ربط المعلمين بالفصول','توزيع المعلمين والمواد والحصص.','users','orange'],['monthlyAssessments','المتابعة الشهرية','تقارير ومتابعة الأداء الأكاديمي.','grades','green'],['grades','مركز الدرجات','إدخال الدرجات ومراجعتها واعتمادها.','award','orange'],['termExam','الامتحان النهائي','إعداد وإدارة الامتحانات النهائية.','file','purple'],['resultImportV12','استيراد كشوف النتائج','رفع ملفات النتائج والتحقق منها.','download','blue'],['certificates','الشهادات','إصدار وطباعة الشهادات.','award','pink']];
 mount('الشؤون الأكاديمية',hero('الشؤون الأكاديمية','إدارة المواد والجداول والاختبارات والدرجات.','cap')+
 metrics([['المواد',s.subjectCount,'مادة دراسية','book','blue'],['الفصول',rows('classes').filter(C.alive).length,'فصل نشط','users','purple'],['الاختبارات',exams.filter(x=>C.inYear(x,s.yearId)).length,'موعد مسجل','clipboard','green']],true)+
 '<div class="sd-grid sd-three">'+cards.map(x=>tile(...x,'فتح القسم',true)).join('')+'</div>'+
 '<div class="sd-grid sd-stack-phone">'+card('إحصائيات سريعة','grades',row('متوسط النتائج المتاحة',s.average==null?'لا توجد درجات قابلة للحساب.':fmt(s.average)+'% · '+s.markedCount+' طالب لهم نتائج','grades','green')+row('سجلات الدرجات',fmt(s.gradeCount)+' سجل في السنة المختارة','file','purple'))+
 card('مواعيد الاختبارات','calendar',exams.slice().filter(x=>C.inYear(x,s.yearId)).sort((a,b)=>String(a.date).localeCompare(String(b.date))).filter(x=>x.date>=today()).slice(0,3).map(x=>row(x.title||x.subject||nm(rows('subjects').find(y=>C.same(y.id,x.subjectId)))||'اختبار مسجل',x.date,'calendar','blue')).join('')||empty('لا توجد اختبارات قادمة مسجلة.'),link('examSchedulesV12','عرض الكل'))+'</div>');
}

function notificationHub(){
 const wf=w.SchoolWorkflow,list=wf?.notices?.()||[],read=wf?.read?.()||new Set(),unread=list.filter(n=>!read.has(n._readKey));
 const top=[['notificationsLegacyV16','مركز الإشعارات والاستدعاء','عرض الرسائل وإدارة تنبيهات المدرسة.','bell','blue'],['complaintsV12','الشكاوى والمقترحات','متابعة الشكاوى وردود الإدارة.','file','purple'],['holidaysV12','الإجازات والمناسبات','الرزنامة والمناسبات المدرسية.','calendar','green'],['appointmentsV12','مقابلات أولياء الأمور','حجز المواعيد ومتابعة المقابلات.','users','pink']];
 mount('الإشعارات',hero('الإشعارات','مركز الإشعارات والاستدعاء.','bell')+
 '<div class="sd-grid sd-four">'+top.map(x=>tile(...x,'فتح القسم',true)).join('')+'</div>'+
 '<div class="sd-grid sd-stack-phone">'+card('إشعارات جديدة','bell',row(unread.length+' إشعار غير مقروء','يُحدد الإشعار كمقروء عند فتحه أو بتحديد الكل.','bell','pink'))+
 card('إدارة الإشعارات','check','<div class="sd-actions"><button type="button" data-sd-command="read-notices" class="sd-secondary">'+icon('check')+'تحديد الكل كمقروء</button><button type="button" data-sd-command="compose-notice" class="sd-primary">'+icon('plus')+'إنشاء إشعار</button></div>')+'</div>'+
 card('أحدث الإشعارات','clock',list.length?'<div class="sd-notice-list">'+list.slice(0,100).map(n=>{
   const fresh=!read.has(n._readKey);
   return '<button type="button" class="sd-notice-row '+(fresh?'is-unread':'')+'" data-sd-notice="'+esc(n._readKey)+'">'+bubble(/واجب/.test(n.title||'')?'file':/عذر|حضور/.test(n.title||'')?'clipboard':/نتائج|درج/.test(n.title||'')?'cap':'bell',fresh?'pink':'blue')+
    '<span class="sd-notice-copy"><strong>'+esc(n.title||'إشعار')+'</strong><span>'+esc(n.body||n.message||'')+'</span><small>'+esc(dateLabel(n.createdAt||n.date))+'</small></span><span class="sd-notice-end">'+(fresh?'<i aria-label="غير مقروء"></i>':'')+icon('arrow')+'</span></button>';
 }).join('')+'</div>':empty('لا توجد إشعارات مسجلة.'))+
 '<div class="sd-actions"><button type="button" class="sd-secondary" data-sd-command="notification-settings">'+icon('settings')+'إعدادات إشعارات الجهاز</button></div>');
}
function transportHub(){
 const buses=rows('buses').filter(C.alive),routes=rows('routes').filter(C.alive),assigned=rows('transportAssignments').filter(x=>C.alive(x)&&C.inYear(x,D().settings?.academicYearId)),students=new Set(assigned.map(a=>String(a.studentId)));
 mount('المواصلات',hero('المواصلات','إدارة النقل المدرسي والحافلات.','bus','bus')+
 metrics([['الحافلات',buses.length,'حافلة مسجلة','bus','orange'],['خطوط السير',routes.length,'خط سير','pin','purple'],['الطلاب المشتركون',students.size,'طالب وطالبة','users','blue']],true)+
 card('الخدمات الرئيسية','plus','<div class="sd-shortcuts">'+[['transportRegistryV16','تخصيص الطلاب','users','green'],['buses','الحافلات','bus','orange'],['routes','خطوط السير والمحطات','pin','purple'],['invoices','فواتير المواصلات','coins','blue']].map(x=>shortcut(...x)).join('')+'</div>')+
 card('خطوط السير المسجلة','clock',routes.length?routes.slice(0,20).map(r=>row(nm(r),[r.start||r.from,r.end||r.to].filter(Boolean).join(' ← ')||r.description||'تفاصيل المسار لدى إدارة المواصلات','bus','blue','<span class="sd-pill">'+assigned.filter(a=>C.same(a.routeId,r.id)).length+' طالب</span>')).join(''):empty('أضف خطوط السير من إدارة المواصلات.'),link('routes','عرض جميع الخطوط'))+
 note('بيانات خطوط السير','تعرض الشاشة بيانات المسارات المسجلة؛ لا تدّعي تتبّعاً مباشراً للحافلات دون خدمة تتبّع مرتبطة.'));
}
function reportOptions(list,selected,label='name',blank=''){return (blank?'<option value="">'+esc(blank)+'</option>':'')+list.map(x=>'<option value="'+esc(x.id)+'" '+(C.same(x.id,selected)?'selected':'')+'>'+esc(x[label]||nm(x))+'</option>').join('');}
function reports(){
 if(!state.reports.yearId)state.reports.yearId=D().settings?.academicYearId;
 state.reports.applied=false;state.reportData=[];
 const cards=[['students','تقارير الطلاب','تقارير شاملة عن سجلات الطلاب وفصولهم.','users','blue'],['officialResultsV7','كشوف النتائج','استخراج وطباعة كشوف النتائج الرسمية.','file','purple'],['attendanceHubV15','تقارير الحضور','سجلات الحضور والغياب والتأخر.','clipboard','green'],['detailedReports','التقارير المالية','تقارير الرسوم والمدفوعات والمستحقات.','coins','orange'],['topStudentsV12','أوائل المدرسة','قائمة المتفوقين وإحصائيات الأوائل.','award','orange'],['studentArchiveV12','السجل الأكاديمي والشهادات','السجل الأكاديمي ونتائج السنوات السابقة.','book','teal']];
 mount('التقارير',hero('التقارير','مركز التقارير والإحصائيات الشاملة للمدرسة.','grades')+
 '<div class="sd-grid sd-three">'+cards.map(x=>tile(...x,'فتح التقرير',true)).join('')+'</div>'+
 card('تصفية التقرير','filter','<form id="sdReportsForm"><div class="sd-filters"><label>السنة الدراسية<select id="sdReportYear">'+reportOptions(rows('years'),state.reports.yearId)+'</select></label><label>الفصل الدراسي<select id="sdReportTerm"><option value="">الفصلان</option>'+['الفصل الأول','الفصل الثاني'].map(t=>'<option '+(t===state.reports.term?'selected':'')+'>'+t+'</option>').join('')+'</select></label><label>الفصل والشعبة<select id="sdReportClass">'+reportOptions(rows('classes'),state.reports.classId,'name','جميع الفصول')+'</select></label><label>الجنس<select id="sdReportGender"><option value="">الكل</option><option value="ذكر" '+(state.reports.gender==='ذكر'?'selected':'')+'>ذكور</option><option value="أنثى" '+(state.reports.gender==='أنثى'?'selected':'')+'>إناث</option></select></label><label>من تاريخ<input id="sdReportFrom" type="date" value="'+esc(state.reports.from||'')+'"></label><label>إلى تاريخ<input id="sdReportTo" type="date" value="'+esc(state.reports.to||'')+'"></label><label>نوع التقرير<select id="sdReportKind">'+[['students','الطلاب'],['grades','الدرجات'],['attendance','الحضور'],['finance','الفواتير والتحصيل'],['staff','الموظفون والمعلمون'],['transport','المواصلات']].map(([id,t])=>'<option value="'+id+'" '+(id===state.reports.kind?'selected':'')+'>'+t+'</option>').join('')+'</select></label></div><div class="sd-actions"><button type="submit" class="sd-primary">'+icon('search')+'عرض التقرير</button><button type="button" class="sd-secondary" data-sd-command="reset-reports">'+icon('sync')+'إعادة ضبط الفلاتر</button></div><p class="sd-muted">تبدأ النتائج فارغة. اختر المعايير ثم اضغط «عرض التقرير».</p></form>')+
 '<div id="sdReportSummary"></div><div id="sdReportOutput"></div><div id="sdReportCharts"></div>'+
 card('تصدير وطباعة التقرير','download','<div class="sd-actions"><button type="button" class="sd-secondary" data-sd-command="print-report">'+icon('print')+'طباعة / حفظ PDF</button><button type="button" class="sd-secondary" data-sd-command="export-report">'+icon('download')+'تصدير CSV لـ Excel</button></div><p class="sd-muted">تخص الإحصاءات والجدول نتائج الفلاتر أعلاه. لا يُغيّر اختيار السنة سنة العمل في النظام.</p>'));
 if(!state.reports.applied){$('sdReportSummary').innerHTML='';$('sdReportOutput').innerHTML='<div class="sd-empty">اختر نوع التقرير ومعايير العرض ثم اضغط «عرض التقرير».</div>';$('sdReportCharts').innerHTML='';}
}
function renderReport(){
 if(!$('sdReportOutput'))return;
 if(!state.reports.applied){$('sdReportOutput').innerHTML='<div class="sd-empty">اضغط «عرض التقرير» لإظهار البيانات.</div>';return;}
 const s=C.summary(D(),{...state.reports,today:today()}),kind=state.reports.kind,classes=new Map(rows('classes').map(x=>[String(x.id),nm(x)])),gender=state.reports.gender,from=state.reports.from,to=state.reports.to,dateOk=x=>{const value=String(x?.date||x?.createdAt||'').slice(0,10);return(!from||value>=from)&&(!to||value<=to);},studentRows=s.students.filter(x=>(!gender||String(x.gender||x.sex||'')===gender)),students=new Map(studentRows.map(x=>[String(x.id),x])),studentIds=new Set(studentRows.map(x=>String(x.id)));
 $('sdReportSummary').innerHTML=metrics([['الطلاب ضمن الاختيار',studentRows.length,'طالب وطالبة','users','blue'],['سجلات الحضور',s.attendance.filter(x=>studentIds.has(String(x.studentId))&&dateOk(x)).length,'ضمن الفترة','clipboard','green'],['الفواتير',s.invoices.filter(x=>studentIds.has(String(x.studentId))&&dateOk(x)).length,'ضمن الفترة','coins','orange'],['نوع التقرير',({students:'الطلاب',grades:'الدرجات',attendance:'الحضور',finance:'المالية',staff:'الكادر',transport:'المواصلات'}[kind]||kind),'نتائج حقيقية','file','purple']]);
 let headers=[],data=[];
 if(kind==='grades'){headers=['اسم الطالب','الفصل','عدد المواد','متوسط النتيجة %'];data=s.results.filter(x=>studentIds.has(String(x.id||x.studentId))).map(x=>[x.name,x.className,x.subjects,x.average==null?'لم تُسجل':x.average]);}
 else if(kind==='attendance'){headers=['الطالب','الفصل','التاريخ','الحالة','ملاحظات'];data=s.attendance.filter(x=>studentIds.has(String(x.studentId))&&dateOk(x)).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(a=>[nm(students.get(String(a.studentId))),classes.get(String(a.classId))||'—',a.date,a.status,a.note||'']);}
 else if(kind==='finance'){headers=['العملية','الطالب / الطرف','التاريخ','العملة','الإجمالي','المدفوع','المتبقي','الحالة'];const invoices=s.invoices.filter(x=>studentIds.has(String(x.studentId))&&dateOk(x));data=invoices.map(i=>{const a=C.invoiceState(i,today());return[i.number||i.id,nm(students.get(String(i.studentId))),i.date||'',i.currency||D().settings?.legacyCurrency||D().settings?.baseCurrency||'YER',i.total??i.amount,i.paid||0,a.remaining,a.label];});}
 else if(kind==='staff'){headers=['الاسم','الوظيفة / التخصص','الهاتف','الحالة'];data=rows('staff').filter(x=>C.alive(x)&&(!gender||String(x.gender||x.sex||'')===gender)).map(x=>[nm(x),x.type||x.jobTitle||x.specialization||'—',x.phone||x.mobile||'—',x.active===false?'غير نشط':'نشط']);}
 else if(kind==='transport'){headers=['الطالب','الفصل','الحافلة','المسار','الرسوم','السداد'];data=rows('transportAssignments').filter(x=>C.alive(x)&&studentIds.has(String(x.studentId))&&dateOk(x)).map(x=>{const st=students.get(String(x.studentId));return[nm(st),classes.get(String(st?.classId))||'—',nm(rows('buses').find(b=>C.same(b.id,x.busId)))||'—',nm(rows('routes').find(r=>C.same(r.id,x.routeId)))||'—',x.fee||0,x.paid?'مدفوع':'غير مدفوع'];});}
 else{headers=['الرقم الأكاديمي','اسم الطالب','الفصل','الجنس','الحالة'];data=studentRows.map(x=>[x.studentNo||x.code||x.id,nm(x),classes.get(String(x.classId))||'—',x.gender||x.sex||'—',x.status==='active'?'نشط':x.status||'نشط']);}
 state.reportData=[headers,...data];state.reportTitle='تقرير '+({students:'الطلاب',grades:'الدرجات',attendance:'الحضور',finance:'الفواتير'}[kind])+' — '+(nm(rows('years').find(y=>C.same(y.id,state.reports.yearId)))||'');
 const pages=Math.max(1,Math.ceil(data.length/30));state.reports.page=Math.max(0,Math.min(state.reports.page,pages-1));
 $('sdReportOutput').innerHTML=card(state.reportTitle,'file',data.length?table(headers,data.slice(state.reports.page*30,state.reports.page*30+30).map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join(''),state.reportTitle)+
 '<div class="sd-pagination"><button type="button" data-sd-command="report-prev" '+(!state.reports.page?'disabled':'')+'>السابق</button><span>'+data.length+' سجل · '+(state.reports.page+1)+' / '+pages+'</span><button type="button" data-sd-command="report-next" '+(state.reports.page+1>=pages?'disabled':'')+'>التالي</button></div>':empty());
 const bars=s.months.length?'<div class="sd-chart-bars" aria-label="نسب الحضور حسب الأشهر">'+s.months.map(m=>'<div class="sd-chart-bar" style="--height:'+(m.percent*1.2)+'px"><b>'+m.percent+'%</b><small>'+esc(m.month)+'</small></div>').join('')+'</div>':empty('لا توجد سجلات حضور شهرية.');
 const labels=['90% فأعلى','80–89%','70–79%','60–69%','أقل من 60%'],col=['#18a976','#338dfa','#f8c24a','#f69c36','#ed5369'];
 const dist=s.markedCount? s.distribution.map((x,i)=>'<div class="sd-chart-row"><span>'+labels[i]+'</span><i><b style="--width:'+(x.count/s.markedCount*100)+'%;--color:'+col[i]+'"></b></i><strong>'+x.count+'</strong></div>').join(''):empty('لا توجد نتائج قابلة لحساب التوزيع.');
 $('sdReportCharts').innerHTML='<div class="sd-grid sd-stack-phone">'+card('مقارنة الحضور الشهري','grades',bars)+card('توزيع متوسطات الطلاب','award',dist)+'</div>';
}
function reportHtml(){const y=nm(rows('years').find(x=>C.same(x.id,state.reports.yearId))),head=state.reportData[0]||[],body=state.reportData.slice(1);
 return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>'+esc(state.reportTitle)+'</title><style>@page{size:A4 landscape;margin:12mm}body{font:12px Tahoma,Arial;color:#102b65}header{border-bottom:3px solid #073b82;padding:12px 0}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin:18px 0}td,th{padding:8px;border:1px solid #cfdef0;text-align:right}th{background:#eef5ff}thead{display:table-header-group}tr{break-inside:avoid}footer{font-size:10px;color:#667}</style></head><body><header><h1>'+esc(schoolName())+'</h1><h2>'+esc(state.reportTitle)+'</h2><p>'+esc(y)+' · '+esc(state.reports.term||'الفصلان')+' · '+esc(nm(rows('classes').find(x=>C.same(x.id,state.reports.classId)))||'جميع الفصول')+'</p></header><table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+body.map(r=>'<tr>'+r.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table><footer>'+body.length+' سجل · '+esc(today())+'</footer></body></html>';
}
function exportReport(){if(!admin())return;const blob=new Blob([C.csv(state.reportData)],{type:'text/csv;charset=utf-8'});if(typeof w.saveBlob==='function')return w.saveBlob(blob,'school-report-'+today()+'.csv');const a=d.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download='school-report-'+today()+'.csv';d.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function printReport(){if(!admin())return;const html=reportHtml();if(w.SchoolPrint?.html)return w.SchoolPrint.html(html,state.reportTitle);const p=w.open('','_blank');if(p){p.document.write(html);p.document.close();p.print();}else w.toast?.('اسمح بفتح نافذة الطباعة.');}
function passwordMarkup(prefix='sp'){
 const ids=prefix==='sp'?['spOldPassword','spNewPassword','spConfirmPassword','spPasswordForm','spPasswordError']:['sdOldPassword','sdNewPassword','sdConfirmPassword','sdPasswordForm','sdPasswordError'];
 const labels=['كلمة المرور الحالية','كلمة المرور الجديدة','تأكيد كلمة المرور الجديدة'];
 return '<section class="sd-card sd-password-card"><form id="'+ids[3]+'" class="sd-password-form">'+ids.slice(0,3).map((id,i)=>'<label class="sd-password-field">'+icon('lock')+'<span>'+labels[i]+'</span><input id="'+id+'" type="password" autocomplete="'+(i?'new-password':'current-password')+'" placeholder="'+(i===2?'أعد إدخال كلمة المرور الجديدة':'أدخل '+labels[i])+'" required '+(i?'minlength="7" maxlength="128"':'')+' '+(i===1?'data-sd-strength-input':'')+'><button class="sd-eye" type="button" data-sd-eye="'+id+'" aria-label="إظهار '+labels[i]+'" aria-pressed="false">'+icon('eye')+'</button></label>').join('')+
 '<label class="sd-password-tools"><input type="checkbox" data-sd-show-passwords>إظهار كلمات المرور</label>'+
 '<div class="sd-strength" data-score="0"><div class="sd-strength-head"><b>قوة كلمة المرور</b><span data-sd-strength-label>لم تُدخل كلمة مرور</span></div><div class="sd-strength-bars"><i></i><i></i><i></i><i></i></div></div>'+
 '<div class="sd-note"><div><b>متطلبات كلمة المرور في النظام</b><div class="sd-password-rules"><span data-sd-rule="length">'+icon('check')+'7 أحرف على الأقل</span><span data-sd-rule="letters">'+icon('check')+'تحتوي على حروف</span><span data-sd-rule="digits">'+icon('check')+'تحتوي على أرقام</span></div><small>يُفضّل 12 حرفاً أو أكثر مع رمز خاص. المؤشر للمساعدة ولا يستبدل تحقق الخادم.</small></div></div>'+
 note('معلومة أمنية','استخدم كلمة مرور قوية وفريدة ولا تشاركها مع أي شخص. لا تُكتب كلمة المرور في السجلات أو التقارير.')+
 '<div id="'+ids[4]+'" class="sp-form-error" role="alert"></div><button class="sd-primary" type="submit">'+icon('lock')+'حفظ كلمة المرور الجديدة</button></form></section>';
}
function showPassword(){if(!U())return;$('sdPasswordDialog')?.remove();const mask=d.createElement('div'),isPortal=portal();mask.id='sdPasswordDialog';mask.className='sw-dialog sd-password-dialog';mask.innerHTML='<section role="dialog" aria-modal="true" aria-label="تغيير كلمة المرور"><header class="sd-password-dialog-head"><h2>تغيير كلمة المرور</h2><button type="button" class="sd-password-dialog-close" aria-label="إغلاق النافذة">×</button></header>'+passwordMarkup(isPortal?'sp':'sd')+'</section>';d.body.appendChild(mask);mask.querySelector('.sd-password-dialog-close').onclick=()=>mask.remove();if(isPortal){mask.addEventListener('submit',async e=>{if(e.target.id!=='spPasswordForm')return;e.preventDefault();e.stopPropagation();const button=e.submitter,error=$('spPasswordError');if(button)button.disabled=true;if(error)error.textContent='';try{await w.SchoolPassword.change($('spOldPassword').value,$('spNewPassword').value,$('spConfirmPassword').value);mask.remove();w.toast?.('تم حفظ كلمة المرور الجديدة.');}catch(x){if(error)error.textContent=x.message;}finally{if(button)button.disabled=false;}});}mask.querySelector('input[type="password"]')?.focus();}
function requestTypesHtml(){return '<div class="sd-request-types">'+[['name','تصحيح الاسم','user','blue'],['phone','تحديث رقم الهاتف','phone','green'],['fullAddress','تعديل العنوان','pin','purple'],['surname','تصحيح اللقب','edit','orange'],['attachments','مرفقات الطالب','clipboard','blue']].map(([field,label,key,color])=>'<button type="button" class="sd-request-type" data-sd-request-field="'+field+'">'+bubble(key,color)+'<span>'+label+'</span></button>').join('')+'</div>';}
function enhanceRequest(){
 const f=$('spRequestForm');if(!f)return;
 const field=$('spRequestField');
 if(field&&!f.dataset.sdRequest){
  f.dataset.sdRequest='true';f.classList.add('sd-request-body');
  const labels=[...f.children].filter(x=>x.tagName==='LABEL');
  const grid=d.createElement('div');grid.className='sd-request-grid';
  labels.forEach(x=>grid.appendChild(x));f.prepend(grid);
  const box=d.createElement('section');box.className='sd-card';box.innerHTML='<div class="sd-card-head">'+bubble('edit','blue')+'<h2>نوع الطلب</h2></div>'+requestTypesHtml();
  grid.after(box);
  (field.closest('label')||field.parentElement).hidden=!['address','country','governorate','district','subdistrict','residence','street'].includes(field.value);
  const current=$('spRequestPrevious');if(current){current.parentElement.classList.add('sd-wide');current.setAttribute('aria-label','القيمة الحالية للبيان المحدد');}
  const value=$('spRequestText');if(value){value.parentElement.classList.add('sd-wide');value.placeholder='أدخل القيمة الصحيحة الجديدة';}
  const target=$('spRequestTarget');if(target)target.parentElement.classList.add('sd-wide');
  const parentCard=f.closest('.sp-card');if(parentCard)parentCard.classList.add('sd-request-page');
  const submit=f.querySelector('[data-kind]');if(submit){submit.innerHTML=icon('send')+' إرسال الطلب للإدارة';submit.classList.add('sd-primary');}
 }
 if(field){const addressField=['address','country','governorate','district','subdistrict','residence','street'].includes(field.value);const fieldLabel=field.closest('label')||field.parentElement;fieldLabel.hidden=!addressField;if(field.parentElement!==fieldLabel)field.parentElement.hidden=false;d.querySelectorAll('[data-sd-request-field]').forEach(b=>{b.classList.toggle('is-active',(b.dataset.sdRequestField===field.value||b.dataset.sdRequestField==='address'&&addressField));b.setAttribute('aria-pressed',String((b.dataset.sdRequestField===field.value||b.dataset.sdRequestField==='address'&&addressField)));const opt=field.querySelector('option[value="'+b.dataset.sdRequestField+'"]');b.disabled=!opt||opt.disabled;});}
 const records=f.closest('.sp-main')?.querySelectorAll('.sp-pill')||[];
 records.forEach(x=>{x.classList.add('sd-pill');const t=x.textContent;x.classList.toggle('success',/مقبول|موافق|معتمد/.test(t));x.classList.toggle('overdue',/مرفوض/.test(t));});
}
function enhanceLogin(){
 // The login markup is the canonical login screen. Do not move or recreate
 // its controls after startup: delayed DOM rebuilding produced a different
 // screen on slower Android devices and could detach the focused input.
 const title=$('spLoginSchoolName');if(title)title.textContent=schoolName();
 const username=$('spLoginUsername');if(username)username.setAttribute('autocomplete','username');
}
function titleInfo(route,title){
 const map={students:['إدارة الطلاب','إدارة بيانات الطلاب ومتابعة شؤونهم الأكاديمية.','users'],staffDirectoryV16:['سجل الموظفين والمعلمين','البحث والتعديل وفتح ملف الموظف.','users'],attendance:['الحضور والغياب','متابعة حضور الطلاب والمعلمين بسهولة ودقة.','clipboard'],attendanceHubV15:['الحضور والغياب','متابعة حضور الطلاب والمعلمين بسهولة ودقة.','clipboard'],dataRequestsV12:['طلبات تعديل البيانات','مراجعة الطلبات واعتماد التعديلات مع حفظ سجل العمليات.','edit'],notificationsV12:['الإشعارات','مركز الإشعارات والاستدعاء.','bell'],invoices:['فواتير الطلاب','إدارة الرسوم الدراسية والفواتير والمدفوعات.','file'],bookPurchases:['فواتير مشتريات الكتب','إدارة مشتريات الكتب والمواد التعليمية.','book','books'],payments:['سندات القبض','تسجيل ومراجعة مدفوعات الطلاب وأولياء الأمور.','wallet'],financeV8:['السندات والخدمات المالية','الصناديق والبنوك وسندات القبض والصرف.','wallet'],transport:['المواصلات','إدارة النقل المدرسي والحافلات.','bus','bus'],officialResultsV7:['كشوف النتائج','استعراض نتائج الطلاب حسب السنة والفصل الدراسي.','grades'],schoolStructureV12:['الصفوف والفصول','تهيئة المراحل والفصول والشعب وتوزيع الطلاب.','book'],examSchedulesV12:['جدول الامتحانات','مواعيد الاختبارات والفصول والمواد الدراسية.','calendar'],scheduleGeneratorV12:['الجداول الدراسية','إعداد جداول الحصص والمعلمين.','calendar'],grades:['مركز الدرجات','إدخال ومراجعة درجات الطلاب حسب الفصل والمادة.','grades'],leaveRequestsV12:['طلبات الأعذار والأذونات','مراجعة طلبات الطلاب والمعلمين ومتابعة القرارات.','calendar'],feesHubV15:['الإدارة المالية','كل الرسوم والفواتير والتحصيل والسندات والحسابات من مركز واحد.','coins'],schoolDesignsV15:['الجداول والبطاقات','قوالب الطباعة من بيانات المدرسة والطلاب.','calendar'],staffAttendanceV1393T:['حضور الموظفين والمعلمين','متابعة سجلات الحضور والانصراف.','clipboard'],studentFiles:['ملفات الطلاب','البيانات والمرفقات والسجل الصحي.','file']};
 return map[route]||[title||'إدارة المدرسة','',route.toLowerCase().includes('report')?'grades':'building'];
}
function enhanceHeading(){
 const content=$('content');if(!content||!U()||portal()||content.querySelector('.sd-page,.sd-hero,.sr-home,.r292-page,.sh-page,.ah-hero,.sm292-hero,.sm292-profile-head,.tm292-hero,.fc-hero,.sv8-hero'))return;
 const head=content.querySelector('header.sw-hero,header.se-hero,.page-head,.v1393t-hero');
 const title=$('headerTitle')?.textContent||head?.querySelector('h1,h2,h3')?.textContent||'إدارة المدرسة';
 const info=titleInfo(state.route,title),holder=d.createElement('div');holder.innerHTML=hero(...info);const newHead=holder.firstElementChild;
 if(head){const controls=[...head.querySelectorAll('button,a')];if(controls.length){const actions=d.createElement('div');actions.className='sd-actions';controls.forEach(x=>actions.appendChild(x));head.after(actions);}head.replaceWith(newHead);}
 else {const first=content.querySelector('.sw-page,.se-page,.v12-page')||content;first.prepend(newHead);}
}
function enhanceDirectory(){
 const roster=$('swRoster');if(!roster||$('sdDirectoryShortcuts'))return;
 const isStudent=!!$('swRosterClass'),section=roster.closest('.sw-directory');
 if(section){
  const head=section.querySelector('.sd-hero');
  if(head){const s=C.directorySummary729(D(),isStudent),holder=d.createElement('div');holder.innerHTML=isStudent?metrics([['إجمالي الطلاب',s.studentCount,'في السنة المختارة','users','blue'],['الفصول',s.classCount,'فصل دراسي','book','purple'],['أولياء الأمور',rows('guardians').length,'سجل مرتبط','users','orange']],true):metrics([['الفريق',rows('staff').length,'سجل','users','blue'],['المعلمون',s.teacherCount,'معلم ومعلمة','user','purple'],['التكليفات',rows('classSubjects').filter(a=>C.inYear(a,s.yearId)).length,'تكليف مسجل','book','orange']],true);holder.id='sdDirectoryShortcuts';head.after(holder);}
 }
}
function enhanceAttendance(){
 if(!$('atPage')||$('sdAttendanceTabs'))return;
 const node=d.createElement('nav');node.className='sd-tabs';node.id='sdAttendanceTabs';node.setAttribute('aria-label','أقسام الحضور');
 node.innerHTML='<button class="is-active" type="button" data-sd-route="attendance">الطلاب</button><button type="button" data-sd-route="staffAttendanceV1393T">المعلمون والموظفون</button><button type="button" data-sd-route="leaveRequestsV12">طلبات الأعذار</button><button type="button" data-sd-route="attendanceSubmissionsV12">التحضير المرحّل</button>';
 $('atPage').querySelector('.sd-hero')?.after(node);
 if(!node.isConnected)$('atPage').prepend(node);
}
function enhanceInvoices(){
 // Invoice filtering and arithmetic stay in the ERP module; this only decorates it.
 const host=$('sdInvoiceMetrics');if(!host)return;
 let groups;if(w.SchoolQuery326?.available?.()){groups=w.SchoolErp?.invoiceQuerySummary326?.();if(!groups){host.innerHTML='';return;}}else{const list=w.SchoolErp?.visibleInvoices?.()||rows('invoices').filter(x=>C.inYear(x,D().settings?.academicYearId));groups=C.moneyGroups(list,D().settings?.legacyCurrency||D().settings?.baseCurrency||'YER',today());}
 host.innerHTML=groups.length?groups.map(g=>'<div class="sd-invoice-metrics">'+(groups.length>1?'<h3>'+esc(g.currency)+'</h3>':'')+metrics([['إجمالي الرسوم',g.total,g.currency,'coins','blue'],['المدفوع',g.paid,g.currency,'wallet','green'],['المتبقي',g.remaining,g.currency,'clock','orange'],['متأخر السداد',g.overdue,'وفق تاريخ الاستحقاق','clock','pink']])+'</div>').join(''):empty('لا توجد فواتير مطابقة للفلاتر.');
}
function decorateModal(el){
 if(!el||el.dataset.sdModal)return;
 const s=el.querySelector('section[role=dialog],.modal,.sp-dialog');if(!s)return;el.dataset.sdModal='true';
 const title=s.querySelector('h2,h3');
 if(title&&!title.querySelector('.sd-icon'))title.insertAdjacentHTML('afterbegin',icon(/قبض|صرف|سند/.test(title.textContent)?'wallet':/كتاب|كتب/.test(title.textContent)?'book':'file')+' ');
 if(el.querySelector('#sfForm'))receiptPreview();
}
function receiptPreview(){
 const f=$('sfForm');if(!f||$('sdReceiptPreview'))return;
 const pane=d.createElement('section');pane.id='sdReceiptPreview';pane.className='sd-receipt-preview';f.appendChild(pane);
 function render(){
  if(!pane.isConnected)return;
  const val=id=>$(id)?.value||'',student=nm(rows('students').find(x=>C.same(x.id,val('sfStudent'))));
  pane.innerHTML='<div class="sd-card-head">'+bubble('eye')+'<h3>معاينة السند قبل الحفظ</h3></div><div class="sd-receipt-draft">مسودة غير محفوظة؛ لا تُعد سنداً معتمداً قبل نجاح «حفظ وترحيل».</div><div class="sd-receipt-sheet"><div class="sd-sheet-brand"><strong>'+esc(schoolName())+'</strong><span>'+esc(val('sfNumber'))+'<br>'+esc(val('sfDate'))+'</span></div><h3>'+($('sfInvoice')?'سند قبض':'سند صرف')+'</h3><div class="sd-receipt-grid"><div><small>الطالب / الطرف</small>'+esc(student||val('sfParty')||'—')+'</div><div><small>المبلغ</small><strong>'+esc(val('sfAmount')||'0')+' '+esc(val('sfCurrency'))+'</strong></div><div><small>طريقة الدفع</small>'+esc(val('sfMethod')==='bank'?'تحويل بنكي':'نقدي')+'</div><div><small>الرقم المرجعي</small>'+esc(val('sfReference')||'—')+'</div><div><small>البيان</small>'+esc(val('sfDescription')||'—')+'</div></div><div class="sd-signatures"><span>توقيع المستلم</span><span>توقيع المحاسب</span><span>ختم المدرسة</span></div></div>';
 }
 let timer;f.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(render,120);});f.addEventListener('change',render);render();
}
function enhancePortal(page){
 const main=d.querySelector('#schoolPortal .sp-main');if(!main)return;
 // The reference places sync information at the bottom, not above the title.
 const sync=main.querySelector(':scope>.sp-sync');if(sync&&sync!==main.lastElementChild)main.appendChild(sync);
 const title=main.querySelector('.sp-section-title');
 if(title&&!title.dataset.sdTitle){title.dataset.sdTitle='true';const text=title.querySelector('h1')?.textContent||title.textContent;title.outerHTML=hero(text,({request:'إرسال طلب لتحديث بيانات المستخدم.',password:'حماية الحساب وتحديث كلمة المرور.',attendance:'متابعة الحضور والغياب.',homework:'الواجبات والمتابعة الدراسية.',notifications:'مركز الإشعارات المدرسية.'}[page])||'',({request:'edit',password:'lock',attendance:'clipboard',notifications:'bell'}[page])||'book');}
 enhanceRequest();
 d.querySelectorAll('#schoolPortal .sp-pill').forEach(x=>{if(/مرفوض/.test(x.textContent))x.classList.add('sd-pill','overdue');else if(/مقبول|موافق|معتمد/.test(x.textContent))x.classList.add('sd-pill','success');});
}
function updateShell(){
 const u=U(),a=admin();d.body.classList.toggle('sd-theme',!!u);d.body.classList.toggle('sd-admin-active',a);
 if(!a){state.headerKey='';state.navKey='';$('sdAdminNav')?.remove();return;}
 const header=d.querySelector('#shellView>.topbar'),s=D().settings||{};
 const key=[u.id,schoolName(),s.schoolNameEn,s.logo||s.schoolLogo||''].join('|');
 if(header&&(state.headerKey!==key||!header.querySelector('.sd-top-brand'))){
  state.headerKey=key;
  const title=$('headerTitle')?.textContent||'الرئيسية',ctx=$('headerContext')?.textContent||'';
  header.innerHTML='<div class="top-title"><strong id="headerTitle">'+esc(title)+'</strong><small id="headerContext">'+esc(ctx)+'</small></div><div class="sd-top-brand">'+brand()+'<div><strong>'+esc(schoolName())+'</strong><small>'+esc(s.schoolNameEn||'نظام إدارة المدرسة المتكامل')+'</small></div></div><div class="sd-header-buttons"><button type="button" class="sd-header-button" id="v12Bell" data-sd-command="notifications" aria-label="الإشعارات">'+icon('bell')+'</button><button type="button" class="sd-header-button" data-sd-command="search" aria-label="البحث في النظام">'+icon('search')+'</button><button type="button" class="sd-header-button" data-sd-command="menu" aria-label="فتح القائمة" aria-controls="drawer">'+icon('menu')+'</button></div>';
 }
 const category=/staff|Staff|evaluation/i.test(state.route)?'staff':/student|guardian/i.test(state.route)?'studentsHubV15':/attendance|Attendance/.test(state.route)?'attendance':/report|Report|Results/.test(state.route)?'reportsV1393R':/system|Settings|settings/.test(state.route)?'settingsHub293':'dashboard';
 const navKey=[u.id,category].join('|');
 if(state.navKey!==navKey||!$('sdAdminNav')){
  state.navKey=navKey;
  let nav=$('sdAdminNav');if(!nav){nav=d.createElement('nav');nav.id='sdAdminNav';nav.className='sd-bottom';nav.setAttribute('aria-label','التنقل الرئيسي');d.body.appendChild(nav);}
  const entries=category==='attendance'?[['dashboard','الرئيسية','home'],['studentsHubV15','الطلاب','users'],['attendance','الحضور','clipboard'],['reportsV1393R','التقارير','grades'],['settingsHub293','الإعدادات','settings']]:[['dashboard','الرئيسية','home'],['studentsHubV15','الطلاب','users'],['staff','الموظفون','user'],['reportsV1393R','التقارير','grades'],['settingsHub293','الإعدادات','settings']];
  nav.innerHTML=entries.map(([r,t,k])=>'<button type="button" data-sd-route="'+r+'" class="'+(r===category?'is-active':'')+'" '+(r===category?'aria-current="page"':'')+'>'+icon(k)+'<span>'+t+'</span></button>').join('');
 }
 d.querySelectorAll('[data-sn-route]').forEach(button=>{
  if(button.dataset.snRoute===state.route){
   if(button.getAttribute('aria-current')!=='page')button.setAttribute('aria-current','page');
  }else if(button.hasAttribute('aria-current'))button.removeAttribute('aria-current');
 });
}
function enhance(){
 if(state.queued)return;state.queued=true;
 requestAnimationFrame(()=>{state.queued=false;updateShell();enhanceLogin();if(U()&&!portal()){enhanceHeading();enhanceDirectory();enhanceAttendance();const context=$('seContextNav'),heading=$('content')?.querySelector('.sd-hero');if(context&&heading&&heading.nextElementSibling!==context)heading.after(context);}
 d.querySelectorAll('.sw-dialog,.sp-dialog-mask,#modalRoot').forEach(decorateModal);
 if(portal())enhanceRequest();
 });
}
function route(r){
 if(!U())return false;
 if(['password','changePassword','changeOwnPasswordV12'].includes(r)&&U()){showPassword();return true;}
 if(!admin())return false;
 r=w.SchoolNavigation?.canonical(r)||r;state.route=r;
 const handlers={dashboard,studentsHubV15:()=>w.SchoolExperience?.show?w.SchoolExperience.show('studentsHubV15'):studentHub(),staff:staffHub,staffDirectoryV16:()=>w.SchoolWorkspace.open('staff'),settingsHub293:()=>w.SchoolNavigation?.showSettingsCenter?.()||schoolHub(),systemSettings:schoolHub,schoolHubV16:schoolHub,academicsHubV16:academicHub,academic:academicHub,academicHubV12:academicHub,reports:()=>w.SchoolReportsCenterV28?.show()||reports(),reportsV1393R:()=>w.SchoolReportsCenterV28?.show()||reports(),notificationsV12:notificationHub,complaintsV12:()=>w.SchoolPortalTabs?.showAdmin?.('complaint'),suggestionsV263:()=>w.SchoolPortalTabs?.showAdmin?.('suggestion'),notificationsLegacyV16:()=>w.SchoolWorkflow.show('notificationsV12'),transport:transportHub,transportRegistryV16:()=>{w.schoolTransportFilterV18={classId:'',gender:'',busId:'',routeId:'',applied:false};w.showTransport?.();},attendanceHubV15:()=>w.SchoolExperience?.show?w.SchoolExperience.show('attendanceHubV15'):w.SchoolAttendance.show()};
 if(handlers[r]){w.SchoolBack?.enter(r);handlers[r]();enhance();return true;}return false;
}
function noteRoute(r){state.route=w.SchoolNavigation?.canonical(r)||r;enhance();}
function applyPalette(value){const s=value||D().settings?.appearance||{},r=d.body;if(!r)return;for(const [key,p] of [['primary','--sd-blue'],['accent','--sd-teal'],['background','--sd-soft']]){if(/^#[\da-f]{6}$/i.test(s[key]||''))r.style.setProperty(p,s[key]);else if(!value)r.style.removeProperty(p);}}
function passwordMeter(input){const form=input.closest('form');if(!form)return;const value=C.passwordStrength(input.value),meter=form.querySelector('.sd-strength');if(meter){meter.dataset.score=String(value.score);meter.querySelector('[data-sd-strength-label]').textContent=value.label;meter.querySelectorAll('i').forEach((x,i)=>x.classList.toggle('is-on',i<value.score));}form.querySelectorAll('[data-sd-rule]').forEach(x=>x.classList.toggle('valid',!!value.criteria[x.dataset.sdRule]));}
d.addEventListener('click',function(e){
 const b=e.target.closest('[data-sd-route],[data-sd-command],[data-sd-student],[data-sd-eye],[data-sd-request-field],[data-sd-login-role],[data-sd-notice]');if(!b)return;
 if(b.disabled)return;e.preventDefault();
 try{
  if(b.dataset.sdRoute){if(!U())return;return go(b.dataset.sdRoute);}
  if(b.dataset.sdStudent){if(!admin())return;go('students');return w.SchoolWorkspace.focusRecord(b.dataset.sdStudent);}
  if(b.dataset.sdEye){const input=$(b.dataset.sdEye);if(!input)return;input.type=input.type==='password'?'text':'password';b.setAttribute('aria-pressed',String(input.type==='text'));b.setAttribute('aria-label',input.type==='text'?'إخفاء كلمة المرور':'إظهار كلمة المرور');return;}
  if(b.dataset.sdRequestField){const f=$('spRequestField');if(!f)return;f.value=b.dataset.sdRequestField;f.dispatchEvent(new Event('change',{bubbles:true}));enhanceRequest();return;}
  if(b.dataset.sdLoginRole){d.querySelectorAll('[data-sd-login-role]').forEach(x=>{x.classList.toggle('is-active',x===b);x.setAttribute('aria-pressed',String(x===b));});$('sdRoleLoginHint').textContent='أدخل اسم المستخدم وكلمة المرور التي زودتك بها إدارة المدرسة. اختيار النوع لا يغيّر صلاحيات الحساب.';$('spLoginUsername')?.focus();return;}

  if(b.hasAttribute('data-sd-notice')){if(!admin())return;const n=(w.SchoolWorkflow.notices()||[]).find(x=>x._readKey===b.dataset.sdNotice);if(!n)return;w.SchoolWorkflow.markRead([n._readKey]);return w.SchoolNotificationRoutes255?.open?.(n,w)||notificationHub();}
  const cmd=b.dataset.sdCommand;
  if(cmd==='read-notices'){if(!admin())return;w.SchoolWorkflow.markAllRead();return notificationHub();}
  if(cmd==='compose-notice'){if(!admin())return;return w.SchoolV12?.editNotification?.();}
  if(cmd==='notification-settings')return w.SchoolNativeServices?.notificationSettings?.();

  if(cmd==='menu'){w.toggleDrawer?.();return;}
  if(cmd==='search'){(w.SchoolNavigation?.search||w.globalSearch)?.();return;}
  if(cmd==='notifications')return go('notificationsV12');
 if(cmd==='reset-reports'){state.reports={yearId:D().settings?.academicYearId,classId:'',term:'',kind:'students',gender:'',from:'',to:'',page:0,applied:false};state.reportData=[];return reports();}
  if(cmd==='report-prev'){state.reports.page--;return renderReport();}
  if(cmd==='report-next'){state.reports.page++;return renderReport();}
  if(cmd==='export-report')return exportReport();
  if(cmd==='print-report')return printReport();
 }catch(error){w.toast?.(error.message||'تعذر تنفيذ الإجراء.');}
});
d.addEventListener('input',e=>{if(e.target.matches('[data-sd-strength-input]'))passwordMeter(e.target);if(e.target.id==='sdSettingsQuery')filterSettings(e.target.value);});
d.addEventListener('change',e=>{if(e.target.matches('[data-sd-show-passwords]')){const f=e.target.closest('form');f.querySelectorAll('input[autocomplete="current-password"],input[autocomplete="new-password"]').forEach(x=>x.type=e.target.checked?'text':'password');f.querySelectorAll('[data-sd-eye]').forEach(x=>{x.setAttribute('aria-pressed',String(e.target.checked));x.setAttribute('aria-label',e.target.checked?'إخفاء كلمة المرور':'إظهار كلمة المرور');});}if(e.target.id==='spRequestTarget'||e.target.id==='spRequestField')setTimeout(enhanceRequest,0);if(e.target.id==='sdDashboardYear'||e.target.id==='sdDashboardBranch'){if(!admin())return;state.dashboard={yearId:$('sdDashboardYear')?.value||'',branchId:$('sdDashboardBranch')?.value||''};dashboard();}});
d.addEventListener('submit',async e=>{
 if(e.target.id==='sdStudentSearchForm'){e.preventDefault();const query=$('sdStudentQuery').value,cls=$('sdStudentClass').value;go('students');if($('swRosterSearch')){$('swRosterSearch').value=query;$('swRosterSearch').dispatchEvent(new Event('input',{bubbles:true}));}if($('swRosterClass')){$('swRosterClass').value=cls;$('swRosterClass').dispatchEvent(new Event('change',{bubbles:true}));}return;}
 if(e.target.id==='sdReportsForm'){e.preventDefault();if(!admin())return;const from=$('sdReportFrom').value,to=$('sdReportTo').value;if(from&&to&&from>to)return w.toast?.('تاريخ البداية يجب أن يسبق تاريخ النهاية.');state.reports={yearId:$('sdReportYear').value,classId:$('sdReportClass').value,term:$('sdReportTerm').value,kind:$('sdReportKind').value,gender:$('sdReportGender').value,from,to,page:0,applied:true};renderReport();return;}
 if(e.target.id==='sdPasswordForm'){
  e.preventDefault();const f=e.target,button=f.querySelector('[type=submit]'),error=$('sdPasswordError');if(button.disabled)return;button.disabled=true;error.textContent='';
  try{await w.SchoolPassword.change($('sdOldPassword').value,$('sdNewPassword').value,$('sdConfirmPassword').value);f.reset();$('sdPasswordDialog')?.remove();w.toast?.('تم حفظ كلمة المرور الجديدة.');}catch(x){error.textContent=x.message;}finally{button.disabled=false;}
 }
});
function install(){
 d.body.classList.toggle('sd-theme',!!U());if(w.SchoolAppearance?.apply)w.SchoolAppearance.apply();else applyPalette();enhance();
 const content=$('content');if(content)new MutationObserver(enhance).observe(content,{childList:true});
 new MutationObserver(enhance).observe(d.body,{childList:true});
 d.addEventListener('school:session',enhance);w.addEventListener('resize',enhance,{passive:true});
 w.addEventListener('online',enhance);w.addEventListener('offline',enhance);
}
w.SchoolDesign={version:'13.10.23',route,noteRoute,enhance,enhancePortal,enhanceRequest,enhanceInvoices,icon,bubble,art,brand,hero,metrics,card,table,esc,showPassword,passwordMarkup,applyPalette,renderReport,reportHtml,exportReport,
 invalidateDashboard326,dashboardSnapshot326,currentRoute:()=>state.route,invoiceStatus:i=>C.invoiceState(i,today())};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
