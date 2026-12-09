(function(w,d){
'use strict';
if(w.SchoolSyncStability292)return;
const KEY='school.sync.connection.292';
const validEndpoint=value=>/^https?:\/\//i.test(String(value||'').trim());
function db(){return w.db||{};}
function currentSchool(){const x=db();return String(x.settings?.schoolCode||x.v12?.tenant?.schoolId||x.settings?.syncV6?.schoolId||'').trim().toUpperCase();}
function read(){try{const x=JSON.parse(localStorage.getItem(KEY)||'null');return x&&validEndpoint(x.endpoint)?x:null}catch(_){return null}}
function remember(endpoint,schoolId){endpoint=String(endpoint||'').trim();schoolId=String(schoolId||currentSchool()||'').trim().toUpperCase();if(!validEndpoint(endpoint))return false;try{localStorage.setItem(KEY,JSON.stringify({endpoint,schoolId,updatedAt:new Date().toISOString()}));return true}catch(_){return false}}
function apply(){
 const x=db(),saved=read();if(!x.settings||!saved)return false;const school=currentSchool();
 if(saved.schoolId&&school&&saved.schoolId!==school)return false;
 const existing=String(x.settings.syncUrl||x.settings.syncApiUrl||x.v12?.tenant?.endpoint||x.settings.syncV6?.endpoint||'').trim();
 if(validEndpoint(existing)&&existing!==saved.endpoint){remember(existing,school);return false;}
 x.v12=x.v12||{};x.v12.tenant=x.v12.tenant||{};
 if(!x.v12.tenant.endpoint||sameSchool(saved.schoolId,x.v12.tenant.schoolId||school))x.v12.tenant.endpoint=saved.endpoint;
 x.settings.syncUrl=saved.endpoint;x.settings.syncApiUrl=saved.endpoint;
 x.settings.syncV6=Object.assign(x.settings.syncV6||{},{endpoint:saved.endpoint});
 return true;
}
function sameSchool(a,b){return !a||!b||String(a).toUpperCase()===String(b).toUpperCase();}
function captureFromUi(){
 const endpoint=d.getElementById('v133SyncUrl')?.value||d.getElementById('v12Endpoint')?.value||d.getElementById('sv8SyncEndpoint')?.value||d.getElementById('sv6SyncEndpoint')?.value||'';
 const school=d.getElementById('v133SchoolId')?.value||d.getElementById('v12SchoolId')?.value||d.getElementById('sv8SyncSchoolId')?.value||d.getElementById('sv6SyncSchoolId')?.value||currentSchool();
 return {endpoint:String(endpoint).trim(),schoolId:String(school).trim().toUpperCase()};
}
function fill(){
 const saved=read();if(!saved||!sameSchool(saved.schoolId,currentSchool()))return;
 for(const id of ['v133SyncUrl','v12Endpoint','sv8SyncEndpoint','sv6SyncEndpoint']){const el=d.getElementById(id);if(el?.closest?.('#schoolSyncCenter'))continue;if(el&&String(el.value||'').trim()!==saved.endpoint)el.value=saved.endpoint;}
}
function wrap(){
 const v=w.SchoolV12;if(v&&typeof v.saveSyncSettings==='function'&&!v.saveSyncSettings.__stable292){
  const base=v.saveSyncSettings;const fn=function(){const before=captureFromUi(),out=base.apply(this,arguments);const commit=value=>{if(value!==false&&validEndpoint(before.endpoint)){remember(before.endpoint,before.schoolId);const x=db();if(x.settings){x.settings.syncUrl=x.settings.syncApiUrl=before.endpoint;if(x.v12?.tenant)x.v12.tenant.endpoint=before.endpoint;if(x.settings.syncV6)x.settings.syncV6.endpoint=before.endpoint;}apply();fill();}return value;};return out&&typeof out.then==='function'?out.then(commit):commit(out);};fn.__stable292=true;v.saveSyncSettings=fn;
 }
 if(typeof w.schoolV8SaveSyncSettings==='function'&&!w.schoolV8SaveSyncSettings.__stable292){
  const base=w.schoolV8SaveSyncSettings;const fn=function(){const before=captureFromUi(),out=base.apply(this,arguments);const commit=value=>{if(value!==false&&validEndpoint(before.endpoint)){remember(before.endpoint,before.schoolId);const x=db();if(x.settings){x.settings.syncUrl=x.settings.syncApiUrl=before.endpoint;if(x.v12?.tenant)x.v12.tenant.endpoint=before.endpoint;if(x.settings.syncV6)x.settings.syncV6.endpoint=before.endpoint;}apply();fill();}return value;};return out&&typeof out.then==='function'?out.then(commit):commit(out);};fn.__stable292=true;w.schoolV8SaveSyncSettings=fn;
 }
}
function install(){apply();wrap();fill();}
let uiTimer=0;const observer=new MutationObserver(()=>{if(uiTimer)return;uiTimer=setTimeout(()=>{uiTimer=0;if(d.getElementById('v133SyncUrl')||d.getElementById('v12Endpoint')||d.getElementById('sv8SyncEndpoint')||d.getElementById('sv6SyncEndpoint')){apply();wrap();fill();}},80);});observer.observe(d.documentElement,{childList:true,subtree:true});
d.addEventListener('school-sync-applied',()=>{apply();fill();});
d.addEventListener('visibilitychange',()=>{if(!d.hidden)install();});
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',()=>{install();setTimeout(install,180);setTimeout(install,650);},{once:true});else{install();setTimeout(install,180);setTimeout(install,650);}
w.SchoolSyncStability292={remember,read,apply,fill,install};
})(window,document);
