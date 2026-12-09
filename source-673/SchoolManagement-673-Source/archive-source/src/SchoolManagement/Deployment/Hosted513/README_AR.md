تنبيه الإصدار 513: جرى بناء خادم لينكس وويندوز من السورس المصحح واختباره ببيانات مصطنعة حسب BUILD_AND_QA.json. لم ينفذ تثبيت خدمة إنتاج أو نقل مدرسة حية. لا تنشئ مدرسة جديدة عند تحديث المدرسة القائمة.

# تشغيل خادم المزامنة513

هذه الحزمة ترقّي ملفات البرنامج إلى513 وتحافظ على أسماء الخدمات وقواعد البيانات ومسارات المثيل الأصلية. تقبل أدوات التحديث تثبيت508 أو509 أو510 أو511 أو512 بعد التحقق من كل ملف وبصمته ومن اكتمال الحزمة. حزمة التحديث الجديدة يجب أن تحمل513؛ لا يعاد إنشاء مفتاح المدير أو ملف الاتصال أثناء التحديث. يحفظ تحديث Windows إعدادات المثيل في موقعها خارج مجلد البرنامج ويتحقق من بقائها مطابقة قبل تبديل الملفات وبعد بدء الخدمة.

الحزمتان `syncfilesLinux513` و`syncfilesWindows513` تنشران التطبيق نفسه وبروتوكول ACK317 نفسه. ملفات التشغيل ذاتية الاكتفاء وتشمل .NET؛ PostgreSQL وخادم HTTPS يثبتان على الجهاز المضيف. لا تستخدم الحزمة رابط استضافة ثابتاً، ولا تحتوي بيانات مدرسة أو مفتاح توقيع APK أو كلمة مرور قاعدة بيانات.

## Ubuntu جديد

يدعم المثبت Ubuntu24.04/26.04 x64. فك حزمة Linux في مجلد مستقل ثم نفّذ:

```bash
python3 deploy/verify-package.py --runtime linux-x64
sudo bash deploy/install-ubuntu.sh schools.YOUR-DOMAIN.com
sudo certbot --nginx -d schools.YOUR-DOMAIN.com
python3 /opt/school-hosted-sync492/deploy/check-https.py https://schools.YOUR-DOMAIN.com/api/sync
sudo bash /opt/school-hosted-sync492/deploy/issue-invite-ubuntu.sh
```

استبدل اسم النطاق بنطاق تملكه وموجّه إلى الخادم. المثبت يرفض ملفات أو خدمة أو قاعدة/دور باسم المثيل موجودة مسبقاً. ينشئ PostgreSQL ودور تشغيل محدوداً، ويطبق SQL001..008 على قاعدة جديدة فقط، ثم يبدأ الخدمة على127.0.0.1:5088 خلف Nginx. الاسم492 للمثيل ثابت لحماية تحديثات التثبيت السابق؛ رقم التطبيق513. الدعوة قصيرة الصلاحية تظهر مرة واحدة في مخرجات أمر الدعوة، ولا تسجل مع ملفات التطبيق. إنشاء مساحة جديدة بالدعوة لا ينقل مدرسة قديمة.

ينشئ التثبيت الجديد مفتاح خادم عشوائياً مرة واحدة في `/etc/school-hosted-sync492/bootstrap.private` بصلاحية0600 داخل مجلد0700. يسلّمه systemd إلى الخدمة عبر `LoadCredential` و`SCHOOL_BOOTSTRAP_KEY_FILE`؛ لا يضعه في `public.env` أو الحزمة. هذا المفتاح يحافظ على صلاحية تصاريح الحضور دون اتصال بعد إعادة تشغيل الخادم، وهو مختلف عن مفتاح توقيع APK.

## تحديث خادم Ubuntu موجود

لا تشغّل مثبت المدرسة الجديدة على خادم قائم. من الحزمة الجديدة، حدّد الخدمة القائمة:

```bash
sudo python3 deploy/update-ubuntu.py --service school-hosted-sync492.service --package "$PWD" --check
sudo python3 deploy/update-ubuntu.py --service school-hosted-sync492.service --package "$PWD" --apply
```

المحدّث يفحص manifest والمثيل الفعلي وملفات إعداداته، ويأخذ نسخة PostgreSQL، ويستبدل التطبيق فقط، ويعيد البرنامج السابق عند فشل التحقق. يحتفظ بقاعدة البيانات وكلمات المرور وعنوان HTTPS وتهيئة الخدمة. لا يطبق ترحيل مخطط تلقائياً. النسخة الاحتياطية الموجودة في إيصال التحديث لا تعني أن اختبار استعادة مستقل قد تم.

إذا كان مفتاح الحضور مهيأً، يحتفظ به التحديث بايتاً ببايت ويتحقق من ثباته دون إظهار بصمته الخام. لا ينشئ التحديث مفتاحاً لتثبيت قديم يفتقده، ولا يستبدله عند الإصلاح أو التشغيل. `backup` الخاص بقاعدة البيانات وحدها لا يشمل هذا الملف؛ احتفظ بنسخة خاصة منه مع إعدادات المثيل، أو استخدم مسار النقل المتحقق الذي يضمّه.

لنسخة احتياطية مستقلة أو دعوة أخرى:

```bash
sudo bash /opt/school-hosted-sync492/deploy/backup-ubuntu.sh
sudo bash /opt/school-hosted-sync492/deploy/issue-invite-ubuntu.sh --ttl-minutes 60
```

## Windows جديد

يلزم Windows x64 وPython3 (الأمر `py -3`) وPostgreSQL مثبتاً مع أدواته `psql.exe/pg_dump.exe/pg_restore.exe`. الحزمة لا تتطلب تثبيت .NET أو VisualStudio. نفّذ PowerShell كمسؤول. ضع كلمة مرور مالك PostgreSQL في ملف محلي خاص محمي بصلاحيات المسؤول، بسطر pgpass من الشكل `127.0.0.1:5432:postgres:postgres:كلمة_مرور_المالك`؛ لا تضعها في الأمر أو المصدر. الملف يستخدم فقط أثناء إنشاء قاعدة جديدة.

```powershell
.\deploy\Hosted-Windows508.ps1 install --pg-bin "C:\Program Files\PostgreSQL\17\bin" --owner-pgpass "C:\Private\owner.pgpass" --endpoint "https://schools.YOUR-DOMAIN.com/api/sync"
.\deploy\Hosted-Windows508.ps1 check
.\deploy\Hosted-Windows508.ps1 invite
.\deploy\Hosted-Windows508.ps1 backup
```

ينشئ المثبت قاعدة `school_hosted508` ودور `schoolhosted508`، ويمنح دور التشغيل DML فقط، ويحفظ كلمات المرور تحت ProgramData بACL محدود. يثبت خدمة Windows فعلية باسم `SchoolHostedSync508` بحساب LocalService، وتشغّل ملف exe ذاتي الاكتفاء. يرفض قاعدة/دور/مسار/خدمة موجودة. لا يشغّل البرامج على المنفذ العام؛ إعداد IIS أو Nginx/وكيل HTTPS للنطاق المختار مطلوب لتمرير `/api/sync` إلى `http://127.0.0.1:5088/api/sync` فقط. أمر `check` يتحقق من الخدمة المحلية؛ تحقق HTTPS من جهاز آخر قبل توزيع الدعوة.

يولّد المثبت الجديد أيضاً `ProgramData\SchoolHostedSync508\bootstrap.private` مرة واحدة، ويقصر كتابته على المسؤول وSYSTEM وقراءته على LocalService، ثم يضبط `SCHOOL_BOOTSTRAP_KEY_FILE` في بيئة الخدمة. لا يحتوي سجل الخدمة قيمة المفتاح، ولا يولّد التحديث مفتاحاً جديداً.

لتحديث هذا المثيل فقط:

```powershell
.\deploy\Hosted-Windows508.ps1 update --package "C:\NewPackage\syncfilesWindows513"
```

التحديث يأخذ نسخة DB، ويحفظ الحزمة السابقة، ويستعيد ملفاتها عند فشل بدء الخدمة. تظل قاعدة البيانات وإعدادات المثيل كما هي. هذه الأداة تستهدف المثيل الذي أنشأته508؛ لا تغيّر خدمة المدرسة المحلية القديمة435 تلقائياً. حزمة Windows بُنيت من المصدر نفسه؛ اختبار إدارة SCM يحتاج جهاز Windows، وهو موضح في BUILD_AND_QA.json. إذا فشل التثبيت الأول بعد إنشاء قاعدة أو دور، يحتفظ بهما ولا يحذفهما آلياً؛ راجع المرحلة المتوقفة والملفات المحلية مع مسؤول PostgreSQL قبل إعادة المحاولة، إذ يرفض المثبت هدفاً موجوداً.

## تفعيل مفتاح الحضور في استضافة قديمة أو حاوية

افحص إعداد الخدمة ومستودع أسرارها أولاً. إذا كان `SCHOOL_BOOTSTRAP_KEY` أو `SCHOOL_BOOTSTRAP_KEY_FILE` مهيأً، حافظ على القيمة والملف الأصليين؛ لا تستبدلهما بمفتاح مولّد. لا تنشر SHA256 الخام للملف: بعض الملفات القديمة تجعل تلك البصمة نفسها مفتاح HMAC للحضور. أدوات508 تستخدم التزاماً ذا نطاق مستقل عند الحاجة إلى إثبات التطابق.

لتثبيت Ubuntu قديم **لم يملك مفتاحاً سابقاً**، يختار المسؤول تمكينه صراحة:

```bash
sudo python3 /opt/school-hosted-sync492/deploy/bootstrap_secret508.py create --file /etc/school-hosted-sync492/bootstrap.private
sudoedit /etc/systemd/system/school-hosted-sync492.service
```

أضف داخل قسم `[Service]` السطرين التاليين إلى ملف الوحدة نفسه، دون حذف الإعدادات القائمة، ثم نفّذ `sudo systemctl daemon-reload` و`sudo systemctl restart school-hosted-sync492.service` وفحص الصحة المعتاد:

```ini
Environment=SCHOOL_BOOTSTRAP_KEY_FILE=%d/school-bootstrap
LoadCredential=school-bootstrap:/etc/school-hosted-sync492/bootstrap.private
```

في Windows يستخدم المسؤول ملف المثيل الخاص نفسه. المثال التالي يرفض استبدال إعداد موجود، وينشئ الملف فقط بأمر صريح يرفض ملفاً موجوداً، ويضيف مساره إلى بيئة الخدمة دون عرض محتواه:

```powershell
$serviceKey = 'HKLM:\SYSTEM\CurrentControlSet\Services\SchoolHostedSync508'
$values = @((Get-ItemProperty -LiteralPath $serviceKey -Name Environment).Environment)
if ($values | Where-Object { $_ -match '^SCHOOL_BOOTSTRAP_KEY(?:_FILE)?=' }) { throw 'Preserve the existing configured key; do not generate another.' }
$keyFile = Join-Path $env:ProgramData 'SchoolHostedSync508\bootstrap.private'
py -3 .\deploy\bootstrap_secret508.py create --file $keyFile
if ($LASTEXITCODE -ne 0) { throw 'Bootstrap creation was not confirmed; stop here.' }
Set-ItemProperty -LiteralPath $serviceKey -Name Environment -Value ($values + ('SCHOOL_BOOTSTRAP_KEY_FILE=' + $keyFile))
Restart-Service -Name SchoolHostedSync508
.\deploy\Hosted-Windows508.ps1 check
```

هذه الخطوات تفعّل التصاريح الجديدة؛ لا تعيد إنشاء تصريح قديم فُقد مفتاحه. عند نقل مدرسة435، استرجع مفتاحها الأصلي عبر النقل المتحقق بدلاً من خطوات توليد مفتاح جديد.

عند إنشاء حاوية جديدة، جهّز مفتاحاً دائماً خارج صورة التطبيق ومستودعه، وثبّته للقراءة فقط مع صلاحية قراءة حساب `app` داخل الحاوية، واضبط `SCHOOL_BOOTSTRAP_KEY_FILE` إلى مساره المطلق داخلها. يمكن أيضاً استخدام قيمة دائمة من مستودع أسرار المزود في `SCHOOL_BOOTSTRAP_KEY`؛ اختر أحد المتغيرين فقط. لا تولّد مفتاحاً في `ENTRYPOINT` ولا مع كل إعادة نشر، واحتفظ بالسر نفسه عند تحديث الصورة أو استعادة قاعدة البيانات. ملف `Dockerfile` يستخدم التطبيق الذاتي؛ PostgreSQL والتخزين الدائم وHTTPS وإعداد المدرسة تبقى متطلبات مستقلة. يحافظ مدخل الحاوية على بدء الاستضافات القديمة التي لا تملك المفتاح ويطبع تنبيهاً بلا أسرار؛ تظل معالجة الحضور المؤجل دون اتصال غير مكتملة حتى يهيئ المسؤول مفتاحاً دائماً. التثبيت الجديد الكامل يتطلب تهيئته قبل توزيع حسابات المدرسة.

## دخول هاتف جديد

التثبيت الجديد يفعّل `NativeApi__CredentialFirstLogin508Enabled=true`. يتفاوض عميل513 مع صحة الخادم عند الحاجة ثم يرسل رمز المدرسة واسم المستخدم وكلمة المرور ومعرّف التثبيت. الخادم يتحقق من الحساب وكلمة المرور والمدرسة ويحتفظ باعتماد الجهاز. الأدوار والأجهزة المسحوبة والحسابات الموقوفة لا تتجاوز الحماية. لا يستطيع حقل من الهاتف تشغيل سياسة معطّلة على الخادم. تحديث خادم سابق يحتفظ بسياسته. للتفعيل المقصود من مسؤول الخادم:

```bash
sudo python3 /opt/school-hosted-sync492/deploy/configure-login-ubuntu.py --enable
```

وفي Windows: `Hosted-Windows508.ps1 enable-login`. التعطيل يستخدم `--disable` أو `disable-login`. يمكن لمسؤول خادم متعدد المدارس استثناء مدارس عبر `NativeApi__CredentialFirstLogin508DisabledSchools` بقائمة رموز مفصولة بفواصل. زر التطبيق يقرأ السياسة ولا يغيرها. معرفة رمز المدرسة وحده ليست إثبات هوية ولا عنوان استضافة؛ الهاتف الجديد يحتاج دليلاً موثوقاً أو رابط/QR المدرسة أولاً إذا لم يوجد دليل يمكنه حل الرمز.

## النسخ الاحتياطي والنقل

أوامر backup تحفظ dump كاملاً مع SHA256 وفحص TOC لكل21جدول، لكنها لا تغيّر سلطة الخادم ولا تنقل الأجهزة. لا تستبدل عنوان المدرسة ولا تنشئ مدرسة جديدة لترحيل مدرسة قائمة. أدوات النقل موجودة داخل `deploy/migration508.py` و`deploy/bridge_relocation508.py`، ودليلها `deploy/MIGRATION_AR.md` و`deploy/BRIDGE_RELOCATION_AR.md`. نسخة مصدرها في `Tools/ServerMigration508`. الجسر الأصلي جاهز داخل `app/school-bridge` على Linux و`app/school-bridge.exe` على Windows. تشترط الأدوات تثبيت هوية المدرسة والعنوان الموثوق، وجاهزية الأجهزة الموثقة، ونسخة متحققة، وتقاعد المصدر قبل تشغيل الوجهة. لا تفعّل الوجهة بنسخة backup عادية. ملفات الهوية والشهادات والمفاتيح وأرشيفات المدرسة خاصة؛ تبقى خارج مستودع المصدر.
