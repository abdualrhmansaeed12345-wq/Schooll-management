(function(w,d){
'use strict';
const C=w.SchoolWorkspaceCore,esc=s=>String(s||'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
// Keep the side menu operation-first. Management dashboards still exist and
// remain reachable from their contextual screens, but are not repeated beside
// the actual operations already listed under each department.
const groups=[
 ['إدارة الطلاب',[['students','إدارة الطلاب'],['yearRegistration292','تسجيل لهذا العام'],['studentAddV1393T','إضافة طالب'],['studentImportV6','استيراد الطلاب'],['guardians','أولياء الأمور'],['promotionV12','الترقية والنقل'],['transferDocuments','خطابات نقل الطلاب']]],
 ['الحسابات والأمان',[['accountsSecurityHubV16','مركز الحسابات والأمان'],['usersV8','المستخدمون وكلمات المرور'],['rolesPermissionsV1393R','الأدوار والصلاحيات'],['securitySettings','الأمان والبصمة'],['deviceReleaseV15','فك ارتباط الجهاز'],['changeOwnPasswordV12','تغيير كلمة مروري'],['syncTenantV12','المزامنة']]],
 ['المعلمون والموظفون',[['staffHubV16','مركز الموظفين والمعلمين'],['staffDirectoryV16','سجل الموظفين والمعلمين'],['staffImportV12','استيراد الموظفين'],['staffAttendanceV1393T','حضور وانصراف الموظفين'],['myAttendanceV121','حضوري الشخصي بالبصمة'],['leaves','إجازات الموظفين'],['evaluations','تقييم الأداء']]],
 ['الإدارة الأكاديمية',[['termControl','فتح وإغلاق الفصول الدراسية'],['academicHub293','مركز الإدارة الأكاديمية']]],
 ['الحضور',[['attendanceHubV15','مركز إدارة الحضور'],['attendance','حضور الطلاب'],['staffAttendanceV1393T','حضور الموظفين والمعلمين'],['morningAssembly','الطابور الصباحي'],['schoolRadio','الإذاعة المدرسية'],['attendanceSubmissionsV12','ترحيل وإقفال الحضور'],['earlyLeave','أذونات الخروج'],['holidaysV12','الإجازات الرسمية']]],
 ['إدارة التواصل والإشعارات',[['notificationsV12','مركز التواصل والإشعارات'],['announcements','التعميمات'],['complaintsV12','صندوق الشكاوى'],['suggestionsV263','صندوق المقترحات'],['appointmentsV12','المواعيد'],['dataRequestsV12','طلبات تعديل البيانات'],['leaveRequestsV12','طلبات الإذن والأعذار'],['workflowApprovalsV121','تدقيق واعتماد الدرجات'],['deviceApproval257','طلبات اعتماد الأجهزة']]],
 ['التسجيل الإلكتروني',[['registrationSettings275','فترة ورسوم التسجيل'],['onlineRegistrationReview275','طلبات التسجيل الإلكتروني'],['onlinePaymentReview275','دفعات الطلاب الإلكترونية']]],
 ['الكتب والمكتبة والمخزون',[['booksInventoryHubV16','مركز الكتب والمخزون'],['schoolUniform','إدارة الزي المدرسي'],['textbooksV12','الكتب المدرسية والمخازن'],['bookPurchases','فواتير شراء الكتب'],['bookSuppliers','موردو الكتب'],['bookDistribution','توزيع الكتب على الطلاب'],['library','المكتبة والإعارة'],['inventory','المخزون المدرسي والعهد']]],
 ['الإدارة المالية',[['feesHubV15','مركز الإدارة المالية'],['financialAccounts306','الصناديق والبنوك'],['invoices','فواتير الطلاب'],['financeV8','سندات القبض والصرف'],['salaryHandover413','تسليم رواتب الموظفين والمعلمين'],['classFees','الرسوم والخصومات'],['installments250','أقساط الطلاب'],['accountingV12','القيود والمحاسبة'],['ledgerCenter250','الدليل والأستاذ العام'],['schoolAssetsV56','أصول المدرسة']]],
 ['إدارة المواصلات',[['transportHubV16','مركز إدارة المواصلات'],['transportRegistryV16','تخصيص المواصلات للطلاب'],['buses','الحافلات'],['routes','خطوط السير']]],
 ['السنوات الدراسية',[['yearsArchiveV1393R','السنوات الدراسية والأرشيف']]],
 ['التقارير',[['reportsV1393R','مركز التقارير والتحليلات']]],
 ['إعدادات النظام',[['settingsHub293','مركز إعدادات النظام والمدرسة']]]
];
const aliases={fees:'classFees',settings:'settingsHub293',systemSettings:'settingsHub293',schoolSettings:'settingsHub293',v60Settings:'settingsHub293',schoolHubV16:'settingsHub293',settingsCenter:'settingsHub293',systemSettingsCenter:'settingsHub293',schoolProfileV12:'schoolSettings',periodConfigV12:'schoolSettings',lessonSettings:'schoolSettings',sharedConnectionV15:'syncTenantV12',schoolConnection:'syncTenantV12',schoolSetup:'syncTenantV12',sync:'syncTenantV12',syncV6:'syncTenantV12',syncV8:'syncTenantV12',licenseV9:'activationV12',dataSetupV131:'dataSetup',dataSetupV134:'dataSetup',finance:'financeV8',academic:'academicHub293',academicCenter:'academicHub293',studentRegistry:'students',staffRegistry:'staff',users:'usersV8',credentials:'usersV8',accountsV1393T:'usersV8',accountsCenterV121:'usersV8',studentAccountsV12:'usersV8',roleTemplatesV12:'rolesPermissionsV1393R',permissionsV1393T:'rolesPermissionsV1393R',permissionMatrix:'rolesPermissionsV1393R',permissionRequests:'leaveRequestsV12',reports:'reportsV1393R',reportsV1393T:'reportsV1393R',backup:'backupV12',backupV1393T:'backupV12',academicYearsV12:'yearsArchiveV1393R',years:'yearsArchiveV1393R',yearsV1393T:'yearsArchiveV1393R',classes:'schoolStructureV12',curriculum:'classSubjectsV13107',timetable:'scheduleGeneratorV12',promotion:'promotionV12',schoolProfile:'schoolSettings',staffAttendance:'staffAttendanceV1393T',notifications:'notificationsV12',communications:'notificationsV12',complaints:'complaintsV12',meetings:'appointmentsV12',studentImportV12:'studentImportV6',studentImport:'studentImportV6',topStudentsV1393T:'topStudentsV12'};
const canonical=r=>aliases[r]||r;

// Department accordion: retain real route/actions, not a second set of settings forms.
const settingsGroups=[
 ['finance','الإدارة المالية','₨','الرسوم والفواتير والأقساط والحسابات والمخزون','violet'],
 ['students','إدارة الطلاب','▤','التسجيل والقبول والصفوف وأولياء الأمور والمرفقات','indigo'],
 ['academic','الإدارة الأكاديمية','▥','المواد والدرجات والتقييم والاختبارات والتحضير','green'],
 ['communication','التواصل','✉','الإشعارات والتنبيهات والتعاميم والقوالب','pink'],
 ['users','المستخدمون والصلاحيات والأجهزة والمزامنة','⚙','الحسابات والأمان والعمل المحلي والربط','cyan'],
 ['school','إعدادات المدرسة العامة','⌂','الهوية والفروع والسنوات والمظهر والطباعة','blue']
];
const settingsDisplayGroups={corrections:'school',profile:'school',branches:'school',years:'school',structure:'students',curriculum:'academic',success:'academic',attendance:'academic',floors:'academic',timetable:'academic',exams:'academic',certificates:'academic',transport:'students',books:'finance',uniform:'finance',fees:'finance',accounting:'finance',banks:'finance',registration:'students',students:'students',guardians:'students',staff:'users',notifications:'communication',portal:'communication',sync:'users',backup:'users',api:'users',general:'school',printing:'school',users:'users',roles:'users',security:'users',attachments:'students',numbering:'finance',audit:'users'};
const settingsGroup=id=>settingsGroups.find(group=>group[0]===id);
const settingsDisplayGroup=item=>settingsDisplayGroups[item?.id]||'school';
const setting=(id,group,title,description,keywords,actions)=>({id,group,title,description,keywords,actions});
const settingsCatalog=[
 setting('corrections','school','تصحيح العمليات','اختر السجل المطلوب تصحيحه. يعرض ملف الطالب تاريخه، وتحتفظ المالية بالقيود الأصلية عند العكس.','خطأ حذف استعادة أرشيف تعديل قرار تسجيل درجات عكس فاتورة سند قيد فتح الرصد',[['route','students','ملف الطالب وتغيير الحالة أو الشعبة'],['route','yearRegistration292','مراجعة التسجيل وقرار الإدارة'],['route','workflowApprovalsV121','إعادة فتح رصد الدرجات'],['route','invoices','تصحيح فاتورة الطالب'],['route','financeV8','تصحيح سند قبض أو صرف'],['route','accountingV12','عكس قيد محاسبي']]),
 setting('profile','school','بيانات المدرسة','الهوية الرسمية والتواصل والشعار والترويسة والمدير والعملة واللغة.','اسم المدرسة شعار ختم ترخيص ضريبي مدير عنوان هاتف بريد عملة لغة تاريخ',[['school','profile','البيانات الأساسية'],['route','geography','المواقع الإدارية'],['route','phonePolicy250','الدول وأرقام الهاتف']]),
 setting('branches','school','الفروع','تعريف الفروع والمديرين والنطاق التشغيلي لكل فرع.','فرع فروع مدير الفرع عنوان حساب بنك مخزن رسوم موظفون طلاب تقرير',[['route','branches250','إدارة الفروع'],['route','branchReports250','تقارير الفروع']]),
 setting('years','academic','السنوات الدراسية والمالية','فتح السنة وأرشفتها وفصولها وحالة الإقفال من مركز السنوات الوحيد.','سنة سنوات فصل دراسي مالي إقفال ترحيل تسجيل تاريخ بداية نهاية',[['route','yearsArchiveV1393R','السنوات والأرشيف'],['school','calendar','إعدادات الفصل الأول والثاني']]),
 setting('structure','academic','المراحل والصفوف والشعب','الهيكل الأكاديمي والسعة والصف التالي والقاعات وأنواع الدراسة.','مرحلة صف شعبة فصل سعة مربي مشرف قاعة نوع دراسة',[['route','schoolStructureV12','الهيكل الأكاديمي'],['route','studyTypes250','أنواع الدراسة والمراحل']]),
 setting('curriculum','academic','المواد والخطة الدراسية','المواد ومناهج الصفوف والحصص الأسبوعية والتكليفات.','مادة مواد منهج خطة حصص أسبوعية معلم درجة نجاح اختياري',[['route','subjects','المواد الدراسية'],['route','classSubjectsV13107','مواد ومناهج الفصول'],['route','teachingAssignmentsV12','تكليفات المعلمين']]),
 setting('success','academic','النجاح والترفيع والدرجات','حدود النجاح والتقديرات ودورة اعتماد الدرجات وسياسة الانتقال.','نجاح رسوب تقدير ممتاز جيد معدل تقريب ترفيع دور ثاني حرمان',[['school','grades','سياسة الدرجات والتقديرات'],['route','promotionV12','الترقية والنقل']]),
 setting('registration','people','التسجيل والقبول','شروط القبول والسعة وفترة التسجيل ورسومه والتحقق من الحساب.','قبول تسجيل إلكتروني فتح إغلاق دفعة مستند طالب جديد سابق',[['school','admission','شروط القبول والحسابات'],['route','registrationSettings275','فترة ورسوم التسجيل']]),
 setting('fees','finance','الرسوم والأقساط والخصومات','تعريف الرسوم حسب السنة والفرع والصف وسياسات الأقساط والمنح.','رسوم قسط أقساط خصم منحة إعفاء فاتورة استحقاق دفعة غرامة',[['route','classFees','إعدادات الرسوم والفواتير'],['route','installments250','أقساط الطلاب']]),
 setting('accounting','finance','المحاسبة والحسابات الافتراضية','دليل الحسابات والقيود والحسابات الافتراضية وسياسات الترحيل.','محاسبة قيد دليل حسابات صندوق بنك إيراد مصروف ذمم افتتاحي تلقائي',[['route','accountingV12','المحاسبة'],['route','financialInventorySettings','سياسات المالية والمخزون'],['route','ledgerCenter250','الأستاذ العام']]),
 setting('banks','finance','البنوك وطرق الدفع والعملات','الصناديق والحسابات البنكية وطرق الدفع والعملات والحساب الافتراضي.','بنك IBAN حساب تحويل شيك محفظة نقد نقطة بيع عملة صرف دفع',[['route','financialAccounts306','الصناديق والبنوك'],['route','currencySettings','العملات وأسعار الصرف']]),
 setting('students','people','إعدادات الطلاب','الترقيم والسعة وشروط الملف والحالات والنقل والأرشفة.','طالب رقم طالب ترقيم حقول حالة منقول منسحب متخرج مؤرشف',[['route','studentNumbering','ترقيم الطلاب'],['school','admission','شروط ملف الطالب'],['route','students','إدارة الطلاب']]),
 setting('guardians','people','أولياء الأمور','الحسابات والربط والصلاحيات والوصول إلى التسجيل والدفعات.','ولي أمر أب أم وصي قرابة إشعار دفعة تسجيل هاتف صلاحية',[['route','guardians','سجل أولياء الأمور'],['route','rolesPermissionsV1393R','صلاحيات الأدوار']]),
 setting('staff','people','المعلمون والموظفون','الوظائف والمؤهلات والدوام والفروع والتكليفات والصلاحيات.','معلم موظف وظيفة قسم مسمى دوام إجازة مؤهل راتب رقم موظف',[['route','staffHubV16','مركز الموظفين والمعلمين'],['route','qualificationsV12','المؤهلات'],['route','teachingAssignmentsV12','تكليفات التدريس']]),
 setting('floors','academic','مشرفو الأدوار','تعيين مشرف الدور وربطه بالفصول ومتابعة التكليفات.','مشرف أدوار دور طوابق إشراف فصول',[['school','floors','إعدادات مشرفي الأدوار']]),
 setting('attendance','education','الحضور والغياب','أيام الدراسة والتأخر والغياب والإشعارات والعطل ومسؤولو التحضير.','حضور غياب تأخر بعذر دقائق تحذير عطلة إشعار ولي الأمر',[['school','attendance','سياسة الحضور والتحضير'],['route','holidaysV12','الإجازات الرسمية']]),
 setting('timetable','education','الجداول والحصص','عدد الحصص ومدتها والاستراحة وأيام الدراسة ومنع التعارض.','جدول حصة حصص مدة بداية نهاية استراحة تعارض معلم قاعة شعبة',[['school','calendar','الحصص والفصول'],['route','scheduleGeneratorV12','منشئ الجدول']]),
 setting('exams','education','الاختبارات والدرجات','الاختبارات الشهرية والنصفية والنهائية والأوزان والقفل والاعتماد.','اختبار شهري نصفي نهائي واجب مشاركة أوزان قفل اعتماد درجة',[['school','grades','سياسة الاختبارات والدرجات'],['route','examSchedulesV12','جداول الاختبارات'],['route','workflowApprovalsV121','تدقيق واعتماد الدرجات']]),
 setting('certificates','education','الشهادات والسجل الأكاديمي','القوالب والترويسة والختم والترقيم والنتائج والسنوات السابقة.','شهادة سجل أكاديمي قالب شعار ختم توقيع مدير QR رقم نتيجة',[['route','schoolDesignsV15','قوالب الشهادات والطباعة']]),
 setting('transport','education','النقل المدرسي','تشغيل النقل والمركبات والسائقين والخطوط والطاقة ورسوم الاشتراك.','نقل باص حافلة سائق خط سير نقطة تجمع رسوم لوحة طاقة',[['route','transportHubV16','مركز المواصلات']]),
 setting('books','education','الكتب والمناهج والمخزون','كتب الصفوف والأسعار والمخازن والتوزيع وسياسة البيع.','كتاب كتب منهج مخزون سعر تسليم إلزامي تسجيل مورد مستودع',[['route','booksInventoryHubV16','مركز الكتب والمخزون'],['route','financialInventorySettings','سياسات المخزون']]),
 setting('uniform','education','الزي المدرسي','أصناف الزي والمقاسات والأسعار والمخزون والبيع للطلاب.','زي مدرسي مقاس سعر مخزون جنس صف تسجيل إلزامي اختياري',[['route','schoolUniform','إدارة الزي المدرسي']]),
 setting('notifications','communication','الإشعارات والرسائل','الأحداث والقوالب والمستلمون والتطبيق والرسائل والمتابعة.','إشعار رسالة قالب Push SMS بريد غياب فاتورة قسط نتيجة إعلان',[['route','notificationsV12','مركز التواصل والإشعارات']]),
 setting('portal','communication','تطبيق الطالب وولي الأمر','صلاحيات ظهور البيانات والدرجات والفواتير والحضور والخدمات.','تطبيق طالب ولي أمر بوابة درجات شهادة فاتورة رصيد حضور خدمات',[['route','rolesPermissionsV1393R','صلاحيات التطبيق'],['school','profile','بيانات التواصل في البوابة']]),
 setting('users','system','المستخدمون وتسجيل الدخول','الحسابات وكلمات المرور والجلسات والأجهزة وسياسة أول دخول.','مستخدم دخول كلمة مرور جلسة جهاز محاولة قفل هاتف بريد',[['route','accountsSecurityHubV16','مركز الحسابات والأمان'],['route','usersV8','المستخدمون وكلمات المرور']]),
 setting('roles','system','الصلاحيات والأدوار','قوالب الأدوار وصلاحيات العرض والإضافة والتعديل والاعتماد.','صلاحية دور أدوار عرض تعديل إضافة حذف اعتماد مدير محاسب',[['route','rolesPermissionsV1393R','الأدوار والصلاحيات']]),
 setting('attachments','system','المستندات والمرفقات','الحجم والأنواع المسموحة والمستندات المطلوبة وحماية الملفات.','ملف مرفق صورة PDF Word حجم ضغط مستند شهادة ميلاد بطاقة',[['school','attachments','سياسة المرفقات والملفات']]),
 setting('printing','system','الطباعة والتقارير','قوالب الفاتورة والسند والشهادة والتقرير والشعار والتوقيعات.','طباعة تقرير فاتورة سند قبض صرف شهادة كشف حساب ورق A4 A5 حراري',[['route','schoolDesignsV15','التصاميم والقوالب'],['school','profile','ترويسة وتذييل المدرسة'],['route','reportsV1393R','مركز التقارير']]),
 setting('numbering','system','الترقيم والتسلسل','تسلسل الطلاب والفواتير والسندات والقيود والشهادات دون تكرار.','ترقيم تسلسل رقم فاتورة سند قيد شهادة طالب موظف فرع سنة INV REC',[['v60','numbering','سياسات الترقيم'],['route','studentNumbering','ترقيم الطلاب']]),
 setting('sync','system','المزامنة والعمل دون إنترنت','الخادم والحالة والمحاولات والتعارضات والعمليات المعلقة.','مزامنة دون إنترنت خادم HTTPS محاولة دفعة مرفقات تعارض إعادة',[['route','syncTenantV12','إعدادات المزامنة']]),
 setting('backup','system','النسخ الاحتياطي والاسترجاع','النسخ المحلية والتلقائية والاسترجاع والاستيراد والتصدير.','نسخة احتياطية يومي أسبوعي شهري استرجاع تشفير مرفقات تصدير استيراد',[['route','backupV12','النسخ الاحتياطي'],['route','importexport','الاستيراد والتصدير']]),
 setting('security','system','الأمان والجلسات والأجهزة','سياسة كلمات المرور والأجهزة ومحاولات الدخول وإنهاء الجلسات.','أمان كلمة مرور جلسة جهاز IP رمز وصول Token تشفير بصمة خروج',[['route','accountsSecurityHubV16','مركز الحسابات والأمان'],['route','securitySettings','أمان هذا الجهاز']]),
 setting('audit','system','سجل التدقيق','مراجعة الإضافة والتعديل والاعتماد والعمليات المالية والإقفال.','تدقيق سجل عملية إضافة تعديل حذف اعتماد رفض دخول خروج إقفال',[['route','auditV12','سجل العمليات']]),
 setting('api','system','API والخادم والتفعيل','عنوان الخادم وربط المدرسة والتفعيل وحماية بيانات الاتصال.','API خادم رابط endpoint HTTPS token تفعيل مدرسة اتصال',[['route','syncTenantV12','الخادم والربط'],['route','activationV12','تفعيل النظام']]),
 setting('usage','system','طريقة استخدام النظام','حدد سياسة المدرسة الأكاديمية والمالية أو المالية والإدارية دون درجات.','مالي محاسبة إقفال سنة درجات طريقة استخدام',[['school','usage','سياسة استخدام النظام'],['financial-years','years','إنشاء وإدارة سنة مالية دون درجات'],['financial-periods','periods','الإقفال المالي الشهري دون الدرجات']]),
 setting('general','system','إعدادات عامة ومتقدمة','تخطيط الشاشة والمظهر وتهيئة البيانات والإعدادات التشغيلية العامة.','عام متقدم مظهر لون شاشة رئيسية تخطيط تهيئة حذف أرشفة وحدة خدمة',[['route','dashboardLayout','تخطيط الشاشة الرئيسية'],['route','appearanceV12','المظهر والألوان'],['route','dataSetup','تهيئة البيانات'],['v60','policies','سياسات التشغيل']])
];
let settingsState={group:'school',query:''},settingsStateKey='';
function settingsStorageKey(){const db=w.db||{},user=w.currentUser||{};return 'school.settings.center293:'+String(db.settings?.schoolCode||db.v12?.tenant?.schoolId||'local')+':'+String(user.id||user.username||'admin');}
function restoreSettingsState(){const key=settingsStorageKey();if(key===settingsStateKey)return settingsState;settingsStateKey=key;settingsState={group:'school',query:''};try{Object.assign(settingsState,JSON.parse(w.localStorage?.getItem(key)||'{}'));}catch(_){}if(settingsState.group!=='all'&&!settingsGroups.some(x=>x[0]===settingsState.group))settingsState.group='school';settingsState.query=String(settingsState.query||'');return settingsState;}
function saveSettingsState(){try{w.localStorage?.setItem(settingsStateKey||settingsStorageKey(),JSON.stringify(settingsState));}catch(_){}}
const activeRows=(db,key)=>((db&&Array.isArray(db[key])?db[key]:[])||[]).filter(x=>x&&x.active!==false&&!x.deletedAt);
function settingStatus(item,db=w.db||{}){const s=db.settings||{},v=db.v12||{},count=(key)=>activeRows(db,key).length;let value='',tone='available';
 if(item.id==='profile'){value=s.schoolName||v.schoolProfile?.name?'مهيأ':'يحتاج إكمال';tone=value==='مهيأ'?'ready':'needs';}
 else if(item.id==='branches'){const n=activeRows(v,'branches250').length||count('branches');value=n?n+' فرع':'لم يضف فرع';tone=n?'ready':'needs';}
 else if(item.id==='years'){const y=activeRows(db,'years'),active=y.find(x=>String(x.id)===String(s.academicYearId))||y.find(x=>x.active);value=active?String(active.name||active.id):'لا توجد سنة نشطة';tone=active?'ready':'needs';}
 else if(item.id==='structure'){const n=count('classes');value=n?n+' صف/شعبة':'الهيكل غير مكتمل';tone=n?'ready':'needs';}
 else if(item.id==='curriculum'){const n=count('classCurricula')||count('classSubjects');value=n?n+' ربط':'لا توجد خطة مرتبطة';tone=n?'ready':'needs';}
 else if(item.id==='fees'){const n=count('feePlans')+count('feeRangePlans');value=n?n+' تعريف':'لا توجد رسوم';tone=n?'ready':'needs';}
 else if(item.id==='banks'){const n=count('financialAccounts');value=n?n+' صندوق/بنك':'لا يوجد حساب مالي';tone=n?'ready':'needs';}
 else if(item.id==='users'){const n=count('users');value=n?n+' مستخدم':'لا يوجد مستخدم فعال';tone=n?'ready':'needs';}
 else if(item.id==='sync'){const linked=!!(s.syncUrl||s.syncApiUrl||s.syncV6?.endpoint||v.tenant?.endpoint);value=linked?'مرتبط بالخادم':'الربط غير مكتمل';tone=linked?'ready':'needs';}
 else if(item.id==='audit'){const n=activeRows(v,'operationLedger').length;value=n?n+' عملية مسجلة':'السجل جاهز';tone='ready';}
 else value='متاح';return{value,tone};}
function settingsReadiness(db=w.db||{}){const ids=['profile','branches','years','structure','curriculum','fees','banks','sync'],items=settingsCatalog.filter(x=>ids.includes(x.id)),ready=items.filter(x=>settingStatus(x,db).tone==='ready').length;return{ready,total:items.length,missing:items.filter(x=>settingStatus(x,db).tone!=='ready')};}
function settingsAction(action){const [kind,target]=action||[];saveSettingsState();if(kind==='uniform'){if(!w.SchoolInventoryManagement292?.openUniform)throw Error('شاشة إدارة الزي غير جاهزة.');return w.SchoolInventoryManagement292.openUniform();}if(kind==='financial-years'){if(!w.SchoolYearClosing292?.financial)throw Error('شاشة السنوات المالية غير متاحة.');return w.SchoolYearClosing292.financial();}if(kind==='financial-periods'){if(!w.SchoolFinance250UI?.show)throw Error('شاشة إقفال الفترات المالية غير متاحة.');return w.SchoolFinance250UI.show('periods');}if(kind==='school'){if(!w.SchoolSettings?.show)throw Error('شاشة إعدادات المدرسة غير متاحة.');return w.SchoolSettings.show(target);}if(kind==='v60'){if(!w.SchoolV60?.showSettings)throw Error('إعدادات التشغيل غير متاحة.');return w.SchoolV60.showSettings(target);}return (w.SchoolV1393Revision?.go||w.go)?.(target);}
function applySettingsFilter(){
 const input=d.getElementById('shSearch'),query=String(input?.value??settingsState.query),term=C.norm?C.norm(query):query.toLowerCase();let visibleCount=0;
 d.querySelectorAll('[data-sh-card]').forEach(card=>{const show=!term||String(card.dataset.search||'').includes(term);card.hidden=!show;if(show)visibleCount++;});
 d.querySelectorAll('details[data-sh-department]').forEach(group=>{const visible=[...group.querySelectorAll('[data-sh-card]')].filter(card=>!card.hidden).length;group.hidden=visible===0;const count=group.querySelector('[data-sh-department-count]');if(count)count.textContent=visible+' قسم';});
 const count=d.getElementById('shCount');if(count)count.textContent=visibleCount+' من '+settingsDisplayCatalog415().length+' قسم';
 const empty=d.getElementById('shEmpty');if(empty)empty.hidden=visibleCount!==0;return visibleCount;
}
function settingsDisplayCatalog415(){const departments=new Set(catalogAll().map(x=>canonical(x.route))),seen=new Set();return settingsCatalog.map(item=>({...item,actions:item.actions.filter(a=>{if(a[0]==='route'&&departments.has(canonical(a[1])))return false;const key=a[0]+'|'+(a[0]==='route'?canonical(a[1]):a[1]);if(seen.has(key))return false;seen.add(key);return true;})})).filter(x=>x.actions.length);}
function showSettingsCenter(section){
 if(!C.admin(w.currentUser))throw Error('مركز الإعدادات متاح لإدارة المدرسة فقط.');
 restoreSettingsState();settingsState.group='all';settingsState.query='';
 const normal=value=>C.norm?C.norm(value):String(value).toLowerCase();
 const groups=settingsGroups.map(group=>{
  const cards=settingsDisplayCatalog415().filter(item=>settingsDisplayGroup(item)===group[0]).map(item=>{
   const search=normal([item.title,item.description,item.keywords,...item.actions.map(x=>x[2])].join(' '));
   return '<details class="settings-fold sh-setting-block373" data-sh-card="'+item.id+'" data-group="'+group[0]+'" data-search="'+esc(search)+'"><summary><span>'+esc(item.title)+'</span></summary><div class="settings-fold-body"><div class="sh-fold-actions">'+item.actions.map((action,index)=>'<button type="button" data-sh-action="'+item.id+'" data-sh-action-index="'+settingsCatalog.find(x=>x.id===item.id).actions.findIndex(a=>a[0]===action[0]&&a[1]===action[1])+'">'+esc(action[2])+'</button>').join('')+'</div><div data-sh-inline373></div></div></details>';
  }).join('');
  return '<details class="settings-fold sh-department" data-sh-department="'+group[0]+'"><summary><span>'+esc(group[1])+'</span><small data-sh-department-count></small></summary><div class="settings-fold-body"><p class="sw-muted">'+esc(group[3])+'</p>'+cards+'</div></details>';
 }).join('');
 w.closeDrawer?.();w.SchoolDesign?.noteRoute?.('settingsHub293');
 w.setContent?.('إعدادات النظام والمدرسة','<section id="schoolSettingsDepartments326" class="sw-page"><header class="sw-hero"><h1>إعدادات النظام والمدرسة</h1>'+ (w.SchoolManagerGuide743?.manager()?'<button class="school-help742" type="button" data-open-guide742>دليل مدير النظام والمدرسة</button>':'') +'<p>إعدادات عامة دون تكرار تبويبات الإدارات. العمليات والسجلات تبقى داخل إدارتها الأصلية.</p></header><label class="sh-fold-search">بحث في الإعدادات<input id="shSearch" type="search" autocomplete="off" placeholder="اسم الإعداد أو العملية"><small id="shCount" role="status" aria-live="polite"></small></label><div class="settings-accordions">'+groups+'</div><p id="shEmpty" class="sw-empty" hidden>لا توجد إعدادات مطابقة للبحث.</p></section>');
 applySettingsFilter();w.SchoolCompactUI?.refresh?.();if(section?.kind&&section?.key)openSettingsSection491(section.kind,section.key);return true;
}

function openSettingsSection491(kind,key){
 if(!C.admin(w.currentUser))throw Error('مركز الإعدادات متاح لإدارة المدرسة فقط.');
 if(kind==='school'&&key==='terms')key='calendar';
 if(kind==='route')return settingsAction(['route',key]);
 if(kind==='school'&&key==='sync'){const go=w.SchoolV1393Revision?.go||w.go;return go?.('syncTenantV12');}
 if(!d.getElementById('schoolSettingsDepartments326'))showSettingsCenter();
 const normalizedKind=kind==='v60'&&key==='currencies'?'route':kind,normalizedKey=normalizedKind==='route'?'currencySettings':key;
 const item=settingsDisplayCatalog415().find(row=>row.actions.some(action=>action[0]===normalizedKind&&action[1]===normalizedKey));
 if(!item)throw Error('تعذر العثور على قسم الإعدادات المطلوب.');
 const card=d.querySelector('[data-sh-card="'+item.id+'"]'),host=card?.querySelector('[data-sh-inline373]');if(!host)throw Error('تعذر فتح قسم الإعدادات.');
 const input=d.getElementById('shSearch');if(input?.value){input.value='';settingsState.query='';applySettingsFilter();}
 card.open=true;
 for(let parent=card.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
 const panel=kind==='school'?w.SchoolSettings?.mount?.(host,key):w.SchoolV60?.mountSettings?.(host,key);if(!panel)throw Error('خدمة قسم الإعدادات لم تكتمل تهيئتها.');
 card.scrollIntoView({block:'start',inline:'nearest'});return panel;
}
function navigationActorAllowed453(route){
 const actor=w.currentUser,P=w.SchoolRolePermissions292Core;if(!P?.activeUser?.(actor))return false;
 const template=P.template(w.db||{},actor.role,true);if(template&&(template.active===false||template.deletedAt))return false;
 return w.SchoolRoleTemplates253?.allowedRoute?.(route)!==false;
}
function navigationDenied453(){w.toast?.('ليست لديك صلاحية فتح هذه الشاشة.');return false;}
function openNavigationRoute(route){
 const key=canonical(route);
 if(key==='schoolUniform'&&!visible(key))return navigationDenied453();
 if(w.SchoolOffice?.isBranchManager575?.()){if(!w.SchoolOffice.permittedRoute(key))return navigationDenied453();if(key==='syncTenantV12'||key==='dashboard')return w.SchoolOffice.route(key);}
 if(key==='salaryHandover413')return w.SchoolSalaryHandover413?.show();
 if(key==='settingsHub293')return showSettingsCenter();
 if(key==='academicHub293'){
  if(!navigationActorAllowed453(key))return navigationDenied453();
  if(w.SchoolErpCore?.office?.(w.currentUser)){
   if(!w.SchoolErpCore.can(w.db||{},w.currentUser,'academic','view'))return navigationDenied453();
   return w.SchoolOffice?.route?.(key);
  }
 }
 if(key==='syncTenantV12'){
  if(!ownSyncAllowed453())return navigationDenied453();
  if(w.SchoolErpCore?.office?.(w.currentUser))return w.SchoolOffice?.route?.(key);
 }
 const handler=key==='myAttendanceV121'?w.SchoolV121?.openMyAttendance453:key==='termControl'?w.showTermControl:key==='deviceApproval257'?w.SchoolDeviceAccess250?.openReview:null;
 if(typeof handler==='function'){
  if(!navigationActorAllowed453(key)||['termControl','deviceApproval257'].includes(key)&&!C.admin(w.currentUser))return navigationDenied453();
  w.closeDrawer?.();w.SchoolDesign?.noteRoute?.(key);return handler();
 }
 const dispatch=typeof w.go==='function'&&w.go!==openNavigationRoute?w.go:w.SchoolV1393Revision?.go;return dispatch?.(key);
}
// Keyboard changes the existing group, never opens a duplicate settings form.
d.addEventListener('keydown',event=>{const button=event.target.closest?.('[data-sh-group]');if(!button||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;const buttons=[...d.querySelectorAll('[data-sh-group]')],index=buttons.indexOf(button),next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowLeft'?1:-1)+buttons.length)%buttons.length;event.preventDefault();event.stopPropagation();buttons[next]?.click();buttons[next]?.focus({preventScroll:true});buttons[next]?.scrollIntoView({block:'nearest',inline:'nearest'});},true);
// Active office users can reach their own sync controls. Tenant configuration
// remains protected by the existing administrative setup guards.
function ownSyncAllowed453(){
 const actor=w.currentUser,P=w.SchoolRolePermissions292Core,E=w.SchoolErpCore;if(!P?.activeUser?.(actor))return false;
 const template=P.template(w.db||{},actor.role,true);if(template&&(template.active===false||template.deletedAt))return false;
 if(w.SchoolOffice?.isBranchManager575?.())return w.SchoolOffice.permittedRoute('syncTenantV12');
 return !!(E?.admin?.(actor)||E?.office?.(actor)&&w.SchoolRoleTemplates253?.allowedRoute?.('syncTenantV12')!==false);
}
const visible=route=>{const key=canonical(route);if(key==='schoolUniform')return w.SchoolRolePermissions292Core?.activeUser?.(w.currentUser)===true&&w.SchoolOffice?.permittedRoute?.(key)===true;if(key==='staffAttendanceV1393T')return navigationActorAllowed453(key)&&w.SchoolStaffDayActions?.canSave?.(w.currentUser)===true;if(key==='salaryHandover413')return !!w.SchoolSalaryHandover413?.allowed();if(key==='syncTenantV12')return ownSyncAllowed453();if(key==='activationV12'&&(!C.admin(w.currentUser)||w.schoolV9LicenseStatus?.().activated))return false;return true;};
const roleKey=()=>String(w.SchoolPortalCore?.role?.(w.currentUser)||w.currentUser?.role||'').replace(/[\s_-]/g,'').toLowerCase();
function officeCenterAllowed(key){
 if(key==='syncTenantV12')return ownSyncAllowed453();
 if(key==='salaryHandover413')return !!w.SchoolSalaryHandover413?.allowed();
 if(key==='yearRegistration292')return !!w.SchoolOnlineRegistration?.canRegisterManagement718?.(w.db,w.currentUser);
 if(key==='feesHubV15')return !!w.SchoolErpCore?.can?.(w.db||{},w.currentUser,'finance','view')||['accountant','cashier','financialmanager'].includes(roleKey());
 if(key==='reportsV1393R'&&roleKey()==='archivist')return false;
 if(key==='reportsV1393R')return !!w.SchoolErpCore?.can?.(w.db||{},w.currentUser,'reports','view')||['accountant','cashier','financialmanager','storekeeper','archivist','controller','floorsupervisor','supervisor'].includes(roleKey());
 return false;
}
function visibleGroups(){const seen=new Set(),office=w.SchoolErpCore?.office(w.currentUser),branchManager=w.SchoolOffice?.isBranchManager575?.();return groups.map(([label,items])=>[label,items.filter(([route])=>{const key=canonical(route);if(seen.has(key)||!visible(route))return false;const blocked=branchManager?!w.SchoolOffice.permittedRoute(key):office&&!w.SchoolOffice?.permittedRoute(route)&&!officeCenterAllowed(key);if(blocked)return false;seen.add(key);return true;})]).filter(([,items])=>items.length);}
function catalogAll(){return groups.flatMap(([group,items])=>items.map(([route,label])=>({route,label,group})));}
function catalogFromGroups(available){return [{route:'dashboard',label:'الرئيسية',group:'الرئيسية'},...available.flatMap(([group,items])=>items.map(([route,label])=>({route,label,group})))];}
function catalog(){return catalogFromGroups(visibleGroups());}
function sectionName(details){return String(details?.dataset?.snGroup||details?.querySelector(':scope>summary')?.dataset?.snGroup||'').trim();}
function selectedGroup(nav){return String(nav?.dataset?.snOpenGroup||sectionName(nav?.querySelector('details[open]'))||'').trim();}
function expectedRouteLabel(route){const key=canonical(route);return catalog().find(item=>canonical(item.route)===key)?.label||catalogAll().find(item=>canonical(item.route)===key)?.label||'';}
function exactChildStructure(button,label){
 const children=[...button.children],nodes=[...button.childNodes];
 return children.length===2&&nodes.length===2&&nodes.every(node=>node.nodeType===1)&&children[0].classList.contains('sn-child-label')&&children[1].classList.contains('sn-child-arrow')&&children[0].textContent.trim()===label&&children[1].textContent.trim()==='‹';
}
function exactHomeStructure(button){const children=[...button.children],nodes=[...button.childNodes];return children.length===2&&nodes.length===2&&nodes.every(node=>node.nodeType===1)&&children[0].classList.contains('sn-home-icon')&&children[1].classList.contains('sn-home-label')&&children[1].textContent.trim()==='الرئيسية';}
function normalizeRenderedSidebar(nav,available){
 if(!nav)return;
 const seen=new Set(),labels=new Map(catalogAll().map(item=>[canonical(item.route),item.label]));for(const item of available||catalog())labels.set(canonical(item.route),item.label);
 nav.querySelectorAll('[data-sn-route]').forEach(button=>{
  const route=canonical(button.dataset.snRoute),label=labels.get(route)||String(button.getAttribute('aria-label')||'').trim();
  if(!route||seen.has(route)){button.remove();return;}seen.add(route);button.dataset.snRoute=route;
  if(route==='dashboard'){
   button.classList.add('sn-home');if(button.getAttribute('aria-label')!=='الرئيسية')button.setAttribute('aria-label','الرئيسية');
   if(!exactHomeStructure(button)){const home=d.createElement('span'),title=d.createElement('span');home.className='sn-home-icon';home.setAttribute('aria-hidden','true');home.textContent='⌂';title.className='sn-home-label';title.textContent='الرئيسية';button.replaceChildren(home,title);}
   return;
  }
  if(!label)return;
  button.classList.add('sn-child-route');if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
  if(!exactChildStructure(button,label)){const title=d.createElement('span'),arrow=d.createElement('i');title.className='sn-child-label';title.textContent=label;arrow.className='sn-child-arrow';arrow.setAttribute('aria-hidden','true');arrow.textContent='‹';button.replaceChildren(title,arrow);}
 });
}
function render(nav){
 if(!nav)return;
 if(!w.currentUser||!C.admin(w.currentUser)&&!w.SchoolErpCore?.office(w.currentUser)){
  if(nav.dataset.snManaged==='1'){
   nav.querySelector(':scope > #snMenu')?.remove();
   delete nav.dataset.snManaged;delete nav.dataset.snUser;delete nav.dataset.snRoutes;
  }
  return;
 }
 const available=visibleGroups(),routes=catalogFromGroups(available);
 const key=String(w.currentUser.id||w.currentUser.username||'')+'|'+String(w.currentUser.role||'');
 const signature=JSON.stringify(available);
 if(nav.dataset.snManaged==='1'&&nav.dataset.snUser===key&&nav.dataset.snRoutes===signature&&nav.querySelector('#snMenu > .sn-session-actions:first-child')&&nav.querySelector('[data-sn-relogin]')&&nav.querySelectorAll('[data-sn-logout]').length===1&&nav.children.length===1&&nav.querySelectorAll('[data-sn-route]').length===routes.length&&nav.querySelectorAll('#snMenu > .sn-section').length===available.length)return;
 // Older menu installers remembered the last expanded department.  That made
 // "إدارة الطلاب" reopen by itself.  Rendering is always folded now.
 const root=d.createElement('div');root.id='snMenu';root.innerHTML='<div class="sn-session-actions" role="group" aria-label="خيارات الدخول"><button type="button" class="sn-logout" data-sn-logout>تسجيل الخروج</button><button type="button" class="sn-relogin" data-sn-relogin>إعادة الدخول</button></div><button type="button" data-sn-route="dashboard" class="sn-home" aria-label="الرئيسية"><span class="sn-home-icon" aria-hidden="true">⌂</span><span class="sn-home-label">الرئيسية</span></button>'+available.map(([group,items],i)=>'<details class="sn-section" data-v12="1" data-sn-group="'+esc(group)+'"><summary data-sn-group="'+esc(group)+'"><span class="sn-dot sn-dot-'+i+'"></span>'+esc(group)+'<small>'+items.length+'</small></summary>'+items.map(([route,label])=>'<button type="button" class="sn-child-route" data-sn-route="'+route+'" aria-label="'+esc(label)+'"><span class="sn-child-label">'+esc(label)+'</span><i class="sn-child-arrow" aria-hidden="true">‹</i></button>').join('')+'</details>').join('');
 nav.replaceChildren(root);nav.dataset.snManaged='1';nav.dataset.snUser=key;nav.dataset.snRoutes=signature;nav.dataset.snOpenGroup='';w.__v135OpenMenuKey='';
 normalizeRenderedSidebar(nav,routes);
 root.querySelectorAll('summary').forEach(s=>s.onclick=e=>{e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();const item=s.parentElement,name=sectionName(item),open=nav.dataset.snOpenGroup!==name;root.querySelectorAll('details').forEach(x=>x.open=false);item.open=open;nav.dataset.snOpenGroup=open?name:'';w.__v135OpenMenuKey=open?name:'';});
}
function collapseSidebar(drawer=d.getElementById('drawer')){if(!drawer)return;drawer.querySelectorAll('details').forEach(section=>section.open=false);const nav=drawer.querySelector('nav');if(nav)nav.dataset.snOpenGroup='';w.__v135OpenMenuKey='';}
function bindDrawerAccordion(){const drawer=d.getElementById('drawer');if(!drawer)return;const resetAfterOpen=()=>collapseSidebar(drawer);const base=w.toggleDrawer;if(typeof base==='function'&&!base.schoolNavigationAccordion){const toggle=function(){const opening=!drawer.classList.contains('open');if(opening)resetAfterOpen();const result=base.apply(this,arguments);if(opening)resetAfterOpen();return result;};toggle.schoolNavigationAccordion=true;w.toggleDrawer=toggle;}if(drawer.dataset.snAccordionObserver)return;drawer.dataset.snAccordionObserver='1';let wasOpen=drawer.classList.contains('open');new MutationObserver(()=>{const open=drawer.classList.contains('open');if(open&&!wasOpen)resetAfterOpen();wasOpen=open;}).observe(drawer,{attributes:true,attributeFilter:['class']});}
function searchItems(){if(!w.currentUser)return[];if(C.admin(w.currentUser)||w.SchoolErpCore?.office(w.currentUser))return catalog();return [{route:'securitySettings',label:'الأمان والبصمة',group:'حسابي'}];}
function search(){if(!w.currentUser)return;w.closeDrawer?.();d.querySelectorAll('.v136-search-mask,.v132-search-mask,#snSearch').forEach(x=>x.remove());const mask=d.createElement('div');mask.id='snSearch';mask.className='sw-dialog sw-page';mask.innerHTML='<section role="dialog" aria-modal="true" aria-label="البحث الشامل"><div class="sw-toolbar"><h3>ابحث في مدرستك</h3><button type="button" data-sn-close style="margin-right:auto">إغلاق</button></div><input id="snQuery" type="search" placeholder="طالب، مستخدم، تقرير أو تبويب…" autocomplete="off"><div id="snHits" class="sn-hits"></div></section>';d.body.appendChild(mask);let timer;const input=mask.querySelector('input');input.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>hits(input.value),140);};hits('');input.focus();}
let searchGeneration=0;
function openHit(x){const go=w.SchoolV1393Revision?.go||w.go;if(x.type==='طالب'){if(C.admin(w.currentUser))return go('studentProfile',x.id);return w.SchoolPortalTabs?.openNoticeStudent?.(x.id,'');}if(x.type==='فاتورة طالب / مبيعات'){go('invoices');return w.SchoolErp?.invoiceView?.(x.id);}if(x.type==='سند قبض أو صرف'){go('financeV8');return w.SchoolFinance?.viewVoucher?.(x.id);}if(x.type==='فاتورة شراء'){go('bookPurchases');return w.setTimeout?.(()=>{const button=[...d.querySelectorAll('[data-erp="purchase-view"]')].find(b=>String(b.dataset.id)===String(x.id));button?.click();},0);}if(x.type==='إشعار'&&x.record)return w.SchoolNotificationRoutes255?.open?.(x.record,w);if(x.route==='deviceApproval257'){w.SchoolDeviceAccess250?.openReview?.();return;}openNavigationRoute(x.route);if(['مستخدم','موظف','ولي أمر'].includes(x.type)&&C.admin(w.currentUser))w.setTimeout?.(()=>w.SchoolWorkspace.focusRecord?.(x.id),0);}
function hits(query){
 const out=d.getElementById('snHits');if(!out)return;
 const generation=++searchGeneration,n=C.norm(query),items=searchItems().filter(x=>!n||C.norm(x.label+' '+x.group+' '+(w.SchoolLanguage742?.display(x.label+' / '+x.group)||'')).includes(n)).map(x=>({...x,type:'تبويب'}));
 const draw=complete=>{
  if(generation!==searchGeneration||d.getElementById('snHits')!==out)return;
  out.innerHTML=items.slice(0,80).map((x,i)=>'<button type="button" data-sn-hit="'+i+'"><span class="sn-result-icon">'+(x.type==='تبويب'?'▦':'◉')+'</span><span><b>'+esc(x.label)+'</b><small>'+esc(x.group)+'</small></span><em>'+x.type+'</em></button>').join('')+(complete?'':'<p class="sw-empty">جارٍ البحث في السجلات…</p>')||(complete?'<p class="sw-empty">لا توجد نتائج مطابقة.</p>':'');
  out.querySelectorAll('[data-sn-hit]').forEach(b=>b.onclick=()=>{const x=items[Number(b.dataset.snHit)];d.getElementById('snSearch')?.remove();try{openHit(x);}catch(error){w.toast?.(error.message||String(error));}});
 };
 if(!n||!w.currentUser)return draw(true);
 const admin=C.admin(w.currentUser),office=w.SchoolErpCore?.office?.(w.currentUser),db=w.db||{},students=admin?db.students||[]:w.SchoolPortal?.scope.students(db,w.currentUser)||[];
 const tables=[['students',students,'طالب'],...(admin?[['usersV8',db.users||[],'مستخدم'],['staffDirectoryV16',db.staff||[],'موظف'],['guardians',db.guardians||[],'ولي أمر'],['invoices',db.invoices||[],'فاتورة طالب / مبيعات'],['bookPurchases',db.bookPurchases||[],'فاتورة شراء'],['financeV8',db.financialVouchers||[],'سند قبض أو صرف'],['notificationsV12',db.v12?.notifications||[],'إشعار']]:office?[['invoices',db.invoices||[],'فاتورة طالب / مبيعات',row=>String(row.createdBy||'')===String(w.currentUser.id)],['financeV8',db.financialVouchers||[],'سند قبض أو صرف',row=>String(row.createdBy||'')===String(w.currentUser.id)&&[w.currentUser.financialAccountId,...(w.currentUser.allowedFinancialAccountIds||[])].map(String).includes(String(row.accountId||row.financialAccountId))],['notificationsV12',w.SchoolWorkflow?.notices?.()||[],'إشعار']]:[])];
 let tableIndex=0,rowIndex=0;
 function scan(){
  if(generation!==searchGeneration||d.getElementById('snHits')!==out)return;
  let checked=0;
  while(tableIndex<tables.length&&checked<300&&items.length<80){
   const [route,records,type,accept]=tables[tableIndex],list=Array.isArray(records)?records:[];
   if(rowIndex>=list.length){tableIndex++;rowIndex=0;continue;}
   const row=list[rowIndex++];checked++;
   if(!row||accept&&!accept(row))continue;
   const label=row.fullName||row.name||row.username||row.number||row.title||row.partyName||row.description||'',detail=[row.studentNo,row.code,row.username,row.phone,row.number,row.date,row.type,row.partyName,row.description].filter(Boolean).join(' · ');
   if(C.norm(label+' '+detail).includes(n))items.push({route,label,group:detail,type,id:row.id,record:row});
  }
  const complete=tableIndex>=tables.length||items.length>=80;
  draw(complete);
  if(!complete)setTimeout(scan,0);
 }
 draw(false);setTimeout(scan,0);
}

d.addEventListener('click',e=>{const b=e.target.closest('[data-sn-route],[data-sn-close],[data-sn-logout],[data-sn-relogin]');if(!b)return;e.preventDefault();if(b.hasAttribute('data-sn-close'))return d.getElementById('snSearch')?.remove();if(b.hasAttribute('data-sn-logout'))return w.SchoolV1393Targeted.exitSession();if(b.hasAttribute('data-sn-relogin'))return w.SchoolV1393Targeted.relogin();if(b.dataset.snRoute==='deviceApproval257')return w.SchoolDeviceAccess250?.openReview?.();openNavigationRoute(b.dataset.snRoute);});
d.addEventListener('input',e=>{if(e.target.id!=='shSearch')return;settingsState.query=e.target.value;if(settingsState.query&&settingsState.group!=='all')settingsState.group='all';saveSettingsState();applySettingsFilter();});
d.addEventListener('click',e=>{const button=e.target.closest('[data-sh-action]');if(!button)return;e.preventDefault();const item=settingsCatalog.find(x=>x.id===button.dataset.shAction),action=item?.actions?.[Number(button.dataset.shActionIndex)];if(action){const host=button.closest('[data-sh-card]')?.querySelector('[data-sh-inline373]');if(host&&action[0]==='school')w.SchoolSettings.mount(host,action[1]);else if(host&&action[0]==='v60'&&['policies','numbering','currencies'].includes(action[1]))w.SchoolV60.mountSettings(host,action[1]);else if(host&&action[1]==='currencySettings')w.SchoolV60.mountSettings(host,'currencies');else settingsAction(action);}},true);
// Capture the search control before any old inline/listener handlers can open a second search.
d.addEventListener('click',e=>{const b=e.target.closest('.topbar button');if(!b||!/⌕|بحث|search/i.test([b.textContent,b.title,b.getAttribute('aria-label'),b.getAttribute('onclick')].join(' ')))return;e.preventDefault();e.stopImmediatePropagation();search();},true);
w.SchoolNavigation={settingsDisplayCatalog415,catalog,catalogAll,canonical,visible,render,search,searchResults:hits,collapseSidebar,settingsCatalog,settingsGroups,settingsDisplayGroup,settingStatus,settingsReadiness,showSettingsCenter,openSettingsSection491,openRoute:openNavigationRoute};w.globalSearch=search;w.showGlobalSearch=search;w.v136ShowSearch=search;
function back(){const previous=w.v11HandleAndroidBack;if(previous?.schoolNavigation)return;const handler=function(){const overlay=d.querySelector('#ssPanel,#snSearch,#swDialog,#acDialog,#gwDialog,#apDialog,#atConfirm');if(overlay){overlay.remove();return true;}if(d.getElementById('siPage')){w.SchoolStudentImport.cancel();return true;}return previous?previous():false;};handler.schoolNavigation=true;w.v11HandleAndroidBack=handler;}
function patchSettingsRoute(){const x=w.SchoolExperience;if(!x||x.__settingsHub293)return;const oldShow=x.show,oldHandles=x.handles;x.show=function(route){if(route==='settingsHub293')return showSettingsCenter();return oldShow.apply(this,arguments);};x.handles=function(route){return route==='settingsHub293'?!!w.currentUser&&C.admin(w.currentUser):oldHandles.call(this,route);};x.__settingsHub293=true;}
function install(){bindDrawerAccordion();back();patchSettingsRoute();const nav=d.querySelector('#drawer nav');if(nav&&!nav.dataset.snStructureObserver){nav.dataset.snStructureObserver='1';let queued=false;new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;normalizeRenderedSidebar(nav);});}).observe(nav,{childList:true,subtree:true});normalizeRenderedSidebar(nav);}}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
