/* Explicit copy/edit controls for the school identity. Never treat an edited value as server approval. */
(function(w,d){'use strict';
const copyTransaction725=value=>w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(value):JSON.parse(JSON.stringify(value));let active=false;
const labels={school:'رمز المدرسة',token:'رمز مرور المزامنة (رمز الأمان)'},cfg=()=>w.SchoolSyncCenter.config();
function allowed(){if(!w.SchoolSetupCore?.manager(w.currentUser)||w.SchoolEntryIsolation?.demo)throw Error('هذه العملية للإدارة داخل بيانات المدرسة فقط.');}
async function copyValue(value,status,input){const text=String(value||'');if(!text){if(status)status.textContent='لا توجد قيمة للنسخ. أدخل الرمز أو اربط المدرسة أولاً.';return false;}
 try{await navigator.clipboard.writeText(text);if(status)status.textContent='تم النسخ. احتفظ بالرمز للإدارة فقط.';return true;}
 catch{const box=d.createElement('textarea');box.value=text;box.dir='ltr';box.style.cssText='position:fixed;top:12px;left:12px;width:240px;height:70px;z-index:2147483647';d.body.appendChild(box);box.focus();box.select();let ok=false;try{ok=d.execCommand('copy');}catch{}box.value='';box.remove();if(input?.isConnected){input.focus();input.select();}if(status)status.textContent=ok?'تم النسخ.':'تعذر النسخ التلقائي؛ حدد قيمة الحقل وانسخها من الجهاز.';return ok;}}
function statusNode(){let el=d.getElementById('syncIdentityStatus');if(!el){el=d.createElement('p');el.id='syncIdentityStatus';el.setAttribute('role','status');d.getElementById('schoolSetupForm')?.appendChild(el);}return el;}
async function copy(kind){try{allowed();const value=kind==='school'?cfg().schoolId:cfg().token;return await copyValue(value,statusNode(),d.getElementById(kind==='school'?'v133SchoolId':'v133SyncToken'));}catch(e){w.toast?.(e.message);return false;}}
function edit(kind){try{allowed();const repair=kind==='connection';if(!repair&&!labels[kind])throw Error('نوع الرمز غير معروف.');if(active)return;

 const current=cfg(),mask=d.createElement('div');mask.className='rs-mask sync-identity-dialog';mask.id='syncIdentityDialog';
 mask.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="sidTitle" dir="rtl"><header><h2 id="sidTitle"></h2><button type="button" data-sid-close>إغلاق</button></header><div class="rs-body"><p class="sid-warning"></p><form><label>القيمة الجديدة<input id="sidValue" dir="ltr" autocomplete="off" spellcheck="false" required></label><label>تأكيد القيمة الجديدة<input id="sidConfirm" dir="ltr" autocomplete="off" spellcheck="false" required></label><div class="sid-actions"><button type="button" data-sid-copy>نسخ القيمة الجديدة</button><button type="submit">حفظ التعديل بعد تأكيد الخادم</button></div></form><p id="sidStatus" role="status"></p></div></section>';
 mask.querySelector('h2').textContent=repair?'تصحيح رمز اتصال هذا الجهاز':'تعديل '+labels[kind];mask.querySelector('.sid-warning').textContent=repair?'أدخل رمز الأمان الحالي المعتمد للمدرسة. يتحقق النظام من الخادم ثم يحفظ الاتصال على هذا الجهاز، مع الاحتفاظ بالعمليات المعلقة. رمز المدرسة ورمز الخادم يبقيان كما هما.':(!w.SchoolSyncProfileCore.linked(w.db)||w.db?.settings?.localRestoreAwaitingSyncSetup)?'سيُحفظ الرمز على هذا الجهاز فقط. اختبر الاتصال ثم أنشئ مساحة المدرسة أو استعدها قبل المزامنة.':kind==='school'?'هذا تغيير لرمز المدرسة على الخادم وليس إنشاء مدرسة أخرى. تبقى السجلات محفوظة، وتحتاج الأجهزة الأخرى إلى الرمز الجديد. قد يحتاج ترخيص مربوط بالرمز القديم إلى إعادة اعتماد.':'يتغير رمز أمان المزامنة للمدرسة، وليس كلمة مرور حساب المدير. تحتاج أجهزة الإدارة الأخرى إلى الرمز الجديد؛ لا ترسله للحسابات العادية.';
 if(repair){mask.querySelector('button[type="submit"]').textContent='التحقق من الخادم وحفظ اتصال الجهاز';mask.querySelector('[data-sid-copy]').textContent='نسخ رمز الأمان الحالي';for(const label of mask.querySelectorAll('form label'))label.firstChild.textContent=label.querySelector('input').id==='sidValue'?'رمز الأمان الحالي للمدرسة':'تأكيد رمز الأمان الحالي';}
 for(const x of mask.querySelectorAll('input')){x.type=kind==='school'?'text':'password';x.maxLength=kind==='school'?28:512;}
 let working=false;const status=mask.querySelector('#sidStatus');
 const close=()=>{if(working)return;mask.querySelectorAll('input').forEach(x=>x.value='');mask.remove();};mask.querySelector('[data-sid-close]').onclick=close;
 mask.querySelector('[data-sid-copy]').onclick=()=>copyValue(mask.querySelector('#sidValue').value,status,mask.querySelector('#sidValue'));
 mask.addEventListener('keydown',e=>{if(e.key==='Escape'&&!working){e.preventDefault();close();}});
 mask.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();if(working)return;const a=mask.querySelector('#sidValue'),b=mask.querySelector('#sidConfirm');const value=kind==='school'?a.value.trim().toUpperCase():a.value.trim(),confirmation=kind==='school'?b.value.trim().toUpperCase():b.value.trim();
 if(value!==confirmation){status.textContent='تأكيد الرمز لا يطابق القيمة الجديدة.';return;}if(kind==='school'?!/^SCH-[A-Z2-9]{6,24}$/.test(value):value.length<10){status.textContent=kind==='school'?'استخدم رمز المدرسة بالصيغة SCH- متبوعاً بأحرف وأرقام مسموحة.':'رمز الأمان يجب أن يكون 10 خانات على الأقل.';return;}
 if(!repair&&value===(kind==='school'?current.schoolId:current.token)){status.textContent='هذه هي القيمة الحالية؛ لم يتغير شيء.';return;}
 if(!repair&&w.SchoolSyncProfileCore.linked(w.db)&&!w.db?.settings?.localRestoreAwaitingSyncSetup&&!w.confirm('تأكيد تغيير '+labels[kind]+' لهذه المدرسة على الخادم؟ ستحتاج الأجهزة الأخرى إلى القيمة الجديدة.'))return;
 working=true;mask.querySelectorAll('button').forEach(x=>x.disabled=true);status.textContent=repair?'جارٍ التحقق من رمز الأمان الحالي على الخادم…':w.db?.settings?.localRestoreAwaitingSyncSetup||!w.SchoolSyncProfileCore.linked(w.db)?'جارٍ حفظ الرمز على هذا الجهاز…':'جارٍ التحقق من آخر نسخة ثم اعتماد التعديل…';
 try{if(repair)await repairConnection(value,current);else await change(kind,value,current);status.textContent=repair?'تأكد رمز الأمان وحُفظ اتصال الجهاز. العمليات المحفوظة تستأنف المزامنة.':w.db?.settings?.localRestoreAwaitingSyncSetup||!w.SchoolSyncProfileCore.linked(w.db)?'حُفظ الرمز على هذا الجهاز. اختبر الاتصال ثم أنشئ المساحة أو استعدها.':'تم اعتماد التعديل على الخادم وحفظه على هذا الجهاز.';working=false;close();w.SchoolSyncCenter.show();w.SchoolSyncCenter.setStatus('setup',repair?'تأكد رمز الأمان الحالي وحُفظ اتصال الجهاز. راجع إقرارات العمليات عند استئناف المزامنة.':'تم حفظ تعديل '+labels[kind]+(w.db?.settings?.localRestoreAwaitingSyncSetup?' محلياً؛ لم يُرسل إلى الخادم بعد.':' بعد تأكيد الخادم.'));}
 catch(e){status.textContent=String(e.message||'تعذر اعتماد التعديل. لم يُستبدل الرمز المحفوظ.');}
 finally{working=false;if(mask.isConnected)mask.querySelectorAll('button').forEach(x=>x.disabled=false);}
 });d.body.appendChild(mask);mask.querySelector('#sidValue').focus();
 }catch(e){w.toast?.(e.message);}}
async function repairConnection(value,expected=cfg()){
 allowed();const P=w.SchoolSyncProfileCore,db=w.db,user=w.currentUser,old={...cfg()},sync=w.SchoolAutoSync;
 if(active)throw Error('توجد عملية تعديل اتصال قيد التنفيذ.');
 if(!P.registered(db)||db.settings?.localRestoreAwaitingSyncSetup)throw Error('تصحيح الاتصال متاح للمدرسة المرتبطة نفسها. استخدم إعدادات الربط للنسخة المستعادة.');
 if(!P.equivalent(old,expected))throw Error('تغيرت إعدادات الاتصال منذ فتح النموذج. افتحه مجدداً.');
 value=String(value||'').trim();if(!P.tokenValid(value))throw Error('أدخل رمز الأمان المعتمد للمدرسة، 10 خانات على الأقل.');
 if(sync?.state().running)throw Error('انتظر انتهاء دفعة الاتصال الحالية ثم صحح الرمز؛ العمليات المحلية محفوظة.');
 if(typeof sync?.commitLocal327!=='function'||typeof w.saveDb!=='function')throw Error('خدمة تأكيد حفظ اتصال الجهاز غير جاهزة.');
 const auth=w.SchoolSyncCenter.auth(),auto=db.settings.autoSync!==false,wasPaused=sync.state().paused;active=true;sync.pause();let saved=false,verified=false;
 try{
  await w.SchoolOfflineData?.committed?.();
  if(w.db!==db||w.currentUser!==user||!P.equivalent(cfg(),old))throw Error('تغيرت جلسة الحساب أو الاتصال. لم يُعتمد التصحيح.');
  // An empty status probe authenticates this exact school without pushing data,
  // applying receipts or asking the server to rotate either identifier.
  const out=await w.v1392SyncRequest('sync_status',{...auth,schoolId:old.schoolId,token:value,verifySchoolKey425:true,managerCredential375:'',operationIds:[]});
  if(out?.ok!==true||String(out.schoolId||'')!==old.schoolId||!Number.isSafeInteger(out.serverRevision)||out.serverRevision<0||!Array.isArray(out.operations)||out.operations.length)throw Error('لم يؤكد الخادم رمز الأمان لهذه المدرسة؛ بقي الاتصال والعمليات كما هما.');
  if(w.db!==db||w.currentUser!==user||!P.equivalent(cfg(),old))throw Error('تغيرت جلسة الحساب أو الاتصال أثناء الفحص. لم يُعتمد التصحيح.');
  verified=true;const next={...old,token:value};P.apply(db,next,auto);
  const fixed=JSON.parse(localStorage.getItem('school.v1393.fixed-identity')||'{}');
  localStorage.setItem('school.v1393.fixed-identity',JSON.stringify({...fixed,version:2,schoolCode:old.schoolId,securityCode:value,updatedAt:new Date().toISOString()}));
  localStorage.setItem('school.v8.connection',JSON.stringify(next));
  const proof=await sync.commitLocal327(()=>w.saveDb('تصحيح رمز اتصال الجهاز بعد التحقق من المدرسة على الخادم'));
  if(!proof||w.db!==db||w.currentUser!==user||!P.equivalent(cfg(),next))throw Object.assign(Error('تأكد الرمز من الخادم؛ لم يكتمل تأكيد حفظ اتصال الجهاز. أعد محاولة الحفظ قبل استئناف المزامنة.'),{code:'LOCAL_SAVE_PENDING'});
  saved=true;w.SchoolSyncCenter.rememberForm();return true;
 }catch(error){if(verified){error.localSave327=true;error.message='تأكد رمز الأمان من الخادم، لكن حفظ اتصال الجهاز يحتاج إعادة المحاولة: '+error.message;}throw error;}
 finally{active=false;if(saved&&auto)sync.resume();else if(!verified&&!wasPaused&&auto)sync.resumePolling();}
}
async function verifyCurrent(button){
 try{allowed();if(button?.disabled)return;const current={...cfg()};if(button)button.disabled=true;
  w.SchoolSyncCenter.setStatus('setup','جارٍ التحقق من الاتصال الحالي وحفظه على الجهاز…');
  await repairConnection(current.token,current);w.SchoolSyncCenter.show();
  w.SchoolSyncCenter.setStatus('setup','تأكد الاتصال الحالي وحُفظ على الجهاز. راجع إقرارات العمليات عند استئناف المزامنة.');return true;
 }catch(error){w.SchoolSyncCenter.setStatus('setup',String(error.message||'تعذر تأكيد حفظ الاتصال الحالي.'),true);return false;}
 finally{if(button?.isConnected)button.disabled=false;}
}
async function change(kind,value,expected){
 allowed();if(active)throw Error('توجد عملية تعديل رمز قيد التنفيذ.');
 if(kind==='school'&&value!==cfg().schoolId&&(w.SchoolSyncProfileCore.linked(w.db)||w.db?.settings?.localRestoreAwaitingSyncSetup))
  throw Object.assign(Error('لا تغيّر هوية مدرسة مرتبطة أو نسخة مستعادة من هذه الشاشة. رمز الأمان قابل للتغيير؛ نقل رمز المدرسة يحتاج ترحيلًا معتمدًا للترخيص ومساحة الجهاز.'),{code:'SCHOOL_ID_MIGRATION_REQUIRED572'});
 if(!w.SchoolSyncProfileCore.linked(w.db)||w.db?.settings?.localRestoreAwaitingSyncSetup){
  const db=w.db,old={...cfg()},next={...old,...(kind==='school'?{schoolId:value}:{token:value})};
  if(old.endpoint!==expected.endpoint||old.schoolId!==expected.schoolId||old.token!==expected.token)throw Error('تغيرت إعدادات الاتصال منذ فتح النموذج. افتحه مجدداً.');
  const settings=copyTransaction725(db.settings||{}),v12=copyTransaction725(db.v12||{});
  const keys=['school.v1393.fixed-identity','school.v8.connection'],stored=keys.map(k=>localStorage.getItem(k));
  w.SchoolAutoSync?.pause();
  try{
   w.SchoolSyncProfileCore.apply(db,next,false);
   localStorage.setItem(keys[0],JSON.stringify({version:2,schoolCode:next.schoolId,securityCode:next.token,updatedAt:new Date().toISOString()}));
   localStorage.setItem(keys[1],JSON.stringify(next));
   if(w.saveDb?.('تعديل رمز المدرسة على هذا الجهاز قبل ربط المساحة')===false)throw Error('تعذر حفظ الرمز على هذا الجهاز.');
   return true;
  }catch(e){db.settings=settings;db.v12=v12;keys.forEach((k,i)=>stored[i]===null?localStorage.removeItem(k):localStorage.setItem(k,stored[i]));throw e;}
 }

 const db=w.db,user=w.currentUser,old={...cfg()};if(old.endpoint!==expected.endpoint||old.schoolId!==expected.schoolId||old.token!==expected.token)throw Error('تغيرت إعدادات الاتصال منذ فتح النموذج. افتحه مجدداً.');
 const auto=db.settings.autoSync!==false;active=true;let resume=false,requestSent=false;
 try{const sync=w.SchoolAutoSync,previousCommand=db._localDeviceCommands326?.identity424;if(previousCommand&&(previousCommand.kind!==kind||previousCommand.value!==value||previousCommand.schoolId!==old.schoolId||previousCommand.endpoint!==old.endpoint))throw Error('يوجد طلب تغيير رمز ينتظر التأكيد. أعد تأكيد القيمة السابقة أولاً.');if(sync&&!previousCommand){const ok=await sync.run(true),state=sync.state();if(!ok||state.pending||state.running)throw Error(state.lastError?'تعذر تأكيد التعديلات قبل تغيير الرمز: '+state.lastError+' راجع إصلاح العمليات؛ إذا كان رمز الاتصال مرفوضاً استخدم «تصحيح رمز اتصال هذا الجهاز».':'لم تتأكد آخر التعديلات بعد. افتح إصلاح العمليات وأكمل إقراراتها قبل تغيير الرموز.');sync.pause();}else sync?.pause();
 if(w.db!==db||w.currentUser!==user)throw Error('تغيرت جلسة الحساب قبل تعديل الرمز.');const auth=w.SchoolSyncCenter.auth(),revision=Number(db.v12?.tenant?.revision||0);const next={...old,...(kind==='school'?{schoolId:value}:{token:value})};
 const ledger=db._localDeviceCommands326||(db._localDeviceCommands326={version:1,commands:[]}),command=ledger.identity424||(ledger.identity424={commandId:'IC424-'+w.crypto.randomUUID().replaceAll('-',''),kind,value,schoolId:old.schoolId,endpoint:old.endpoint,revision});
 if(sync?.saveLocal370)await sync.saveLocal370(db);else{if(w.saveDb?.('حفظ طلب تغيير رمز المدرسة')===false)throw Error('تعذر حفظ طلب تغيير الرمز.');if(w.__schoolNativeHost)await w.SchoolOfflineData.committed();}
 requestSent=true;const action=kind==='school'?'change_school_id':'change_school_token',out=await w.v1392SyncRequest(action,{...auth,schoolId:old.schoolId,token:old.token,commandId:command.commandId,expectedRevision:command.revision,...(kind==='school'?{newSchoolId:value}:{newToken:value})});
 if(out?.ok!==true)throw Error('لم يؤكد الخادم تعديل الرمز.');
 const compact=out.identityConfirmation424Version===1&&out.action===action&&out.oldSchoolId===old.schoolId&&out.commandId===command.commandId&&out.identityReceipt424?.commandId===command.commandId&&Number(out.identityReceipt424.revision)===Number(out.revision)&&Number(out.revision)===command.revision+1;
 if((!out.database&&!compact)||!Number.isSafeInteger(Number(out.revision))||String(out.schoolId||'')!==next.schoolId)throw Error('قد يكون الخادم اعتمد التعديل، لكن لم يرجع تأكيدًا مطابقًا. احتفظ بالقيمة الجديدة وأعد تأكيد الطلب نفسه.');
 const confirmed=sync?.baseline?.();if(compact&&(!confirmed?.database||Number(confirmed.revision)!==command.revision))throw Error('اعتمد الخادم التغيير؛ نسخة الأساس المحلية غير متاحة لتأكيده بأمان. احتفظ بالقيمة الجديدة وراجع المزامنة.');
 const remote=out.database||{...confirmed.database,settings:JSON.parse(JSON.stringify(confirmed.database.settings||{})),v12:{...confirmed.database.v12,tenant:{...confirmed.database.v12?.tenant}},_serverIdentity424:out.identityReceipt424};
 if(compact){w.SchoolSyncProfileCore.apply(remote,next,auto);remote.settings.schoolId=next.schoolId;remote.v12.tenant.revision=Number(out.revision);}
 if(!compact&&(String(remote.settings?.schoolCode||'')!==next.schoolId||String(remote.settings?.syncToken||'')!==next.token))throw Error('استجابة الخادم لا تطابق الهوية الجديدة. لم تُعتمد محلياً.');
 if(w.db!==db||w.currentUser!==user)throw Error('اعتمد الخادم التعديل بعد تغير جلسة الجهاز. أعد الدخول بالرموز الجديدة.');
 if(!w.SchoolV1393Revision?.applyConfirmedSchoolIdentity)throw Error('خدمة حفظ هوية المدرسة غير جاهزة.');
 // No intermediate save through the old UI: it could persist the new
 // credential against the old revision, before the verified receipt.
 w.SchoolIdentity.update(kind==='school'?{schoolCode:value}:{securityCode:value},db);
 w.SchoolSyncProfileCore.apply(db,next,auto);
 if(compact){db.settings.schoolId=next.schoolId;db._serverIdentity424=out.identityReceipt424;if(/^MG375-[a-f0-9]{64}$/.test(out.managerCredential375||'')){const installationId=String(w.__schoolNativeInstallationId||w.SchoolOfflineData?.installationId?.()||'');if(installationId.length<12)throw Error('لم تثبت هوية الجهاز أثناء حفظ اعتماد الرمز.');db.settings.managerCredential375={endpoint:next.endpoint,schoolId:next.schoolId,userId:String(user.id),username:String(user.username).trim().toLowerCase(),installationId,credential:out.managerCredential375};}delete ledger.identity424;}
 w.SchoolAutoSync?.rememberLogin(remote,Number(out.revision),next);
 if(sync?.commitLocal327&&sync?.saveLocal370){
  const durable=await sync.commitLocal327(()=>sync.saveLocal370(db),true);
  if(!durable)throw Error('لم يثبت حفظ اعتماد الرمز الجديد محليًا. احتفظ بالرمز وأعد تأكيد الطلب.');
 }else{
  if(w.saveDb?.('حفظ نسخة تأكيد رمز المدرسة')===false)throw Error('الخادم اعتمد الرمز الجديد لكن تعذر حفظه محلياً. احتفظ بالرمز.');
  if(w.__schoolNativeHost)await w.SchoolOfflineData.committed();
 }
 w.SchoolSyncCenter.rememberForm();resume=true;return true;
 }catch(e){if(e.code==='SYNC_IDENTITY_CONFLICT')requestSent=false;throw e;}finally{active=false;if(auto&&resume)w.SchoolAutoSync?.resume();else if(!requestSent&&auto&&cfg().schoolId===old.schoolId&&cfg().token===old.token)w.SchoolAutoSync?.resumePolling();}
}
d.addEventListener('click',e=>{const b=e.target.closest('[data-sync-identity]');if(!b)return;e.preventDefault();e.stopPropagation();const [action,kind]=b.dataset.syncIdentity.split(':');if(action==='copy')void copy(kind);if(action==='edit')edit(kind);if(action==='verify'&&kind==='connection')void verifyCurrent(b);});
w.SchoolSyncIdentityActions={copyValue,copy,edit,change,repairConnection,verifyCurrent};
function install(){const api=w.SchoolV1393Revision;if(!api)return;api.copySchoolCode=()=>copy('school');api.copySecurityToken=()=>copy('token');api.editSchoolCode=()=>edit('school');api.editSecurityToken=()=>edit('token');}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();setTimeout(install,600);
})(window,document);
