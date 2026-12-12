(function(w,d){
'use strict';
if(w.__schoolNavigationRedesignLoaded)return;
w.__schoolNavigationRedesignLoaded=true;

const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeRoute=value=>{try{return w.SchoolNavigation?.canonical?.(String(value||''))||String(value||'')}catch(_){return String(value||'')}};
const layout=()=>{const value=w.db?.settings?.dashboardLayout;return value&&typeof value==='object'?value:{}};
const catalog=()=>{const entries=w.SchoolNavigation?.catalog?.();return Array.isArray(entries)?entries:[];};
const routeLabel=(route,entries=catalog())=>entries.find(item=>safeRoute(item.route)===safeRoute(route))?.label||String(route||'تبويب');
const routeGroup=(route,entries)=>entries.find(item=>safeRoute(item.route)===safeRoute(route))?.group||'أخرى';
const icon=key=>w.SchoolPortal?.icon?.(key)||({home:'⌂',users:'♟',book:'▤',calendar:'▦',grades:'▥',clipboard:'☷',sync:'↻',wallet:'¤',bus:'🚌',shield:'♜',chart:'▥',bell:'♢',settings:'⚙',box:'▣'}[key]||'▦');
const departmentDefs={
 'إدارة الطلاب':{icon:'users',color:'#07999f',route:'studentsHubV15',description:'الطلاب وأولياء الأمور والقبول والنقل'},
 'الحسابات والأمان':{icon:'shield',color:'#6f55c5',route:'accountsSecurityHubV16',description:'المستخدمون والصلاحيات وحماية الدخول'},
 'المعلمون والموظفون':{icon:'users',color:'#276db7',route:'staffHubV16',description:'السجلات والدوام والإجازات والتقييم'},
 'الدراسة والنتائج':{icon:'book',color:'#d89513',route:'academicsHubV16',description:'المواد والجداول والاختبارات والنتائج'},
 'الحضور':{icon:'calendar',color:'#16836f',route:'attendanceHubV15',description:'تحضير الطلاب والموظفين وترحيل الحضور'},
 'إدارة التواصل والإشعارات':{icon:'bell',color:'#6f55c5',route:'notificationsV12',description:'الإشعارات والتعاميم والشكاوى والطلبات'},
 'الكتب والمكتبة والمخزون':{icon:'box',color:'#9b5d33',route:'booksInventoryHubV16',description:'الكتب والإعارة والمخزون المدرسي'},
 'الإدارة المالية':{icon:'wallet',color:'#087d8b',route:'feesHubV15',description:'الرسوم والفواتير والتحصيل والمصروفات'},
 'إدارة المواصلات':{icon:'bus',color:'#3a72b8',route:'transportHubV16',description:'الحافلات وخطوط السير وتوزيع الطلاب'},
 'التقارير':{icon:'chart',color:'#8a54b8',route:'reportsV1393R',description:'التقارير التفصيلية والسجلات والأوائل'},
 'إعدادات النظام':{icon:'settings',color:'#607786',route:'schoolHubV16',description:'هوية المدرسة والسنوات والمظهر والمزامنة'}
};
const departmentDef=group=>departmentDefs[group]||{icon:'clipboard',color:'#07999f',route:catalog().find(item=>item.group===group)?.route||'dashboard',description:'خدمات وعمليات '+group};
const defaultTiles=[
 {route:'students',label:'الطلاب',icon:'users',color:'#07999f'},
 {route:'staffYearV13107',label:'معلمو وموظفو السنة',icon:'users',color:'#8362ca'},
 {route:'attendance',label:'حضور اليوم',icon:'calendar',color:'#e2a032'},
 {route:'grades',label:'سجلات الدرجات',icon:'grades',color:'#347bc7'},
 {route:'classSubjectsV13107',label:'مواد الفصول',icon:'book',color:'#07999f'},
 {route:'scheduleGeneratorV12',label:'الجداول الدراسية',icon:'calendar',color:'#8362ca'},
 {route:'reportsV1393R',label:'التقارير',icon:'grades',color:'#e2a032'},
 {route:'syncTenantV12',label:'المزامنة',icon:'sync',color:'#347bc7'}
];
const defaultPhoneBottom=[
 {route:'dashboard',label:'الرئيسية',icon:'home'},
 {route:'studentsHubV15',label:'الطلاب',icon:'users'},
 {route:'feesHubV15',label:'الإدارة المالية',icon:'wallet'},
 {route:'accountsSecurityHubV16',label:'الحسابات',icon:'shield'}
];
const defaultBottom=[
 ...defaultPhoneBottom,
 {route:'staffHubV16',label:'الموظفون والمعلمون',icon:'users'},
 {route:'transportHubV16',label:'المواصلات',icon:'bus'},
 {route:'booksInventoryHubV16',label:'الكتب والمخزون',icon:'box'},
 {route:'grades',label:'الأكاديمية',icon:'book'},
 {route:'attendanceHubV15',label:'الحضور والتواصل',icon:'calendar'}
];
const bottomCatalog=()=>catalog().filter(item=>safeRoute(item.route)!=='more');
const uniqueRoutes=(items,entries)=>{const seen=new Set();return items.filter(item=>{const route=safeRoute(typeof item==='string'?item:item.route);if(!route||seen.has(route))return false;seen.add(route);return true;}).map(item=>typeof item==='string'?{route:safeRoute(item),label:routeLabel(item,entries)}:{...item,route:safeRoute(item.route)});};
const dashboardTiles=(entries=catalog())=>{
 const c=layout(),source=Array.isArray(c.tiles)&&c.tiles.length?c.tiles:defaultTiles;
 const hidden=new Set(Array.isArray(c.hidden)?c.hidden.map(safeRoute):[]);
 const valid=new Set(entries.map(item=>safeRoute(item.route)));
 const seen=new Set();
 // تخطيط الرئيسية المحفوظ هو المصدر المباشر لترتيب البطاقات وإظهارها.
 return source.map((tile,index)=>({...tile,route:safeRoute(tile.route),label:safeRoute(tile.route)==='scheduleGeneratorV12'?'الجداول الدراسية':String(tile.label||routeLabel(tile.route,entries)),id:tile.id||'redesign-'+index,hidden:!!tile.hidden||hidden.has(safeRoute(tile.route))}))
   .filter(tile=>valid.has(tile.route)&&tile.route!=='dashboard'&&!seen.has(tile.route)&&seen.add(tile.route));
};
const dashboardGroups=()=>{
 const c=layout(),limits=c.groupLimits&&typeof c.groupLimits==='object'?c.groupLimits:{};
 const groups=new Map(),entries=catalog();
 dashboardTiles(entries).filter(tile=>!tile.hidden).forEach(tile=>{const group=routeGroup(tile.route,entries);if(!groups.has(group))groups.set(group,[]);groups.get(group).push(tile)});
 return [...groups.entries()].map(([group,items])=>{const raw=limits[group];const limit=raw===''||raw==null?null:Number(raw);return {group,items:limit===0?[]:limit>0?items.slice(0,limit):items,limited:limit>0};}).filter(item=>item.items.length);
};
const list=(db,key)=>Array.isArray(db?.[key])?db[key]:[];
const nestedList=(db,key)=>Array.isArray(db?.v12?.[key])?db.v12[key]:[];
const currentYear=(db=w.db||{})=>w.SchoolAcademicCore?.year?.(db)?.id||db.settings?.academicYearId||'';
const inYear=(rows,year=currentYear())=>rows.filter(row=>!year||row.yearId==null||String(row.yearId)===String(year));
const number=value=>Number(value)||0;
const total=(rows,fields=['amount'])=>rows.reduce((sum,row)=>sum+number(fields.map(field=>row?.[field]).find(value=>value!=null)),0);
const compactNumber=value=>{const n=number(value);try{return new Intl.NumberFormat('en-US',{useGrouping:true,maximumFractionDigits:2}).format(n)}catch(_){return String(Math.round(n))}};
let financeRead384=null;
const financeTotals=(db=w.db||{})=>{if(financeRead384?.database===db&&financeRead384.value)return financeRead384.value;const receivables=w.SchoolFinanceCore.dashboardReceivables575(db,currentYear(db)),payments=inYear(list(db,'payments')).filter(row=>w.SchoolFinanceCore.active(row)),paid=total(payments,['amount','paid','value']),value={...receivables,payments,paid};if(financeRead384?.database===db)financeRead384.value=value;return value;};
const descriptions={studentsHubV15:'ملخص ملفات الطلاب والخدمات المرتبطة',students:'عرض ملفات الطلاب والبحث والتعديل',studentAddV1393T:'تسجيل طالب جديد في المدرسة',studentImportV6:'استيراد دفعة طلاب من ملف',guardians:'حسابات وبيانات أولياء الأمور',promotionV12:'الترقية والنقل بين الفصول',dataRequestsV12:'طلبات تعديل بيانات المستخدمين',accountsSecurityHubV16:'ملخص الحسابات وحالة الأمان',usersV8:'المستخدمون وكلمات المرور',rolesPermissionsV1393R:'الأدوار وصلاحيات الوصول',securitySettings:'إعدادات التحقق وربط الأجهزة',deviceReleaseV15:'طلبات فك ارتباط المستخدم بجهازه',staffHubV16:'ملخص المعلمين والموظفين',staffDirectoryV16:'سجل المعلمين والموظفين',staffAttendanceV1393T:'دوام وحضور الموظفين',leaves:'إجازات الموظفين المسجلة',evaluations:'تقييمات الأداء المعتمدة',subjects:'المواد الدراسية المتاحة',schoolStructureV12:'الفصول والشعب الدراسية',classSubjectsV13107:'مواد الفصول في السنة الحالية',teachingAssignmentsV12:'تكليفات المعلمين بالمواد',scheduleGeneratorV12:'حصص الجدول المدرسي',examSchedulesV12:'مواعيد الاختبارات المسجلة',lessonPlans:'تحضير وخطط الدروس',grades:'سجلات الدرجات والنتائج',monthlyAssessments:'المتابعة الشهرية للطلاب',termExam:'درجات الاختبار النهائي',attendanceHubV15:'ملخص الحضور والتواصل المدرسي',attendance:'الحضور المسجل لهذا اليوم',attendanceSubmissionsV12:'التحضير المرحّل والمقفل',leaveRequestsV12:'طلبات الأعذار والأذونات',earlyLeave:'أذونات الخروج المبكر',morningAssembly:'برامج الطابور الصباحي',schoolRadio:'برامج الإذاعة المدرسية',appointmentsV12:'المواعيد المدرسية',holidaysV12:'الإجازات الرسمية',notificationsV12:'التنبيهات والرسائل المدرسية',announcements:'التعاميم المنشورة للمستخدمين',complaintsV12:'الشكاوى والمقترحات الواردة',booksInventoryHubV16:'ملخص الكتب والمخازن والمكتبة والعهد',textbooksV12:'الكتب المدرسية وحركة المخازن',bookPurchases:'فواتير شراء الكتب',bookSuppliers:'مورّدو الكتب وبياناتهم',bookDistribution:'استلام الطلاب للكتب',library:'الكتب والإعارات المدرسية',inventory:'أصناف المخزون المدرسي',feesHubV15:'ملخص الإدارة المالية',financeV8:'السندات والصناديق والبنوك',classFees:'رسوم الفصول والخدمات',invoices:'فواتير الطلاب المسجلة',payments:'سندات التحصيل والمدفوعات',expenses:'المصروفات المسجلة',accountingV12:'قيود وحركة دفتر الحسابات',transportHubV16:'ملخص خدمات المواصلات',transportRegistryV16:'تخصيص الطلاب للحافلات',buses:'الحافلات المسجلة',routes:'خطوط السير المسجلة',reportsV1393R:'مركز التقارير المدرسية',detailedReports:'التقارير التفصيلية',schoolSettings:'بيانات وهوية المدرسة',financialInventorySettings:'سياسات البيع والسندات والحذف والمخزون',dashboardLayout:'تحكم في بطاقات الرئيسية',appearanceV12:'ألوان وخطوط واجهة النظام',syncTenantV12:'مزامنة الكمبيوتر والهاتف',auditV12:'سجل العمليات الإدارية'};
function routeMetric(route){
 const db=w.db||{},year=currentYear(db),today=new Date().toISOString().slice(0,10),r=safeRoute(route);
 // A shortcut reads only its own collection, not every school ledger.
 const students=()=>list(db,'students').filter(row=>row.active!==false&&!row.deletedAt),staff=()=>list(db,'staff').filter(row=>row.active!==false&&!row.deletedAt),attendance=()=>inYear(list(db,'attendance'),year).filter(row=>row.date===today&&!row.deletedAt),grades=()=>inYear(list(db,'grades'),year).filter(row=>!row.deletedAt);
 const finance=()=>financeTotals();
 const make=(value,unit,detail,kind='number')=>({value,unit,detail:detail||descriptions[r]||'فتح الشاشة ومتابعة العمليات',kind});
 if(['studentsHubV15','students','yearRegistration292','studentAddV1393T','studentImportV6','promotionV12','transferDocuments','studentFiles'].includes(r))return make(students().length,'طالب');
 if(r==='guardians')return make(list(db,'guardians').filter(row=>!row.deletedAt).length,'ولي أمر');
 if(r==='dataRequestsV12')return make(nestedList(db,'dataRequests').filter(row=>!row.deletedAt&&row.status!=='closed').length,'طلب');
 if(['staffHubV16','staff','staffDirectoryV16','staffImportV12','staffYearV13107'].includes(r))return make(staff().length,'موظف');
 if(['staffAttendanceV1393T','myAttendanceV121','staffKioskV12'].includes(r))return make(inYear(list(db,'staffAttendance'),year).filter(row=>row.date===today&&!row.deletedAt).length,'حركة اليوم');
 if(r==='leaves')return make(inYear(list(db,'leaves'),year).filter(row=>!row.deletedAt).length,'إجازة');
 if(r==='evaluations')return make(inYear(list(db,'evaluations'),year).filter(row=>!row.deletedAt).length,'تقييم');
 if(['attendance','attendanceHubV15','attendanceSubmissionsV12'].includes(r))return make(attendance().length,'سجل اليوم');
 if(r==='leaveRequestsV12')return make((list(db,'leaveRequests').length?list(db,'leaveRequests'):nestedList(db,'leaveRequests')).filter(row=>!row.deletedAt).length,'طلب');
 if(r==='earlyLeave')return make(list(db,'earlyLeave').filter(row=>!row.deletedAt&&row.date===today).length,'إذن اليوم');
 if(r==='morningAssembly')return make(nestedList(db,'morningAssembly').filter(row=>!row.deletedAt).length,'برنامج');
 if(r==='schoolRadio')return make(list(db,'radioPrograms').filter(row=>!row.deletedAt).length,'برنامج');
 if(r==='appointmentsV12')return make((list(db,'appointments').length?list(db,'appointments'):nestedList(db,'appointments')).filter(row=>!row.deletedAt).length,'موعد');
 if(r==='holidaysV12')return make((list(db,'holidays').length?list(db,'holidays'):nestedList(db,'holidays')).filter(row=>!row.deletedAt).length,'إجازة');
 if(['grades','monthlyAssessments','termExam','officialResultsV7','historicalResultsV1393T'].includes(r))return make(grades().length,'سجل درجة');
 if(r==='subjects')return make(list(db,'subjects').filter(row=>!row.deletedAt).length,'مادة');
 if(r==='schoolStructureV12')return make(list(db,'classes').filter(row=>!row.deletedAt).length,'فصل');
 if(['classSubjectsV13107','teachingAssignmentsV12'].includes(r))return make(inYear(list(db,'classCurricula').length?list(db,'classCurricula'):list(db,'classSubjects'),year).filter(row=>!row.deletedAt).length,'تكليف');
 if(['scheduleGeneratorV12','schoolDesignsV15'].includes(r))return make(inYear(list(db,'timetable'),year).filter(row=>!row.deletedAt).length,'حصة');
 if(r==='examSchedulesV12')return make(inYear(list(db,'examSchedules').length?list(db,'examSchedules'):nestedList(db,'examSchedules'),year).filter(row=>!row.deletedAt).length,'اختبار');
 if(r==='lessonPlans')return make(inYear(list(db,'lessonPlans').length?list(db,'lessonPlans'):nestedList(db,'lessonPlans'),year).filter(row=>!row.deletedAt).length,'خطة');
 if(['notificationsV12','notificationsLegacyV16'].includes(r))return make(nestedList(db,'notifications').filter(row=>!row.deletedAt).length,'تنبيه');
 if(r==='announcements')return make((list(db,'announcements').length?list(db,'announcements'):nestedList(db,'announcements')).filter(row=>!row.deletedAt).length,'تعميم');
 if(r==='complaintsV12')return make(nestedList(db,'complaints').filter(row=>!row.deletedAt&&row.status!=='closed').length,'قيد المراجعة');
 if(['booksInventoryHubV16','textbooksV12'].includes(r))return make((list(db,'schoolBooks').length?list(db,'schoolBooks'):nestedList(db,'textbooks')).filter(row=>!row.deletedAt&&row.active!==false).length,'كتاب');
 if(r==='bookSuppliers')return make(list(db,'suppliers').filter(row=>!row.deletedAt&&row.active!==false).length,'مورد');
 if(r==='bookDistribution')return make(list(db,'bookDistributions').filter(row=>!row.deletedAt&&row.received===true).length,'كتاب مستلم');
 if(r==='library')return make(list(db,'schoolLibrary').filter(row=>!row.deletedAt&&row.active!==false).length,'عنوان');
 if(r==='inventory')return make((list(db,'schoolSupplies').length?list(db,'schoolSupplies'):list(db,'inventory')).filter(row=>!row.deletedAt&&row.active!==false).length,'صنف');
 if(r==='bookPurchases')return make(list(db,'bookPurchases').filter(row=>!row.deletedAt).length,'فاتورة شراء');
 if(['feesHubV15','classFees'].includes(r))return make(compactNumber(finance().due),'متبقي','إجمالي المستحق غير المحصل','money');
 if(r==='invoices')return make(finance().invoices.length,'فاتورة');
 if(['payments','financeV8'].includes(r))return make(compactNumber(finance().paid),'محصل','إجمالي التحصيل المسجل','money');
 if(r==='expenses')return make(compactNumber(total(inYear(list(db,'expenses'),year).filter(row=>!row.deletedAt),['amount','total','value'])),'مصروف','إجمالي المصروفات المسجلة','money');
 if(['accountingV12','invoiceCleanupV12'].includes(r)){const value=finance();return make(value.invoices.length+value.payments.length,'حركة مالية');}
 if(['accountsSecurityHubV16','usersV8'].includes(r))return make(list(db,'users').filter(row=>row.active!==false&&!row.deletedAt).length,'مستخدم');
 if(r==='rolesPermissionsV1393R')return make(list(db,'roles').length||list(db,'roleTemplates').length,'دور');
 if(['transportHubV16','buses'].includes(r))return make(list(db,'buses').filter(row=>!row.deletedAt).length,'حافلة');
 if(r==='routes')return make(list(db,'routes').filter(row=>!row.deletedAt).length,'خط سير');
 if(r==='transportRegistryV16')return make((list(db,'transportAssignments').length?list(db,'transportAssignments'):nestedList(db,'transportAssignments')).filter(row=>!row.deletedAt).length,'طالب مرتبط');
 return make('جاهز','للعمل',descriptions[r]||'فتح الشاشة ومتابعة العمليات','status');
}
function selectedStaffCount537(){
 const db=w.db||{},yearId=db.settings?.academicYearId;
 const core=w.SchoolAcademicCore;
 // The same annual-cadre policy governs staff attendance and payroll.
 if(core?.staffForYear532)return core.staffForYear532(db,yearId,false,{actor:w.currentUser}).length;
 return list(db,'staff').filter(row=>row.active!==false&&!row.deletedAt).length;
}
const expandedGroups=new Set();
const rowCount=c=>desktopView()?Math.max(1,Math.min(12,Number(c.desktopHomeRows)||10)):Math.max(1,Math.min(8,Number(c.mobileHomeRows)||3));
function cardGrid(items,c,group){
 const columns=desktopView()?Math.max(2,Math.min(6,Number(c.tabletColumns)||4)):Math.max(1,Math.min(4,Number(c.phoneColumns)||2)),limit=rowCount(c)*columns,expanded=expandedGroups.has(group),shown=expanded?items:items.slice(0,limit),remaining=Math.max(0,items.length-shown.length),def=departmentDef(group);
 return '<div class="sr-dashboard-grid ac-size-'+esc(c.size||'normal')+'" style="--ac-phone-cols:'+Math.max(1,Math.min(4,Number(c.phoneColumns)||2))+';--ac-tablet-cols:'+Math.max(2,Math.min(6,Number(c.tabletColumns)||4))+'">'+shown.map(tile=>{const m=routeMetric(tile.route),color=tile.color||def.color;return '<button type="button" class="sr-dashboard-tile" data-sr-route="'+esc(tile.route)+'" style="--tile-color:'+esc(color)+'"><span class="sr-tile-icon">'+icon(tile.icon||def.icon)+'</span><span class="sr-tile-copy"><b>'+esc(tile.label)+'</b><small>'+esc(m.detail)+'</small></span><span class="sr-tile-metric"><strong>'+esc(m.value)+'</strong><em>'+esc(m.unit)+'</em></span><i aria-hidden="true">‹</i></button>';}).join('')+'</div>'+(items.length>limit?'<button type="button" class="sr-show-more" data-sr-expand-group="'+esc(group)+'">'+(expanded?'عرض حسب عدد الصفوف المحدد':'عرض '+remaining+' تبويب إضافي')+'</button>':'');
}
function canManageQuickAdd(){return !!w.SchoolWorkspaceCore?.admin?.(w.currentUser);}
function installQuickAddTopbar(){
 const top=d.querySelector('.topbar,.appbar,header');if(!top)return;
 let button=d.getElementById('srTopQuickAdd');
 if(!canManageQuickAdd()){button?.remove();return;}
 if(!button){
  button=d.createElement('button');button.type='button';button.id='srTopQuickAdd';button.className='sr-top-quick-add sd-header-button';
  button.dataset.srTopQuickAdd='1';button.setAttribute('aria-label','إضافة سريعة');button.title='إضافة سريعة';
  button.innerHTML='<b aria-hidden="true">＋</b><span>إضافة سريعة</span>';
 }
 const bell=top.querySelector('#v12Bell');
 const search=[...top.querySelectorAll('button')].find(x=>/⌕|🔍|🔎|بحث|search/i.test((x.textContent||'')+' '+(x.title||'')+' '+(x.getAttribute('aria-label')||'')));
 // أزرار التنبيه والبحث تكون داخل .sd-header-buttons؛ لذلك يجب أن يدخل الزر في الحاوية نفسها.
 const controls=bell?.parentElement||search?.parentElement||top.querySelector('.sd-header-buttons')||top;
 if(bell){const next=button.nextElementSibling,placed=next===bell||next?.id==='schoolSyncIndicator328'&&next.nextElementSibling===bell;if(button.parentElement!==controls||!placed)controls.insertBefore(button,bell);}
 else if(search){if(button.parentElement!==controls||search.nextElementSibling!==button)controls.insertBefore(button,search.nextElementSibling);}
 else if(button.parentElement!==controls)controls.appendChild(button);
}
function installDesktopBack(){
 const top=d.querySelector('.topbar,.appbar,header'),signedIn=!!w.currentUser;
 let button=d.getElementById('srDesktopBack');
 if(!top||!signedIn||w.__schoolDesktopHost!==true||!desktopView()){button?.remove();return;}
 if(!button){button=d.createElement('button');button.type='button';button.id='srDesktopBack';button.className='sr-desktop-back';button.setAttribute('aria-label','الرجوع إلى الشاشة السابقة');button.title='الرجوع خطوة';button.innerHTML='<span aria-hidden="true">➜</span><b>رجوع خطوة</b>';button.onclick=event=>{event.preventDefault();w.SchoolBack?.back?.();setTimeout(()=>{installDesktopBack();refreshBottomNav();},0);};}
 const controls=top.querySelector('.sd-header-buttons')||d.getElementById('v12Bell')?.parentElement||top;
 if(button.parentElement!==controls||controls.firstElementChild!==button)controls.prepend(button);
 const state=w.SchoolBack?.inspect?.(),route=safeRoute(state?.current?.route||w.SchoolDesign?.currentRoute?.()||'dashboard');
 button.disabled=!state?.history?.length&&['dashboard','home','portal:home'].includes(route);
}
function bindDashboardAccordion(root=d){
 const sections=[...root.querySelectorAll('.sr-home .sr-admin-section')];
 sections.forEach(section=>{
  if(section.dataset.srAccordionBound)return;section.dataset.srAccordionBound='1';
  section.addEventListener('toggle',()=>{if(!section.open)return;sections.forEach(other=>{if(other!==section&&other.open)other.open=false;});});
 });
 }let homeQueryTicket326=0,homeQueryWork326=null,homeHydration326=null,homeKnown326=null;
const schoolHomeToday=db=>w.SchoolPortalCore?.today?.(db)||new Date().toISOString().slice(0,10);
function homeQueryContext326(){return JSON.stringify([w.SchoolQuery326?.scopeKey?.()||[(w.db?.settings?.schoolCode||w.db?.v12?.tenant?.schoolId||w.db?.settings?.syncV6?.schoolId),w.currentUser?.id,w.currentUser?.role,w.currentUser?.active,w.currentUser?.isFullAdmin,w.currentUser?.deletedAt,w.currentUser?.branchId,w.currentUser?.dataScope,w.currentUser?.roleTemplateScope,w.__schoolDemoMode===true,w.db?.settings?.dataMode],currentYear(),schoolHomeToday(w.db)]);}
// Registration/promotion reads prior enrollments and annual results. A year slice
// cannot supply these figures. Explicitly hydrate and keep a loading state; never
// substitute zero or an estimate for absent historical records.
function homeState326(host,id,message,busy=false,error=false){
 const state=host.querySelector('.sr-home-state');state.id=id;state.hidden=!message;
 if(busy)state.setAttribute('aria-busy','true');else state.removeAttribute('aria-busy');
 const notice=state.querySelector('p');notice.textContent=message;notice.title=message;notice.setAttribute('role',error?'alert':'status');
 const retry=state.querySelector('button');retry.hidden=!error;retry.onclick=()=>renderDashboard();
}
function homeCurrent326(work){return work.token===homeQueryTicket326&&work.host===d.querySelector('.sr-home')&&work.database===w.db&&work.key===homeQueryContext326()&&canManageQuickAdd()&&w.SchoolDesign?.currentRoute?.()==='dashboard';}
function homeStale326(work){if(work.host===d.querySelector('.sr-home')&&canManageQuickAdd()&&w.SchoolDesign?.currentRoute?.()==='dashboard'&&(work.database!==w.db||work.key!==homeQueryContext326()))renderDashboard();}
async function renderDashboardHydrate326(){
 renderDashboard(null,true);const host=d.querySelector('.sr-home'),key=homeQueryContext326();
 if(homeHydration326?.host===host&&homeHydration326.key===key)return homeHydration326.promise;
 const work={host,key,database:w.db,token:++homeQueryTicket326};homeHydration326=work;
 // The last confirmed figures belong to this same identity and year. Hydration
 // changes their freshness, not their values or the available navigation.
 homeState326(host,'srHomeHydrate326','جارٍ قراءة سجل التسجيل والترقية الكامل…',true);
 work.promise=(async()=>{try{
  await w.SchoolYearView326.hydrate('record-detail');if(!homeCurrent326(work)){homeStale326(work);return;}
  if(w.SchoolYearView326.active())throw Error('لم يكتمل تحميل سجل السنوات؛ أعد المحاولة.');
  return renderDashboard();
 }catch(error){if(homeCurrent326(work))homeState326(host,'srHomeHydrate326',error.message,false,true);else homeStale326(work);}
 finally{if(homeHydration326===work)homeHydration326=null;}})();return work.promise;
}
async function renderDashboardSql326(recheck=false){
 if(w.SchoolOffice?.isBranchManager575?.())return w.SchoolOffice.branchDashboard575();
 const request={purpose:'dashboardHome326',collection:'students',yearId:currentYear(),branchId:'',today:schoolHomeToday(w.db)};
 if(recheck)w.SchoolQuery326.invalidate?.(request);
 const cached=w.SchoolQuery326.peek?.(request);
 if(cached?.metrics?.finance){renderDashboard(cached.metrics);return;}
 renderDashboard(null,true);const host=d.querySelector('.sr-home'),key=homeQueryContext326();
 if(homeQueryWork326?.host===host&&homeQueryWork326.key===key&&homeQueryWork326.database===w.db){if(recheck)homeQueryWork326.again=true;return homeQueryWork326.promise;}
 const work={host,key,database:w.db,token:++homeQueryTicket326,again:false};homeQueryWork326=work;
 homeState326(host,'srHomeQuery326',host.dataset.srHomeKnown==='true'?'':'قراءة البيانات…',true);
 work.promise=(async()=>{try{for(let attempt=0;attempt<3;attempt++){
  work.again=false;
  try{
   const result=await w.SchoolQuery326.page(request);
   if(!homeCurrent326(work)){homeStale326(work);return;}
   if(!w.SchoolQuery326.available()){homeState326(host,'srHomeQuery326','تغيّرت صلاحية قراءة الملخص؛ أعد فتح الشاشة.',false,true);return;}
   if(!result?.metrics?.finance)throw Error('لم يصل ملخص المدرسة المحلي كاملاً. أعد المحاولة.');
   if(w.__schoolNativeSaveFailed||w.__schoolNativeSavePending){homeState326(host,'srHomeQuery326',w.__schoolNativeSaveFailed?'تعذر اعتماد آخر حفظ محلي. الأرقام المعروضة هي آخر ملخص مؤكد.':'جارٍ اعتماد الحفظ المحلي؛ يبقى آخر ملخص مؤكد ظاهرًا.',!!w.__schoolNativeSavePending,!!w.__schoolNativeSaveFailed);return;}
   renderDashboard(result.metrics);
   if(work.again&&attempt<2){homeState326(host,'srHomeQuery326','جارٍ تحديث ملخص المدرسة المحلي…',true);continue;}
   return;
  }catch(error){
   if(!homeCurrent326(work)){homeStale326(work);return;}
   // A save/ACK may invalidate an in-flight SQLite read. Read the committed
   // snapshot again; never leave the dashboard trapped in a loading message.
   if(error.code==='QUERY_SNAPSHOT_CHANGED'&&attempt<2)continue;
   homeState326(host,'srHomeQuery326',error.message,false,true);return;
  }
 }}finally{if(homeQueryWork326===work)homeQueryWork326=null;}})();return work.promise;
}

function homePalette(){d.body.classList.toggle('ho-dashboard-open',canManageQuickAdd() && !!d.querySelector('#content .ho-home'));}
function homeContent326(html,loading){
 const current=d.querySelector('.sr-home'),key=homeQueryContext326();
 if(homeKnown326?.key!==key)homeKnown326=null;
 if(!loading)homeKnown326={key,html};
 if(current?.dataset.srHomeContext===key){
  if(!loading){
   const template=d.createElement('template');template.innerHTML=html;
   const next=template.content;
   for(const el of next.querySelectorAll('[data-sr-home-bind]')){
    const target=current.querySelector('[data-sr-home-bind="'+el.dataset.srHomeBind+'"]');if(target&&target.textContent!==el.textContent)target.textContent=el.textContent;
   }
   for(const el of next.querySelectorAll('[data-sr-home-panel]')){const target=current.querySelector('[data-sr-home-panel="'+el.dataset.srHomePanel+'"]');if(target&&target.innerHTML!==el.innerHTML)target.innerHTML=el.innerHTML;}
   current.dataset.srHomeKnown='true';
  }
  return current;
 }
 w.closeDrawer?.();w.setContent?.('الرئيسية',loading&&homeKnown326?.key===key?homeKnown326.html:html);const host=d.querySelector('.sr-home');host.dataset.srHomeContext=key;host.dataset.srHomeKnown=String(!loading||!!homeKnown326);return host;
}

function homeDate326(value,options){try{return new Date(value+'T12:00:00Z').toLocaleDateString('ar',{...options,calendar:'gregory',timeZone:'UTC',numberingSystem:'latn'});}catch{return String(value||'');}}
function homeBound326(key,value,tag='strong',extra=''){return '<'+tag+' data-sr-home-bind="'+esc(key)+'" '+extra+'>'+esc(value)+'</'+tag+'>';}
function homeIcon326(key){const paths={chart:'<path d="M4 3v17h17M7 15l4-5 4 3 5-7"/>',box:'<path d="m3 7 9-5 9 5v11l-9 5-9-5Zm0 0 9 5 9-5M12 12v11M7 4l10 6"/>',bus:'<rect x="4" y="3" width="16" height="17" rx="3"/><path d="M4 11h16M9 3v8M15 3v8M7 20v2M17 20v2M7 15h1M16 15h1"/>',shield:'<path d="M12 2 3 6v6c0 5 9 10 9 10s9-5 9-10V6Zm-4 10 3 3 5-6"/>',settings:'<circle cx="12" cy="12" r="4"/><path d="m12 2 2 3 4-1 1 4 3 2-2 3 1 4-4 1-2 3-3-2-4 1-1-4-3-2 2-3-1-4 4-1Z"/>'};return paths[key]?'<svg class="sp-icon" viewBox="0 0 24 24" aria-hidden="true">'+paths[key]+'</svg>':icon(key);}
// Never scan the entire attendance history twice on the dashboard's first
// frame. A detached view cannot publish a result in another school or year.
async function recentAttendance768(db,host,ticket,today,yearId){
 const actor=w.currentUser,key=homeQueryContext326(),view=w.SchoolHomeOverview;
 const visible=()=>db===w.db&&actor===w.currentUser&&host===d.querySelector('.sr-home')&&
  host.__registrationSummary403===ticket&&key===homeQueryContext326()&&canManageQuickAdd();
 const first=new Date(Date.parse(today+'T12:00:00Z')-6*86400000).toISOString().slice(0,10);
 // Give normal event-loop turns to WebView input as well as boosted continuations.
 let turns=0;
 const pause=()=>++turns%4&&w.scheduler?.yield?w.scheduler.yield():new Promise(resolve=>setTimeout(resolve,0));
 try{
  await new Promise(resolve=>setTimeout(resolve,0));
  while(visible()){
   const rows=list(db,'attendance'),size=rows.length,stamp=db.settings?.lastLocalChangeAt,generation=w.__schoolNativeSaveGeneration;
   if(!Array.isArray(db.attendance)){homeStale326({host,database:db,key});return;}
   const same=()=>rows===db.attendance&&size===rows.length&&stamp===db.settings?.lastLocalChangeAt&&generation===w.__schoolNativeSaveGeneration;
   const records=w.SchoolLazyRecords725,paged=records?.isArray(rows),recent=[];
   let start=performance.now();
   for(let at=0;at<size;at++){
    if(at%128===0&&at&&(performance.now()-start>=5||at%2048===0)){
     await pause();if(!visible())return;if(!same())break;start=performance.now();
    }
    const row=paged?records.rawAt(rows,at):rows[at];
    if(!row||typeof row.date!=='string'||row.date<first||row.date>today)continue;
    const {date,studentId,active,deletedAt,status,updatedAt,yearId:year}=row;
    recent.push({date,studentId,active,deletedAt,status,updatedAt,yearId:year});
   }
   if(!visible())return;
   if(!same()){await pause();continue;}
   const counts=view.dailyAttendance(recent,today,yearId);
   const metric=host.querySelector('[data-sr-home-bind="present"]'),ring=host.querySelector('[data-sr-home-panel="presence"]'),graph=host.querySelector('[data-sr-home-panel="attendance-week"]');
   if(metric)metric.textContent=counts.marked?view.fmt(counts.present):'—';
   if(ring)ring.innerHTML=view.ring(counts,false);
   if(graph)graph.innerHTML=homeAttendance326({attendance:recent},today,false);
   return;
  }
 }catch(error){if(visible())homeState326(host,'srHomeQuery326',error.message||'تعذرت قراءة سجل الحضور.',false,true);}
}
function homeAttendance326(db,today,loading){
 const dates=Array.from({length:7},(_,i)=>new Date(Date.parse(today+'T12:00:00Z')-(6-i)*86400000).toISOString().slice(0,10)),daily=new Map(dates.map(day=>[day,new Map()]));
 if(!loading)for(const row of inYear(list(db,'attendance')).filter(row=>row.active!==false&&!row.deletedAt&&row.studentId&&row.status&&!['pending','قيد الانتظار'].includes(row.status))){const day=daily.get(row.date);if(!day)continue;const old=day.get(String(row.studentId));if(!old||String(row.updatedAt||'')>=String(old.updatedAt||''))day.set(String(row.studentId),row);}
 const values=dates.map(day=>{const rows=[...daily.get(day).values()];return rows.length?Math.round(rows.filter(row=>['حاضر','متأخر','present','late'].includes(row.status)).length/rows.length*100):null;}),points=values.map((value,i)=>value===null?null:[48+i*54,166-value*1.36]);
 const grid=[0,25,50,75,100].map(value=>'<line x1="48" y1="'+(166-value*1.36)+'" x2="372" y2="'+(166-value*1.36)+'"/><text x="35" y="'+(170-value*1.36)+'" text-anchor="end">'+value+'%</text>').join('');
 let path='',connected=false;for(const point of points){if(!point){connected=false;continue;}path+=(connected?' L':' M')+point.join(' ');connected=true;}
 const circles=points.map((point,i)=>point?'<circle class="sr-chart-point" cx="'+point[0]+'" cy="'+point[1]+'" r="4"><title>'+esc(dates[i])+': '+values[i]+'% من التحضير المحفوظ</title></circle>':'').join('');
 return '<p class="sr-home-period">آخر 7 أيام · من سجلات التحضير المحفوظة</p><div class="sr-home-attendance-chart"><svg viewBox="0 0 400 206" role="img" aria-label="الحضور في الأيام السبعة الأخيرة"><g class="sr-chart-grid">'+grid+'</g>'+(path?'<path class="sr-chart-line" d="'+path+'"/>'+circles:'')+dates.map((day,i)=>'<text class="sr-chart-day" x="'+(48+i*54)+'" y="190" text-anchor="middle">'+esc(homeDate326(day,{weekday:'short'}))+'<tspan x="'+(48+i*54)+'" dy="13">'+Number(day.slice(-2))+'</tspan></text>').join('')+'</svg>'+(!path?'<p class="sr-home-chart-empty">'+(loading?'جارٍ قراءة الملخص المحلي…':'افتح سجل الحضور لعرض تفاصيل التحضير المحفوظة.')+'</p>':'')+'</div>';
}
function homeDetails326(db,today,loading,year,attendance,summary,finance,classes,pendingAttendance=false) {
 const view=w.SchoolHomeOverview, currency=db.settings?.baseCurrency||'YER';
 const day=value=>String(value||'').slice(0,10), dated=row=>day(row.date||row.createdAt);
 const rowsForYear=items=>loading?[]:inYear(items,year.id).filter(row=>row.active!==false&&!row.deletedAt);
 const alive=row=>w.SchoolFinanceCore.active(row)&&!row.canceledAt&&!row.cancelledAt&&!['ملغاة','rejected'].includes(row.status);
 const payments=rowsForYear(list(db,'payments')).filter(alive),requests=loading?[]:nestedList(db,'registrationRequests');
 const students=new Map((loading?[]:list(db,'students')).map(row=>[String(row.id),row]));
 const classNames=new Map(classes.map(row=>[String(row.id),row.fullName||row.name]));
 const subjects=new Map((loading?[]:list(db,'subjects')).map(row=>[String(row.id),row.fullName||row.name]));
 const pupil=(id,fallback)=>{const row=students.get(String(id));return row?.fullName||row?.name||fallback||'—';};
 const panel=(key,title,glyph,route,body)=>view.panel(key,title,homeIcon326(glyph),route,body);
 const blank=message=>view.empty(loading?'جارٍ قراءة البيانات…':message);
 function table(headers,rows,message){
  if(!rows.length)return blank(message);
  const cells=rows.map(row=>'<tr>'+row.map(value=>'<td>'+esc(value??'—')+'</td>').join('')+'</tr>').join('');
  return '<div class="ho-table"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+cells+'</tbody></table></div>';
 }
 const convert=w.SchoolAccountingV56Core?.baseValue;
 const months=view.monthsOfYear(year,today);
 const chartRows=view.collectionSeries(payments,year,today,months,convert?(r,n)=>convert(db,r,n):null);
 const charts=panel('enrollment-trend','نمو تسجيل الطلاب','chart','yearRegistration292',view.registrationGraph(summary,requests,year,today))
  +panel('collections','التحصيل الشهري · '+currency,'wallet','payments',view.graph(months,chartRows,'bars','التحصيل الشهري بعملة المدرسة',loading?'جارٍ قراءة التحصيل…':'لا توجد سندات قبض مؤرخة في الفترة.'))
  +panel('presence','نسبة الحضور اليوم','users','attendance',view.ring(attendance,loading||pendingAttendance));
 const invoices=loading?[]:finance?.invoices||rowsForYear(list(db,'invoices')).filter(alive);
 const overdue=invoices.filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(day(r.dueDate))&&day(r.dueDate)<today&&w.SchoolFinanceCore.remaining(r)>0)
  .sort((a,b)=>day(a.dueDate).localeCompare(day(b.dueDate))).slice(0,3)
  .map(r=>[pupil(r.studentId,r.studentName),day(r.dueDate),view.fmt(w.SchoolFinanceCore.remaining(r))+' '+(r.currency||currency)]);
 const receipts=payments.slice().sort((a,b)=>dated(b).localeCompare(dated(a))).slice(0,3)
  .map(r=>[pupil(r.studentId,r.studentName),dated(r),view.fmt(r.amount??r.paid??r.value)+' '+(r.currency||currency)]);
 const notices=loading?[]:(w.SchoolPortalCore?.notices?.(db,w.currentUser)||[]).slice(0,3);
 const messages=notices.length?'<ul class="ho-notices">'+notices.map(r=>'<li><span>'+homeIcon326('bell')+'</span><div><b>'+esc(r.title||r.type||'إشعار المدرسة')+'</b><p>'+esc(r.message||r.body||'')+'</p></div><small>'+esc(day(r.createdAt||r.date))+'</small></li>').join('')+'</ul>':blank('لا توجد تنبيهات متاحة لحسابك.');
 const pending=requests.filter(r=>String(r.yearId)===String(year.id)&&r.active!==false&&!r.deletedAt&&r.status==='pending')
  .sort((a,b)=>dated(a).localeCompare(dated(b))).slice(0,3).map(r=>[pupil(r.studentId,r.studentName||r.fullName),classNames.get(String(r.classId))||r.className,dated(r)||'—']);
 const exams=rowsForYear([...list(db,'examSchedules'),...nestedList(db,'examSchedules')])
  .filter(r=>day(r.date||r.examDate)>=today).sort((a,b)=>day(a.date||a.examDate).localeCompare(day(b.date||b.examDate))).slice(0,3)
  .map(r=>[subjects.get(String(r.subjectId))||r.subjectName||r.subject,classNames.get(String(r.classId))||r.className,day(r.date||r.examDate)]);
 const weekday=new Date(today+'T12:00:00Z').getUTCDay();
 const weekdayName=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][weekday];
 const inPeriod=today>=String(year.start||year.startDate||'')&&today<=String(year.end||year.endDate||'');
 const lessons=inPeriod?rowsForYear(list(db,'timetable')).filter(r=>r.day===weekdayName||String(r.day)===String(weekday))
  .sort((a,b)=>Number(a.period)-Number(b.period)).slice(0,3).map(r=>[r.period,subjects.get(String(r.subjectId))||r.subjectName,classNames.get(String(r.classId))||r.className]):[];
 const details=panel('overdue','الرسوم المتأخرة','wallet','invoices',table(['الطالب','الاستحقاق','المتبقي'],overdue,'لا توجد فواتير متأخرة ذات تاريخ استحقاق.'))
  +panel('payments','أحدث المدفوعات','sync','payments',table(['الطالب','التاريخ','المبلغ'],receipts,'لا توجد مدفوعات في السنة المختارة.'))
  +panel('notices','آخر التنبيهات','bell','notificationsV12',messages)
  +panel('requests','طلبات تسجيل بانتظار الاعتماد','clipboard','onlineRegistrationReview275',table(['الطالب','الصف','التاريخ'],pending,'لا توجد طلبات تسجيل بانتظار الاعتماد.'))
  +panel('exams','الاختبارات القادمة','book','examSchedulesV12',table(['المادة','الصف','التاريخ'],exams,'لا توجد اختبارات قادمة في السنة المختارة.'))
  +panel('schedule','جدول اليوم','calendar','scheduleGeneratorV12',table(['الحصة','المادة','الصف'],lessons,'لا توجد حصص مسجلة لهذا اليوم في السنة المختارة.'));
 return '<div class="ho-charts">'+charts+'</div><div class="ho-information">'+details+'</div>';
}

// A render can reuse its financial read. Release it before any asynchronous
// SQLite work or later save/sync event, so every next render sees live data.
function renderDashboard(snapshot,loading=false){const prior=financeRead384;financeRead384={database:w.db,value:null};try{return renderDashboardRead384(snapshot,loading);}finally{financeRead384=prior;}}
function renderDashboardRead384(snapshot,loading=false){
 if(w.SchoolOffice?.isBranchManager575?.())return w.SchoolOffice.branchDashboard575();
  if(!canManageQuickAdd())return;
  if(!loading&&w.SchoolYearView326?.active?.())return renderDashboardHydrate326();
  if(!loading&&w.SchoolQuery326?.available?.()===true&&!snapshot)return renderDashboardSql326();
  const db=w.db||{},view=w.SchoolHomeOverview,school=db.settings?.schoolName||'إدارة المدرسة';
  const today=schoolHomeToday(db),yearId=currentYear(db),currency=db.settings?.baseCurrency||'YER';
  const year=list(db,'years').find(r=>String(r.id)===String(yearId))||{id:yearId};
  const display=loading?db:w.SchoolLazyRecords725?.displayTables768?.(db,['students','payments','invoices','grades','enrollments'])||db;
  const finance=loading?null:snapshot?.finance||financeTotals(display);
  const classes=loading?[]:w.SchoolAcademicStructure292Core?.classesForYear?.(db,yearId)||inYear(list(db,'classes'),yearId).filter(r=>r.active!==false&&!r.deletedAt);
  const deferredRegistration403=!!w.SchoolYearRegistration292?.summaryAsync403;
  const yr=loading||deferredRegistration403?null:w.SchoolYearRegistration292?.summary?.(db);
  const pendingAttendance=!loading&&list(db,'attendance').length>2048;
  const attendance=loading||pendingAttendance?null:view.dailyAttendance(list(db,'attendance'),today,yearId);
  const metric=(key,title,value,glyph,tone,route,note)=>view.metric(key,title,typeof value==='number'?view.fmt(value):value,homeIcon326(glyph),tone,route,note);
  const cards=[
   metric('students','الطلاب المسجلون',yr?.registered??(loading?'—':'…'),'users','blue','yearRegistration292','في السنة الدراسية'),
   metric('staff','المعلمون والموظفون',loading?'—':selectedStaffCount537(),'award','violet','staffHubV16','كادر السنة المختارة'),
   metric('classes','الشعب الدراسية',loading?'—':classes.length,'book','mint','classes','الشعب المفعّلة'),
   metric('invoice-paid','المسدَّد من الفواتير',view.fmt(finance?.invoicePaid),'wallet','aqua','payments',currency),
   metric('due','المبالغ المستحقة',view.fmt(finance?.due),'clipboard','peach','invoices',currency),
   metric('present','الحضور اليوم',attendance?.marked?attendance.present:'—','calendar','green','attendance','من سجلات التحضير')
  ].join('');
  const extra=[
   ['unregistered','غير المسجلين',loading?'—':yr?.unregistered??'…','yearRegistration292'],
   ['transferred','المنقولون',loading?'—':yr?.transferred??'…','yearRegistration292'],
   ['grades','سجلات الدرجات',loading?'—':snapshot?.grades??inYear(list(display,'grades')).filter(r=>!r.deletedAt).length,'reportsV1393R'],
   ['inventory','الكتب وأصناف المخزون',loading?'—':snapshot?.inventory??[...list(db,'schoolBooks'),...list(db,'schoolSupplies')].filter(r=>r.active!==false&&!r.deletedAt).length,'booksInventoryHubV16'],
   ['buses','الحافلات',loading?'—':snapshot?.buses??list(db,'buses').filter(r=>!r.deletedAt).length,'transportHubV16'],
   ['collected','التحصيل المسجل',loading?'—':view.fmt(finance.paid),'payments']
  ];
  const shortcuts='<div class="ho-shortcuts">'+extra.map(([key,label,value,route])=>'<button type="button" data-sr-route="'+route+'">'+label+' '+homeBound326(key,value)+'</button>').join('')+'</div>';
  const header=view.masthead(school,w.currentUser?.name||w.currentUser?.fullName,year.name||yearId,homeDate326(today,{weekday:'long',day:'numeric',month:'long',year:'numeric'}),homeIcon326('chart'));
  const details=homeDetails326(display,today,loading,year,attendance,yr,finance,classes,pendingAttendance);
  const history='<details class="ho-history"><summary>'+homeIcon326('chart')+'الحضور خلال الأسبوع</summary><div data-sr-home-panel="attendance-week">'+homeAttendance326(db,today,loading||pendingAttendance)+'</div></details>';
  const caption='<div class="sr-dashboard-caption"><div class="repair-dashboard-actions"><button type="button" data-sr-route="systemSettings">إعدادات النظام</button><button type="button" data-sr-route="dashboardLayout">إعداد التبويبات السفلية</button></div></div>';
  const host=homeContent326('<section class="sw-page ap-home sr-home ho-home" dir="rtl">'+header+'<div class="ho-kpis">'+cards+'</div><div class="sr-home-state"><p role="status"></p><button type="button" data-sr-home-retry326 hidden>إعادة المحاولة</button></div>'+details+caption+shortcuts+history+'</section>',loading);
  homePalette();
 const summaryTicket403=(host.__registrationSummary403||0)+1;host.__registrationSummary403=summaryTicket403;
 if(!loading)homeState326(host,'srHomeQuery326','');
 if(pendingAttendance)void recentAttendance768(db,host,summaryTicket403,today,yearId);
 if(!loading && deferredRegistration403){
  const actor=w.currentUser,selectedYear=db.settings?.academicYearId,key=homeQueryContext326();
  const current=()=>w.db===db&&w.currentUser===actor&&db.settings?.academicYearId===selectedYear
   &&host===d.querySelector('.sr-home')&&host.__registrationSummary403===summaryTicket403&&key===homeQueryContext326();
  const summary=()=>w.SchoolYearRegistration292.summaryAsync403(display,current);
  const work=display===db?summary():new Promise(resolve=>setTimeout(resolve,0)).then(()=>current()?summary():null);
  work.then(result=>{
   if(!result||!current()){
    if(host.__registrationSummary403===summaryTicket403)homeStale326({host,database:db,key});
    return;
   }
   for(const field of ['students','unregistered','transferred']){
    const el=host.querySelector('[data-sr-home-bind="'+field+'"]');
    if(el)el.textContent=view.fmt(field==='students'?result.registered:result[field]);
   }
   const trend=host.querySelector('[data-sr-home-panel="enrollment-trend"]');
   if(trend)trend.innerHTML=view.registrationGraph(result,nestedList(db,'registrationRequests'),year,today);
  }).catch(error=>{if(current())homeState326(host,'srHomeQuery326',error.message||'تعذر قراءة ملخص التسجيل.');});
 }

 installQuickAddTopbar();
 installDesktopBack();
 w.SchoolAppearance?.apply?.();
 refreshBottomNav();
}
const desktopView=()=>!w.matchMedia||w.matchMedia('(min-width:701px)').matches;
function validBottom(items){
 const entries=bottomCatalog(),allowed=new Set(entries.map(item=>safeRoute(item.route)));
 const students=safeRoute('students'),hub=safeRoute('studentsHubV15');
 const destinations=uniqueRoutes(items,entries).map(item=>
  item.route===hub&&!allowed.has(hub)&&allowed.has(students)?{...item,route:students}:item);
 return uniqueRoutes(destinations.filter(item=>allowed.has(item.route)&&item.route!=='more'),entries);
}
function mobileBottom(){const c=layout();return Array.isArray(c.bottomTabs)?validBottom(c.bottomTabs).slice(0,4):validBottom(defaultPhoneBottom).slice(0,4);}
function configuredBottom(){
 if(!desktopView())return mobileBottom();
 const c=layout();
 if(Array.isArray(c.desktopBottomTabs))return validBottom(c.desktopBottomTabs).slice(0,24);
 // في الكمبيوتر تعرض الرئيسية تبويبات أكثر تلقائياً، ويمكن للمدير تخصيصها من تخطيط الرئيسية.
 return validBottom(defaultBottom).slice(0,16);
}
function updateActive(){
 const route=safeRoute(w.SchoolV12?.currentRoute||w.__v135TopRoute||w.currentPage||'dashboard');
 const financeRoutes=['feesHubV15','financeV8','classFees','invoices','payments','expenses','accountingV12','invoiceCleanupV12','currencySettings','detailedReports','bookPurchases'];
 const accountRoutes=['accountsSecurityHubV16','usersV8','rolesPermissionsV1393R','securitySettings','deviceReleaseV15','changeOwnPasswordV12','auditV12','syncTenantV12'];
 const studentRoutes=['studentsHubV15','students','yearRegistration292','studentAddV1393T','studentImportV6','guardians','promotionV12','transferDocuments','dataRequestsV12','studentFiles'];
 const staffRoutes=['staffHubV16','staff','staffDirectoryV16','staffImportV12','staffAttendanceV1393T','myAttendanceV121','staffKioskV12','leaves','evaluations','teachingAssignmentsV12','staffYearV13107','qualificationsV12'];
 const transportRoutes=['transportHubV16','transport','transportRegistryV16','buses','routes'];
 const booksRoutes=['booksInventoryHubV16','schoolUniform','textbooksV12','schoolStores','bookPurchases','bookSuppliers','bookDistribution','library','inventory'];
 const attendanceRoutes=['attendanceHubV15','attendance','staffAttendanceV1393T','staffKioskV12','morningAssembly','schoolRadio','attendanceSubmissionsV12','earlyLeave','holidaysV12'];
 d.querySelectorAll('#v12TopTabs button[data-sr-route]').forEach(button=>{
  const target=safeRoute(button.dataset.srRoute);button.classList.toggle('active',target===route||target==='grades'&&['scheduleGeneratorV12','classSubjectsV13107','teachingAssignmentsV12','examSchedulesV12','lessonPlans'].includes(route)||target==='feesHubV15'&&financeRoutes.includes(route)||target==='accountsSecurityHubV16'&&accountRoutes.includes(route)||['students','studentsHubV15'].includes(target)&&studentRoutes.includes(route)||target==='staffHubV16'&&staffRoutes.includes(route)||target==='transportHubV16'&&transportRoutes.includes(route)||target==='booksInventoryHubV16'&&booksRoutes.includes(route)||target==='attendanceHubV15'&&attendanceRoutes.includes(route));
  button.classList.toggle('v135-active',button.classList.contains('active'));
 });
}
function blockingOverlay(){
 return [...d.querySelectorAll('[aria-modal="true"]')].some(dialog=>{
  return dialog.getClientRects().length>0&&w.getComputedStyle(dialog).visibility==='visible'&&!dialog.closest('[hidden],.hidden');
 });
}
function refreshBottomNav(){
 const bar=d.getElementById('v12TopTabs');if(!bar)return;
 const shell=d.getElementById('shellView');
 if(!w.currentUser||w.SchoolPortalCore?.isPortal?.(w.currentUser)||!shell||shell.classList.contains('hidden')){
  if(bar.children.length)bar.replaceChildren();
  delete bar.dataset.srSignature;bar.hidden=true;bar.classList.add('sr-bottom-disabled');
  d.body.classList.remove('sr-bottom-bar-hidden','sr-modal-open');
  return;
 }
 const items=[...configuredBottom(),{route:'more',label:'المزيد',icon:'clipboard'}];
 const signature=JSON.stringify(items.map(({route,label,icon})=>[route,label,icon]));
 if(bar.dataset.srSignature!==signature){
  bar.replaceChildren(...items.map(item=>{const button=d.createElement('button');button.type='button';button.dataset.page=item.route;button.dataset.srRoute=item.route;if(item.route==='more'){button.dataset.srMore='1';button.setAttribute('aria-controls','drawer');}button.setAttribute('aria-label',item.label);button.innerHTML='<span data-ap-nav-icon="'+esc(item.icon||'book')+'">'+icon(item.icon||'book')+'</span><b>'+esc(item.label)+'</b>';return button;}));
  bar.dataset.srSignature=signature;bar.classList.add('sr-bottom-nav');bar.classList.toggle('sr-many-bottom',items.length>5);
 }
 bar.style.setProperty('--sr-bottom-count',String(items.length));
 const enabled=desktopView()?layout().showDesktopBottom!==false:layout().showMobileBottom!==false,modalOpen=!desktopView()&&blockingOverlay();
 bar.hidden=!enabled||modalOpen;bar.classList.toggle('sr-bottom-disabled',!enabled||modalOpen);d.body.classList.toggle('sr-bottom-bar-hidden',!enabled||modalOpen);d.body.classList.toggle('sr-modal-open',modalOpen);
 w.SchoolAppearance?.apply?.();updateActive();
}
function patchSidebar(){
 const menu=d.querySelector('#drawer nav');if(!menu||!w.SchoolNavigation?.catalog)return;
 const seen=new Set();
 menu.querySelectorAll('[data-sn-route]').forEach(button=>{const route=safeRoute(button.dataset.snRoute);if(!route||route==='dashboard')return;if(seen.has(route))button.remove();else{seen.add(route);button.dataset.snRoute=route;}});
 menu.querySelectorAll('details.sn-section').forEach(section=>{
  const summary=section.querySelector(':scope>summary'),group=String(section.dataset.snGroup||summary?.dataset.snGroup||'');
  if(!summary)return;
  const labels=new Set();
  section.querySelectorAll(':scope>button[data-sn-route]').forEach(button=>{
   const source=button.querySelector(':scope>span'),label=String(source?.textContent||button.getAttribute('aria-label')||'').trim(),key=label.replace(/\s+/g,' ').toLocaleLowerCase('ar');
   if(!label||labels.has(key)){button.remove();return;}
   labels.add(key);button.classList.add('sn-child-route');button.setAttribute('aria-label',label);
   if(button.children.length!==2||!button.firstElementChild?.classList.contains('sn-child-label')||!button.lastElementChild?.classList.contains('sn-child-arrow')){
    const title=d.createElement('span'),arrow=d.createElement('i');title.className='sn-child-label';title.textContent=label;arrow.className='sn-child-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='‹';button.replaceChildren(title,arrow);
   }
  });
  if(!desktopView()){
   if(!summary.dataset.srMobileSummary)section.open=false;summary.dataset.srMobileSummary='1';summary.setAttribute('role','button');summary.setAttribute('aria-label','عرض تبويبات '+group);
   summary.onclick=event=>{event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();const open=!section.open;menu.querySelectorAll('details.sn-section').forEach(item=>item.open=false);section.open=open;menu.dataset.snOpenGroup=open?group:'';w.__v135OpenMenuKey=open?group:'';};
  }else if(summary.dataset.srMobileSummary){
   delete summary.dataset.srMobileSummary;summary.removeAttribute('role');summary.removeAttribute('aria-label');
   summary.onclick=event=>{event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();const open=!section.open;menu.querySelectorAll('details.sn-section').forEach(item=>item.open=false);section.open=open;menu.dataset.snOpenGroup=open?group:'';w.__v135OpenMenuKey=open?group:'';};
  }
 });
}
function patchCatalog(){
 const navigation=w.SchoolNavigation;if(!navigation?.catalog||navigation.catalog.__schoolRedesign)return;
 const original=navigation.catalog;
 const wrapped=function(){const seen=new Set();return original.call(navigation).filter(item=>{const route=safeRoute(item.route);if(!route||seen.has(route))return false;seen.add(route);return true;}).map(item=>({...item,route:safeRoute(item.route),label:safeRoute(item.route)==='scheduleGeneratorV12'?'الجداول الدراسية':item.label}));};
 wrapped.__schoolRedesign=true;navigation.catalog=wrapped;
}
function patchSchoolDesignRoute(){
 const design=w.SchoolDesign;
 if(!design?.route||design.route.__schoolNavigationRedesign)return;
 const original=design.route;
 const wrapped=function(route){
  if(safeRoute(route)==='dashboard'&&canManageQuickAdd()){
   design.noteRoute?.('dashboard');
   w.SchoolBack?.enter?.('dashboard');
   renderDashboard();
   return true;
  }
  return original.apply(design,arguments);
 };
 wrapped.__schoolNavigationRedesign=true;
 design.route=wrapped;
}
w.SchoolDashboardDataRefresh=()=>{if(canManageQuickAdd()&&w.SchoolDesign?.currentRoute?.()==='dashboard'&&d.querySelector('.sr-home')){if(w.SchoolQuery326?.available?.()&&!w.SchoolYearView326?.active?.())renderDashboardSql326(true);else renderDashboard();return true;}return false;};
function refreshActiveDashboard(){
 const design=w.SchoolDesign;
 if(canManageQuickAdd()&&design?.currentRoute?.()==='dashboard'&&!d.querySelector('.sr-home'))renderDashboard();
}
function enhanceTimetable(){
 const table=d.getElementById('acTimetable');if(!table||table.dataset.srTimetable)return;
 table.dataset.srTimetable='1';table.classList.add('sr-timetable-table');
 const heads=[...table.querySelectorAll('thead th')].map(cell=>cell.textContent.trim());
 table.querySelectorAll('tbody tr').forEach(row=>[...row.children].forEach((cell,index)=>cell.dataset.label=heads[index]||'البيان'));
 const wrap=table.parentElement;if(wrap)wrap.classList.add('sr-timetable-wrap');
}
function augmentLayout(){
 const form=d.getElementById('apLayout');if(!form||form.dataset.srAugmented)return;
 form.dataset.srAugmented='1';const c=layout(),bottomItems=bottomCatalog().filter(item=>safeRoute(item.route)!=='more'),items=bottomItems.filter(item=>safeRoute(item.route)!=='dashboard'),groups=[...new Set(items.map(item=>item.group).filter(Boolean))],visible=new Set(dashboardTiles(bottomItems).filter(tile=>!tile.hidden).map(tile=>tile.route)),pending=new Map(),tone=['#07999f','#8362ca','#e2a032','#347bc7'];
 const selected=route=>pending.has(route)?pending.get(route):visible.has(route),selectedCount=group=>items.filter(item=>item.group===group&&selected(safeRoute(item.route))).length;
 const section=d.createElement('section');section.className='sr-layout-section';section.innerHTML='<h3>تبويبات الإدارات في الرئيسية</h3><p class="sw-muted">اختر الإدارة ثم أضف عدداً غير محدود من تبويباتها إلى الرئيسية. زر «كل النظام» يتيح الوصول لجميع الشاشات من الرئيسية.</p><div class="sr-layout-actions"><label>الإدارة المحددة<select id="srDepartment">'+groups.map(group=>'<option value="'+esc(group)+'">'+esc(group)+'</option>').join('')+'</select></label><button type="button" data-sr-layout="department-all">إضافة كل خدمات الإدارة</button><button type="button" data-sr-layout="dashboard-all" class="sw-primary">إضافة كل النظام للرئيسية</button></div><div id="srDepartmentRoutes" class="sr-route-picker"></div><h3>عدد تبويبات الرئيسية لكل إدارة</h3><div class="sr-group-limits">'+groups.map(group=>{const raw=c.groupLimits?.[group],max=Math.max(8,items.filter(item=>item.group===group).length),options=['<option value="">كل التبويبات المحددة</option>','<option value="0" '+(String(raw)==='0'?'selected':'')+'>إخفاء من الرئيسية</option>'];for(let i=1;i<=max;i++)options.push('<option value="'+i+'" '+(String(raw)===String(i)?'selected':'')+'>'+i+' تبويب</option>');return '<label class="sr-group-limit"><span>'+esc(group)+' <small data-sr-group-count="'+esc(group)+'">('+selectedCount(group)+' محدد)</small></span><select data-sr-limit="'+esc(group)+'">'+options.join('')+'</select></label>';}).join('')+'</div><h3>تبويبات الهاتف السفلية</h3><p class="sw-muted">اختر أربعة تبويبات، ويُضاف مركزا الإدارة المالية والحسابات والأمان إليها تلقائياً.</p><div class="sr-bottom-config">'+[0,1,2,3].map(index=>'<label><span>الموضع '+(index+1)+'</span><select data-sr-bottom="'+index+'"></select></label>').join('')+'</div><h3>تبويبات الكمبيوتر السفلية</h3><p class="sw-muted">يمكنك اختيار أي عدد من التبويبات، ويبقى مركزا الإدارة المالية والحسابات والأمان ظاهرين للوصول السريع.</p><div class="sr-layout-actions"><button type="button" data-sr-layout="desktop-all">إظهار كل تبويبات الكمبيوتر</button><button type="button" data-sr-layout="desktop-clear">إلغاء تحديد الكل</button></div><div id="srDesktopBottom" class="sr-route-picker sr-desktop-picker"></div>';
 section.insertAdjacentHTML('afterbegin','<div class="sr-home-row-settings"><div><small>كثافة عرض الرئيسية</small><h3>عدد صفوف التبويبات عند فتح كل إدارة</h3><p class="sw-muted">اضبط الكمبيوتر والهاتف بشكل مستقل، ويمكن إظهار بقية التبويبات مؤقتاً من داخل القسم.</p></div><label><span>صفوف الكمبيوتر</span><select id="srDesktopHomeRows">'+Array.from({length:12},(_,i)=>{const value=i+1;return '<option value="'+value+'" '+(value===(Number(c.desktopHomeRows)||10)?'selected':'')+'>'+value+' صفوف</option>';}).join('')+'</select></label><label><span>صفوف الهاتف</span><select id="srMobileHomeRows">'+Array.from({length:8},(_,i)=>{const value=i+1;return '<option value="'+value+'" '+(value===(Number(c.mobileHomeRows)||3)?'selected':'')+'>'+value+' صفوف</option>';}).join('')+'</select></label></div>');
 form.querySelector('#apTiles')?.before(section);
 const sectionTitles=[...section.querySelectorAll('h3')],phoneTitle=sectionTitles.find(node=>node.textContent.includes('الهاتف')),desktopTitle=sectionTitles.find(node=>node.textContent.includes('الكمبيوتر'));
 phoneTitle?.nextElementSibling&&(phoneTitle.nextElementSibling.textContent='اختر من تبويب واحد إلى أربعة فقط للهاتف، أو أخفِ الشريط السفلي بالكامل.');desktopTitle?.nextElementSibling&&(desktopTitle.nextElementSibling.textContent='اختر أي عدد من التبويبات للكمبيوتر، أو أخفِ الشريط السفلي بالكامل.');
 phoneTitle?.insertAdjacentHTML('beforebegin','<div class="sr-bottom-visibility"><label><input id="srShowMobileBottom" type="checkbox" '+(c.showMobileBottom!==false?'checked':'')+'><span>إظهار التبويبات السفلية في الهاتف</span></label><label><input id="srShowDesktopBottom" type="checkbox" '+(c.showDesktopBottom!==false?'checked':'')+'><span>إظهار التبويبات السفلية في الكمبيوتر</span></label></div>');
 const options='<option value="">إخفاء هذا الموضع</option>'+bottomCatalog().filter(item=>safeRoute(item.route)!=='more').map(item=>'<option value="'+esc(safeRoute(item.route))+'">'+esc(item.label)+'</option>').join('');
 const phone=mobileBottom();section.querySelectorAll('[data-sr-bottom]').forEach(select=>{select.innerHTML=options;select.value=phone[Number(select.dataset.srBottom)]?.route||'';});
 const desktopChosen=new Set(validBottom(Array.isArray(c.desktopBottomTabs)?c.desktopBottomTabs:configuredBottom()).map(item=>item.route));
 const refreshCounts=()=>section.querySelectorAll('[data-sr-group-count]').forEach(node=>node.textContent='('+selectedCount(node.dataset.srGroupCount)+' محدد)');
 const renderDepartment=()=>{const group=section.querySelector('#srDepartment').value,available=items.filter(item=>item.group===group);section.querySelector('#srDepartmentRoutes').innerHTML=available.map(item=>'<label><input type="checkbox" data-sr-dashboard-route="'+esc(safeRoute(item.route))+'" '+(selected(safeRoute(item.route))?'checked':'')+'><span>'+esc(item.label)+'</span></label>').join('')||'<p class="sw-muted">لا توجد خدمات لهذه الإدارة.</p>';refreshCounts();};
 const renderDesktop=()=>{section.querySelector('#srDesktopBottom').innerHTML=bottomItems.map(item=>'<label><input type="checkbox" data-sr-desktop-route="'+esc(safeRoute(item.route))+'" '+(desktopChosen.has(safeRoute(item.route))?'checked':'')+'><span>'+esc(item.label)+'</span></label>').join('');};
 section.querySelector('#srDepartment').onchange=renderDepartment;section.addEventListener('change',event=>{const target=event.target;if(target.matches('[data-sr-dashboard-route]')){pending.set(safeRoute(target.dataset.srDashboardRoute),target.checked);refreshCounts();}if(target.matches('[data-sr-desktop-route]')){const route=safeRoute(target.dataset.srDesktopRoute);target.checked?desktopChosen.add(route):desktopChosen.delete(route);}});section.addEventListener('click',event=>{const button=event.target.closest('[data-sr-layout]');if(!button)return;const action=button.dataset.srLayout;if(action==='department-all'){items.filter(item=>routeGroup(item.route)===section.querySelector('#srDepartment').value).forEach(item=>pending.set(safeRoute(item.route),true));renderDepartment();}if(action==='dashboard-all'){items.forEach(item=>pending.set(safeRoute(item.route),true));renderDepartment();}if(action==='desktop-all'){bottomItems.forEach(item=>desktopChosen.add(safeRoute(item.route)));renderDesktop();}if(action==='desktop-clear'){desktopChosen.clear();renderDesktop();}});renderDepartment();renderDesktop();
 const oldSubmit=form.onsubmit;form.onsubmit=function(event){if(typeof oldSubmit==='function')oldSubmit.call(form,event);const next=w.db?.settings?.dashboardLayout||{},byRoute=new Map((Array.isArray(next.tiles)?next.tiles:defaultTiles).map(tile=>[safeRoute(tile.route),tile]));pending.forEach((enabled,route)=>{if(enabled){const item=items.find(row=>safeRoute(row.route)===route);if(item){const old=byRoute.get(route);byRoute.set(route,{...old,id:old?.id||'redesign-'+route,route,label:old?.label||item.label,icon:old?.icon||item.icon||'book',color:old?.color||tone[byRoute.size%tone.length],hidden:false});}}else byRoute.delete(route);});const groupLimits={};section.querySelectorAll('[data-sr-limit]').forEach(select=>{if(select.value!=='')groupLimits[select.dataset.srLimit]=Number(select.value);});const bottomTabs=[...section.querySelectorAll('[data-sr-bottom]')].map(select=>({route:safeRoute(select.value),label:routeLabel(select.value)}));const desktopBottomTabs=bottomItems.filter(item=>desktopChosen.has(safeRoute(item.route))).map(item=>({route:safeRoute(item.route),label:item.label,icon:item.icon||'book'}));w.db.settings.dashboardLayout={...next,tiles:[...byRoute.values()],groupLimits,bottomTabs,desktopBottomTabs};w.saveDb?.('حفظ تبويبات الرئيسية وشريط الكمبيوتر والهاتف');renderDashboard();};
 const configuredSubmit=form.onsubmit;form.onsubmit=function(event){const bottomTabs=[...section.querySelectorAll('[data-sr-bottom]')].filter(select=>select.value).map(select=>({route:safeRoute(select.value),label:routeLabel(select.value)})),showMobileBottom=section.querySelector('#srShowMobileBottom')?.checked!==false,showDesktopBottom=section.querySelector('#srShowDesktopBottom')?.checked!==false,desktopHomeRows=Math.max(1,Math.min(12,Number(section.querySelector('#srDesktopHomeRows')?.value)||10)),mobileHomeRows=Math.max(1,Math.min(8,Number(section.querySelector('#srMobileHomeRows')?.value)||3));const result=configuredSubmit.call(form,event),next=w.db?.settings?.dashboardLayout||{};w.db.settings.dashboardLayout={...next,bottomTabs,showMobileBottom,showDesktopBottom,desktopHomeRows,mobileHomeRows};w.saveDb?.('حفظ تخطيط الرئيسية للكمبيوتر والهاتف');refreshBottomNav();return result;};
}
function install(){
 patchCatalog();
 patchSchoolDesignRoute();
 const originalShow=w.SchoolAppearance?.show,originalLayout=w.SchoolAppearance?.layout;
 if(!w.SchoolAppearance||w.SchoolAppearance.__schoolRedesign)return;
 w.SchoolAppearance.__schoolRedesign=true;
 w.SchoolAppearance.dashboard=renderDashboard;
 w.SchoolAppearance.layout=function(){originalLayout?.call(w.SchoolAppearance);setTimeout(augmentLayout,0);};
 w.SchoolAppearance.show=function(route){if(route==='dashboard')return renderDashboard();if(route==='dashboardLayout'){w.SchoolAppearance.layout();return;}return originalShow?.call(w.SchoolAppearance,route);};
 const style=d.createElement('style');style.id='school-navigation-redesign-style';style.textContent=`
details.sr-home-panel>summary{cursor:pointer;padding:14px;display:list-item}details.sr-home-panel>summary h2{display:inline-flex;align-items:center;gap:8px;margin:0;font-size:16px}details.sr-home-panel[open]>summary{border-bottom:1px solid #dce8ef}
.sr-home-state{display:flex;align-items:center;gap:8px;height:40px;min-width:0;color:#617c8f;font-size:11px}.sr-home-state p{flex:1;min-width:0;margin:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.sr-home-state [role=alert]{color:#a22727}.sr-home-state button{flex:none;padding:6px 10px;border:1px solid #d0dfe9;border-radius:9px;background:#fff;color:#184773;font:inherit}.sr-home-state button[hidden]{display:none}.sr-live-summary strong,.sr-department-total strong{font-variant-numeric:tabular-nums;white-space:nowrap}.sr-department-total{height:49px;align-content:center}.sr-department-total em{min-height:22px;display:grid;align-items:center}@media print{#schoolAutoSyncStatus,.sr-home-state{display:none!important}}
body:not(.sp-role-active) #v12TopTabs.sr-bottom-nav{position:fixed!important;top:auto!important;right:0!important;bottom:0!important;left:0!important;width:100%!important;height:auto!important;z-index:2147483000!important;display:grid!important;grid-template-columns:repeat(var(--sr-bottom-count,6),minmax(0,1fr))!important;gap:4px!important;padding:7px 6px calc(7px + env(safe-area-inset-bottom,0px))!important;background:var(--app-bottom-background,#fff)!important;border-top:1px solid #d9e5ec!important;box-shadow:0 -7px 22px #153b501c!important;isolation:isolate}
body:not(.sp-role-active) #v12TopTabs.sr-bottom-nav button{min-width:0!important;min-height:54px!important;padding:5px 3px!important;border:1px solid transparent!important;border-radius:13px!important;background:transparent!important;color:var(--app-bottom-text,#49647a)!important;display:grid!important;place-items:center!important;gap:2px!important;font:inherit!important}
body:not(.sp-role-active) #v12TopTabs.sr-bottom-nav button span{font-size:20px!important;line-height:1!important}
body:not(.sp-role-active) #v12TopTabs.sr-bottom-nav button b{font-size:10px!important;line-height:1.25!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;max-width:100%!important}
body:not(.sp-role-active) #v12TopTabs.sr-bottom-nav button.active,body:not(.sp-role-active) #v12TopTabs.sr-bottom-nav button.v135-active{background:var(--app-bottom-active,#eaf6f5)!important;color:var(--app-on-bottom-active,#147f84)!important;border-color:#bfe3e2!important}
body:not(.sp-role-active) #v12TopTabs.sr-bottom-nav.sr-bottom-disabled{display:none!important}body.sr-bottom-bar-hidden:not(.sp-role-active) #content,body.sr-bottom-bar-hidden:not(.sp-role-active) .content{padding-bottom:14px!important}
body:not(.sp-role-active) #content,body:not(.sp-role-active) .content{padding-bottom:calc(86px + env(safe-area-inset-bottom,0px))!important}
body.sd-theme #shellView>.topbar>.top-title{display:none!important}
.sr-home{max-width:1180px!important}.sr-admin-section{margin:0 0 14px}.sr-admin-heading{display:flex;align-items:center;gap:9px;margin:0 0 7px;padding:0 3px}.sr-admin-heading>span{width:34px;height:34px;display:grid;place-items:center;border-radius:11px;background:#e9f6f5;color:#087f85;font-size:18px}.sr-admin-heading h3,.sr-admin-heading small{margin:0;display:block}.sr-admin-heading h3{font-size:16px;color:#123d5e}.sr-admin-heading small{font-size:10px;color:#6d8493}.sr-admin-heading em{margin-right:auto;font-style:normal;color:#6f8390;font-size:10px}.sr-dashboard-grid{display:grid;grid-template-columns:repeat(var(--ac-tablet-cols,4),minmax(0,1fr));gap:10px}.sr-dashboard-grid button{min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;padding:14px 8px;min-height:104px;border:1px solid #dbe8ed;border-bottom:3px solid var(--tile-color,#07999f);border-radius:16px;background:#fff;color:#143d5f;box-shadow:0 5px 16px #0a416a0b;font:inherit;cursor:pointer}.sr-dashboard-grid button:hover{background:#f7fcfc}.sr-dashboard-grid button span{color:var(--tile-color,#07999f);font-size:25px}.sr-dashboard-grid button strong{font-size:20px}.sr-dashboard-grid button b{font-size:11px;text-align:center;line-height:1.45}.sr-hint{margin:4px 2px 12px;color:#6a7e8b;font-size:11px;line-height:1.8}.sr-layout-section{margin:15px 0;padding:15px;border:1px solid #e0e9ef;border-radius:16px;background:#f9fbfc}.sr-layout-section h3{margin:0 0 7px;color:#173f5f;font-size:16px}.sr-group-limits,.sr-bottom-config{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.sr-group-limit,.sr-bottom-config label{display:grid;gap:5px;color:#506779;font-size:12px}.sr-group-limit span,.sr-bottom-config span{font-weight:700}.sr-group-limit small{font-weight:400;color:#8a9aa5}.sr-bottom-config{margin-top:8px}.sr-timetable-wrap{overflow:auto}.sr-timetable-table{min-width:620px}.sr-timetable-table td:last-child{white-space:nowrap}
.sr-layout-actions{display:flex;flex-wrap:wrap;align-items:end;gap:8px;margin:9px 0}.sr-layout-actions label{display:grid;gap:4px;min-width:210px;font-size:12px;color:#506779}.sr-route-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:10px 0 16px}.sr-route-picker label{display:flex;align-items:center;gap:6px;min-width:0;padding:8px;border:1px solid #dce8ed;border-radius:10px;background:#fff;color:#294b64;font-size:11px;cursor:pointer}.sr-route-picker input{width:16px!important;height:16px!important;min-width:16px!important}.sr-route-picker span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sr-bottom-visibility{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0}.sr-bottom-visibility label{display:flex;align-items:center;gap:8px;padding:10px 12px;border:1px solid #cfe1e8;border-radius:12px;background:#fff;color:#284c65;font-size:12px;font-weight:800;cursor:pointer}.sr-bottom-visibility input{width:18px!important;height:18px!important;min-width:18px!important}
#drawer #snMenu{padding:4px!important;gap:3px!important}
#drawer #snMenu .sn-section{margin:2px 0!important;border-radius:10px!important}
#drawer #snMenu .sn-section summary{display:flex!important;align-items:center!important;gap:7px!important;min-height:35px!important;padding:6px 8px!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;font-size:11px!important}
#drawer #snMenu .sn-section summary small{margin-right:auto;flex:0 0 auto;font-size:9px!important}
#drawer #snMenu .sn-section>button{display:flex!important;align-items:center!important;gap:7px!important;min-height:33px!important;padding:6px 9px!important;font-size:11px!important}
#drawer #snMenu .sn-section>button>span{flex:1;min-width:0;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
#drawer #snMenu .sn-section>button i{flex:0 0 auto}
@media(max-width:700px){#drawer #snMenu .sn-section{display:block!important;width:100%!important;min-width:0!important;grid-template-columns:none!important}#drawer #snMenu .sn-section:not([open])>button{display:none!important}#drawer #snMenu .sn-section[open]>button.sn-child-route{display:flex!important;flex-flow:row nowrap!important;align-items:center!important;justify-content:flex-start!important;clear:both!important;width:100%!important;max-width:100%!important;min-width:0!important;box-sizing:border-box!important;height:auto!important;min-height:42px!important;margin:0!important;padding:8px 12px!important;overflow:hidden!important}#drawer #snMenu .sn-section>button.sn-child-route>.sn-child-label{display:block!important;flex:1 1 auto!important;width:auto!important;max-width:none!important;min-width:0!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;line-height:1.55!important;text-align:right!important;word-break:normal!important}#drawer #snMenu .sn-section>button.sn-child-route>.sn-child-arrow{display:grid!important;place-items:center!important;flex:0 0 24px!important;width:24px!important;height:24px!important;margin:0!important}}
.sr-home .ap-school{position:relative;display:flex;align-items:center;gap:12px}.sr-home .ap-school>div:nth-child(2){min-width:0;flex:1}
.sr-top-quick-add{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:4px!important;flex:0 0 auto!important;min-width:43px!important;height:43px!important;margin-inline:5px 0!important;padding:0 10px!important;border-radius:12px!important;font:inherit!important;font-size:11px!important;font-weight:900!important;line-height:1!important;cursor:pointer!important}.sr-top-quick-add>b{font-size:22px;line-height:1;font-weight:500}.sr-top-quick-add span{white-space:nowrap}.sr-quick-add-button{display:inline-flex;align-items:center;gap:5px;flex:0 0 auto;min-height:42px;padding:7px 12px;border:0;border-radius:13px;background:#ffca08;color:#102f58;font:inherit;font-weight:800;cursor:pointer;box-shadow:0 4px 12px #092d5922}.sr-quick-add-button:first-letter{font-size:24px;line-height:1}
.sr-admin-section{margin:0 0 9px;border:1px solid #dce8ed;border-radius:14px;background:#fff;overflow:hidden}.sr-admin-section summary{list-style:none;cursor:pointer}.sr-admin-section summary::-webkit-details-marker{display:none}.sr-admin-heading{margin:0!important;padding:9px 10px!important;min-height:54px;background:#f8fbfc}.sr-dashboard-caret{margin-right:auto;font-style:normal;font-size:19px;color:#5e7789;transition:transform .18s ease}.sr-admin-section[open] .sr-dashboard-caret{transform:rotate(180deg)}.sr-admin-section[open] .sr-admin-heading{border-bottom:1px solid #e3edf1}.sr-admin-section .sr-dashboard-grid{padding:10px}@media(max-width:700px){.sr-dashboard-grid{grid-template-columns:repeat(var(--ac-phone-cols,2),minmax(0,1fr));gap:8px}.sr-dashboard-grid button{min-height:94px;padding:11px 5px}.sr-dashboard-grid button strong{font-size:17px}.sr-dashboard-grid button b{font-size:10px}.sr-top-quick-add{width:43px!important;margin-inline:4px 0!important;padding:0!important}.sr-top-quick-add span{display:inline!important}.sr-group-limits,.sr-bottom-config{grid-template-columns:1fr}.sr-timetable-wrap{overflow:visible}.sr-timetable-table{min-width:0!important;width:100%!important;display:block!important}.sr-timetable-table thead{display:none!important}.sr-timetable-table tbody,.sr-timetable-table tr,.sr-timetable-table td{display:block!important;width:100%!important}.sr-timetable-table tr{margin:0 0 10px;border:1px solid #dbe8ef;border-radius:13px;background:#fff;padding:5px;box-shadow:0 3px 12px #153b5009}.sr-timetable-table td{display:grid!important;grid-template-columns:92px minmax(0,1fr);gap:8px;align-items:start;padding:8px 7px!important;border-bottom:1px solid #edf2f5!important;white-space:normal!important;text-align:right!important}.sr-timetable-table td:last-child{grid-template-columns:1fr;border-bottom:0!important}.sr-timetable-table td::before{content:attr(data-label);font-weight:700;color:#648092;font-size:10px}.sr-timetable-table td:last-child::before{margin-bottom:4px}.sr-timetable-table td button{font-size:10px!important;min-height:34px!important}.sr-admin-heading h3{font-size:14px}}
@media(min-width:701px){body:not(.sp-role-active) #v12TopTabs.sr-bottom-nav{display:flex!important;align-items:stretch!important;justify-content:center!important;overflow-x:auto!important;overflow-y:hidden!important;gap:5px!important;padding:7px 12px!important;scrollbar-width:thin!important}body:not(.sp-role-active) #v12TopTabs.sr-bottom-nav button{flex:1 0 82px!important;max-width:136px!important;min-height:48px!important}.sr-dashboard-grid{grid-template-columns:repeat(var(--ac-tablet-cols,4),minmax(0,1fr))}}
@media(max-width:700px){.sr-route-picker{grid-template-columns:1fr}.sr-layout-actions label{width:100%;min-width:0}.sr-bottom-visibility{grid-template-columns:1fr}}
.sr-dashboard-hero{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:94px;margin:0 0 12px;padding:17px 20px;border:1px solid #d5e7ee;border-radius:22px;background:linear-gradient(135deg,#0a4f87 0%,#087f86 100%);color:#fff;box-shadow:0 10px 26px #0b486b22}.sr-dashboard-hero:after{content:'';position:absolute;inset:auto -45px -70px auto;width:190px;height:190px;border:30px solid #ffffff12;border-radius:50%}.sr-dashboard-hero>div,.sr-dashboard-hero>button{position:relative;z-index:1}.sr-dashboard-hero small{font-size:10px;color:#d6f3f3}.sr-dashboard-hero h1{margin:2px 0;font-size:24px;line-height:1.2;color:#fff}.sr-dashboard-hero p{margin:0;font-size:11px;color:#e6f6f7}.sr-dashboard-hero>button{display:inline-flex;align-items:center;gap:7px;min-height:42px;padding:8px 13px;border:1px solid #ffffff55;border-radius:13px;background:#ffffff18;color:#fff;font:inherit;font-size:11px;font-weight:900;cursor:pointer}.sr-dashboard-hero>button:hover{background:#ffffff2a}.sr-dashboard-hero>button>svg{width:19px;height:19px}
.sr-live-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px;margin:0 0 16px}.sr-live-summary article{display:flex;align-items:center;gap:10px;min-width:0;padding:11px 12px;border:1px solid #dce8ed;border-radius:16px;background:#fff;box-shadow:0 5px 16px #123e570b}.sr-live-summary article>span{display:grid;place-items:center;flex:0 0 38px;width:38px;height:38px;border-radius:12px;background:#e9f7f6;color:#07848a;font-size:19px}.sr-live-summary article:nth-child(2)>span{background:#f0edfb;color:#7255c5}.sr-live-summary article:nth-child(3)>span{background:#fff5dc;color:#c48409}.sr-live-summary article:nth-child(4)>span{background:#e9f2fc;color:#286db5}.sr-live-summary article div{display:grid;min-width:0}.sr-live-summary small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#6d8291;font-size:9px}.sr-live-summary strong{color:#143d5f;font-size:18px;line-height:1.3}
.sr-dashboard-caption{display:flex;align-items:end;justify-content:space-between;gap:10px;margin:4px 2px 8px}.sr-dashboard-caption div{display:grid;gap:1px}.sr-dashboard-caption small{color:#16848a;font-size:9px;font-weight:800}.sr-dashboard-caption h2{margin:0;color:#133e5f;font-size:17px}.sr-dashboard-caption>span{padding:4px 8px;border-radius:20px;background:#edf5f7;color:#647c8b;font-size:9px;font-weight:800}.sr-selected-caption{margin-top:18px}
.sr-department-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}.sr-department-card{position:relative;display:grid;grid-template-columns:43px minmax(0,1fr) auto 14px;align-items:center;gap:9px;min-width:0;min-height:82px;padding:11px;border:1px solid #dbe8ed;border-right:4px solid var(--department-color,#07999f);border-radius:17px;background:linear-gradient(145deg,#fff,#f8fbfc);color:#153e5e;text-align:right;font:inherit;cursor:pointer;box-shadow:0 6px 17px #143f590c;transition:transform .16s ease,box-shadow .16s ease}.sr-department-card:hover{transform:translateY(-2px);box-shadow:0 9px 22px #143f5918}.sr-department-icon{display:grid;place-items:center;width:43px;height:43px;border-radius:14px;background:color-mix(in srgb,var(--department-color) 12%,white);color:var(--department-color);font-size:21px}.sr-department-copy{display:grid;gap:3px;min-width:0}.sr-department-copy b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12px}.sr-department-copy small{display:-webkit-box;overflow:hidden;color:#718694;font-size:9px;line-height:1.5;-webkit-box-orient:vertical;-webkit-line-clamp:2}.sr-department-total{display:grid;justify-items:center;min-width:50px;padding:5px 6px;border-radius:11px;background:#eef5f7}.sr-department-total strong{color:var(--department-color);font-size:17px;line-height:1.2}.sr-department-total em{max-width:72px;color:#637b8a;font-size:8px;font-style:normal;text-align:center;line-height:1.3}.sr-department-card>i{color:var(--department-color);font-size:18px;font-style:normal}
.sr-admin-section{border-right:4px solid var(--department-color,#07999f)!important}.sr-admin-heading>span{background:color-mix(in srgb,var(--department-color) 11%,white)!important;color:var(--department-color)!important}.sr-admin-heading em{margin-right:auto!important;margin-left:0!important}.sr-dashboard-grid .sr-dashboard-tile{display:grid!important;grid-template-columns:39px minmax(0,1fr) auto 10px!important;align-items:center!important;justify-content:stretch!important;gap:8px!important;min-height:82px!important;padding:10px!important;border:1px solid #dce8ed!important;border-bottom:1px solid #dce8ed!important;border-right:3px solid var(--tile-color,#07999f)!important;border-radius:15px!important;text-align:right!important;background:linear-gradient(145deg,#fff,#fbfdfd)!important;box-shadow:0 4px 13px #123e5709!important}.sr-dashboard-grid .sr-dashboard-tile:hover{background:#f5fbfb!important;box-shadow:0 7px 18px #123e5714!important}.sr-dashboard-grid .sr-dashboard-tile>.sr-tile-icon{display:grid!important;place-items:center!important;width:39px;height:39px;border-radius:12px;background:color-mix(in srgb,var(--tile-color) 12%,white);color:var(--tile-color)!important;font-size:19px!important}.sr-tile-copy{display:grid;gap:3px;min-width:0}.sr-tile-copy b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right!important;font-size:10px!important}.sr-tile-copy small{display:-webkit-box;overflow:hidden;color:#748895;font-size:8px;line-height:1.4;-webkit-box-orient:vertical;-webkit-line-clamp:2}.sr-tile-metric{display:grid;justify-items:center;min-width:43px}.sr-dashboard-grid .sr-tile-metric strong{color:var(--tile-color)!important;font-size:15px!important;line-height:1.2}.sr-tile-metric em{max-width:62px;color:#6b808d;font-size:7px;font-style:normal;text-align:center;line-height:1.3}.sr-dashboard-tile>i{color:var(--tile-color);font-size:16px;font-style:normal}.sr-show-more{display:block;margin:0 auto 10px;padding:7px 13px;border:1px solid #cfe1e7;border-radius:20px;background:#f5fafb;color:#196d79;font:inherit;font-size:10px;font-weight:800;cursor:pointer}
.sr-home-row-settings{display:grid;grid-template-columns:minmax(260px,1fr) minmax(145px,210px) minmax(145px,210px);align-items:end;gap:10px;margin:0 0 16px;padding:14px;border:1px solid #cfe3e9;border-radius:16px;background:linear-gradient(135deg,#edf8f7,#f7f9fd)}.sr-home-row-settings h3{margin:1px 0 2px!important}.sr-home-row-settings>div>small{color:#078188;font-size:10px;font-weight:900}.sr-home-row-settings p{margin:0}.sr-home-row-settings label{display:grid;gap:5px;color:#37566b;font-size:11px;font-weight:800}.sr-home-row-settings select{width:100%}
.sr-desktop-back{display:none!important}.sr-desktop-back:disabled{opacity:.42;cursor:default!important}
@media(min-width:701px){.sr-desktop-back{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;min-width:104px!important;height:43px!important;padding:0 11px!important;border:1px solid #cfdfe6!important;border-radius:12px!important;background:#fff!important;color:#244d68!important;font:inherit!important;font-size:10px!important;font-weight:900!important;cursor:pointer!important;box-shadow:0 3px 10px #173b5010!important}.sr-desktop-back>span{font-size:17px;transform:scaleX(-1)}.sr-desktop-back>b{white-space:nowrap}.sr-home{max-width:1280px!important}}
@media(max-width:900px) and (min-width:701px){.sr-department-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.sr-live-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){.sr-dashboard-hero{min-height:82px;padding:14px;border-radius:18px}.sr-dashboard-hero h1{font-size:20px}.sr-dashboard-hero p{font-size:9px}.sr-dashboard-hero>button{width:42px;min-width:42px;padding:0;justify-content:center}.sr-dashboard-hero>button span{display:none}.sr-live-summary{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-bottom:13px}.sr-live-summary article{padding:8px;gap:7px;border-radius:13px}.sr-live-summary article>span{width:33px;height:33px;flex-basis:33px;font-size:16px}.sr-live-summary strong{font-size:15px}.sr-department-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.sr-department-card{grid-template-columns:36px minmax(0,1fr);gap:7px;min-height:92px;padding:9px;border-radius:15px}.sr-department-icon{width:36px;height:36px;font-size:17px}.sr-department-copy b{font-size:10px}.sr-department-copy small{font-size:8px}.sr-department-total{grid-column:1/-1;display:flex;justify-content:flex-start;align-items:center;gap:4px;width:100%;min-width:0;padding:4px 7px}.sr-department-total strong{font-size:13px}.sr-department-total em{max-width:none;font-size:8px}.sr-department-card>i{display:none}.sr-selected-caption>span{max-width:160px;text-align:center;line-height:1.4}.sr-dashboard-grid .sr-dashboard-tile{grid-template-columns:34px minmax(0,1fr)!important;grid-template-rows:auto auto!important;min-height:93px!important;padding:9px!important;gap:6px!important}.sr-dashboard-grid .sr-dashboard-tile>.sr-tile-icon{width:34px;height:34px;font-size:16px!important}.sr-tile-copy b{font-size:9px!important}.sr-tile-copy small{font-size:7.5px}.sr-tile-metric{grid-column:1/-1;display:flex;justify-content:flex-start;align-items:center;gap:4px;width:100%;min-width:0}.sr-dashboard-grid .sr-tile-metric strong{font-size:13px!important}.sr-tile-metric em{max-width:none}.sr-dashboard-tile>i{display:none}.sr-home-row-settings{grid-template-columns:1fr 1fr;padding:11px}.sr-home-row-settings>div{grid-column:1/-1}.sr-home-row-settings label{min-width:0}.sr-desktop-back{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:4px!important;min-width:42px!important;height:40px!important;padding:0 8px!important;border:1px solid #cfdfe6!important;border-radius:11px!important;background:#fff!important;color:#244d68!important;font:inherit!important;font-size:9px!important;font-weight:900!important}.sr-desktop-back>b{display:none!important}.sr-desktop-back>span{font-size:18px!important;transform:scaleX(-1)}}
@media(max-width:700px){.sr-desktop-back{display:none!important}body.sr-modal-open:not(.sp-role-active) #v12TopTabs.sr-bottom-nav{display:none!important}body.sr-modal-open:not(.sp-role-active) #content,body.sr-modal-open:not(.sp-role-active) .content{padding-bottom:14px!important}#schoolPortal [data-sp="back"]{display:none!important}#toast,.toast{top:calc(env(safe-area-inset-top,0px) + 12px)!important;bottom:auto!important;height:auto!important;z-index:2147483700!important}body.sr-modal-open #toast,body.sr-modal-open .toast{top:calc(env(safe-area-inset-top,0px) + 12px)!important;bottom:auto!important}.modal-mask,.sw-dialog{z-index:2147483500!important}}
/* The home workspace owns its geometry. Refreshes update the bound values and
   panel contents while these cards and all navigation buttons stay in place. */
html body #shellView .sr-home{width:100%!important;max-width:1440px!important;padding:16px 22px!important;margin:0 auto!important;color:#183b68;box-sizing:border-box}
html body #shellView .sr-home .sr-dashboard-hero{padding:8px 2px 17px!important;min-height:88px!important;margin-bottom:7px!important;background:transparent!important;border:0!important;box-shadow:none!important;border-radius:0!important;color:#183b68;overflow:visible}
html body #shellView .sr-home .sr-dashboard-hero:after{display:none}
html body #shellView .sr-home .sr-dashboard-hero h1{font-size:23px!important;line-height:1.5!important;margin:2px 0!important;color:#183b68}
html body #shellView .sr-home .sr-dashboard-hero h1>span{font-size:22px}
html body #shellView .sr-home .sr-dashboard-hero p{font-size:12px!important;color:#71849a}
html body #shellView .sr-home .sr-dashboard-hero small{font-size:10px!important;color:#67829b}
.sr-home-date{display:flex;align-items:center;gap:10px;padding:10px 14px;border:1px solid #e0e9f2;border-radius:12px;background:#fff;white-space:nowrap}
.sr-home-date>span{color:#4076b3;display:grid;place-items:center}.sr-home-date>span svg{width:25px;height:25px}.sr-home-date>div{display:grid;gap:4px}.sr-home-date b{font-size:11px;color:#355b84}
html body #shellView .sr-home .sr-live-summary{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px!important;margin:0 0 18px!important}
html body #shellView .sr-home .sr-live-summary article{--kpi-color:#3d80d0;--kpi-bg:#eef5ff;--kpi-border:#d5e5fa;position:relative;overflow:hidden;min-height:116px!important;padding:17px 15px!important;gap:11px;border-radius:17px!important;border:1px solid var(--kpi-border)!important;background:var(--kpi-bg)!important;box-shadow:0 3px 9px #163f6510!important;align-items:flex-start}
html body #shellView .sr-home .sr-live-summary .sr-home-kpi-green{--kpi-color:#33a271;--kpi-bg:#edf8f2;--kpi-border:#d5ebdd}
html body #shellView .sr-home .sr-live-summary .sr-home-kpi-orange{--kpi-color:#da943a;--kpi-bg:#fff7eb;--kpi-border:#f0e2ca}
html body #shellView .sr-home .sr-live-summary .sr-home-kpi-purple{--kpi-color:#9a71d6;--kpi-bg:#f6f0fc;--kpi-border:#e6d9f6}
html body #shellView .sr-home .sr-live-summary article>span{width:43px;height:43px;flex:0 0 43px;border-radius:13px;background:var(--kpi-color);color:white;font-size:23px;margin-top:6px;box-shadow:0 3px 7px #17365c0e}
html body #shellView .sr-home .sr-live-summary article>span svg{width:26px;height:26px}
html body #shellView .sr-home .sr-live-summary article>div{position:relative;z-index:1;gap:5px;flex:1}
html body #shellView .sr-home .sr-live-summary small{font-size:11px!important;color:#476586;white-space:normal;line-height:1.5;min-height:17px}
html body #shellView .sr-home .sr-live-summary strong{font-size:29px!important;font-weight:900;line-height:1.2;color:#153864;min-width:4ch;min-height:35px}
html body #shellView .sr-home .sr-live-summary p{margin:0;color:#71839a;font-size:9px;line-height:1.5;min-height:14px}
.sr-home-spark{position:absolute;display:flex;align-items:end;gap:4px;bottom:15px;left:15px;height:37px;opacity:.2}.sr-home-spark b{width:7px;height:20px;border-radius:3px;background:var(--kpi-color)}.sr-home-spark b:nth-child(2){height:29px}.sr-home-spark b:nth-child(3){height:36px}
.sr-home-main-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-areas:'attendance attendance exams exams' 'inventory transport payments payments' 'quick quick notices notices';gap:16px;margin-bottom:22px;align-items:stretch}
.sr-home-panel{min-width:0;overflow:hidden;border:1px solid #e0e8f1;border-radius:17px;background:#fff;box-shadow:0 3px 12px #12395f08}
.sr-home-panel-attendance{grid-area:attendance}.sr-home-panel-exams{grid-area:exams}.sr-home-panel-payments{grid-area:payments}.sr-home-panel-inventory{grid-area:inventory}.sr-home-panel-transport{grid-area:transport}.sr-home-panel-notices{grid-area:notices}.sr-home-panel-quick{grid-area:quick}
.sr-home-panel>header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;border-bottom:1px solid #edf1f6;min-height:50px;box-sizing:border-box}
.sr-home-panel h2{display:flex;align-items:center;gap:7px;margin:0;font-size:13px;line-height:1.5;color:#224675}.sr-home-panel h2 svg{width:19px;height:19px;color:#5383bb;flex:none}
.sr-home-panel>header button{flex:none;border:0;background:transparent;color:#69809e;padding:4px;font:inherit;font-size:9px;cursor:pointer;min-height:30px}
.sr-home-panel>header button:hover{color:#2364b1}.sr-home-panel>header button:focus-visible,.sr-home .sr-department-card:focus-visible{outline:3px solid #80b5f0;outline-offset:-3px}
.sr-home-panel>[data-sr-home-panel]{min-width:0;min-height:210px;box-sizing:border-box}.sr-home-panel-payments>[data-sr-home-panel],.sr-home-panel-inventory>[data-sr-home-panel],.sr-home-panel-transport>[data-sr-home-panel]{min-height:203px}.sr-home-panel-quick>[data-sr-home-panel],.sr-home-panel-notices>[data-sr-home-panel]{min-height:148px}
.sr-home-empty{display:flex;align-items:center;justify-content:center;text-align:center;min-height:180px;margin:0;padding:15px 25px;box-sizing:border-box;font-size:11px;color:#8a99ac;line-height:1.9}
.sr-home-period{margin:10px 15px 0;font-size:10px;color:#71869f}.sr-home-attendance-chart{position:relative;padding:0 12px}.sr-home-attendance-chart svg{display:block;width:100%;height:200px;direction:ltr}.sr-chart-grid line{stroke:#edf1f6;stroke-width:1}.sr-chart-grid text,.sr-chart-day{fill:#7d90a8;font-size:9px}.sr-chart-line{fill:none;stroke:#5e96db;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.sr-chart-point{fill:#5e96db;stroke:#fff;stroke-width:2}.sr-home-chart-empty{position:absolute;top:62px;right:30px;left:30px;text-align:center;line-height:1.7;font-size:10px;color:#8092a9;background:#ffffffcf;padding:6px}
.sr-home-table-wrap{width:100%;overflow:auto;scrollbar-width:thin}.sr-home-table-wrap table{width:100%;border-collapse:collapse;table-layout:auto;color:#4b6280;font-size:10px;white-space:nowrap;min-width:420px}.sr-home-panel-payments table{min-width:480px}.sr-home-table-wrap th{font-weight:700;background:#f7f9fc;color:#6e819d;padding:10px 12px;text-align:right;border-bottom:1px solid #e9eff6}.sr-home-table-wrap td{padding:10px 12px;text-align:right;border-bottom:1px solid #f0f3f7;max-width:170px;overflow:hidden;text-overflow:ellipsis}.sr-home-table-wrap tr:last-child td{border-bottom:0}.sr-home-subject{display:inline-block;border-radius:7px;padding:4px 8px;background:#f1f5fc;color:#476991}.sr-home-person{display:flex;align-items:center;gap:7px}.sr-home-person i{display:grid;place-items:center;flex:none;width:26px;height:26px;border-radius:50%;background:#eaf2fd;color:#4c82bd;font-style:normal;font-size:12px}.sr-home-person b{font-weight:600}.sr-home-amount{font-variant-numeric:tabular-nums;color:#2b8a67;font-weight:700}.sr-home-paid{display:inline-block;background:#eef8f0;border:1px solid #dfefe3;color:#4e9367;border-radius:7px;padding:3px 8px;font-size:9px}
.sr-home-mini-metric{display:grid;justify-items:center;align-content:center;gap:10px;height:203px;padding:15px;box-sizing:border-box}.sr-home-mini-metric>span{display:grid;place-items:center;width:65px;height:65px;border:7px solid #e2edf9;border-radius:50%;color:#5a8bcb;background:#f6f9fe}.sr-home-mini-metric>span svg{width:30px;height:30px}.sr-home-panel-transport .sr-home-mini-metric>span{border-color:#f8e9d5;color:#d19a4b;background:#fffbf3}.sr-home-mini-metric>strong{font-size:24px;line-height:1.3;color:#2c507b;font-variant-numeric:tabular-nums;min-width:4ch;text-align:center}.sr-home-mini-metric>small{font-size:10px;color:#7b90a7}
.sr-home-quick-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:10px}.sr-home-quick-stats .sr-home-mini-metric{height:128px;padding:8px;gap:7px;border-radius:13px;background:#f4f8fe}.sr-home-quick-stats .sr-home-mini-metric:nth-child(2){background:#fbf7ee}.sr-home-quick-stats .sr-home-mini-metric:nth-child(3){background:#f7f1fc}.sr-home-quick-stats .sr-home-mini-metric:nth-child(4){background:#eef8f4}.sr-home-quick-stats .sr-home-mini-metric>span{width:31px;height:31px;border:0;background:transparent}.sr-home-quick-stats .sr-home-mini-metric>span svg{width:24px;height:24px}.sr-home-quick-stats .sr-home-mini-metric>strong{font-size:21px}.sr-home-quick-stats .sr-home-mini-metric>small{font-size:9px;text-align:center;line-height:1.5}
.sr-home-notices{padding:3px 13px}.sr-home-notices article{display:flex;gap:9px;align-items:start;padding:10px 0;border-bottom:1px solid #eef2f7;border-radius:0!important;box-shadow:none!important;background:transparent!important}.sr-home-notices article:last-child{border-bottom:0}.sr-home-notices article>span{display:grid;place-items:center;flex:none;width:28px;height:28px;background:#fff5e7;color:#d4a157;border-radius:8px}.sr-home-notices article svg{width:18px;height:18px}.sr-home-notices article>div{flex:1;min-width:0}.sr-home-notices article b{font-size:11px;color:#3c5a7e}.sr-home-notices article p{font-size:10px;line-height:1.65;color:#8a99aa;margin:3px 0 0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.sr-home-notices article>small{color:#9aa8b9;font-size:8px;white-space:nowrap}
html body #shellView .sr-home .sr-dashboard-caption{margin:0 0 10px!important;align-items:center}.sr-home .sr-dashboard-caption .repair-dashboard-actions{display:flex;flex-wrap:wrap;justify-content:end;gap:6px}.sr-home .repair-dashboard-actions button{padding:6px 10px;border:1px solid #d7e4f0;background:#f7fafd;border-radius:9px;font:inherit;font-size:10px;color:#466c94;cursor:pointer}
html body #shellView .sr-home .sr-department-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:10px!important}html body #shellView .sr-home .sr-department-card{min-height:84px!important;border-radius:14px!important;padding:11px!important;transition:background .16s ease,box-shadow .16s ease;transform:none!important}
html body #shellView .sr-home .sr-department-copy b{font-size:12px!important}html body #shellView .sr-home .sr-department-copy small{font-size:10px!important}
@media(max-width:1100px) and (min-width:701px){html body #shellView .sr-home{padding:14px!important}html body #shellView .sr-home .sr-live-summary{grid-template-columns:repeat(2,minmax(0,1fr))}.sr-home-date{white-space:normal}.sr-home-main-grid{grid-template-areas:'attendance attendance exams exams' 'inventory transport notices notices' 'payments payments payments payments' 'quick quick quick quick'}html body #shellView .sr-home .sr-department-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
@media(max-width:700px){
 html body #shellView .sr-home{padding:10px!important}
 html body #shellView .sr-home .sr-dashboard-hero{display:flex!important;flex-direction:row!important;align-items:center!important;padding:17px 15px!important;min-height:113px!important;margin:0 0 14px!important;border-radius:18px!important;background:linear-gradient(120deg,#2965b1,#5898df)!important;color:#fff;box-shadow:0 5px 14px #16487b12!important;overflow:hidden}
 html body #shellView .sr-home .sr-dashboard-hero:after{display:block;inset:auto -35px -85px auto;width:180px;height:180px;border-color:#ffffff0f}
 html body #shellView .sr-home .sr-dashboard-hero h1{font-size:18px!important;color:#fff}
 html body #shellView .sr-home .sr-dashboard-hero p{font-size:10px!important;color:#e9f1fd;max-width:245px;line-height:1.8!important}
 html body #shellView .sr-home .sr-dashboard-hero small{font-size:9px!important;color:#dceaff}
 .sr-home-date{display:none}
 html body #shellView .sr-home .sr-live-summary{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px!important;margin-bottom:15px!important}
 html body #shellView .sr-home .sr-live-summary article{min-height:116px!important;padding:12px 10px!important;gap:8px}
 html body #shellView .sr-home .sr-live-summary article>span{width:32px;height:32px;flex-basis:32px;margin-top:3px;border-radius:10px}
 html body #shellView .sr-home .sr-live-summary article>span svg{width:21px;height:21px}
 html body #shellView .sr-home .sr-live-summary small{font-size:10px!important;min-height:30px;line-height:1.5}
 html body #shellView .sr-home .sr-live-summary strong{font-size:25px!important;min-height:30px}
 html body #shellView .sr-home .sr-live-summary p{font-size:8px;line-height:1.6;min-height:25px}
 .sr-home-spark{display:none}
 .sr-home-main-grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-areas:'attendance notices' 'payments payments' 'inventory transport' 'exams exams' 'quick quick';gap:10px;margin-bottom:16px}
 .sr-home-panel{border-radius:14px}.sr-home-panel>header{padding:9px;gap:4px;min-height:47px}.sr-home-panel h2{font-size:10px;line-height:1.5;gap:4px}.sr-home-panel h2 svg{width:15px;height:15px}.sr-home-panel>header button{font-size:8px;padding:3px;white-space:nowrap}
 .sr-home-panel-attendance>header,.sr-home-panel-notices>header{flex-wrap:wrap}.sr-home-panel-attendance>header button,.sr-home-panel-notices>header button{margin-inline-start:auto}
 .sr-home-panel>[data-sr-home-panel]{min-height:190px}.sr-home-panel-attendance>[data-sr-home-panel],.sr-home-panel-notices>[data-sr-home-panel]{height:220px;overflow:auto}.sr-home-panel-quick>[data-sr-home-panel]{min-height:140px}
 .sr-home-period{margin:9px 9px 0;font-size:8px;line-height:1.6}.sr-home-attendance-chart{padding:0 4px}.sr-home-attendance-chart svg{height:145px}.sr-home-chart-empty{font-size:9px;top:51px;right:14px;left:14px;padding:4px}.sr-home-notices{padding:3px 8px}.sr-home-notices article{gap:5px}.sr-home-notices article>span{width:22px;height:22px}.sr-home-notices article>small{display:none}.sr-home-notices article b{font-size:9px}.sr-home-notices article p{font-size:8px}.sr-home-empty{padding:13px;min-height:190px;font-size:10px}
 .sr-home-mini-metric{height:195px}.sr-home-quick-stats{padding:8px;gap:5px}.sr-home-quick-stats .sr-home-mini-metric{height:126px;padding:5px}.sr-home-quick-stats .sr-home-mini-metric>strong{font-size:17px;min-width:0}.sr-home-quick-stats .sr-home-mini-metric>small{font-size:8px}
 html body #shellView .sr-home .sr-dashboard-caption{align-items:start;gap:8px}.sr-home .sr-dashboard-caption h2{font-size:15px}.sr-home .sr-dashboard-caption .repair-dashboard-actions{max-width:60%;gap:5px}.sr-home .repair-dashboard-actions button{padding:5px 7px;font-size:9px;flex:none}
 html body #shellView .sr-home .sr-department-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:9px!important}
 html body #shellView .sr-home .sr-department-card{min-height:120px!important;padding:10px!important;grid-template-columns:32px minmax(0,1fr);gap:7px}
 html body #shellView .sr-home .sr-department-copy b{font-size:10px!important;line-height:1.5}html body #shellView .sr-home .sr-department-copy small{font-size:9px!important;line-height:1.6}
 .sr-home .sr-department-icon{width:32px;height:32px;border-radius:10px}.sr-home .sr-department-icon svg{width:20px;height:20px}.sr-home .sr-department-total{height:30px;padding:4px 6px}.sr-home .sr-department-total em{min-height:0}.sr-home .sr-home-state{height:43px;font-size:10px}
}
`;
 d.head.appendChild(style);
 // Page changes update active tabs, but only a changed drawer needs full menu normalization.
 let navRefreshQueued=false,sidebarDirty729=true,sidebarMenu729=null;
 const normalizeSidebar729=()=>{const menu=d.querySelector('#drawer nav');if(!sidebarDirty729&&menu===sidebarMenu729)return;sidebarDirty729=false;sidebarMenu729=menu;patchSidebar();};
 const scheduleNavRefresh=()=>{if(navRefreshQueued)return;navRefreshQueued=true;const run=()=>{navRefreshQueued=false;if(!w.currentUser){sidebarDirty729=true;refreshBottomNav();return;}homePalette();normalizeSidebar729();refreshBottomNav();enhanceTimetable();installQuickAddTopbar();installDesktopBack();bindDashboardAccordion();};if(w.requestAnimationFrame)w.requestAnimationFrame(run);else w.setTimeout(run,0);};
 const observer=new MutationObserver(scheduleNavRefresh);observer.observe(d.body,{childList:true});const content=d.getElementById('content');if(content)observer.observe(content,{childList:true});
 const drawer729=d.getElementById('drawer');if(drawer729)new MutationObserver(()=>{sidebarDirty729=true;scheduleNavRefresh();}).observe(drawer729,{childList:true,subtree:true});
 d.addEventListener('click',e=>{const expand=e.target.closest('[data-sr-expand-group]');if(expand){e.preventDefault();e.stopImmediatePropagation();const group=expand.dataset.srExpandGroup,entry=dashboardGroups().find(item=>item.group===group),section=expand.closest('.sr-admin-section');if(!entry||!section)return;expandedGroups.has(group)?expandedGroups.delete(group):expandedGroups.add(group);section.querySelector('.sr-dashboard-grid')?.remove();section.querySelector('.sr-show-more')?.remove();section.insertAdjacentHTML('beforeend',cardGrid(entry.items,layout(),group));return;}const department=e.target.closest('[data-sr-department]');if(department){e.preventDefault();(w.SchoolV1393Revision?.go||w.go)?.(department.dataset.srDepartmentRoute);return;}const routeButton=e.target.closest('[data-sr-route]');if(routeButton){e.preventDefault();if(routeButton.closest('#v12TopTabs'))e.stopImmediatePropagation();if(routeButton.hasAttribute('data-sr-more'))w.toggleDrawer?.();else (w.SchoolV1393Revision?.go||w.go)?.(routeButton.dataset.srRoute);}},true);
 d.addEventListener('click',e=>{const quick=e.target.closest('[data-sr-quick-add],[data-sr-top-quick-add]');if(!quick)return;e.preventDefault();w.SchoolQuickAdd?.open?.();});
 let lastDesktop=desktopView();w.addEventListener('resize',()=>{const nextDesktop=desktopView();patchSidebar();refreshBottomNav();if(nextDesktop!==lastDesktop&&d.querySelector('.sr-home')){lastDesktop=nextDesktop;renderDashboard();}else lastDesktop=nextDesktop;},{passive:true});
 const refresh=()=>{homePalette();patchCatalog();patchSchoolDesignRoute();patchSidebar();refreshBottomNav();enhanceTimetable();installQuickAddTopbar();installDesktopBack();bindDashboardAccordion();refreshActiveDashboard();};
 d.addEventListener('school:session',()=>{
  w.SchoolNavigation?.render?.(d.querySelector('#drawer nav'));
  refreshBottomNav();
  setTimeout(refresh,0);
 });
 setTimeout(refresh,0);
 if(d.readyState!=='complete')w.addEventListener('load',scheduleNavRefresh,{once:true});
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
