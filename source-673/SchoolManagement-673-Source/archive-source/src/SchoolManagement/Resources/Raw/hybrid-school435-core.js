/* Public connection metadata and local-workspace policy. No passwords or server secrets. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolHybridCore435=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const fail=(code,message)=>{throw Object.assign(Error(message),{code});};
const text=v=>String(v??'').trim(),school=id=>/^SCH-[A-Z2-9]{6,24}$/.test(text(id));
function privateIPv4(host){if(!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host))return false;const p=host.split('.').map(Number);return p.every(n=>n>=0&&n<=255)&&(p[0]===10||p[0]===172&&p[1]>=16&&p[1]<=31||p[0]===192&&p[1]===168);}
function overlayIPv4(host){const p=host.split('.').map(Number);return privateIPv4(host)||/^100\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)&&p.every(n=>n<=255)&&p[1]>=64&&p[1]<=127;}
function url(value,kind,id){
 const original=text(value);let u;try{u=new URL(original);}catch{fail('HYBRID_ENDPOINT_INVALID','عنوان خدمة المدرسة غير صالح.');}
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(original))fail('HYBRID_HTTPS_REQUIRED','يلزم عنوان HTTPS دون أسرار أو معاملات.');
 if(kind==='local'&&(!privateIPv4(u.hostname)||!u.port||u.pathname!=='/api/sync'))fail('HYBRID_LOCAL_ENDPOINT_INVALID','العنوان المحلي يجب أن يكون IPv4 خاصًا ومنفذًا محددًا ومسار /api/sync.');
 if(kind==='private'&&(!overlayIPv4(u.hostname)||!u.port||Number(u.port)<1024||u.pathname!=='/api/sync'))fail('HYBRID_PRIVATE_ENDPOINT_INVALID','قناة الشبكة الخاصة تحتاج عنوان VPN أو IPv4 خاصًا ومنفذًا مخصصًا إلى خادم المدرسة.');
 if(kind==='cloud'&&(u.pathname!=='/hybrid435/'+id+'/api/sync'||!u.hostname.includes('.')||/^\d+(?:\.\d+){3}$/.test(u.hostname)||u.hostname.endsWith('.local')))fail('HYBRID_RELAY_ENDPOINT_REQUIRED','يلزم عنوان بوابة VPS المرتبطة بخادم المدرسة نفسه، وليس خدمة مستقلة.');
 return u.href;
}
function profile(input){
 if(!input||typeof input!=='object'||Array.isArray(input))fail('HYBRID_PROFILE_INVALID','ملف الاتصال المحلي غير صالح.');
 const allowed=new Set(['version','schoolId','authorityId','localEndpoint','cloudEndpoint','privateEndpoint','certificateSha256','mode']);
 if(Object.keys(input).some(k=>!allowed.has(k)))fail('HYBRID_PUBLIC_FIELDS_ONLY','لا تلصق ملف إعداد الخادم السري. المطلوب school-connection.public.json فقط.');
 const id=text(input.schoolId),authority=text(input.authorityId),pin=text(input.certificateSha256).toLowerCase();
 if(input.version!==1||!school(id)||!/^LAN435-[a-f0-9]{32}$/.test(authority)||!/^[a-f0-9]{64}$/.test(pin)||input.mode!=='local-relay')fail('HYBRID_PROFILE_INVALID','هوية الاتصال أو بصمة الشهادة غير صالحة.');
 const localEndpoint=url(input.localEndpoint,'local',id),privateEndpoint=text(input.privateEndpoint)?url(input.privateEndpoint,'private',id):'';
 if(privateEndpoint===localEndpoint)fail('HYBRID_PRIVATE_ENDPOINT_INVALID','عنوان الشبكة الخاصة يجب أن يختلف عن عنوان شبكة المدرسة.');
 return Object.freeze({version:1,schoolId:id,authorityId:authority,localEndpoint,cloudEndpoint:text(input.cloudEndpoint)?url(input.cloudEndpoint,'cloud',id):'',...(privateEndpoint?{privateEndpoint}:{}),certificateSha256:pin,mode:'local-relay'});
}
function parse(value){const s=text(value);if(s.length>6000)fail('HYBRID_PROFILE_LIMIT','ملف الاتصال أطول من الحد الآمن.');try{return profile(JSON.parse(s));}catch(e){if(e.code)throw e;fail('HYBRID_PROFILE_INVALID','ألصق محتوى ملف الاتصال العام بصيغة JSON.');}}
function identity(p,result,role){p=profile(p);if(!result||result.ok!==true||result.hybridProtocol!==435||result.schoolId!==p.schoolId||result.authorityId!==p.authorityId||result.role!==role||result.cloudReplicaReady!==false||p.cloudEndpoint&&result.cloudEndpoint!==p.cloudEndpoint||p.privateEndpoint&&result.privateEndpoint!==p.privateEndpoint)fail('HYBRID_AUTHORITY_MISMATCH','الخادم لا يثبت هوية المدرسة المقترنة؛ لم تُرسل كلمة المرور.');if(result.backendReady!==true)fail('HYBRID_BACKEND_NOT_READY','بوابة الشبكة موجودة، لكن خدمة قاعدة المدرسة المحلية غير جاهزة.');return true;}
function manager(u){return !!u&&u.active!==false&&!u.deletedAt&&(u.isFullAdmin===true||(!text(u.branchId)&&['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(text(u.role).replace(/[\s_-]/g,'').toLowerCase())));}
function currentSchool(db){return text(db?.settings?.schoolCode||db?.v12?.tenant?.schoolId).toUpperCase();}
function localPlan(db,actor){
 if(!db||!manager(actor)||!Array.isArray(db.users)||!db.users.some(x=>x===actor))fail('LOCAL_MANAGER_REQUIRED','إنشاء المساحة المحلية يحتاج مدير المدرسة الحالي.');
 const s=db.settings||{};if(s.demoOffline||s.portalScoped||s.isScopedDevice||db.v12?.scopedBootstrap)fail('LOCAL_OFFICIAL_REQUIRED','هذه نسخة تجربة أو حساب محدود، وليست قاعدة المدير.');
 if(db.v12?.tenant?.registered||s.workspaceOfficialAuthenticated||s.offlineAccount?.username||s.setupRegistration323||s.setupRegistrationReceipt)fail('LOCAL_EXISTING_AUTHORITY','المدرسة مرتبطة أو تنتظر تأكيدًا؛ لا ننشئ أصلًا موازيًا لبياناتها.');
 const id=currentSchool(db),name=text(s.schoolName);if(!school(id)||name.length<3||name.length>120||name==='نظام إدارة المدارس المتكامل'||!actor.passwordChangedAt)fail('LOCAL_SETUP_REQUIRED','احفظ اسم المدرسة وكلمة مرور المدير القوية أولًا.');
 if(db._localSyncAck317?.operations?.some(o=>!['Skipped','Acknowledged'].includes(o.status)))fail('LOCAL_PENDING_OPERATIONS','راجع العمليات الموجودة قبل تغيير وضع المساحة.');
 if(s.localWorkspace435&&s.localWorkspace435.schoolId!==id)fail('LOCAL_IDENTITY_MISMATCH','هوية المساحة المحلية لا تطابق المدرسة.');
 return {version:1,schoolId:id,ownerId:String(actor.id),createdAt:s.localWorkspace435?.createdAt||new Date().toISOString(),mode:'standalone',cloudReplicaReady:false};
}
function assertAttach(db,p,existing){
 p=profile(p);const id=currentSchool(db);if(id&&id!==p.schoolId)fail('HYBRID_SCHOOL_MISMATCH','رمز ملف الاتصال لا يطابق المدرسة الحالية.');
 const endpoint=text(db?.settings?.syncUrl||db?.settings?.syncApiUrl||db?.v12?.tenant?.endpoint);
 if(endpoint&&endpoint!==p.localEndpoint&&(db?.settings?.setupRegistration323||db?.settings?.setupRegistrationReceipt||db?._localSyncAck317?.operations?.some(o=>!['Acknowledged','Skipped'].includes(o.status))||db?._localSyncAck317?.groups?.some(g=>!g.completed)))fail('HYBRID_PENDING_AUTHORITY','هناك محاولة إنشاء أو عملية بلا إقرار على الرابط الحالي؛ لم يتغير الأصل.');
 const linked=db?.v12?.tenant?.registered||db?.settings?.workspaceOfficialAuthenticated||db?.settings?.offlineAccount?.username;
 if(linked&&(!existing||existing.authorityId!==p.authorityId||existing.localEndpoint!==p.localEndpoint||endpoint!==p.localEndpoint))fail('HYBRID_MIGRATION_REQUIRED','هذه مدرسة على خادم آخر. يلزم نقل متحقق؛ لم يتغير الرابط أو الإقرارات.');
 if(existing&&existing.authorityId!==p.authorityId)fail('HYBRID_AUTHORITY_CHANGED','لا يمكن تبديل سلطة البيانات من بطاقة اتصال جديدة.');
 return true;
}
// Only paired installations may attempt local HTTP when navigator reports no Internet.
function mayAttempt(online,p){return online!==false||!!p;}
function label(role){return role==='local'?'اتصال محلي بخادم المدرسة':role==='private'?'اتصال مشفّر عبر الشبكة الخاصة إلى كمبيوتر المدرسة':role==='relay'?'اتصال عبر وسيط إلى كمبيوتر المدرسة':'بانتظار الوصول لخادم المدرسة';}
return Object.freeze({profile,parse,identity,localPlan,assertAttach,currentSchool,privateIPv4,manager,mayAttempt,label});
});
