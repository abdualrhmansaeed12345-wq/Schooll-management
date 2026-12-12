(function(r,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else r.SchoolDelta250=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const copy=v=>{if(v===undefined)return undefined;if(globalThis.SchoolLazyMedia723?.enabled())return globalThis.SchoolLazyMedia723.clone(v);try{if(typeof structuredClone==='function')return structuredClone(v);}catch(_){}return JSON.parse(JSON.stringify(v));};
// Take an immutable upload view without recursively copying the device's
// transmission journal and its own saved baseline. Their originals stay local.
function uploadView719(database){const view={};for(const key of Object.keys(database))if(!['_localSync302','_localSyncAck317','_localSyncV2','_localDeviceCommands326'].includes(key))view[key]=database[key];if(view.settings&&['managerCredential375','hostedPrimary489','hostedDraft489'].some(k=>Object.hasOwn(view.settings,k))){view.settings={...view.settings};for(const k of ['managerCredential375','hostedPrimary489','hostedDraft489'])delete view.settings[k];}return view;}
function uploadSnapshot346(database){return copy(uploadView719(database));}
const local=new Set(['localWorkspace435','hybridLink435','hostedPrimary489','hostedDraft489','syncV6','syncUrl','syncApiUrl','syncToken','managerCredential375','fixedSecurityCode','fixedSchoolCode','schoolCode','schoolConnectionSchoolId','syncEnabled','autoSync','syncPolicyConfigured','syncValidatedAt','syncValidatedEndpoint','syncOriginalUrl','syncRoutePending','localSetupPending','localSetupOwnerId','appVersion','appBuild','offlineAccount','officeBaseline','officePending','localRestoreAwaitingSyncSetup','localRestorePreviousAutoSync','workspaceOfficialAuthenticated','setupRegistrationReceipt','setupRegistration323','studentAdjustmentsProjected326']);
function equal(a,b){
 if(a===b||Number.isNaN(a)&&Number.isNaN(b)||globalThis.SchoolLazyRecords725?.same(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 if(Array.isArray(a)){const paged725=globalThis.SchoolLazyRecords725?.equal(a,b,equal);if(paged725!==null&&paged725!==undefined)return paged725;if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(!equal(a[i],b[i]))return false;return true;}
 const ak=Object.keys(a),bk=Object.keys(b);if(ak.length!==bk.length)return false;
 const media=globalThis.SchoolLazyMedia723;
 for(const k of ak){
  if(!Object.hasOwn(b,k))return false;
  // Matching content references are valid only in their native document.
  // Journal liveness uses this exact comparison without reading media bodies.
  if(media?.sameField(a,b,k)){media.field(a,k);continue;}
  if(!equal(a[k],b[k]))return false;
 }
 return true;
}
// Owner-service decisions and its endpoint are not school business edits. They
// are refreshed by the activation service, never by a school Push/Pull diff.
function ignore(path){const p=path.filter(x=>typeof x==='string');return p[0]==='v12'&&(p[1]==='accountingReconciledAt'||p[1]==='onlineActivation299'||p[1]==='offlineAttendanceLease'||p[1]==='schoolLicense'&&p[2]==='verifiedAt')||['_sync','audit','logs','v6NotifiedAbsenceKeys','_localSync302','_localSyncV2','_localSyncAck317','_localDeviceCommands326'].includes(p[0])||p[0]==='settings'&&local.has(p[1])||p[0]==='v12'&&['tenant','lastSyncAt','status','adminSyncReceipts','notificationSession','portalApplied','syncMergeLog','studentAdjustments326'].includes(p[1])||['lastLogin','lastLoginAt','lastSeenAt','lastSyncAt','lastMigrationAt','passwordFirstPromptSeenAt','updatedAt','savedAt'].includes(p.at(-1));}
function operationEqual(a,b,path=[]){
 if(ignore(path)||a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return equal(a,b);
 if(Array.isArray(a)){const paged725=globalThis.SchoolLazyRecords725?.equal(a,b,(x,y,i)=>operationEqual(x,y,[...path,String(i)]));if(paged725!==null&&paged725!==undefined)return paged725;if(a.length!==b.length)return false;return a.every((v,i)=>operationEqual(v,b[i],[...path,String(i)]));}
 const media=globalThis.SchoolLazyMedia723;
 return [...new Set([...Object.keys(a),...Object.keys(b)])].every(k=>{
  const next=[...path,k];if(ignore(next))return true;
  if(Object.hasOwn(a,k)!==Object.hasOwn(b,k))return false;
  // A registered, identical content reference proves the exact stored bytes.
  // Reading both getters here repeatedly hydrated all photos at every restore
  // boundary. field() retains the native-generation check without reading them.
  if(media?.sameField(a,b,k)){media.field(a,k);return true;}
  return operationEqual(a[k],b[k],next);
 });
}
function keyed(a){if(!Array.isArray(a))return null;if(globalThis.SchoolLazyRecords725?.isArray(a)){const positions=new Map();let valid=true;globalThis.SchoolLazyRecords725.scan(a,(row,i)=>{if(!row||typeof row!=='object'||row.id==null||positions.has(String(row.id))){valid=false;return;}positions.set(String(row.id),i);});if(!valid)return null;return {keys:()=>positions.keys(),get:id=>positions.has(id)?globalThis.SchoolLazyRecords725.rawAt(a,positions.get(id)):undefined,*[Symbol.iterator](){for(const [id,i]of positions)yield [id,globalThis.SchoolLazyRecords725.rawAt(a,i)];}};}const m=new Map();for(const v of a){if(!v||typeof v!=='object'||v.id==null||m.has(String(v.id)))return null;m.set(String(v.id),v);}return m;}
// Only new drafts omit the device save clock. Keep apply/operationEqual unchanged
// so historical operations still retain their exact payload and replay semantics.
function diff(before,after){return diffCore(before,after,copy);}
// Trusted synchronous replay only: do not clone values that are read immediately.
// The normal journal API above always retains independent snapshots.
function diffView566(before,after){return diffCore(before,after,value=>value);}
function diffCore(before,after,copyValue){const out=[];function walk(a,b,path){if(ignore(path)||path.length===2&&path[0]==='settings'&&path[1]==='lastLocalChangeAt'||a===b)return;
 // Absent DTO metadata is not a request to delete a school definition.
 // Only new drafts use these rules. Saved operation payloads still replay unchanged.
 const collection527=path.length===1||path.length===2&&path[0]==='v12';
 if(b===undefined&&collection527&&Array.isArray(a)&&a.length===0)return;
 if(b===undefined&&path.length>=2&&['settings','v12'].includes(path[0])&&path[1]==='schoolProfile')return;
 // Exact equality at a school collection or identified row avoids allocating
 // paths/maps for every unchanged historical field. Changed branches retain
 // the original traversal and ordering; no hashes or ignored-field guesses.
 const collection432=Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.length>=32&&(path.length===1||path.length===2&&path[0]==='v12');
 if((collection432||path.length>0&&typeof path.at(-1)==='object')&&equal(a,b))return;
 const paged725=globalThis.SchoolLazyRecords725?.sameKeyedRows(a,b);if(paged725){for(const i of paged725){const x=globalThis.SchoolLazyRecords725.rawAt(a,i),y=globalThis.SchoolLazyRecords725.rawAt(b,i);walk(x,y,[...path,{id:String(x?.id??y.id)}]);}return;}
 const am=keyed(a),bm=keyed(b);
 if(a===undefined&&bm&&path.length&&typeof path.at(-1)==='string'){out.push({path,beforeExists:false,before:null,afterExists:true,after:[],ensureCollection:true});for(const [id,row]of bm)walk(undefined,row,[...path,{id}]);return;}
 if(am&&bm){for(const id of new Set([...am.keys(),...bm.keys()]))walk(am.get(id),bm.get(id),[...path,{id}]);return;}
 if(a&&b&&!Array.isArray(a)&&!Array.isArray(b)&&typeof a==='object'&&typeof b==='object'){for(const k of new Set([...Object.keys(a),...Object.keys(b)])){if(globalThis.SchoolLazyMedia723?.sameField(a,b,k))continue;walk(a[k],b[k],[...path,k]);}return;}
 if(equal(a,b))return;
 out.push({path,beforeExists:a!==undefined,before:a===undefined?null:copyValue(a),afterExists:b!==undefined,after:b===undefined?null:copyValue(b)});
 }walk(before,after,[]);return out;}
function rowIndex(parent,part,scope,maps){if(!Array.isArray(parent))throw Error('مجموعة عمليات غير صالحة');let map=maps.get(scope);if(!map){map=new Map();const visit725=(row,index)=>{if(row?.id!=null&&!map.has(String(row.id)))map.set(String(row.id),index);};if(!globalThis.SchoolLazyRecords725?.scan(parent,visit725))parent.forEach(visit725);maps.set(scope,map);}return map.get(String(part.id))??-1;}
// 546: expose the missing ancestor path without guessing a replacement record
// or rewriting an immutable pending original. Never display record contents.
function missingAncestor546(path,position){
 const readable=path.slice(0,position+1).map(part=>typeof part==='string'?part:part&&typeof part==='object'?'[id]':'[invalid]').join('.');
 const error=Error('تغير أصل العملية قبل اعتمادها: المسار '+readable+' غير موجود في نسخة الاعتماد. راجع السجل المتعارض في مركز المزامنة دون إعادة إنشائه.');
 error.code='OPERATION_CONFLICT';
 error.path=copy(path);
 error.missingAt=position;
 return error;
}
function locate(root,path,maps){let parent=root;for(let i=0;i<path.length-1;i++){const part=path[i];if(typeof part==='string'){if(['__proto__','prototype','constructor'].includes(part))throw Error('مسار غير مسموح');parent=parent?.[part];}else{if(!Array.isArray(parent))throw missingAncestor546(path,i);parent=parent[rowIndex(parent,part,JSON.stringify(path.slice(0,i)),maps)];}if(!parent||typeof parent!=='object')throw missingAncestor546(path,i);}return{parent,last:path.at(-1)};}
function apply(base,changes){return applyCore(base,changes,false);}
// The canonical replay diff has unique, ordered paths. Invalidate only the
// changed collection subtree; a pupil's nested subject list cannot change the
// row-position index of thousands of unrelated grades or academic histories.
function applyReplay566(base,changes){return applyCore(base,changes,true);}
function applyCore(base,changes,scoped){return applyDetached759(copy(base),changes,scoped);}
// A prediction applies ordered groups to a single private working copy. No caller
// can supply a live destination. Discard the entire copy on a failed change.
function beginPrediction759(base){
 const value=copy(base);let failed=false;
 return {value,apply(changes){
  if(failed)throw Error('تعذّر استكمال معاينة المزامنة بعد تعارض سابق.');
  failed=true;
  applyDetached759(value,changes,false);
  failed=false;
  return value;
 }};
}
function applyDetached759(result,changes,scoped){const maps=new Map();
 function invalidate(path){if(!scoped){maps.clear();return;}const key=JSON.stringify(path),prefix=key.slice(0,-1)+',';for(const candidate of maps.keys())if(candidate===key||candidate.startsWith(prefix))maps.delete(candidate);}
 for(const c of changes){if(!Array.isArray(c.path)||!c.path.length||c.path.length>20)throw Error('مسار عملية غير صالح.');if(c.path[0]==='v12'&&c.path[1]==='onlineActivation299')continue;const {parent,last}=locate(result,c.path,maps),scope=JSON.stringify(c.path.slice(0,-1));let exists,value,index=-1;
 if(typeof last==='string'){if(['__proto__','prototype','constructor'].includes(last))throw Error('مسار غير مسموح');exists=Object.hasOwn(parent,last);value=parent[last];}else{index=rowIndex(parent,last,scope,maps);exists=index>=0;value=parent[index];}
 if(c.ensureCollection===true&&!c.beforeExists&&c.afterExists&&Array.isArray(c.after)&&!c.after.length&&Array.isArray(value))continue;
 if(exists===c.afterExists&&(!exists||operationEqual(value,c.after,c.path)))continue;
 if(exists!==c.beforeExists||exists&&!operationEqual(value,c.before,c.path)){const e=Error('تعارض فعلي في العملية نفسها؛ لم تُحذف أي نسخة.');e.code='OPERATION_CONFLICT';e.path=c.path;throw e;}
 if(typeof last==='string'&&last==='id'&&typeof c.path.at(-2)==='object'&&c.afterExists&&String(c.after)!==String(c.path.at(-2).id))throw Error('لا يمكن تغيير معرف سجل موجود.');
 if(typeof last==='string'){if(c.afterExists)parent[last]=copy(c.after);else delete parent[last];if(value&&typeof value==='object'||c.after&&typeof c.after==='object')invalidate(c.path);}else if(c.afterExists){if(index<0){parent.push(copy(c.after));maps.get(scope).set(String(last.id),parent.length-1);}else{parent[index]=copy(c.after);invalidate(c.path.slice(0,-1));}}else if(index>=0){parent.splice(index,1);invalidate(c.path.slice(0,-1));}
 }return result;}
// Historical-only staged equivalents of the canonical diff and apply. Ordinary journal API is unchanged.
function* diffSteps635(before,after){const out=[],copyValue=value=>value;let work=0;function* walk(a,b,path){if(++work%128===0)yield 'historical-effects635';if(ignore(path)||path.length===2&&path[0]==='settings'&&path[1]==='lastLocalChangeAt'||a===b)return;
 // Absent DTO metadata is not a request to delete a school definition.
 // Only new drafts use these rules. Saved operation payloads still replay unchanged.
 const collection527=path.length===1||path.length===2&&path[0]==='v12';
 if(b===undefined&&collection527&&Array.isArray(a)&&a.length===0)return;
 if(b===undefined&&path.length>=2&&['settings','v12'].includes(path[0])&&path[1]==='schoolProfile')return;
 // Exact equality at a school collection or identified row avoids allocating
 // paths/maps for every unchanged historical field. Changed branches retain
 // the original traversal and ordering; no hashes or ignored-field guesses.
 const collection432=Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.length>=32&&(path.length===1||path.length===2&&path[0]==='v12');
 if((collection432||path.length>0&&typeof path.at(-1)==='object')&&equal(a,b))return;
 const paged725=globalThis.SchoolLazyRecords725?.sameKeyedRows(a,b);if(paged725){for(const i of paged725){const x=globalThis.SchoolLazyRecords725.rawAt(a,i),y=globalThis.SchoolLazyRecords725.rawAt(b,i);yield* walk(x,y,[...path,{id:String(x?.id??y.id)}]);}return;}
 const am=keyed(a),bm=keyed(b);
 if(a===undefined&&bm&&path.length&&typeof path.at(-1)==='string'){out.push({path,beforeExists:false,before:null,afterExists:true,after:[],ensureCollection:true});for(const [id,row]of bm)yield* walk(undefined,row,[...path,{id}]);return;}
 if(am&&bm){for(const id of new Set([...am.keys(),...bm.keys()]))yield* walk(am.get(id),bm.get(id),[...path,{id}]);return;}
 if(a&&b&&!Array.isArray(a)&&!Array.isArray(b)&&typeof a==='object'&&typeof b==='object'){for(const k of new Set([...Object.keys(a),...Object.keys(b)])){if(globalThis.SchoolLazyMedia723?.sameField(a,b,k))continue;yield* walk(a[k],b[k],[...path,k]);}return;}
 if(equal(a,b))return;
 out.push({path,beforeExists:a!==undefined,before:a===undefined?null:copyValue(a),afterExists:b!==undefined,after:b===undefined?null:copyValue(b)});
 }yield* walk(before,after,[]);return out;}
function* applySteps635(base,changes){const scoped=true,result=copy(base),maps=new Map();let work=0;yield 'historical-apply635';
 function invalidate(path){if(!scoped){maps.clear();return;}const key=JSON.stringify(path),prefix=key.slice(0,-1)+',';for(const candidate of maps.keys())if(candidate===key||candidate.startsWith(prefix))maps.delete(candidate);}
 for(const c of changes){if(++work%64===0)yield 'historical-apply635';if(!Array.isArray(c.path)||!c.path.length||c.path.length>20)throw Error('مسار عملية غير صالح.');if(c.path[0]==='v12'&&c.path[1]==='onlineActivation299')continue;const {parent,last}=locate(result,c.path,maps),scope=JSON.stringify(c.path.slice(0,-1));let exists,value,index=-1;
 if(typeof last==='string'){if(['__proto__','prototype','constructor'].includes(last))throw Error('مسار غير مسموح');exists=Object.hasOwn(parent,last);value=parent[last];}else{index=rowIndex(parent,last,scope,maps);exists=index>=0;value=parent[index];}
 if(c.ensureCollection===true&&!c.beforeExists&&c.afterExists&&Array.isArray(c.after)&&!c.after.length&&Array.isArray(value))continue;
 if(exists===c.afterExists&&(!exists||operationEqual(value,c.after,c.path)))continue;
 if(exists!==c.beforeExists||exists&&!operationEqual(value,c.before,c.path)){const e=Error('تعارض فعلي في العملية نفسها؛ لم تُحذف أي نسخة.');e.code='OPERATION_CONFLICT';e.path=c.path;throw e;}
 if(typeof last==='string'&&last==='id'&&typeof c.path.at(-2)==='object'&&c.afterExists&&String(c.after)!==String(c.path.at(-2).id))throw Error('لا يمكن تغيير معرف سجل موجود.');
 if(typeof last==='string'){if(c.afterExists)parent[last]=copy(c.after);else delete parent[last];if(value&&typeof value==='object'||c.after&&typeof c.after==='object')invalidate(c.path);}else if(c.afterExists){if(index<0){parent.push(copy(c.after));maps.get(scope).set(String(last.id),parent.length-1);}else{parent[index]=copy(c.after);invalidate(c.path.slice(0,-1));}}else if(index>=0){parent.splice(index,1);invalidate(c.path.slice(0,-1));}
 }return result;}
return{diff,diffView566,diffSteps635,beginPrediction759,apply,applyReplay566,applySteps635,equal,operationEqual,ignore,copy,uploadSnapshot346,uploadView719};});
