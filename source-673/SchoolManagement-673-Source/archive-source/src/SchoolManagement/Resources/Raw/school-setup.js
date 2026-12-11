/* Local first-owner setup. Existing school authentication and operations stay authoritative. */
(function(w,d){'use strict';
const copyTransaction725=value=>w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(value):JSON.parse(JSON.stringify(value));const C=w.SchoolSetupCore;let localSession=false,busy=false,publishedSignature='',activeOperation='setup',testedRegistration496=null,setupOwnerProof568=null;const notices={};
const db=()=>w.db||{},user=()=>w.currentUser||{},esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function setStatus(kind,text){if(w.SchoolSyncCenter)return w.SchoolSyncCenter.setStatus(kind,text);notices[kind]=String(text);const el=d.getElementById('ssuStatus-'+kind);if(el)el.textContent=text;const summary=d.getElementById('schoolSetupStatus');if(summary)summary.textContent=text;}
function notice(text){setStatus(activeOperation,text);}
function allowedLocal(account){return !w.SchoolEntryIsolation?.demo&&C.localAccountAllowed(db(),account,w.SchoolEntryIsolation?.locked());}
async function beginLocal(account){const database=db(),epoch=w.__workspaceEpoch;if(!allowedLocal(account))throw Error('الدخول المحلي غير متاح لهذا الحساب.');const s=db().settings||(db().settings={}),before={...s},initial=C.localOwnerAllowed(db(),account,false)&&(!s.localSetupPending||s.localSetupOwnerId==null);localSession=true;w.SchoolAutoSync?.pause();
 if(initial){
  const priorFunds=database.financialAccounts,priorV12=database.v12;
  try{
   if(s.localSetupOwnerId==null&&!s.firstRunSchoolSetupCompleted&&!s.schoolProfile?.configured)C.seedInitialFunds(database,account);
   s.localSetupOwnerId=account.id;s.localSetupPending=true;
   if(typeof w.saveDb!=='function'||w.saveDb('بدء تهيئة المدرسة محليًا')===false)throw Error('تعذر حفظ تهيئة المدرسة.');
  }catch(error){
   database.settings=before;
   if(priorFunds===undefined)delete database.financialAccounts;else database.financialAccounts=priorFunds;
   if(priorV12===undefined)delete database.v12;else database.v12=priorV12;
   localSession=false;throw error;
  }
 }
 if(w.__schoolNativeHost){if(!w.SchoolOfflineData?.committed)throw Error('تأكيد الحفظ المحلي غير جاهز.');await w.SchoolOfflineData.committed();}if(db()!==database||epoch!==w.__workspaceEpoch||!allowedLocal(account)){localSession=false;throw Error('تغيرت مساحة الدخول المحلي. أعد تسجيل الدخول.');}if(w.SchoolLocalValidation512&&!w.SchoolLocalValidation512.adoptAuthenticatedLocal580(database,account,epoch)){localSession=false;throw Error('تعذر اعتماد حساب المدرسة المحلي قبل الحفظ.');}}
function cfg(){if(w.SchoolSyncCenter)return w.SchoolSyncCenter.config();const s=db().settings||{},t=db().v12?.tenant||{},v=s.syncV6||{};return {endpoint:s.syncUrl||s.syncApiUrl||v.endpoint||t.endpoint||w.SchoolServer?.defaultEndpoint||'',schoolId:s.schoolCode||t.schoolId||'',token:s.syncToken||v.token||t.token||''};}
function registrationDeviceId326(){
 const native=String(w.__schoolNativeInstallationId||'').trim();
 if(w.__schoolNativeHost&&!native)throw Object.assign(Error('معرف هذا الجهاز لم يجهز بعد؛ ستعاد محاولة تأكيد المساحة دون إنشاء مدرسة أخرى.'),{code:'DEVICE_ID_NOT_READY'});
 const id=native||String(w.SchoolOfflineData?.installationId?.()||w.SchoolAutoSync?.deviceId326?.()||w.v1392DeviceCode?.()||'').trim();
 if(!id||id==='desktop-school-setup'||id.length>200)throw Object.assign(Error('تعذر قراءة معرف مستقل محفوظ للجهاز؛ أعد فتح التطبيق. لم تنشأ مساحة جديدة.'),{code:'DEVICE_ID_NOT_READY'});
 return id;
}
async function request(body,publicHealth496=false){const c=cfg(),url=C.endpoint(c.endpoint);if(publicHealth496&&body.action!=='health')throw Error('فحص الاستضافة العام لا يرسل إجراء حساب.');body={...body,schoolId:body.schoolId||c.schoolId,...(publicHealth496?{}:{token:body.token||c.token})};if(w.SchoolEntryIsolation?.demo)throw Error('التجربة لا تتصل بخادم المدرسة.');const raw=async(endpoint,payload)=>{if(w.v1392WebPost)return w.v1392WebPost(endpoint,payload);const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)});const out=await r.json();if(!r.ok||out.ok===false){const error=Error(out.message||'تعذر الاتصال بالخدمة.');error.code=out.code||'HTTP_'+r.status;error.status=r.status;error.details=out;throw error;}return out;};if(publicHealth496)return w.SchoolFastHealth?.check?await w.SchoolFastHealth.check(url):await raw(url,body);return w.SchoolReliableSync?await w.SchoolReliableSync.request(url,body,raw):await raw(url,body);}
function admin(){if(!C.manager(user())||w.SchoolEntryIsolation?.demo)throw Error('هذه الشاشة للمدير في مساحة المدرسة، وليست للبيانات التجريبية.');}
function show(){if(w.SchoolSyncCenter)return w.SchoolSyncCenter.show();admin();const s=db().settings||{},linked=(C.registered?C.registered(db()):db().v12?.tenant?.registered===true),c=cfg();w.closeDrawer?.();w.setContent('إعداد المدرسة والمزامنة',`<section class="ssu-page" dir="rtl">
<header><h2>إعداد المدرسة والمزامنة</h2><p>كل عملية مستقلة: حفظ الإعداد، فحص الاتصال، إنشاء المساحة، المزامنة، ثم تنزيل آخر نسخة عند الحاجة.</p></header>
<form id="schoolSetupForm"><section><h3>بيانات المدرسة وحساب المدير</h3><div class="ssu-fields">
<label>اسم المدرسة<input name="schoolName" maxlength="120" value="${esc(s.schoolName==='نظام إدارة المدارس المتكامل'?'':s.schoolName||'')}" required></label>
<label>اسم مستخدم المدير<input name="ownerUsername" value="${esc(user().username||'admin')}" dir="ltr" ${linked?'readonly':''} required></label>
<label>كلمة مرور جديدة للمدير<input name="ownerPassword" type="password" autocomplete="new-password" ${linked?'disabled':''}></label>
<label>تأكيد كلمة المرور<input name="confirmPassword" type="password" autocomplete="new-password" ${linked?'disabled':''}></label></div>
<p>admin / 1234 لتهيئة الكمبيوتر الجديد محلياً فقط. يجب تغيير كلمة المدير قبل إنشاء المدرسة.</p>
<label>رابط خدمة المدرسة — للإدارة فقط<input name="endpoint" type="text" dir="ltr" value="${esc(c.endpoint)}" autocomplete="off" placeholder="أدخل رابط HTTPS عند الربط"></label>
<p>المستخدمون لا يكتبون روابط أو رموزاً: يدخلون باسم المستخدم وكلمة المرور على خدمة الحسابات المشتركة. عند استخدام خادم مستقل يجب على الناشر اعتماده لخدمة حسابات إصدار المدرسة قبل توزيع التطبيق.</p>
<input type="hidden" name="loginOtpMode" value="password"><button type="submit" ${linked?'disabled':''}>حفظ إعداد المدرسة محلياً</button>
<p id="ssuStatus-setup" role="status">${esc(notices.setup||'لم تُرفع بيانات بمجرد كتابة الإعدادات.')}</p></section></form>
<div class="ssu-action-grid">
<section><h3>فحص الاتصال</h3><p>يفحص HTTPS وجاهزية الخدمة دون إنشاء مساحة أو رفع سجلات.</p><button type="button" data-ssu="test">فحص الاتصال</button><p id="ssuStatus-test" role="status">${esc(notices.test||'لم يُجر الفحص في هذه الجلسة.')}</p></section>
<section><h3>إنشاء مساحة المدرسة</h3><p>عملية واحدة مؤكدة لإنشاء المدرسة بحساب مديرها ونسخة البداية. لا تعاد تلقائياً عند فشل المزامنة.</p><button type="button" data-ssu="register" ${linked?'disabled':''}>إنشاء المساحة</button><p id="ssuStatus-register" role="status">${esc(notices.register||(linked?'المساحة مرتبطة بالفعل.':'لم تُنشأ المساحة بعد.'))}</p></section>
<section><h3>المزامنة</h3><p>رفع التعديلات واستقبال التحديثات حسب الصلاحيات، مع انتظار تأكيد الخادم.</p><button type="button" data-ssu="sync" ${linked?'':'disabled'}>مزامنة الآن</button><p id="ssuStatus-sync" role="status">${esc(notices.sync||'تبدأ المزامنة التلقائية بعد اعتماد مساحة المدرسة.')}</p></section>
<section><h3>تنزيل آخر نسخة</h3><p>تنزيل أحدث نسخة من الخادم. تبقى التعديلات المحلية غير المرسلة محفوظة؛ يمنع الاستبدال عند وجود تعارض.</p><button type="button" data-ssu="download" ${linked?'':'disabled'}>تنزيل آخر نسخة</button><p id="ssuStatus-download" role="status">${esc(notices.download||'لم تُنزّل نسخة في هذه الجلسة.')}</p></section>
</div>
<section><h3>المستخدمون وربط الأجهزة</h3><p>اربط الحساب بصاحبه، ثم أكّد مزامنته قبل إرسال بيانات دخوله. سياسة الخادم تحدد اعتماد الهواتف الجديدة؛ يمكنك قراءتها دون تغيير الإعدادات.</p>
<button type="button" data-ssu="users">المستخدمون وكلمات المرور</button><button type="button" data-ssu="upload" ${linked?'':'disabled'}>رفع المستخدمين</button><button type="button" data-ssu="login-policy508" ${linked?'':'disabled'}>التحقق من سياسة دخول الأجهزة</button><button type="button" data-ssu="bindings" ${linked?'':'disabled'}>عرض ارتباطات الأجهزة</button>
<p id="ssuStatus-upload" role="status">${esc(notices.upload||'أرسل البيانات إلى صاحب الحساب فقط.')}</p><p id="ssuStatus-bindings" role="status">${esc(notices.bindings||'فك الارتباط متاح للإدارة فقط.')}</p><div id="ssuBindingRows"></div></section>
<p id="schoolSetupStatus" role="status">${esc(linked?'المدرسة مرتبطة. راجع نتيجة كل عملية في قسمها.':'التهيئة محلية حتى نجاح إنشاء المساحة.')}</p></section>`);}

async function saveLocal(form){if(w.SchoolSyncCenter)return w.SchoolSyncCenter.saveSettings(form);admin();if((C.registered?C.registered(db()):db().v12?.tenant?.registered===true))throw Error('مساحة المدرسة منشأة على الخادم بالفعل؛ غيّر الإعدادات من شاشة المزامنة المعتمدة.');const f=form.elements,data=db(),actor=user(),name=C.schoolName(f.schoolName.value),url=String(f.endpoint.value||'').trim()?C.endpoint(f.endpoint.value):'',credentials=C.ownerCredentials(f.ownerUsername.value,f.ownerPassword.value,f.confirmPassword.value),copy={...actor};if((data.users||[]).some(x=>x!==actor&&String(x.username).toLowerCase()===credentials.username))throw Error('اسم المستخدم مستخدم بالفعل.');await w.SchoolWorkspaceCore.securePassword(copy,credentials.password,w.crypto);copy.username=credentials.username;copy.mustChangePassword=false;copy.forcePasswordChange=false;copy.passwordChangedAt=new Date().toISOString();delete copy.temporaryPassword;
 const oldSettings=copyTransaction725(data.settings||{}),oldV12=copyTransaction725(data.v12||{}),oldUser={...actor};try{Object.keys(actor).forEach(k=>delete actor[k]);Object.assign(actor,copy);data.settings={...data.settings,schoolName:name,localSetupOwnerId:actor.id,localSetupPending:true,setupLoginOtpEnabled:f.loginOtpMode.value==='otp',loginOtpEnabled:f.loginOtpMode.value==='otp',syncUrl:url,syncApiUrl:url,syncEnabled:false,autoSync:false};data.settings.schoolProfile={...(data.settings.schoolProfile||{}),schoolName:name,name,configured:true};const identity=w.SchoolIdentity.ensure(data);data.settings.schoolCode=identity.schoolCode;data.settings.syncToken=identity.securityCode;data.settings.syncV6={...(data.settings.syncV6||{}),endpoint:url,schoolId:identity.schoolCode,token:identity.securityCode,enabled:false};data.v12=data.v12||{};data.v12.tenant={...(data.v12.tenant||{}),endpoint:url,schoolId:identity.schoolCode,token:identity.securityCode,registered:false};if(w.saveDb('حفظ إعداد المدرسة وحساب المدير')===false)throw Error('تعذر حفظ إعداد المدرسة.');w.__v113SessionPassword=credentials.password;w.schoolV8SessionPassword=credentials.password;if(w.SchoolV12)w.SchoolV12.sessionPassword=credentials.password;localSession=true;form.elements.ownerPassword.value='';form.elements.confirmPassword.value='';form.elements.endpoint.value=url;notice('تم حفظ اسم المدرسة وحساب المدير محلياً. استخدم بيانات المدير الجديدة في الدخول التالي. الآن اختبر اتصال HTTPS.');}catch(error){data.settings=oldSettings;data.v12=oldV12;Object.keys(actor).forEach(k=>delete actor[k]);Object.assign(actor,oldUser);throw error;}}
async function prepareInstalled449(c){
 const marker=w.__schoolPreparedSetup449, data613=db(),actor613=user(),receipt613=data613.settings?.setupRegistrationReceipt,profile613=receipt613&&w.__schoolDesktopHost===true?w.SchoolHybrid435?.profile?.(c.schoolId):null;
 // A completed registration is not an installer bootstrap. Its saved route
 // is still authenticated by the normal native connection/health transport.
 // Do not reuse a stale one-time setup marker after logout/login or restore.
 if((C.registered?C.registered(data613):data613.v12?.tenant?.registered===true)&&data613.settings?.localSetupPending!==true)return false;
 const resume613=w.__schoolNativeHost===true&&w.__schoolDesktopHost===true&&data613.settings?.localSetupPending===true&&String(data613.settings?.localSetupOwnerId)===String(actor613.id)&&receipt613?.endpoint===c.endpoint&&sameSchool323(receipt613.schoolId,c.schoolId)&&!!c.endpoint&&[profile613?.localEndpoint,profile613?.privateEndpoint].includes(c.endpoint);
 if((marker?.protocol!==1||!sameSchool323(marker.schoolId,c.schoolId))&&!resume613)return false;
 admin();const data=db(),actor=user(),identity=JSON.stringify([actor.id,actor.username,actor.role,actor.active,actor.isFullAdmin]);
 if(typeof w.SchoolHybrid435?.prepareSetup449!=='function')throw Object.assign(Error('وحدة تأكيد تهيئة المدرسة غير متاحة؛ أعد فتح التطبيق قبل التسجيل.'),{code:'SETUP_PROFILE_UNAVAILABLE'});
 const prepared=await w.SchoolHybrid435.prepareSetup449(c.schoolId,c.endpoint,resume613);guardRegistration323(data,actor,c);
 if(marker!==w.__schoolPreparedSetup449||identity!==JSON.stringify([actor.id,actor.username,actor.role,actor.active,actor.isFullAdmin])||!C.manager(actor))throw Object.assign(Error('تغير حساب المدير أثناء تأكيد الاتصال.'),{code:'SESSION_CHANGED'});
 if(!prepared||!sameSchool323(prepared.schoolId,c.schoolId)||C.endpoint(prepared.endpoint)!==c.endpoint)throw Object.assign(Error('لم يتأكد اتصال المدرسة المحجوزة؛ لم تُرسل بيانات حساب المدير.'),{code:'SETUP_PROFILE_UNCONFIRMED'});
 return true;
}
async function testConnection(){admin();const data=db(),actor=user(),c={...cfg()};c.endpoint=C.endpoint(c.endpoint);c.schoolId=String(c.schoolId||'').trim().toUpperCase();await prepareInstalled449(c);const health=await w.SchoolConnectionRepair.test();guardRegistration323(data,actor,c);testedRegistration496={data,actor,profile:c,health};return health;}
function testedCreationBlock496(data,actor,profile){const tested=testedRegistration496;return tested&&tested.data===data&&tested.actor===actor&&w.SchoolSyncProfileCore.equivalent(tested.profile,profile)?C.registrationCapability496(tested.health,profile):null;}
function hostedLocalAuthority496(data,actor,profile){
 const prepared=w.__schoolPreparedSetup449;
 if(prepared?.protocol===1&&sameSchool323(prepared.schoolId,profile.schoolId)&&prepared.workspaceEpoch===w.__workspaceEpoch)return true;
 const validate=w.SchoolHybridCore435?.profile;
 if(typeof validate!=='function')return false;
 const candidates=[data.settings?.hybridLink435];
 try{candidates.push(w.SchoolHybrid435?.profile?.(profile.schoolId));}catch(error){w.console?.warn?.('HOSTED496_LOCAL_PROFILE_READ_FAILED');}
 for(const candidate of candidates){if(!candidate||!sameSchool323(candidate.schoolId,profile.schoolId))continue;try{if(sameSchool323(validate(candidate).schoolId,profile.schoolId))return true;}catch(error){w.console?.warn?.('HOSTED496_INVALID_PUBLIC_PROFILE');}}
 return false;
}
let registrationTask323=null,registrationRetry323=0,registrationTimer323=0;
async function saveRegistration323(message){if(await w.saveDb(message)===false||await w.SchoolOfflineData?.committed?.()===false)throw Object.assign(Error('تعذر حفظ تأكيد مساحة المدرسة محلياً.'),{code:'LOCAL_SAVE_FAILED'});}
function sameSchool323(a,b){return String(a||'').trim().toUpperCase()===String(b||'').trim().toUpperCase();}
function guardRegistration323(data,actor,profile){if(w.db!==data||w.currentUser!==actor||!w.SchoolSyncProfileCore.equivalent(cfg(),profile))throw Object.assign(Error('تغيرت جلسة المدرسة أثناء التأكيد؛ لم يعتمد الربط القديم.'),{code:'SESSION_CHANGED'});}
function scheduleRegistrationRetry496(data,actor,profile,options,delay){return setTimeout(()=>{if(w.db===data&&w.currentUser===actor&&w.SchoolSyncProfileCore.equivalent(cfg(),profile))void register(options).catch(error=>notice(error.message));},delay);}
function firstOwnerKey568(endpoint,schoolId,username,installationId,userId){
 const p=setupOwnerProof568;
 if(!p||w.__schoolNativeHost!==true||w.__schoolDesktopHost!==true||db()!==p.data||user()!==p.actor||p.data.settings.localSetupPending!==true||String(p.data.settings.localSetupOwnerId)!==String(p.actor.id)||!C.manager(p.actor)||p.actor.active===false)return '';
 if(endpoint!==p.c.endpoint||!sameSchool323(schoolId,p.c.schoolId)||String(username||'').trim().toLowerCase()!==p.username||String(userId)!==String(p.actor.id)||installationId!==p.device||registrationDeviceId326()!==p.device)return '';
 try{guardRegistration323(p.data,p.actor,p.c);}catch{return '';}
 return p.c.token;
}
async function performRegistration323(options={}){
 activeOperation='register';admin();const recovery=options.recover===true,data=db(),actor=user();
 const password=String(w.SchoolSyncCenter?.auth().password||w.__v113SessionPassword||w.schoolV8SessionPassword||w.SchoolV12?.sessionPassword||'');
 w.SchoolGradePolicyCore?.prepareInitialUi527?.(data);
 C.assertPublication(data,actor,password,{recovery});const c={...cfg()};c.endpoint=C.endpoint(c.endpoint);c.schoolId=String(c.schoolId||'').trim().toUpperCase();
 const hostedInvite496=String(options.hostedInvite489||'').trim(),hostedCore496=w.SchoolHostedCore489,savedHosted496=data.settings.setupRegistration323;
 const sameHostedScope496=savedHosted496?.hostedIntent496===true&&savedHosted496.endpoint===c.endpoint&&sameSchool323(savedHosted496.schoolId,c.schoolId),hostedIntent496=!!hostedInvite496||options.hostedIntent496===true||sameHostedScope496;
 if(hostedIntent496){
  if(!hostedCore496?.endpoint||!hostedCore496?.school||!hostedCore496?.health||!hostedCore496?.invite||!hostedCore496?.receipt)throw Object.assign(Error('وحدة إنشاء مساحة الاستضافة غير جاهزة؛ أعد فتح التطبيق المحدث.'),{code:'HOSTED_SETUP_UNAVAILABLE496'});
  const hostedEndpoint496=options.hostedEndpoint489??(sameHostedScope496?savedHosted496.endpoint:''),hostedSchool496=options.hostedSchoolId496??(sameHostedScope496?savedHosted496.schoolId:'');
  if(hostedCore496.endpoint(hostedEndpoint496)!==c.endpoint||hostedCore496.school(hostedSchool496)!==c.schoolId)throw Object.assign(Error('تغير رابط الاستضافة أو رمز المدرسة بعد إدخال الدعوة؛ أعد مراجعة الإعدادات دون إنشاء هوية أخرى.'),{code:'HOSTED_SETUP_CONTEXT_CHANGED496'});
 }
 const actorIdentity326={id:String(actor.id),username:String(actor.username||'').trim().toLowerCase(),role:String(actor.role||''),active:actor.active!==false,isFullAdmin:actor.isFullAdmin===true};
 const guardActor326=()=>{guardRegistration323(data,actor,c);if(String(actor.id)!==actorIdentity326.id||String(actor.username||'').trim().toLowerCase()!==actorIdentity326.username||String(actor.role||'')!==actorIdentity326.role||(actor.active!==false)!==actorIdentity326.active||(actor.isFullAdmin===true)!==actorIdentity326.isFullAdmin||!C.manager(actor))throw Object.assign(Error('تغيرت هوية المدير أو صلاحياته أثناء التحقق؛ أعد الدخول وأكمل التأكيد.'),{code:'SESSION_CHANGED'});};
 const displayed=d.querySelector('#schoolSetupForm [name=endpoint]')?.value;
 if(displayed&&C.endpoint(displayed)!==c.endpoint)throw Error('تم تغيير رابط الخدمة دون حفظه. احفظ الإعدادات ثم أكمل التأكيد.');
 if(C.registered(data)&&!recovery)throw Error('مساحة المدرسة مرتبطة بالفعل. استخدم المزامنة.');
 if(recovery&&!C.registered(data))throw Error('استعادة المساحة تتطلب نسخة محلية كانت مرتبطة بالخادم مسبقاً.');
 const matches=state=>state&&state.endpoint===c.endpoint&&sameSchool323(state.schoolId,c.schoolId);
 const recordedOrigin613=w.SchoolSyncProfileCore?.pendingOrigin613?.(data);if(w.SchoolSyncProfileCore?.pendingBinding613?.(data)&&(!recordedOrigin613||recordedOrigin613!==c.endpoint))throw Object.assign(Error('هذه محاولة إنشاء محفوظة على رابط آخر. أعد الرابط الأصلي ثم اختبر الاتصال وأكمل التأكيد، دون إنشاء مدرسة أخرى.'),{code:'REGISTRATION_ORIGIN_PENDING613'});
 let receipt=matches(data.settings.setupRegistrationReceipt)?data.settings.setupRegistrationReceipt:null;
 const prior=matches(data.settings.setupRegistration323)?data.settings.setupRegistration323:null;
 if(!receipt&&!prior&&(!data.settings.syncValidatedAt||data.settings.syncValidatedEndpoint!==c.endpoint))throw Error('اختبر اتصال الرابط المحفوظ قبل إنشاء المساحة لأول مرة.');
 if(!options.automatic&&!w.confirm(recovery?'استعادة ربط المساحة دون استبدال بيانات الخادم؟':receipt||prior?'إكمال تأكيد مساحة المدرسة نفسها؟ لن تنشأ مساحة جديدة عند وجودها.':'إنشاء مساحة المدرسة '+data.settings.schoolName+' بعد التحقق من عدم وجودها؟'))return false;
 w.SchoolAutoSync?.pause();clearTimeout(registrationTimer323);
 data.settings.setupRegistration323={...prior,endpoint:c.endpoint,schoolId:c.schoolId,...(hostedIntent496?{hostedIntent496:true}:{}),spaceCreated:!!receipt,desiredAutomatic:prior?.desiredAutomatic??(data.settings.syncPolicyConfigured?data.settings.autoSync!==false:true),phase:receipt?'Verifying':'CheckingExisting',lastAttemptAt:new Date().toISOString()};
 await saveRegistration323('حفظ محاولة ربط المدرسة بنفس الهوية قبل الاتصال');guardActor326();
 const state=data.settings.setupRegistration323;let beforeReady=null,submitted526=null,hostedInvitationAvailable496=false,hostedHealth496=null;
 try{
  // A hosted invitation proves its exact public endpoint before any account
  // password is sent. Existing spaces may still resume when creation is off.
  if(hostedIntent496&&!receipt){
   if(hostedLocalAuthority496(data,actor,c))throw Object.assign(Error('هذه المدرسة مرتبطة بمساحة محلية أو بخادم الكمبيوتر نفسه. يلزم مسار نقل متحقق قبل إنشاء أصل مستقل على الاستضافة؛ بقي ربط LAN وهوية المدرسة وبياناتها كما هي.'),{code:'HOSTED_LOCAL_AUTHORITY496',creationNotStarted496:true});
   hostedHealth496=await request({action:'health',schoolId:c.schoolId},true);guardActor326();
   try{hostedCore496.health(hostedHealth496,c.endpoint,false);}catch(error){throw Object.assign(Error(String(error.message||'لم تؤكد الاستضافة جاهزية إنشاء المساحة.')),{code:'HOSTED_SETUP_NOT_READY496',creationNotStarted496:true});}
  }
  // The installed449 descriptor is native-owned. Establish its pinned local
  // origin before either ping or register_school can send manager credentials.
  const preparedInstalled568=await prepareInstalled449(c);guardActor326();
  const registrationDevice=registrationDeviceId326();
  if(!receipt){
   let missing=false;
   notice('جارٍ التحقق من وجود مساحة المدرسة على الخادم…');
   try{const found=await request({action:'ping',schoolId:c.schoolId,token:c.token,username:actor.username,password});
    guardActor326();
    if(found?.ok!==true||!sameSchool323(found.schoolId,c.schoolId))throw Object.assign(Error('لم يؤكد الخادم هوية مساحة المدرسة.'),{code:'SYNC_IDENTITY_CONFLICT'});
    receipt={endpoint:c.endpoint,schoolId:c.schoolId,revision:Number(found.revision||0),alreadyRegistered:true};
   }catch(error){if(error.code==='SCHOOL_NOT_REGISTERED'||error.details?.code==='SCHOOL_NOT_REGISTERED')missing=true;else throw error;}
   if(missing){
    // Reuse the exact saved connection's existing health result. Older servers
    // without this flag retain their registration path; no new health request
    // or school identity is introduced before an ordinary successful creation.
    const blocked496=testedCreationBlock496(data,actor,c);if(!hostedIntent496&&blocked496)throw Object.assign(Error(blocked496.message),blocked496);
    if(hostedIntent496){
     try{hostedCore496.health(hostedHealth496,c.endpoint,true);}catch(error){throw Object.assign(Error(String(error.message||'لم تؤكد الاستضافة جاهزية إنشاء المساحة.')),{code:hostedHealth496?.ok===true&&hostedHealth496.hostedRegistration489Enabled===false?'HOSTED_REGISTRATION_DISABLED':'HOSTED_SETUP_NOT_READY496',creationNotStarted496:true});}
     hostedInvitationAvailable496=true;
     if(!hostedInvite496)throw Object.assign(Error('لا تزال مساحة المدرسة غير موجودة على الاستضافة. أدخل دعوة التهيئة المؤقتة لإكمال الإنشاء بالرمز والرابط نفسيهما؛ لم يبدأ رفع البيانات.'),{code:'HOSTED_INVITATION_REQUIRED',creationNotStarted496:true});
     try{hostedCore496.invite(hostedInvite496);}catch(error){throw Object.assign(Error(String(error.message||'دعوة التهيئة غير صالحة.')),{code:'HOSTED_INVITATION_INVALID',creationNotStarted496:true});}
    }
    // Check provider capability before cloning the school or opening an upload.
    if(w.SchoolSyncProvider412?.kind(c.endpoint)==='supabase'){const health=await w.SchoolFastHealth.check(c.endpoint);guardActor326();await w.SchoolSyncProvider412.preflightRegistration(c.endpoint,health,data);guardActor326();}
    // Commit the existing model's initial migrations before recording its
    // server baseline. Otherwise opening the first dashboard creates a chart
    // migration mixed into the first student's immutable sync operation.
    if(w.SchoolSyncProvider412?w.SchoolSyncProvider412.kind(c.endpoint)!=='php':new URL(c.endpoint).pathname==='/api/sync'){
     C.prepareSchedule526(data);
     w.SchoolStudentManagement292Core?.ensure?.(data,actor);
     w.SchoolYearClosing292Core?.migrate?.(data);
     w.SchoolAccountingV56Core?.init?.(data);
     w.SchoolLedger250?.init?.(data);
    }
    state.phase='Creating';await saveRegistration323('حفظ حالة إنشاء المساحة');guardActor326();
    notice('جارٍ تجهيز نسخة المدرسة للإرسال…');
    // Reconciliation needs an immutable baseline. The upload only omits top-level
    // journals and device-only settings, so it can share the baseline's record arrays.
    const registrationView={...data};
    for(const key of ['_localSync302','_localSyncAck317','_localSyncV2','_localDeviceCommands326'])delete registrationView[key];
    submitted526=copyTransaction725(registrationView);
    const snapshot={...submitted526,settings:{...submitted526.settings}};
    for(const key of ['localWorkspace435','hybridLink435','localSetupOwnerId','localSetupPending','localRestoreAwaitingSyncSetup','setupRegistration323','setupRegistrationReceipt'])delete snapshot.settings[key];
    notice('جارٍ إرسال نسخة المدرسة وانتظار إيصال الإنشاء من الخادم…');
    const created=await request({action:hostedIntent496?'hosted_register489':'register_school',...(hostedIntent496?{hostedEndpoint489:c.endpoint,registrationInvite489:hostedInvite496}:{}),schoolName:data.settings.schoolName,schoolId:c.schoolId,token:c.token,database:snapshot,username:actor.username,password,deviceId:registrationDevice,installationId:registrationDevice});
    guardActor326();
    if(hostedIntent496)hostedCore496.receipt(created,c.endpoint,c.schoolId);
    if(created?.ok!==true||!sameSchool323(created.schoolId,c.schoolId))throw Object.assign(Error('لم يصل تأكيد إنشاء المساحة؛ سيُفحص وجودها بنفس الرمز عند المحاولة التالية.'),{code:'REGISTRATION_UNCONFIRMED'});
    receipt={endpoint:c.endpoint,schoolId:c.schoolId,revision:Number(created.revision||0),alreadyRegistered:created.alreadyRegistered===true};
   }
   data.settings.setupRegistrationReceipt={...receipt};state.spaceCreated=true;state.phase='Verifying';
   await saveRegistration323('حفظ إيصال إنشاء أو استعادة مساحة المدرسة');guardActor326();
  }
  notice('إنشاء المساحة: ناجح. جارٍ تأكيد حساب المدير من مساحة المدرسة نفسها…');
  let verified;
  if(preparedInstalled568&&!recovery&&!hostedIntent496&&w.__schoolNativeHost===true&&w.__schoolDesktopHost===true&&state.phase==='Verifying'&&matches(receipt)&&data.settings.localSetupPending===true&&String(data.settings.localSetupOwnerId)===String(actor.id)&&String(c.token||'').length>=10){
   setupOwnerProof568={data,actor,c,username:actorIdentity326.username,device:registrationDevice};
  }
  let lastPercent=-1;
  const confirmationProgress=({completed,total})=>{
   if(w.db!==data||w.currentUser!==actor||!Number.isSafeInteger(total)||total<=0||!Number.isSafeInteger(completed))return;
   const percent=Math.min(99,Math.floor(100*completed/total));
   if(percent!==lastPercent){lastPercent=percent;notice('تأكيد نسخة المدرسة من الخادم — '+percent+'٪');}
  };
  try{verified=await w.SchoolServer.login(actor.username,password,{...c,registrationConfirmation:true,confirmationProgress},registrationDevice);}finally{setupOwnerProof568=null;}
  guardActor326();
  if(registrationDeviceId326()!==registrationDevice)throw Object.assign(Error('تغير معرف الجهاز أثناء التأكيد؛ أعد الدخول لإكمال الربط بنفس مساحة المدرسة.'),{code:'DEVICE_ID_CHANGED'});
  if(!sameSchool323(verified.schoolId,c.schoolId))throw Object.assign(Error('الحساب عاد من مدرسة مختلفة؛ لم يعتمد الربط.'),{code:'SYNC_IDENTITY_CONFLICT'});
  const verifiedAccount326=(verified.database||verified.data)?.users?.find(row=>String(row?.id)===String(actor.id)&&String(row?.username||'').trim().toLowerCase()===String(actor.username||'').trim().toLowerCase());
  if(verified.ok!==true||verified.authorizationOnly===true||!Number.isSafeInteger(verified.revision)||verified.revision<0||!verifiedAccount326||verifiedAccount326.active===false||!C.manager(verifiedAccount326))throw Object.assign(Error('لم يصل تأكيد مطابق لهوية المدير ونسخة المدرسة؛ لم يُحفظ ربط الجهاز.'),{code:'REGISTRATION_ACCOUNT_UNCONFIRMED'});
  if(submitted526&&!receipt.alreadyRegistered){C.reconcileInitial526(submitted526,data,verified.database||verified.data,actor);guardActor326();}
  if(recovery&&receipt.alreadyRegistered){const localRevision=Number(data._sync?.revision||data.v12?.tenant?.revision||0),serverRevision=Number(verified.revision||0);if(!localRevision||localRevision!==serverRevision)throw Object.assign(Error('توجد نسخة أحدث أو مختلفة على الخادم؛ لم تُستبدل بياناته. راجع النسخة قبل المزامنة.'),{code:'REGISTRATION_REVISION_CONFLICT'});}
  const policy=await request({action:'security_settings',schoolId:c.schoolId,username:actor.username,password,loginOtpEnabled:false});
  guardActor326();
  if(policy?.ok!==true||policy.loginOtpEnabled!==false||typeof policy.deviceBindingEnabled!=='boolean')throw Object.assign(Error('أنشئت المساحة، لكن لم يؤكد الخادم سياسة ربط الأجهزة. أكمل التأكيد.'),{code:'REGISTRATION_POLICY_UNCONFIRMED'});
  if(typeof w.SchoolOfflineData?.downloaded!=='function')throw Object.assign(Error('وحدة حفظ اعتماد الحساب غير متاحة؛ أعد فتح التطبيق لإكمال التأكيد.'),{code:'LOCAL_BINDING_UNAVAILABLE'});
  await w.SchoolWorkspaceEntry.completeOfficial(actor.username);guardActor326();
  // A verified server receipt must not make the device appear ready if its
  // local commit is rejected. Keep only the fields changed by confirmation.
  const readyKeys=['loginOtpEnabled','deviceBindingEnabled','localSetupPending','localRestoreAwaitingSyncSetup','syncRoutePending','localRestorePreviousAutoSync','syncEnabled','autoSync','offlineAccount','managerCredential375'];
  beforeReady={tenant:{...data.v12.tenant},syncV6:data.settings.syncV6&&{...data.settings.syncV6},settings:readyKeys.map(key=>[key,Object.hasOwn(data.settings,key),data.settings[key]])};
  // downloaded performs its own durable native save. Keep this phase pending
  // until its ACK; a lost callback does not establish a rollback or readiness.
  guardActor326();if(verified.managerConnection375&&!w.SchoolReliableSync?.rememberManager375?.(verified,c,actor))throw Object.assign(Error('لم يُحفظ اعتماد هذا الجهاز المطابق للمدرسة.'),{code:'MANAGER_GRANT_SAVE_FAILED'});await w.SchoolOfflineData.downloaded(c,actor);guardActor326();
  Object.assign(data.v12.tenant,{registered:true,revision:Number(verified.revision||receipt.revision||0),lastSyncAt:new Date().toISOString()});
  Object.assign(data.settings,{loginOtpEnabled:false,deviceBindingEnabled:policy.deviceBindingEnabled,localSetupPending:false});
  delete data.settings.localRestoreAwaitingSyncSetup;delete data.settings.syncRoutePending;
  w.SchoolAutoSync?.rememberLogin?.(verified.database||verified.data,Number(verified.revision||receipt.revision||0),c);
  const auto=data.settings.localRestorePreviousAutoSync!==undefined?data.settings.localRestorePreviousAutoSync===true:state.desiredAutomatic!==false;
  delete data.settings.localRestorePreviousAutoSync;
  data.settings.syncEnabled=auto;data.settings.autoSync=auto;
  if(data.settings.syncV6)Object.assign(data.settings.syncV6,{enabled:auto,autoAfterSave:auto,autoOnLogin:auto});
  Object.assign(state,{spaceCreated:true,verified:true,phase:'Ready',verifiedAt:new Date().toISOString(),lastErrorCode:'',lastError:''});
  await saveRegistration323('اعتماد مساحة المدرسة وهوية حسابها على الجهاز');guardActor326();
  localSession=false;publishedSignature=C.accountSignature(data.users);registrationRetry323=0;
  if(auto)w.SchoolAutoSync?.resumePolling();show();notice('إنشاء المساحة: ناجح. التحقق من المدرسة: ناجح. المزامنة جاهزة'+(auto?' وتلقائية.':'؛ التلقائية متوقفة حسب اختيار المدير.'));return true;
 }catch(error){
  guardActor326();
  if(beforeReady){data.v12.tenant=beforeReady.tenant;for(const [key,present,value]of beforeReady.settings){if(present)data.settings[key]=value;else delete data.settings[key];}if(beforeReady.syncV6)data.settings.syncV6=beforeReady.syncV6;state.verified=false;delete state.verifiedAt;}
  // Keep a real receipt and the same identity. An uncertain response is not a
  // failed creation and never authorizes generating another school or token.
  const errorCode496=String(error.code||error.details?.code||'CONNECTION_UNCONFIRMED'),registrationDisabled496=['REGISTRATION_DISABLED','HOSTED_REGISTRATION_DISABLED'].includes(errorCode496),hostedDenied496=hostedInvite496&&['HOSTED_INVITATION_INVALID','HOSTED_INVITATION_EXPIRED','HOSTED_INVITATION_USED','HOSTED_ENDPOINT_MISMATCH'].includes(errorCode496),creationBlocked496=!state.spaceCreated&&(registrationDisabled496||hostedDenied496||error.creationNotStarted496===true);
  if(hostedInvite496){const safeMessage496=String(error.message||'تعذر تأكيد الاستضافة.').replaceAll(hostedInvite496,'[دعوة محمية]');error=Object.assign(Error(safeMessage496),{code:errorCode496,status:error.status,retryable:error.retryable,details:{code:errorCode496,message:safeMessage496}});}
  Object.assign(state,{phase:state.spaceCreated?'VerificationPending':creationBlocked496?'CreationBlocked':'CreationUnconfirmed',lastErrorCode:errorCode496,lastError:String(error.message||'تعذر التحقق').slice(0,500)});
  if(creationBlocked496)state.hostedInvitationAvailable496=hostedInvitationAvailable496||error.hostedInvitationAvailable496===true||testedCreationBlock496(data,actor,c)?.hostedInvitationAvailable496===true;
  if(!C.registered(data)){data.settings.syncEnabled=false;data.settings.autoSync=false;if(data.settings.syncV6)data.settings.syncV6.enabled=false;}
  await saveRegistration323('حفظ حالة تأكيد المساحة دون حذف إيصالها');
  const retryable=!creationBlocked496&&(['AUTH_TIMEOUT','SYNC_ACK_TIMEOUT','HEALTH_TIMEOUT','NETWORK_TIMEOUT','NETWORK_ERROR','DEVICE_ID_NOT_READY'].includes(error.code)||w.SchoolReliableSync?.transient?.(error));
  let scheduledRetry=false;
  if(retryable&&registrationRetry323<3){const delay=[2000,5000,15000][registrationRetry323++],retryOptions496=hostedIntent496?{automatic:true,recover:options.recover===true,hostedIntent496:true,hostedEndpoint489:c.endpoint,hostedSchoolId496:c.schoolId}:{...options,automatic:true};scheduledRetry=true;registrationTimer323=scheduleRegistrationRetry496(data,actor,c,retryOptions496,delay);}
  const providerBlocked=['SYNC_PROVIDER_NOT_READY','SYNC_MIGRATION_REQUIRED','SYNC_PROVIDER_SIZE_LIMIT','SYNC_PROVIDER_LIMIT_UNKNOWN'].includes(error.code);
  const message=creationBlocked496?(registrationDisabled496?C.registrationBlockedMessage496(state.hostedInvitationAvailable496):'لم يُعتمد إنشاء المساحة بهذه المحاولة؛ بقيت بيانات المدرسة ورمزها محفوظين.'):providerBlocked?'لم يبدأ رفع بيانات المدرسة أو إنشاء مساحة ناقصة.':state.spaceCreated?'تم إنشاء مساحة المدرسة، وتعذر استكمال تأكيدها على هذا الجهاز. '+(scheduledRetry?'راجع سبب التعثر؛ ستتم إعادة المحاولة المؤقتة.':'راجع السبب ثم أكمل التأكيد؛ لن تُنشأ مساحة جديدة.'):'لم يصل تأكيد الإنشاء؛ حالة المساحة غير مؤكدة. ستفحص المحاولة التالية المساحة نفسها قبل أي إنشاء.';
  const detail496=creationBlocked496&&state.lastError===message?'':(' '+state.lastError);notice(message+detail496);error.message=message+detail496;throw error;
 }
}
function register(options={}){if(registrationTask323)return registrationTask323;registrationTask323=performRegistration323(options).finally(()=>{registrationTask323=null;});return registrationTask323;}
async function uploadUsers(){activeOperation='upload';admin();if(!(C.registered?C.registered(db()):db().v12?.tenant?.registered===true))throw Error('أنشئ مساحة المدرسة على الخادم بنجاح أولاً.');w.SchoolAutoSync?.resume();const ok=await w.SchoolAutoSync?.run(true);if(!ok)throw Error('لم يؤكد الخادم المزامنة بعد. راجع حالة الاتصال أو التعارض ثم أعد رفع المستخدمين.');const baseline=w.SchoolAutoSync?.baseline()?.database;if(!baseline||C.accountSignature(baseline.users)!==C.accountSignature(db().users))throw Error('لا يوجد تأكيد مطابق لآخر قائمة المستخدمين. انتظر اكتمال المزامنة ثم أعد المحاولة.');publishedSignature=C.accountSignature(db().users);notice('أكد الخادم رفع المستخدمين والتعديلات الحالية. يمكنك الآن إرسال اسم المستخدم وكلمة المرور. أول هاتف يدخل بنجاح يرتبط بالحساب، وتفك الإدارة ارتباطه عند تغييره.');return true;}
function requirePublishedAccount(account){if(w.SchoolEntryIsolation?.demo)throw Error('هذه بيانات تجريبية. لا ترسلها لمستخدم مدرسة حقيقي.');if(!(C.registered?C.registered(db()):db().v12?.tenant?.registered===true))throw Error('الحساب محلي فقط. أنشئ مساحة المدرسة على الخادم ثم ارفع المستخدمين أولاً.');if(!account||account.active===false||account.deletedAt)throw Error('الحساب غير موجود أو موقوف.');const base=w.SchoolAutoSync?.baseline?.()?.database;if(!C.accountPublished547?.(db(),base,account))throw Error('بيانات هذا المستخدم لم يصل إقرار مطابق لها من خادم المدرسة بعد. نفّذ مزامنة الحساب أو افحص عملية حسابه المعلقة في مركز المزامنة؛ لا يلزم رفع بقية المستخدمين ولا حذف العمليات.');}
function entry(){d.querySelector('#snMenu > [data-ssu=show]')?.remove();const toolbar=d.querySelector('.sw-directory-toolbar .sw-toolbar');if(toolbar&&d.getElementById('swAccountRows')&&!toolbar.querySelector('[data-ssu="show"]')){const b=d.createElement('button');b.type='button';b.dataset.ssu='show';b.textContent='فتح المزامنة';toolbar.appendChild(b);}const panel=d.getElementById('spLoginPanel');if(panel&&!w.SchoolEntryIsolation?.demo&&!d.getElementById('schoolSetupHint')){const hint=d.createElement('p');hint.id='schoolSetupHint';hint.className='ssu-login-hint';hint.textContent='لتهيئة جهاز جديد غير مرتبط لأول مرة: admin / 1234. الحساب محلي، ويجب تغيير كلمته قبل إنشاء مساحة المدرسة.';(d.getElementById('spLoginHelp687')||panel).appendChild(hint);}const hint=d.getElementById('schoolSetupHint');if(hint)hint.hidden=w.SchoolEntryIsolation?.locked()||C.linked(db());}
d.addEventListener('submit',async e=>{if(e.target.id!=='schoolSetupForm')return;e.preventDefault();if(busy)return;busy=true;activeOperation='setup';try{await saveLocal(e.target);}catch(error){notice(error.message);}finally{busy=false;}});
d.addEventListener('click',async e=>{const b=e.target.closest('[data-ssu]');if(!b)return;e.preventDefault();if(busy)return;busy=true;b.disabled=true;activeOperation=['binding-policy','login-policy508'].includes(b.dataset.ssu)?'bindings':b.dataset.ssu;try{const a=b.dataset.ssu;if(a==='show')show();if(a==='test')await testConnection();if(a==='register')await register();if(a==='upload')await uploadUsers();if(a==='users')w.SchoolWorkspace.accounts();if(a==='sync')await w.SchoolSyncActions.sync();if(a==='download')await w.SchoolSyncActions.download();if(a==='binding-policy')await w.SchoolSyncActions.bindingPolicy();if(a==='login-policy508')await w.SchoolSyncActions.loginPolicy508();if(a==='bindings')await w.SchoolSyncActions.bindings();}catch(error){notice(error.message);}finally{busy=false;b.disabled=false;}});
let queued=false;function schedule(){if(queued)return;queued=true;setTimeout(()=>{queued=false;entry();},250);}
function install(){entry();new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true});}
w.SchoolSchoolSetup={firstOwnerKey568,setStatus,allowedLocal,beginLocal,localSession:()=>{const data=db(),current=user(),stored=(data.users||[]).find(a=>String(a.id)===String(current.id)&&String(a.username||'').trim().toLowerCase()===String(current.username||'').trim().toLowerCase());return localSession&&C.localAccountAllowed(data,stored,w.SchoolEntryIsolation?.locked());},show,testConnection,register,uploadUsers,requirePublishedAccount};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
