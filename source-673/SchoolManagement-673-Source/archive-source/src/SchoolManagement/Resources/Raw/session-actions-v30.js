(function(w,d){
  'use strict';
  function call(kind){const api=w.SchoolV1393Targeted;if(api&&typeof api[kind]==='function')return api[kind]();if(typeof w.logoutToLogin==='function')return w.logoutToLogin(kind==='relogin',kind==='relogin');w.SchoolV1393Targeted?.logoutToLogin?.(kind==='relogin');}
  // Session actions are intentionally kept in the side menu only.  The old
  // topbar copy caused duplicate logout/re-login controls on every screen.
  function install(){d.getElementById('v30SessionActions')?.remove();}
  d.addEventListener('click',e=>{const b=e.target.closest('[data-v30-session]');if(b){e.preventDefault();call(b.dataset.v30Session);}});new MutationObserver(install).observe(d.body,{childList:true});install();
})(window,document);
