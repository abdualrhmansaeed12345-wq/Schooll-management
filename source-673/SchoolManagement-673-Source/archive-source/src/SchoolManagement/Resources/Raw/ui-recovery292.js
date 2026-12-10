(function(w,d){
'use strict';if(w.SchoolUiRecovery292)return;
let last='',timer=0;
const clean=v=>String(v||'').replace(/https?:\/\/\S+/g,'[link]').slice(0,220);
function visible(el){return !!el&&!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none';}
function message(){return last?'تعذر إكمال الشاشة: '+clean(last):'تعذر إكمال الشاشة الحالية. بياناتك المحلية لم تُحذف.';}
function render(){
 const login=d.getElementById('loginView'),shell=d.getElementById('shellView'),content=d.getElementById('content');
 if(visible(login))return false;const portal=d.getElementById('schoolPortal');if(visible(portal)&&String(portal.innerHTML||'').trim())return false;
 if(visible(shell)&&content&&!String(content.innerHTML||'').trim()){
  content.innerHTML='<section class="ui292-recovery" role="alert"><h2>تعذر فتح الشاشة</h2><p>'+message().replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</p><div><button type="button" data-ui292-home>العودة للوحة التحكم</button><button type="button" data-ui292-retry>إعادة فتح الشاشة</button></div></section>';return true;
 }
 if(!visible(login)&&!visible(shell)&&d.body&&!d.getElementById('ui292RecoveryOverlay')){
  const box=d.createElement('div');box.id='ui292RecoveryOverlay';box.className='ui292-recovery-overlay';box.innerHTML='<section class="ui292-recovery" role="alert"><h2>الواجهة غير جاهزة</h2><p>'+message().replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</p><button type="button" data-ui292-home>فتح لوحة التحكم</button></section>';d.body.appendChild(box);return true;
 }return false;
}
function schedule(msg){if(msg)last=msg;clearTimeout(timer);timer=setTimeout(render,220);}
w.addEventListener('error',e=>schedule(e?.error?.message||e?.message||'خطأ غير متوقع في الواجهة'));
w.addEventListener('unhandledrejection',e=>schedule(e?.reason?.message||e?.reason||'تعذر إكمال عملية في الواجهة'));
d.addEventListener('click',e=>{if(e.target.closest('[data-ui292-home]')){e.preventDefault();d.getElementById('ui292RecoveryOverlay')?.remove();try{if(w.currentUser&&w.SchoolPortalCore?.isPortal?.(w.currentUser)){w.SchoolPortal?.show?.('home');return;}if(!w.currentUser){d.getElementById('loginView')?.classList.remove('hidden');d.getElementById('shellView')?.classList.add('hidden');return;}if(typeof w.go==='function')w.go('dashboard');else w.SchoolV1393Revision?.go?.('dashboard');}catch(err){last=err.message||String(err);render();}}if(e.target.closest('[data-ui292-retry]')){e.preventDefault();const page=w.SchoolBack?.inspect?.().current?.route||'dashboard';try{if(typeof w.go==='function')w.go(page==='dashboard'?'dashboard':page);else w.SchoolV1393Revision?.go?.('dashboard');}catch(err){last=err.message||String(err);render();}}},true);
const s=d.createElement('style');s.textContent='.ui292-recovery-overlay{position:fixed;inset:0;z-index:2147483000;background:#f5f8fb;display:grid;place-items:center;padding:20px}.ui292-recovery{max-width:620px;margin:20px auto;padding:22px;border:1px solid #d7e2ea;border-radius:18px;background:#fff;color:#173b5d;box-shadow:0 16px 45px #173b5d18}.ui292-recovery h2{margin-top:0}.ui292-recovery div{display:flex;gap:8px;flex-wrap:wrap}.ui292-recovery button{border:0;border-radius:10px;padding:10px 14px;background:#087d8b;color:#fff}';d.head.appendChild(s);
w.SchoolUiRecovery292={render,schedule,state:()=>({last})};
})(window,document);
