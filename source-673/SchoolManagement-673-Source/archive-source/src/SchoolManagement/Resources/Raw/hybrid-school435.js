/* Opt-in LAN connection. Existing VPS/PHP/Supabase profiles are never converted. */
(function(w,d){'use strict';
const C=w.SchoolHybridCore435, requests=new Map(), memory=new Map();let busy=false,wifiRequest497=0,wifiRead497=0,wifiPending497=null;const wifiStates435=new Map(),directoryStates449=new Map();
function directoryStatus449(id){const state=directoryStates449.get(String(id||''));if(!state||Date.now()-state.at>30000)return '';return state.code;}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function profile(id){id=String(id||w.db?.settings?.schoolConnectionSchoolId||C.currentSchool(w.db)||'');if(memory.has(id))return memory.get(id);const linked=w.db?.settings?.hybridLink435;if(linked?.schoolId===id){const p=C.profile(linked);memory.set(id,p);return p;}try{const raw=w.localStorage?.getItem('school.hybrid435.'+id);if(raw){const p=C.parse(raw);if(p.schoolId!==id)return null;memory.set(id,p);return p;}}catch(error){w.console?.warn?.('HYBRID_PROFILE_UNAVAILABLE');}return null;}
function remember(p){p=C.profile(p);w.localStorage.setItem('school.hybrid435.'+p.schoolId,JSON.stringify(p));memory.set(p.schoolId,p);return p;}
function canUseLocal(id){const p=profile(id),s=w.db?.settings||{},endpoint=s.syncUrl||s.syncApiUrl||s.syncV6?.endpoint||w.db?.v12?.tenant?.endpoint||'';return w.__schoolNativeHost===true&&!!p&&(endpoint===p.localEndpoint||!!id);}
function blocked(id){return w.navigator?.onLine===false&&!canUseLocal(id);}
function receive(id,out){const q=requests.get(id);if(!q)return;requests.delete(id);clearTimeout(q.timer);if(w.__schoolHybridRequests435)delete w.__schoolHybridRequests435[id];const wifi=out?.wifi?publicWifi497(out.wifi):null;out?.ok===true?q.resolve(wifi?{...out,wifi}:out):q.reject(Object.assign(Error(out?.message||'لم يتأكد تنفيذ إجراء الشبكة المحلية.'),{code:out?.code||'HYBRID_REQUEST_FAILED',...(wifi?{details:{wifi}}:{})}));}
function native(action,values={}){if(w.__schoolNativeHost!==true)return Promise.reject(Error('الربط المحلي المشفر يحتاج تطبيق Windows أو Android المبني بالتحديث435، وليس المتصفح.'));return new Promise((resolve,reject)=>{
 const id='LAN435-'+Array.from(w.crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
 const timer=setTimeout(()=>{requests.delete(id);if(w.__schoolHybridRequests435)delete w.__schoolHybridRequests435[id];reject(Object.assign(Error('لم يصل تأكيد إجراء الشبكة. راجع الحالة قبل إعادة التنفيذ.'),{code:'HYBRID_TIMEOUT'}));},['login-profile','parent-login-profile487','school-login-profile489','login-check'].includes(action)?120000:35000);
 requests.set(id,{resolve,reject,timer});(w.__schoolHybridRequests435??={})[id]={action,...values};
 if(!w.schoolAppNavigate?.('schoolapp://school-hybrid435?id='+encodeURIComponent(id)+'&epoch='+encodeURIComponent(w.__workspaceEpoch||''))){clearTimeout(timer);requests.delete(id);delete w.__schoolHybridRequests435[id];reject(Error('جسر الشبكة غير جاهز؛ لم يتغير الاتصال.'));}
});}
// Native code verifies installed trust or the publisher-signed school profile,
// then proves the exact school TLS identity before returning a usable endpoint.
async function prepareLogin(schoolId,endpoint='',options={}){
 const id=w.SchoolSyncProfileCore?.schoolCode?.(schoolId)||String(schoolId||'').trim().toUpperCase();
 if(w.__schoolNativeHost!==true||w.SchoolEntryIsolation?.demo||w.currentUser||!/^SCH-[A-Z2-9]{6,24}$/.test(id))return null;
 const data=w.db,actor=w.currentUser,epoch=w.__workspaceEpoch;
 const hosted489=await w.SchoolHosted489?.prepareLogin?.(id,endpoint);if(hosted489)return hosted489;
 const out=await native(options.isolatedSchool489===true?'school-login-profile489':options.isolatedParent===true?'parent-login-profile487':'login-profile',{schoolId:id});
 if(data!==w.db||actor!==w.currentUser||epoch!==w.__workspaceEpoch)throw Error('تغيرت جلسة الجهاز أثناء تجهيز دخول المدرسة.');
 if(!out.profile){
  if(out.schoolId!==id)throw Error('نتيجة البحث تخص مدرسة أخرى؛ لم تُرسل كلمة المرور.');
  if(directoryStates449.size>=32&&!directoryStates449.has(id))directoryStates449.delete(directoryStates449.keys().next().value);
  directoryStates449.set(id,{code:out.directoryStatus==='SCHOOL_DIRECTORY_UNAVAILABLE'?'SCHOOL_DIRECTORY_UNAVAILABLE':'SCHOOL_ROUTE_NOT_FOUND',at:Date.now()});
  return null;
 }
 directoryStates449.delete(id);
 const p=C.profile(out.profile);if(p.schoolId!==id||out.schoolId!==id)throw Error('ملف الدخول لا يطابق رمز المدرسة؛ لم تُرسل كلمة المرور.');
 const selected=String(endpoint||'').trim();
 // Native transport keeps the LAN URL as the logical outbox identity across all paired routes.
 if(selected&&![p.localEndpoint,p.privateEndpoint,p.cloudEndpoint,w.SchoolServer?.defaultEndpoint].includes(selected))throw Error('وجهة الدخول المحددة لا تطابق المدرسة المحلية؛ لم يتغير الربط.');
 remember(p);return {endpoint:p.localEndpoint,schoolId:id};
}
async function prepareSetup449(schoolId,endpoint='',resume613=false){
 const id=w.SchoolSyncProfileCore?.schoolCode?.(schoolId)||String(schoolId||'').trim().toUpperCase(),marker=w.__schoolPreparedSetup449;
 const data=w.db,actor=w.currentUser,epoch=w.__workspaceEpoch,receipt=data?.settings?.setupRegistrationReceipt,p=profile(id);
 const canResume613=resume613===true&&w.__schoolDesktopHost===true&&data?.settings?.localSetupPending===true&&String(data.settings.localSetupOwnerId)===String(actor?.id)&&receipt?.schoolId===id&&receipt.endpoint===endpoint&&!!endpoint&&[p?.localEndpoint,p?.privateEndpoint].includes(endpoint);
 if(w.__schoolNativeHost!==true||(!canResume613&&(marker?.protocol!==1||marker.schoolId!==id)))return null;
 if(!C.manager(actor)||w.SchoolEntryIsolation?.demo)throw Error('تجهيز اتصال المدرسة متاح للمدير الحالي فقط.');
 if(!canResume613&&marker.workspaceEpoch!==epoch)throw Error('إعداد المدرسة يخص جلسة سابقة؛ أعد فتح البرنامج.');
 const out=await native('setup-profile449',{schoolId:id});
 if(data!==w.db||actor!==w.currentUser||epoch!==w.__workspaceEpoch||marker!==w.__schoolPreparedSetup449)throw Error('تغير حساب المدير أو المدرسة أثناء تجهيز الاتصال.');
 const verified=C.profile(out.profile);
 if(out.schoolId!==id||verified.schoolId!==id||(endpoint&&![verified.localEndpoint,verified.privateEndpoint].includes(String(endpoint).trim())))throw Error('اتصال التهيئة لا يطابق المدرسة؛ لم تُرسل بيانات التسجيل.');
 remember(verified);return{endpoint:String(endpoint||verified.localEndpoint).trim(),schoolId:id};
}

async function acceptLoginCard462(value,options={}){
 const text=String(value||'').trim(),info=w.SchoolConnectionCore?.parse(text);if(!info?.h)throw Error('رمز المدرسة لا يحتوي ملف اتصال عام متحقق.');
 const data=w.db,actor=w.currentUser,epoch=w.__workspaceEpoch;
 const out=await native(options.isolatedSchool489===true?'school-login-card489':options.isolatedParent===true?'parent-login-card488':'login-card',{card:text});
 if(data!==w.db||actor!==w.currentUser||epoch!==w.__workspaceEpoch)throw Error('تغيّرت جلسة الجهاز أثناء التحقق من رمز المدرسة.');
 const p=C.profile(out.profile),expected=C.profile(info.h);
 if(out.schoolId!==info.s||p.schoolId!==info.s||p.localEndpoint!==info.e||JSON.stringify(p)!==JSON.stringify(expected))throw Error('نتيجة التحقق لا تطابق رمز المدرسة؛ لم تُرسل كلمة المرور.');
 remember(p);return{endpoint:p.localEndpoint,schoolId:p.schoolId};
}

async function pairDescriptor(info){if(!info.h)return null;const p=C.profile(info.h);if(p.schoolId!==info.s||p.localEndpoint!==info.e)throw Error('بطاقة الاتصال لا تطابق هوية الشبكة.');const data=w.db,actor=w.currentUser,epoch=w.__workspaceEpoch;const out=await native('pair',{profile:p});if(w.db!==data||w.currentUser!==actor||epoch!==w.__workspaceEpoch)throw Error('تغيرت جلسة الجهاز أثناء الربط.');return remember(out.profile);}
async function saveConfirmed(reason){if(typeof w.saveDb!=='function'||w.saveDb(reason)===false)throw Error('لم يُقبل الحفظ المحلي.');if(w.__schoolNativeHost){if(!w.SchoolOfflineData?.committed)throw Error('خدمة تأكيد الحفظ غير جاهزة.');await w.SchoolOfflineData.committed();}}
function report(text){const e=d.getElementById('hybridStatus435');if(e)e.textContent=text;w.toast?.(text);}
async function localWorkspace(){const data=w.db,actor=w.currentUser,plan=C.localPlan(data,actor);
 // The existing-space button is a review, not another initialization. Keep
 // the paired endpoint and its health validation so registration can proceed.
 if(data.settings.localWorkspace435){report('المساحة المحلية محفوظة. '+(w.SchoolSyncProfileCore.config(data).endpoint?'اتصال المدرسة محفوظ؛ أكمل اختبار الاتصال ثم إنشاء المساحة من الأزرار أدناه.':'اعتمد اتصال الكمبيوتر من ملف الاتصال العام، ثم اختبر الاتصال وأنشئ المساحة من الأزرار أدناه.'));return true;}
 const old=data.settings,tenant=data.v12?.tenant;
 // Keep a previously paired school service when enabling local work. It stays
 // disabled until the setup wizard confirms the school and its owner.
 const connection=w.SchoolSyncProfileCore.config(data),paired=profile(plan.schoolId);
 const endpoint=connection.schoolId===plan.schoolId?connection.endpoint:'';
 if(endpoint&&paired&&![paired.localEndpoint,paired.privateEndpoint].includes(endpoint))
   throw Error('الرابط المحفوظ يختلف عن عنوان شبكة المدرسة المقترنة. راجع الرابط قبل تهيئة المساحة المحلية.');
 w.SchoolAutoSync?.pause?.();
 data.settings={...old,localWorkspace435:plan,localSetupOwnerId:actor.id,localSetupPending:true,syncUrl:endpoint,syncApiUrl:endpoint,syncEnabled:false,autoSync:false,syncPolicyConfigured:true,syncV6:{...(old.syncV6||{}),endpoint,enabled:false,autoAfterSave:false,autoOnLogin:false}};
 data.v12={...data.v12,tenant:{...tenant,endpoint}};
 let accepted=false;try{if(typeof w.saveDb!=='function'||w.saveDb('إنشاء مساحة المدرسة المحلية دون موقع')===false)throw Error('لم يبدأ الحفظ المحلي.');accepted=true;if(w.__schoolNativeHost)await w.SchoolOfflineData.committed();}
 catch(e){if(!accepted){data.settings=old;data.v12.tenant=tenant;}throw Error((accepted?'لم يتأكد الحفظ؛ احتفظنا بالمساحة للمراجعة دون إعلان النجاح. ':'')+e.message);}
 if(w.db!==data||w.currentUser!==actor)throw Error('حُفظت المساحة الأصلية؛ تغيرت الجلسة الحالية.');
 w.SchoolSyncCenter?.show();report('تم حفظ مساحة المدرسة محليًا. لا تحتاج VPS. لتزامن الجوالات جهز خدمة الكمبيوتر واقترن بها مبكرًا قبل إدخال مستندات مالية قائمة.');return true;
}
async function attach(){const text=String(d.getElementById('hybridProfile435')?.value||'').trim(),card=w.SchoolConnectionCore?.parse(text),p=card?.h?C.profile(card.h):C.parse(text),data=w.db,actor=w.currentUser,context=wifiContext497();C.assertAttach(data,p,profile(p.schoolId));if(!C.manager(actor))throw Error('تهيئة اتصال الإدارة للمدير فقط.');const out=card?await native('pair-card',{card:text}):await native('pair',{profile:p});if(!currentWifi497(context))throw Error('تغيرت المدرسة أثناء الفحص.');remember(out.profile);
 const oldSettings=data.settings,oldV12=data.v12;
 let accepted=false;
 try{
  data.settings={...oldSettings,syncV6:{...(oldSettings.syncV6||{})}};
  data.v12={...oldV12,tenant:{...oldV12?.tenant}};
  w.SchoolSyncProfileCore.apply(data,{endpoint:p.localEndpoint,schoolId:p.schoolId,token:w.SchoolSyncProfileCore.config(data).token},false);
  data.settings.hybridLink435=p;
  if(typeof w.saveDb!=='function'||w.saveDb('حفظ اتصال خادم المدرسة المحلي المتحقق')===false)throw Error('رفض الحفظ المحلي.');
  accepted=true;
  if(w.__schoolNativeHost)await w.SchoolOfflineData.committed();
 }catch(e){
  if(!accepted){data.settings=oldSettings;data.v12=oldV12;}
  throw Error('ملف الثقة محفوظ، لكن لم يتأكد حفظ إعداد النموذج. لا تنشئ مساحة قبل مراجعة الحالة. '+e.message);
 }
 if(!currentWifi497(context))return false;
 w.SchoolSyncCenter?.show();report(C.label(out.route)+' — اختبر الاتصال ثم أنشئ المساحة على خدمة الكمبيوتر. هذا ليس نقلًا لمدرسة VPS قائمة.');return true;
}
// Only public network status is retained in JS. The password stays in the
// native encrypted store, not in database settings, sync packets or localStorage.
function wifiState435(){return wifiStates435.get(C.currentSchool(w.db))||null;}
function wifiPlatform497(state){return String(state?.platform||(w.__schoolDesktopHost?'windows':w.__schoolNativeHost?'android':'browser')).toLowerCase();}
function publicWifi497(state){
 const schoolId=String(state?.schoolId||''),platform=wifiPlatform497(state),android=platform==='android',reportedSchool=String(state?.runningSchoolId||(!android&&state?.running?schoolId:''));
 // Legacy Windows retains the last school after releasing its publisher; that is not a live owner.
 const runningSchoolId=!android&&state?.running!==true&&['Stopped','Idle','Failed','Aborted'].includes(String(state?.status||''))?'':reportedSchool,foreign=!!runningSchoolId&&runningSchoolId!==schoolId,ownedByThisApp=state?.ownedByThisApp===true;
 const running=state?.running===true&&!foreign&&(!android||ownedByThisApp&&runningSchoolId===schoolId),status=foreign?'OtherSchoolRunning':android&&state?.status==='Running'&&!running?'StateUncertain':String(state?.status||'');
 return{protocol:Number(state?.protocol||435),platform,mode:String(state?.mode||''),schoolId,runningSchoolId,ownedByThisApp,running,status,ssid:android&&!running?'':String(state?.ssid||''),hasSavedPassword:!android&&state?.hasSavedPassword===true,settingsSaved:!android&&state?.settingsSaved===true,message:String(state?.message||''),addresses:Array.isArray(state?.addresses)?state.addresses.map(String):[],reasonCode:String(state?.reasonCode||''),supportedPlatform:state?.supportedPlatform!==false,apiAvailable:state?.apiAvailable===true,canStart:state?.canStart===true&&!foreign&&!['Starting','Running','Stopping','StateUncertain'].includes(status),canStop:state?.canStop===true&&!foreign&&(ownedByThisApp||android&&['Starting','StateUncertain','Stopping'].includes(status)&&runningSchoolId===schoolId),canOpenSettings:state?.canOpenSettings!==false,credentialsAvailable:state?.credentialsAvailable===true&&running&&ownedByThisApp,permissionState:String(state?.permissionState||''),staConnected:state?.staConnected===true,staApConcurrencySupported:typeof state?.staApConcurrencySupported==='boolean'?state.staApConcurrencySupported:null,networkStateKnown:state?.networkStateKnown===true,supportsCustomCredentials:!android&&state?.supportsCustomCredentials!==false,requiresGeneratedCredentials:android||state?.requiresGeneratedCredentials===true,internetSharing:state?.internetSharing===true,serverReadiness:'NotChecked',hostRouteVerified:false,pendingReleaseCount:Number.isSafeInteger(state?.pendingReleaseCount)&&state.pendingReleaseCount>0?state.pendingReleaseCount:0,cleanupMessage:String(state?.cleanupMessage||''),persistsAcrossTabs:state?.persistsAcrossTabs!==false};
}
function actorStamp497(){const u=w.currentUser;return JSON.stringify([u?.id,u?.username,u?.role,u?.active,u?.deletedAt,u?.accountStatus,u?.blockedUntil,u?.isFullAdmin,u?.roleTemplateActive,u?.roleTemplatePermissions,u?.roleTemplateScope,u?.officePermissions,u?.permissions,u?.branchId]);}
function wifiContext497(){return{database:w.db,actor:w.currentUser,epoch:w.__workspaceEpoch,schoolId:C.currentSchool(w.db),stamp:actorStamp497()};}
function currentWifi497(context){return !!context&&w.db===context.database&&w.currentUser===context.actor&&w.__workspaceEpoch===context.epoch&&C.currentSchool(w.db)===context.schoolId&&actorStamp497()===context.stamp&&C.manager(w.currentUser)&&!w.SchoolEntryIsolation?.demo;}
function rememberWifi435(state){
 const school=String(state?.schoolId||'');if(!school)return;
 wifiStates435.set(school,{...publicWifi497(state),checkedAt497:Date.now()});
}
function wifiDisabled497(action,state=wifiState435()){
 if(busy||w.SchoolSyncCenter?.isBusy?.()===true||w.__schoolNativeHost!==true||!C.manager(w.currentUser)||w.SchoolEntryIsolation?.demo)return true;
 if(action==='wifi-status')return false;
 if(action!=='wifi-settings'&&(state?.status==='OtherSchoolRunning'||state?.runningSchoolId&&state.runningSchoolId!==C.currentSchool(w.db)))return true;
 if(wifiPending497&&currentWifi497(wifiPending497.context))return !(action==='wifi-stop'&&wifiPending497.action==='wifi-start');
 if(action==='wifi-settings')return state?.canOpenSettings===false;
 if(wifiPlatform497(state)!=='android')return false;
 return action==='wifi-start'?!state?.canStart:action==='wifi-stop'?!state?.canStop:action==='wifi-credentials'?!state?.credentialsAvailable:true;
}
function wifiText497(state){if(!state)return 'جارٍ قراءة الحالة الفعلية للشبكة…';const label=wifiPending497?.action==='wifi-start'&&currentWifi497(wifiPending497.context)?'جارٍ انتظار إذن الجهاز أو تأكيد تشغيل الشبكة':state.running?'● الشبكة تعمل':({Idle:'○ الشبكة متوقفة',PermissionRequired:'يلزم إذن الجهاز لبدء الشبكة',PermissionDenied:'لم يُمنح إذن إنشاء الشبكة',Starting:'جارٍ انتظار تأكيد إنشاء الشبكة',Stopping:'جارٍ إيقاف شبكة التطبيق',StateUncertain:'حالة الشبكة غير مؤكدة؛ حدّث الحالة قبل إعادة التشغيل',Failed:'لم ينجح إنشاء الشبكة',Unsupported:'إنشاء الشبكة من التطبيق غير متاح على هذا الجهاز',OtherSchoolRunning:'تعمل شبكة لمدرسة أخرى؛ لا يمكن التحكم بها من هذه المدرسة'})[state.status]||'○ الشبكة متوقفة';return label+' — '+(state.hasSavedPassword?'الإعدادات محفوظة مشفرة. ':'')+state.message+(state.pendingReleaseCount?' — تنبيه: '+(state.cleanupMessage||'لم يتأكد تحرير '+state.pendingReleaseCount+' حجز شبكة سابق لهذا التطبيق؛ راجع الحالة وأعد الإيقاف.'):(state.cleanupMessage?' — '+state.cleanupMessage:''))+(state.checkedAt497?' — آخر قراءة: '+new Date(state.checkedAt497).toLocaleTimeString('ar'):'');}
function paintWifi435(){
 const box=d.getElementById('hybridWifiPane435'),state=wifiState435();if(!box||!state||box.dataset.school!==state.schoolId)return;
 const name=d.getElementById('hybridSsid435');if(name&&!name.dataset.wifiDirty435&&(state.ssid||wifiPlatform497(state)==='android'))name.value=state.ssid;
 const password=d.getElementById('hybridWifiPassword435');if(password)password.placeholder=state.hasSavedPassword?'محفوظة على الكمبيوتر — اتركها فارغة لاستخدامها':'8–63 محرفًا إنجليزيًا دون فراغات';
 const status=d.getElementById('hybridWifiStatus435');if(status){status.textContent=(box.dataset.wifiRead435==='pending'?'جارٍ تحديث الحالة؛ آخر حالة مقروءة: ':'')+wifiText497(state);status.dataset.running=String(state.running&&!state.pendingReleaseCount&&box.dataset.wifiRead435!=='pending');status.dataset.wifiState=state.status;}
 for(const button of box.querySelectorAll?.('[data-hybrid435]')||[])button.disabled=wifiDisabled497(button.dataset.hybrid435,state);
}
async function hydrateWifi435(school){
 const box=d.getElementById('hybridWifiPane435');if(!box||box.dataset.school!==school||box.dataset.wifiRead435||!C.manager(w.currentUser))return;
 const context=wifiContext497();box.dataset.wifiRead435='pending';paintWifi435();await readWifi497(context);if(currentWifi497(context)&&box===d.getElementById('hybridWifiPane435')){box.dataset.wifiRead435='done';paintWifi435();}
}
function refreshWifi497(read=true){paintWifi435();const box=d.getElementById('hybridWifiPane435');if(read&&box){if(box.dataset.wifiRead435!=='pending')delete box.dataset.wifiRead435;void hydrateWifi435(C.currentSchool(w.db));}}
async function readWifi497(context){const ticket=++wifiRead497,version=wifiRequest497;try{const out=await native('wifi-status');if(!currentWifi497(context)||ticket!==wifiRead497||version!==wifiRequest497)return false;if(out.wifi?.schoolId!==context.schoolId)throw Object.assign(Error('لم تصل حالة شبكة مطابقة لهذه المدرسة؛ حدّث الحالة.'),{code:'WIFI_SCHOOL_MISMATCH497'});rememberWifi435(out.wifi);return true;}catch(e){if(!currentWifi497(context)||ticket!==wifiRead497||version!==wifiRequest497)return false;if(e.details?.wifi?.schoolId===context.schoolId)rememberWifi435(e.details.wifi);else rememberWifi435({...wifiState435(),schoolId:context.schoolId,platform:wifiPlatform497(wifiState435()),status:'StateUncertain',running:false,canStart:false,reasonCode:e.code||'WIFI_STATUS_UNCONFIRMED497',message:e.message});const status=d.getElementById('hybridWifiStatus435');if(status)status.textContent=e.message;return false;}finally{if(currentWifi497(context))paintWifi435();}}
function wifiPanel435(){
 const school=C.currentSchool(w.db),state=wifiState435(),android=wifiPlatform497(state)==='android',context=wifiContext497();if(w.__schoolNativeHost)setTimeout(()=>{if(currentWifi497(context))void hydrateWifi435(school);},0);
 const button=(action,title)=>'<button type="button" data-hybrid435="'+action+'" '+(wifiDisabled497(action,state)?'disabled':'')+'>'+title+'</button>';
 const fields=android?'<label>اسم الشبكة الذي يولده الجهاز<input id="hybridSsid435" readonly dir="ltr" value="'+esc(state?.ssid||'')+'" placeholder="يظهر الاسم الفعلي بعد تأكيد التشغيل"></label>':'<div class="hy435-grid"><label>اسم الشبكة<input id="hybridSsid435" value="'+esc(state?.ssid||'DIRECT-School')+'" maxlength="32" dir="ltr"></label><label>كلمة مرور الشبكة<input id="hybridWifiPassword435" type="password" autocomplete="new-password" maxlength="63" dir="ltr" placeholder="'+(state?.hasSavedPassword?'محفوظة — اتركها فارغة لاستخدامها':'8–63 محرفًا إنجليزيًا دون فراغات')+'"></label></div>';
 return '<details id="hybridWifiPane435" data-school="'+esc(school)+'" open><summary>'+(android?'إنشاء شبكة محلية من هذا الجهاز':'شبكة الكمبيوتر — إعدادات محفوظة')+'</summary><p>'+(android?'ينشئ Android اسم الشبكة وكلمة مرورها تلقائيًا. هذه شبكة محلية دون مشاركة الإنترنت؛ يمكن للكمبيوتر والأجهزة الانضمام إليها. اعرض بيانات الانضمام من نافذة الجهاز الآمنة.':'تبقى الشبكة تعمل أثناء التنقل بين التبويبات. إغلاق البرنامج أو سكون الكمبيوتر يوقف الاتصال. لا تشغل Mobile Hotspot بالتزامن مع بث البرنامج.')+'</p>'+fields+'<div class="hy435-wifi-actions">'+(!android?button('wifi-save','حفظ الإعدادات'):'')+button('wifi-start','تشغيل الشبكة')+button('wifi-status','تحديث الحالة والعناوين')+button('wifi-stop','إيقاف شبكة التطبيق')+(android?button('wifi-credentials','عرض بيانات الانضمام من الجهاز')+button('wifi-settings','فتح إعدادات الشبكة في الجهاز'):'')+'</div><p id="hybridWifiStatus435" role="status" aria-live="polite" data-running="'+String(state?.running===true&&!state?.pendingReleaseCount)+'">'+esc(wifiText497(state))+'</p><small>'+(android?'لا تُرسل كلمة مرور الشبكة إلى شاشة التطبيق أو المزامنة.':'تُحفظ كلمة الشبكة مشفرة لهذا مستخدم Windows فقط. لا تظهر في ملف الاتصال العام ولا تُرسل بالمزامنة.')+' خدمة المدرسة على الكمبيوتر مستقلة عن بث الشبكة؛ بعد الاتصال اختبر خدمة المدرسة من تبويب المزامنة. تشغيل الشبكة وحده لا يثبت جاهزية المزامنة.</small></details>';
}
function networkPanel497(){return '<section class="hy435-panel" aria-labelledby="hybridNetworkTitle497"><div class="hy435-body"><h3 id="hybridNetworkTitle497">شبكة المدرسة المحلية</h3><p>يمكن فتح الشبكة دون إنترنت أو رابط استضافة أو إنشاء مساحة خادم. يظل الكمبيوتر خادم بيانات المدرسة؛ إنشاء الشبكة لا ينقل بيانات المدرسة أو يغيّر رابط المزامنة.</p>'+wifiPanel435()+'</div></section>';}
function panel(options={}){const s=w.db?.settings||{},p=profile(),local=!!s.localWorkspace435;return `<details class="hy435-panel" ${local||p?'open':''}><summary>المدرسة المحلية وشبكة الكمبيوتر <small>محلي / شبكة خاصة مشفّرة</small></summary><div class="hy435-body"><p>الجهاز الرئيسي الحالي: كمبيوتر المدرسة Windows. داخل المدرسة يكفي الاتصال بشبكتها وتشغيل خدمة المدرسة؛ لا يلزم الإنترنت. اربط الجهاز أول مرة ببطاقة SCH1 من الإدارة؛ بعدها يكتشف التطبيق الخدمة ويتحقق من هويتها قبل إرسال بيانات الدخول.</p><p class="hy435-warning">خارج المدرسة: يحتاج الكمبيوتر والأجهزة إلى شبكة خاصة مجهزة مثل Tailscale/WireGuard، أو وسيط الاتصال المقترن. قاعدة المدرسة تبقى على الكمبيوتر. إذا تعذر الوصول إليه تبقى العمليات محفوظة بانتظار الاتصال. استضافة المدرسة على Android ونقل الجهاز الرئيسي لم يُعتمدا بعد.</p><button type="button" data-hybrid435="local">${local?'مراجعة المساحة المحلية':'إنشاء مساحة محلية دون VPS'}</button><div class="hy435-grid"><label>رمز المدرسة أو ملف الاتصال العام للكمبيوتر<textarea id="hybridProfile435" dir="ltr" rows="7" spellcheck="false" placeholder="SCH1.… أو school-connection.public.json" maxlength="6000">${p?esc(JSON.stringify(p,null,2)):''}</textarea></label><section><h4>الربط والتحقق</h4><p>ألصق رمز SCH1 من SchoolSetup ليُفحص الخادم المشفّر تلقائيًا عبر شبكة المدرسة أو VPN. يمكنك أيضًا استخدام ملف الاتصال العام بالطريقة الإدارية السابقة. لا تلصق local-host.json أو أي كلمة مرور. فحص الاتصال يسبق إنشاء مساحة المدرسة ومزامنة مستخدميها.</p><button type="button" data-hybrid435="pair">اعتماد وفحص اتصال الكمبيوتر</button><button type="button" data-hybrid435="probe">فحص المسار الحالي</button><button type="button" data-hybrid435="internet-only">فحص وتفعيل المزامنة عبر الإنترنت فقط</button><p>بعد إنشاء المساحة ووصول إقرار مزامنة الحسابات، انسخ رمز دخول المدرسة من SchoolSetup أو رسالة الحساب. يستخدم الجميع نسخة التطبيق العامة ويدخلون اسم المستخدم وكلمة المرور والرمز في حقل رمز المدرسة. يختار التطبيق شبكة المدرسة أو VPN تلقائيًا؛ لا تظهر نافذة اعتماد اتصال إضافية.</p></section></div><p>القناة البعيدة: ${p?.privateEndpoint?'شبكة خاصة مقترنة — يلزم تشغيل VPN على الجهازين':p?.cloudEndpoint?'وسيط اتصال مقترن — يلزم بقاء الكمبيوتر متصلًا':'غير مجهزة؛ يعمل الاتصال داخل المدرسة فقط'}.</p><p>آخر مزامنة وأعداد المعلق والمرفوض والتعارضات موجودة في «تشخيص هذا الجهاز». نجاح فحص الاتصال وحده لا يعني اكتمال المزامنة.</p>${options.includeWifi!==false&&w.__schoolDesktopHost?wifiPanel435():''}<p id="hybridStatus435" role="status">${local?'المساحة محلية؛ لا يعني هذا أن خدمة الجوالات جاهزة.':'الوضع الحالي لم يتغير. هذه إضافة اختيارية.'}</p></div></details>`;}
async function runWifi497(action){
 const context=wifiContext497();let operation=null;
 try{
  if(!C.manager(w.currentUser)||w.SchoolEntryIsolation?.demo)throw Error('الإجراء متاح لمدير المدرسة الفعلية فقط.');
  if(wifiDisabled497(action)){const state=wifiState435();throw Object.assign(Error(state?.status==='OtherSchoolRunning'?'تعمل شبكة لمدرسة أخرى؛ افتح مدرستها للتحكم بها.':state?.status==='StateUncertain'?'حدّث حالة الشبكة قبل محاولة تشغيلها مجددًا.':'هذا الإجراء غير متاح في الحالة الحالية؛ حدّث حالة الشبكة وراجع رسالة الجهاز.'),{code:'WIFI_ACTION_UNAVAILABLE497'});}
  if(action==='wifi-status'){const box=d.getElementById('hybridWifiPane435');if(box?.dataset.wifiRead435==='pending')return false;if(box)box.dataset.wifiRead435='pending';const result=await readWifi497(context);if(currentWifi497(context)&&box===d.getElementById('hybridWifiPane435')){if(box)box.dataset.wifiRead435='done';paintWifi435();}return result;}
  operation={action,context,version:++wifiRequest497};wifiPending497=operation;++wifiRead497;paintWifi435();
  const custom=wifiPlatform497(wifiState435())!=='android'&&['wifi-start','wifi-save'].includes(action),values=custom?{ssid:d.getElementById('hybridSsid435')?.value||'',password:d.getElementById('hybridWifiPassword435')?.value||''}:{};
  const out=await native(action,values);if(!currentWifi497(context)||wifiPending497!==operation||operation.version!==wifiRequest497)return false;++wifiRequest497;
  if(out.wifi?.schoolId!==context.schoolId)throw Object.assign(Error('لم تصل حالة شبكة مطابقة لهذه المدرسة؛ حدّث الحالة.'),{code:'WIFI_SCHOOL_MISMATCH497'});
  rememberWifi435(out.wifi);if(out.wifi.settingsSaved&&d.getElementById('hybridWifiPassword435'))d.getElementById('hybridWifiPassword435').value='';return action==='wifi-start'?wifiState435()?.running===true:true;
 }catch(e){
  if(!currentWifi497(context)||operation&&wifiPending497!==operation)return false;if(operation)++wifiRequest497;
  if(e.details?.wifi?.schoolId===context.schoolId)rememberWifi435(e.details.wifi);else if(['HYBRID_TIMEOUT','WIFI_SCHOOL_MISMATCH497'].includes(e.code)&&['wifi-start','wifi-stop'].includes(action))rememberWifi435({...wifiState435(),schoolId:context.schoolId,platform:wifiPlatform497(wifiState435()),status:'StateUncertain',running:false,canStart:false,canStop:false,reasonCode:e.code,message:e.message});
  paintWifi435();const status=d.getElementById('hybridWifiStatus435');if(status)status.textContent=e.message;w.toast?.(e.message);return false;
 }finally{if(operation&&wifiPending497===operation)wifiPending497=null;if(currentWifi497(context))paintWifi435();}
}
async function run(action){if(String(action).startsWith('wifi-'))return runWifi497(action);if(busy||wifiPending497&&currentWifi497(wifiPending497.context))return false;const context=wifiContext497();busy=true;try{if(!C.manager(w.currentUser)||w.SchoolEntryIsolation?.demo)throw Error('الإجراء متاح لمدير المدرسة الفعلية فقط.');if(action==='local')await localWorkspace();else if(action==='pair')await attach();else{const values=['wifi-start','wifi-save'].includes(action)?{ssid:d.getElementById('hybridSsid435')?.value||'',password:d.getElementById('hybridWifiPassword435')?.value||''}:{};const out=await native(action,values);if(!currentWifi497(context))return false;if(out.wifi){rememberWifi435(out.wifi);if(out.wifi.settingsSaved&&d.getElementById('hybridWifiPassword435'))d.getElementById('hybridWifiPassword435').value='';paintWifi435();}if(out.profile)remember(out.profile);report(out.internetOnly?'تم التحقق من القناة البعيدة وتفعيل المزامنة عبر الإنترنت فقط. تبقى البيانات المحلية متاحة دون اتصال.':out.wifi?out.wifi.message+' '+(out.wifi.addresses||[]).join('، '):out.profile?C.label(out.route)+' — الكمبيوتر هو سلطة البيانات الوحيدة.':'لا يوجد ملف اتصال مقترن لهذه المدرسة.');}}catch(e){if(w.db===context.database&&w.currentUser===context.actor&&w.__workspaceEpoch===context.epoch&&C.currentSchool(w.db)===context.schoolId)report(e.message);}finally{busy=false;}}
function refreshVisibleWifi497(){const box=d.getElementById('hybridWifiPane435');if(!d.hidden&&box&&!box.closest?.('[hidden]')&&C.manager(w.currentUser))refreshWifi497();}
w.addEventListener?.('focus',refreshVisibleWifi497);d.addEventListener('visibilitychange',()=>{if(!d.hidden)refreshVisibleWifi497();});
d.addEventListener('input',e=>{if(e.target?.id==='hybridSsid435')e.target.dataset.wifiDirty435='1';});
d.addEventListener('click',e=>{const b=e.target.closest?.('[data-hybrid435]');if(b){e.preventDefault();void run(b.dataset.hybrid435);}});

let loginCheckBusy436=false,networkTimer436=0;
function loginFailure(error,schoolId){
 const code=String(error?.code||error?.details?.code||''),p=profile(w.SchoolSyncProfileCore?.schoolCode?.(schoolId)||schoolId);
 // Do not disclose whether an unauthenticated username exists. Never change credentials.
 if(code==='LOGIN_FAILED'&&p)return 'وصل الطلب إلى خادم المدرسة، لكن لم يُقبل الحساب. راجع اسم المستخدم وكلمة مروره كما جهزتهما الإدارة. لا تُنشئ مدرسة أخرى ولا تغيّر رمزها. [LOGIN_FAILED]';
 if(['SCHOOL_CODE_NOT_PAIRED','SCHOOL_CONNECTION_REQUIRED'].includes(code))return String(error.message);
 if(p&&['AUTH_TIMEOUT','HYBRID_LOCAL_UNAVAILABLE','HYBRID_BACKEND_NOT_READY'].includes(code))return 'تعذر الوصول إلى خدمة المدرسة. اتصل بشبكة الكمبيوتر وأبق الخادم يعمل؛ الإنترنت ليس مطلوبًا داخل المدرسة. استخدم «فحص اتصال المدرسة» لمعرفة المسار. ['+code+']';
 return String(error?.message||error||'تعذر الدخول');
}
async function checkLoginConnection436(){
 if(loginCheckBusy436)return;loginCheckBusy436=true;const box=d.getElementById('schoolLoginConnection436'),input=d.getElementById('spLoginSchoolCode');
 try{const code=w.SchoolSyncProfileCore.schoolCode(input?.value||'');if(!w.SchoolSyncProfileCore.schoolValid(code))throw Error('أدخل رمز المدرسة الظاهر في كمبيوتر المدير أولًا.');if(input)input.value=code;if(box)box.textContent='جارٍ فحص هوية خدمة المدرسة دون إرسال اسم المستخدم أو كلمة المرور…';
  const out=await native('login-check',{schoolId:code});if(box)box.textContent=out.ready?(out.route==='local'?'خادم المدرسة المحلي جاهز — لا تحتاج إلى الإنترنت.':'خادم المدرسة جاهز عبر قناة الإنترنت المقترنة.'):(out.message||'لم تُجهز وجهة موثوقة لهذه المدرسة على الجهاز.');
 }catch(e){if(box)box.textContent=String(e.message)+' ['+String(e.code||'CONNECTION_CHECK')+']';}finally{loginCheckBusy436=false;}
}
function installLoginCheck436(){/* Login diagnostics remain available through checkLoginConnection and support settings. */}
function networkChanged436(){clearTimeout(networkTimer436);networkTimer436=setTimeout(()=>{if(!w.currentUser||w.SchoolEntryIsolation?.demo||d.hidden)return;d.dispatchEvent(new CustomEvent('school-network-changed436',{detail:{source:'native-network'}}));},350);}
d.addEventListener('click',e=>{if(e.target.closest?.('[data-school-connection-check436]')){e.preventDefault();void checkLoginConnection436();}});
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',installLoginCheck436,{once:true});else installLoginCheck436();
w.SchoolHybrid435={profile,canUseLocal,blocked,receive,prepareLogin,prepareSetup449,directoryStatus449,acceptLoginCard462,pairDescriptor,panel,networkPanel:networkPanel497,wifiPanel:wifiPanel435,refreshWifi:refreshWifi497,run,localWorkspace,wifiState:wifiState435,loginFailure,checkLoginConnection:checkLoginConnection436,networkChanged436,patch:'TeacherSync436'};
})(window,document);
