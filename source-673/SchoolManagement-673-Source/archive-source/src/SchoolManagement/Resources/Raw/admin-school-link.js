/* Account authentication precedes school-data authorization. Secrets stay in this login call only. */
(function(w,d){'use strict';if(w.SchoolAdminSchoolLink)return;
let active=null,phase='signed-out';
function manager(u){if(!u)return false;const full=u.isFullAdmin===true,name=String(u.username||'').toLowerCase();if(String(u.branchId||'')&&!full&&name!=='admin')return false;const role=String(u.role||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();return full||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه'].includes(role);}
function tokenFor(endpoint,config){const c=w.SchoolSyncProfileCore?.config(w.db)||{},schoolId=String(config?.schoolId||c.schoolId||'').trim().toUpperCase();let token=String(config?.token||(String(c.endpoint||'')===String(endpoint||'')&&String(c.schoolId||'').toUpperCase()===schoolId?c.token:'')||'').trim();if(token)return token;try{const old=JSON.parse(localStorage.getItem('school.v8.connection')||'null');if(old&&String(old.endpoint||'')===String(endpoint||'')&&String(old.schoolId||'').toUpperCase()===schoolId)token=String(old.token||'').trim();}catch(_){}return token;}
function error(code,message){const e=Error(message);e.code=code;return e;}
function authorized(result){return result?.ok===true&&result.adminKeyVerified===true&&result.syncAuthorized!==false&&(!!result.database||w.SchoolNativeBootstrap724?.authorized(result)===true);}
function isIdentity(result){return result?.ok===true&&result.accountAuthenticated===true&&result.syncAuthorized===false&&result.access==='admin-account-only'&&manager(result.user)&&!result.database&&!result.data&&!result.transfer;}
function reusableLocalSchool(schoolId,username){const db=w.db,code=String(db?.settings?.schoolCode||db?.v12?.tenant?.schoolId||'').trim().toUpperCase(),u=(db?.users||[]).find(x=>String(x.username||'').trim().toLowerCase()===String(username||'').trim().toLowerCase()&&x.active!==false);return db&&code===String(schoolId||'').toUpperCase()&&manager(u)&&!db.settings?.officeScoped&&!db.settings?.branchScoped&&!db.v12?.branchScope250&&!db.v12?.scopedBootstrap&&!db.settings?.localSetupPending&&!w.__workspaceDemo&&!w.SchoolEntryIsolation?.demo?{db,user:u}:null;}
function trustedHere424(user,config){const g=w.db?.settings?.managerCredential375,id=String(w.__schoolNativeInstallationId||w.SchoolOfflineData?.installationId?.()||'');return !!g&&id.length>=12&&g.installationId===id&&g.endpoint===config?.endpoint&&g.schoolId===config?.schoolId&&g.userId===String(user?.id)&&g.username===String(user?.username||'').trim().toLowerCase()&&/^MG375-[a-f0-9]{64}$/.test(g.credential||'');}
function bindLocalConnection(db,endpoint,schoolId,token){db.settings=db.settings||{};db.v12=db.v12||{};db.v12.tenant=db.v12.tenant||{};Object.assign(db.settings,{syncUrl:endpoint,syncApiUrl:endpoint,schoolCode:schoolId,syncToken:token});db.settings.syncV6=Object.assign(db.settings.syncV6||{},{endpoint,schoolId,token,enabled:true});Object.assign(db.v12.tenant,{endpoint,schoolId,token,registered:true});try{localStorage.setItem('school.v8.connection',JSON.stringify({endpoint,schoolId,token}));w.SchoolSyncStability292?.remember?.(endpoint,schoolId);}catch(_){}return db;}
const previewGroups747=[
 ['students','الطلاب',['students']],['classes','الصفوف والشعب',['classes','classrooms','sections','grades']],
 ['staff','الموظفون والمعلمون',['employees','teachers','staff']],['branches','الفروع',['branches']]
];
function previewMarkup747(){
 const buttons=previewGroups747.map(([id,label])=>'<button type="button" id="aal609-'+id+'" disabled>'+label+'</button>').join('');
 return '<nav class="aal-grid609">'+buttons+'<button type="button" disabled>المالية — بعد التحقق الكامل</button><button type="button" disabled>النقل والمخزون — بعد التحقق الكامل</button></nav><div id="aalPreview609" role="region" aria-live="polite">اختر قسمًا عند جاهزيته للمعاينة.</div>';
}
// Show names only from completed collections at the requested manifest revision.
function schoolPreview747(shell,current){
 const manifest=new Map(),ready=new Map();
 let selected='';
 function render(){
  for(const [id,label,tables] of previewGroups747){
   const button=shell.querySelector('#aal609-'+id);
   const matches=[...manifest].filter(([,item])=>tables.includes(item.path.at(-1)));
   const done=matches.length>0&&matches.every(([key])=>ready.has(key));
   button.disabled=!done;button.textContent=label+' — '+(done?'معاينة جاهزة':'جارٍ التجهيز');
   button.onclick=()=>{if(done&&current()){selected=id;render();}};
   if(done&&selected===id){
    const parts=matches.map(([key])=>ready.get(key)).map(item=>item.count+' سجل'+(item.preview?.length?'؛ '+item.preview.join('، '):''));
    shell.querySelector('#aalPreview609').textContent=label+' — معاينة غير نهائية (سجلات كل السنوات): '+parts.join(' | ');
   }
  }
 }
 return event=>{
  if(!current())return;
  if(event.stage==='manifest'){
   manifest.clear();ready.clear();selected='';
   for(const item of event.collections||[]){
    const path=item.path;
    if(Array.isArray(path)&&(path.length===1||path.length===2&&path[0]==='v12'))manifest.set(JSON.stringify(path),item);
   }
  }else if(event.stage==='collection'&&manifest.has(JSON.stringify(event.path))){
   ready.set(JSON.stringify(event.path),event);
  }else return;
  render();
 };
}
function accountPage(endpoint,identity,body,send){
 if(active)return Promise.reject(error('ADMIN_ACCOUNT_BUSY','حساب الإدارة مفتوح بالفعل.'));
 const schoolId=String(identity?.schoolId||'').trim().toUpperCase(),expected=String(body.schoolId||'').trim().toUpperCase();
 if(!isIdentity(identity)||!schoolId||schoolId!==expected||String(identity.user?.username||'').trim().toLowerCase()!==String(body.username||'').trim().toLowerCase())return Promise.reject(error('LOGIN_SCHOOL_MISMATCH','هوية الحساب لا تطابق المدرسة المطلوبة؛ أعد تسجيل الدخول.'));
 phase='account-only';w.SchoolAutoSync?.pause();
 return new Promise((resolve,reject)=>{
 const previousFocus=d.activeElement,page=d.createElement('main');page.id='adminAccountHome';page.dir='rtl';
 page.innerHTML='<header class="aal-header"><div><small>نظام إدارة المدارس المتكامل</small><h1>اعتماد جهاز المدير</h1></div><button type="button" data-account-exit>تسجيل الخروج</button></header><section class="aal-welcome"><span class="aal-check" aria-hidden="true">✓</span><div><h2 id="aalName"></h2><p>تأكد الخادم من اسم المستخدم وكلمة المرور والمدرسة.</p><p id="aalSchool"></p><p id="aalShortSchoolCode" dir="ltr"></p></div></section><section class="aal-sync"><h2>أدخل رمز أمان المدرسة مرة واحدة لهذا الجهاز</h2><p>ستُفتح بيانات المدرسة بعد التحقق من رمز الأمان المحفوظ عند إنشاء المدرسة أو المعتمد بعد آخر تغيير.</p><form id="adminAccountLinkForm"><label for="aalSecurityKey">رمز أمان المدرسة</label><div class="aal-field"><input id="aalSecurityKey" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" dir="ltr" minlength="10" maxlength="512" required><button type="button" data-account-toggle>إظهار</button><button type="button" data-account-copy="aalSecurityKey">نسخ</button></div><p>هذا الرمز مختلف عن كلمة مرور حساب المدير. يمكنك نسخه من إعدادات الاتصال والمزامنة في جهاز مدير معتمد. احتفظ بالحروف والأرقام والشرطات كما هي.</p><button type="submit" class="aal-primary">التحقق واعتماد هذا الجهاز</button></form><p id="aalStatus" role="status" aria-live="polite"></p></section>';
 page.querySelector('#aalName').textContent='مرحباً '+String(identity.user.name||identity.user.fullName||identity.user.username||body.username);
 page.querySelector('#aalSchool').textContent=String(identity.schoolName||'حساب إدارة المدرسة');
 page.querySelector('#aalShortSchoolCode').textContent=schoolId;
 const status=page.querySelector('#aalStatus'),form=page.querySelector('form');let running=false,closed=false,staging609=false,releaseWake611=()=>{};const signal609={aborted:false};
 status.textContent='هذا أول اعتماد لهذا الجهاز. أدخل رمز أمان المدرسة؛ سيُحفظ اعتماد الجهاز بعد التحقق.';
 function finish(out,e){
  if(closed)return;
  closed=true;signal609.aborted=true;clearTimeout(expiry);
  page.querySelectorAll('input').forEach(x=>x.value='');
  const owner=active;
  const dismiss=success=>{
   try{releaseWake611();}catch(e){console.warn("School entry wake release failed",e);}finally{
    page.remove();
    if(active===owner){active=null;d.documentElement.classList.remove('admin-account-only');phase=success?'authorized':'signed-out';}
    if(!success&&previousFocus?.isConnected)previousFocus.focus();
   }
  };
  if(out&&staging609&&w.SchoolLogin?.isBusy?.()===true){
   // Keep progress visible while native SQLite verifies and adopts the candidate.
   owner.loading731=true;owner.finish731=dismiss;owner.close=()=>{};
   page.querySelector('[data-account-exit]').disabled=true;phase='loading';
  }else{
   if(!out)for(const id of ['spLoginPassword','loginPass','v1393rLoginPass']){const input=d.getElementById(id);if(input)input.value='';}
   dismiss(!!out);
  }
  e?reject(e):resolve(out);
 }
 let expiry=setTimeout(()=>finish(null,error('ADMIN_ACCOUNT_EXPIRED','انتهت جلسة الحساب غير المرتبط. سجّل الدخول مجدداً.')),15*60*1000);
 active={username:String(identity.user.username||body.username),schoolName:String(identity.schoolName||''),close:()=>finish(null,error('ADMIN_LINK_CANCELLED','تم تسجيل الخروج دون ربط بيانات المدرسة.'))};
 page.querySelector('[data-account-exit]').onclick=()=>{if(!running||staging609)active?.close();};
 page.querySelector('[data-account-toggle]').onclick=()=>{if(running)return;const input=page.querySelector('#aalSecurityKey'),shown=input.type==='password';input.type=shown?'text':'password';page.querySelector('[data-account-toggle]').textContent=shown?'إخفاء':'إظهار';input.focus();};
 page.addEventListener('click',async e=>{const edit=e.target.closest('[data-account-edit]'),copy=e.target.closest('[data-account-copy]');if(running)return;if(edit){const input=page.querySelector('#'+edit.dataset.accountEdit);input.focus();input.select();}if(copy){const input=page.querySelector('#'+copy.dataset.accountCopy);if(w.SchoolSyncIdentityActions)await w.SchoolSyncIdentityActions.copyValue(input.value,status,input);else{input.focus();input.select();status.textContent='حدد النص وانسخه من الجهاز.';}}});
 form.addEventListener('submit',async e=>{
 e.preventDefault();if(running||closed)return;const token=page.querySelector('#aalSecurityKey').value.trim();
 if(token.length<10){status.textContent='رمز أمان المزامنة يجب أن يكون 10 خانات على الأقل.';return;}
 running=true;page.querySelectorAll('button').forEach(b=>b.disabled=true);const local=reusableLocalSchool(schoolId,body.username);status.textContent=local?'جارٍ التحقق من رمز الأمان… ستفتح البيانات المحلية فور نجاح التحقق.':'جارٍ التحقق وتنزيل بيانات المدرسة لهذا الجهاز لأول مرة…';
 try{let result=await send({...body,adminAccessVersion:2,syncAuthorizationRequested:true,...((w.SchoolSyncProvider412?.kind(endpoint)||'api')==='api'?{verifySchoolKey425:true}:{}),authorizationOnly:true,schoolId,token});if(closed)return;
 if(!local&&result?.ok===true&&result.adminKeyVerified===true&&result.syncAuthorized===true&&result.authorizationOnly===true&&result.schoolId===schoolId){
  if(body.managerFirstDeviceKey499Version===1&&result.managerFirstDeviceKey499Version!==1)throw error('ADMIN_KEY_SERVER_UPDATE_REQUIRED','يلزم تحديث خادم المدرسة لدعم اعتماد الجهاز.');
  if(!manager(result.user)||String(result.user.id)!==String(identity.user.id)||String(result.user.username||'').trim().toLowerCase()!==String(body.username||'').trim().toLowerCase()||!/^MG375-[a-f0-9]{64}$/.test(result.managerCredential375||''))throw error('ADMIN_SYNC_NOT_AUTHORIZED','لم يصل اعتماد مطابق لحساب الإدارة.');
  // This is a separate, read-only workspace shell. The full business workspace
  // is mounted only through the existing verified atomic-save path.
  let verifiedRows721=0;
  function startDownloadTimeout(){expiry=setTimeout(()=>finish(null,error('ADMIN_ACCOUNT_EXPIRED','انتهت مهلة انتظار صفحة جديدة من المدرسة. بيانات الجهاز محفوظة.')),20*60*1000);}
  staging609=true;clearTimeout(expiry);startDownloadTimeout();releaseWake611=w.SchoolSyncWake611?.begin?.()||(()=>{});form.hidden=true;page.querySelector('#aalSecurityKey').value='';page.querySelector('.aal-header h1').textContent='الرئيسية — إدارة المدرسة';page.querySelector('.aal-sync h2').textContent='المزامنة الأولى';page.querySelector('[data-account-exit]').disabled=false;
  const shell609=d.createElement('section');shell609.id='aalDashboard609';
  shell609.innerHTML='<h2>أقسام المدرسة</h2><p>معاينة مؤقتة للبيانات المنزلة؛ لا يمكن تعديلها قبل اعتماد النسخة كاملة.</p>'+previewMarkup747()+'<progress id="aalProgress609" max="100" aria-label="تقدم المزامنة الأولى"></progress>';
  page.appendChild?.(shell609);
  const updatePreview=schoolPreview747(shell609,()=>!closed&&staging609);
  const update609=p=>{if(closed||!staging609)return;if(p.stage==='page'&&Number.isSafeInteger(p.completed)&&p.completed>verifiedRows721){verifiedRows721=p.completed;clearTimeout(expiry);startDownloadTimeout();}updatePreview(p);if(Number.isSafeInteger(p.completed)&&Number.isSafeInteger(p.total)&&p.total>0)shell609.querySelector('#aalProgress609').value=Math.min(99,Math.floor(100*p.completed/p.total));if(p.stage==='paused')status.textContent='تأخر وصول صفحة؛ جارٍ استكمال التنزيل من آخر صفحة متحققة تلقائيًا.';else if(p.stage==='page')status.textContent='تنزيل بيانات المدرسة: '+p.completed+' من '+p.total+' سجل.';};
  status.textContent='تم اعتماد رمز الأمان. تُنزّل بيانات المدرسة في الخلفية ويمكن معاينة الأقسام الجاهزة.';
  await new Promise(resolve=>setTimeout(resolve,0));if(closed)return;
  const update603=e=>{const p=e.detail;if(closed||!running||p?.bootstrap603!==true||p.schoolId!==schoolId)return;
    if(p.stage==='verify')status.textContent='اكتمل تنزيل السجلات؛ المرحلة التالية: التحقق من مراجعة المدرسة قبل الحفظ المحلي.';
    else if(Number.isSafeInteger(p.completed)&&Number.isSafeInteger(p.total)&&p.total>0)status.textContent='تنزيل بيانات المدرسة: '+p.completed+' من '+p.total+' سجل ('+Math.min(100,Math.floor(100*p.completed/p.total))+'٪).';
  };
  d.addEventListener('school-sync-state',update603);
  try{result=await send({...body,adminAccessVersion:2,syncAuthorizationRequested:true,authorizationOnly:false,schoolId,token,...(result.managerCredential375?{managerCredential375:result.managerCredential375}:{})},{signal:signal609,bootstrap609:update609});}finally{d.removeEventListener?.('school-sync-state',update603);}if(closed)return;
  status.textContent='اكتمل تنزيل بيانات المدرسة؛ جارٍ تجهيز الحفظ المحلي والتحقق من اعتماد الجهاز.';
 }
 if(local&&result?.ok===true&&result.adminKeyVerified===true&&result.syncAuthorized!==false&&result.authorizationOnly===true&&result.schoolId===schoolId){
   if(w.db!==local.db||!manager(result.user)||result.user.active===false||String(result.user.id)!==String(local.user.id)||String(result.user.id)!==String(identity.user.id)||String(result.user.username||'').trim().toLowerCase()!==String(body.username||'').trim().toLowerCase())
    throw error('LOGIN_ACCOUNT_CHANGED','تغيّر حساب الإدارة أثناء التحقق؛ أعد تسجيل الدخول.');
   const localRevision=Number(local.db?.v12?.tenant?.revision||0);bindLocalConnection(local.db,endpoint,schoolId,token);
   result={...result,user:local.user,database:local.db,data:local.db,revision:Number.isSafeInteger(localRevision)&&localRevision>=0?localRevision:0,authorizationServerRevision:Number(result.revision||0),authorizationOnly:true};
 }
 if(body.managerFirstDeviceKey499Version===1&&result?.managerFirstDeviceKey499Version!==1)throw error('ADMIN_KEY_SERVER_UPDATE_REQUIRED','يلزم تحديث خادم المدرسة لدعم اعتماد رمز أمان المزامنة مرة واحدة لكل جهاز.');
 if(!authorized(result)||result.schoolId!==schoolId)throw error('ADMIN_SYNC_NOT_AUTHORIZED','لم يؤكد الخادم إتاحة المزامنة لهذا الجهاز. بقي الحساب دون بيانات المدرسة.');result.verifiedSchoolKey425={endpoint,schoolId,token};finish(result);
 }catch(e){try{releaseWake611();}catch(wakeError){console.warn("School entry wake release failed",wakeError);}if(!closed){staging609=false;page.querySelector('#aalDashboard609')?.remove();page.querySelector('.aal-header h1').textContent='اعتماد جهاز المدير';form.hidden=false;page.querySelector('.aal-sync h2').textContent='أدخل رمز أمان المدرسة مرة واحدة لهذا الجهاز';status.textContent=e.code==='SCHOOL_ADMIN_KEY_INVALID'?'لم يطابق الرمز المفتاح المعتمد على خادم هذه المدرسة. انسخ رمز الأمان من جهاز مدير معتمد، وتأكد أنه آخر رمز بعد أي تغيير. كلمة مرور الحساب تأكدت بالفعل.':String(e.message||'تعذر اعتماد المزامنة.');page.querySelector('#aalSecurityKey').value='';}}
 finally{running=false;if(!closed)page.querySelectorAll('button').forEach(b=>b.disabled=false);}
 });
 d.documentElement.classList.add('admin-account-only');d.body.appendChild(page);page.querySelector('#aalSecurityKey').focus();
 });
}
function requestDeviceKey680(){
 const dialog=d.createElement('dialog');dialog.dir='rtl';
 dialog.innerHTML='<form><label>رمز اعتماد أول جهاز<input name="key" type="password" dir="ltr" required autocomplete="off" maxlength="64"></label><button type="submit">اعتماد الجهاز</button><button type="button">إلغاء</button></form>';
 d.body.appendChild(dialog);
 return new Promise(resolve=>{
  let key='';
  const form=dialog.querySelector('form'),input=form.elements.namedItem('key');
  form.onsubmit=event=>{event.preventDefault();key=input.value.trim();if(key)dialog.close();};
  form.querySelector('[type=button]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{input.value='';dialog.remove();resolve(key);},{once:true});
  dialog.showModal();input.focus();
 });
}
// This shell is presentation only. It never adopts a database, grants a live
// user session, or enables a business command before the normal login completes.
function deviceDownload731(body,send){
 const origin=w.db,actor=w.currentUser,epoch=w.__workspaceEpoch,generation=w.__schoolUiGeneration313;
 const school=String(body.schoolId||'').trim().toUpperCase(),username=String(body.username||'').trim().toLowerCase(),signal={aborted:false};
 let page=null,updatePreview=null,closed=false,downloaded=false,watch=0,releaseWake=()=>{},rejectCancel;
 const cancelled=new Promise((resolve,reject)=>{rejectCancel=reject;});
 const owner={loading731:true,username,schoolName:'',close:()=>cancel(error('BOOTSTRAP_CANCELLED','أُلغي فتح المدرسة؛ بقيت بيانات الجهاز محفوظة.'))};
 function current(){if(w.db!==origin||w.currentUser!==actor||w.__workspaceEpoch!==epoch||w.__schoolUiGeneration313!==generation)throw error('LOGIN_CONTEXT_CHANGED490','تغيّرت جلسة المدرسة؛ أعد تسجيل الدخول.');w.SchoolLogin?.assertCurrent490?.(body.username,body.password,school);}
 function dispose(success=false){if(closed)return;closed=true;clearInterval(watch);w.removeEventListener?.('pagehide',onPageHide);try{releaseWake();}catch(e){console.warn('School entry wake release failed:',e);}finally{if(page){page.remove();if(active===owner){active=null;d.documentElement.classList.remove('admin-account-only');if(!success&&w.db===origin&&w.currentUser===actor&&w.__workspaceEpoch===epoch&&w.__schoolUiGeneration313===generation)phase='signed-out';}}}}
 function onPageHide(){signal.aborted=true;dispose();}
 function cancel(reason){if(closed||downloaded)return;signal.aborted=true;dispose();rejectCancel(reason);}
 function status(text){if(page&&!closed)page.querySelector('#aalStatus').textContent=text;}
 function authorized731(result){
  current();if(closed||actor||page||active)return;
  const u=result?.user;
  if(result?.ok!==true||result.accountAuthenticated!==true||result.adminKeyVerified!==true||result.syncAuthorized!==true||result.scoped!==false||result.passwordOnlyLogin461Version!==1||result.managerCredential375Version!==1||body.managerFirstDeviceKey499Version===1&&result.managerFirstDeviceKey499Version!==1||String(result.schoolId||'').toUpperCase()!==school||!manager(u)||u.active===false||!u.id||String(u.username||'').trim().toLowerCase()!==username||!/^MG375-[a-f0-9]{64}$/.test(result.managerCredential375||''))return;
  page=d.createElement('main');page.id='adminAccountHome';page.dir='rtl';
  page.innerHTML='<header class="aal-header"><div><small>نظام إدارة المدارس المتكامل</small><h1>الرئيسية — إدارة المدرسة</h1></div><button type="button" data-account-exit>إلغاء فتح المدرسة</button></header><section class="aal-welcome"><span class="aal-check" aria-hidden="true">✓</span><div><h2 id="aalName"></h2><p id="aalSchool"></p><p id="aalShortSchoolCode" dir="ltr"></p></div></section><section id="aalDashboard609"><h2>أقسام المدرسة</h2><p>تأكد حساب الإدارة واعتماد هذا الجهاز. تُجهّز البيانات الآن؛ يظل التعديل مغلقًا حتى اكتمال التحقق والحفظ.</p>'+previewMarkup747()+'<progress id="aalProgress609" max="100" aria-label="تقدم تنزيل بيانات المدرسة"></progress><p id="aalStatus" role="status" aria-live="polite"></p></section>';
  page.querySelector('#aalName').textContent='مرحباً '+String(u.name||u.fullName||u.username);
  owner.schoolName=String(result.schoolName||'إدارة المدرسة');page.querySelector('#aalSchool').textContent=owner.schoolName;page.querySelector('#aalShortSchoolCode').textContent=school;
  updatePreview=schoolPreview747(page,()=>!closed&&active===owner);
  page.querySelector('[data-account-exit]').onclick=owner.close;
  owner.finish731=success=>dispose(success);active=owner;phase='loading';d.documentElement.classList.add('admin-account-only');d.body.appendChild(page);
  w.addEventListener?.('pagehide',onPageHide,{once:true});releaseWake=w.SchoolSyncWake611?.begin?.()||(()=>{});status('تم التحقق من رمز الجهاز. جارٍ تنزيل نسخة المدرسة والتحقق منها…');
  watch=setInterval(()=>{try{current();}catch(e){cancel(e);}},500);
 }
 function bootstrap609(progress){
  current();if(!page||closed)return;
  updatePreview(progress);
  if(progress.stage==='paused')status('تأخر وصول صفحة؛ جارٍ استكمال التنزيل من آخر صفحة متحققة.');
  else if(Number.isSafeInteger(progress.completed)&&Number.isSafeInteger(progress.total)&&progress.total>0){page.querySelector('#aalProgress609').value=Math.min(99,Math.floor(100*progress.completed/progress.total));status('تنزيل بيانات المدرسة: '+progress.completed+' من '+progress.total+' سجل متحقق.');}
 }
 return{async run(request){try{const result=await Promise.race([send(request,{signal,authorized731,bootstrap609}),cancelled]);current();downloaded=true;clearInterval(watch);if(page){page.querySelector('[data-account-exit]').disabled=true;status('اكتمل التنزيل. جارٍ اعتماد نسخة المدرسة وحفظها قبل فتح الأقسام…');}return result;}catch(e){signal.aborted=true;dispose();throw e;}}};
}
function finishPresentation731(success){const owner=active;if(!owner?.loading731)return;owner.finish731(success);}
async function loginPassword461(endpoint,body,send,config){
 const schoolId=String(config?.schoolId||body.schoolId||'').trim().toUpperCase();
 const candidate=reusableLocalSchool(schoolId,body.username);
 // Registration reconciles against the verified server image at its own
 // revision. A cached, authorization-only login is suitable for re-entry only.
 const confirming=config?.registrationConfirmation===true;
 const local=!confirming&&candidate&&trustedHere424(candidate.user,{...config,endpoint,schoolId})?candidate:null;
 // A first-use key, a previously approved device with no local snapshot, and
 // the original school owner can all receive a paged first download.
 const sendForEntry=request=>!active&&!w.currentUser&&w.SchoolLogin?.isBusy?.()===true&&request.authorizationOnly!==true?
  deviceDownload731(body,send).run(request):confirming?send(request,{confirmationProgress:config.confirmationProgress}):send(request);
 let result,creatorKey509='',creatorUser509='';
 try{result=await sendForEntry({...body,token:'',managerCredential375:local?w.db.settings.managerCredential375.credential:'',adminAccessVersion:2,...(local?{authorizationOnly:true}:{})});}
 catch(e){if(String(e?.code||e?.details?.code)==='PERSONAL_DEVICE_KEY_REQUIRED'){
  const key=await requestDeviceKey680();if(!key)throw error('LOGIN_CANCELLED','أُلغي اعتماد الجهاز.');
  const status=d.getElementById('spLoginError');if(status)status.textContent='جارٍ التحقق من رمز اعتماد الجهاز وفتح الحساب…';
  const request={...body,token:'',deviceKey680:key,adminAccessVersion:2};
  result=await sendForEntry(request);
 }else if(['ACCOUNT_DEVICE_REVOKED','ACCOUNT_DEVICE_ALREADY_BOUND','DEVICE_REBIND_LOGIN_REQUIRED'].includes(String(e?.code||e?.details?.code||''))&&typeof w.SchoolDeviceAccess250?.recoveryLogin509==='function')return w.SchoolDeviceAccess250.recoveryLogin509(endpoint,body,send);else throw e;}
 if(isIdentity(result)){
  if(String(result.schoolId||'').toUpperCase()!==schoolId||String(result.user?.username||'').trim().toLowerCase()!==String(body.username||'').trim().toLowerCase())throw error('LOGIN_SCHOOL_MISMATCH','هوية الحساب لا تطابق المدرسة والمستخدم المطلوبين؛ لم تُفتح إعدادات مدرسة أخرى.');
  const firstOwnerKey503=result.schoolId===schoolId&&String(result.user?.username||'').trim().toLowerCase()===String(body.username||'').trim().toLowerCase()?(w.SchoolHosted489?.firstOwnerKey503?.(endpoint,schoolId,body.username)||w.SchoolSchoolSetup?.firstOwnerKey568?.(endpoint,schoolId,body.username,body.installationId,result.user.id)||''):'';
  if(!firstOwnerKey503)return accountPage(endpoint,result,body,send);
  // Only the confirmed creator's durable draft supplies this key, after the
  // server authenticates this exact account at the same school endpoint.
  creatorKey509=firstOwnerKey503;creatorUser509=String(result.user.id);
  result=await sendForEntry({...body,token:firstOwnerKey503,adminAccessVersion:2,syncAuthorizationRequested:true,verifySchoolKey425:true,authorizationOnly:false});
 }
 if(!result?.ok||String(result.schoolId||'').toUpperCase()!==schoolId)throw error('LOGIN_SCHOOL_MISMATCH','لم يؤكد الخادم حساب المدرسة المطلوبة.');
 const user=result.user||result.database?.users?.find(x=>String(x.username).toLowerCase()===String(body.username).toLowerCase());
 if(result.scoped===false||result.adminKeyVerified===true){
  if(body.managerFirstDeviceKey499Version===1&&result.managerFirstDeviceKey499Version!==1)throw error('ADMIN_KEY_SERVER_UPDATE_REQUIRED','يلزم تحديث خادم المدرسة لدعم اعتماد رمز أمان المزامنة مرة واحدة لكل جهاز.');
  if(result.passwordOnlyLogin461Version!==1||result.syncAuthorized!==true||result.adminKeyVerified!==true||!/^MG375-[a-f0-9]{64}$/.test(result.managerCredential375||''))throw error('PASSWORD_LOGIN_SERVER_UPDATE_REQUIRED','لم يصدر الخادم اعتماد الجلسة لهذا الجهاز بعد التحقق من الحساب؛ يلزم تحديث الخادم.');
  if(local&&result.authorizationOnly===true){
   if(String(result.user?.id)!==String(local.user?.id)||String(result.user?.username||'').trim().toLowerCase()!==String(body.username).trim().toLowerCase())throw error('LOGIN_ACCOUNT_CHANGED','تغير حساب الإدارة؛ سجّل الدخول من جديد.');
   const localRevision=Number(local.db?.v12?.tenant?.revision||0);bindLocalConnection(local.db,endpoint,schoolId,tokenFor(endpoint,{...config,schoolId}));
   const ready={...result,user:result.user,database:local.db,data:local.db,revision:Number.isSafeInteger(localRevision)&&localRevision>=0?localRevision:0,authorizationServerRevision:Number(result.revision||0)};
   phase='authorized';return ready;
  }
  if(!authorized(result))throw error('ADMIN_SYNC_NOT_AUTHORIZED','لم تكتمل بيانات المدرسة المعتمدة لهذا الجهاز.');
  if(creatorKey509){if(String(user?.id)!==creatorUser509)throw error('LOGIN_ACCOUNT_CHANGED','تغير حساب المدير أثناء تأكيد مفتاح المدرسة.');result.verifiedSchoolKey425={endpoint,schoolId,token:creatorKey509};}
  phase='authorized';
 }
 return result;
}
async function login(endpoint,body,send,config){
 if(body?.passwordOnlyLogin461Version===1){try{return await loginPassword461(endpoint,body,send,config);}catch(e){finishPresentation731(false);throw e;}}
 const schoolId=String(config?.schoolId||body.schoolId||'').trim().toUpperCase(),candidate=schoolId?reusableLocalSchool(schoolId,body.username):null,trusted=trustedHere424(candidate?.user,{...config,endpoint,schoolId}),key=trusted?tokenFor(endpoint,config):'',local=trusted?candidate:null;let result;
 try{result=await send({...body,token:key,adminAccessVersion:2,...(local?{authorizationOnly:true}: {})});}
 catch(e){const code=String(e.code||e.details?.code||'');if(code==='SCHOOL_ADMIN_KEY_INVALID'&&key){
   // An old device key may have been rotated. Verify username/password again
   // without a sync token; only an account-only response is allowed now.
   // This never downloads school data or authorizes synchronization.
   result=await send({...body,adminAccessVersion:2});
   if(!isIdentity(result))throw error('ADMIN_SYNC_NOT_AUTHORIZED','تم رفض رمز الأمان المحفوظ. افتح ربط المزامنة وأدخل رمز المدرسة ورمز الأمان الصحيحين.');
  }else if(code==='SCHOOL_ADMIN_KEY_REQUIRED')throw error('ADMIN_KEY_SERVER_UPDATE_REQUIRED','خادم المدرسة لا يدعم فتح حساب المدير قبل تفعيل ربط المزامنة. تحقق من عنوان API وخدمته.');else throw e;}
 if(local&&result?.authorizationOnly===true&&result?.adminKeyVerified===true&&String(result.schoolId||'').toUpperCase()===schoolId){
  const localRevision=Number(local.db?.v12?.tenant?.revision||0);bindLocalConnection(local.db,endpoint,schoolId,key);
  result={...result,user:local.user,database:local.db,data:local.db,revision:Number.isSafeInteger(localRevision)&&localRevision>=0?localRevision:0,authorizationServerRevision:Number(result.revision||0),authorizationOnly:true};
 }
 if(isIdentity(result))return accountPage(endpoint,result,body,send);
 const u=result?.user||result?.database?.users?.find(x=>String(x.username).toLowerCase()===String(body.username).toLowerCase());
 if(manager(u)&&!authorized(result))throw error('ADMIN_KEY_SERVER_UPDATE_REQUIRED','لم يؤكد الخادم صلاحية ربط الإدارة. يلزم تحديث ملف المزامنة.');
 if(manager(u)&&authorized(result))phase='authorized';
 return result;
}
w.SchoolAdminSchoolLink={login,tokenFor,manager,trustedHere424,finishPresentation731,state:()=>({phase,username:active?.username||'',schoolName:active?.schoolName||'',syncAuthorized:phase==='authorized'}),logout:()=>active?.close()};
})(window,document);
