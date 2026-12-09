# اختبار مدرسة من ست سنوات

تبدأ مدرسة الآفاق التجريبية في 2023/2024 وتنهي 2028/2029. يستعمل المولد محركات التسجيل والدرجات والحضور والحسابات والمخزون وإقفال السنة في التطبيق 718. يولّد معرفات وكلمات مرور جديدة في كل تشغيل. العمليات التاريخية تتم بساعات افتراضية داخل عملية الاختبار. ملف المدرسة المستعاد في مجلد منفصل شرط لاختبار فتح المدير.

نفّذ الأوامر من مجلد مشروع SchoolManagement على جهاز تطوير ذي ذاكرة كافية. يلزم Node.js 22 أو أحدث، وPython 3.11 أو أحدث مع Pillow، و.NET 10. يشترط اختبار الخادم نسخة من منشورات Sync API المطابقة للسورس ومجلد PostgreSQL يتضمن bin وlib وshare واعتماداته. واجهة الاختبار تحتاج Playwright وChromium. اختر مجلد عمل تجريبيًا جديدًا فقط.

```bash
set -eu
umask 077
qa_dir="$(mktemp -d)"
test_dir=Tests/SixYearSchool
python3 "$test_dir/media.py" "$qa_dir/media" 1300
SCHOOL_COMPLETE_ACADEMICS=1 SCHOOL_RESUMABLE=1 node --max-old-space-size=5000 "$test_dir/school.cjs" "$qa_dir/school" "$qa_dir/media"
python3 "$test_dir/import-files.py" "$qa_dir/school" "$qa_dir/media" "$qa_dir/School-Imports.zip"
node "$test_dir/onboard.cjs" prepare "$qa_dir/school"
```

لتوثيق المدرسة في الخادم التجريبي حدد PG_QA كمسار مجلد PostgreSQL وSYNC_QA كمسار الملف التنفيذي SchoolManagement.SyncApi. ينشئ hosted.py قاعدة فارغة محليًا بمستخدم مخصص، ويشغّل خادم TLS على loopback ويزيل مجلده المؤقت بعد التحقق. نفّذه تحت مستخدم عادي يسمح له PostgreSQL بتشغيل initdb.

```bash
scope=(--pg "$PG_QA" --server "$SYNC_QA" --source ServerV2/SchoolManagement.SyncApi --credentials "$qa_dir/school/credentials.json" --stats "$qa_dir/school/annual-stats.json")
python3 "$test_dir/hosted.py" "${scope[@]}" --backup "$qa_dir/original.smedb" --register "$qa_dir/school/owner-for-registration.json" --output "$qa_dir/registration"
node "$test_dir/onboard.cjs" apply "$qa_dir/school" "$qa_dir/registration/registration.json"
dotnet run --project "$test_dir/Native/Native.csproj" -c Release -- "$qa_dir/school/school-linked.json" "$qa_dir/school/credentials.json" "$qa_dir/restored"
python3 "$test_dir/hosted.py" "${scope[@]}" --backup "$qa_dir/restored/School-Six-Year.smedb" --output "$qa_dir/server-result"
node "$test_dir/after-restore.cjs" "$qa_dir/restored/restored-for-ui.json" "$qa_dir/after-restore.json"
node "$test_dir/ui.cjs" "$qa_dir/restored" "$qa_dir/school/credentials.json" "$qa_dir/screen" --survey
node --test "$test_dir/rosters.test.cjs" Tests/Update574/recovery-login.test.cjs Tests/Update647/year-registration-policy.test.cjs Tests/Update674/academic-only.test.cjs
```

يتحقق برنامج Native من كلمة مرور المدير ورمز المدرسة، ويكتب الأرشيف الأصلي من SQLite، ويستعيده إلى مساحة جديدة ثم يطابق البصمة. يختبر الخادم استئناف الرفع بعد إعادة التشغيل، والمعاينة قبل التنفيذ، والاعتماد غير المكرر، والمرفقات ودخول المدير. يقرأ اختبار المتصفح ملف بدء التشغيل من النسخة التي أعاد التطبيق فتحها. تحتاج نافذة اختيار الملف والطابعة والجهاز المصرح به إلى اختبار مستقل على الجهاز المستهدف.

تحتوي credentials.json وaccounts.jsonl على أسرار المدرسة التجريبية بنص واضح لأغراض التشغيل المحلي. احتفظ بالمجلد الخاص خارج المستودع. ملحقات PNG وثائق مدرسية اصطناعية تحمل كلمة «تجريبي».

يقبل برنامج Native أيضًا ملف .smedb موجودًا مكان school-linked.json، ويعيد فتحه في مجلد تجريبي جديد مع أساس SQLite للتحقق من بدء الواجهة.
