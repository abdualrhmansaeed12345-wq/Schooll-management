(function(root){
'use strict';
const VERSION=299,CHECK_INTERVAL=60000;
const DEFAULT_ENDPOINT=''; // Optional publisher configuration; customer code activation requires no service URL.
const REQUEST_PREFIX='SREQ1',DEFAULT_WHATSAPP='967774270513';
let pending=null,lastAutomaticCheck=0,lastError='',visiblePage=null;
const D=()=>{try{return root.db||db||null}catch(_){return root.db||null}};
const U=()=>{try{return root.currentUser||currentUser||null}catch(_){return root.currentUser||null}};
const text=v=>String(v==null?'':v).trim();
const num=v=>{const n=Number(v);return Number.isFinite(n)&&n>=0?Math.floor(n):0};
const esc=v=>text(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=v=>{if(!text(v))return'—';const d=new Date(v);return Number.isFinite(d.getTime())?d.toLocaleString('ar-SA'):'—'};
function schoolId(){
 const d=D()||{},s=d.settings||{},v=s.syncV6||{},t=d.v12&&d.v12.tenant||{};
 return text(t.schoolId||v.schoolId||s.schoolCode).toUpperCase();
}
function schoolInfo(){
 const d=D()||{},s=d.settings||{},p=s.schoolProfile||{};
 return{name:text(p.name||s.schoolName||'مدرسة غير مهيأة'),phone:text(p.phone||s.schoolPhone||'')};
}
function record(create){
 const d=D();if(!d)return null;
 if(!d.v12||typeof d.v12!=='object'){if(!create)return null;d.v12={}}
 if(!d.v12.onlineActivation299||typeof d.v12.onlineActivation299!=='object'){
  if(!create)return null;d.v12.onlineActivation299={version:VERSION,schoolId:schoolId(),status:'none',revision:0};
 }
 return d.v12.onlineActivation299;
}
function effective(row){
 row=row&&typeof row==='object'?row:null;if(!row||Number(row.version)<VERSION)return null;
 if(text(row.schoolId).toUpperCase()!==schoolId())return null;
 if(row.serviceEndpoint308&&row.serviceEndpoint308!==activationConfig().endpoint)return null;
 const expiry=Date.parse(text(row.expiresAt));
 if(row.status==='active'&&Number.isFinite(expiry)&&expiry<=Date.now())return'expired';
 if(row.status==='active'){
  const lease=Date.parse(text(row.leaseValidUntil));
  if(!Number.isFinite(lease)||lease<=Date.now())return'offline_expired';
 }
 return text(row.status)||'none';
}
function saveState(next,endpoint,expectedSchool){
 const d=D();if(!d||!next||typeof next!=='object')return false;
 if(schoolId()!==expectedSchool||activationConfig().endpoint!==endpoint)return false;
 if(text(next.schoolId).toUpperCase()!==expectedSchool)throw Error('رد التفعيل لا يخص المدرسة الحالية؛ لم يُطبق.');
 d.v12=d.v12&&typeof d.v12==='object'?d.v12:{};
 const previous=d.v12.onlineActivation299;
 if(previous&&(!previous.serviceEndpoint308||previous.serviceEndpoint308===endpoint)&&num(previous.revision)>num(next.revision))return false;
 d.v12.onlineActivation299={...(previous||{}),...next,version:VERSION,schoolId:schoolId(),serviceEndpoint308:endpoint,savedAt:new Date().toISOString()};
 try{
  if(typeof root.schoolV9SaveSharedState==='function')return root.schoolV9SaveSharedState('تحديث حالة التفعيل عبر الإنترنت');
  if(root.__schoolNativeHost===true){if(typeof root.v139NativeSaveDatabase403!=='function')throw Error('خدمة الحفظ المحلي غير متاحة.');return root.v139NativeSaveDatabase403(d);}
  const raw=JSON.stringify(d);localStorage.setItem(typeof root.DB_KEY==='string'?root.DB_KEY:'school.management.full.v1',raw);
  root.SchoolNative?.saveDatabaseJson?.(raw);return true;
 }catch(error){console.error('online activation save',error);return false}
}
function manager(){
 try{return typeof root.schoolV9ActivationManager==='function'?!!root.schoolV9ActivationManager(U()):false}catch(_){return false}
}
function baseStatus(){
 const base=root.__schoolActivationBaseStatus299;
 try{return typeof base==='function'?base():null}catch(_){return null}
}
function installStatusOverride(){
 const current=root.schoolV9LicenseStatus;
 if(typeof current!=='function'||current.__online299)return false;
 root.__schoolActivationBaseStatus299=current;
 const wrapped=function(){
  const base=current.apply(this,arguments)||{},row=record(false),state=effective(row);
  if(base.licensePending||base.protectedClockBlocked)return{...base,activated:false,remaining:0,canCreate:false,onlineStatus:state||'none',onlineActivation:row};
  if(base.activated&&base.scope==='school-local417')return{...base,onlineStatus:state||'none',onlineActivation:row};
  if(base.activated&&base.payload?.keyId==='SCH-OWNER-RSA-2026-10-413'&&base.payload?.scope==='school')return{...base,onlineStatus:'signed',onlineActivation:row};
  if(!state||state==='none'||(state==='pending'&&base.activated))return{...base,onlineStatus:state||'none',onlineActivation:row};
  const trialUsed=num(base.trialUsed),trialLimit=Math.max(1,num(base.trialLimit)||200),licenseUsed=num(base.licenseUsed),max=num(row.maxOperations);
  if(state==='active'){
   const remaining=max>0?Math.max(0,max-licenseUsed):-1;
   return{...base,activated:true,expired:false,maxOperations:max,remaining,canCreate:max<=0||remaining>0,trialUsed,trialLimit,licenseUsed,usedOperations:licenseUsed,totalOperations:trialUsed+licenseUsed,payload:{...(base.payload||{}),plan:text(row.plan)||'كامل',maxOperations:max,expiresAt:text(row.expiresAt),schoolId:schoolId(),online:true},scope:'online-school',onlineStatus:'active',onlineActivation:row};
  }
  const blocked=base.licenseBlocked===true||['expired','offline_expired','revoked'].includes(state),remaining=blocked?0:Math.max(0,trialLimit-trialUsed);
  return{...base,activated:false,expired:state==='expired'||state==='offline_expired',licenseBlocked:blocked,maxOperations:0,remaining,canCreate:!blocked&&trialUsed<trialLimit,trialUsed,trialLimit,licenseUsed,usedOperations:trialUsed,totalOperations:trialUsed+licenseUsed,payload:{plan:'تجريبي',online:true},scope:'online-school',onlineStatus:state,onlineActivation:row};
 };
 wrapped.__online299=true;root.schoolV9LicenseStatus=wrapped;
 try{schoolV9LicenseStatus=wrapped}catch(_){}
 return true;
}
function requestBody(){
 const status=root.schoolV9LicenseStatus?.()||{},info=schoolInfo();
 return{schoolName:info.name,schoolPhone:info.phone,trialUsed:num(status.trialUsed),trialLimit:num(status.trialLimit)||200,clientVersion:text(root.APP_VERSION||root.SCHOOL_V9_VERSION||'13.10'),clientPlatform:root.__schoolDesktopHost?'windows':'android',deviceId:text(root.v1392DeviceCode?.()||root.schoolV9DeviceCode?.()||'')};
}
function requestNonce(){
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',bytes=new Uint8Array(32);
 try{root.crypto.getRandomValues(bytes)}catch(_){throw Error('خدمة إنشاء الطلب الآمن غير متاحة. حدّث Android System WebView ثم حاول.');}
 return Array.from(bytes,x=>chars[x%chars.length]).join('');
}
function utf8ToB64url(value){
 let base64='';
 if(typeof Buffer!=='undefined')base64=Buffer.from(String(value),'utf8').toString('base64');
 else base64=btoa(unescape(encodeURIComponent(String(value))));
 return base64.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function b64urlToUtf8(value){
 let base64=String(value).replace(/-/g,'+').replace(/_/g,'/');while(base64.length%4)base64+='=';
 if(typeof Buffer!=='undefined')return Buffer.from(base64,'base64').toString('utf8');
 return decodeURIComponent(escape(atob(base64)));
}
function fnv1a(value){
 let hash=0x811c9dc5;for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,0x01000193)>>>0}
 return hash.toString(16).padStart(8,'0');
}
function buildRequestCode(payload){
 const aliases=Array.from(new Set((Array.isArray(payload.schoolAliases)?payload.schoolAliases:[]).map(x=>text(x).toUpperCase()).filter(x=>/^SCH-[A-Z2-9]{6,24}$/.test(x))));
 // The owner's service is configured by the distributor, never carried in a customer request.
 const body={v:1,s:text(payload.schoolId).toUpperCase(),a:aliases,n:text(payload.schoolName),p:text(payload.schoolPhone),d:text(payload.deviceId),u:num(payload.trialUsed),l:Math.max(1,num(payload.trialLimit)||200),c:text(payload.clientVersion),o:text(payload.clientPlatform),g:num(payload.generatedAt)||Math.floor(Date.now()/1000),r:text(payload.nonce)||requestNonce()};
 if(!/^SCH-[A-Z2-9]{6,24}$/.test(body.s))throw Error('رمز المدرسة غير صالح. أكمل إعداد المدرسة أولاً.');
 const encoded=utf8ToB64url(JSON.stringify(body)),head=REQUEST_PREFIX+'.'+encoded;
 return head+'.'+fnv1a(head);
}
function parseRequestCode(value){
 const match=text(value).match(/SREQ1\.([A-Za-z0-9_-]+)\.([a-fA-F0-9]{8})/);if(!match)throw Error('رمز طلب التفعيل غير مكتمل.');
 const head=REQUEST_PREFIX+'.'+match[1];if(fnv1a(head)!==match[2].toLowerCase())throw Error('رمز طلب التفعيل تالف أو نُسخ بشكل غير كامل.');
 let body;try{body=JSON.parse(b64urlToUtf8(match[1]))}catch(_){throw Error('تعذر قراءة رمز طلب التفعيل.');}
 if(Number(body.v)!==1||!/^SCH-[A-Z2-9]{6,24}$/.test(text(body.s)))throw Error('رمز طلب التفعيل غير صالح.');return body;
}
function persistRequestCode(row){
 try{
  const d=D();if(typeof root.schoolV9SaveSharedState==='function')return root.schoolV9SaveSharedState('إنشاء رمز طلب التفعيل');
  if(root.__schoolNativeHost===true){if(typeof root.v139NativeSaveDatabase403!=='function')throw Error('خدمة الحفظ المحلي غير متاحة.');return root.v139NativeSaveDatabase403(d);}
  const raw=JSON.stringify(d);localStorage.setItem(typeof root.DB_KEY==='string'?root.DB_KEY:'school.management.full.v1',raw);root.SchoolNative?.saveDatabaseJson?.(raw);return true;
 }catch(error){console.error('activation request code save',error);return false}
}
function ensureRequestCode(){
 const id=schoolId();if(!id)throw Error('أكمل إعداد المدرسة وحفظ رمز المدرسة أولاً.');
 const row=record(true),key='school.activation.request306.'+id;let cached='';try{cached=root.localStorage?.getItem(key)||''}catch(_){}for(const candidate of [row.requestCode,cached]){try{const parsed=parseRequestCode(candidate);if(parsed.s===id&&!text(parsed.e)&&/^[A-Z2-9]{24,64}$/.test(text(parsed.r))){const restored=row.requestCode!==candidate;row.requestCode=candidate;try{root.localStorage?.setItem(key,candidate)}catch(_){}if(restored)persistRequestCode(row);return candidate}}catch(_){}}
 const d=D()||{},s=d.settings||{},v=s.syncV6||{},t=d.v12&&d.v12.tenant||{},aliases=[t.schoolId,v.schoolId,s.schoolCode];
 const body=requestBody(),code=buildRequestCode({...body,schoolId:id,schoolAliases:aliases,nonce:requestNonce(),generatedAt:Math.floor(Date.now()/1000)});
 row.requestCode=code;row.requestCodeCreatedAt=new Date().toISOString();row.requestNonce=parseRequestCode(code).r;row.schoolId=id;try{root.localStorage?.setItem(key,code)}catch(_){}persistRequestCode(row);return code;
}
function activationConfig(){
 const d=D()||{},s=d.settings||{},v=s.syncV6||{},t=d.v12&&d.v12.tenant||{};
 return{endpoint:text(s.activationServiceUrl308||root.SCHOOL_ACTIVATION_ENDPOINT306||DEFAULT_ENDPOINT),schoolId:schoolId()};
}
function normalizeEndpoint(value){
 value=text(value);if(!value)throw Error('استخدم كود التفعيل الموقّع؛ لم يجهز الناشر خدمة تفعيل مشتركة لهذا الإصدار.');
 if(!value.includes('://'))value='https://'+value;
 let uri;try{uri=new URL(value)}catch(_){throw Error('عنوان خدمة التفعيل غير صالح.');}
 if(uri.protocol!=='https:'||uri.username||uri.password||uri.hash||uri.search)throw Error('استخدم عنوان HTTPS لخدمة التفعيل دون كلمة مرور أو معاملات أو جزء إضافي.');
 if(!/\.[a-z0-9]+$/i.test(uri.pathname)&&!/^\/(?:functions\/v1\/[^/]+|api\/sync)\/?$/.test(uri.pathname))uri.pathname=uri.pathname.replace(/\/$/,'')+'/School_Sync_API_v13_9_3.php';
 return uri.href;
}
async function saveEndpoint(){
 if(!manager())throw Error('إعداد خدمة التفعيل متاح للمدير فقط.');
 if(pending){toast('انتظر انتهاء التحقق الحالي ثم احفظ العنوان.');return false;}
 try{
  const endpoint=normalizeEndpoint(document.getElementById('activationService308')?.value),d=D(),old=activationConfig().endpoint;
  if(old&&old!==endpoint&&!root.confirm('تغيير خدمة التفعيل يستلزم التحقق من قرار المالك في الخدمة الجديدة. لن تتغير بيانات المدرسة. متابعة؟'))return false;
  d.settings=d.settings||{};const oldSetting=d.settings.activationServiceUrl308,oldRow=d.v12?.onlineActivation299?{...d.v12.onlineActivation299}:null;d.settings.activationServiceUrl308=endpoint;
  const row=record(false);if(row&&old!==endpoint){row.status='none';row.revision=0;row.serviceEndpoint308=endpoint;}
  try{
   const saved=await Promise.resolve(persistRequestCode(row));if(saved===false)throw Error('تعذر حفظ عنوان الخدمة على الجهاز؛ لم يُعتمد التغيير.');
  }catch(error){if(oldSetting===undefined)delete d.settings.activationServiceUrl308;else d.settings.activationServiceUrl308=oldSetting;if(oldRow)d.v12.onlineActivation299=oldRow;throw error;}
  lastAutomaticCheck=0;lastError='';show(false);toast('تم حفظ خدمة التفعيل. اضبط تطبيق المالك على العنوان نفسه.');return true;
 }catch(error){toast(text(error.message||error));return false;}
}
async function directTransport(action,cfg){
 if(typeof root.v1392WebPost!=='function')throw Error('اتصال الخادم غير جاهز. أعد فتح التطبيق ثم حاول.');
 const body={action,requestCode:ensureRequestCode(),responseMode:'compact'},endpoint=normalizeEndpoint(cfg.endpoint);
 return root.v1392WebPost(endpoint,body);
}
async function transport(action){
 if(!schoolId())throw Error('أكمل ربط المدرسة بالخادم وحفظ رمز المدرسة أولاً.');
 const cfg=activationConfig();let out;
 out=await directTransport(action==='activation_request_299'?'activation_request_306':'activation_status_306',cfg);
 if(!out)throw Error('تعذر الاتصال بخدمة المالك المركزية.');
 if(!out||out.ok===false||!out.activation)throw Error(out&&out.message||'لم يرجع الخادم حالة تفعيل صحيحة.');
 if(['none','pending','active','revoked','expired'].includes(text(out.activation.status)))await saveState(out.activation,cfg.endpoint,cfg.schoolId);
 lastError='';return out;
}
async function submit(){
 if(pending)return pending;ensureRequestCode();
 const button=document.getElementById('activation299Request');if(button)button.disabled=true;
 pending=transport('activation_request_299').then(out=>{toast(out.message||'تم إرسال طلب التفعيل.');show(false);return out}).catch(error=>{lastError=text(error.message||error);toast(lastError);show(false);throw error}).finally(()=>{pending=null;if(button)button.disabled=false});
 return pending;
}
async function check(options){
 options=options||{};if(pending)return pending;if(!manager()||!schoolId())return null;
 if(root.navigator?.onLine===false||(!options.force&&document.visibilityState==='hidden')||!activationConfig().endpoint)return null;
 const interval=lastError?CHECK_INTERVAL:(effective(record(false))==='active'?CHECK_INTERVAL:15000);
 const now=Date.now();if(!options.force&&now-lastAutomaticCheck<interval)return null;lastAutomaticCheck=now;
 const button=document.getElementById('activation299Check');if(button)button.disabled=true;
 pending=transport('activation_status_299').then(out=>{if(options.notify)toast(out.message||'تم تحديث حالة التفعيل.');if(options.render)show(false);return out}).catch(error=>{lastError=text(error.message||error);if(options.notify)toast('تعذر التحقق عبر الإنترنت: '+lastError);if(options.render)show(false);return null}).finally(()=>{pending=null;if(button)button.disabled=false});
 return pending;
}
function shareText(){
 const code=ensureRequestCode(),info=schoolInfo(),cfg=activationConfig();
 return['طلب تفعيل نظام إدارة المدارس','اسم المدرسة: '+info.name,'رمز المدرسة: '+schoolId(),'رمز الطلب (الصقه في تطبيق المالك):',code,cfg.endpoint?'يمكن اعتماد الطلب بالخدمة المجهزة أو إصدار كود تفعيل موقّع للمدرسة.':'أصدر كود التفعيل الموقّع للمدرسة وأرسله للعميل ليدخله دون عنوان خدمة.'].join('\n');
}
function shareWhatsApp(){
 const d=D()||{},phone=text(d.settings&&d.settings.activationOwnerWhatsApp||DEFAULT_WHATSAPP).replace(/\D/g,'').replace(/^00/,'');
 const message=shareText();if(activationConfig().endpoint)submit().catch(error=>{lastError=text(error.message||error);});location.href='https://wa.me/'+phone+'?text='+encodeURIComponent(message);
}
async function copyCode(){
 const code=ensureRequestCode();
 try{if(root.navigator&&root.navigator.clipboard)await root.navigator.clipboard.writeText(code);else if(typeof root.schoolV9CopyText==='function')root.schoolV9CopyText(code);toast('تم نسخ رمز طلب التفعيل.')}catch(_){root.schoolV9CopyText?.(code)}
}
function toast(message){
 try{if(typeof root.schoolV9Toast==='function')return root.schoolV9Toast(message);if(typeof root.toast==='function')return root.toast(message)}catch(_){}
 console.log(message);
}
function statusPresentation(st,row){
 if(st.licensePending)return{icon:'⏳',title:'جارٍ التحقق من التفعيل المحفوظ',tone:'pending',detail:'انتظر اكتمال التحقق المحلي قبل إضافة سجلات جديدة؛ تبقى بيانات المدرسة محفوظة.'};
 if(st.protectedClockBlocked)return{icon:'⌛',title:'يلزم تصحيح وقت الجهاز',tone:'revoked',detail:'اضبط التاريخ والوقت الصحيحين؛ استخدم تصحيح وقت التفعيل بموافقة الإدارة عند استمرار المشكلة.'};
 if(!st.activated&&st.licenseBlocked)return{icon:'⌛',title:st.expired?'انتهت مدة التفعيل':'يلزم التحقق من الاشتراك أو تجديده',tone:'revoked',detail:'لا تعود المدرسة إلى حصة تجربة جديدة بعد انتهاء الاشتراك. تبقى البيانات والعرض والنسخ محفوظة؛ راجع إدارة النظام للتجديد.'};
 if(st.activated&&!st.canCreate&&st.maxOperations>0)return{icon:'⌛',title:'انتهت حصة الترخيص',tone:'revoked',detail:'اكتمل عدد العمليات المسموح بها في الترخيص.'};
 if(!st.activated&&!st.canCreate&&st.trialLimit>0&&st.trialUsed>=st.trialLimit)return{icon:'⌛',title:'انتهت النسخة التجريبية',tone:'revoked',detail:'اكتملت عمليات التجربة. أدخل التفعيل لمتابعة إضافة السجلات.'};
 if(st.activated&&st.payload?.keyId==='SCH-OWNER-RSA-2026-10-413')return{icon:'✓',title:'المدرسة مفعّلة بكود المالك',tone:'active',detail:'توقيع الكود متحقق لهذا الرمز المدرسي؛ يعمل دون رابط خدمة وعلى أجهزة المدرسة نفسها.'};
 const state=st.onlineStatus||effective(row)||'none';
 if(state==='active')return{icon:'✅',title:'النظام مفعّل عبر الإنترنت',tone:'active',detail:'التفعيل مرتبط بالمدرسة ومسجل لدى مالك النظام.'};
 if(state==='pending')return{icon:'⏳',title:'الطلب بانتظار موافقة مالك النظام',tone:'pending',detail:'أرسل رمز الطلب إلى مالك النظام، ثم اضغط تحديث الحالة بعد موافقته.'};
 if(state==='revoked')return{icon:'⛔',title:'تم فصل التفعيل من مالك النظام',tone:'revoked',detail:'أرسل رمز الطلب إلى مالك النظام لإعادة التفعيل.'};
 if(state==='expired')return{icon:'⌛',title:'انتهت مدة التفعيل',tone:'revoked',detail:'أرسل رمز الطلب إلى مالك النظام ليحدد مدة جديدة.'};
 if(state==='offline_expired')return{icon:'🌐',title:'يلزم الاتصال للتحقق من التفعيل',tone:'revoked',detail:'اتصل بالإنترنت واضغط تحديث الحالة. لن يضيع أي من بيانات المدرسة.'};
 return{icon:'🔐',title:'نسخة تجريبية',tone:'trial',detail:'أرسل رمز الطلب إلى مالك النظام عبر واتساب؛ سيحدد المدة ويتفعل النظام هنا تلقائياً.'};
}
function refreshVisibleStatus(){
 const page=visiblePage;
 if(!page?.node||page.data!==D()||page.actor!==U()||page.school!==schoolId()||page.epoch!==root.__workspaceEpoch||!manager()||document.querySelector('.oa299-page')!==page.node)return false;
 const st=root.schoolV9LicenseStatus?.()||{},presentation=statusPresentation(st,record(false)||{}),hero=page.node.querySelector('.oa299-hero'),values=page.node.querySelectorAll('.sv9-license-kpi b');
 // Update only the status display. Keep typed codes, the protected repair
 // challenge, focused controls and any in-progress button state intact.
 if(hero){hero.className='oa299-hero '+presentation.tone;const icon=hero.querySelector('span'),title=hero.querySelector('h2'),detail=hero.querySelector('p');if(icon)icon.textContent=presentation.icon;if(title)title.textContent=presentation.title;if(detail)detail.textContent=presentation.detail;}
 if(values[0])values[0].textContent=String(num(st.trialUsed));
 if(values[2])values[2].textContent=st.activated?'مفعّل':String(Math.max(0,num(st.remaining)));
 if(values[3])values[3].textContent=st.payload?.expiresAt?date(st.payload.expiresAt):st.activated?'دائم':'—';
 const lock=page.node.querySelector('.oa299-lock');if(lock)lock.hidden=st.canCreate===true;
 return true;
}
function show(forceLock){
 if(!manager()){toast('تفعيل المدرسة من صلاحيات المدير.');return root.go?.('dashboard');}
 installStatusOverride();let requestCode='';try{requestCode=ensureRequestCode();}catch(error){lastError=text(error.message||error);}
 const st=root.schoolV9LicenseStatus?.()||{trialUsed:0,trialLimit:200,remaining:200},row=record(false)||{},presentation=statusPresentation(st,row),configured=!!activationConfig().endpoint,active=st.activated===true;
 const html='<div class="oa299-page" dir="rtl"><section class="oa299-hero '+presentation.tone+'"><span>'+presentation.icon+'</span><div><h2>'+esc(presentation.title)+'</h2><p>'+esc(presentation.detail)+'</p></div></section>'+
  '<div class="sv9-license-grid"><div class="sv9-license-kpi"><b>'+num(st.trialUsed)+'</b><small>الإضافات اليدوية المستخدمة</small></div><div class="sv9-license-kpi"><b>200</b><small>حد التجربة — الاستيراد غير محسوب</small></div><div class="sv9-license-kpi"><b>'+esc(active?'مفعّل':Math.max(0,st.remaining))+'</b><small>الحالة / المتبقي</small></div><div class="sv9-license-kpi"><b>'+esc(st.payload?.expiresAt?date(st.payload.expiresAt):active?'دائم':'—')+'</b><small>انتهاء الترخيص</small></div></div>'+
  (forceLock&&!st.canCreate?'<div class="oa299-lock">إضافة سجلات جديدة تحتاج تفعيلًا متحققًا أو رصيد تجربة متاحًا. بيانات المدرسة محفوظة؛ العرض والتعديل والنسخ والاستيراد لا تستهلك عمليات جديدة.</div>':'')+
  '<section class="oa299-card"><h3>1. أرسل رمز الطلب إلى مالك النظام</h3><p><strong>'+esc(schoolInfo().name)+'</strong> — <bdi>'+esc(schoolId())+'</bdi></p><div class="oa299-code">'+esc(requestCode||'أكمل حفظ رمز المدرسة محلياً أولاً')+'</div><p>لا تحتاج إنشاء مساحة مزامنة أو كتابة أي عنوان خدمة للتفعيل بالكود. أرسل هذا الطلب للمالك، وسيعيد لك كوداً موقّعاً خاصاً بالمدرسة.</p><div class="oa299-actions"><button type="button" class="btn outline" onclick="SchoolOnlineActivation299.copyCode()">نسخ رمز الطلب</button><button type="button" class="btn primary" onclick="SchoolOnlineActivation299.shareWhatsApp()">إرسال الطلب عبر واتساب</button></div></section>'+
  '<section class="oa299-card"><h3>2. أدخل كود التفعيل الصادر من المالك</h3><p>ألصق الكود الذي يبدأ SCHL1. الكود الجديد يفعّل المدرسة نفسها على Windows وAndroid، ولا يفعّل مدرسة برمز مختلف.</p><textarea id="sv9LicenseCode" dir="ltr" maxlength="16384" autocomplete="off" spellcheck="false" placeholder="SCHL1..." style="box-sizing:border-box;width:100%;min-height:120px;overflow-wrap:anywhere"></textarea><div class="oa299-actions"><button type="button" id="sv9ActivateButton" class="btn primary" onclick="schoolV9InstallLicense()">التحقق وحفظ التفعيل</button></div><p id="manual413Status" role="status" aria-live="polite"></p><p class="muted">بعد اعتماد الجهاز وصلاحية الحساب ووصول بيانات المدرسة المفعّلة عبر مزامنة ناجحة، يتحقق الجهاز من توقيع الاشتراك دون اشتراك منفصل لكل مستخدم. ويمكن إدخال الكود نفسه يدوياً عند العمل دون اتصال، بشرط رمز المدرسة نفسه.</p></section>'+
  (root.__schoolNativeHost===true?'<details class="oa299-card"><summary>تصحيح وقت التفعيل بموافقة الإدارة</summary><p>إذا ضُبط تاريخ الجهاز خطأً ثم صُحّح وبقي التفعيل محجوبًا، اضبط الوقت الصحيح أولًا ثم أنشئ الطلب وأرسله إلى الإدارة. ألصق تصريحها الذي يبدأ SCHD476 في حقل كود التفعيل أعلاه خلال خمس دقائق من إصداره. هذا الإجراء لا يجدد الاشتراك ولا يغير بيانات المدرسة.</p><div class="oa299-actions"><button type="button" class="btn outline" onclick="SchoolLocalGrant417.requestClockRepairUi()">إنشاء ونسخ طلب تصحيح الوقت</button></div><textarea id="clock476Request" hidden readonly dir="ltr" aria-label="طلب تصحيح وقت التفعيل" style="box-sizing:border-box;width:100%;min-height:110px;overflow-wrap:anywhere;margin-top:10px"></textarea></details>':'')+
  (configured?'<section class="oa299-card"><h3>التفعيل المشترك المجهز من الناشر</h3><p>عنوان الخدمة معد مسبقاً؛ لا يحتاج العميل إدخال رابط. هذا المسار مستقل عن كود التفعيل اليدوي.</p><div class="oa299-actions"><button type="button" id="activation299Request" class="btn outline" onclick="SchoolOnlineActivation299.submit()">إرسال الطلب للخدمة المشتركة</button><button type="button" id="activation299Check" class="btn outline" onclick="SchoolOnlineActivation299.check({force:true,notify:true,render:true})">تحديث حالة موافقة المالك</button></div>'+(lastError?'<p class="oa299-error">'+esc(lastError)+'</p>':'')+'</section>':'')+
  '<section class="oa299-card"><h3>ما الذي يحتسب ضمن 200 عملية؟</h3><p>السجل التشغيلي الجديد المضاف يدوياً، مثل طالب أو فاتورة أو سند صرف. السند وقيوده ونسخة الراتب المرتبطة به تُحتسب مرة واحدة. إصدار مئة فاتورة يستهلك مئة إضافة؛ استيراد ألف طالب لا يستهلك أي إضافة. تعديل السجل والعرض والمزامنة لا تزيد العداد.</p><p>التفعيل لا يرفع بيانات المدرسة ولا يعتبر دليلاً على اكتمال المزامنة أو اعتماد الدرجات.</p></section></div>';
 if(typeof root.setContent==='function')root.setContent('تفعيل المدرسة',html);else root.schoolV9SetContent?.('تفعيل المدرسة',html);
 visiblePage={node:document.querySelector('.oa299-page'),data:D(),actor:U(),school:schoolId(),epoch:root.__workspaceEpoch};
 if(configured&&!active)setTimeout(()=>check({force:false,render:true}),120);
}

function installUi(){
 if(!document.getElementById('online-activation299-style')){
  const style=document.createElement('style');style.id='online-activation299-style';style.textContent='.oa299-page{display:grid;gap:12px}.oa299-hero,.oa299-card{border:1px solid #d7e3eb;border-radius:18px;background:#fff;padding:16px;box-shadow:0 7px 20px rgba(7,43,78,.07)}.oa299-hero{display:flex;gap:13px;align-items:center}.oa299-hero>span{font-size:34px}.oa299-hero h2,.oa299-card h3{margin:0 0 7px}.oa299-hero p,.oa299-card p{margin:5px 0;line-height:1.8}.oa299-hero.active{border-color:#7acba5;background:#f2fff8}.oa299-hero.pending{border-color:#efc25b;background:#fffaf0}.oa299-hero.revoked{border-color:#ef9a9a;background:#fff5f5}.oa299-code{direction:ltr;text-align:left;font:700 13px Consolas,monospace;border:2px dashed #91afc3;border-radius:12px;background:#f5f9fc;padding:12px;word-break:break-all;user-select:all}.oa299-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.oa299-actions button{flex:1;min-width:150px}.oa299-lock,.oa299-error{border-radius:12px;padding:11px 13px;line-height:1.7}.oa299-lock{background:#fff3cd;color:#6d5000;border:1px solid #f0d475}.oa299-error{margin-top:10px;background:#fff1f1;color:#8a2424;border:1px solid #efb0b0}.ltr{direction:ltr;display:inline-block}@media(max-width:520px){.oa299-actions{display:grid}.oa299-actions button{min-width:0}}';document.head.appendChild(style);
 }
 root.v1392ShowActivation=show;root.showActivation=show;root.showCanonicalActivation121=show;root.v1392ActivationRequestText=shareText;root.v1392SendActivationWhatsApp=shareWhatsApp;root.v1392CopyActivation=copyCode;
 try{showActivation=show;showCanonicalActivation121=show}catch(_){}
}
function install(){
 installStatusOverride();installUi();
 setInterval(()=>{installStatusOverride();installUi();refreshVisibleStatus();check({force:false})},15000);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){refreshVisibleStatus();if(Date.now()-lastAutomaticCheck>2000)check({force:true});}});
 setTimeout(()=>check({force:false}),3500);
}
root.SchoolOnlineActivation299={VERSION,DEFAULT_ENDPOINT,record,effective,submit,check,show,refreshVisibleStatus,shareText,shareWhatsApp,copyCode,ensureRequestCode,buildRequestCode,parseRequestCode,installStatusOverride,activationConfig,normalizeEndpoint,saveEndpoint};
if(typeof module==='object'&&module.exports)module.exports={buildRequestCode,parseRequestCode,effectiveStatus:(row,now,school)=>{const expiry=Date.parse(text(row&&row.expiresAt)),lease=Date.parse(text(row&&row.leaseValidUntil));if(!row||Number(row.version)<VERSION||text(row.schoolId).toUpperCase()!==text(school).toUpperCase())return null;if(row.status==='active'&&Number.isFinite(expiry)&&expiry<=now)return'expired';if(row.status==='active'&&(!Number.isFinite(lease)||lease<=now))return'offline_expired';return text(row.status)||'none'}};
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(install,400),{once:true});else setTimeout(install,400)}
})(typeof window!=='undefined'?window:globalThis);
