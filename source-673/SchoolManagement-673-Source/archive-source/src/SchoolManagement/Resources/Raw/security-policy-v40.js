(function(w,d){
  'use strict';
  if(w.SchoolSecurityPolicyV40)return;
  const D=()=>w.db||{};
  const otpEnabled=()=>D().settings?.loginOtpEnabled!==false;
  const eligible=u=>['student','طالب','parent','وليالأمر','وليالامر','teacher','معلم','classhead','رئيسفصل'].includes(String(u?.role||u?.type||'').toLowerCase().replace(/[\s_\-]/g,''));
  const patchOtp=()=>{
    const api=w.SchoolFirstLoginOtp;
    if(!api||api.__v40){return;}
    const old=api.requires;
    api.requires=u=>otpEnabled()&&(typeof old==='function'?old(u):eligible(u)&&u?.firstLoginPhoneVerified!==true);
    api.__v40=true;
  };
  // يعرض SchoolSettings هذا الإعداد ويحفظه داخل تبويب "التسجيل والحسابات" فقط.
  // نحذف أي بطاقة متبقية من إصدار قديم حتى لا تظهر في الصفحة الرئيسية.
  const removeDashboardCard=()=>d.getElementById('v40LoginSecurity')?.remove();
  const render=()=>{removeDashboardCard();patchOtp();};
  const obs=new MutationObserver(render);
  const start=()=>{render();const root=d.getElementById('content')||d.body;if(root)obs.observe(root,{childList:true});};
  if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start);else start();
  w.SchoolSecurityPolicyV40={otpEnabled,eligible,render};
})(window,document);
