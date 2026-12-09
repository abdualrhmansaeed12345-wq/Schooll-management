(function(w,d){
 'use strict';
 const STYLE_ID='school-login-responsive-style';
 w.schoolRefreshProductTitle719?.();
 const q=(s,r=d)=>r?.querySelector(s);
 function removeRoleTabs(){
  const login=q('#loginView');
  if(!login)return;
  // Keep the live login shell; only remove the role choices requested for this screen.
  login.querySelectorAll('.sp-login-roles').forEach(list=>list.remove());
  login.querySelectorAll('.sd-login-roles').forEach(list=>{
   const section=list.closest('section');
   if(section&&section!==login&&!section.classList.contains('sp-login-brand-panel'))section.remove();
   else list.remove();
  });
  login.querySelectorAll('.sd-login-caption,#sdRoleLoginHint').forEach(x=>x.remove());
 }
 function injectStyle(){
  if(q('#'+STYLE_ID))return;
  const style=d.createElement('style');style.id=STYLE_ID;
  style.textContent=[
   'html,body{min-width:0;min-height:100%;overflow-x:hidden}',
   'body.sp-login-modern #loginView{width:100%;min-width:0;min-height:100vh!important;min-height:100svh!important;min-height:100dvh!important;height:auto!important;overflow-x:hidden!important;overflow-y:auto!important;align-items:center!important;justify-content:center!important;padding:12px max(10px,env(safe-area-inset-right,0px)) max(12px,env(safe-area-inset-bottom,0px)) max(10px,env(safe-area-inset-left,0px))!important}',
   '#spLoginPanel{width:min(100%,1020px);max-height:calc(100dvh - 24px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain}',
   '#spLoginPanel .sd-login-roles,#spLoginPanel .sp-login-roles,#spLoginPanel .sd-login-caption,#spRoleLoginHint{display:none!important}',
   '@media(max-width:680px){#spLoginPanel{width:100%;max-width:430px;max-height:none;border-radius:18px}#spLoginPanel .sp-login-brand-panel{padding:clamp(14px,4vw,22px) clamp(15px,5vw,24px)!important;gap:0!important}#spLoginPanel .sp-login-form-panel{padding:clamp(16px,5vw,24px)!important}#spLoginPanel .sp-login-form-panel h2{font-size:clamp(20px,6vw,24px)!important}#spLoginPanel .sp-form input:not([type=checkbox]){min-height:44px;height:44px;font-size:16px}#spLoginPanel .sp-login-actions{grid-template-columns:1fr;gap:8px}#spLoginPanel .sp-login-actions button{min-height:46px;font-size:14px}}',
   '@media(max-width:380px){body.sp-login-modern #loginView{padding-top:8px!important;padding-bottom:8px!important}#spLoginPanel .sp-login-brand-panel{padding:12px 14px!important}#spLoginPanel .sp-login-brand-panel .sp-crest{width:38px;height:43px}#spLoginPanel .sp-login-brand-panel h1{font-size:18px!important}#spLoginPanel .sp-login-form-panel{padding:14px!important}#spLoginPanel .sp-login-footer{font-size:9px}}',
   '@media(orientation:landscape) and (max-height:560px){body.sp-login-modern #loginView{align-items:flex-start!important;padding-top:8px!important;padding-bottom:8px!important}#spLoginPanel{max-height:calc(100dvh - 16px);overflow-y:auto}#spLoginPanel .sp-login-brand-panel{padding:10px 16px!important}#spLoginPanel .sp-login-form-panel{padding:12px 16px!important}#spLoginPanel .sp-login-illustration{display:none!important}}'
  ].join('\n');
  d.head.appendChild(style);
 }
 function apply(){injectStyle();removeRoleTabs();}
 function start(){apply();}
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window,document);
