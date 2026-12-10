/* Signed school licence exchange is separate from business synchronization. */
(function(w){'use strict';
const jobs=new Map(),last=new Map(),states=new Map(),text=x=>String(x??'').trim(),local=()=>w.SchoolLocalGrant417;
function endpoint(value){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)return '';if(/^[a-z]{20}\.supabase\.co$/.test(u.hostname)&&u.pathname==='/functions/v1/school-sync')return u.origin+'/functions/v1/school-license';return u.pathname==='/api/sync'?u.href:'';}catch{return '';}}
function fullManager(u){return u?.active!==false&&!u?.deletedAt&&(u?.isFullAdmin===true||text(u?.username).toLowerCase()==='admin'||!text(u?.branchId)&&['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(text(u?.role).toLowerCase().replace(/[\s_-]/g,'')));}
function notice(schoolId,phase,code=''){
 states.set(schoolId,{phase,code,at:new Date().toISOString()});
 const id=text(w.schoolV9ScopedSchoolId?.()||w.db?.settings?.schoolCode).toUpperCase();if(id!==schoolId)return;
 const el=w.document?.getElementById('manual413Status');if(el)el.textContent=phase==='published'?'تم حفظ التفعيل محليًا وعلى خادم المدرسة. يصل للأجهزة الأخرى عند الدخول بحساباتها.':phase==='downloaded'?'تم تنزيل تفعيل المدرسة الموقّع وحفظه على هذا الجهاز.':phase==='pending'?'التفعيل المحلي محفوظ. لم يصل تأكيد نشره على خادم المدرسة؛ سيعاد التحقق عند الدخول أو فتح التفعيل. '+code:el.textContent;
}
async function transport(url,body,isCurrent){
 let timer,expired=false;const call=async()=>{
  if(w.v1392WebPost)return w.v1392WebPost(url,body);
  const response=await w.fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(18000)}),data=await response.json();if(!response.ok||data.ok===false)throw Object.assign(Error(data.code||'LICENSE_CLOUD_REJECTED'),{code:data.code});return data;
 };
 try{const out=await Promise.race([call(),new Promise((_,reject)=>timer=setTimeout(()=>{expired=true;reject(Object.assign(Error('Licence check timed out'),{code:'LICENSE_CLOUD_TIMEOUT'}));},20000))]);
 if(expired||!isCurrent())throw Object.assign(Error('School session changed'),{code:'SESSION_CHANGED'});
 if(out?.ok!==true||out.licenseVersion!==417||out.schoolId!==body.schoolId||typeof out.licenseCode!=='string')throw Object.assign(Error('Licence response was not verified'),{code:out?.code||'LICENSE_CLOUD_RESPONSE_INVALID'});return out;
 }finally{clearTimeout(timer);}
}
async function afterLogin(config,username,password,account,force=false){
 const url=endpoint(config?.endpoint),id=text(config?.schoolId).toUpperCase(),name=text(username).toLowerCase(),data=w.db,epoch=w.__workspaceEpoch;
 if(!url||!/^SCH-[A-Z2-9]{6,24}$/.test(id)||!name||!password||!account||!local()||w.SchoolEntryIsolation?.demo||data?.settings?.demoOffline||w.navigator?.onLine===false)return false;
 const isCurrent=()=>w.db===data&&w.__workspaceEpoch===epoch&&text(w.schoolV9ScopedSchoolId?.()||data?.settings?.schoolCode).toUpperCase()===id&&(!w.currentUser||String(w.currentUser.id)===String(account.id))&&text(w.SchoolSyncProfileCore?.config(data)?.endpoint||config.endpoint)===config.endpoint;
 if(!isCurrent())return false;const key=JSON.stringify([url,id,name]);if(jobs.has(key))return jobs.get(key);if(!force&&Date.now()-(last.get(key)||0)<60000)return false;last.set(key,Date.now());while(last.size>64)last.delete(last.keys().next().value);
 const task=(async()=>{try{
  await local().restore(id);if(!isCurrent())return false;
  const installation=text(w.__schoolNativeInstallationId||w.SchoolOfflineData?.installationId?.()||''),stored=w.db?.settings?.managerCredential375;
  const auth={schoolId:id,username:name,password,installationId:installation};let grant=local().current(id);
  if(!grant&&fullManager(account)&&data?.v12?.schoolLicense?.code){try{const key=w.SchoolOwnerLicensePublic413;grant=await w.SchoolSignedLicense413.verify(data.v12.schoolLicense.code,{keys:{[key.keyId]:key.jwk},schoolId:id,requireDevice:false,crypto:w.crypto});}catch{grant=null;}}
  if(!isCurrent())return false;
  let out;
  if(fullManager(account)&&grant?.payload?.scope==='school'&&grant.payload.version===3&&Number(grant.payload.maxOperations)===0){
   const token=text(config.token||data?.settings?.syncToken||data?.settings?.syncV6?.token),credential=stored?.endpoint===config.endpoint&&stored?.schoolId===id&&stored?.installationId===installation?text(stored.credential):'';
   try{out=await transport(url,{...auth,action:'license_install417',token,managerCredential375:credential,licenseCode:grant.code},isCurrent);notice(id,'published');}
   catch(error){if(error.code!=='LICENSE_STALE')throw error;out=await transport(url,{...auth,action:'license_get417'},isCurrent);}
  }else out=await transport(url,{...auth,action:'license_get417'},isCurrent);
  if(out.licenseCode){if(!isCurrent())return false;await local().cacheFromCloud(out.licenseCode,id);if(!isCurrent())return false;if(states.get(id)?.phase!=='published')notice(id,'downloaded');w.schoolV9RefreshLicenseUi?.();return true;}
  notice(id,'none');return false;
 }catch(error){if(isCurrent())notice(id,'pending',String(error.code||'LICENSE_CLOUD_UNAVAILABLE').slice(0,80));return false;}
 finally{password='';}})();jobs.set(key,task);try{return await task;}finally{if(jobs.get(key)===task)jobs.delete(key);}
}
function refreshCurrent(force=false){const c=w.SchoolSyncProfileCore?.config(w.db),u=w.currentUser;if(!c||!u)return Promise.resolve(false);const password=String(w.__v113SessionPassword||w.schoolV8SessionPassword||w.SchoolV12?.sessionPassword||'');return afterLogin(c,u.username,password,u,force);}
w.SchoolCloudGrant417={afterLogin,refreshCurrent,endpoint,state:id=>({...states.get(id||w.schoolV9ScopedSchoolId?.())})};
w.addEventListener?.('online',()=>{void refreshCurrent(false);});
})(window);
