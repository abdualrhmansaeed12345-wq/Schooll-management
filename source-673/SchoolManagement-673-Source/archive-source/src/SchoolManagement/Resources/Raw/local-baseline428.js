/* Local disk representation only. This is never an operation or a server patch. */
(function(r,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else r.SchoolLocalBaseline428=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const excluded=new Set(['_localSync302','_localSyncAck317','_localSyncV2','_localDeviceCommands326']);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const put=(o,k,v)=>Object.defineProperty(o,k,{value:v,writable:true,enumerable:true,configurable:true});
const sealed431=new WeakSet(),sealedViews431=new WeakMap(),sealedFingerprints431=new WeakMap();
const failure=()=>Object.assign(Error('تعذر التحقق من أساس المزامنة المحفوظ؛ أوقفت الكتابة لحماية البيانات. لم تُحذف العمليات. استعد الملف الاحتياطي الأصلي دون تغيير محتواه.'),{code:'LOCAL_BASELINE_INVALID428'});
// Only detached acknowledged bases are sealed by the coordinator. Live school
// values keep their full comparison/fingerprint on every save, including edits
// made without saveDb. Deep freezing makes this reuse exact, not a revision hint.
function sealBase431(value){
 const seen=new WeakSet();function freeze(v){if(!v||typeof v!=='object'||sealed431.has(v)||seen.has(v))return;if(globalThis.SchoolLazyRecords725?.seal(v)){sealed431.add(v);return;}if(!Array.isArray(v)&&Object.prototype.toString.call(v)!=='[object Object]')throw failure();seen.add(v);for(const k of Object.keys(v)){const field=Object.getOwnPropertyDescriptor(v,k);if(globalThis.SchoolLazyMedia723?.reference(v,k))continue;if(!field||!own(field,'value')||typeof field.value==='function'||typeof field.value==='symbol')throw failure();freeze(field.value);}Object.freeze(v);sealed431.add(v);}
 freeze(value);return value;
}
async function sealBase431Async(value,yieldFn,stillCurrent){
 if(isSealedBase431(value))return value;const stack=[{value}],seen=new WeakSet();
 while(stack.length){if(stillCurrent?.()===false)throw Object.assign(Error('A newer local save replaced this baseline transfer.'),{code:'LOCAL_SAVE_SUPERSEDED403'});const at=Date.now();let steps=0;
  while(stack.length&&++steps<=1024&&Date.now()-at<4){const item=stack.pop(),v=item.value;if(!v||typeof v!=='object'||sealed431.has(v))continue;if(globalThis.SchoolLazyRecords725?.seal(v)){sealed431.add(v);continue;}
   if(item.keys){if(item.next<item.keys.length){const k=item.keys[item.next++],field=Object.getOwnPropertyDescriptor(v,k);if(globalThis.SchoolLazyMedia723?.reference(v,k)){stack.push(item);continue;}if(!field||!own(field,'value')||typeof field.value==='function'||typeof field.value==='symbol')throw failure();stack.push(item,{value:field.value});}continue;}
   if(seen.has(v))continue;if(!Array.isArray(v)&&Object.prototype.toString.call(v)!=='[object Object]')throw failure();seen.add(v);Object.freeze(v);stack.push({value:v,keys:Object.keys(v),next:0});
  }
  if(stack.length)await (yieldFn?yieldFn():new Promise(resolve=>setTimeout(resolve,0)));
 }
 if(value&&typeof value==='object')sealed431.add(value);return value;
}
function isSealedBase431(value){return !!value&&typeof value==='object'&&sealed431.has(value);}
function view(value){
 if(isSealedBase431(value)&&sealedViews431.has(value))return sealedViews431.get(value);
 const out={};for(const k of Object.keys(value))if(!excluded.has(k))put(out,k,value[k]);
 if(isSealedBase431(value)){Object.freeze(out);sealed431.add(out);sealedViews431.set(value,out);}return out;
}
function copy(v){return globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.cloneJson(v):JSON.parse(JSON.stringify(v));}
// The persisted JSON has already been decoded and fingerprinted. Clone mutable
// containers while sharing immutable strings, including large attachment bodies.
function copyStored(value){
 if(globalThis.SchoolLazyMedia723?.enabled())return globalThis.SchoolLazyMedia723.cloneJson(value);
 if(value===null||typeof value!=='object')return value;
 if(Array.isArray(value))return value.map(copyStored);
 const result={};for(const key of Object.keys(value))if(value[key]!==undefined){
  if(key==='__proto__')put(result,key,copyStored(value[key]));else result[key]=copyStored(value[key]);
 }return result;
}
// Checks every JSON value, including clocks, omitted fields and array order.
// Native snapshot/page SHA-256 and the acknowledged business signature remain
// authoritative. These checks additionally detect a patch paired with a stale root.
function fingerprint(value){
 if(isSealedBase431(value)&&sealedFingerprints431.has(value)){const cached=sealedFingerprints431.get(value),media=globalThis.SchoolLazyMedia723;if(cached.generation&&(!media?.enabled()||media.config().generation!==cached.generation))throw failure();return cached.hash;}
 let a=2166136261,b=0x9e3779b9;const imul=Math.imul,cache=new Map();let cachedChars=0;
 function text(s){let pair=s.length>64?cache.get(s):null;
  if(!pair){let x=2166136261,y=0x9e3779b9;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);x=imul(x^c,16777619);y=imul(y^c,2246822519);}pair=[x,y];
   if(s.length>64&&s.length<=65536&&cache.size<128&&cachedChars+s.length<=524288){cache.set(s,pair);cachedChars+=s.length;}
  }
  textHash(s.length,pair[0],pair[1]);
 }
 function textHash(length,x,y){a=imul(a^x,16777619);a=imul(a^length,16777619);b=imul(b^y,2246822519);b=imul(b^length,2246822519);}
 function field(object,key,depth){if(depth>256)throw failure();const proof=globalThis.SchoolLazyMedia723?.textProof724?.(object,key);if(proof){text('string');textHash(...proof.fingerprint);}else{const value=object[key];walk(value===undefined?null:value,depth);}}
 function walk(v,depth){if(depth>256)throw failure();if(v===null){text('null');return;}
  if(typeof v==='object'){
   if(Array.isArray(v)){text('[');if(!globalThis.SchoolLazyRecords725?.scan(v,row=>walk(row===undefined?null:row,depth+1)))for(let i=0;i<v.length;i++)field(v,String(i),depth+1);text(']');}
   else{if(Object.prototype.toString.call(v)!=='[object Object]')throw failure();text('{');for(const k of Object.keys(v).filter(k=>globalThis.SchoolLazyMedia723?.reference(v,k)||v[k]!==undefined).sort()){text(k);field(v,k,depth+1);}text('}');}
  }else{if(!['string','boolean','number'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v))throw failure();text(typeof v);text(String(v));}
 }
 walk(value,0);const result=(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');if(isSealedBase431(value))sealedFingerprints431.set(value,{hash:result,generation:globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.config().generation:''});return result;
}
function patch(from,to,limit){
 let size=0;const charge=v=>{size+=JSON.stringify(v).length*2+24;if(size>limit)throw Object.assign(Error('Local baseline patch limit.'),{code:'LOCAL_BASELINE_LIMIT428'});};
 function walk(a,b,depth){if(depth>256)throw failure();if(a===b||globalThis.SchoolLazyRecords725?.same(a,b))return null;
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)){
   const array=Array.isArray(b),changes=[],remove=[];
   const changed725=array?globalThis.SchoolLazyRecords725?.changedIndices(a,b):null;
   for(const k of changed725?changed725.filter(index=>index<b.length).map(String):Object.keys(b)){if(globalThis.SchoolLazyMedia723?.sameField(a,b,k))continue;if(b[k]===undefined)continue;const p=own(a,k)&&a[k]!==undefined?walk(a[k],b[k],depth+1):['v',b[k]];if(p){if(p[0]==='v')charge(p);changes.push([k,p]);charge(k);}}
   if(!array)for(const k of Object.keys(a)){if(globalThis.SchoolLazyMedia723?.sameField(a,b,k))continue;if(a[k]!==undefined&&(!own(b,k)||b[k]===undefined)){remove.push(k);charge(k);}}
   if(!changes.length&&!remove.length&&(!array||a.length===b.length))return null;
   return array?['a',b.length,changes]:['o',changes,remove];
  }
  return ['v',b];
 }
 const result=walk(from,to,0);if(JSON.stringify(result).length*2>limit)throw Object.assign(Error('Local baseline patch limit.'),{code:'LOCAL_BASELINE_LIMIT428'});return result;
}
function apply(value,p,depth=0){
 if(p===null)return value;if(depth>256||!Array.isArray(p))throw failure();
 if(p[0]==='v'&&p.length===2)return copy(p[1]);
 if(p[0]==='a'){
  if(p.length!==3||!Array.isArray(value)||!Number.isSafeInteger(p[1])||p[1]<0||p[1]>10000000||!Array.isArray(p[2]))throw failure();
  const seen=new Set();for(const item of p[2]){if(!Array.isArray(item)||item.length!==2||!/^\d+$/.test(item[0])||String(Number(item[0]))!==item[0]||Number(item[0])>=p[1]||seen.has(item[0]))throw failure();seen.add(item[0]);put(value,item[0],apply(value[item[0]],item[1],depth+1));}value.length=p[1];return value;
 }
 if(p[0]!=='o'||p.length!==3||!value||typeof value!=='object'||Array.isArray(value)||!Array.isArray(p[1])||!Array.isArray(p[2]))throw failure();
 const seen=new Set();for(const k of p[2]){if(typeof k!=='string'||!own(value,k)||seen.has(k))throw failure();seen.add(k);delete value[k];}
 for(const item of p[1]){if(!Array.isArray(item)||item.length!==2||typeof item[0]!=='string'||seen.has(item[0]))throw failure();seen.add(item[0]);put(value,item[0],apply(own(value,item[0])?value[item[0]]:undefined,item[1],depth+1));}return value;
}
const officeFailure447=()=>Object.assign(Error('تعذر التحقق من أساس مزامنة القسم المحفوظ؛ أُوقف الحفظ لحماية البيانات والعمليات المعلقة.'),{code:'LOCAL_OFFICE_BASELINE_INVALID447'});
const officeKey447=key=>typeof key==='string'&&key.length<=256&&/^(?:v12\.)?[A-Za-z_][A-Za-z0-9_]*$/.test(key)&&!key.split('.').some(part=>['__proto__','constructor','prototype'].includes(part));
function officeScope447(database){
 const settings=database.settings||{},v6=settings.syncV6||{},tenant=database.v12?.tenant||{},hybrid=settings.hybridLink435||{};
 return fingerprint({schoolCode:settings.schoolCode??null,fixedSchoolCode:settings.fixedSchoolCode??null,v6School:v6.schoolId??null,tenantSchool:tenant.schoolId??null,users:database.users??null,offlineAccount:settings.offlineAccount??null,endpoints:{syncUrl:settings.syncUrl??null,syncApiUrl:settings.syncApiUrl??null,v6:v6.endpoint??null,tenant:tenant.endpoint??null,hybridSchool:hybrid.schoolId??null,hybridLocal:hybrid.localEndpoint??null,hybridPrivate:hybrid.privateEndpoint??null,hybridCloud:hybrid.cloudEndpoint??null},scoped:database.v12?.scopedBootstrap??null});
}
function officeView447(database,keys){
 const out={};for(const key of keys){if(!officeKey447(key))throw officeFailure447();const parts=key.split('.'),value=parts.length===2?database.v12?.[parts[1]]:database[key];put(out,key,Array.isArray(value)?value:[]);}return out;
}
function packOffice447(database,options){
 if(options.officeBaseline447!==true)return database;
 const settings=database?.settings,base=settings?.officeBaseline;
 if(settings?.officeBaselinePatch447!==undefined){if(own(settings,'officeBaseline'))throw officeFailure447();return database;}
 if(!base||typeof base!=='object'||Array.isArray(base))return database;
 const keys=Object.keys(base);
 // This is exactly the existing office snapshot's table-to-list shape. Keep
 // any unknown historical representation in full instead of interpreting it.
 if(keys.length>4096||keys.some(key=>!officeKey447(key)||!Array.isArray(base[key])))return database;
 const current=officeView447(database,keys);let changes;
 try{changes=patch(current,base,options.maxPatchBytes||8*1024*1024);}catch(error){if(error.code==='LOCAL_BASELINE_LIMIT428')return database;throw error;}
 const local={...settings};delete local.officeBaseline;
 local.officeBaselinePatch447={version:1,keys,scope:officeScope447(database),current:fingerprint(current),base:fingerprint(base),patch:changes};
 return {...database,settings:local};
}
function restoreOffice447(database){
 const settings=database?.settings,p=settings?.officeBaselinePatch447;
 if(p===undefined)return database;
 if(!p||p.version!==1||own(settings,'officeBaseline')||!Array.isArray(p.keys)||p.keys.length>4096||new Set(p.keys).size!==p.keys.length||p.keys.some(key=>!officeKey447(key))||typeof p.scope!=='string'||typeof p.current!=='string'||typeof p.base!=='string'||!own(p,'patch')||officeScope447(database)!==p.scope)throw officeFailure447();
 const current=officeView447(database,p.keys);if(fingerprint(current)!==p.current)throw officeFailure447();
 let baseline;try{baseline=apply(copyStored(current),p.patch);}catch(error){throw officeFailure447();}
 if(!baseline||typeof baseline!=='object'||Array.isArray(baseline)||Object.keys(baseline).length!==p.keys.length||p.keys.some(key=>!own(baseline,key)||!Array.isArray(baseline[key]))||fingerprint(baseline)!==p.base)throw officeFailure447();
 const local={...settings,officeBaseline:baseline};delete local.officeBaselinePatch447;
 return {...database,settings:local};
}
// A full baseline is already supported by the native writer. Retain that
// representation only when its actual stored array paths are known: restoring
// an old basePatch428 does not establish a native baseDatabase array origin.
const nativeContainers725=new Set(['settings','v12','_localSync302','baseDatabase','database','_localSyncAck317']);
const nativeSha725=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const sameReceipt725=(a,b)=>!!a&&!!b&&a.sha===b.sha&&a.sequence===b.sequence&&a.schoolId===b.schoolId&&a.isDemo===b.isDemo;
function nativeArrays725(database){
 const records=globalThis.SchoolLazyRecords725,media=globalThis.SchoolLazyMedia723,base=database?._localSync302?.baseDatabase;
 if(!records?.enabled()||!media?.enabled()||records.config().generation!==media.config().generation||!base||typeof base!=='object'||Array.isArray(base))return null;
 const result=[],seen=new WeakSet();
 function walk(value,path){
  if(records.isArray(value)){const state=records.state(value);result.push({path,state});return;}
  if(!value||typeof value!=='object'||Array.isArray(value)||records.isObject(value)||seen.has(value))return;
  if(path.length>20)throw failure();seen.add(value);
  for(const key of Object.keys(value)){if(media.reference(value,key))continue;const field=Object.getOwnPropertyDescriptor(value,key);if(!field||!own(field,'value'))continue;const child=field.value;if(records.isArray(child)||nativeContainers725.has(key))walk(child,path.concat(key));}
 }
 walk(base,[]);return result.length?result:null;
}
function nativeSeed725(seed){
 const manifest=seed?.manifest,receipt=seed?.receipt,generation=seed?.documentGeneration447;
 if(manifest?.version!==1||!Array.isArray(manifest.entries)||manifest.entries.length>65536||typeof generation!=='string'||!generation||!receipt)return null;
 const entries=manifest.entries,atBase=e=>Array.isArray(e.path)&&e.path.length===2&&e.path[0]==='_localSync302'&&e.path[1]==='baseDatabase';
 if(!entries.some(e=>atBase(e)&&e.kind==='object')||entries.some(e=>e.path?.[0]==='_localSync302'&&e.path?.[1]==='basePatch428'))return null;
 const arrays=[];let pages=0;for(const entry of entries){if(entry.kind!=='array'||entry.path?.[0]!=='_localSync302'||entry.path?.[1]!=='baseDatabase'||!Array.isArray(entry.storedParts725))continue;
  if(!Number.isSafeInteger(entry.count)||entry.count<0||entry.count>10000000||entry.storedParts725.length!==Math.ceil(entry.count/128)||entry.path.length<3||entry.path.length>22)return null;
  pages+=entry.storedParts725.length+1;if(pages>65536||entry.storedParts725.some(part=>part!==null&&!nativeSha725(part)))return null;
  arrays.push({path:entry.path.slice(2),count:entry.count,parts:entry.storedParts725.slice()});
 }
 return arrays.length?{version:1,generation,receipt:{...receipt},arrays}:null;
}
function nativeCandidate725(database){
 const arrays=nativeArrays725(database);if(!arrays||own(database._localSync302,'basePatch428'))return null;
 return {version:1,generation:globalThis.SchoolLazyRecords725.config().generation,arrays:arrays.map(({path,state})=>{const dirty=new Set(state.dirtyPages);return {path,count:state.count,parts:Array.from({length:Math.ceil(state.count/128)},(_,i)=>dirty.has(i)?null:state.parts[i]||null)};})};
}
function keepNativeBaseline725(database,proof,receipt){
 const records=globalThis.SchoolLazyRecords725,media=globalThis.SchoolLazyMedia723;
 if(proof?.version!==1||!records?.enabled()||!media?.enabled()||proof.generation!==records.config().generation||proof.generation!==media.config().generation||
    !sameReceipt725(proof.receipt,receipt)||!nativeSha725(receipt?.sha)||typeof receipt.sequence!=='string'||!receipt.sequence||typeof receipt.isDemo!=='boolean'||
    receipt.schoolId!==String(database.settings?.schoolCode||database.v12?.tenant?.schoolId||'').toUpperCase()||receipt.isDemo!==(database.settings?.demoOffline===true)||
    receipt.schoolId!==String(database._localSync302?.schoolId||'').toUpperCase()||!Array.isArray(proof.arrays)||proof.arrays.length>65536||own(database._localSync302,'basePatch428'))return false;
 const prior=new Map();let pages=0;
 for(const entry of proof.arrays){
  if(!entry||!Array.isArray(entry.path)||entry.path.length<1||entry.path.length>20||entry.path.some(key=>typeof key!=='string'||!key||key.length>256||['__proto__','constructor','prototype'].includes(key))||
     !Number.isSafeInteger(entry.count)||entry.count<0||entry.count>10000000||!Array.isArray(entry.parts)||entry.parts.length!==Math.ceil(entry.count/128)||entry.parts.some(part=>part!==null&&!nativeSha725(part)))return false;
  pages+=entry.parts.length+1;if(pages>65536)return false;const key=JSON.stringify(entry.path);if(prior.has(key))return false;prior.set(key,entry);
 }
 const arrays=nativeArrays725(database);if(!arrays)return false;
 for(const {path,state} of arrays){
  const old=prior.get(JSON.stringify(path));if(!old)return false;const dirty=new Set(state.dirtyPages);
  for(let index=0;index<Math.ceil(state.count/128);index++)if(!dirty.has(index)&&(!old.parts[index]||state.parts[index]!==old.parts[index]||
      Math.min(128,state.count-index*128)!==Math.min(128,old.count-index*128)))return false;
 }
 return true;
}
function pack(database,options={}){
 // The outer administrator baseline fingerprints settings too. Pack the
 // office representation first, then undo them in the opposite order.
 database=packOffice447(database,options);
 const journal=database?._localSync302,base=journal?.baseDatabase;
 if(!base||typeof base!=='object'||Array.isArray(base))return database;
 // Page-position proof comes from an accepted startup seed or a real save ACK.
 // It is neither persisted nor a replacement for native SHA/path validation.
 const origin=options.nativeBaseline725||globalThis.SchoolBackgroundSync349?.nativeBaseline725?.(),receipt=options.receipt725||globalThis.__schoolLocalPartsReceipt403||globalThis.__schoolNativeMediaReceipt723;
 if(keepNativeBaseline725(database,origin,receipt))return database;
 const current=view(database),target=view(base);let changes;
 try{changes=patch(current,target,options.maxPatchBytes||8*1024*1024);}catch(error){if(error.code==='LOCAL_BASELINE_LIMIT428')return database;throw error;}
 const local={...journal};delete local.baseDatabase;
 local.basePatch428={version:1,current:fingerprint(current),base:fingerprint(target),patch:changes};
 return {...database,_localSync302:local};
}
function restore(database){
 const journal=database?._localSync302,p=journal?.basePatch428;if(p===undefined)return restoreOffice447(database);
 if(!p||p.version!==1||own(journal,'baseDatabase')||typeof p.current!=='string'||typeof p.base!=='string'||!own(p,'patch'))throw failure();
 const current=view(database);if(fingerprint(current)!==p.current)throw failure();
 const baseline=apply(copyStored(current),p.patch);if(!baseline||typeof baseline!=='object'||Array.isArray(baseline)||fingerprint(baseline)!==p.base)throw failure();
 const local={...journal,baseDatabase:baseline};delete local.basePatch428;
 return restoreOffice447({...database,_localSync302:local});
}
// Apply recovery policy only AFTER exact packed-base verification. Never
// discard a journal, fabricate a baseline or tolerate a mismatched fingerprint.
function prepareRecovery575(database,expectedSchool){
 const result=restore(database),settings=result?.settings;
 const school=String(expectedSchool||'').trim().toUpperCase();
 if(!settings||!/^SCH-[A-Z2-9]{6,24}$/.test(school)||String(settings.schoolCode||result?.v12?.tenant?.schoolId||'').toUpperCase()!==school||
  (result?.v12?.tenant?.schoolId&&String(result.v12.tenant.schoolId).toUpperCase()!==school))throw failure();
 const next={...settings};
 if(next.localRestoreAwaitingSyncSetup!==true)next.localRestorePreviousAutoSync=next.autoSync!==false;
 Object.assign(next,{localRestoreAwaitingSyncSetup:true,syncPolicyConfigured:true,autoSync:false,syncEnabled:false});
 delete next.syncValidatedAt;delete next.syncValidatedEndpoint;
 if(next.syncV6&&typeof next.syncV6==='object')next.syncV6={...next.syncV6,enabled:false,autoAfterSave:false,autoOnLogin:false};
 return {...result,settings:next};
}
return{pack,restore,prepareRecovery575,fingerprint,view,sealBase431,sealBase431Async,isSealedBase431,nativeSeed725,nativeCandidate725};
});
