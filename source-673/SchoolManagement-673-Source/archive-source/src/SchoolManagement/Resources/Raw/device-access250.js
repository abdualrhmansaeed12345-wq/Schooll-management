/* Device requests and individually acknowledged revocations use the same school API. */
(function(w,d){'use strict';if(w.SchoolDeviceAccess250)return;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const role=()=>String(w.SchoolPortalCore?.role?.(w.currentUser)||w.currentUser?.role||'').replace(/[\s_-]/g,'').toLowerCase();
const eligible=()=>['teacher','classhead','parent','guardian','student','driver','معلم','رئيسالفصل','وليالامر','وليامر','طالب','سائق'].includes(role());
const manager=()=>!!w.currentUser&&!!w.SchoolWorkspaceCore?.admin?.(w.currentUser);
const password=()=>w.__v113SessionPassword||w.schoolV8SessionPassword||w.SchoolV12?.sessionPassword||'';
const installId=()=>String(w.__schoolNativeInstallationId||w.SchoolOfflineData?.installationId?.()||localStorage.getItem('school.v1393.installation.id')||'');
const cfg=()=>w.SchoolSyncProfileCore?.config(w.db)||{endpoint:w.db?.settings?.syncUrl||'',schoolId:w.db?.settings?.schoolCode||'',token:w.db?.settings?.syncToken||''};
const label509=()=>String(w.__schoolNativeDeviceLabel509||w.navigator?.platform||'').replace(/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g,'').trim().slice(0,80);
function failure(code,message){return Object.assign(Error(message),{code});}
async function call(action,extra={}){
 const u=w.currentUser,c=cfg(),pw=password(),database=w.db;
 if(!u||!pw||!c.schoolId)throw Error('أعد الدخول بالحساب ثم حاول مجدداً.');
 try{
  const out=await w.v1392SyncRequest(action,{schoolId:c.schoolId,token:manager()?c.token:undefined,username:u.username,password:pw,adminUsername:u.username,adminPassword:pw,installationId:installId(),deviceId:installId(),deviceLabel509:label509(),...extra});
  if(String(w.currentUser?.id)!==String(u.id)||w.currentUser?.username!==u.username||password()!==pw||w.db!==database||cfg().schoolId!==c.schoolId||cfg().endpoint!==c.endpoint)throw failure('SESSION_CHANGED','تغير الحساب أو المدرسة؛ افتح الأجهزة في الحساب الحالي.');
  if(out?.ok!==true)throw failure(out?.code||'DEVICE_RESPONSE_UNCONFIRMED',out?.message||'لم يؤكد الخادم طلب الجهاز.');
  if(out.schoolId&&out.schoolId!==c.schoolId)throw failure('SCHOOL_ID_MISMATCH','استجابة الأجهزة تخص مدرسة مختلفة.');
  return out;
 }catch(error){if(error?.code==='ACTION_NOT_PORTED'||/العملية المطلوبة غير معروف|unknown action/i.test(String(error?.message||error)))throw Error('خادم المدرسة يحتاج تحديث دعم قائمة الأجهزة وإلغاء جهاز محدد. اطلب من الإدارة تثبيت حزمة الخادم الجديدة.');throw error;}
}
function checkedList509(out,target){
 if(out?.ok!==true||out.linkedDevices509Version!==1||String(out.userId)!==String(target)||!Number.isSafeInteger(out.bindingRevision509)||out.bindingRevision509<0||!Array.isArray(out.devices509)||out.devices509.some(row=>!/^D509-[a-f0-9]{32}$/.test(row?.deviceRef509||'')))throw Error('لم يؤكد الخادم قائمة أجهزة مطابقة للحساب؛ لم تُتح إمكانية الإلغاء.');
 return out;
}
function date509(value){if(!value)return 'لم يُسجَّل بعد';const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleString('ar'):'غير متاح';}
function deviceRows509(out,target){
 checkedList509(out,target);
 if(!out.devices509.length)return '<p>لا توجد أجهزة مسجلة لهذا الحساب.</p>';
 return out.devices509.map(row=>'<article class="school250-panel" data-device509-row="'+esc(row.deviceRef509)+'"><b>'+esc(row.label||'جهاز')+'</b><small> '+(row.current?'هذا الجهاز · ':'')+(row.primary?'الجهاز الأول · ':'')+(row.active?'معتمد':'أُلغي اعتماده')+'</small><p>معرف آمن: <span dir="ltr">'+esc(row.deviceRef509.slice(-8))+'</span></p><p>تاريخ الربط: '+esc(date509(row.linkedAt))+'<br>آخر اتصال معتمد: '+esc(date509(row.lastSeenAt))+'</p>'+(row.canRevoke===true&&out.canRevoke509!==false?'<button type="button" data-device509-revoke data-user-id="'+esc(target)+'" data-ref="'+esc(row.deviceRef509)+'" data-revision="'+out.bindingRevision509+'">إلغاء هذا الجهاز فقط</button>':'')+(!row.active?'<p>يمكن إرسال طلب اعتماد جديد من هذا الجهاز؛ تستلزم إعادته موافقة جديدة من الإدارة.</p>':'')+'<p data-device509-status role="status"></p></article>').join('');
}
function remove(){d.getElementById('deviceRequest250Modal')?.remove();}
async function fillDevices509(host,target){
 if(!host)return;host.textContent='جارٍ تحميل الأجهزة المعتمدة من الخادم…';
 const out=checkedList509(await call('device_access_list509',{targetUserId:String(target)}),target);
 if(host.isConnected)host.innerHTML=deviceRows509(out,target);return out;
}
async function requestDialog(){
 if(!eligible())return;remove();const mask=d.createElement('div');mask.id='deviceRequest250Modal';mask.className='sw-dialog sw-page';mask.dir='rtl';
 mask.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="deviceRequest509Title"><div class="sw-toolbar"><h2 id="deviceRequest509Title">أجهزة حسابي وطلب جهاز إضافي</h2><button type="button" data-device250-close aria-label="إغلاق">×</button></div><p>راجع الأجهزة الحالية. يمكنك إلغاء جهاز محدد مع استمرار بقية الأجهزة، أو إرسال طلب اعتماد جهاز آخر إلى الإدارة.</p><div data-device509-list></div><label>سبب طلب الجهاز الإضافي<textarea id="device250Reason" maxlength="1500" rows="4" placeholder="وضح الجهاز الذي تريد إضافته وسبب الحاجة إليه"></textarea></label><p id="device250Error" class="school250-error" role="alert"></p><div class="school250-actions"><button type="button" data-device250-send>إرسال طلب جهاز إضافي</button><button type="button" data-device250-close>إغلاق</button></div></section>';
 d.body.appendChild(mask);try{await fillDevices509(mask.querySelector('[data-device509-list]'),w.currentUser.id);}catch(e){if(mask.isConnected)mask.querySelector('[data-device509-list]').textContent=e.message||String(e);}mask.querySelector('#device250Reason').focus();
}
async function sendRequest(){
 const box=d.getElementById('device250Error'),reason=d.getElementById('device250Reason')?.value.trim()||'';
 try{const out=await call('device_access_request',{reason});if(out.status!=='pending'||!out.requestId)throw Error('لم يصل تأكيد حفظ طلب الجهاز.');if(box)box.textContent=out.message||'تم إرسال الطلب.';w.SchoolPortal?.notify?.(out.message||'تم إرسال طلب الجهاز الإضافي.');}catch(e){if(box)box.textContent=e.message||String(e);}
}
async function openDevices509(target,label=''){
 if(!w.currentUser||!manager()&&String(target)!==String(w.currentUser.id))return;
 d.getElementById('deviceList509Modal')?.remove();const mask=d.createElement('div');mask.id='deviceList509Modal';mask.className='sw-dialog sw-page';mask.dir='rtl';
 mask.innerHTML='<section role="dialog" aria-modal="true"><div class="sw-toolbar"><h2>الأجهزة المرتبطة</h2><button type="button" data-device509-close aria-label="إغلاق">×</button></div><p data-device509-name></p><p>إلغاء جهاز محدد يعتمد بعد إقرار الخادم. تبقى الأجهزة الأخرى وبيانات المدرسة كما هي.</p><button type="button" data-device509-refresh data-user-id="'+esc(target)+'">تحديث الحالة وإعادة التحقق من الطلبات المحفوظة</button><div data-device509-list></div></section>';
 mask.querySelector('[data-device509-name]').textContent=String(label||'');d.body.appendChild(mask);
 try{await w.SchoolDeviceRevocations326?.flushIndividual509?.();await fillDevices509(mask.querySelector('[data-device509-list]'),target);}catch(e){if(mask.isConnected)mask.querySelector('[data-device509-list]').textContent=e.message||String(e);}
}
async function mine(button){try{button.disabled=true;await openDevices509(w.currentUser.id,w.currentUser.name||w.currentUser.username);}finally{button.disabled=false;}}
async function revoke509(button){
 const row=button.closest('[data-device509-row]'),status=row?.querySelector('[data-device509-status]'),target=button.dataset.userId;
 try{
  const reason=w.prompt('سبب إلغاء هذا الجهاز فقط:');if(reason===null)return;
  if(!w.confirm('تأكيد إلغاء هذا الجهاز؟ سيُعتمد الإلغاء عند وصول إقرار الخادم، وتبقى الأجهزة الأخرى متاحة.'))return;
  if(!w.SchoolDeviceRevocations326?.enqueueIndividual509)throw Error('خدمة حفظ أوامر الأجهزة غير جاهزة.');
  button.disabled=true;const op=await w.SchoolDeviceRevocations326.enqueueIndividual509(target,button.dataset.ref,Number(button.dataset.revision),reason);
  if(status)status.textContent=w.SchoolDeviceRevocations326.individualStatus509(op);
  await w.SchoolDeviceRevocations326.flushIndividual509();if(status?.isConnected)status.textContent=w.SchoolDeviceRevocations326.individualStatus509(op)+(op.lastError?' '+op.lastError:'');
  if(op.status==='Acknowledged'){
   const list=button.closest('[data-device509-list]');if(list)await fillDevices509(list,target);else await review();
  }
 }catch(e){if(status?.isConnected)status.textContent=e.message||String(e);else w.SchoolPortal?.notify?.(e.message||String(e));}
 finally{if(button.isConnected)button.disabled=false;}
}
function portalButton(){const main=d.querySelector('#schoolPortal .sp-main');if(!main||!eligible()||!w.currentUser){d.getElementById('deviceRequest250Card')?.remove();return;}if(d.getElementById('deviceRequest250Card'))return;const card=d.createElement('details');card.id='deviceRequest250Card';card.className='school250-panel';card.innerHTML='<summary><b>أجهزة حسابي</b> <small>عرض الأجهزة وإلغاء جهاز محدد وطلب اعتماد جهاز إضافي</small></summary><div class="school250-actions"><button type="button" data-device250-request>الأجهزة وطلب جهاز إضافي</button><button type="button" data-device250-mine>عرض الأجهزة المرتبطة</button></div>';main.appendChild(card);}
function openReview(requestId=''){if(!manager())return;d.getElementById('deviceReview256Modal')?.remove();const mask=d.createElement('div');mask.id='deviceReview256Modal';mask.className='sw-dialog sw-page';mask.dir='rtl';mask.innerHTML='<section role="dialog" aria-modal="true" class="device-review256"><div class="sw-toolbar"><h2>طلبات الأجهزة الإضافية</h2><button type="button" data-device256-close aria-label="إغلاق">×</button></div><p>راجع الأجهزة الحالية وسبب الطلب قبل اعتماد جهاز جديد أو إعادة اعتماد جهاز أُلغي.</p><div id="deviceReview250Rows"></div></section>';d.body.appendChild(mask);void review(requestId);}
async function review(requestId=''){
 if(!manager())return;const target=d.querySelector('#deviceReview256Modal #deviceReview250Rows')||d.getElementById('deviceReview250Rows');if(!target)return;target.innerHTML='<p>جارٍ تحميل الطلبات…</p>';
 try{const out=await call('device_access_review');const rows=(out.requests||[]).slice().sort((a,b)=>(String(a.id)===String(requestId)?-1:0)-(String(b.id)===String(requestId)?-1:0)||String(b.createdAt).localeCompare(String(a.createdAt)));
  target.innerHTML=rows.length?rows.map(x=>'<article class="school250-panel"><b>'+esc(x.name||x.username)+'</b><small> '+esc(x.username)+' · '+esc(x.role)+'</small><p>'+esc(x.reason||'')+'</p>'+(x.deviceRecovery509Version===1?'<p>طلب اعتماد هذا الجهاز: '+esc(x.deviceLabel509||'جهاز جديد')+' · '+esc(String(x.requestedDeviceRef509||'').slice(-8))+'</p>':'')+'<p>الحالة: <strong>'+esc(x.status)+'</strong></p><details><summary>الأجهزة المرتبطة بهذا الحساب</summary>'+(Array.isArray(x.devices509)?deviceRows509({ok:true,linkedDevices509Version:1,userId:String(x.userId),bindingRevision509:x.bindingRevision509,devices509:x.devices509,canRevoke509:true},x.userId):'<p>حدّث الخادم لعرض قائمة الأجهزة.</p>')+'</details>'+(x.status==='pending'?'<div class="school250-actions"><button type="button" data-device250-decide="approved" data-id="'+esc(x.id)+'">اعتماد الجهاز</button><button type="button" data-device250-decide="rejected" data-id="'+esc(x.id)+'">رفض</button></div>':'')+'</article>').join(''):'<p>لا توجد طلبات أجهزة.</p>';
 }catch(e){if(target.isConnected)target.innerHTML='<p class="school250-error">'+esc(e.message||e)+'</p>';}
}
function adminPanel(){const page=d.getElementById('schoolSyncCenter');if(!page||!manager())return;let panel=d.getElementById('deviceReview250');if(panel)return;panel=d.createElement('details');panel.id='deviceReview250';panel.className='ssc-panel';panel.innerHTML='<summary>طلبات الأجهزة الإضافية وإعادة الاعتماد</summary><p>راجع الأجهزة المرتبطة وسبب الطلب. إلغاء جهاز لا يعيد استعمال موافقته القديمة.</p><div class="school250-actions"><button type="button" data-device250-review>تحميل الطلبات</button></div><div id="deviceReview250Rows"></div>';page.appendChild(panel);}
async function decide(button){try{button.disabled=true;const decision=button.dataset.device250Decide,id=button.dataset.id,out=await call('device_access_decide',{requestId:id,decision});if(out.requestId!==id||out.status!==decision)throw Error('لم يصل إقرار مطابق لقرار هذا الطلب.');w.SchoolPortal?.notify?.(out.message||'تم حفظ القرار.');await review();}catch(e){w.SchoolPortal?.notify?.(e.message||String(e));}finally{if(button.isConnected)button.disabled=false;}}
async function recoveryLogin509(endpoint,body,send){
 const database=w.db,account=w.currentUser,epoch=w.__workspaceEpoch,school=String(body.schoolId||''),username=String(body.username||'').trim().toLowerCase(),credentials={...body,token:'',managerCredential375:''};
 const current=()=>{if(w.db!==database||w.currentUser!==account||w.__workspaceEpoch!==epoch)throw failure('SESSION_CHANGED','تغيرت جلسة الدخول؛ أعد إدخال حساب المدرسة.');};
 const list=await send({...credentials,action:'device_access_list509',deviceLabel509:label509()});current();
 if(list?.ok!==true||list.schoolId!==school||String(list.username||'').trim().toLowerCase()!==username||list.canRevoke509!==false)throw failure('DEVICE_APPROVAL_UNCONFIRMED','لم يؤكد الخادم حساب الجهاز المطلوب؛ لم يُرسل طلب اعتماد.');
 checkedList509(list,list.userId);
 return new Promise((resolve,reject)=>{
  const mask=d.createElement('div');mask.id='deviceRecovery509Modal';mask.className='sw-dialog sw-page';mask.dir='rtl';let busy=false,closed=false;
  mask.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="deviceRecovery509Title"><div class="sw-toolbar"><h2 id="deviceRecovery509Title">طلب اعتماد هذا الجهاز</h2><button type="button" data-recovery509-close>إغلاق</button></div><p>تأكدت بيانات الحساب. يحتاج هذا الجهاز موافقة المدرسة قبل فتح بياناتها. هذه قائمة أجهزة حسابك الحالية:</p><div data-device509-list>'+deviceRows509({...list,canRevoke509:false},list.userId)+'</div><form><label>سبب اعتماد الجهاز أو إعادة اعتماده<textarea name="reason" required minlength="3" maxlength="1500" rows="3"></textarea></label><button type="submit">إرسال طلب اعتماد هذا الجهاز</button></form><p data-recovery509-status role="status"></p></section>';
  function finish(error){if(closed)return;closed=true;clearTimeout(expiry);credentials.password='';credentials.adminPassword='';mask.querySelectorAll('textarea').forEach(input=>input.value='');mask.remove();reject(error);}
  const expiry=setTimeout(()=>finish(failure('DEVICE_REQUEST_EXPIRED','انتهت جلسة طلب الجهاز؛ أعد تسجيل الدخول.')),15*60*1000);
  mask.querySelector('[data-recovery509-close]').onclick=()=>{if(!busy)finish(failure('DEVICE_REQUEST_CANCELLED','أُغلق طلب الجهاز؛ لم تُفتح بيانات المدرسة.'));};
  mask.querySelector('form').addEventListener('submit',async event=>{event.preventDefault();if(busy||closed)return;busy=true;const status=mask.querySelector('[data-recovery509-status]');mask.querySelectorAll('button').forEach(button=>button.disabled=true);
   try{current();const reason=String(mask.querySelector('textarea').value||'').trim(),out=await send({...credentials,action:'device_access_recovery509',reason,deviceLabel509:label509()});current();
    if(out?.ok!==true||out.linkedDevices509Version!==1||out.schoolId!==school||String(out.userId)!==String(list.userId)||out.request?.status!=='pending'||!out.request?.id)throw Error('لم يصل إقرار مطابق بحفظ طلب الاعتماد.');
    finish(failure('DEVICE_REQUEST_PENDING',out.message||'حُفظ الطلب لدى المدرسة؛ أعد تسجيل الدخول بعد موافقة الإدارة.'));
   }catch(error){if(!closed)status.textContent=error.message||String(error);}finally{busy=false;if(!closed)mask.querySelectorAll('button').forEach(button=>button.disabled=false);}
  });d.body.appendChild(mask);mask.querySelector('textarea').focus();
 });
}
d.addEventListener('click',event=>{
 const button=event.target.closest('[data-device250-request],[data-device250-mine],[data-device250-send],[data-device250-close],[data-device250-review],[data-device250-decide],[data-device256-close],[data-device509-close],[data-device509-refresh],[data-device509-revoke]');if(!button)return;event.preventDefault();
 if(button.hasAttribute('data-device256-close'))return d.getElementById('deviceReview256Modal')?.remove();
 if(button.hasAttribute('data-device509-close'))return d.getElementById('deviceList509Modal')?.remove();
 if(button.hasAttribute('data-device250-close'))return remove();
 if(button.hasAttribute('data-device509-revoke'))return void revoke509(button);
 if(button.hasAttribute('data-device509-refresh'))return void (async()=>{button.disabled=true;try{await w.SchoolDeviceRevocations326?.flushIndividual509?.();await fillDevices509(button.closest('section').querySelector('[data-device509-list]'),button.dataset.userId);}catch(error){const host=button.closest('section')?.querySelector('[data-device509-list]');if(host)host.textContent=error.message||String(error);}finally{if(button.isConnected)button.disabled=false;}})();
 if(button.hasAttribute('data-device250-request'))return void requestDialog();if(button.hasAttribute('data-device250-mine'))return void mine(button);if(button.hasAttribute('data-device250-send'))return void sendRequest();if(button.hasAttribute('data-device250-review'))return void review();if(button.hasAttribute('data-device250-decide'))return void decide(button);
},true);
let queued=false;function refresh(){queued=false;portalButton();adminPanel();}function schedule(){if(!queued){queued=true;setTimeout(refresh,120);}}
function install(){refresh();new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true});}
w.SchoolDeviceAccess250={refresh,requestDialog,review,openReview,openDevices509,recoveryLogin509,checkedList509,deviceRows509};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
