/* The single login controller. Its HTML is present before application scripts run.
   Keep this file independent of role rendering and compatible with older WebViews. */
(function (window, document) {
'use strict';
var busy = false, loginAttempt490 = null;
function beginAttempt490(username,password,schoolId,supplied){
  loginAttempt490={username:username,password:password,schoolId:String(schoolId||'').toUpperCase(),supplied:supplied,
    database:window.db,epoch:window.__workspaceEpoch,generation:window.__schoolUiGeneration313,actor:window.currentUser,demo:!!window.SchoolEntryIsolation?.demo,
    schoolField:byId('spLoginSchoolCode')?.value||''};
}
function assertCurrent490(username,password,schoolId){
  assertContext490(loginAttempt490,username,password,schoolId,loginAttempt490?.database);
}
function changedContext490(){return Object.assign(Error('تغيّرت المدرسة أو بيانات الدخول أثناء التحقق؛ أعد المحاولة. لم تُرسل كلمة المرور إلى مدرسة أخرى.'),{code:'LOGIN_CONTEXT_CHANGED490'});}
function assertContext490(a,username,password,schoolId,database){
  if(!a)return;
  var code=String(schoolId||'').trim().toUpperCase();
  if(window.db!==database||window.__workspaceEpoch!==a.epoch||window.__schoolUiGeneration313!==a.generation||window.currentUser!==a.actor||!!window.SchoolEntryIsolation?.demo!==a.demo||
    (byId('spLoginSchoolCode')?.value||'')!==a.schoolField||
    !a.supplied&&(byId('spLoginUsername')?.value.trim()!==a.username||byId('spLoginPassword')?.value!==a.password)||
    typeof username==='string'&&username.trim().toLowerCase()!==a.username.toLowerCase()||
    typeof password==='string'&&password!==a.password||code&&a.schoolId&&code!==a.schoolId)
    throw changedContext490();
}
function applyAuthenticated498(username,password,schoolId,apply){
  assertCurrent490(username,password,schoolId);
  var attempt=loginAttempt490,account=apply();
  if(attempt!==loginAttempt490)throw changedContext490();
  if(attempt){
    // Only this synchronous, authenticated bootstrap may replace the expected
    // database. Fields, actor, document generation and native epoch stay fixed.
    var database=window.db;
    assertContext490(attempt,username,password,schoolId,database);
    if(String(config().schoolId).trim().toUpperCase()!==String(schoolId).trim().toUpperCase()||
      !Array.isArray(database?.users)||!database.users.includes(account)||account.active===false||
      String(account.username||'').trim().toLowerCase()!==String(username).trim().toLowerCase())throw changedContext490();
    attempt.database=database;
  }
  return account;
}
function preparationContext490(){
  const fields=['spLoginSchoolCode','spLoginUsername','spLoginPassword'].map(byId);
  return {database:window.db,actor:window.currentUser,epoch:window.__workspaceEpoch,generation:window.__schoolUiGeneration313,fields:fields,values:fields.map(field=>field?.value||'')};
}
function guardPreparation490(context,values){
  if(window.db!==context.database||window.currentUser!==context.actor||window.__workspaceEpoch!==context.epoch||window.__schoolUiGeneration313!==context.generation||
    ['spLoginSchoolCode','spLoginUsername','spLoginPassword'].some((id,index)=>byId(id)!==context.fields[index]||(byId(id)?.value||'')!==values[index]))
    throw Object.assign(Error('تغيّرت المدرسة أو بيانات الدخول أثناء تجهيز الاتصال؛ أعد المحاولة.'),{code:'LOGIN_CONTEXT_CHANGED490'});
}
var rememberKey = 'school.login.rememberedUsername';
var rememberSequence406=0,rememberReads406=0,rememberWaiters406=new Map();
function credentialStamp406(username){var u=(window.db?.users||[]).find(u=>String(u.username||'').trim().toLowerCase()===String(username||'').trim().toLowerCase());return JSON.stringify([u?.passwordVersion||0,u?.passwordHash||u?.hash||'',u?.passwordSalt||u?.salt||'',u?.passwordChangedAt||'']);}
function rememberedRequest406(action,username,password) {
  if(!window.__schoolNativeHost||window.__workspaceDemo||window.SchoolEntryIsolation?.demo||typeof window.schoolAppNavigate!=='function')return Promise.resolve({ok:true,password:''});
  var id='LOGIN406-'+Date.now()+'-'+(++rememberSequence406),request={action:action,username:String(username||''),password:String(password||''),schoolId:config().schoolId,stamp:credentialStamp406(username)};
  window.__schoolRememberRequests406=window.__schoolRememberRequests406||Object.create(null);window.__schoolRememberRequests406[id]=request;
  return new Promise(function(resolve){var timer=window.setTimeout(function(){rememberWaiters406.delete(id);delete window.__schoolRememberRequests406[id];resolve({ok:false,message:'تعذر تذكر بيانات الدخول على الجهاز. يمكنك متابعة الدخول يدويًا.'});},8000);rememberWaiters406.set(id,{resolve:resolve,timer:timer});if(window.schoolAppNavigate('schoolapp://login-remember406?id='+encodeURIComponent(id)+'&epoch='+encodeURIComponent(window.__workspaceEpoch||''))===false)window.SchoolLogin.receiveRemembered406(id,{ok:false,message:'خدمة تذكر الدخول غير متاحة.'});});
}
function restoreRememberedPassword406() {
  var read=++rememberReads406,input=byId('spLoginUsername'),password=byId('spLoginPassword'),check=byId('spRememberUsername'),school=config().schoolId,username=input?.value||'',selectedSchool=byId('spLoginSchoolCode')?.value||'',stamp=credentialStamp406(username);
  if(selectedSchool&&selectedSchool.toUpperCase()!==String(school).toUpperCase())return;
  if(!window.__schoolNativeHost||!check?.checked||!username||!password||password.value||window.currentUser)return;
  rememberedRequest406('read',username).then(function(result){if(read!==rememberReads406||school!==config().schoolId||selectedSchool!==(byId('spLoginSchoolCode')?.value||'')||input.value!==username||stamp!==credentialStamp406(username)||!check.checked||password.value||window.currentUser||busy)return;if(result.ok)password.value=result.password||'';else message(result.message);});
}
function persistRemembered406(username,password) {
  if(!window.__schoolNativeHost)return;
  var selected=byId('spRememberUsername')?.checked===true;
  rememberedRequest406(selected?'write':'clear',username,password).then(function(result){if(!result.ok){if(window.currentUser)window.SchoolPortal?.notify?.(result.message);else message(result.message);}});
}
function rememberedUsername() { try { return window.localStorage.getItem(rememberKey) || ''; } catch (_) { return ''; } }
function restoreRememberedUsername() {
  var saved = rememberedUsername(), input = byId('spLoginUsername'), check = byId('spRememberUsername');
  if (check) check.checked = !!saved;
  if (input) input.value = saved;
  restoreRememberedPassword406();
}
function byId(id) { return document.getElementById(id); }
function config() {
  var d = window.db || {}, s = d.settings || {}, v = s.syncV6 || {}, t = d.v12 && d.v12.tenant || {};
  var b=s.offlineAccount||{},pending=(!t.registered&&!s.workspaceOfficialAuthenticated)?s.schoolConnectionSchoolId:'';
  return { schoolId: pending || s.schoolCode || v.schoolId || t.schoolId || b.schoolId || '', endpoint: s.syncUrl || s.syncApiUrl || v.endpoint || t.endpoint || b.endpoint || '' };
}
function openMailRecovery678(initialPurpose){
 if(busy||window.currentUser||byId('spRecoveryDialog678'))return;
 const school=String(byId('spLoginSchoolCode')?.value||config().schoolId||'').trim().toUpperCase();
 const username=String(byId('spLoginUsername')?.value||'').trim();
 if(!school||!username)return message('أدخل رمز المدرسة واسم المستخدم أولًا.');
 const dialog=document.createElement('dialog'),epoch=window.__workspaceEpoch;
 dialog.id='spRecoveryDialog678';dialog.dir='rtl';
 dialog.innerHTML='<form><h3>استعادة الحساب</h3><p></p><label>العملية<select name="purpose"><option value="password">تعيين كلمة مرور جديدة</option><option value="school-key-reset">إعادة تعيين رمز أمان المدرسة</option><option value="device-key">تجديد رمز اعتماد أول جهاز لحسابي الإداري</option><option value="verify">إضافة وتوثيق بريد الاستعادة الاختياري</option></select></label><label>بريد صاحب الحساب<input name="email" type="email" required></label><label hidden>كلمة المرور الحالية<input name="current" type="password" autocomplete="current-password"></label><label hidden>رمز أمان المدرسة عند توثيق بريد المدير<input name="token" type="password" autocomplete="off"></label><label hidden>رمز التحقق من البريد<input name="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label><label hidden>كلمة المرور الجديدة<input name="next" type="password" autocomplete="new-password"></label><label hidden>رمز الأمان الجديد<input name="newKey" type="password" minlength="10" maxlength="512" autocomplete="new-password"></label><label hidden>تأكيد رمز الأمان الجديد<input name="confirmKey" type="password" minlength="10" maxlength="512" autocomplete="new-password"></label><output aria-live="polite"></output><button type="submit">إرسال رمز التحقق</button><button type="button">إغلاق</button></form>';
 document.body.appendChild(dialog);const form=dialog.querySelector('form'),field=n=>form.elements.namedItem(n),purpose=field('purpose'),status=form.querySelector('output'),submit=form.querySelector('[type=submit]');
 form.querySelector('p').textContent=username+' · '+school;
 let challenge='',grant='',running=false;
 if(initialPurpose==='school-key-reset')purpose.value=initialPurpose;
 function render(){
  const verify=purpose.value==='verify',reset=purpose.value==='school-key-reset',key=purpose.value==='device-key';
  for(const [name,show] of [['current',verify||reset||key&&!!challenge],['token',verify],['otp',!!challenge&&!grant],['next',!!challenge&&purpose.value==='password'],['newKey',!!grant],['confirmKey',!!grant]]){
   const input=field(name);input.parentElement.hidden=!show;input.required=show&&name!=='token';if(!show)input.value='';
  }
  field('email').parentElement.hidden=reset;field('email').required=!reset;field('current').readOnly=reset&&!!challenge;
  submit.textContent=grant?'حفظ رمز الأمان الجديد':challenge?'تأكيد الرمز':'إرسال رمز التحقق';
 }
 purpose.onchange=render;render();
 const close=()=>dialog.close();form.querySelector('[type=button]').onclick=close;
 dialog.addEventListener('close',()=>{form.reset();dialog.remove();},{once:true});
 const current=()=>dialog.open&&!window.currentUser&&epoch===window.__workspaceEpoch&&String(byId('spLoginUsername')?.value||'').trim()===username&&String(byId('spLoginSchoolCode')?.value||config().schoolId||'').trim().toUpperCase()===school;
 form.onsubmit=async event=>{
  event.preventDefault();if(running||!current())return;
  running=true;submit.disabled=true;purpose.disabled=true;field('email').readOnly=true;
  try{
   const verify=purpose.value==='verify',id=window.__schoolNativeInstallationId||window.SchoolOfflineData?.installationId?.()||window.v1392DeviceCode?.()||'';
   const body={schoolId:school,username,email:field('email').value.trim(),installationId:id,deviceId:id,action:verify?(challenge?'recovery_email_verify621':'recovery_email_begin621'):(challenge?'recovery_finish678':'recovery_begin678')};
   if(purpose.value==='school-key-reset'){
    delete body.email;body.purpose=purpose.value;body.password=field('current').value;
    if(grant){
     if(field('newKey').value!==field('confirmKey').value)throw Error('تأكيد رمز الأمان غير مطابق.');
     Object.assign(body,{step:'commit',grant,newToken:field('newKey').value});
    }
   }else if(verify)Object.assign(body,{password:field('current').value,token:field('token').value});
   else body.purpose=purpose.value;
   if(challenge){body.challengeId=challenge;if(!grant)body.code=field('otp').value.trim();if(!verify&&purpose.value!=='school-key-reset'){if(purpose.value==='device-key')body.password=field('current').value;else body.newPassword=field('next').value;}}
   const result=await window.SchoolServer.recovery678(body,window.SchoolServer.config(config()));
   if(!current())return;
   if(purpose.value==='school-key-reset' && challenge){
    if(!grant && /^[0-9a-f]{64}$/i.test(result.resetGrant||'')){
     grant=result.resetGrant;status.textContent='تم التحقق من البريد الموثّق. اختر رمز الأمان الجديد.';render();field('newKey').focus();return;
    }
    if(grant && result.schoolKeyReset===true && result.schoolId===school){
     close();message('تم تغيير رمز أمان المدرسة. سجّل الدخول بنفس رمز المدرسة والحساب. على الأجهزة المرتبطة افتح المزامنة والاتصال ثم «تصحيح رمز اتصال هذا الجهاز».'+(result.notificationSent===false?' تعذّر إرسال إشعار النجاح بالبريد.':''));return;
    }
    throw Error('لم يؤكد الخادم إعادة التعيين. تحقق من إصدار خدمة المزامنة.');
   }
   if(result.verified||challenge){
    if(result.schoolKey||result.deviceKey){form.reset();form.querySelectorAll('label,button[type=submit]').forEach(el=>el.hidden=true);status.textContent=result.deviceKey?'رمز اعتماد أول جهاز لحسابك: '+result.deviceKey:'رمز أمان المدرسة: '+result.schoolKey;}
    else {close();message(verify?'تم توثيق بريد الحساب.':'تم تغيير كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.');}
   }else{challenge=result.challengeId;status.textContent='إذا كان الحساب مؤهلًا فسيصل رمز صالح لخمس دقائق إلى البريد المرتبط به.';render();field('otp').focus();}
  }catch(error){if(current())status.textContent=error.message;}
  finally{running=false;submit.disabled=false;purpose.disabled=!!challenge;field('email').readOnly=!!challenge;}
 };
 dialog.showModal();
}
function message(text) {
  var error = byId('spLoginError');
  if (error) error.textContent = String(text || '');
}
function refresh() {
  var hint = byId('spBioHint'), d = window.db || {}, s = d.settings || {}, title = byId('spLoginSchoolName');
  var name = s.schoolName || s.name || 'نظام المدارس';
  if (title && title.textContent !== name) title.textContent = name;
  var developer = byId('spProgrammerWhatsapp');
  if (developer) developer.href = 'https://wa.me/967774270513?text=' + encodeURIComponent('السلام عليكم، أخبرني أكثر عن برنامج نظام إدارة المدارس المتكامل.');
  var connect=byId('spDesktopConnect');if(connect){connect.hidden=!!(d.students?.length||d.staff?.length||d.grades?.length||s.offlineAccount);var endpoint=byId('spDesktopEndpoint');if(endpoint&&!endpoint.value)endpoint.value=window.SchoolServer?.config(config()).endpoint||'';}
  var text = window.__schoolPortalNativeHost ? (window.__v11BiometricAvailable === true ? 'الدخول السريع بالبصمة المسجلة على جهازك' : 'يتطلب جهازاً يدعم البصمة مع تسجيلها في إعدادات Android') : 'البصمة متاحة في تطبيق Android؛ استخدم كلمة المرور في المتصفح.';
  if (hint && hint.textContent !== text) hint.textContent = text;
}
async function finish(success, error, enrollment, username, password) {
  loginAttempt490=null;
  if (!success) {
    window.SchoolAdminSchoolLink?.finishPresentation731?.(false);
    busy = false; byId('spLoginSubmit').disabled = false;
    message(error && error.message || error || (byId('loginError') || {}).textContent || 'تعذر تسجيل الدخول.');
    window.SchoolConnection?.firstLoginRequired523?.(error);
    return false;
  }
  if(window.SchoolWorkspaceEntry&&!window.SchoolEntryIsolation?.demo&&!window.SchoolSchoolSetup?.localSession()){try{await window.SchoolWorkspaceEntry.completeOfficial(username);}catch(e){window.SchoolAdminSchoolLink?.finishPresentation731?.(false);busy=false;byId('spLoginSubmit').disabled=false;message(e.message);return false;}}
  busy = false; byId('spLoginSubmit').disabled = false; message('');
  byId('spLoginPassword').value = '';
  if (byId('spLoginSchoolCode')) byId('spLoginSchoolCode').value = config().schoolId || '';window.SchoolEntryIsolation?.rememberSchool?.(config().schoolId,window.db?.settings?.schoolName||window.db?.settings?.name||config().schoolId,window.SchoolPortalCore?.role(window.currentUser));
  if (byId('spLoginEndpoint')) byId('spLoginEndpoint').value = '';
  try {
    if (byId('spRememberUsername') && byId('spRememberUsername').checked) window.localStorage.setItem(rememberKey, username);
    else window.localStorage.removeItem(rememberKey);
  } catch (_) {}
  persistRemembered406(username,password);
  byId('loginPass').value = '';
  var oldPass = byId('v1393rLoginPass');
  if (oldPass) oldPass.value = '';
  try { if (window.SchoolPortal) window.SchoolPortal.syncSession(); }
  finally { window.SchoolAdminSchoolLink?.finishPresentation731?.(true); }
  if (window.SchoolPortalTabs && typeof window.SchoolPortalTabs.home === 'function') window.setTimeout(window.SchoolPortalTabs.home, 0);
  if (!window.SchoolEntryIsolation?.demo && !window.SchoolSchoolSetup?.localSession() && window.__schoolNativeHost && window.currentUser && typeof window.schoolAppNavigate === 'function') {
    var nativeCfg = config();
    window.__schoolSessionPersist = {
      userId: String(window.currentUser.id || ''),
      username: String(username || window.currentUser.username || ''),
      password: String(password || ''),
      schoolId: String(nativeCfg.schoolId || '')
    };
    window.schoolAppNavigate('schoolapp://session-set');
  }
  if (window.SchoolFirstRunSetup) window.setTimeout(window.SchoolFirstRunSetup.check, 0);
  if (!window.SchoolEntryIsolation?.demo && enrollment && window.__schoolPortalNativeHost) {
    var cfg = config();
    window.__spBiometricEnrollment = { username: username, password: password, school: cfg.schoolId, endpoint: cfg.endpoint };
    window.schoolAppNavigate('schoolapp://portal-biometric-enroll');
  }
  if(window.SchoolSchoolSetup?.localSession()&&window.SchoolSetupCore?.manager(window.currentUser))window.setTimeout(()=>window.SchoolSchoolSetup.show(),700);
  return true;
}
function login(username, password) {
  if (busy || window.SchoolConnection?.pairingPending?.()) return false;
  var supplied = typeof password === 'string';
  username = typeof username === 'string' ? username.trim() : byId('spLoginUsername').value.trim();
  password = supplied ? password : byId('spLoginPassword').value;

  var publicSchoolCode462=String(byId('spLoginSchoolCode')?.value||'').trim();
  if(publicSchoolCode462.indexOf('SCH1.')===0){
    if(!username||!password){message('أدخل اسم المستخدم وكلمة المرور.');return false;}
    if(!window.SchoolConnection?.prepareSchoolCode){message('خدمة رمز المدرسة غير جاهزة؛ حدّث التطبيق.');return false;}
    var cardContext490=preparationContext490();
    busy=true;byId('spLoginSubmit').disabled=true;message('جارٍ التحقق من رمز المدرسة واتصالها…');
    return Promise.resolve().then(async function(){
      guardPreparation490(cardContext490,cardContext490.values);
      var expectedSchool490=window.SchoolConnectionCore.parse(publicSchoolCode462)?.s;
      if(!expectedSchool490)throw Error('بطاقة المدرسة غير صالحة.');
      var preparedSchool490=await window.SchoolConnection.prepareSchoolCode(publicSchoolCode462);
      if(preparedSchool490!==expectedSchool490)throw Error('نتيجة الاتصال لا تطابق بطاقة المدرسة.');
      guardPreparation490(cardContext490,[expectedSchool490,cardContext490.values[1],cardContext490.values[2]]);
      busy=false;byId('spLoginSubmit').disabled=false;
      return supplied?login(username,password):login();
    }).catch(function(error){return finish(false,error);});
  }
  // A public first-join descriptor carries the customer's actual service, never a secret.
  // Confirm and durably save it before any password leaves this device.
  if (username.indexOf('SCH1.')===0) {
    if(!window.SchoolConnection?.prepareUsername){message('تعذر تجهيز رمز اتصال المدرسة؛ حدّث التطبيق.');return false;}
    var usernameContext490=preparationContext490();
    busy=true;byId('spLoginSubmit').disabled=true;message('جارٍ حفظ عنوان المدرسة قبل التحقق من الحساب…');
    return Promise.resolve().then(async function(){
      guardPreparation490(usernameContext490,usernameContext490.values);
      var expectedSchool490=window.SchoolConnectionCore.parse(username)?.s;
      if(!expectedSchool490)throw Error('بطاقة المدرسة غير صالحة.');
      var normal=await window.SchoolConnection.prepareUsername(username);
      if(window.__schoolNativeHost){if(!window.SchoolOfflineData?.committed)throw Error('خدمة تأكيد حفظ الاتصال غير جاهزة.');await window.SchoolOfflineData.committed();}
      guardPreparation490(usernameContext490,[expectedSchool490,normal,usernameContext490.values[2]]);
      busy=false;byId('spLoginSubmit').disabled=false;
      return login(normal,password);
    }).catch(function(error){return finish(false,error);});
  }
  // Published users enter their normal credentials after the first confirmed join.
  var enrollment = !supplied && byId('spEnrollCheckbox').checked;
  if (!username || !password) { message('أدخل اسم المستخدم وكلمة المرور.'); return false; }
  if (!window.SchoolV1393Revision || typeof window.SchoolV1393Revision.login !== 'function') {
    var unavailable = 'تعذر تجهيز خدمة الدخول. أغلق التطبيق وافتحه مجدداً، وتأكد من تحديث Android System WebView.';
    if (document.readyState === 'complete' || typeof window.setTimeout !== 'function') { message(unavailable); return false; }
    busy = true; byId('spLoginSubmit').disabled = true;
    message('جارٍ تجهيز خدمة الدخول…');
    return new Promise(function (resolve) {
      var attempts = 0;
      var retry = function () {
        if (window.SchoolV1393Revision && typeof window.SchoolV1393Revision.login === 'function') {
          busy = false; byId('spLoginSubmit').disabled = false;
          return resolve(supplied ? login(username, password) : login());
        }
        if (++attempts >= 60) { busy = false; byId('spLoginSubmit').disabled = false; message(unavailable); return resolve(false); }
        window.setTimeout(retry, 250);
      };
      window.setTimeout(retry, 250);
    });
  }
  busy = true;
  byId('spLoginSubmit').disabled = true;
  message('جارٍ التحقق من حساب المدرسة…');
  var schoolCode = window.SchoolSyncProfileCore.schoolCode(byId('spLoginSchoolCode')?.value || '');
  if(byId('spLoginSchoolCode'))byId('spLoginSchoolCode').value=schoolCode;
  var savedConfig = config();
  // A verified device retains its school service. Do not send every returning
  // teacher/parent/student through the public directory again.
  var sameSchool = !schoolCode || schoolCode === String(savedConfig.schoolId || '').toUpperCase();
  var schoolEndpoint = String(sameSchool && savedConfig.endpoint ? savedConfig.endpoint : window.SchoolServer?.defaultEndpoint || '').trim();
  var activeSchool=String(config().schoolId||window.SchoolEntryIsolation?.school||'').toUpperCase();
  beginAttempt490(username,password,schoolCode||savedConfig.schoolId||window.SchoolEntryIsolation?.school||'',supplied);
  var isolatedLogin490=window.SchoolWorkspaceEntry&&(window.SchoolWorkspaceEntry.loginSchool489||window.SchoolWorkspaceEntry.loginParentSchool);
  if(schoolCode&&schoolCode!==activeSchool&&!window.SchoolEntryIsolation?.demo&&typeof isolatedLogin490==='function'&&
    (window.__schoolNativeMultiSchool489===true||activeSchool&&window.SchoolEntryIsolation?.officialData(window.db))){
    return isolatedLogin490(username,password,schoolCode).then(ok=>{loginAttempt490=null;busy=false;byId('spLoginSubmit').disabled=false;window.SchoolAdminSchoolLink?.finishPresentation731?.(ok===true);if(ok!==true)message('أُلغي فتح المدرسة؛ بقيت بيانات الجهاز محفوظة.');return ok===true;},error=>finish(false,error));
  }
  if(!schoolCode&&window.SchoolEntryIsolation?.school)schoolCode=window.SchoolEntryIsolation.school;
  var connectAccount = !!schoolCode;
  // The active login controller resolves a saved/signed local route from this short code.
  // An empty packaged URL is normal for the generic application.
  // These hidden values are compatibility data only; they are never another screen.
  byId('loginUser').value = username;
  byId('loginPass').value = password;
  try {
    return window.SchoolV1393Revision.login({ username: username, password: password, connectAccount:connectAccount, endpoint:schoolEndpoint, schoolId:schoolCode, downloadSchool:!!(byId('spDesktopConnect')&&!byId('spDesktopConnect').hidden&&byId('spDesktopDownload').checked), desktopDownload:window.__schoolDesktopHost&&byId('spDesktopConnect')&&!byId('spDesktopConnect').hidden&&byId('spDesktopDownload').checked, desktopEndpoint:byId('spDesktopEndpoint')?.value||'', desktopSchoolId:byId('spDesktopSchoolCode')?.value||'' }).then(function (ok) {
      return finish(ok && !!window.currentUser, null, enrollment, username, password);
    }, function (error) { return finish(false, error); });
  } catch (error) { return finish(false, error); }
}
function init() {
 try {
  var form = byId('spLoginForm');
  if (!form || form.getAttribute('data-login-bound') === 'true') return;
  form.setAttribute('data-login-bound', 'true');

  // Verification belongs to the mounted workspace. Login still awaits the
  // real verifier, which rejects stale generations and coalesces callers.
  function prepareMountedSchool(){
    if(window.currentUser||!window.__schoolNativeHost||!window.__workspaceSchoolReady||
       !window.SchoolEntryIsolation?.locked?.()||window.SchoolEntryIsolation.demo||
       !window.SchoolEntryIsolation.officialData?.(window.db)||!window.SchoolLazyMedia723?.enabled?.()||
       !window.SchoolAutoSync?.prepareBaseline730||window.SchoolAutoSync.baselinePreparation730?.().ready!==false)return;
    window.SchoolAutoSync.prepareBaseline730().catch(error=>window.console?.debug?.('Local baseline preparation',error?.code));
  }
  if (window.__schoolNativeHost) {
    // Preparing the worker also takes a synchronous snapshot. Yield to typing.
    // The submit path still awaits the actual mounted-school verifier.
    let pending766, generation766=0;
    function cancelWarmup766(){
      ++generation766;
      window.clearTimeout(pending766);
    }
    function scheduleWarmup766(){
      cancelWarmup766();
      const id=generation766, school=window.db;
      function idle(){
        if(id!==generation766||school!==window.db||!form.isConnected||window.currentUser||
           school?.settings?.localRestoreAwaitingSyncSetup)return;
        prepareMountedSchool();
      }
      pending766=window.setTimeout(()=>{
        if(window.requestIdleCallback)window.requestIdleCallback(idle,{timeout:1500});
        else idle();
      },900);
    }
    for(const type of ['focusin','keydown','input'])form.addEventListener(type,scheduleWarmup766);
    form.addEventListener('submit',cancelWarmup766);
    scheduleWarmup766();
  }
  restoreRememberedUsername();
  if (byId('spRememberUsername')) byId('spRememberUsername').onchange = function () {
    if (!this.checked) { rememberReads406++;byId('spLoginPassword').value='';try { window.localStorage.removeItem(rememberKey); } catch (_) {} persistRemembered406(byId('spLoginUsername').value,''); }
    else restoreRememberedPassword406();
  };
  byId('spLoginUsername').addEventListener('input',function(){rememberReads406++;byId('spLoginPassword').value='';});
  byId('spLoginUsername').addEventListener('change',restoreRememberedPassword406);
  byId('spLoginSchoolCode')?.addEventListener('input',function(){rememberReads406++;byId('spLoginPassword').value='';});
  form.addEventListener('submit', function (event) { event.preventDefault(); login(); });
  byId('spLoginSubmit').onclick = function (event) { if (event) event.preventDefault(); login(); };
  form.addEventListener('keydown', function (event) {
    if ((event.key === 'Enter' || event.keyCode === 13) && event.target &&
        (event.target.id === 'spLoginUsername' || event.target.id === 'spLoginPassword' || event.target.id === 'spLoginSchoolCode')) {
      event.preventDefault();
      login();
    }
  });
  byId('spTogglePassword').onclick = function () {
    var input = byId('spLoginPassword'), show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    this.setAttribute('aria-pressed', String(show));
    this.setAttribute('aria-label', show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور');
  };
  byId('spBiometricLogin').onclick = function () {
    if (!window.__schoolPortalNativeHost) return message('البصمة متاحة داخل تطبيق Android على الأجهزة الداعمة. استخدم كلمة المرور هنا.');
    window.schoolAppNavigate('schoolapp://portal-biometric-login');
  };
  const forgot=byId('spForgot');
  if(forgot && typeof document.createElement==='function' && !byId('spLoginHelp687')){
    const help=document.createElement('details'),summary=document.createElement('summary');
    help.id='spLoginHelp687';summary.textContent='مساعدة الدخول والاستعادة';help.appendChild(summary);
    forgot.before(help);
    for(const id of ['schoolSetupHint','schoolConnectionHelp509']){
      const entry=byId(id);if(entry)help.appendChild(entry);
    }
    const demo=byId('entryDemoRoles');
    if(demo){
      const disclosure=document.createElement('details'),label=document.createElement('summary');
      label.textContent='تجربة النظام حسب الفئة';disclosure.id='spLoginDemo687';
      while(demo.firstChild)disclosure.appendChild(demo.firstChild);
      disclosure.prepend(label);demo.appendChild(disclosure);
    }
    const mail=document.createElement('button');mail.id='spMailRecovery678';mail.type='button';
    mail.textContent='استعادة الحساب أو توثيق البريد';mail.onclick=()=>openMailRecovery678();help.appendChild(mail);
    if(window.__schoolNativeHost===true){
      const restore=document.createElement('button');restore.type='button';restore.id='spIndependentRestore574';
      restore.textContent='استعادة نسخة محلية';restore.title='استعادة نسخة بعد الفرمتة أو تغيير الاستضافة';
      restore.onclick=()=>{if(!busy&&!window.currentUser)window.schoolAppNavigate('schoolapp://independent-restore574');};
      help.appendChild(restore);
    }
    // Existing local-only accounts can still use their first-run recovery method.
    if(typeof window.forgotPassword==='function'){
      forgot.textContent='استعادة كلمة مرور الحساب المحلي';forgot.onclick=()=>window.forgotPassword();help.appendChild(forgot);
    }else forgot.hidden=true;
  }
  var schoolInput=byId('spLoginSchoolCode');if(schoolInput){schoolInput.value=window.SchoolEntryIsolation?.school||config().schoolId||'';if(window.SchoolWorkspaceEntry?.canSelectParentSchool()){const choices=document.createElement('select');choices.id='spSavedSchools';choices.setAttribute('aria-label','اختيار مدرسة محفوظة');const profiles=(window.SchoolEntryIsolation?.profiles?.()||[]).filter(p=>p.role==='parent');choices.innerHTML='<option value="">المدارس المحفوظة / مدرسة أخرى</option>'+profiles.map(p=>'<option value="'+p.schoolId+'">'+String(p.name).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))+' · '+p.schoolId+'</option>').join('');schoolInput.after(choices);choices.onchange=()=>{if(choices.value){rememberReads406++;schoolInput.value=choices.value;byId('spLoginPassword').value='';}};}}
  refresh();
  document.addEventListener('visibilitychange', refresh);
  if (window.MutationObserver) {
    var shell = byId('shellView');
    var shellWasHidden = shell && shell.classList.contains('hidden');
    if (shell) new MutationObserver(function () {
      refresh();
      var hidden = shell.classList.contains('hidden');
      if (hidden && !shellWasHidden) {
        byId('spLoginPassword').value = '';
        restoreRememberedUsername();
        message('');
      }
      shellWasHidden = hidden;
    }).observe(shell, { attributes: true, attributeFilter: ['class'] });
  }
  if(window.SchoolEntryPresentation731?.ready()===true && window.__schoolNativeHost===true && window.__schoolUiGeneration313){
    // Hint only: the host rechecks the bound form and the exact generation.
    try{window.schoolAppNavigate?.('schoolapp://entry-ready768?generation='+encodeURIComponent(window.__schoolUiGeneration313));}
    catch(error){window.console?.debug?.('Entry probe will use navigation completion',error?.name);}
  }
 }catch(error){window.SchoolEntryPresentation731?.fail();throw error;}
}
window.SchoolLogin = {
  assertCurrent490:assertCurrent490,
  applyAuthenticated498:applyAuthenticated498,
  isBusy: function(){return busy;},
  receiveRemembered406:function(id,result){var pending=rememberWaiters406.get(id);if(!pending)return;rememberWaiters406.delete(id);window.clearTimeout(pending.timer);delete window.__schoolRememberRequests406[id];pending.resolve(result);},
  rememberPassword406:persistRemembered406,
  completeFirstLogin: function(username,password){return finish(!!window.currentUser,null,false,username,password);},
  rememberedUsername: rememberedUsername, restoreRememberedUsername: restoreRememberedUsername,
  login: login, refresh: refresh,
  onNativeLogin: function (username, password, school, endpoint) {
    var cfg = config(),selected=window.SchoolSyncProfileCore.schoolCode(byId('spLoginSchoolCode')?.value||'');
    if (String(school || '') !== String(cfg.schoolId) || String(endpoint || '') !== String(cfg.endpoint)||selected&&selected!==String(cfg.schoolId||'').toUpperCase()) {
      message('البصمة مرتبطة بمدرسة أخرى. سجّل الدخول بكلمة المرور وفعّلها مجدداً.');
      return;
    }
    return login(username, password);
  },
  onNativeMessage: function (text) {
    window.__spBiometricEnrollment = null;
    message(text);
    if (window.SchoolPortal && window.currentUser) window.SchoolPortal.notify(text);
  }
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})(window, document);
