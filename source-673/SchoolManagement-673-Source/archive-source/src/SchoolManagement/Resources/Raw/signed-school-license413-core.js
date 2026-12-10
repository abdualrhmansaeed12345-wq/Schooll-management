/* Public verification only. Signing keys never belong in Windows/Android school clients. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSignedLicense413=api;})(typeof window!=='undefined'?window:globalThis,function(root){
'use strict';
const verified=new Map(),clocks=new Map(),canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const text=x=>String(x??'').trim(),APP='INTEGRATED-SCHOOL-MANAGEMENT',NEW_KEY='SCH-OWNER-RSA-2026-10-413';
const error=(code,message)=>{throw Object.assign(Error(message),{code});};
function decode(value){if(!/^[A-Za-z0-9_-]+$/.test(value))error('LICENSE_ENCODING','ترميز كود التفعيل غير صحيح.');const s=value.replace(/-/g,'+').replace(/_/g,'/');try{return Uint8Array.from(atob(s+'='.repeat((4-s.length%4)%4)),x=>x.charCodeAt(0));}catch{error('LICENSE_ENCODING','ترميز كود التفعيل غير مكتمل.');}}
function expiry(payload,now){if(payload.expiresAt==null||payload.expiresAt==='')return false;const at=Date.parse(payload.expiresAt);if(!Number.isFinite(at))error('LICENSE_EXPIRY','تاريخ انتهاء الترخيص غير صالح.');return at<=now;}
async function verify(code,{keys,schoolId,deviceCode='',requireDevice=true,now=Date.now(),crypto=root.crypto}={}){
 if(!Number.isFinite(now))error('LICENSE_CLOCK','ساعة التحقق من التفعيل غير صالحة.');
 const clean=text(code).replace(/\s+/g,'');if(clean.length>16384)error('LICENSE_SIZE','كود التفعيل أطول من الحد المسموح.');
 const parts=clean.split('.');if(parts.length!==3||parts[0]!=='SCHL1')error('LICENSE_FORMAT','ألصق كود التفعيل الذي يبدأ SCHL1، وليس رمز الطلب SREQ1.');
 const bytes=decode(parts[1]),signature=decode(parts[2]);if(bytes.length>8192||signature.length<256||signature.length>512)error('LICENSE_SIZE','حجم الترخيص أو توقيعه غير صالح.');
 let p;try{p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{error('LICENSE_PAYLOAD','بيانات كود التفعيل غير صالحة.');}
 if(!p||Array.isArray(p)||p.appId!==APP||!keys||!Object.hasOwn(keys,p.keyId))error('LICENSE_KEY','هذا الكود ليس صادراً بمفتاح معتمد لهذا النظام.');
 if(!crypto?.subtle)error('LICENSE_CRYPTO','التحقق الآمن غير متاح على هذا الجهاز.');
 const key=await crypto.subtle.importKey('jwk',keys[p.keyId],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify({name:'RSASSA-PKCS1-v1_5'},key,signature,bytes))error('LICENSE_SIGNATURE','توقيع كود التفعيل غير صحيح.');
 const school=text(schoolId).toUpperCase(),target=text(p.schoolId).toUpperCase();
 if(!/^SCH-[A-Z2-9]{6,24}$/.test(school))error('LICENSE_SCHOOL','أكمل إعداد رمز المدرسة محلياً قبل التفعيل.');
 if(target&&target!==school)error('LICENSE_OTHER_SCHOOL','كود التفعيل صادر لمدرسة أخرى.');
 const portable=p.keyId===NEW_KEY&&p.scope==='school'&&p.version===3;
 if(portable&&(!target||!/^LIC413-[a-f0-9]{32}$/.test(p.licenseId||'')))error('LICENSE_SCOPE','هوية ترخيص المدرسة غير مكتملة.');
 if(!portable&&(requireDevice||!target)&&text(p.deviceCode)!==text(deviceCode))error('LICENSE_OTHER_DEVICE','هذا الترخيص القديم خاص بجهاز آخر. اطلب ترخيص المدرسة المشترك.');
 now=effectiveNow(school,now);
 if(expiry(p,now))error('LICENSE_EXPIRED','انتهت مدة كود التفعيل.');
 const max=p.maxOperations==null?0:Number(p.maxOperations);if(!Number.isSafeInteger(max)||max<0||max>1000000000)error('LICENSE_LIMIT','حصة الترخيص غير صالحة.');
 if(p.issuedAt&&(!Number.isFinite(Date.parse(p.issuedAt))||Date.parse(p.issuedAt)>now+86400000))error('LICENSE_CLOCK','تاريخ الترخيص غير متوافق مع ساعة الجهاز.');
 const value={code:clean,payload:p},cacheKey=clean+'|'+school,previous=verified.get(cacheKey),payloadText=JSON.stringify(canonical(p));if(previous&&previous.payload===payloadText){previous.last=Math.max(previous.last,now);}else verified.set(cacheKey,{payload:payloadText,wall:now,steady:steadyNow(),last:now});while(verified.size>32)verified.delete(verified.keys().next().value);return value;
}
function steadyNow(){const value=root.performance?.now?.();return Number.isFinite(value)?value:null;}
function effectiveNow(school,now){
 const clock=clocks.get(school);if(!clock)return now;
 if(clock.blocked)error('LICENSE_CLOCK_ROLLBACK','اضبط تاريخ ووقت الجهاز الصحيحين ثم أعد التحقق من التفعيل.');
 const tick=steadyNow(),elapsed=tick!==null&&clock.steady!==null?Math.max(0,tick-clock.steady):0;
 return clock.last=Math.max(now,clock.last,clock.wall+elapsed);
}
function observeClock(schoolId,now){
 if(!Number.isFinite(now))return;
 const school=text(schoolId).toUpperCase(),prior=clocks.get(school),tick=steadyNow();
 const elapsed=prior&&tick!==null&&prior.steady!==null?Math.max(0,tick-prior.steady):0;
 const wall=Math.max(now,prior?.last??now,(prior?.wall??now)+elapsed);
 clocks.set(school,{wall,steady:tick,last:wall,blocked:false});while(clocks.size>64)clocks.delete(clocks.keys().next().value);
}
function isVerified(license,schoolId,now){
 try{
  const code=text(license?.code),school=text(schoolId).toUpperCase(),proof=verified.get(code+'|'+school);
  if(!proof||proof.payload!==JSON.stringify(canonical(license.payload)))return false;
  // The default runtime path cannot extend a licence by moving the wall clock
  // backwards while the page is open. Explicit instants support deterministic QA.
  if(now===undefined){const tick=steadyNow(),elapsed=tick!==null&&proof.steady!==null?Math.max(0,tick-proof.steady):0;now=Math.max(Date.now(),proof.last,proof.wall+elapsed);proof.last=now;}
  now=effectiveNow(school,now);
  return Number.isFinite(now)&&!expiry(license.payload,now);
 }catch{return false;}
}
function invalidate(schoolId,reason){const school=text(schoolId).toUpperCase(),suffix='|'+school;for(const key of verified.keys())if(key.endsWith(suffix))verified.delete(key);if(reason==='LICENSE_CLOCK_ROLLBACK'){const previous=clocks.get(school);clocks.set(school,{wall:previous?.wall??0,steady:previous?.steady??steadyNow(),last:previous?.last??0,blocked:true});}}
return {verify,isVerified,invalidate,observeClock,appId:APP,newKeyId:NEW_KEY};
});
