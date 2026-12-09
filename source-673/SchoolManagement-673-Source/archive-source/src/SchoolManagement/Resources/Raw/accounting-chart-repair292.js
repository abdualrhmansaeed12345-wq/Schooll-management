(function(w,d){
'use strict';
if(w.SchoolAccountingChartRepair292)return;
let running=false,queued=false;
const D=()=>w.db||{},U=()=>w.currentUser||{};
function management(){try{return !!w.SchoolWorkspaceCore?.admin?.(U());}catch(_){return false;}}
function projection(db){
 const v=db?.v12||{},accounts=Array.isArray(v.accounts)?v.accounts:[],lines=Array.isArray(v.journalLines)?v.journalLines:[],analytics=Array.isArray(v.ledger250?.analytics)?v.ledger250.analytics:[],funds=Array.isArray(db?.financialAccounts)?db.financialAccounts:[];
 return JSON.stringify({accounts:accounts.map(x=>[x.id,x.code,x.parentId,x.active,x.system]),lines:lines.map(x=>[x.id,x.accountId]),analytics:analytics.map(x=>[x.id,x.accountId]),funds:funds.map(x=>[x.id,x.type,x.glAccountId]),settings:[db?.settings?.receivableAccountId,db?.settings?.payableAccountId,db?.settings?.expenseAccountId,db?.settings?.revenueAccountId]});
}
function run(reason='فتح النظام'){
 if(running||w.__workspaceDemo===true||!management()||!w.SchoolAccountingV56Core||!D()?.settings)return false;
 running=true;try{
  const db=D(),before=projection(db);w.SchoolAccountingV56Core.init(db);w.SchoolLedger250?.init?.(db);const after=projection(db);
  if(before===after)return false;
  db.settings.accountingChartUnified292At=new Date().toISOString();db.settings.accountingChartUnified292Reason=String(reason||'').slice(0,120);
  if(typeof w.saveDb==='function'&&w.saveDb('توحيد الدليل المحاسبي وربط الحسابات المكررة والصناديق والبنوك')===false)throw Error('تعذر حفظ توحيد الدليل المحاسبي على الجهاز.');
  w.toast?.('تم توحيد الحسابات المكررة وربط الصناديق والبنوك دون حذف القيود التاريخية.');return true;
 }catch(error){w.toast?.('مراجعة الدليل المحاسبي: '+(error?.message||error));return false;}finally{running=false;}
}
function schedule(reason){if(queued)return;queued=true;setTimeout(()=>{queued=false;run(reason);},160);}
d.addEventListener('school:session',()=>schedule('تسجيل الدخول'));
d.addEventListener('school-sync-applied',()=>schedule('استقبال مزامنة'));
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',()=>schedule('تحميل النظام'),{once:true});else schedule('تحميل النظام');
w.SchoolAccountingChartRepair292={run,schedule};
})(window,document);
