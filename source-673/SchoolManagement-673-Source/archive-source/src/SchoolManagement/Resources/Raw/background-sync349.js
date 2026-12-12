/* Local computation only. Native SQLite and its matching ACK remain authoritative. */
(function(root){'use strict';
let localConfirmed403=null,localPlanner403=null;
const localCandidates403=new Map();
// One immutable acknowledged base per Worker. This is only a local transfer
// cache; native receipts, live-value proofs and server originals stay unchanged.
const knownBases431=new Map();
function knownBase431(input){
 const known=input.known,id=known?.cacheId431;if(!id)return known;
 if(typeof id!=='string'||!/^BASE431-\d+$/.test(id))throw Object.assign(Error('Invalid local baseline reference.'),{code:'LOCAL_BASE_MISSING431'});
 const matches=entry=>entry&&entry.schoolId===input.schoolId&&entry.endpoint===input.endpoint&&entry.revision===known.revision&&entry.signature===known.signature;
 if(known.database){
  if(known.immutable431!==true||!root.SchoolLocalBaseline428?.sealBase431||String(known.database.settings?.schoolCode||known.database.v12?.tenant?.schoolId||'')!==input.schoolId)throw Object.assign(Error('The acknowledged local baseline changed.'),{code:'LOCAL_BASE_MISSING431'});
  root.SchoolLocalBaseline428.sealBase431(known.database);knownBases431.clear();knownBases431.set(id,{database:known.database,schoolId:input.schoolId,endpoint:input.endpoint,revision:known.revision,signature:known.signature});
 }
 const entry=knownBases431.get(id);if(!matches(entry))throw Object.assign(Error('The local baseline cache expired.'),{code:'LOCAL_BASE_MISSING431'});
 return {...known,database:entry.database};
}
function localRequestId752(){
 if(typeof root.crypto?.randomUUID==='function')return 'LOCAL403-'+root.crypto.randomUUID();
 if(typeof root.crypto?.getRandomValues!=='function')throw Object.assign(Error('Secure local request IDs unavailable.'),{code:'LOCAL_RANDOM_UNAVAILABLE752'});
 return 'LOCAL403-'+Array.from(root.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
}
async function localPlan403(value,control,onHashedPages725){
 if(control?.enabled!==true||!root.SchoolLocalSaveParts403||typeof root.crypto?.subtle?.digest!=='function')return null;
 planner403(control.streamJournal408===true,control.journalMedia648===true,control.journalPayload650===true,control.stagedSave751===true);
 const schoolId=String(value.settings?.schoolCode||value.v12?.tenant?.schoolId||'').toUpperCase(),isDemo=value.settings?.demoOffline===true,anchor=control.receipt;
 const confirmed=localConfirmed403&&anchor?.sha===localConfirmed403.receipt.sha&&String(anchor.sequence)===String(localConfirmed403.receipt.sequence)&&anchor.schoolId===schoolId&&anchor.isDemo===isDemo?localConfirmed403:null;
 if(confirmed){
  // Older native hosts expand the complete journal under a bounded budget.
  // The408 capability validates modern operations one stored page at a time.
  const legacy=value._localSync302,metadata=legacy&&typeof legacy==='object'?Object.fromEntries(Object.entries(legacy).filter(([key])=>key!=='baseDatabase')):legacy;
  const journal=value._localSyncAck317,streamed408=control.streamJournal408===true&&journal?.version===1&&journal.schoolId===schoolId&&typeof journal.endpoint==='string'&&journal.endpoint.length>0&&Array.isArray(journal.operations)&&(!legacy||legacy.schoolId===schoolId&&legacy.endpoint===journal.endpoint);
  if(!streamed408&&new TextEncoder().encode(JSON.stringify({_localSyncAck317:journal,_localSync302:metadata})).length>8*1024*1024)return null;
 }
 let plan,planBase408=confirmed;
 try{plan=await localPlanner403.prepare(value,confirmed?.manifest||null,{onHashedPages725});}
 catch(error){
  if(error.code!=='LOCAL_PARTS_LIMIT')throw error;
  if(!confirmed||control.streamJournal408!==true)return null;
  // A large import can exceed the partial request limit while every retained
  // page remains valid. The required full save must also establish its manifest,
  // so the next small save does not repeat the entire database a second time.
  planBase408=null;
  try{plan=await localPlanner403.prepare(value,null,{onHashedPages725});}catch(fullError){if(fullError.code==='LOCAL_PARTS_LIMIT')return null;throw fullError;}
 }
 const candidateId=localRequestId752(),baseSha=planBase408?.receipt.sha||'';
 while(localCandidates403.size>=4)localCandidates403.delete(localCandidates403.keys().next().value);
 localCandidates403.set(candidateId,{manifest:plan.manifest,schoolId,isDemo});
 return{candidateId,baseSha,kind:planBase408?'parts':'full',...(planBase408?{json:JSON.stringify({version:1,requestId:candidateId,baseSha,schoolId,isDemo,changes:plan.changes})}:{})};
}
function planner403(streamJournal408,journalMedia648=false,journalPayload650=false,stagedSave751=false){
 return localPlanner403??=root.SchoolLocalSaveParts403.create({maxChangedBytes:(stagedSave751?64:32)*1024*1024,hashConcurrency:8,streamJournal408,journalMedia648,journalPayload650,retainLargeParts409:streamJournal408,hash:async text=>{const native=root.SchoolLazyMedia723?.hashJson(text);if(native)return await native;const bytes=await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}});
}
const sameReceipt447=(a,b)=>!!a&&!!b&&a.sha===b.sha&&a.sequence===b.sequence&&a.schoolId===b.schoolId&&a.isDemo===b.isDemo;
function validStartup447(seed,guard){
 const r=seed?.receipt;
 return seed?.version===1&&seed.manifest?.version===1&&Array.isArray(seed.manifest.entries)&&seed.manifest.entries.length>0&&seed.manifest.entries.length<=65536&&typeof seed.documentGeneration447==='string'&&seed.documentGeneration447.length>0&&seed.documentGeneration447.length<=128&&seed.documentGeneration447===guard?.documentGeneration447&&guard.enabled===true&&guard.streamJournal408===true&&
  !!r&&typeof r.sha==='string'&&/^[a-f0-9]{64}$/.test(r.sha)&&typeof r.sequence==='string'&&r.sequence.length>0&&r.sequence.length<=256&&typeof r.schoolId==='string'&&r.schoolId.length>0&&r.schoolId.length<=256&&typeof r.isDemo==='boolean'&&r.schoolId===guard.schoolId&&r.isDemo===guard.isDemo&&sameReceipt447(r,guard.receipt);
}
async function seedStartupWorker447({seed,guard}){
 if(!validStartup447(seed,guard)||!root.SchoolLocalSaveParts403||typeof root.crypto?.subtle?.digest!=='function')throw Object.assign(Error('Invalid native startup save anchor.'),{code:'LOCAL_STARTUP_INVALID447'});
 // Reuse the existing planner's complete manifest validation without copying
 // the school. Its empty candidate is discarded; no new edit or ACK is claimed.
 await planner403(true,guard.journalMedia648===true,guard.journalPayload650===true,guard.stagedSave751===true).prepare({},seed.manifest);
 if(localConfirmed403)return sameReceipt447(localConfirmed403.receipt,seed.receipt);
 if(localCandidates403.size)return false;
 localConfirmed403={manifest:seed.manifest,receipt:{...seed.receipt}};return true;
}
function confirmLocal403(candidateId,receipt){
 const candidate=localCandidates403.get(candidateId);localCandidates403.delete(candidateId);
 if(!candidate||!receipt||!/^[a-f0-9]{64}$/.test(receipt.sha)||String(receipt.sequence||'')===''||receipt.schoolId!==candidate.schoolId||receipt.isDemo!==candidate.isDemo){localConfirmed403=null;return false;}
 localConfirmed403={manifest:candidate.manifest,receipt:{sha:receipt.sha,sequence:String(receipt.sequence),schoolId:receipt.schoolId,isDemo:receipt.isDemo}};return true;
}
// Bound the additional UTF-8, gzip and binary-string buffers. Keep the native
// packet identical, including UTF-16 pairs split at the input slice boundary.
async function encodeSavePacket757(json, report) {
 const encoder=new TextEncoder(), chunks=[];
 let at=0,carry=new Uint8Array(0),reported=0;
 function nextBytes(){
  let end=Math.min(at+65536,json.length);
  if(end<json.length&&json.charCodeAt(end-1)>=0xd800&&json.charCodeAt(end-1)<=0xdbff)end--;
  const bytes=encoder.encode(json.slice(at,end));at=end;
  if(at-reported>=4194304){reported=at;report?.(at);}
  return bytes;
 }
 function append(bytes){
  if(carry.length){
   const joined=new Uint8Array(carry.length+bytes.length);
   joined.set(carry);joined.set(bytes,carry.length);bytes=joined;
  }
  const whole=bytes.length-bytes.length%3;
  for(let start=0;start<whole;start+=24576){
   const part=bytes.subarray(start,Math.min(start+24576,whole));
   chunks.push(root.btoa(String.fromCharCode.apply(null,part)));
  }
  carry=bytes.slice(whole);
 }
 const gzip=typeof root.CompressionStream==='function'&&typeof root.ReadableStream==='function';
 if(gzip){
  const input=new root.ReadableStream({pull(controller){
   if(at<json.length)controller.enqueue(nextBytes());else controller.close();
  }});
  const reader=input.pipeThrough(new root.CompressionStream('gzip')).getReader();
  try{for(;;){const {done,value}=await reader.read();if(done)break;append(value);}}
  finally{reader.releaseLock();}
 }else while(at<json.length)append(nextBytes());
 if(carry.length)chunks.push(root.btoa(String.fromCharCode.apply(null,carry)));
 return (gzip?'GZ335:':'')+chunks.join('');
}
async function prepare349(input,onHashedPages725,onEncodedChars){
 const started=Date.now(),D=root.SchoolDelta250;let json=input.json,value=input.database;
 if((typeof json!=='string'&&!value)||!D)throw Error('Local background save input is unavailable.');
 input={...input,known:knownBase431(input)};
 const proof=value?root.SchoolSignatureWorker367(value):null;
 const serializedProjection=!value&&input.localSave403?.enabled&&root.SchoolLazyMedia723?.hasMarkers(json);
 if(serializedProjection)value=root.SchoolLazyMedia723.hydrate(JSON.parse(json));
 if(input.known?.database){
  value=value||JSON.parse(json);const school=String(value.settings?.schoolCode||value.v12?.tenant?.schoolId||'');
  if(school!==input.schoolId)throw Object.assign(Error('The local save school changed.'),{code:'SESSION_CHANGED'});
  const exact=input.localBaseline428===true&&root.SchoolLocalBaseline428?root.SchoolLocalBaseline428.view(input.known.database):D.copy(input.known.database);delete exact._localSync302;
  value._localSync302={endpoint:input.endpoint,schoolId:input.schoolId,revision:input.known.revision,signature:input.known.signature,baseDatabase:exact,changes:D.diff(input.known.database,value)};
  json=undefined;
 }
 // Only capable native hosts persist this reversible local representation.
 if(input.localBaseline428===true&&root.SchoolLocalBaseline428){value=root.SchoolLocalBaseline428.pack(value||JSON.parse(json),{officeBaseline447:input.officeBaseline447===true,nativeBaseline725:input.localSave403?.nativeBaseline725,receipt725:input.localSave403?.receipt});json=undefined;}
 let localParts403=value&&!serializedProjection?await localPlan403(value,input.localSave403,onHashedPages725):null;
 if(localParts403?.kind==='parts')json=localParts403.json;
 else if(typeof json!=='string')json=root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.stringify(value):JSON.stringify(value);
 let lazyFull723=false;
 if(localParts403?.kind!=='parts'&&root.SchoolLazyMedia723?.hasMarkers(json)){
  const receipt=input.localSave403?.receipt,schoolId=String(value?.settings?.schoolCode||value?.v12?.tenant?.schoolId||'').toUpperCase(),isDemo=value?.settings?.demoOffline===true;
  if(!input.localSave403?.enabled||!schoolId||!receipt||typeof receipt.sequence!=='string'||!receipt.sequence||!/^[a-f0-9]{64}$/.test(receipt.sha||'')||receipt.schoolId!==schoolId||receipt.isDemo!==isDemo)throw Object.assign(Error('Missing verified native media save anchor.'),{code:'LOCAL_STARTUP_INVALID447'});
  // A page-plan limit does not invalidate the independent native SQLite receipt.
  // This request earns no planner manifest. SQLite still checks the base and every referenced page.
  localParts403??={kind:'full'};
  const header=JSON.stringify({version:1,requestId:localParts403.candidateId||localRequestId752(),baseSha:receipt.sha,schoolId,isDemo});
  json=header.slice(0,-1)+',"database":'+json+'}';lazyFull723=true;
  localParts403.baseSha=receipt.sha;localParts403.lazyFull723=true;
 }
 const prepared=Date.now();let payload=await encodeSavePacket757(json,onEncodedChars);
 if(localParts403?.kind==='parts')payload='PARTS403:'+payload;
 else if(lazyFull723)payload='LAZY723:'+payload;
 return{payload,characters:json.length,prepareMs:prepared-started,compressionMs:Date.now()-prepared,...(input.known?.cacheId431?{knownCached431:input.known.cacheId431}:{}),...(proof?{proof}: {}),...(localParts403?{nativeBaseline725:root.SchoolLocalBaseline428?.nativeCandidate725(value)||null,localParts403:{candidateId:localParts403.candidateId,baseSha:localParts403.baseSha,kind:localParts403.kind,...(localParts403.lazyFull723?{lazyFull723:true}:{})}}:{})};
}
// Resolve one parent for adjacent fields of the same packet. Packets retain
// their existing limits; property definitions keep prototype-safe semantics.
function applyParts403(holder,rootKey,parts,message){
 let prior=null,parent;const descriptor={value:null,writable:true,enumerable:true,configurable:true};
 for(const part of parts){const path=part.path,last=path.length-1;let key=rootKey;
  if(last<0){parent=holder;prior=null;}
  else{let same=prior&&prior.length===path.length;if(same)for(let i=0;i<last;i++)if(prior[i]!==path[i]){same=false;break;}
   if(!same){parent=holder[rootKey];for(let i=0;i<last;i++){if(!Object.hasOwn(parent,path[i]))throw Error(message);parent=parent[path[i]];}}
   prior=path;key=path[last];
  }
  if(part.kind==='string-part')parent[key]+=part.value;
  else{descriptor.value=part.kind==='object'?{}:part.kind==='array'?new Array(part.length):part.value;Object.defineProperty(parent,key,descriptor);}
 }
}
if(!root.document&&typeof root.postMessage==='function'){
 const staged368=new Map(),returnCredits400=new Map();
 // The guarded apply path can retain exactly equal live collections. Detached
 // callers (including correction previews) continue to receive full snapshots.
 function compactMergeResult(data,result){
  if(data.retainCollections!==true||!result.merged?.ok)return;
  const retained=[];
  for(const key of Object.keys(result.merged.database)){
   if(key.startsWith('_')||!Array.isArray(data.local[key])||!Array.isArray(result.merged.database[key]))continue;
   if(root.SchoolDelta250.equal(data.local[key],result.merged.database[key])){
    retained.push(key);delete result.merged.database[key];
   }
  }
  result.retainedCollections=retained;
 }
 async function returnStaged400(id,result){
  // Worker results can be larger than their input (merged DB plus proof).
  // Bound structured-clone work in BOTH directions, including large strings.
  const stack=[{path:[],value:result}],parents=new WeakSet();let batches=0;
  while(stack.length){const parts=[];let bytes=0;
   while(stack.length&&parts.length<256&&bytes<65536){const item=stack.pop();let value=item.value;if(!item.keys&&item.arrayLength===undefined&&item.offset==null&&item.stringOffset==null&&!item.exit&&root.SchoolLazyRecords725?.isArray(value))value=root.SchoolLazyMedia723.project(value);
    if(item.keys){if(item.next<item.keys.length){const key=item.keys[item.next++];stack.push(item,{path:item.path.concat(key),value:root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.field(value,key):value[key]});}continue;}
    if(item.offset!=null){const chunk=value.slice(item.offset,item.offset+16384);parts.push({path:item.path,kind:'string-part',value:chunk});bytes+=chunk.length*2;if(item.offset+chunk.length<value.length)stack.push({...item,offset:item.offset+chunk.length});}
    else if(value&&typeof value==='object'&&!(value instanceof Date)){
     const small=smallInput368(value,parents);if(small){parts.push({path:item.path,kind:'value',value});bytes+=small.bytes;continue;}
     parts.push({path:item.path,kind:Array.isArray(value)?'array':'object',length:Array.isArray(value)?value.length:undefined});
     stack.push({path:item.path,value,keys:Object.keys(value),next:0});
    }else if(typeof value==='string'&&value.length>16384){parts.push({path:item.path,kind:'value',value:''});stack.push({...item,offset:0});}
    else {parts.push({path:item.path,kind:'value',value});bytes+=typeof value==='string'?value.length*2:32;}
   }
   // Do not flood the UI event queue. Eight bounded packets then wait until
   // the UI has yielded to input/paint before sending the next window.
   const credit400=++batches%8===0&&stack.length>0;
   const credit=credit400?new Promise(resolve=>returnCredits400.set(id,resolve)):null;
   root.postMessage({id,parts400:parts,credit400});
   if(credit)await credit;
  }
  root.postMessage({id,ok:true,complete400:true});
 }
 root.onmessage=async event=>{if(root.SchoolLazyMedia723?.acceptHash(event.data))return;const id=event.data?.id;let releaseProgress726;try{let result,data=event.data.input,kind=event.data?.task;const input=data,task=kind;
  if(task==='return-credit400'){const resume=returnCredits400.get(id);returnCredits400.delete(id);resume?.();return;}
  if(task==='stage-begin368'){if(event.data.lazy723)root.SchoolLazyMedia723.configure(event.data.lazy723);staged368.set(id,{value:null});if(event.data.credits757===true)root.postMessage({id,stageReady757:true});return;}
  if(task==='stage-cancel368'){staged368.delete(id);return;}
  if(task==='stage-parts368'){const stage=staged368.get(id);if(!stage)throw Error('Missing background input.');applyParts403(stage,'value',input,'Invalid background input path.');if(event.data.credit757)root.postMessage({id,stageCredit757:event.data.credit757});return;}
  if(task==='stage-compute368'){const stage=staged368.get(id);if(!stage)throw Error('Missing background input.');staged368.delete(id);data=stage.value;kind=event.data.computeTask;if(root.SchoolLazyMedia723?.enabled())root.SchoolLazyMedia723.hydrate(data);}
  if(task==='stage-compute368'){
   releaseProgress726=root.SchoolLazyRecords725?.observeCanonicalReads726?.(p=>root.postMessage({id,canonicalProgress726:p}));
  }
  if(root.SchoolLazyMedia723?.enabled()&&!['seed-startup447','local-confirm403','response434'].includes(kind))await root.SchoolLazyMedia723.preloadTextProofs724(progress=>root.postMessage({id,textProofProgress724:progress}));
  if(kind==='seed-startup447')result=await seedStartupWorker447(data);
  else if(kind==='local-confirm403')result=confirmLocal403(data.candidateId,data.receipt);
  else if(kind==='signature367'&&typeof root.SchoolSignatureWorker367==='function')result=root.SchoolSignatureWorker367(data.database);
  else if(kind==='verify-baseline730'&&typeof root.SchoolVerifyBaselineWorker730==='function')result=root.SchoolVerifyBaselineWorker730(data);
  else if(kind==='prepare-save349'){
   let onHashedPages725;
   if(task==='stage-compute368'&&root.SchoolLazyMedia723?.enabled()){
    const generation=root.SchoolLazyMedia723.config().generation;let completedPages=0;
    // One task may fall back from a partial plan to a full plan. Keep the
    // completed SHA count across both; never retain its callback in the planner.
    onHashedPages725=count=>{
     if(!Number.isSafeInteger(count)||count<1||count>8||completedPages+count>131072||typeof generation!=='string'||generation.length<1||generation.length>128||!root.SchoolLazyMedia723?.enabled()||root.SchoolLazyMedia723.config().generation!==generation)throw Object.assign(Error('Invalid local hash progress.'),{code:'BACKGROUND_RESULT_INVALID'});
     completedPages+=count;root.postMessage({id,localHashProgress725:{generation,completedPages}});
    };
   }
   result=await prepare349(data,onHashedPages725,task==='stage-compute368'?characters=>root.postMessage({id,encodedChars757:characters}):undefined);
  }
  else if(kind==='journal368')result=await root.SchoolSyncAck317.createJournal(data.endpoint,data.auth,data.known,data.target);
  else if(kind==='independent768')result=await root.SchoolSyncAck317.planIndependent768(data);
  else if(kind==='diff368')result=root.SchoolDelta250.diff(data.before,data.after);
  else if(kind==='apply368')result=root.SchoolDelta250.apply(data.base,data.changes);
  else if(kind==='predict368')result=root.SchoolSyncAck317.predictBackground368(data.base,data.groups,data.revision);
  else if(kind==='windows368')result=root.SchoolSyncAck317.deliveryWindows(data.journal).map(groups=>groups.map(group=>group.operationIds[0]));
  else if(kind==='merge368'){const merged=root.SchoolSyncMerge.mergeAcknowledged327(data.base,data.local,data.remote);result={merged,proof:root.SchoolSignatureWorker367(data.local),visibleChanged:!root.SchoolDelta250.operationEqual(data.local,merged.database)};}
  else if(kind==='mergeAccepted408'){
   // Prediction, merge and the next detached baseline use the same staged
   // input. Do not return the whole predicted school only to send it straight
   // back for merging. Conflict review still receives its exact original base.
   const predicted=root.SchoolSyncAck317.predictBackground368(data.base,data.groups,data.revision),merged=root.SchoolSyncMerge.mergeAcknowledged327(predicted,data.local,data.remote);
   result={merged,proof:root.SchoolSignatureWorker367(data.local),visibleChanged:!root.SchoolDelta250.operationEqual(data.local,merged.database),baseline408:{database:data.remote,proof:root.SchoolSignatureWorker367(data.remote)},...(!merged.ok?{predicted408:predicted}:{})};
  }
  else if(kind==='receive400'){const merged=root.SchoolSyncMerge.merge(data.base,data.local,data.remote);result={merged,proof:root.SchoolSignatureWorker367(data.local),visibleChanged:!root.SchoolDelta250.operationEqual(data.local,merged.database)};}
  else if(kind==='snapshot368')result={database:data.database,proof:root.SchoolSignatureWorker367(data.database)};
  else if(kind==='serialize368')result={json:JSON.stringify(data.database),proof:root.SchoolSignatureWorker367(data.database)};
  else if(kind==='response434')result=root.SchoolSyncEndpoint.decodeResponse434(data);
  else throw Error('Unsupported local computation.');
  if(kind==='merge368'||kind==='mergeAccepted408'||kind==='receive400')compactMergeResult(data,result);
  if(task==='stage-compute368')await returnStaged400(id,result);else root.postMessage({id,ok:true,result});
 }catch(error){staged368.delete(id);root.postMessage({id,ok:false,code:typeof error?.code==='string'?error.code:({DataCloneError:'BACKGROUND_CLONE_FAILED',RangeError:'BACKGROUND_RANGE_FAILED',QuotaExceededError:'BACKGROUND_QUOTA_EXCEEDED'}[error?.name]||'BACKGROUND_SAVE_FAILED'),message:event.data?.computeTask==='response434'?error.message:({
     LOCAL_RECORD_PAGE_UNAVAILABLE725:'تعذّرت قراءة صفحة من سجلات المدرسة المحفوظة على الجهاز.',
     LOCAL_MEDIA_UNAVAILABLE723:'تعذّرت قراءة مرفق محفوظ على الجهاز.',
     BACKGROUND_RESULT_INVALID:'لم يكتمل نقل نتيجة المعالجة إلى التطبيق.',
     AUDIT_ACTOR_MISMATCH:'توجد تعديلات محلية تخص منفذًا آخر. افتح حسابه لمزامنة عملياته الأصلية.',
     AUDIT_RECORD_INVALID:'تحتاج بنية سجل التدقيق المحلي إلى مراجعة. افتح تفاصيل العملية في مركز المزامنة.',
     OPERATION_TOO_LARGE:'يتجاوز جزء من العملية حجم النقل المسموح. راجع مرفقات العملية قبل إعادة المحاولة.',
     LOCAL_BASE_MISSING431:'تعذر قراءة مرجع النسخة المحلية المؤكدة. افتح مركز المزامنة وأعد المحاولة.',
     LOCAL_RANDOM_UNAVAILABLE752:'تعذر إنشاء معرّف آمن لمحاولة الحفظ المحلية.',
     LOCAL_STARTUP_INVALID447:'تعذر التحقق من نسخة بدء التشغيل المحلية. أعد فتح مساحة المدرسة قبل المزامنة.',
     SESSION_CHANGED:'تغيرت جلسة المدرسة أثناء تجهيز الحفظ. افتح المدرسة المطلوبة ثم أعد المحاولة.',
     LOCAL_SAVE_SUPERSEDED403:'بدأ حفظ محلي أحدث. انتظر اكتماله ثم راجع حالة المزامنة.',
     GEOGRAPHY_CATALOG_UNAVAILABLE:'تعذّر تحميل دليل المناطق المحلي. أعد فتح النظام ثم أعد الاستيراد.',
     GEOGRAPHY_AUDIT_GROUP_TOO_LARGE557:'دفعة المناطق القديمة تتجاوز الحد المسموح. راجع تشخيص دفعة المناطق في مركز المزامنة.',
     BACKGROUND_INPUT_INVALID:'تعذر تجهيز بيانات الحفظ المحلية. راجع تقرير الجهاز في مركز المزامنة.'
   }[error.code]||'تعذر تجهيز المهمة على هذا الجهاز. راجع تقرير الجهاز ثم أعد المحاولة من مركز المزامنة.')});}finally{releaseProgress726?.();}};
 return;
}
let worker=null,serial=0,baseSerial431=0,baseReferences431=new WeakMap();const pending=new Map();
// One staged school at a time. An async Worker handler can otherwise retain
// several complete schools while hashing/compressing older save generations.
// Wait before postMessage/structured clone, rather than queue copied inputs in
// the Worker. Small return credits still bypass this computation admission gate.
let preparationBusy447=false,preparationEpoch447=0,preparationStop447='SESSION_CHANGED',startupSeed447=null,localBurst447=0;
const localPreparations447=[],backgroundPreparations447=[];
const localTasks447=new Set(['prepare-save349','serialize368','seed-startup447','local-confirm403']);
// Only metadata from an accepted native seed/receipt survives a Worker restart.
// Dirty pages have no reusable stored SHA until a new native seed proves it.
let nativeBaselineOrigin725=null;const nativeBaselineCandidates725=new Map();
function nativeBaseline725(){const receipt=root.__schoolLocalPartsReceipt403||root.__schoolNativeMediaReceipt723;return nativeBaselineOrigin725?.generation===root.__schoolUiGeneration313&&sameReceipt447(nativeBaselineOrigin725.receipt,receipt)?nativeBaselineOrigin725:null;}
function stoppedPreparation447(code=preparationStop447,task){
 const reason={
  SESSION_CHANGED:'تغيرت جلسة المدرسة أثناء تجهيز الحفظ.',
  BACKGROUND_SAVE_TIMEOUT:'انتهت مهلة تجهيز الحفظ على الجهاز.',
  BACKGROUND_SAVE_FAILED:'توقف عامل الحفظ على الجهاز قبل إكمال المهمة.',
  BACKGROUND_RESULT_INVALID:'لم يكتمل التحقق من نتيجة عامل الحفظ على الجهاز.'
 }[code]||'توقفت مهمة الحفظ الخلفية.';
 return Object.assign(Error(reason+' ['+code+']'),{code,backgroundTask:task||'background'});
}
function dispatchPreparation447(){
 if(preparationBusy447)return;
 // A queued local save goes next, without interrupting an admitted computation
 // or retaining a second staged school. Four local turns then one waiting
 // background turn keep an older read-only task from starving indefinitely.
 let next;
 if(localPreparations447.length&&(!backgroundPreparations447.length||localBurst447<4)){
  next=localPreparations447.shift();localBurst447=backgroundPreparations447.length?localBurst447+1:0;
 }else{next=backgroundPreparations447.shift();localBurst447=0;}
 if(!next)return;preparationBusy447=true;
 Promise.resolve().then(()=>{
  if(next.epoch!==preparationEpoch447)throw stoppedPreparation447();
  if(typeof next.stillCurrent403==='function'&&next.stillCurrent403()===false)throw Object.assign(Error('A newer local save replaced this input.'),{code:'LOCAL_SAVE_SUPERSEDED403'});
  return next.action();
 }).then(next.resolve,next.reject).finally(()=>{
  // Let a completed local prerequisite enqueue its dependent packet before
  // selecting another job; no second staged input is retained during this turn.
  setTimeout(()=>{preparationBusy447=false;dispatchPreparation447();},0);
 });
}
function admitPreparation447(action,stillCurrent403,task,localSave403=false){
 const epoch=preparationEpoch447;
 return new Promise((resolve,reject)=>{
  (localTasks447.has(task)||task==='signature367'&&localSave403===true?localPreparations447:backgroundPreparations447).push({epoch,action,stillCurrent403,resolve,reject});
  dispatchPreparation447();
 });
}
function available(){return typeof root.Worker==='function'&&typeof root.Blob==='function'&&typeof root.URL?.createObjectURL==='function'&&typeof root.__schoolBackgroundWorkerSource349==='string';}
let stopDiagnostics730=0;
function stop(code='SESSION_CHANGED'){
 // A bounded enum identifies an actual stop without logging input or credentials.
 if(stopDiagnostics730++<8)try{root.console?.warn?.('BACKGROUND_STOP730',JSON.stringify({code:['SESSION_CHANGED','BACKGROUND_SAVE_TIMEOUT','BACKGROUND_SAVE_FAILED','BACKGROUND_RESULT_INVALID'].includes(code)?code:'OTHER',pending:pending.size}));}catch(_){}
 preparationEpoch447++;preparationStop447=code;startupSeed447=null;nativeBaselineCandidates725.clear();
 localBurst447=0;for(const item of localPreparations447.splice(0).concat(backgroundPreparations447.splice(0)))item.reject(stoppedPreparation447());
 root.SchoolLazyMedia723?.cancelNativeHashes730?.();
 baseReferences431=new WeakMap();
 worker?.terminate();worker=null;for(const item of pending.values()){clearTimeout(item.timer);item.releaseStage757?.();item.reject(stoppedPreparation447(code,item.task725));}pending.clear();
}
function start(){
 if(worker)return worker;if(!available())throw Error('Local worker is unavailable.');
 const url=root.URL.createObjectURL(new root.Blob([root.__schoolBackgroundWorkerSource349,'\n',root.__schoolBackgroundSignatureSource367||''],{type:'text/javascript'}));
 try{worker=new root.Worker(url);}finally{root.URL.revokeObjectURL(url);}
 const ownedWorker730=worker;
 worker.onmessage=event=>{if(worker!==ownedWorker730)return;const data=event.data;
  if(data&&Object.hasOwn(data,'localHashProgress725')){
   const item=pending.get(data.id);if(!item)return;const p=data.localHashProgress725;
   if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(data).length!==2||Object.keys(p).length!==2||item.task725!=='prepare-save349'||typeof p.generation!=='string'||p.generation.length<1||p.generation.length>128||p.generation!==item.localHashGeneration725||!root.SchoolLazyMedia723?.enabled()||p.generation!==root.SchoolLazyMedia723.config().generation||!Number.isSafeInteger(p.completedPages)||p.completedPages<1||p.completedPages>131072){stop('BACKGROUND_RESULT_INVALID');return;}
   if(p.completedPages===item.verifiedPages725)return;
   if(p.completedPages<item.verifiedPages725||p.completedPages-item.verifiedPages725>8){stop('BACKGROUND_RESULT_INVALID');return;}
   item.verifiedPages725=p.completedPages;item.progress();return;
  }
  if(data?.lazyHash723){const current=worker;for(const active of pending.values())active.progress?.();Promise.resolve().then(()=>{if(data.generation!==root.SchoolLazyMedia723?.config().generation)throw Error('Stale media request.');return root.SchoolLazyMedia723.hashJson(data.json);}).then(sha=>{if(worker===current)current.postMessage({lazyHashReply723:data.lazyHash723,ok:true,sha});},()=>{if(worker===current)current.postMessage({lazyHashReply723:data.lazyHash723,ok:false });}).catch(()=>{
   if(worker===current)stop('BACKGROUND_SAVE_FAILED');
  });return;}
  const item=pending.get(data?.id);if(!item)return;
  if(data.stageReady757===true){item.stageFlow757=true;return;}
  if(Object.hasOwn(data,'stageCredit757')){
   if(!item.releaseStage757||data.stageCredit757!==item.stageWindow757){stop('BACKGROUND_RESULT_INVALID');return;}
   const resume=item.releaseStage757;item.releaseStage757=null;item.progress();resume();return;
  }
  if(Object.hasOwn(data,'encodedChars757')){
   const n=data.encodedChars757;
   if(item.task725!=='prepare-save349'||typeof item.progress!=='function'||!Number.isSafeInteger(n)||n<4194304||n>0x7fffffff||n<=(item.encodedChars757||0)){stop('BACKGROUND_RESULT_INVALID');return;}
   item.encodedChars757=n;item.progress();return;
  }
  if(data.canonicalProgress726){
   const p=data.canonicalProgress726;
   if(!item.canonicalProgress726||p.generation!==root.SchoolLazyRecords725?.config()?.generation||
      !Number.isSafeInteger(p.pages)||!Number.isSafeInteger(p.bytes)||p.pages<1||p.bytes<1){
    stop('BACKGROUND_RESULT_INVALID');return;
   }
   if(p.pages>(item.canonicalPages726||0)&&p.bytes>(item.canonicalBytes726||0)){
    item.canonicalPages726=p.pages;item.canonicalBytes726=p.bytes;item.canonicalProgress726(p.bytes);
   }
   return;
  }
  if(data.textProofProgress724){const p=data.textProofProgress724;if(p.generation!==root.SchoolLazyMedia723?.config().generation||!Number.isSafeInteger(p.count)||!Number.isSafeInteger(p.total)||p.count<1||p.count>p.total||p.total>131072){stop('BACKGROUND_RESULT_INVALID');return;}if(p.count>(item.textProofCount724||0)){item.textProofCount724=p.count;item.progress?.();}return;}
  if(Array.isArray(data.parts400)){
   try{applyParts403(item,'result400',data.parts400,'Invalid background result path.');}
   catch(error){stop('BACKGROUND_RESULT_INVALID');return;}
   item.progress?.();
   if(data.credit400){
    // A stale callback must never send flow-control messages to a replacement worker.
    let sent=false;
    const resume=()=>{
     if(sent||worker!==ownedWorker730||pending.get(data.id)!==item)return;
     sent=true;
     try{ownedWorker730.postMessage({id:data.id,task:'return-credit400'});}
     catch(_){stop('BACKGROUND_SAVE_FAILED');}
    };
    if(typeof root.scheduler?.postTask==='function'){
     try{Promise.resolve(root.scheduler.postTask(resume,{priority:item.local430?'user-visible':'background'})).catch(()=>setTimeout(resume,0));}
     catch(_){setTimeout(resume,0);}
    }else setTimeout(resume,0);
   }return;
  }
  if(data.ok!==true){pending.delete(data.id);clearTimeout(item.timer);item.releaseStage757?.();item.reject(Object.assign(Error(data.message||'تعذر تجهيز الحفظ في الخلفية.'),{code:data.code||'BACKGROUND_SAVE_FAILED',backgroundTask:item.task725||'background'}));return;}
  const result=data.complete400?item.result400:data.result;
  const current=()=>worker===ownedWorker730&&pending.get(data.id)===item;
  const finish=(value,error)=>{if(!current())return;pending.delete(data.id);clearTimeout(item.timer);if(error)item.reject(error);else item.resolve(value);};
  if(!root.SchoolLazyMedia723?.enabled()){finish(result);return;}
  // Keep the task owned and cancellable until bounded result hydration ends.
  // A session stop rejects it and no partly hydrated result reaches the caller.
  const yieldResult=()=>yieldSlice758(item.local430);
  root.SchoolLazyMedia723.hydrateAsync(result,yieldResult,current).then(value=>finish(value),error=>finish(null,error));};
 worker.onmessageerror=()=>{if(worker===ownedWorker730)stop('BACKGROUND_RESULT_INVALID');};
 worker.onerror=()=>{if(worker===ownedWorker730)stop('BACKGROUND_SAVE_FAILED');};return worker;
}
function compute(input,task,stillCurrent403,localSave403=false){const run=()=>admitPreparation447(()=>computeNow447(input,task),stillCurrent403,task,localSave403);return task==='prepare-save349'&&startupSeed447?startupSeed447.then(run):run();}
function computeNow447(input,task){
 const current=start(),id=++serial;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>stop('BACKGROUND_SAVE_TIMEOUT'),120000);pending.set(id,{resolve,reject,timer,task725:task});try{current.postMessage({id,task,input});}catch(error){clearTimeout(timer);pending.delete(id);reject(error);}});
}
// Feed large inputs in bounded slices. A single postMessage(structuredClone of
// the entire queue) also blocks WebView, even when computation is in a Worker.
// Embedded views without scheduler.postTask clamp nested timers. Use a task (not a
// microtask) between input slices so rendering, cancellation and credits can run.
let yieldChannel758=null;
function yieldSlice758(local){
 if(typeof root.scheduler?.postTask==='function'){
  try{return Promise.resolve(root.scheduler.postTask(()=>{},{priority:local?'user-visible':'background'})).catch(yieldChannel760);}
  catch(_){}
 }
 return yieldChannel760();
}
function yieldChannel760(){
 if(typeof root.MessageChannel==='function'){
  try{
   if(!yieldChannel758){
    const channel=new root.MessageChannel(),queue=[];
    channel.port1.onmessage=()=>queue.shift()?.();
    yieldChannel758=resume=>{
     queue.push(resume);
     try{channel.port2.postMessage(0);}catch(_){queue.pop();setTimeout(resume,0);}
    };
   }
   return new Promise(yieldChannel758);
  }catch(_){}
 }
 return new Promise(resolve=>setTimeout(resolve,0));
}
function smallInput368(value,parents){
 // Most grade, transport and ledger rows are flat. Count primitive fields in
 // place and allocate traversal frames only for nested objects. Keep lazy
 // records, reference fields, large strings and cycles on the guarded path.
 let bytes=0,nodes=0,stack,active;
 let v=value;
 for(;;){
  if(++nodes>2048)return null;
  if(root.SchoolLazyRecords725?.isArray(v)||root.SchoolLazyRecords725?.isObject(v))return null;
  if(parents.has(v)||active?.has(v))throw Object.assign(Error('Circular local save input.'),{code:'BACKGROUND_INPUT_INVALID'});
  if(Array.isArray(v)&&v.length>1024)return null;
  const keys=Object.keys(v);if(keys.length>1024)return null;
  let nested=false;
  for(const key of keys){
   bytes+=key.length*2+16;
   if(bytes>32768||root.SchoolLazyMedia723?.reference(v,key))return null;
   const field=v[key];
   if(field&&typeof field==='object'&&!(field instanceof Date)){
    if(!nested){
     stack??=[];active??=new WeakSet();
     active.add(v);stack.push({exit:v});nested=true;
    }
    stack.push({value:field});
   }else{
    bytes+=typeof field==='string'?field.length*2:16;
    if(++nodes>2048||bytes>32768)return null;
   }
  }
  while(stack?.length&&stack[stack.length-1].exit)active.delete(stack.pop().exit);
  if(!stack?.length)return {bytes};
  v=stack.pop().value;
 }
}
// Drop superseded inputs between bounded slices, before Worker computation.
// Already dispatched computations and native writes keep their existing guards.
function computeStaged368(input,task,stillCurrent403,localSave403=false){const run=()=>admitPreparation447(()=>computeStagedNow447(input,task,stillCurrent403),stillCurrent403,task,localSave403);return task==='prepare-save349'&&startupSeed447?startupSeed447.then(run):run();}
function computeStagedNow447(input,task,stillCurrent403){
 const current=start(),id=++serial;
 return new Promise((resolve,reject)=>{
  const initialDeadline726=Date.now()+(task==='prepare-save349'?900000:300000);
  let stagingDeadline432=initialDeadline726;
  const localHashGeneration725=task==='prepare-save349'&&root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.config().generation:null;
  const item={resolve,reject,timer:null,task725:task,localHashGeneration725,verifiedPages725:0,local430:task==='prepare-save349'||task==='response434',saveGeneration601:task==='prepare-save349'?Number(root.__schoolNativeSaveGeneration||0):null};
  const note601=()=>{if(item.saveGeneration601!==null)root.__schoolBackgroundSaveProgress601={generation:item.saveGeneration601,id,at:Date.now(),verifiedPages725:item.verifiedPages725};};
  pending.set(id,item);
  // Bounded input slices can legitimately take longer than the computation
  // deadline on a large school. Renew only while new slices are dispatched;
  // stalled staging and the computation itself retain a 120-second deadline.
  const stagingProgress432=()=>{if(pending.get(id)!==item)return;note601();clearTimeout(item.timer);item.timer=setTimeout(()=>stop('BACKGROUND_SAVE_TIMEOUT'),Math.max(0,Math.min(120000,stagingDeadline432-Date.now())));};
  // Only verified pages from the current job and document earn extra time.
  // Without further progress the ordinary 120-second idle timeout still fires.
  item.canonicalProgress726=bytes=>{
   stagingDeadline432=initialDeadline726+Math.min(6*60*60*1000,Math.floor(bytes/1048576)*1500);
   stagingProgress432();
  };
  item.progress=stagingProgress432;
  stagingProgress432();
  (async()=>{const checkCurrent403=()=>{if(typeof stillCurrent403==='function'&&stillCurrent403()===false)throw Object.assign(Error('A newer local save replaced this input.'),{code:'LOCAL_SAVE_SUPERSEDED403'});};checkCurrent403();let batches757=0;current.postMessage({id,task:'stage-begin368',credits757:true,...(root.SchoolLazyMedia723?.enabled()?{lazy723:root.SchoolLazyMedia723.config()}:{})});const stack=[{path:[],value:input}],active=new WeakSet();
   while(stack.length){checkCurrent403();const started=Date.now(),parts=[];let bytes=0;
    while(stack.length&&parts.length<512&&bytes<131072&&Date.now()-started<4){const item=stack.pop();let value=item.value;if(!item.keys&&item.arrayLength===undefined&&item.offset==null&&item.stringOffset==null&&!item.exit&&root.SchoolLazyRecords725?.isArray(value))value=root.SchoolLazyMedia723.project(value);
     if(item.exit){active.delete(value);continue;}
     // A wide array used to read/push every row before the next yield. Keep a
     // cursor so the existing time/packet budget also bounds collection traversal.
     if(item.arrayLength!==undefined){
      if(item.next<item.arrayLength){
       const index=item.next++;stack.push(item);
       if(Object.prototype.hasOwnProperty.call(value,index))stack.push({path:item.path.concat(String(index)),value:value[index]});
      }
      continue;
     }
     if(item.keys){if(item.next<item.keys.length){const key=item.keys[item.next++];stack.push(item,{path:item.path.concat(key),value:root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.field(value,key):value[key]});}continue;}
     if(item.stringOffset!=null){const chunk=value.slice(item.stringOffset,item.stringOffset+32768);parts.push({path:item.path,kind:'string-part',value:chunk});bytes+=chunk.length*2;if(item.stringOffset+chunk.length<value.length)stack.push({...item,stringOffset:item.stringOffset+chunk.length});continue;}
     if(value&&typeof value==='object'&&!(value instanceof Date)){
      const small=smallInput368(value,active);if(small){parts.push({path:item.path,kind:'value',value});bytes+=small.bytes;continue;}
      if(active.has(value))throw Object.assign(Error('Circular local save input.'),{code:'BACKGROUND_INPUT_INVALID'});active.add(value);parts.push({path:item.path,kind:Array.isArray(value)?'array':'object',length:Array.isArray(value)?value.length:undefined});stack.push({exit:true,value});
      // Array length is fixed for this snapshot. Enumerate JSON indices inside the slice budget.
      stack.push(Array.isArray(value)?{path:item.path,value,arrayLength:value.length,next:0}:{path:item.path,value,keys:Object.keys(value),next:0});
     }else if(typeof value==='string'&&value.length>32768){parts.push({path:item.path,kind:'value',value:''});stack.push({...item,stringOffset:0});}
     else{parts.push({path:item.path,kind:'value',value});if(typeof value==='string')bytes+=value.length*2;}
    }
    if(parts.length){
     const wait=item.stageFlow757&&++batches757%8===0&&stack.length>0;
     const credit=wait?new Promise(resolve=>{item.releaseStage757=resolve;item.stageWindow757=batches757;}):null;
     current.postMessage({id,task:'stage-parts368',input:parts,...(wait?{credit757:batches757}:{})});stagingProgress432();
     if(credit){await credit;if(pending.get(id)!==item)return;}
    }
    if(stack.length){await yieldSlice758(item.local430);if(current!==worker)throw Object.assign(Error('The local session changed.'),{code:'SESSION_CHANGED'});}
   }checkCurrent403();note601();clearTimeout(item.timer);item.timer=setTimeout(()=>stop('BACKGROUND_SAVE_TIMEOUT'),Math.max(0,Math.min(120000,stagingDeadline432-Date.now())));current.postMessage({id,task:'stage-compute368',computeTask:task});
  })().catch(error=>{
   if(pending.get(id)!==item)return;
   clearTimeout(item.timer);pending.delete(id);
   try{if(current===worker)current.postMessage({id,task:'stage-cancel368'});}
   catch(_){if(current===worker)stop('BACKGROUND_SAVE_FAILED');}
   finally{reject(error);}
  });
 });
}
function nativeSaveControl752(){
 return {enabled:true,streamJournal408:root.__schoolNativeSaveJournal408===true,journalMedia648:root.__schoolNativeSaveJournal648===true,stagedSave751:root.__schoolStagedSave751===true,journalPayload650:root.__schoolNativeJournalPayload650===true,receipt:root.__schoolLocalPartsReceipt403||root.__schoolNativeMediaReceipt723||null,nativeBaseline725:nativeBaseline725()};
}
const prepare=async input=>{
 if(root.__schoolNativeHost===true&&root.__schoolNativeSaveParts403===true&&root.SchoolLazyMedia723?.hasMarkers(input.json)){
  // Serialized saves also belong to the mounted document and its last committed receipt.
  await root.v139EnsureStartup447?.();
  await root.v139WaitNativeWrite406?.();
  input={...input,localSave403:nativeSaveControl752()};
 }
 return (root.__schoolBackgroundProtocol368===1?computeStaged368:compute)(input,'prepare-save349');
};
const business368=database=>{const view={};for(const key of Object.keys(database))if(!['_localSync302','_localSyncAck317','_localSyncV2','_localDeviceCommands326'].includes(key))view[key]=database[key];return view;};
root.addEventListener?.('school:session',()=>stop());
root.SchoolBackgroundSync349={available,prepare,nativeBaseline725,saveProgress601:()=>{const p=root.__schoolBackgroundSaveProgress601;return p&&pending.has(p.id)?p:null;},signature367:(database,options)=>(root.__schoolBackgroundProtocol368===1?computeStaged368:compute)({database},'signature367',undefined,options?.localSave===true),stop,
 seedStartup447:(seed,guard)=>{
  const control={...guard,enabled:root.__schoolNativeHost===true&&root.__schoolNativeSaveParts403===true,streamJournal408:root.__schoolNativeSaveJournal408===true,journalMedia648:root.__schoolNativeSaveJournal648===true,stagedSave751:root.__schoolStagedSave751===true,journalPayload650:root.__schoolNativeJournalPayload650===true};
  const current=()=>root.__schoolUiGeneration313===control.documentGeneration447&&(!root.__schoolLocalPartsReceipt403||sameReceipt447(root.__schoolLocalPartsReceipt403,control.receipt));
  if(!validStartup447(seed,control)||!current())return Promise.reject(Object.assign(Error('The native startup save anchor is stale or invalid.'),{code:'LOCAL_STARTUP_INVALID447'}));
  const origin=root.SchoolLocalBaseline428?.nativeSeed725(seed)||null;
  const seeded=computeStaged368({seed,guard:control},'seed-startup447',current).then(accepted=>{if(accepted===true&&current())nativeBaselineOrigin725=origin;return accepted;});startupSeed447=seeded;
  seeded.catch(()=>{if(startupSeed447===seeded)startupSeed447=null;});return seeded;
 },
 confirmLocalParts403:(candidateId,receipt)=>{
  const candidate=nativeBaselineCandidates725.get(candidateId);nativeBaselineCandidates725.delete(candidateId);
  return compute({candidateId,receipt},'local-confirm403').then(accepted=>{
   if(accepted===true&&candidate&&candidate.generation===root.__schoolUiGeneration313&&sameReceipt447(receipt,root.__schoolLocalPartsReceipt403||root.__schoolNativeMediaReceipt723))nativeBaselineOrigin725=candidate.origin?{...candidate.origin,receipt:{...receipt}}:null;
   return accepted;
  });
 },
 localPacketCurrent403:packet=>{const parts=packet?.localParts403,receipt=parts?.lazyFull723?(root.__schoolLocalPartsReceipt403||root.__schoolNativeMediaReceipt723):root.__schoolLocalPartsReceipt403;return root.v139NativeWriteBusy415?.()!==true&&(parts?.kind!=='parts'&&!parts?.lazyFull723||!!receipt&&parts.baseSha===receipt.sha);},
 planningAvailable368:()=>available()&&root.__schoolBackgroundProtocol368===1,
 verifyBaseline730:(input,stillCurrent)=>computeStaged368(input,'verify-baseline730',stillCurrent),
 journal368:input=>computeStaged368({...input,known:{...input.known,database:business368(input.known.database)},target:business368(input.target)},'journal368'),
 independent768:input=>computeStaged368({...input,known:{...input.known,database:business368(input.known.database)},target:business368(input.target)},'independent768'),
 diff368:(before,after)=>computeStaged368({before:business368(before),after:business368(after)},'diff368'),
 apply368:(base,changes)=>computeStaged368({base:business368(base),changes},'apply368'),
 predict368:(base,groups,revision)=>computeStaged368({base:business368(base),groups,revision},'predict368'),
 windows368:journal=>computeStaged368({journal},'windows368'),
 merge368:(base,local,remote,retainCollections=false)=>computeStaged368({retainCollections,base:business368(base),local:business368(local),remote:business368(remote)},'merge368'),
 mergeAccepted408:(base,local,remote,groups,revision,retainCollections=false)=>computeStaged368({retainCollections,base:business368(base),local:business368(local),remote:business368(remote),groups,revision},'mergeAccepted408'),
 receive400:(base,local,remote,retainCollections=false)=>computeStaged368({retainCollections,base:business368(base),local:business368(local),remote:business368(remote)},'receive400'),
 snapshot368:database=>computeStaged368({database:business368(database)},'snapshot368'),
 serialize368:database=>computeStaged368({database},'serialize368')};
root.SchoolBackgroundSync349.response434=(input,stillCurrent)=>computeStaged368(input,'response434',stillCurrent);
// An ACK checkpoint goes straight from the object snapshot to the existing
// GZ335 SQLite bridge. Do not bring full JSON to WebView and send it back to the
// same Worker for parsing, baseline reconstruction and compression.
async function packetAttempt370(input,stillCurrent403){
 const epoch447=preparationEpoch447;
 const current403=()=>{if(epoch447!==preparationEpoch447)throw stoppedPreparation447();return typeof stillCurrent403!=='function'||stillCurrent403()!==false;};
 const check403=()=>{if(!current403())throw Object.assign(Error('A newer local save replaced this input.'),{code:'LOCAL_SAVE_SUPERSEDED403'});};
 // The bridge publishes the existing native anchor only after seed acceptance.
 // Wait before reading that anchor into this packet, including an autosave
 // requested while startup registration is still running.
 if(root.__schoolStartupSeedPromise447)await root.__schoolStartupSeedPromise447;
 if(startupSeed447)await startupSeed447;
 if(typeof root.v139WaitNativeWrite406==='function')await root.v139WaitNativeWrite406();
 check403();
 // prepare349 rebuilds this legacy base/diff from the acknowledged `known`
 // snapshot. Transferring the previous copy as well sends the school history
 // twice and can retain a large obsolete journal throughout every ACK save.
 // Keep the current immutable ACK317 originals and every other field intact.
 const database=input.database&&input.known?.database
  ?Object.fromEntries(Object.keys(input.database).filter(key=>key!=='_localSync302').map(key=>[key,input.database[key]]))
  :input.database;
 let reference=null;const known=input.known;
 // Reserve the local turn before bounded sealing yields. Startup/native-write
 // dependencies stay outside admission because they may need this same queue.
 const prepare=()=>admitPreparation447(async()=>{
 if(known?.database&&root.SchoolAutoSync?.ownsBaseline431?.(known.database)&&root.SchoolLocalBaseline428?.sealBase431Async&&!root.SchoolLocalBaseline428.isSealedBase431(known.database))await root.SchoolLocalBaseline428.sealBase431Async(known.database,()=>typeof root.scheduler?.postTask==='function'?root.scheduler.postTask(()=>{},{priority:'user-visible'}):new Promise(resolve=>setTimeout(resolve,0)),current403);
 check403();
 const current=start(),documentGeneration725=root.__schoolUiGeneration313;
 if(known?.database&&root.SchoolLocalBaseline428?.isSealedBase431?.(known.database)&&Number.isSafeInteger(known.revision)&&typeof known.signature==='string'){
  reference=baseReferences431.get(known.database);
  if(!reference||reference.worker!==current||reference.schoolId!==input.schoolId||reference.endpoint!==input.endpoint||reference.revision!==known.revision||reference.signature!==known.signature){reference={id:'BASE431-'+(++baseSerial431),worker:current,schoolId:input.schoolId,endpoint:input.endpoint,revision:known.revision,signature:known.signature,accepted:false};baseReferences431.set(known.database,reference);}
 }
 const result=await computeStagedNow447({...input,database,known:reference?(reference.accepted?{revision:known.revision,signature:known.signature,cacheId431:reference.id}:{...known,cacheId431:reference.id,immutable431:true}):known,localBaseline428:root.__schoolNativeBaseline428===true,officeBaseline447:root.__schoolNativeOfficeBaseline447===true,...(root.__schoolNativeSaveParts403===true?{localSave403:nativeSaveControl752()}:{})},'prepare-save349',current403);
 if(reference&&result.knownCached431===reference.id)reference.accepted=true;
 if(result.localParts403?.candidateId){while(nativeBaselineCandidates725.size>=4)nativeBaselineCandidates725.delete(nativeBaselineCandidates725.keys().next().value);nativeBaselineCandidates725.set(result.localParts403.candidateId,{generation:documentGeneration725,origin:result.nativeBaseline725||null});}
 delete result.nativeBaseline725;return result;
 },current403,'prepare-save349');
 // A missing cached base gets its own admitted retry, preserving queue fairness.
 let result;try{result=await prepare();}catch(error){if(!reference?.accepted||error.code!=='LOCAL_BASE_MISSING431')throw error;reference.accepted=false;result=await prepare();}
 return result;
}
root.SchoolBackgroundSync349.packet370=async(input,stillCurrent403)=>{
 const epoch=preparationEpoch447, generation=root.__schoolNativeSaveGeneration;
 try{return await packetAttempt370(input,stillCurrent403);}catch(error){
  // Retry only preparation. No native write or delivery was dispatched here.
  const stoppedWorker=preparationEpoch447===epoch+1&&preparationStop447===error.code;
  if(!stoppedWorker||!['BACKGROUND_SAVE_FAILED','BACKGROUND_SAVE_TIMEOUT','BACKGROUND_RESULT_INVALID'].includes(error.code)||
    typeof stillCurrent403!=='function'||!stillCurrent403()||generation!==root.__schoolNativeSaveGeneration)throw error;
  return packetAttempt370(input,stillCurrent403);
 }
};
})(typeof window==='undefined'?globalThis:window);
