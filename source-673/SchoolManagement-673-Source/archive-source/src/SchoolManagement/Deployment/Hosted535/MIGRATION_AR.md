# النقل المقيد للمدرسة508: Windows435 إلى Ubuntu

## ما تنفذه الأداة

ينقل هذا المسار قاعدة مدرسة واحدة من خدمة Windows الأصلية `IntegratedSchool-SCH-…` إلى PostgreSQL وAPI والجسر نفسه على Ubuntu. يحتفظ بهوية المدرسة و`SchoolId` والحسابات وتجزئات كلمات المرور والأدوار وبيانات السنوات والمالية وإقرارات ACK ومعرّفات العمليات وأجزاء المعاملات والأجهزة والمرفقات. يثبت الجسر التعريف الأصلي والشهادة والمفتاح وسرّ relay بالبايت نفسه. لا يتغير عنوان المدرسة المنطقي أو عنوان HTTPS/relay الموثوق الذي يعرفه العملاء.

لا يكفي تغيير URL أو إنشاء مساحة بالدعوة لنقل مدرسة. أداة508 لا تنفّذ تحويل `local-relay` إلى `hosted-primary489`، ولا توقّع تفويض سلطة أصل جديدة ولا تعيد كتابة Outbox. يتطلب هذا المسار وجود `CloudEndpoint` موثوق يعمل قبل النقل، لأن عنوان LAN القديم قد يصبح غير متاح بعد نقل الجهاز إلى VPS. راجع `BRIDGE_RELOCATION_AR.md` لتجهيز الجسر والمسار العام. لا يغير البرنامج DNS أو شهادة HTTPS العامة أو قواعد النفق تلقائياً.

هذا دليل تشغيل على الأجهزة المعنية، وليس إعلاناً بأن مدرسة فعلية قد نُقلت. اختبارات الحزمة استخدمت بيانات صناعية فقط. لا تُرسل ملفات النقل أو المفاتيح الخاصة إلى مستودع المصدر.

## الحالات وترتيب التسليم

| المرحلة | المصدر | الوجهة | شرط الانتقال |
|---|---|---|---|
| التحضير | Active | قاعدة فارغة | عرض وجهة موقع بمفتاحها وربط إصدار PostgreSQL وهوية cluster |
| التجميد | Frozen | فارغة | جاهزية الأجهزة موقعة، ثم انتظار إتمام معاملات الكتابة القائمة |
| الاستعادة | Frozen | Frozen | dump أصلي مطابق SHA256، وهوية المصدر والوجهة مطابقان |
| التحقق | Frozen | Verified | مطابقة جميع الجداول والمخطط والعدادات والملفات الخارجية |
| التقاعد | Retired | Verified | إيصال تحقق الوجهة، ثم تعطيل خدمة المصدر وإيقاف كل مستمعيها |
| التشغيل | Retired | Active | إيصال تقاعد نهائي مرتبط بإيصال تحقق هذه الوجهة؛ ثم تشغيل الجسر |

كل جدول بيانات عام له trigger يعمل دائماً ويأخذ قفل معاملة مشتركاً قبل الكتابة. التجميد يأخذ القفل الحصري نفسه وينتظر انتهاء الكتابات القائمة. قراءة الحالة داخل الحارس تقفل صف التحكم؛ لا تستطيع معاملة RepeatableRead قديمة استعمال نسخة Active سابقة بعد التجميد. حالة Retired نهائية عبر الأداة وقواعد الحماية. دور API لا يملك جداول التحكم أو صلاحيات DDL لإزالة الحاجز. يرفض API508 تقديم قاعدة Frozen/Retired كأصل جاهز، حتى عند إعادة تشغيله.

يحمي ذلك التشغيل المعتاد وإعادة تشغيل الخدمة. مالك PostgreSQL الأعلى قادر بطبيعته على إزالة قواعد قاعدة بياناته يدوياً؛ لا توجد حماية برمجية من مسؤول يقرر تجاوز البروتوكول أو استعادة نسخة قديمة فوق المصدر خارج الأدوات. لا تفعل ذلك بعد التقاعد.

## متطلبات دقيقة قبل البدء

- Python3 مع المكتبة المحددة في `requirements508.txt` على جهازي التشغيل. يحتفظ `migration508.py` و`bridge_relocation508.py` بالمجلد نفسه. لا يحتاج API إلى Node.js؛ محرك قواعده Jint مضمّن في الحزمة.
- أدوات `psql/pg_dump/pg_restore` من الإصدار الرئيسي الموافق لخادم PostgreSQL المحلي. تُثبت هوية cluster بواسطة `pg_control_system().system_identifier`، لذلك يلزم حساب مالك/مشغّل مخوّل لقراءتها. رفض الصلاحية لا يتحول إلى افتراض أن الهوية صحيحة.
- **المصدر Windows المرفق حالياً يستخدم PostgreSQL18.6. يجب أن تكون الوجهة18 أو أحدث مع أدوات مناسبة.** لا تستخدم تلقائياً إصدار التوزيعة الأقدم. ترفض الأداة downgrade قبل التجميد. توفر PostgreSQL تعليمات [مستودع Ubuntu الرسمي](https://www.postgresql.org/download/linux/ubuntu/) وحزم `postgresql-18` و`postgresql-client-18`. وثائق [pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html) تشرح الصيغ المحمولة بين الأنظمة؛ هذه الأداة تضيف فحص المحتوى والحاجز فوق النسخة الاحتياطية.
- قاعدة وجهة **فارغة جديدة** يملكها مشغّل DB، ودور تشغيل مستقل غير superuser ولا مالكاً للقاعدة أو الجداول. لا تطبق SQL001..007 على الوجهة قبل الاستعادة؛ dump يحمل المخطط. لا تختَر قاعدة مدرسة قائمة. لا يستعمل restore الخيار `--clean` ولا يحذف جداول قائمة.
- مساحة كافية لنسخة DB والملفات الخارجية ومجلدات التحقق. ملفات التشغيل من حزمة Linux ذاتية الاكتفاء؛ لا تنقل ملفات exe الخاصة بـ Windows إلى Ubuntu.
- نسخ احتياطية اعتيادية محفوظة خارج مجلد النقل. اختر صراحةً مجلدات `.smedb` والصور والفواتير والنسخ الخارجية التي تريد نقلها؛ لا يستطيع البرنامج معرفة كل URI أو مجلد اختاره المستخدم في تطبيق آخر.

استعمل مسارات عمل خاصة مثل `C:\Migration508` و`/var/private-transfer`، بصلاحيات المسؤول/المستخدم المشغّل فقط. على Linux: المجلد0700 والملفات0600. على Windows: ACL للمشغّل وAdministrators وSYSTEM فقط. ملف مفتاح المشغّل لا يدخل أرشيف المدرسة ولا يُنسخ إلى الطرف الآخر؛ يُتبادل **المفتاح العام** عبر قناة موثوقة.

في الحزمتين المنشورتين توجد الأدوات والدليل و`requirements508.txt` داخل `deploy/`. أوامر `python migration508.py` أدناه تنفذ من هذا المجلد باستخدام Python البيئة المعزولة. عند فك حزمة Linux كاملة إلى `/opt/school508`، جهّز البيئة مرة واحدة:

```bash
sudo apt-get install python3-venv
sudo python3 -m venv /opt/school508/venv
sudo /opt/school508/venv/bin/python -m pip install -r /opt/school508/deploy/requirements508.txt
cd /opt/school508/deploy
```

استعمل `/opt/school508/venv/bin/python` بدلاً من `python` في أوامر Linux. على Windows، من جذر الحزمة:

```powershell
py -3 -m venv C:\Migration508\venv
C:\Migration508\venv\Scripts\python.exe -m pip install -r .\deploy\requirements508.txt
Set-Location .\deploy
```

استعمل المسار الكامل إلى `C:\Migration508\venv\Scripts\python.exe` في أوامر Windows. تثبيت المكتبة لا يقرأ بيانات المدرسة؛ أدوات النقل تقرأها فقط عند استدعاء الإجراء المحدد وملفات الإعداد الخاصة.

## إعداد اتصال المشغّل

أنشئ ملف JSON محلياً في كل طرف. المثال التالي للمصدر؛ عدّل المنفذ ومسار PostgreSQL وفق `host.json` الفعلي. لا يوجد حقل password في هذا الملف:

```json
{
  "format": 508,
  "host": "127.0.0.1",
  "port": 5544,
  "database": "school_local435",
  "username": "postgres",
  "pgBin": "C:\\School\\runtimes\\postgres\\bin",
  "pgPassFile": "C:\\Migration508\\source-owner.pgpass",
  "runtimeRole": "school_runtime435"
}
```

يحتوي pgpass المحلي المحمي على اتصال مالك PostgreSQL الأصلي من ملفات المضيف الخاصة، بصيغة PostgreSQL المعتادة `host:port:database:username:password` مع تهريب `:` و`\` داخل كلمة المرور. لا تمرر كلمة المرور في arguments. لا تطبع محتويات `database.private` أو `postgres-owner.private` في الطرفية أو في تقرير الدعم.

الوجهة لها ملف آخر يشير إلى قاعدة فارغة مثل `school_migrated508` ودور تشغيل مستقل مثل `school_runtime508` ومسار أدوات مثل `/usr/lib/postgresql/18/bin`. أنشئ دور التشغيل بكلمة مرور جديدة خاصة بالخادم؛ هذا لا يغير حسابات المدرسة. احتفظ باتصال API الجديد في ملف سرّي، واجعل `SCHOOL_DB_CONNECTION_FILE` يشير إليه. من إعداداته:

```text
ASPNETCORE_URLS=http://127.0.0.1:6153
NativeApi__Enabled=true
NativeApi__AllowSchoolRegistration=false
NativeApi__HostedRegistration489Enabled=false
NativeApi__CredentialFirstLogin508Enabled=true
SchoolDirectory__Enabled=false
DOTNET_ENVIRONMENT=Production
```

الخادم الجديد للمدرسة المحلية لا يحتاج دعوة تسجيل مدرسة ولا يحتاج تحميل بيانات افتراضية. يستخدم تصاريح الحضور المؤجل السرّ الأصلي `HostRoot/bootstrap.private` خارج PostgreSQL؛ لذلك تنقله أداة الجسر كما هو إلى مجلدها المحمي، دون توليد بديل. لا يكفي dump وحده للحفاظ على التصاريح القائمة. افحص السرّ عبر أداة الجسر، وليس بأمر SHA256 عادي: مشتق SHA256 للنص الفعلي هو مفتاح HMAC نفسه. تعرض الأداة التزاماً منفصل المجال باسم `serverBootstrapCommitment508`، ولا تعرض المفتاح أو بصمته الخام.

بعد تجهيز الجسر، شغّل API من خلال `run-api`؛ يتحقق الحارس من السرّ والإيصال الموقّع في كل بدء، ثم يضبط `SCHOOL_BOOTSTRAP_KEY_FILE` على النسخة المحمية المطابقة. يرفض سراً مباشراً في البيئة أو مساراً بديلاً. قواعد العمل في `BusinessRules` مطلوبة، وWorkingDirectory هو `app/`. امنع الوصول العام المباشر إلى6153 ومرره للجسر فقط. وحدة API نموذجية، بعد إعداد الحساب `school508` وملفات السرّ الفعلية:

```ini
[Unit]
Description=Migrated school API508
After=network.target postgresql.service
[Service]
User=school508
Group=school508
WorkingDirectory=/opt/school508/app
ExecStart=/opt/school508/venv/bin/python /opt/school508/deploy/bridge_relocation508.py run-api --target /var/lib/school508/bridge --api /opt/school508/app/SchoolManagement.SyncApi
EnvironmentFile=/etc/school508/public.env
Environment=SCHOOL_DB_CONNECTION_FILE=%d/school-db
LoadCredential=school-db:/etc/school508/database.connection
Restart=on-failure
RestartSec=5
NoNewPrivileges=true
ProtectHome=true
ProtectSystem=strict
PrivateTmp=true
[Install]
WantedBy=multi-user.target
```

هذه المسارات مقصودة كأمثلة قابلة للتنفيذ بعد ضبط التثبيت؛ لا تنشئ الأداة الحساب أو كلمة المرور أو وحدة النظام عن طريق التخمين. سجّل الوحدة باسم `school508-api.service` ليتوافق مثال وحدة الجسر في الدليل الآخر. يمكن بدء API للتحقق بعد الاستعادة وتجهيز مجلد الجسر بالسرّ الأصلي، لكنه يرد503 طوال Frozen/Verified. لا تعلن المسار العام متاحاً قبل التفعيل وإتمام اختبار الجسر. لا تضف `SCHOOL_BOOTSTRAP_KEY` أو مسار سرّ آخر إلى `public.env`.

## 1. تثبيت مفاتيح النقل وتقوية المصدر435

على كل طرف أنشئ مفتاحاً مستقلاً:

```text
python migration508.py init-key --output <PRIVATE_OPERATOR_IDENTITY.json>
```

احفظ `publicKey` و`nodeId` الظاهرين. ثبّت المفتاح العام للطرف الآخر من القناة الإدارية نفسها، ولا تثق تلقائياً بمفتاح وارد في أرشيف غير معروف.

نسخة Windows435 القديمة أنشأت قاعدة وجداول يملكها دور API. يلزم إجراء تقوية صريح قبل جرد الجاهزية:

```text
python migration508.py harden-original435 --database-config <SOURCE_DB.json> --identity <SOURCE_IDENTITY.json> --school <SCHOOL_ID> --output <OWNERSHIP_RECEIPT.json>
```

ينطبق هذا الأمر فقط على `school_local435` و`school_runtime435`. ينقل ملكية القاعدة والمخطط والجداول المسموحة والـsequences التابعة ودالة الفهرس إلى مالك PostgreSQL المحلي، ثم يمنح دور API صلاحيات القراءة والكتابة اللازمة فقط. لا يستخدم `REASSIGN OWNED`، ولا يمس قاعدة أخرى أو يحذف الدور أو يصدر DML لصفوف الأعمال. الاختبار الصناعي أثبت بقاء كل الصفوف والإقرارات ونجاح API بعد التقوية. إن كانت البنية أو الأدوار مختلفة يُرفض الأمر ويحتاج المشغّل مساراً معتمداً لتلك البنية.

## 2. جاهزية الأجهزة والملفات

```text
python migration508.py readiness-template --database-config <SOURCE_DB.json> --identity <SOURCE_IDENTITY.json> --school <SCHOOL_ID> --endpoint <ORIGINAL_LOGICAL_ENDPOINT> --output <READINESS_TEMPLATE.json>
```

القالب يبدأ غير جاهز، بأعداد null وإقرار جرد false. يضم hashes الأجهزة المعروفة في bindings وreceipts، لكن أجهزة المدير ذات الجلسات عديمة الحالة والهواتف غير المتصلة قد لا تكون كلها معروفة للخادم. راجع جميع أجهزة العمل مع مالك المدرسة. لكل جهاز مشارك يجب ألا توجد Pending أو Skipped أو Failed أو InFlight أو أوامر جهاز غير مرسلة. اربط تقرير الجهاز ببصمته أو اكتب إقرار المالك الصريح. الجهاز المتقاعد يحتاج سبباً بشرياً واضحاً؛ لا تستثنه تلقائياً. أوقف تحرير البيانات على الأجهزة حتى نهاية القطع. شاشة التطبيق الإرشادية لا تثبت وحدها كل SQLite outbox ولا جميع الهواتف.

بعد جمع الدليل الفعلي، وقّع القالب المكتمل:

```text
python migration508.py sign-readiness --database-config <SOURCE_DB.json> --identity <SOURCE_IDENTITY.json> --school <SCHOOL_ID> --endpoint <ORIGINAL_LOGICAL_ENDPOINT> --readiness <COMPLETED_READINESS.json> --output <SIGNED_READINESS.json>
```

يُربط الإقرار برمز المدرسة والعنوان المنطقي وrevision وجرد الأجهزة. تغيير revision قبل تثبيت التجميد يرفض الجاهزية. يذكر الإيصال صراحةً أن الأجهزة غير المتصلة لم تُفحص آلياً. لا تستبدل قيماً مجهولة بأصفار للحصول على تفعيل. تبقى المعاملات الجزئية التاريخية وإقراراتها محفوظة؛ فحص الصفوف لا يعني أن كل هاتف أرسل صفه المحلي.

## 3. عرض الوجهة ثم التجميد والتصدير

افحص الجسر الأصلي بأمر `bridge_relocation508.py inspect` وخذ `bridgeIdentitySha256` و`serverBootstrapCommitment508`. الأول يثبت هوية الجسر دون تغيير، والثاني يربط ملف سرّ الحضور الأصلي بالتصدير والتفعيل. العنوان المنطقي هنا هو `profile.localEndpoint` الأصلي، حتى لو كان IP خاصاً سيصبح غير قابل للوصول؛ يبقى CloudEndpoint الموثوق كما هو داخل الملف.

على الوجهة الفارغة:

```text
python migration508.py offer --database-config <DEST_DB.json> --identity <DEST_IDENTITY.json> --source-public-key <PINNED_SOURCE_PUBLIC_KEY> --school <SCHOOL_ID> --endpoint <ORIGINAL_LOGICAL_ENDPOINT> --bridge-identity-sha256 <BRIDGE_DIGEST> --server-bootstrap-commitment508 <BOOTSTRAP_COMMITMENT_FROM_INSPECT> --output <DEST_OFFER.json>
```

انقل العرض الموقّع إلى المصدر. ثم:

```text
python migration508.py freeze-export --database-config <SOURCE_DB.json> --identity <SOURCE_IDENTITY.json> --destination-public-key <PINNED_DEST_PUBLIC_KEY> --offer <DEST_OFFER.json> --readiness <SIGNED_READINESS.json> --bridge-config <ORIGINAL_LOCAL_HOST.json> --extra-dir SchoolBackups=<ABSOLUTE_BACKUP_FOLDER> --extra-dir Receipts=<ABSOLUTE_RECEIPTS_FOLDER> --output <NEW_PRIVATE_EXPORT_FOLDER>
```

يمكن تكرار `--extra-dir` بتسميات مختلفة، أو تركه بلا مجلدات فقط عندما يكون النطاق المطلوب DB والجسر وحدهما؛ البيان يسجل أن صفر ملفات خارجية اختير، ولا يعلن نقل كل النسخ الاحتياطية. تُرفض الروابط والملفات الخاصة والمسارات غير المحمولة وتعارض الأسماء والتغير أثناء النسخ. ملف `bootstrap.private` يُرفض ضمن المسار العام للمجلدات الإضافية؛ تنقله حزمة الجسر الخاصة بصيغة الالتزام الآمنة. يتضمن مجلد التصدير `school.dump` وبيان جميع20جدولاً أصلياً أو21مع جدول الدعوات، وSHA256 لكل جدول/عداد/مخطط، و`assets.zip` مع بيان كل ملف، والعرض وإقرار الجاهزية وإيصال المصدر.

بعد نجاح DB export صدّر الجسر وفق الدليل الآخر. انقل مجلد DB وأرشيف الجسر بقناة خاصة إلى المشغّل المخول على الوجهة. لا تنقل مفتاح مشغّل المصدر الخاص أو مفتاح توقيع APK.

## 4. الاستعادة والتحقق

```text
python migration508.py verify-export --identity <DEST_IDENTITY.json> --source-public-key <PINNED_SOURCE_PUBLIC_KEY> --export <TRANSFER_FOLDER> --output <INTEGRITY_REPORT.json>
python migration508.py restore-verify --database-config <DEST_DB.json> --identity <DEST_IDENTITY.json> --source-public-key <PINNED_SOURCE_PUBLIC_KEY> --export <TRANSFER_FOLDER> --assets-output <NEW_ASSET_FOLDER> --output <DEST_VERIFIED.json>
```

تُقارن cluster identity واسم القاعدة وOID والمنفذ والإصدار بعرض الوجهة. تستعاد قاعدة Frozen في معاملة واحدة، ثم تتحقق الأداة من الحواجز وصلاحيات دور التشغيل ومن جميع الصفوف والعدادات ومحتوى الملفات. تُحفظ الحسابات وكلمات مرور المدرسة، بينما تمنح صلاحيات DB لدور تشغيل الوجهة المحلي. بعد ذلك فقط يصدر `destination-verified508` وتصبح الحالة Verified. جهّز الجسر بواسطة `stage` مستخدماً هذا الإيصال.

## 5. التقاعد والتفعيل

أعد إيصال التحقق إلى المصدر:

```text
python migration508.py retire --database-config <SOURCE_DB.json> --identity <SOURCE_IDENTITY.json> --destination-public-key <PINNED_DEST_PUBLIC_KEY> --verified-receipt <DEST_VERIFIED.json> --bridge-config <ORIGINAL_LOCAL_HOST.json> --output <NEW_RETIREMENT_FOLDER>
```

يعتمد Retired في قاعدة المصدر، ويحفظ `retirement-committed508.json`، ثم تنتهي اتصالات DB قبل إيقاف خدمة SchoolSetup التي تملك PostgreSQL نفسه. لا يصدر `source-retired508.json` إلا بعد التحقق من الخدمة المحددة Stopped/Disabled/processId0 ومن غياب منافذها في IPv4 وIPv6. لا يُفسّر مجرد إغلاق الواجهة على أنه تقاعد.

على الوجهة:

```text
python migration508.py activate --database-config <DEST_DB.json> --identity <DEST_IDENTITY.json> --source-public-key <PINNED_SOURCE_PUBLIC_KEY> --retirement-receipt <SOURCE_RETIRED.json> --bridge-target <VERIFIED_DESTINATION_BRIDGE_FOLDER> --output <DEST_ACTIVE.json>
```

يعيد التحقق من DB والملفات والجاهزية وإيصال التقاعد المرتبط بهذه الوجهة، ثم يفعّل الكتابة. فعّل الجسر بإيصالَي المصدر والوجهة وشغّله بالحارس في الدليل الآخر، وأبقِ نقطة HTTPS الموثوقة نفسها. اختبر الدخول والمزامنة على أجهزة المدرسة، وراجع revision وACK ومعرّف عملية حقيقي ومحتوى المرفقات. لا يكفي Pending=0 وحده. لا تُمحى Outbox ولا تُعاد معرّفات العمليات؛ الإرسال المعاد يستخدم الإقرار الأصلي.

## الانقطاع وإعادة المحاولة

| الحالة | السلوك الآمن |
|---|---|
| فشل فحص الإصدار/العرض قبل التجميد | لا يبدأ التجميد؛ أصلح الوجهة أولاً. |
| فشل export بعد Frozen | يبقى المصدر Frozen. احتفظ بالملفات للتشخيص؛ يمكن للمشغّل إلغاء نقل غير متقاعد بأمر `abort-frozen` مع transferId نفسه، ثم إنشاء عرض وجاهزية جديدين. لا تُفعّل نسخة جزئية. |
| انقطاع restore بعد اكتمال PostgreSQL | يسمح `restore-verify` باستكمال clone Frozen مطابق تماماً للعرض والبيان؛ لا يعيد تحميل سجلات قائمة. |
| ملف خارجي استعيد جزئياً | لا يُقبل. اختر **مجلد assets جديداً فارغاً** وأعد restore-verify؛ يظل المجلد الجزئي محفوظاً ولا تحذفه الأداة تلقائياً. |
| Verified لكن إيصال الملف لم يكتب | يعيد الأمر إنتاج الإيصال المخزّن نفسه بعد إعادة التحقق من المحتوى، أو يرفض ملف إخراج مختلفاً. |
| المصدر Retired لكن إيقاف الخدمة فشل | أعد `retire` مع مجلد التقاعد المحفوظ. لا يحتاج الجزء المستأنف الاتصال بـPG الذي ربما توقف. لا تُلغِ Retired. |
| Activate اعتمد DB لكن كتابة الملف انقطعت | تعيد المحاولة إيصال التفعيل المخزّن نفسه. الإيصال الموجود المختلف يُرفض. |
| البيانات أو الحارس أو الملفات تغيّرت | رفض صريح؛ لا توجد موافقة ضمنية أو تجاهل hash أو استبدال قاعدة. |

مثال الإلغاء **قبل** Retired فقط:

```text
python migration508.py abort-frozen --database-config <SOURCE_DB.json> --identity <SOURCE_IDENTITY.json> --transfer-id <TRANSFER_ID> --output <NEW_ABORT_RECEIPT.json>
```

الإلغاء يبطل العرض القديم ولا يسمح لنسخته بتفعيل الوجهة. بعد Retired تُستكمل الوجهة المحفوظة؛ لا يُعاد مصدر قديم إلى Active. الأداة لا تحذف قاعدة قائمة لاستكمال النقل ولا تزيل علامة تقاعد المصدر.

## حدود التحقق المسجّل

اختبار التكامل المحلي استخدم clusterين PostgreSQL17 منفصلين وعمليتي API وبنيتي Go bridge حقيقيتين عبر loopback، مع بيانات صناعية. اختُبر سباق الكاتب وRepeatableRead، ورفض العبث بالحارس والمخرجات والملفات، والاستعادة والاستئناف، وإيقاف المنافذ، وإعادة تشغيل المصدر المتقاعد، واستكمال المعاملة الجزئية دون تكرار. اختبار Windows SCM الفعلي مختلف عن محاكاة واجهته على Linux، ويذكر التقرير إن كان نُفذ على Windows. الانتقال الفعلي من PostgreSQL18.6 يحتاج بيئة18+ كما يشترط preflight؛ اختبار17لا يعلن تنفيذ نقل مدرسة18.6 إنتاجية أو اختبار DNS/HTTPS خارجي.
