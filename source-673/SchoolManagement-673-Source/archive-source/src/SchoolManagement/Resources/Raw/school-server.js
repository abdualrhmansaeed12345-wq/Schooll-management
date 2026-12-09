/* Public deployment address only. Never put passwords or a school security token here. */
(function (window) {
'use strict';
// Fresh installations have no remote destination. A school's explicit connection
// card or saved profile selects its service; existing endpoints retain their identity.
// Account credentials are never sent to a guessed hosting provider.
var packaged = { endpoint: window.SchoolAccountDirectory?.endpoint || '', schoolId: '' };
var pending=null;
function loopback(endpoint) {
  try {
    var host = new URL(String(endpoint || '')).hostname.toLowerCase();
    return host === 'localhost' || host === '::1' || /^127(?:\.\d{1,3}){3}$/.test(host) || host === '0.0.0.0';
  } catch (_) { return false; }
}
function usableEndpoint(endpoint) {
  try { return !!window.SchoolConnectionCore.endpoint(endpoint); } catch (_) { return false; }
}
function resolve(existing) {
  existing = existing || {};
  if(window.__workspaceDemo===true||window.SchoolEntryIsolation?.demo)return {endpoint:'',schoolId:'DEMO-LOCAL',token:'',accountDiscovery:false};
  var current = String(existing.endpoint || '').trim();
  // 127.0.0.1 is the phone itself, not the school PC.  Do not leave a new
  // Android install stranded on an old desktop-only address.
  var endpoint = current ? window.SchoolConnectionCore.endpoint(current) : String(packaged.endpoint || '').trim();
  if (!endpoint) return existing;
  return {
    endpoint: endpoint,
    schoolId: window.SchoolSyncProfileCore.schoolCode(existing.schoolId || existing.schoolCode || packaged.schoolId || ''),
    token: String(existing.token || ''),
    // The central gateway must resolve the school from the account credentials.
    // Do not mistake a locally generated school code/token for a real server link.
    accountDiscovery: !usableEndpoint(current)
  };
}
async function route(config,body,raw){
 const endpoint=config?.endpoint||packaged.endpoint;
 const local435=await window.SchoolHybrid435?.prepareLogin?.(body.schoolId||config?.schoolId||'',endpoint,{isolatedParent:config?.isolatedParent487===true,isolatedSchool489:config?.isolatedSchool489===true});
 if(local435){
  if(String(local435.schoolId||'').toUpperCase()!==String(body.schoolId||config?.schoolId||'').toUpperCase()||!usableEndpoint(local435.endpoint))
   throw Object.assign(Error('اتصال الدخول لا يطابق رمز المدرسة؛ لم تُرسل كلمة المرور.'),{code:'SCHOOL_ROUTE_RESPONSE_INVALID'});
  return local435.endpoint;
 }
 const directory417=window.SchoolAccountDirectory;
 if(endpoint===packaged.endpoint&&directory417?.routeVersion===2){
  const schoolId=String(body.schoolId||config?.schoolId||'').trim().toUpperCase();
  if(!/^SCH-[A-Z2-9]{6,24}$/.test(schoolId))throw Object.assign(Error('أدخل رمز المدرسة الصحيح مع اسم المستخدم وكلمة المرور.'),{code:'SCHOOL_CODE_INVALID'});
  const lookup=window.SchoolConnectionCore.endpoint(directory417.lookupEndpoint),query={action:'account_route',schoolId};
  // Resolve school metadata before constructing/sending any credential-bearing request.
  const callPublic=address=>window.SchoolReliableSync?window.SchoolReliableSync.request(address,query,raw):raw(address,query);
  let out;
  try{out=await callPublic(lookup);}catch(error){
   if(['SCHOOL_ROUTE_AMBIGUOUS','DIRECTORY_PUBLIC_FIELDS_ONLY','SCHOOL_ID_INVALID'].includes(error.code))throw error;
   // The publisher directory is optional. Probe only packaged public route endpoints,
   // never login, and never a URL supplied in an error or by an unauthenticated caller.
   const approved=directory417.approvedEndpoints;
   if(!Array.isArray(approved)||approved.length<1||approved.length>12)throw error;
   const results=await Promise.all(approved.map(async destination=>{try{
    const target=window.SchoolConnectionCore.endpoint(destination),u=new URL(target);
    const address=u.pathname.endsWith('.php')?new URL('/School_Account_Directory.php',target).href:target;
    const answer=await callPublic(address);
    if(answer?.ok!==true||answer.directoryVersion!==1||answer.schoolId!==schoolId||typeof answer.path!=='string'||!answer.path.startsWith('/')||answer.path.startsWith('//')||new URL(answer.path,target).href!==target)throw Error('Untrusted public route');
    return{endpoint:target};
   }catch(e){return{missing:['SCHOOL_NOT_REGISTERED','SCHOOL_ROUTE_NOT_FOUND'].includes(e.code)};}}));
   const found=[...new Set(results.map(x=>x.endpoint).filter(Boolean))];
   if(found.length>1)throw Object.assign(Error('رمز المدرسة موجود في أكثر من خدمة؛ لم تُرسل كلمة المرور. راجع الإدارة لتحديد الوجهة.'),{code:'SCHOOL_ROUTE_AMBIGUOUS'});
   if(found.length!==1){
    const nativeUnavailable449=window.SchoolHybrid435?.directoryStatus449?.(schoolId)==='SCHOOL_DIRECTORY_UNAVAILABLE';
    const missing=results.every(x=>x.missing)&&!nativeUnavailable449;
    throw Object.assign(Error(missing?'لم يكتمل نشر اتصال هذه المدرسة. على الإدارة إكمال إعداد المدرسة ومزامنة حساباتها من SchoolSetup، ثم أعد الدخول برمز المدرسة واسم المستخدم وكلمة المرور.':'تعذر الوصول إلى دليل اتصال المدرسة الآن. تحقق من الإنترنت واتصال VPN ثم أعد المحاولة؛ لم تُرسل كلمة المرور إلى خادم آخر.'),{code:missing?'SCHOOL_ROUTE_NOT_FOUND':'SCHOOL_DIRECTORY_UNAVAILABLE'});
   }
   out={ok:true,directoryVersion:2,schoolId,endpoint:found[0],credentialForwarding:false};
  }
  if(out?.ok!==true||out.directoryVersion!==2||out.schoolId!==schoolId||out.credentialForwarding!==false||typeof out.endpoint!=='string')throw Object.assign(Error('لم يؤكد دليل المدارس وجهة موثوقة؛ لم تُرسل بيانات الدخول.'),{code:'SCHOOL_DIRECTORY_RESPONSE_INVALID'});
  const found=window.SchoolConnectionCore.endpoint(out.endpoint);
  if(found!==out.endpoint||!Array.isArray(directory417.approvedEndpoints)||!directory417.approvedEndpoints.includes(found))throw Object.assign(Error('عنوان المدرسة غير معتمد في هذا الإصدار. راجع الناشر دون تغيير كلمة المرور.'),{code:'SCHOOL_DIRECTORY_ENDPOINT_UNAPPROVED'});
  return found;
 }
 if(endpoint!==packaged.endpoint||directory417?.routeVersion!==1)return endpoint;
 const code=String(body.schoolId||config?.schoolId||'').trim().toUpperCase();
 if(!code)throw Error('أدخل رمز المدرسة المطبوع مع اسم المستخدم وكلمة المرور.');
 let out;
 try {out=await (window.SchoolReliableSync?window.SchoolReliableSync.request(endpoint,{action:'account_route',schoolId:code},raw):raw(endpoint,{action:'account_route',schoolId:code}));}
 catch(error){
  // Resolve public metadata only. Never send credentials to a guessed service,
  // and never switch after an authentication or transport failure.
  const selected414=new URL(endpoint);
  const supabase414=selected414.hostname.endsWith('.supabase.co')||selected414.pathname.startsWith('/functions/v1/');
  if(error.code==='SCHOOL_NOT_REGISTERED'&&!supabase414){
   const directory=new URL('/School_Account_Directory.php',endpoint).href;
   const request={action:'account_route',schoolId:code};
   out=await (window.SchoolReliableSync?window.SchoolReliableSync.request(directory,request,raw):raw(directory,request));
  }else{if(!error.code){error.code='DIRECTORY_UNAVAILABLE';error.message='تعذر تحديد مجلد المدرسة. على الإدارة رفع School_Account_Directory.php في جذر الموقع وتحديث ملفات المزامنة داخل مجلد المدرسة ثم المزامنة مرة واحدة.';}throw error;}
 }
 if(out.directoryVersion!==1||out.schoolId!==code||typeof out.path!=='string'||!out.path.startsWith('/')||out.path.startsWith('//'))throw Error('استجابة دليل المدارس غير صالحة.');
 const found=new URL(out.path,endpoint),directory=new URL(endpoint);
 if(found.origin!==directory.origin||found.search||found.hash||found.username||found.password)throw Error('رابط المدرسة غير موثوق.');
 return window.SchoolConnectionCore.endpoint(found.href);
}
window.SchoolServer = {
  config: resolve,
  pendingConnection: function(){return pending?{...pending}:null;},
  defaultEndpoint: packaged.endpoint,
  login: async function (username, password, config, installationId) {
    config={...config,schoolId:window.SchoolSyncProfileCore.schoolCode(config?.schoolId||'')};
    if (loopback(config && config.endpoint) && window.__schoolDesktopHost !== true) {
      throw Error('عنوان الخادم '+String(config.endpoint)+' يعمل داخل الكمبيوتر فقط، ولا يمكن للهاتف الوصول إليه. استخدم رابط HTTPS منشوراً أو عنوان شبكة الكمبيوتر المحلي مثل 192.168.x.x مع بقاء الكمبيوتر والخادم يعملان.');
    }
    // Short-code discovery carries public routing metadata only. Capture the
    // login context before it, and recheck before every credential send/retry.
    const data490=window.db,epoch490=window.__workspaceEpoch,generation490=window.__schoolUiGeneration313,actor490=window.currentUser;
    const current490=()=>{
      if(window.db!==data490||window.__workspaceEpoch!==epoch490||window.__schoolUiGeneration313!==generation490||window.currentUser!==actor490)
        throw Object.assign(Error('تغيّرت جلسة المدرسة أثناء البحث عن اتصالها؛ أعد الدخول.'),{code:'LOGIN_CONTEXT_CHANGED490'});
      window.SchoolLogin?.assertCurrent490?.(username,password,config.schoolId);
    };
    current490();
    var body = { action: 'account_login', responseMode: 'compact', username: username, password: password,
      schoolId: String(config?.schoolId || ''), installationId: installationId, deviceId: installationId, managerCredential375Version:1, passwordOnlyLogin461Version:1, clientVersion: window.SchoolUpdateNotice250?.VERSION || '13.10.197',
      clientPlatform: window.__schoolDesktopHost === true ? 'windows' : 'android',
      deviceLabel509: String(window.__schoolNativeDeviceLabel509 || (window.__schoolDesktopHost === true ? 'كمبيوتر Windows' : 'هاتف Android')).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 80) };
    if(config.isolatedSchool489===true&&window.SchoolNativeBootstrap724?.enabled())body.nativeBootstrap724Version=1;
    var result;
    const raw = async function(endpoint, request) {
    current490();
    if(window.v1392WebPost)return await window.v1392WebPost(endpoint,request);
    {
      var response = await window.fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(request) });
      const out = await response.json();
      if (!response.ok || out.ok === false) { var err=Error(out.message || 'تعذر الاتصال بخادم المدرسة.'); err.code=out.code||''; err.details=out; throw err; }
      return out;
    }};
    var endpoint=await route(config,body,raw);current490();
    if(!endpoint)throw Object.assign(Error('رمز المدرسة صحيح الصيغة، لكن لم يصل عنوان خدمتها المتحقق. إذا كان هذا أول استخدام لهذا الجهاز، احفظ رابط خدمة المدرسة مرة واحدة من «تهيئة الاتصال»، أو اتصل بشبكتها/VPN حيث يتوفر اكتشافها. بعدها تدخل برمز المدرسة المختصر واسم المستخدم وكلمة المرور. لم تُرسل بيانات الدخول.'),{code:'SCHOOL_CONNECTION_REQUIRED'});
    if(loopback(endpoint)&&window.__schoolDesktopHost!==true)throw Error('عنوان الخادم المحلي لا يمكن للهاتف الوصول إليه.');
    // Explicitly selected or publisher-approved hosted routes may be verified
    // before account_login; the native bridge saves a profile only after the
    // HTTPS health + school-code route proof, never from account credentials.
    if(window.__schoolDesktopHost===true&&window.SchoolHosted489?.connectExisting490&&!window.currentUser&&!window.SchoolHybrid435?.profile?.(body.schoolId)&&!window.SchoolHosted489?.profile?.(body.schoolId)){
      const candidate=String(endpoint||'');
      const selected=config?.endpoint&&config.endpoint!==packaged.endpoint&&config.endpoint===candidate;
      const published=Array.isArray(window.SchoolAccountDirectory?.approvedEndpoints)&&window.SchoolAccountDirectory.approvedEndpoints.includes(candidate);
      let hosted=false;try{const u=new URL(candidate);hosted=u.protocol==='https:'&&/\/api\/sync\/?$/.test(u.pathname)&&!u.username&&!u.password&&!u.search&&!u.hash;}catch(_){}
      if(hosted&&(selected||published)){const verified=await window.SchoolHosted489.connectExisting490(candidate,body.schoolId);current490();if(verified?.endpoint!==candidate||verified?.schoolId!==body.schoolId)throw Error('اتصال الاستضافة لا يطابق رمز المدرسة.');}
    }
    if((window.SchoolSyncProvider412?.kind(endpoint)||'api')==='api')body.managerFirstDeviceKey499Version=1;
    pending={endpoint,schoolId:body.schoolId,username:String(username)};
    const transport508 = (request,options={}) => {current490();const guarded=async(ep,packet)=>{if(options.signal?.aborted)throw Object.assign(Error('ألغي تنزيل المدرسة.'),{code:'BOOTSTRAP_CANCELLED'});const out=await raw(ep,packet);current490();if(options.signal?.aborted)throw Object.assign(Error('ألغي تنزيل المدرسة.'),{code:'BOOTSTRAP_CANCELLED'});if(packet.action==='account_login')options.authorized731?.(out);return out;};return window.SchoolReliableSync ? window.SchoolReliableSync.request(endpoint, request, guarded, options) : guarded(endpoint, request);};
    let policy508=null;
    const driverScope509=out=>{
      if(out?.ok===true&&String(out.user?.role||'').trim().toLowerCase()==='tailor'&&
         (out.scoped!==true||out.database?.tailorWork568?.version568!==1||String(out.database.tailorWork568.supplierId)!==String(out.user.tailorSupplierId)))
        throw Object.assign(Error('يلزم خادم متوافق مع صلاحيات الخياط؛ لم تُفتح بيانات المدرسة.'),{code:'TAILOR_SERVER_UPDATE_REQUIRED568'});
      if(out?.ok===true&&['driver','سائق'].includes(String(out.user?.role||'').trim().toLowerCase())&&
         (out.scoped!==true||out.database?.driverTransport509?.version509!==1))
        throw Object.assign(Error('يلزم تحديث خادم المدرسة لتفعيل شاشة السائق وبيانات طلابه المسندين. لم تُفتح بيانات المدرسة.'),{code:'DRIVER_SERVER_UPDATE_REQUIRED509'});
      return out;
    };
    const supportsFirstLogin508=async()=>{
      if(!policy508)policy508=(async()=>{
        try{
          // This public probe follows verified account identity or the legacy
          // device-binding refusal. No password, token, or database is included.
          const out=await raw(endpoint,{action:'health',schoolId:body.schoolId});current490();
          return window.SchoolConnectionCore.credentialPolicy508(out).enabled;
        }catch(error){current490();return false;}
      })();
      return policy508;
    };
    const send=async (request,options={})=>{
      let out,legacyError;
      try{out=await transport508(request,options);}catch(error){legacyError=error;}
      current490();
      const bound508=String(legacyError?.code||legacyError?.details?.code||'')==='ACCOUNT_DEVICE_ALREADY_BOUND';
      // A first manager device must prove the school security key. The ordinary
      // account policy cannot promote an account-only response into a full grant.
      const eligible508=request.action==='account_login'&&request.passwordOnlyLogin461Version===1&&request.credentialFirstLogin508Version!==1&&!request.token&&!request.verifySchoolKey425&&!request.syncAuthorizationRequested&&bound508&&(window.SchoolSyncProvider412?.kind(endpoint)||'api')==='api';
      if(eligible508&&await supportsFirstLogin508()){
        current490();const accepted=await transport508({...request,credentialFirstLogin508Version:1});current490();
        if(accepted?.ok!==true||accepted.credentialFirstLogin508Version!==1||accepted.credentialFirstLogin508Enabled!==true)throw Object.assign(Error('لم يؤكد الخادم سياسة اعتماد هذا الجهاز بعد التحقق من الحساب؛ لم تُفتح بيانات المدرسة.'),{code:'CREDENTIAL_LOGIN_RESPONSE_UNCONFIRMED508'});
        return driverScope509(accepted);
      }
      if(legacyError)throw legacyError;return request.action==='account_login'?driverScope509(out):out;
    };
    try { result = window.SchoolAdminSchoolLink ? await window.SchoolAdminSchoolLink.login(endpoint,body,send,{...config,endpoint,...(endpoint!==config.endpoint?{token:''}:{})}) : await send(body); }
    catch(error){error.details={...(error.details||{}),endpoint,schoolId:body.schoolId};throw error;}
    current490();
    if(body.schoolId&&String(result?.schoolId||'').toUpperCase()!==String(body.schoolId).toUpperCase())throw Error('استجابة الخادم تخص مدرسة مختلفة. لم تُحفظ بياناتها.');
    if(result)result.endpoint=endpoint;
    if (!result || result.ok === false) throw Error(result && result.message || 'تعذر تسجيل الدخول.');
    if(result.nativeBootstrapComplete724!==undefined){
      if(config.isolatedSchool489!==true||!window.SchoolNativeBootstrap724?.selection(result,{endpoint,schoolId:body.schoolId,username,installationId}))throw Error('تنزيل المدرسة المرحلي لا يخص مسار الدخول الحالي.');
      return result;
    }
    if (!result.schoolId || !result.database) throw Error('يلزم تحديث ملف المزامنة على الخادم لدعم الدخول المباشر.');
    driverScope509(result);
    // A scoped portal response from older PHP omits local connection settings.
    // Bind it only to the school verified above, rejecting explicit conflicts.
    const code=String(result.schoolId).trim().toUpperCase(),data=result.database;
    const identities=[data.settings?.schoolCode,data.v12?.tenant?.schoolId].map(x=>String(x||'').trim().toUpperCase()).filter(Boolean);
    if(identities.some(x=>x!==code))throw Error('بيانات الحساب لا تطابق رمز المدرسة؛ لم تتغير بيانات الجهاز.');
    data.settings={...data.settings,schoolCode:code};
    const localProfile435=window.SchoolHybrid435?.profile?.(code);
    if(localProfile435&&endpoint===localProfile435.localEndpoint)data.settings.hybridLink435=localProfile435;
    data.v12={...data.v12,tenant:{...data.v12?.tenant,schoolId:code}};
    result.schoolId=code;
    return result;
  },
  otpSend: async function(username,password,channel,config,installationId){
    var body={action:'login_otp_send',username:username,password:password,channel:channel,schoolId:String(config?.schoolId||''),installationId:installationId,deviceId:installationId};
    return await this.requestOtp(body,config);
  },
  otpCheck: async function(username,password,code,config,installationId){
    var body={action:'login_otp_check',username:username,password:password,code:code,schoolId:String(config?.schoolId||''),installationId:installationId,deviceId:installationId};
    return await this.requestOtp(body,config);
  },
  recovery678: async function(body,config){
    const post=async(ep,packet)=>{
      const url=new URL(ep);
      if(url.protocol!=='https:'||url.username||url.password)throw Error('استعادة الحساب تتطلب اتصال HTTPS موثقًا بخادم المدرسة.');
      if(window.__schoolNativeHost===true)return window.v1392WebPost(url.href,packet);
      const response=await fetch(url.href,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(packet),redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
      const result=await response.json();
      if(!response.ok||result.ok!==true)throw Error(result.message||'تعذر إكمال استعادة الحساب.');
      return result;
    };
    const endpoint=await route(config,{schoolId:body.schoolId},post);
    return post(endpoint,body);
  },
  requestOtp: async function(body,config){
    var endpoint=(config&&config.endpoint)||packaged.endpoint;
    if(loopback(endpoint)&&window.__schoolDesktopHost!==true)throw Error('عنوان الخادم المحلي لا يمكن للهاتف الوصول إليه.');
    var raw=async function(ep,req){if(window.v1392WebPost)return await window.v1392WebPost(ep,req);var r=await fetch(ep,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(req)});var out=await r.json();if(!r.ok||out.ok===false){var e=Error(out.message||'تعذر تنفيذ التحقق.');e.code=out.code||'';e.details=out;throw e;}return out;};
    if(endpoint===packaged.endpoint&&pending?.username===String(body.username)&&!body.schoolId)body.schoolId=pending.schoolId;
    endpoint=await route({endpoint,schoolId:body.schoolId},body,raw);
    return window.SchoolReliableSync?await window.SchoolReliableSync.request(endpoint,body,raw):await raw(endpoint,body);
  },
  isLoopback: loopback,
  isUsableEndpoint: usableEndpoint
};
})(window);



