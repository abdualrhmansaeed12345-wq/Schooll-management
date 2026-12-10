/* Signed grants, stored separately from business data, revisions and pending operations. */
(function(w,factory){const api=factory(w);if(typeof module==='object'&&module.exports)module.exports=api;else w.SchoolLocalGrant417=api;})(typeof window!=='undefined'?window:globalThis,function(w){
'use strict';
const cache=new Map(),reads=new Map(),pending=new Map(),clockChecks=new Map(),clockNotices=new Map(),licenseStates=new Map(),text=x=>String(x??'').trim(),school=()=>text(w.schoolV9ScopedSchoolId?.()||w.db?.settings?.schoolCode).toUpperCase();
const fail=(code,message)=>{throw Object.assign(Error(message),{code});};
function sameSession(id){const data=w.db,actor=w.currentUser,epoch=w.__workspaceEpoch;return()=>school()===id&&w.db===data&&w.currentUser===actor&&w.__workspaceEpoch===epoch;}
function nativePending(id){return Array.from(pending.values()).some(request=>request.schoolId===id);}
async function verified(code,id,checkedAtUtc){const checked=Date.parse(checkedAtUtc),now=Number.isFinite(checked)?Math.max(Date.now(),checked):Date.now();const key=w.SchoolOwnerLicensePublic413;if(!key||!w.SchoolSignedLicense413)fail('LICENSE_MODULE_MISSING','وحدة التفعيل غير جاهزة.');const out=await w.SchoolSignedLicense413.verify(code,{keys:{[key.keyId]:key.jwk},schoolId:id,deviceCode:'',requireDevice:false,now,crypto:w.crypto});if(out.payload.scope!=='school'||out.payload.version!==3||Number(out.payload.maxOperations)!==0)fail('LICENSE_PORTABLE_REQUIRED','اطلب من المالك كود تفعيل المدرسة المشترك دون حصة إضافية.');return out;}
function native(request){return new Promise((resolve,reject)=>{
 clockChecks.set(request.schoolId,w.performance?.now?.()??Date.now());while(clockChecks.size>64)clockChecks.delete(clockChecks.keys().next().value);
 const id='LG417-'+Array.from(w.crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
 const timer=setTimeout(()=>{pending.delete(id);if(w.__schoolLicenseRequests417)delete w.__schoolLicenseRequests417[id];reject(Object.assign(Error('لم يصل تأكيد حفظ كود التفعيل. أعد التحقق؛ لم تُغيّر بيانات المدرسة.'),{code:'LICENSE_SAVE_UNCONFIRMED'}));},15000);
 pending.set(id,{resolve,reject,timer,schoolId:request.schoolId,action:request.action,same:sameSession(request.schoolId)});(w.__schoolLicenseRequests417??={})[id]=request;
 try{const command='schoolapp://school-license417?id='+encodeURIComponent(id)+'&epoch='+encodeURIComponent(w.__workspaceEpoch||'');if(typeof w.schoolAppNavigate==='function'){if(w.schoolAppNavigate(command)!==true)fail('LICENSE_BRIDGE_UNAVAILABLE','جسر حفظ التفعيل غير جاهز؛ أعد فتح التطبيق دون مسح بياناته.');}else w.location.href=command;}catch(error){clearTimeout(timer);pending.delete(id);delete w.__schoolLicenseRequests417[id];reject(error);}
});}
function receive(id,result){
 const request=pending.get(id);if(!request)return;pending.delete(id);clearTimeout(request.timer);if(w.__schoolLicenseRequests417)delete w.__schoolLicenseRequests417[id];
 // A delayed reply belongs to the document, database and actor that requested it.
 // Reject a different school before its clock can affect this school's watermark.
 if(!request.same()){request.reject(Object.assign(Error('تغيرت جلسة المدرسة أثناء التحقق من التفعيل.'),{code:'SESSION_CHANGED'}));return;}
 if(result?.schoolId!==request.schoolId&&(result?.ok!==false||result.schoolId!=null)){request.reject(Object.assign(Error('لم يتأكد حفظ التفعيل للمدرسة الصحيحة.'),{code:'LICENSE_SAVE_REJECTED'}));return;}
 if(['read','install','cache'].includes(request.action))rememberState(request.schoolId,result);
 const checked=Date.parse(result?.checkedAtUtc);if(Number.isFinite(checked))w.SchoolSignedLicense413?.observeClock?.(request.schoolId,checked);
 if(result?.ok!==true){cache.delete(request.schoolId);w.SchoolSignedLicense413?.invalidate?.(request.schoolId,result?.code);request.reject(Object.assign(Error(result?.message||'لم يتأكد حفظ التفعيل للمدرسة الصحيحة.'),{code:result?.code==='LICENSE_CLOCK_ROLLBACK'?'LICENSE_CLOCK_ROLLBACK':'LICENSE_SAVE_REJECTED'}));return;}request.resolve(result);
}
function rememberState(id,out){
 const prior=licenseStates.get(id),matches=out?.schoolId===id,confirmed=typeof out?.hasStoredGrant==='boolean'&&(matches||out?.ok===false)||out?.ok===true&&matches&&typeof out.code==='string';
 // Missing/failed native confirmation cannot clear a clock fault. A confirmed
 // protected time still permits expiry/signature failures to report their own cause.
 const clockStillBlocked=prior?.reason==='LICENSE_CLOCK_ROLLBACK'&&!Number.isFinite(Date.parse(out?.checkedAtUtc));
 licenseStates.set(id,{checked:confirmed,hasStoredGrant:prior?.hasStoredGrant===true||out?.hasStoredGrant===true||out?.ok===true&&matches&&!!out.code,rejected:out?.ok!==true||!matches,reason:clockStillBlocked?'LICENSE_CLOCK_ROLLBACK':out?.code||''});while(licenseStates.size>64)licenseStates.delete(licenseStates.keys().next().value);
}
function status(id=school()){
 id=text(id).toUpperCase();let state=licenseStates.get(id);const tick=w.performance?.now?.()??Date.now(),last=clockChecks.get(id);
 // A checked-but-rejected clock is retryable: correcting Windows/Android time
 // must not require a new document. Status/focus events share the same 30s gate.
 if(w.__schoolNativeHost===true&&/^SCH-[A-Z2-9]{6,24}$/.test(id)&&(!state?.checked||state?.reason==='LICENSE_CLOCK_ROLLBACK')&&!reads.has(id)&&!nativePending(id)&&(last===undefined||tick<last||tick-last>=30000))void restore(id);
 const active=!!current(id);state=licenseStates.get(id);
 return{pending:w.__schoolNativeHost===true&&!state?.checked,hasStoredGrant:state?.hasStoredGrant===true,blocked:state?.rejected===true||state?.hasStoredGrant===true&&!active,clockBlocked:state?.reason==='LICENSE_CLOCK_ROLLBACK'};
}
async function store(request){
 if(w.__schoolNativeHost===true)return native(request);
 const key='school.signed.grant417.'+request.schoolId;
 if(request.action==='install'||request.action==='cache'){
  let code=request.code;const old=w.localStorage.getItem(key);
  if(old){try{const prior=await verified(old,request.schoolId),next=await verified(code,request.schoolId);if(Date.parse(prior.payload.issuedAt)>=Date.parse(next.payload.issuedAt))code=prior.code;}catch(error){if(error.code==='LICENSE_MODULE_MISSING')throw error;}}
  w.localStorage.setItem(key,code);if(w.localStorage.getItem(key)!==code)fail('LICENSE_SAVE_REJECTED','تعذر حفظ كود التفعيل.');
 }
 return{ok:true,schoolId:request.schoolId,code:w.localStorage.getItem(key)||''};
}
function current(id=school()){
 id=text(id).toUpperCase();const grant=cache.get(id);
 // Refresh the protected high-water clock during use, without blocking business
 // saves or sending any network request. Concurrent restores share one promise.
 if(grant&&w.__schoolNativeHost===true&&!reads.has(id)&&!nativePending(id)){
  const tick=w.performance?.now?.()??Date.now(),last=clockChecks.get(id);
  if(last===undefined||tick<last||tick-last>=60000){clockChecks.set(id,tick);void restore(id);}
 }
 return grant&&w.SchoolSignedLicense413?.isVerified(grant,id)?grant:null;
}
async function restore(id=school()){
 id=text(id).toUpperCase();if(!/^SCH-[A-Z2-9]{6,24}$/.test(id))return false;
 if(reads.has(id))return reads.get(id);
 if(nativePending(id))return false;
 const same=sameSession(id),wasUnchecked=!licenseStates.get(id)?.checked,wasClockBlocked=licenseStates.get(id)?.reason==='LICENSE_CLOCK_ROLLBACK';if(!same())return false;
 const task=(async()=>{try{const out=await store({action:'read',schoolId:id});if(!same())return false;rememberState(id,out);if(!out.code){cache.delete(id);return false;}const grant=await verified(out.code,id,out.checkedAtUtc);if(!same())return false;cache.set(id,{...grant,scope:'school-local417'});clockNotices.delete(id);return true;}catch(error){if(!same())return false;cache.delete(id);const prior=licenseStates.get(id),reason=prior?.reason==='LICENSE_CLOCK_ROLLBACK'?'LICENSE_CLOCK_ROLLBACK':error.code||'LICENSE_SAVE_REJECTED';licenseStates.set(id,{...prior,rejected:true,reason});if(error.code==='LICENSE_CLOCK_ROLLBACK'&&!clockNotices.has(id)){clockNotices.set(id,true);w.schoolV9Toast?.(error.message);}w.console?.debug?.('LOCAL_LICENSE417_RECHECK',error.code||'NOT_AVAILABLE');return false;}})();reads.set(id,task);try{return await task;}finally{
  if(reads.get(id)===task)reads.delete(id);
  if(same()&&(wasUnchecked&&licenseStates.get(id)?.checked||wasClockBlocked&&licenseStates.get(id)?.reason!=='LICENSE_CLOCK_ROLLBACK')){w.schoolV9RefreshLicenseUi?.();w.SchoolOnlineActivation299?.refreshVisibleStatus?.();}
 }
}
async function install(code){
 const id=school(),data=w.db,actor=w.currentUser;
 const same=()=>school()===id&&w.db===data&&w.currentUser===actor&&!!actor&&actor.active!==false&&!actor.deletedAt&&w.schoolV9ActivationManager?.(actor);
 if(!same()||w.SchoolEntryIsolation?.demo||data?.settings?.demoOffline)fail('LICENSE_MANAGER_REQUIRED','التفعيل متاح لمدير المدرسة الفعلي فقط.');
 const grant=await verified(code,id);if(!same())fail('SESSION_CHANGED','تغيرت جلسة المدرسة أثناء التفعيل.');
 const out=await store({action:'install',schoolId:id,code:grant.code});if(!same())fail('SESSION_CHANGED','حُفظ الكود لمساحته الأصلية؛ تغيرت الجلسة الحالية.');
 const saved=await verified(out.code,id,out.checkedAtUtc);if(!same())fail('SESSION_CHANGED','تغيرت الجلسة أثناء تأكيد التفعيل.');
 const savedAt=Date.parse(saved.payload.issuedAt),proposedAt=Date.parse(grant.payload.issuedAt);
 if(saved.code!==grant.code&&(!Number.isFinite(savedAt)||!Number.isFinite(proposedAt)||savedAt<proposedAt))fail('LICENSE_SAVE_UNCONFIRMED','كود التفعيل المحفوظ أقدم من الكود المطلوب أو تاريخه غير صالح.');
 rememberState(id,{ok:true,schoolId:id,code:saved.code});cache.set(id,{...saved,scope:'school-local417'});w.schoolV9RefreshLicenseUi?.();return true;
}
async function cacheFromCloud(code,id){
 const data=w.db;id=text(id).toUpperCase();if(school()!==id)fail('SESSION_CHANGED','تغيرت المدرسة أثناء تنزيل التفعيل.');
 const grant=await verified(code,id);if(w.db!==data||school()!==id)fail('SESSION_CHANGED','تغيرت مساحة المدرسة.');
 const out=await store({action:'cache',schoolId:id,code:grant.code});const saved=await verified(out.code,id,out.checkedAtUtc);
 if(w.db!==data||school()!==id)fail('SESSION_CHANGED','حُفظ التفعيل لمساحته الأصلية فقط.');
 rememberState(id,{ok:true,schoolId:id,code:saved.code});cache.set(id,{...saved,scope:'school-local417'});w.schoolV9RefreshLicenseUi?.();return saved;
}
function clockManager476(){
 const id=school(),data=w.db,actor=w.currentUser;
 const same=()=>school()===id&&w.db===data&&w.currentUser===actor&&!!actor&&actor.active!==false&&!actor.deletedAt&&w.schoolV9ActivationManager?.(actor);
 if(w.__schoolNativeHost!==true)fail('LICENSE_NATIVE_REQUIRED','تصحيح وقت التفعيل متاح داخل التطبيق المثبت فقط.');
 if(!same()||w.SchoolEntryIsolation?.demo||data?.settings?.demoOffline||!/^SCH-[A-Z2-9]{6,24}$/.test(id))fail('LICENSE_MANAGER_REQUIRED','تصحيح وقت التفعيل متاح لمدير المدرسة الفعلي فقط.');
 return{id,same};
}
async function requestClockRepair(){
 const session=clockManager476(),out=await native({action:'clock-request',schoolId:session.id});
 if(!session.same())fail('SESSION_CHANGED','تغيرت جلسة المدرسة أثناء إعداد طلب تصحيح الوقت.');
 if(!/^SDEV476\.[A-Za-z0-9_-]+$/.test(text(out.clockRepairRequest)))fail('LICENSE_SAVE_UNCONFIRMED','لم يتأكد إنشاء طلب تصحيح الوقت المحمي.');
 return text(out.clockRepairRequest);
}
async function requestClockRepairUi(){
 try{const request=await requestClockRepair(),el=w.document?.getElementById('clock476Request');if(el){el.hidden=false;el.value=request;}if(typeof w.schoolV9CopyText==='function')await w.schoolV9CopyText(request);w.schoolV9Toast?.('طلب تصحيح الوقت جاهز. أرسله إلى إدارة النظام وألصق تصريحها في حقل كود التفعيل.');return request;}
 catch(error){w.schoolV9Toast?.(error.message||'تعذر إنشاء طلب تصحيح الوقت.');return false;}
}
async function repairClock(code){
 const session=clockManager476();code=text(code).replace(/\s+/g,'');
 if(code.length>20000||!/^SCHD476\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(code))fail('LICENSE_REPAIR_REQUIRED','ألصق تصريح تصحيح الوقت الموقّع من إدارة النظام.');
 const out=await native({action:'clock-repair',schoolId:session.id,code});
 if(!session.same())fail('SESSION_CHANGED','حُفظ التصحيح لمساحته الأصلية؛ تغيرت الجلسة الحالية.');
 if(out.clockRepaired!==true)fail('LICENSE_SAVE_UNCONFIRMED','لم يتأكد حفظ تصحيح الوقت على الجهاز.');
 cache.delete(session.id);clockNotices.delete(session.id);return true;
 // The caller reloads the app document. No public JavaScript clock-reset API is
 // exposed; the protected native record stays authoritative on the next read.
}
function recheckOnResume(){if(w.__schoolNativeHost===true&&w.document?.visibilityState!=='hidden')status();}
w.addEventListener?.('focus',recheckOnResume);w.document?.addEventListener?.('visibilitychange',recheckOnResume);
return{current,status,restore,install,receive,cacheFromCloud,requestClockRepair,requestClockRepairUi,repairClock};
});
