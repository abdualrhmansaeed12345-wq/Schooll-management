/* Remove public help/privacy/account-deletion shortcuts requested for the customer UI. Financial record deletion is not touched. */
(function(w,d){'use strict';if(w.SchoolUiCleanup250)return;let queued=false;
const exact=new Set(['المساعدة','مساعدة','الخصوصية','سياسة الخصوصية','حذف حسابي','حذف الحساب والبيانات','طلب حذف حسابي']);
function remove(){queued=false;d.querySelectorAll('[data-entry-help],[data-rs-open],a[href*="privacy" i],button[aria-label*="الخصوصية"],a[aria-label*="الخصوصية"]').forEach(x=>x.remove());
 for(const el of d.querySelectorAll('button,a,[role="button"]')){const t=String(el.textContent||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ');if(exact.has(t))el.remove();}
}
function schedule(){if(!queued){queued=true;setTimeout(remove,100);}}
function install(){remove();new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true});}
w.SchoolUiCleanup250={refresh:remove};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
