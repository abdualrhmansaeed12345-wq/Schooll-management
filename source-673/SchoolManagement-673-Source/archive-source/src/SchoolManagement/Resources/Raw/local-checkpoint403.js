(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolLocalCheckpoint403=api;})(typeof window!=='undefined'?window:globalThis,function(root){
'use strict';
// An outer business transaction already owns a complete rollback image. Its
// synchronous save wrappers can use that same image instead of encoding it again.
const checkpoints=new WeakMap();let active=null;
const shared432=new WeakMap(),school432=d=>String(d?.settings?.schoolCode||d?.v12?.tenant?.schoolId||'').toUpperCase();
function beginShared432(database){const token=Object.freeze({});shared432.set(token,{database,school:school432(database),tree:null});return token;}
function releaseShared432(token){const owner=shared432.get(token);if(owner)owner.tree=null;shared432.delete(token);}
function captureShared432(database,lease){
 const owner=shared432.get(lease);if(!owner||owner.database!==database||owner.school!==school432(database))throw Error('انتهى نطاق نسخة التراجع أو تغيرت المدرسة.');
 const exact=typeof module==='object'&&module.exports?require('./operation-delta250.js').equal:globalThis.SchoolDelta250?.equal;
 // Private detached JSON trees share only proven equal values. Every capture
 // reads the live values again; no dirty flags, clock guesses or cached rights.
 // Normal capture remains unchanged for callers outside this explicit owner.
 const seen=new Set(),json=(value,key)=>{const box=Object.create(null);box[key]=value;const normalized=JSON.parse(JSON.stringify(box));return normalized[key];};
 function share(value,prior,key=''){
  if(exact?.(value,prior))return prior;
  if(value===null||typeof value!=='object'||typeof value.toJSON==='function')return json(value,key);
  if(seen.has(value))throw Error('نسخة التراجع تحتاج بيانات JSON دون مراجع دائرية.');seen.add(value);
  try{if(Array.isArray(value))return Array.from(value,(item,i)=>{const v=share(item,Array.isArray(prior)?prior[i]:undefined,String(i));return v===undefined?null:v;});const out=Object.create(null);for(const key of Object.keys(value)){const v=share(value[key],prior&&typeof prior==='object'&&!Array.isArray(prior)?prior[key]:undefined,key);if(v!==undefined)out[key]=v;}return out;}finally{seen.delete(value);}
 }
 let tree;
 if(root.SchoolLazyMedia723?.enabled())tree=root.SchoolLazyMedia723.cloneJson(database);
 else if(!owner.tree){let legacy432=false;const text=JSON.stringify(database,function(key,value){const descriptor=Object.getOwnPropertyDescriptor(this,key);if(descriptor&&(!('value'in descriptor)||typeof descriptor.value==='function'||typeof descriptor.value==='symbol'||descriptor.value&&typeof descriptor.value==='object'&&'toJSON'in descriptor.value))legacy432=true;return value;});owner.slow=legacy432;tree=JSON.parse(text);}
 else tree=owner.slow||!exact?JSON.parse(JSON.stringify(database)):share(database,owner.tree);
 owner.tree=tree;
 const token=Object.freeze({});checkpoints.set(token,{database,tree});return token;
}
function capture(database){
 const token=Object.freeze({}),json=root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.stringify(database):JSON.stringify(database);
 // Keep byte-for-byte JSON rollback semantics. For a large school the string
 // can use twice its text length on the JS heap while the native save is pending.
 const saved={database};
 if(typeof json==='string'&&json.length>=4194304&&typeof TextEncoder==='function'&&typeof TextDecoder==='function')saved.utf8=new TextEncoder().encode(json);
 else saved.json=json;
 checkpoints.set(token,saved);return token;
}
function isCheckpoint(token){return !!token&&typeof token==='object'&&checkpoints.has(token);}
function restore(target,token){const saved=checkpoints.get(token);if(!saved||saved.database!==target)throw Error('نسخة التراجع لا تخص مساحة العمل الحالية.');if(saved.persistence||saved.appended413||saved.historical452){for(const [object,fields]of [...saved.writes].reverse())for(const [key,descriptor]of [...fields].reverse()){if(descriptor)Object.defineProperty(object,key,descriptor);else delete object[key];}saved.restoreConsistency?.();return target;}const snapshot=saved.tree&&root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(saved.tree):JSON.parse(saved.tree?JSON.stringify(saved.tree):saved.utf8?new TextDecoder().decode(saved.utf8):saved.json);if(root.SchoolLazyMedia723?.enabled())root.SchoolLazyMedia723.hydrate(snapshot);for(const key of Object.keys(target))delete target[key];for(const key of Object.keys(snapshot))Object.defineProperty(target,key,{value:snapshot[key],writable:true,enumerable:true,configurable:true});return target;}
function current(database){return active?.database===database&&!checkpoints.get(active.token)?.persistence?active.token:null;}
function run(database,token,callback){if(checkpoints.get(token)?.database!==database)throw Error('نسخة التراجع لا تخص مساحة العمل الحالية.');const previous=active;active={database,token};try{return callback();}catch(error){if(!root.SchoolLocalValidation512?.ownsRollback529?.(error,database))restore(database,token);throw error;}finally{active=previous;}}
// This narrower checkpoint belongs only to the known schoolV8Persist routine.
// Business transactions still use capture() and their complete rollback image.
function remember(saved,object,key,copy){let fields=saved.writes.get(object);if(!fields){fields=new Map();saved.writes.set(object,fields);}if(fields.has(key))return;let descriptor=Object.getOwnPropertyDescriptor(object,key);if(descriptor&&copy&&'value'in descriptor)descriptor={...descriptor,value:copy(descriptor.value)};fields.set(key,descriptor);}
function capturePersistence(database,restoreConsistency){
 const token=Object.freeze({}),saved={database,persistence:true,writes:new Map(),restoreConsistency};
 const json=value=>value===undefined?undefined:root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(value):JSON.parse(JSON.stringify(value));
 remember(saved,database,'settings',json);
 if(database.v12&&typeof database.v12==='object'){for(const key of ['schoolLicenseUsage','operationCount'])remember(saved,database.v12,key,json);}else remember(saved,database,'v12');
 for(const key of ['audit','v6AuditLog'])remember(saved,database,key,value=>Array.isArray(value)?root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(value):value.slice():value);
 for(const key of ['students','guardians','users','enrollments'])remember(saved,database,key);
 for(const user of database.users||[])if(user&&typeof user==='object')remember(saved,user,'role');
 checkpoints.set(token,saved);return token;
}
function isPersistence(token){return checkpoints.get(token)?.persistence===true;}
function recordWrite(database,object,key){const saved=active?.database===database?checkpoints.get(active.token):null;if(saved?.persistence||saved?.appended413||saved?.historical452)remember(saved,object,key);}
function captureSalary413(database,restoreConsistency){
 const token=Object.freeze({}),saved={database,appended413:true,writes:new Map(),restoreConsistency};
 // The salary engine swaps these containers. Only audit/usage containers are copied;
 // original financial rows and every unrelated historical body remain untouched.
 remember(saved,database,'settings',v=>v?{...v}:v);
 remember(saved,database,'v12',v=>{if(!v)return v;const out={...v};if(Object.hasOwn(v,'schoolLicenseUsage')&&v.schoolLicenseUsage!==undefined)out.schoolLicenseUsage=JSON.parse(JSON.stringify(v.schoolLicenseUsage));return out;});
 for(const key of ['financialVouchers','payments','expenses','salaryTransactions','students','guardians','users','enrollments'])remember(saved,database,key);
 for(const key of ['audit','v6AuditLog'])remember(saved,database,key,v=>Array.isArray(v)?root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(v):v.slice():v);
 for(const u of database.users||[])if(u&&typeof u==='object')remember(saved,u,'role');
 checkpoints.set(token,saved);return token;
}
function captureHistorical452(database,restoreConsistency){
 const token=Object.freeze({}),saved={database,historical452:true,writes:new Map(),restoreConsistency};
 // The import swaps academic containers. Keep financial row bodies by reference;
 // only the existing wrapper's append-only logs/ledger arrays need shallow copies.
 const json=value=>value===undefined?undefined:root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(value):JSON.parse(JSON.stringify(value));
 remember(saved,database,'settings',json);
 remember(saved,database,'v12',value=>{if(!value)return value;const out={...value};for(const name of ['operationLedger','auditChain','journalEntries','journalLines'])if(Array.isArray(value[name]))out[name]=root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(value[name]):value[name].slice();if(Object.hasOwn(value,'schoolLicenseUsage'))out.schoolLicenseUsage=json(value.schoolLicenseUsage);return out;});
 for(const name of ['years','classes','subjects','classSubjects','students','enrollments','grades','academicHistory','historicalResultImports','guardians','studentGuardians292','users'])remember(saved,database,name);
 for(const name of ['audit','v6AuditLog','auditLog','v6StudentClassSnapshot'])remember(saved,database,name,value=>Array.isArray(value)?root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(value):value.slice():value);
 checkpoints.set(token,saved);return token;
}
return {capture,beginShared432,captureShared432,releaseShared432,captureSalary413,captureHistorical452,restore,current,run,isCheckpoint,capturePersistence,isPersistence,recordWrite};
});
