(function(w,d){
 'use strict';
 const removeTopActions=()=>{
   d.querySelectorAll('#v1393tPortalLogout,#v30SessionActions,.topbar [data-sn-logout],.topbar [data-sn-relogin]').forEach(x=>x.remove());
   d.querySelectorAll('.topbar button').forEach(x=>{
     const text=String(x.textContent||'').trim(),code=String(x.getAttribute('onclick')||'');
     if(/تسجيل\s*الخروج|إعادة\s*الدخول|خروج/.test(text)||/logout|relogin|exitSession/i.test(code))x.remove();
   });
 };
 removeTopActions();
 new MutationObserver(removeTopActions).observe(d.body,{childList:true});
 w.SchoolSessionTopCleanup={removeTopActions};
})(window,document);
