/* Restore the same visual position after in-place save/edit/delete; never fight real navigation. */
(function(w,d){'use strict';if(w.SchoolViewport250)return;let pending=null,timer=0;
const action=/حفظ|إضافة|اضافة|تعديل|حذف|إلغاء|الغاء|ترحيل|اعتماد|save|add|edit|delete|remove|cancel|post/i;
const navigation=/الرئيسية|فتح|مركز|رجوع|التالي|السابق|بحث|تقرير|طباعة|تصدير|home|route|nav|tab/i;
function route(){return String(w.SchoolDesign?.currentRoute?.()||d.getElementById('headerTitle')?.textContent||'').trim();}
function identity(el){const row=el.closest('[data-id],tr[data-id],[data-record],[data-v12-class-delete]');if(!row)return'';return String(row.dataset.id||row.dataset.record||row.dataset.v12ClassDelete||'');}
function keyFor(id){if(!id)return null;return [...d.querySelectorAll('[data-id],tr[data-id],[data-record],[data-v12-class-delete]')].find(x=>String(x.dataset.id||x.dataset.record||x.dataset.v12ClassDelete||'')===id)||null;}
function internalTab(el){const content=d.getElementById('content');if(!content?.contains(el)||el.closest('#drawer,#topNav,.pt-family-finance-launcher'))return false;if(el.matches('[role="tab"],[aria-selected]')||el.closest('[role="tablist"]'))return true;return Object.keys(el.dataset||{}).some(key=>/(tab|range|shift|move)$/i.test(key));}
function capture(el){const visualTab=internalTab(el),text=[el.textContent,el.title,el.getAttribute('aria-label'),el.dataset?.sw,el.dataset?.sf,el.dataset?.v12].filter(Boolean).join(' ');if(!visualTab&&(!action.test(text)||navigation.test(text)||el.closest('nav,[role=tablist]')))return;pending={route:route(),y:w.scrollY,x:w.scrollX,id:visualTab?'':identity(el),at:Date.now()};}
function restore(){timer=0;if(!pending)return;const age=Date.now()-pending.at;if(age>5000){pending=null;return;}if(route()!==pending.route){pending=null;return;}if(d.querySelector('.sw-dialog:not([hidden]),.v12-modal:not([hidden]),[role=dialog]:not([hidden])'))return;const target=keyFor(pending.id);if(target){target.scrollIntoView({block:'center',inline:'nearest'});}else w.scrollTo(pending.x,pending.y);pending=null;}
function schedule(){clearTimeout(timer);if(pending)timer=setTimeout(restore,100);}
d.addEventListener('pointerdown',e=>{const el=e.target.closest('button,[role=button]');if(el)capture(el);},true);
d.addEventListener('click',e=>{const el=e.target.closest('button,[role=button]');if(el&&!pending)capture(el);},true);
new MutationObserver(records=>{if(pending&&records.some(x=>x.type==='childList'))schedule();}).observe(d.getElementById('content')||d.body,{childList:true,subtree:true});
// A deliberate user scroll takes precedence over a delayed post-render restore.
d.addEventListener('wheel',()=>{pending=null;clearTimeout(timer);},{capture:true,passive:true});
d.addEventListener('touchstart',()=>{pending=null;clearTimeout(timer);},{capture:true,passive:true});
d.addEventListener('pointerdown',e=>{if(!e.target.closest?.('button,[role=button]')){pending=null;clearTimeout(timer);}},{capture:true,passive:true});
d.addEventListener('school-sync-applied',schedule);d.addEventListener('focusout',schedule);
w.SchoolViewport250={capture,restore,state:()=>pending};
})(window,document);
