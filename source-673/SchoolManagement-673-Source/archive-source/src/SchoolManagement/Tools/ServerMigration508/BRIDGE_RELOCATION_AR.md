# نقل جسر المدرسة من Windows إلى Ubuntu — الإصدار 508

هذه الأداة مخصّصة لمدرسة موجودة من نوع `local-relay`، يعمل مصدرها بواسطة خدمة `IntegratedSchool-SCH-…` الخاصة بـ SchoolSetup. تنقل الهوية نفسها إلى جهاز آخر، بالتعاون مع `migration508.py`. لا تُنشئ مدرسة أو شهادة أو مفتاحًا بديلًا، ولا تحوّل المدرسة إلى `hosted-primary489`.

## ما يبقى كما هو

يبقى ملف التعريف العام كاملًا كما هو: رمز المدرسة، `authorityId`، العنوان المحلي المنطقي، بصمة الشهادة، `CloudEndpoint`، ووضع الاتصال والعنوان الخاص إن وُجد. تُنقل ملفات الشهادة ومفتاحها وسرّ الجسر بالبايت نفسه. الذي يتغيّر هو عنوان API الداخلي، عنوان استماع الجسر، ومسارات الملفات على الجهاز الجديد.

لذلك يجوز أن يصبح عنوان LAN القديم غير قابل للوصول من الهواتف؛ يستخدم العميل مسار الإنترنت الموثوق الموجود في الملف نفسه. يجب أن يكون هذا المسار قد أُضيف واختُبر قبل التجميد. الأداة ترفض النقل إذا كان `cloudEndpoint` فارغًا. عند الحاجة، استخدم إجراء إعداد المسار العام الموجود في SchoolSetup، ثم انشر بطاقة الاتصال المعتمدة واختبرها من خارج LAN، من دون تغيير هوية المدرسة. DuckDNS يحدّث DNS فقط ولا ينشئ نفقًا عبر CGNAT.

إن بقي جهاز على عنوان LAN القديم لكنه قدّم شهادة مختلفة، فهذا تعارض ثقة وليس انقطاع شبكة عاديًا. لا تعطّل التحقق من الشهادة. أوقف المصدر القديم، واختبر مسبقًا خيار الإنترنت الموثوق في التطبيق إذا كانت الشبكة تتطلبه.

## نطاق الملفات والسرية

`export` ينشئ، بطلب المشغّل فقط، أرشيفًا خاصًا يضم:

- شهادة الجسر ومفتاحها و`peer-secret.private`، وملف `bootstrap.private` الأصلي الذي يوقّع تصاريح الحضور المؤجل.
- التعريف العام الأصلي.
- إعدادات الجسر والخادم وخدمة Windows الأصلية، لأغراض المراجعة والاسترجاع المنضبط.
- إيصال تصدير قاعدة البيانات، وبيانًا موقّعًا ببصمة كل ملف في هذا الأرشيف.

هذا الأرشيف يحتوي أسرار تشغيل حقيقية، وليس حزمة تحديث عامة. لا ترفعه إلى مستودع أو مشاركة عامة. يُنقل مباشرةً إلى المشغّل المخوّل في الوجهة. قاعدة PostgreSQL والنسخ الاحتياطية والصور وملفات `.smedb` الخارجية تقع ضمن تصدير `migration508.py` وخياراته `--extra-dir`، ويجب جردها صراحةً. الأداة لا تدّعي اكتشاف جميع الملفات على الكمبيوتر. لا يُضمَّن مفتاح توقيع APK أو مفتاح هوية مشغّل النقل في أرشيف الجسر.

تُرفض الملفات ذات الصلاحيات العامة، والروابط الرمزية ومواضع إعادة التوجيه، والأهداف الموجودة مسبقًا. على Windows شغّل عمليات التقاعد بصلاحيات إدارة الخدمة، داخل مجلد تشغيل محمي. على Ubuntu استخدم مجلدات `0700` وملفات خاصة `0600`. تثبَّت مفاتيح المشغّل العامة للطرفين من قناة موثوقة؛ لا تستخرج مفتاح الثقة من ملف مجهول ثم تثق به تلقائيًا.

## التسلسل التنفيذي

ثبّت Python 3 ومكتبة `cryptography`، واحتفظ بـ `bridge_relocation508.py` و`migration508.py` معًا. لا يُنفَّذ أي إجراء عند استيراد الوحدة في برنامج آخر. الأوامر الآتية أمثلة لمسارات يختارها المشغّل؛ تُستبدل القيم بين الأقواس، ولا تُستبدل هوية مدرسة حقيقية بمعرّف مثال.

1. **فحص المصدر:**

   ```powershell
   python bridge_relocation508.py inspect --config "C:\School\artifacts\LocalHost435\<SCHOOL>\bridge\local-host.json"
   ```

   يعرض بيانات عامة وبصمات والتزاماً منفصل المجال فقط. استخدم `bridgeIdentitySha256` و`serverBootstrapCommitment508` في عرض الوجهة الصادر عن `migration508.py`. لا تحسب أو تنشر SHA256 العادي لملف bootstrap؛ مشتق النص المجرّد هو مفتاح توقيع الحضور نفسه. الالتزام المستخدم في الأداة مختلف عنه ولا يكشفه. أكمِل جرد الأجهزة وإقرار جاهزية عملياتها؛ العمليات `Skipped` ليست ACK. تبقى فحوص التطبيق إرشادية، ولا تُنشئ إيصال جاهزية تلقائيًا.

2. **تجميد المصدر وتصدير قاعدة البيانات والملفات الخارجية** بواسطة `migration508.py freeze-export` بعد عرض وجهة فارغة متوافق. ثم صدّر الجسر:

   ```powershell
   python bridge_relocation508.py export --config "C:\School\artifacts\LocalHost435\<SCHOOL>\bridge\local-host.json" --source-export "C:\Migration508\export\source-export508.json" --identity "C:\Migration508\source-identity.private.json" --output "C:\Migration508\bridge.private.zip"
   ```

3. **استعد قاعدة الوجهة وتحقق منها** بواسطة `migration508.py restore-verify`. تظل الكتابة ممنوعة في حالة `Verified`. بعد ذلك فقط جهّز مجلد جسر جديدًا:

   ```bash
   python3 bridge_relocation508.py stage \
     --bundle /var/private-transfer/bridge.private.zip \
     --source-public-key '<SOURCE_PUBLIC_KEY>' \
     --destination-verified /var/private-transfer/destination-verified508.json \
     --identity /var/private-transfer/destination-identity.private.json \
     --target /var/lib/school508/bridge \
     --backend http://127.0.0.1:6153/api/sync \
     --listen 127.0.0.1:7443 \
     --public-listen 127.0.0.1:8153
   ```

   `--backend` عنوان API الداخلي الجديد على loopback. `--public-listen` مخصص لمسار HTTPS العام الحالي الذي يمر عبر reverse proxy أو نفق مصادق على الخادم الجديد. يجب توجيه اسم HTTPS والمسار الحاليين إلى هذا المنفذ دون تغيير `CloudEndpoint`. إذا كانت المدرسة تستخدم relay مستقلًا موجودًا، احذف `--public-listen`؛ يتصل الجسر بالـ relay بالسر الأصلي. لا تشغّل وضعي relay المستقل والمنشأ العام معًا.

   إن كان التعريف يتضمن `privateEndpoint`، يجب أن يبقى `--listen` بصيغة `0.0.0.0:<PORT>` وعلى منفذ هذا العنوان نفسه، وأن تضبط قواعد الجدار الناري/VPN للوصول المقصود. لا تجعل API الداخلي أو منفذ المنشأ العام متاحًا مباشرةً على الإنترنت.

4. **تقاعد المصدر:** نفّذ `migration508.py retire` على Windows مستخدمًا إيصال التحقق من الوجهة وإعداد الجسر الأصلي. يثبت الأمر أولًا حالة قاعدة المصدر `Retired`، ويحفظ إيصالًا موقّعًا، وينهي اتصال PostgreSQL، ثم يستدعي أداة الجسر لتعطيل وإيقاف خدمة المدرسة المحددة. تُراجع ملكية الخدمة ومسار SchoolSetup وحساب `LocalService` قبل إيقافها. لا يُستخدم قتل عام للعمليات أو إيقاف خدمة أخرى.

   ينشأ الملف الدائم `bridge/migration-retired508.json`. وجوده، حتى إن كان غير قابل للقراءة أو تالفًا، يمنع SchoolService 508 من بدء المصدر. لا تمسحه عند تحديث المدرسة أو إصلاحها. يوجد أيضًا حاجز داخل قاعدة البيانات يمنع الكتابة بعد التقاعد. لا يُعتمد على مجرد إطفاء الكمبيوتر أو إغلاق الجسر.

   لا تكفي حالة الخدمة `Stopped` وحدها: تفحص الأداة جداول الاستماع الفعلية في IPv4 وIPv6 وتطلب إغلاق منافذ PostgreSQL وAPI وTLS والمنشأ العام المحددة في إعداد المصدر. بقاء أي مستمع على أحدها، حتى إن كانت عمليته مختلفة، يمنع إصدار إيصال الإيقاف. لا تقتل الأداة تلك العملية بالتخمين.

   إذا تعذّر إيقاف الخدمة أو إثبات إغلاق منافذها، تبقى قاعدة المصدر `Retired` ولا يصدر إيصال تقاعد نهائي ولا تُفعَّل الوجهة. أعد الأمر نفسه باستخدام الإيصال المحفوظ؛ لا تُعد إنشاء المدرسة ولا تحذف العلامة. المصدر المشغَّل يدويًا خارج خدمة SchoolSetup غير مدعوم بإجراء الإيقاف التلقائي هذا، ويُرفض بدل تخمين ملكية عملياته.

5. **تفعيل الوجهة:** فعّل قاعدة الوجهة بواسطة `migration508.py activate` وإيصال `source-retired508`، مع `--bridge-target /var/lib/school508/bridge`. يفحص التفعيل نسخة bootstrap الأصلية المربوطة بالتصدير، ويبقي قاعدة الوجهة غير قابلة للكتابة عند اختلافها أو فقدها. ثم ثبّت إيصالات تفعيل الجسر:

   ```bash
   python3 bridge_relocation508.py activate \
     --target /var/lib/school508/bridge \
     --retirement /var/private-transfer/source-retired508.json \
     --active /var/private-transfer/destination-active508.json \
     --identity /var/private-transfer/destination-identity.private.json
   python3 bridge_relocation508.py verify-active --target /var/lib/school508/bridge
   ```

   التفعيل لا يبدأ عملية من تلقاء نفسه. النسخة الناقصة أو إيصال من مدرسة/نقل آخر أو إعداد تغيّر بعد التجهيز يُرفض. إعادة الأمر بإيصالات مطابقة تستكمل انقطاع الكتابة المحلي، دون استبدال ملف مختلف.

## تشغيل Ubuntu بصورة مستمرة

استخدم بناء Linux للجسر من مصدر `Tools/Hybrid435/bridge` نفسه. شغّل API الجديد على `127.0.0.1:6153` مع قاعدة الوجهة عبر `run-api` ووحدة API الموجودة في `MIGRATION_AR.md`؛ الحارس يربط `SCHOOL_BOOTSTRAP_KEY_FILE` بالسرّ الأصلي في مجلد الجسر كل مرة. لا تولّد سراً بديلاً عند النقل. ثم شغّل الجسر عبر الحارس:

```bash
python3 bridge_relocation508.py run --target /var/lib/school508/bridge --bridge /opt/school508/app/school-bridge
```

يتحقق الحارس من جميع الإيصالات والبصمات في كل بدء، ثم ينفّذ الجسر `local`. مثال وحدة systemd يجب ضبط اسم خدمة API ومساراتها وفق تثبيت الوجهة الفعلي:

```ini
[Unit]
Description=Existing school bridge after verified migration 508
After=network-online.target school508-api.service
Requires=school508-api.service

[Service]
Type=simple
User=school508
Group=school508
WorkingDirectory=/var/lib/school508/bridge
ExecStart=/opt/school508/venv/bin/python /opt/school508/deploy/bridge_relocation508.py run --target /var/lib/school508/bridge --bridge /opt/school508/app/school-bridge
Restart=on-failure
RestartSec=10
UMask=0077
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

امنح حساب خدمة الجسر وحده قراءة مجلد الجسر الخاص، مع بقاء شيفرة الأدوات والملف التنفيذي تحت ملكية المشغّل الإداري. لا يحتاج الحارس مفتاح المشغّل الخاص وقت التشغيل؛ يعتمد على الإيصالات المثبتة في المجلد المحمي. احتفظ بالـ reverse proxy وشهادة HTTPS العامة على الاسم الأصلي، واختبر `/hybrid435/<SCHOOL>/identity` ثم مزامنة فعلية من جهاز موجود وجهاز جديد مخوّل. الهوية يجب أن تعرض السلطة والمدرسة الأصليتين ودور `relay`، وليس نسخة سحابية ثانية.

إذا كان حساب الخدمة الذي جهّزه مسؤول Ubuntu هو `school508` وكانت المسارات كما في المثال، افحص التفعيل أولًا ثم غيّر ملكية ملفات مجلد الجسر الجديد المحددة فقط. لا تنقل مفتاح مشغّل النقل الخاص إلى حساب الخدمة:

```bash
python3 /opt/school508/deploy/bridge_relocation508.py verify-active --target /var/lib/school508/bridge
bridge_home508=/var/lib/school508/bridge
bridge_files508=(server-cert.pem server-key.pem peer-secret.private bootstrap.private school-connection.public.json local-host.json destination-verified.receipt.json bridge-staged.receipt.json source-retired.receipt.json destination-active.receipt.json bridge-active.receipt.json)
sudo chown school508:school508 -- "$bridge_home508"
sudo chmod 0700 -- "$bridge_home508"
for bridge_file508 in "${bridge_files508[@]}"; do
  sudo chown school508:school508 -- "$bridge_home508/$bridge_file508"
  sudo chmod 0600 -- "$bridge_home508/$bridge_file508"
done
sudo -u school508 /opt/school508/venv/bin/python /opt/school508/deploy/bridge_relocation508.py verify-active --target "$bridge_home508"
```

بعد نجاح التحقق الأخير احفظ الوحدة باسم `school508-bridge.service` داخل `/etc/systemd/system` وفق مساراتك، ثم نفّذ `sudo systemctl daemon-reload` و`sudo systemctl enable --now school508-bridge.service`. يُنفّذ ذلك على الوجهة فقط وبعد تفعيل قاعدة البيانات؛ لا تحتوي هذه الأوامر تغييرًا في DNS أو الوكيل العام. إذا فشل فحص الحارس تحت حساب الخدمة، عالج المسار أو الصلاحيات ولا تشغّل الملف التنفيذي مباشرةً لتجاوز الفحص.

بعد أول كتابة في الوجهة، لا تُعِد تشغيل نسخة قاعدة المصدر القديمة. الرجوع يحتاج عملية نقل معاكسة موثّقة من البيانات الأحدث. لا يُغيّر هذا الدليل الخادم العامل تلقائيًا.

## سياسة دخول جهاز جديد على Windows 508

التثبيت المحلي الجديد يضع `credentialFirstLogin508Enabled: true` في `host.json`. الخدمة والمشغّل التفاعلي يمرران القيمة إلى الخادم. غياب الخاصية في تثبيت قديم يحافظ على سياسته السابقة؛ لا تُضاف إليه تلقائيًا. يستطيع المشغّل المخوّل، بعد نسخ ملف الإعداد ومراجعته، إضافة قيمة JSON منطقية صريحة ثم إعادة تشغيل خدمة المدرسة المحددة. `false` يمنع سياسة 508، و`true` يسمح بها بعد تحقق الخادم من كلمة المرور، مع بقاء إلغاء الأجهزة وعزل المدارس نافذين. نقل المدرسة لا يبدّل هذه السياسة من تلقاء نفسه؛ إعداد `host.json` الأصلي محفوظ في الأرشيف الخاص ليُراجع عند إعداد API الوجهة.

## التحقق وحدوده

الاختبارات `Tests/Connection508/bridge_relocation.test.py` تستخدم شهادات ومفاتيح ومدارس مولّدة للاختبار فقط، وتغطي حفظ البايتات ورفض العبث وتعارض المدرسة والمسار والتفعيل المبكر، وتعطل الإيقاف واستئنافه. بديل خدمة Windows في هذه الاختبارات موجود في Python فقط، وليس خيارًا في CLI. اختبار `Tests/Connection508/Startup` يتحقق من حاجز بدء الخدمة دون لمس خدمة حقيقية. نجاح هذه الاختبارات لا يثبت أن DNS أو النفق أو الخدمة الفعلية في بيئة المدرسة جرى نقلها؛ يلزم اختبارها أثناء التنفيذ المصرّح به على الجهازين.
