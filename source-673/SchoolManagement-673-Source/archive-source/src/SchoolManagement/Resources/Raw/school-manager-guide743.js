// Read-only handbook built from the same departments and settings definitions as the app.
(function(w) {
  'use strict';
  const en = text => w.SchoolLanguage742.english(text);
  const pair = text => text+'|'+en(text);
  const manager = () => !!w.currentUser && w.currentUser.active!==false &&
    ['admin','manager'].includes(w.SchoolWorkspaceCore?.role(w.currentUser));
  const chapters = {
    setup:'تجهيز المدرسة|School setup', departments:'الإدارات والعمليات|Departments and operations',
    additions:'الإضافات السريعة|Quick add', settings:'دليل الإعدادات|Settings directory'
  };
  // These steps supplement the detailed procedures in school-guide742.js.
  const operations = {
    transferDocuments:'اختر الطالب والسنة، ثم راجع بيانات المدرسة والجهة المنقول إليها قبل معاينة خطاب النقل.|Choose the student and year. Check the school and destination before previewing the transfer letter.',
    accountsSecurityHubV16:'راجع عدد الحسابات النشطة، ثم افتح المستخدمين أو الصلاحيات أو ارتباط الأجهزة للعملية المطلوبة.|Review active account totals, then choose users, permissions or device links for the task.',
    securitySettings:'افتح أمان الجهاز الحالي، وراجع خيارات الدخول والقفل قبل تغيير إعداد الجهاز.|Open security for this device and review sign-in and locking options before changing the device settings.',
    deviceReleaseV15:'ابحث عن الحساب وحدد الجهاز المرتبط به. تحقق من هوية المستخدم والجهاز قبل تأكيد فك الارتباط.|Find the account and its linked device. Verify both the person and the device before confirming unlinking.',
    changeOwnPasswordV12:'أدخل كلمة مرورك الحالية ثم الجديدة وتأكيدها، واحفظ من حسابك.|Enter your current password, the new password and its confirmation, then save from your own account.',
    staffHubV16:'اختر سجل الموظفين أو التحضير أو الإجازات، ثم حدد الموظف قبل إدخال أي حركة.|Choose the directory, attendance or leave, then select the employee for the transaction.',
    staffImportV12:'نزّل قالب الموظفين، واملأ الأعمدة المطلوبة. عاين الصفوف وعالج أخطاء التكرار قبل الاستيراد.|Download the staff template and fill the required columns. Preview the rows and resolve duplicates before import.',
    myAttendanceV121:'حدد حركة الدخول أو الخروج المتاحة لحسابك وأكمل تحقق الجهاز، ثم راجع توقيت الحركة.|Choose the available check-in or check-out action, complete device verification and review the recorded time.',
    leaves:'حدد الموظف ونوع الإجازة وفترتها، ثم راجع حالة الطلب بعد تسجيله.|Select the employee, leave type and dates, then review the recorded request status.',
    evaluations:'حدد الموظف وفترة التقييم، وأدخل نتائج البنود المعروضة ثم راجع التقييم المحفوظ.|Select an employee and evaluation period, enter the displayed criteria and review the saved assessment.',
    termControl:'اختر السنة والفصل المقصود. راجع حالة الرصد والاعتمادات قبل تأكيد الإغلاق أو إعادة الفتح.|Select the year and term. Review grade entry and approvals before confirming closure or reopening.',
    attendanceHubV15:'اختر سجل حضور الطلاب أو الموظفين بحسب المجموعة المقصودة، ثم حدد التاريخ.|Choose student or staff attendance for the intended group, then select the date.',
    morningAssembly:'حدد تاريخ الطابور وراجع الفصول المشاركة ثم أدخل بنود المتابعة اليومية المعروضة.|Select the assembly date and participating classes, then enter the displayed daily observations.',
    schoolRadio:'حدد موعد الإذاعة والفصل أو المشاركين، ثم راجع البرنامج المسجل لذلك اليوم.|Choose the broadcast date and class or participants, then check the programme recorded for that day.',
    attendanceSubmissionsV12:'اختر الصف والتاريخ، راجع الغياب والسجلات الناقصة، ثم استخدم الاعتماد المتاح بعد اكتمال المراجعة.|Choose the class and date. Check absences and missing records before submitting the reviewed register.',
    earlyLeave:'حدد الطالب وتاريخ الخروج، وسجّل الوقت والسبب ثم تحقق من ظهور الإذن في السجل.|Select the student and departure date, record the time and reason, and check the permit in the register.',
    holidaysV12:'اختر السنة وسجل اسم الإجازة وفترتها. راجع التواريخ قبل استعمالها في الحضور.|Choose the year, enter the holiday name and dates, and check the range before using it for attendance.',
    notificationsV12:'حدد المستلمين واكتب الرسالة، ثم راجع الجمهور قبل الإرسال وتابع حالة الإشعار.|Select recipients and compose the message. Check the audience before sending and review the notification status.',
    announcements:'حدد عنوان التعميم ونصه والفئة المستهدفة، وراجع المحتوى قبل نشره.|Enter the circular title, text and audience, then review before publication.',
    complaintsV12:'افتح الشكوى، واقرأ التفاصيل ثم سجل الرد أو حالة المعالجة المتاحة.|Open the complaint, read the details and record a response or the available resolution status.',
    suggestionsV263:'افتح المقترح واقرأ ملاحظات صاحبه، ثم سجل المتابعة أو الرد المتاح.|Open the suggestion, read the submission and record the available follow-up or reply.',
    dataRequestsV12:'افتح طلب التعديل وقارن البيانات الحالية بالمطلوبة ثم سجل قرار المراجعة.|Open the change request, compare the current and requested values, then record the decision.',
    leaveRequestsV12:'راجع صاحب الطلب والتاريخ والعذر والمرفق، ثم سجل القرار وتحقق من الحالة.|Check the applicant, date, excuse and attachment, then record the decision and verify the status.',
    registrationSettings275:'حدد نافذة استقبال الطلبات ورسوم التسجيل، وراجع التاريخ والمبلغ قبل إتاحة التسجيل.|Set the application window and registration fee. Check the dates and amount before opening registration.',
    onlinePaymentReview275:'افتح الدفعة المرسلة وقارن المرجع والمبلغ بمستند السداد قبل اعتمادها.|Open the submitted payment and compare its reference and amount with the proof of payment before approval.',
    booksInventoryHubV16:'اختر الكتب أو المخزون أو الزي، وحدد المخزن ثم راجع الرصيد قبل الاستلام أو التسليم.|Choose textbooks, inventory or uniforms. Select the store and review stock before receipt or issue.',
    textbooksV12:'حدد السنة والصف والمخزن، ثم اربط الكتاب بالتعريف الصحيح وراجع رصيده.|Select the year, grade and store, link the textbook to the correct item and check its stock balance.',
    bookSuppliers:'ابحث عن المورد قبل إضافته. سجل الاسم وبيانات التواصل، ثم راجع كشفه عند تسجيل المشتريات.|Search before adding the supplier, enter the name and contact details, then review its statement when recording purchases.',
    accountingV12:'حدد الفترة والحسابات المدينة والدائنة. طابق الطرفين وراجع المستند المرجعي قبل الترحيل.|Select the period, debit and credit accounts. Balance both sides and check the source document before posting.',
    schoolAssetsV56:'أدخل تعريف الأصل وقيمته وتاريخه، ثم راجع موقعه أو عهدته في سجل الأصول.|Enter the asset details, value and date, then review its location or custodian in the asset register.',
    buses:'راجع الحافلات الحالية ثم أدخل تعريف الحافلة وسعتها واربط السائق بحسب الحقول المتاحة.|Review existing buses, enter the vehicle identifier and capacity, and assign the driver using the available fields.',
    routes:'أدخل اسم خط السير ونقاط التوقف، ثم راجع ربط الحافلة والطلاب قبل اعتماد التخصيص.|Enter the route name and stops, then review the vehicle and student assignments.',
    settingsHub293:'اختر الإدارة ثم بطاقة الإعداد. استخدم فهرس الإعدادات في هذا الدليل للوصول إلى خطوات كل بطاقة.|Choose the department and settings card. Use the settings directory in this guide for the steps for each card.'
  };
  // One task-specific checkpoint for each settings card, including cards whose
  // actions are intentionally routed into their department by the settings centre.
  const checks = {
    corrections:'طابق معرّف السجل والمستند الأصلي قبل تصحيح الطالب أو عكس حركة مالية.|Match the record ID and source document before correcting a student or reversing a financial transaction.',
    profile:'راجع اسم المدرسة والشعار وأرقام التواصل كما ستظهر على المطبوعات.|Check the school name, logo and contact details as they will appear in print.',
    branches:'عرّف الفرع ثم راجع المستخدمين والحسابات والمخازن المسندة إليه.|Define the branch and review its assigned users, accounts and stores.',
    years:'اضبط تاريخي بداية السنة ونهايتها ومواعيد الفصلين وتأكد من السنة النشطة.|Set year and term dates and verify the active year.',
    structure:'أنشئ المرحلة ثم الصف ثم الشعبة، وراجع السعة والانتقال إلى الصف التالي.|Create the stage, grade and section in order. Check capacity and progression.',
    curriculum:'عرّف المادة واربطها بالفصل ثم بالمعلم وعدد الحصص الأسبوعية.|Define the subject and assign its class, teacher and weekly lesson count.',
    success:'راجع درجة النجاح ومكونات التقييم وسياسة الترفيع قبل رصد الدرجات.|Check pass marks, assessment components and promotion policy before grade entry.',
    registration:'اضبط فترة القبول والرسوم والوثائق المطلوبة قبل استقبال الطلبات.|Set admission dates, fees and required documents before receiving applications.',
    fees:'حدد السنة والصف وبند الرسم ومبلغه، ثم راجع الأقساط والخصومات قبل إصدار الفواتير.|Set the year, grade, fee item and amount, then check instalments and discounts before invoicing.',
    accounting:'طابق الحسابات الافتراضية مع دليل الحسابات وراجع قواعد الترحيل والمخزون.|Match default accounts to the chart of accounts and check posting and inventory policies.',
    banks:'راجع الصناديق والبنوك والعملات وأسعار الصرف المعتمدة قبل إدخال السند.|Check cash accounts, banks, currencies and exchange rates before recording a voucher.',
    students:'اختر سياسة ترقيم الطلاب ومتطلبات الملف قبل إنشاء رقم الطالب التالي.|Set student numbering and required file documents before creating the next student number.',
    guardians:'راجع سجل ولي الأمر وعلاقته بالطلاب ثم صلاحية الاطلاع على ملفاتهم.|Check guardian records, student links and access to those files.',
    staff:'راجع مؤهلات الموظف وتكليفاته وسنته قبل إسناد المواد أو الصفوف.|Check qualifications, assignments and year before assigning subjects or classes.',
    floors:'حدد المشرف والدور أو النطاق المكلف به ثم راجع توزيع المشرفين.|Select the supervisor and assigned floor or scope, then check supervisor assignments.',
    attendance:'حدد قواعد التحضير وأيام الدوام والإجازات قبل فتح سجل حضور جديد.|Set attendance policies, school days and holidays before opening a new register.',
    timetable:'اضبط بداية ونهاية الحصص ثم راجع تعارض المعلم أو الفصل في الجدول.|Set lesson start and end times, then check teacher and class scheduling conflicts.',
    exams:'راجع مكونات الدرجات والمادة والفترة، ثم جدول الاختبار ومسار اعتماد الرصد.|Check grade components, subject and period, then the exam schedule and approval workflow.',
    certificates:'اختر قالب الشهادة وراجع نموذج المعاينة للسجل الأكاديمي قبل الطباعة.|Select a certificate template and preview the academic record before printing.',
    transport:'راجع الخطوط والحافلات والسائقين ونوع اتفاق النقل قبل تخصيص الطالب.|Check routes, vehicles, drivers and transport agreement before assigning a student.',
    books:'طابق تعريف الكتاب والصنف والمخزن ووحدة القياس قبل توزيع الكميات.|Match the textbook, stock item, store and unit before distributing quantities.',
    uniform:'راجع القطعة والمقاس وطريقة التوريد وسياسة الصف ثم الرصيد المتاح للتسليم.|Check garment, size, supply method, grade policy and available stock before issue.',
    notifications:'حدد الفئة المستهدفة والقناة وراجع نص الرسالة قبل الإرسال.|Check the audience, channel and message text before sending.',
    portal:'راجع بيانات التواصل وما تسمح البوابة للطالب وولي الأمر بعرضه.|Review contact details and the information students and guardians can see.',
    users:'أنشئ الحساب باسم مستقل واربطه بصاحبه وراجع دوره وحالته.|Create a distinct account, link it to its owner and check its role and status.',
    roles:'راجع لكل دور صلاحيات العرض والإضافة والتعديل والاعتماد ونطاق الفرع.|Review each role’s view, create, edit and approval rights and branch scope.',
    attachments:'حدد أنواع الملفات وحدودها ومن يمكنه الاطلاع عليها قبل رفع مستند طالب.|Set file types, size limits and viewers before uploading a student document.',
    printing:'اختر القالب وأدخل الترويسة والتذييل، ثم عاين صفحة قبل الطباعة.|Select a template, enter the header and footer, then preview a page before printing.',
    numbering:'راجع بادئة المستند والرقم التالي والتسلسل المعروض قبل إصدار سجل جديد.|Check the prefix, next number and sequence before issuing a new record.',
    sync:'حدد وجهة الربط ورمز المدرسة، ثم افحص الاتصال والإقرارات من مركز المزامنة.|Choose the endpoint and school code, then check connectivity and acknowledgments in Sync.',
    backup:'احفظ نسخة رجوع وحدد ملف النسخة المقصود وراجع اسم المدرسة والسنة قبل تأكيد الاستعادة.|Save a rollback copy, select the intended backup and verify the school and year before confirming restore.',
    security:'راجع إعدادات القفل والتحقق من الجهاز وطلبات الاعتماد المرتبطة بالحسابات.|Check lock settings, device verification and account approval requests.',
    audit:'حدد الفترة والمستخدم أو العملية ثم افتح تفاصيل السجل للمراجعة.|Filter by period, user or operation and open the audit entry for review.',
    api:'راجع عنوان الخدمة ورمز المدرسة وحالة التفعيل قبل اختبار الاتصال.|Review the service URL, school code and activation status before testing connectivity.',
    usage:'اختر أسلوب إدارة السنة والإقفال ثم راجع السياسات المالية والدراسية المناسبة.|Choose the year and closing workflow and review the related financial and academic policies.',
    general:'راجع تخطيط الشاشة والمظهر وسياسات التشغيل قبل حفظ خيارات المدرسة.|Check screen layout, appearance and operating policies before saving school preferences.'
  };
  function build(base) {
    if (!manager()) return [];
    const nav=w.SchoolNavigation;
    if (!nav) return [];
    const departments=nav.catalogAll(), catalog=nav.settingsDisplayCatalog415();
    const rows=[], exact=(route)=>base.filter(t=>t[1]&&nav.canonical(t[1])===nav.canonical(route));
    rows.push(['first-run','','تجهيز النظام من البداية|Set up the system from scratch',[
      'افتح إعدادات النظام وحدد بيانات المدرسة والفروع والسنة والفصل النشط.|Open System settings and define the school, branches, active year and term.',
      'أنشئ المراحل والصفوف والشعب ثم المواد وتكليفات المعلمين.|Create stages, grades and sections, then subjects and teacher assignments.',
      'أنشئ حسابات الموظفين واربط الأدوار والفروع، ثم جرّب الدخول بحساب موظف.|Create staff accounts, assign roles and branches, then test sign-in with a staff account.',
      'جهّز الصناديق والحسابات والرسوم. سجّل الطالب واربط ولي الأمر ثم راجع أول فاتورة وسند.|Set up cash accounts, ledger accounts and fees. Register a student, link the guardian, then check the first invoice and voucher.',
      'احفظ نسخة احتياطية، واختبر اتصال جهاز عميل، ثم راجع تأكيد الخادم في مركز المزامنة.|Save a backup, test a client connection and check the server acknowledgment in Sync.'
    ],'setup']);
    for(const {route,label,group} of departments){
      const steps=exact(route), entry='من القائمة افتح «'+group+'» ثم «'+label+'».|From the menu, open '+en(group)+' and select '+en(label)+'.';
      rows.push(['route-'+route+'-'+group,route,pair(label),[entry,...(operations[route]?[operations[route]]:steps.length?steps[0][3].slice(1):[])], 'departments',pair(group)]);
    }
    for(const card of nav.settingsCatalog){
      const steps=[];
      for(const [kind,key,caption] of card.actions){
        const displayed=catalog.find(c=>c.actions.some(a=>a[0]===kind&&a[1]===key));
        const dept=kind==='route'&&departments.find(item=>nav.canonical(item.route)===nav.canonical(key));
        if(displayed){
          const group=nav.settingsGroups.find(g=>g[0]===nav.settingsDisplayGroup(displayed))?.[1];
          const path=['إعدادات النظام',group,displayed.title,caption].filter(Boolean);
          steps.push(path.join(' ← ')+'|'+path.map(en).join(' → '));
        }else if(dept){
          steps.push(dept.group+' ← '+dept.label+'|'+en(dept.group)+' → '+en(dept.label));
        }
      }
      if(checks[card.id]) steps.push(checks[card.id]);
      rows.push(['setting-'+card.id,'settingsHub293',pair(card.title),[...new Set(steps)],'settings']);
    }
    rows.push(['manage-shortcuts','','إضافة اختصار وترتيب الإضافات السريعة|Add and arrange quick shortcuts',[
      'افتح إضافة سريعة ثم زر إدارة الإضافات السريعة.|Open Quick add and select Manage shortcuts.',
      'أضف اختصارًا واختر تبويبًا أو سندًا. حدد الوجهة والاسم الظاهر ثم احفظ.|Add a shortcut and choose a tab or voucher. Select the destination, enter its label and save.',
      'استخدم أزرار الترتيب ثم افتح القائمة السريعة للتأكد من موضع الاختصار.|Use the ordering controls and reopen Quick add to check the shortcut position.'
    ],'additions']);
    for(const item of w.SchoolQuickAdd?.items?.()||[]){
      const route=item.kind==='voucher'?'financeV8':item.route, topic=exact(route)[0];
      const title=pair(item.label);
      const start='من الشريط العلوي افتح «إضافة سريعة» ثم «'+item.label+'».|From the toolbar, open Quick add and choose '+en(item.label)+'.';
      rows.push(['quick-'+item.id,route,title,[start,...(topic?topic[3].slice(1):operations[route]?[operations[route]]:[])],'additions']);
    }
    return rows;
  }
  w.SchoolManagerGuide743={manager,chapters,build};
})(window);
