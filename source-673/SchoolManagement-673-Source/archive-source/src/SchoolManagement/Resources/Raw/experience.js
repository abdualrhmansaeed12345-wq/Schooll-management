/* Shared management centers; existing routes remain available unchanged. */
(function(w,d){'use strict';
  const D=()=>w.db||{},U=()=>w.currentUser, E=()=>w.SchoolErpCore, A=()=>w.SchoolAcademicCore;
  const admin=()=>!!U()&&!!w.SchoolWorkspaceCore?.admin(U());
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const go=(r)=>{const f=w.SchoolV1393Revision?.go||w.go;if(f)f(r);};
  const hubs={
    studentsHubV15:{title:'إدارة الطلاب',intro:'ملف الطالب وحسابه ونتائجه من مركز واحد.',items:[
      ['students','سجل الطلاب','البحث والتعديل وعرض الملف الكامل','◉'],
      ['studentAddV1393T','إضافة طالب','إدخال بيانات طالب أو طالبة','＋'],
      ['studentImportV6','استيراد الطلاب','استيراد القوائم مع مراجعة البيانات','⇧'],
      ['guardians','أولياء الأمور','الربط بالأبناء وبيانات التواصل','♧'],
      ['schoolDesignsV15','البطاقات والجداول','اختيار الطالب وطباعة بياناته','▤'],
      ['promotionV12','الترقية والنقل','إجراءات العام الدراسي مع حفظ الأرشيف','↗'],
      ['transferDocuments','خطابات نقل الطلاب','إصدار ومراجعة مستندات وخطابات النقل','◇'],
      ['usersV8','حسابات الطلاب','إدارة الحسابات وكلمات المرور','♙'],
      ['dataRequestsV12','طلبات تعديل البيانات','مراجعة الطلبات واعتمادها','✓']]},
    attendanceHubV15:{title:'إدارة الحضور والتواصل',intro:'حضور الطلاب والموظفين والأذونات والتنبيهات والتواصل المدرسي من مركز واحد.',items:[
      ['attendance','حضور الطلاب','قوائم الفصول والتحضير اليومي','✓'],
      ['attendanceSubmissionsV12','ترحيل وإقفال الحضور','مراجعة واعتماد التحضير المرحّل','▣'],
      ['staffAttendanceV1393T','حضور الموظفين','الحضور والانصراف اليومي','◷'],
      ['leaveRequestsV12','طلبات الأذونات والأعذار','مراجعة الطلبات الواردة والرد عليها','◇'],
      ['earlyLeave','أذونات الخروج','متابعة خروج الطلاب المبكر','↪'],
      ['notificationsV12','التواصل والإشعارات','إرسال ومراجعة التنبيهات للمستخدمين','♢'],
      ['announcements','التعميمات','نشر التعاميم المدرسية للفئات المحددة','◉'],
      ['complaintsV12','الشكاوى والمقترحات','مراجعة رسائل المستخدمين والرد عليها','♧'],
      ['appointmentsV12','المواعيد','تنظيم المواعيد والزيارات المدرسية','▦'],
      ['morningAssembly','الطابور الصباحي','إدارة برامج وأنشطة الطابور','☀'],
      ['schoolRadio','الإذاعة المدرسية','جدولة فقرات وبرامج الإذاعة','◈'],
      ['studentDevelopmentV17','الأنشطة والمسابقات والتميز','تسجيل الأنشطة والسلوك والإنجازات حسب الطالب والمادة','★'],
      ['holidaysV12','الإجازات الرسمية','إدارة الإجازات المؤثرة في الحضور','▥'],
      ['reportsV1393R','تقارير الحضور والتواصل','التصفية والطباعة ومراجعة المؤشرات','↗']]},
    accountsSecurityHubV16:{title:'الحسابات والأمان',intro:'إدارة المستخدمين وكلمات المرور والصلاحيات وحماية الدخول والأجهزة من مركز واحد.',items:[
      ['usersV8','المستخدمون وكلمات المرور','إنشاء الحسابات وتعديلها وربطها بالطلاب والموظفين','♙'],
      ['rolesPermissionsV1393R','الأدوار والصلاحيات','تحديد ما يستطيع كل دور عرضه وتنفيذه','♜'],
      ['securitySettings','الأمان والبصمة','إعداد حماية الدخول والبصمة والتحقق لأول مرة','◇'],
      ['deviceReleaseV15','فك ارتباط الجهاز','السماح للمستخدم بربط حسابه بجهاز جديد','⇄'],
      ['changeOwnPasswordV12','تغيير كلمة مروري','تحديث كلمة مرور حساب مدير النظام بأمان','●'],
      ['auditV12','سجل العمليات','مراجعة العمليات الإدارية والحساسة المسجلة','▤'],
      ['syncTenantV12','اتصال الأجهزة والمزامنة','ربط الكمبيوتر وأندرويد بخادم المدرسة نفسه','↻'],
      ['backupV12','النسخ الاحتياطية','حفظ نسخة آمنة قبل التغييرات الكبيرة','▣']]},
    staffHubV16:{title:'الموظفون والمعلمون',intro:'ملفات الكادر والتكليفات والدوام والإجازات والتقييمات في مركز إداري واحد.',items:[
      ['staffDirectoryV16','سجل الموظفين والمعلمين','عرض الملفات والبيانات الوظيفية والتواصل','♙'],
      ['staffImportV12','استيراد الموظفين','إضافة قوائم الموظفين والمعلمين مع مراجعتها','⇧'],
      ['staffYearV13107','موظفو السنة الدراسية','تحديد الكادر العامل في السنة الحالية','▦'],
      ['teachingAssignmentsV12','تكليفات المعلمين','ربط المعلمين بالفصول والمواد والحصص','▤'],
      ['staffAttendanceV1393T','الحضور والانصراف','مراجعة دوام الموظفين والمعلمين اليومي','✓'],
      ['myAttendanceV121','حضوري الشخصي','عرض حضور وانصراف حساب الموظف الحالي','●'],
      ['leaves','إجازات الموظفين','تسجيل ومتابعة الإجازات والأذونات','◇'],
      ['evaluations','تقييم الأداء','متابعة تقييمات الكادر خلال السنة','▥'],
      ['qualificationsV12','المؤهلات والتخصصات','إدارة المؤهلات والتخصصات الوظيفية','♜'],
      ['financeV8','السندات والرواتب','الوصول إلى السندات المالية للموظفين','＋'],
      ['financeRelationsV17','الحساب المالي للكادر','مراجعة صرف المعلمين والموظفين والسائقين من سجل موحد','≡']]},
    transportHubV16:{title:'إدارة المواصلات',intro:'الحافلات وخطوط السير وتخصيص الطلاب وفواتير النقل من مركز واحد.',items:[
      ['transportRegistryV16','تخصيص المواصلات للطلاب','ربط الطالب بالحافلة وخط السير في السنة الحالية','♙'],
      ['buses','الحافلات','إدارة بيانات الحافلات والسائقين والسعة','▣'],
      ['routes','خطوط السير والمحطات','تعريف المسارات والمحطات ورسوم النقل','↗'],
      ['invoices','فواتير المواصلات','إنشاء ومراجعة فواتير رسوم النقل للطلاب','▤'],
      ['payments','تحصيل رسوم النقل','تسجيل الدفعات وسندات القبض المرتبطة','＋'],
      ['staffDirectoryV16','السائقون والمشرفون','إدارة بيانات سائقي ومشرفي الحافلات','♜'],
      ['financeRelationsV17','حسابات السائقين والطلاب','مراجعة رسوم النقل وصرف السائقين','≡'],
      ['transportReportsV25','تقارير الحافلات والسائقين','عرض السعة والطلاب الموجودين في كل حافلة ومسار','▤']]},
    booksInventoryHubV16:{title:'إدارة الكتب والمخزون المدرسي',intro:'الكتب والمخازن والمشتريات والتوزيع والمكتبة والعهد في مركز واحد.',items:[
      ['textbooksV12','الكتب والمخازن','تعريف الكتب وأسعار البيع ومتابعة الرصيد حسب المخزن','▤'],
      ['bookPurchases','فواتير شراء الكتب','استلام مشتريات الكتب وتحديث أرصدة المخازن','＋'],
      ['bookSuppliers','الموردون','تعريف موردي الكتب وبيانات التواصل والفواتير','♙'],
      ['bookDistribution','توزيع الكتب على الطلاب','متابعة استلام كل طالب لكتب فصله','✓'],
      ['library','المكتبة والإعارة','عناوين المكتبة والإعارات والإرجاع','▥'],
      ['inventory','المخزون المدرسي والعهد','الأصناف وحركات الاستلام والصرف والعهد','▣'],
      ['invoices','فواتير الكتب للطلاب','إنشاء ومراجعة الفواتير المرتبطة بالكتب','◇'],
      ['detailedReports','تقارير الكتب والمخزون','التصفية والطباعة ومراجعة الحركات','↗']]},
    feesHubV15:{title:'الإدارة المالية',intro:'مركز واحد لكل الرسوم والفواتير والتحصيل والسندات والحسابات والتقارير المالية.',items:[
      ['financeV8','السندات والصناديق والبنوك','إدارة الصناديق والحسابات وسندات القبض والصرف','▣'],
      ['classFees','الرسوم الدراسية ورسوم الفصول','تعريف الرسوم وربطها بالفصول والسنة الدراسية','▦'],
      ['invoices','فواتير الطلاب','إنشاء الفواتير والبحث والعرض والطباعة','▤'],
      ['payments','التحصيل وسندات القبض','تسجيل دفعات الطلاب ومراجعة التحصيل','＋'],
      ['expenses','المصروفات وسندات الصرف','تسجيل المصروفات ورواتب الموظفين والسائقين','↗'],
      ['accountingV12','دفتر الحسابات','مراجعة القيود والحسابات والحركة المحاسبية','≡'],
      ['ledgerCenter250','الأستاذ العام والدليل المحاسبي','دليل خمس رتب وحسابات تحليلية وميزان مراجعة وإقفالات','▤'],
      ['installments250','أقساط الطلاب','تقسيم الرسوم للفصلين وتنبيهات الاستحقاق','◷'],
      ['partners250','الشركاء وتوزيع الأرباح','المساهمات ونسب رأس المال والتوزيع العادل','♙'],
      ['invoiceCleanupV12','مراجعة الفواتير','فحص الفواتير والإلغاء الآمن مع حفظ الأثر المحاسبي','✓'],
      ['currencySettings','العملات وأسعار الصرف','إدارة العملات وأسعار الصرف المعتمدة','⇄'],
      ['bookPurchases','فواتير شراء الكتب','مراجعة مشتريات الكتب وربطها بالمخزون','◇'],
      ['financeRelationsV17','حسابات الطلاب والكادر','كشف مترابط للطلاب والمعلمين والموظفين والسائقين','♙'],
      ['detailedReports','التقارير المالية','المراجعة والتصفية حسب الفترة والطالب','▥']]}
  };
  const ownRoutes=new Set([...Object.keys(hubs),'schoolDesignsV15','deviceReleaseV15','sharedConnectionV15','transportReportsV25']);
  let currentRoute='',pending=false,transportFilter={busId:'',routeId:''},transportReportCsv=[];
  const nav=(items,active)=>'<nav class="se-nav" aria-label="أقسام الإدارة">'+items.map(([r,t])=>'<button type="button" data-se-route="'+esc(r)+'" class="'+(r===active?'is-active':'')+'">'+esc(t)+'</button>').join('')+'</nav>';
  const centerNav=[['studentsHubV15','الطلاب'],['staffHubV16','الموظفون والمعلمون'],['transportHubV16','المواصلات'],['booksInventoryHubV16','الكتب والمخزون'],['attendanceHubV15','الحضور والتواصل'],['feesHubV15','الإدارة المالية'],['accountsSecurityHubV16','الحسابات والأمان'],['schoolDesignsV15','الجداول والبطاقات'],['reportsV1393R','التقارير']];
  function hero(title,intro){return '<header class="se-hero"><div><small>'+esc(A()?.year(D())?.name||'إدارة المدرسة')+'</small><h2>'+esc(title)+'</h2><p>'+esc(intro)+'</p></div></header>';}
  function tile(r,title,description,icon='▦',extra=''){return '<button type="button" class="se-tile '+esc(extra)+'" data-se-route="'+esc(r)+'"><span class="se-tile-icon" aria-hidden="true">'+icon+'</span><b>'+esc(title)+'</b><small>'+esc(description)+'</small></button>';}
  function mount(title,body){
    if(!admin())throw Error('هذا المركز متاح لإدارة المدرسة.');
    w.closeDrawer?.();
    w.setContent(title,'<section class="se-page" id="seCenter">'+body+'</section>');
    refresh();
  }
  const financeRows=key=>Array.isArray(D()[key])?D()[key]:[];
  const financeYear=()=>D().settings?.academicYearId||A()?.year(D())?.id||'';
  const same=(a,b)=>String(a??'')===String(b??'');
  const financeActive=row=>w.SchoolFinanceCore?.active?.(row)??(!!row&&row.cancelled!==true&&row.active!==false&&!String(row.deletedAt??'').trim()&&!/^(cancelled|canceled|voided|deleted|ملغى|ملغي|محذوف)$/i.test(String(row.status||'').trim()));
  const inFinanceYear=row=>!row?.yearId||!financeYear()||same(row.yearId,financeYear());
  const sum=(items,pick)=>items.reduce((total,row)=>total+Number(pick(row)||0),0);
  const money=value=>Number(value||0).toLocaleString('en-US',{maximumFractionDigits:2})+' '+esc(E()?.currencyLabel?.(D())||D().settings?.currencyName||D().settings?.baseCurrency||'');
  function financeHub(h){
    const invoices=financeRows('invoices').filter(row=>financeActive(row)&&inFinanceYear(row));
    const vouchers=financeRows('financialVouchers').filter(row=>financeActive(row)&&inFinanceYear(row));
    const receipts=vouchers.filter(row=>row.type==='receipt'),payments=vouchers.filter(row=>row.type==='payment');
    const unlinked=row=>!vouchers.some(voucher=>w.SchoolFinanceCore?.linked?.(voucher,row));
    const legacyReceipts=financeRows('payments').filter(row=>financeActive(row)&&inFinanceYear(row)&&unlinked(row)),legacyPayments=financeRows('expenses').filter(row=>financeActive(row)&&inFinanceYear(row)&&unlinked(row));
    const totals=w.SchoolFinanceCore?.unifiedTotals?.(D(),{yearId:financeYear()})||{},invoiceTotal=totals.invoiceTotal??sum(invoices,row=>row.total??row.amount),collected=totals.totalRevenue??(sum(receipts,row=>row.baseAmount??row.amount)+sum(legacyReceipts,row=>row.baseAmount??row.amount)),spent=totals.totalExpenses??(sum(payments,row=>row.baseAmount??row.amount)+sum(legacyPayments,row=>row.baseAmount??row.amount));
    const remaining=totals.invoiceRemaining??sum(invoices,row=>w.SchoolFinanceCore?.remaining?.(row)??Math.max(0,Number(row.total??row.amount??0)-Number(row.paid||0)));
    const accounts=financeRows('financialAccounts').filter(row=>row.active!==false),orphaned=w.SchoolFinanceCore?.orphaned?.(D())?.length||0;
    const recent=vouchers.slice().sort((a,b)=>String(b.date||b.createdAt||'').localeCompare(String(a.date||a.createdAt||''))).slice(0,5);
    const metrics='<div class="se-finance-metrics">'+[
      ['إجمالي فواتير المبيعات',money(invoiceTotal),(totals.invoiceCount??invoices.length)+' فاتورة','invoice'],
      ['إجمالي التحصيل والإيرادات',money(collected),(totals.receiptCount??(receipts.length+legacyReceipts.length))+' سند قبض','receipt'],
      ['المتبقي',money(remaining),remaining>0?'مبالغ مستحقة':'لا توجد مبالغ مستحقة','due'],
      ['الرواتب الشهرية المعرّفة',money(totals.salaryCommitment||0),(totals.salariedStaffCount||0)+' موظف له راتب','salary'],
      ['الرواتب المصروفة',money(totals.salaries||0),(totals.salaryCount||0)+' حركة راتب','salary'],
      ['سلف الموظفين',money(totals.staffAdvances||0),'حركات السلف المصروفة','advance'],
      ['فواتير المشتريات',money(totals.bookPurchases||0),(totals.purchaseCount||0)+' فاتورة شراء','purchase'],
      ['المصروفات الأخرى',money(totals.otherExpenses||0),'مصروفات غير الرواتب والمشتريات','expense'],
      ['إجمالي المصروفات',money(spent),(totals.paymentCount??(payments.length+legacyPayments.length))+' حركة صرف','expense'],
      ['أرصدة الصناديق والبنوك',money(totals.financialBalance||0),(totals.accountCount||0)+' حساب مالي','balance'],
      ['عدد العمليات المالية',Number(totals.operationCount||0).toLocaleString('ar'),'فاتورة وسند وحركة شراء','operations'],
      ['صافي الحركة المالية',money(totals.profitLoss??(collected-spent)),(totals.profitLoss??(collected-spent))>=0?'فائض':'عجز','net']
    ].map(([label,value,detail,tone])=>'<section class="se-finance-metric '+tone+'"><span aria-hidden="true">'+(tone==='invoice'?'▤':tone==='receipt'?'↓':tone==='due'?'◷':tone==='salary'?'♟':tone==='advance'?'↗':tone==='purchase'?'◇':tone==='balance'?'▣':tone==='operations'?'≡':tone==='net'?'◎':'↑')+'</span><div><small>'+esc(label)+'</small><strong>'+value+'</strong><em>'+esc(detail)+'</em></div></section>').join('')+'</div>';
    const actions='<div class="se-finance-heading se-finance-create-heading"><div><small>إنشاء عملية جديدة</small><h3>الإجراءات المالية الأساسية</h3></div></div><div class="se-finance-actions se-finance-create-actions" aria-label="إنشاء عملية مالية"><button type="button" data-se-finance="sales-invoice"><span>＋</span><b>فاتورة مبيعات / طالب</b></button><button type="button" data-se-finance="purchase-invoice"><span>◇</span><b>فاتورة مشتريات</b></button><button type="button" data-se-finance="receipt"><span>↓</span><b>سند قبض</b></button><button type="button" data-se-finance="payment"><span>↑</span><b>سند صرف</b></button></div>';
    const accountStatus='<section class="se-finance-status"><div><small>الحسابات المالية النشطة</small><strong>'+accounts.length+'</strong></div><div class="'+(orphaned?'has-warning':'is-ready')+'"><small>حركات تحتاج مراجعة وربط</small><strong>'+orphaned+'</strong></div></section>';
    const recentRows=recent.map(row=>'<button type="button" data-se-route="financeV8"><span class="se-finance-kind '+(row.type==='receipt'?'receipt':'payment')+'">'+(row.type==='receipt'?'قبض':'صرف')+'</span><b>'+esc(row.number||'سند مالي')+'</b><small>'+esc(row.partyName||row.description||'—')+'</small><strong>'+money(row.baseAmount??row.amount)+'</strong><time>'+esc(row.date||'')+'</time></button>').join('')||'<p class="se-finance-empty">لا توجد سندات مالية مسجلة في السنة الحالية.</p>';
    return hero(h.title,h.intro)+metrics+actions+accountStatus+'<div class="se-finance-heading"><div><small>كل أدوات الإدارة المالية</small><h3>الأقسام والعمليات</h3></div><span>'+h.items.length+' أقسام مترابطة</span></div><div class="se-grid se-finance-grid">'+h.items.map(x=>tile(...x)).join('')+'</div><section class="se-finance-recent"><header><div><small>من البيانات الحالية</small><h3>آخر الحركات المالية</h3></div><button type="button" data-se-route="financeV8">عرض كل السندات</button></header><div>'+recentRows+'</div></section>';
  }
  const accountRole=user=>w.SchoolPortalCore?.role?.(user)||String(user?.role||'').toLowerCase();
  const accountRoleLabel=role=>({admin:'مدير النظام',manager:'الإدارة',principal:'مدير المدرسة',viceprincipal:'وكيل المدرسة',accountant:'محاسب',teacher:'معلم',classhead:'رئيس فصل',student:'طالب',parent:'ولي أمر',guardian:'ولي أمر',employee:'موظف'}[String(role||'').replace(/[\s_-]/g,'').toLowerCase()]||String(role||'مستخدم'));
  const accountActive=user=>user&&user.active!==false&&!['disabled','inactive','موقوف'].includes(String(user.status||'').toLowerCase());
  function accountsSecurityHub(h){
    const users=financeRows('users'),activeUsers=users.filter(accountActive),portalUsers=activeUsers.filter(user=>w.SchoolPortalCore?.isPortal?.(user));
    const admins=activeUsers.filter(user=>w.SchoolWorkspaceCore?.admin?.(user)),eligible=activeUsers.filter(user=>['student','parent','teacher','classHead'].includes(accountRole(user)));
    const withPhone=eligible.filter(user=>String(user.phone||user.mobile||user.phoneNumber||'').trim()),pendingVerification=eligible.filter(user=>user.firstLoginPhoneVerified!==true);
    const audit=(financeRows('auditLog').length?financeRows('auditLog'):financeRows('audit')).slice(0,500);
    const roleCounts=new Map();activeUsers.forEach(user=>{const role=accountRole(user)||'user';roleCounts.set(role,(roleCounts.get(role)||0)+1);});
    const topRoles=[...roleCounts.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6);
    const latest=users.slice().sort((a,b)=>String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||''))).slice(0,6);
    const metrics='<div class="se-finance-metrics se-account-metrics">'+[
      ['إجمالي المستخدمين',users.length,activeUsers.length+' حساب نشط','users'],
      ['حسابات البوابات',portalUsers.length,'طلاب وأولياء أمور ومعلمون','portal'],
      ['حسابات الإدارة',admins.length,'حسابات بصلاحيات إدارية','admin'],
      ['جاهزون للتحقق',withPhone.length,eligible.length+' حساب مؤهل','phone']
    ].map(([label,value,detail,tone])=>'<section class="se-finance-metric '+tone+'"><span aria-hidden="true">'+(tone==='users'?'♙':tone==='portal'?'⌂':tone==='admin'?'♜':'☎')+'</span><div><small>'+esc(label)+'</small><strong>'+Number(value||0).toLocaleString('ar')+'</strong><em>'+esc(detail)+'</em></div></section>').join('')+'</div>';
    const actions='<div class="se-finance-actions se-account-actions" aria-label="إجراءات الحسابات السريعة"><button type="button" data-se-route="usersV8"><span>＋</span><b>إدارة المستخدمين</b></button><button type="button" data-se-route="rolesPermissionsV1393R"><span>♜</span><b>الأدوار والصلاحيات</b></button><button type="button" data-se-route="securitySettings"><span>◇</span><b>إعدادات الأمان</b></button><button type="button" data-se-route="deviceReleaseV15"><span>⇄</span><b>فك ارتباط جهاز</b></button></div>';
    const securityStatus='<section class="se-finance-status se-account-status"><div class="'+(pendingVerification.length?'has-warning':'is-ready')+'"><small>بانتظار تحقق الدخول الأول</small><strong>'+pendingVerification.length+'</strong></div><div class="'+(eligible.length-withPhone.length?'has-warning':'is-ready')+'"><small>حسابات مؤهلة بلا رقم جوال</small><strong>'+(eligible.length-withPhone.length)+'</strong></div><div class="is-ready"><small>عمليات مدققة محفوظة</small><strong>'+audit.length+'</strong></div></section>';
    const roles=topRoles.map(([role,count])=>'<div><span aria-hidden="true">♙</span><b>'+esc(accountRoleLabel(role))+'</b><strong>'+count+'</strong></div>').join('')||'<p class="se-finance-empty">لا توجد حسابات مسجلة حتى الآن.</p>';
    const recent=latest.map(user=>'<button type="button" data-se-route="usersV8"><span class="se-account-avatar" aria-hidden="true">'+esc(String(user.name||user.fullName||user.username||'م').trim().charAt(0)||'م')+'</span><b>'+esc(user.name||user.fullName||user.username||'مستخدم')+'</b><small>'+esc(accountRoleLabel(accountRole(user)))+'</small><strong class="'+(accountActive(user)?'is-active':'is-disabled')+'">'+(accountActive(user)?'نشط':'موقوف')+'</strong><time>'+esc(String(user.updatedAt||user.createdAt||'').slice(0,10))+'</time></button>').join('')||'<p class="se-finance-empty">لا توجد حسابات مسجلة.</p>';
    return '<div class="se-account-page">'+hero(h.title,h.intro)+metrics+actions+securityStatus+'<section class="se-account-roles"><header><small>توزيع الحسابات الحالية</small><h3>المستخدمون حسب الدور</h3></header><div>'+roles+'</div></section><div class="se-finance-heading"><div><small>إدارة كاملة من شاشة واحدة</small><h3>الأقسام والعمليات</h3></div><span>'+h.items.length+' أقسام مترابطة</span></div><div class="se-grid se-finance-grid se-account-grid">'+h.items.map(x=>tile(...x)).join('')+'</div><section class="se-finance-recent se-account-recent"><header><div><small>من قاعدة بيانات المدرسة</small><h3>آخر الحسابات</h3></div><button type="button" data-se-route="usersV8">عرض كل المستخدمين</button></header><div>'+recent+'</div></section></div>';
  }
  const recordName=row=>row?.fullName||row?.name||row?.title||row?.username||'—';
  const byId=(key,id)=>financeRows(key).find(row=>same(row.id,id));
  const statusActive=row=>row&&row.active!==false&&!row.deletedAt&&!['withdrawn','inactive','disabled','منسحب','موقوف'].includes(String(row.status||'').toLowerCase());
  const currentYearRow=row=>!row?.yearId||!financeYear()||same(row.yearId,financeYear());
  function operationsHub(kind,h){
    const yearId=financeYear(),enrollments=financeRows('enrollments').filter(row=>currentYearRow(row)&&statusActive(row)),enrollmentByStudent=new Map(enrollments.map(row=>[String(row.studentId),row]));
    let metrics=[],actions=[],breakdownTitle='',breakdown=[],recentTitle='',recentRoute='',recent=[];
    if(kind==='students'){
      const students=financeRows('students').filter(statusActive),guardians=financeRows('guardians').filter(statusActive),classes=financeRows('classes').filter(statusActive),requests=[...(D().v12?.dataRequests||[]),...financeRows('dataRequests')],pending=requests.filter(row=>['pending','جديد','قيد المراجعة'].includes(String(row.status||'pending').toLowerCase())).length;
      metrics=[['إجمالي الطلاب',students.length,'طالب وطالبة نشطون','invoice'],['المقيدون هذا العام',enrollments.length||students.length,'في السنة الدراسية الحالية','receipt'],['أولياء الأمور',guardians.length,'سجل ولي أمر','due'],['طلبات التعديل',pending,'طلبات تحتاج مراجعة','expense']];
      actions=[['studentAddV1393T','＋','إضافة طالب'],['students','♙','سجل الطلاب'],['guardians','♧','أولياء الأمور'],['studentImportV6','⇧','استيراد الطلاب']];
      breakdownTitle='الطلاب حسب الفصل والجنس';breakdown=classes.slice().sort((a,b)=>Number(a.gradeOrder||a.order||0)-Number(b.gradeOrder||b.order||0)||recordName(a).localeCompare(recordName(b),'ar')).flatMap(cls=>{const group=students.filter(student=>same(enrollmentByStudent.get(String(student.id))?.classId||student.classId,cls.id));return [[recordName(cls)+' — بنين',group.filter(student=>!/female|أنثى|انثى|بنت/i.test(String(student.gender||student.sex||''))).length],[recordName(cls)+' — بنات',group.filter(student=>/female|أنثى|انثى|بنت/i.test(String(student.gender||student.sex||''))).length]];});
      recentTitle='آخر سجلات الطلاب';recentRoute='students';recent=students.slice().sort((a,b)=>String(b.updatedAt||b.createdAt||b.id||'').localeCompare(String(a.updatedAt||a.createdAt||a.id||''))).slice(0,6).map(student=>[recordName(student),recordName(byId('classes',enrollmentByStudent.get(String(student.id))?.classId||student.classId)),student.studentNo||student.code||student.id,statusActive(student)?'نشط':'موقوف']);
    }else if(kind==='staff'){
      const staff=financeRows('staff').filter(statusActive),teachers=staff.filter(row=>/معلم|مدرس|teacher/i.test([row.type,row.jobTitle,row.position].join(' '))),assignments=[...financeRows('classSubjects'),...financeRows('classCurricula')].filter(row=>currentYearRow(row)&&statusActive(row)),today=new Date().toISOString().slice(0,10),present=new Set(financeRows('staffAttendance').filter(row=>row.date===today&&/حاضر|present/i.test(row.status||'')).map(row=>String(row.staffId))).size;
      metrics=[['المعلمون',teachers.length,'معلم ومعلمة','invoice'],['بقية الموظفين',Math.max(0,staff.length-teachers.length),'إداريون وفنيون','receipt'],['التكليفات الحالية',assignments.length,'ربط فصل ومادة','due'],['حضور اليوم',present,'موظف مسجل حضوره','expense']];
      actions=[['staffDirectoryV16','♙','سجل الكادر'],['staffImportV12','⇧','استيراد الموظفين'],['teachingAssignmentsV12','▤','تكليفات المعلمين'],['staffAttendanceV1393T','✓','الحضور والانصراف']];
      breakdownTitle='الكادر حسب المسمى الوظيفي';const jobs=new Map();staff.forEach(row=>{const job=row.jobTitle||row.position||row.type||(teachers.includes(row)?'معلم':'موظف');jobs.set(job,(jobs.get(job)||0)+1);});breakdown=[...jobs.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8);
      recentTitle='آخر ملفات الكادر';recentRoute='staffDirectoryV16';recent=staff.slice().sort((a,b)=>String(b.updatedAt||b.createdAt||b.id||'').localeCompare(String(a.updatedAt||a.createdAt||a.id||''))).slice(0,6).map(row=>[recordName(row),row.jobTitle||row.position||row.type||'موظف',row.phone||row.mobile||'—',statusActive(row)?'نشط':'موقوف']);
    }else if(kind==='attendance'){
      const today=new Date().toISOString().slice(0,10),attendance=financeRows('attendance').filter(row=>row.date===today&&currentYearRow(row)&&!row.deletedAt),staffAttendance=financeRows('staffAttendance').filter(row=>row.date===today&&currentYearRow(row)&&!row.deletedAt),classes=financeRows('classes').filter(statusActive);
      const present=new Set(attendance.filter(row=>/حاضر|present|متأخر|late/i.test(String(row.status||''))).map(row=>String(row.studentId||row.personId||row.id))),absent=new Set(attendance.filter(row=>/غائب|absent/i.test(String(row.status||''))).map(row=>String(row.studentId||row.personId||row.id))),staffPresent=new Set(staffAttendance.filter(row=>/حاضر|present|دخول|check.?in/i.test(String(row.status||row.type||''))).map(row=>String(row.staffId||row.personId||row.id)));
      const nested=key=>Array.isArray(D().v12?.[key])?D().v12[key]:[],requests=[...financeRows('leaveRequests'),...nested('leaveRequests'),...financeRows('complaints'),...nested('complaints')],pendingRequests=requests.filter(row=>!row.deletedAt&&!['closed','resolved','approved','rejected','مغلق','تم الرد','معتمد','مرفوض'].includes(String(row.status||'pending').toLowerCase()));
      metrics=[['حضور الطلاب اليوم',present.size,attendance.length+' سجل تحضير','invoice'],['الغياب اليوم',absent.size,'طلاب مسجلون غياباً','expense'],['حضور الموظفين',staffPresent.size,staffAttendance.length+' حركة دوام','receipt'],['طلبات تحتاج متابعة',pendingRequests.length,'أعذار وشكاوى مفتوحة','due']];
      actions=[['attendance','✓','تحضير الطلاب'],['staffAttendanceV1393T','◷','دوام الموظفين'],['notificationsV12','♢','إرسال تنبيه'],['complaintsV12','♧','الشكاوى والمقترحات']];
      breakdownTitle='سجلات حضور اليوم حسب الفصل';breakdown=classes.map(cls=>[recordName(cls),attendance.filter(row=>same(row.classId||byId('students',row.studentId)?.classId,cls.id)).length]).filter(row=>row[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,8);
      recentTitle='آخر سجلات حضور الطلاب';recentRoute='attendance';recent=attendance.slice().sort((a,b)=>String(b.updatedAt||b.createdAt||b.time||'').localeCompare(String(a.updatedAt||a.createdAt||a.time||''))).slice(0,6).map(row=>{const student=byId('students',row.studentId);return [recordName(student),recordName(byId('classes',row.classId||student?.classId)),row.status||'مسجل',row.time||today];});
    }else if(kind==='books'){
      const books=financeRows('schoolBooks').filter(statusActive),warehouses=financeRows('schoolWarehouses').filter(statusActive),purchases=financeRows('bookPurchases').filter(row=>currentYearRow(row)&&financeActive(row));
      const stockOf=(book,warehouse)=>Number(E()?.physicalStock?.(D(),book.id,warehouse.id)??E()?.stock?.(D(),book.id,warehouse.id,true)??0),stockTotal=sum(books,book=>sum(warehouses,warehouse=>stockOf(book,warehouse)));
      const libraryBooks=financeRows('schoolLibrary').filter(statusActive),openLoans=financeRows('libraryLoans').filter(row=>financeActive(row)&&!row.returnedAt),supplies=financeRows('schoolSupplies').filter(statusActive),supplyBalance=sum(financeRows('supplyMovements').filter(financeActive),row=>row.quantity);
      metrics=[['عناوين الكتب',books.length,'كتاب مدرسي فعال','invoice'],['المخازن',warehouses.length,stockTotal+' نسخة فعلية','receipt'],['إعارات المكتبة',openLoans.length,libraryBooks.length+' عنواناً في المكتبة','due'],['أصناف العهد',supplies.length,Math.max(0,supplyBalance)+' وحدة متاحة','expense']];
      actions=[['textbooksV12','▤','الكتب والمخازن'],['bookPurchases','＋','فاتورة شراء'],['bookDistribution','✓','توزيع الكتب'],['inventory','▣','المخزون والعهد']];
      breakdownTitle='رصيد الكتب حسب المخزن';breakdown=warehouses.map(warehouse=>[recordName(warehouse),sum(books,book=>stockOf(book,warehouse))]).sort((a,b)=>b[1]-a[1]).slice(0,8);
      recentTitle='آخر فواتير شراء الكتب';recentRoute='bookPurchases';recent=purchases.slice().sort((a,b)=>String(b.date||b.updatedAt||b.createdAt||'').localeCompare(String(a.date||a.updatedAt||a.createdAt||''))).slice(0,6).map(row=>[row.number||'فاتورة شراء',row.supplier||recordName(byId('suppliers',row.supplierId)),money(row.total),row.date||String(row.createdAt||'').slice(0,10)]);
    }else{
      const buses=financeRows('buses').filter(statusActive),routes=financeRows('routes').filter(statusActive),assignments=financeRows('transportAssignments').filter(row=>currentYearRow(row)&&statusActive(row)),studentIds=new Set(assignments.map(row=>String(row.studentId))),capacity=sum(buses,row=>row.capacity||row.seats||0);
      metrics=[['الحافلات',buses.length,'حافلة نشطة','invoice'],['خطوط السير',routes.length,'خط سير مسجل','receipt'],['الطلاب المشتركون',studentIds.size,'طالب مرتبط بالنقل','due'],['السعة المسجلة',capacity,'مقعد في الحافلات','expense']];
      actions=[['transportRegistryV16','＋','تخصيص طالب'],['buses','▣','إدارة الحافلات'],['routes','↗','خطوط السير'],['invoices','▤','فواتير النقل']];
      breakdownTitle='الطلاب حسب خط السير';breakdown=routes.map(route=>[recordName(route),assignments.filter(row=>same(row.routeId,route.id)).length]).sort((a,b)=>b[1]-a[1]).slice(0,8);
      recentTitle='آخر تخصيصات المواصلات';recentRoute='transportRegistryV16';recent=assignments.slice().sort((a,b)=>String(b.updatedAt||b.createdAt||b.id||'').localeCompare(String(a.updatedAt||a.createdAt||a.id||''))).slice(0,6).map(row=>[recordName(byId('students',row.studentId)),recordName(byId('routes',row.routeId)),recordName(byId('buses',row.busId)),statusActive(row)?'نشط':'موقوف']);
    }
    const metricHtml='<div class="se-finance-metrics se-ops-metrics">'+metrics.map(([label,value,detail,tone])=>'<section class="se-finance-metric '+tone+'"><span aria-hidden="true">'+(tone==='invoice'?'▣':tone==='receipt'?'✓':tone==='due'?'♙':'◷')+'</span><div><small>'+esc(label)+'</small><strong>'+Number(value||0).toLocaleString('ar')+'</strong><em>'+esc(detail)+'</em></div></section>').join('')+'</div>';
    const actionHtml='<div class="se-finance-actions se-ops-actions">'+actions.map(([route,mark,label])=>'<button type="button" data-se-route="'+esc(route)+'"><span>'+mark+'</span><b>'+esc(label)+'</b></button>').join('')+'</div>';
    const staffQuick=kind==='staff'&&E()?.can?.(D(),U(),'staff','add')?'<div class="se-finance-actions se-ops-actions"><button type="button" data-se-staff-new>＋ إضافة معلم أو موظف</button></div>':'';
    const bookQuick=kind==='books'?'<div class="se-finance-actions se-ops-actions school-books-quick"><button type="button" data-erp="book">＋ إضافة كتاب</button><button type="button" data-erp="store">＋ إضافة مخزن</button><button type="button" data-erp="supplier">＋ إضافة مورد</button><button type="button" data-erp="purchase">＋ فاتورة شراء</button></div>':'';
    const breakdownHtml='<section class="se-account-roles se-ops-breakdown"><header><small>من بيانات السنة الحالية</small><h3>'+esc(breakdownTitle)+'</h3></header><div>'+(breakdown.map(([label,count])=>'<div><span aria-hidden="true">●</span><b>'+esc(label)+'</b><strong>'+count+'</strong></div>').join('')||'<p class="se-finance-empty">لا توجد بيانات مسجلة ضمن السنة الحالية.</p>')+'</div></section>';
    const recentHtml='<section class="se-finance-recent se-ops-recent"><header><div><small>آخر البيانات المحفوظة</small><h3>'+esc(recentTitle)+'</h3></div><button type="button" data-se-route="'+esc(recentRoute)+'">عرض الكل</button></header><div>'+(recent.map(row=>'<button type="button" data-se-route="'+esc(recentRoute)+'"><span class="se-account-avatar" aria-hidden="true">'+esc(String(row[0]||'م').charAt(0))+'</span><b>'+esc(row[0])+'</b><small>'+esc(row[1])+'</small><strong>'+esc(row[2])+'</strong><time>'+esc(row[3])+'</time></button>').join('')||'<p class="se-finance-empty">لا توجد سجلات لعرضها.</p>')+'</div></section>';
    return '<div class="se-ops-page se-ops-'+kind+'">'+hero(h.title,h.intro)+metricHtml+actionHtml+staffQuick+bookQuick+breakdownHtml+'<div class="se-finance-heading"><div><small>جميع العمليات المرتبطة</small><h3>الأقسام والخدمات</h3></div><span>'+h.items.length+' أقسام</span></div><div class="se-grid se-finance-grid se-ops-grid">'+h.items.map(x=>tile(...x)).join('')+'</div>'+recentHtml+'</div>';
  }
  function reportTable(headers,body){return '<div class="sg-scroll"><table class="sg-table"><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+(body.length?body.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'">لا توجد بيانات مطابقة.</td></tr>')+'</tbody></table></div>';}
  function transportReports(){
    if(!admin())return w.SchoolPortal?.notify('هذا التقرير متاح لإدارة المدرسة.');
    const buses=financeRows('buses').filter(row=>financeActive(row)),routes=financeRows('routes').filter(row=>financeActive(row)),assignments=financeRows('transportAssignments').filter(row=>financeActive(row)&&inFinanceYear(row));
    const busOptions='<option value="">كل الحافلات</option>'+buses.map(row=>'<option value="'+esc(row.id)+'" '+(same(row.id,transportFilter.busId)?'selected':'')+'>'+esc(recordName(row)||row.plate||row.number||row.id)+'</option>').join('');
    const routeOptions='<option value="">كل المسارات</option>'+routes.map(row=>'<option value="'+esc(row.id)+'" '+(same(row.id,transportFilter.routeId)?'selected':'')+'>'+esc(recordName(row))+'</option>').join('');
    const visible=assignments.filter(row=>(!transportFilter.busId||same(row.busId,transportFilter.busId))&&(!transportFilter.routeId||same(row.routeId,transportFilter.routeId))),studentIds=new Set(visible.map(row=>String(row.studentId))),selectedBus=transportFilter.busId?byId('buses',transportFilter.busId):null;
    const driverFor=bus=>{const assignment=visible.find(row=>same(row.busId,bus.id)),driver=byId('staff',bus.driverId||assignment?.driverId);return {name:recordName(driver)||bus.driver||assignment?.driverName||'غير محدد',phone:driver?.phone||driver?.mobile||bus.phone||assignment?.driverPhone||''};};
    const busRows=buses.filter(bus=>!transportFilter.busId||same(bus.id,transportFilter.busId)).map(bus=>{const list=visible.filter(row=>same(row.busId,bus.id)),driver=driverFor(bus),routeNames=[...new Set(list.map(row=>recordName(byId('routes',row.routeId))||row.routeName).filter(Boolean))],capacity=Number(bus.capacity||bus.seats||0),available=capacity?Math.max(0,capacity-list.length):'—';return [esc(recordName(bus)||bus.plate||bus.number||bus.id),esc(bus.plate||bus.number||'—'),esc(driver.name),esc(driver.phone||'—'),capacity||'—',list.length,available,esc(routeNames.join('، ')||'—')];});
    const driverBuses=buses.filter(bus=>!transportFilter.busId||same(bus.id,transportFilter.busId)),drivers=[...new Map(driverBuses.map(bus=>{const dri=driverFor(bus),key=dri.name+'|'+dri.phone;return [key,{...dri,buses:new Set(),routes:new Set(),students:new Set()}];})).values()];
    visible.forEach(row=>{const bus=byId('buses',row.busId),dri=driverFor(bus||{}),entry=drivers.find(x=>x.name===dri.name&&x.phone===dri.phone);if(entry){entry.buses.add(recordName(bus)||bus?.plate||row.busId);entry.routes.add(recordName(byId('routes',row.routeId))||row.routeName||row.routeId);entry.students.add(String(row.studentId));}});
    const driverRows=drivers.map(row=>[esc(row.name),esc(row.phone||'—'),esc([...row.buses].join('، ')||'—'),esc([...row.routes].join('، ')||'—'),row.students.size]);
    const passengerRows=visible.map(row=>{const student=byId('students',row.studentId),bus=byId('buses',row.busId),route=byId('routes',row.routeId),driver=driverFor(bus||{}),enrollment=financeRows('enrollments').find(entry=>same(entry.studentId,row.studentId)&&currentYearRow(entry)),classId=student?.classId||enrollment?.classId;return [esc(recordName(bus)||row.busName||'—'),esc(recordName(route)||row.routeName||'—'),esc(driver.name),esc(driver.phone||'—'),esc(recordName(student)||row.studentName||row.studentId),esc(recordName(byId('classes',classId))||'—'),esc(recordName(byId('guardians',student?.guardianId||student?.parentId))||'—'),row.fee??'—'];});
    transportReportCsv=[['الحافلة','اللوحة','السائق','هاتف السائق','السعة','الطلاب','المقاعد المتاحة','المسارات'],...busRows];
    const body=hero('تقارير الحافلات والسائقين','تقرير تشغيلي يوضح السعة والطلاب المرتبطين بكل حافلة ومسار.')+'<section class="se-card se-transport-report-filters"><div class="cfg-grid"><label>الحافلة<select id="seTransportBus" data-se-transport="filter-bus">'+busOptions+'</select></label><label>المسار<select id="seTransportRoute" data-se-transport="filter-route">'+routeOptions+'</select></label></div><div class="se-bar"><button type="button" data-se-transport="print">طباعة التقرير</button><button type="button" data-se-transport="csv">تصدير CSV</button></div></section>'+
      '<div class="se-finance-metrics se-ops-metrics">'+[['الحافلات',buses.length,'حافلة فعالة'],['السائقون',[...new Set(drivers.map(x=>x.name))].length,'سائقون ظاهرون بالتخصيصات'],['الطلاب',studentIds.size,'طلاب في نطاق التقرير'],['المقاعد المتاحة',buses.filter(x=>!transportFilter.busId||same(x.id,transportFilter.busId)).reduce((n,x)=>{const cap=Number(x.capacity||x.seats||0),used=visible.filter(a=>same(a.busId,x.id)).length;return n+(cap?Math.max(0,cap-used):0)},0),'حسب السعة المسجلة']].map(x=>'<section class="se-finance-metric invoice"><div><small>'+esc(x[0])+'</small><strong>'+Number(x[1]||0).toLocaleString('ar')+'</strong><em>'+esc(x[2])+'</em></div></section>').join('')+'</div>'+
      '<section class="se-card"><header><h3>ملخص الحافلات والسعة</h3></header>'+reportTable(['الحافلة','اللوحة','السائق','الهاتف','السعة','الطلاب','المتاح','المسارات'],busRows)+'</section>'+
      '<section class="se-card"><header><h3>تقارير السائقين</h3></header>'+reportTable(['السائق','الهاتف','الحافلات','المسارات','عدد الطلاب'],driverRows)+'</section>'+
      '<section class="se-card"><header><h3>الطلاب في الحافلات المحددة</h3><small>'+(selectedBus?'الحافلة: '+esc(recordName(selectedBus)||selectedBus.plate||selectedBus.id):'كل الحافلات')+'</small></header>'+reportTable(['الحافلة','المسار','السائق','هاتف السائق','الطالب','الفصل','ولي الأمر','الرسوم'],passengerRows)+'</section>';
    return mount('تقارير الحافلات والسائقين',body);
  }
  function show(r){
    if(!admin())return w.SchoolPortal?.notify('هذا المركز متاح لإدارة المدرسة.');
    currentRoute=r;
    if(r==='studentsHubV15')return w.SchoolWorkspace?.open?.('students');
    if(hubs[r]){
      const h=hubs[r];
      return mount(h.title,r==='feesHubV15'?financeHub(h):r==='accountsSecurityHubV16'?accountsSecurityHub(h):r==='studentsHubV15'?operationsHub('students',h):r==='staffHubV16'?operationsHub('staff',h):r==='transportHubV16'?operationsHub('transport',h):r==='booksInventoryHubV16'?operationsHub('books',h):r==='attendanceHubV15'?operationsHub('attendance',h):hero(h.title,h.intro)+'<div class="se-grid">'+h.items.map(x=>tile(...x)).join('')+'</div>');
    }
    if(r==='transportReportsV25')return transportReports();
    if(r==='deviceReleaseV15')return mount('فك ارتباط الجهاز',hero('ارتباط الأجهزة','إدارة دخول الحسابات مع الاحتفاظ ببيانات المدرسة.')+
      '<div class="se-note">اختر الحساب من مركز المستخدمين ثم استخدم إجراء فك ارتباط الجهاز. يتيح ذلك ربط حساب المستخدم بجهاز آخر بعد المزامنة. لا تحذف الطالب أو حسابه لفك ارتباط الجهاز.</div>'+
      '<div class="se-grid">'+tile('accountsV1393T','إدارة ارتباط الحسابات','عرض الحسابات والتحكم في الارتباط','♙')+tile('auditV12','سجل العمليات','مراجعة الإجراءات الإدارية','▤')+'</div>');
    if(r==='sharedConnectionV15')return mount('اتصال الكمبيوتر والجوال',hero('نفس المدرسة على كل الأجهزة','مصدر البيانات المشترك هو خادم المدرسة، وليس ملفاً منفصلاً لكل جهاز.')+
      '<div class="se-note">اضبط عنوان خادم المدرسة ومعرّفها نفسه في الكمبيوتر وأندرويد. يرفع المدير بيانات المدرسة أولاً، ثم يدخل المستخدمون بحساباتهم وصلاحياتهم. نجاح الحفظ المحلي لا يعني اكتمال المزامنة؛ راقب رسالة المزامنة قبل إغلاق الجهاز.</div>'+
      '<div class="se-grid">'+tile('syncTenantV12','إعداد الاتصال والمزامنة','ضبط العنوان واختبار الاتصال','⇄')+tile('backupV12','النسخ الاحتياطية','حفظ نسخة قبل نقل البيانات أو التحديث','▣')+'</div>');
    const layouts=[
      ['timetable','primary','الجدول الابتدائي','تصميم ملون مستقل للفصول الابتدائية','▦'],
      ['timetable','preparatory','الجدول الإعدادي','تصميم رسمي مستقل للمرحلة الإعدادية','▦'],
      ['timetable','secondary','الجدول الثانوي','تصميم رسمي مستقل للمرحلة الثانوية','▦'],
      ['exams','exams','جدول الامتحانات','المواد والأيام والأوقات من سجلات المدرسة','▤'],
      ['attendance','attendance','نموذج الدوام للطباعة','بيانات المعلمين وحضور الأسبوع','✓'],
      ['card','card-blue','بطاقة الطالب والطالبة','ابحث بالاسم أو الرقم ثم حدد الشخص للطباعة','♙']];
    mount('الجداول والبطاقات',hero('الجداول والبطاقات','تصاميم مستقلة مستوحاة من النماذج المرفقة، وتُملأ من بيانات المدرسة.')+
      '<div class="se-grid">'+layouts.map(([k,v,t,s,i])=>'<button type="button" class="se-tile '+esc(v)+'" data-sl-kind="'+k+'" data-sl-variant="'+v+'"><span class="se-tile-icon" aria-hidden="true">'+i+'</span><b>'+t+'</b><small>'+s+'</small></button>').join('')+'</div>'+
      '<div class="se-bar"><button type="button" data-se-route="scheduleGeneratorV12">إعداد الجدول والحصص</button><button type="button" data-se-route="examSchedulesV12">إدخال الامتحانات</button><button type="button" data-se-route="schoolSettings">بيانات المدرسة والشعار</button></div>'+
      '<p class="se-note">راجع الصف والسنة والبيانات في المعاينة قبل الطباعة. لا تُطبع بطاقة باسم أول نتيجة بحث تلقائياً؛ يجب تحديد الطالب أو الطالبة صراحة.</p>');
  }
  function contextNav(){}
  function subjectButton(){
    if(!admin()||!d.getElementById('acSubjects')||d.getElementById('seSuggestSubjects'))return;
    const b=d.createElement('button');b.type='button';b.id='seSuggestSubjects';b.className='se-subject-suggest';b.textContent='اقتراح مواد الفصل تلقائياً';
    b.onclick=()=>{
      const cid=d.getElementById('acClass')?.value,entries=w.SchoolExperienceCore.subjectSuggestions(D(),cid);
      if(!entries.length)return w.SchoolPortal.notify('لا يوجد توزيع محفوظ لهذا الصف. حدد مواده مرة واحدة واحفظها؛ لا يتم تخمين المنهج.');
      for(const input of d.querySelectorAll('[data-subject]')){
        const row=entries.find(e=>String(e.subjectId)===input.dataset.subject);
        input.checked=!!row;
        if(row){const period=Array.from(d.querySelectorAll('[data-periods]')).find(p=>p.dataset.periods===input.dataset.subject);if(period)period.value=row.weeklyPeriods;}
        input.dispatchEvent(new Event('change'));
      }
      w.SchoolPortal.notify('تم اقتراح المواد من بيانات المدرسة. راجع الحصص واضغط حفظ مواد الفصل لاعتمادها.');
    };
    d.getElementById('acSubjects').before(b);
  }
  function refresh(){
    if(pending)return;pending=true;
    requestAnimationFrame(()=>{pending=false;
      d.body.classList.toggle('se-signed-admin',admin());
      if(admin())w.SchoolNavigation?.render(d.querySelector('#drawer nav'));
      contextNav();subjectButton();
    });
  }
  function noteRoute(r){currentRoute=r;d.getElementById('seContextNav')?.remove();refresh();}
  function install(){
     d.addEventListener('click',e=>{const b=e.target.closest('[data-se-route],[data-se-finance],[data-se-transport],[data-se-staff-new]');if(!b)return;if(b.hasAttribute('data-se-staff-new')){e.preventDefault();try{w.SchoolStaffRecord.open();}catch(error){w.toast?.(error.message);}return;}if(b.dataset.seTransport){e.preventDefault();if(b.dataset.seTransport==='print'){w.SchoolErp?.print?.(d.getElementById('seCenter')?.innerHTML||'','تقارير الحافلات والسائقين');return;}if(b.dataset.seTransport==='csv'){if(w.saveBlob&&w.SchoolWorkspaceCore?.csv)w.saveBlob(new Blob([w.SchoolWorkspaceCore.csv(transportReportCsv)],{type:'text/csv;charset=utf-8'}),'transport-reports.csv');return;}return;}e.preventDefault();if(b.dataset.seFinance==='sales-invoice'){if(w.SchoolErp?.invoiceForm)return w.SchoolErp.invoiceForm();return go('invoices');}if(b.dataset.seFinance==='purchase-invoice'){if(w.SchoolErp?.purchaseForm)return w.SchoolErp.purchaseForm();return go('bookPurchases');}if(b.dataset.seFinance==='receipt')return w.SchoolFinance?.open?.('receipt');if(b.dataset.seFinance==='payment')return w.SchoolFinance?.open?.('payment');if(b.dataset.seFinance==='accounts')return w.schoolV8ShowAccounts?.();go(b.dataset.seRoute);});
     d.addEventListener('change',e=>{const field=e.target.closest('[data-se-transport]');if(!field)return;if(field.dataset.seTransport==='filter-bus')transportFilter.busId=field.value;if(field.dataset.seTransport==='filter-route')transportFilter.routeId=field.value;transportReports();});
    const content=d.getElementById('content');if(content)new MutationObserver(refresh).observe(content,{childList:true});
    w.addEventListener('resize',refresh,{passive:true});
    d.addEventListener('school:session',refresh);
    [0,600,1800,5000].forEach(t=>setTimeout(refresh,t));
  }
  let financeLaunchBusy=false;
  d.addEventListener('click',e=>{const b=e.target.closest('[data-se-finance]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(financeLaunchBusy)return;financeLaunchBusy=true;try{const kind=b.dataset.seFinance;if(kind==='sales-invoice')w.SchoolErp?.invoiceForm?.();else if(kind==='purchase-invoice')w.SchoolErp?.purchaseForm?.();else if(kind==='receipt'||kind==='payment')w.SchoolFinance?.open?.(kind);}catch(error){w.toast?.(error?.message||'تعذر فتح الشاشة.');}w.setTimeout(()=>{financeLaunchBusy=false;},350);},true);
  w.SchoolExperience={handles:r=>admin()&&ownRoutes.has(r),show,noteRoute,refresh};
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
