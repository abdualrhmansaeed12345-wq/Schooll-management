/* One coordinator for administrator uploads and refreshes. Credentials stay in memory. */
(function (window, document) {
'use strict';
var failures=0,nextAttempt=0,baselineCache=new Map(),baselineOwners532=new WeakMap(),baselineSources730=new WeakMap(),saveGeneration326=0,idleCheckpoint326=null,baselineStaging327=null,cursorStaging327=null,localCommit327=null,syncPanelOpen328=false;
var acceptedVisibleChanges349=false;
let validationCheckpoint515=null;
function acknowledgedCheckpoint515(seenToken){
 const saved=validationCheckpoint515;
 if(!saved||saved.token===seenToken||saved.database!==window.db||saved.user!==account()||saved.epoch!==window.__workspaceEpoch||saved.key!==key()||saved.known!==baseline())return null;
 return {token:saved.token,before:copy(saved.before),predicted:copy(saved.predicted),priorRevision:saved.priorRevision,remote:saved.known.database,revision:saved.known.revision};
}
var timer=0,timerAt326=0, paused=false, running=false, suppress=false, tail=Promise.resolve(), lastError='',activeRun=null;
var authenticationPaused493=false,pauseOwner495=null;
const localWriteHolds402=new Set();
const localTasks430=new Set(),localWaiters430=new Set(),acknowledgedBases431=new WeakSet();
const localWritesWaiting402=()=>localWriteHolds402.size>0;
async function confirmedLocal765(){
 // Legacy successful bridges resolve without a value. A negative response
 // must never advance the write barrier or mark a repair as saved.
 if(typeof window.SchoolOfflineData?.committed!=='function'||await window.SchoolOfflineData.committed()===false)
  throw Object.assign(Error('لم يتأكد الحفظ على الجهاز. أعد الحفظ محليًا قبل متابعة المزامنة.'),{code:'LOCAL_SAVE_FAILED',localSave327:true});
}
async function waitForLocalWrites430(){
 for(;;){
  if(localWriteHolds402.size){await new Promise(resolve=>localWaiters430.add(resolve));continue;}
  if(window.__schoolNativeHost===true&&window.__schoolNativeSaveFailed===true)throw Object.assign(Error(window.__schoolNativeSaveAck?.message||'لم يتأكد الحفظ المحلي؛ أعد حفظ التعديل قبل تطبيق تغييرات الخادم.'),{code:'LOCAL_SAVE_FAILED',localSave327:true});
  if(window.__schoolNativeHost===true&&window.__schoolNativeSavePending===true){
   if(typeof window.SchoolOfflineData?.committed!=='function')throw Object.assign(Error('خدمة تأكيد الحفظ المحلي غير متاحة.'),{code:'LOCAL_SAVE_FAILED',localSave327:true});
   await confirmedLocal765();continue;
  }
  return;
 }
}
function localTask430(){let finish;const done=new Promise(resolve=>finish=resolve);localTasks430.add(done);return()=>{localTasks430.delete(done);finish();};}
function localApply730(){const finish=localTask430();let activity;try{activity=window.SchoolAutoSync?.beginActivity730?.('applying');}catch(error){finish();throw error;}return()=>{finish();window.SchoolAutoSync?.endActivity730?.(activity);};}
async function syncLocal430(action){
 for(;;){if(localWriteHolds402.size||window.__schoolNativeHost===true&&(window.__schoolNativeSavePending===true||window.__schoolNativeSaveFailed===true)){await waitForLocalWrites430();continue;}const finish=localApply730();try{return await action();}finally{finish();}}
}
function remotePhase730(action){return ['ping','health','sync_status','operation_status'].includes(action)?'checking':['pull','download','admin_delta','bootstrap'].includes(action)?'receiving':'sending';}
async function requestRemote430(action,payload){
 if(window.db?._localSyncV2?.quarantineReviewOnly512===true)throw Object.assign(Error('هذه نسخة رجوع للمراجعة فقط. عد إلى مساحة المدرسة الحالية لإجراء المزامنة؛ لن تُرسل العمليات القديمة من هذه النسخة.'),{code:'QUARANTINE_READ_ONLY512'});
 const u=account(),d=window.db,k=key();await waitForLocalWrites430();
 if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت الجلسة قبل الاتصال.'),{code:'SESSION_CHANGED'});
 const activity=window.SchoolAutoSync?.beginActivity730?.(remotePhase730(action));
 try{return await window.v1392SyncRequest(action,payload);}
 finally{window.SchoolAutoSync?.endActivity730?.(activity);await waitForLocalWrites430();}
}
async function holdLocalWrites402(){
 const context={database:window.db,user:account(),key:key()};localWriteHolds402.add(context);
 let released=false;
 const release=()=>{if(released)return;released=true;localWriteHolds402.delete(context);if(!localWriteHolds402.size){for(const resume of localWaiters430)resume();localWaiters430.clear();schedule(100);}};
 try{
  // Only an existing local SQLite/checkpoint task can precede the writer.
  // Network requests retain their real receipts and wait at the apply boundary.
  // Never make a local transaction wait for the network's timeout or retries.
  await Promise.all([...localTasks430]);
  if(!sameSession(context.user,context.database,context.key))throw Object.assign(Error('تغيرت جلسة المدرسة قبل بدء الحفظ الجماعي.'),{code:'SESSION_CHANGED'});
  return release;
 }catch(error){release();throw error;}
}
function cacheBaseline431(cacheKey,value){if(value?.database===window.db)throw Error('Acknowledged baseline must be detached.');if(value?.database)acknowledgedBases431.add(value.database);baselineOwners532.set(value,window.db);baselineSources730.set(value,baselineSource730());baselineCache.set(cacheKey,value);return value;}
function account(){return window.currentUser;}
function deviceId326(){try{return String(window.__schoolNativeInstallationId||window.SchoolOfflineData?.installationId?.()||window.v1392DeviceCode?.()||window.localStorage.getItem('school.v1393.installation.id')||'');}catch{return '';}}
function cursorKey326(){const c=config();return c.endpoint+'|'+c.schoolId+'|'+deviceId326();}
function cursor326(revision,serverRevision=revision,successful=false){const d=window.db;d._localSyncV2=d._localSyncV2||{};const cursors=d._localSyncV2.deviceCursors326=d._localSyncV2.deviceCursors326||{},c=config(),prior=cursors[cursorKey326()]||{};return cursors[cursorKey326()]={...prior,schoolId:c.schoolId,endpoint:c.endpoint,deviceId:deviceId326(),lastServerRevision:revision,serverCurrentRevision:serverRevision,lastAppliedAt:new Date().toISOString(),...(successful?{lastSuccessfulSync:new Date().toISOString()}: {})};}
async function commitCursor326(revision,serverRevision=revision,successful=false){
 const d=window.db,cursorKey=cursorKey326(),prior=copy(d._localSyncV2?.deviceCursors326?.[cursorKey]);
 const stage=cursorStaging327={database:d,key:cursorKey,prior};cursor326(revision,serverRevision,successful);
 try{const proof=await commitLocal327(persist,true);if(successful&&!proof&&d._localSyncV2?.deviceCursors326?.[cursorKey]){const cursor=d._localSyncV2.deviceCursors326[cursorKey];if(prior?.lastSuccessfulSync)cursor.lastSuccessfulSync=prior.lastSuccessfulSync;else delete cursor.lastSuccessfulSync;}return proof&&{...proof,successful};}
 catch(error){if(d._localSyncV2?.deviceCursors326){if(prior)d._localSyncV2.deviceCursors326[cursorKey]=prior;else delete d._localSyncV2.deviceCursors326[cursorKey];}throw error;}
 finally{if(cursorStaging327===stage)cursorStaging327=null;}
}
function journalCounts620(journal){let pendingCount=0,failedCount=0,conflictCount=0,skippedCount=0;const skipped=o=>o.status==='Skipped'&&!['CorrectedLocalData','CorrectedData461','CancelledData461'].includes(o.repairKind326);for(const o of journal?.operations||[]){if(o.status==='Rejected')failedCount++;else if(o.status==='Conflict')conflictCount++;else if(o.status==='Skipped'){if(skipped(o))skippedCount++;}else if(o.status!=='Acknowledged')pendingCount++;}for(const o of journal?.history||[])if(skipped(o))skippedCount++;return {pendingCount,failedCount,conflictCount,skippedCount};}
function diagnostics326(){const d=window.db||{},ops=d._localSyncAck317?.operations||[],ckey=cursorKey326(),counts=journalCounts620(d._localSyncAck317),cursor=cursorStaging327?.database===d&&cursorStaging327.key===ckey?cursorStaging327.prior||{}:d._localSyncV2?.deviceCursors326?.[ckey]||{};return {deviceId:deviceId326(),schoolId:config().schoolId,lastServerRevision:cursor.lastServerRevision??cachedBaseline730()?.revision??null,serverCurrentRevision:cursor.serverCurrentRevision??null,lastSuccessfulSync:cursor.lastSuccessfulSync||null,...counts,dependencyGroupCount:window.SchoolSyncAck317?.heldGroups326?.({operations:ops,groups:Array.isArray(d._localSyncAck317?.groups)?d._localSyncAck317.groups:[]})?.size||0,localExclusions:(d._localSyncV2?.excludedChanges326||[]).length,localConflictFields:(d._localSyncV2?.conflictPaths326||[]).length};}

// Keep the old acknowledged base until the local data/cursor commit succeeds.
// A lost native callback may cause a safe replay, never a silently skipped download.
async function persistBaseline326(database,revision,serverRevision=revision,successful=false,prepared408=null){
 const d=window.db,u=account(),k=key(),bkey=baselineKey(),priorRevision=d.v12?.tenant?.revision;let snapshot,snapshotHash400;
 // A fused checkpoint already owns a detached baseline. Verify both its
 // source and returned values; a stale candidate takes the existing path.
 if(prepared408&&adoptSignatureCandidate368(database,prepared408.proof)&&adoptSignatureCandidate368(prepared408.database,prepared408.proof)){snapshot=prepared408.database;snapshotHash400=prepared408.proof.hash;}
 else if(window.SchoolBackgroundSync349?.planningAvailable368?.()){const prepared=await window.SchoolBackgroundSync349.snapshot368(database);if(!sameSession(u,d,k)||baselineKey()!==bkey)throw Object.assign(Error('تغيرت الجلسة قبل حفظ الأساس.'),{code:'SESSION_CHANGED'});snapshot=prepared.database;if(!adoptSignatureCandidate368(snapshot,prepared.proof))throw Error('لم تطابق بصمة نسخة الأساس.');snapshotHash400=prepared.proof.hash;}else snapshot=copy(database);
 if(!snapshot)throw Error('تعذر تجهيز نسخة الأساس للحفظ المحلي.');
 const saved={revision,signature:snapshotHash400||signature(snapshot),signatureVersion:4,database:snapshot,savedAt:new Date().toISOString()};
 // Native serialization embeds this next base in the same SQLite transaction
 // as the ACK journal and cursor. Readers still see the old confirmed base.
 acknowledgedBases431.add(snapshot);
  const stage=baselineStaging327={database:d,key:bkey,value:saved};
 d.v12=d.v12||{};d.v12.tenant=d.v12.tenant||{};d.v12.tenant.revision=revision;
 try{const proof=await commitCursor326(revision,serverRevision,successful);cacheBaseline431(bkey,saved);acknowledge(saved.signature);if(!(window.__schoolNativeHost&&proof))try{window.localStorage.setItem(bkey,JSON.stringify(saved));}catch(_){/* The exact base is already in the acknowledged native snapshot. */}return proof;}
 catch(error){
  if(window.db===d&&d.v12?.tenant){if(priorRevision===undefined)delete d.v12.tenant.revision;else d.v12.tenant.revision=priorRevision;}
  throw error;
 }
 finally{if(baselineStaging327===stage)baselineStaging327=null;}
}
function ackPending317(){const j=window.db?._localSyncAck317;return !!(j?.operations?.some(x=>!['Acknowledged','Skipped'].includes(x.status))||j?.groups?.some(x=>!x.completed));}
function onlyReviewPending326(){const j=window.db?._localSyncAck317;if(!j||!Array.isArray(j.groups)||!Array.isArray(j.operations)||!window.SchoolSyncAck317?.heldGroups326)return false;const held=window.SchoolSyncAck317.heldGroups326(j),ids=new Set([...held.keys()].flatMap(g=>g.operationIds));return held.size>0&&j.groups.some(g=>!g.completed&&held.has(g))&&j.groups.every(g=>g.completed||held.has(g))&&j.operations.every(o=>['Acknowledged','Skipped'].includes(o.status)||ids.has(o.operationId));}
function ackBlocked317(){return window.db?._localSyncAck317?.operations?.find(x=>['Conflict','Rejected'].includes(x.status));}
function ackError319(op){return Object.assign(Error(op.lastError?.message||'تحتاج العملية المحفوظة مراجعة إقرارها.'),{code:op.lastError?.code||'OPERATION_VALIDATION',details:{...op.lastError?.details,operationId:op.operationId,retryable:false}});}
function admin(){var u=account(),role=String(u&&u.role||'').replace(/[\s_-]/g,'').toLowerCase();return u&&u.active!==false&&!u.deletedAt&&(['admin','administrator','systemadmin','systemadministrator','manager','principal','schooladmin','schooladministrator','schoolmanager','viceprincipal','deputy','assistantmanager','مدير','مديرعام','مديرالنظام','مديرالمدرسة','مديرالمدرسه','وكيل','وكيلالمدرسة','وكيلالمدرسه','نائبمدير','نائبمديرالمدرسة','نائبمديرالمدرسه'].indexOf(role)>=0||u.isFullAdmin===true||String(u.username||'').toLowerCase()==='admin');}
function config(){if(window.SchoolSyncProfileCore)return window.SchoolSyncProfileCore.config(window.db);var d=window.db||{},s=d.settings||{},t=d.v12&&d.v12.tenant||{},v=s.syncV6||{},raw={endpoint:s.syncUrl||s.syncApiUrl||t.endpoint||v.endpoint||'',schoolId:s.schoolCode||t.schoolId||v.schoolId||'',token:s.syncToken||t.token||v.token||''};try{return window.SchoolServer&&window.SchoolServer.config?window.SchoolServer.config(raw):raw}catch(_){return raw}}
function key(){var c=config();return'school.auto.synced.'+c.endpoint+'|'+c.schoolId;}
function signatureHash(text){let a=2166136261,b=5381;for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),16777619);b=((b<<5)+b)^text.charCodeAt(i);}return text.length+':'+(a>>>0)+':'+(b>>>0);}
// The canonical view is already a plain JSON tree. Feed the identical UTF-16
// code units to the legacy hash without first materializing its whole document.
function signatureJson719(view){
 let length=0,a=2166136261,b=5381;
 const keys=new Map(),imul=Math.imul;
 function feed(text){
  length+=text.length;
  for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=imul(a^c,16777619);b=((b<<5)+b)^c;}
 }
 function string(value){
  if(value.length<=16384){feed(JSON.stringify(value));return;}
  feed('"');
  for(let start=0;start<value.length;){
   let end=Math.min(start+16384,value.length);
   if(end<value.length&&value.charCodeAt(end-1)>=0xd800&&value.charCodeAt(end-1)<=0xdbff&&value.charCodeAt(end)>=0xdc00&&value.charCodeAt(end)<=0xdfff)end--;
   feed(JSON.stringify(value.slice(start,end)).slice(1,-1));start=end;
  }
  feed('"');
 }
 function emit(value){
  if(value===null||typeof value!=='object'){
   if(typeof value==='string')string(value);
   else feed(JSON.stringify(value)??'null');
   return;
  }
  if(Array.isArray(value)){
   feed('[');
   for(let i=0;i<value.length;i++){if(i)feed(',');emit(value[i]);}
   feed(']');return;
  }
  feed('{');let first=true;
  for(const key of Object.keys(value)){
   const field=value[key];
   if(field===undefined||typeof field==='function'||typeof field==='symbol')continue;
   if(!first)feed(',');first=false;
   let quoted=keys.get(key);
   if(quoted===undefined){quoted=JSON.stringify(key);if(keys.size<512)keys.set(key,quoted);}
   feed(quoted);feed(':');emit(field);
  }
  feed('}');
 }
 emit(view);return length+':'+(a>>>0)+':'+(b>>>0);
}
function binarySignature(value){let a=2166136261,b=5381;for(let i=0;i<value.length;i++){a=Math.imul(a^value.charCodeAt(i),16777619);b=((b<<5)+b)^value.charCodeAt(i);}return'@binary:'+value.length+':'+(a>>>0)+':'+(b>>>0);}
// Only verified, immutable native references share these short signatures.
// New staged copies can reuse them without retaining attachment bodies. Both
// the entry count and retained string bytes are bounded within one document.
const signatureBinary723={generation:'',bytes:0,values:new Map()};
function lazyBinarySignature723(media,object,key,binaryCache){
 const ref=media?.reference(object,key);if(!ref)return null;
 const marker=media.field(object,key); // Checks the current native generation even on a cache hit.
 if(signatureBinary723.generation!==ref.generation){signatureBinary723.values.clear();signatureBinary723.bytes=0;signatureBinary723.generation=ref.generation;}
 const token='@lazy723:'+ref.generation+':'+marker.$schoolLazyBlob723+':'+marker.bytes,key723=marker.$schoolLazyBlob723+':'+marker.bytes;
 let entry=signatureBinary723.values.get(key723);
 if(entry){signatureBinary723.values.delete(key723);signatureBinary723.values.set(key723,entry);}
 else{
  // A prior candidate was produced by these same worker functions. Keep its
  // original hash when adopting the exact registered reference on the UI.
  const prior=binaryCache.get(token),native=media.textProof724?.(object,key),value=native?.signature||(typeof prior==='string'&&/^@binary:\d{1,10}:\d{1,10}:\d{1,10}$/.test(prior)?prior:binarySignature(object[key]));
  const bytes=2*(key723.length+value.length);entry={value,bytes};
  while(signatureBinary723.values.size>=131072||signatureBinary723.bytes+bytes>32*1024*1024){const oldest=signatureBinary723.values.keys().next().value;if(oldest===undefined)break;signatureBinary723.bytes-=signatureBinary723.values.get(oldest).bytes;signatureBinary723.values.delete(oldest);}
  signatureBinary723.values.set(key723,entry);signatureBinary723.bytes+=bytes;
 }
 binaryCache.set(token,entry.value);return {value:entry.value};
}
// Verify every business value on each call, including edits made without saveDb.
// Reuse the hash only after comparison with the exact prior canonical view.
// Weak keys release the view when its workspace/baseline is no longer used.
const signatureViews367=new WeakMap();
function signatureCore(db,compactBinary,ignoreMigration=true,ignoreDelta=true,activation318=false,canonicalRows327=false,legacy327=true,ignoreLocalClock353=false,candidateOnly367=false){
 const cached367=compactBinary&&ignoreMigration&&ignoreDelta&&!activation318&&canonicalRows327&&!legacy327&&ignoreLocalClock353&&db&&typeof db==='object'?signatureViews367.get(db):null;
 const compatible367=!!cached367&&cached367.ignore===window.SchoolDelta250?.ignore;
 const binaryCache=compatible367?cached367.binary:new Map(),ignoredPaths365=new Map();
 const media723=window.SchoolLazyMedia723,records725=window.SchoolLazyRecords725;
 if(candidateOnly367&&!compatible367)return null;
 const rawView725=value=>window.SchoolDelta250?.uploadView719?window.SchoolDelta250.uploadView719(value):value;
 // Worker proofs only cover business data. Pages in the historic journal
 // must not select a different comparison mode or force an outbox scan.
 const paged725=records725?.enabled()&&records725.contains(ignoreDelta&&db?rawView725(db):db);
 function lazyBinary723(object,key,binary){return binary?lazyBinarySignature723(media723,object,key,binaryCache):null;}
 // Derive policy from the current code, never a Worker's candidate path flags.
 // Array rows share paths; decide once per signature without caching values.
 const ignoredPath365=(path,k)=>{const full=path?path+'.'+k:k;if(!ignoredPaths365.has(full))ignoredPaths365.set(full,window.SchoolDelta250?.ignore((path?path.split('.'):[]).concat(k)));return ignoredPaths365.get(full);};
 const localSettings=new Set(['localWorkspace435','hybridLink435','hostedPrimary489','hostedDraft489','syncV6','syncUrl','syncApiUrl','syncToken','managerCredential375','fixedSecurityCode','syncEnabled','autoSync','syncPolicyConfigured','syncValidatedAt','syncValidatedEndpoint','syncOriginalUrl','syncRoutePending','localSetupPending','localSetupOwnerId','localRestoreAwaitingSyncSetup','localRestorePreviousAutoSync','appVersion','appBuild','offlineAccount','officeBaseline','officePending']);
 const omitted367=(path,k)=>path===''&&['audit','logs','_sync','_localSync302','_localSyncV2'].includes(k)||['lastLogin','lastLoginAt','lastSeenAt','lastSyncAt','passwordFirstPromptSeenAt','updatedAt','savedAt','lastMigrationAt'].includes(k)||ignoredPath365(path,k)||path==='settings'&&(localSettings.has(k)||k==='lastLocalChangeAt')||path==='v12'&&['tenant','lastSyncAt','status','adminSyncReceipts','notificationSession'].includes(k);
 function schema367(value,path){const keys=Object.keys(value),known=cached367.schemas.get(path)||[];let plan=known.find(p=>p.keys.length===keys.length&&p.keys.every((k,i)=>k===keys[i]));if(!plan){plan={keys,fields:keys.filter(k=>!omitted367(path,k)).map(k=>({key:k,path:path?path+'.'+k:k}))};known.push(plan);cached367.schemas.set(path,known);}return plan;}
 function matches367(value,prior,path){
  if(value==null||typeof value!=='object'){
   if(typeof value==='string'&&(path==='data'||path==='dataUrl'||path.endsWith('.data')||path.endsWith('.dataUrl'))&&(value.length>256||/^data:[^,]+;base64,/i.test(value))){if(!binaryCache.has(value))binaryCache.set(value,binarySignature(value));return binaryCache.get(value)===prior;}
   return value===prior||Number.isNaN(value)&&Number.isNaN(prior);
  }
  if(!prior||typeof prior!=='object'||Array.isArray(value)!==Array.isArray(prior))return false;
  if(Array.isArray(value)){
   if(value.length!==prior.length)return false;
   // Canonical arrays often already have the same order (component IDs,
   // permissions and chronological audit IDs). Exact positional comparison
   // needs no ID set, prior index or second walk. Reordered keyed rows still
   // take the original ID-based comparison below.
   let ordered=true;for(let i=0;i<value.length;i++){if(!matches367(value[i],prior[i],path+'[]')){ordered=false;break;}}if(ordered)return true;
   let keyed=true;const ids=new Set();for(const row of value){if(!row||typeof row!=='object'||Array.isArray(row)||row.id==null){keyed=false;break;}const id=String(row.id);if(ids.has(id)){keyed=false;break;}ids.add(id);}
   if(keyed){if(!prior.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&x.id!=null))return false;let index=cached367.indexes.get(prior);if(!index){index=new Map(prior.map(x=>[String(x.id),x]));cached367.indexes.set(prior,index);}for(const row of value)if(!index.has(String(row.id))||!matches367(row,index.get(String(row.id)),path+'[]'))return false;return true;}
   for(let i=0;i<value.length;i++)if(!matches367(value[i],prior[i],path+'[]'))return false;return true;
  }
  const plan=schema367(value,path);let count=cached367.sizes.get(prior);if(count===undefined){count=Object.keys(prior).length;cached367.sizes.set(prior,count);}if(plan.fields.length!==count)return false;
  for(const field of plan.fields){if(media723?.sameField(value,prior,field.key))continue;const binary=lazyBinary723(value,field.key,field.key==='data'||field.key==='dataUrl');if(binary){if(binary.value!==prior[field.key])return false;continue;}const current=value[field.key],previous=prior[field.key];if((current===undefined||typeof current==='object'&&current!==null)&&!Object.hasOwn(prior,field.key))return false;
   // Most grade/audit fields are primitives. Compare them in this frame instead
   // of making a recursive call and inspecting the path for every scalar.
   if(current===null||typeof current!=='object'){
    if(typeof current==='string'&&(field.key==='data'||field.key==='dataUrl')&&(current.length>256||/^data:[^,]+;base64,/i.test(current))){if(!matches367(current,previous,field.path))return false;}
    else if(current!==previous&&!(Number.isNaN(current)&&Number.isNaN(previous)))return false;
   }else if(!matches367(current,previous,field.path))return false;
  }return true;
 }
 function rawMatches725(value,prior,path){
  if(value===null||prior===null||typeof value!=='object'||typeof prior!=='object')return value===prior||Number.isNaN(value)&&Number.isNaN(prior);
  if(Array.isArray(value)!==Array.isArray(prior))return false;
  if(Array.isArray(value)){
   // Immutable page references and dirty rows retain their native generation
   // checks. A status/clock change must not read the school's unchanged pages.
   const paged=records725.equal(value,prior,(a,b)=>rawMatches725(a,b,path+'[]'));
   if(paged!==null&&paged!==undefined)return paged;
   if(value.length!==prior.length)return false;
   for(let i=0;i<value.length;i++)if(Object.hasOwn(value,i)!==Object.hasOwn(prior,i)||!rawMatches725(value[i],prior[i],path+'[]'))return false;
   return true;
  }
  const keys=Object.keys(value).filter(k=>!omitted367(path,k)),priorKeys=Object.keys(prior).filter(k=>!omitted367(path,k));
  if(keys.length!==priorKeys.length)return false;
  for(const k of keys){
   if(!Object.hasOwn(prior,k))return false;
   if(media723?.sameField(value,prior,k)){media723.field(value,k);media723.field(prior,k);continue;}
   const liveRef=media723?.reference(value,k),priorRef=media723?.reference(prior,k);
   if(liveRef||priorRef){if(liveRef)media723.field(value,k);if(priorRef)media723.field(prior,k);return false;}
   if(!rawMatches725(value[k],prior[k],path?path+'.'+k:k))return false;
  }
  return true;
 }
 if(compatible367&&(cached367.raw725===true?paged725&&rawMatches725(rawView725(db),cached367.view,''):matches367(db,cached367.view,'')))return cached367.hash;
 if(candidateOnly367)return null;
 if(compatible367)binaryCache.clear();
 const sourceOrder403=[];let customSerialization719=false;
 // Cache field policies, never record values, for matching shapes at a path.
 // A bounded cache falls back to the same per-field decisions when full.
 // The first visit stays depth-first to preserve existing proof path order.
 const stablePlans403=new Map();let stablePlanCount403=0;
 function stablePlan403(keys,path){
  const known=stablePlans403.get(path);
  if(known)for(const candidate of known){if(candidate.keys.length!==keys.length)continue;let same=true;for(let i=0;i<keys.length;i++)if(keys[i]!==candidate.keys[i]){same=false;break;}if(same)return candidate.fields;}
  return null;
 }
 function stableField403(k,path){
   if(path===''&&['audit','logs','_sync','_localSync302','_localSyncV2'].includes(k))return null;
   if(['lastLogin','lastLoginAt','lastSeenAt','lastSyncAt','passwordFirstPromptSeenAt','updatedAt','savedAt'].includes(k)||ignoreMigration&&k==='lastMigrationAt')return null;
   const activationPath=path==='v12'&&k==='onlineActivation299'||path.startsWith('v12.onlineActivation299');
   const oldLocal327=legacy327&&(path==='v12'&&k==='offlineAttendanceLease'||path==='v12.schoolLicense'&&k==='verifiedAt');
   const ignored=oldLocal327?false:activation318&&activationPath?path==='v12.onlineActivation299'&&['checkedAt','leaseValidUntil'].includes(k):ignoredPath365(path,k);
   if(ignoreDelta&&ignored)return null;
   if(path==='settings'&&(localSettings.has(k)||ignoreLocalClock353&&k==='lastLocalChangeAt'))return null;
   if(path==='v12'&&['tenant','lastSyncAt','status','adminSyncReceipts','notificationSession'].includes(k))return null;
   const child=path?path+'.'+k:k;return{key:k,path:child,binary:compactBinary&&/(?:^|\.)(?:data|dataUrl)$/.test(child)};
 }
 function scalar403(value,binary){
  if(typeof value==='function')customSerialization719=true;
  if(binary&&typeof value==='string'&&(value.length>256||/^data:[^,]+;base64,/i.test(value))){if(!binaryCache.has(value))binaryCache.set(value,binarySignature(value));return binaryCache.get(value);}return value;
 }
 function stable(value,path){
  if(value==null||typeof value!=='object')return scalar403(value,compactBinary&&/(?:^|\.)(?:data|dataUrl)$/.test(path));
  if(Array.isArray(value)){
   const child=path+'[]';if(paged725&&(records725.isArray(value)||value.length>=128))return records725.mapView(value,x=>stable(x,child),canonicalRows327);const rows=value.map(x=>stable(x,child));
   if(canonicalRows327&&value.every(x=>x&&typeof x==='object'&&!Array.isArray(x)&&x.id!=null)&&new Set(value.map(x=>String(x.id))).size===value.length){sourceOrder403.push([rows,rows.slice()]);rows.sort((a,b)=>String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0);}return rows;
  }
  const out={},keys=Object.keys(value),plan=stablePlan403(keys,path);
  if(plan){for(const field of plan){const binary=lazyBinary723(value,field.key,field.binary);if(binary){out[field.key]=binary.value;continue;}if(media723?.copyField(out,value,field.key))continue;const current=value[field.key];out[field.key]=current===null||typeof current!=='object'?scalar403(current,field.binary):stable(current,field.path);}}
  else{const fields=[];for(const k of keys.slice().sort()){const field=stableField403(k,path);if(!field)continue;fields.push(field);const binary=lazyBinary723(value,k,field.binary);if(binary){out[k]=binary.value;continue;}if(media723?.copyField(out,value,k))continue;const current=value[k];out[k]=current===null||typeof current!=='object'?scalar403(current,field.binary):stable(current,field.path);}
   const known=stablePlans403.get(path);if(stablePlanCount403<4096&&keys.length<=128&&(!known||known.length<32)){if(known)known.push({keys,fields});else stablePlans403.set(path,[{keys,fields}]);stablePlanCount403++;}
  }return out;
 }
 const view=stable(db,'');
 const manyRows=group=>group&&Object.values(group).some(value=>Array.isArray(value)&&value.length>=4096);
 const bounded=!customSerialization719&&(media723?.enabled()||manyRows(view)||manyRows(view?.v12));
 const hash=bounded?signatureJson719(view):signatureHash(JSON.stringify(view));
 // Hash the same canonical order, then retain the source order for comparison.
 // The unchanged UI can verify rows directly; reordered IDs still use the exact
 // keyed fallback above. This does not trust row identity or a save counter.
 for(const [rows,ordered]of sourceOrder403)for(let i=0;i<rows.length;i++)rows[i]=ordered[i];
 if(compactBinary&&ignoreMigration&&ignoreDelta&&!activation318&&canonicalRows327&&!legacy327&&ignoreLocalClock353&&db&&typeof db==='object')signatureViews367.set(db,{view:paged725?media723.clone(rawView725(db)):view,raw725:!!paged725,hash,binary:binaryCache,paths:ignoredPaths365,indexes:new WeakMap(),sizes:new WeakMap(),schemas:new Map(),ignore:window.SchoolDelta250?.ignore});
 return hash;
}
// Verify the exact 352 signature before adopting the clock-free business view.
const signature352=db=>signatureCore(db,true,true,true,false,true,false);
const signature=db=>signatureCore(db,true,true,true,false,true,false,true),signaturePre327=db=>signatureCore(db,true),signatureV2=db=>signatureCore(db,false),signatureV3=db=>signatureCore(db,true,false,false),signatureV302=db=>signatureCore(db,true,true,false);
// The Worker runs these same functions from this loaded source. No network code
// or school data becomes executable code. A returned view remains a candidate:
// signature() compares all current business values before using its hash.
window.__schoolBackgroundSignatureSource367='(function(){const window=globalThis;const signatureViews367=new WeakMap();const signatureBinary723={generation:"",bytes:0,values:new Map()};'+signatureHash.toString()+'\n'+signatureJson719.toString()+'\n'+binarySignature.toString()+'\n'+lazyBinarySignature723.toString()+'\n'+signatureCore.toString()+'\n'+signatureV249.toString()+'\n'+legacySignature.toString()+'\n'+verifyBaselineWorker730.toString()+';globalThis.SchoolSignatureWorker367=database=>{const hash=signatureCore(database,true,true,true,false,true,false,true),entry=signatureViews367.get(database);return {hash,view:entry.view,raw725:entry.raw725===true,binary:[...entry.binary],paths:[...entry.paths]};};globalThis.SchoolVerifyBaselineWorker730=verifyBaselineWorker730;})();';
function adoptSignatureCandidate368(database,result){
 if(typeof result?.hash!=='string'||!result.view||!Array.isArray(result.binary)||!Array.isArray(result.paths))throw Error('Invalid local signature preparation.');
 signatureViews367.set(database,{view:result.view,raw725:result.raw725===true,hash:result.hash,binary:new Map(result.binary),paths:new Map(result.paths),indexes:new WeakMap(),sizes:new WeakMap(),schemas:new Map(),ignore:window.SchoolDelta250?.ignore});
 return signatureCore(database,true,true,true,false,true,false,true,true)===result.hash;
}
async function warmSignature367(database,options){
 const worker=window.SchoolBackgroundSync349;
 if(!database||typeof database!=='object'||!worker?.available?.()||typeof worker.signature367!=='function')return;
 if(signatureCore(database,true,true,true,false,true,false,true,true)!==null)return;
 const view={};for(const k of Object.keys(database))if(!['_localSync302','_localSyncAck317','_localSyncV2','_localDeviceCommands326'].includes(k))view[k]=database[k];
 try{const result=await worker.signature367(view,options);if(typeof result?.hash!=='string'||!result.view||!Array.isArray(result.binary)||!Array.isArray(result.paths))throw Error('Invalid local signature preparation.');signatureViews367.set(database,{view:result.view,raw725:result.raw725===true,hash:result.hash,binary:new Map(result.binary),paths:new Map(result.paths),indexes:new WeakMap(),sizes:new WeakMap(),schemas:new Map(),ignore:window.SchoolDelta250?.ignore});}
 catch(error){window.__schoolSignaturePreparationError367=String(error.code||'SIGNATURE_PREPARATION_FAILED');/* Exact synchronous verification remains available after a worker failure. */}
}
// Keep serialization off the WebView thread. A sliced input may span user edits:
// recheck current business values, native save generation and the immutable
// journal's delivery state before dispatching these exact bytes to SQLite.
function deliveryEpoch368(d){const j=d._localSyncAck317;return JSON.stringify([j?.updatedAt,j?.operations?.map(o=>[o.operationId,o.payloadHash,o.status,o.retryCount,o.receivedByServer,o.validationRequest338,o.serverRevision,o.serverPhase,o.lastAttemptAt,o.lastError]),j?.groups?.map(g=>[g.operationIds,g.completed,g.acceptedRevision,g.transactionId,g.phase]),d.v12?.tenant,d._localSyncV2?.deviceCursors326,d._localSyncV2?.excludedChanges326,d._localSyncV2?.conflictPaths326,d._localDeviceCommands326]);}
async function serializeLocal368(d){
 if(!window.SchoolBackgroundSync349?.planningAvailable368?.())return JSON.stringify(d);
 const u=account(),k=key();
 for(;;){
  if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت الجلسة قبل حفظ عمليات الجهاز.'),{code:'SESSION_CHANGED'});
  const generation=window.__schoolNativeSaveGeneration,j=d._localSyncAck317,base=d._localSync302,epoch=deliveryEpoch368(d),prepared=await window.SchoolBackgroundSync349.serialize368(d);
  if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت الجلسة أثناء حفظ عمليات الجهاز.'),{code:'SESSION_CHANGED'});
  if(generation===window.__schoolNativeSaveGeneration&&j===d._localSyncAck317&&base===d._localSync302&&epoch===deliveryEpoch368(d)&&adoptSignatureCandidate368(d,prepared.proof))return prepared.json;
  await new Promise(resolve=>setTimeout(resolve,100));
 }
}
async function saveLocal370(d){
 const u=account(),k=key(),epoch=window.__workspaceEpoch;await prepareBaseline730();
 if(!sameSession(u,d,k)||epoch!==window.__workspaceEpoch)throw Object.assign(Error('تغيرت الجلسة قبل حفظ عمليات الجهاز.'),{code:'SESSION_CHANGED'});
 if(window.__schoolNativeHost!==true||window.v139NativeSavePrepared370?.supported!==true||!window.SchoolBackgroundSync349?.planningAvailable368?.()){
  const json=await serializeLocal368(d);
  if(window.__schoolNativeHost===true){if(typeof window.v139NativeSaveJson!=='function'||window.v139NativeSaveJson(json)===false)throw Error('تعذر إرسال الحفظ إلى خدمة تخزين الجهاز.');window.__schoolSyncInternalSaveGeneration326=window.__schoolNativeSaveGeneration;}
  else window.localStorage.setItem('school.management.full.v1',json);
  return {localSnapshot400:true,signature:signature(JSON.parse(json)),generation:Number(window.__schoolNativeSaveGeneration||0),sequence:Number(window.__schoolNativeSaveSeq||0)+(window.__schoolNativeSaveDispatchedGeneration===window.__schoolNativeSaveGeneration?0:1)};
 }
 for(;;){
  if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت الجلسة قبل حفظ عمليات الجهاز.'),{code:'SESSION_CHANGED'});
  const generation=window.__schoolNativeSaveGeneration,epoch=deliveryEpoch368(d),journal=d._localSyncAck317,base=d._localSync302,c=config();
  const known=localBaseline532(d);
  const database={...d};if(known?.database)delete database._localSync302;
  const prepared=await window.SchoolBackgroundSync349.packet370({database,known:known?{database:known.database,revision:known.revision,signature:known.signature}:null,schoolId:c.schoolId,endpoint:c.endpoint},()=>sameSession(u,d,k)&&generation===window.__schoolNativeSaveGeneration);
  if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت الجلسة أثناء حفظ عمليات الجهاز.'),{code:'SESSION_CHANGED'});
  // A Worker snapshot is only a candidate. Keep the exact current business
  // comparison and delivery epoch, including edits that did not call saveDb.
  if(generation===window.__schoolNativeSaveGeneration&&epoch===deliveryEpoch368(d)&&journal===d._localSyncAck317&&base===d._localSync302&&window.SchoolBackgroundSync349.localPacketCurrent403?.(prepared)!==false&&adoptSignatureCandidate368(d,prepared.proof)){
   if(window.v139NativeSavePrepared370(prepared)===false)throw Error('لم تقبل خدمة الجهاز نسخة الحفظ المجهزة.');
   window.__schoolSyncInternalSaveGeneration326=window.__schoolNativeSaveGeneration;
   return {localSnapshot400:true,signature:prepared.proof.hash,generation:Number(window.__schoolNativeSaveGeneration),sequence:Number(window.__schoolNativeSaveSeq||0)+(window.__schoolNativeSaveDispatchedGeneration===window.__schoolNativeSaveGeneration?0:1)};
  }
  await new Promise(resolve=>setTimeout(resolve,100));
 }
}
async function prepareLocalDatabase403(d,generation,accept){
 const u=account(),k=key(),workspaceEpoch=window.__workspaceEpoch;await prepareBaseline730();
 if(!sameSession(u,d,k)||workspaceEpoch!==window.__workspaceEpoch)throw Object.assign(Error('تغيرت مساحة العمل أثناء تجهيز الحفظ المحلي.'),{code:'SESSION_CHANGED'});
 for(;;){
  if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت مساحة العمل أثناء تجهيز الحفظ المحلي.'),{code:'SESSION_CHANGED'});
  if(generation!==window.__schoolNativeSaveGeneration)return false;
  const epoch=deliveryEpoch368(d),journal=d._localSyncAck317,base=d._localSync302,c=config();
  const known=localBaseline532(d);
  const database={...d};if(known?.database)delete database._localSync302;
  const prepared=await window.SchoolBackgroundSync349.packet370({database,known:known?{database:known.database,revision:known.revision,signature:known.signature}:null,schoolId:c.schoolId,endpoint:c.endpoint},()=>sameSession(u,d,k)&&generation===window.__schoolNativeSaveGeneration);
  if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت مساحة العمل أثناء تجهيز الحفظ المحلي.'),{code:'SESSION_CHANGED'});
  if(generation!==window.__schoolNativeSaveGeneration)return false;
  // Dispatch in this same continuation after exact comparison. Neither a save
  // generation nor the Worker result alone proves that all live edits match.
  if(epoch===deliveryEpoch368(d)&&journal===d._localSyncAck317&&base===d._localSync302&&window.SchoolBackgroundSync349.localPacketCurrent403?.(prepared)!==false&&adoptSignatureCandidate368(d,prepared.proof))return accept(prepared);
  await yieldUi400();
 }
}
// Verify, rather than discard or blindly trust, exact bases saved before owner
// metadata was removed from the business signature. IDs/payloads stay immutable.
const signatureDelta318=db=>signatureCore(db,true,true,true,true);
function signatureV249(db){
 const localSettings=new Set(['localWorkspace435','hybridLink435','hostedPrimary489','hostedDraft489','syncV6','syncUrl','syncApiUrl','syncToken','managerCredential375','fixedSecurityCode','syncEnabled','autoSync','syncPolicyConfigured','syncValidatedAt','syncValidatedEndpoint','syncOriginalUrl','syncRoutePending','localSetupPending','localSetupOwnerId','appVersion','appBuild','offlineAccount','officeBaseline','officePending']);
 function stable(value,path){if(value==null||typeof value!=='object')return value;if(Array.isArray(value))return value.map((x,i)=>stable(x,path+'[]'));
  const out={};for(const k of Object.keys(value).sort()){if(path===''&&['audit','logs','_sync','_localSync302'].includes(k))continue;if(['lastLogin','lastLoginAt','lastSeenAt','lastSyncAt'].includes(k))continue;if(path==='settings'&&localSettings.has(k))continue;if(path==='v12'&&['tenant','lastSyncAt','status','adminSyncReceipts','notificationSession'].includes(k))continue;out[k]=stable(value[k],path?path+'.'+k:k);}return out;}
 const text=JSON.stringify(stable(db,''));let a=2166136261,b=5381;for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),16777619);b=((b<<5)+b)^text.charCodeAt(i);}return text.length+':'+(a>>>0)+':'+(b>>>0);
}
function legacySignature(db){
 var text=JSON.stringify(db,function(k,v){
  if(this===db&&['audit','logs','_sync','_localSync302'].indexOf(k)>=0)return;
  if(['lastLogin','lastLoginAt','lastSeenAt','lastSyncAt'].indexOf(k)>=0)return;
  if(db.settings&&this===db.settings&&/^(syncV6|syncUrl|syncApiUrl|syncToken|syncEnabled|autoSync|syncPolicyConfigured|syncValidatedAt|syncValidatedEndpoint|syncOriginalUrl|localSetupPending|localSetupOwnerId|appVersion|appBuild|offlineAccount|officeBaseline|officePending)$/.test(k))return;
  if(db.v12&&this===db.v12&&/^(tenant|lastSyncAt|status)$/.test(k))return;
  return v;
 }),a=2166136261,b=5381;
 for(var i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),16777619);b=((b<<5)+b)^text.charCodeAt(i);}
 return text.length+':'+(a>>>0)+':'+(b>>>0);
}
// A cold native baseline is verified in this same production Worker. The
// modern proof is still compared against current values before UI adoption;
// legacy hashes are compatibility checks, never replacements for full hashes.
function verifyBaselineWorker730(input){
 const bad=()=>Object.assign(Error('Invalid saved synchronization baseline.'),{code:'SYNC_BASELINE_INVALID730'});
 if(!input||!['exact','inverse','storage'].includes(input.sourceKind))throw bad();
 const clone=value=>value===undefined?undefined:window.SchoolLazyMedia723?.enabled()?window.SchoolLazyMedia723.clone(value):JSON.parse(JSON.stringify(value));
 let database=input.database,expected=input.signature,sourceProof=null,revision=null;
 if(input.sourceKind==='storage'){
  const saved=JSON.parse(input.json);if(!saved?.database)throw bad();database=saved.database;expected=saved.signature;revision=saved.revision;
 }else if(input.sourceKind==='inverse'){
  if(!database||!Array.isArray(input.changes)||!window.SchoolDelta250?.apply)throw bad();
  sourceProof=globalThis.SchoolSignatureWorker367(database);
  const seed=clone(database),inverse=input.changes.slice().reverse().map(x=>{
   const change={...x,beforeExists:x.afterExists,before:x.after,afterExists:x.beforeExists,after:x.before};
   const path=JSON.stringify(x.path),bookkeeping=['["v12","accountingReconciledAt"]','["v12","onlineActivation299","checkedAt"]','["v12","onlineActivation299","leaseValidUntil"]'].includes(path)||x.path[0]==='v12'&&x.path[1]==='onlineActivation299';
   if(bookkeeping){let parent=seed;for(const key of x.path.slice(0,-1))parent=parent?.[key];const key=x.path[x.path.length-1];if(parent){if(change.afterExists)parent[key]=clone(change.after);else delete parent[key];}change.beforeExists=change.afterExists;change.before=change.after;}
   return change;
  });database=window.SchoolDelta250.apply(seed,inverse);
 }
 if(!database||typeof database!=='object'||typeof expected!=='string'||!expected)throw bad();
 delete database._localSync302;
 const proof=globalThis.SchoolSignatureWorker367(database),modes=[['current',()=>proof.hash],['352',()=>signatureCore(database,true,true,true,false,true,false)],['pre327',()=>signatureCore(database,true)],['delta318',()=>signatureCore(database,true,true,true,true)]];
 modes.push(['v302',()=>signatureCore(database,true,true,false)]);
 if(input.sourceKind==='storage')modes.push(['v3',()=>signatureCore(database,true,false,false)],['v2',()=>signatureCore(database,false)],['legacy',()=>legacySignature(database)],['v249',()=>signatureV249(database)]);
 let signatureKind=null;for(const [name,calculate] of modes)if(calculate()===expected){signatureKind=name;break;}
 // Exact verification already has an isolated before-image on the caller.
 // Only inverse reconstruction and storage recovery need to return a whole database.
 return{...(input.sourceKind==='exact'&&input.retainCallerCopy752===true?{}:{database}),proof,sourceProof,matchedSignature:signatureKind?expected:null,signatureKind,revision};
}
function synced(){try{return window.localStorage.getItem(key())||'';}catch(_){return'';}}
function acknowledge(value){try{window.localStorage.setItem(key(),value);}catch(_){}}
function copy(value){try{if(window.SchoolLazyMedia723?.enabled())return window.SchoolLazyMedia723.clone(value);if(typeof structuredClone==='function')return structuredClone(value);return JSON.parse(JSON.stringify(value));}catch(_){return null;}}
function uploadSnapshot346(value){return window.SchoolDelta250?.uploadSnapshot346?window.SchoolDelta250.uploadSnapshot346(value):copy(value);}
async function prepareUpload368(value){
 if(!window.SchoolBackgroundSync349?.planningAvailable368?.())return uploadSnapshot346(value);
 const u=account(),d=window.db,k=key();
 for(;;){
  const prepared=await window.SchoolBackgroundSync349.snapshot368(value);
  if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت الجلسة أثناء تجهيز الإرسال.'),{code:'SESSION_CHANGED'});
  if(adoptSignatureCandidate368(value,prepared.proof)){adoptSignatureCandidate368(prepared.database,prepared.proof);return prepared.database;}
  await new Promise(resolve=>setTimeout(resolve,100));
 }
}
function baselineKey(){return key()+'.baseline';}
let baselinePreparationState730=null;
function preparedSignature730(database){
 const entry=database&&signatureViews367.get(database);
 if(!entry||signatureCore(database,true,true,true,false,true,false,true,true)!==entry.hash)return null;
 return{hash:entry.hash,view:entry.view,raw725:entry.raw725===true,binary:[...entry.binary],paths:[...entry.paths]};
}
function sameJournalRoute730(j,c){
 return j?.schoolId===c.schoolId&&(j.endpoint===c.endpoint||window.SchoolSyncProfileCore?.sameDestination768?.(j.endpoint,c.endpoint)===true);
}
function baselineSource730(){
 const journal=window.db?._localSync302;
 return{epoch:window.__workspaceEpoch,document:window.__schoolUiGeneration313,nativeGeneration:window.SchoolLazyMedia723?.config?.().generation,journal,journalEndpoint:journal?.endpoint,journalSchool:journal?.schoolId,base:journal?.baseDatabase,revision:journal?.revision,signature:journal?.signature};
}
function cachedBaseline730(){
 const cached=baselineCache.get(baselineKey());if(!cached||baselineOwners532.get(cached)!==window.db)return null;
 if(nativeLazyBaseline730()){
  const source=baselineSources730.get(cached),now=baselineSource730();
  if(!source)return null;
  if(Object.keys(source).some(name=>source[name]!==now[name])){
   // A native save may replace the journal and its detached copy. Reuse the
   // accepted image only when the current values still match its full proof;
   // revision/signature/reference identity alone never proves that equality.
   if(source.journalEndpoint!==now.journalEndpoint||source.journalSchool!==now.journalSchool||source.epoch!==now.epoch||source.document!==now.document||source.nativeGeneration!==now.nativeGeneration||now.revision!==cached.revision||!now.base||now.signature!==cached.signature&&now.signature!==source.signature)return null;
   const proof=preparedSignature730(cached.database);
   if(!proof||proof.hash!==cached.signature||!adoptSignatureCandidate368(now.base,proof))return null;
   baselineSources730.set(cached,now);
  }
 }
 return cached;
}
function nativeLazyBaseline730(){return window.__schoolNativeHost===true&&window.SchoolLazyMedia723?.enabled?.()===true;}
function baselineContext730(){
 const database=window.db,journal=database?._localSync302,c=config();
 return{database,user:account(),epoch:window.__workspaceEpoch,document:window.__schoolUiGeneration313,nativeGeneration:window.SchoolLazyMedia723?.config?.().generation,key:baselineKey(),endpoint:c.endpoint,schoolId:c.schoolId,journal,journalEndpoint:journal?.endpoint,journalSchool:journal?.schoolId,base:journal?.baseDatabase,revision:journal?.revision,signature:journal?.signature,changes:journal?.changes};
}
function sameBaselineContext730(context){
 const now=baselineContext730();return Object.keys(context).every(name=>context[name]===now[name]);
}
function confirmedMissingBaseline730(state){
 if(state?.status!=='missing')return false;
 const now=baselineContext730();
 if(Object.keys(state.context).some(name=>name!=='user'&&state.context[name]!==now[name]))return false;
 // Confirmed absence belongs to this mounted workspace just like an owned
 // baseline. Changing its actor alone creates no baseline or ACK. A new or
 // unreadable stored value must be prepared independently before any save.
 try{return !window.localStorage.getItem(state.context.key);}catch(_){return false;}
}
function baselinePreparation730(){
 if(cachedBaseline730())return{ready:true,pending:false,error:null};
 if(!nativeLazyBaseline730())return{ready:true,pending:false,error:null};
 if(confirmedMissingBaseline730(baselinePreparationState730))return{ready:true,pending:false,error:null};
 const state=baselinePreparationState730,current=state&&sameBaselineContext730(state.context);
 return{ready:false,pending:!(current&&state.error),error:current?state.error||null:null};
}
function baseline(){
 const cached=cachedBaseline730();if(cached)return cached;
 if(!nativeLazyBaseline730())return baselineSynchronous730();
 const state=baselinePreparationState730;
 if(confirmedMissingBaseline730(state))return null;
 if(state&&sameBaselineContext730(state.context)){
  if(state.error)throw state.error;
 }
 throw Object.assign(Error('جارٍ التحقق من أساس المدرسة المحفوظ في الخلفية؛ انتظر اكتماله قبل الحفظ أو المزامنة.'),{code:'SYNC_BASELINE_PREPARING730'});
}
async function prepareBaseline730(){
 const cached=cachedBaseline730();if(cached)return cached;
 if(!nativeLazyBaseline730())return baselineSynchronous730();
 if(confirmedMissingBaseline730(baselinePreparationState730))return null;
 if(baselinePreparationState730&&sameBaselineContext730(baselinePreparationState730.context)){
  if(baselinePreparationState730.promise)return baselinePreparationState730.promise;
 }
 const context=baselineContext730(),state={context,status:'pending',error:null,promise:null};baselinePreparationState730=state;
 const invalid=()=>Object.assign(Error('لم تطابق بصمة أساس المزامنة المحفوظ؛ بقيت البيانات والطابور دون استبدال.'),{code:'SYNC_BASELINE_INVALID730'});
 const check=()=>{if(!sameBaselineContext730(context)||baselinePreparationState730!==state)throw Object.assign(Error('تغيرت جلسة المدرسة أثناء التحقق من أساس المزامنة.'),{code:'SESSION_CHANGED'});};
 state.promise=(async()=>{
  const worker=window.SchoolBackgroundSync349,journal=context.journal,c=config(),D=window.SchoolDelta250;
  let raw;
  const readStorage=()=>{if(raw===undefined)try{raw=window.localStorage.getItem(context.key)||'';}catch(error){throw Object.assign(Error('تعذر قراءة أساس المدرسة المحفوظ؛ لم يُعامل كنسخة مفقودة.'),{code:'SYNC_BASELINE_INVALID730',cause:error});}return raw;};
  const ownedJournal=journal&&D&&sameJournalRoute730(journal,c)&&Number.isSafeInteger(journal.revision)&&journal.revision>=0;
  // Absence is distinct from failed/pending verification. It is the only native
  // path that may return null without a verified cached baseline.
  if(!journal&&!readStorage()){check();state.status='missing';return null;}
  const verify=input=>{if(!worker?.planningAvailable368?.()||typeof worker.verifyBaseline730!=='function')throw Object.assign(Error('تعذر تشغيل فحص أساس المدرسة في الخلفية.'),{code:'BACKGROUND_SAVE_FAILED'});return worker.verifyBaseline730(input,()=>sameBaselineContext730(context));};
  const verifiedResult=(result,expected,sourceKind)=>{
   const modes=sourceKind!=='storage'?['current','352','pre327','delta318','v302']:['current','352','pre327','delta318','v302','v3','v2','legacy','v249'];
   if(!result||result.matchedSignature!==expected||!modes.includes(result.signatureKind)||!result.proof||!result.database||result.signatureKind==='current'&&result.proof.hash!==expected)throw invalid();
  };
  const adopt=(result,original,revision,sourceKind)=>{
   check();verifiedResult(result,context.signature,sourceKind);
   if(original&&!adoptSignatureCandidate368(original,result.sourceProof||result.proof))throw Object.assign(Error('تغيرت بيانات أساس المزامنة أثناء التحقق.'),{code:'SESSION_CHANGED'});
   if(!adoptSignatureCandidate368(result.database,result.proof))throw invalid();
   window.SchoolSyncProfileCore?.assertResponse({database:result.database},c);check();
   const restored={database:result.database,revision,signature:result.proof.hash,signatureVersion:4};cacheBaseline431(context.key,restored);state.status='ready';return restored;
  };
  if(ownedJournal){
   if(journal.baseDatabase){
    const exact=copy(journal.baseDatabase);if(!exact)throw invalid();delete exact._localSync302;
    const proof=preparedSignature730(journal.baseDatabase);
    if(proof?.hash===context.signature)return adopt({database:exact,proof,matchedSignature:context.signature,signatureKind:'current'},journal.baseDatabase,journal.revision,'exact');
    const result=await verify({sourceKind:'exact',database:exact,signature:context.signature,retainCallerCopy752:true});check();
    if(result?.matchedSignature===context.signature)return adopt({...result,database:exact},journal.baseDatabase,journal.revision,'exact');
   }
   if(Array.isArray(journal.changes)){
    // Reconstruct from the live business view only. Copying the complete
    // journal here duplicates every pending attachment and its historic base.
    const source=copy(D.uploadView719?D.uploadView719(context.database):context.database),changes=copy(journal.changes);if(!source||!changes)throw invalid();
    let result;
    try{result=await verify({sourceKind:'inverse',database:source,changes,signature:context.signature});}
    catch(error){
     // A later edit can make the inverse obsolete. Never replay it against
     // live data. Only the separately verified same-revision copy below
     // can recover this case. Other worker or integrity errors still stop.
     check();
     if(error?.code!=='OPERATION_CONFLICT')throw error;
     if(!readStorage())throw invalid();
    }
    check();
    if(result?.matchedSignature===context.signature){if(!D.equal(journal.changes,changes))throw Object.assign(Error('تغير طابور أساس المدرسة أثناء التحقق.'),{code:'SESSION_CHANGED'});return adopt(result,context.database,journal.revision,'inverse');}
   }
  }
  if(journal&&!ownedJournal){
   const reason=journal.schoolId!==c.schoolId?'رمز المدرسة مختلف':!sameJournalRoute730(journal,c)?'عنوان الخادم مختلف':'رقم المراجعة غير صالح';
   throw Object.assign(Error('تعذر توثيق أساس المزامنة. '+reason+'. راجع ربط المدرسة الأصلي. بقيت البيانات والطابور دون استبدال.'),{code:'SYNC_BASELINE_INVALID730'});
  }
  if(readStorage()){
   const result=await verify({sourceKind:'storage',json:raw});check();
   let now;try{now=window.localStorage.getItem(context.key)||'';}catch(_){throw invalid();}if(now!==raw)throw Object.assign(Error('تغير ملف أساس المدرسة أثناء التحقق.'),{code:'SESSION_CHANGED'});
   if(result?.matchedSignature){verifiedResult(result,result.matchedSignature,'storage');if(!Number.isSafeInteger(result.revision)||result.revision<0)throw invalid();
    // A valid but older browser copy is not the parent of this outbox.
    if(journal&&(result.revision!==context.revision||result.matchedSignature!==context.signature&&result.proof.hash!==context.signature))throw invalid();
    if(!adoptSignatureCandidate368(result.database,result.proof))throw invalid();window.SchoolSyncProfileCore?.assertResponse({database:result.database},c);check();
    const restored={database:result.database,revision:result.revision,signature:result.proof.hash,signatureVersion:4};cacheBaseline431(context.key,restored);state.status='ready';return restored;}
  }
  throw invalid();
 })().catch(error=>{state.error=error;state.status='failed';throw error;}).finally(()=>{state.promise=null;});
 return state.promise;
}
function baselineSynchronous730(){
 var cached=baselineCache.get(baselineKey());if(cached&&baselineOwners532.get(cached)===window.db)return cached;
 const journal=window.db?._localSync302,D=window.SchoolDelta250,c=config();
 if(journal&&D&&sameJournalRoute730(journal,c)&&Number.isSafeInteger(journal.revision)&&journal.revision>=0){
  try{
   // Keep an exact acknowledged base: native migrations may normalize pending rows
   // after saving, making inverse-only journals impossible to reconstruct.
   if(journal.baseDatabase){const exact=copy(journal.baseDatabase);delete exact._localSync302;const current=signature(exact);if(current===journal.signature||signature352(exact)===journal.signature||signaturePre327(exact)===journal.signature||signatureDelta318(exact)===journal.signature||signatureV302(exact)===journal.signature){window.SchoolSyncProfileCore?.assertResponse({database:exact},c);const restored={database:exact,revision:journal.revision,signature:current};cacheBaseline431(baselineKey(),restored);return restored;}}

   const seed=copy(window.db);const inverse=journal.changes.slice().reverse().map(x=>{
    const change={...x,beforeExists:x.afterExists,before:x.after,afterExists:x.beforeExists,after:x.before};
    // Only server bookkeeping can advance after a local save. Restore its exact
    // original value for signature verification; business fields remain guarded.
    const path=JSON.stringify(x.path),bookkeeping=['["v12","accountingReconciledAt"]','["v12","onlineActivation299","checkedAt"]','["v12","onlineActivation299","leaseValidUntil"]'].includes(path)||x.path[0]==='v12'&&x.path[1]==='onlineActivation299';
    if(bookkeeping){let parent=seed;for(const key of x.path.slice(0,-1))parent=parent?.[key];const key=x.path[x.path.length-1];if(parent){if(change.afterExists)parent[key]=copy(change.after);else delete parent[key];}change.beforeExists=change.afterExists;change.before=change.after;}
    return change;
   });
   const database=D.apply(seed,inverse),restored={database,revision:journal.revision,signature:signature(database)};
   delete database._localSync302;
   if(restored.signature===journal.signature||signature352(database)===journal.signature||signaturePre327(database)===journal.signature||signatureDelta318(database)===journal.signature||signatureV302(database)===journal.signature){cacheBaseline431(baselineKey(),restored);return restored;}
  }catch(_){}
 }
try{var saved=JSON.parse(window.localStorage.getItem(baselineKey())||'null');if(!saved?.database)return null;const current=signature(saved.database);if(saved.signature===current)return cacheBaseline431(baselineKey(),saved);if(saved.signature===signature352(saved.database)||saved.signature===signaturePre327(saved.database)||saved.signature===signatureDelta318(saved.database)||saved.signature===signatureV302(saved.database)||saved.signature===signatureV3(saved.database)||saved.signature===signatureV2(saved.database)||saved.signature===legacySignature(saved.database)||saved.signature===signatureV249(saved.database)){saved.signature=current;saved.signatureVersion=4;cacheBaseline431(baselineKey(),saved);try{window.localStorage.setItem(baselineKey(),JSON.stringify(saved));}catch{}return saved;}return null;}catch(_){return null;}}
function remember(database,revision){var snapshot=copy(database);if(!snapshot)return;var saved={revision:Number(revision||0),signature:signature(snapshot),signatureVersion:4,database:snapshot,savedAt:new Date().toISOString()};cacheBaseline431(baselineKey(),saved);try{window.localStorage.setItem(baselineKey(),JSON.stringify(saved));}catch(_){/* Keep the verified baseline in this session; a missing durable baseline never authorizes blind overwrite. */}}
// A checkpoint stores the mounted workspace even while its account is logged
// out. Its latest ACK base belongs to that database, not to currentUser. This
// grants no transport or business permission; scoped files retain their own base.
function localBaseline532(d){
 if(d!==window.db||d?.v12?.scopedBootstrap||d?.settings?.portalScoped||d?.settings?.isScopedDevice)return null;
 if(!admin()&&!(window.__schoolNativeHost===true&&!account()&&!window.__workspaceAccount495&&!window.__workspaceAccountKey495&&!window.SchoolEntryIsolation?.demo))return null;
 return baselineStaging327?.database===d&&baselineStaging327.key===baselineKey()?baselineStaging327.value:baseline();
}
function prepareLocalJson(json){
 if(!localBaseline532(window.db))return json;
 const value=JSON.parse(json),known=baselineStaging327?.database===window.db&&baselineStaging327.key===baselineKey()?baselineStaging327.value:baseline(),c=config(),D=window.SchoolDelta250;
 if(!known?.database||!D)return json;
 const school=String(value.settings?.schoolCode||value.v12?.tenant?.schoolId||'');
 if(school!==c.schoolId)return json;
 const exact=copy(known.database);delete exact._localSync302;
 value._localSync302={endpoint:c.endpoint,schoolId:c.schoolId,revision:known.revision,signature:known.signature,baseDatabase:exact,changes:D.diff(known.database,value)};
 return JSON.stringify(value);
}
async function prepareLocalPacket349(json){
 const context={database:window.db,user:account(),key:key()},c=config();
 const epoch=window.__workspaceEpoch;await prepareBaseline730();
 if(!sameSession(context.user,context.database,context.key)||epoch!==window.__workspaceEpoch)throw Object.assign(Error('تغيرت جلسة المدرسة قبل تجهيز الحفظ.'),{code:'SESSION_CHANGED'});
 const known=localBaseline532(window.db);
 const result=await window.SchoolBackgroundSync349.prepare({json,known:known?{database:known.database,revision:known.revision,signature:known.signature}:null,schoolId:c.schoolId,endpoint:c.endpoint});
 if(!sameSession(context.user,context.database,context.key)||epoch!==window.__workspaceEpoch)throw Object.assign(Error('تغيرت جلسة المدرسة قبل تجهيز الحفظ.'),{code:'SESSION_CHANGED'});
 return result;
}
function rememberLogin(database,revision,c){
 window.SchoolSyncProfileCore?.assertResponse({database},c);
 if(!Number.isSafeInteger(revision)||revision<0)throw Error('لم يرجع الخادم رقم نسخة صالحاً؛ لم تُعتمد المزامنة.');
 const current=config();if(current.endpoint!==c.endpoint||current.schoolId!==c.schoolId)throw Error('تغير اتصال المدرسة قبل تثبيت نسخة الدخول.');
 remember(database,revision);acknowledge(signature(database));
 window.db.v12=window.db.v12||{};Object.assign(window.db.v12.tenant||(window.db.v12.tenant={}),{revision,registered:true,conflict:false,conflictRevision:null});
 // This callback receives the authenticated login snapshot. Field entry and
 // lifecycle/network events alone must never release an authentication pause.
 if(authenticationPaused493){authenticationPaused493=false;paused=false;failures=0;nextAttempt=0;idleCheckpoint326=null;clearTimeout(timer);timer=0;timerAt326=0;schedule(400);}
}
function baselineError494(message){return Object.assign(Error(message||'لا يوجد أساس مزامنة مؤكد يطابق هذه المدرسة والحساب. بقيت البيانات والعمليات محفوظة للمراجعة.'),{code:'SYNC_BASELINE_REQUIRED'});}
function fullManager494(user){
 if(!user||user.active===false||user.deletedAt||user.disabled===true||['disabled','deleted'].includes(String(user.accountStatus||'').toLowerCase())||user.branchId&&user.isFullAdmin!==true&&String(user.username||'').toLowerCase()!=='admin')return false;
 const role=String(user.role||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
 return user.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه'].includes(role);
}
function fullBootstrap494(out,c,user,isolatedPaged=false){
 const data=out?.database,name=value=>String(value||'').trim().toLowerCase();
 if(!c||!/^https:\/\//i.test(c.endpoint)||!window.SchoolSyncProfileCore?.schoolValid(c.schoolId)||out?.ok!==true||out.schoolId!==c.schoolId||out.endpoint!=null&&out.endpoint!==c.endpoint||!Number.isSafeInteger(out.revision)||out.revision<0||out.accountAuthenticated!==true||out.adminKeyVerified!==true||out.syncAuthorized!==true||out.scoped!==false||out.authorizationOnly===true||out.partial===true||out.conflict||!fullManager494(user)||!fullManager494(out.user)||!String(user.id||'')||String(out.user.id)!==String(user.id)||name(out.user.username)!==name(user.username)||!data||typeof data!=='object'||Array.isArray(data)||data.settings?.schoolCode!==c.schoolId||data.v12?.scopedBootstrap===true)throw baselineError494('لم تصل نسخة إدارة كاملة وموثقة تطابق المدرسة والحساب؛ لم يُنشأ أساس بديل من البيانات المحلية.');
 window.SchoolSyncProfileCore.assertResponse(out,c);
 const accounts=Array.isArray(data.users)?data.users.filter(row=>String(row?.id)===String(user.id)||name(row?.username)===name(user.username)):[];
 if(accounts.length!==1||String(accounts[0].id)!==String(user.id)||name(accounts[0].username)!==name(user.username)||!fullManager494(accounts[0])||['_localSync302','_localSyncV2','_localSyncAck317','_localDeviceCommands326'].some(key=>Object.hasOwn(data,key)))throw baselineError494('نسخة الدخول تحتوي هوية حساب أو سجل جهاز غير متوقع؛ بقيت بيانات الجهاز محفوظة.');
 const snapshot=isolatedPaged&&out.pagedBootstrapComplete===true&&window.__schoolNativeWorkspaceChunks721===true?data:copy(data);if(!snapshot)throw baselineError494('تعذر تجهيز نسخة الدخول الموثقة للحفظ المحلي.');return snapshot;
}
// The source workspace stays untouched. Only a fresh, full authenticated login
// may carry its exact server base inside the existing native journal format.
function prepareIsolatedLogin494(out,c,user,installationId,isolatedPaged=false){
 const installation=String(installationId||''),name=value=>String(value||'').trim().toLowerCase(),grant=out?.managerConnection375;
 if(out?.endpoint!==c?.endpoint||out?.passwordOnlyLogin461Version!==1||out.managerCredential375Version!==1||!/^MG375-[a-f0-9]{64}$/.test(out.managerCredential375||'')||installation.length<12||installation.length>256||installation!==deviceId326()||grant&&(grant.endpoint!==c.endpoint||grant.schoolId!==c.schoolId||String(grant.userId)!==String(user?.id)||name(grant.username)!==name(user?.username)||grant.installationId!==installation||grant.credential!==out.managerCredential375))throw baselineError494('اعتماد الدخول لا يطابق المدرسة والحساب وهذا الجهاز؛ لم يُحفظ أساس مزامنة بديل.');
 const snapshot=fullBootstrap494(out,c,user,isolatedPaged);
 return{endpoint:c.endpoint,schoolId:c.schoolId,revision:out.revision,signature:signature(snapshot),baseDatabase:snapshot,changes:[]};
}
function missingBaselineCandidate494(d,u,c){
 if(window.__schoolNativeHost!==true||window.__schoolNativeMultiSchool489!==true||d?.settings?.workspaceOfficialAuthenticated!==true||d?.v12?.tenant?.registered!==true||d.v12.scopedBootstrap||!fullManager494(u)||Object.hasOwn(d,'_localSync302'))return false;
 const id=deviceId326(),g=d.settings.managerCredential375,b=d.settings.offlineAccount,name=value=>String(value||'').trim().toLowerCase();
 if(!/^MG375-[a-f0-9]{64}$/.test(g?.credential||'')||id.length<12||!g||g.endpoint!==c.endpoint||g.schoolId!==c.schoolId||g.installationId!==id||String(g.userId)!==String(u.id)||name(g.username)!==name(u.username)||!b||b.endpoint!==c.endpoint||b.schoolId!==c.schoolId||b.installationId!==id||String(b.userId)!==String(u.id)||name(b.username)!==name(u.username))return false;
 const j=d._localSyncAck317||{},s=d._localSyncV2||{},t=d.v12.tenant,held=value=>value!=null&&value!==false&&(!Array.isArray(value)||value.length>0);
 if(typeof j!=='object'||Array.isArray(j))return false;
 for(const field of ['operations','history'])if(j[field]!=null&&(!Array.isArray(j[field])||j[field].some(op=>op?.status!=='Acknowledged')))return false;
 if(j.groups!=null&&(!Array.isArray(j.groups)||j.groups.some(group=>group?.completed!==true))||t.conflict||t.requiresReview||held(t.conflictFields)||held(t.conflictRecords)||held(s.excludedChanges326)||held(s.conflictPaths326)||d.settings.officePending||held(d.v12.portalQueue)||Object.keys(d._localDeviceCommands326||{}).length||window.SchoolDeviceRevocations326?.pending?.())return false;
 try{if(window.localStorage.getItem(baselineKey()))return false;}catch{return false;}
 return true;
}
async function recoverMissingBaseline494(auth){
 const d=window.db,u=account(),c=config(),k=key(),epoch=window.__workspaceEpoch,password=sessionPassword325(),token=c.token,authBefore=JSON.stringify(auth);await prepareBaseline730();
 if(!sameSession(u,d,k)||epoch!==window.__workspaceEpoch||password!==sessionPassword325()||token!==config().token||authBefore!==JSON.stringify(auth))throw Object.assign(Error('تغيرت الجلسة قبل التحقق من أساس المدرسة.'),{code:'SESSION_CHANGED'});
 if(baseline()||!missingBaselineCandidate494(d,u,c))return false;
 const id=deviceId326(),credential=d.settings.managerCredential375.credential,role=JSON.stringify([u.role,u.branchId,u.isFullAdmin,u.active,u.deletedAt]),before=signature(d),generation494=saveGeneration326;
 const current=()=>window.db===d&&account()===u&&key()===k&&window.__workspaceEpoch===epoch&&deviceId326()===id&&sessionPassword325()===password&&config().token===token&&d.settings.managerCredential375?.credential===credential&&JSON.stringify([u.role,u.branchId,u.isFullAdmin,u.active,u.deletedAt])===role;
 const revisions=[d.v12.tenant.revision,d._sync?.schoolId===c.schoolId?d._sync.revision:undefined,d._localSyncV2?.deviceCursors326?.[cursorKey326()]?.lastServerRevision].filter(value=>value!=null);
 if(!revisions.length||revisions.some(value=>!Number.isSafeInteger(value)||value<0))throw baselineError494();
 const out=await requestRemote430('pull',auth);
 if(!current())throw Object.assign(Error('تغيّرت جلسة المدرسة أثناء التحقق من أساسها؛ لم يُعتمد الرد.'),{code:'SESSION_CHANGED'});
 const snapshot=fullBootstrap494(out,c,u),D=window.SchoolDelta250,comparable=copy(d),neutral494=[];
 // Old isolated manager login added these two neutral local hints. They are
 // removed only when absent on the authenticated server, never ignored by the
 // general diff/signature policy or normalized from another value.
 for(const [field,value]of [['scopedBootstrap',false],['scopedUsername','']])if(!Object.hasOwn(snapshot.v12||{},field)&&Object.hasOwn(comparable.v12||{},field)&&comparable.v12[field]===value){neutral494.push({field,value});delete comparable.v12[field];}
 // No unknown local change can become a remote ACK. Exact comparison is used
 // only at this missing-base recovery point, never by badge timers or polling.
 const confirmedSignature=signature(snapshot);
 if(baseline()||!missingBaselineCandidate494(d,u,c)||out.revision<Math.max(...revisions)||signature(d)!==before||signature(comparable)!==confirmedSignature||typeof D?.diff!=='function'||D.diff(snapshot,comparable).length)throw baselineError494('تم التحقق من المدرسة، لكن البيانات المحلية أو المعلقات لا تطابق نسخة الخادم تمامًا. احتُفظ بها دون استبدال؛ راجع مركز المزامنة قبل اعتماد أساس جديد.');
 const scope=d.v12;for(const {field}of neutral494)delete scope[field];
 try{
  await persistRecoveredBaseline494(snapshot,out.revision,()=>current()&&!baseline()&&missingBaselineCandidate494(d,u,c)&&saveGeneration326===generation494&&signature(d)===confirmedSignature);
  return true;
 }catch(error){for(const {field,value}of neutral494)if(d.v12===scope&&!Object.hasOwn(scope,field))scope[field]=value;throw error;}
}
async function persistRecoveredBaseline494(database,revision,validate){
 if(baselineStaging327||cursorStaging327)throw Object.assign(Error('يوجد حفظ أساس آخر قيد الإقرار؛ أعد المزامنة بعد اكتماله.'),{code:'SYNC_BUSY'});
 const d=window.db,u=account(),k=key(),bkey=baselineKey(),ckey=cursorKey326(),tenant=d.v12.tenant,priorRevision=tenant.revision,priorCursor=copy(d._localSyncV2?.deviceCursors326?.[ckey]);
 const snapshot=copy(database),saved={revision,signature:signature(snapshot),signatureVersion:4,database:snapshot,savedAt:new Date().toISOString()};
 acknowledgedBases431.add(snapshot);
 const baseStage=baselineStaging327={database:d,key:bkey,value:saved},cursorStage=cursorStaging327={database:d,key:ckey,prior:priorCursor};
 tenant.revision=revision;const cursor=cursor326(revision,revision,true),cursorBytes=JSON.stringify(cursor);
 try{
  const proof=await commitLocal327(persist,true);
  if(!proof||!validCommit327(proof)||!sameSession(u,d,k)||!validate()||d._localSyncV2?.deviceCursors326?.[ckey]!==cursor||JSON.stringify(cursor)!==cursorBytes)throw Object.assign(Error('لم يصل إقرار حفظ مطابق لأساس المدرسة والجلسة والبيانات الحالية؛ لم يُعتمد أساس بديل.'),{code:'LOCAL_SAVE_FAILED',localSave327:true});
  cacheBaseline431(bkey,saved);acknowledge(saved.signature);return proof;
 }catch(error){
  if(d.v12?.tenant===tenant&&tenant.revision===revision){if(priorRevision===undefined)delete tenant.revision;else tenant.revision=priorRevision;}
  if(d._localSyncV2?.deviceCursors326?.[ckey]===cursor&&JSON.stringify(cursor)===cursorBytes){if(priorCursor===undefined)delete d._localSyncV2.deviceCursors326[ckey];else d._localSyncV2.deviceCursors326[ckey]=priorCursor;}
  throw error;
 }finally{if(baselineStaging327===baseStage)baselineStaging327=null;if(cursorStaging327===cursorStage)cursorStaging327=null;}
}
function prepareLogin(local,remote,connection,serverRevision572){
 if(local?._localDeviceCommands326&&remote&&String(local.settings?.schoolCode||local.v12?.tenant?.schoolId||'').toUpperCase()===String(connection?.schoolId||'').toUpperCase())remote={...remote,_localDeviceCommands326:local._localDeviceCommands326};
 if(!local||!remote||local.v12?.scopedBootstrap)return {database:remote,remember:true};
 var localSchool=String(local.settings?.schoolCode||local.v12?.tenant?.schoolId||'').toUpperCase();
 if(!localSchool||localSchool!==String(connection?.schoolId||'').toUpperCase()||local.v12?.tenant?.registered!==true)return {database:remote,remember:true};
 var localSignature=signature(local),remoteSignature=signature(remote),known=baseline();
 const prior572=[known?.revision,local._localSync302?.revision,local.v12?.tenant?.revision,...(local._localSyncAck317?.operations||[]).filter(o=>!['Acknowledged','Skipped'].includes(o.status)).map(o=>o.baseRevision)].filter(Number.isSafeInteger);
 if(Number.isSafeInteger(serverRevision572)&&prior572.some(r=>r>serverRevision572))return {database:local,remember:false,conflict:true,reason:'SYNC_CURSOR_AHEAD: أساس النسخة المستعادة أعلى من الخادم. افتح إصلاح أساس النسخة مع الاحتفاظ بالبيانات.'};
 if(localSignature===remoteSignature||localSignature===synced()||known&&localSignature===known.signature)return {database:remote,remember:true};
 if(!known?.database||!window.SchoolSyncMerge)return {database:local,remember:false,conflict:true,reason:'لا توجد نسخة أساس موثوقة لدمج تعديلات هذا الجهاز.'};
 var merged=window.SchoolSyncMerge.merge(known.database,local,remote);
 if(!merged.ok)return {database:local,remember:false,conflict:true,reason:'تعديلات متعارضة في '+merged.conflicts.slice(0,3).join('، ')};
 return {database:merged.database,remember:true,merged:true};
}
function adoptConnection(target,c){var settings=target.settings||(target.settings={}),sync=settings.syncV6||(settings.syncV6={});target.v12=target.v12||{};var tenant=target.v12.tenant||(target.v12.tenant={}),schoolId=String(c.schoolId||settings.schoolCode||sync.schoolId||tenant.schoolId||'').trim(),token=String(settings.managerCredential375&&Object.hasOwn(c,'token')?c.token:settings.syncToken||sync.token||tenant.token||c.token||'').trim(),linked={endpoint:String(c.endpoint||settings.syncUrl||settings.syncApiUrl||sync.endpoint||tenant.endpoint||'').trim(),schoolId:schoolId,token:token};Object.assign(settings,{syncUrl:linked.endpoint,syncApiUrl:linked.endpoint,schoolCode:linked.schoolId,syncToken:linked.token});Object.assign(sync,{endpoint:linked.endpoint,schoolId:linked.schoolId,token:linked.token});Object.assign(tenant,linked);try{var saved=JSON.parse(window.localStorage.getItem('school.v8.connection')||'{}')||{};window.localStorage.setItem('school.v8.connection',JSON.stringify(Object.assign(saved,linked)));}catch(_){}return linked;}
// Connection acceptance is local device state, not a server business field.
// Preserve it only inside the already-verified same-school/session boundary.
function localWorkspace514(database,connection){
 const s=database.settings||{},t=database.v12?.tenant||{},sameSchool=String(s.schoolCode||t.schoolId||'').toUpperCase()===String(connection.schoolId||'').toUpperCase();
 if(!sameSchool)return null;
 const values={};for(const key of ['workspaceOfficialAuthenticated','offlineAccount','localWorkspace435','hybridLink435','localSetupPending','localSetupOwnerId','fixedSchoolCode','schoolConnectionSchoolId'])if(Object.hasOwn(s,key)){
  if(['offlineAccount','localWorkspace435','hybridLink435'].includes(key)&&s[key]?.schoolId&&String(s[key].schoolId).toUpperCase()!==String(connection.schoolId).toUpperCase())continue;
  if(key==='offlineAccount'&&!s[key]?.schoolId)continue;
  if(['localWorkspace435','hybridLink435'].includes(key)&&s[key]?.endpoint&&s[key].endpoint!==connection.endpoint)continue;
  values[key]=copy(s[key]);
 }
 return {values,registered:t.registered===true};
}
function keepLocalWorkspace514(state,database){
 if(!state)return;database.settings=database.settings||{};
 for(const [key,value]of Object.entries(state.values))database.settings[key]=value;
 if(state.registered){database.v12=database.v12||{};database.v12.tenant=database.v12.tenant||{};database.v12.tenant.registered=true;}
}
function replaceDatabase(target,incoming,c,owned368){
 if(owned368?.merged?.database===incoming&&owned368.retainedCollections){
  // The caller just matched the worker proof against this live database.
  for(const key of owned368.retainedCollections){
   if(typeof key!=='string'||key.startsWith('_')||Object.hasOwn(incoming,key)||!Object.hasOwn(target,key)||!Array.isArray(target[key]))
    throw Object.assign(Error('تعذّر مطابقة مجموعة محلية عند تطبيق نتيجة المزامنة.'),{code:'BACKGROUND_RESULT_INVALID'});
   Object.defineProperty(incoming,key,{value:target[key],enumerable:true,writable:true,configurable:true});
  }
 }
 window.SchoolSyncProfileCore?.assertResponse({database:incoming},c);var localWorkspaceState514=localWorkspace514(target,c);var localCredential375=target.settings?.managerCredential375,localHosted489=target.settings?.hostedPrimary489;var fresh=owned368?.merged?.database===incoming?incoming:uploadSnapshot346(incoming),localBase=target._localSync302,localSync=target._localSyncV2,ackOutbox=target._localSyncAck317,deviceCommands=target._localDeviceCommands326,ownerState=target.v12?.onlineActivation299;var localPolicy=target.settings?.syncPolicyConfigured?{syncPolicyConfigured:true,autoSync:target.settings.autoSync,syncEnabled:target.settings.syncEnabled}:null;if(!fresh)throw Error('نسخة الخادم غير صالحة.');acceptedVisibleChanges349=acceptedVisibleChanges349||(owned368?.merged?.database===incoming?owned368.visibleChanged:!window.SchoolDelta250?.operationEqual?.(target,fresh));Object.keys(target).forEach(function(name){delete target[name];});Object.assign(target,fresh);if(target.settings){delete target.settings.hostedPrimary489;delete target.settings.hostedDraft489;}if(localHosted489?.version===1&&localHosted489.schoolId===c.schoolId&&localHosted489.endpoint===c.endpoint){target.settings=target.settings||{};target.settings.hostedPrimary489={version:1,schoolId:localHosted489.schoolId,endpoint:localHosted489.endpoint,mode:localHosted489.mode};}if(localCredential375?.schoolId===c.schoolId&&localCredential375?.endpoint===c.endpoint){target.settings=target.settings||{};target.settings.managerCredential375=localCredential375;}if(localBase)target._localSync302=localBase;if(localSync)target._localSyncV2=localSync;if(ackOutbox)target._localSyncAck317=ackOutbox;if(deviceCommands)target._localDeviceCommands326=deviceCommands;if(ownerState){target.v12=target.v12||{};target.v12.onlineActivation299=ownerState;}if(localPolicy){target.settings=Object.assign(target.settings||{},localPolicy);target.settings.syncV6={...(target.settings.syncV6||{}),enabled:localPolicy.autoSync!==false,autoAfterSave:localPolicy.autoSync!==false,autoOnLogin:localPolicy.autoSync!==false};}adoptConnection(target,c);keepLocalWorkspace514(localWorkspaceState514,target);window.SchoolOperationUsage413?.seed(target);void window.schoolV9RevalidateLicense?.();return target.v12.tenant;}

function sessionPassword325(){return String(window.__v113SessionPassword||window.schoolV8SessionPassword||window.SchoolV12?.sessionPassword||'');}
function ready(){if(window.db?._localSyncV2?.quarantineReviewOnly512===true)return false;if(window.__schoolNativeHost===true&&(window.__schoolNativeSavePending===true||window.__schoolNativeSaveFailed===true))return false;if(window.SchoolEntryIsolation?.demo||window.__workspaceDemo===true)return false;if(window.db?.settings?.localRestoreAwaitingSyncSetup)return false;if(window.db?.settings?.localSetupPending&&!window.db?.v12?.tenant?.registered)return false;var c=config();return admin()&&/^https:\/\//i.test(c.endpoint)&&(window.SchoolSyncProfileCore?window.SchoolSyncProfileCore.schoolValid(c.schoolId):/^SCH-[A-Z0-9-]{6,48}$/i.test(c.schoolId))&&(String(c.token||'').length>=10||!!sessionPassword325())&&!(window.db.v12||{}).scopedBootstrap;}
function sameSession(u,db,k){const current=account(),same=current===u||!!(current&&u&&current.id!=null&&u.id!=null&&String(current.id)===String(u.id)&&String(current.username).toLowerCase()===String(u.username).toLowerCase()&&current.active!==false);return same&&window.db===db&&key()===k;}
function elapsed327(){return typeof performance!=='undefined'&&performance.now?performance.now():Date.now();}
function yieldUi400(){return typeof window.scheduler?.postTask==='function'?window.scheduler.postTask(()=>{},{priority:'background'}):new Promise(resolve=>setTimeout(resolve,0));}
function localProgress327(context,progress){
 if(localCommit327!==context||!sameSession(context.user,context.database,context.key))return;
 let message='جارٍ تثبيت التغييرات على الجهاز؛ يمكنك متابعة العمل.';
 if(progress){const sequence=Number(progress.seq),generation=Number(progress.generation);if(!Number.isSafeInteger(sequence)||!Number.isSafeInteger(generation)||sequence<1||sequence>context.sequence||generation<1||generation>context.generation)return;
  if(progress.phase==='reading'){const completed=Number(progress.completed),total=Number(progress.total);message='جارٍ نقل نسخة الحفظ إلى تخزين الجهاز'+(total>0&&completed>=0?' · '+Math.min(100,Math.floor(completed*100/total))+'٪':'')+'؛ لم ينتهِ الإقرار المحلي بعد.';}
  else if(progress.phase==='sqlite')message='جارٍ تثبيت التغييرات في قاعدة بيانات الجهاز؛ انتظار إقرار التخزين المحلي.';
  else if(progress.phase==='complete')message='وصل إقرار التخزين المحلي؛ جارٍ التحقق من الحفظ على الجهاز.';
 }
 if(typeof window.CustomEvent==='function'){document.dispatchEvent(new window.CustomEvent('school-sync-progress',{detail:message}));document.dispatchEvent(new window.CustomEvent('school-sync-state',{detail:{message,phase:'local-save',action:'local_commit',elapsedMs:Math.max(0,elapsed327()-context.started)}}));}
}
function validCommit327(proof){
 if(!proof||!sameSession(proof.user,proof.database,proof.key)||signature(window.db)!==proof.signature)return false;
 if(!window.__schoolNativeHost)return true;
 const ack=window.__schoolNativeSaveAck;return window.__schoolNativeSavePending!==true&&window.__schoolNativeSaveFailed!==true&&Number(window.__schoolNativeSaveGeneration)===proof.generation&&Number(window.__schoolNativeSaveSeq)===proof.sequence&&ack?.ok===true&&ack.current!==false&&Number(ack.generation)===proof.generation&&Number(ack.seq)===proof.sequence;
}
async function commitLocal327(save,preparedSnapshot400=false){
 const finish430=localTask430();try{return await commitLocalCore430(save,preparedSnapshot400);}finally{finish430();}
}
async function commitLocalCore430(save,preparedSnapshot400=false){
 const workspace367=window.db,user367=account(),key367=key();if(!preparedSnapshot400)await warmSignature367(workspace367,{localSave:true});
 if(!sameSession(user367,workspace367,key367))throw Object.assign(Error('تغيرت الجلسة قبل تجهيز الحفظ المحلي.'),{code:'SESSION_CHANGED'});
 const context={database:workspace367,user:user367,key:key367,started:elapsed327(),generation:0,sequence:0,signature:preparedSnapshot400?'':signature(workspace367)};localCommit327=context;
 let notice=0;
 try{
  localProgress327(context);const stored400=await save();if(stored400===false)throw Error('لم تقبل خدمة الجهاز طلب الحفظ المحلي.');
  // Save wrappers append the audit and licence usage to the same snapshot.
  // Verify that exact accepted snapshot; later edits still invalidate its proof.
  if(!sameSession(context.user,context.database,context.key))throw Object.assign(Error('تغيرت الجلسة قبل تجهيز الحفظ المحلي.'),{code:'SESSION_CHANGED'});
  if(stored400?.localSnapshot400===true)context.signature=stored400.signature;
  else {await warmSignature367(window.db,{localSave:true});if(!sameSession(context.user,context.database,context.key))throw Object.assign(Error('تغيرت الجلسة قبل تجهيز الحفظ المحلي.'),{code:'SESSION_CHANGED'});context.signature=signature(window.db);}
  if(window.__schoolNativeHost){
   if(typeof window.SchoolOfflineData?.committed!=='function')throw Error('خدمة تأكيد الحفظ المحلي غير متاحة.');
   context.generation=stored400?.localSnapshot400===true?stored400.generation:Number(window.__schoolNativeSaveGeneration);
   // Compression prepares asynchronously; the native sequence is allocated only
   // when dispatch finishes. Capture the same expected sequence as the waiter.
   context.sequence=stored400?.localSnapshot400===true?stored400.sequence:Number(window.__schoolNativeSaveSeq||0)+(window.__schoolNativeSaveDispatchedGeneration===context.generation?0:1);
   notice=setTimeout(()=>localProgress327(context,window.__schoolNativeSaveProgress),30000);
   await confirmedLocal765();
  }
  if(!sameSession(context.user,context.database,context.key))throw Object.assign(Error('تغيرت الجلسة قبل اعتماد الحفظ المحلي.'),{code:'SESSION_CHANGED'});
  const confirmed602=validCommit327(context);
  if(confirmed602&&typeof window.CustomEvent==='function')document.dispatchEvent(new window.CustomEvent('school-sync-progress',{detail:'تم تأكيد الحفظ على الجهاز.'}));
  return confirmed602?context:null;
 }catch(error){if(error.code!=='SESSION_CHANGED'){error.localSave327=true;if(!error.code)error.code='LOCAL_SAVE_FAILED';}throw error;}
 finally{clearTimeout(notice);if(localCommit327===context){localCommit327=null;syncPanelOpen328=false;try{renderSyncIndicator328();}catch(error){console.warn('SYNC_LOCAL_STATUS_REPAINT_FAILED730',error?.code||'PRESENTATION_FAILED');}}}
}
async function persist(){
 const d=window.db;
  // A sync acknowledgement is not a user edit. Legacy save wrappers stamp a new
  // modification and enqueue another upload, so store the acknowledged DB directly.
  // The matching internal generation excludes only this checkpoint. User saves
  // during Worker preparation must still invalidate/schedule their own changes.
  return saveLocal370(d);
}
async function flushLocal400(){
 const d=window.db,u=account(),k=key();
 if(!d)throw Error('لم تكتمل قراءة مساحة العمل قبل الحفظ.');
 if(d._localSyncV2?.quarantineReviewOnly512===true){
  // Native logout still clears its session through the normal bridge, but an
  // immutable recovery review has no school edits to flush. Never issue a new
  // checkpoint or manufacture an ACK to make this session transition succeed.
  if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت مساحة العمل أثناء الخروج من المراجعة.'),{code:'SESSION_CHANGED'});
  if(localWritesWaiting402()||localTasks430.size||localCommit327||window.__schoolNativeSavePending===true||window.__schoolNativeSaveFailed===true)throw Object.assign(Error('يوجد حفظ محلي غير محسوم؛ انتظر اكتماله قبل الخروج من نسخة المراجعة. لم تُكتب نسخة أخرى ولم تتغير العمليات.'),{code:'QUARANTINE_PENDING_SAVE512',localSave327:true});
  return true;
 }
 for(;;){
  if(!sameSession(u,d,k))throw Object.assign(Error('تغيرت مساحة العمل أثناء الحفظ.'),{code:'SESSION_CHANGED'});
  // Use the same compressed bridge as sync checkpoints, and wait for the
  // matching durable SQLite ACK. A concurrent edit needs another snapshot.
  const proof=await commitLocal327(async()=>{
   // Registration already queued an ordinary save. Wait on that exact staged
   // generation instead of preparing/writing the same database a second time.
   const pending=window.v139PendingLocalSnapshot403?.(d),existing=pending?await pending:null;
   return existing||saveLocal370(d);
  },true);
  if(proof)return true;
  await new Promise(resolve=>setTimeout(resolve,100));
 }
}
function notifyAccepted(extra={}){const businessChanged=acceptedVisibleChanges349;acceptedVisibleChanges349=false;if(typeof window.CustomEvent==='function')document.dispatchEvent(new window.CustomEvent('school-sync-applied',{detail:{revision:Number(window.db?.v12?.tenant?.revision||0),businessChanged,...extra}}));}
function recoverUsageHolds327(remote,schoolId){
 const local=window.db,state=local._localSyncV2,base=state?.conflictBase326,D=window.SchoolDelta250,A=window.SchoolSyncAck317;
 const scalar=p=>Array.isArray(p)&&p[0]==='v12'&&(p.length===2&&p[1]==='operationCount'||p.length===3&&p[1]==='schoolLicenseUsage'&&['trialUsed','licenseUsed'].includes(p[2]));
 if(!state?.conflictPaths326?.some(scalar)||!base||!D||typeof A?.usageEpoch327!=='function')return [];
 const epoch=A.usageEpoch327(base),school=String(schoolId||'').toUpperCase(),values=[base,local,remote],histories=[];
 for(const value of values){
  if(String(value?.settings?.schoolCode||value?.v12?.tenant?.schoolId||'').toUpperCase()!==school)return [];
  const u=value?.v12?.schoolLicenseUsage;if(!u||String(u.schoolId).toUpperCase()!==school||A.usageEpoch327(value)!==epoch||!Array.isArray(u.history)||u.history.length>80)return [];
  if(![u.trialUsed,u.licenseUsed,value.v12.operationCount].every(x=>Number.isSafeInteger(x)&&x>=0)||u.trialUsed+u.licenseUsed!==value.v12.operationCount||u.history.length!==value.v12.operationCount)return [];
  const rows=new Map();for(const row of u.history){const id=String(row?.id??'');if(!id||rows.has(id))return [];rows.set(id,row);}histories.push(rows);
 }
 const [original,live]=histories,all=new Map(original),usage=base.v12.schoolLicenseUsage;
 const event=row=>/^USE-[a-f0-9]{32}$/.test(String(row?.id||''))&&['trial','license'].includes(row.mode)&&String(row.schoolId||'').toUpperCase()===school&&String(row.licenseId??'')===String(usage.licenseId??'');
 for(let at=1;at<values.length;at++){
  const rows=histories[at],u=values[at].v12.schoolLicenseUsage,added=[];
  for(const [id,row]of original)if(!rows.has(id)||!D.equal(rows.get(id),row))return [];
  for(const [id,row]of rows){if(all.has(id)&&!D.equal(all.get(id),row))return [];all.set(id,row);if(!original.has(id)){if(!event(row))return [];added.push(row);}}
  for(const [field,mode]of [['trialUsed','trial'],['licenseUsed','license']])if(u[field]<usage[field]||u[field]-usage[field]!==added.filter(row=>row.mode===mode).length)return [];
 }
 if(all.size>80)return [];
 const journal=local._localSyncAck317;if(!journal||String(journal.schoolId).toUpperCase()!==school||journal.endpoint!==config().endpoint||String(journal.userId)!==String(account()?.id))return [];
 const groups=journal.groups?.filter(g=>!g.completed&&g.changes?.some(c=>scalar(c.path)||c.path[0]==='v12'&&c.path[1]==='schoolLicenseUsage'));
 if(!groups?.length)return [];
 for(const group of groups){
  if(group.usageEpoch327!==epoch)return [];
  const added=[],increments={trial:0,license:0};let mirror=null;
  for(const c of group.changes){const p=c.path;
   if(p[0]!=='v12')continue;
   if(p.length===1||p[1]==='schoolLicense'&&(p.length===2||['code','payload','licenseId','schoolId'].includes(p[2])))return [];
   if(p[1]==='operationCount'){if(p.length!==2) return [];mirror=c;continue;}
   if(p[1]!=='schoolLicenseUsage')continue;
   if(p.length===3&&['trialUsed','licenseUsed'].includes(p[2])){
    if(!c.beforeExists||!c.afterExists||!Number.isSafeInteger(c.before)||!Number.isSafeInteger(c.after)||c.before<0||c.after<=c.before)return [];
    increments[p[2]==='trialUsed'?'trial':'license']+=c.after-c.before;
   }else if(p.length===4&&p[2]==='history'&&!c.beforeExists&&c.afterExists&&p[3]?.id!=null&&String(p[3].id)===String(c.after?.id)&&event(c.after)&&live.has(String(c.after.id))&&D.equal(live.get(String(c.after.id)),c.after))added.push(c.after);
   else return [];
  }
  if(!increments.trial&&!increments.license||new Set(added.map(row=>row.id)).size!==added.length)return [];
  if(['trial','license'].some(mode=>increments[mode]!==added.filter(row=>row.mode===mode).length))return [];
  if(mirror&&(!mirror.beforeExists||!mirror.afterExists||!Number.isSafeInteger(mirror.before)||!Number.isSafeInteger(mirror.after)||mirror.before<0||mirror.after-mirror.before!==increments.trial+increments.license))return [];
 }
 // This is evidence to retry the original immutable operations, never an ACK.
 const removed=state.conflictPaths326.filter(scalar);state.conflictPaths326=state.conflictPaths326.filter(p=>!scalar(p));return removed;
}
function recoverAccountingHolds327(remote,schoolId){
 const local=window.db,state=local._localSyncV2,base=state?.conflictBase326,merge=window.SchoolSyncMerge,school=String(schoolId||'').toUpperCase();
 const allowed=[['settings','accountingChartUnified292At'],['settings','accountingChartUnified292Reason'],['v12','accountConsolidationLog']],same=(p,q)=>JSON.stringify(p)===JSON.stringify(q);
 if(!base||!state?.conflictPaths326?.some(p=>allowed.some(q=>same(p,q)))||typeof merge?.equivalentAccountingRepair327!=='function')return [];
 if(![base,local,remote].every(value=>String(value?.settings?.schoolCode||value?.v12?.tenant?.schoolId||'').toUpperCase()===school))return [];
 const journal=local._localSyncAck317;if(!journal||String(journal.schoolId).toUpperCase()!==school||journal.endpoint!==config().endpoint||String(journal.userId)!==String(account()?.id))return [];
 const proof=merge.equivalentAccountingRepair327(base,local,remote);if(!proof||!Array.isArray(proof.paths))return [];
 window.SchoolSyncAck317?.rememberAccountingBase327?.(base);
 // A complete equivalent repair can release these audit metadata holds only.
 // Its original business operation still requires the normal server validation.
 const proved=p=>allowed.some(q=>same(p,q))&&proof.paths.some(q=>same(p,q)),removed=state.conflictPaths326.filter(proved);
 state.conflictPaths326=state.conflictPaths326.filter(p=>!proved(p));return removed;
}

let repairFlight461=null,reviewedRepair513=null;
function reviewedCommit513(seenToken){
 const saved=reviewedRepair513;
 if(!saved||saved.token===seenToken||saved.database!==window.db||saved.user!==account()||saved.epoch!==window.__workspaceEpoch||saved.key!==key()||saved.known!==baseline())return null;
 // Return copies of the committed delta, never a live UI image to adopt.
 return {token:saved.token,remote:saved.known.database,revision:saved.known.revision,changes:copy(saved.changes)};
}
function repairManager461(user){
 if(typeof window.SchoolSyncAck317?.systemAdministrator461==='function')return window.SchoolSyncAck317.systemAdministrator461(user);
 if(typeof window.SchoolSyncIssue415?.canRepair472==='function')return window.SchoolSyncIssue415.canRepair472(user);
 const role=String(user?.role||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
 return !!user&&user.active!==false&&!user.deletedAt&&(!user.branchId||user.isFullAdmin===true||String(user.username||'').toLowerCase()==='admin')&&(user.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه'].includes(role));
}
function repairValue461(database,path){
 let value=database;
 for(const part of path){
  if(typeof part==='string'){
   if(!value||typeof value!=='object'||!Object.hasOwn(value,part))return {exists:false};
   value=value[part];
  }else{
   if(!Array.isArray(value)||!part||typeof part!=='object')return {valid:false};
   const rows=value.filter(row=>row&&String(row.id)===String(part.id));
   if(rows.length>1)return {valid:false};if(!rows.length)return {exists:false};value=rows[0];
  }
 }
 return {exists:true,value};
}
async function commitRepair461(context){
 if(repairFlight461)throw Object.assign(Error('توجد مراجعة مزامنة يجري تثبيتها؛ انتظر اكتمالها.'),{code:'SYNC_REPAIR_BUSY'});
 const d=window.db,u=account(),k=key(),c=config(),D=window.SchoolDelta250,j=context?.journal,epoch513=window.__workspaceEpoch;
 const revision=context?.revision,serverRevision=context?.serverRevision??revision,marker={},snapshot489=context?.snapshot489===approvedSnapshotCommit489,serverRestore512=context?.serverRestore512===serverRestoreCommit512;
 const current=()=>sameSession(u,d,k)&&sameSession(context?.user,d,k)&&window.__workspaceEpoch===epoch513&&context?.database===d&&window.db===d&&d?._localSyncAck317===(serverRestore512?context.currentJournal():j)&&config().endpoint===c.endpoint&&config().schoolId===c.schoolId&&repairManager461(account());
 const valid=phase=>{
  if(!current())throw Object.assign(Error('تغير حساب الإدارة أو مساحة المدرسة أثناء مراجعة العملية.'),{code:'SESSION_CHANGED'});
  if(context.validate(phase)!==true)throw Object.assign(Error('تغير أصل العملية أو البيانات أثناء مراجعتها؛ أعد فتح المراجعة.'),{code:'SYNC_REPAIR_CHANGED'});
 };
 if(!context||!D||!serverRestore512&&(j?(typeof j!=='object'||!Array.isArray(j.operations)||!Array.isArray(j.groups)):!snapshot489)||!context.candidate||!context.remote||context.candidate===d||context.remote===d||typeof context.validate!=='function'||typeof context.stage!=='function'||typeof context.rollback!=='function'||serverRestore512&&typeof context.currentJournal!=='function'||String(context.schoolId)!==c.schoolId||context.endpoint!==c.endpoint||!Number.isSafeInteger(revision)||revision<0||!Number.isSafeInteger(serverRevision)||serverRevision<revision)throw Object.assign(Error('بيانات تثبيت مراجعة المزامنة غير مكتملة.'),{code:'SYNC_REPAIR_INVALID'});
 repairFlight461=marker;
 let release=null,priorBase=null,priorServerRevision=null,before=null,undo=[],owner,staged=false,installed=false,priorVisible=acceptedVisibleChanges349,completed513=null,refresh513=false;
 try{
  // Finish an already running coordinator before owning this short local commit.
  // Ordinary pause/resume choices are never changed by the repair lease.
  if(activeRun)await activeRun;
  release=await holdLocalWrites402();
  if(window.__schoolNativeHost===true&&window.__schoolNativeSavePending===true){
   if(typeof window.SchoolOfflineData?.committed!=='function')throw Object.assign(Error('خدمة تأكيد الحفظ المحلي غير متاحة.'),{code:'LOCAL_SAVE_FAILED',localSave327:true});
   await confirmedLocal765();
  }
  valid('before');priorBase=baseline();
  const reviewed513=window.SchoolSyncAck317?.ownsRepairCommit513?.(context,'before')===true;
  if(context.repairProof513&&!reviewed513)throw Object.assign(Error('لم يثبت أصل قرار التصحيح وإيصال إلغائه؛ أعد فتح المراجعة.'),{code:'SYNC_REPAIR_UNPROVEN513'});
  if(!serverRestore512&&(!priorBase?.database||!Number.isSafeInteger(priorBase.revision))||!serverRestore512&&priorBase&&Number.isSafeInteger(priorBase.revision)&&revision<priorBase.revision)throw Object.assign(Error('تغير أساس المزامنة؛ حدّث المراجعة قبل تثبيت التصحيح.'),{code:'SYNC_REPAIR_BASE_CHANGED'});
  window.SchoolSyncProfileCore?.assertResponse({database:context.remote,schoolId:c.schoolId},c);
  window.SchoolSyncProfileCore?.assertResponse({database:context.candidate,schoolId:c.schoolId},c);
  const remote=uploadSnapshot346(context.remote),candidate=uploadSnapshot346(context.candidate);
  before=uploadSnapshot346(d);
  priorServerRevision=d._localSyncV2?.deviceCursors326?.[cursorKey326()]?.serverCurrentRevision??priorBase?.revision??0;
  staged=true;owner=context.stage();
  if(owner&&typeof owner.then==='function')throw Error('مرحلة تثبيت قرار المراجعة يجب أن تكون متزامنة.');
  valid('staged');
  if(serverRestore512&&context.preserveLocal570===true){
   if(!D.operationEqual(d,candidate))throw Error('تغيرت بيانات النسخة المستعادة؛ لم يعتمد الأساس.');
   // Do not rewrite a single business field during the preserved-local rebase.
  }else{
   replaceDatabase(d,candidate,c);installed=true;
   if(serverRestore512)window.SchoolServerRestore512.keepConnection(context.localConnection512,d);
  }
  undo=D.diff(uploadSnapshot346(d),before);
  const proof=await persistBaseline326(remote,revision,serverRevision,false);
  valid('after');
  if(!proof||!validCommit327(proof))throw Object.assign(Error('تغيرت البيانات أثناء حفظ التصحيح؛ حُفظت التعديلات الأحدث وأعدت المراجعة دون اعتماد محلي زائف.'),{code:'SYNC_REPAIR_SAVE_CHANGED',localSave327:true});
  if(reviewed513){
   if(window.SchoolSyncAck317.ownsRepairCommit513(context,'after')!==true)throw Object.assign(Error('تغير إثبات قرار التصحيح أثناء الحفظ؛ أعد فتح المراجعة.'),{code:'SYNC_REPAIR_UNPROVEN513'});
   reviewedRepair513={token:Object.freeze({}),database:d,user:u,epoch:epoch513,key:k,known:baseline(),changes:D.diff(before,candidate)};
   refresh513=true;
  }
  completed513={repairCommitted461:true,journalCommitted317:j===d._localSyncAck317,localCommitProof317:proof};
 }catch(caught){
  const error=caught&&typeof caught==='object'?caught:Error(String(caught||'تعذر تثبيت مراجعة المزامنة.'));
  if(staged){
   try{const result=context.rollback(owner);if(result===false||result&&typeof result.then==='function')error.repairRollbackIncomplete461=true;}catch(rollbackError){error.repairRollbackIncomplete461=true;error.repairRollbackCode461=rollbackError?.code||'REPAIR_METADATA_ROLLBACK_FAILED';}
   if(current()&&(priorBase||serverRestore512)){
    try{
     if(installed){
      // Revert only fields still owned by this candidate. A later user edit or
      // a newly created row is kept, including when the save callback was lost.
      const inverse=undo.filter(change=>{const value=repairValue461(d,change.path);return value.valid!==false&&value.exists===change.beforeExists&&(!value.exists||D.equal(value.value,change.before));});
      if(inverse.length)replaceDatabase(d,D.apply(d,inverse),c);
     }
     if(priorBase){cacheBaseline431(baselineKey(),priorBase);acknowledge(priorBase.signature);}else baselineCache.delete(baselineKey());
     acceptedVisibleChanges349=priorVisible;
     if(serverRestore512){error.serverRestoreRollbackAttempted512=true;context.recordRollback512();}
     const corrected=priorBase?await persistBaseline326(priorBase.database,priorBase.revision,Number.isSafeInteger(priorServerRevision)?Math.max(priorBase.revision,priorServerRevision):priorBase.revision,false):await commitLocal327(persist);
     if(!corrected||!current())error.repairRollbackIncomplete461=true;
     else if(serverRestore512)notifyAccepted({restorationRolledBack512:true});
    }catch(rollbackError){error.repairRollbackSaveFailed461=true;error.repairRollbackCode461=rollbackError?.code||'LOCAL_SAVE_FAILED';}
   }else error.repairRollbackIncomplete461=true;
  }
  throw error;
 }finally{
  release?.();if(repairFlight461===marker)repairFlight461=null;schedule(100);
 }
 // A display listener runs only after the durable commit's rollback scope has
 // ended. The local guard can consume the same owned proof on its next save.
 if(refresh513)try{notifyAccepted({repairCommitted513:true});}catch(error){completed513.localValidationRefreshPending513=true;console.warn('Committed repair awaits local refresh513',error?.code||'EVENT_DISPATCH_FAILED');}
 return completed513;
}

const checkpointRetry730=Object.freeze({});
function serverBaselineCurrent730(database,prepared){return !!(prepared&&adoptSignatureCandidate368(database,prepared.proof)&&adoptSignatureCandidate368(prepared.database,prepared.proof));}
async function prepareServerBaseline730(database,prepared){
 if(serverBaselineCurrent730(database,prepared))return prepared;
 const result=await window.SchoolBackgroundSync349.snapshot368(database);
 if(!serverBaselineCurrent730(database,result))throw Object.assign(Error('تغيرت نسخة الخادم أثناء تجهيز أساسها؛ لم تُعتمد نسخة غير مطابقة.'),{code:'BACKGROUND_SAVE_FAILED'});
 return result;
}
function checkpointContext730(database,revision,context){
 if(!context||!sameSession(context.user,context.database,key())||config().schoolId!==String(context.schoolId)||config().endpoint!==context.endpoint)throw Object.assign(Error('تغيرت الجلسة؛ بقيت البيانات المحلية محفوظة.'),{code:'SESSION_CHANGED'});
 window.SchoolSyncProfileCore?.assertResponse({database,schoolId:context.schoolId},config());
 if(!Number.isSafeInteger(revision)||revision<Number(baseline()?.revision||0))throw Error('لم يصل إقرار صالح لهذه الدفعة.');
}
function checkpointWorker730(context){return !!((context?.predicted||context?.prediction408)&&window.SchoolSyncMerge&&!context.accounting327&&window.SchoolBackgroundSync349?.planningAvailable368?.());}
async function checkpoint316(database,revision,context){
 const d=window.db,u=account(),k=key(),epoch=window.__workspaceEpoch,installation=window.__schoolNativeInstallationId;
 const current=()=>{if(!sameSession(u,d,k)||account()!==u||epoch!==window.__workspaceEpoch||installation!==window.__schoolNativeInstallationId)throw Object.assign(Error('تغيرت جلسة المدرسة أثناء تجهيز الإقرار.'),{code:'SESSION_CHANGED'});checkpointContext730(database,revision,context);};
 let serverBaseline=null;
 for(;;){
  current();let prepared=null;
  if(checkpointWorker730(context)){
   // Input-idle waits and Worker merge candidates are read-only preparation.
   // They must not keep a foreground writer behind the background apply lease.
   await waitForLocalWrites430();current();
   if((window.SchoolInputActivity302?.typing?.()||window.SchoolInputActivity302?.busy?.())&&!(context.journal317===d._localSyncAck317&&inputWorkerReady445(context.journal317))){await new Promise(resolve=>setTimeout(resolve,100));continue;}
   const plan=context.prediction408;
   prepared=plan?await window.SchoolBackgroundSync349.mergeAccepted408(plan.base,d,database,plan.groups,plan.revision,true):await window.SchoolBackgroundSync349.merge368(context.predicted,d,database,true);
   current();
   await waitForLocalWrites430();current();
   serverBaseline=await prepareServerBaseline730(database,prepared.baseline408||serverBaseline);current();
  }
  const result=await syncLocal430(()=>{current();return checkpointCore430(database,revision,context,prepared,serverBaseline);});
  if(result!==checkpointRetry730)return result;
  await yieldUi400();
 }
}
function inputWorkerReady445(journal){return window.SchoolBackgroundSync349?.planningAvailable368?.()===true&&window.SchoolSyncAck317?.hasDurableOriginals445?.(journal)===true&&window.__schoolNativeSavePending!==true&&window.__schoolNativeSaveFailed!==true;}
function inputPlanningReady446(){
 const ack=window.__schoolNativeSaveAck;
 // A newly saved edit has no wire journal yet. Its current native receipt lets
 // the sliced worker prepare one during input; delivery still commits that
 // exact journal before any POST. A cold or failed save cannot use this path.
 return window.__schoolNativeHost===true&&window.SchoolBackgroundSync349?.planningAvailable368?.()===true&&window.__schoolNativeSavePending!==true&&window.__schoolNativeSaveFailed!==true&&ack?.ok===true&&ack.current!==false&&Number.isSafeInteger(ack.generation)&&ack.generation===Number(window.__schoolNativeSaveGeneration||0);
}
async function checkpointCore430(database,revision,context,prepared730,serverBaseline730){
 checkpointContext730(database,revision,context);
 // Recheck inside the acquired lease, before releasing any review hold or
 // mutating the live view. A save during preparation requires another merge.
 if(prepared730?!adoptSignatureCandidate368(window.db,prepared730.proof):checkpointWorker730(context))return checkpointRetry730;
 if(serverBaseline730&&!serverBaselineCurrent730(database,serverBaseline730))return checkpointRetry730;
 // The projection is vouched for by the ACK coordinator, not by live UI data.
 const validationProjection515=window.SchoolSyncAck317?.checkpointProjection515?.(context,database,revision);
 const recovered=[];let preparedBaseline408=serverBaseline730||null;
 try{
 recovered.push(...recoverUsageHolds327(database,context.schoolId));
 recovered.push(...recoverAccountingHolds327(database,context.schoolId));
 if((context.predicted||context.prediction408)&&window.SchoolSyncMerge){const merge=window.SchoolSyncMerge.mergeAcknowledged327||window.SchoolSyncMerge.merge,accounting=window.SchoolSyncAck317?.accountingCheckpoint327?.(window.db,database,context.accounting327);let merged,owned368;
  if(prepared730){
   merged=prepared730.merged;owned368=prepared730;preparedBaseline408=prepared730.baseline408||serverBaseline730||null;
   if(context.prediction408&&!merged.ok)context.predicted=prepared730.predicted408;
  }else{
   if(context.prediction408)throw Object.assign(Error('توقفت مهمة تجهيز الإقرار؛ بقيت العمليات محفوظة لإعادة المحاولة.'),{code:'BACKGROUND_SAVE_FAILED'});
   merged=merge(context.predicted,accounting?.database||window.db,database);
  }
  for(const path of accounting?.unresolvedPaths327||[]){merged.ok=false;merged.requiresReview=true;const name=path.join('.');if(!merged.conflicts.includes(name))merged.conflicts.push(name);merged.unresolvedPaths327=merged.unresolvedPaths327||[];if(!merged.unresolvedPaths327.some(p=>JSON.stringify(p)===JSON.stringify(path)))merged.unresolvedPaths327.push(path);}
  if(!merged.ok){
  if(!context.allowPartial326)throw Object.assign(Error('تعارض في بيانات وصلت أثناء الإرسال؛ بقي العمل المحلي محفوظًا.'),{code:'OPERATION_CONFLICT',details:{conflicts:merged.conflicts}});
  // Apply independent remote fields while retaining the exact local conflict
  // and its original comparison base. Held paths cannot be re-created as a
  // fresh operation against the newly advanced server baseline.
  const local=window.db._localSyncV2=window.db._localSyncV2||{},D=window.SchoolDelta250,overlap=window.SchoolSyncAck317.overlap326;
  if(!local.conflictBase326){local.conflictBase326=copy(context.predicted);delete local.conflictBase326._localSync302;delete local.conflictBase326._localSyncV2;delete local.conflictBase326._localSyncAck317;}
  const paths=local.conflictPaths326=local.conflictPaths326||[];
  // Only the merger's unresolved decisions are held. A resolved usage counter
  // must not become a conflict merely because an independent field needs review.
  let unresolved=merged.unresolvedPaths327;
  if(!Array.isArray(unresolved)){const remoteChanges=D.diff(context.predicted,database);unresolved=D.diff(context.predicted,window.db).filter(c=>remoteChanges.some(r=>overlap(c.path,r.path)&&!(c.afterExists===r.afterExists&&D.equal(c.after,r.after)))).map(c=>c.path);}
  for(const path of unresolved)if(!paths.some(p=>JSON.stringify(p)===JSON.stringify(path)))paths.push(copy(path));
  merged.database.v12=merged.database.v12||{};merged.database.v12.tenant={...(merged.database.v12.tenant||{}),conflict:true,requiresReview:true,conflictFields:merged.conflicts};
 }replaceDatabase(window.db,merged.database,config(),owned368);}
 const exclusions=window.db?._localSyncV2?.excludedChanges326;if(exclusions?.length){const remaining=window.SchoolDelta250.diff(database,window.db);window.db._localSyncV2.excludedChanges326=exclusions.filter(x=>remaining.some(c=>window.SchoolSyncAck317.overlap326(x.path,c.path)));}
 const successful=context.final317===true&&!ackPending317()&&!window.db._localSyncV2?.excludedChanges326?.length&&!window.db._localSyncV2?.conflictPaths326?.length&&!window.SchoolDeviceRevocations326?.pending?.()&&signature(window.db)===signature(database);
 const proof=await persistBaseline326(database,revision,context.serverRevision??revision,successful,preparedBaseline408);
 if(proof&&validCommit327(proof)&&validationProjection515){
  validationCheckpoint515={...validationProjection515,token:Object.freeze({}),database:window.db,user:account(),epoch:window.__workspaceEpoch,key:key(),known:baseline()};
  // Refresh the checked before-image at EACH durable checkpoint, including
  // intermediate partial ACKs. Never copy an unchecked live draft as a baseline.
  try{window.SchoolLocalValidation512?.adoptServerState?.();}
  catch(error){console.warn('Local checked baseline refresh pending515',error?.code||'LOCAL_VALIDATION_REFRESH_PENDING');}
 }
 return {journalCommitted317:!!proof&&context.journal317===window.db._localSyncAck317,localCommitProof317:proof};
 }catch(error){
  if(window.db===context.database&&recovered.length){const local=window.db._localSyncV2=window.db._localSyncV2||{},paths=local.conflictPaths326=local.conflictPaths326||[];for(const path of recovered)if(!paths.some(p=>JSON.stringify(p)===JSON.stringify(path)))paths.push(path);}
  throw error;
 }
}
async function acceptRemote(d,remote,c,revision,label){var tenant=replaceDatabase(d,remote,c);tenant.revision=Number(revision||tenant.revision||0);tenant.registered=true;tenant.conflict=false;tenant.conflictRevision=null;tenant.lastSyncAt=new Date().toISOString();await persistBaseline326(remote,tenant.revision,tenant.revision,!ackPending317());status(label||'تم تنزيل نسخة الخادم بنجاح');notifyAccepted();return true;}
async function recoverConflict(d,t,auth){
 // A legacy three-way merge cannot acknowledge a durable operation rejection.
 // Keep its ID, payload and server error until an explicit, verified review.
 if(ackPending317())throw ackBlocked317()?ackError319(ackBlocked317()):Object.assign(Error('ما زالت عمليات تنتظر إقرارها؛ تنزيل البيانات أو دمجها ليس إقرارًا.'),{code:'SYNC_PENDING_RETRY'});
 // Keep the last acknowledged snapshot before pull().  The transport records the
 // freshly downloaded snapshot as the new baseline, which would otherwise make a
 // three-way merge compare the server copy with itself and lose a disjoint server edit.
 const known=baseline(),actor=account(),sessionKey=key(),epoch=window.__workspaceEpoch;
 const out=await requestRemote430('pull',auth),remote=out?.database;
 await waitForLocalWrites430();
 if(!remote||!sameSession(actor,d,sessionKey)||epoch!==window.__workspaceEpoch||ackPending317()||d.v12?.tenant!==t)return false;
 const c=config(),revision=assertHead493(out,c);
 if(revision<Number(known?.revision||t.revision||0))throw Object.assign(Error('نسخة الخادم أقدم من أساس الجهاز.'),{code:'SYNC_CURSOR_AHEAD'});
 if(signature(d)===signature(remote))return acceptRemote(d,remote,c,revision,'المزامنة التلقائية نشطة · تم تجاوز اختلاف بيانات الجهاز');
 // A three-way merge requires the exact last acknowledged school snapshot.
 // Without it, an empty base can misclassify older rows as new edits.
 if(!known?.database){
  t.conflictFields=['baseline'];t.requiresReview=true;
  return false;
 }
 if(window.SchoolSyncMerge){
  var repaired=window.SchoolSyncMerge.repairNewIds?.(known.database,d,remote,window.SchoolRecordIds302);
  var merged=window.SchoolSyncMerge.merge(known.database,repaired?.database||d,remote);
  if(merged.ok){
   var tenant=replaceDatabase(d,merged.database,c);tenant.revision=revision;tenant.registered=true;tenant.conflict=false;tenant.conflictRevision=null;tenant.lastSyncAt=new Date().toISOString();
   await persistBaseline326(remote,revision,Number(out.serverRevision??revision));status(merged.autoResolved?'تم الدمج التلقائي مع حفظ سجل المراجعة؛ تُفحص التغييرات المتبقية في الدورة التالية.':'تم دمج تعديلات الجهاز والخادم؛ تُفحص التغييرات المتبقية في الدورة التالية.');if(signature(d)!==signature(remote))schedule(80);return true;
  }
  t.conflictFields=merged.conflicts;t.requiresReview=true;
  if(window.SchoolSyncConflict305)t.conflictRecords=window.SchoolSyncConflict305.review(known.database,d,remote).conflicts;
 }
 // An unresolved conflict must never silently adopt the server image.
 return false;
}
function interruptedTransport602(error){
 const code=String(error?.code||error?.details?.code||'');
 if(error?.retryable===false||error?.details?.retryable===false||error?.localSave327||/TLS|CERTIFICATE|AUTH|VALIDATION|CONFLICT|BUSINESS_RULE|DOMAIN_GUARD|REUSED|SESSION_CHANGED|SCHOOL_TOKEN|ADMIN_KEY/.test(code))return false;
 return ['NETWORK_READ_INTERRUPTED','NATIVE_RESPONSE_DELIVERY_TIMEOUT'].includes(code)||(!code||['NETWORK_ERROR','NETWORK_UNCERTAIN','SERVER_ERROR'].includes(code))&&/net_io_readfailure|software caused connection abort|connection (?:aborted|reset by peer)|unexpected end of (?:response|stream)|response ended prematurely/i.test(String(error?.message||''));
}
function diagnosticFrom(error){
 var raw=error?.details?.diagnostic||error?.diagnostic;if(raw&&typeof raw==='object')return raw;
 var message=String(error?.message||error||'');
 if(interruptedTransport602(error))return{title:'انقطع الاتصال أثناء قراءة إقرار الخادم',cause:message,solution:'ستُفحص حالة العملية الأصلية على الخادم قبل إعادة إرسالها بالمعرف نفسه. لا تحذف المعلقات ولا تكرر التسجيل أو الفاتورة. إذا تكرر الانقطاع افحص الإنترنت وVPN وسجل الخادم.',route:'syncTenantV12',label:'فحص الاتصال والإقرار',pendingOnly:true};
 if(String(error?.code||error?.details?.code||'')==='SCHOOL_TOKEN_INVALID')return{title:'رمز اتصال الجهاز غير معتمد لهذه المدرسة',cause:message,solution:'افتح المزامنة والاتصال ثم «تصحيح رمز اتصال هذا الجهاز». أدخل رمز الأمان الحالي المعتمد للمدرسة؛ يتحقق الخادم منه قبل حفظه محلياً واستئناف العمليات الأصلية. تغيير رمز الخادم يتطلب إكمال إقرارات العمليات أولاً.',route:'syncTenantV12',label:'تصحيح اتصال المدرسة'};
 if(error?.localSave327||/^LOCAL_SAVE_/.test(String(error?.code||'')))return{title:'لم يكتمل إقرار الحفظ على الجهاز',cause:message,solution:'العملية ومعرفاتها باقية على الجهاز. افتح مركز المزامنة وأعد محاولة الحفظ المحلي ثم المزامنة. لا تمسح بيانات التطبيق ولا تحذف العمليات لمعالجة فشل التخزين؛ استجابة الخادم وحدها لا تؤكد حفظ الجهاز.',route:'syncTenantV12',label:'فتح تشخيص الحفظ المحلي'};
 if(String(error?.code||error?.details?.code||'')==='SYNC_PENDING_RETRY')return{title:'عمليات محفوظة بانتظار استعادة الإقرار',cause:message,solution:'ستستأنف المزامنة بنفس المعرفات في الخلفية. اضغط التحقق من حالة المعلقات في مركز المزامنة؛ لا تنشئ السنة أو الصفوف مجددًا ولا تحذف Outbox. تنزيل نسخة ليس إقرارًا.',route:'syncTenantV12',label:'فتح سجل الإقرارات',pendingOnly:true};
 if(String(error?.code||error?.details?.code||'')==='SYNC_BASELINE_REQUIRED')return{title:'يلزم التحقق من أساس مزامنة هذا الجهاز',cause:message,solution:'إذا ظهر الخطأ عند أول دخول، فتأكد من رمز المدرسة والرابط والحساب المعتمد. احتفظ ببيانات الجهاز كما هي؛ لا تعِد إنشاء المدرسة ولا تستخدم استعادة الخادم قبل معاينة نسخة الرجوع والتأكد من عدم وجود تعديلات محلية غير معتمدة.',route:'syncTenantV12',label:'مراجعة أساس المزامنة'};
 if(error?.backgroundTask||/^BACKGROUND_|^LOCAL_(MEDIA|RECORD|TEXT)_/.test(String(error?.code||''))){
  const stage=error.backgroundTask||'background',code=/^[A-Z][A-Z0-9_]{1,79}$/.test(error.code||'')?error.code:'BACKGROUND_SAVE_FAILED';
  return {title:'تعذّر تجهيز المزامنة على الجهاز',cause:message+' ('+stage+' / '+code+')',solution:'أعد المحاولة من مركز المزامنة. إذا تكرر الخطأ، أرسل رمز المرحلة الظاهر هنا مع إصدار التطبيق.',route:'syncTenantV12',label:'فتح مركز المزامنة'};
 }
 if(/DNS|اتصال TCP/.test(message))return{title:/نجح حل اسم DNS/.test(message)?'تعذر اتصال الشبكة قبل إرسال العملية':'تعذر الوصول إلى عنوان خدمة المدرسة',cause:message,solution:'افتح فحص المزامنة واختبر الاتصال بنفس الرابط. جرّب شبكة أخرى، وتحقق من DNS الخاص وVPN أو الوكيل في الجهاز، ومن سجلات DNS لدى الاستضافة. لا تحذف البيانات ولا تعطل شهادة HTTPS؛ أعد المحاولة بنفس العمليات المحفوظة عند عودة الاتصال.',route:'syncTenantV12',label:'فتح فحص الاتصال والحل',pendingOnly:true,records:error?.details?.records||[]};
 if(/الإقفال|إقفال السنة|تفعيل السنة الجديدة/.test(message))return{title:'مراجعة بيانات الإقفال المحلي',cause:message,solution:'الإقفال محفوظ على الجهاز. افتح السنوات،وأعد فتح السنة محليًا بسبب موثق عند الحاجة،وصحح البيانات ثم أعد الفحص والإقفال. ستُرسل البيانات بالترتيب عند الاتصال؛لا تحذف فواتير أو أرصدة لحل رسالة المزامنة.',route:'yearsArchiveV1393R',label:'فتح السنوات والتصحيح'};
 if(/^(SYNC_ACK_TIMEOUT|NETWORK_TIMEOUT|HEALTH_TIMEOUT)$/.test(String(error?.code||error?.details?.code||'')))return{title:'لم يصل إقرار المزامنة من الخادم',cause:message,solution:(error?.details?.serverUpdateHint?error.details.serverUpdateHint+' ':'')+'السبب الدقيق داخل الخادم غير مؤكد دون ردّه أو سجل الاستضافة. العمليات ما زالت معلقة؛ اختبر الاتصال ثم أعد المحاولة بنفس العمليات. تنزيل النسخة لا يعني اعتماد التعديلات المحلية.',route:'syncTenantV12',label:'فحص المزامنة',action:error?.details?.action||'',step:error?.details?.step||'',timeoutMs:error?.details?.timeoutMs||0,pendingOnly:true,records:error?.details?.records||[],serverBuild:error?.details?.serverBuild||0,serverVersion:error?.details?.serverVersion||''};
 if(/المركبة|النقل|المسار|الرحلة|الوقود/.test(message))return{title:'مشكلة في بيانات المواصلات',cause:message,solution:'راجع المركبة أو المسار وسعته والسائق في مركز المواصلات ثم احفظ؛ تبقى الرحلات والفواتير محفوظة.',route:'transportHubV16',label:'فتح حل المواصلات',records:error?.details?.records||[]};
 if(/المخزون غير كاف/.test(message))return{title:'نقص مخزون الكتب في الفاتورة الجماعية',cause:message,solution:'راجع الكتاب والمخزن والكميات الموضحة. استلم الكمية الناقصة في فواتير الشراء أو قلّل الطلاب/الكتب في دفعة المبيعات. تنزيل الرصيد الحالي لا يعني اعتماد الفواتير المعلقة؛ لا تُنشئ دفعة مكررة.',route:'bookPurchases',label:'فتح فواتير الشراء والمخزون'};
 if(String(error?.code||error?.details?.code)==='OPERATION_CONFLICT'||/عُدلت العملية|تعارض.*حقل|تعارض.*مراجعة/.test(message))return{title:'مراجعة الحقول المتعارضة',cause:message,solution:'افتح مركز المزامنة ثم عرض الحقول المتعارضة. اختر القيمة لكل حقل؛ اختبار الاتصال لا يحل تعارض البيانات.',route:'syncTenantV12',label:'فتح حل التعارض',records:window.db?.v12?.tenant?.conflictRecords||error?.details?.records||[]};
 if(/ولي الأمر|رابط الطالب/.test(message)){var issues=window.SchoolStudentManagement292Core?.guardianRelationIssues?.(window.db)||[];return{title:'مشكلة في ربط الطالب وولي الأمر',cause:message,solution:issues.length?'افتح شاشة الحل؛ ستظهر أسماء الطلاب وأولياء الأمور والروابط المسببة للرفض.':'لا توجد روابط مكررة في النسخة المحلية بعد الإصلاح. حدّث ملفات خادم المزامنة ثم أعد المحاولة.',route:'guardianLinkResolver292',label:'فتح حل المشكلة',issues:issues,count:issues.length};}
 if(/الصف السابق أو التالي|تعريف الصف|الشعبة/.test(message))return{title:'مشكلة في ربط الصفوف أو الشعب',cause:message,solution:'راجع الصف الموقوف وروابط الصف السابق والتالي في الهيكل الأكاديمي.',route:'schoolStructureV12',label:'فتح الهيكل الأكاديمي'};
 if(/تعريف الرسوم|بند الرسوم|حساب إيراد/.test(message))return{title:'مشكلة في تعريف الرسوم',cause:message,solution:'راجع تعريف الرسم والسنة والصف وحساب الإيراد ثم احفظ.',route:'classFees',label:'فتح إعدادات الرسوم'};
 return{title:'تعذر اعتماد التغييرات',cause:message||'لم يقبل الخادم البيانات المرسلة.',solution:'افتح مركز المزامنة واختبر الاتصال، ثم راجع آخر رسالة تشخيص.',route:'syncTenantV12',label:'فتح مركز المزامنة'};
}
// Render from the already verified checkpoint and journal. Never hash the full
// database merely to update a header icon (including during keyboard input).
// Count record identifiers, not transmitted fragments or duplicated payloads.
function syncAttachmentCounts635(j){
 const statuses=new Map((j.operations||[]).map(o=>[o.operationId,o.status]));
 const pending=new Set(),review=new Set();
 for(const g of j.groups||[]){
  if(g.completed)continue;
  const states=(g.operationIds||[]).map(id=>statuses.get(id));
  if(!states.length||states.every(s=>s==='Skipped'))continue;
  const blocked=states.some(s=>s==='Rejected'||s==='Conflict'||s==='Skipped');
  for(const c of g.changes||[]){
   const path=c.path;
   if(path?.[0]!=='studentAttachments292'||typeof path[1]?.id!=='string')continue;
   (blocked?review:pending).add(path[1].id);
  }
 }
 for(const id of review)pending.delete(id);
 return {pending:pending.size,review:review.size};
}
// A single journal pass avoids allocating filtered arrays or revisiting records on every header repaint.
function indicatorJournal642(j){
 let pending=0,rejected=false,skipped=false;
 const corrected=new Set(['CorrectedLocalData','CorrectedData461','CancelledData461']);
 for(const o of j.operations||[]){
  const state=o.status;
  if(state==='Rejected'||state==='Conflict')rejected=true;
  else if(state==='Skipped'){if(!corrected.has(o.repairKind326))skipped=true;}
  else if(state!=='Acknowledged')pending++;
 }
 if(!skipped)skipped=(j.history||[]).some(o=>o.status==='Skipped'&&!corrected.has(o.repairKind326));
 return {pending,rejected,skipped};
}
// Presentation only. With no rejection or live conflict the first unfinished
// group cannot depend on an earlier hold. Explicit boundaries still need the
// full checker. All send, recovery and idle-checkpoint guards remain unchanged.
function indicatorReview760(d,j,summary){
 if(summary.rejected)return true;
 const first=j.groups?.find(g=>!g.completed);
 if(!first)return false;
 if(first.operationIds?.length&&!first.dependsOnOperationIds510?.length&&!d._localSyncV2?.conflictPaths326?.length)return false;
 return onlyReviewPending326();
}
function syncIndicatorState328(){
 const d=window.db||{},j=d._localSyncAck317||{},t=d.v12?.tenant||{},summary=indicatorJournal642(j);
 const cfg=config();let pending=summary.pending;
 for(const o of window.SchoolDeviceRevocations326?.list?.()||[])if(o.schoolId===cfg.schoolId&&o.endpoint===cfg.endpoint&&o.status!=='Acknowledged')pending++;
 const review=t.conflict||t.requiresReview||t.conflictFields?.length||t.conflictRecords?.length||indicatorReview760(d,j,summary)||d._localSyncV2?.excludedChanges326?.length||d._localSyncV2?.conflictPaths326?.length||summary.skipped;
 const ack=window.__schoolNativeSaveAck,durable=window.__schoolNativeHost!==true||ack?.ok===true&&ack.current!==false&&Number.isSafeInteger(ack.generation)&&ack.generation===Number(window.__schoolNativeSaveGeneration||0);
 const idle=idleCheckpoint326,verified=durable&&idle&&idle.database===d&&idle.key===key()&&idle.generation===saveGeneration326&&!idle.reviewOnly326&&!ackPending317()&&!lastError&&!t.lastDiagnostic;
 const problem=window.__schoolNativeSaveFailed===true||review||!!((lastError||t.lastDiagnostic?.message)&&t.lastDiagnostic?.pendingOnly!==true);
 const saving=window.__schoolNativeSavePending===true,offline=window.navigator.onLine===false&&!window.SchoolHybrid435?.canUseLocal?.();
 const activity=currentSyncActivity730(),quiet=activity?.quiet===true&&verified&&!review&&!pending&&!saving&&!currentLocalCommit730();
 const busy=(running||saving||activity||currentLocalCommit730())&&!quiet&&window.__schoolNativeSaveFailed!==true;
 const kind=busy?'busy':problem?'problem':pending||!verified||(window.navigator.onLine===false&&!window.SchoolHybrid435?.canUseLocal?.())||nextAttempt>Date.now()?'pending':'synced';
 return{kind,pending,label:({synced:'متزامن',busy:activityLabel730(activity,saving||!!currentLocalCommit730())+(review?' · توجد عمليات تحتاج مراجعة':''),pending:offline?'محفوظ محليًا · انتظار الاتصال':nextAttempt>Date.now()?'محفوظ محليًا · إعادة المحاولة تلقائيًا':pending?'عمليات محفوظة للإرسال: '+pending:'بانتظار التحقق من المزامنة',problem:'توجد مشكلة تحتاج معالجة'})[kind],glyph:({synced:'✓',busy:'↻',pending:'!',problem:'×'})[kind]};
}
// Closed progress notifications are informational. Computing the entire journal's
// dependency graph belongs to the details panel or to a settled status.
function paintIndicator715(){
 const saving=window.__schoolNativeSavePending===true||!!currentLocalCommit730(),activity=currentSyncActivity730();
 if(syncPanelOpen328||(!running&&!saving&&!activity)||activity?.quiet||window.__schoolNativeSaveFailed===true)return syncIndicatorState328();
 const db=window.db||{},tenant=db.v12?.tenant||{};
 const review=tenant.requiresReview||tenant.conflict||tenant.lastDiagnostic||lastError||db._localSyncV2?.conflictPaths326?.length;
 return {kind:'busy',pending:null,glyph:'↻',label:activityLabel730(activity,saving)+(review?' · توجد عمليات تحتاج مراجعة':'')};
}
function renderSyncIndicator328(prepared639){
 const retired730=retireProgressStatus730();if(retired730&&admin()){const d=window.db,diagnostic=d?.v12?.tenant?.lastDiagnostic;paintStatus674(d,diagnostic?.message||lastError||paintIndicator715().label,!!(lastError||diagnostic),diagnostic);return;}
 var button=document.getElementById('schoolSyncIndicator328'),badge=document.getElementById('schoolAutoSyncStatus');
 if(!admin()){if(button)button.hidden=true;if(badge)badge.hidden=true;syncPanelOpen328=false;return;}
 var quick=document.getElementById('srTopQuickAdd'),host=quick?.parentElement||document.querySelector?.('#shellView .topbar');
 if(!button&&host){button=document.createElement('button');button.id='schoolSyncIndicator328';button.type='button';button.className='sync-indicator328';button.setAttribute('aria-controls','schoolAutoSyncStatus');button.innerHTML='<span data-sync-glyph328 aria-hidden="true"></span><span data-sync-label328></span>';if(quick)quick.insertAdjacentElement('afterend',button);else host.appendChild(button);}
 if(!button)return;
 if(quick&&button.previousElementSibling!==quick)quick.insertAdjacentElement('afterend',button);
 const info=prepared639||paintIndicator715(),label760=info.label+'؛ فتح تفاصيل المزامنة',expanded760=String(syncPanelOpen328);
 if(button.hidden!==false)button.hidden=false;
 if(button.dataset.syncState!==info.kind)button.dataset.syncState=info.kind;
 if(button.title!==info.label)button.title=info.label;
 if(button.getAttribute?.('aria-label')!==label760)button.setAttribute('aria-label',label760);
 if(button.getAttribute?.('aria-expanded')!==expanded760)button.setAttribute('aria-expanded',expanded760);
 var glyph=button.querySelector('[data-sync-glyph328]'),label=button.querySelector('[data-sync-label328]');if(glyph&&glyph.textContent!==info.glyph)glyph.textContent=info.glyph;if(label&&label.textContent!==info.label)label.textContent=info.label;
}
// Presentation owners never enter a stored status, journal, or diagnostic.
// Completion only retires temporary text; it does not acknowledge any operation.
const syncActivities730=new Set(),commitPresentation730=new WeakMap();
let transientStatus730=null;
function presentationInstallation730(){const native=String(window.__schoolNativeInstallationId||'').trim();if(native)return native;try{return String(window.localStorage?.getItem?.('school.v1393.installation.id')||'').trim();}catch{return '';}}
function syncPresentationContext730(){const c=config();return{database:window.db,user:account(),epoch:window.__workspaceEpoch,installationId:presentationInstallation730(),endpoint:c.endpoint,schoolId:c.schoolId};}
function currentPresentation730(context){
 if(!context||context.database!==window.db||context.user!==account()||context.epoch!==window.__workspaceEpoch||String(context.installationId||'')!==presentationInstallation730())return false;
 const c=config();return context.endpoint===c.endpoint&&String(context.schoolId||'')===String(c.schoolId||'');
}
function currentSyncActivity730(){
 let latest=null;for(const activity of syncActivities730){if(currentPresentation730(activity.context))latest=activity;else syncActivities730.delete(activity);}return latest;
}
function beginSyncActivity730(phase,options={}){
 const parent=currentSyncActivity730(),activity={phase:String(phase||'checking'),quiet:options.quiet===true||options.quiet===undefined&&phase==='checking'&&parent?.quiet===true};Object.defineProperty(activity,'context',{value:syncPresentationContext730()});
 syncActivities730.add(activity);renderSyncIndicator328();return activity;
}
function endSyncActivity730(activity){if(!syncActivities730.delete(activity))return false;if(currentPresentation730(activity.context))renderSyncIndicator328();return true;}
function activityLabel730(activity,saving){
 if(saving)return 'جارٍ الحفظ على الجهاز';
 return({preparing:'جارٍ تجهيز المزامنة في الخلفية',checking:'جارٍ التحقق من تغييرات الخادم',sending:'جارٍ إرسال التغييرات',receiving:'جارٍ استقبال تغييرات الخادم',applying:'جارٍ حفظ التغييرات على الجهاز',reviewing:'جارٍ تجهيز مراجعة المزامنة'})[activity?.phase]||'جارٍ التحقق من المزامنة';
}
function currentLocalCommit730(){
 const commit=localCommit327;if(!commit||!sameSession(commit.user,commit.database,commit.key))return null;
 let context=commitPresentation730.get(commit);if(!context){context=syncPresentationContext730();commitPresentation730.set(commit,context);}
 return currentPresentation730(context)?commit:null;
}
function progressOwner730(){
 const commit=currentLocalCommit730();if(commit)return{kind:'commit',token:commit};
 const activity=currentSyncActivity730();if(activity)return{kind:'activity',token:activity};
 if(running)return{kind:'run',token:activeRun};
 if(window.__schoolNativeSavePending===true)return{kind:'native',generation:Number(window.__schoolNativeSaveGeneration||0)};
 return null;
}
function currentProgress730(item){
 if(!item||!currentPresentation730(item.context))return false;
 const owner=item.owner;
 return owner.kind==='activity'?syncActivities730.has(owner.token)&&currentPresentation730(owner.token.context):owner.kind==='commit'?currentLocalCommit730()===owner.token:owner.kind==='run'?running&&activeRun===owner.token:owner.kind==='native'&&window.__schoolNativeSavePending===true&&Number(window.__schoolNativeSaveGeneration||0)===owner.generation;
}
function retireProgressStatus730(){
 const item=transientStatus730;if(!item||currentProgress730(item))return false;
 transientStatus730=null;cancelProgressPaint674();
 return true;
}
function acceptProgress730(event){
 if(!admin()||typeof event?.detail!=='string')return;
 if(event.syncContext730&&!currentPresentation730(event.syncContext730))return;
 const owner=progressOwner730();if(!owner)return;
 status(event.detail,undefined,undefined,false,true,owner);
}
// Coalesce presentation only; errors and verified checkpoint semantics stay synchronous.
let progressPaintTimer674=null,progressPaintLatest674=null,progressPaintAt674=-Infinity;
function cancelProgressPaint674(){if(progressPaintTimer674!==null)clearTimeout(progressPaintTimer674);progressPaintTimer674=null;progressPaintLatest674=null;}
function flushProgressPaint674(){
 if(progressPaintTimer674!==null)clearTimeout(progressPaintTimer674);progressPaintTimer674=null;
 const item=progressPaintLatest674;progressPaintLatest674=null;
 if(!item||window.db!==item.d||account()!==item.actor||window.__workspaceEpoch!==item.epoch||!admin())return;
 if(item.transient&&!currentProgress730(item.transient)){renderSyncIndicator328();return;}
 progressPaintAt674=Date.now();paintStatus674(item.d,item.text,item.error,item.diagnostic);
}
function queueProgressPaint674(d,text,error,diagnostic){
 progressPaintLatest674={d,text,error,diagnostic,actor:account(),epoch:window.__workspaceEpoch,transient:transientStatus730};
 const now=Date.now(),elapsed=now-progressPaintAt674;
 if(elapsed<0||elapsed>=200){flushProgressPaint674();return;}
 if(progressPaintTimer674===null)progressPaintTimer674=setTimeout(flushProgressPaint674,Math.max(0,200-elapsed));
}
function status(text,error,diagnostic,verified493=false,progress674=false,owner730=null){
 if(!progress674)cancelProgressPaint674();
 if(!admin()){cancelProgressPaint674();renderSyncIndicator328();return;}
 var d=window.db;
 if(progress674){
  const owner=owner730||progressOwner730();if(!owner)return;
  // Ordinary progress cannot hide a retained failure behind a busy sentence.
  const prior=d.v12?.tenant?.lastDiagnostic;
  if(lastError||prior||window.__schoolNativeSaveFailed===true){diagnostic=prior||diagnosticFrom(lastError||'لم يتأكد الحفظ على الجهاز.');queueProgressPaint674(d,diagnostic.message||lastError||'لم يتأكد الحفظ على الجهاز؛ راجع خطأ الحفظ قبل المزامنة.',true,diagnostic);return;}
  transientStatus730={context:syncPresentationContext730(),owner,text};
  queueProgressPaint674(d,text,false,undefined);return;
 }
 transientStatus730=null;
 d.v12=d.v12||{};d.v12.tenant=d.v12.tenant||{};d.v12.tenant.status=text;
 if(error){diagnostic=diagnostic||diagnosticFrom(text);d.v12.tenant.lastDiagnostic={...diagnostic,message:text,at:new Date().toISOString()};lastError=String(text||'');}
 else if(verified493){delete d.v12.tenant.lastDiagnostic;lastError='';}
 else if(lastError||d.v12.tenant.lastDiagnostic){diagnostic=d.v12.tenant.lastDiagnostic||diagnosticFrom(lastError);error=true;}
 paintStatus674(d,text,error,diagnostic);
}
function visibleDiagnostic730(diagnostic){
 if(!diagnostic)return null;
 const rows=Array.isArray(diagnostic.issues)?diagnostic.issues:Array.isArray(diagnostic.records)?diagnostic.records:[];
 // The notification shows twelve labels, not the original operation payloads.
 // Key only the rendered values; serializing the diagnostic hydrated attachments
 // and copied unbounded error detail whenever the notification was opened.
 return [diagnostic.title,diagnostic.cause,diagnostic.solution,diagnostic.route,diagnostic.label,!!diagnostic.pendingOnly,rows.length,
  rows.slice(0,12).map(issue=>issue.recordName?[issue.recordName,issue.fieldLabel||issue.field||'',issue.recordId||'']:
   [issue.studentName||'',issue.studentNo||issue.studentId||'',issue.guardianName||'',issue.className||''])];
}
// Zero pending operations does not include persisted review flags or skipped repairs.
// State those holds explicitly; never erase a genuine conflict from UI presentation.
function reviewReasons733(d){
 const t=d?.v12?.tenant||{},j=d?._localSyncAck317||{},v=d?._localSyncV2||{},counts=journalCounts620(j),reasons=[];
 if(t.conflict)reasons.push('تعارض دمج محفوظ');
 if(t.requiresReview)reasons.push('علامة مراجعة إدارة محفوظة');
 if(t.conflictFields?.length)reasons.push('حقول متعارضة: '+t.conflictFields.length);
 if(t.conflictRecords?.length)reasons.push('سجلات متعارضة: '+t.conflictRecords.length);
 if(counts.failedCount)reasons.push('عمليات مرفوضة: '+counts.failedCount);
 if(counts.conflictCount)reasons.push('عمليات متعارضة: '+counts.conflictCount);
 if(counts.skippedCount)reasons.push('عمليات مستثناة: '+counts.skippedCount);
 if(v.excludedChanges326?.length)reasons.push('تغييرات مستثناة: '+v.excludedChanges326.length);
 if(v.conflictPaths326?.length)reasons.push('مسارات تحتاج حسم: '+v.conflictPaths326.length);
 if((j.groups||[]).some(g=>!g.completed))reasons.push('مجموعات عمليات لم تكتمل');
 if(d?._localDeviceCommands326&&window.SchoolDeviceRevocations326?.pending?.())reasons.push('فك ارتباط جهاز ينتظر إقرارًا');
 return reasons;
}
function paintStatus674(d,text,error,diagnostic){
 if(error&&!diagnostic)diagnostic=diagnosticFrom(text);
 var badge=document.getElementById('schoolAutoSyncStatus');
 // Sync feedback must never change the content's height or scroll position.
 // Diagnostics remain available in a bounded overlay above the bottom tabs.
 if(!badge){badge=document.createElement('div');badge.id='schoolAutoSyncStatus';badge.style.cssText='position:fixed;z-index:65;inset-inline:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 88px);width:min(560px,calc(100vw - 24px));max-height:min(50vh,420px);overflow:auto;box-sizing:border-box;margin:0 auto;padding:8px 12px;border:1px solid #cde9e7;border-radius:12px;background:#eff9f7;color:#075b58;font:12px sans-serif;box-shadow:0 4px 18px #0002;direction:rtl';document.body.appendChild(badge);}
 const info=paintIndicator715();
 // A closed overlay displays only the status line; never serialize its potentially large diagnostics.
 var media=syncPanelOpen328?syncAttachmentCounts635(d._localSyncAck317||{}):null;var statusKey=JSON.stringify([text,!!error,syncPanelOpen328?visibleDiagnostic730(diagnostic):null,info.pending,info.kind,info.label,syncPanelOpen328,media]);if(badge.__statusKey326===statusKey)return;
 badge.setAttribute('role','region');badge.setAttribute('aria-label','حالة المزامنة');badge.setAttribute('data-error',error?'1':'0');badge.hidden=!syncPanelOpen328;renderSyncIndicator328(info);
 var detailsOpen=badge.querySelector?.('details')?.open===true;badge.__statusKey326=statusKey;
 if(!syncPanelOpen328||typeof badge.replaceChildren!=='function'||typeof badge.appendChild!=='function')badge.textContent=text;
 else{
  badge.replaceChildren();var message=document.createElement('div');message.textContent=text;message.title=text;message.style.cssText='overflow:hidden;white-space:nowrap;text-overflow:ellipsis;line-height:22px';badge.appendChild(message);
   var count=document.createElement('p');count.textContent='العمليات المعلقة: '+info.pending;badge.appendChild(count);
   var mediaCount=document.createElement('p');mediaCount.textContent='سجلات المرفقات بانتظار الإقرار: '+media.pending+' · تحتاج مراجعة: '+media.review;badge.appendChild(mediaCount);
   // Saved review metadata is not counted in ordinary pending/media counters.
   const reasons733=error?reviewReasons733(d):[];
   if(reasons733.length){const review=document.createElement('p');review.setAttribute('data-sync-review-reasons733','1');review.textContent='أسباب المراجعة المحفوظة: '+reasons733.join(' · ');badge.appendChild(review);}
   var toolbar=document.createElement('div');toolbar.className='sync-indicator-actions328';
   [['retry','إعادة المحاولة'],['details','عرض التفاصيل'],['repair','إصلاح العمليات'],['close','إغلاق']].forEach(function(action){var b=document.createElement('button');b.type='button';b.setAttribute('data-sync-indicator-action328',action[0]);b.textContent=action[1];toolbar.appendChild(b);});badge.appendChild(toolbar);
  if(error){
   var fold=document.createElement('details');fold.open=detailsOpen;
   var heading=document.createElement('summary');heading.textContent='تفاصيل المزامنة وحل المشكلة';heading.style.cssText='cursor:pointer;margin-top:4px;font-weight:bold';fold.appendChild(heading);
   var panel=document.createElement('section');panel.style.cssText='margin-top:6px;padding:8px;border:1px solid #e5adad;border-radius:8px;background:#fff8f8;color:#7d1d1d;display:grid;gap:5px';
   var title=document.createElement('strong');title.textContent=diagnostic.title||'تفاصيل المشكلة';panel.appendChild(title);
   var cause=document.createElement('span');cause.textContent='السبب: '+(diagnostic.cause||text);panel.appendChild(cause);
   var issueRows=Array.isArray(diagnostic.issues)?diagnostic.issues:Array.isArray(diagnostic.records)?diagnostic.records:[];
   if(issueRows.length){var summary=document.createElement('div');summary.style.cssText='display:grid;gap:4px;padding:8px;border-radius:8px;background:#fff';var count=document.createElement('b');count.textContent=(diagnostic.pendingOnly?'العمليات المرسلة دون إقرار (ليست بالضرورة خاطئة): ':'السجلات المسببة للمشكلة: ')+issueRows.length;summary.appendChild(count);issueRows.slice(0,12).forEach(function(issue){var row=document.createElement('span');row.textContent=issue.recordName?('• '+String(issue.recordName)+' — '+String(issue.fieldLabel||issue.field||'')+' — '+String(issue.recordId||'')):'• '+String(issue.studentName||'طالب غير موجود')+' — '+String(issue.studentNo||issue.studentId||'بدون رقم')+' — '+String(issue.guardianName||'ولي أمر غير موجود')+(issue.className?' — '+issue.className:'');summary.appendChild(row);});if(issueRows.length>12){var more=document.createElement('span');more.textContent='و'+(issueRows.length-12)+(diagnostic.pendingOnly?' عملية معلقة أخرى داخل مركز المزامنة.':' مشكلة أخرى داخل شاشة الحل.');summary.appendChild(more);}panel.appendChild(summary);}
   var solution=document.createElement('span');solution.textContent='الحل: '+(diagnostic.solution||'راجع البيانات المحلية ثم أعد المزامنة.');panel.appendChild(solution);
   var actions=document.createElement('div');actions.style.cssText='display:flex;gap:6px;flex-wrap:wrap';var open=document.createElement('button');open.type='button';open.setAttribute('data-sync-diagnostic-route',diagnostic.route||'syncTenantV12');open.textContent=diagnostic.label||'فتح مكان المشكلة';var dismiss=document.createElement('button');dismiss.type='button';dismiss.setAttribute('data-sync-diagnostic-dismiss','1');dismiss.textContent='إخفاء الرسالة';actions.append(open,dismiss);panel.appendChild(actions);fold.appendChild(panel);badge.appendChild(fold);
  }
 }

}
// A successful public health probe/progress message is not an authenticated
// synchronization result. Only the current response may clear its old issue.
function assertHead493(out,connection){
 window.SchoolSyncProfileCore?.assertResponse?.(out,connection);
 if(out?.ok!==true||!Number.isSafeInteger(out.revision)||out.revision<0)throw Object.assign(Error('لم يرجع الخادم تأكيد مزامنة صالحاً لهذه المدرسة. بقيت البيانات والعمليات محفوظة.'),{code:'SYNC_INVALID_RESPONSE'});
 return out.revision;
}
async function verifiedStatus493(message,revision){
 const d=window.db,u=account(),k=key(),t=d.v12.tenant,j=d._localSyncAck317||{};
 const skipped=o=>o.status==='Skipped'&&!['CorrectedLocalData','CorrectedData461','CancelledData461'].includes(o.repairKind326);
 const evidence=ackPending317()||d._localSyncV2?.excludedChanges326?.length||d._localSyncV2?.conflictPaths326?.length||t.conflictFields?.length||t.conflictRecords?.length||(j.operations||[]).some(skipped)||(j.history||[]).some(skipped)||window.SchoolDeviceRevocations326?.pending?.();
 const prior=t.lastDiagnostic,obsoletePartial=prior?.statusRecovery493==='partial-review'||prior?.pendingOnly===true&&prior.title==='مزامنة جزئية محفوظة'&&prior.route==='syncTenantV12';
 // Unknown review flags remain reviewable. A known partial result is obsolete
 // only after its original operations/groups and every review hold are gone.
 if(evidence||(t.requiresReview||t.conflict)&&!obsoletePartial){
  // A healthy response proves reachability, not resolution of a saved review.
  // Pending and media counters can be zero while independent review holds remain.
  const reviewOnly733=!evidence&&(t.requiresReview||t.conflict);
  status(reviewOnly733?'اتصال المدرسة سليم؛ توجد علامة مراجعة محفوظة لا تدخل ضمن عداد العمليات المعلقة. افتح التفاصيل لمعرفة سببها.':'تم التحقق من اتصال المدرسة؛ بقيت بنود تحتاج المراجعة في مركز المزامنة.',true,prior||{title:'مراجعة حالة المزامنة',cause:'توجد علامة مراجعة أو استثناء محفوظ لم يُعتمد حله بعد.',solution:'افتح مركز المزامنة وراجع أصل الحالة؛ الاتصال الناجح لا يلغي التعارضات أو الاستثناءات.',route:'syncTenantV12',label:'فتح المراجعة'});return false;}
 if(lastError||prior||t.requiresReview||t.conflict){
  // Do the exact business comparison only at recovery, never from the badge.
  const known=baseline();if(!known||known.revision!==revision||known.signature!==synced()||signature(d)!==known.signature){idleCheckpoint326=null;schedule(150);return false;}
  const fields=['lastDiagnostic','requiresReview','conflict','conflictRevision','status'],before=fields.map(name=>[name,Object.hasOwn(t,name),t[name]]);
  delete t.lastDiagnostic;if(obsoletePartial){t.requiresReview=false;t.conflict=false;t.conflictRevision=null;}t.status=message;
  try{
   const proof=await commitLocal327(persist,true);
   if(!sameSession(u,d,k))return false;
   if(!proof)throw Object.assign(Error('لم يصل إقرار حفظ حالة المزامنة على الجهاز؛ بقيت الحالة للمراجعة.'),{code:'LOCAL_SAVE_FAILED',localSave327:true});
  }catch(error){if(sameSession(u,d,k)){for(const[name,exists,value]of before){if(exists)t[name]=value;else delete t[name];}if(obsoletePartial)error.statusRecovery493='partial-review';}throw error;}
 }
 if(!sameSession(u,d,k))return false;
 status(message,false,undefined,true);return true;
}
function schedule(delay){
 if(paused||localWriteHolds402.size)return;const wait=Math.max(0,delay==null?250:delay,nextAttempt-Date.now()),at=Date.now()+wait;
 // Further saves join the earliest scheduled batch instead of postponing it.
 if(timer&&timerAt326>=nextAttempt&&timerAt326<=at)return;clearTimeout(timer);timerAt326=at;
 timer=setTimeout(function(){timer=0;timerAt326=0;run();},wait);
}
// Native Windows and Android can continue while their process/WebView is scheduled; browsers retain visibility limits.
// Manual, authentication and review pauses are independent of visibility and network wake.
function visibilityBlocked465(){return document.hidden===true&&window.__schoolNativeHost!==true;}
function automaticLink768(){
 const settings=window.db?.settings;
 return !!settings&&!settings.localRestoreAwaitingSyncSetup&&settings.syncEnabled!==false&&
  !(settings.syncPolicyConfigured&&settings.autoSync===false)&&!!config().endpoint;
}
function connectionAvailable465(){if(paused||visibilityBlocked465()||!admin()||!automaticLink768())return;nextAttempt=0;schedule(150);}
async function waitForIdle465(timeoutMs=95000){
 const end=Date.now()+Math.max(1,Math.min(120000,Number(timeoutMs)||95000));
 while(activeRun||running){
  if(Date.now()>=end)throw Object.assign(Error('لم تنته الدفعة الحالية بعد؛ الأصول والإقرارات محفوظة. انتظر وصول نتيجتها ثم افتح المراجعة مجددًا.'),{code:'SYNC_BUSY',details:{retryable:true}});
  await new Promise(resolve=>setTimeout(resolve,50));
 }
 return true;
}
function saved(commitGeneration326){if(commitGeneration326!==undefined&&commitGeneration326===window.__schoolSyncInternalSaveGeneration326)return;if(!suppress){saveGeneration326++;idleCheckpoint326=null;if(admin()&&automaticLink768())schedule();renderSyncIndicator328();}}
function transport(action,payload,send){
 if(!admin()||['sync','push','admin_sync','register_school','setup','initialize','pull','download'].indexOf(action)<0)return send();
 var u=account(),db=window.db,k=key(),epoch730=window.__workspaceEpoch,installation730=window.__schoolNativeInstallationId;
 const current730=()=>{if(!sameSession(u,db,k)||account()!==u||epoch730!==window.__workspaceEpoch||installation730!==window.__schoolNativeInstallationId)throw Object.assign(Error('تغيرت جلسة المستخدم أثناء المزامنة.'),{code:'SESSION_CHANGED'});};
 var pending=tail.catch(function(){}).then(async function(){
  current730();
  let activity=window.SchoolAutoSync?.beginActivity730?.('preparing');
  try{
  // A read request never uploads or acknowledges this live snapshot. Avoid
  // preparing the whole school merely to discard it after Pull/Download.
  const receiving430=['pull','download'].includes(action);
  var source=payload&&payload.database||db,snapshot=receiving430?null:source===db?await prepareUpload368(source):source,sent=receiving430?null:signature(snapshot),c=config();
  current730();
  window.SchoolAutoSync?.endActivity730?.(activity);activity=window.SchoolAutoSync?.beginActivity730?.(remotePhase730(action));
  var out=await send();current730();return await syncLocal430(async()=>{current730();window.SchoolSyncProfileCore?.assertResponse(out,c);
  if(sameSession(u,db,k)&&out&&out.ok!==false&&!out.conflict&&['pull','download'].indexOf(action)<0){
    if(out.partial===true){out.serverDatabase=out.database;out.database=copy(db);out.data=out.database;return out;}
    if(ackPending317())throw ackBlocked317()?ackError319(ackBlocked317()):Object.assign(Error('وصل رد دون إقرار جميع العمليات؛ بقيت المعلقات محفوظة.'),{code:'SYNC_PENDING_RETRY'});
    if(out.database&&window.SchoolSyncMerge){
     var incoming=out.database,merged=window.SchoolSyncMerge.merge(snapshot,db,incoming);
     if(!merged.ok){db.v12=db.v12||{};var conflictTenant=db.v12.tenant=db.v12.tenant||{};conflictTenant.conflict=true;conflictTenant.conflictRevision=Number(out.revision||0);conflictTenant.conflictFields=merged.conflicts;conflictTenant.requiresReview=true;await persist();return {ok:false,conflict:true,revision:out.revision,requiresReview:true,message:'توجد تعديلات متزامنة على الحقول نفسها. احتُفظ بالنسخة المحلية ولم تُستبدل بنتيجة دمج غير معتمدة.'};}
     out.autoResolved=Number(merged.autoResolved||0);
     var accepted=signature(incoming);
     out.serverDatabase=incoming;
     replaceDatabase(db,merged.database,c);
    c=adoptConnection(db,c);
    // Legacy manual callers receive the same merged snapshot, including edits made in flight.
    out.database=copy(db);out.data=out.database;
    sent=accepted;
    }
    acknowledge(sent);db.v12=db.v12||{};db.v12.tenant=db.v12.tenant||{};
    db.v12.tenant.revision=Number(out.revision||db.v12.tenant.revision||0);
    remember(out.serverDatabase||snapshot,out.revision||db.v12.tenant.revision);
   }
   // Pull callers remember only after a verified adoption or successful merge.
  return out;
  });
  }finally{window.SchoolAutoSync?.endActivity730?.(activity);}
 });
 // The queue needs completion only. Retaining the result here keeps a full
 // merged school/Outbox (or a failed response) alive between sync runs.
 // The caller still owns the original result and receives its original error.
 tail=pending.then(()=>undefined,()=>undefined);return pending;
}
function schoolNeedsRegistration(error){return /المدرسة غير مسجلة على الخادم|استخدم إنشاء مساحة المدرسة|school\s*(?:is\s*)?not\s*registered/i.test(String(error&&error.message||error||''));}
function schoolName(){var d=window.db||{},s=d.settings||{},p=s.schoolProfile||d.v12&&d.v12.schoolProfile||{};return String(p.name||s.schoolName||'مدرسة').trim();}
function repairYearLinks(db){const core=window.SchoolYearClosing292Core;if(!core?.migrate||!Array.isArray(db?.years))return false;const before=signature({years:db.years,financialYears:db.financialYears||[],financialYearId:db.settings?.financialYearId||''});core.migrate(db);return before!==signature({years:db.years,financialYears:db.financialYears||[],financialYearId:db.settings?.financialYearId||''});}
function repairGuardianLinks(db,user){const core=window.SchoolStudentManagement292Core;if(!core?.repairGuardianRelations||!Array.isArray(db?.students))return false;const result=core.repairGuardianRelations(db,user);return result?.changed===true;}
async function uploadOrRegister(snapshot,t,auth){try{return await requestRemote430('sync',Object.assign({},auth,{database:snapshot,revision:Number(t.revision||0)}));}catch(error){if(schoolNeedsRegistration(error))throw Error('مساحة المدرسة غير موجودة. استخدم زر إنشاء المساحة وأكّد الإنشاء. لم ينشئها البرنامج تلقائياً.');throw error;}}
let yearReview691=null,lastYearReview691=null;
let importDelayStarted;
function run(force=false,pollOnly326=false){
 if(yearReview691)return yearReview691;
 // Coalesce automatic wakes while a picker batch is still writing. This is
 // a short scheduling delay, never a local write lock or a manual-sync gate.
 if(!force&&!running&&!activeRun&&!paused&&!localWriteHolds402.size&&window.SchoolStudentFiles?.attachmentBatchActive?.()){
  const now=Date.now();
  if(importDelayStarted===undefined||now<importDelayStarted)importDelayStarted=now;
  if(now-importDelayStarted<1500){schedule(250);return Promise.resolve(false);}
 }
 importDelayStarted=undefined;
 const db=window.db,ack=window.SchoolSyncAck317,user=account();
 if(!activeRun&&!running&&!paused&&!repairFlight461&&!approvedDownload489&&!localWriteHolds402.size&&ready()&&db?.settings?.syncEnabled!==false&&
    (!db.settings?.syncPolicyConfigured||db.settings.autoSync!==false||force)&&window.navigator?.onLine!==false&&!window.__schoolNativeSavePending&&!window.__schoolNativeSaveFailed){
  const id=ack?.yearRepairId691?.(db),password=window.__v113SessionPassword||window.schoolV8SessionPassword||window.SchoolV12?.sessionPassword;
  if(id&&password&&(!lastYearReview691||lastYearReview691.db!==db||lastYearReview691.user!==user||lastYearReview691.id!==id||lastYearReview691.generation!==saveGeneration326||Date.now()-lastYearReview691.at>120000)){
   const k=key();lastYearReview691={db,user,id,generation:saveGeneration326,at:Date.now()};
   yearReview691=Promise.resolve().then(()=>ack.correctYear691(id,packet=>{
    if(!sameSession(user,db,k))throw Error('تغيرت جلسة مراجعة السنة.');
    return requestRemote430(packet.action,{username:user.username,password,adminUsername:user.username,adminPassword:password,...packet});
   })).catch(e=>{diagnosticYear691(e);}).finally(()=>{yearReview691=null;});
   return yearReview691.then(()=>runNormal691(force,pollOnly326));
  }
 }
 return runNormal691(force,pollOnly326);
}
function diagnosticYear691(e){status('بقيت عملية السنة للمراجعة. '+(e.message||'تعذر التحقق من التصحيح.'),true);}
function runNormal691(force=false,pollOnly326=false){if(approvedDownload489){lastError='توجد معاينة نسخة خادم مفتوحة؛ اعتمدها أو أغلقها قبل إرسال عمليات جديدة.';return Promise.resolve(false);}if(!force&&(window.db?.settings?.syncEnabled===false||window.db?.settings?.syncPolicyConfigured&&window.db.settings.autoSync===false))return Promise.resolve(false);if(activeRun)return activeRun;if(force){paused=false;authenticationPaused493=false;nextAttempt=0;}const generation=saveGeneration326;activeRun=runCore(pollOnly326&&!force,force).finally(function(){activeRun=null;if(saveGeneration326!==generation)schedule(100);});return activeRun;}
async function runCore(pollOnly326=false,userRequested354=false){
 // A wall-clock rollback cannot leave a live session waiting beyond our maximum backoff.
 const now326=Date.now();if(nextAttempt-now326>120000)nextAttempt=0;
 if(repairFlight461||running||paused||localWriteHolds402.size||now326<nextAttempt||visibilityBlocked465()||!ready())return false;
 // During input, prepare only with a current native receipt and sliced worker,
 // or resume already durable originals. Other snapshots retain the idle gate.
 if((window.SchoolInputActivity302?.typing()||!userRequested354&&window.SchoolInputActivity302?.busy?.())&&!inputPlanningReady446()&&!(ackPending317()&&inputWorkerReady445(window.db._localSyncAck317))){schedule(1200);return false;}
 if((window.navigator.onLine===false&&!window.SchoolHybrid435?.canUseLocal?.())){status('محفوظ محلياً · بانتظار الاتصال');return false;}
 var password=window.__v113SessionPassword||window.schoolV8SessionPassword||window.SchoolV12?.sessionPassword||'';
 if(!password){status('توقفت المزامنة حتى تسجيل الدخول؛ بيانات المدرسة محفوظة محلياً.',true);return false;}
 // This run owns its credential comparison in memory, never in a stored key.
 const authority467=()=>[String(window.__v113SessionPassword||window.schoolV8SessionPassword||window.SchoolV12?.sessionPassword||''),config().token,window.db?.settings?.managerCredential375?.credential,window.__workspaceEpoch,window.__schoolNativeInstallationId];
 running=true;
 const releaseWake611=window.SchoolSyncWake611?.begin?.()||(()=>{});
 var u=account(),db=window.db,k=key(),startedAuthority467=authority467(),startedGeneration326=saveGeneration326,finishApply430=null,activity730=null;
 const currentRun730=()=>sameSession(u,db,k)&&authority467().every((value,index)=>value===startedAuthority467[index]);
 try{
  // Respect any manual registration, upload or download already in progress.
  await tail.catch(function(){});
  if(!currentRun730())return false;
  const idle=idleCheckpoint326;
  const pollingIdle730=!!(pollOnly326&&idle&&idle.database===db&&idle.key===k&&idle.generation===saveGeneration326&&Date.now()-idle.checkedAt<60000
   &&!window.SchoolDeviceRevocations326?.pending?.()&&(idle.reviewOnly326?onlyReviewPending326():!ackPending317()&&!db._localSyncV2?.excludedChanges326?.length&&!db._localSyncV2?.conflictPaths326?.length));
  activity730=window.SchoolAutoSync?.beginActivity730?.(pollingIdle730?'checking':'preparing',{quiet:pollingIdle730});
  if(pollingIdle730){
   const head=await requestRemote430('ping',{username:u.username,password,adminUsername:u.username,adminPassword:password});
   if(!sameSession(u,db,k)||saveGeneration326!==idle.generation)return false;
   assertHead493(head,config());
   if(head.revision===idle.revision){
    idle.lastPollAt642=Date.now();
    failures=0;nextAttempt=0;
    if(idle.reviewOnly326){status(idle.message,true,idle.diagnostic);return false;}return await verifiedStatus493('المزامنة التلقائية نشطة · لا تغييرات أحدث على الخادم',head.revision);
   }
   idleCheckpoint326=null; // A changed or malformed head requires the complete path.
   window.SchoolAutoSync?.endActivity730?.(activity730);activity730=window.SchoolAutoSync?.beginActivity730?.('preparing');
  }
  await prepareBaseline730();if(!currentRun730())return false;
  await warmSignature367(db);if(!currentRun730())return false;await yieldUi400();if(!currentRun730())return false;
  const migration=db.settings?.syncRoutePending;
  if(migration){const c=config();const proof=await requestRemote430('ping',{username:u.username,password});if(!sameSession(u,db,k)||proof?.ok!==true||proof.schoolId!==c.schoolId)throw Error('لم يؤكد الرابط الجديد هوية المدرسة. لم تُرسل السجلات.');
   const priorKey='school.auto.synced.'+migration.previousEndpoint+'|'+migration.schoolId;const prior=baselineCache.get(priorKey+'.baseline');let stored=prior;try{stored=stored||JSON.parse(window.localStorage.getItem(priorKey+'.baseline')||'null');}catch{}
   if(stored?.database&&stored.signature===signature(stored.database)){remember(stored.database,stored.revision);acknowledge(stored.signature);}delete db.settings.syncRoutePending;await persist();}
  if(!baseline())await recoverMissingBaseline494({username:u.username,password,adminUsername:u.username,adminPassword:password});if(!sameSession(u,db,k))return false;
  const repairedYearLinks=repairYearLinks(db),repairedGuardianLinks=repairGuardianLinks(db,u),repairedInvoiceTransport=window.SchoolInvoiceSyncRepair303?.repair(db,u,baseline()?.database)||0;
  if(repairedYearLinks||repairedGuardianLinks||repairedInvoiceTransport){await persist();if(!currentRun730())return false;if(window.__schoolNativeHost){await confirmedLocal765();if(!currentRun730())return false;}}
  db.v12=db.v12||{};const acceptedBase=baseline();const meta=db.v12.tenant=db.v12.tenant||{};const serverMarker=db._sync;if(serverMarker&&serverMarker.schoolId===config().schoolId&&Number.isSafeInteger(serverMarker.revision)&&serverMarker.revision>Number(meta.revision||0))meta.revision=serverMarker.revision;if(acceptedBase&&Number.isSafeInteger(acceptedBase.revision)&&acceptedBase.revision>Number(meta.revision||0))meta.revision=acceptedBase.revision;
  if(!currentRun730())return false;
  var t=meta,before;
  const signatureWorker730=window.SchoolBackgroundSync349;
  if(signatureWorker730?.available?.()&&typeof signatureWorker730.signature367==='function'){
   // Repairs can add business defaults after the initial preparation, even
   // without requesting a save. Compare an exact current Worker candidate;
   // edits during preparation retry, and a Worker error keeps the UI unblocked.
   for(;;){
    const cached=signatureCore(db,true,true,true,false,true,false,true,true);
    if(cached!==null){before=cached;break;}
    const view={};for(const key of Object.keys(db))if(!['_localSync302','_localSyncAck317','_localSyncV2','_localDeviceCommands326'].includes(key))view[key]=db[key];
    const candidate=await signatureWorker730.signature367(view);if(!currentRun730())return false;
    if(adoptSignatureCandidate368(db,candidate)){before=candidate.hash;break;}
    await yieldUi400();if(!currentRun730())return false;
   }
  }else before=signature(db);
  var dirty=before!==synced(),auth={username:u.username,password:password,adminUsername:u.username,adminPassword:password},out;
  // Terminal operation rejections are isolated by the durable journal; they
  // do not stop independent sends or the receive cursor.
  if(window.SchoolDeviceRevocations326)await window.SchoolDeviceRevocations326.flush();
  if(t.conflict&&dirty&&!ackPending317()&&!db._localSyncV2?.conflictPaths326?.length){try{if(await recoverConflict(db,t,auth))return true;}catch(_){}status(t.requiresReview?'تعارض يحتاج مراجعة الإدارة؛ النسخة المحلية محفوظة ولم يُفرض اختيار آخر تعديل.':'لم يكتمل الدمج؛ البيانات محفوظة محلياً.',true);schedule(30000);return false;}
  status(dirty?'البيانات محفوظة محلياً · مزامنة التغييرات في الخلفية، يمكنك متابعة العمل':'المزامنة التلقائية نشطة',undefined,undefined,false,true);
  // Pull may already match the business values without being an operation ACK.
  // Resume an uncertain journal even when the ordinary database diff is empty.
  dirty=dirty||ackPending317();
  if(dirty){
   // Copy before the request so edits made during upload remain pending.
   var snapshot=await prepareUpload368(db);if(!sameSession(u,db,k))return false;
   out=await uploadOrRegister(snapshot,t,auth);
   await waitForLocalWrites430();if(!sameSession(u,db,k))return false;finishApply430=localApply730();
   if(out.partial===true){failures=0;nextAttempt=0;const message='اكتمل تنزيل التغييرات وحفظ المستقلة؛ بقيت '+out.pendingCount+' عملية للمراجعة أو الإرسال'+(out.skippedCount?'، و'+out.skippedCount+' مستثناة محلياً':'')+'. لا تعتبر بيانات الجهازين متطابقة حتى معالجة هذه البنود.',diagnostic={title:'مزامنة جزئية محفوظة',cause:message,solution:'افتح سجل الإقرارات لمراجعة المرفوض والمتعارض وتبعياته؛ العمليات السليمة تستمر تلقائياً.',route:'syncTenantV12',label:'فتح سجل العمليات',pendingOnly:true};if(saveGeneration326===startedGeneration326&&signature(db)===signature(snapshot)&&onlyReviewPending326())idleCheckpoint326={database:db,key:k,generation:saveGeneration326,revision:Number(out.revision),checkedAt:Date.now(),reviewOnly326:true,message,diagnostic};status(message,true,diagnostic);notifyAccepted();return false;}
   if(out.conflict){t.conflict=true;t.conflictRevision=Number(out.revision||0);status('وصل تنبيه بتغييرات أحدث؛ ستُراجع في المحاولة التالية.');await persist();if(window.__schoolNativeHost)await confirmedLocal765();schedule(120);return false;}
  }else{
   // The acknowledged base is already an owned immutable snapshot. Freeze a
   // missing base before the request so a later local edit cannot be lost.
   const receiveBase=acceptedBase?.database||await prepareUpload368(db);
   if(!sameSession(u,db,k))return false;
   var ping=await requestRemote430('ping',auth);
   if(!sameSession(u,db,k))return false;
   const receiveRevision=baseline()?.revision??Number(t.revision||0),head=assertHead493(ping,config());
   if(!Number.isSafeInteger(head)||head<receiveRevision)throw Object.assign(Error('نسخة الخادم أقدم من أساس هذا الجهاز أو غير صالحة. احتُفظ بالبيانات والمعلقات؛ تحقق من الخادم الصحيح قبل استعادة الأساس.'),{code:'SYNC_CURSOR_AHEAD'});
   if(head===receiveRevision){failures=0;nextAttempt=0;if(signature(db)!==synced()||ackPending317()||db._localSyncV2?.excludedChanges326?.length||db._localSyncV2?.conflictPaths326?.length){status('توجد تعديلات محلية أو تعارضات بانتظار المزامنة والمراجعة.');schedule(700);return false;}if(window.SchoolDeviceRevocations326?.pending()){status('بيانات المدرسة محدثة، لكن أمر فك الجهاز ما زال محفوظاً بانتظار إقرار الخادم.',true,diagnosticFrom('أمر الجهاز ينتظر إقرار الخادم.'));return false;}idleCheckpoint326={database:db,key:k,generation:saveGeneration326,revision:head,checkedAt:Date.now()};return await verifiedStatus493('المزامنة التلقائية نشطة · لا تغييرات أحدث على الخادم',head);}
   out=await requestRemote430('pull',auth);
   if(!currentRun730())return false;
   if(!out.database)throw Error('لم تصل نسخة الخادم.');
   var c=config(),incoming=out.database;
   var fresh=(incoming.users||[]).find(function(x){return String(x.id)===String(u.id)&&x.active!==false;});
   if(!fresh)throw Error('تغيرت صلاحية الحساب؛ أعد تسجيل الدخول.');
   let received,owned400;var incomingBaseline730=null;
   if(window.SchoolBackgroundSync349?.planningAvailable368?.()&&typeof window.SchoolBackgroundSync349.receive400==='function'){
    for(;;){
     const prepared=await window.SchoolBackgroundSync349.receive400(receiveBase,db,incoming,true);
     if(!currentRun730())return false;
     await waitForLocalWrites430();if(!currentRun730())return false;
     incomingBaseline730=await prepareServerBaseline730(incoming,incomingBaseline730);if(!currentRun730())return false;
     // Preparing a candidate does not own the live database. Let foreground
     // transactions finish before taking the short apply/commit lease, then
     // compare the candidate against the exact values they actually saved.
     await waitForLocalWrites430();if(!currentRun730())return false;
     // A worker result is only a candidate. Detect every business edit,
     // including edits that did not call saveDb, before replacing the view.
     if(serverBaselineCurrent730(incoming,incomingBaseline730)&&adoptSignatureCandidate368(db,prepared.proof)){finishApply430=localApply730();received=prepared.merged;owned400=prepared;break;}
     await new Promise(resolve=>setTimeout(resolve,100));
    }
   }else{
    await waitForLocalWrites430();if(!currentRun730())return false;finishApply430=localApply730();
    received=window.SchoolSyncMerge?.merge(receiveBase,db,incoming);
   }
   if(received&&!received.ok)throw Object.assign(Error('تعارض في الحقل نفسه؛ بقي التعديل المحلي محفوظاً.'),{code:'OPERATION_CONFLICT',details:{conflicts:received.conflicts}});
   if(!received&&signature(db)!==before)return false;
   t=replaceDatabase(db,received?received.database:incoming,c,owned400);Object.assign(u,fresh);
   await yieldUi400();if(!sameSession(u,db,k))return false;
   // Replacement invalidates the old canonical view. Prepare both hashes off
   // the UI thread before the cursor/dirty comparisons below.
   await warmSignature367(db);if(!sameSession(u,db,k))return false;
   await warmSignature367(incoming);if(!sameSession(u,db,k))return false;
  }
  var activeConfig=adoptConnection(db,config());
  t=db.v12.tenant=db.v12.tenant||{};Object.assign(t,activeConfig);
  t.revision=Number(out.revision||t.revision||0);t.registered=true;t.conflict=false;
  // Only the received SERVER values are acknowledged. A local edit made while
  // Pull was in flight must remain dirty and must not advance successful time.
  if(!dirty){
   // The response snapshot is owned by this receive. Yield between comparing
   // it and the live database, then read the live values last.
   const remoteSignature400=signature(out.database);await yieldUi400();if(!sameSession(u,db,k))return false;
   await persistBaseline326(out.database,t.revision,Number(out.serverRevision??t.revision),!ackPending317()&&signature(db)===remoteSignature400,incomingBaseline730);
  }
  else if(!(out.localCommitProof317?.successful&&validCommit327(out.localCommitProof317)))await commitCursor326(t.revision,Number(out.serverRevision??t.revision),!ackPending317()&&signature(db)===synced());
  await yieldUi400();
  if(!sameSession(u,db,k))return false;
  if(signature(db)!==synced()||ackPending317()||db._localSyncV2?.excludedChanges326?.length||db._localSyncV2?.conflictPaths326?.length){
   failures=0;nextAttempt=0;status('حُفظت التغييرات الواردة محلياً؛ بقيت تعديلات محلية أو عمليات تحتاج الإقرار أو المراجعة.');notifyAccepted();schedule(650);return false;
  }
  if(window.SchoolDeviceRevocations326?.pending()){status('حُفظت بيانات المدرسة المستلمة؛ أمر فك الجهاز ما زال ينتظر إقرار الخادم.',true,diagnosticFrom('أمر الجهاز ينتظر إقرار الخادم.'));notifyAccepted();return false;}
  t.lastSyncAt=new Date().toISOString();
  if(saveGeneration326===startedGeneration326)idleCheckpoint326={database:db,key:k,generation:saveGeneration326,revision:t.revision,checkedAt:Date.now()};
  failures=0;nextAttempt=0;const completed493=await verifiedStatus493('تمت المزامنة تلقائياً · '+new Date().toLocaleTimeString('ar',{hour:'2-digit',minute:'2-digit'}),t.revision);notifyAccepted();
  if(signature(db)!==synced())schedule(2000);
  return completed493;
 }catch(error){finishApply430?.();finishApply430=null;
 // A settled request belongs to its captured school/account, including failures.
 if(!sameSession(u,db,k)||!authority467().every((value,index)=>value===startedAuthority467[index]))return false;
 const code=String(error.code||error.details?.code||'');
 if(error.localSave327===true){nextAttempt=Date.now()+5000;status('لم يتأكد تثبيت آخر تعديل على الجهاز؛ أعد محاولة الحفظ المحلي قبل متابعة المزامنة.',true,{...diagnosticFrom(error),...(error.statusRecovery493==='partial-review'?{statusRecovery493:'partial-review'}:{})});schedule(5000);return false;}
 if(code==='SYNC_CURSOR_AHEAD'||code==='LICENSE_EPOCH_GUARD_REQUIRED'){
  paused=true;clearTimeout(timer);timer=0;timerAt326=0;
  status('بقيت بيانات المدرسة والعمليات محفوظة؛ يلزم مراجعة أساس الاستعادة أو الترخيص قبل الإرسال.',true,{...diagnosticFrom(error),code,route:'syncTenantV12',label:'فتح إصلاح النسخة المستعادة'});
  return false;
 }
 if(code==='OPERATION_CONFLICT'&&sameSession(u,db,k)){
  const t=db.v12.tenant;t.conflict=true;t.conflictFields=error.details?.conflictFields||error.details?.conflicts||(error.path?[error.path]:[]);
  const operationId=error.details?.operationId||ackBlocked317()?.operationId;
  if(!operationId&&!ackPending317())try{if(await recoverConflict(db,t,{username:u.username,password,adminUsername:u.username,adminPassword:password})){failures=0;nextAttempt=0;schedule(700);return true;}}catch(recoveryError){lastError=recoveryError.message;}
  t.requiresReview=true;await persist();status('تعارض في حقل محدد؛ التعديلات المحلية محفوظة وتحتاج مراجعة.',true,{title:'مراجعة الحقول المتعارضة',cause:error.message,solution:operationId?'افتح سجل العمليات لعرض المعرف والخطأ الحقيقي. بعد تصحيح سبب الرفض يمكنك طلب إعادة فحص المحتوى نفسه؛ لا يفرض هذا الطلب استبدالًا ولا يعتبر إقرارًا.':'افتح مراجعة التعارض. إعادة اختبار الاتصال لا تعالج تعارض الحقول.',route:'syncTenantV12',label:'فتح مراجعة المزامنة',operationId,conflictFields:t.conflictFields,records:t.conflictRecords||error.details?.records||[]});return false;
 }
 if(code==='SCHOOL_TOKEN_INVALID'||/^SCHOOL_ADMIN_KEY_|^ADMIN_KEY_/.test(code)){paused=true;authenticationPaused493=true;clearTimeout(timer);timer=0;timerAt326=0;if(sameSession(u,db,k))status(code==='SCHOOL_TOKEN_INVALID'?'توقف إرسال العمليات حتى تصحيح رمز اتصال هذا الجهاز. يمكنك متابعة العمل المحلي.':'توقف ربط جهاز الإدارة: أعد الدخول وأدخل رمز أمان المدرسة المعتمد. البيانات المحلية محفوظة.',true,diagnosticFrom(error));return false;}failures++;const diagnostic={...diagnosticFrom(error),...(error.statusRecovery493==='partial-review'?{statusRecovery493:'partial-review'}:{})},delayed=diagnostic.pendingOnly===true||/^(?:NETWORK_TIMEOUT|SYNC_ACK_TIMEOUT|HEALTH_TIMEOUT|SYNC_PENDING_RETRY)$/.test(code)||(!code&&/DNS|اتصال TCP|Failed to fetch|NetworkError/.test(String(error.message||''))),retryDelay445=Math.min(interruptedTransport602(error)?30000:120000,5000*Math.pow(2,Math.min(failures-1,5)));nextAttempt=Date.now()+retryDelay445;if(sameSession(u,db,k))status(delayed?'البيانات محفوظة محلياً، ويمكنك متابعة العمل والإقفال. ستعاد المحاولة بعد '+Math.ceil(retryDelay445/1000)+' ثانية أو عند عودة الاتصال.':'العمل محفوظ على الجهاز. تعذر اعتماد التغييرات: '+(error.message||''),true,diagnostic);schedule(retryDelay445);return false;}
 finally{releaseWake611();finishApply430?.();running=false;window.SchoolAutoSync?.endActivity730?.(activity730);renderSyncIndicator328();}
}
function pause(){const owner={},priorPaused=paused,d=window.db,u=account(),k=key(),epoch=window.__workspaceEpoch;pauseOwner495=owner;paused=true;authenticationPaused493=false;clearTimeout(timer);timer=0;timerAt326=0;renderSyncIndicator328();return()=>{if(pauseOwner495!==owner)return false;pauseOwner495=null;if(priorPaused||!paused||authenticationPaused493||window.__workspaceEpoch!==epoch||account()!==u||!sameSession(u,d,k))return false;resume();return true;};}
function resume(){paused=false;authenticationPaused493=false;nextAttempt=0;schedule(400);renderSyncIndicator328();}
async function resolveConflict(strategy){
 if(strategy!=='merge')throw Error('الاستبدال الشامل غير مسموح. افتح الحقول المتعارضة واختر حل كل حقل مع حفظ سجل المراجعة.');
 if(running||!ready())return false;var d=window.db,u=account(),password=window.__v113SessionPassword||window.schoolV8SessionPassword||window.SchoolV12?.sessionPassword||'',t=d&&d.v12&&d.v12.tenant||{};if(!d||!u||!password)throw Error('أعد الدخول بحساب مدير المدرسة لحل تعارض المزامنة.');running=true;
 try{var auth={username:u.username,password:password,adminUsername:u.username,adminPassword:password};if(strategy==='merge')return await recoverConflict(d,t,auth);var out=await requestRemote430('pull',auth);if(!out||!out.database)throw Error('لم تصل نسخة الخادم.');if(strategy==='server')return acceptRemote(d,out.database,config(),out.revision,'تم اعتماد نسخة الخادم وحل تعارض المزامنة.');if(strategy==='local'){t.revision=Number(out.revision||0);t.registered=true;t.conflict=false;t.conflictRevision=null;acknowledge(signature(out.database));remember(out.database,t.revision);var snapshot=copy(d),sent=await requestRemote430('sync',Object.assign({},auth,{database:snapshot,revision:t.revision}));if(!sent||sent.conflict)throw Error('تعذر اعتماد تعديلات هذا الجهاز لأن الخادم تغير مرة أخرى. أعد المحاولة.');t=d.v12&&d.v12.tenant||t;t.revision=Number(sent.revision||t.revision||0);t.conflict=false;t.lastSyncAt=new Date().toISOString();await persist();status('تم اعتماد تعديلات هذا الجهاز ومزامنتها مع الخادم.');return true;}throw Error('طريقة حل المزامنة غير معروفة.');}finally{running=false;renderSyncIndicator328();}
}
// A review holds only automatic network work. Editing remains available; any
// intervening edit invalidates the candidate instead of being overwritten.
const approvedSnapshotCommit489={},serverRestoreCommit512={},snapshotNativeRequests489=new Map();
let approvedDownload489=null;
function snapshotError489(code,message){return Object.assign(Error(message),{code});}
function snapshotStamp489(){const u=account(),c=config();return JSON.stringify([window.__workspaceEpoch,window.__schoolUiGeneration313,deviceId326(),u?.id,u?.username,u?.role,u?.active,u?.disabled,u?.deletedAt,u?.branchId,u?.isFullAdmin,c.endpoint,c.schoolId,c.token,sessionPassword325()]);}
function snapshotSession489(plan){return !!plan&&plan.database===window.db&&plan.user===account()&&plan.key===key()&&plan.stamp===snapshotStamp489()&&repairManager461(account())&&!window.SchoolEntryIsolation?.demo&&!window.__workspaceDemo;}
function snapshotLive489(plan,phase='before'){
 if(!snapshotSession489(plan)||saveGeneration326!==plan.generation||!plan.proof?.valid(phase))return false;
 const expected=phase==='after'?plan.candidate:plan.local;
 if(!window.SchoolDelta250.operationEqual(window.db,expected))return false;
 const base=baseline();return phase==='after'||base?.revision===plan.known?.revision&&base?.signature===plan.known?.signature;
}
function requireSnapshot489(plan,phase='before'){if(!snapshotLive489(plan,phase))throw snapshotError489('SNAPSHOT_REVIEW_CHANGED','تغيرت بيانات المدرسة أو المعلقات منذ المعاينة. بقي العمل الأحدث محفوظًا؛ افتح معاينة جديدة.');}
function finishSnapshotReview489(plan,resume=true){
 if(approvedDownload489!==plan)return;
 approvedDownload489=null;if(plan.timer)clearTimeout(plan.timer);
 if(resume&&plan.resume&&snapshotSession489(plan)){paused=false;nextAttempt=0;schedule(400);}
 renderSyncIndicator328();
}
function cancelApprovedDownload489(token){const plan=approvedDownload489;if(!plan)return true;if(plan.token!==token||plan.applying)return false;finishSnapshotReview489(plan);return true;}
const restoreProgressMessages730={flush:'جارٍ تأكيد حفظ التعديلات المحلية قبل النسخ…',outbox:'جارٍ حفظ أصول العمليات والطابور في نسخة الرجوع…',snapshot:'جارٍ قراءة بيانات المدرسة ومرفقاتها لنسخة الرجوع…',archive:'جارٍ تشفير نسخة الرجوع وحفظها على الجهاز…',verify:'جارٍ التحقق من سلامة نسخة الرجوع المحفوظة…',server:'حُفظت نسخة الرجوع؛ جارٍ تأكيد مراجعة الخادم…',install:'جارٍ تثبيت نسخة الخادم والطابور في قاعدة بيانات الجهاز…'};
function snapshotProgress730(plan,phase){
 const message=restoreProgressMessages730[phase];if(!message||!plan?.applying||!snapshotSession489(plan))return false;
 status(message,false,null,false,true);
 if(typeof window.CustomEvent==='function')document.dispatchEvent(new window.CustomEvent('school-restore-progress730',{detail:{token:plan.token,phase,message}}));
 return true;
}
function progressSnapshotNative730(id,phase){
 const entry=snapshotNativeRequests489.get(id);if(!entry||!['backup','backup-server512'].includes(entry.request.kind)||!entry.live())return false;
 return snapshotProgress730(entry.plan,phase);
}
function nativeSnapshot489(kind,plan,receipt){
 if(window.__schoolNativeHost!==true||window.__schoolNativeApprovedSnapshot489!==true)throw snapshotError489('SNAPSHOT_BACKUP_REQUIRED','تحتاج نسخة الرجوع إلى تحديث تطبيق Windows أو Android. لم تُستبدل البيانات.');
 if(snapshotNativeRequests489.size)throw snapshotError489('SNAPSHOT_BACKUP_BUSY','توجد نسخة رجوع قيد التجهيز؛ انتظر اكتمالها.');
 const id='SNAP489-'+[...window.crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
 const c=config(),request={id,kind,schoolId:c.schoolId,userId:String(account().id),endpoint:c.endpoint,revision:kind==='restore'?Number(receipt.reviewedRevision):plan.revision,...(kind==='restore'?{backupId:receipt.backupId}:{})};
 return new Promise((resolve,reject)=>{
  const live=kind==='restore'?()=>snapshotSession489(plan)&&saveGeneration326===plan.generation&&window.SchoolDelta250.operationEqual(window.db,plan.local)&&window.SchoolDelta250.equal(window.db._localSyncAck317||null,plan.journalSnapshot730):()=>snapshotLive489(plan);
  const entry={request,plan,live,resolve,reject,timer:setTimeout(()=>{snapshotNativeRequests489.delete(id);reject(snapshotError489('SNAPSHOT_BACKUP_TIMEOUT','لم يصل تأكيد نسخة الرجوع؛ لم يُعتمد تنزيل. النسخة الأصلية محفوظة.'));},300000)};
  snapshotNativeRequests489.set(id,entry);
  try{const command='schoolapp://approved-snapshot489?id='+encodeURIComponent(id);if(typeof window.schoolAppNavigate==='function'){if(window.schoolAppNavigate(command)!==true)throw snapshotError489('SNAPSHOT_BRIDGE_UNAVAILABLE','لم يبدأ اتصال نسخة الرجوع بخدمة الجهاز؛ أعد فتح التطبيق ثم أعد المعاينة. لم تُستبدل البيانات.');}else window.location.href=command;}catch(error){clearTimeout(entry.timer);snapshotNativeRequests489.delete(id);reject(error);}
 });
}
function snapshotNativeRequest489(id){const entry=snapshotNativeRequests489.get(id);return entry&&entry.live()?{...entry.request}:null;}
function completeSnapshotNative489(id,result){
 const entry=snapshotNativeRequests489.get(id);if(!entry)return false;snapshotNativeRequests489.delete(id);clearTimeout(entry.timer);
 if(!entry.live()){entry.reject(snapshotError489('SNAPSHOT_REVIEW_CHANGED','تغيرت المدرسة أو البيانات أثناء نسخها؛ لم يُعتمد تنزيل فوقها.'));return false;}
 if(result?.ok!==true){entry.reject(snapshotError489(result?.code||'SNAPSHOT_BACKUP_FAILED',result?.message||'لم تثبت سلامة نسخة الرجوع.'));return false;}
 if(['backup','backup-server512'].includes(entry.request.kind)&&(result.schoolId!==entry.request.schoolId||result.userId!==entry.request.userId||result.reviewedRevision!==entry.request.revision||!/^Approved489-[0-9]{8}-[0-9]{6}-[a-f0-9]{32}$/.test(result.backupId||'')||!/^[a-f0-9]{64}$/.test(result.sha256||'')||!Number.isSafeInteger(result.bytes)||result.bytes<1||!Number.isFinite(Date.parse(result.createdAt)))){
  entry.reject(snapshotError489('SNAPSHOT_BACKUP_UNVERIFIED','لم تطابق نسخة الرجوع المدرسة والمراجعة؛ لم تُستبدل البيانات.'));return false;
 }
 entry.resolve(result);return true;
}
async function previewApprovedDownload489(options={}){
 if(window.db?._localSyncV2?.quarantineReviewOnly512===true)throw snapshotError489('QUARANTINE_READ_ONLY512','هذه نسخة رجوع للمراجعة فقط؛ عد إلى مساحة المدرسة الحالية قبل تنزيل البيانات أو المزامنة.');
 const rebase570=options.mode==='rebase570',authoritative512=options.mode==='server512'||rebase570,R=window.SchoolServerRestore512;
 if(authoritative512&&(!R||window.__schoolNativeAuthoritativeRestore512!==true))throw snapshotError489('SERVER_RESTORE_UPDATE_REQUIRED','حدّث تطبيق الهاتف أو الكمبيوتر لتفعيل الاستعادة مع حجر الطابور المحفوظ.');
 const resumedReview489=approvedDownload489?.resume===true;
 if(approvedDownload489){if(approvedDownload489.applying)throw snapshotError489('SYNC_BUSY','يجري حفظ النسخة المعتمدة؛ انتظر اكتمالها.');finishSnapshotReview489(approvedDownload489,false);}
 if(!repairManager461(account())||!sessionPassword325())throw snapshotError489('ADMIN_SESSION_REQUIRED','تنزيل النسخة المعتمدة يحتاج حساب مدير النظام أو مدير المدرسة الكامل.');
 if(window.__schoolNativeHost!==true||window.__schoolNativeApprovedSnapshot489!==true)throw snapshotError489('SNAPSHOT_BACKUP_REQUIRED','حدّث تطبيق المدرسة لتفعيل نسخة الرجوع الآمنة قبل التنزيل.');
 const u=account(),d=window.db,k=key(),stamp=snapshotStamp489(),resume=!paused||resumedReview489;
 pause();
 let plan=null;
 try{
  await prepareBaseline730();
  if(u!==account()||d!==window.db||k!==key()||stamp!==snapshotStamp489())throw snapshotError489('SESSION_CHANGED','تغيرت جلسة المدرسة أثناء تجهيز أساس المزامنة.');
  if(running||activeRun)await waitForIdle465();
  if(u!==account()||d!==window.db||k!==key()||stamp!==snapshotStamp489())throw snapshotError489('SESSION_CHANGED','تغيرت جلسة المدرسة أثناء انتظار المزامنة.');
  await waitForLocalWrites430();
  if(!ready())throw snapshotError489('SYNC_PROFILE_INVALID','أكمل ربط المدرسة وتأكيد الحفظ المحلي قبل معاينة نسخة الخادم.');
  const known=baseline();if(!authoritative512&&(!known?.database||!Number.isSafeInteger(known.revision)))throw snapshotError489('SYNC_BASELINE_REQUIRED','لا توجد نسخة أساس موثقة للدمج؛ احتُفظ بالعمل المحلي والمعلقات دون استبدال. يمكنك مراجعة الاستعادة الصريحة لنسخة الخادم مع نسخة رجوع.');
  running=true;const generation=saveGeneration326,local=await prepareUpload368(d),journalSnapshot730=copy(d._localSyncAck317||null),auth={username:u.username,password:sessionPassword325()};
  const unchanged=()=>u===account()&&d===window.db&&k===key()&&stamp===snapshotStamp489()&&generation===saveGeneration326&&window.SchoolDelta250.operationEqual(d,local)&&window.SchoolDelta250.equal(d._localSyncAck317||null,journalSnapshot730);
  if(!unchanged())throw snapshotError489('SNAPSHOT_REVIEW_CHANGED','تغيرت البيانات أثناء تجهيز المعاينة؛ أعدها.');
  const out=await requestRemote430('pull',{...auth,...(authoritative512?{fullSnapshot526:true}:{})});
  if(!unchanged())throw snapshotError489('SNAPSHOT_REVIEW_CHANGED','تغيرت البيانات أثناء تنزيل المعاينة؛ بقيت التعديلات الأحدث محفوظة.');
  const c=config(),remote=out?.database,revision=out?.revision;
  if(out?.ok!==true||!remote||!Number.isSafeInteger(revision)||revision<0||!authoritative512&&revision<(known?.revision??0)||out.hasMore===true||out.partial===true||out.serverRevision!=null&&out.serverRevision!==revision)throw snapshotError489('SNAPSHOT_NOT_COMPLETE','لم تصل نسخة مكتملة عند مراجعة الخادم؛ لم يتغير أساس الجهاز.');
  window.SchoolSyncProfileCore?.assertResponse(out,c);
  if(String(out.schoolId||c.schoolId)!==c.schoolId)throw snapshotError489('SCHOOL_ID_MISMATCH','نسخة المعاينة تخص مدرسة أخرى.');
  const fresh=(remote.users||[]).find(x=>String(x.id)===String(u.id)&&x.active!==false&&!x.deletedAt);
  if(!fresh||!repairManager461(fresh))throw snapshotError489('ADMIN_SCOPE_REQUIRED','لم يؤكد الخادم صلاحية مدير كامل لتنزيل هذه النسخة.');
  if(authoritative512)fullBootstrap494(out,c,u);
  const proof=authoritative512?R.lease(d,{schoolId:c.schoolId,endpoint:c.endpoint,userId:String(u.id),deviceId:deviceId326(),revision,beforeRevision:known?.revision,preserveLocal570:rebase570}):await window.SchoolSyncAck317.reviewApprovedSnapshot489(known,remote,revision,packet=>requestRemote430(packet.action,{...auth,...packet}));
  if(!unchanged())throw snapshotError489('SNAPSHOT_REVIEW_CHANGED','تغيرت البيانات أو أصول المزامنة أثناء التحقق.');
  const rebaseProof570=rebase570?R.rebase570(d,remote,known,revision,{schoolId:c.schoolId,endpoint:c.endpoint,userId:String(u.id)},window.SchoolDelta250):null;
  const merged=rebase570?{ok:true,database:rebaseProof570.database}:authoritative512?{ok:true,database:copy(remote)}:window.SchoolBackgroundSync349?.planningAvailable368?.()? (await window.SchoolBackgroundSync349.merge368(proof.predicted,local,remote)).merged : window.SchoolSyncMerge.merge(proof.predicted,local,remote);
  if(!unchanged())throw snapshotError489('SNAPSHOT_REVIEW_CHANGED','تغيرت البيانات أثناء تجهيز الدمج؛ أعد المعاينة.');
  const token='REVIEW489-'+[...window.crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const updated=out.snapshotUpdatedAt489||out.snapshotUpdatedAt||null,verifiedAt=new Date().toISOString();
  plan={token,database:d,user:u,key:k,stamp,resume,generation,known,local,remote,candidate:merged.database,revision,proof,fresh,mode:authoritative512?'server512':'merge489',rebase570:!!rebaseProof570,
   snapshotAt:updated&&Number.isFinite(Date.parse(updated))?updated:null,verifiedAt,conflicts:merged.ok?[]:merged.conflicts||['تعارض يحتاج المراجعة'],applying:false};
  approvedDownload489=plan;plan.timer=setTimeout(()=>finishSnapshotReview489(plan),600000);
  return {ok:true,reviewRequired489:true,token,schoolId:c.schoolId,revision,snapshotAt:plan.snapshotAt,verifiedAt,
   mode:plan.mode,rebase570:plan.rebase570,previousRevision:known?.revision??null,olderServerRestore568:authoritative512&&Number.isSafeInteger(known?.revision)&&revision<known.revision,counts:authoritative512?R.counts(d):null,rows:proof.rows.map(r=>({...r})),confirmedCount:proof.confirmedCount,pendingCount:proof.pendingCount,
   localChangeCount:window.SchoolDelta250.diff(remote,merged.database).length,conflicts:[...plan.conflicts],canApply:merged.ok===true};
 }catch(error){if(plan)finishSnapshotReview489(plan);else if(resume&&u===account()&&d===window.db&&k===key()){paused=false;schedule(400);}throw error;}
 finally{running=false;renderSyncIndicator328();}
}
async function applyApprovedDownload489(token){
 const plan=approvedDownload489;if(!plan||plan.token!==token)throw snapshotError489('SNAPSHOT_REVIEW_EXPIRED','انتهت المعاينة؛ اطلب نسخة حديثة من الخادم.');
 if(plan.mode==='server512')throw snapshotError489('SERVER_RESTORE_CONFIRMATION_REQUIRED','هذه مراجعة استعادة صريحة؛ أكمل تأكيد حفظ التعديلات المحلية أولًا.');
 if(plan.applying||running||activeRun)throw snapshotError489('SYNC_BUSY','توجد عملية حفظ أو مزامنة جارية.');
 if(plan.conflicts.length)throw snapshotError489('SNAPSHOT_CONFLICT','توجد حقول متعارضة؛ راجعها قبل اعتماد التنزيل. لم تُحذف المعلقات.');
 requireSnapshot489(plan);plan.applying=true;running=true;
 let backup=null,audit=null;
 const auth={username:plan.user.username,password:sessionPassword325()};
 const head=async()=>{const out=await requestRemote430('ping',auth);requireSnapshot489(plan);window.SchoolSyncProfileCore?.assertResponse(out,config());if(out?.ok!==true||out.revision!==plan.revision)throw snapshotError489('SNAPSHOT_SERVER_CHANGED','وصلت نسخة أحدث على الخادم؛ أعد المعاينة قبل اعتمادها.');};
 try{
  await head();
  status('جارٍ حفظ نسخة رجوع محلية مشفرة قبل اعتماد التنزيل…',undefined,undefined,false,true);
  backup=await nativeSnapshot489('backup',plan);requireSnapshot489(plan);
  const state=plan.database._localSyncV2=plan.database._localSyncV2||{},list=state.approvedSnapshots489=state.approvedSnapshots489||[];
  audit={...backup,beforeRevision:plan.known.revision,reviewedRevision:plan.revision,applied:false,preservedOperations:plan.proof.pendingCount};list.push(audit);
  const retained=await commitLocal327(()=>persist());requireSnapshot489(plan);
  if(!retained||!validCommit327(retained))throw snapshotError489('SNAPSHOT_BACKUP_INDEX_UNSAVED','نسخة الرجوع مكتملة لكن فهرسها لم يُحفظ؛ لم تُستبدل البيانات.');
  await head();
  const c=config();
  const result=await commitRepair461({snapshot489:approvedSnapshotCommit489,database:plan.database,user:plan.user,journal:plan.proof.journal,
   schoolId:c.schoolId,endpoint:c.endpoint,revision:plan.revision,serverRevision:plan.revision,remote:plan.remote,candidate:plan.candidate,
   validate:phase=>snapshotLive489(plan,phase),
   stage:()=>{plan.proof.stage();audit.applied=true;audit.appliedAt=new Date().toISOString();return audit;},
   rollback:()=>{if(audit)audit.applied=false;return plan.proof.rollback();}});
  if(result.repairCommitted461!==true)throw snapshotError489('SNAPSHOT_COMMIT_UNVERIFIED','لم يثبت حفظ النسخة المعتمدة؛ بقيت نسخة الرجوع محفوظة.');
  const outcome={ok:true,revision:plan.revision,snapshotAt:plan.snapshotAt,backupId:backup.backupId,backupAt:backup.createdAt,
   confirmedCount:plan.proof.confirmedCount,pendingCount:plan.proof.pendingCount,preservedLocalChanges:!window.SchoolDelta250.operationEqual(plan.candidate,plan.remote)};
  finishSnapshotReview489(plan);Object.assign(plan.user,plan.fresh);notifyAccepted();window.SchoolWorkflow?.refresh?.();
  status('حُفظت نسخة الخادم رقم '+plan.revision+' مع نسخة رجوع'+(outcome.pendingCount?'؛ بقيت '+outcome.pendingCount+' عملية محفوظة للمراجعة والإقرار.':'.'));
  return outcome;
 }catch(error){if(backup)error.snapshotBackup489={backupId:backup.backupId,createdAt:backup.createdAt,schoolId:backup.schoolId};finishSnapshotReview489(plan);throw error;}
 finally{plan.applying=false;running=false;renderSyncIndicator328();}
}
function previewServerRestore512(){return previewApprovedDownload489({mode:'server512'});}
function previewRestoreRebase570(){return previewApprovedDownload489({mode:'rebase570'});}
async function applyServerRestore512(token,confirmation){
 const plan=approvedDownload489,R=window.SchoolServerRestore512;
 if(!R||!plan||plan.token!==token||plan.mode!=='server512')throw snapshotError489('SNAPSHOT_REVIEW_EXPIRED','افتح معاينة استعادة نسخة الخادم أولًا.');
 R.confirm(confirmation,config().schoolId);
 if(plan.rebase570&&confirmation?.preserveLocal570!==true)throw snapshotError489('RESTORE_REBASE_CONFIRMATION_REQUIRED570','أكد حفظ أصل الطابور وإعادة إنشاء العمليات اللازمة على أساس الخادم دون حذف البيانات.');
 if(Number.isSafeInteger(plan.known?.revision)&&plan.revision<plan.known.revision&&confirmation?.olderRevisionConfirmed568!==true)throw snapshotError489('OLDER_SERVER_RESTORE_CONFIRMATION_REQUIRED568','مراجعة الخادم أقدم من الجهاز. تحقق من الاستضافة وأكد صراحة الرجوع إلى المراجعة الأقدم بعد حفظ النسخة الكاملة.');
 if(plan.applying||running||activeRun)throw snapshotError489('SYNC_BUSY','توجد عملية حفظ أو مزامنة جارية.');
 requireSnapshot489(plan);plan.applying=true;running=true;
 let backup=null,committed=false,backupVerified512=false;
 const auth={username:plan.user.username,password:sessionPassword325()},counts=R.counts(plan.database),localConnection512={settings:copy(plan.database.settings||{})};
 const head=async()=>{const out=await requestRemote430('ping',auth);requireSnapshot489(plan);window.SchoolSyncProfileCore?.assertResponse(out,config());if(out?.ok!==true||out.schoolId!==config().schoolId||out.revision!==plan.revision||out.serverRevision!=null&&out.serverRevision!==plan.revision)throw snapshotError489('SNAPSHOT_SERVER_CHANGED','تغيرت مراجعة الخادم؛ أعد المعاينة. لم تُستبدل بيانات الجهاز.');};
 try{
  await head();
  status('جارٍ حفظ البيانات المحلية والطابور كاملًا في نسخة رجوع مشفرة قبل الاستعادة…',undefined,undefined,false,true);
  backup=await nativeSnapshot489('backup-server512',plan);requireSnapshot489(plan);R.validateBackup(backup,config().schoolId,plan.revision);backupVerified512=true;
  snapshotProgress730(plan,'server');await head();
  snapshotProgress730(plan,'install');await yieldUi400();requireSnapshot489(plan);
  const c=config();
  const result=await commitRepair461({serverRestore512:serverRestoreCommit512,database:plan.database,user:plan.user,journal:plan.proof.journal,
   currentJournal:plan.proof.currentJournal,preserveLocal570:plan.rebase570===true,schoolId:c.schoolId,endpoint:c.endpoint,revision:plan.revision,serverRevision:plan.revision,
   remote:plan.remote,candidate:plan.candidate,localConnection512,validate:phase=>snapshotLive489(plan,phase),
   stage:()=>plan.proof.stage(backup),rollback:()=>plan.proof.rollback(),
   recordRollback512:()=>R.recordRollback(plan.database,backup,{schoolId:c.schoolId,endpoint:c.endpoint,userId:String(plan.user.id),revision:plan.revision})});
  if(result.repairCommitted461!==true)throw snapshotError489('SERVER_RESTORE_COMMIT_UNVERIFIED','لم يثبت الحفظ النهائي للاستعادة؛ بقيت نسخة الرجوع محفوظة.');
  committed=true;finishSnapshotReview489(plan);if(!plan.rebase570)Object.assign(plan.user,plan.fresh);failures=0;nextAttempt=0;lastError='';idleCheckpoint326=null;
  notifyAccepted();window.SchoolWorkflow?.refresh?.();
  status(plan.rebase570?'تأكد أساس النسخة المستعادة '+plan.revision+'؛ بقيت البيانات المحلية وحُفظ الطابور الأصلي في نسخة الرجوع. تُنشأ الفروق الباقية بمعرفات جديدة وتخضع للتحقق المعتاد.':'استُعيدت مراجعة الخادم '+plan.revision+'. حُفظت '+counts.operations+' عملية محلية في نسخة الرجوع خارج طابور الإرسال؛ لم تُعتبر إقرارات ولم تُرسل مجددًا.');
  if(plan.rebase570){paused=false;nextAttempt=0;schedule(400);}
  return {ok:true,authoritativeRestore512:true,preservedLocal570:plan.rebase570===true,revision:plan.revision,backupId:backup.backupId,backupAt:backup.createdAt,quarantined:counts,
   pendingCount:0,originalOperationsAcknowledged:0,localCommitVerified:true};
 }catch(error){
  if(backup){
   error.snapshotBackup489={backupId:backup.backupId,createdAt:backup.createdAt,schoolId:backup.schoolId};
   // The native archive/index is already durable. Retain a selectable entry
   // after a refused replacement when the original workspace is still active.
   if(backupVerified512&&!committed&&!error.serverRestoreRollbackAttempted512&&snapshotSession489(plan)&&plan.database._localSyncAck317===plan.proof.journal){
    const c=config();R.recordRollback(plan.database,backup,{schoolId:c.schoolId,endpoint:c.endpoint,userId:String(plan.user.id),revision:plan.revision});
    try{await commitLocal327(persist);}catch(indexError){error.snapshotIndexSaveFailed512=true;error.snapshotIndexSaveCode512=indexError?.code||'LOCAL_SAVE_FAILED';}
   }
  }
  finishSnapshotReview489(plan);throw error;
 }finally{plan.applying=false;running=false;renderSyncIndicator328();}
}
async function restoreApprovedDownload489(backupId){
 if(approvedDownload489?.applying||running||activeRun)throw snapshotError489('SYNC_BUSY','انتظر انتهاء الحفظ أو المزامنة قبل فتح نسخة الرجوع.');
 if(!repairManager461(account()))throw snapshotError489('ADMIN_SESSION_REQUIRED','فتح نسخة الرجوع متاح لمدير المدرسة الكامل فقط.');
 const receipt=(window.db?._localSyncV2?.approvedSnapshots489||[]).find(x=>x.backupId===backupId&&x.schoolId===config().schoolId);
 if(!receipt)throw snapshotError489('SNAPSHOT_BACKUP_UNKNOWN','نسخة الرجوع المحددة غير مسجلة لهذه المدرسة.');
 if(approvedDownload489)finishSnapshotReview489(approvedDownload489,false);
 const plan={database:window.db,user:account(),key:key(),stamp:snapshotStamp489(),resume:!paused,generation:saveGeneration326,
  local:await prepareUpload368(window.db),journalSnapshot730:copy(window.db._localSyncAck317||null)};
 pause();running=true;
 try{return await nativeSnapshot489('restore',plan,receipt);}
 catch(error){if(plan.resume&&snapshotSession489(plan)){paused=false;schedule(400);}throw error;}
 finally{running=false;renderSyncIndicator328();}
}

async function downloadLatest(){
 const fail=(code,message,retryable=false)=>{throw Object.assign(Error(message),{code,details:{retryable,...(retryable?{retryAfterSeconds:2}:{})}});};
 if(running||activeRun)fail('SYNC_BUSY','المزامنة تعمل في الخلفية الآن. يمكنك متابعة العمل ثم إعادة التنزيل بعد انتهائها؛ لم تتغير بيانات الجهاز.',true);
 if(window.__schoolNativeHost===true&&window.__schoolNativeSaveFailed===true)fail('LOCAL_SAVE_FAILED','تعذر تأكيد الحفظ المحلي. لم ننزل نسخة فوق العمل غير المحفوظ؛ افتح تشخيص التخزين المحلي وأعد محاولة الحفظ دون مسح بيانات التطبيق.');
 if(window.__schoolNativeHost===true&&window.__schoolNativeSavePending===true)fail('LOCAL_SAVE_PENDING','الحفظ المحلي جارٍ؛ انتظر تأكيده ثم أعد التنزيل. هذا ليس خطأ حساب المدرسة.',true);
 if(window.SchoolEntryIsolation?.demo||window.__workspaceDemo===true)fail('DEMO_WORKSPACE','المساحة التجريبية لا تتصل ببيانات مدرسة حقيقية. ادخل مساحة المدرسة المرتبطة.');
 if(window.db?.settings?.localRestoreAwaitingSyncSetup||window.db?.settings?.localSetupPending&&!window.db?.v12?.tenant?.registered)fail('SYNC_SETUP_REQUIRED','استكمل تأكيد ربط مساحة المدرسة من مركز المزامنة؛ النسخة المحلية محفوظة.');
 if(!admin()||!sessionPassword325())fail('ADMIN_SESSION_REQUIRED','أعد تسجيل الدخول بحساب إدارة فعال وكلمة مروره الحالية لتنزيل بيانات المدرسة؛ لم ترسل أي بيانات.');
 if(window.db?.v12?.scopedBootstrap)fail('ADMIN_SCOPE_REQUIRED','الجلسة الحالية تحمل بيانات مستخدم محدودة وليست مساحة إدارة كاملة؛ أعد الدخول بحساب الإدارة.');
 if(!ready())fail('SYNC_PROFILE_INVALID','رابط HTTPS أو رمز المدرسة غير صالح. راجع إعداد الاتصال في مركز المزامنة، دون إعادة إنشاء المدرسة.');
 running=true;const u=account(),d=window.db,k=key(),c=config(),password=sessionPassword325(),epoch730=window.__workspaceEpoch;
 try{
  await prepareBaseline730();
  if(!sameSession(u,d,k)||window.__workspaceEpoch!==epoch730||password!==sessionPassword325())throw Object.assign(Error('تغيرت جلسة المدرسة أثناء تجهيز أساس التنزيل.'),{code:'SESSION_CHANGED'});
  const known=baseline();
  await tail.catch(function(){});
  const out=await requestRemote430('pull',{username:u.username,password});
  if(!sameSession(u,d,k))throw Error('تغيرت جلسة الحساب قبل اعتماد التنزيل.');
  if(!out?.database)throw Error('لم تصل نسخة الخادم.');
  const remote=out.database,fresh=(remote.users||[]).find(x=>String(x.id)===String(u.id)&&x.active!==false);
  if(!fresh)throw Error('تغيرت صلاحية الحساب؛ أعد تسجيل الدخول.');
  const dirty=signature(d)!==synced();
  if(dirty){
   if(!known?.database)throw Error('يوجد عمل محلي غير مؤكد ولا توجد نسخة أساس للدمج. زامن التعديلات أولاً؛ لم تُستبدل بيانات الجهاز.');
   const merged=window.SchoolSyncMerge?.merge(known.database,d,remote);
   if(!merged?.ok){d.v12.tenant.requiresReview=true;d.v12.tenant.conflict=true;await persist();throw Error('تعارض بين العمل المحلي والخادم؛ احتُفظ بالبيانات. راجع التعارض قبل اعتماد نسخة بديلة.');}
   const t=replaceDatabase(d,merged.database,c);t.revision=Number(out.revision||0);t.registered=true;
   await persistBaseline326(remote,t.revision,Number(out.serverRevision??t.revision));if(signature(d)!==synced())schedule(700);notifyAccepted();
  }else await acceptRemote(d,remote,c,out.revision,'تم تنزيل آخر نسخة متاحة من الخادم.');
  Object.assign(u,fresh);window.SchoolWorkflow?.refresh();
  return {ok:true,revision:Number(out.revision||0),preservedLocalChanges:dirty};
 }finally{running=false;renderSyncIndicator328();}
}

async function reviewConflict(){
 const d=window.db,u=account(),k=key(),epoch=window.__workspaceEpoch,password=sessionPassword325();await prepareBaseline730();
 if(activeRun)await activeRun;
 if(!sameSession(u,d,k)||epoch!==window.__workspaceEpoch||password!==sessionPassword325())throw Object.assign(Error('تغيرت الجلسة قبل مراجعة التعارض.'),{code:'SESSION_CHANGED'});
 if(running||!ready())throw Error('انتظر انتهاء المزامنة وادخل بحساب الإدارة.');
 running=true;try{
 const known=baseline(),before=signature(d);
 if(!known?.database)throw Error('نسخة الأساس غير متاحة. احتفظ بنسخة احتياطية؛ لا يمكن اختيار قيم آمنًا دون نسخة الأساس.');if(!password)throw Error('أعد الدخول بحساب الإدارة.');
 const out=await requestRemote430('pull',{username:u.username,password});if(!sameSession(u,d,k)||signature(d)!==before)throw Error('تغيرت البيانات أثناء المراجعة؛ اعرض التعارضات من جديد.');
 window.SchoolSyncProfileCore?.assertResponse(out,config());if(!out.database)throw Error('لم تصل نسخة المدرسة.');
 const reviewBase=d._localSyncV2?.conflictBase326||known.database,plan=window.SchoolSyncConflict305.review(reviewBase,d,out.database),fingerprint=signatureHash(JSON.stringify([out.revision,before,plan.conflicts]));
 d.v12.tenant.conflictRecords=plan.conflicts;return {...plan,revision:Number(out.revision),fingerprint,base:reviewBase,remote:out.database,localSignature:before};
 }finally{running=false;renderSyncIndicator328();}
}
async function resolveFields(choices,fingerprint){
 const plan=await reviewConflict();if(plan.fingerprint!==fingerprint)throw Error('وصل تعديل جديد أو تغيرت البيانات. اعرض الحقول مجددًا قبل اعتماد اختيارك.');
 const d=window.db,c=config(),resolved=window.SchoolSyncConflict305.resolve(plan.base,d,plan.remote,choices);
 d._localSyncV2=d._localSyncV2||{};delete d._localSyncV2.conflictBase326;delete d._localSyncV2.conflictPaths326;const archive=d._localSyncV2.conflictArchive=d._localSyncV2.conflictArchive||[];archive.push({at:new Date().toISOString(),actorId:account().id,revision:plan.revision,fields:resolved.archive});
 const t=replaceDatabase(d,resolved.database,c);Object.assign(t,{revision:plan.revision,registered:true,conflict:false,requiresReview:false,conflictFields:[],conflictRecords:[]});remember(plan.remote,plan.revision);acknowledge(signature(plan.remote));await persist();
 if(window.__schoolNativeHost)await confirmedLocal765();status('حُفظ حل التعارض محليًا مع سجل القيم السابقة؛ تُفحص المزامنة التالية تلقائيًا.');schedule(100);return true;
}
// A safety gate can conservatively require sync when no exact cached view
// matches. Hashing/sorting the whole changed school here blocks navigation;
// the async sync path warms its view in the Worker. Never report clean from
// a generation/identity alone: cached values still require exact comparison.
function state354(){return{running,paused,nextAttempt,lastError,get pending(){if(!ready())return false;const candidate=signatureCore(window.db,true,true,true,false,true,false,true,true);return candidate===null||candidate!==synced()||ackPending317()||!!window.SchoolDeviceRevocations326?.pending?.();}};}
window.SchoolAutoSync={beginActivity730:beginSyncActivity730,endActivity730:endSyncActivity730,prepareBaseline730,baselinePreparation730,prepareIsolatedLogin494,previewRestoreRebase570,previewServerRestore512,applyServerRestore512,previewApprovedDownload489,applyApprovedDownload489,cancelApprovedDownload489,restoreApprovedDownload489,snapshotNativeRequest489,progressSnapshotNative730,completeSnapshotNative489,ownsBaseline431:value=>acknowledgedBases431.has(value),acknowledgedCheckpoint515,reviewedCommit513,checkpoint408:true,waitForIdle465,prepareLocalDatabase403,localWritesWaiting402,holdLocalWrites402,waitForLocalWrites430,flushLocal400,prepareUpload368,serializeLocal368,saveLocal370,adoptSignatureCandidate368,warmSignature367,refreshIndicator328:renderSyncIndicator328,diagnostics326,deviceId326,checkpoint316,commitLocal327,commitRepair461,reviewConflict,resolveFields,prepareLocalJson,prepareLocalPacket349,rememberLogin,prepareLogin, resumePolling:()=>{authenticationPaused493=false;paused=false;nextAttempt=0;schedule(1000);},downloadLatest:downloadLatest,state:state354,saved:saved,run:run,pause:pause,resume:resume,transport:transport,signature:signature,resolveConflict:resolveConflict,baseline:baseline};
const releaseSnapshotSession489=()=>{if(approvedDownload489&&!snapshotSession489(approvedDownload489))finishSnapshotReview489(approvedDownload489,false);};
const sessionChanged493=()=>{cancelProgressPaint674();progressPaintAt674=-Infinity;currentSyncActivity730();releaseSnapshotSession489();if(!paused){idleCheckpoint326=null;connectionAvailable465();}renderSyncIndicator328();};
window.addEventListener('school:session',sessionChanged493);document.addEventListener('school:session',sessionChanged493);
window.addEventListener('online',connectionAvailable465);
window.addEventListener('offline',function(){clearTimeout(timer);timer=0;timerAt326=0;renderSyncIndicator328();});
document.addEventListener('school-network-changed436',connectionAvailable465);
document.addEventListener('school-native-resumed603',connectionAvailable465);
 document.addEventListener('school-native-sync-pulse611',()=>{if(!running&&!activeRun&&!paused&&!visibilityBlocked465()&&admin())schedule(150);});
document.addEventListener('school-sync-transport-settled',function(event){
 const detail=event?.detail,c=config();
 if(paused||visibilityBlocked465()||!admin()||!detail||detail.endpoint!==c.endpoint||detail.schoolId!==c.schoolId||detail.installationId&&detail.installationId!==deviceId326())return;
 nextAttempt=0;schedule(100);
});
// Native chunk events may arrive dozens of times per save. Coalesce display
// work only; completion/failure and non-progress sync actions remain immediate.
let nativeProgressTimer620=null,nativeProgressAt620=-Infinity,nativeProgressLatest620=null;
function flushNativeProgress620(){
 if(nativeProgressTimer620!==null){clearTimeout(nativeProgressTimer620);nativeProgressTimer620=null;}
 nativeProgressAt620=Date.now();const latest=nativeProgressLatest620;nativeProgressLatest620=null;if(!latest||!currentPresentation730(latest.owner730))return;if(latest?.context&&localCommit327===latest.context)localProgress327(latest.context,latest.detail);else renderSyncIndicator328();
}
document.addEventListener('school-native-save-progress',function(e){
 nativeProgressLatest620={context:localCommit327,detail:e.detail,owner730:syncPresentationContext730()};
 const now=Date.now();if(window.__schoolNativeSavePending!==true||window.__schoolNativeSaveFailed===true||e.detail?.phase==='complete'||now<nativeProgressAt620||now-nativeProgressAt620>=120){flushNativeProgress620();return;}
 if(nativeProgressTimer620===null)nativeProgressTimer620=setTimeout(flushNativeProgress620,Math.max(0,120-(now-nativeProgressAt620)));
});
document.addEventListener('school-sync-progress',acceptProgress730);
document.addEventListener('click',function(event){var dismiss=event.target.closest('[data-sync-diagnostic-dismiss]');if(dismiss){event.preventDefault();var badge=document.getElementById('schoolAutoSyncStatus');if(badge)badge.hidden=true;syncPanelOpen328=false;renderSyncIndicator328();return;}var button=event.target.closest('[data-sync-diagnostic-route]');if(!button)return;event.preventDefault();window.closeDrawer?.();var route=button.dataset.syncDiagnosticRoute||'syncTenantV12';if(route==='guardianLinkResolver292'&&window.SchoolV1393Targeted?.showGuardianLinkResolver)return window.SchoolV1393Targeted.showGuardianLinkResolver();if(route==='transportHubV16'&&window.SchoolTransportManagement292?.openDiagnostic)return window.SchoolTransportManagement292.openDiagnostic(window.db?.v12?.tenant?.lastDiagnostic);if(window.SchoolNavigation?.openRoute)window.SchoolNavigation.openRoute(route);else window.go?.(route);});
document.addEventListener('click',function(event){
 var toggle=event.target.closest?.('#schoolSyncIndicator328'),action=event.target.closest?.('[data-sync-indicator-action328]');if(!toggle&&!action)return;event.preventDefault();
 if(toggle)syncPanelOpen328=!syncPanelOpen328;
 else{const name=action.getAttribute('data-sync-indicator-action328');if(name==='close')syncPanelOpen328=false;else if(name==='retry'){run(true);return;}else{syncPanelOpen328=false;window.SchoolNavigation?.openRoute?window.SchoolNavigation.openRoute('syncTenantV12'):window.go?.('syncTenantV12');}}
 const tenant=window.db?.v12?.tenant||{},diagnostic=tenant.lastDiagnostic||lastError&&diagnosticFrom(lastError);paintStatus674(window.db,diagnostic?.message||lastError||(currentProgress730(transientStatus730)?transientStatus730.text:paintIndicator715().label),!!diagnostic,diagnostic);
});
document.addEventListener('school-device-command326',()=>renderSyncIndicator328());
document.addEventListener('visibilitychange',function(){if(visibilityBlocked465()){clearTimeout(timer);timer=0;timerAt326=0;}else connectionAvailable465();});
// Keep the fast local-save and explicit reconnect schedules. Throttle only the
// periodic timer when an authenticated checkpoint for this exact generation exists.
function periodicPoll642(){
 if(paused||activeRun||running||visibilityBlocked465()||!account())return;
 if(!automaticLink768())return;
 const idle=idleCheckpoint326,d=window.db,now=Date.now();
 if(idle&&!idle.reviewOnly326&&idle.database===d&&idle.key===key()&&idle.generation===saveGeneration326&&!lastError&&!d.v12?.tenant?.lastDiagnostic&&!ackPending317()&&!d._localSyncV2?.excludedChanges326?.length&&!d._localSyncV2?.conflictPaths326?.length&&!window.SchoolDeviceRevocations326?.pending?.()){
  const since=now-(idle.lastPollAt642??idle.checkedAt);
  if(since>=0&&since<8000)return;
 }
 run(false,true);
}
function init(){
 renderSyncIndicator328();var top=document.querySelector?.('#shellView .topbar');if(top&&window.MutationObserver)new MutationObserver(function(records){if(records.some(r=>Array.from(r.addedNodes||[]).some(n=>n.id==='srTopQuickAdd')))renderSyncIndicator328();}).observe(top,{childList:true});
 var shell=document.getElementById('shellView');
 // Layout and drawer changes must not reset retry backoff or start a
 // network cycle. Authentication, resume and committed writes still wake it.
 if(shell&&window.MutationObserver){
  const actor=()=>{const u=account();return JSON.stringify([u?.id,u?.username,u?.role,!!admin(),window.__workspaceEpoch]);};
  const visible=()=>!shell.hidden&&!shell.classList?.contains('hidden');
  let lastActor=actor(),wasVisible=visible();
  new MutationObserver(function(){
   const badge=document.getElementById('schoolAutoSyncStatus');if(badge&&!admin())badge.hidden=true;
   const next=actor(),shown=visible(),wake=shown&&(!wasVisible||next!==lastActor);
   lastActor=next;wasVisible=shown;if(wake)connectionAvailable465();
  }).observe(shell,{attributes:true,attributeFilter:['class']});
 }
 setInterval(periodicPoll642,2000);
 // A signed-out document has no sync work. The existing shell observer,
 // resume and save hooks wake the same serialized queue on authentication.
 if(account()&&automaticLink768())schedule(1000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})(window,document);

