/* Generic activity logging only. Domain decisions, financial provenance,
   operation identities and synchronization receipts keep their own required logs. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.SchoolAuditPolicy390=api;})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 const normalized=value=>String(value||'').replace(/[\s_-]/g,'').toLowerCase();
 const roles=new Set(['admin','manager','schoolmanager','viceprincipal','deputy','assistantmanager','accountant','cashier','controller','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه','وكيل','وكيلالمدرسة','وكيلالمدرسه','نائبمدير','محاسب','أمينالصندوق','امينالصندوق','رئيسالكنترول']);
 function shouldRecord(actor,action,entity=''){
  const text=String(action||'')+' '+String(entity||'');
  if(/إزالة|ازالة|إلغاء|الغاء|حظر|إيقاف|ايقاف|تغيير.?دور|تغيير.?حساب|تحويل|مخزون|نسخ.?احتياط|استيراد|تصدير|disable|block|cancel|transfer|inventory|backup|import|export/i.test(text))return true;
  if(/حذف|مسح|إتلاف|اتلاف|أرشف|ارشف|استعاد|صلاحي|كلمة.{0,3}مرور|بيانات.{0,3}دخول|رمز.?الأمان|رمز.?الامان|رمز.?المدرسة|فك.?ارتباط|فك.?جهاز|إنهاء.?جلس|انهاء.?جلس|إقفال|اقفال|إغلاق|اغلاق|فتح.?درج|فتح.?سنة|ترحيل|اعتماد|نشر.?درج|رفض|سند|صرف|قبض|راتب|رواتب|خصم|دفعة|دفعه|فاتور|تسوي|رصيد|delete|remove|archive|restore|permission|password|credential|token|revoke|terminate|close|reopen|approve|reject|voucher|salary|payment|invoice|journal|balance/i.test(text))return true;
  if(/تسجيل.?دخول|تسجيل.?خروج|تحديث.?واجهة|تهيئة.?واجهة|مزامنة.?ناجحة|تنقل|navigation|heartbeat|render|login|logout/i.test(text))return false;
  return !!actor&&(actor.isFullAdmin===true||roles.has(normalized(actor.role)));
 }
 return {shouldRecord};
});
