(function (w, d) {
  'use strict';
  // Routes are identifiers from the existing, permission-filtered navigation catalogue.
  // Each pair is a complete, independently authored instruction in Arabic and English.
  const topics = [
    ['start', '', 'الدخول واختيار اللغة|Sign in and choose a language', [
      'اختر العربية أو English من شاشة الدخول.|Choose العربية or English on the sign-in screen.',
      'أدخل اسم المستخدم وكلمة المرور ورمز المدرسة المطلوب، ثم اضغط تسجيل الدخول.|Enter your username, password and school code when requested, then select Sign in.',
      'افتح القائمة ثم دليل المستخدم، وابحث باسم العملية.|Open the menu, select User guide and search for a task.']],
    ['setup','settingsHub293','تجهيز المدرسة لأول مرة|Set up the school',[
      'افتح إعدادات النظام ثم مركز إعدادات النظام والمدرسة.|Open System settings, then School and system settings.',
      'افتح بيانات المدرسة وأدخل الاسم ومعلومات التواصل والشعار، ثم احفظ.|Open the school profile, enter its name and contact details, add its logo and save.',
      'افتح إعدادات السنة والهيكل الدراسي وحدد السنة النشطة والصفوف والشعب.|Open academic year and structure settings. Set the active year and define grades and sections.',
      'عرّف الرسوم والصناديق وحسابات الموظفين قبل تسجيل المعاملات.|Set up fees, cash accounts and staff accounts before recording transactions.']],
    ['student','studentAddV1393T','إضافة طالب أو طالبة|Add a student',[
      'افتح إدارة الطلاب ثم إضافة طالب.|Open Student management and select Add student.',
      'أدخل الاسم وتاريخ الميلاد والجنس والبيانات المطلوبة.|Enter the student’s name, date of birth, gender and other required details.',
      'حدد السنة والصف والشعبة، وأكمل بيانات ولي الأمر المطلوبة.|Select the school year, grade and section, then complete the required guardian details.',
      'احفظ وافتح سجل الطلاب وابحث عن الطالب للتأكد من تسجيله.|Save, open the student register and search for the student to confirm enrollment.']],
    ['fund','financialAccounts306','إضافة صندوق أو حساب بنكي|Add a cash or bank account',[
      'ادخل بحساب مدير النظام العام ثم افتح الإدارة المالية واختر الصناديق والبنوك.|Sign in as the system administrator. Open Finance and select Cash and bank accounts.',
      'اختر إضافة صندوق أو بنك وحدد نوع الحساب.|Select Add cash or bank account and choose the account type.',
      'أدخل اسم الصندوق أو بيانات البنك وحدد الفرع عند الحاجة. راجع الرصيد الافتتاحي المعروض؛ يُسجّل من إجراء الأرصدة الافتتاحية المعتمد.|Enter the cash account name or bank details and select a branch if required. Review the read-only opening balance. Record opening amounts through the opening-balance procedure.',
      'احفظ وتأكد من ظهور الحساب في القائمة، ثم راجع حالة العملية في المزامنة إذا كانت المدرسة مرتبطة بخادم.|Save and verify the account in the list. For a connected school, check its operation in Sync.']],
    ['years','yearsArchiveV1393R','فتح سنة دراسية وإقفالها|Open and close a school year',[
      'افتح السنوات الدراسية والأرشيف واختر السنة المطلوب مراجعتها.|Open School years and archive and select the year to review.',
      'راجع جاهزية الإقفال والدرجات والعمليات المالية والمزامنة، وعالج البنود المعلقة.|Check closure readiness, marks, financial records and sync. Resolve pending items.',
      'احفظ نسخة احتياطية، ثم راجع ملخص الإقفال واعتمد السنة المقصودة.|Save a backup, review the closure summary and confirm the intended year.',
      'أنشئ السنة التالية وحدد تاريخ البداية والنهاية والفصول الدراسية، ثم اخترها عند التسجيل.|Create the next year, set its dates and terms, then select it when enrolling students.']],
    ['enrollment','yearRegistration292','تسجيل طالب للسنة الجديدة|Enroll a returning student',[
      'افتح إدارة الطلاب ثم تسجيل لهذا العام.|Open Student management and select Enroll for this year.',
      'اختر السنة وابحث عن الطالب وراجع صفه وشعبته.|Select the year, find the student and review the grade and section.',
      'اعتمد التسجيل ثم تحقق من سجل الطالب في السنة المحددة.|Confirm enrollment and check the student’s record in the selected year.']],
    ['guardians','guardians','ربط ولي الأمر بالطالب|Link a guardian to a student',[
      'افتح إدارة الطلاب ثم أولياء الأمور وابحث عن ولي الأمر.|Open Student management, then Guardians, and search for the guardian.',
      'افتح السجل أو أضف ولي أمر، وأدخل بيانات التواصل المطلوبة.|Open the record or add a guardian and enter the required contact details.',
      'اربط الطالب واحفظ، ثم راجع الرابط في ملف الطالب.|Link the student, save and check the relationship in the student profile.']],
    ['import','studentImportV6','استيراد الطلاب من إكسل|Import students from Excel',[
      'افتح استيراد الطلاب ونزّل قالب البيانات.|Open Import students and download the template.',
      'أكمل الحقول المطلوبة في القالب واختر ملف إكسل في شاشة الاستيراد.|Fill in the required columns and choose the Excel file on the import screen.',
      'راجع المعاينة وعالج أخطاء الصفوف، ثم اعتمد الاستيراد وتحقق من السجل.|Review the preview, correct row errors, then confirm the import and check the register.']],
    ['users','usersV8','إنشاء مستخدم وتحديد دوره|Create a user account',[
      'افتح الحسابات والأمان ثم المستخدمون وكلمات المرور.|Open Accounts and security, then Users and passwords.',
      'اختر إضافة مستخدم وأدخل اسم الدخول وحدد الدور والارتباط المطلوب.|Select Add user, enter a username and choose the role and required linked record.',
      'راجع الفرع ونطاق الوصول، ثم احفظ وجرب الدخول بالحساب المخصص.|Review the branch and access scope, save and test the assigned account.']],
    ['access','rolesPermissionsV1393R','ضبط صلاحيات الدور|Configure role permissions',[
      'افتح الحسابات والأمان ثم الأدوار والصلاحيات.|Open Accounts and security, then Roles and permissions.',
      'اختر الدور وراجع صلاحيات العرض والإضافة والتعديل لكل إدارة.|Select the role and review its view, create and edit permissions for each department.',
      'احفظ ثم تحقق من ظهور الأقسام المصرح بها عند دخول المستخدم.|Save and check the permitted departments when the user signs in.']],
    ['fees','classFees','تعريف رسوم الصف والخصومات|Set grade fees and discounts',[
      'افتح الإدارة المالية ثم الرسوم والخصومات.|Open Finance, then Fees and discounts.',
      'حدد السنة والصف ونوع الرسم والمبلغ، ثم راجع الخصومات المتاحة.|Select the year, grade, fee type and amount. Review available discounts.',
      'احفظ وافتح تعريف رسوم الصف للتحقق من المبالغ قبل الفوترة.|Save and check the grade’s fee schedule before invoicing.']],
    ['invoice','invoices','إنشاء وطباعة فاتورة طالب|Create and print a student invoice',[
      'افتح الإدارة المالية ثم فواتير الطلاب واختر إنشاء فاتورة.|Open Finance, then Student invoices, and create an invoice.',
      'اختر الطالب والسنة وراجع بنود الدراسة والكتب والنقل والزي المستحقة.|Choose the student and year. Review applicable tuition, textbook, transport and uniform charges.',
      'راجع الخصم والصافي ثم احفظ الفاتورة.|Check the discount and net amount, then save the invoice.',
      'افتح الفاتورة المحفوظة واختر معاينة أو طباعة.|Open the saved invoice and select Preview or Print.']],
    ['voucher','financeV8','تسجيل سند قبض أو صرف|Record a receipt or payment voucher',[
      'افتح سندات القبض والصرف وحدد نوع السند.|Open Receipts and payments and choose the voucher type.',
      'حدد الصندوق أو البنك والطرف، واربط الفاتورة عند التحصيل عليها.|Select the cash or bank account and the other party. Link the invoice when collecting against it.',
      'أدخل المبلغ والتاريخ والبيان، ثم راجع السند واحفظه.|Enter the amount, date and description, review the voucher and save.',
      'افتح السند المحفوظ وراجع أثره في حركة الحساب.|Open the saved voucher and check the movement in the account.']],
    ['ledger','ledgerCenter250','مراجعة دفتر الأستاذ|Review the general ledger',[
      'افتح الدليل والأستاذ العام من الإدارة المالية.|Open Chart of accounts and general ledger in Finance.',
      'اختر الحساب والفترة والفرع المتاح لحسابك.|Choose the account, period and available branch.',
      'راجع المدين والدائن والرصيد وانتقل إلى القيد عند الحاجة.|Review debits, credits and balance. Open the journal entry for details.']],
    ['attendance','attendance','تسجيل حضور الطلاب|Record student attendance',[
      'افتح الحضور ثم حضور الطلاب واختر التاريخ والصف والشعبة.|Open Attendance, then Student attendance. Choose the date, grade and section.',
      'حدد حالة كل طالب وراجع عدد الحاضرين والغائبين.|Set each student’s status and check the present and absent totals.',
      'احفظ السجل ثم راجع اليوم نفسه قبل ترحيل الحضور.|Save and check that date before submitting attendance.']],
    ['staff','staffDirectoryV16','إضافة موظف أو معلم|Add a staff member or teacher',[
      'افتح المعلمون والموظفون ثم سجل الموظفين والمعلمين.|Open Teachers and staff, then the staff register.',
      'أضف السجل وحدد نوع الموظف والفرع وأكمل بياناته الوظيفية.|Add the record, select the staff type and branch and enter employment details.',
      'احفظ وتأكد من السجل، ثم اربطه بحساب الدخول عند الحاجة.|Save and verify the record, then link a login account if needed.']],
    ['academic','academicHub293','تجهيز المواد والجداول والاختبارات|Set up subjects, timetables and exams',[
      'افتح مركز الإدارة الأكاديمية وحدد السنة والفصل الدراسي.|Open Academic administration and select the year and term.',
      'راجع الصفوف والشعب واربط مواد كل صف بالمعلمين.|Review grades and sections and assign subjects and teachers.',
      'افتح الجدول الدراسي أو جدول الاختبارات وحدد الصف والمادة والتاريخ أو الحصة، ثم احفظ.|Open the timetable or exam schedule, select the grade, subject and date or period, then save.']],
    ['grades','workflowApprovalsV121','مراجعة الدرجات واعتمادها|Review and approve marks',[
      'افتح تدقيق واعتماد الدرجات واختر السنة والفصل والصف.|Open Mark review and approval and choose the year, term and grade.',
      'راجع كشف المادة والدرجات الناقصة واطلب التصحيح عند الحاجة.|Review the subject sheet and missing marks. Request corrections when needed.',
      'اعتمد الكشف بعد اكتماله ثم افتح تقرير النتائج للتحقق.|Approve the completed sheet and check the results report.']],
    ['books','bookDistribution','تسليم الكتب للطالب|Issue textbooks to a student',[
      'راجع رصيد الكتب في المخزن ثم افتح توزيع الكتب على الطلاب.|Check textbook stock, then open Textbook distribution.',
      'حدد الطالب والصف والمخزن والكتب والكميات المطلوبة.|Choose the student, grade, store, books and quantities.',
      'راجع الاستحقاق ثم احفظ سند التسليم وتحقق من حركة المخزون.|Review eligibility, save the issue voucher and check the stock movement.']],
    ['uniform','schoolUniform','إعداد الزي وتسليمه|Configure and issue uniforms',[
      'افتح إدارة الزي المدرسي واختر سياسة الزي للصف والسنة.|Open School uniforms and choose the uniform policy for the grade and year.',
      'حدد طريقة التوفير واربط القطع والمقاسات بالأصناف الصحيحة.|Choose the supply method and link garments and sizes to the correct stock items.',
      'عند التسليم من المخزن تحقق من الرصيد المستلم وحدد الطالب والمقاس، ثم احفظ سند التسليم.|For stock issues, check the received quantity, choose the student and size, then save the issue voucher.']],
    ['transport','transportHubV16','تجهيز المواصلات واشتراك الطالب|Set up transport and student subscriptions',[
      'افتح إدارة المواصلات وعرّف الحافلة والسائق وخط السير.|Open Transport and set up the bus, driver and route.',
      'افتح تخصيص المواصلات للطلاب واختر الطالب والخط ونوع الاشتراك.|Open Student transport assignments and select the student, route and subscription type.',
      'راجع تاريخ الاشتراك والرسوم واحفظ، ثم راجع كشف المشتركين.|Check the subscription date and fee, save and review the passenger list.']],
    ['reports','reportsV1393R','البحث عن تقرير وطباعته|Find and print a report',[
      'افتح مركز التقارير والتحليلات واختر التقرير المطلوب.|Open Reports and analytics and choose the report.',
      'حدد السنة والفترة والصف أو الحساب حسب حقول التقرير.|Set the year, period, grade or account using the available filters.',
      'اعرض المعاينة وراجع النتائج ثم اختر الطباعة أو الحفظ المتاح.|Preview the report, review the results and choose the available print or save action.']],
    ['sync','syncTenantV12','المزامنة ومراجعة العملية المرفوضة|Sync and review a rejected operation',[
      'افتح الحسابات والأمان ثم المزامنة وتحقق من المدرسة والخادم المتصل.|Open Accounts and security, then Sync. Check the school and connected server.',
      'ابدأ المزامنة ثم افتح عرض التفاصيل وسجل الإقرارات.|Start sync, then open the details and acknowledgment log.',
      'حدد العملية المرفوضة واقرأ سبب الرفض وراجع السجل المرتبط قبل التصحيح.|Select the rejected operation, read the reason and check the linked record before correcting it.',
      'بعد التصحيح أعد الفحص وتأكد من إقرار الخادم للعملية.|After correction, recheck and verify the server acknowledgment.']],
    ['backup','backupV12','حفظ نسخة احتياطية واستعادتها|Back up and restore the school',[
      'افتح شاشة النسخ الاحتياطي بحساب مخوّل واحفظ نسخة من المدرسة الحالية.|Open Backup with an authorized account and save a copy of the current school.',
      'للاستعادة اختر ملف النسخة وراجع هوية المدرسة ووجهة الاستعادة.|To restore, select the backup file and review the school identity and destination.',
      'أكمل التحقق المطلوب وانتظر اكتمال الاستعادة، ثم راجع السنة والطلاب والأرصدة.|Complete verification and wait for restoration to finish. Check the year, students and balances.']],
    ["promotion", "promotionV12", "ترفيع أو نقل طالب|Promote or transfer a student", ["اختر الترقية والنقل وحدد سنة المصدر والسنة التالية.|Open Promotion and transfers and select the source and destination years.", "حدد الصف والشعبة والطلاب، وراجع النتيجة أو قرار الإدارة حسب سياسة المدرسة.|Choose the grade, section and students. Review results or the administrative decision for the school’s policy.", "حدد الصف والشعبة الوجهة، وراجع القائمة ثم نفذ التسجيل وتحقق من السنة الجديدة.|Choose the destination grade and section, review the list, enroll and check the new year."]],
    ["salary", "salaryHandover413", "تسليم راتب موظف|Pay a staff salary", ["افتح تسليم رواتب الموظفين والمعلمين واختر الشهر والموظف.|Open Staff and teacher salary payments and choose the month and employee.", "راجع الراتب المستحق والخصومات والسلف وحدد حساب الصرف.|Review pay, deductions and advances, then choose the paying account.", "تحقق من صافي المبلغ قبل التأكيد، ثم افتح سند الصرف المحفوظ.|Verify net pay before confirming, then open the saved payment voucher."]],
    ["expenses", "feesHubV15", "تعريف التزام شهري وسداده|Set up and pay a recurring expense", ["افتح مركز الإدارة المالية ثم الالتزامات والمصروفات الدورية.|Open Financial management, then Recurring obligations and expenses.", "أضف التزامًا وحدد نوع المصروف، مثل الإيجار أو الماء أو الكهرباء، والمبلغ والفترة.|Add an obligation. Choose rent, water, electricity or another expense type and enter the amount and period.", "عند حلول الشهر راجع الاستحقاق وحدد حساب الدفع والمبلغ ثم احفظ السداد.|When the month falls due, review the amount, choose the paying account, enter the payment and save."]],
    ["labor", "staffAttendanceV1393T", "إثبات حضور وانصراف الموظفين|Record staff attendance", ["افتح حضور وانصراف الموظفين واختر اليوم والموظف.|Open Staff attendance and choose the date and employee.", "أدخل الحضور أو الانصراف وراجع الوقت قبل الحفظ.|Enter arrival or departure and check the time before saving.", "راجع كشف اليوم للموظف المحدد.|Review that employee’s daily record."]],
    ["installments", "installments250", "مراجعة أقساط الطالب|Review student installments", ["افتح أقساط الطلاب وحدد السنة ثم ابحث عن الطالب.|Open Student installments, select the year and search for the student.", "افتح خطة الأقساط وراجع قيمة كل قسط وتاريخ الاستحقاق.|Open the installment schedule and review each amount and due date.", "قارن المحصل والمتبقي بإيصالات الطالب قبل إصدار الكشف.|Compare collections and outstanding amounts with the student’s receipts before issuing the statement."]],
    ["bookbuy", "bookPurchases", "شراء الكتب واستلامها|Purchase and receive textbooks", ["افتح فواتير شراء الكتب واختر المورد والمخزن.|Open Textbook purchase invoices and choose the supplier and store.", "أضف بنود الكتب والكميات والأسعار وراجع الإجمالي ثم احفظ.|Add books, quantities and prices. Check the total and save.", "سجل الاستلام حسب الكمية الفعلية ثم تحقق من رصيد المخزن.|Record the actual quantities received and check the stock balance."]],
    ["inventory", "inventory", "إثبات حركة صنف مخزني|Record a stock movement", ["افتح المخزون المدرسي والعهد وحدد المخزن والصنف.|Open School inventory and custody, then select the store and item.", "اختر نوع الحركة وأدخل الكمية والمرجع وراجع الرصيد المتاح.|Choose the movement type, enter the quantity and reference, and check available stock.", "احفظ ثم راجع الحركة ورصيد الصنف في المخزن نفسه.|Save and check the movement and item balance in the same store."]],
    ["library", "library", "إعارة كتاب وإثبات إرجاعه|Lend and return a library book", ["افتح المكتبة والإعارة وابحث عن الكتاب المتاح.|Open Library and loans and find an available book.", "اختر المستعير وحدد المواعيد المطلوبة ثم احفظ الإعارة.|Choose the borrower, enter the required dates and save the loan.", "عند الاستلام افتح سجل الإعارة وأثبت الإرجاع ثم تحقق من الإتاحة.|On return, open the loan, record receipt and confirm availability."]],
    ["files", "students", "إرفاق شهادة ميلاد أو صورة للطالب|Attach a birth certificate or student photo", ["ابحث عن الطالب في إدارة الطلاب وافتح ملفه.|Find the student in Student management and open the profile.", "افتح الوثائق أو المرفقات واختر نوع المستند والملف المطلوب.|Open documents or attachments, select the document type and choose the file.", "راجع اسم الطالب ونطاق إتاحة المستند ثم احفظ وأعد فتح المرفق للتحقق.|Review the student and document visibility, save and reopen the attachment to verify it."]],
    ["appointments", "appointmentsV12", "تحديد موعد|Schedule an appointment", ["افتح المواعيد من إدارة التواصل والإشعارات.|Open Appointments in Communications and notifications.", "حدد الطرف والتاريخ والوقت والغرض من الموعد.|Choose the participant, date, time and purpose.", "احفظ وراجع الموعد في قائمة اليوم المحدد.|Save and check the appointment on the selected date."]],
    ["statements", "ledgerCenter250", "مطابقة الرصيد والحركات|Reconcile an account balance", ["اختر الحساب والفترة من الدليل والأستاذ العام.|Choose the account and period in the general ledger.", "قارن الرصيد الافتتاحي وحركات المدين والدائن بالسندات المرجعية.|Compare the opening balance and debit and credit movements with the source vouchers.", "تحقق من الرصيد الختامي ثم افتح مستند أي فرق للمراجعة.|Check the closing balance and open the source document for any discrepancy."]],
    ["approval", "deviceApproval257", "مراجعة طلب اعتماد جهاز|Review a device approval request", ["افتح طلبات اعتماد الأجهزة من الحساب المخوّل.|Open Device approval requests with an authorized account.", "طابق هوية المستخدم والجهاز والمدرسة مع الطلب.|Match the user, device and school to the request.", "اعتمد أو ارفض الطلب بعد المراجعة ثم تحقق من حالته.|Approve or reject the reviewed request and check its status."]],
    ["studentsOnline", "onlineRegistrationReview275", "مراجعة طلب تسجيل إلكتروني|Review an online admission request", ["افتح طلبات التسجيل الإلكتروني واختر الطلب.|Open Online registration requests and select the application.", "راجع بيانات الطالب وولي الأمر والمرفقات والصف المطلوب.|Check the student and guardian details, attachments and requested grade.", "سجّل القرار المتاح لدورك وتحقق من حالة الطلب بعد الحفظ.|Record the decision permitted for your role and verify the saved status."]],
    ["driver", "transportRegistryV16", "مراجعة تخصيص النقل والسائق|Review a student’s route and driver", ["افتح تخصيص المواصلات للطلاب واختر الطالب والسنة.|Open Student transport assignments and choose the student and year.", "راجع الحافلة والخط والسائق ونوع الاتفاق.|Review the bus, route, driver and type of agreement.", "احفظ أي تعديل مصرح به ثم راجع كشف الخط بعد الحفظ.|Save authorized changes and check the route roster."]],
    ["tailor", "schoolUniform", "متابعة أمر خياطة للزي|Track a uniform tailoring order", ["افتح إدارة الزي المدرسي واختر أوامر الخياطة.|Open School uniforms and select tailoring orders.", "حدد الخياط والطلب وراجع القطع والمقاسات والكميات المطلوبة.|Choose the tailor and order, then review garments, sizes and quantities.", "أثبت ما تم استلامه فعليًا ثم راجع المتبقي قبل تسوية المستحقات.|Record the items actually received and review the outstanding quantities before settlement."]],
    ['teacher','@teacher','متابعة الصف وتسجيل الدرجات للمعلم|Review an assigned class and enter marks',[
      'افتح بوابة المعلم واختر الصف والمادة المسندين لك.|Open the teacher portal and select an assigned class and subject.',
      'افتح رصد الدرجات واختر الفترة والطلاب، ثم أدخل الدرجات ضمن الحدود المعروضة.|Open mark entry, choose the period and students, and enter marks within the displayed limits.',
      'راجع الأسماء والدرجات ثم احفظ وافتح الكشف للتأكد.|Check the students and marks, save and reopen the mark sheet.']],
    ['parent','@parent','متابعة الأبناء والرسوم لولي الأمر|Review a child’s attendance and fees',[
      'افتح أبنائي وحدد الطالب المقصود.|Open My children and select the child.',
      'افتح الحضور أو النتائج أو الحساب المالي حسب المتاح.|Open attendance, results or the financial account, as available.',
      'حدد السنة وافتح تفاصيل السجل المطلوب.|Select the year and open the relevant record.']],
    ['learner','@student','عرض جدولي ونتائجي|View my timetable and results',[
      'ادخل إلى بوابة الطالب واختر الجدول أو النتائج.|Sign in to the student portal and choose the timetable or results.',
      'اختر الفترة وافتح المادة أو تفاصيل النتيجة المنشورة.|Select the period and open the subject or published result.']],
    ['classHead','@classHead','إرسال حضور الفصل|Submit class attendance',[
      'افتح حضور الفصل المسند لك واختر يوم الدوام المتاح.|Open attendance for your assigned class and choose the available school day.',
      'حدد حالة كل طالب وراجع الأسماء، ثم احفظ أو أرسل حسب الزر المتاح.|Set each student’s attendance, check the names, then use the available save or submit action.']],
    ['driverPortal','@driver','مراجعة خط السير والطلاب|Review my route and passengers',[
      'افتح بوابة السائق واختر خط السير المسند لك.|Open the driver portal and select your assigned route.',
      'راجع قائمة الطلاب ونقاط التوقف والإشعارات المتاحة.|Review passengers, stops and available notices.']],
    ['tailorPortal','@tailor','متابعة طلبات الزي للخياط|Review my uniform orders',[
      'افتح بوابة الخياط واختر الطلب المسند لك.|Open the tailor portal and choose an assigned order.',
      'راجع القطع والمقاسات وتاريخ التسليم، ثم سجل الحالة المتاحة للطلب.|Check garments, sizes and the due date, then record the available order status.']],
    ['personal','','استخدام حسابي والوصول إلى الأقسام|Find the sections available to my account',[
      'سجّل الدخول بالحساب الذي خصصته لك المدرسة.|Sign in using the account assigned by your school.',
      'افتح القائمة واختر القسم أو الخدمة المتاحة لدورك.|Open the menu and select a section or service available to your role.',
      'إذا احتجت إلى عملية غير ظاهرة فاطلب من مدير النظام مراجعة صلاحية حسابك.|If a required task is missing, ask the system administrator to review your permissions.']]
  ];
  function normalize(value) {
    return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g,'')
      .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().trim();
  }
  const local = pair => pair.split('|')[w.SchoolLanguage742.current === 'en' ? 1 : 0];
  const text = (tag, value) => {const node = d.createElement(tag); node.textContent = value; return node;};
  let dialog, search, list, tally, opener, chapter, contents;
  const guides = () => w.SchoolManagerGuide743;
  const procedures = 'خطوات العمليات|Step-by-step procedures';
  function handbook(){
    if (!guides()?.manager()) return visibleTopics();
    const existing=topics.filter(t=>!t[1].startsWith('@')).map(t=>[...t,'procedures']);
    return [...guides().build(topics),...existing];
  }
  function visibleTopics() {
    if (!w.currentUser) return topics.filter(t=>!t[1]);
    const role = w.SchoolPortalCore?.role?.(w.currentUser);
    if (w.SchoolPortalCore?.isPortal?.(w.currentUser)) return topics.filter(t=>!t[1] || t[1]==='@'+role);
    const nav = w.SchoolNavigation, allowed = new Set((nav?.catalog?.() || []).map(i=>nav.canonical(i.route)));
    return topics.filter(t=>!t[1] || allowed.has(nav?.canonical(t[1])) ||
      (t[1] === 'backupV12' && allowed.has('settingsHub293') && nav?.visible?.(t[1])));
  }
  function render() {
    const tokens = normalize(search.value).split(/\s+/).filter(Boolean);
    const matches = contents.filter(([, , title, steps, category, group])=> {
      if (chapter?.value && chapter.value!==category) return false;
      const hay = normalize([title,...steps,group,category==='procedures'?procedures:guides()?.chapters[category]].filter(Boolean).join(' ')); return tokens.every(t=>hay.includes(t));
    });
    list.replaceChildren(); tally.textContent = local('عدد الإجراءات|Tasks')+' · '+matches.length;
    let previous='';
    for (const [, , title, steps, category, group] of matches) {
      const heading=group || (category==='procedures'?procedures:guides()?.chapters[category]);
      if(heading && heading!==previous){list.append(text('h3', local(heading)));previous=heading;}
      const details=d.createElement('details'), summary=text('summary',local(title)), ol=d.createElement('ol');
      for (const step of steps) ol.append(text('li',local(step)));
      details.open=matches.length===1;
      details.append(summary,ol); list.append(details);
    }
    if (!matches.length) list.append(text('p',local('لا توجد خطوات مطابقة. جرّب اسمًا آخر للعملية.|No matching steps. Try another task name.')));
  }
  function close() { if (dialog?.open) dialog.close(); }
  function open(button) {
    if (dialog?.open) return;
    opener=button; dialog=d.createElement('dialog'); dialog.dataset.schoolGuide742='';
    dialog.setAttribute('aria-labelledby','schoolGuideTitle742'); dialog.dir=d.documentElement.dir;
    contents=handbook(); chapter=null;
    const admin=guides()?.manager();
    const head=d.createElement('header'), title=text('h2',local(admin?'دليل مدير النظام والمدرسة|System and school administrator guide':'دليل المستخدم|User guide'));
    title.id='schoolGuideTitle742'; const cancel=text('button',local('إغلاق|Close')); cancel.type='button';cancel.onclick=close;
    head.append(title,cancel);
    const label=text('label',local('البحث في الخطوات|Search the steps'));label.htmlFor='schoolGuideSearch742';
    search=d.createElement('input'); search.type='search'; search.id=label.htmlFor;
    search.placeholder=local('مثال: طالب، صندوق، فاتورة|For example: student, cash account, invoice');
    search.oninput=render; tally=text('small','');tally.setAttribute('role','status');
    list=d.createElement('section'); dialog.append(head);
    if(admin){
      const filter=text('label',local('فصل الدليل|Guide chapter'));
      chapter=d.createElement('select');chapter.id='schoolGuideChapter743';filter.htmlFor=chapter.id;
      for(const [key,name] of Object.entries({'':'كل الفصول|All chapters',...guides().chapters,procedures})){
        const opt=text('option',local(name));opt.value=key;chapter.append(opt);
      }
      chapter.onchange=render;dialog.append(filter,chapter);
    }
    dialog.append(label,search,tally,list);
    dialog.addEventListener('close',()=>{dialog.remove();dialog=null;contents=null;chapter=null;if(opener?.isConnected)opener.focus();},{once:true});
    d.body.append(dialog);render();dialog.showModal();search.focus();
  }
  d.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-open-guide742]');if(b)open(b);});
  d.addEventListener('school-language742',close);
})(window,document);
