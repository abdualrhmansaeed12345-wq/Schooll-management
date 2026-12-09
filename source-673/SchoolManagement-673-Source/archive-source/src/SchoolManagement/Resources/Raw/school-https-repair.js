/* One read-only check of the exact saved HTTPS service; no discovery, alternate host or upload. */
(function(w,d){'use strict';let task=null;
const config=()=>w.SchoolSyncProfileCore.config(w.db);
function status(text){w.SchoolSchoolSetup?.setStatus('test',text);}
async function perform(){
 if(!w.SchoolSetupCore.manager(w.currentUser)||w.SchoolEntryIsolation?.demo)throw Error('الفحص متاح لإدارة المدرسة، وليس للتجربة.');
 const db=w.db,user=w.currentUser,profile=config(),endpoint=w.SchoolConnectionCore.endpoint(profile.endpoint),started=Date.now();
 status('جارٍ اختبار الرابط المحفوظ فقط… قد يستغرق الفحص حتى 40 ثانية؛ لا تُرفع بيانات أثناءه.');
 const result=await w.SchoolFastHealth.check(endpoint);
 if(w.db!==db||w.currentUser!==user||!w.SchoolSyncProfileCore.equivalent(config(),profile))throw Error('تغيرت الإعدادات أثناء الفحص؛ لم تُحفظ نتيجة الرابط القديم.');
 w.SchoolSyncProvider412?.assertHealth(endpoint,result);
 w.SchoolReliableSync?.observe?.(endpoint,result);
 const before={...db.settings};
 try{db.settings.syncValidatedAt=new Date().toISOString();db.settings.syncValidatedEndpoint=endpoint;
  if(w.saveDb('حفظ نتيجة اختبار اتصال المدرسة دون رفع سجلات')===false)throw Error('استجابت الخدمة، لكن تعذر حفظ نتيجة الفحص على الجهاز.');
 }catch(error){db.settings=before;throw error;}
 w.SchoolSyncCenter?.rememberForm();
 status('نجح اختبار الاتصال خلال '+((Date.now()-started)/1000).toFixed(1)+' ثانية. لم تُنشأ مساحة ولم تُرفع بيانات.');
 return result;
}
function test(){if(task)return task;task=perform().catch(error=>{status((error.message||'لم ينجح اختبار الاتصال.')+' الرابط المحفوظ لم يتغير.');throw error;}).finally(()=>{task=null;});return task;}
w.SchoolConnectionRepair={test,ensureSaved:test,health:value=>w.SchoolFastHealth.check(value)};
})(window,document);
