خادم مزامنة نظام إدارة المدارس 524 / 13.10.332

مدرسة قائمة على Ubuntu x64
فك الضغط في مجلد جديد وادخل إلى SchoolManagement.SyncApi-524-linux-x64.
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

تحديث 524 المالي
حدّث الخادم قبل استخدام تسويات الانسحاب الجديدة. يعيد الخادم التحقق من القيود اليدوية وعكسها والتسوية من بياناتها الأصلية، ولا يحذف المرفوضات أو بيانات المدارس. تفاصيل السياسات في FINANCE524_AR.md ضمن السورس الكامل.
