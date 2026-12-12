/* Per-school connection identity. No password is stored in this profile. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSyncProfileCore=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
// Normalize presentation-only school-code characters, never account passwords.
function schoolCode(value){return String(value??'').normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g,'').trim().replace(/[\u2010-\u2015\u2212\ufe63\uff0d]/g,'-').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).toUpperCase();}
const str=x=>String(x??'').trim(),schoolValid=x=>/^SCH-[A-Z2-9]{6,24}$/.test(schoolCode(x)),tokenValid=x=>str(x).length>=10&&!/^CHANGE[-_ ]?ME/i.test(str(x));
function generatedSchoolCode488(){const source=typeof window!=='undefined'?window.crypto:globalThis.crypto;if(!source?.getRandomValues)throw Error('مولّد الرموز الآمن غير متاح؛ لم تُنشأ هوية بديلة.');const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return 'SCH-'+Array.from(source.getRandomValues(new Uint8Array(24)),b=>alphabet[b&31]).join('');}
function registered(db){return db?.v12?.tenant?.registered===true;}
function linked(db){return !!(registered(db)||db?.settings?.workspaceOfficialAuthenticated||db?.settings?.offlineAccount?.username);}
// A first-registration receipt is an identity anchor, not permission to
// recreate the school. Recover only the recorded endpoint if all live
// connection mirrors are empty; never choose a different server.
function pendingBinding613(db){const s=db?.settings||{},state=s.setupRegistration323;if(registered(db)||s.localRestoreAwaitingSyncSetup)return false;
 // A legacy, foreign intent-only hint is not an in-flight creation receipt.
 // Fail closed for any actual attempt metadata, missing identity or same-school intent.
 const id=schoolCode(s.schoolCode||s.syncV6?.schoolId||db?.v12?.tenant?.schoolId);
 const foreignIntentOnly=state?.hostedIntent496===true&&schoolValid(id)&&schoolValid(state.schoolId)&&schoolCode(state.schoolId)!==id&&Object.keys(state).every(k=>['endpoint','schoolId','hostedIntent496'].includes(k));
 return !!s.setupRegistrationReceipt||!!state&&!foreignIntentOnly&&!(state.phase==='CreationBlocked'&&state.spaceCreated!==true);}
function pendingOrigin613(db){
 const s=db?.settings||{},v=s.syncV6||{},t=db?.v12?.tenant||{};
 if(!pendingBinding613(db))return '';
 const id=schoolCode(s.schoolCode||v.schoolId||t.schoolId),states=[s.setupRegistration323,s.setupRegistrationReceipt].filter(Boolean);
 if(!schoolValid(id)||!states.length||states.some(x=>schoolCode(x.schoolId)!==id||!str(x.endpoint)))return '';
 const origins=[...new Set(states.map(x=>canonical(x.endpoint)))];
 if(origins.length!==1)return '';try{const u=new URL(origins[0]);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.search?origins[0]:'';}catch{return '';}
}
function config(db){const s=db?.settings||{},v=s.syncV6||{},t=db?.v12?.tenant||{};return{endpoint:str(s.syncUrl||s.syncApiUrl||v.endpoint||t.endpoint||pendingOrigin613(db)),schoolId:str(s.schoolCode||v.schoolId||t.schoolId),token:str(s.syncToken||v.token||t.token)};}
// The endpoint remains the historical identity; no second sender or stored mode.
const Provider412=typeof window!=='undefined'?window.SchoolSyncProvider412:require('./sync-provider-core412.js');
function connectionType352(endpoint){return Provider412.kind(endpoint);}
function connectionLabel412(endpoint){return Provider412.label(connectionType352(endpoint));}
function connectionDraft352(type,current){return Provider412.draft(type,current);}
function connectionEndpoint352(value,type,normalize){return Provider412.normalize(value,type,normalize);}
function validate(input,normalize,allowMissingToken=false){const p={endpoint:normalize(input.endpoint),schoolId:schoolCode(input.schoolId),token:str(input.token)};if(!schoolValid(p.schoolId))throw Error('رمز المدرسة يجب أن يبدأ SCH- ويحتوي من 6 إلى 24 حرفاً إنجليزياً أو رقماً من 2 إلى 9 دون شرطات داخلية، وفق خدمة المزامنة الحالية.');if(!tokenValid(p.token)&&!(allowMissingToken&&p.token===''))throw Error('رمز الأمان الخاص بهذه المدرسة يجب أن يكون 10 خانات على الأقل، وليس رمزاً افتراضياً.');return p;}
function localProfile387(db,input,normalize){
 if(str(input.endpoint))return validate(input,normalize,linked(db)&&!config(db).token);
 if(linked(db)||db?.settings?.setupRegistration323||db?.settings?.setupRegistrationReceipt||db?.settings?.localRestoreAwaitingSyncSetup)throw Error('لا يمكن إزالة رابط مدرسة مرتبطة أو مساحة تنتظر التأكيد.');
 return validate(input,()=>'',false);
}
function canonical(value){const text=str(value);if(!text)return '';try{if(Provider412.kind(text)==='supabase')return Provider412.normalize(text,'supabase',v=>v);const u=new URL(/^https?:\/\//i.test(text)?text:'https://'+text);if(u.pathname==='/'||u.pathname==='')u.pathname='/School_Sync_API_v13_9_3.php';else if(u.pathname.endsWith('/'))u.pathname+='School_Sync_API_v13_9_3.php';return u.href;}catch{return text;}}
// A fresh desktop installation keeps the paired LAN origin for the Outbox.
function setupOrigin746(db,next,marker,epoch){
 const profile=marker?.profile;
 if(!next.endpoint||!profile?.privateEndpoint||!profile.localEndpoint||marker.protocol!==1||epoch==null||marker.workspaceEpoch!==epoch||
    schoolCode(marker.schoolId)!==next.schoolId||schoolCode(profile.schoolId)!==next.schoolId||canonical(next.endpoint)!==canonical(profile.privateEndpoint))return next.endpoint;
 if(linked(db)||db?.settings?.localRestoreAwaitingSyncSetup)return next.endpoint;
 // A saved receipt/attempt or outstanding journal keeps its original binding.
 if(pendingBinding613(db))return pendingOrigin613(db)===canonical(profile.localEndpoint)?profile.localEndpoint:next.endpoint;
 const journal=db?._localSyncAck317;
 if(config(db).endpoint&&canonical(config(db).endpoint)===canonical(next.endpoint)&&(journal?.operations?.some(o=>!['Acknowledged','Skipped'].includes(o.status))||journal?.groups?.some(g=>!g.completed)))return next.endpoint;
 return profile.localEndpoint;
}
// Saved journals remain bound to one destination. Do not map a different
// path, school, proxy alias, port or hosted service to the current school.
function sameDestination768(left,right){
 if(left===right)return true;
 try{
  const a=new URL(left),b=new URL(right);
  return a.protocol==='https:'&&!a.username&&!a.password&&!a.hash&&a.href===b.href&&canonical(left)===canonical(right);
 }catch{return false;}
}
function equivalent(a,b){return canonical(a.endpoint)===canonical(b.endpoint)&&str(a.schoolId).toUpperCase()===str(b.schoolId).toUpperCase()&&str(a.token)===str(b.token);}
function assertUpdate(db,next){const old=config(db),origin=pendingOrigin613(db);
 if(pendingBinding613(db)){
  if(!origin||canonical(next.endpoint)!==origin||schoolCode(next.schoolId)!==schoolCode(old.schoolId)||str(next.token)!==str(old.token))throw Object.assign(Error('توجد محاولة إنشاء محفوظة. أكمل تأكيد المدرسة على رابطها ورمزها الأصليين؛ لم تُغيّر بياناتها أو إيصالها.'),{code:'REGISTRATION_ORIGIN_PENDING613'});
 }
 if(linked(db)&&!db?.settings?.localRestoreAwaitingSyncSetup&&(next.schoolId!==old.schoolId||next.token!==old.token))throw Error('هذه مدرسة مرتبطة. تغيير رمز المدرسة أو الأمان يحتاج عملية تغيير معتمدة على خادمها، وليس استبدالهما ببيانات مدرسة أخرى.');
 if(canonical(old.endpoint)!==canonical(next.endpoint)&&old.endpoint){
  const journal=db?._localSyncAck317;
  if(journal?.operations?.some(o=>!['Acknowledged','Skipped'].includes(o.status))||journal?.groups?.some(g=>!g.completed))throw Error('توجد عمليات محفوظة على الرابط الحالي. أكمل إقراراتها قبل تغيير خدمة الاتصال؛ لم تتغير البيانات أو أصول العمليات.');
  if(registered(db)&&connectionType352(old.endpoint)!==connectionType352(next.endpoint))throw Error('المدرسة مرتبطة بالخدمة الحالية. اختيار الخدمة الثانية لا ينقل بياناتها أو إقراراتها؛ يلزم نقل متحقق للمدرسة قبل تغيير النوع.');
 }
 return true;}
function apply(db,next,auto){const previous=config(db),s=db.settings||(db.settings={});Object.assign(s,{syncUrl:next.endpoint,syncApiUrl:next.endpoint,schoolCode:next.schoolId,fixedSchoolCode:next.schoolId,syncToken:next.token,fixedSecurityCode:next.token,autoSync:!!auto,syncEnabled:!!auto,syncPolicyConfigured:true});s.syncV6={...(s.syncV6||{}),endpoint:next.endpoint,schoolId:next.schoolId,token:next.token,enabled:!!auto,autoAfterSave:!!auto,autoOnLogin:!!auto};db.v12=db.v12||{};db.v12.tenant={...(db.v12.tenant||{}),endpoint:next.endpoint,schoolId:next.schoolId,token:next.token};if(!equivalent(previous,next)){delete s.syncValidatedAt;delete s.syncValidatedEndpoint;}return next;}
function assertResponse(out,expected){const data=out?.serverDatabase||out?.database||out?.data;if(!data&&!out?.schoolId)return true;const ids=[out?.schoolId,data?.settings?.schoolCode,data?.settings?.syncV6?.schoolId,data?.v12?.tenant?.schoolId].filter(Boolean).map(str);if(expected?.schoolId&&ids.some(x=>x!==str(expected.schoolId))){const e=Error('استجابة المزامنة تخص مدرسة مختلفة. لم تُستبدل بيانات المدرسة أو رموزها.');e.code='SCHOOL_ID_MISMATCH';throw e;}return true;}
function ready(db){const p=config(db);return registered(db)&&/^https:\/\//i.test(p.endpoint)&&schoolValid(p.schoolId);}
function loginToken(result,previous){const verified=result?.verifiedSchoolKey425;if(verified&&result?.adminKeyVerified===true&&result?.syncAuthorized===true&&verified.schoolId===result.schoolId&&verified.endpoint===result.endpoint&&tokenValid(verified.token))return str(verified.token);if(result?.managerConnection375){const g=result.managerConnection375;return result.adminKeyVerified===true&&result.syncAuthorized===true&&g.schoolId===result.schoolId&&g.endpoint===result.endpoint&&previous?.schoolId===g.schoolId&&previous?.endpoint===g.endpoint&&tokenValid(previous.token)?str(previous.token):'';}const data=result?.database||result?.data||{},set=data.settings||{},sid=str(result?.schoolId||set.schoolCode||data.v12?.tenant?.schoolId);return str(result?.token||result?.securityToken||set.syncToken||set.syncV6?.token||data.v12?.tenant?.token||(sid&&sid===str(previous?.schoolId)?previous?.token:''));}
return{schoolCode,setupOrigin746,pendingBinding613,pendingOrigin613,generatedSchoolCode488,connectionType352,connectionLabel412,connectionDraft352,connectionEndpoint352,localProfile387,loginToken,config,validate,registered,linked,equivalent,sameDestination768,assertUpdate,apply,assertResponse,ready,schoolValid,tokenValid};});
