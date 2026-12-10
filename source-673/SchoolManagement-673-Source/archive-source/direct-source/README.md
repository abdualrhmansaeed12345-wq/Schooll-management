# نظام إدارة المدارس — السورس المباشر للإصدار 539

**هذا المستودع أصبح يحتوي على السورس المفكوك نفسه.** المجلد المعتمد للعمل هو:
**src/SchoolManagement**

النسخة الأولية: **13.10.347 (ApplicationVersion 539)**، ومعرف Google Play الأصلي:
**com.alhumairi.schoolmanagement**.

تم التحقق من أرشيف 533 الأصلي بواسطة release533/source533.py، ثم تطبيق النسخ 535 و536 و537 و538 و539 بالتسلسل. يحتفظ الملف direct-source/IMPORT_PROVENANCE_539.json ببصمات جميع الملفات المستوردة. الأرشيف الأصلي وملفات الإصدارات السابقة محفوظة دون حذف. تم تتبع **2677 ملفًا** بما في ذلك 16 ملفًا كانت قواعد التجاهل التاريخية تمنع إضافتها تلقائيًا. وأُدرج ملف **Platforms/Windows/resources.pri** كاستثناء وحيد من الملفات الثنائية، بعد التحقق من SHA-256 الخاص به، لأنه مورد تشغيل لازم لمثبت Windows وليس ملف بناء مؤقتًا. بقيت حزم APK/AAB/EXE المؤقتة وقواعد البيانات والمفاتيح مستبعدة.

## أين أعدّل مباشرة؟
- Android وWindows: src/SchoolManagement/SchoolManagement.Mobile.csproj، App.cs، MainPage.cs
- الواجهات والتقارير والنماذج: src/SchoolManagement/Resources/Raw/
- قواعد المزامنة: src/SchoolManagement/ServerV2/SchoolManagement.SyncApi/
- التثبيت على الكمبيوتر وخيارات VPN/HTTPS: src/SchoolManagement/Tools/SchoolSetup/
- اختبارات كل الميزات: src/SchoolManagement/Tests/

**لا تستخدم ZIP كأساس للتعديل بعد الآن.** افحص ملفات هذا المجلد مباشرة، وافتح فرع إصلاح جديد لكل مشكلة، ثم PR للمراجعة قبل الدمج في main.

## الفحوصات الأساسية
1. python3 -P direct-source/verify_direct.py
2. cd src/SchoolManagement && node Tools/LocalValidation512/generate.cjs --check
3. SCHOOL_SOURCE=$PWD/src/SchoolManagement node --test release539/year539.test.cjs (من جذر المستودع)
4. SCHOOL_SOURCE=$PWD/src/SchoolManagement node release538/exams538.test.cjs (من جذر المستودع)
5. داخل src/SchoolManagement شغّل python3 Tools/Release535/run_checks.py --output PATH_TO_REPORT
6. استخدم GitHub Actions لاختبارات Android وWindows وخادم Linux على بيئات معزولة؛ لا تعتمد على نجاح التجميع وحده عند نشر تحديث مدرسة.

## GitHub Actions المباشرة
- direct-source-validation.yml: فحص سلامة السورس وتطابق قواعد المزامنة، الاختبارات السابقة، خادم Linux، وحالات HTTP وPostgreSQL
- direct-source-android.yml: بناء APK وAAB للتجربة، **غير موقّعين**
- direct-source-windows.yml: بناء SchoolSetup.exe واختبار بصمة ومحتوى المثبت

لا تحتاج هذه الأعمال إلى فك ملف ZIP عند كل تشغيل. النتائج تحفظ في Artifacts داخل صفحة Workflow Run.

**الخصوصية والتوقيع:** لا تضع أي مفتاح Android أو كلمة مرور أو رمز VPS أو بيانات مدرسة حقيقية في المستودع. المفتاح الأصلي لا يُنشأ ولا يُستبدل. لرفع AAB كتحديث Google Play يلزم توقيع حزمة النشر بمفتاح رفع التطبيق الأصلي بواسطة سير عمل آمن وموافق عليه بشكل مستقل. لا تنشر المرشحات غير الموقعة على المتجر.

## طريقة متابعة المشاكل بواسطة الذكاء الاصطناعي
أرسل وصف المشكلة ورسالة الرفض واسم الصفحة ومعرف العملية إن وجد دون كلمات مرور أو بيانات طلاب حساسة. يتم تحديد مصدرها الحالي، بناء اختبار يعيد المشكلة، تعديل أقل عدد من الملفات، فحص الانحدار والمزامنة، ورفع PR مستقل. تحفظ سجلات الاختبارات في PR، ولا يُدمج أو يُنشر التحديث قبل مراجعته واختباره.

انظر أيضًا تعليمات AGENTS.md في جذر المستودع وداخل مجلد المصدر.
