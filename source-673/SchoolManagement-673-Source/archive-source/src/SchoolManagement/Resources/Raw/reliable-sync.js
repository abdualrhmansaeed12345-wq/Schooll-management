/* Bounded, acknowledged transport. Authentication errors never trigger blind network retries. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolReliableSync=api;})(typeof window!=='undefined'?window:globalThis,function(w){'use strict';
const capabilities=new Map(),uploads=new Map(),services=new Map(),encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true}),wait=ms=>new Promise(r=>setTimeout(r,ms));
const activeRaw352=new Map(),cooldowns352=new Map(),capabilityProbes476=new Map();
const lateRecoveryActions403=new Set(['sync','push','admin_sync','admin_patch','office_sync','portal_sync','sync_push','sync_status','sync_pull','admin_delta','ping','pull','download']);
const managerRenewals375=new Map();
function installation375(){return String(w.__schoolNativeInstallationId||w.SchoolOfflineData?.installationId?.()||w.localStorage?.getItem('school.v1393.installation.id')||'');}
function transportContext467(){return{database:w.db,user:w.currentUser,epoch:w.__workspaceEpoch,installationId:installation375()};}
function currentTransport467(context){return w.db===context.database&&w.currentUser===context.user&&w.__workspaceEpoch===context.epoch&&installation375()===context.installationId;}
function assertTransport467(context){if(context&&!currentTransport467(context))throw Object.assign(Error('تغيرت جلسة المدرسة؛ بقيت أصول الطلب السابق محفوظة دون إرسال محاولة جديدة أو اعتماد رده في الجلسة الحالية.'),{code:'SESSION_CHANGED'});}
// Progress belongs to the workspace that started the request, including its
// connection profile. Never recapture ownership when a delayed callback fires.
const progressContextKey730=Symbol('school-sync-progress-context730');
function progressProfile730(){const db=w.db,s=db?.settings||{},v=s.syncV6||{},t=db?.v12?.tenant||{};return w.SchoolSyncProfileCore?.config(db)||{endpoint:String(s.syncUrl||s.syncApiUrl||v.endpoint||t.endpoint||'').trim(),schoolId:String(s.schoolCode||v.schoolId||t.schoolId||'').trim()};}
// The normal installation getter can create an identity. Display work must
// only inspect an existing identity; authentication retains its original path.
function progressInstallation730(){try{const native=String(w.__schoolNativeInstallationId||'').trim();return native||String(w.localStorage?.getItem?.('school.v1393.installation.id')||'').trim();}catch{return '';}}
function progressContext730(){const profile=progressProfile730();return Object.freeze({database:w.db,user:w.currentUser,epoch:w.__workspaceEpoch,installationId:progressInstallation730(),endpoint:profile.endpoint,schoolId:profile.schoolId});}
function progressOptions730(options){return options[progressContextKey730]?options:{...options,[progressContextKey730]:progressContext730()};}
function currentProgress730(context){if(!context||w.db!==context.database||w.currentUser!==context.user||w.__workspaceEpoch!==context.epoch||progressInstallation730()!==context.installationId)return false;const profile=progressProfile730();return profile.endpoint===context.endpoint&&profile.schoolId===context.schoolId;}
function fullManager375(user){if(!user||user.branchId&&user.isFullAdmin!==true&&String(user.username).toLowerCase()!=='admin')return false;return user.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(String(user.role||'').replace(/[\s_-]/g,'').toLowerCase());}
function grant375(result,endpoint,body){const user=result?.user;if(result?.managerCredential375Version!==1||result.accountAuthenticated!==true||result.adminKeyVerified!==true||result.syncAuthorized!==true||!fullManager375(user)||!/^MG375-[a-f0-9]{64}$/.test(result.managerCredential375||'')||String(result.schoolId)!==String(body.schoolId)||String(user.username||'').toLowerCase()!==String(body.username||body.adminUsername||'').toLowerCase()||String(body.installationId||'').length<12)return null;return{endpoint,schoolId:String(result.schoolId),userId:String(user.id),username:String(user.username).toLowerCase(),installationId:String(body.installationId),credential:result.managerCredential375};}
function rememberManager375(result,connection,account){const g=result?.managerConnection375,db=w.db;if(!g||!fullManager375(account)||String(account.id)!==g.userId||String(account.username||'').toLowerCase()!==g.username||connection?.schoolId!==g.schoolId||connection?.endpoint!==g.endpoint||installation375()!==g.installationId||String(db?.settings?.schoolCode||'')!==g.schoolId)return false;db.settings.managerCredential375={...g};return true;}
function authorizePacket375(endpoint,body){if(body.verifySchoolKey425===true){const explicit={...body};delete explicit.managerCredential375;return explicit;}const g=w.db?.settings?.managerCredential375;if(!g||g.endpoint!==endpoint||g.schoolId!==body.schoolId||g.username!==String(body.username||body.adminUsername||'').toLowerCase()||g.installationId!==installation375()||body.installationId&&body.installationId!==g.installationId)return body;return{...body,installationId:g.installationId,managerCredential375:g.credential};}
async function renewManager375(endpoint,body,raw,options,original){
 const db=w.db,user=w.currentUser,id=installation375(),profile=w.SchoolSyncProfileCore?.config(db),username=String(body.username||body.adminUsername||'').toLowerCase();
 if(!fullManager375(user)||username!==String(user.username||'').toLowerCase()||!body.password&&!body.adminPassword||id.length<12||profile?.schoolId!==body.schoolId||profile.endpoint!==endpoint||body.installationId&&body.installationId!==id||['account_login','login','bootstrap','register_school','change_school_id','change_school_token'].includes(body.action))throw original;
 const key=JSON.stringify([endpoint,body.schoolId,username,id]);let pending=managerRenewals375.get(key);
 if(!pending){pending=(async()=>{
  const current=()=>{if(w.db!==db||w.currentUser!==user||installation375()!==id||w.SchoolSyncProfileCore?.config(db).schoolId!==body.schoolId||w.SchoolSyncProfileCore?.config(db).endpoint!==endpoint)throw Object.assign(Error('تغيرت جلسة المدرسة أثناء اعتماد الاتصال؛ لم يتغير الربط.'),{code:'SESSION_CHANGED'});};
  const login={action:'account_login',schoolId:body.schoolId,username:body.username||body.adminUsername,password:body.password||body.adminPassword,installationId:id,deviceId:id,adminAccessVersion:2,managerCredential375Version:1,authorizationOnly:true,responseMode:'compact'};
  const result=await requestCore352(endpoint,login,raw,options);current();const g=grant375(result,endpoint,login);if(!g||result.authorizationOnly!==true||g.userId!==String(user.id))throw original;
  result.managerConnection375=g;if(!rememberManager375(result,profile,user))throw original;
  try{if(w.SchoolAutoSync?.saveLocal370)await w.SchoolAutoSync.saveLocal370(db);else if(w.schoolV8DirectStore)w.schoolV8DirectStore();}catch(e){delete db.settings.managerCredential375;throw e;}current();
 })();managerRenewals375.set(key,pending);}
 try{await pending;}finally{if(managerRenewals375.get(key)===pending)managerRenewals375.delete(key);}
 return requestCore352(endpoint,body,raw,options);
}
function requestScope352(endpoint,body){return JSON.stringify([endpoint,body?.schoolId||'',body?.username||body?.adminUsername||'',body?.deviceId||body?.installationId||'',body?.action||'',body?.transferId||'',body?.offset??'',body?.path||null,body?.afterPosition??'']);}
function observe(endpoint,out){if(!out||typeof out!=='object')return;if(out.ok===true&&out.resumableSync!=null)capabilities.set(endpoint,{enabled:Number(out.resumableSync)>=1,initialRegistrationTransfer:Number(out.initialRegistrationTransfer)>=1,chunkBytes:Number(out.chunkBytes)||65536,expires:Date.now()+300000});const build=Number(out.serverBuild),version=String(out.serverVersion||'');if(!Number.isSafeInteger(build)||build<1||!/^[0-9.]{1,32}$/.test(version))return;services.set(endpoint,{serverBuild:build,serverVersion:version,checkedAt:new Date().toISOString()});if(services.size>8)services.delete(services.keys().next().value);}
function service(endpoint){return {...services.get(endpoint)};}
function pendingRecords(body){const records=[],seen=new Set();for(const change of body.changes||[]){const ref=change.path?.find(x=>x&&typeof x==='object'&&x.id!=null);if(!ref)continue;const table=change.path[0]==='v12'?change.path[1]:change.path[0],key=table+'|'+ref.id;if(seen.has(key))continue;seen.add(key);const collection=change.path[0]==='v12'?w.db?.v12?.[table]:w.db?.[table],row=(Array.isArray(collection)?collection.find(x=>String(x.id)===String(ref.id)):null)||change.after||change.before;records.push({recordId:String(ref.id).slice(0,100),recordName:String(row?.name||row?.fullName||row?.number||row?.username||ref.id).slice(0,200),table,fieldLabel:'لم يصل إقرار الحفظ'});if(records.length>=20)break;}return records;}
const hex=buffer=>Array.from(new Uint8Array(buffer),x=>x.toString(16).padStart(2,'0')).join('');
const digest=async bytes=>hex(await w.crypto.subtle.digest('SHA-256',bytes)),random=()=>hex(w.crypto.getRandomValues(new Uint8Array(32)));
const b64=bytes=>{let value='';for(let i=0;i<bytes.length;i+=8192)value+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(value);};
function decode(value){if(typeof value!=='string')throw Error('لم تكتمل استجابة المزامنة؛ نوع بيانات الجزء غير صحيح.');const text=value.replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/');if(!text||text.length%4===1||!/^[A-Za-z0-9+/]*={0,2}$/.test(text))throw Error('لم تكتمل استجابة المزامنة؛ ترميز الجزء غير صحيح.');try{return Uint8Array.from(atob(text+'='.repeat((4-text.length%4)%4)),c=>c.charCodeAt(0));}catch{throw Error('لم تكتمل استجابة المزامنة؛ تعذر فك ترميز الجزء.');}}
const permanent=new Set(['SYNC_PROVIDER_NOT_READY','SYNC_MIGRATION_REQUIRED','SYNC_PROVIDER_SIZE_LIMIT','SYNC_PROVIDER_LIMIT_UNKNOWN','SYNC_PROVIDER_MISMATCH','SYNC_RESPONSE_TOO_LARGE','SUPABASE_FUNCTION_NOT_FOUND','OPERATION_CONFLICT','OPERATION_VALIDATION','INVALID_OPERATION_BATCH','SCHOOL_CODE_INVALID','ADMIN_ACCOUNT_EXPIRED','SYNC_IDENTITY_CONFLICT','SCHOOL_ADMIN_KEY_REQUIRED','SCHOOL_ADMIN_KEY_INVALID','ADMIN_KEY_SERVER_UPDATE_REQUIRED','ADMIN_LINK_CANCELLED','HEALTH_TIMEOUT','SYNC_ACK_TIMEOUT','TLS_CERTIFICATE_REJECTED','HOST_BROWSER_ONLY','DEVICE_ALREADY_BOUND','DEVICE_BOUND','DEVICE_MISMATCH','OTP_REQUIRED','OTP_PHONE_MISSING','OTP_PROVIDER_NOT_CONFIGURED','NATIVE_BRIDGE_UNAVAILABLE','SESSION_CHANGED','INVALID_REQUEST_JSON','TRANSFER_EXPIRED','INVALID_SERVER_JSON']);
function transient(error){const code=String(error?.code||error?.details?.code||'');if(error?.retryable===false||error?.details?.retryable===false||permanent.has(code)||/DEVICE|AUTH|FORBIDDEN|CERTIFICATE|PASSWORD|SCHOOL_NOT|STAFF_NOT_IN_ACTIVE_YEAR|BUSINESS_RULE_REJECTED|DOMAIN_GUARD_NOT_PORTED/.test(code))return false;const status=Number(error?.status||error?.details?.httpStatus||0);if(status>=400)return [408,429,502,503,504].includes(status);if(['NETWORK_READ_INTERRUPTED','NETWORK_TIMEOUT','NETWORK_ERROR'].includes(code))return true;if((!code||code==='SERVER_ERROR')&&/net_io_readfailure|software caused connection abort|connection (?:aborted|reset by peer)|unexpected end of (?:response|stream)|response ended prematurely/i.test(String(error?.message||'')))return true;return /broken\s*pipe|socket|timeout|timed out|network|fetch|connection.*(?:closed|reset)|مهل|انقطع|تعذر الوصول|فشل الاتصال|استجابة فارغة|لم تكتمل استجابة|HTTP (408|429|502|503|504)|JSON صحيح|غير صالحة.*نهاية/i.test(error?.message||String(error));}
function progress(message,extra={},context){if(!w.document||!currentProgress730(context))return;const event=new CustomEvent('school-sync-progress',{detail:message}),detail={message,...extra};Object.defineProperty(event,'syncContext730',{value:context});Object.defineProperty(detail,'context730',{value:context});w.document.dispatchEvent(event);if(currentProgress730(context))w.document.dispatchEvent(new CustomEvent('school-sync-state',{detail}));}
const loginActions=new Set(['account_login','login','login_otp_send','login_otp_check','account_route','change_password']);
// Data transactions need their Native 85-second response budget. A 20-second
// JS timeout discards valid delayed ACKs while the server is still validating.
// Login and connectivity probes keep their separate, short deadlines.
function requestTimeout(body,options={}){if(Number(options.timeoutMs)>0)return Number(options.timeoutMs);const action=String(body?.action||'');if(loginActions.has(action))return action==='account_route'?12000:20000;if(action==='ping')return 10000;if(action==='health')return 45000;return 90000;}
function timeoutError(body,step,timeoutMs){const action=String(body?.action||''),seconds=Math.max(1,Math.round(timeoutMs/1000)),isLogin=loginActions.has(action),error=Error(isLogin?'لم ترد خدمة الدخول خلال '+seconds+' ثانية. تحقق من اتصال الإنترنت ورمز المدرسة ثم أعد الدخول. لم يُعتمد الحساب ولم تتغير البيانات.':'لم يصل تأكيد الخادم أثناء '+step+' خلال '+seconds+' ثانية. بقيت العمليات محفوظة على الجهاز ولم تُعتبر متزامنة.');error.code=isLogin?'AUTH_TIMEOUT':'SYNC_ACK_TIMEOUT';error.details={code:error.code,action,step,timeoutMs,solution:isLogin?['التحقق من الإنترنت ورمز المدرسة','إعادة تسجيل الدخول','إذا تكرر ذلك تطلب الإدارة فحص خدمة المدرسة']:['اختبار رابط المزامنة','التحقق من أن خدمة PHP ترجع JSON','التحقق من شهادة HTTPS والاتصال','إعادة المزامنة بعد نجاح الاختبار']};return error;}
function boundedRaw(raw,endpoint,body,options={},step='استقبال رد الخدمة'){
 options=progressOptions730(options);
 const key=requestScope352(endpoint,body),timeoutMs=requestTimeout(body,options),start=options.setTimeout||setTimeout,stop=options.clearTimeout||clearTimeout;
 if(activeRaw352.has(key)){const error=timeoutError(body,step,timeoutMs);error.message='طلب سابق لهذه العملية ما زال قيد النقل. لم يُرسل طلب مكرر؛ العمل محفوظ محلياً حتى وصول الرد أو انتهاء الاتصال.';error.details.pendingOnly=true;return Promise.reject(error);}
 const ticket={...transportContext467(),schoolId:String(body?.schoolId||'')};activeRaw352.set(key,ticket);
 return new Promise((resolve,reject)=>{
  let settled=false;const action=String(body?.action||''),slowAfter=Math.min(30000,Math.max(5000,Math.floor(timeoutMs/2)));
  const slowTimer=start(()=>{if(!settled&&currentTransport467(ticket))progress('الخادم ما زال يعالج الطلب؛ البيانات محفوظة ويمكن متابعة العمل حتى وصول التأكيد…',{phase:'processing',action,step},options[progressContextKey730]);},slowAfter);
  const timer=start(()=>{if(settled)return;settled=true;stop(slowTimer);const error=timeoutError(body,step,timeoutMs);if(currentTransport467(ticket))progress(error.message,{phase:'error',action,code:error.code,step,solution:error.details.solution},options[progressContextKey730]);reject(error);},timeoutMs);
  // The UI deadline does not end a native HTTP request. Keep its gate until
  // the actual callback settles; a late reply cannot resolve the expired caller.
  const release=()=>{
   if(activeRaw352.get(key)!==ticket)return;activeRaw352.delete(key);
   // A late callback only schedules a fresh status check. Its expired response
   // is never adopted as an ACK or as data belonging to the current workspace.
   if(!settled||!lateRecoveryActions403.has(action)||!currentTransport467(ticket)||!w.document)return;
   try{w.document.dispatchEvent(new CustomEvent('school-sync-transport-settled',{detail:{action,endpoint,schoolId:ticket.schoolId,installationId:ticket.installationId}}));}
   catch(error){w.console?.debug?.('SYNC_LATE_RECOVERY_NOTIFICATION_FAILED');}
  };
  Promise.resolve().then(()=>raw(endpoint,body)).then(value=>{release();if(settled)return;settled=true;stop(slowTimer);stop(timer);resolve(value);},error=>{release();if(settled)return;settled=true;stop(slowTimer);stop(timer);reject(error);});
 });
}
async function retry(fn,allow=true,options={}){options=progressOptions730(options);for(let attempt=0;attempt<(allow?3:1);attempt++){try{return await fn();}catch(error){if(!allow||!transient(error)||attempt===2||(w.navigator?.onLine===false&&!w.SchoolHybrid435?.canUseLocal?.()))throw error;progress('جاري استكمال المزامنة تلقائياً…',{phase:'retry',attempt:attempt+2,step:options.step||'transport'},options[progressContextKey730]);await(options.wait||wait)(attempt?1200:450);}}}
function checked(out){if(!out||typeof out!=='object')throw Error('الخادم لم يرجع JSON صحيحاً.');if(out.ok===false){const e=Error(out.message||'رفض الخادم العملية.');e.code=out.code||'SERVER_REJECTED';e.status=out.httpStatus||0;e.details=out;throw e;}return out;}
const readonly=new Set(['health','ping','pull','download','admin_delta','bootstrap','account_login','login','device_binding_status']);
const writes=new Set(['sync','push','admin_sync','admin_patch','office_sync','register_school','sync_push']);
// Public capabilities are shared by requests to the same endpoint. A second
// coordinator must await the existing probe instead of competing for its native
// transport gate and reporting a false lost ACK before its operation is sent.
// Authenticated requests, immutable payloads and their receipts stay separate.
async function publicHealth476(endpoint,raw,options,restartForCurrentSession=true){
 const caller=transportContext467();
 let probe=capabilityProbes476.get(endpoint);
 if(!probe){
  probe={context:caller,promise:retry(()=>boundedRaw(raw,endpoint,{action:'health'},options,'فحص الخدمة'),true,{...options,step:'فحص الخدمة'}).then(checked)};
  capabilityProbes476.set(endpoint,probe);
 }
 try{return await probe.promise;}
 catch(error){
  // A caller in the new workspace may have joined the previous workspace's
  // public probe. Keep every authentication/session guard, and restart only
  // this harmless probe once after its former owner has been cancelled.
  if(error?.code==='SESSION_CHANGED'&&restartForCurrentSession&&currentTransport467(caller)&&!currentTransport467(probe.context)){
   if(capabilityProbes476.get(endpoint)===probe)capabilityProbes476.delete(endpoint);
   return publicHealth476(endpoint,raw,options,false);
  }
  throw error;
 }
 finally{if(capabilityProbes476.get(endpoint)===probe)capabilityProbes476.delete(endpoint);}
}
async function capability476(endpoint,raw,options){
 const cached=capabilities.get(endpoint);if(cached&&cached.expires>=Date.now())return cached;
 const health=await publicHealth476(endpoint,raw,options);
 const cap={enabled:Number(health.resumableSync)>=1,initialRegistrationTransfer:Number(health.initialRegistrationTransfer)>=1,chunkBytes:Number(health.chunkBytes)||65536,expires:Date.now()+300000};
 capabilities.set(endpoint,cap);return cap;
}
async function collectPages373(endpoint,body,result,raw,options){
 const nativeApi724=w.SchoolNativeBootstrap724||(typeof require==='function'?require('./native-bootstrap724.js'):null);let nativeStage724=null;
 try{
 const platformLimit412=Number(w.__schoolNativeMaxSnapshotBytes412)||((w.__schoolNativeHost===true&&w.__schoolDesktopHost!==true)?96*1024*1024:256*1024*1024);
 // Only hosts able to commit the whole verified snapshot may use the larger budget.
 const largeNative=w.__schoolNativeHost===true&&(w.__schoolDesktopHost===true||w.__schoolNativeWorkspaceChunks721===true);
 const ceiling432=(largeNative?512:256)*1024*1024;
 const m=result.pagedBootstrap,revision=result.revision,schoolId=result.schoolId,limit=Math.min(ceiling432,Number.isSafeInteger(platformLimit412)&&platformLimit412>0?platformLimit412:0),invalid=message=>{throw Object.assign(Error(message||'صفحات المدرسة غير متناسقة؛ بيانات الجهاز لم تتغير.'),{code:'BOOTSTRAP_PAGE_INVALID'});};
 if(m?.version!==1||!Number.isSafeInteger(revision)||revision<0||m.revision!==revision||!schoolId||body.schoolId&&schoolId!==body.schoolId||result.adminKeyVerified!==true||result.syncAuthorized!==true||!m.metadata||typeof m.metadata!=='object'||Array.isArray(m.metadata)||!Array.isArray(m.collections)||m.collections.length>4096)invalid();
 if(!w.crypto?.subtle)invalid('تعذر التحقق من بصمات صفحات المدرسة على هذا الجهاز.');
 if(result.nativeBootstrap724!==undefined){if(!nativeApi724)invalid();nativeStage724=nativeApi724.manifest(result,body);}
 const database=m.metadata,paths=new Set();let bytes=encoder.encode(JSON.stringify(database)).length,completed=0,total=0;
 if(bytes>4*1024*1024)invalid();
 for(const c of m.collections){
  if(!Array.isArray(c.path)||!c.path.length||c.path.length>20||c.path.some(p=>typeof p!=='string'||!p||p.length>512||['__proto__','prototype','constructor'].includes(p))||!Number.isSafeInteger(c.count)||c.count<0||c.count>2000000||c.bytes!=null&&(!Number.isSafeInteger(c.bytes)||c.bytes<0))invalid();
  const key=JSON.stringify(c.path);if(paths.has(key))invalid();paths.add(key);total+=c.count;
  if(total>2000000)invalid('عدد سجلات المدرسة يتجاوز سعة هذا العميل. يلزم عميل السجلات المحلي قبل تنزيلها.');
 }
 const known=m.collections.reduce((n,c)=>n+(c.bytes||0)+Math.max(0,c.count-1),bytes);
 if(!nativeStage724&&known>limit)invalid('حجم المدرسة يحتاج عميل سجلات محلياً قبل فتح هذه النسخة؛ لم تُحذف البيانات.');
 const collections=[];
 for(const c of m.collections){
  let parent=database;for(const key of c.path.slice(0,-1)){if(!Object.hasOwn(parent,key)||!parent[key]||typeof parent[key]!=='object'||Array.isArray(parent[key]))invalid();parent=parent[key];}
  const key=c.path.at(-1);if(!Object.hasOwn(parent,key)||!Array.isArray(parent[key])||parent[key].length)invalid();
  collections.push({collection:c,rows:parent[key]});
 }
 // Collections have independent cursors at the same fixed revision. Keep at
 // most three HTTP reads active, below the native transport's four connections.
 // No candidate is returned until every hash and the final revision are proved.
 // Start heavier collections first to reduce the long final tail while keeping the same three HTTP workers.
 collections.sort((a,b)=>Math.max(b.collection.count,(b.collection.bytes||0)/1024)-Math.max(a.collection.count,(a.collection.bytes||0)/1024));
 let nextCollection=0,downloadError=null;
 const staged609=typeof options.bootstrap609==='function';
 const emit609=info=>{if(options.signal?.aborted)return;if(staged609)options.bootstrap609(info);else options.confirmationProgress?.(info);};
 const cancel609=()=>{if(downloadError)throw downloadError;if(options.signal?.aborted)throw Object.assign(Error('ألغي تنزيل المدرسة؛ البيانات المحلية محفوظة.'),{code:'BOOTSTRAP_CANCELLED'});};
 // A transient interruption pauses this verified cursor instead of restarting the entire snapshot.
 // Only explicitly requested first-login staging gets the longer retry window.
 // Give a suspended native renderer time to resume a read-only cursor. Never
 // extend a write ACK or retry an authorization / hash / revision failure.
 async function pageRetry609(fn){if(!staged609)return retry(fn,true,options);const started=Date.now();let delay=1000,failures611=0;const native611=w.__schoolNativeHost===true||w.__schoolDesktopHost===true;for(;;){cancel609();try{return await fn();}catch(e){cancel609();const code=String(e?.code||'');if(!transient(e)&&code!=='SYNC_ACK_TIMEOUT')throw e;failures611++;const elapsed=Date.now()-started;if(elapsed>=(native611?20*60*1000:180000)||failures611>=(native611?60:30))throw e;emit609({stage:'paused',completed,total});await (options.wait||wait)(delay);delay=Math.min(delay*2,8000);}}}
 emit609({stage:'manifest',total,completed,collections:collections.map(({collection:c})=>({path:c.path,count:c.count}))});
 async function readCollection({collection:c,rows}){
  const ids=new Set();let position=-1,received724=0,preview724=[];
  while(received724<c.count){
   if(downloadError)throw downloadError;
   if(options.signal?.aborted)throw Object.assign(Error('ألغي تنزيل المدرسة؛ البيانات المحلية محفوظة.'),{code:'BOOTSTRAP_CANCELLED'});
   progress('تنزيل سجلات المدرسة '+completed+' من '+total,{phase:'download',bootstrap603:true,schoolId,completed,total},options[progressContextKey730]);
   const packet={...body,...(result.managerCredential375?{managerCredential375:result.managerCredential375}:{}),...(nativeStage724?{nativeBootstrap724Token:nativeStage724.token,nativePageVersion726:1,...(w.__schoolDesktopHost===true?{desktopPageVersion747:1}:{})}:{}),action:'admin_bootstrap_page',schoolId,expectedRevision:revision,path:c.path,afterPosition:position};
   const page=checked(await pageRetry609(()=>boundedRaw(raw,endpoint,packet,options,'تنزيل صفحة سجلات المدرسة')));
   if(downloadError)throw downloadError;
   if(nativeStage724){
    const receipt=nativeApi724.page(page,nativeStage724,packet,received724,c.count);received724=receipt.received;position=receipt.position;bytes+=receipt.bytes;completed+=receipt.count;
    if(preview724.length<12)preview724.push(...receipt.preview.slice(0,12-preview724.length));
    progress('تنزيل سجلات المدرسة '+completed+' من '+total,{phase:'download',bootstrap603:true,schoolId,completed,total},options[progressContextKey730]);emit609({stage:'page',completed,total});await wait(0);continue;
   }
   if(page.schoolId!==schoolId||page.revision!==revision||JSON.stringify(page.path)!==JSON.stringify(c.path)||!Array.isArray(page.records)||!page.records.length||page.records.length>200||typeof page.hasMore!=='boolean'||page.records.length+rows.length>c.count)invalid();
   // Bound concurrent hash work to eight records per collection and commit
   // verified rows in cursor order. The page and device byte limits stay exact.
   for(let start603=0;start603<page.records.length;start603+=8){
    const verified603=await Promise.all(page.records.slice(start603,start603+8).map(async r=>{
      if(!Number.isSafeInteger(r.position)||typeof r.json!=='string'||!/^[a-f0-9]{64}$/.test(r.sha256||''))invalid();
      const payload=encoder.encode(r.json);if(payload.length>2*1024*1024||await digest(payload)!==r.sha256)invalid();return {r,length:payload.length};
    }));
    for(const {r,length} of verified603){
    if(r.position<=position)invalid();
    bytes+=length+(rows.length?1:0);if(bytes>limit)invalid('تجاوز تنزيل المدرسة سعة هذا العميل؛ بيانات الجهاز محفوظة دون استبدال.');
    const row=JSON.parse(r.json);if(!row||Array.isArray(row)||!['string','number'].includes(typeof row.id)||typeof row.id==='number'&&!Number.isSafeInteger(row.id)||ids.has(String(row.id)))invalid();ids.add(String(row.id));rows.push(row);received724=rows.length;position=r.position;completed++;
    }
   }
   progress('تنزيل سجلات المدرسة '+completed+' من '+total,{phase:'download',bootstrap603:true,schoolId,completed,total},options[progressContextKey730]);
   if(page.nextPosition!==position||page.hasMore!==(rows.length<c.count))invalid();
   emit609({stage:'page',completed,total});
   // Yield between bounded pages; the UI never parses an entire wire snapshot.
   await wait(0);
  }
  // The UI receives a bounded read-only preview, never the candidate or mutable rows.
  const previewPaths609=new Set(['students','teachers','employees','staff','classes','classrooms','sections','grades','branches']);
  const last609=c.path.at(-1);const preview=previewPaths609.has(last609)&&c.path.length<=2?(nativeStage724?preview724:rows.slice(0,12).map(row=>String(row.fullName||row.name||row.title||row.studentName||'').slice(0,120)).filter(Boolean)):[];
  emit609({stage:'collection',path:c.path,count:c.count,preview,completed,total});
 }
 async function readCollections(){
  try{while(nextCollection<collections.length&&!downloadError)await readCollection(collections[nextCollection++]);}
  catch(error){downloadError=downloadError||error;}
 }
 await Promise.all(Array.from({length:Math.min(3,collections.length)},readCollections));
 if(downloadError)throw downloadError;
 if(options.signal?.aborted)throw Object.assign(Error('ألغي تنزيل المدرسة؛ البيانات المحلية محفوظة.'),{code:'BOOTSTRAP_CANCELLED'});
 progress('التحقق من مراجعة المدرسة',{phase:'download',bootstrap603:true,schoolId,stage:'verify',completed,total},options[progressContextKey730]);
 emit609({stage:'verify',completed,total});
 const endRequest609=()=>boundedRaw(raw,endpoint,{...body,...(result.managerCredential375?{managerCredential375:result.managerCredential375}:{}),...(nativeStage724?{nativeBootstrap724Token:nativeStage724.token}:{}),action:'admin_bootstrap_check',schoolId,expectedRevision:revision},options,'تأكيد مراجعة تنزيل المدرسة');
 const end=checked(await (staged609?pageRetry609(endRequest609):endRequest609()));
 if(end.schoolId!==schoolId||end.revision!==revision||end.bootstrapComplete!==true)invalid();
 if(nativeStage724)return nativeApi724.complete(result,end,nativeStage724);
 const {pagedBootstrap,...out}=result;return {...out,database,pagedBootstrapComplete:true};
 }catch(error){if(nativeStage724)nativeApi724.cancel(nativeStage724);throw error;}
}
async function collect(endpoint,body,result,raw,options){if(result.pagedBootstrap)return collectPages373(endpoint,body,result,raw,options);if(!result.transfer)return result;const t=result.transfer;if(!Number.isInteger(t.bytes)||t.bytes<1||t.bytes>64*1024*1024||!/^[a-f0-9]{64}$/.test(t.sha256||'')||!/^[a-f0-9]{64}$/.test(t.id||'')||!/^[a-f0-9]{64}$/.test(t.secret||''))throw Error('بيانات استكمال التنزيل غير صالحة.');const expectedSchool=body.action==='change_school_id'?body.newSchoolId:body.schoolId;if(expectedSchool&&t.schoolId&&expectedSchool!==t.schoolId)throw Error('استجابة التنزيل تخص مدرسة مختلفة؛ لم تتغير بيانات الجهاز.');
 const bytes=new Uint8Array(t.bytes);let offset=0;while(offset<t.bytes){progress('تنزيل بيانات المدرسة '+Math.floor(offset*100/t.bytes)+'٪',{phase:'download',completed:offset,total:t.bytes},options[progressContextKey730]);const part=await retry(async()=>{const packet={action:'transfer_read',schoolId:t.schoolId||body.schoolId,transferId:t.id,transferSecret:t.secret,offset,limit:262144},out=checked(await boundedRaw(raw,endpoint,packet,options,'تنزيل جزء البيانات')),chunk=decode(out.data);if(out.offset!==offset||!chunk.length||out.nextOffset!==offset+chunk.length||out.nextOffset>t.bytes)throw Error('لم تكتمل استجابة المزامنة؛ ترتيب الأجزاء غير صحيح.');return {chunk,next:out.nextOffset};},true,{...options,step:'تنزيل الجزء'});bytes.set(part.chunk,offset);offset=part.next;}
 if(await digest(bytes)!==t.sha256)throw Error('لم تكتمل استجابة المزامنة؛ توقيع البيانات مختلف.');return checked(JSON.parse(decoder.decode(bytes)));}
async function requestCore352(endpoint,body,raw,options={}){
 const E=w.SchoolSyncEndpoint||(typeof require==='function'?require('./sync-endpoint.js'):null);if(E)endpoint=E.normalize(endpoint);if(!/^https?:\/\//i.test(endpoint))throw Error('رابط خدمة المدرسة غير صالح.');
 // Public routing never carries credentials, device grants, or download capabilities.
 if(body?.action==='account_route'){
  if(Object.keys(body).some(k=>!['action','schoolId'].includes(k)))throw Object.assign(Error('طلب دليل المدارس يجب أن يحتوي رمز المدرسة فقط.'),{code:'DIRECTORY_PUBLIC_FIELDS_ONLY'});
  return checked(await boundedRaw(raw,endpoint,{action:'account_route',schoolId:body.schoolId},options,'تحديد خدمة المدرسة'));
 }
 body={...authorizePacket375(endpoint,body),...(['account_login','login','bootstrap','pull','download'].includes(body.action)?{pagedBootstrap373Version:1}:{})};const original=raw;raw=async(ep,packet)=>{try{const out=await original(ep,packet);if(packet.action==='health'&&out?.ok===true)w.SchoolSyncProvider412?.assertHealth(ep,out);observe(ep,out);return out;}catch(error){observe(ep,error?.details);throw error;}};const action=body.action;
 const bounded=async(ep,packet,opts,step)=>{try{return await boundedRaw(raw,ep,packet,opts,step);}catch(error){if(error.code==='SYNC_ACK_TIMEOUT'){const state=service(ep);error.details={...(error.details||{}),...state,pendingOnly:true,records:pendingRecords(packet)};if(state.serverBuild&&state.serverBuild<307)error.details.serverUpdateHint='الخادم المثبت '+state.serverVersion+' (بناء '+state.serverBuild+') أقدم من ملفات الإصلاح 307؛ حدّث ملفات PHP العامة مع الإبقاء على مجلد بيانات المدارس وملف إعداد تحديث المتجر.';}throw error;}};
 if(w.SchoolSyncProvider412?.kind(endpoint)==='supabase'&&body.database){const health=checked(await boundedRaw(raw,endpoint,{action:'health'},options,'فحص جاهزية Supabase قبل نقل البيانات'));await w.SchoolSyncProvider412.preflightRegistration(endpoint,health,body.database);}
 if(action==='health')return Object.keys(body).length===1?publicHealth476(endpoint,raw,options):checked(await retry(()=>bounded(endpoint,body,options,'فحص الاتصال'),true,{...options,step:'فحص الاتصال'}));
 // Authentication and small authenticated confirmation responses do not depend
 // on a second capabilities/health round trip. The service itself authenticates
 // school identity; a transient health failure cannot negate a creation receipt.
 // PHP already understands resumableResponse; collect a large scoped bootstrap
 // even when no health request has run. Never retry credentials blindly.
 if(loginActions.has(action)||['ping','security_settings'].includes(action)){
  const send={...body,resumableResponse:!(w.__schoolNativeHost===true&&w.__schoolDesktopHost===true)};
  return collect(endpoint,body,checked(await boundedRaw(raw,endpoint,send,options,action==='account_route'?'تحديد خدمة المدرسة':'التحقق من حساب المدرسة')),raw,options);
 }
 const cap=await capability476(endpoint,raw,options);
 if(!cap.enabled||!w.crypto?.subtle)return collect(endpoint,body,checked(await retry(()=>bounded(endpoint,body,options,'استقبال تأكيد الخدمة'),readonly.has(action)||action==='portal_sync',options)),raw,options);
 // Windows already streams the response through bounded native WebView messages.
 // Avoid hundreds of HTTP round trips for attachments; phones retain resumable downloads.
 const send={...body,resumableResponse:!(w.__schoolNativeHost===true&&w.__schoolDesktopHost===true)};
 if(writes.has(action)&&body.database){const data=encoder.encode(JSON.stringify(body.database));if(data.length>40*1024*1024)throw Error('حجم بيانات المدرسة يتجاوز حد الخدمة الحالي. احتفظ بالبيانات وراجع إعدادات الخادم.');const sha=await digest(data),identity=await digest(encoder.encode([endpoint,body.schoolId,body.username,body.deviceId||body.installationId,body.revision,sha].join('|')));send.clientRequestId=identity;
  if(data.length>65536){if(action==='register_school'&&!cap.initialRegistrationTransfer)throw Error('خادم المدرسة يحتاج تحديثاً لرفع نسخة البداية الكبيرة على أجزاء. البيانات محفوظة محلياً.');let upload=uploads.get(identity);if(!upload){upload={id:identity,secret:random()};uploads.set(identity,upload);if(uploads.size>8)uploads.delete(uploads.keys().next().value);}
   const auth={schoolId:body.schoolId,token:body.token,managerCredential375:body.managerCredential375,installationId:body.installationId,username:body.username,password:body.password,adminUsername:body.adminUsername,adminPassword:body.adminPassword,transferId:upload.id,transferSecret:upload.secret};
   const openBody={...auth,action:'transfer_open',initialRegistration:action==='register_school',bytes:data.length,sha256:sha},opened=checked(await retry(()=>boundedRaw(raw,endpoint,openBody,options,'فتح جلسة النقل'),true,{...options,step:'فتح جلسة النقل'}));let offset=Number(opened.offset);if(!Number.isInteger(offset)||offset<0||offset>data.length)throw Error('موضع استكمال الرفع غير صالح.');
   const chunkSize=Math.min(32768,Math.max(1024,Number(opened.chunkBytes||cap.chunkBytes)||65536));
   while(offset<data.length){progress('رفع تغييرات المدرسة '+Math.floor(offset*100/data.length)+'٪',{phase:'upload',completed:offset,total:data.length},options[progressContextKey730]);const end=Math.min(offset+chunkSize,data.length),chunk=b64(data.subarray(offset,end)),chunkBody={action:'transfer_chunk',schoolId:body.schoolId,transferId:upload.id,transferSecret:upload.secret,offset,chunk};const part=checked(await retry(()=>boundedRaw(raw,endpoint,chunkBody,options,'حفظ جزء البيانات'),true,{...options,step:'حفظ الجزء'}));if(part.offset!==end)throw Error('لم يصل تأكيد جزء المزامنة.');offset=end;}
   delete send.database;send.transferId=upload.id;send.transferSecret=upload.secret;
  }
 }
 progress(writes.has(action)?'بانتظار اعتماد التغييرات من الخادم…':'جارٍ استقبال تأكيد الخدمة…',{phase:'acknowledgement',action},options[progressContextKey730]);
 const result=checked(await retry(()=>bounded(endpoint,send,options,writes.has(action)?'اعتماد التغييرات':'استقبال تأكيد الخدمة'),readonly.has(action)||(writes.has(action)&&!['register_school','sync_push'].includes(action))||action==='portal_sync',{...options,step:'تأكيد العملية'}));
 const out=await collect(endpoint,body,result,raw,options);progress('اكتمل النقل والتحقق من استجابة الخادم',{phase:'complete',action},options[progressContextKey730]);return out;
}
async function request(endpoint,body,raw,options={}){
 options={...options,[progressContextKey730]:progressContext730()};
 const E=w.SchoolSyncEndpoint||(typeof require==='function'?require('./sync-endpoint.js'):null);if(E)endpoint=E.normalize(endpoint);
 const context=lateRecoveryActions403.has(String(body?.action||''))?transportContext467():null,send=raw;
 // Keep the native gate until send settles, while preventing a later retry or
 // download part from using a workspace that has already been left.
 raw=async(ep,packet)=>{assertTransport467(context);let result;try{result=await send(ep,packet);}catch(error){assertTransport467(context);throw error;}assertTransport467(context);return result;};
 const key=requestScope352(endpoint,body),now=(options.now||Date.now)(),blocked=cooldowns352.get(key);
 if(blocked&&blocked.until>now){const error=Object.assign(Error(blocked.message),{code:blocked.code,status:blocked.status,details:{...blocked.details,retryAfterMs:blocked.until-now}});throw error;}
 cooldowns352.delete(key);
 try{const result=await requestCore352(endpoint,body,raw,options);assertTransport467(context);const grant=grant375(result,endpoint,body);if(grant)result.managerConnection375=grant;return result;}
 catch(error){
  assertTransport467(context);
  const code=String(error?.code||error?.details?.code||''),status=Number(error?.status||error?.details?.httpStatus||0);
  if(['SCHOOL_TOKEN_INVALID','SCHOOL_ADMIN_KEY_INVALID','SCHOOL_ADMIN_KEY_REQUIRED'].includes(code)){const result=await renewManager375(endpoint,body,raw,options,error);assertTransport467(context);return result;}
  // Preserve the refusal and guards, but prevent legacy callers from flooding
  // either backend. Real field conflicts still use their existing recovery path.
  if(code==='ACTION_NOT_PORTED'||status===409&&!/CONFLICT|OPERATION_VALIDATION/.test(code)){
   cooldowns352.set(key,{until:(options.now||Date.now)()+60000,message:error.message,code,status,details:error.details});
   if(cooldowns352.size>24)cooldowns352.delete(cooldowns352.keys().next().value);
  }
  throw error;
 }
}
return{request,retry,transient,boundedRaw,observe,service,rememberManager375,clear:()=>{capabilities.clear();uploads.clear();services.clear();cooldowns352.clear();}};
});
