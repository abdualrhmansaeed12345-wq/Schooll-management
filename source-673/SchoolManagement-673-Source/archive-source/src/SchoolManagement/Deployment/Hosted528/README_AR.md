خادم مزامنة نظام إدارة المدارس 528 / 13.10.336

مدرسة قائمة على Ubuntu x64
فك الضغط في مجلد جديد وادخل إلى SchoolManagement.SyncApi-528-linux-x64.
تحقق من أن اسم خدمة المثيل هو نفسه في أوامر التحديث. المثال أدناه للاسم الافتراضي.

python3 deploy/verify-package.py --runtime linux-x64
sudo python3 deploy/update-ubuntu.py --service school-hosted-sync492.service --package "$PWD" --check
sudo python3 deploy/update-ubuntu.py --service school-hosted-sync492.service --package "$PWD" --apply

المحدّث يأخذ نسخة احتياطية ويتحقق من جاهزية الخدمة. احتفظ بقاعدة البيانات وهوية المدرسة وعنوانها الحالي.

خادم جديد على Ubuntu 24.04 أو 26.04 x64
وجّه نطاق المدرسة إلى عنوان الخادم. استبدل schools.YOUR-DOMAIN.com بالنطاق الفعلي في الأوامر.

python3 deploy/verify-package.py --runtime linux-x64
sudo bash deploy/install-ubuntu.sh schools.YOUR-DOMAIN.com
sudo certbot --nginx -d schools.YOUR-DOMAIN.com
python3 deploy/check-https.py https://schools.YOUR-DOMAIN.com/api/sync
sudo bash /opt/school-hosted-sync492/deploy/issue-invite-ubuntu.sh

استخدم عنوان HTTPS كاملاً في حقل المزامنة في التطبيق. أدخل الدعوة عند تهيئة المدرسة على الخادم الجديد. دليل التحديث والنسخ الاحتياطي والنقل في deploy/README_AR.md.

تحديث 528
يشمل إصلاح التهيئة الأولى وأوقات الحصص، وتنزيل نسخة كاملة موثقة، وحماية سجل التدقيق، وتصحيح الجنس والشعبة بإجراء إداري موثق، وهوية صفوف السنة المنسوخة وأرصدة الموظفين عند الإقفال.
حدّث الخدمة القائمة بهذا الملف ثم التطبيق من الإصدار نفسه. لا تحذف قاعدة البيانات أو هوية المدرسة أو طابور العمليات. العمليات المرفوضة السابقة تبقى محفوظة وتُفحص بياناتها الأصلية؛ تنزيل نسخة ليس إقراراً بتنفيذها.
رمز المدرسة المختصر يعمل بعد معرفة عنوان خدمة المدرسة مرة واحدة على الجهاز. الخادم المستقل الجديد يحتاج بطاقة تهيئة أو عنواناً معتمداً، ولا يتضمن التطبيق موقع استضافة ثابتاً.
