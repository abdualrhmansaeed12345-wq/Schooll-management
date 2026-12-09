# بيانات العناوين 534

الإضافة اختيارية من شاشة الدول والعناوين، وتحافظ على المعرفات والأسماء السابقة. تقبل التعاريف اليدوية المخولة، ولا تستورد جداول غير موثقة أو تنشئ قرى بالاستنتاج.

- اليمن: بيانات CSO المنشورة بواسطة OCHA/HDX، مراجعة 2024-12-23، ترخيص CC BY-IGO. النطاق 22 محافظة و335 مديرية، دون سجل كامل للعزل والقرى.
- السعودية: أسماء وعلاقات المحافظات والمراكز من سعوديبيديا/وزارة الإعلام. النطاق 13 منطقة و154 محافظة أو مقر منطقة و1524 مركزًا؛ مقرات المناطق مميزة بنوع city. لا يمثل ذلك تعدادًا مكتملًا للمدن والقرى والهجر. جميع الروابط والنطاق محفوظة داخل geography-catalog534.js ولقطات الجداول في snapshots.

لإعادة التوليد: نزّل ملف اليمن من رابط المصدر المحفوظ في hdx-metadata.json إلى مجلد مستقل باسم yem_admin_boundaries.xlsx؛ يتحقق build_catalog.py من SHA256 الثابت 85864561186541e44df7b55a4ef6725e4de40175881d5ce162eac8b9e9577135. ضع saudi-governorates.json في saudi/tables.json وsaudi-centers.json في saudi/centers.json، وضع hdx-metadata.json في المجلد نفسه. يتطلب Python وopenpyxl.

```sh
python3 Tools/Geography534/build_catalog.py --input /path/to/reviewed-input --output Resources/Raw/geography-catalog534.js
node Tools/LocalValidation512/generate.cjs
node --test Tests/Update534/geography.test.cjs
```

التحديثات المستقبلية للحدود أو نقل المناطق تحتاج مراجعة بشرية؛ إعادة استيراد هذه النسخة لا تنقل منطقة مستخدمة ولا تعيد تفعيل تقسيم عطله المستخدم.
