(function(w){
'use strict';
const fixedKey='school.v1393.fixed-identity',connectionKey='school.v8.connection';
function token(){
 if(!w.crypto||typeof w.crypto.getRandomValues!=='function')throw Error('خدمة إنشاء بيانات المدرسة الآمنة غير متاحة.');
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',bytes=new Uint8Array(24);w.crypto.getRandomValues(bytes);
 const text=Array.from(bytes,b=>alphabet[b&31]).join('');return 'SK-'+text.slice(0,12)+'-'+text.slice(12);
}
function applyPristine(data){
 const lan=w.__schoolPreparedSetup449, prepared=lan||w.__schoolLocalIdentity744;
 const localOnly=!lan&&prepared?.mode==='local-only';
 if(!prepared||prepared.pristine!==true||w.__schoolNativeHost!==true||w.__schoolDesktopHost!==true)return false;
 if(prepared.protocol!==1||String(prepared.workspaceEpoch)!==String(w.__workspaceEpoch)||
    String(prepared.documentGeneration)!==String(w.__schoolUiGeneration313)||w.__workspaceDemo===true||w.__workspaceOfficialLocked===true||w.__workspaceRecovery290)
  throw Error('تغيّرت مساحة إعداد المدرسة؛ لم تُعتمد هوية جديدة.');
 const id=String(prepared.schoolId||''),profile=prepared.profile;
 if(!/^SCH-[A-Z2-9]{6,24}$/.test(id)||(!localOnly&&(!profile||profile.schoolId!==id||profile.mode!=='local-relay'||profile.version!==1||
    !/^[a-f0-9]{64}$/.test(String(prepared.ownerKeyFingerprint||''))||!/^LAN435-[a-f0-9]{32}$/.test(String(profile.authorityId||''))||
    !/^[a-f0-9]{64}$/.test(String(profile.certificateSha256||'')))))throw Error('ملف المدرسة المجهّز غير صالح.');
 if(w.__workspaceSchool&&w.__workspaceSchool!==id)throw Error('مساحة المدرسة المختارة لا تطابق المثبّت.');
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('مساحة المدرسة الجديدة غير جاهزة.');
 const s=data.settings||{},t=data.v12?.tenant||{};
 if(w.currentUser||s.workspaceOfficialAuthenticated||s.offlineAccount||t.registered||s.setupRegistration323||s.setupRegistrationReceipt||
    data._localSyncAck317?.operations?.length||data._localSyncAck317?.groups?.length||data._localSync302?.base||
    ['users','students','guardians','staff','invoices','payments','financialVouchers','grades','monthlyAssessments','attendance','leaves'].some(k=>(data[k]||[]).length))
  throw Error('توجد بيانات أو عمليات في المساحة؛ لم يُطبّق حجز مدرسة جديدة عليها.');
 let url='';
 if(!localOnly){
  let endpoint;
  try{endpoint=new URL(profile.localEndpoint);}catch(_){throw Error('عنوان المدرسة المجهّزة غير صالح.');}
  const ip=endpoint.hostname.split('.').map(Number),privateV4=ip.length===4&&ip.every(x=>Number.isInteger(x)&&x>=0&&x<=255)&&
    (ip[0]===10||ip[0]===172&&ip[1]>=16&&ip[1]<=31||ip[0]===192&&ip[1]===168);
  if(endpoint.protocol!=='https:'||!privateV4||!endpoint.port||Number(endpoint.port)<1024||endpoint.pathname!=='/api/sync'||endpoint.search||endpoint.hash||endpoint.username||endpoint.password)
   throw Error('عنوان المدرسة المجهّزة لا يطابق اتصالها المحلي.');
  url=profile.localEndpoint;
 }
 const secret=token();
 data.settings={...s,schoolCode:id,fixedSchoolCode:id,schoolIdentityVersion:2,syncUrl:url,syncApiUrl:url,
  syncToken:secret,fixedSecurityCode:secret,autoSync:false,syncV6:{...(s.syncV6||{}),endpoint:url,schoolId:id,token:secret}};
 data.v12={...(data.v12||{}),tenant:{...t,schoolId:id,endpoint:url,token:secret,registered:false,revision:0}};
 // The native database is authoritative. These two caches prevent historical
 // identity normalizers from preferring a stale display code on a pristine UI.
 try{
  w.localStorage.setItem(fixedKey,JSON.stringify({version:2,schoolCode:id,securityCode:secret,nativeDeviceCode:String(w.__schoolNativeDeviceCode||''),updatedAt:new Date().toISOString()}));
  w.localStorage.setItem(connectionKey,JSON.stringify({endpoint:url,schoolId:id,token:secret}));
 }catch(error){w.__schoolProvisioningCacheWarning449=String(error?.message||error);}
 prepared.pristine=false;
 return true;
}
// This is only the native workspace match check. The caller must still use
// SchoolSchoolSetup.allowedLocal and verify the existing local password.
// It grants neither an official session nor permission to contact a server.
function preparedLocalWorkspace(data,requestedSchool){
 const p=w.__schoolPreparedSetup449,s=data?.settings,t=data?.v12?.tenant;
 if(!p||w.__schoolNativeHost!==true||w.__schoolDesktopHost!==true||p.protocol!==1||
    String(p.workspaceEpoch)!==String(w.__workspaceEpoch)||String(p.documentGeneration)!==String(w.__schoolUiGeneration313)||
    w.__workspaceDemo===true||w.__workspaceOfficialLocked===true||w.__workspaceRecovery290||!s||!t||
    s.workspaceOfficialAuthenticated||s.offlineAccount?.username||t.registered===true)return false;
 const school=String(requestedSchool||'').trim().toUpperCase();
 return /^SCH-[A-Z2-9]{6,24}$/.test(school)&&p.schoolId===school&&p.profile?.schoolId===school&&
  /^[a-f0-9]{64}$/.test(String(p.ownerKeyFingerprint||''))&&s.schoolCode===school&&t.schoolId===school&&
  (!w.__workspaceSchool||w.__workspaceSchool===school);
}
w.SchoolProvisioning449=Object.freeze({applyPristine,preparedLocalWorkspace});
})(window);
