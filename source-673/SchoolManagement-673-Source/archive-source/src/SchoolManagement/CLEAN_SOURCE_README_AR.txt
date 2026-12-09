السورس الكامل المنظّم — نظام إدارة المدارس المتكامل
الإصدار: 512 / 13.10.320
التزام المصدر الحالي: e09e6138803baf81143803f9ab6783d54b7be7c8

محتويات هذه النسخة
=================
تحتوي النسخة مصدر العميل المشترك لـ Windows وAndroid، وخادم المزامنة، وموارد
الواجهة الأصلية وقوالب Excel والخطوط، ومشروعات البناء وأدوات النشر والاختبارات.
ملفات الإصدار الحالي محفوظة كما هي. أُعيدت الملفات المصدرية والاختبارات وأدوات
البناء الناقصة من نسخة 503 الأصلية دون استبدال أي ملف حالي أو إعادة كود قديم
إلى مدخلات تجميع العميل أو الخادم. توجد الملفات المضافة تحت Tests وTools
ومجلدات الدعم وأوامر البناء؛ جميع إضافات C# مستبعدة أصلًا من تجميع العميل.

لم تُضمّن قواعد بيانات المدارس أو سجلاتها أو إعدادات اتصال مدرسة بعينها أو
مفاتيح التوقيع وكلمات مرورها، ولا مجلدات bin وobj والذاكرة المؤقتة والـ SDK
والمكتبات المثبتة مسبقًا أو المثبّتات السابقة. تُستعاد تبعيات البناء بواسطة
أدواتها الرسمية. بيانات fixtures الموجودة تحت Tests مصطنعة للاختبارات.
قوالب Excel المرفقة هي الموارد الأصلية الفارغة والمرجعية، وليست سجلات مدرسة.

عدد الملفات المستعادة من المصدر الأصلي: 984.
يوثّق SOURCE_CONTENTS512.json حجم وبصمة وأصل كل ملف تسليم، دون أن يحتوي
بيانات تشغيل. للتحقق من النسخة بعد فك الضغط وقبل البناء:

  python Verify-Clean-Source512.py

وعلى Windows يمكن استخدام py -3 بدل python. بعد بناء محلي، يسمح الأمر
التالي بملفات البناء المؤقتة فقط، مع استمرار فحص كل ملفات السورس الأصلية:

  python Verify-Clean-Source512.py --allow-build-output

هذا فحص سلامة محتويات الملف المضغوط، وليس بديلًا عن اختبارات البرنامج.

مصدر كامل محلي وشجرة CI
======================
هذه الحزمة مصدر كامل خاص بالمالك. ملفات ci وREADME.md الأصلية توثّق أيضًا
شجرة GitHub الخاصة بالبناء السحابي التي تستبعد الموارد المحلية قبل رفعها،
ثم تُكملها بعد التجميع. الحزمة الحالية تتضمن هذه الموارد بالفعل ولا تتضمن
مجلد Git. لذلك لا تُشغّل ci/verify-windows512-inputs.py أو سير عمل البناء
السحابي مباشرة على هذه الحزمة؛ ذلك المدقّق يتطلب شجرة Git المراجعة ويطبّق
سياسة عدم رفع الموارد المحلية. استخدم مدقق الحزمة أعلاه وأوامر البناء هنا.

لا تُرفع هذه الحزمة الكاملة تلقائيًا إلى مستودع عام أو خدمة CI. تُحفظ مفاتيح
التوقيع وإعدادات المدرسة خارج المصدر، وتُختار المدرسة من النظام أثناء الإعداد.

متطلبات البناء
==============
استخدم .NET SDK 10.0.400 كما يحدد global.json، ثم تأكد:

  dotnet --version

لبناء Windows استخدم جهاز Windows x64 مع متطلبات MAUI/Windows App SDK
وWindows SDK 10.0.19041 أو أحدث. لبناء Android استخدم Java 21 وAndroid
SDK Platform 36 وBuild Tools 36.0.0، واضبط ANDROID_HOME وJAVA_HOME إلى
مجلدي الأدوات المثبتتين. هذه المتغيرات مسارات أدوات فقط، وليست كلمات مرور.
يتطلب استرجاع حزم NuGet وحزم workload اتصالًا بالإنترنت. Python 3 وNode.js
مطلوبان لفحوص المصدر والاختبارات، وPostgreSQL لسيناريوهات HTTP المعزولة.

حزمة قواعد التحقق المحلية
==========================
يتضمن السورس Resources/Raw/local-business-rules512.js كاملًا ومطابقًا
لأجزائه في ci/source-parts/local-business-rules512. تجمع هذه الحزمة الأنوية
التي يستعملها الخادم بالترتيب نفسه، وتتيح التحقق من العملية قبل الحفظ المحلي.
لا تعتمد الحزمة المرفقة على تنزيل إضافي عند تشغيل التطبيق.

قبل البناء تحقق من تطابق الحزمة ومصادرها دون تغيير أي ملف:

  node Tools/LocalValidation512/generate.cjs --check

إذا أجريت تعديلًا مقصودًا على قواعد المصدر أثناء تطوير نسخة لاحقة، يعيد
الأمر التالي توليد الحزمة وبيان مصادرها؛ ثم أعد الفحوص وبناء النسخة الجديدة:

  node Tools/LocalValidation512/generate.cjs

بناء برنامج Windows
====================
نفّذ من المجلد الذي يحتوي SchoolManagement.Mobile.csproj في PowerShell:

  dotnet workload install maui-windows --skip-manifest-update --disable-parallel
  dotnet publish SchoolManagement.Mobile.csproj -c Release -p:SchoolDesktop=true -p:SchoolGenericBuild=true -p:RuntimeIdentifierOverride=win-x64 --self-contained true -p:UseSharedCompilation=false -p:BuildInParallel=false -m:1 -nr:false -o artifacts/Local512/Windows

ينتج البرنامج وملفات تشغيله داخل artifacts/Local512/Windows. حافظ على
المجلد كاملًا عند التشغيل. لا يحتوي هذا الأمر على تثبيت خدمة أو نقل بيانات
مدرسة. إنشاء المثبّت الكامل مع المتطلبات يحتاج أدوات Tools/SchoolSetup
ومدخلات المثبّت الأصلي؛ أما تحديث المدرسة فيُستخدم له ملف التسليم المعتمد.

مورد Platforms/Windows/resources.pri مستعاد حرفيًا من نسخة 503 الأصلية،
ويُنسخ إلى مجلد Windows عند Publish وفق هدف CopyDesktopPriResource.
هو مورد ثابت مطلوب للواجهة، وليس ملف إعدادات مدرسة ولا بديلًا للكود المترجم.
SHA-256:
0278cf7630696fefd727d1b90df8f000a0634466bfc522719d5c917de0b37a10

بناء Android
============
من Bash بعد تثبيت المتطلبات وضبط المسارين:

  dotnet workload install maui-android --skip-manifest-update --disable-parallel
  "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" 'platforms;android-36' 'build-tools;36.0.0'
  dotnet publish SchoolManagement.Mobile.csproj -c Release -f net10.0-android36.0 -p:UseCurrentRuntimeIdentifier=false -p:UseDefaultPublishRuntimeIdentifier=false -p:AndroidSdkDirectory="$ANDROID_HOME" -p:JavaSdkDirectory="$JAVA_HOME" -p:AndroidPackageFormats=apk -p:SchoolGenericBuild=true -p:UseSharedCompilation=false -p:BuildInParallel=false -m:1 -nr:false -o artifacts/Local512/Android-apk
  dotnet publish SchoolManagement.Mobile.csproj -c Release -f net10.0-android36.0 -p:UseCurrentRuntimeIdentifier=false -p:UseDefaultPublishRuntimeIdentifier=false -p:AndroidSdkDirectory="$ANDROID_HOME" -p:JavaSdkDirectory="$JAVA_HOME" -p:AndroidPackageFormats=aab -p:SchoolGenericBuild=true -p:UseSharedCompilation=false -p:BuildInParallel=false -m:1 -nr:false -o artifacts/Local512/Android-aab

في PowerShell استبدل "$ANDROID_HOME" بـ "$env:ANDROID_HOME" و"$JAVA_HOME"
بـ "$env:JAVA_HOME"؛ يُستدعى sdkmanager.bat باستخدام & ومساره المحلي.
الأوامر تجمع التطبيق بالموارد الكاملة. لا تجعل أي حزمة غير موقعة أو موقعة
بمفتاح تجريبي تحديثًا للتطبيق المثبت. تحديث الإنتاج يحتاج مفتاح التوقيع
الأصلي المحفوظ خارج هذا السورس، ثم التحقق من الإصدار والشهادة والمحتوى.
معرّف التطبيق: com.alhumairi.schoolmanagement.
شهادة التوقيع الأصلية SHA-256:
99e0116fbd587dff38008c65fa9a52c388319980169e3e107fecb2b8f47264dc

بناء خادم المزامنة لـ Windows وUbuntu
====================================
الخادمان يستخدمان المشروع والقواعد المشتركة نفسيهما. من جذر السورس:

  dotnet publish ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj -c Release -r win-x64 --self-contained true -p:UseAppHost=true -p:PublishSingleFile=false -p:PublishTrimmed=false -p:UseSharedCompilation=false -m:1 -nr:false -o artifacts/Local512/Sync-win-x64
  dotnet publish ServerV2/SchoolManagement.SyncApi/SchoolManagement.SyncApi.csproj -c Release -r linux-x64 --self-contained true -p:UseAppHost=true -p:PublishSingleFile=false -p:PublishTrimmed=false -p:UseSharedCompilation=false -m:1 -nr:false -o artifacts/Local512/Sync-linux-x64

هذه أوامر تجميع فقط. التطبيق المنشور يعتمد على PostgreSQL وإعدادات مدرسة
خارج مجلد البرنامج. راجع Deployment/Hosted512/README_AR.md لحزمة الخدمة
والتحديث، وTools/Release512/README_AR.md لتجهيز الحزم وإثبات تطابقها مع
نتائج الاختبارات. لا يستبدل تشغيل dotnet publish إجراءات النقل والتحقق
والنسخ الاحتياطي التي تتطلبها ترقية مدرسة قائمة.

الاختبارات الحالية والاختبارات التاريخية
=======================================
تحدد ci/acceptance512.json مجموعات القبول الحالية. ومن جذر السورس يمكن
تشغيل الاختبارات الموجهة دون تثبيت أو تشغيل خدمات مدرسة:

  node --test Tests/RegistrationDiscount511/discount.test.cjs
  node --test Tests/RegistrationSync510/*.test.cjs
  node --test Tests/FeeSettlement511/settlement.test.cjs
  node --test Tests/ProfileEdits512/profile-edits.test.cjs
  node --test Tests/TransportRepair512/transport512.test.cjs
  node --test Tests/ServerRestore512/restore.test.cjs Tests/ServerRestore512/session.test.cjs
  node --test Tests/LocalValidation512/*.test.cjs

توثق الاختبارات الحالية حفظ العملية محليًا قبل المزامنة، ورفض المخالفة قبل
كتابتها، واستعادة نسخة الخادم دون تحويل العمليات المرفوضة إلى مقبولة،
واحتفاظ النسخة السابقة بمعرفات العمليات وحمولاتها الأصلية. تُجرى اختبارات
المواصلات والطلاب والموظفين على النماذج الفعلية وحالات مصطنعة.

تشغيل جميع اختبارات Tests عشوائيًا غير مطلوب: بعضها تاريخي ويحتاج بيئة
معزولة أو حزمة قديمة أو مخزن اختبار مخصوص. اختبارات المتصفح تحتاج Chromium
فعليًا، واختبارات HTTP تحتاج خادمًا منشورًا وPostgreSQL منفصلين وبيانات مصطنعة.
حفظ مصدر اختبار قديم هنا لا يعني أنه شُغّل أو أنه جزء من قبول الإصدار 512.
خصوصًا اقرأ Tests/SchoolSetup/RuntimeHelpers493/README.md قبل التعامل مع
مساعدات التشغيل التاريخية؛ لا تُجرّبها على جهاز مدرسة قائم.

الاعتمادات التاريخية التالية متروكة عمدًا خارج الحزمة:
- Tests/LocalLogin435/Native/LocalLogin435.Native.csproj يشير إلى ملف
  school-connection.public.json خارجي خاص بالمدرسة. لا يُضمّن ملف مدرسة
  فعلية لإرضاء اختبار تاريخي. وفّر ملف اختبار مصطنع في بيئة اختبار مستقلة
  إذا احتجت تشغيل هذه المجموعة.
- Tests/NetworkAccess468/NetworkAccess468.csproj يشير إلى
  artifacts/NetworkAccess468/TestAuthority468.cs، وهو مدخل اختبار مولّد.
  ينشئه مساعد الاختبار المختص داخل بيئته؛ ليس من مصدر العميل أو الخادم.
- بعض السيناريوهات التاريخية تقرأ مثبّتات أو حزمًا سابقة داخل artifacts؛
  هذه المنتجات والنسخ السابقة مستبعدة من السورس المنظّم.

الأوامر START-HERE.cmd وRun-Tests.cmd وCheck-Source.cmd ومساعدات
Tools/SourceDelivery435 محفوظة للتوافق ومراجعة المصدر. بعضها يعرض إصدارًا
قديمًا أو يتطلب بيانًا تاريخيًا أُزيل مع تقارير البناء السابقة. استخدم دليل
512 هذا بدل اعتبار رقم هذه الأوامر أو نجاحها دليل قبول للإصدار الحالي.
إذا استُخدم Build.ps1 التاريخي لبناء عميل عام، مرر -GenericClient صراحةً.

قالب Nginx التاريخي
==================
وُفر ServerV2/SchoolManagement.SyncApi/deploy/nginx.conf.example بعنوان
school-sync.example.invalid. لم يُضمّن nginx.conf المرتبط بعنوان المدرسة
السابق. سكربت install-ubuntu-24.04.sh التاريخي مقيّد أصلًا بمضيف معزول
ويتطلب nginx.conf يجهزه المشغّل؛ ليس مسار تحديث الخدمة الحالية. استخدم حزمة
Hosted512 للأعمال الحالية، واضبط HTTPS وعنوان المدرسة في إعدادات المضيف.

ملفات الإعدادات والبيانات والتوقيع الأصلية ليست مفقودة من السورس البرمجي؛
هي مدخلات تشغيل خاصة تُدار وتُنسخ احتياطيًا خارج الحزمة البرمجية.
