(function(w,d){'use strict';
const q=(s,r=d)=>r.querySelector(s),esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=v=>String(v==null?'':v).toLocaleLowerCase('ar').replace(/[\u064B-\u065F\u0670]/g,'').trim();
const bindingContexts=new WeakMap();
function refreshCommandRows(){d.querySelectorAll('[data-v38-device-user]').forEach(row=>{const box=row.closest('#v1393rDeviceList'),context=box&&bindingContexts.get(box);if(!context||context.database!==w.db||context.actor!==w.currentUser)return;const op=w.SchoolDeviceRevocations326?.forTarget?.(row.dataset.v38DeviceUser),current=op&&(op.status!=='Acknowledged'||!context.knownAcknowledged.has(op.commandId)),status=q('[data-v38-command-status]',row),button=q('[data-v38-unbind]',row),badge=q('.v38-device-status',row);if(status)status.textContent=current?w.SchoolDeviceRevocations326?.statusText?.(op)||'':'';if(button)button.disabled=!!op&&op.status!=='Acknowledged';if(badge&&current){badge.textContent=op.status==='Acknowledged'?'أكد الخادم فك الارتباط':'بانتظار اعتماد الخادم';badge.className='v38-device-status '+(op.status==='Acknowledged'?'is-free':'is-pending');}});}
function removeTopSessionActions(){d.querySelectorAll('#v30SessionActions,.topbar #v1393tPortalLogout,.topbar [data-v30-session],.v1393t-portal-header button[onclick*="logout"]').forEach(x=>x.remove());}
function enhanceDeviceList(box,searchState){
 if(!box)return;
 const source=w.SchoolV1393Revision?.deviceBindings?.filter(x=>x.limited||x.canResetCredentialDevice508||(Array.isArray(x.devices509)&&x.devices509.length))||[];
 if(!source.length)return;
 box.innerHTML='<div class="v38-device-tools"><label><span>البحث باسم المستخدم</span><input id="v38DeviceSearch" type="search" placeholder="اكتب الاسم أو اسم المستخدم" autocomplete="off"></label><span class="v38-device-count"></span></div><div class="v38-device-list"></div>';
 box.dataset.v38DeviceReady='1';
 bindingContexts.set(box,{database:w.db,actor:w.currentUser,knownAcknowledged:new Set((w.SchoolDeviceRevocations326?.list?.()||[]).filter(x=>x.status==='Acknowledged').map(x=>x.commandId))});
 const input=q('#v38DeviceSearch',box),list=q('.v38-device-list',box),count=q('.v38-device-count',box);
 const render=()=>{
  const term=norm(input.value),matches=term?source.filter(x=>norm((x.name||'')+' '+(x.username||'')).includes(term)):source;
  const shown=matches.slice(0,term?50:10);
  list.innerHTML=shown.map(x=>'<details class="v38-device-entry" data-v38-device-user="'+esc(x.userId)+'"><summary><span class="v38-device-name">'+esc(x.name||x.username||'حساب مستخدم')+'</span><span class="v38-device-user" dir="ltr">'+esc(x.username)+'</span><span class="v38-device-status '+(x.bound?'is-bound':'is-free')+'">'+(x.bound?'مرتبط بجهاز':'متاح لأول جهاز')+'</span></summary><div class="v38-device-body"><small>'+(x.boundAt?'اعتمد: '+esc(String(x.boundAt).replace('T',' ').slice(0,16)):'')+'</small><span data-v38-command-status role="status" aria-live="polite"></span><button type="button" class="btn small" data-v38-devices509="'+esc(x.userId)+'" data-v38-name="'+esc(x.name||x.username)+'">عرض الأجهزة وإلغاء جهاز محدد</button>'+(x.bound?'<button type="button" class="btn warn small" data-v38-unbind="'+esc(x.userId)+'" data-v38-name="'+esc(x.username)+'">فك ارتباط الجهاز</button>':'')+'</div></details>').join('')||'<p>لا توجد نتائج مطابقة.</p>';
  refreshCommandRows();
  count.textContent=term?'النتائج: '+matches.length+(matches.length>50?' · أول 50':''):'أول '+shown.length+' من '+source.length+' حساب · ابحث لعرض البقية';
 };
 input.value=searchState?.term||box.dataset.v38SearchTerm||'';
 input.addEventListener('input',()=>{box.dataset.v38SearchTerm=input.value;render();});render();
 if(searchState?.focused)input.focus();
}
function patchDeviceLoader(){
 const api=w.SchoolV1393Revision;if(!api||typeof api.loadDeviceBindings!=='function'||api.loadDeviceBindings.__v38)return;
 const base=api.loadDeviceBindings;
 const wrapped=async function(){const box=q('#v1393rDeviceList'),database=w.db,actor=w.currentUser,input=box&&q('#v38DeviceSearch',box),searchState={term:input?.value||'',focused:d.activeElement===input};if(box)box.dataset.v38DeviceReady='';try{return await base.apply(this,arguments);}finally{if(box===q('#v1393rDeviceList')&&database===w.db&&actor===w.currentUser)enhanceDeviceList(box,{...searchState,term:box.dataset.v38SearchTerm||searchState.term});}};
 wrapped.__v38=true;api.loadDeviceBindings=wrapped;
}
function openDeviceBindings(){
 if(typeof w.go==='function')w.go('usersV8');
 setTimeout(()=>{const tab=q('[data-v30-users-nav="bindings"]');if(tab)tab.click();else q('[data-sw="bindings"]')?.click();},220);
}
function patchDeviceRoute(){
 const api=w.SchoolExperience;if(!api||typeof api.show!=='function'||api.show.__v38DeviceRoute)return;
 const base=api.show;const wrapped=function(route){if(route==='deviceReleaseV15'){openDeviceBindings();return true;}return base.apply(this,arguments);};
 wrapped.__v38DeviceRoute=true;api.show=wrapped;
}
d.addEventListener('click',async e=>{const b=e.target.closest('[data-v38-unbind],[data-v38-devices509]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(b.hasAttribute('data-v38-devices509')){const context=bindingContexts.get(b.closest('#v1393rDeviceList'));if(!context||context.database!==w.db||context.actor!==w.currentUser){w.toast?.('تغير الحساب أو المدرسة؛ حدّث القائمة أولاً.');return;}if(!w.SchoolDeviceAccess250?.openDevices509){w.toast?.('مكوّن قائمة الأجهزة غير جاهز؛ أعد فتح التطبيق.');return;}return w.SchoolDeviceAccess250.openDevices509(b.dataset.v38Devices509,b.dataset.v38Name);}const row=b.closest('.v38-device-entry'),status=row&&q('[data-v38-command-status]',row);b.disabled=true;if(status)status.textContent='جارٍ حفظ الطلب…';try{if(typeof w.SchoolDeviceRevocations326?.request!=='function')throw Error('مكوّن أوامر الأجهزة غير متاح؛ أعد فتح التطبيق بعد التحديث.');await w.SchoolDeviceRevocations326.request(b.dataset.v38Unbind,b.dataset.v38Name);refreshCommandRows();}catch(error){if(status)status.textContent=error?.message||'تعذر حفظ طلب فك الارتباط.';else w.toast?.(error?.message||'تعذر حفظ طلب فك الارتباط.');}finally{const op=w.SchoolDeviceRevocations326?.forTarget?.(b.dataset.v38Unbind);b.disabled=!!op&&op.status!=='Acknowledged';}},true);
d.addEventListener('school-device-command326',refreshCommandRows);
function install(){removeTopSessionActions();patchDeviceLoader();patchDeviceRoute();const box=q('#v1393rDeviceList');if(box&&box.dataset.v38DeviceReady!=='1'&&q('.v1393r-device-box',box))enhanceDeviceList(box);}
new MutationObserver(install).observe(d.body,{childList:true});
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install);else install();
w.SchoolAdminCleanupV38={enhanceDeviceList,openDeviceBindings};
})(window,document);

