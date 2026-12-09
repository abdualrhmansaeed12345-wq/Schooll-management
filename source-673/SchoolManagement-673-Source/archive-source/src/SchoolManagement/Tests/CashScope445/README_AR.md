# فحص قراءة جلسة الصندوق445

الملفات هنا تختبر الحارس المترجم وإسقاط الحقول والمحرك الفعلي، ببيانات صناعية فقط. لا تشغّل Program أو ScopeRead على قاعدة مدرسة حقيقية. يتطلب فحص الحجم تجهيز عينة تاريخ الخمس سنوات وأصول عملياتها عبر أدوات Sync445 الصناعية؛ ملفات العينة ليست بيانات منتج ولا تدخل حزمة المصدر.

رتّب التشغيل كما يلي، من جذر المشروع، مع استبدال مسار Backend ببناء متحقق:

```powershell
$schoolRoot445 = (Get-Location).Path
$cashBackend445 = Join-Path $schoolRoot445 'artifacts/Build435/BackendWindows-Sync445-HistoryQA6/Backend'
dotnet run --project Tests/CashScope445/CashScope445.csproj -c Release -- $schoolRoot445 $cashBackend445
node --test Tests/CashScope445/core-equivalence.test.cjs
node Tests/CashScope445/generate-native-cases.cjs
dotnet run --project Tests/CashScope445/NativeReplay445.csproj -c Release "-p:CashBackend445=$cashBackend445" -- $schoolRoot445 $cashBackend445
```

للعمل المتزامن، عيّن مجلدات BaseIntermediateOutputPath وMSBuildProjectExtensionsPath وBaseOutputPath مستقلة لكل مشروع. NativeReplay ينسخ ملفات BusinessRules من بناء Backend المحدد؛ لا يستبدل محركه بمحرك اختباري.

Program يشغّل الحارس وإسقاط الصفوف الفعليين عبر reflection، ويحفظ خريطة الحقول وعينة مسقطة تحت artifacts/Sync445. فحص Node يقارن جميع حقول الجلسة وتدقيقي الفتح/الإقفال، وأرصدة بلا سنة/بسنة/بتاريخ، وروابط السندات القديمة والقيود العكسية. NativeReplay يثبت القبول والرفض مع حدود المحرك القائمة320MiB/12s، ويحفظ تقريره CASH_NATIVE_COMPILED445.json. لا يمثل أي منها ACK أو نجاح عملية المدرسة؛ ذلك يحتاج HTTP لنفس الأصل ثم retry/status/download مستقل.

ScopeRead445 وملفا مشروعه قياس SQL صناعي مستقل يملكه مسار HTTP QA. لا تشغّله أثناء قياس Native أو خدمة أخرى على المنافذ5353/5355 دون تنسيق.
