/* Authentication remains in SchoolLogin. This module only selects isolated workspaces. */
(function(w,d){'use strict';const I=w.SchoolEntryIsolation;if(!I)return;let busy=false,verified=null,observer,pending=false,leaving=false,demoLoginTimer=0,logoutTask=null;const requests=new Map();
const roles=[['admin','مدير النظام','gear'],['teacher','المعلم','teacher'],['parent','ولي الأمر','family'],['student','الطالب','student']];
function message(s){const e=d.getElementById('entryError')||d.getElementById('spLoginError');if(e)e.textContent=s;else w.toast?.(s);}
function command(action,values={}){return new Promise((resolve,reject)=>{const id='ws'+Date.now()+Math.random().toString(16).slice(2);const streamed=action==='workspace-school-login489'&&w.__workspaceSchoolLogin489?.streamDatabase721===true,staged724=action==='workspace-school-login489'&&!!w.__workspaceSchoolLogin489?.stagedToken724;
 if(streamed)w.SchoolWorkspaceTransfer721.begin(id,w.__workspaceSchoolLogin489.database);
 // Native logout may await a five-minute flush; retain a bounded minute for bridge overhead.
 const timeout=streamed||staged724?600000:action==='workspace-logout'?360000:60000;
 function expire(){const left=streamed?w.SchoolWorkspaceTransfer721.lastProgress(id)+timeout-Date.now():0;
  if(left>0&&requests.has(id)){requests.get(id).timer=setTimeout(expire,left);return;}
  if(streamed)w.SchoolWorkspaceTransfer721.close(id);requests.delete(id);reject(Object.assign(Error('تأخر تأكيد خدمة الجهاز. بقيت البيانات محفوظة؛ انتظر اكتمال الحفظ ثم أعد المحاولة.'),{code:'WORKSPACE_COMMAND_TIMEOUT495'}));}const timer=setTimeout(expire,timeout);requests.set(id,{resolve,reject,timer});const query=new URLSearchParams({id,epoch:String(w.__workspaceEpoch||''),...values});if(!w.schoolAppNavigate?.('schoolapp://'+action+'?'+query)){clearTimeout(timer);if(streamed)w.SchoolWorkspaceTransfer721.close(id);requests.delete(id);reject(Error('جسر التطبيق غير جاهز.'));}});}
function receive(id,result){const p=requests.get(id);if(!p)return;w.SchoolWorkspaceTransfer721?.close(id);clearTimeout(p.timer);requests.delete(id);result?.ok?p.resolve(result):p.reject(Error(result?.message||'تعذر تغيير مساحة العمل.'));}
async function change(mode,role=''){if(busy)return false;if(mode==='demo'&&I.locked())throw Error('تم اعتماد حساب المدرسة؛ الدخول التجريبي غير متاح على هذا الجهاز.');if(mode==='demo'&&!I.demo&&w.currentUser)throw Error('سجّل الخروج أولاً.');busy=true;try{if(I.native)return await command('workspace-switch',{mode,role});const url=new URL(location.href);url.searchParams.delete('workspace');url.searchParams.delete('role');if(mode==='demo'){url.searchParams.set('workspace','demo');url.searchParams.set('role',role);}location.assign(url.href);return true;}finally{busy=false;}}
function logout(preserveUsername=false){
 if(logoutTask)return logoutTask;leaving=true;clearTimeout(demoLoginTimer);
 let cancelPause495;logoutTask=(async()=>{cancelPause495=w.SchoolAutoSync?.pause();
  if(I.native){
   const reviewOnly730=w.db?._localSyncV2?.quarantineReviewOnly512===true;
   if(reviewOnly730){
    // A review cannot create a manager marker or acknowledge a new checkpoint.
    // Check its existing pending/failure state before the native logout command.
    if(typeof w.SchoolAutoSync?.flushLocal400!=='function')throw Error('خدمة التحقق من حفظ نسخة المراجعة غير جاهزة؛ أعد المحاولة.');
    await w.SchoolAutoSync.flushLocal400();
   }
   const outgoing=w.currentUser;
   if(!reviewOnly730&&outgoing?.id!=null&&w.db?.v12?.tenant?.registered===true&&!w.db?.v12?.scopedBootstrap&&
      w.SchoolAdminSchoolLink?.manager?.(outgoing)===true&&w.SchoolAutoSync?.saveLocal370){
    w.db._localSyncV2=w.db._localSyncV2||{};
    if(w.db._localSyncV2.workspaceManagerId720!==String(outgoing.id)){
     w.db._localSyncV2.workspaceManagerId720=String(outgoing.id);
     await w.SchoolAutoSync.saveLocal370(w.db);
    }
   }
   if(!reviewOnly730&&await w.SchoolOfflineData?.committed?.()===false)throw Error('لم يؤكد الجهاز حفظ تعديلات الحساب قبل تسجيل الخروج.');await command('workspace-logout');
   w.SchoolSession250?.clear();w.__schoolNativeSession=null;w.__schoolSessionPersist=null;w.__spBiometricEnrollment=null;
   if(typeof w.SchoolV1393Targeted?.logoutToLogin!=='function')throw Error('واجهة تسجيل الدخول غير جاهزة. أعد فتح التطبيق دون مسح البيانات.');
   w.SchoolV1393Targeted.logoutToLogin(false,!!preserveUsername);
   leaving=false;logoutTask=null;return true;
  }
  if(w.db?._localSyncV2?.quarantineReviewOnly512!==true&&w.saveDb?.('تسجيل الخروج')===false)throw Error('تعذر حفظ بيانات الجهاز قبل الخروج.');
  w.SchoolSession250?.clear();w.SchoolV1393Targeted?.logoutToLogin?.(false,!!preserveUsername);
  w.__schoolNativeSession=null;w.__schoolSessionPersist=null;w.__spBiometricEnrollment=null;
  const url=new URL(location.href);url.searchParams.delete('workspace');url.searchParams.delete('role');url.hash='';
  location.replace(url.href);return true;
 })().catch(error=>{leaving=false;logoutTask=null;if(error.code!=='WORKSPACE_COMMAND_TIMEOUT495'&&typeof cancelPause495==='function')cancelPause495();const detail=error.message||'تعذر إنهاء الجلسة. أعد المحاولة.';message(detail);if(w.currentUser&&(d.getElementById('entryError')||d.getElementById('spLoginError')))w.toast?.(detail);return false;});return logoutTask;
}
function canSelectParentSchool(){const account=w.currentUser||w.db?.users?.find(u=>String(u.username||'').toLowerCase()===String(w.db?.settings?.offlineAccount?.username||'').toLowerCase());return !w.__schoolDesktopHost&&(w.__schoolNativeHost||w.matchMedia?.('(max-width:700px)').matches)&&w.SchoolPortalCore?.role(account)==='parent'&&(I.profiles?.()||[]).some(p=>p.role==='parent');}
function eligibleParent487(account){return !!account&&account.active!==false&&!account.deletedAt&&!['disabled','deleted'].includes(String(account.accountStatus||'').toLowerCase())&&w.SchoolPortalCore.role(account)==='parent';}
function preserveParentPending487(previous,incoming,username,code,endpoint){
 if(!previous)return;
 const journal=previous._localSyncAck317;
 if(journal?.operations?.some(x=>!['Acknowledged','Skipped'].includes(x?.status))||journal?.groups?.some(x=>!x?.completed)||previous._localSync302?.changes?.length)throw Error('توجد عمليات إدارية غير محسومة في نسخة المدرسة المطلوبة؛ احتُفظ بها للمراجعة.');
 const queue=previous.v12?.portalQueue;if(!Array.isArray(queue)||!queue.length)return;
 const name=x=>String(x||'').trim().toLowerCase(),old=(previous.users||[]).find(x=>name(x.username)===name(username)),fresh=(incoming.users||[]).find(x=>name(x.username)===name(username)),binding=previous.settings?.offlineAccount;
 if(!eligibleParent487(old)||!eligibleParent487(fresh)||String(old.id)!==String(fresh.id)||!binding||binding.schoolId!==code||binding.endpoint!==endpoint||name(binding.username)!==name(username)||String(binding.userId)!==String(fresh.id)||binding.installationId!==w.SchoolOfflineData.installationId()||!queue.every(x=>x&&typeof x.id==='string'&&x.id&&String(x.userId)===String(fresh.id)))throw Error('لا يطابق اعتماد الحساب العمليات المعلقة للمدرسة المطلوبة؛ لم تُستبدل نسختها.');
 incoming.v12=incoming.v12||{};incoming.v12.portalQueue=JSON.parse(JSON.stringify(queue));
}
async function loginParentSchool(username,password,schoolId){
 if(w.__schoolDesktopHost||!(w.__schoolNativeHost||w.matchMedia?.('(max-width:700px)').matches))throw Error('تبديل المدارس متاح لولي الأمر في تطبيق الجوال فقط.');
 if(I.demo||w.currentUser)throw Error('سجّل الخروج قبل الدخول إلى مدرسة أخرى.');
 if(busy)throw Error('انتظر اكتمال فتح مساحة المدرسة.');busy=true;
 const origin=w.db,epoch=w.__workspaceEpoch;
 const current=()=>{if(w.db!==origin||w.__workspaceEpoch!==epoch||w.currentUser||I.demo)throw Error('تغيرت جلسة الجهاز أثناء دخول المدرسة؛ لم تُستبدل بياناتها.');w.SchoolLogin?.assertCurrent490?.(username,password,schoolId);};
 try{
  username=String(username||'').trim();
  const code=String(schoolId||'').trim().toUpperCase();if(!w.SchoolSyncProfileCore?.schoolValid(code)||!username||!password)throw Error('أدخل حساب المدرسة وكلمة المرور ورمز مدرسة صالحاً.');
  let incoming,cached,endpoint,revision;
  if(I.native)cached=await command('workspace-parent-read',{schoolId:code,username});
  else{try{cached={database:JSON.parse(localStorage['school.official289.'+code+'.school.management.full.v1']||'null')};}catch(error){throw Error('تعذر قراءة نسخة المدرسة المحفوظة؛ لم تُستبدل بياناتها.');}}
  current();
  const previous=cached?.database,expectedCacheHash=cached?.cacheHash||'';
  if(expectedCacheHash&&!previous)throw Error('نسخة المدرسة المطلوبة محفوظة لحساب آخر؛ لم تُستبدل بياناته.');
  let account=previous?.users?.find(u=>String(u.username||'').trim().toLowerCase()===username.toLowerCase()),binding=previous?.settings?.offlineAccount;
  const cachedHere=binding&&binding.schoolId===code&&String(binding.username||'').toLowerCase()===username.toLowerCase()&&String(binding.userId)===String(account?.id)&&binding.installationId===w.SchoolOfflineData.installationId();
  if(eligibleParent487(account)&&cachedHere&&await w.SchoolPassword.matches(account,password))incoming=previous;
  else{
   current();
   endpoint=w.SchoolServer.defaultEndpoint;
   const route=await w.SchoolHybrid435?.prepareLogin?.(code,endpoint,{isolatedParent:true});current();
   if(route){if(route.schoolId!==code)throw Error('اتصال الدخول لا يخص المدرسة المطلوبة.');endpoint=route.endpoint;}
   if(navigator.onLine===false&&!w.SchoolHybrid435?.canUseLocal?.(code))throw Error('اتصل بشبكة المدرسة أو بالإنترنت لاعتماد هذا الحساب أول مرة.');
   const result=await w.SchoolServer.login(username,password,{endpoint,schoolId:code,token:'',isolatedParent487:true},w.SchoolOfflineData.installationId());current();
   if(result?.ok!==true||String(result.schoolId||'').toUpperCase()!==code||result.endpoint!==endpoint||!Number.isSafeInteger(result.revision)||result.revision<0)throw Error('لم يصل اعتماد صحيح لهوية المدرسة ومراجعتها؛ لم تُستبدل البيانات.');
   incoming=result.database;revision=result.revision;cached=null;
   account=incoming?.users?.find(u=>String(u.username||'').trim().toLowerCase()===username.toLowerCase());
   if(result.user&&(String(result.user.id)!==String(account?.id)||String(result.user.username||'').trim().toLowerCase()!==username.toLowerCase()))throw Error('الحساب المعتمد لا يطابق بيانات المدرسة.');
  }
  current();
  if(!eligibleParent487(account))throw Error('تبديل المدارس مخصص لولي الأمر فقط. ادخل بحساب المدرسة المرتبطة بهذا الجهاز.');
  if(String(incoming.settings?.schoolCode||incoming.v12?.tenant?.schoolId||'').trim().toUpperCase()!==code||[incoming.settings?.schoolCode,incoming.v12?.tenant?.schoolId].some(x=>x&&String(x).trim().toUpperCase()!==code))throw Error('بيانات الحساب لا تطابق رمز المدرسة؛ لم تتغير بيانات الجهاز.');
  if(!cached){
   preserveParentPending487(previous,incoming,username,code,endpoint);
   incoming.settings={...incoming.settings,schoolCode:code,syncUrl:endpoint,syncApiUrl:endpoint,workspaceOfficialAuthenticated:true,offlineAccount:{username:username.toLowerCase(),userId:account.id,schoolId:code,endpoint,installationId:w.SchoolOfflineData.installationId(),downloadedAt:new Date().toISOString()}};
   delete incoming.settings.syncToken;delete incoming.settings.fixedSecurityCode;delete incoming.settings.managerCredential375;
   incoming.settings.syncV6={endpoint,schoolId:code,token:''};incoming.v12={...incoming.v12,scopedBootstrap:true,scopedUsername:username,tenant:{...incoming.v12?.tenant,schoolId:code,endpoint,registered:true,revision}};delete incoming.v12.tenant.token;incoming.users=[account];
  }
  if(I.native){w.__workspaceParentLogin290={username,password,schoolId:code,database:incoming,cacheHash:cached?.cacheHash||'',expectedCacheHash};try{await command('workspace-parent-login');}finally{w.__workspaceParentLogin290=null;}return true;}
  if(w.saveDb?.('حفظ مساحة المدرسة قبل دخول مدرسة أخرى')===false)throw Error('تعذر حفظ بيانات المدرسة الحالية.');
  current();localStorage['school.official289.'+code+'.school.management.full.v1']=JSON.stringify(incoming);
  I.rememberSchool(code,incoming.settings.schoolName||incoming.settings.name,'parent');
  const url=new URL(location.href);url.searchParams.set('school',code);url.hash='';location.assign(url.href);return true;
 }finally{busy=false;}
}
function activeAccount489(account){return !!account&&String(account.id||'')&&String(account.role||'')&&account.active!==false&&!account.deletedAt&&!['disabled','deleted'].includes(String(account.accountStatus||'').toLowerCase());}
function assertSchool489(data,code,username){
 const name=x=>String(x||'').trim().toLowerCase(),account=data?.users?.find(x=>name(x.username)===name(username));
 if(!activeAccount489(account)||data?.settings?.demoOffline||String(data?.settings?.schoolCode||data?.v12?.tenant?.schoolId||'').trim().toUpperCase()!==code||[data?.settings?.schoolCode,data?.v12?.tenant?.schoolId].some(x=>x&&String(x).trim().toUpperCase()!==code))throw Error('الحساب أو بياناته لا تطابق المدرسة المطلوبة.');
 return account;
}
function cachedSelection723(result){
 const metadata=result?.selectionMetadata723,token=String(result?.cacheToken723||'');
 if(metadata==null&&!token)return null;
 if(!metadata||typeof metadata!=='object'||Array.isArray(metadata)||!/^[a-f0-9]{64}$/.test(token)||result.database!=null||result.cacheHash||w.__schoolNativeCachedMount714!==true)throw Error('وصف المدرسة المحفوظة غير مكتمل؛ لم تُستبدل بياناتها.');
 return {metadata,token};
}
function stagedOverlay724(result,stage,endpoint,username,installationId){
 const code=stage.schoolId,fresh=stage.account,verifiedKey=result.verifiedSchoolKey425;
 const sharedKey=result.adminKeyVerified===true&&result.syncAuthorized===true&&verifiedKey?.schoolId===code&&verifiedKey?.endpoint===endpoint&&w.SchoolSyncProfileCore.tokenValid(verifiedKey.token)?String(verifiedKey.token).trim():'';
 const settings={schoolCode:code,syncUrl:endpoint,syncApiUrl:endpoint,workspaceOfficialAuthenticated:true,offlineAccount:{username:username.toLowerCase(),userId:fresh.id,schoolId:code,endpoint,installationId,downloadedAt:new Date().toISOString()},managerCredential375:{credential:result.managerCredential375,installationId,endpoint,schoolId:code,userId:String(fresh.id),username:username.toLowerCase()},syncV6:{endpoint,schoolId:code,token:sharedKey}};
 const tenant={schoolId:code,endpoint,registered:true,revision:result.revision};
 if(sharedKey){settings.syncToken=sharedKey;settings.fixedSecurityCode=sharedKey;tenant.token=sharedKey;}
 const hosted=w.SchoolHosted489?.profile?.(code);if(hosted){if(hosted.schoolId!==code||hosted.endpoint!==endpoint)throw Error('ملف الاستضافة لا يطابق الحساب المعتمد.');settings.hostedPrimary489=hosted;}
 return{settings,v12:{tenant}};
}
async function loginSchool489(username,password,schoolId){
 let streamDatabase721=false,staged724=null;
 if(w.__schoolNativeMultiSchool489!==true||!I.native)return loginParentSchool(username,password,schoolId);
 if(I.demo||w.currentUser)throw Error('سجّل الخروج قبل الدخول إلى مدرسة أخرى.');
 if(busy)throw Error('انتظر اكتمال فتح مساحة المدرسة.');busy=true;
 const origin=w.db,epoch=w.__workspaceEpoch;
 const current=()=>{if(w.db!==origin||w.__workspaceEpoch!==epoch||w.currentUser||I.demo)throw Error('تغيّرت جلسة الجهاز أثناء دخول المدرسة؛ بقيت بياناتها محفوظة.');w.SchoolLogin?.assertCurrent490?.(username,password,schoolId);};
 try{
  username=String(username||'').trim();
  const code=String(schoolId||'').trim().toUpperCase(),installationId=w.SchoolOfflineData.installationId();
  if(!w.SchoolSyncProfileCore?.schoolValid(code)||!username||!password)throw Error('أدخل حساب المدرسة وكلمة المرور ورمزها الصحيح.');
  let cached=await command('workspace-school-read489',{schoolId:code,username});current();
  let previous=cached?.database,selection723=cachedSelection723(cached),cachedView723=selection723?.metadata||previous,hash=String(cached?.cacheHash||''),workspaceFile=String(cached?.workspaceFile||'');
  if(!workspaceFile||hash&&!previous)throw Error('نسخة المدرسة محفوظة لحساب آخر؛ افتحها بحسابها السابق قبل تحديث مستخدميها.');
  let incoming=previous,account=cachedView723?assertSchool489(cachedView723,code,username):null,preserveAdministration575=false;
  if(selection723&&w.SchoolAdminSchoolLink?.manager?.(account)!==true)throw Error('وصف المدرسة المحفوظة لا يخص حساب إدارة؛ لم تُستبدل بياناتها.');
  const binding=cachedView723?.settings?.offlineAccount,managerGrant=cachedView723?.settings?.managerCredential375;
  const bindingHere=binding&&binding.schoolId===code&&String(binding.username||'').toLowerCase()===username.toLowerCase()&&String(binding.userId)===String(account?.id)&&binding.installationId===installationId;
  const managerHere=managerGrant&&managerGrant.schoolId===code&&String(managerGrant.username||'').toLowerCase()===username.toLowerCase()&&String(managerGrant.userId)===String(account?.id)&&managerGrant.installationId===installationId;
  const localAccepted=account&&(bindingHere||managerHere)&&(w.SchoolOfficeSync?.eligible?.(account,cachedView723)===true?await w.SchoolOfficeSync.verifyOffline495(cachedView723,account,password,installationId):await w.SchoolPassword.matches(account,password));current();
  if(!localAccepted){
   const mounted=w.SchoolSyncProfileCore?.config?.(origin);
   let endpoint=String(cachedView723?.settings?.syncUrl||cachedView723?.settings?.syncApiUrl||cachedView723?.v12?.tenant?.endpoint||(mounted?.schoolId===code?mounted.endpoint:'')||w.SchoolServer.defaultEndpoint||'');
   const route=await w.SchoolHybrid435?.prepareLogin?.(code,endpoint,{isolatedSchool489:true});current();
   if(route){if(route.schoolId!==code)throw Error('ملف الاتصال يخص مدرسة أخرى.');endpoint=route.endpoint;}
   if(!endpoint){
    // A short school code is an identity, not an encoded host address.
    // A first-device, three-field login requires a publisher-signed public
    // route or signed local/VPN discovery; never guess a VPS by school code.
    const reason=w.SchoolHybrid435?.directoryStatus449?.(code)||'';
    const detail=reason==='SCHOOL_DIRECTORY_UNAVAILABLE'
      ?'دليل المدارس المعتمد غير متاح حاليًا؛ تحقق من خدمته ثم من نشر المدرسة فيه.'
      :reason==='SCHOOL_ROUTE_NOT_FOUND'
      ?'لم يجد دليل المدارس عنوانًا منشورًا ومُوثقًا لهذا الرمز. على مدير المدرسة نشر اتصالها المعتمد في دليل المدارس.'
      :'لم يتوفر دليل اتصال موقّع أو اكتشاف موثوق لهذه المدرسة.';
    throw Object.assign(Error('تعذّر تحديد عنوان خادم المدرسة للرمز المختصر. '+detail+' لم تُرسل كلمة المرور قبل التحقق من هوية المدرسة. لا يحتاج المستخدم إلى QR أو عنوان الاستضافة؛ اطلب من إدارة المدرسة تسجيل استضافتها في دليل المدارس المعتمد.'),{
      code:'SCHOOL_CONNECTION_REQUIRED',details:{reason,schoolId:code,shortCodeAccepted:true,credentialsSent:false}
    });
   }
   if(navigator.onLine===false&&!w.SchoolHybrid435?.canUseLocal?.(code))throw Error('اتصل بشبكة المدرسة أو الإنترنت لاعتماد الحساب أول مرة.');
   const result=await w.SchoolServer.login(username,password,{endpoint,schoolId:code,token:'',isolatedSchool489:true},installationId);current();
   if(result?.ok!==true||String(result.schoolId||'').toUpperCase()!==code||result.endpoint!==endpoint||!Number.isSafeInteger(result.revision)||result.revision<0)throw Error('لم يصل اعتماد مطابق لهوية المدرسة ومراجعتها.');
   const stage=result.nativeBootstrapComplete724!==undefined?w.SchoolNativeBootstrap724?.selection(result,{endpoint,schoolId:code,username,installationId}):null;
   if(result.nativeBootstrapComplete724!==undefined&&!stage)throw Error('تعذر قراءة اعتماد تنزيل المدرسة الأصلي.');
   if(stage)staged724={stage,signature:null,overlay:null};
   const fresh=assertSchool489(stage?.metadata||result.database,code,username);
   if(result.user&&(String(result.user.id)!==String(fresh.id)||String(result.user.username||'').trim().toLowerCase()!==username.toLowerCase()))throw Error('الحساب المعتمد لا يطابق بيانات المدرسة.');
   const freshManager=w.SchoolAdminSchoolLink?.manager?.(fresh)===true;
   if(freshManager&&!cachedView723){
    cached=await command('workspace-school-read489',{schoolId:code,username,administrative:true});current();
    previous=cached?.database;selection723=cachedSelection723(cached);cachedView723=selection723?.metadata||previous;hash=String(cached?.cacheHash||'');workspaceFile=String(cached?.workspaceFile||'');
    if(!workspaceFile||hash&&!previous)throw Error('نسخة الإدارة محفوظة ولا تطابق الحساب؛ بقيت بياناتها وعملياتها دون استبدال.');
    if(cached?.preservedAdministration575===true){
     if(cachedView723||hash)throw Error('ملف استعادة الإدارة ليس مستقلاً.');
     if(!w.confirm('الحساب معتمد من الخادم، لكن توجد نسخة إدارة قديمة لحساب مختلف. هل تفتح نسخة الخادم في مساحة مستقلة؟ ستبقى النسخة القديمة وعملياتها محفوظة للمراجعة ولن تُدمج أو تُحذف.'))return false;
     current();preserveAdministration575=true;
    }
    if(cachedView723)account=assertSchool489(cachedView723,code,username);
    if(selection723&&w.SchoolAdminSchoolLink?.manager?.(account)!==true)throw Error('وصف المدرسة المحفوظة لا يخص حساب إدارة؛ لم تُستبدل بياناتها.');
   }
   if(cachedView723){
    if((w.SchoolAdminSchoolLink?.manager?.(account)===true)!==freshManager)throw Error('تغيّر نوع الحساب بين الإدارة والقسم؛ احتُفظ بنسخته المحلية. راجع إدارة المدرسة لتسوية عملياته قبل تغيير مساحته.');
    if(String(account.id)!==String(fresh.id))throw Error('تغيّر معرّف الحساب؛ بقيت نسخة المدرسة ومعلقاتها دون استبدال.');
    // A fresh remote password proof never downloads over a cached workspace.
    // The mounted controller refreshes its account using the normal login path.
    incoming=previous;
    if(staged724){w.SchoolNativeBootstrap724.cancel(staged724.stage);staged724=null;}
   }else{
    if(stage){
     account=fresh;staged724.overlay=stagedOverlay724(result,stage,endpoint,username,installationId);
     staged724.signature=await w.SchoolNativeBootstrap724.signature(stage,current);current();
    }else{
    incoming={...result.database};account=fresh;
    const manager=w.SchoolAdminSchoolLink?.manager?.(fresh)===true;
    if(manager&&(result.scoped===true||result.adminKeyVerified!==true||result.syncAuthorized!==true||result.passwordOnlyLogin461Version!==1||!/^MG375-[a-f0-9]{64}$/.test(result.managerCredential375||'')))throw Error('لم يعتمد الخادم صلاحية مزامنة الإدارة لهذا الجهاز.');
    if(manager&&typeof w.SchoolAutoSync?.prepareIsolatedLogin494!=='function')throw Error('تعذر تجهيز أساس مزامنة الدخول الموثق. أعد فتح التطبيق دون مسح البيانات.');
    streamDatabase721=manager&&result.pagedBootstrapComplete===true&&w.__schoolNativeBaseline428===true&&w.__schoolNativeWorkspaceChunks721===true;
    const bootstrap494=manager?w.SchoolAutoSync.prepareIsolatedLogin494(result,{endpoint,schoolId:code},fresh,installationId,streamDatabase721):null;
    incoming.settings={...incoming.settings,schoolCode:code,syncUrl:endpoint,syncApiUrl:endpoint,workspaceOfficialAuthenticated:true,offlineAccount:{username:username.toLowerCase(),userId:fresh.id,schoolId:code,endpoint,installationId,downloadedAt:new Date().toISOString()}};
    delete incoming.settings.syncToken;delete incoming.settings.fixedSecurityCode;delete incoming.settings.managerCredential375;
    // Preserve only the exact creator/typed-key receipt returned after the
    // server checked it. An MG375 device grant is not the shared school key.
    const verifiedKey517=result.verifiedSchoolKey425;
    const mountedKey517=manager&&result.adminKeyVerified===true&&result.syncAuthorized===true&&verifiedKey517?.schoolId===code&&verifiedKey517?.endpoint===endpoint&&w.SchoolSyncProfileCore.tokenValid(verifiedKey517.token)?String(verifiedKey517.token).trim():'';
    if(mountedKey517){incoming.settings.syncToken=mountedKey517;incoming.settings.fixedSecurityCode=mountedKey517;}
    const hosted489=w.SchoolHosted489?.profile?.(code);if(hosted489){if(hosted489.schoolId!==code||hosted489.endpoint!==endpoint)throw Error('ملف الاستضافة لا يطابق الحساب المعتمد.');incoming.settings.hostedPrimary489=hosted489;}delete incoming.settings.hostedDraft489;
    incoming.settings.syncV6={...(incoming.settings.syncV6||{}),endpoint,schoolId:code,token:mountedKey517};
    incoming.v12={...incoming.v12,...(!manager?{scopedBootstrap:true,scopedUsername:username}:{}),tenant:{...incoming.v12?.tenant,schoolId:code,endpoint,registered:true,revision:result.revision}};
    delete incoming.v12.tenant.token;if(mountedKey517)incoming.v12.tenant.token=mountedKey517;
    if(manager){incoming.settings.managerCredential375={credential:result.managerCredential375,installationId,endpoint,schoolId:code,userId:String(fresh.id),username:username.toLowerCase()};incoming._localSync302=bootstrap494;}
    else {
     incoming.users=[fresh];
     if(w.SchoolOfficeSync?.prepareLogin495&&w.SchoolOfficeSync.eligible?.(fresh,incoming)===true){
      const credential=w.SchoolOfficeSync.prepareCredential495?await w.SchoolOfficeSync.prepareCredential495(incoming,result,{endpoint,schoolId:code},username,password,installationId):null;current();
      if(!credential?.credential495)throw Error('تعذر تجهيز اعتماد الدخول المحلي للحساب. أعد فتح التطبيق دون مسح البيانات.');
      incoming.settings.offlineAccount.credential495=credential.credential495;
      const office=w.SchoolOfficeSync.prepareLogin495(incoming,fresh);
      if(office)incoming.settings.officeBaseline=office.baseline;
     }
    }
    }
   }
  }
  current();
  // A first mount uses the same checked disk representation as normal saves.
  // Sending the full server baseline twice can exceed the phone's size budget
  // even though the school itself fits. Cached files remain byte-for-byte intact.
  if(!cachedView723&&!staged724&&w.__schoolNativeBaseline428===true)incoming=w.SchoolLocalBaseline428.pack(incoming,{officeBaseline447:w.__schoolNativeOfficeBaseline447===true});
  // An updated host can mount the exact file it just read without a second
  // transfer of all school records. Older hosts still receive the full body.
  const reuseCache=!!selection723||!!previous&&!!hash&&w.__schoolNativeCachedMount714===true&&typeof w.SchoolAdminSchoolLink?.manager==='function';
  w.__workspaceSchoolLogin489={username,password,schoolId:code,cacheHash:previous?hash:'',expectedCacheHash:hash,workspaceFile,preserveAdministration575};
  if(reuseCache){w.__workspaceSchoolLogin489.cachedManager=w.SchoolAdminSchoolLink.manager(account)===true;if(selection723)w.__workspaceSchoolLogin489.cacheToken723=selection723.token;}
  else if(staged724){w.__workspaceSchoolLogin489.stagedToken724=staged724.stage.token;w.__workspaceSchoolLogin489.bootstrapSignature724=staged724.signature;w.__workspaceSchoolLogin489.metadataOverlay724=staged724.overlay;}
  else {w.__workspaceSchoolLogin489.database=incoming;if(streamDatabase721)w.__workspaceSchoolLogin489.streamDatabase721=true;}
  try{await command('workspace-school-login489');}finally{w.__workspaceSchoolLogin489=null;}
  staged724=null;
  return true;
 }finally{try{if(staged724)w.SchoolNativeBootstrap724?.cancel(staged724.stage);}finally{busy=false;w.SchoolAdminSchoolLink?.finishPresentation731?.(false);}}
}

function requiresAccountWorkspace495(username,schoolId,account,data){
 if(!I.native||w.__schoolNativeMultiSchool489!==true||I.demo||!w.SchoolSyncProfileCore?.schoolValid(schoolId))return false;
 const name=String(username||'').trim().toLowerCase(),selected=String(w.__workspaceAccount495||'').trim().toLowerCase(),code=String(schoolId).toUpperCase();
 // Local school accounts share their own unlinked database. A school code
 // naming another workspace must still go through normal remote admission.
 const localCode=String(data?.settings?.schoolCode||data?.v12?.tenant?.schoolId||'').trim().toUpperCase();
 if(!selected&&localCode===code&&!data?.v12?.tenant?.registered&&w.SchoolSchoolSetup?.allowedLocal?.(account)===true)return false;
 const manager=w.SchoolAdminSchoolLink?.manager?.(account)===true;
 if(selected)return selected!==name||code!==String(w.__workspaceSchool||'').toUpperCase()||manager;
 if(manager){
  const journal=data?._localSyncAck317;
  const pending=(journal?.groups||[]).some(group=>group?.completed!==true);
  const audit=(data?._localSync302?.changes||[]).find(change=>(change.path?.[0]==='v6AuditLog'||change.path?.[0]==='v12'&&change.path?.[1]==='auditChain')&&change.after?.userId!=null);
  const owner=(pending&&journal.userId)||audit?.after.userId||data?._localSyncV2?.workspaceManagerId720||data?.settings?.managerCredential375?.userId||data?.settings?.offlineAccount?.userId;
  return owner!=null&&String(owner)!==String(account.id);
 }
 const binding=data?.settings?.offlineAccount,journal=data?._localSyncAck317;
 const legacy=(data?.v12?.scopedBootstrap===true||data?.settings?.officeScoped===true)&&Array.isArray(data?.users)&&data.users.length===1&&String(data.users[0]?.username||'').trim().toLowerCase()===name&&binding&&String(binding.schoolId||'').toUpperCase()===code&&String(binding.username||'').trim().toLowerCase()===name&&String(binding.userId)===String(account?.id)&&binding.installationId===w.SchoolOfflineData?.installationId?.()&&!data?._localSync302&&!(journal?.operations||[]).some(x=>!['Acknowledged','Skipped'].includes(x?.status))&&!(journal?.groups||[]).some(x=>x?.completed!==true);
 return !legacy;
}
async function switchSchool(){throw Error('أدخل اسم المستخدم وكلمة المرور ورمز المدرسة في شاشة الدخول.');}
async function enterDemo(role){if(!roles.some(r=>r[0]===role))throw Error('نوع التجربة غير معروف.');return change('demo',role);}
async function completeOfficial(username){
 if(I.demo)return false;
 const account=w.currentUser,school=String(w.db?.settings?.schoolCode||w.db?.v12?.tenant?.schoolId||'');
 if(w.db?._localSyncV2?.quarantineReviewOnly512===true){
  // Password authentication already ran in SchoolLogin. A recovery review may
  // reuse only this locked school's existing manager/device approval. Session
  // navigation must not stamp, save, authorize, or replay its quarantined data.
  if(!I.locked()||!I.officialData(w.db)||!school||I.school&&I.school!==school)throw Error('نسخة المراجعة لا تطابق مساحة المدرسة المعتمدة على هذا الجهاز.');
  const stored=assertSchool489(w.db,school,String(username||'').trim()),config=w.SchoolSyncProfileCore?.config(w.db);
  if(!activeAccount489(account)||String(account.id)!==String(stored.id)||String(account.username||'').trim().toLowerCase()!==String(stored.username||'').trim().toLowerCase()||String(account.role)!==String(stored.role)||!w.SchoolAdminSchoolLink?.manager(account)||!w.SchoolAdminSchoolLink?.manager(stored)||!config||config.schoolId!==school||!w.SchoolAdminSchoolLink?.trustedHere424(account,config))throw Error('افتح نسخة المراجعة بحساب المدير المعتمد لهذا الجهاز والمدرسة.');
  refresh();return true;
 }
 // A mounted, already committed native workspace retains its durable lock.
 // Ordinary login metadata is queued by finishLogin; it need not rewrite the
 // lock and wait for the entire school again on each accepted local login.
 if(I.native&&I.locked()&&w.__workspaceSchoolReady===true&&I.officialData(w.db)&&account&&account.active!==false&&!account.deletedAt&&String(account.username||'').toLowerCase()===String(username).toLowerCase()&&school&&(!I.school||I.school===school))return true;
 if(!I.locked()&&(!verified||verified.username.toLowerCase()!==String(username).toLowerCase()))throw Error('لم يتم تأكيد حساب المدرسة من خدمتها.');
 if(I.native){await command('workspace-commit');w.__workspaceSchoolReady=true;}I.lock();if(w.db?.settings)w.db.settings.workspaceOfficialAuthenticated=true;const saved=w.saveDb?.('اعتماد الدخول الرسمي على هذا الجهاز');if(!I.native&&saved===false)throw Error('لم يتأكد حفظ اعتماد الدخول على هذا الجهاز. أعد المحاولة؛ لم تُفتح الجلسة.');refresh();return true;
}
function protectServer(){const server=w.SchoolServer;if(!server||server.__entryProof)return;const original=server.login;server.login=async function(username,password,...args){if(I.demo)throw Error('التجربة معزولة ولا تتصل بخادم.');const r=await original.call(this,username,password,...args);const a=r?.database?.users?.find(u=>String(u.username||'').toLowerCase()===String(username).toLowerCase()&&u.active!==false);if(r?.ok===true&&r.schoolId&&a&&!r.database.settings?.demoOffline)verified={username:String(username),schoolId:String(r.schoolId)};return r;};server.__entryProof=true;}
async function resetDemo(){if(!I.demo||I.locked()||!w.db?.settings?.demoOffline)throw Error('إعادة التجربة لا تعمل على بيانات المدرسة.');if(!w.confirm('إعادة البيانات الوهمية فقط إلى بدايتها؟ لن تتغير بيانات المدرسة.'))return false;w.db=w.SchoolDemoSeed();const ok=w.saveDb?.('إعادة التجربة المحلية');if(ok===false)throw Error('تعذر حفظ التجربة.');return change('demo',I.role||'admin');}
function setupSchool(){if(I.demo||I.locked())return;const input=d.getElementById('entryEndpoint');try{const endpoint=new URL(w.SchoolConnectionCore.endpoint(input.value));if(endpoint.protocol!=='https:'||endpoint.username||endpoint.password||endpoint.hash||/^(localhost|127[.]|0[.]0[.]0[.]0|\[::1\])/.test(endpoint.hostname))throw Error();w.db.settings=w.db.settings||{};const s=w.db.settings;s.syncUrl=s.syncApiUrl=endpoint.href;s.syncV6={...(s.syncV6||{}),endpoint:endpoint.href};if(w.db.v12?.tenant)w.db.v12.tenant.endpoint=endpoint.href;w.saveDb?.('تهيئة اتصال المدرسة');input.value='';input.closest('details').open=false;message('تم حفظ اتصال المدرسة. أدخل اسم المستخدم وكلمة المرور.');}catch(_){message('أدخل عنوان HTTPS صالحًا يزوّدك به مسؤول المدرسة.');}}
function showHelp(){if(I.demo){w.alert('بيانات وهمية محفوظة في مساحة منفصلة على هذا الجهاز. لا تُرسل إلى المدرسة. استخدم الرجوع للدخول الرسمي لفتح حساب مدرستك. بعد نجاح الدخول الرسمي تتوقف التجربة على هذا الجهاز.');}else w.SchoolReleaseSupport?.open();}
function refresh(){pending=false;observer?.disconnect();try{const row=d.getElementById('entryDemoRoles');if(row)row.hidden=I.locked();d.documentElement.classList.toggle('entry-school-locked',I.locked());let bar=d.getElementById('entryDemoBar');if(I.demo&&!bar){bar=d.createElement('aside');bar.id='entryDemoBar';bar.innerHTML='<span>بيانات تجريبية • معزولة عن حساب المدرسة</span><div><button type="button" data-entry-back>الدخول الرسمي</button><button type="button" data-entry-reset>إعادة التجربة</button></div>';d.body.insertBefore(bar,d.body.firstChild);}const config=d.getElementById('entryConnection');if(config)config.hidden=I.locked();}finally{observer?.observe(d.body,{childList:true,subtree:true});}}
function schedule(){if(!pending){pending=true;setTimeout(refresh,180);}}
d.addEventListener('click',e=>{const el=e.target.closest('[data-entry-demo],[data-entry-back],[data-entry-reset],[data-entry-setup],[data-entry-help]');if(!el)return;e.preventDefault();let task;if(el.dataset.entryDemo)task=enterDemo(el.dataset.entryDemo);else if(el.hasAttribute('data-entry-back'))task=change('official');else if(el.hasAttribute('data-entry-reset'))task=resetDemo();else if(el.hasAttribute('data-entry-setup'))return setupSchool();else return showHelp();Promise.resolve(task).catch(err=>message(err.message));});
// Report progress while the native account handoff owns the login screen. A slow
// verification is not success: never remove the cover or enable another attempt
// until the real login settles; stale document timers stop themselves.
function handoffProgress641(cover,epoch){
 const start=Date.now(),initial='جارٍ فتح حسابك في المدرسة…';let timer,closed=false;
 function update(){
  if(closed||w.__workspaceEpoch!==epoch)return;
  const phase=String(d.getElementById('spLoginError')?.textContent||'').trim();
  const slow=Date.now()-start>=15000;
  cover.textContent=(phase||initial)+(slow?' — تأخر التحقق أو تحميل البيانات؛ لم يكتمل الدخول بعد.':'');
  timer=setTimeout(update,1000);
 }
 update();return ()=>{closed=true;clearTimeout(timer);};
}
function install(){protectServer();if(w.__workspaceParentCredentials290){const c=w.__workspaceParentCredentials290;delete w.__workspaceParentCredentials290;const epoch526=w.__workspaceEpoch,cover=d.createElement('div');cover.id='accountHandoff526';cover.className='account-handoff526';cover.setAttribute('role','status');cover.setAttribute('aria-live','polite');cover.textContent='جارٍ فتح حسابك في المدرسة…';d.body.appendChild(cover);const stopProgress641=handoffProgress641(cover,epoch526);setTimeout(async()=>{try{const input=d.getElementById('spLoginSchoolCode');if(input)input.value=c.schoolId;await w.SchoolLogin.login(c.username,c.password);}catch(error){message(error.message);}finally{stopProgress641();c.password='';if(w.__workspaceEpoch===epoch526){d.documentElement.classList.remove('entry-account-handoff526');cover.remove();}}},0);}if(w.__workspaceRecovery290)message(w.__workspaceRecovery290);observer=new MutationObserver(schedule);refresh();if(I.demo){w.SchoolAutoSync?.pause();demoLoginTimer=setTimeout(async()=>{if(leaving)return;try{const map={admin:'adminqa',teacher:'teacherqa',parent:'parentqa',student:'studentqa'},name=map[I.role];if(!name)throw Error('اختر دوراً تجريبياً من شاشة الدخول.');const u=w.db.users.find(x=>x.username===name);if(!u)throw Error('الحساب التجريبي غير موجود؛ استخدم إعادة التجربة.');const ok=await w.SchoolLogin.login(name,'Demo233!');if(!ok)throw Error(d.getElementById('spLoginError')?.textContent||'تعذر فتح البيانات التجريبية.');}catch(e){message(e.message);}},250);}}
w.SchoolWorkspaceEntry={requiresAccountWorkspace495,canSelectParentSchool,loginParentSchool,loginSchool489,switchSchool,logout,isLeaving:()=>leaving,enterDemo,completeOfficial,receive,refresh,resetDemo,back:()=>change('official'),requiresOfficialVerification:()=>!I.demo&&(!I.locked()||I.school&&w.__workspaceSchoolReady!==true&&!I.officialData(w.db)),isDemo:()=>I.demo,showHelp};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
