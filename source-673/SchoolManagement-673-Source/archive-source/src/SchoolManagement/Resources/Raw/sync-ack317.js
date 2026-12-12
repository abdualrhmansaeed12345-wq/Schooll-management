/* Durable, immutable transmission journal. No timeout or Pull is an ACK. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSyncAck317=api;})(typeof window==='undefined'?globalThis:window,function(w){'use strict';
const D=()=>w.SchoolDelta250,clone=x=>D().copy(x),delays=[2000,5000,15000];
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const sha=async x=>[...new Uint8Array(await w.crypto.subtle.digest('SHA-256',new TextEncoder().encode(x)))].map(x=>x.toString(16).padStart(2,'0')).join('');
const id=prefix=>prefix+'-'+new Date().toISOString().slice(0,10).replaceAll('-','')+'-'+[...w.crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
// Only request() can mint these capabilities, after validating real server receipts.
// A UI event, caller-supplied context or a forged status row cannot mint one.
const checkpointProofs515=new WeakMap();
function checkpointProjection515(context,database,revision){
 const saved=checkpointProofs515.get(context);
 if(!saved||saved.remote!==database||saved.revision!==revision||saved.database!==w.db||saved.user!==w.currentUser||saved.epoch!==w.__workspaceEpoch||context.database!==saved.database||context.user!==saved.user||context.schoolId!==saved.schoolId||context.endpoint!==saved.endpoint||context.journal317!==saved.journal)return null;
 const cfg=w.SchoolSyncProfileCore?.config?.(w.db);
 if(cfg&&(cfg.schoolId!==saved.schoolId||cfg.endpoint!==saved.endpoint))return null;
 return {before:clone(saved.before),priorRevision:saved.priorRevision,predicted:saved.predicted?clone(saved.predicted):predictBackground368(saved.before,saved.plan.groups,saved.plan.revision)};
}
const fragmentBytes=128*1024;
function base64(bytes){if(typeof w.btoa==='function'){let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return w.btoa(text);}const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';let out='';for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1],c=bytes[i+2];out+=chars[a>>2]+chars[(a&3)<<4|(b||0)>>4]+(i+1<bytes.length?chars[(b&15)<<2|(c||0)>>6]:'=')+(i+2<bytes.length?chars[c&63]:'=');}return out;}
function wireOperation(op){return wireFields(op,op.payloadJson);}
function wireFields({operationId,entityType,entityId,action,payload,payloadHash,createdAt,baseRevision},payloadJson){return {operationId,entityType,entityId,action,payload,payloadJson,payloadHash,createdAt,baseRevision};}
const usageEpoch327=database=>JSON.stringify(canonical({schoolId:String(database.v12?.schoolLicenseUsage?.schoolId||'').toUpperCase(),licenseId:String(database.v12?.schoolLicenseUsage?.licenseId||''),license:database.v12?.schoolLicense?{schoolId:String(database.v12.schoolLicense.schoolId||'').toUpperCase(),licenseId:String(database.v12.schoolLicense.licenseId||''),code:String(database.v12.schoolLicense.code||''),payload:database.v12.schoolLicense.payload||null}:null}));
const accountingPaths327=[['settings','accountingChartUnified292At'],['settings','accountingChartUnified292Reason'],['v12','accountConsolidationLog']],accountingContexts327=new WeakSet();
const accountingPath327=p=>accountingPaths327.some(path=>D().equal(path,p));
const accountingSchool327=d=>String(d?.settings?.schoolCode||d?.v12?.tenant?.schoolId||'').toUpperCase();
const accountingValue327=(d,p)=>({exists:Object.hasOwn(d?.[p[0]]||{},p[1]),value:clone(d?.[p[0]]?.[p[1]])});
function accountingSet327(d,p,field){d[p[0]]=d[p[0]]||{};if(field.exists)d[p[0]][p[1]]=clone(field.value);else delete d[p[0]][p[1]];}
function accountingBase327(d){return {settings:{schoolCode:accountingSchool327(d)},v12:{accounts:clone(d.v12?.accounts),...(Object.hasOwn(d.v12||{},'accountConsolidationLog')?{accountConsolidationLog:clone(d.v12.accountConsolidationLog)}:{})}};}
function accountingSavedBase327(j,group){
 const saved=w.db?._localSyncV2?.coaProof327;if(!saved||saved.endpoint!==j.endpoint||saved.schoolId!==j.schoolId||saved.userId!==j.userId)return null;
 const hashes=group.operationIds.map(id=>j.operations.find(op=>op.operationId===id)?.payloadHash),entry=saved.entries?.find(row=>D().equal(row.operationIds,group.operationIds)&&D().equal(row.payloadHashes,hashes));return entry?.base||null;
}
function rememberAccountingBase327(base){
 const j=w.db?._localSyncAck317;if(!j||String(w.currentUser?.id||'')!==j.userId||accountingSchool327(base)!==String(j.schoolId).toUpperCase()||typeof w.SchoolSyncMerge?.equivalentAccountingRepair327!=='function')return false;
 const groups=j.groups.filter(g=>!g.completed&&g.changes?.some(c=>accountingPath327(c.path)));if(!groups.length||groups.length>16||!w.SchoolSyncMerge.equivalentAccountingRepair327(base,w.db,w.db))return false;
 const prior=w.db._localSyncV2?.coaProof327,scoped=prior?.endpoint===j.endpoint&&prior.schoolId===j.schoolId&&prior.userId===j.userId,entries=[];let changed=!scoped;
 for(const group of groups){const ops=group.operationIds.map(id=>j.operations.find(op=>op.operationId===id));if(!ops.length||ops.length>16||ops.some(op=>!op||typeof op.payloadHash!=='string'))return false;
  const existing=scoped&&prior.entries?.find(row=>D().equal(row.operationIds,group.operationIds)&&D().equal(row.payloadHashes,ops.map(op=>op.payloadHash)));entries.push(existing||{operationIds:group.operationIds.slice(),payloadHashes:ops.map(op=>op.payloadHash),base:accountingBase327(base)});if(!existing)changed=true;
 }
 if(!changed&&D().equal(prior.entries,entries))return false;
 w.db._localSyncV2=w.db._localSyncV2||{};w.db._localSyncV2.coaProof327={endpoint:j.endpoint,schoolId:j.schoolId,userId:j.userId,entries};return true;
}
function accountingConflict327(paths){return Object.assign(Error('لم تكتمل أدلة إقرار ملاحظات إصلاح الدليل المحاسبي؛ بقيت العمليات الأصلية محفوظة للمراجعة.'),{code:'OPERATION_CONFLICT',details:{conflictFields:paths}});}
async function accountingContext327(j,groups,current,out,atSend,original,send){
 const selected=groups.filter(g=>g.changes.some(c=>{if(!accountingPath327(c.path))return false;const field=accountingValue327(current.database,c.path);return !(field.exists===c.afterExists&&(!field.exists||D().operationEqual(field.value,c.after,c.path)))&&!(field.exists===c.beforeExists&&(!field.exists||D().operationEqual(field.value,c.before,c.path)));}));if(!selected.length)return null;
 const entries=[],school=j.schoolId.toUpperCase(),merge=w.SchoolSyncMerge;
 if(typeof merge?.equivalentAccountingRepair327!=='function'||accountingSchool327(out.database)!==school)throw accountingConflict327(accountingPaths327);
 for(const group of selected){
  const ops=group.operationIds.map(id=>j.operations.find(op=>op.operationId===id)),paths=group.changes.filter(c=>accountingPath327(c.path)).map(c=>c.path);
  if(!ops.length||ops.length>16||new Set(group.operationIds).size!==ops.length||ops.some(op=>!op||op.status!=='Acknowledged')||ops.reduce((n,op)=>n+new TextEncoder().encode(op.payloadJson).length,0)>256*1024)throw accountingConflict327(paths);
  const changes=[];for(const op of ops){if(await sha(op.payloadJson)!==op.payloadHash||!D().equal(canonical(JSON.parse(op.payloadJson)),canonical(op.payload))||!Array.isArray(op.payload.changes))throw accountingConflict327(paths);changes.push(...op.payload.changes);}
  if(!D().equal(canonical(changes),canonical(group.changes)))throw accountingConflict327(paths);
  const receipts=await send({action:'sync_status',operationIds:group.operationIds});assertJournal(j);
  if(receipts?.ok!==true||String(receipts.schoolId)!==j.schoolId||!Array.isArray(receipts.operations)||receipts.operations.length!==ops.length)throw accountingConflict327(paths);
  const revisions=[];for(const op of ops){const rows=receipts.operations.filter(row=>row.operationId===op.operationId);if(rows.length!==1)throw accountingConflict327(paths);const row=rows[0];if(row.status!=='Applied'||row.phase!=='Applied'||row.payloadHash!==op.payloadHash||!Number.isSafeInteger(row.revision)||row.revision!==op.serverRevision)throw accountingConflict327(paths);revisions.push(row.revision);}
  const revision=Math.max(...revisions);if(revision<=current.revision||!Number.isSafeInteger(out.revision)||out.revision<revision)throw accountingConflict327(paths);
  const base=group.coaBase327||accountingSavedBase327(j,group)||w.db?._localSyncV2?.conflictBase326||original;if(accountingSchool327(base)!==school)throw accountingConflict327(paths);
  entries.push({operationIds:group.operationIds.slice(),changes:clone(group.changes),revision,base:accountingBase327(base),paths:clone(paths)});
 }
 const context={journal:j,remote:out.database,atSend,entries,localDatabase:w.db,localUser:w.currentUser};accountingContexts327.add(context);return context;
}
function accountingCheckpoint327(local,remote,context){
 if(!context||!accountingContexts327.has(context)||context.journal!==local._localSyncAck317||context.localDatabase!==local||context.localUser!==w.currentUser||context.remote!==remote)return {database:local,unresolvedPaths327:[]};
 let database=local;const unresolvedPaths327=[];
 for(const entry of context.entries){const proof=w.SchoolSyncMerge.equivalentAccountingRepair327(entry.base,local,remote);
  for(const path of entry.paths){const current=accountingValue327(local,path),prior=context.atSend.find(row=>D().equal(row.path,path));let field;
   if(proof){field={exists:true,value:path[0]==='v12'?proof.accountConsolidationLog:path[1]==='accountingChartUnified292At'?proof.markerAt:proof.markerReason};if(path[0]==='settings'&&prior&&!D().equal(current,prior.field)&&!D().equal(current,field)){if(!unresolvedPaths327.some(p=>D().equal(p,path)))unresolvedPaths327.push(clone(path));continue;}}
   else if(prior&&D().equal(current,prior.field))field=accountingValue327(remote,path);
   else{if(!unresolvedPaths327.some(p=>D().equal(p,path)))unresolvedPaths327.push(clone(path));continue;}
   if(database===local)database=clone(local);accountingSet327(database,path,field);
  }
 }
 return {database,unresolvedPaths327};
}
function predictAccepted327(base,groups,baselineRevision,accountingContext){
 const draft=D().beginPrediction759?.(base);
 let result=draft?draft.value:clone(base);
 for(const group of groups){
  const changes=Array.isArray(group)?group:group.changes;
  const epochChange=changes.some(c=>c.path[0]==='v12'&&(c.path.length===1||c.path[1]==='schoolLicense'&&(c.path.length===2||['code','licenseId','schoolId','payload'].includes(c.path[2]))||c.path[1]==='schoolLicenseUsage'&&(c.path.length===2||['schoolId','licenseId'].includes(c.path[2]))));
  const mirror=!!result.v12?.schoolLicenseUsage;
  const positive=epochChange?[]:changes.filter(c=>(c.path.length===3&&c.path[0]==='v12'&&c.path[1]==='schoolLicenseUsage'&&['trialUsed','licenseUsed'].includes(c.path[2])||!mirror&&c.path.length===2&&c.path[0]==='v12'&&c.path[1]==='operationCount')&&c.beforeExists&&c.afterExists&&Number.isSafeInteger(c.before)&&Number.isSafeInteger(c.after)&&c.before>=0&&c.after>c.before);
  const priorHistory=new Set((result.v12?.schoolLicenseUsage?.history||[]).map(row=>String(row.id)));
  const events=[];for(const c of changes)if(c.path[0]==='v12'&&c.path[1]==='schoolLicenseUsage'&&c.path[2]==='history'){
   if(c.path.length===4&&!c.beforeExists&&c.afterExists&&c.after?.id!=null)events.push(c.after);
   else if(c.path.length===3&&Array.isArray(c.after)){const old=new Set((c.before||[]).map(row=>String(row.id)));events.push(...c.after.filter(row=>row?.id!=null&&!old.has(String(row.id))));}
  }
  const values=positive.map(c=>{const legacy=c.path[1]==='operationCount',mode=legacy?'legacy':c.path[2]==='trialUsed'?'trial':'license',delta=c.after-c.before,current=legacy?result.v12.operationCount:result.v12?.schoolLicenseUsage?.[c.path[2]],added=events.filter(row=>!row.mode||row.mode===mode),seen=added.filter(row=>priorHistory.has(String(row.id))).length;
   const u=result.v12.schoolLicenseUsage||{},epoch=usageEpoch327(result),hasEpoch=typeof group.usageEpoch327==='string',appliedAfterBase=hasEpoch&&Number.isSafeInteger(baselineRevision)&&Number.isSafeInteger(group.acceptedRevision327)&&group.acceptedRevision327>baselineRevision;
   const wrongEpoch=hasEpoch&&group.usageEpoch327!==epoch||!hasEpoch&&(mode==='license'||u.licenseId||result.v12.schoolLicense?.code)||added.some(row=>row.schoolId&&String(row.schoolId).toUpperCase()!==String(u.schoolId).toUpperCase()||row.licenseId!==undefined&&String(row.licenseId)!==String(u.licenseId||''));
   if(!Number.isSafeInteger(current)||current<0||wrongEpoch||legacy&&!appliedAfterBase||!appliedAfterBase&&new Set(added.map(row=>String(row.id))).size!==delta)throw Object.assign(Error('لا يكفي سجل الاستهلاك لإثبات الزيادة المقبولة في فترة الترخيص نفسها؛ بقيت العملية محفوظة للمراجعة.'),{code:'OPERATION_CONFLICT',path:c.path});
   const value=current+delta-(appliedAfterBase?0:seen);if(!Number.isSafeInteger(value))throw Error('عداد العمليات يتجاوز الحد الآمن.');return {legacy,field:c.path[2],value};});
  const accounting=accountingContext&&accountingContexts327.has(accountingContext)&&accountingContext.entries.find(entry=>D().equal(entry.operationIds,group.operationIds)&&D().equal(entry.changes,changes)&&entry.revision===group.acceptedRevision327);
  const delta759=changes.filter(c=>!positive.includes(c)&&!(mirror&&c.path.length===2&&c.path[0]==='v12'&&c.path[1]==='operationCount')&&!(accounting&&accountingPath327(c.path)));
  result=draft?draft.apply(delta759):D().apply(result,delta759);
  if(accounting){const desired=clone(result);for(const c of changes.filter(c=>accountingPath327(c.path)))accountingSet327(desired,c.path,{exists:c.afterExists,value:c.after});
   if(!w.SchoolSyncMerge.equivalentAccountingRepair327(accounting.base,desired,accountingContext.remote))throw accountingConflict327(accounting.paths);
   for(const path of accounting.paths)accountingSet327(result,path,accountingValue327(accountingContext.remote,path));
  }
  for(const {legacy,field,value}of values)if(legacy)result.v12.operationCount=value;else result.v12.schoolLicenseUsage[field]=value;
  if(mirror){const u=result.v12.schoolLicenseUsage,total=u.trialUsed+u.licenseUsed;if(!Number.isSafeInteger(total)||total<0)throw Error('عداد العمليات غير صالح.');result.v12.operationCount=total;}
 }
 return result;
}
function predictBackground368(base,groups,revision){
 // Apply the same ordered before/after guards to ordinary accepted originals
 // with one database copy. Usage/accounting and atomic business groups keep
 // their per-group proof and normalization in the existing predictor.
 if(groups.length<2||groups.some(g=>g.kind!=='data'||g.transactionId||g.changes.some(c=>accountingPath327(c.path)||c.path[0]==='v12'&&(c.path.length<2||['schoolLicenseUsage','schoolLicense','operationCount'].includes(c.path[1])))))return predictAccepted327(base,groups,revision,null);
 const result=D().apply(base,groups.flatMap(g=>g.changes));
 if(result.v12?.schoolLicenseUsage){const u=result.v12.schoolLicenseUsage,total=u.trialUsed+u.licenseUsed;if(!Number.isSafeInteger(total)||total<0)throw Error('عداد العمليات غير صالح.');result.v12.operationCount=total;}
 return result;
}
// Size just the next outgoing packet. A full queue can hold hundreds of
// large fragments. Do not stringify the entire queue before the first UI turn.
function* packetStream(ops){
 let packet=[],bytes=4096;
 for(const op of ops){
  const size=new TextEncoder().encode(JSON.stringify(wireOperation(op))).length+1;
  if(packet.length&&(packet.length>=20||bytes+size>512*1024)){yield packet;packet=[];bytes=4096;}
  packet.push(op);bytes+=size;
 }
 if(packet.length)yield packet;
}
function operationPackets(ops){return Array.from(packetStream(ops));}
function announce(text){w.document?.dispatchEvent(new w.CustomEvent('school-sync-progress',{detail:text}));}
function sessionError(){return Object.assign(Error('تغيرت جلسة المستخدم؛ بقيت عمليات الجلسة السابقة محفوظة ولم تُنقل إلى الحساب الجديد.'),{code:'SESSION_CHANGED'});}
function sessionGuard479(){
 const workspace=w.db,user=w.currentUser,userId=String(user?.id||''),epoch=w.__workspaceEpoch,installation=w.__schoolNativeInstallationId;
 return()=>{if(w.db!==workspace||w.currentUser!==user||String(w.currentUser?.id||'')!==userId||w.__workspaceEpoch!==epoch||w.__schoolNativeInstallationId!==installation)throw sessionError();};
}
function assertJournal(j){if(j&&(w.db?._localSyncAck317!==j||String(w.currentUser?.id||'')!==j.userId))throw sessionError();}
// The fragment and payloadJson are immutable strings. Capture every string
// leaf in traversal order plus the exact JSON structure. This compares both
// copies byte-for-byte without escaping megabytes again for every part.
function wireProof(op){
 if(!op.payload?.fragment)return JSON.stringify(wireOperation(op));
 // Reopened journals store large payloadJson strings in the native document
 // store. Only registered, generation-checked references qualify. Actual
 // transport still reads the full original through wireOperation.
 const media=w.SchoolLazyMedia723,ref=media?.reference?.(op,'payloadJson');
 const marker=ref ? media.field(op,'payloadJson') : null;
 const wire=ref ? wireFields(op,null) : wireOperation(op);
 const strings=[];
 const shape=JSON.stringify(wire,(_,v)=>{
  if(typeof v!=='string')return v;
  strings.push(v);return '';
 });
 return {shape,strings,marker,generation:ref?.generation};
}
function sameWire(saved,op){
 const prior=saved.get(op.operationId);
 if(typeof prior==='string')return prior===JSON.stringify(wireOperation(op));
 if(!prior || !op.payload?.fragment)return false;
 const next=wireProof(op);
 return next.marker===prior.marker && next.generation===prior.generation && next.shape===prior.shape && next.strings.length===prior.strings.length && prior.strings.every((s,i)=>s===next.strings[i]);
}
const durableOriginals374=new WeakMap();
function rememberDurableOriginals374(j,saved){if(w.__schoolNativeHost===true&&j)durableOriginals374.set(j,saved);}
// Input scheduling may use an existing durable journal as evidence only. The
// exact per-packet wire proof and session/local-write guards still own sending.
function hasDurableOriginals445(j){const c=w.SchoolSyncProfileCore?.config?.(w.db);return w.__schoolNativeHost===true&&j===w.db?._localSyncAck317&&j.userId===String(w.currentUser?.id||'')&&!!c&&j.schoolId===String(c.schoolId)&&journalDestination768(j,c.endpoint)&&(durableOriginals374.get(j)?.size||0)>0;}
function inputIndependentPacket446(j,ops){const saved=durableOriginals374.get(j);return background368()&&hasDurableOriginals445(j)&&ops.length>0&&ops.every(op=>sameWire(saved,op));}
// A native commit already owns these exact immutable document originals.
// Avoid rewriting the whole school only for transient Sending metadata;
// rejection/uncertainty and the final per-business-group checkpoint still save.
function durableDocumentPacket460(j,ops){
 if(!ops.length||!background368()||!hasDurableOriginals445(j)||typeof w.SchoolAutoSync?.commitLocal327!=='function'||typeof w.SchoolAutoSync?.checkpoint316!=='function')return false;
 const saved=durableOriginals374.get(j),byId=new Map(j.operations.map(op=>[op.operationId,op])),ids=new Set(ops.map(op=>op.operationId));
 if(ids.size!==ops.length||byId.size!==j.operations.length||!ops.every(op=>byId.get(op.operationId)===op&&sameWire(saved,op)))return false;
 const groups=(j.groups||[]).filter(g=>g.operationIds.some(id=>ids.has(id)));
 if(!groups.length||groups.some(g=>g.kind!=='data'||g.changes.some(c=>['years','financialYears','yearTransitions'].includes(c.path?.[0])||c.path?.[0]==='v12'&&['yearClosings','yearReopenings'].includes(c.path[1]))))return false;
 const members=groups.flatMap(g=>g.operationIds);
 if(new Set(members).size!==members.length||ops.some(op=>!members.includes(op.operationId)))return false;
 if(groups.length===1 && groups[0].transactionId && members.some(id=>byId.get(id)?.payload?.fragment)){
  const group=groups[0];
  if(!group.changes.some(c=>c.path?.[0]==='studentAttachments292') ||
     !group.changes.some(c=>c.after?.kind==='studentAttachment292') ||
     !group.changes.every(c=>c.path?.[0]==='studentAttachments292'||c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.after?.kind==='studentAttachment292'&&c.after.table==='studentAttachments292'))return false;
  const memberIds=new Set(members);
  if(j.groups.some(other=>other!==group&&other.operationIds.some(id=>memberIds.has(id))))return false;
  try{checkAttachmentPacket(group.changes);}catch{return false;}
  return durableParts(j,ops,group,true);
 }
 return groups.every(group=>{
  if(!group.transactionId)return group.operationIds.every(id=>{const op=byId.get(id),p=op?.payload;return p&&!op.yearCloseTransactionId&&!p.yearCloseTransactionId&&!p.transactionId&&!p.fragment&&(p.step==null||p.step==='Data')&&p.partIndex==null&&p.partCount==null&&p.commit==null&&Array.isArray(p.changes)&&p.changes.length<=50&&sameWire(saved,op);});
  if(groups.length!==1||group.operationIds.length<2)return false;
  return group.operationIds.every((id,index)=>{const op=byId.get(id),p=op?.payload;return p&&!op.yearCloseTransactionId&&!p.yearCloseTransactionId&&!p.fragment&&p.transactionId===group.transactionId&&p.partIndex===index&&p.partCount===group.operationIds.length&&p.commit===(index===group.operationIds.length-1)&&p.step==='Data'&&Array.isArray(p.changes)&&p.changes.length<=50&&sameWire(saved,op);});
 });
}
function durableOrdinaryPacket404(j,ops){const saved=durableOriginals374.get(j);return w.__schoolNativeHost===true&&saved&&ops.every(op=>!op.payload?.transactionId&&!op.payload?.fragment&&sameWire(saved,op));}
function durableGradePacket374(j,ops){const saved=durableOriginals374.get(j),ids=new Set(ops.map(op=>op.operationId)),groups=(j.groups||[]).filter(g=>g.operationIds.some(id=>ids.has(id)));return w.__schoolNativeHost===true&&saved&&gradeStream374(groups)&&ops.every(op=>op.payload?.transactionId===groups[0].transactionId&&sameWire(saved,op));}
function yearStream448(groups){return groups.length===1&&!!groups[0].transactionId&&(groups[0].kind==='close'||groups[0].kind==='reopen'||groups[0].kind==='data'&&groups[0].changes.some(c=>c.path?.[0]==='yearTransitions'||c.path?.[0]==='years'&&!c.beforeExists&&c.afterExists));}
function durableYearPacket448(j,ops){
 if(!ops.length||!background368()||!hasDurableOriginals445(j)||typeof w.SchoolAutoSync?.commitLocal327!=='function'||typeof w.SchoolAutoSync?.checkpoint316!=='function')return false;
 const ids=new Set(ops.map(op=>op.operationId)),groups=(j.groups||[]).filter(g=>g.operationIds.some(id=>ids.has(id)));
 if(!yearStream448(groups))return false;
 return durableParts(j,ops,groups[0],false);
}
function durableParts(j,ops,group,attachment){
 const saved=durableOriginals374.get(j),byId=new Map(j.operations.map(op=>[op.operationId,op])),members=new Set(group.operationIds);
 // Prove the entire original transaction, not just its current packet. This
 // only avoids rewriting transient Sending metadata; Prepared is still not a
 // completed group, and final ACK/baseline, rejection and uncertainty persist.
 let active=null,next=0,piece=0;const pieces=new Set();
 const complete=members.size===group.operationIds.length&&members.size>1&&ops.every(op=>members.has(op.operationId)&&byId.get(op.operationId)===op&&sameWire(saved,op))&&group.operationIds.every((id,index)=>{
  const op=byId.get(id),p=op?.payload;if(!p||p.transactionId!==group.transactionId||p.partIndex!==index||p.partCount!==members.size||p.commit!==(index===members.size-1)||!sameWire(saved,op))return false;
  if(attachment&&(op.yearCloseTransactionId||p.yearCloseTransactionId||p.step!=='Data'))return false;
  const f=p.fragment;
  if(!f){
   if(attachment&&p.changes?.length!==Math.min(50,group.changes.length-50*piece))return false;
   piece++;
   return !active&&Array.isArray(p.changes)&&p.changes.length<=50;
  }
  if(attachment&&f.pieceIndex!==piece)return false;
  // These are the exact native-committed fragments, with their original hash,
  // bytes and wire IDs. Check a complete ordered fragment set without decoding
  // large records on the UI thread; the existing server verifies its full hash.
  if(p.changes!=='FRAGMENTED_CHANGES_V1'||f.encoding!=='json-utf8-base64-v1'||!Number.isSafeInteger(f.contentBytes)||f.contentBytes<1||f.contentBytes>40*1024*1024||f.count!==Math.ceil(f.contentBytes/fragmentBytes)||!Number.isSafeInteger(f.index)||f.index<0||f.index>=f.count||!Number.isSafeInteger(f.pieceIndex)||f.pieceIndex<0||f.pieceIndex>=10000||!/^[a-f0-9]{64}$/.test(f.contentHash)||typeof f.data!=='string'||f.data.length!==4*Math.ceil(Math.min(fragmentBytes,f.contentBytes-f.index*fragmentBytes)/3))return false;
  if(f.index===0){if(active||pieces.has(f.pieceIndex))return false;pieces.add(f.pieceIndex);active=f;next=0;}
  if(!active||f.index!==next||['pieceIndex','count','contentBytes','contentHash'].some(k=>f[k]!==active[k]))return false;
  if(++next===f.count){active=null;piece++;}return true;
 });
 return complete&&!active&&(!attachment||piece===Math.ceil(group.changes.length/50));
}
// Approval/publication can include the derived monthly/final grade rows in
// the same transaction. Their immutable originals use the existing durable
// proof; financial/year groups and payload fragments keep their own path.
function gradeStream374(groups){return groups.length===1&&groups.every(g=>g.kind==='data'&&g.transactionId&&g.changes.length&&g.changes.every(c=>['monthlyAssessments','grades'].includes(c.path?.[0])||c.path?.[0]==='v12'&&(c.path[1]==='gradeSubmissions'||c.path[1]==='operationLedger'&&c.after?.kind==='gradeWorkflow326')));}
async function persist(j){
 const assertSession=sessionGuard479();assertJournal(j);const savedOriginals374=w.__schoolNativeHost===true&&j?new Map(j.operations.map(op=>[op.operationId,wireProof(op)])):null;const save=async()=>{assertSession();if(w.SchoolAutoSync?.saveLocal370){await w.SchoolAutoSync.saveLocal370(w.db);assertSession();assertJournal(j);return;}const json=w.SchoolAutoSync?.serializeLocal368?await w.SchoolAutoSync.serializeLocal368(w.db):JSON.stringify(w.db);assertSession();assertJournal(j);if(w.__schoolNativeHost){if(typeof w.v139NativeSaveJson!=='function'||w.v139NativeSaveJson(json)===false)throw Error('تعذر إرسال الحفظ إلى خدمة تخزين الجهاز.');w.__schoolSyncInternalSaveGeneration326=w.__schoolNativeSaveGeneration;}else w.localStorage.setItem('school.management.full.v1',json);};
 try{if(w.SchoolAutoSync?.commitLocal327)await w.SchoolAutoSync.commitLocal327(save);else{await save();if(w.__schoolNativeHost)await w.SchoolOfflineData.committed();}}
 catch(error){error.localSave327=true;if(!error.code)error.code='LOCAL_SAVE_FAILED';throw error;}
 assertSession();assertJournal(j);rememberDurableOriginals374(j,savedOriginals374);if(w.document&&w.CustomEvent)w.document.dispatchEvent(new w.CustomEvent('school-sync-outbox317'));
}
function rows(){return w.db?._localSyncAck317?.operations||[];}
const completed326=op=>['Acknowledged','Skipped'].includes(op.status);
const excluded326=op=>op.status==='Skipped'&&!['CorrectedLocalData','CorrectedData461','CancelledData461'].includes(op.repairKind326);
const permanent326=op=>['Conflict','Rejected'].includes(op.status);
function overlap326(a,b){return a.length<=b.length?a.every((part,i)=>JSON.stringify(part)===JSON.stringify(b[i])):overlap326(b,a);}
function recordKey326(path){const at=path.findIndex(p=>p&&typeof p==='object'&&p.id!=null);return at<0?'':path.slice(0,at).join('.')+'|'+String(path[at].id);}
const referenceTables326={studentId:'students',guardianId:'guardians',staffId:'staff',teacherId:'staff',employeeId:'staff',classId:'classes',classroomId:'classes',yearId:'years',academicYearId:'years',financialYearId:'financialYears',journalId:'v12.journalEntries',reversesJournalId:'v12.journalEntries',invoiceId:'invoices',targetInvoiceId:'invoices',targetOpeningBalanceId:'openingBalances',sourceOpeningBalanceId:'openingBalances',openingBalanceId:'openingBalances',voucherId:'financialVouchers',accountId:'financialAccounts',financialAccountId:'financialAccounts',cashAccountId:'financialAccounts',bankAccountId:'financialAccounts',paymentAccountId:'financialAccounts',cashboxId:'financialAccounts',fundingAccountId:'financialAccounts',assignedFinancialAccountId:'financialAccounts',routeId:'routes',busId:'buses',vehicleId:'buses',supplierId:'suppliers',vendorId:'suppliers'};
function adjustmentReference326(id,out){const parts=String(id||'').split('|');if(parts.length!==4||parts[0]!=='MA326'||parts[2]!=='student')return;try{out.add('v12.journalEntries|'+decodeURIComponent(parts[1]));out.add('students|'+decodeURIComponent(parts[3]));}catch{}}
const sourceTables326={invoice:'invoices',invoices:'invoices',voucher:'financialVouchers',financialVouchers:'financialVouchers',payment:'payments',payments:'payments',expense:'expenses',expenses:'expenses',salary:'salaryTransactions',purchase:'bookPurchases',studentCreditApplication326:'v12.studentCreditApplications326',studentCreditApplications326:'v12.studentCreditApplications326',reversal:'v12.journalEntries','purchase-reversal':'v12.journalEntries'};
function references326(value,out=new Set()){if(!value||typeof value!=='object')return out;for(const [type,id]of [[value.sourceType,value.sourceId],[value.journalSourceType,value.journalSourceId]])if(sourceTables326[type]&&id!=null)out.add(sourceTables326[type]+'|'+String(id));if(value.targetId!=null&&['invoice','opening'].includes(value.targetType))out.add((value.targetType==='invoice'?'invoices':'openingBalances')+'|'+String(value.targetId));if(value.targetType==='adjustment')adjustmentReference326(value.targetId,out);for(const key of Object.keys(value)){
 if((key==='data'||key==='dataUrl')&&w.SchoolLazyMedia723?.reference?.(value,key))continue;
 const item=value[key];if(['sourceAdjustmentId','targetAdjustmentId'].includes(key))adjustmentReference326(item,out);else if(referenceTables326[key]&&item!=null&&typeof item!=='object')out.add(referenceTables326[key]+'|'+String(item));else if(item&&typeof item==='object')references326(item,out);}return out;}
function groupInfo326(group){const paths=group.changes.map(c=>c.path),writes=new Set(paths.map(recordKey326).filter(Boolean)),reads=new Set();for(const c of group.changes){references326(c.after,reads);if(typeof c.path.at(-1)==='string'&&c.after!=null&&typeof c.after!=='object')references326({[c.path.at(-1)]:c.after},reads);}return {paths,writes,reads};}
// Exact component keys retain overlap326's prefix semantics, including keyed
// records. Rebuild for every check so unsaved changes and statuses stay visible.
function pathIndex368(paths=[]){
 const root={end:false,children:new Map()};
 const add=path=>{let node=root;for(const part of path){const key=JSON.stringify(part);if(!node.children.has(key))node.children.set(key,{end:false,children:new Map()});node=node.children.get(key);}node.end=true;};
 const overlaps=path=>{let node=root;for(const part of path){if(node.end)return true;node=node.children.get(JSON.stringify(part));if(!node)return false;}return node.end||node.children.size>0;};
 paths.forEach(add);return {add,overlaps};
}
const background368=()=>w.SchoolBackgroundSync349?.planningAvailable368?.()===true;
async function planJournal368(endpoint,auth,known,target){return background368()?w.SchoolBackgroundSync349.journal368({endpoint,auth:{...auth,userId:String(w.currentUser?.id||auth.userId||auth.username),deviceId:String(auth.deviceId||auth.installationId||w.__schoolNativeInstallationId||'')},known,target}):createJournal(endpoint,auth,known,target);}
// A lookup belongs to one synchronous read. Never cache it across a transport or save.
function operationIndex760(j){
 const index=new Map(),duplicates=new Set();
 for(const op of j.operations){
  if(index.has(op.operationId))duplicates.add(op.operationId);
  else index.set(op.operationId,op);
 }
 // A damaged, held group cannot block an unrelated valid invoice.
 return {first:index,get(id){
  if(duplicates.has(id))throw Object.assign(Error('تكرّر معرّف العملية المحددة في دفتر المزامنة. بقيت محفوظة للمراجعة.'),{code:'DUPLICATE_OPERATION_ID'});
  return index.get(id);
 }};
}
function windowOperations760(j,groups){
 const live=operationIndex760(j);
 return groups.flatMap(g=>g.operationIds.map(id=>live.get(id)));
}
// Capture only acknowledgement metadata. A pull and deferred prediction can yield to
// other work. Recheck live journal membership before changing any completion flags.
function checkpointWindow760(j,groups){
 const accepted=[],priorPhases=[],acceptedGroups=[],proofs=[];
 if(groups.length){
  const byId=operationIndex760(j);
  for(const group of groups){
   if(group.completed)continue;
   const ids=group.operationIds;
   if(!ids.length)throw sessionError();
   const ops=ids.map(id=>byId.get(id));
   if(ops.some(op=>!op))throw sessionError();
   if(!ops.every(op=>op.status==='Acknowledged'))continue;
   const revision=ops.reduce((max,op)=>Math.max(max,Number(op.serverRevision)),-Infinity);
   accepted.push(group);
   acceptedGroups.push({...group,acceptedRevision327:revision});
   const start=priorPhases.length;
   for(const op of ops)priorPhases.push({op,id:op.operationId,phase:op.serverPhase,revision:op.serverRevision,hash:op.payloadHash,json:op.payloadJson});
   proofs.push({group,start,count:ids.length,changes:group.changes,transaction:group.transactionId,kind:group.kind});
  }
 }
 const validate=()=>{
  if(!proofs.length)return;
  assertJournal(j);
  const current=operationIndex760(j),members=new Set(j.groups);
  for(const {group,start,count,changes,transaction,kind} of proofs){
   if(!members.has(group)||group.completed||group.operationIds?.length!==count||group.changes!==changes||group.kind!==kind||group.transactionId!==transaction)throw sessionError();
   for(let i=0;i<count;i++){
    const {op,id,phase,revision,hash,json}=priorPhases[start+i];
    if(group.operationIds[i]!==id||current.get(id)!==op||op.status!=='Acknowledged'||op.serverPhase!==phase||
       op.serverRevision!==revision||op.payloadHash!==hash||op.payloadJson!==json)throw sessionError();
   }
  }
 };
 return {accepted,acceptedGroups,priorPhases,validate};
}
function heldGroups326(j){
 const held=new Map(),paths=pathIndex368(),writes=new Set(),correlations=new Set(),byId=new Map();
 for(const op of j.operations)byId.set(op.operationId,op);
 let owners510;
 const boundariesPending=group=>{
  if(!group.dependsOnOperationIds510?.length)return false;
  if(!owners510){
   owners510=new Map();
   for(const owner of j.groups)for(const id of owner.operationIds||[])owners510.set(id,owner);
  }
  return group.dependsOnOperationIds510.some(id=>byId.get(id)?.status!=='Acknowledged'||owners510.get(id)?.completed!==true);
 };
 const conflicts=w.db?._localSyncV2?.conflictPaths326||[],conflictPaths=pathIndex368(conflicts);let pendingDependencies=false;
 for(const group of j.groups){
  if(group.completed)continue;
  let rejected=null,uncertain=false;
  for(const id of group.operationIds){
   const op=byId.get(id);
   if(!op)throw Error('معرف عملية مفقود من دفتر المزامنة.');
   if(!rejected&&permanent326(op))rejected=op;
   const status=op.status;
   if(status==='Sending'||status==='RetryWaiting'||status==='AppliedButAckLost')uncertain=true;
  }
  const boundaryPending510=boundariesPending(group);
  // With no prior hold or live conflict there is no dependency to compare.
  // Still read every current status and verify every referenced operation ID;
  // a new rejection/conflict immediately takes the original full guard path.
  if(!pendingDependencies&&!conflicts.length&&!rejected&&!uncertain&&!boundaryPending510)continue;
  const info=groupInfo326(group);let correlation='';
  for(const id of group.operationIds){
   const op=byId.get(id);
   correlation=op.yearCloseTransactionId||op.payload?.yearCloseTransactionId||op.payload?.transactionId||'';
   if(correlation)break;
  }
  const depends=boundaryPending510||info.paths.some(p=>paths.overlaps(p)||conflictPaths.overlaps(p))||[...info.reads,...info.writes].some(k=>writes.has(k))||correlation&&correlations.has(correlation);
  if(rejected||depends)held.set(group,rejected?{code:rejected.lastError?.code||'OPERATION_VALIDATION',operationId:rejected.operationId}:{code:'DEPENDENCY_PENDING',operationId:null});
  // An uncertain original also holds its dependants, while independent groups
  // continue. The original itself remains eligible for status/retry recovery.
  if(rejected||depends||uncertain){pendingDependencies=true;info.paths.forEach(paths.add);for(const key of info.writes)writes.add(key);if(correlation)correlations.add(correlation);}
 }return held;
}
// Keep an ordered snapshot of the fields we validate across worker turns.
// Long strings are immutable. Retain them once instead of JSON-escaping the
// entire group on every guard check. A lazy field must still own the same
// native marker, generation and scope. A plain object cannot stand in for it.
function journalImage768(value,prior){
 const tokens=prior||[],media=w.SchoolLazyMedia723;
 let index=0;
 const accept=item=>{if(!prior){tokens.push(item);return true;}return index<prior.length&&Object.is(prior[index++],item);};
 function visit(item,depth){
  if(!item||typeof item!=='object')return accept(item);
  if(depth>256)throw boundaryError510('تجاوز تداخل دفتر المزامنة الحد المسموح.');
  if(typeof item.toJSON==='function')return accept(jsonValue768)&&accept(JSON.stringify(item));
  const keys=Object.keys(item);
  if(!accept(Array.isArray(item)?arrayValue768:objectValue768)||!accept(keys.length))return false;
  if(Array.isArray(item)&&!accept(item.length))return false;
  for(const key of keys){
   if(!accept(key))return false;
   const ref=media?.reference?.(item,key);
   if(ref){
    const marker=media.field(item,key);
    if(!accept(lazyValue768)||!accept(ref.generation)||!accept(marker.$schoolLazyBlob723)||!accept(marker.bytes))return false;
   }else if(!visit(item[key],depth+1))return false;
  }
  return true;
 }
 const ok=visit(value,0);
 return prior?ok&&index===prior.length:tokens;
}
const arrayValue768=Symbol(),objectValue768=Symbol(),jsonValue768=Symbol(),lazyValue768=Symbol();
function groupFields768(group){
 return [group.kind,group.transactionId,group.operationIds,group.changes,group.dependsOnOperationIds510];
}
function operationField768(op,key){
 if(key!=='payloadJson')return op[key];
 // A verified page may be evicted between checks. Compare its content address
 // and generation, never a fresh marker object's identity or an untrusted marker.
 const media=w.SchoolLazyMedia723,ref=media?.reference?.(op,key);
 if(!ref)return op[key];
 const marker=media.field(op,key);
 return JSON.stringify([ref.generation,marker.$schoolLazyBlob723,marker.bytes]);
}
function asyncPlanGuard510(j,known){
 const assertSession=sessionGuard479(),original=w.db?._localSyncAck317,operations=j?.operations?.slice()||[],groups=j?.groups?.slice()||[],operationFields=['operationId','entityType','entityId','action','payload','payloadJson','payloadHash','createdAt','baseRevision','status'];
 const lazyPayload=op=>!!w.SchoolLazyMedia723?.reference?.(op,'payloadJson');
 const origins=operations.map(lazyPayload),originals=operations.map(op=>operationFields.map(key=>operationField768(op,key)));
 const groupImage=group=>[...groupFields768(group),group.completed],groupImages=groups.map(group=>journalImage768(groupImage(group))),identity=JSON.stringify(j&&[j.endpoint,j.schoolId,j.userId,j.deviceId]);
 const baseline=w.SchoolAutoSync?.baseline?.(),owned=baseline===known||w.SchoolAutoSync?.ownsBaseline431?.(baseline)===true,baselineFields=[baseline?.database,baseline?.revision,baseline?.signature],knownFields=[known?.database,known?.revision,known?.signature];
 return()=>{
  assertSession();const current=w.SchoolAutoSync?.baseline?.();
  const baselineChanged=current!==baseline&&(owned||current?.revision!==baselineFields[1]||current?.signature!==baselineFields[2]||!D().equal(current?.database,baselineFields[0]))||current?.revision!==baselineFields[1]||current?.signature!==baselineFields[2]||baseline===current&&current?.database!==baselineFields[0];
  if(w.db?._localSyncAck317!==original||known?.database!==knownFields[0]||known?.revision!==knownFields[1]||known?.signature!==knownFields[2]||baselineChanged||JSON.stringify(j&&[j.endpoint,j.schoolId,j.userId,j.deviceId])!==identity||j&&(j.operations.length!==operations.length||j.groups.length!==groups.length||operations.some((op,i)=>j.operations[i]!==op||lazyPayload(op)!==origins[i]||operationFields.some((key,k)=>operationField768(op,key)!==originals[i][k]))||groups.some((group,i)=>j.groups[i]!==group||!journalImage768(groupImage(group),groupImages[i]))))throw Object.assign(boundaryError510('تغير دفتر المزامنة أثناء التجهيز؛ بقيت العمليات الأصلية محفوظة وستُراجع في المحاولة التالية.','LOCAL_BOUNDARY_CHANGED'),{details:{retryable:true}});
  return true;
 };
}
function independentChanges768(delta,target,covered,holds,excluded){
 const coveredIndex=pathIndex368(covered),holdsIndex=pathIndex368(holds);
 const metadata=p=>p[0]==='v12'&&(p.length===1||['schoolLicenseUsage','operationCount','schoolLicense'].includes(p[1]));
 const blocked=c=>coveredIndex.overlaps(c.path)||holdsIndex.overlaps(c.path)||excluded.some(x=>overlap326(c.path,x.path)&&c.afterExists===x.afterExists&&D().equal(c.after,x.after));
 // A covered counter also covers its new keyed events and signed license epoch.
 // Re-diff the entire unit after its original immutable group is completed.
 const deferMetadata=covered.some(metadata)||holds.some(metadata)||delta.some(c=>metadata(c.path)&&blocked(c));
 // A later receipt can change an invoice already covered by its pending
 // registration approval. Defer that complete existing business group; never
 // send only its new voucher/journal rows without the covered invoice effect.
 const businessGroups=w.SchoolOperationBatch305?.batches?.(delta,target,1)||independentFallback510(delta);
 const changes=businessGroups.filter(group=>!group.some(c=>(deferMetadata&&metadata(c.path))||blocked(c))).flat();
 return changes;
}
// Worker-only computation. Keep the unfiltered diff, dependency graph and
// private next database inside the Worker. It cannot write the live journal.
async function planIndependent768({endpoint,auth,known,target,covered,holds,excluded}){
 const delta=D().diff(known.database,target);
 const changes=independentChanges768(delta,target,covered,holds,excluded);
 if(!changes.length)return {append:null};
 const nextTarget=D().apply(known.database,changes);
 return {append:await createJournal(endpoint,auth,known,nextTarget)};
}
async function appendIndependent326(j,endpoint,auth,known,target){
 const assertSession=sessionGuard479(),assertPlan=asyncPlanGuard510(j,known);
 const worker=background368()&&w.SchoolBackgroundSync349;
 const constraints=()=>[w.db?._localSyncV2?.conflictPaths326||[],w.db?._localSyncV2?.excludedChanges326||[]];
 const [holds,excluded]=constraints(),guard=journalImage768([holds,excluded]);
 const covered=j.groups.filter(g=>!g.completed).flatMap(g=>g.changes.map(c=>c.path));
 const check=()=>{
  assertPlan();assertJournal(j);
  if(!journalImage768(constraints(),guard))throw Object.assign(boundaryError510('تغيّرت العمليات قيد المراجعة أثناء التجهيز. بقيت الأصول محفوظة.','LOCAL_BOUNDARY_CHANGED'),{details:{retryable:true}});
 };
 let next;
 if(typeof worker?.independent768==='function'){
  const identity={schoolId:auth.schoolId,userId:String(w.currentUser?.id||auth.userId||auth.username),deviceId:String(auth.deviceId||auth.installationId||w.__schoolNativeInstallationId||'')};
  const result=await worker.independent768({endpoint,auth:identity,known:{database:known.database,revision:known.revision},target,covered,holds,excluded});
  check();await w.SchoolAutoSync?.waitForLocalWrites430?.();check();
  if(result?.append===null)return;
  next=result?.append;
  if(!next||!scope(next,endpoint,identity)||next.deviceId!==identity.deviceId||!Array.isArray(next.groups)||!Array.isArray(next.operations))
   throw boundaryError510('لم تتطابق هوية دفعة المزامنة الجديدة. بقيت العمليات الأصلية محفوظة.','BACKGROUND_RESULT_INVALID');
 }else{
  const delta=worker?await worker.diff368(known.database,target):D().diff(known.database,target);
  check();await w.SchoolAutoSync?.waitForLocalWrites430?.();check();
  const changes=independentChanges768(delta,target,covered,holds,excluded);
  if(!changes.length)return;
  const nextTarget=worker?await worker.apply368(known.database,changes):D().apply(known.database,changes);check();
  next=await planJournal368(endpoint,auth,known,nextTarget);check();
 }
 j.operations.push(...next.operations);j.groups.push(...next.groups);await persist(j);assertSession();
}
function independentFallback510(changes){
 // Older embedded hosts may lack the optional graph planner. Plain unrelated
 // records remain independent; referenced, financial and lifecycle effects
 // conservatively stay together until the matching planner is available.
 const plain=new Set(['students','staff','subjects','countries','governorates','directorates','uzlas','qualifications']),groups=new Map();
 for(const change of changes){const key=recordKey326(change.path),leaf=change.path.at(-1),reads=references326(change.before);references326(change.after,reads);if(typeof leaf==='string'){references326({[leaf]:change.before},reads);references326({[leaf]:change.after},reads);}if(!plain.has(change.path[0])||!key||reads.size)return[changes];if(!groups.has(key))groups.set(key,[]);groups.get(key).push(change);}
 return [...groups.values()];
}
// A replay-validated action must retain its own before/after image even when
// the device stays offline and the user immediately edits its resulting rows.
// Capture, mutate, seal and the caller's existing local save are synchronous;
// the caller's full local checkpoint therefore rolls data and originals back
// together on an immediate failure. A missing later native ACK keeps both.
const localBoundaries510=new WeakMap();
// Never carry a lookup across an await or reuse it for the final identity/wire check.
function journalIndex758(operations){
 const members=new Map(),transactions=new Map();
 for(const op of operations){
  members.set(op.operationId,members.has(op.operationId)?null:op);
  const tx=op.payload?.transactionId;
  if(tx){if(!transactions.has(tx))transactions.set(tx,[]);transactions.get(tx).push(op);}
 }
 for(const parts of transactions.values())parts.sort((a,b)=>a.payload.partIndex-b.payload.partIndex);
 return {members,transactions};
}
function pendingValid758(state){
 if(!state.pending.length)return true;
 const present=new Set(state.journal.groups);
 if(state.pending.some(group=>group.completed||!present.has(group)))return false;
 const fresh=journalIndex758(state.journal.operations);
 return state.proofs.every(proof=>proof.valid(fresh));
}
function boundaryError510(message,code='LOCAL_BOUNDARY_INVALID'){return Object.assign(Error(message),{code});}
function boundaryCurrent510(state,database){
 state.assertSession();const cfg=w.SchoolSyncProfileCore?.config?.(database),known=w.SchoolAutoSync?.baseline?.();
 if(database!==state.database||database!==w.db||cfg?.endpoint!==state.cfg.endpoint||cfg?.schoolId!==state.cfg.schoolId)throw sessionError();
 const current=state.original;
 if(database._localSyncAck317!==current||known!==state.known||current&&(current.operations.length!==state.operationMembers.length||current.groups.length!==state.groupMembers.length||state.operationMembers.some((op,i)=>current.operations[i]!==op)||state.groupMembers.some((group,i)=>current.groups[i]!==group||!journalImage768(groupFields768(group),state.groupImages[i])))||!pendingValid758(state))throw boundaryError510('تغير أساس العملية أثناء تجهيزها؛ أعد تنفيذها من حالتها الحالية.','LOCAL_BOUNDARY_CHANGED');
}
function guardLocalBoundary510(token,database){
 if(token==null)return()=>true;const state=localBoundaries510.get(token);if(!state)throw sessionError();boundaryCurrent510(state,database);
 // The wizard's synchronous validation may normalize old term definitions.
 // Bind confirmation to that exact prepared view, while retaining the earlier
 // before image so those normalizations remain part of the year transaction.
 const prepared=D().uploadSnapshot346(database);
 return()=>{boundaryCurrent510(state,database);if(D().diff(prepared,database).length)throw boundaryError510('تغيرت بيانات المدرسة بعد فحص العملية؛ أعد فتحها ومراجعتها.','LOCAL_BOUNDARY_CHANGED');return true;};
}
function localHasher510(){
 if(typeof w.SchoolLocalSha256510!=='function'||w.SchoolLocalSha256510('abc')!=='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')throw boundaryError510('خدمة حفظ أصل العملية غير متاحة؛ أعد فتح التطبيق قبل تنفيذها.','LOCAL_BOUNDARY_HASH_UNAVAILABLE');
 return text=>{const value=w.SchoolLocalSha256510(text);if(!/^[a-f0-9]{64}$/.test(value))throw boundaryError510('لم تكتمل بصمة أصل العملية؛ لم تُحفظ معاملة ناقصة.','LOCAL_BOUNDARY_HASH_UNAVAILABLE');return value;};
}
function sameBoundaryChanges528(a,b){
 if(D().equal(canonical(a),canonical(b)))return true;
 // Close steps group disjoint fields by their server commit step. The saved
 // review list can retain diff order; its complete field values must still
 // match the immutable wire, with no duplicate path allowed.
 if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;
 const keyed=list=>{const m=new Map();for(const c of list){const key=JSON.stringify(c.path);if(m.has(key))return null;m.set(key,JSON.stringify(canonical(c)));}return m;},x=keyed(a),y=keyed(b);
 return !!x&&!!y&&[...x].every(([k,v])=>y.get(k)===v);
}
function captureLocalBoundary510(database){
 if(database!==w.db)throw sessionError();
 // Office accounts already send individual commands through their own queue.
 if(!systemAdministrator461())return null;
 const cfg=w.SchoolSyncProfileCore?.config?.(database);
 if(!cfg?.endpoint||!cfg.schoolId){if(database.v12?.tenant?.registered===true)throw boundaryError510('لم تتوفر هوية اتصال المدرسة لحفظ أصل العملية.','SYNC_BASELINE_REQUIRED');return null;}
 const known=w.SchoolAutoSync?.baseline?.();
 if(!known?.database||!Number.isSafeInteger(known.revision)||known.revision<0){
  if(database.v12?.tenant?.registered!==true&&!database._localSync302&&!database._localSyncAck317)return null;
  throw boundaryError510('لم يتوفر أساس المزامنة المؤكد لهذه المدرسة؛ بقيت البيانات الحالية محفوظة دون إنشاء أصل غير موثق.','SYNC_BASELINE_REQUIRED');
 }
 w.SchoolSyncProfileCore?.assertResponse?.({database:known.database,schoolId:cfg.schoolId},cfg);
 const hash=localHasher510(),assertSession=sessionGuard479(),original=database._localSyncAck317;
 if(original?.operations?.some(op=>!completed326(op))&&!scope(original,cfg.endpoint,{schoolId:cfg.schoolId}))throw sessionError();
 const journal=scope(original,cfg.endpoint,{schoolId:cfg.schoolId})?original:null;
 if(journal&&(!Array.isArray(journal.operations)||!Array.isArray(journal.groups)))throw boundaryError510('دفتر العمليات المحلي غير مكتمل؛ افتح مركز المزامنة دون حذف البيانات.');
 const pending=(journal?.groups||[]).filter(group=>!group.completed),used=new Set(),proofs=[],ordered=[];
 const lookup=journalIndex758(pending.length?journal.operations:[]),members=lookup.members;
 for(const group of pending){
  if(!Array.isArray(group.operationIds)||!group.operationIds.length||!Array.isArray(group.changes))throw boundaryError510('عضوية أصل العملية غير مكتملة.');
  const ops=group.operationIds.map(id=>members.get(id));
  if(ops.some(op=>{if(!op||op.status==='Skipped'||used.has(op.operationId))return true;used.add(op.operationId);return false;}))throw boundaryError510('توجد عضوية مكررة أو عملية غير محسومة؛ راجع دفتر المزامنة.');
  const last=group.transactionId?ops.find(op=>op.payload?.commit===true):ops[0],proof=last&&localHashPlan510(originalProofPlan510(journal,last,lookup),hash);
  if(!proof||!sameBoundaryChanges528(proof.changes,group.changes)||ops.length!==(group.transactionId?last.payload.partCount:1)||String(group.transactionId||'')!==String(last.payload?.transactionId||''))throw boundaryError510('لم تطابق بيانات المجموعة أصولها المحفوظة؛ بقيت جميع العمليات دون تعديل.');
  proofs.push(proof);ordered.push(...proof.changes);
 }
 const projected=ordered.length?D().apply(known.database,ordered):known.database,before=D().uploadSnapshot346(database),changes=D().diff(projected,before),state=database._localSyncV2||{};
 if(changes.some(change=>(state.conflictPaths326||[]).some(path=>overlap326(change.path,path))||(state.excludedChanges326||[]).some(excluded=>overlap326(change.path,excluded.path)&&change.afterExists===excluded.afterExists&&D().equal(change.after,excluded.after))))throw boundaryError510('توجد بيانات معلقة تحتاج مراجعة تعارضها قبل اعتماد عملية تعتمد عليها.','OPERATION_CONFLICT');
 const auth={schoolId:cfg.schoolId,userId:String(w.currentUser?.id||''),deviceId:String(w.SchoolAutoSync?.deviceId326?.()||w.__schoolNativeInstallationId||'')},prefix=localHashPlan510(journalPlan510(cfg.endpoint,auth,{...known,database:projected},before),hash),token=Object.freeze({});
 localBoundaries510.set(token,{database,cfg:{endpoint:cfg.endpoint,schoolId:cfg.schoolId},known,original,journal,operationMembers:original?.operations?.slice()||[],groupMembers:original?.groups?.slice()||[],groupImages:(original?.groups||[]).map(group=>journalImage768(groupFields768(group))),pending:pending.slice(),proofs,before,prefix,auth,hash,assertSession,sealed:false});
 return token;
}
function sealLocalBoundary510(token,database,options528={}){
 if(token==null)return null;const state=localBoundaries510.get(token);
 if(!state||state.database!==database||database!==w.db)throw sessionError();state.assertSession();
 const cfg=w.SchoolSyncProfileCore?.config?.(database),known=w.SchoolAutoSync?.baseline?.();
 if(cfg?.endpoint!==state.cfg.endpoint||cfg?.schoolId!==state.cfg.schoolId)throw sessionError();
 if(state.sealed){if(database._localSyncAck317!==state.sealedJournal)throw sessionError();return state.sealedJournal;}
 boundaryCurrent510(state,database);
 const target=D().uploadSnapshot346(database);let stages528;
 if(options528.yearLifecycle528){
  if(!['close','reopen'].includes(options528.yearLifecycle528))throw boundaryError510('نوع حد السنة غير صالح.');
  const old=new Map((state.before.v12?.yearClosings||[]).map(r=>[String(r.id),r])),events=(target.v12?.yearClosings||[]).filter(r=>options528.yearLifecycle528==='close'?r.status==='posted'&&old.get(String(r.id))?.status!=='posted':r.status==='reopened'&&old.get(String(r.id))?.status==='posted');
  if(events.length!==1)throw boundaryError510('حد السنة يحتاج إقفالًا أو إعادة فتح واحدة مطابقة.');
  stages528=[{kind:options528.yearLifecycle528,id:events[0].closingBatchId,database:target}];
 }
 const next=localHashPlan510(journalPlan510(state.cfg.endpoint,state.auth,{...state.known,database:state.before},target,stages528),state.hash),operations=[...state.prefix.operations,...next.operations],groups=[...state.prefix.groups,...next.groups];
 if(!operations.length){state.sealed=true;state.sealedJournal=state.original;return state.original||null;}
 const journal=state.journal||{...next,operations:[],groups:[]},ids=new Set(journal.operations.map(op=>op.operationId));
 for(const op of operations){if(ids.has(op.operationId))throw boundaryError510('تكرر معرف أصل العملية؛ أعد المحاولة دون تغيير الأصول السابقة.');ids.add(op.operationId);}
 // The captured before image can depend on records reached through snapshots
 // or generated IDs. Keep that explicit local ordering beyond inferred FKs.
 let dependencies=state.pending.flatMap(group=>group.operationIds);
 for(const group of groups){if(dependencies.length)group.dependsOnOperationIds510=dependencies.slice();dependencies=group.operationIds;}
 journal.operations.push(...operations);journal.groups.push(...groups);database._localSyncAck317=journal;state.sealed=true;state.sealedJournal=journal;
 return journal;
}
function validationBoundaries528(database){
 const journal=database?._localSyncAck317;if(!journal)return[];const cfg=w.SchoolSyncProfileCore?.config?.(database);
 if(database!==w.db||!cfg||!scope(journal,cfg.endpoint,{schoolId:cfg.schoolId}))throw sessionError();
 const hash=localHasher510(),out=[],lookup=journalIndex758(journal.operations||[]);for(const group of journal.groups||[]){if(group.completed)continue;
  const ops=group.operationIds.map(id=>lookup.members.get(id)),last=group.transactionId?ops.find(op=>op?.payload?.commit===true):ops[0];
  if(ops.some(op=>!op))throw boundaryError510('معرف العملية مفقود أو مكرر في دفتر المزامنة.');
  if(!last)throw boundaryError510('أصل العملية المحلية غير مكتمل.');const proof=localHashPlan510(originalProofPlan510(journal,last,lookup),hash);
  if(!sameBoundaryChanges528(proof.changes,group.changes))throw boundaryError510('حدود العملية لا تطابق أصلها المحفوظ.');out.push(proof.changes);
 }return out;
}
async function skip326(operationIds,reason,send,{orphansOnly=false,rebuild=false}={}){
 const j=w.db?._localSyncAck317;assertJournal(j);const cfg=w.SchoolSyncProfileCore?.config(w.db);
 if(!w.SchoolSetupCore?.manager(w.currentUser)||!cfg||!scope(j,cfg.endpoint,{schoolId:cfg.schoolId})||w.SchoolAutoSync?.state?.().running)throw Error('التخطي للمدير بعد انتهاء الإرسال وفي المدرسة الحالية فقط.');
 if(String(reason||'').trim().length<5)throw Error('اكتب سبب المراجعة من خمسة أحرف على الأقل.');const ids=new Set(operationIds.map(String)),groups=j.groups.filter(g=>!g.completed&&g.operationIds.some(id=>ids.has(id)));
 if(!groups.length||groups.some(g=>g.kind!=='data'||g.transactionId||g.operationIds.some(id=>!ids.has(id))))throw Error('حدد مجموعة مستقلة كاملة؛ المعاملات المالية أو أجزاء الإقفال لا تُحذف أو تُتخطى جزئياً.');
 const ops=groups.flatMap(g=>g.operationIds.map(id=>j.operations.find(o=>o.operationId===id)));if(ops.length!==ids.size||ops.some(o=>!o||['Acknowledged','Sending','AppliedButAckLost','Skipped'].includes(o.status)))throw Error('لا يمكن تخطي عملية معتمدة أو قيد الإرسال أو غير معروفة.');
 if(ops.some(o=>o.yearCloseTransactionId||o.payload?.yearCloseTransactionId))throw Error('تهيئة السنة جزء من إقفال مترابط؛ راجع المعاملة كاملة دون حذف أجزائها.');
 const repairSnapshot=rebuild?clone(w.db):null,beforeCheck=ops.map(op=>JSON.stringify(op)),result=await send({action:'sync_status',operationIds:ops.map(o=>o.operationId)});assertJournal(j);const currentConfig=w.SchoolSyncProfileCore?.config(w.db);if(!currentConfig||!scope(j,currentConfig.endpoint,{schoolId:currentConfig.schoolId}))throw sessionError();if(w.SchoolAutoSync?.state?.().running||ops.some((op,i)=>JSON.stringify(op)!==beforeCheck[i])||rebuild&&D().diff(repairSnapshot,w.db).length)throw Error('تغيرت حالة العملية أو البيانات أثناء التحقق؛ أعد المراجعة بعد انتهاء المزامنة.');if(result?.ok!==true||String(result.schoolId)!==j.schoolId)throw Error('لم يصل تحقق صالح من المدرسة نفسها.');
 for(const op of ops){const state=result.operations?.find(s=>s.operationId===op.operationId),neverSent=op.retryCount===0&&op.status==='Pending'&&op.receivedByServer!==true;
  if(!state||state.status==='Applied'||state.phase==='Prepared'||!(state.status==='Failed'&&state.retryable!==true&&state.payloadHash===op.payloadHash||state.status==='NotFound'&&neverSent))throw Error('حالة العملية لا تثبت أنها غير منفذة. احتُفظ بها؛ لا يُحذف الإقرار المفقود أو الرفض القابل لإعادة المحاولة.');
  if(orphansOnly){const table=w.db[op.entityType],record=Array.isArray(table)&&table.find(r=>String(r.id)===op.entityId);if(record||!Array.isArray(table)||op.payload?.transactionId)throw Error('هذه العملية مرتبطة بسجل قائم أو معاملة مترابطة؛ ليست عملية مهملة قابلة للأرشفة.');}
 }
 const before=clone(j),prior=clone(w.db._localSyncV2||{});w.db._localSyncV2=w.db._localSyncV2||{};const exclusions=w.db._localSyncV2.excludedChanges326=w.db._localSyncV2.excludedChanges326||[];
 for(const group of groups){group.completed=true;group.skipped326=true;if(!rebuild)for(const c of group.changes)exclusions.push({...clone(c),reason:String(reason).trim(),at:new Date().toISOString(),userId:j.userId});}
 for(const op of ops){op.status='Skipped';op.skippedAt=new Date().toISOString();op.skipReason=String(reason).trim();op.skippedBy=j.userId;op.serverStatusAtSkip='VerifiedNotApplied';if(rebuild)op.repairKind326='CorrectedLocalData';}
 try{await persist(j);}catch(e){Object.keys(j).forEach(k=>delete j[k]);Object.assign(j,before);w.db._localSyncV2=prior;throw e;}return {skipped:ops.length,localDataPreserved:true,rebuild};
}
function localValue326(path){let value=w.db;for(const part of path){if(typeof part==='string'){if(!value||!Object.hasOwn(value,part))return {exists:false};value=value[part];}else{value=Array.isArray(value)?value.find(row=>String(row?.id)===String(part?.id)):undefined;if(value===undefined)return {exists:false};}}return {exists:true,value};}

// A repair retires an immutable, provably unapplied original, then atomically
// saves the real domain data, the current server baseline and replacement queue.
// It never turns a rejection into an ACK or creates a permanent local exclusion.
const repairPlans461=new Map(),repairCommitProofs513=new WeakMap(),repairKinds461=new Set(['CorrectedLocalData','CorrectedData461','CancelledData461']);
function ownsRepairCommit513(context,phase){
 const proof=repairCommitProofs513.get(context?.repairProof513);
 if(!proof||proof.context!==context||!['before','after'].includes(phase))return false;
 try{return proof.verify(phase)===true;}catch{return false;}
}
function systemAdministrator461(user=w.currentUser){
 if(w.SchoolSyncIssue415?.canRepair472)return w.SchoolSyncIssue415.canRepair472(user);
 const role=String(user?.role||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
 return !!user&&user.active!==false&&!user.deletedAt&&(!user.branchId||user.isFullAdmin===true||String(user.username||'').toLowerCase()==='admin')&&(user.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه'].includes(role));
}
async function inspectRejected472(send,offset=0){
 const database=w.db,user=w.currentUser,j=database?._localSyncAck317,cfg=w.SchoolSyncProfileCore?.config(database);assertJournal(j);
 if(!systemAdministrator461()||!cfg||!scope(j,cfg.endpoint,{schoolId:cfg.schoolId})||w.SchoolEntryIsolation?.demo)throw repairError461('SYSTEM_ADMIN_REQUIRED','الفحص متاح لمدير النظام أو مدير المدرسة الكامل لعملياته فقط.');
 if(!Number.isInteger(offset)||offset<0)throw Error('صفحة الفحص غير صالحة.');
 const all=j.operations.filter(o=>!['Acknowledged','Skipped'].includes(o.status));let end=offset,budget=0;
 while(end<all.length&&end-offset<500){const wire=all[end].payloadJson;if(typeof wire!=='string'||wire.length>1024*1024)throw repairError461('REPAIR_REVIEW_TOO_LARGE','أصل العملية يتجاوز حجم الفحص الآمن؛ بقي محفوظًا دون تعديل.');const estimate=wire.length*3;if(end>offset&&budget+estimate>4*1024*1024)break;budget+=estimate;end++;}
 const ops=all.slice(offset,end),snapshot=ops.map(o=>[o.operationId,o.payloadHash,o.payloadJson,repairText461(o.payload)]),membership=j.operations.map(o=>o.operationId).join('|');
 const current=()=>{const now=w.SchoolSyncProfileCore?.config(w.db);if(w.db!==database||w.currentUser!==user||database._localSyncAck317!==j||!systemAdministrator461()||now?.schoolId!==cfg.schoolId||now?.endpoint!==cfg.endpoint||j.operations.map(o=>o.operationId).join('|')!==membership||ops.some((o,i)=>!j.operations.includes(o)||o.operationId!==snapshot[i][0]||o.payloadHash!==snapshot[i][1]||o.payloadJson!==snapshot[i][2]||repairText461(o.payload)!==snapshot[i][3]))throw sessionError();};
 const result={version:472,schoolId:j.schoolId,userId:j.userId,endpoint:j.endpoint,deviceId:j.deviceId,checkedAt:new Date().toISOString(),operations:[],total:all.length,nextOffset:offset+ops.length,remaining:Math.max(0,all.length-offset-ops.length)};
 for(const op of ops){let parsed;try{parsed=JSON.parse(op.payloadJson);}catch{throw repairError461('PAYLOAD_WIRE_MISMATCH','أصل العملية المحفوظ غير صالح؛ احتفظ بنسخته قبل الاسترداد.');}if(await sha(op.payloadJson)!==op.payloadHash||repairText461(parsed)!==repairText461(op.payload))throw repairError461('PAYLOAD_HASH_MISMATCH','أصل العملية لا يطابق بصمته؛ لم يُرسل محتواه أو يُعدّل الطابور.');current();}
 for(let at=0;at<ops.length;at+=50){
  current();const page=ops.slice(at,at+50),out=await send({action:'sync_status',operationIds:page.map(o=>o.operationId)});current();
  if(out?.ok!==true||String(out.schoolId)!==j.schoolId||!Array.isArray(out.operations)||out.operations.length!==page.length)throw repairError461('REPAIR_STATUS_UNPROVEN','لم تصل حالة كاملة من المدرسة نفسها؛ بقي الطابور دون تغيير.');
  const seen=new Set();for(const row of out.operations){const op=page.find(o=>o.operationId===row.operationId);if(!op||seen.has(row.operationId))throw repairError461('REPAIR_STATUS_UNPROVEN','إيصال مكرر أو خارج صفحة الفحص.');seen.add(row.operationId);
   const valid=row.status==='NotFound'||row.payloadHash===op.payloadHash&&(row.status==='Failed'&&row.phase==='Failed'&&row.revision===0||row.status==='Applied'&&['Applied','Prepared'].includes(row.phase)&&Number.isSafeInteger(row.revision)&&row.revision>0);
   if(!valid)throw repairError461('REPAIR_STATUS_UNPROVEN','حالة الأصل أو بصمته غير مثبتة؛ لا يمكن اعتبار الفحص موافقة أو إلغاء.');
   result.operations.push({operationId:row.operationId,status:row.status,phase:row.phase,revision:row.revision,payloadHash:row.payloadHash,errorCode:row.errorCode,retryable:row.retryable===true});
  }
 }
 current();return result;
}
function repairError461(code,message,details){return Object.assign(Error(message),{code,details});}
function repairSnapshot461(database){return D().uploadSnapshot346(database);}
function repairText461(value){return JSON.stringify(canonical(value));}
function repairValue461(database,path){return w.SchoolSyncConflict305.read(database,path);}
function repairSet461(database,path,field){
 const current=repairValue461(database,path);
 if(current.exists===field.exists&&(!current.exists||D().operationEqual(current.value,field.value,path)))return database;
 return D().apply(database,[{path:clone(path),beforeExists:current.exists,before:clone(current.value),afterExists:field.exists,after:clone(field.value)}]);
}
function repairSetMany495(database,fields){
 // D.apply clones the full snapshot. Disjoint field replacements have the
 // same before-image, so apply them once; overlapping paths keep the original
 // sequential semantics, including parent deletion and repeated child edits.
 const paths=pathIndex368();
 for(const {path}of fields){if(paths.overlaps(path)){for(const item of fields)database=repairSet461(database,item.path,item.field);return database;}paths.add(path);}
 const changes=[];
 for(const {path,field}of fields){const current=repairValue461(database,path);if(current.exists===field.exists&&(!current.exists||D().operationEqual(current.value,field.value,path)))continue;changes.push({path:clone(path),beforeExists:current.exists,before:clone(current.value),afterExists:field.exists,after:clone(field.value)});}
 return changes.length?D().apply(database,changes):database;
}
function repairProjection461(base,local,remote,changes,mode){
 let before=clone(base),desired=clone(local);
 // Original before-values remain preconditions even after unrelated downloads
 // advanced the cached baseline. A return to that value follows newer remote
 // data; it cannot silently overwrite another device's edit.
 const seen=new Set(),originals=[];
 for(const change of changes){if(change.ensureCollection===true)continue;const key=repairText461(change.path);if(!seen.has(key)){originals.push({path:change.path,field:{exists:change.beforeExists,value:change.before}});seen.add(key);}}
 before=repairSetMany495(before,originals);
 if(mode==='cancel')desired=repairSetMany495(desired,changes.filter(c=>c.ensureCollection!==true).map(c=>({path:c.path,field:repairValue461(remote,c.path)})));
 return {base:before,local:desired,review:w.SchoolSyncConflict305.review(before,desired,remote)};
}
function repairDependencies461(j,groups,base,local){
 const chosen=new Set(groups),changes=groups.flatMap(g=>g.changes),paths=pathIndex368(changes.filter(c=>!c.ensureCollection).map(c=>c.path)),writes=new Set(changes.map(c=>recordKey326(c.path)).filter(Boolean));
 const hashes=new Set(changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='auditChain').map(c=>c.after?.hash).filter(Boolean));
 const depends=list=>{
  const info=groupInfo326({changes:list});
  if(info.paths.some(p=>paths.overlaps(p))||[...info.reads].some(k=>writes.has(k)))return true;
  for(const c of list){
   const field=c.path.at(-1);
   const allowed=field==='allowedFinancialAccountIds'?c.after:c.after?.allowedFinancialAccountIds;
   if(Array.isArray(allowed)&&allowed.some(id=>writes.has('financialAccounts|'+String(id))))return true;
   if(c.path.includes('financialTransfers292')){
    const transfer=typeof field==='string'?{[field]:c.after}:c.after;
    if([transfer?.fromAccountId,transfer?.toAccountId].some(id=>id!=null&&writes.has('financialAccounts|'+String(id))))return true;
   }
   const values=[c.after,typeof c.path.at(-1)==='string'?{[c.path.at(-1)]:c.after}:null];
   const stack=values.filter(v=>v&&typeof v==='object');while(stack.length){const value=stack.pop();if(value.table&&value.recordId!=null&&writes.has(String(value.table)+'|'+String(value.recordId))||value.prev&&hashes.has(value.prev))return true;for(const [key,v]of Object.entries(value)){if((key==='userId'||key==='createdBy'||key==='approvedBy')&&writes.has('users|'+String(v)))return true;if(v&&typeof v==='object')stack.push(v);}}
  }
  return false;
 };
 // The upload planner also records explicit dependencies across groups.
 // Cancellation must honor those even when record paths do not overlap.
 const chosenIds=new Set(groups.flatMap(g=>g.operationIds));
 const blocked=j.groups.filter(g=>!g.completed&&!chosen.has(g)&&((g.dependsOnOperationIds510||[]).some(id=>chosenIds.has(id))||depends(g.changes)));
 // An unsaved/un-enqueued child can be just as dependent as an outbox group.
 const covered=pathIndex368(j.groups.filter(g=>!g.completed).flatMap(g=>g.changes.map(c=>c.path)));
 const fresh=D().diff(base,local).filter(c=>!covered.overlaps(c.path));
 return {groups:blocked,local:depends(fresh)};
}
function repairCandidate461(plan,choices={}){
 const resolved=w.SchoolSyncConflict305.resolve(plan.projection.base,plan.projection.local,plan.remote.database,choices);
 if(plan.mode==='correct'){
  const primary=plan.changes.filter(c=>c.ensureCollection!==true&&!(c.path[0]==='v12'&&['operationLedger','auditChain','schoolLicenseUsage','operationCount','readReceipts','notifications'].includes(c.path[1]))&&!['v6AuditLog','logs','audit'].includes(c.path[0]));
  const changed=primary.some(c=>{const now=repairValue461(resolved.database,c.path);return now.exists!==c.afterExists||now.exists&&!D().operationEqual(now.value,c.after,c.path);});
  if(!changed&&!plan.profileReview450&&!plan.splitFund690)throw repairError461('REPAIR_DATA_UNCHANGED','لم يتغير السجل المرفوض بعد. احفظ تصحيحه من نموذجه، أو اختر إلغاء التعديل واستعادة حالة الخادم.');
 }
 return resolved;
}
function repairLive461(context,business=context.local,staged=false){
 try{assertJournal(context.j);const cfg=w.SchoolSyncProfileCore?.config(w.db);
  if(w.db!==context.database||w.currentUser!==context.user||!systemAdministrator461()||!cfg||!scope(context.j,cfg.endpoint,{schoolId:cfg.schoolId})||D().diff(business,w.db).length)return false;
  if(!staged&&(repairText461(context.j.groups)!==context.groupState||context.ops.some((op,i)=>repairText461(op)!==context.opState[i])||repairText461(context.j.operations.map(o=>o.operationId))!==context.membership))return false;
  if(context.profileReview450?.witnesses?.some(row=>!context.j.groups.includes(row.group)||!context.j.operations.includes(row.op)||repairText461(row.op)!==row.state))return false;
  return context.proofs.every(p=>p.valid())&&context.ops.every((op,i)=>context.j.operations.includes(op)&&repairText461(wireOperation(op))===context.wires[i])&&context.groups.every(g=>context.j.groups.includes(g));
 }catch{return false;}
}
function repairAssert461(context,business,staged=false){if(!repairLive461(context,business,staged))throw repairError461('REPAIR_REVIEW_CHANGED','تغيرت الجلسة أو البيانات أو أصل المجموعة أثناء المراجعة؛ افتح مراجعة حديثة.');}
async function repairStatuses461(context,send,allowRetired=false){
 const states=[],witnesses=context.profileReview450?.witnesses||[],allOps=[...context.ops,...witnesses.map(row=>row.op)];
 for(let at=0;at<allOps.length;at+=50){
  const ops=allOps.slice(at,at+50),out=await send({action:'sync_status',operationIds:ops.map(o=>o.operationId),candidateDevices678:localRepairDevices678(context.j)});repairAssert461(context);
  if(out?.ok!==true||String(out.schoolId)!==context.j.schoolId||!Array.isArray(out.operations)||out.operations.length!==ops.length)throw repairError461('REPAIR_STATUS_UNPROVEN','لم يصل إثبات كامل من المدرسة نفسها لجميع الأصول.');
  const ids=new Set();for(const state of out.operations){const op=ops.find(o=>o.operationId===state.operationId);if(!op||ids.has(state.operationId))throw repairError461('REPAIR_STATUS_UNPROVEN','إيصال الحالة مكرر أو خارج المجموعة.');ids.add(state.operationId);
   if(witnesses.some(row=>row.op===op)){
    if(state.status!=='Applied'||state.phase!=='Applied'||!Number.isSafeInteger(state.revision)||state.revision<1||state.payloadHash!==op.payloadHash)throw repairError461('REPAIR_EFFECT_UNRESOLVED','لم يثبت إقرار الجزء السابق من ملف المدرسة؛ لم يتغير أي أصل.',{operationId:op.operationId});
    states.push(clone(state));continue;
   }
   const never=op.status==='Pending'&&op.retryCount===0&&!op.lastAttemptAt&&op.receivedByServer!==true;
   const failed=state.status==='Failed'&&state.phase==='Failed'&&state.revision===0&&state.payloadHash===op.payloadHash;
   if(context.profileReview450&&!(failed&&(allowRetired&&state.errorCode==='OPERATION_RETIRED461'||state.retryable!==true&&state.errorCode===op.lastError?.code&&['BUSINESS_RULE_REJECTED','LOCAL_CONNECTION_FIELD'].includes(state.errorCode))))throw repairError461('REPAIR_EFFECT_UNRESOLVED','لم يثبت رفض جميع أجزاء ملف المدرسة دون تنفيذ؛ بقيت الأصول محفوظة.',{operationId:op.operationId});
   if(!(failed||state.status==='NotFound'&&never)||!allowRetired&&state.errorCode==='OPERATION_RETIRED461')throw repairError461('REPAIR_EFFECT_UNRESOLVED','لا يثبت الخادم عدم تنفيذ جميع الأجزاء. العملية المنفذة أو الجزء المحفوظ أو مجهول المصير بقي دون إلغاء.',{operationId:op.operationId});
   states.push(clone(state));
  }
 }
 return states;
}
function localRepairDevices678(j){
 return [...new Set([j.deviceId,w.__schoolNativeInstallationId,w.SchoolAutoSync?.deviceId326?.(),w.v1392DeviceCode?.()].filter(Boolean).map(String))];
}
function repairDevice678(j,states){
 const local=new Set(localRepairDevices678(j));
 const devices=new Set(states.filter(s=>s.phase==='Failed'&&s.originalDevice678).map(s=>s.originalDevice678));
 if(devices.size>1||[...devices].some(id=>!local.has(id)))throw repairError461('REPAIR_DEVICE_MISMATCH','العملية المرفوضة تخص جهازًا آخر. افتح مركز المزامنة على الجهاز الذي أرسلها.');
 return [...devices][0]||j.deviceId;
}
function repairUuid461(){const hex=[...w.crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');}
function repairReceipt461(result,request,j){
 if(result?.ok!==true||result.retirementVersion461!==1||result.schoolId!==j.schoolId||result.repairId!==request.repairId||result.mode!==request.mode||result.reviewRevision!==request.reviewRevision||!Array.isArray(result.operations)||result.operations.length!==request.operations.length)throw repairError461('REPAIR_RECEIPT_UNPROVEN','لم يثبت حفظ قرار إلغاء الأصول؛ بقي طلب المراجعة محفوظًا للاسترداد.');
 const seen=new Set();for(const row of result.operations){const op=request.operations.find(o=>o.operationId===row.operationId);if(!op||seen.has(row.operationId)||row.payloadHash!==op.payloadHash||row.status!=='Failed'||row.phase!=='Failed'||row.revision!==0||row.errorCode!=='OPERATION_RETIRED461'||row.repairId!==request.repairId)throw repairError461('REPAIR_RECEIPT_UNPROVEN','أثر الإلغاء لا يطابق الأصل نفسه.');seen.add(row.operationId);}
 return true;
}
// A 449 profile form could be split into independent 20-change groups.
// Only an explicit admin correction may gather its conclusively failed mirrors;
// the existing status proof, retirement receipt and atomic local save still run.
function repairProfileGroups450(j,groups,mode){
 if(mode!=='correct'||!groups.length||groups.some(g=>g.transactionId))return false;
 const profile=c=>['settings','v12'].includes(c.path?.[0])&&c.path[1]==='schoolProfile';
 if(!groups[0].changes.some(profile))return false;
 const opFor=g=>g.operationIds.length===1?j.operations.find(o=>o.operationId===g.operationIds[0]):null,first=opFor(groups[0]);
 if(!first||!Number.isSafeInteger(first.baseRevision))return false;
 const audit=c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.path.length===3&&c.beforeExists===false&&c.afterExists===true&&c.after?.kind==='settings'&&c.after.section==='profile'&&c.after.recordId==='school-settings:profile'&&String(c.path[2]?.id)===String(c.after.id);
 const cohort=j.groups.filter(g=>g.kind==='data'&&!g.transactionId&&opFor(g)?.baseRevision===first.baseRevision&&g.changes?.some(c=>profile(c)||audit(c)));
 const mirrorError=o=>o?.lastError?.code==='BUSINESS_RULE_REJECTED'&&String(o.lastError.message||'').includes('إعداد سياسة الطلاب مختلف بين سجلي المدرسة');
 if(!cohort.some(g=>mirrorError(opFor(g))))return false;
 const fail=()=>{throw repairError461('REPAIR_PROFILE_SCOPE_UNPROVEN','لم تثبت مجموعة حفظ ملف المدرسة القديمة كاملة. احتُفظ بالأصول؛ راجع الإقرارات أو محاولات الحفظ المختلفة قبل التصحيح.');};
 if(cohort.length<2||cohort.length>100)return fail();
 const audits=cohort.flatMap(g=>g.changes.filter(audit));if(audits.length!==1)return fail();
 const entry=audits[0].after;
 if(String(entry.userId)!==j.userId||!entry.before||!entry.after||!Number.isFinite(Date.parse(entry.at)))return fail();
 const matches=c=>{
  if(audit(c))return c.after.id===entry.id;
  if(c.path?.[0]==='settings'&&c.path.length===2&&c.path[1]==='firstRunSetupRequired')return c.afterExists===true&&c.after===false&&(!c.beforeExists||c.before===true)&&entry.after['schoolProfile.configured']===true;
  let key,tail=[];
  if(profile(c)&&c.path.length>=3&&typeof c.path[2]==='string'){key='schoolProfile.'+c.path[2];tail=c.path.slice(3);}
  else if(c.path?.[0]==='settings'&&c.path.length===2)key=c.path[1];else return false;
  if(!Object.hasOwn(entry.before,key)||!Object.hasOwn(entry.after,key))return false;
  for(const side of ['before','after']){
   const expected=repairValue461({field:entry[side][key]},['field',...tail]),exists=c[side+'Exists']===true;
   if(side==='before'&&!tail.length&&entry.before[key]===null&&!exists)continue;
   if(expected.exists!==exists||exists&&!D().operationEqual(expected.value,c[side],c.path))return false;
  }
  return true;
 };
 const seen=new Set(),selected=[],witnesses=[];
 for(const group of cohort){
  const op=opFor(group);
  if(group.completed&&op?.status==='Acknowledged'){
   witnesses.push({group,op,state:repairText461(op)});
  }else{
   if(group.completed||!op||op.status!=='Rejected'||op.receivedByServer!==true||op.retryCount<1||!(mirrorError(op)||op.lastError?.code==='LOCAL_CONNECTION_FIELD'))return fail();
   selected.push(group);
  }
  for(const c of group.changes){const key=repairText461(c.path);if(seen.has(key)||!matches(c))return fail();seen.add(key);}
 }
 // Both original mirrors must be present. Applied siblings are retained as
 // exact-receipt witnesses; they are never included in the retirement request.
 for(const key of ['educationGender','educationLayout306','genderPolicy404'])if(Object.hasOwn(entry.after,'schoolProfile.'+key)){
  for(const scope of ['settings','v12'])if(!cohort.some(g=>g.changes.some(c=>c.path[0]===scope&&c.path[1]==='schoolProfile'&&c.path[2]===key)))return fail();
 }
 if(groups.some(group=>!selected.includes(group)))return fail();
 groups.splice(0,groups.length,...selected);return {witnesses};
}
// Historic split creation: join only two original, individually provable packets.
// Never reconstruct a missing financial audit from the current account.
function splitFundReview690(j,groups,mode){
 if(mode!=='correct'||!groups.length||groups.length>2)return null;
 function onlyCreate(g){
  if(g.completed||g.kind!=='data'||g.transactionId||g.operationIds?.length!==1||g.changes?.length!==1)return null;
  const c=g.changes[0];
  return c.beforeExists===false&&c.afterExists===true&&c.after&&c.path.at(-1)?.id!=null&&String(c.path.at(-1).id)===String(c.after.id)?c:null;
 }
 const fundGroup=groups.find(g=>{const c=onlyCreate(g);return c?.path.length===2&&c.path[0]==='financialAccounts';});
 if(!fundGroup)return null;
 const fund=onlyCreate(fundGroup);
 const witnesses=j.groups.filter(g=>{
  const c=onlyCreate(g),a=c?.after;
  return c?.path.length===3&&c.path[0]==='v12'&&c.path[1]==='operationLedger'&&a.kind==='bankSettings'&&a.table==='financialAccounts'&&a.action==='add'&&a.before===null&&String(a.recordId)===String(fund.after.id)&&String(a.userId)===String(j.userId)&&D().equal(a.after,fund.after);
 });
 if(witnesses.length!==1||groups.some(g=>g!==fundGroup&&g!==witnesses[0]))return null;
 if(!groups.includes(witnesses[0]))groups.push(witnesses[0]);
 return {fund,audit:onlyCreate(witnesses[0])};
}
const periodFields691=['start','end','financialYearId','fiscalYearId'];
function yearAudit691(c,id,table,userId){
 const a=c.after;
 return c.path?.length===3&&c.path[0]==='v12'&&c.path[1]==='operationLedger'&&!c.beforeExists&&c.afterExists&&
  a?.kind==='yearLifecycle292'&&String(a.id)===String(c.path[2]?.id)&&String(a.recordId)===String(id)&&String(a.userId)===String(userId)&&
  (table==='years'?a.action==='updateAcademicYear':['addFinancialYear','updateFinancialYear'].includes(a.action));
}
function yearField691(c,id,table,userId){
 return yearAudit691(c,id,table,userId)||c.path[0]===table&&String(c.path[1]?.id)===String(id)&&c.afterExists&&
 (c.path.length===2&&!c.beforeExists||c.path.length===3&&[...periodFields691,'updatedAt','updatedBy','activatedBy','activatedAt'].includes(c.path[2]));
}
function yearRepairId691(db){
 const journal=db?._localSyncAck317;
 if(!journal||journal.repairIntent461||!systemAdministrator461()||!Array.isArray(journal.groups))return '';
 const periods=new Set(['start','end','financialYearId','fiscalYearId']);
 for(const op of journal.operations||[]){
  if(op.status!=='Rejected'||op.lastError?.code!=='ACADEMIC_YEAR_OUTSIDE_FINANCIAL')continue;
  const group=journal.groups.find(g=>!g.completed&&g.operationIds.includes(op.operationId));
  if(!group||group.kind!=='data'||!group.changes?.length)continue;
  const edits=group.changes.filter(c=>!c.ensureCollection&&['years','financialYears'].includes(c.path?.[0]));
  if(!edits.length||edits[0].path[1]?.id==null)continue;
  const id=String(edits[0].path[1].id),table=edits[0].path[0];
  if(group.changes.some(c=>!c.ensureCollection&&!yearField691(c,id,table,journal.userId)))continue;
  const row=db[table]?.find(r=>String(r.id)===id);
  if(!row||row.closed||row.locked||row.deletedAt||['posted','closed','archived'].includes(row.status))continue;
  if(edits.some(c=>c.path.length===2?[...periods].some(k=>row[k]!==c.after?.[k]):periods.has(c.path[2])&&row[c.path[2]]!==c.after))return op.operationId;
 }
 return '';
}
function validYearReplacement691(db){
 const present=r=>!r.deletedAt&&!['deleted','cancelled','canceled'].includes(String(r.status||'').toLowerCase());
 const valid=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 const years=(db.years||[]).filter(present),funds=(db.financialYears||[]).filter(present);
 for(const rows of [years,funds]){
  const sorted=rows.slice().sort((a,b)=>String(a.start).localeCompare(String(b.start)));
  if(sorted.some((r,i)=>!valid(r.start)||!valid(r.end)||r.start>=r.end||i>0&&sorted[i-1].end>=r.start))return false;
 }
 return years.every(y=>{const id=y.financialYearId||y.fiscalYearId;if(!id)return true;const f=funds.find(r=>String(r.id)===String(id));return !!f&&y.start>=f.start&&y.end<=f.end;});
}
async function correctYear691(id,send){
 if(!id||yearRepairId691(w.db)!==id||!validYearReplacement691(w.db))return false;
 const review=await reviewRejected461(id,'correct','تصحيح تلقائي بعد حفظ تواريخ السنة والتحقق من إقرار الرفض',send);
 try{
  const plan=repairPlans461.get(review.token);
  if(!plan||review.conflicts.length||plan.groups.length!==1||!validYearReplacement691(plan.projection.local))return false;
  const target=repairCandidate461(plan,{}).database,delta=D().diff(plan.remote.database,target);
  const path=plan.changes.find(c=>!c.ensureCollection&&['years','financialYears'].includes(c.path[0])).path;
  if(!validYearReplacement691(target)||delta.some(c=>!yearField691(c,path[1].id,path[0],plan.user.id)))return false;
  if(delta.length&&w.SchoolLocalBusinessRules512?.check?.({before:plan.remote.database,after:target,actor:plan.user,changes:delta,compactValidation350:true})?.ok!==true)return false;
  await applyRepair461(review.token,{},send);return true;
 }finally{discardRepair461(review.token);}
}
async function reviewRejected461(operationId,mode,reason,send,recoveredRequest=null,includeDependencies612=false){
 if(!systemAdministrator461()||w.SchoolEntryIsolation?.demo)throw repairError461('SYSTEM_ADMIN_REQUIRED','تصحيح أصل مرفوض متاح لمدير النظام أو مدير المدرسة الكامل لعملياته فقط.');
 if(!['correct','cancel'].includes(mode)||String(reason||'').trim().length<5||String(reason).trim().length>2000)throw Error('اكتب سبب التصحيح أو الإلغاء من خمسة أحرف إلى 2000 حرف.');
 if(w.SchoolAutoSync?.state?.().running)throw Error('انتظر اكتمال دفعة المزامنة الجارية قبل المراجعة.');
 if(typeof w.SchoolAutoSync?.commitRepair461!=='function'||!w.SchoolSyncConflict305)throw Error('تحتاج هذه النسخة خدمة الحفظ الذري للتصحيح.');
 const database=w.db,user=w.currentUser,j=database?._localSyncAck317,cfg=w.SchoolSyncProfileCore?.config(database);assertJournal(j);
 if(!j||!cfg||!scope(j,cfg.endpoint,{schoolId:cfg.schoolId}))throw sessionError();
 const intent=j.repairIntent461;
 if(intent&&!intent.request?.operations?.some(o=>o.operationId===operationId))throw Error('أكمل مراجعة الإلغاء المحفوظة قبل بدء مراجعة أخرى.');
 if(intent&&intent.request?.operations?.some(o=>o.operationId===operationId)){if(intent.request.mode!==mode)throw Error('توجد مراجعة محفوظة لهذه العملية؛ أكمل '+(intent.request.mode==='cancel'?'إلغاءها':'تصحيحها')+' أولًا.');recoveredRequest=intent.request;reason=intent.request.reason;}
 const requested=new Set(recoveredRequest?.operations?.map(o=>o.operationId)||[String(operationId)]),groups=j.groups.filter(g=>!g.completed&&g.operationIds.some(id=>requested.has(id)));
 for(const cycle of w.SchoolOperationBatch305?.auditCycles348?.(j.groups.filter(g=>!g.completed))||[])if(cycle.some(g=>groups.includes(g)))for(const group of cycle)if(!groups.includes(group))groups.push(group);
 // Explicit linked-cancellation review only. No retirement occurs during expansion.
 // Use original group order and re-run every existing immutable-original/status proof.
 if(includeDependencies612===true&&!recoveredRequest&&mode==='cancel'){
  const base=w.SchoolAutoSync.baseline?.(),local=repairSnapshot461(database);
  if(!base?.database)throw Error('يلزم أساس مزامنة موثق قبل مراجعة العمليات المرتبطة.');
  for(let pass=0;pass<101;pass++){
   if(groups.length>100)throw repairError461('REPAIR_DEPENDENCIES','المجموعة المرتبطة تتجاوز الحد الآمن للمراجعة؛ لم يلغ أي أصل.');
   const linked=repairDependencies461(j,groups,base.database,local);
   if(linked.local)throw repairError461('REPAIR_DEPENDENCIES','توجد تعديلات محلية مرتبطة لم تدخل الطابور؛ احفظها وافحصها أولًا. لم يلغ أي أصل.',{operationIds:linked.groups.flatMap(g=>g.operationIds),localChanges:true});
   if(!linked.groups.length)break;
   for(const group of linked.groups)if(!groups.includes(group))groups.push(group);
   for(const cycle of w.SchoolOperationBatch305?.auditCycles348?.(j.groups.filter(g=>!g.completed))||[])if(cycle.some(g=>groups.includes(g)))for(const group of cycle)if(!groups.includes(group))groups.push(group);
  }
  groups.sort((a,b)=>j.groups.indexOf(a)-j.groups.indexOf(b));
  // Do not infer parent/child before-images across different saved groups.
  // Identical paths use the earliest original; disjoint paths remain safe.
  const priorPaths=pathIndex368(),exact=new Set();
  for(const group of groups){
   const fields=group.changes.filter(c=>!c.ensureCollection).map(c=>c.path);
   for(const path of fields)if(priorPaths.overlaps(path)&&!exact.has(repairText461(path)))throw repairError461('REPAIR_DEPENDENCIES','توجد تغييرات متداخلة على سجل كامل وحقوله؛ يلزم تصحيحها من السجل بدل إلغاء آلي. بقيت البيانات محفوظة.');
   for(const path of fields){priorPaths.add(path);exact.add(repairText461(path));}
  }
 }
 const splitFund690=splitFundReview690(j,groups,mode);
 const profileReview450=repairProfileGroups450(j,groups,mode);
 if(!groups.length||groups.length>100||groups.some(g=>g.kind!=='data'||!Array.isArray(g.changes)||!g.operationIds.length))throw Error('حدد مجموعة بيانات كاملة؛ إقفال السنوات له مسار استرداده الخاص.');
 const operations484=new Map();for(const op of j.operations)if(!operations484.has(op.operationId))operations484.set(op.operationId,op);
 const ids=groups.flatMap(g=>g.operationIds),ops=ids.map(id=>operations484.get(id));
 if(new Set(j.operations.map(o=>o.operationId)).size!==j.operations.length||new Set(ids).size!==ids.length||ops.some(o=>!o||['Acknowledged','Sending','AppliedButAckLost','Skipped'].includes(o.status)||o.payload?.yearCloseTransactionId||o.yearCloseTransactionId))throw Error('المجموعة ناقصة أو تتضمن إقرارًا أو جزء إقفال؛ لم تُلغَ أي عملية.');
 await persist(j);
 const local=repairSnapshot461(database),known=w.SchoolAutoSync.baseline?.();
 if(!known?.database||!Number.isSafeInteger(known.revision)||known.revision<0)throw Error('نزّل قاعدة الخادم أولًا لإثبات أساس التصحيح.');
 const context={database,user,j,groups,ops,local,known,profileReview450,splitFund690,proofs:[],wires:ops.map(o=>repairText461(wireOperation(o))),groupState:repairText461(j.groups),opState:ops.map(o=>repairText461(o)),membership:repairText461(j.operations.map(o=>o.operationId))};
 for(const group of groups){
  const parts=group.operationIds.map(id=>j.operations.find(o=>o.operationId===id)),last=group.transactionId?parts.find(o=>o.payload?.commit===true):parts[0],proof=last&&await guardOriginals431(j,last);repairAssert461(context);
  if(!proof||!D().equal(proof.changes,group.changes)||parts.length!==(group.transactionId?last.payload.partCount:1)||group.transactionId!==String(last.payload?.transactionId||'')||group.operationIds.some(id=>j.groups.filter(g=>g.operationIds.includes(id)).length!==1))throw Error('لم تثبت عضوية المجموعة ومحتواها الأصلي بالكامل.');
  context.proofs.push(proof);
 }
 for(const row of profileReview450?.witnesses||[]){
  const proof=await guardOriginals431(j,row.op);repairAssert461(context);
  if(!proof||!D().equal(proof.changes,row.group.changes)||row.group.operationIds.length!==1||j.groups.filter(g=>g.operationIds.includes(row.op.operationId)).length!==1)throw repairError461('REPAIR_PROFILE_SCOPE_UNPROVEN','لم يثبت أصل الجزء المعتمد السابق من ملف المدرسة.');
  context.proofs.push(proof);
 }
 const capability=await send({action:'health'});repairAssert461(context);
 if(capability?.ok!==true||capability.rejectedRepair461Version!==1)throw repairError461('REPAIR_SERVICE_UPDATE_REQUIRED','الخادم المنشور يحتاج تحديث خدمة التصحيح 461 لحفظ الإلغاء ومنع عودة العملية من نسخة قديمة. البيانات محفوظة.');
 const legacyRole472=String(user.role||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
 if(!user.isFullAdmin&&String(user.username||'').toLowerCase()!=='admin'&&!['admin','systemadmin','systemadministrator','مديرالنظام'].includes(legacyRole472)&&capability.schoolManagerRepair472Version!==1)throw repairError461('REPAIR_SERVICE_UPDATE_REQUIRED','حدّث الخادم على الكمبيوتر الرئيسي لتفعيل تصحيح مدير المدرسة لعملياته؛ بقيت الأصول محفوظة.');
 const states=await repairStatuses461(context,send,true),retired=states.filter(s=>s.errorCode==='OPERATION_RETIRED461');
 if(retired.length&&!recoveredRequest){
  const decisions=retired.map(s=>{try{return JSON.parse(s.message||'{}').repairId;}catch{return'';}}),decision=decisions[0];
  if(!decision||decisions.some(id=>id!==decision))throw Error('توجد قرارات إلغاء مختلفة؛ راجع كل مجموعة بأثرها الأصلي.');
  const recovered=await send({action:'sync_repair_status461',repairId:decision});repairAssert461(context);
  if(recovered?.ok!==true||recovered.schoolId!==j.schoolId||recovered.retirementVersion461!==1||recovered.request?.repairId!==decision)throw Error('لم يثبت أثر قرار الإلغاء السابق.');
  repairReceipt461(recovered.result,recovered.request,j);
  return reviewRejected461(operationId,recovered.request.mode,recovered.request.reason,send,recovered.request);
 }
 if(recoveredRequest){
  if(recoveredRequest.schoolId!==j.schoolId||recoveredRequest.operations?.length!==ops.length||ops.some(op=>!recoveredRequest.operations.some(original=>repairText461(original)===repairText461(wireOperation(op)))))throw Error('قرار الإلغاء السابق لا يطابق جميع الأصول الموجودة في هذه النسخة؛ لم تُستبدل البيانات.');
  mode=recoveredRequest.mode;reason=recoveredRequest.reason;
  const receiptDevice=repairDevice678(j,states);
  if(recoveredRequest.originalDeviceId!==receiptDevice){
   // An earlier confirmation may have persisted its intent, then failed
   // before retirement because transport and journal used different aliases.
   if(retired.length||intent?.request!==recoveredRequest||intent.phase!=='AwaitingServer'||recoveredRequest.originalDeviceId!==j.deviceId||!states.some(s=>s.phase==='Failed'&&s.originalDevice678===receiptDevice))throw repairError461('REPAIR_DEVICE_MISMATCH','لم يثبت جهاز العملية الأصلية قبل استكمال الإلغاء.');
   recoveredRequest=null;
  }
 }
 const remote=await pull({schoolId:j.schoolId},known,send);repairAssert461(context);
 // A stored intent can precede delivery. Once a newer school revision exists,
 // its original review revision can never be committed for the first time.
 // Reconfirm with a fresh id only after status proofs rule out a prior decision.
 if(recoveredRequest&&intent?.request===recoveredRequest&&intent.phase==='AwaitingServer'&&
    !retired.length&&Number.isSafeInteger(recoveredRequest.reviewRevision)&&remote.revision>recoveredRequest.reviewRevision){
  recoveredRequest=null;
 }
 const remoteUser=(remote.database.users||[]).find(u=>String(u.id)===j.userId);
 if(!systemAdministrator461(remoteUser))throw repairError461('SYSTEM_ADMIN_REQUIRED','صلاحية الإدارة الحالية على الخادم لا تسمح بتصحيح هذه العمليات.');
 const dependencies=repairDependencies461(j,groups,known.database,local);
 if(dependencies.groups.length||dependencies.local)throw repairError461('REPAIR_DEPENDENCIES','توجد تعديلات مرتبطة تعتمد على المجموعة. صحح أو راجع المجموعة المرتبطة كاملة قبل الإلغاء؛ العمليات المستقلة تستمر.',{operationIds:dependencies.groups.flatMap(g=>g.operationIds),localChanges:dependencies.local});
 const changes=groups.flatMap(g=>g.changes);
 if(mode==='cancel'){
  // A covered path can still contain a newer local edit, particularly when
  // the queued original creates the whole record. Never roll that edit back
  // merely because the path is already represented in the outbox.
  const expected=new Map();
  for(const change of changes)if(!change.ensureCollection)expected.set(repairText461(change.path),change);
  const changedLocally=[...expected.values()].some(change=>{
   const field=repairValue461(local,change.path);
   // Removing an uncommitted fund locally already matches the selected
   // cancellation when the authenticated school also has no such account.
   if(!field.exists&&!change.beforeExists&&change.afterExists&&change.path.length===2&&
      change.path[0]==='financialAccounts'&&change.path[1]?.id!=null&&
      !repairValue461(remote.database,change.path).exists)return false;
   return field.exists!==change.afterExists||field.exists&&!D().operationEqual(field.value,change.after,change.path);
  });
  if(changedLocally)throw repairError461('REPAIR_DEPENDENCIES','يتضمن السجل تعديلًا أحدث من العملية المحفوظة. راجع التصحيح من السجل قبل الإلغاء؛ بقيت التعديلات المحلية محفوظة.',{operationIds:ids,localChanges:true});
 }
 const projection=repairProjection461(known.database,local,remote.database,changes,mode),token=repairUuid461();
 const plan={...context,token,mode,reason:String(reason).trim(),changes,projection,remote,states,recoveredRequest,createdAt:Date.now()};
 repairPlans461.set(token,plan);for(const [key,value]of repairPlans461)if(value.createdAt<Date.now()-30*60*1000)repairPlans461.delete(key);
 return {token,mode:plan.mode,reason:plan.reason,operationIds:ids.slice(),groupCount:groups.length,serverRevision:remote.revision,conflicts:clone(projection.review.conflicts),records:w.SchoolSyncIssue415?.records?.(ops[0],local,changes)||[],changes:changes.filter(c=>!c.ensureCollection).map(c=>({path:clone(c.path),before:clone(repairValue461(local,c.path)),after:clone(repairValue461(remote.database,c.path))})),recovering:!!recoveredRequest,linkedReview612:mode==='cancel'&&groups.length>1};
}
function discardRepair461(token){return repairPlans461.delete(token);}
async function applyRepair461(token,choices,send){
 const plan=repairPlans461.get(token);if(!plan)throw Error('انتهت مراجعة التصحيح؛ افتح مراجعة جديدة.');
 repairAssert461(plan);if(w.SchoolAutoSync?.state?.().running)throw Error('انتظر انتهاء الإرسال ثم أعد المراجعة.');
 const statuses=await repairStatuses461(plan,send,!!plan.recoveredRequest),latest=await pull({schoolId:plan.j.schoolId},plan.remote,send);repairAssert461(plan);
 if(latest.revision!==plan.remote.revision||D().diff(latest.database,plan.remote.database).length)throw repairError461('REPAIR_SERVER_CHANGED','تغير الخادم بعد عرض المراجعة؛ أعد فتحها لترى القيم الحالية.');
 const resolved=repairCandidate461(plan,choices||{}),candidate=resolved.database,j=plan.j,selected=new Set(plan.groups);
 const covered=pathIndex368(j.groups.filter(g=>!g.completed&&!selected.has(g)).flatMap(g=>g.changes.map(c=>c.path))),fresh=D().diff(latest.database,candidate).filter(c=>!covered.overlaps(c.path));
 const replacementTarget=D().apply(latest.database,fresh),replacement=await createJournal(j.endpoint,{schoolId:j.schoolId,deviceId:j.deviceId},latest,replacementTarget);repairAssert461(plan);
 if(plan.splitFund690){
  const {fund,audit}=plan.splitFund690;
  const matching=replacement.groups.filter(g=>g.changes.some(c=>D().equal(c.path,fund.path)));
  if(replacement.groups.length!==1||matching.length!==1||matching[0].changes.length!==2||!matching[0].changes.some(c=>D().equal(c,audit))||!matching[0].changes.some(c=>D().equal(c,fund))||
     [fund,audit].some(c=>repairValue461(latest.database,c.path).exists)||!w.SchoolLocalBusinessRules512?.check)
   throw repairError461('REPAIR_FUND_ORIGINAL_UNPROVEN','تعذر إثبات تعريف الحساب وسجل تدقيقه معًا؛ بقيت العمليات الأصلية محفوظة.');
  const changes=matching[0].changes;
  if(w.SchoolLocalBusinessRules512.check({before:latest.database,after:D().apply(latest.database,changes),actor:plan.user,changes,compactValidation350:true}).ok!==true)
   throw repairError461('REPAIR_FUND_VALIDATION_FAILED','لم يجتز تعريف الحساب وسجل تدقيقه التحقق المحلي.');
 }
 const request=plan.recoveredRequest||{action:'sync_retire461',schoolId:j.schoolId,repairId:repairUuid461(),deviceId:String(w.__schoolNativeInstallationId||j.deviceId),originalDeviceId:repairDevice678(j,statuses),mode:plan.mode,reason:plan.reason,reviewRevision:latest.revision,groups:plan.groups.map(g=>({kind:g.kind,operationIds:g.operationIds.slice()})),operations:plan.ops.map(wireOperation)};
 const intent={version:461,phase:'AwaitingServer',request:clone(request),createdAt:new Date().toISOString(),reviewRevision:latest.revision,choices:clone(choices||{}),replacementOperations:clone(replacement.operations),replacementGroups:clone(replacement.groups)};
 const priorIntent=j.repairIntent461;j.repairIntent461=intent;
 try{await persist(j);repairAssert461(plan);}catch(error){if(j.repairIntent461===intent){if(priorIntent)j.repairIntent461=priorIntent;else delete j.repairIntent461;}throw error;}
 const result=await send(request);repairAssert461(plan);repairReceipt461(result,request,j);
 intent.phase='ServerRetired';intent.serverReceipt=clone(result);
 await persist(j);repairAssert461(plan);
 const audit={repairId:request.repairId,mode:plan.mode,reason:plan.reason,at:result.retiredAt,userId:j.userId,endpoint:j.endpoint,schoolId:j.schoolId,serverRevision:latest.revision,originals:plan.ops.map(o=>clone(o)),groups:clone(plan.groups),serverReceipt:clone(result),changes:D().diff(plan.local,candidate),choices:clone(resolved.archive),replacementOperationIds:replacement.operations.map(o=>o.operationId)};
 let owned=null;
 const stage=()=>{
  repairAssert461(plan);const beforeOps=plan.ops.map(o=>clone(o)),beforeGroups=plan.groups.map(g=>clone(g)),meta=plan.database._localSyncV2||(plan.database._localSyncV2={}),priorPaths=clone(meta.conflictPaths326),priorBase=clone(meta.conflictBase326);
  for(const group of plan.groups){group.completed=true;group.skipped326=true;group.repairId461=request.repairId;}
  for(const op of plan.ops)Object.assign(op,{status:'Skipped',repairKind326:plan.mode==='cancel'?'CancelledData461':'CorrectedData461',repairId461:request.repairId,skippedAt:audit.at,skipReason:plan.reason,skippedBy:j.userId,serverStatusAtSkip:'RetiredFailedOriginal461',serverPhase:'Failed',serverRevision:0});
  j.operations.push(...replacement.operations);j.groups.push(...replacement.groups);(j.repairAudit461=j.repairAudit461||[]).push(audit);delete j.repairIntent461;
  meta.conflictPaths326=[];delete meta.conflictBase326;
  owned={beforeOps,beforeGroups,opStage:plan.ops.map(o=>repairText461(o)),groupStage:plan.groups.map(g=>repairText461(g)),replacementOps:replacement.operations.map(o=>repairText461(o)),replacementGroups:replacement.groups.map(g=>repairText461(g)),priorPaths,priorBase,meta};return owned;
 };
 const rollback=owner=>{
  if(!owner)return;
  plan.ops.forEach((op,i)=>{if(repairText461(op)===owner.opStage[i]){Object.keys(op).forEach(k=>delete op[k]);Object.assign(op,owner.beforeOps[i]);}});
  plan.groups.forEach((g,i)=>{if(repairText461(g)===owner.groupStage[i]){Object.keys(g).forEach(k=>delete g[k]);Object.assign(g,owner.beforeGroups[i]);}});
  j.operations=j.operations.filter(o=>{const i=replacement.operations.indexOf(o);return i<0||repairText461(o)!==owner.replacementOps[i];});j.groups=j.groups.filter(g=>{const i=replacement.groups.indexOf(g);return i<0||repairText461(g)!==owner.replacementGroups[i];});
  if(j.repairAudit461?.includes(audit))j.repairAudit461=j.repairAudit461.filter(a=>a!==audit);
  if(!j.repairIntent461)j.repairIntent461=intent;
  if(owner.meta===plan.database._localSyncV2&&Array.isArray(owner.meta.conflictPaths326)&&owner.meta.conflictPaths326.length===0){if(owner.priorPaths===undefined)delete owner.meta.conflictPaths326;else owner.meta.conflictPaths326=owner.priorPaths;if(owner.priorBase!==undefined)owner.meta.conflictBase326=owner.priorBase;}
 };
 const validate=phase=>phase==='before'?repairLive461(plan):repairLive461(plan,phase==='staged'?plan.local:candidate,true)&&!!owned&&plan.ops.every(o=>o.repairId461===request.repairId&&o.status==='Skipped')&&plan.groups.every(g=>g.completed&&g.repairId461===request.repairId)&&replacement.operations.every(o=>j.operations.includes(o)&&o.status==='Pending');
 // Only this verified retirement path can issue a commit witness. A caller
 // supplying a live snapshot or a serialized marker cannot manufacture one.
 const context={database:plan.database,user:plan.user,endpoint:j.endpoint,schoolId:j.schoolId,journal:j,remote:latest.database,revision:latest.revision,serverRevision:latest.serverRevision,candidate,validate,stage,rollback,repairProof513:Object.freeze({})};
 const requestText=repairText461(request),receiptText=repairText461(result);
 repairCommitProofs513.set(context.repairProof513,{context,verify:phase=>repairText461(request)===requestText&&repairText461(result)===receiptText&&repairReceipt461(result,request,j)===true&&validate(phase)===true});
 let committed;try{committed=await w.SchoolAutoSync.commitRepair461(context);}finally{repairCommitProofs513.delete(context.repairProof513);}
 repairPlans461.delete(token);if(w.document&&w.CustomEvent)w.document.dispatchEvent(new w.CustomEvent('school-sync-outbox317'));
 return {ok:true,mode:plan.mode,retired:plan.ops.length,replacements:replacement.operations.length,repairId:request.repairId,localCommit:committed,acknowledged:false};
}

async function rebuildRejected326(operationIds,reason,send){
 const j=w.db?._localSyncAck317;assertJournal(j);const ids=new Set(operationIds.map(String)),groups=j.groups.filter(g=>!g.completed&&g.operationIds.some(id=>ids.has(id))),ops=j.operations.filter(o=>ids.has(o.operationId));
 const editable=new Set(['students','staff','users','grades','attendance','monthlyAssessments','lessonPlans','homeworkAssignments','teacherHomeworkScores']);
 if(!groups.length||ops.length!==ids.size||ops.some(o=>o.status!=='Rejected'||o.lastError?.code!=='OPERATION_VALIDATION')||groups.some(g=>g.kind!=='data'||g.transactionId||g.changes.some(c=>!editable.has(c.path[0]))))throw Error('إعادة البناء لسجل مستقل مرفوض بعد تصحيحه. المعاملات المالية والإقفال والتعارض الفعلي تحتاج مراجعة شاشتها الأصلية.');
 if(groups.some(g=>g.changes.some(c=>(w.db._localSyncV2?.conflictPaths326||[]).some(p=>overlap326(p,c.path)))))throw Error('حل الحقول المتعارضة أولاً؛ لا تستبدل المراجعة بمعرف عملية جديد.');
 const known=w.SchoolAutoSync?.baseline?.();
 if(groups.some(g=>{if(known?.database){const original=D().apply(known.database,g.changes),records=new Set(g.changes.map(c=>recordKey326(c.path)).filter(Boolean));return !D().diff(original,w.db).some(c=>records.has(recordKey326(c.path)));}return g.changes.every(c=>{const live=localValue326(c.path);return live.exists===c.afterExists&&(!live.exists||D().operationEqual(live.value,c.after,c.path));});}))throw Error('لم يتغير السجل المرفوض. صححه في شاشته أولاً، أو استخدم إعادة الفحص إذا أُصلحت الخدمة نفسها.');
 for(const op of ops)if(await sha(op.payloadJson)!==op.payloadHash||JSON.stringify(canonical(JSON.parse(op.payloadJson)))!==JSON.stringify(canonical(op.payload)))throw Error('تغير محتوى العملية الأصلية؛ لا يمكن اعتماد إعادة البناء.');
 // Only a verified terminal, unexecuted rejection may be retired. The next
 // normal delta creates fresh IDs from corrected local data and the ACK base.
 return skip326(operationIds,reason,send,{rebuild:true});
}
function journalDestination768(j,endpoint){
 return j.endpoint===endpoint||w.SchoolSyncProfileCore?.sameDestination768?.(j.endpoint,endpoint)===true;
}
function scope(j,endpoint,auth){return j&&journalDestination768(j,endpoint)&&j.schoolId===String(auth.schoolId)&&j.userId===String(w.currentUser?.id||auth.userId||auth.username);}
async function revalidate(operationIds,reason,conflictReview=false){
 const j=w.db?._localSyncAck317;assertJournal(j);
 const cfg=w.SchoolSyncProfileCore?.config(w.db);
 if(!w.SchoolSetupCore?.manager(w.currentUser)||!cfg||!scope(j,cfg.endpoint,{schoolId:cfg.schoolId}))throw sessionError();
 const ids=new Set((operationIds||[]).map(String)),selected=rows().filter(x=>ids.has(x.operationId));
 if(!ids.size||selected.length!==ids.size||String(reason||'').trim().length<5)throw Error('حدد العمليات المرفوضة وسبب إعادة فحصها.');
 // Reconsideration is explicit and scoped: a validation retry and a conflict
 // review are separate actions. Neither rewrites data or grants an ACK. A real
 // business conflict will still be rejected by the unchanged server guard.
 for(const op of selected){
  if(conflictReview?op.status!=='Conflict'||op.lastError?.code!=='OPERATION_CONFLICT':op.status!=='Rejected'||!validationRetryCode338(op.lastError?.code))throw Error('حالة العملية لا تطابق إجراء المراجعة المطلوب. لا تعاد العمليات المعتمدة أو المعرفات المستخدمة بمحتوى مختلف.');
  if(await sha(op.payloadJson)!==op.payloadHash||JSON.stringify(canonical(JSON.parse(op.payloadJson)))!==JSON.stringify(canonical(op.payload)))throw Error('تغير محتوى العملية؛ لا يجوز إعادة استخدام معرفها.');
 }
 assertJournal(j);
 const previous=selected.map(op=>({op,status:op.status,history:op.revalidationHistory}));
 for(const op of selected){op.revalidationHistory=[...(op.revalidationHistory||[]),{at:new Date().toISOString(),userId:j.userId,reason:String(reason).trim(),kind:conflictReview?'ConflictReview':'ValidationRetry',previousError:clone(op.lastError)}].slice(-20);op.status='Pending';}
 try{await persist(j);}catch(error){for(const p of previous){p.op.status=p.status;if(p.history===undefined)delete p.op.revalidationHistory;else p.op.revalidationHistory=p.history;}throw error;}
 return selected.length;
}
const revalidateRejected=(ids,reason)=>revalidate(ids,reason,false);
const validationRetryCode338=code=>['OPERATION_VALIDATION','DOMAIN_GUARD_NOT_PORTED','BUSINESS_RULE_REJECTED','YEAR_AUDIT_HISTORY_IMMUTABLE'].includes(code)||/^BRANCH_[A-Z_]+$/.test(String(code||''));
const guardChecks346=new WeakMap();
// Recovery reads immutable wire parts, including attachments, rather than the
// mutable display group's changes. It never creates a new operation or an ACK.
async function guardOriginals431(j,op){return hashPlan510(originalProofPlan510(j,op));}
function* originalProofPlan510(j,op,lookup){
 const tx=op.payload?.transactionId,parts=tx?(lookup?lookup.transactions.get(tx)||[]:j.operations.filter(p=>p.payload?.transactionId===tx).sort((a,b)=>a.payload.partIndex-b.payload.partIndex)):[op];
 if(tx&&(op.payload.commit!==true||!Number.isSafeInteger(op.payload.partCount)||parts.length!==op.payload.partCount||parts.length>10000||parts.at(-1)!==op||parts.some((p,i)=>p.payload.partIndex!==i||p.payload.partCount!==parts.length||p.payload.commit!==(i===parts.length-1))))return null;
 if(parts.some(p=>typeof p.payloadJson!=='string'||typeof p.payloadHash!=='string'))return null;
 const wires=parts.map(p=>JSON.stringify(wireOperation(p))),changes=[],seen=new Set();let active=null,next=0,offset=0,total=0,bytes;
 for(const part of parts){
  if(new TextEncoder().encode(part.payloadJson).length>1024*1024||(yield part.payloadJson)!==part.payloadHash||JSON.stringify(canonical(JSON.parse(part.payloadJson)))!==JSON.stringify(canonical(part.payload)))throw Error('تغير أصل المعاملة؛ بقي محفوظًا ولم يُعَد إرساله.');
  const p=part.payload,f=p.fragment;
  if(!f){if(active||!Array.isArray(p.changes)||p.changes.length>50)return null;changes.push(...p.changes);total+=new TextEncoder().encode(JSON.stringify(p.changes)).length;if(total>40*1024*1024)return null;continue;}
  if(!tx||p.changes!=='FRAGMENTED_CHANGES_V1'||f.encoding!=='json-utf8-base64-v1'||!Number.isSafeInteger(f.contentBytes)||f.contentBytes<1||f.contentBytes>40*1024*1024||f.count!==Math.ceil(f.contentBytes/fragmentBytes)||!Number.isSafeInteger(f.index)||f.index<0||f.index>=f.count||!Number.isSafeInteger(f.pieceIndex)||f.pieceIndex<0||f.pieceIndex>=10000||!/^[a-f0-9]{64}$/.test(f.contentHash)||typeof f.data!=='string'||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(f.data))return null;
  const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',decoded=[];let bits=0,value=0;for(const ch of f.data){if(ch==='=')break;value=(value<<6)|chars.indexOf(ch);bits+=6;if(bits>=8){bits-=8;decoded.push((value>>bits)&255);}}
  const chunk=new Uint8Array(decoded);if(base64(chunk)!==f.data||chunk.length!==Math.min(fragmentBytes,f.contentBytes-f.index*fragmentBytes))return null;
  if(f.index===0){if(active||seen.has(f.pieceIndex))return null;seen.add(f.pieceIndex);active=f;next=0;offset=0;total+=f.contentBytes;if(total>40*1024*1024)return null;bytes=new Uint8Array(f.contentBytes);}
  if(!active||f.index!==next||['pieceIndex','count','contentBytes','contentHash'].some(k=>f[k]!==active[k]))return null;
  bytes.set(chunk,offset);offset+=chunk.length;next++;
  if(next===active.count){if(offset!==active.contentBytes)return null;const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);if((yield text)!==active.contentHash)return null;const rows=JSON.parse(text);if(!Array.isArray(rows)||rows.length>50)return null;changes.push(...rows);active=null;bytes=null;}
 }
 if(active)return null;
 return {changes,valid:fresh=>{const now=tx?(fresh?fresh.transactions.get(tx)||[]:j.operations.filter(p=>p.payload?.transactionId===tx).sort((a,b)=>a.payload.partIndex-b.payload.partIndex)):[op];return now.length===parts.length&&now.every((p,i)=>p===parts[i]&&JSON.stringify(wireOperation(p))===wires[i]);}};
}
function uniformFailure710(error){
 if(error?.code==='BUSINESS_RULE_REJECTED'&&error.message==='طريقة التوفير تخص صنف زي مخزنيًا مستقلاً.')return 'policy';
 if(error?.code==='DOMAIN_GUARD_NOT_PORTED'&&String(error.message).startsWith('حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: inventoryMovements292.'))return 'movement';
 return '';
}
function uniformOriginal710(changes,kind,userId){
 const audits=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.path.length===3&&c.beforeExists===false&&c.afterExists===true&&c.after?.kind==='inventoryManagement292'&&String(c.path[2]?.id)===String(c.after.id)).map(c=>c.after);
 if(!audits.length||audits.some(a=>String(a.userId)!==String(userId)))return false;
 if(kind==='policy'){
  const parents=audits.filter(a=>a.table==='schoolSupplies'&&String(a.recordId).startsWith('UNIFORM555-')&&a.after?.uniformGradeId571&&a.after.type==='uniform'&&!a.after.parentItemId&&['manufactured','readyPurchase'].includes(a.after.uniformSupplyMode671));
  return parents.some(a=>changes.some(c=>c.path?.[0]==='schoolSupplies'&&String(c.path[1]?.id)===String(a.recordId)))&&audits.every(a=>a.table==='schoolSupplies');
 }
 return changes.some(c=>c.path?.[0]==='inventoryMovements292'&&c.path.length===2&&c.beforeExists===false&&c.afterExists===true&&c.path[1]?.id===c.after?.id&&
  ['fabricPurchase697','readyUniformPurchase708','uniformBatch697','studentItemDelivery292','studentItemReturn292','goodsReceipt292'].includes(c.after.sourceType)&&audits.some(a=>a.table==='inventoryMovements292'&&a.recordId===c.after.id));
}
const gradeInputFailure=error=>error?.code==='RULE_WORK_BUDGET_EXCEEDED'&&error.message==='تجاوز التحقق حد العمل الآمن؛ العملية محفوظة ولم تُعتمد. مرحلة التحقق: input';
function gradeInputOriginal(changes,userId,fullAppend){
 const records=new Set(),audits=new Set();
 for(const c of changes){
  const p=c.path;
  if(p?.[0]!=='v12'||!p[2]?.id)return false;
  if(p[1]==='gradeSubmissions'){
   if((p.length===3&&!fullAppend(c,2))||(p.length>3&&p[3]==='id'))return false;
   records.add(String(p[2].id));
  }else if(p[1]==='operationLedger'&&fullAppend(c,2)){
   const a=c.after;
   if(a.kind!=='gradeWorkflow326'||a.table!=='v12.gradeSubmissions'||!a.recordId||String(a.userId)!==String(userId))return false;
   audits.add(String(a.recordId));
  }else return false;
 }
 return records.size>0&&records.size===audits.size&&[...records].every(id=>audits.has(id));
}
async function recoverRegistrationReplay709(j,send,mode='registration'){
 const grade=mode==='grade',uniform=mode==='uniform';
 const recovery=grade?'gradeInputRecovery':uniform?'uniformRecovery710':'registrationRecovery709',capability=grade?'gradeInputReplayVersion':uniform?'uniformReplay710Version':'registrationReplay709Version';
 const decisionMessage='للطالب قيد أو طلب تسجيل قائم.',auditMessage='سجل التدقيق لا يطابق هوية المنفذ أو بنيته.',proofs=[];
 for(const op of j.operations){
  if(op.status!=='Rejected'||op[recovery]||(grade?!gradeInputFailure(op.lastError):uniform?!uniformFailure710(op.lastError):op.lastError?.code!=='BUSINESS_RULE_REJECTED'||![decisionMessage,auditMessage].includes(op.lastError.message)))continue;
  const proof=await guardOriginals431(j,op);assertJournal(j);if(!proof||!proof.changes.length)continue;
  const fullAppend=(c,offset)=>c.path?.length===offset+1&&c.path[offset]&&typeof c.path[offset]==='object'&&c.beforeExists===false&&c.afterExists===true&&c.after&&String(c.path[offset].id)===String(c.after.id);
  if(grade){if(!gradeInputOriginal(proof.changes,j.userId,fullAppend))continue;}else if(uniform){if(!uniformOriginal710(proof.changes,uniformFailure710(op.lastError),j.userId))continue;}else if(op.lastError.message===decisionMessage){
   const decisions=proof.changes.filter(c=>c.path?.[0]==='yearTransitions'&&fullAppend(c,1));
   if(!decisions.length||decisions.some(c=>!String(c.after.id).startsWith('ADM688:')||String(c.after.approvedBy)!==String(j.userId))||proof.changes.some(c=>!decisions.includes(c)&&!(c.path?.length===1&&c.path[0]==='yearTransitions'&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&!c.after.length)))continue;
  }else{
   const audits=proof.changes.filter(c=>c.path?.[0]==='v6AuditLog'||c.path?.[0]==='v12'&&c.path[1]==='auditChain');
   const appends=audits.filter(c=>fullAppend(c,c.path[0]==='v12'?2:1));
   if(!appends.length||appends.some(c=>String(c.after.userId)!==String(j.userId)&&!(c.after.userId==null&&c.after.username==='system'))||audits.some(c=>!appends.includes(c)&&!(c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&!c.after.length)))continue;
   if(!proof.changes.some(c=>c.path?.[0]==='v12'&&['registrationRequests','yearClosings','yearReopenings'].includes(c.path[1])))continue;
  }
  proofs.push({op,proof});
 }
 if(!proofs.length)return 0;
 const health=await send({action:'health'});assertJournal(j);if(health?.runtime!=='ASP.NET Core'||health[capability]!==1)return 0;
 let recovered=0;
 for(const {op,proof}of proofs){
  const out=await send({action:'sync_status',operationIds:[op.operationId]});assertJournal(j);
  if(out?.ok!==true||String(out.schoolId)!==j.schoolId)throw sessionError();
  const matches=(out.operations||[]).filter(row=>row.operationId===op.operationId),row=matches.length===1?matches[0]:null;
  if(!proof.valid()||op.status!=='Rejected'||op[recovery]||!row||row.status!=='Failed'||row.phase!=='Failed'||row.revision!==0)continue;
  const expectedRetryable=grade?false:true;
  if(row.retryable!==expectedRetryable||row[capability]!==1||row.errorCode!==op.lastError?.code||row.message!==op.lastError?.message)continue;
  if(row.payloadHash!==op.payloadHash)throw Error('إيصال إعادة الفحص لا يطابق أصل العملية المحفوظ.');
  const priorStatus=op.status,priorError=op.lastError;
  // A grade receipt stays non-retryable. Its exact original can be
  // revalidated once, unlike a network retry that polls status again.
  op.status=grade?'Pending':'RetryWaiting';op.lastError=null;op[recovery]={at:new Date().toISOString(),previousError:clone(priorError)};
  try{await persist(j);}catch(error){op.status=priorStatus;op.lastError=priorError;delete op[recovery];throw error;}
  recovered++;
 }
 return recovered;
}
async function recoverYearAlias448(j,send){
 const message='إنشاء السنة لا يغير الدرجات أو قرارات اعتمادها أو هوياتها التاريخية.',candidates=j.operations.filter(op=>op.status==='Rejected'&&!op.yearProtectedRoleAliasRecovery448&&op.lastError?.code==='BUSINESS_RULE_REJECTED'&&op.lastError.message===message&&op.payload?.transactionId&&op.payload.commit===true);
 if(!candidates.length)return 0;
 const proofs=[];
 for(const op of candidates){
  const proof=await guardOriginals431(j,op);assertJournal(j);if(!proof)continue;
  const users=proof.changes.filter(c=>c.path?.[0]==='users'),role=users[0];
  if(users.length!==1||role.path.length!==3||!role.path[1]||typeof role.path[1]!=='object'||role.path[1].id==null||role.path[2]!=='role'||role.beforeExists!==true||role.afterExists!==true||role.before!=='مدير'||role.after!=='admin')continue;
  if(!proof.changes.some(c=>c.path?.[0]==='years'&&c.path.length===2&&c.beforeExists===false&&c.afterExists===true)||!proof.changes.some(c=>c.path?.[0]==='yearTransitions')||proof.changes.some(c=>['grades','monthlyAssessments'].includes(c.path?.[0])||c.path?.[0]==='v12'&&c.path[1]==='gradeSubmissions'))continue;
  proofs.push({op,proof});
 }
 if(!proofs.length)return 0;
 const health=await send({action:'health'});assertJournal(j);if(health?.runtime!=='ASP.NET Core'||health.yearProtectedRoleAlias448Version!==1)return 0;
 let recovered=0;
 for(const {op,proof}of proofs){
  const out=await send({action:'sync_status',operationIds:[op.operationId]});assertJournal(j);
  if(out?.ok!==true||String(out.schoolId)!==j.schoolId)throw sessionError();
  const matches=(out.operations||[]).filter(row=>row.operationId===op.operationId),row=matches.length===1?matches[0]:null;
  if(!proof.valid()||op.status!=='Rejected'||op.yearProtectedRoleAliasRecovery448||!row||row.status!=='Failed'||row.phase!=='Failed'||row.revision!==0||row.retryable!==true||row.yearProtectedRoleAlias448Version!==1||row.errorCode!==op.lastError?.code||row.message!==message)continue;
  if(row.payloadHash!==op.payloadHash)throw Error('إيصال إعادة فحص السنة لا يطابق أصل العملية المحفوظ.');
  const priorStatus=op.status,priorError=op.lastError;
  // This is permission to re-run the complete authoritative guard once, never
  // an ACK. Preserve the frozen originals and all existing Prepared receipts.
  op.status='RetryWaiting';op.lastError=null;op.yearProtectedRoleAliasRecovery448={at:new Date().toISOString(),previousError:clone(priorError)};
  try{await persist(j);}catch(error){op.status=priorStatus;op.lastError=priorError;delete op.yearProtectedRoleAliasRecovery448;throw error;}
  recovered++;
 }
 return recovered;
}
const definitionScopeMessage452='نطاق التحقق يحتاج ترحيل حارسه إلى استعلامات سجلات قبل هذه العملية؛ لم تُعتمد تغييرات ناقصة أو يُحمّل الأرشيف كاملًا.';
function definitionOnly452(changes){
 const selector=node=>node&&typeof node==='object'&&!Array.isArray(node)&&Object.keys(node).length===1&&Object.hasOwn(node,'id')&&(['string','number'].includes(typeof node.id))&&String(node.id).length>0&&String(node.id).length<=200&&(typeof node.id!=='number'||Number.isFinite(node.id));
 const definitions=new Set(),audits=[],ledgers=[];let archive=false;
 for(const c of changes){
  const p=c?.path;if(!Array.isArray(p)||p.length<2)return false;
  if(['classes','gradeLevels292'].includes(p[0])){if(!selector(p[1]))return false;definitions.add(p[0]+'|'+String(p[1].id));continue;}
  const row=c.after;if(c.beforeExists!==false||c.afterExists!==true||!row||typeof row!=='object'||Array.isArray(row)||!selector(p.at(-1))||String(row.id)!==String(p.at(-1).id))return false;
  if(p[0]==='v6AuditLog'&&p.length===2)continue;
  if(p[0]!=='v12'||p.length!==3)return false;
  if(p[1]==='auditChain')continue;
  if(p[1]==='operationLedger'&&row.kind==='academicStructure292'&&['classes','gradeLevels292'].includes(row.table)){ledgers.push(row);continue;}
  if(p[1]==='academicStructureAudit292'&&['classes','gradeLevels292'].includes(row.entity)){audits.push(row);if(['archiveClass','archiveGrade','deleteDefinition'].includes(row.action))archive=true;continue;}
  return false;
 }
 // These are new audited definition effects, never a permission to retry an
 // arbitrary scope failure. Keep each audit/ledger witness tied to its record.
 return definitions.size>0&&archive&&audits.every(a=>definitions.has(a.entity+'|'+String(a.recordId)))&&ledgers.every(l=>definitions.has(l.table+'|'+String(l.recordId))&&audits.some(a=>String(a.id)===String(l.id)&&a.entity===l.table&&a.action===l.action&&String(a.recordId)===String(l.recordId)&&D().equal(a.before,l.before)&&D().equal(a.after,l.after)));
}
async function recoverDefinitionScope452(j,send){
 const candidates=j.operations.filter(op=>op.status==='Rejected'&&op.lastError?.code==='VALIDATION_SCOPE_TOO_LARGE'&&op.lastError.message===definitionScopeMessage452&&op.payload?.transactionId&&op.payload.commit===true);
 if(!candidates.length)return 0;
 const scoped=()=>{assertJournal(j);const c=w.SchoolSyncProfileCore?.config?.(w.db);return !!c&&scope(j,c.endpoint,{schoolId:c.schoolId});},proofs=[];
 if(!scoped())throw sessionError();
 for(const op of candidates){
  const tx=op.payload.transactionId,parts=j.operations.filter(p=>p.payload?.transactionId===tx).sort((a,b)=>a.payload.partIndex-b.payload.partIndex),ids=parts.map(p=>p.operationId),groups=(j.groups||[]).filter(g=>g.transactionId===tx||g.operationIds?.some(id=>ids.includes(id)));
  if(ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length||ids.some(id=>j.operations.filter(p=>p.operationId===id).length!==1)||parts.some(p=>p.payload.step!=='Data'||p.payload.yearCloseTransactionId||p.yearCloseTransactionId)||groups.length!==1)continue;
  const group=groups[0],membership=JSON.stringify(group.operationIds);
  if(group.completed||group.kind!=='data'||group.transactionId!==tx||membership!==JSON.stringify(ids))continue;
  const proof=await guardOriginals431(j,op);if(!scoped())throw sessionError();if(!proof||!definitionOnly452(proof.changes))continue;
  proofs.push({op,valid:()=>proof.valid()&&j.groups.includes(group)&&!group.completed&&group.kind==='data'&&group.transactionId===tx&&JSON.stringify(group.operationIds)===membership&&ids.every(id=>j.operations.filter(p=>p.operationId===id).length===1)});
 }
 if(!proofs.length)return 0;
 const health=await send({action:'health'});if(!scoped())throw sessionError();if(health?.runtime!=='ASP.NET Core'||health.definitionScope452Version!==1)return 0;
 let recovered=0;
 for(const {op,valid}of proofs){
  const out=await send({action:'sync_status',operationIds:[op.operationId]});if(!scoped())throw sessionError();
  if(out?.ok!==true||String(out.schoolId)!==j.schoolId)throw sessionError();
  const matches=(out.operations||[]).filter(row=>row.operationId===op.operationId),row=matches.length===1?matches[0]:null;
  if(!valid()||op.status!=='Rejected'||op.lastError?.code!=='VALIDATION_SCOPE_TOO_LARGE'||op.lastError.message!==definitionScopeMessage452||!row)continue;
  const applied=row.status==='Applied'&&row.phase==='Applied'&&Number.isSafeInteger(row.revision)&&row.revision>0;
  if(!applied&&(op.definitionScopeRecovery452||row.status!=='Failed'||row.phase!=='Failed'||row.revision!==0||row.retryable!==false||row.definitionScope452Version!==1||row.errorCode!=='VALIDATION_SCOPE_TOO_LARGE'||row.message!==definitionScopeMessage452))continue;
  if(row.payloadHash!==op.payloadHash)throw Error('إيصال إعادة فحص التعريفات لا يطابق أصل العملية المحفوظ.');
  if(applied){await acceptAppliedStatus317(j,op,row);try{await persist(j);}catch(error){op.status='AppliedButAckLost';delete op.acknowledgedAt;throw error;}recovered++;continue;}
  const priorStatus=op.status,priorError=op.lastError;
  // The server lacks the rejected final part. Only this complete frozen local
  // graph authorizes one new validation; all IDs, hashes and ACKs stay intact.
  // Failed/revision0 is already verified, so use explicit revalidation Pending.
  // RetryWaiting would re-read this intentionally non-retryable old receipt.
  op.status='Pending';op.lastError=null;op.definitionScopeRecovery452={at:new Date().toISOString(),previousError:clone(priorError)};
  try{await persist(j);}catch(error){op.status=priorStatus;op.lastError=priorError;delete op.definitionScopeRecovery452;throw error;}
  recovered++;
 }
 return recovered;
}
const accountScopeChecks460=new WeakMap();
const accountScopeMessage460='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: initialization';
function accountChanges460(changes){
 if(!Array.isArray(changes)||!changes.length)return false;let account=false;
 const audits=new Set(['roleAudit','roleAudit250','roleAudit292','rolePermissionAudit292','operationLedger','auditChain','operationCount','schoolLicenseUsage']);
 for(const c of changes){const p=c?.path;
  if(!Array.isArray(p)||!p.length)return false;
  if(p[0]==='users'){
   const selector=p[1];if(p.length<2||!selector||typeof selector!=='object'||Array.isArray(selector)||Object.keys(selector).length!==1||!Object.hasOwn(selector,'id')||!['string','number'].includes(typeof selector.id)||String(selector.id)==='')return false;
   if(p.length===2&&(c.beforeExists!==true||c.afterExists!==true))return false;account=true;
  }else if(p[0]!=='v6AuditLog'&&!(p[0]==='v12'&&p.length>=2&&audits.has(p[1])))return false;
 }return account;
}
function guardianContactChanges460(changes){
 if(!Array.isArray(changes)||!changes.length)return false;
 const fields={users:new Set(['phone','mobile']),guardians:new Set(['phone','mobile','updatedAt','updatedBy']),students:new Set(['guardianPhone']),dataChangeRequests:new Set(['status','appliedAt','appliedBy','approvedBy','approvedByName','decidedAt'])};
 const requests=new Set(),guardians=new Set();let approved=false;
 const key=selector=>selector&&typeof selector==='object'&&!Array.isArray(selector)&&Object.keys(selector).length===1&&Object.hasOwn(selector,'id')&&['string','number'].includes(typeof selector.id)&&String(selector.id)!==''?String(selector.id):null;
 for(const c of changes){const p=c?.path;if(!Array.isArray(p)||!p.length)return false;
  if(p[0]==='v6AuditLog'||p[0]==='v12'&&['auditChain','readReceipts'].includes(p[1])){
   const offset=p[0]==='v12'?2:1,id=key(p[offset]),row=c.after;
   if(p.length!==offset+1||id===null||c.beforeExists!==false||c.afterExists!==true||!row||typeof row!=='object'||Array.isArray(row)||String(row.id)!==id)return false;
   continue;
  }
  const table=p[0]==='v12'?p[1]:p[0],offset=p[0]==='v12'?2:1,id=key(p[offset]),field=p[offset+1];
  if(!Object.hasOwn(fields,table)||(table==='dataChangeRequests')!==(p[0]==='v12')||p.length!==offset+2||id===null||!fields[table].has(field)||c.afterExists!==true)return false;
  if(table==='guardians')guardians.add(id);
  if(table==='dataChangeRequests'){requests.add(id);if(field==='status'){
   if(c.beforeExists!==true||!['pending','قيد المراجعة','بانتظار المراجعة'].includes(c.before)||!['approved','معتمد','موافق','مقبول'].includes(c.after))return false;
   approved=true;
  }}
 }
 return approved&&requests.size===1&&guardians.size===1;
}
const documentInputMessage717=accountScopeMessage460.replace(/initialization$/,'input');
function documentDecisionChanges717(changes,database){
 const requests=new Set(),students=new Set(),users=new Set(),places=[];
 const geography={countries:'country',governorates:'governorate',directorates:'district',uzlas:'subdistrict'};let approved=false;
 for(const c of changes){
  const p=c.path||[];
  if(p.length===2&&Object.hasOwn(geography,p[0])&&p[1]?.id!=null&&c.beforeExists===false&&String(c.after?.id)===String(p[1].id)){places.push([geography[p[0]],c.after.name]);continue;}
  if(p.length===3&&p[1]?.id!=null&&p[0]==='students'&&['portalDocuments313','updatedBy','updatedAt','name','fullName','phone','mobile','surname','address','country','governorate','district','subdistrict','residence','street','countryId','governorateId','directorateId','uzlaId','directorate','uzla','districtId','uzlahId','addressDetails'].includes(p[2])){students.add(String(p[1].id));continue;}
  if(p.length===3&&p[1]?.id!=null&&p[0]==='users'&&['name','fullName','phone','mobile'].includes(p[2])){users.add(String(p[1].id));continue;}
  if(p.length!==4||p[0]!=='v12'||p[1]!=='dataChangeRequests'||p[2]?.id==null||!['status','appliedAt','appliedBy','approvedBy','approvedByName','decidedAt','field','fieldCode','targetId','targetType','previousValue','requestedValue'].includes(p[3]))return false;
  requests.add(String(p[2].id));
  if(p[3]==='status')approved=['معتمد','approved','موافق','مقبول'].includes(c.after);
 }
 if(!approved||requests.size!==1)return false;
 const request=database?.v12?.dataChangeRequests?.find(r=>requests.has(String(r.id)));
 if(request?.targetType!=='student'||!request.attachments?.length||!['attachments','fullAddress','name','phone','surname','address','country','governorate','district','subdistrict','residence','street'].includes(request.fieldCode))return false;
 if(places.some(([field,name])=>request.fieldCode!=='fullAddress'||String(request.addressValues?.[field]||'').trim()!==name))return false;
 const pupil=String(request.targetId||request.studentId);
 return [...students].every(id=>id===pupil)&&[...users].every(id=>database.users?.some(u=>String(u.id)===id&&String(u.studentId)===pupil));
}
async function recoverAccountScope460(j,send){
 const candidate=op=>op.status==='Rejected'&&op.action==='Update'&&!op.accountScopeRecovery460&&op.lastError?.code==='RULE_MEMORY_BUDGET_EXCEEDED'&&[accountScopeMessage460,documentInputMessage717].includes(op.lastError.message);
 const candidates=j.operations.filter(candidate);if(!candidates.length)return 0;
 assertJournal(j);const workspace=w.db,identity=JSON.stringify([j.endpoint,j.schoolId,j.userId,j.deviceId]);
 const scoped=()=>{const c=w.SchoolSyncProfileCore?.config?.(w.db);return w.db===workspace&&w.db?._localSyncAck317===j&&String(w.currentUser?.id||'')===j.userId&&identity===JSON.stringify([j.endpoint,j.schoolId,j.userId,j.deviceId])&&!!c&&scope(j,c.endpoint,{schoolId:c.schoolId});};
 const assertScope=()=>{assertJournal(j);if(!scoped())throw sessionError();};assertScope();
 const signature=candidates.map(op=>[op.operationId,op.payloadHash,op.lastAttemptAt].join('|')).join(';'),prior=accountScopeChecks460.get(j);
 if(prior?.signature===signature&&Date.now()-prior.at<120000)return 0;
 const health=await send({action:'health'});assertScope();
 if(health?.ok!==true||health.runtime!=='ASP.NET Core'||(health.accountScope460Version!==1&&health.guardianContactScope460Version!==1&&health.studentDocumentDecision717Version!==1)){accountScopeChecks460.set(j,{signature,at:Date.now()});return 0;}
 const verified=[];
 for(const op of candidates){
  if(op.yearCloseTransactionId||op.payload?.yearCloseTransactionId)continue;
  let proof;try{proof=await guardOriginals431(j,op);}catch(error){assertScope();announce('تعذر التحقق من أصل عملية حساب محفوظة؛ بقيت مرفوضة للمراجعة وتستمر العمليات المستقلة.');continue;}
  assertScope();if(!proof)continue;
  const capability=op.lastError.message===documentInputMessage717?(documentDecisionChanges717(proof.changes,workspace)?'studentDocumentDecision717Version':null):guardianContactChanges460(proof.changes)?'guardianContactScope460Version':accountChanges460(proof.changes)?'accountScope460Version':null;
  if(!capability||health[capability]!==1)continue;
  const tx=op.payload?.transactionId,parts=tx?j.operations.filter(p=>p.payload?.transactionId===tx).sort((a,b)=>a.payload.partIndex-b.payload.partIndex):[op],ids=parts.map(p=>p.operationId);
  const related=()=>j.groups.filter(g=>tx&&g.transactionId===tx||g.operationIds?.some(id=>ids.includes(id))),groups=related();
  if(groups.length!==1||groups[0].completed||groups[0].kind!=='data'||(tx?groups[0].transactionId!==tx:!!groups[0].transactionId)||parts.some(p=>p.yearCloseTransactionId||p.payload?.yearCloseTransactionId))continue;
  const group=groups[0];
  if(ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length||ids.length!==group.operationIds.length||ids.some((id,i)=>group.operationIds[i]!==id||j.operations.filter(p=>p.operationId===id).length!==1))continue;
  const groupImage=JSON.stringify([group.id,group.kind,group.transactionId,group.operationIds,group.changes]);
  // Status changes belong to recovery; the immutable wire, scope and complete
  // group proof must remain true independently across every durable save.
  const stable=()=>{try{return scoped()&&proof.valid()&&j.groups.includes(group)&&!group.completed&&related().length===1&&JSON.stringify([group.id,group.kind,group.transactionId,group.operationIds,group.changes])===groupImage&&parts.every((p,i)=>j.operations.includes(p)&&j.operations.filter(x=>x.operationId===ids[i]).length===1&&!p.yearCloseTransactionId&&!p.payload?.yearCloseTransactionId);}catch{return false;}};
  verified.push({op,stable,capability,eligible:()=>stable()&&candidate(op)});
 }
 const recovered=[],applied=[];
 for(let at=0;at<verified.length;at+=50){
  const selected=verified.slice(at,at+50),out=await send({action:'sync_status',operationIds:selected.map(v=>v.op.operationId)});assertScope();
  if(out?.ok!==true||String(out.schoolId)!==j.schoolId)throw sessionError();
  for(const item of selected){const {op,eligible}=item,matches=(out.operations||[]).filter(row=>row.operationId===op.operationId),row=matches.length===1?matches[0]:null;
   if(!eligible()||!row)continue;
   if(row.payloadHash!==op.payloadHash){announce('إقرار حالة الحساب لا يطابق بصمة أصله؛ بقيت العملية للمراجعة دون تغيير.');continue;}
   if(row.status==='Applied'&&row.phase==='Applied'&&Number.isSafeInteger(row.revision)&&row.revision>0){applied.push({...item,row});continue;}
   if(row.status!=='Failed'||row.phase!=='Failed'||row.revision!==0||row[item.capability]!==1||row.errorCode!=='RULE_MEMORY_BUDGET_EXCEEDED'||row.message!==op.lastError.message)continue;
   recovered.push(item);
  }
 }
 const fields=['status','lastError','accountScopeRecovery460','receivedByServer','serverRevision','serverPhase','acknowledgedAt'],staged=new Set();let announced=false;
 const metadata=op=>fields.map(key=>({key,exists:Object.hasOwn(op,key),value:clone(op[key])}));
 const own=item=>{item.owned=JSON.stringify(metadata(item.op));};
 const begin=(item,kind)=>{item.kind=kind;item.original=metadata(item.op);item.wire=JSON.stringify(wireOperation(item.op));staged.add(item);};
 const restore=item=>{
  // A duplicate created during a save can copy our transient ACK metadata.
  // Clear that copied metadata only for the exact same original and state.
  const copies=j.operations.filter(op=>op!==item.op&&JSON.stringify(wireOperation(op))===item.wire&&JSON.stringify(metadata(op))===item.owned);
  for(const op of [item.op,...copies])for(const field of item.original){if(field.exists)op[field.key]=clone(field.value);else delete op[field.key];}
  staged.delete(item);
 };
 const prune=()=>{
  const sameScope=scoped();let changed=false;
  for(const item of [...staged])if(!sameScope||!item.stable()||JSON.stringify(metadata(item.op))!==item.owned){restore(item);changed=true;}
  if(changed&&!announced){announced=true;announce('تغير أصل عملية الحساب أو ارتباطها أثناء الحفظ؛ أعيدت إلى الرفض للمراجعة وتستمر العمليات المستقلة.');}
  if(!sameScope)throw sessionError();return changed;
 };
 // Every corrective save is checked too. Each failed proof leaves this set,
 // so a concurrent mutation cannot create an unbounded retry of local writes.
 const saveStable=async()=>{await persist(j);while(prune())await persist(j);};
 const lost=item=>{const {op,row}=item;op.status='AppliedButAckLost';op.receivedByServer=true;op.serverRevision=row.revision;op.serverPhase=row.phase;delete op.acknowledgedAt;own(item);};
 try{
  for(const item of recovered.filter(item=>item.eligible())){begin(item,'retry');item.op.status='Pending';item.op.lastError=null;item.op.accountScopeRecovery460={at:new Date().toISOString(),previousError:clone(item.original.find(f=>f.key==='lastError').value)};own(item);}
  if(staged.size){await saveStable();for(const item of staged)item.retrySaved=true;}
  // Recheck after the preceding marker save before trusting any Applied row.
  for(const item of applied.filter(item=>item.eligible())){begin(item,'applied');lost(item);}
  if([...staged].some(item=>item.kind==='applied')){
   await saveStable();
   for(const item of staged)if(item.kind==='applied'){item.op.status='Acknowledged';item.op.acknowledgedAt=new Date().toISOString();item.op.lastError=null;own(item);}
   if([...staged].some(item=>item.kind==='applied'))await saveStable();
  }
 }catch(error){
  let correction=false;try{correction=prune();}catch{correction=true;}
  for(const item of [...staged]){
   if(item.kind==='retry'&&!item.retrySaved){restore(item);correction=true;}
   else if(item.kind==='applied'){lost(item);correction=true;}
  }
  // A failed final ACK save retains the proved receipt for stable originals.
  // Changed originals regain only their pre-recovery metadata, never a new ID.
  if(correction&&scoped())try{await saveStable();}catch{try{prune();}catch{}error.accountScopeCorrectionFailed460=true;}
  throw error;
 }
 accountScopeChecks460.set(j,{signature,at:Date.now()});return staged.size;
}
async function recoverGuardRejections346(j,send){
 const aliasRecovered448=await recoverRegistrationReplay709(j,send)+await recoverRegistrationReplay709(j,send,'uniform')+await recoverRegistrationReplay709(j,send,'grade')+await recoverYearAlias448(j,send)+await recoverDefinitionScope452(j,send)+await recoverAccountScope460(j,send);
 const importProofs431=new Map();
 for(const o of j.operations){
  if(o.status!=='Rejected'||o.gradePartitionRecovery431||o.lastError?.code!=='RULE_MEMORY_BUDGET_EXCEEDED'||o.lastError.message!=='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: grades')continue;
  const proof=await guardOriginals431(j,o);if(!proof)continue;
  const cycles=proof.changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='gradeSubmissions'&&c.path.length===3&&c.beforeExists===false&&c.afterExists===true&&c.after?.approvalSource==='manager_import387'&&c.after.status==='approved'&&c.after.studentId!=null);
  if(cycles.length>=128&&new Set(cycles.map(c=>String(c.after.studentId))).size>1&&proof.changes.every(c=>['grades','monthlyAssessments'].includes(c.path?.[0])||c.path?.[0]==='v12'&&['gradeSubmissions','operationLedger'].includes(c.path[1])))importProofs431.set(o,proof);
 }
 const importPartition431=o=>importProofs431.has(o)&&importProofs431.get(o).valid();
 const documentProofs431=new Map(),documentRoots431=['purchaseReturns','studentInvoiceReturns','stockTransfers'];
 for(const o of j.operations){
  if(o.status!=='Rejected'||o.financialDocumentRecovery431||o.lastError?.code!=='DOMAIN_GUARD_NOT_PORTED')continue;
  const root431=documentRoots431.find(table=>o.lastError.message==='حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: '+table+'.');if(!root431)continue;
  const proof=await guardOriginals431(j,o);if(!proof)continue;
  if(proof.changes.some(c=>c.path?.[0]===root431&&c.path.length===2&&c.beforeExists===false&&c.afterExists===true&&c.after&&typeof c.after==='object'&&!Array.isArray(c.after))&&proof.changes.every(c=>['purchaseReturns','studentInvoiceReturns','stockTransfers','invoices','bookPurchases','purchaseInvoices','financialVouchers','payments','expenses','salaryTransactions','transportAssignments','v6AuditLog'].includes(c.path?.[0])||c.path?.[0]==='v12'&&['journalEntries','journalLines','operationLedger','notifications','auditChain','operationCount','schoolLicenseUsage'].includes(c.path[1])))documentProofs431.set(o,proof);
 }
 const document431=o=>documentProofs431.has(o)&&documentProofs431.get(o).valid();
 const admissionProofs431=new Map();
 for(const o of j.operations){
  if(o.status!=='Rejected'||o.admissionIdentityRecovery431||o.lastError?.code!=='BUSINESS_RULE_REJECTED'||o.lastError.message!=='حدد جنس الطالب قبل توزيعه حسب سياسة الطلاب.')continue;
  const proof=await guardOriginals431(j,o);if(!proof)continue;
  const approval=proof.changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='registrationRequests'&&(c.path.length===4&&c.path[3]==='status'&&c.before==='pending'&&c.after==='approved'||c.path.length===3&&c.before?.status==='pending'&&c.after?.status==='approved'&&c.before.source!=='management'));
  if(approval&&proof.changes.some(c=>c.path?.[0]==='enrollments'&&c.path.length===2&&c.beforeExists===false&&c.afterExists===true)&&proof.changes.every(c=>['enrollments','invoices','payments','financialVouchers','v6AuditLog'].includes(c.path?.[0])||c.path?.[0]==='v12'&&['registrationRequests','journalEntries','journalLines','operationLedger','notifications','auditChain','installmentPlans'].includes(c.path[1])))admissionProofs431.set(o,proof);
 }
 const admission431=o=>admissionProofs431.has(o)&&admissionProofs431.get(o).valid();
 const yearProofs431=new Map(),yearPhases431=['initialization','year-create-copy','year-create-readiness','year-create-results','year-create-replay','year-create-compare','year-create-structure','year-create-notifications','year-close-readiness','year-close-copy','year-close-replay','year-close-aliases','year-close-compare','year-close-preview','year-close-balances','year-close-inventory','year-close-preview-balances','year-close-preview-inventory','year-close-snapshot','year-close-valuations','year-close-engine','year-close-opening-links','year-close-journal','year-close-activate','year-close-structure'];
 for(const o of j.operations){
  if(o.status!=='Rejected'||o.yearReplayRecovery431||o.lastError?.code!=='RULE_MEMORY_BUDGET_EXCEEDED'||!yearPhases431.some(phase=>o.lastError.message==='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: '+phase))continue;
  // A cheap negative hint avoids decoding unrelated initial grade failures.
  // Only the complete wire proof below can positively authorize recovery.
  if(o.lastError.message.endsWith(': initialization')&&!j.operations.some(p=>(o.payload?.transactionId?p.payload?.transactionId===o.payload.transactionId:p===o)&&(['yearSnapshots','yearTransitions'].includes(p.entityType)||Array.isArray(p.payload?.changes)&&p.payload.changes.some(c=>c.path?.[0]==='years'||c.path?.[0]==='v12'&&['yearClosings','yearReopenings'].includes(c.path[1])))))continue;
  const proof=await guardOriginals431(j,o);if(!proof||!proof.changes.length)continue;
  const close=proof.changes.some(c=>c.path?.[0]==='v12'&&['yearClosings','yearReopenings'].includes(c.path[1])&&c.ensureCollection!==true&&(c.path.length>2||!Array.isArray(c.after)||c.after.length>0)),create=proof.changes.some(c=>['yearSnapshots','yearTransitions'].includes(c.path?.[0])&&c.ensureCollection!==true)&&proof.changes.some(c=>c.path?.[0]==='years');
  const allowed=new Set(close?['years','financialYears','classes','gradeLevels292','academicStages292','terms','classSubjects','classCurricula','settings','openingBalances','invoices','bookPurchases','purchaseInvoices','purchaseReturns','studentInvoiceReturns','financialVouchers','payments','expenses','salaryTransactions','v6AuditLog','v6StudentClassSnapshot']:['years','financialYears','classes','gradeLevels292','academicStages292','terms','classSubjects','classCurricula','settings','enrollments','students','grades','monthlyAssessments','yearSnapshots','yearTransitions','classFees','feePlans','feeRangePlans','staffYears','timetable','teacherAssignments','teacherClassAssignments','schoolBooks','subjects','v6AuditLog','v6StudentClassSnapshot']);
  if((close||create)&&proof.changes.every(c=>c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0&&c.path?.every(p=>typeof p==='string')||allowed.has(c.path?.[0])||c.path?.[0]==='v12'&&['yearClosings','yearClosingReports','yearReopenings','inventoryCarryForwards','journalEntries','journalLines','operationLedger','notifications','auditChain','gradeSubmissions','operationCount','schoolLicenseUsage','academicStructureAudit292'].includes(c.path[1])))yearProofs431.set(o,proof);
 }
 const yearReplay431=o=>yearProofs431.has(o)&&yearProofs431.get(o).valid();
 const publication425=o=>{
  if(o.publicationRecovery425||o.lastError?.code!=='RULE_MEMORY_BUDGET_EXCEEDED'||!['initialization','infrastructure','financial','grades','output'].some(phase=>o.lastError.message==='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: '+phase))return false;
  let parts=[o];if(o.payload?.transactionId){parts=j.operations.filter(p=>p.payload?.transactionId===o.payload.transactionId).sort((a,b)=>a.payload.partIndex-b.payload.partIndex);if(o.payload.commit!==true||parts.length!==o.payload.partCount||parts.at(-1)!==o||parts.some((p,i)=>p.payload.partIndex!==i||p.payload.partCount!==parts.length||p.payload.commit!==(i===parts.length-1)))return false;}
  if(parts.some(p=>!Array.isArray(p.payload?.changes)))return false;const changes=parts.flatMap(p=>p.payload.changes);
  return changes.some(c=>c.path?.[1]==='gradeSubmissions'&&(c.path.length===3?c.before?.status==='approved'&&c.after?.status==='published':c.path.at(-1)==='status'&&c.before==='approved'&&c.after==='published'))&&changes.every(c=>c.path?.[0]==='v12'&&(c.path[1]==='gradeSubmissions'&&c.path.length>=3&&(c.path.length===3||['status','published','publishedAt','publishedBy','publishedByName','publishedBatchId336','updatedAt','workflowRevision326'].includes(c.path[3]))||c.path[1]==='operationLedger'&&c.path.length===3&&c.beforeExists===false&&c.afterExists===true&&c.after?.kind==='gradeWorkflow326'&&c.after?.action==='publish'));
 };
 const registration402=o=>{
  if(o.registrationBatchRecovery402||o.lastError?.code!=='RULE_MEMORY_BUDGET_EXCEEDED'||o.lastError.message!=='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: initialization')return false;
  let parts=[o];const transaction=o.payload?.transactionId;
  if(transaction){
   if(o.payload.commit!==true||!Number.isSafeInteger(o.payload.partCount)||o.payload.partCount<1)return false;
   parts=j.operations.filter(p=>p.payload?.transactionId===transaction).sort((a,b)=>a.payload.partIndex-b.payload.partIndex);
   if(parts.length!==o.payload.partCount||parts.some((p,i)=>p.payload.partCount!==parts.length||p.payload.partIndex!==i||p.payload.commit!==(i===parts.length-1))||parts.at(-1)!==o)return false;
  }
  if(parts.some(p=>!Array.isArray(p.payload?.changes)))return false;
  const changes=parts.flatMap(p=>p.payload.changes);
  return changes.some(c=>c.path?.length===3&&c.path[0]==='v12'&&c.path[1]==='registrationRequests'&&c.beforeExists===false&&c.afterExists===true&&c.after?.source==='management'&&c.after.status==='approved')&&changes.every(c=>['students','enrollments','invoices','users','v6AuditLog'].includes(c.path?.[0])||c.path?.[0]==='v12'&&['registrationRequests','studentStatusHistory','journalEntries','journalLines','notifications','operationLedger','installmentPlans','auditChain'].includes(c.path[1]));
 };
 const academic401=o=>!o.academicRecovery401&&o.lastError?.code==='RULE_MEMORY_BUDGET_EXCEEDED'&&o.lastError.message==='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: initialization'&&Array.isArray(o.payload?.changes)&&o.payload.changes.some(c=>['classSubjects','classCurricula','staffYears','timetable','subjects','classes','gradeLevels292','periodTimes'].includes(c.path?.[0]))&&o.payload.changes.every(c=>['classSubjects','classCurricula','staffYears','timetable','subjects','classes','gradeLevels292','periodTimes','v6AuditLog'].includes(c.path?.[0])||c.path?.[0]==='v12'&&['auditChain','operationLedger','academicStructureAudit292','notifications'].includes(c.path[1]));
 const registration395=o=>!o.registrationRecovery395&&o.lastError?.code==='RULE_MEMORY_BUDGET_EXCEEDED'&&o.lastError.message==='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: initialization'&&Array.isArray(o.payload?.changes)&&o.payload.changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='registrationPeriods')&&o.payload.changes.every(c=>['users','v6AuditLog'].includes(c.path?.[0])||c.path?.[0]==='v12'&&['registrationPeriods','operationLedger','notifications','auditChain'].includes(c.path[1]));
 const emptyBranchInit405=o=>!o.emptyBranchInitRecovery405&&o.lastError?.code==='DOMAIN_GUARD_NOT_PORTED'&&o.lastError.message==='حارس هذا النوع من السجلات لم يكتمل بعد؛ العملية المحلية محفوظة: branches.'&&Array.isArray(o.payload?.changes)&&o.payload.changes.length===1&&o.payload.changes[0].path?.length===1&&o.payload.changes[0].path[0]==='branches'&&o.payload.changes[0].beforeExists===false&&o.payload.changes[0].afterExists===true&&Array.isArray(o.payload.changes[0].after)&&o.payload.changes[0].after.length===0;
 const invoiceMemory405=o=>{
 if(o.invoiceFeeRecovery405||o.lastError?.code!=='RULE_MEMORY_BUDGET_EXCEEDED'||o.lastError?.message!=='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: financial')return false;
 const changes=o.payload?.changes;if(!Array.isArray(changes)||changes.length<1||changes.length>240)return false;
 let invoice=false;
 for(const c of changes){const p=c?.path||[];
  if(p[0]==='invoices'&&p.length===2&&p[1]?.id!=null&&c.beforeExists===false&&c.afterExists===true&&c.after?.id!=null&&String(p[1].id)===String(c.after.id)&&Array.isArray(c.after.items)&&c.after.items.length&&c.after.items.every(line=>line&&line.type==='fee')){invoice=true;continue;}
  if(p[0]==='v12'&&p.length===3&&['journalEntries','journalLines'].includes(p[1])&&c.beforeExists===false&&c.afterExists===true)continue;
  if((p.length===1&&p[0]==='invoices'||p.length===2&&p[0]==='v12'&&['journalEntries','journalLines'].includes(p[1]))&&c.beforeExists===false&&Array.isArray(c.after)&&c.after.length===0)continue;
  return false;
 }return invoice;
 };
 const financialMemory423=(o,payments424=false)=>{
  if(o.invoiceFeeRecovery405||o.lastError?.code!=='RULE_MEMORY_BUDGET_EXCEEDED'||o.lastError.message!=='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: financial')return false;
  const tx=o.payload?.transactionId,parts=tx?j.operations.filter(p=>p.payload?.transactionId===tx):[o];
  if(tx&&(parts.length!==o.payload.partCount||parts.some((p,i)=>p.payload.partCount!==parts.length||p.payload.partIndex!==i||p.payload.commit!==(i===parts.length-1))))return false;
  let money=false;
  for(const part of parts){if(!Array.isArray(part.payload?.changes))return false;for(const c of part.payload.changes){const p=c.path||[],r=p[0];
   if(['invoices','financialVouchers','payments','expenses','salaryTransactions','bookPurchases'].includes(r)){money=true;continue;}
   if(payments424&&r==='v12'&&p[1]==='onlinePaymentRequests'){money=true;continue;}
   if(r==='v6AuditLog'||r==='users'&&p.length===3&&p[1]?.id!=null&&p[2]==='role'||r==='v12'&&['auditChain','notifications','operationLedger','journalEntries','journalLines','installmentPlans','operationCount','schoolLicenseUsage'].includes(p[1]))continue;
   return false;
  }}return money;
 };
 const payment393=o=>!o.paymentExtraRecovery393&&o.lastError?.code==='BUSINESS_RULE_REJECTED'&&o.lastError?.message==='تعريف رسم الفاتورة غير موجود.';
 const memory365=o=>o.lastError?.code==='RULE_MEMORY_BUDGET_EXCEEDED'&&o.lastError?.message==='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: grades'&&!o.memoryRecovery365;
 const memory393=o=>!o.gradeImportRecovery393&&o.lastError?.code==='RULE_MEMORY_BUDGET_EXCEEDED'&&o.lastError?.message==='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: grades'&&Array.isArray(o.payload?.changes)&&o.payload.changes.some(c=>['grades','monthlyAssessments'].includes(c.path?.[0])||c.path?.[0]==='v12'&&['gradeSubmissions','operationLedger'].includes(c.path[1]));
 const gradeOnly369=o=>Array.isArray(o.payload?.changes)&&o.payload.changes.length>0&&o.payload.changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='gradeSubmissions')&&o.payload.changes.every(c=>c.path?.[0]==='v12'&&(c.path[1]==='gradeSubmissions'||c.path[1]==='operationLedger'&&c.path.length===3&&c.after?.kind==='gradeWorkflow326'));
 const memory369=o=>!o.memoryRecovery369&&gradeOnly369(o)&&o.lastError?.code==='RULE_MEMORY_BUDGET_EXCEEDED'&&['infrastructure','financial'].some(phase=>o.lastError.message==='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: '+phase);
 const memory374=o=>!o.memoryRecovery374&&gradeOnly369(o)&&o.lastError?.code==='RULE_MEMORY_BUDGET_EXCEEDED'&&['initialization','infrastructure','financial','grades','output'].some(phase=>o.lastError.message==='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: '+phase);
 const workflow369=o=>!o.workflowRecovery369&&gradeOnly369(o)&&o.lastError?.code==='BUSINESS_RULE_REJECTED'&&o.lastError.message==='انتقال دورة الدرجات غير صالح؛ اتبع التدقيق ثم الاعتماد ثم النشر.';
  const yearLifecycle391=o=>o.payload?.changes?.some(c=>c.path?.[0]==='v12'&&['yearClosings','yearReopenings'].includes(c.path[1]));
  const yearBudget389=o=>!o.yearBudgetRecovery389&&o.lastError?.code==='PAGED_BOOTSTRAP_REQUIRED'&&o.lastError.message==='نسخة المدرسة أكبر من ميزانية التنزيل الكامل أو حجمها غير مثبت. يلزم عميل تنزيل السجلات على صفحات؛ لم تُحذف البيانات.'&&Array.isArray(o.payload?.changes)&&o.payload.changes.some(c=>['yearSnapshots','yearTransitions'].includes(c.path?.[0])||c.path?.[0]==='v12'&&['yearClosings','yearReopenings'].includes(c.path[1]))&&(o.payload.transactionId?o.payload.commit===true:true);
 const bookIdentity429=o=>{
  if(o.bookIdentityRecovery429||o.lastError?.code!=='BUSINESS_RULE_REJECTED'||o.lastError.message!=='منفذ أو هوية توزيع الكتاب غير صالح.')return false;
  const tx=o.payload?.transactionId,parts=tx?j.operations.filter(p=>p.payload?.transactionId===tx):[o];
  if(tx&&(parts.length!==o.payload.partCount||parts.some((p,i)=>p.payload.partCount!==parts.length||p.payload.partIndex!==i||p.payload.commit!==(i===parts.length-1))))return false;
  return parts.some(part=>part.payload?.changes?.some(c=>c.path?.[0]==='bookDistributions'&&/^[A-Za-z0-9_-]{1,3}$/.test(String(c.path?.[1]?.id??c.after?.id??''))));
 };
 const encodedBook431=o=>{
  if(o.encodedBookRecovery431||o.lastError?.code!=='BUSINESS_RULE_REJECTED'||o.lastError.message!=='منفذ أو هوية توزيع الكتاب غير صالح.')return false;
  let parts=[o];const tx=o.payload?.transactionId;if(tx){parts=j.operations.filter(p=>p.payload?.transactionId===tx).sort((a,b)=>a.payload.partIndex-b.payload.partIndex);if(o.payload.commit!==true||!Number.isSafeInteger(o.payload.partCount)||parts.length!==o.payload.partCount||parts.at(-1)!==o||parts.some((p,i)=>p.payload.partIndex!==i||p.payload.partCount!==parts.length||p.payload.commit!==(i===parts.length-1)))return false;}
  if(parts.some(p=>!Array.isArray(p.payload?.changes)))return false;const changes=parts.flatMap(p=>p.payload.changes);
  return changes.some(c=>{const id=String(c.path?.[1]?.id??c.after?.id??'');return c.path?.[0]==='bookDistributions'&&id.includes('%')&&id.length<=200&&/^(?:[A-Za-z0-9_-]|%[0-9A-F]{2})+$/.test(id);})&&changes.every(c=>c.path?.[0]==='bookDistributions'||c.path?.[0]==='v6AuditLog'||c.path?.[0]==='v12'&&['journalEntries','journalLines','operationLedger','notifications','auditChain'].includes(c.path[1]));
 };
 const financialReplay431=o=>{
  if(o.financialReplayRecovery431)return false;
  const memory=o.lastError?.code==='RULE_MEMORY_BUDGET_EXCEEDED'&&o.lastError.message==='تجاوزت قراءة بيانات الحساب أو التحقق ميزانية الذاكرة الآمنة؛ لم تُعتمد عملية. مرحلة التحقق: infrastructure',year=o.lastError?.code==='BUSINESS_RULE_REJECTED'&&o.lastError.message==='قيد الشريك لا يطابق العملية: yearId';
  if(!memory&&!year)return false;
  let parts=[o];const tx=o.payload?.transactionId;
  if(tx){parts=j.operations.filter(p=>p.payload?.transactionId===tx).sort((a,b)=>a.payload.partIndex-b.payload.partIndex);if(o.payload.commit!==true||!Number.isSafeInteger(o.payload.partCount)||parts.length!==o.payload.partCount||parts.at(-1)!==o||parts.some((p,i)=>p.payload.partIndex!==i||p.payload.partCount!==parts.length||p.payload.commit!==(i===parts.length-1)))return false;}
  if(parts.some(p=>!Array.isArray(p.payload?.changes)))return false;const changes=parts.flatMap(p=>p.payload.changes);if(!changes.length)return false;
  const ledger=c=>c.path?.[0]==='v12'&&c.path[1]==='ledger250';
  if(!changes.some(c=>ledger(c)&&(memory||['contributions','distributions'].includes(c.path[2]))))return false;
  return changes.every(c=>['financialAccounts','currencies','v6AuditLog'].includes(c.path?.[0])||c.path?.[0]==='settings'&&['baseCurrency','currency','legacyCurrency'].includes(c.path[1])||c.path?.[0]==='v12'&&['accounts','ledger250','accountConsolidationLog','journalEntries','journalLines','operationLedger','auditChain','notifications'].includes(c.path[1]));
 };
 // 514: recheck only the immutable original that the previous epoch guard
 // rejected. A versioned authenticated server receipt is required; no local
 // activation, counter rewrite, cancellation or acknowledgment is performed.
 const licenseScope514=o=>!o.licenseScopeRecovery514&&o.lastError?.code==='LICENSE_EPOCH_GUARD_REQUIRED'&&o.lastError.message==='تغيير هوية فترة الترخيص يحتاج خدمة التفعيل المعتمدة؛ لم يدمج مع عدادات مدرسة أخرى.'&&Array.isArray(o.payload?.changes)&&o.payload.changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='schoolLicenseUsage');
 const candidates=j.operations.filter(o=>o.status==='Rejected'&&(licenseScope514(o)||validationRetryCode338(o.lastError?.code)||importPartition431(o)||yearReplay431(o)||encodedBook431(o)||financialReplay431(o)||bookIdentity429(o)||publication425(o)||memory365(o)||memory369(o)||memory374(o)||memory393(o)||invoiceMemory405(o)||financialMemory423(o,true)||emptyBranchInit405(o)||registration395(o)||academic401(o)||registration402(o)||yearBudget389(o)));if(!candidates.length)return aliasRecovered448;
 assertJournal(j);const signature=candidates.map(o=>[o.operationId,o.payloadHash,o.lastAttemptAt,o.lastError?.code].join('|')).join(';'),prior=guardChecks346.get(j);
 if(prior?.signature===signature&&Date.now()-prior.at<120000)return aliasRecovered448;
 const health=await send({action:'health'});assertJournal(j);const supabaseApplied422=health?.runtime==='Supabase Edge Functions'&&health.deltaRuleInput422Version===1;if((health?.runtime!=='ASP.NET Core'&&!supabaseApplied422)||Number(health.financialContracts346Version)!==1)return aliasRecovered448;
 const recovered=[],applied=[];
 for(let at=0;at<candidates.length;at+=50){const selected=candidates.slice(at,at+50),out=await send({action:'sync_status',operationIds:selected.map(o=>o.operationId)});assertJournal(j);
  if(out?.ok!==true||String(out.schoolId)!==j.schoolId)throw sessionError();
  for(const op of selected){const matches=(out.operations||[]).filter(r=>r.operationId===op.operationId),row=matches.length===1?matches[0]:null;
   if(op.status!=='Rejected'||!row)continue;
   const accepted=row.status==='Applied'&&row.phase==='Applied'&&Number.isSafeInteger(row.revision)&&row.revision>0;
   if(supabaseApplied422&&!accepted)continue; // Supabase recovery accepts actual ACKs only; it never retries an unverified rejection.
   const schoolRetry692=row.schoolGuard692Version===1&&!op.schoolRecovery692&&row.errorCode===op.lastError?.code&&row.message===op.lastError?.message&&op.payload?.changes?.some(c=>['staffAttendance','staffAttendanceDays','staffDeductions','examSeats'].includes(c.path?.[0])||c.after?.action==='postStaffAttendanceDay'||c.after?.action==='saveStaffAttendanceDay');
   if(!accepted&&row.schoolGuard692Version===1&&!schoolRetry692)continue;
   const licenseRetry514=licenseScope514(op)&&health.emptyLicenseBinding514Version===1&&row.emptyLicenseBinding514Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const importRetry431=importPartition431(op)&&health.gradeImportPartition431Version===1&&row.gradeImportPartition431Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
     const documentRetry431=document431(op)&&health.financialDocument431Version===1&&row.financialDocument431Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
     const admissionRetry431=admission431(op)&&health.admissionIdentity431Version===1&&row.admissionIdentity431Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
     const yearRetry431=yearReplay431(op)&&health.yearReplay431Version===1&&row.yearReplay431Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
     const encodedBookRetry431=encodedBook431(op)&&health.encodedBookIdentity431Version===1&&row.encodedBookIdentity431Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const financialRetry431=financialReplay431(op)&&health.financialReplay431Version===1&&row.financialReplay431Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const bookRetry429=bookIdentity429(op)&&health.bookDistributionIdentity429Version===1&&row.bookDistributionIdentity429Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const publicationRetry425=publication425(op)&&health.gradePublicationScope425Version===1&&row.gradePublicationScope425Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const memoryRetry=memory365(op)&&health.gradeApprovalMemory365Version===1&&row.gradeApprovalMemory365Version===1&&row.errorCode==='RULE_MEMORY_BUDGET_EXCEEDED'&&row.message===op.lastError.message;
   const importRetry393=memory393(op)&&health.gradeImportScope393Version===1&&row.gradeImportScope393Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const registrationRetry395=registration395(op)&&health.registrationReplay395Version===1&&row.registrationReplay395Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const registrationRetry402=registration402(op)&&health.registrationBatch402Version===1&&row.registrationBatch402Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const academicRetry401=academic401(op)&&health.academicScope401Version===1&&row.academicScope401Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const emptyBranchRetry405=emptyBranchInit405(op)&&health.emptyBranchInit405Version===1&&row.emptyBranchInit405Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const invoiceRetry405=(invoiceMemory405(op)&&health.invoiceFeeScope405Version===1&&row.invoiceFeeScope405Version===1||financialMemory423(op)&&health.financialRecordScope423Version===1&&row.financialRecordScope423Version===1||financialMemory423(op,true)&&health.financialPaymentScope424Version===1&&row.financialPaymentScope424Version===1)&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const paymentRetry393=payment393(op)&&health.paymentExtra393Version===1&&row.paymentExtra393Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const auditMemoryRetry=memory369(op)&&health.gradeAuditMemory369Version===1&&row.gradeAuditMemory369Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
   const workflowRetry=workflow369(op)&&health.gradeWorkflowReplay369Version===1&&row.gradeWorkflowReplay369Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
    const compactRetry374=memory374(op)&&health.gradeDecisionCompact374Version===1&&row.gradeDecisionCompact374Version===1&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
      const yearRetry389=yearBudget389(op)&&(yearLifecycle391(op)?health.yearLifecycleScope391Version===1&&row.yearLifecycleScope391Version===1:health.yearCreationScope389Version===1&&row.yearCreationScope389Version===1)&&row.errorCode===op.lastError.code&&row.message===op.lastError.message;
     if(!accepted&&(row.status!=='Failed'||row.phase!=='Failed'||row.revision!==0||row.retryable!==true||!(schoolRetry692||licenseRetry514||importRetry431||documentRetry431||admissionRetry431||yearRetry431||encodedBookRetry431||financialRetry431||bookRetry429||publicationRetry425||memoryRetry||auditMemoryRetry||workflowRetry||compactRetry374||importRetry393||paymentRetry393||invoiceRetry405||emptyBranchRetry405||registrationRetry395||academicRetry401||registrationRetry402||yearRetry389||validationRetryCode338(op.lastError?.code)&&(row.guardRetryVersion345===1||row.guardRetryVersion346===1))))continue;
   if(row.payloadHash!==op.payloadHash||await sha(op.payloadJson)!==op.payloadHash||JSON.stringify(canonical(JSON.parse(op.payloadJson)))!==JSON.stringify(canonical(op.payload)))throw Error('تغير أصل العملية المرفوضة؛ بقي محفوظًا ولم يُعَد إرساله.');
   if(accepted){applied.push({op,row});continue;}
     recovered.push({op,schoolRetry692,prior692:op.schoolRecovery692,status:op.status,error:op.lastError,licenseRetry514,priorLicense514:op.licenseScopeRecovery514,importRetry431,priorImport431:op.gradePartitionRecovery431,documentRetry431,priorDocument431:op.financialDocumentRecovery431,admissionRetry431,priorAdmission431:op.admissionIdentityRecovery431,yearRetry431,priorYear431:op.yearReplayRecovery431,encodedBookRetry431,priorEncodedBook431:op.encodedBookRecovery431,financialRetry431,priorFinancial431:op.financialReplayRecovery431,bookRetry429,priorBook429:op.bookIdentityRecovery429,publicationRetry425,priorPublication425:op.publicationRecovery425,emptyBranchRetry405,priorEmptyBranch405:op.emptyBranchInitRecovery405,invoiceRetry405,priorInvoice405:op.invoiceFeeRecovery405,memoryRetry,auditMemoryRetry,workflowRetry,compactRetry374,importRetry393,paymentRetry393,registrationRetry395,academicRetry401,registrationRetry402,yearRetry389,priorRegistration402:op.registrationBatchRecovery402,priorAcademic401:op.academicRecovery401,priorRegistration395:op.registrationRecovery395,priorPayment393:op.paymentExtraRecovery393,priorImport393:op.gradeImportRecovery393,priorMemory:op.memoryRecovery365,priorMemory369:op.memoryRecovery369,priorWorkflow369:op.workflowRecovery369,priorMemory374:op.memoryRecovery374,priorYear389:op.yearBudgetRecovery389});
  }
 }
   for(const {op,schoolRetry692,licenseRetry514,importRetry431,documentRetry431,admissionRetry431,yearRetry431,encodedBookRetry431,financialRetry431,bookRetry429,publicationRetry425,emptyBranchRetry405,invoiceRetry405,memoryRetry,auditMemoryRetry,workflowRetry,compactRetry374,importRetry393,paymentRetry393,registrationRetry395,academicRetry401,registrationRetry402,yearRetry389,error}of recovered){op.status='RetryWaiting';op.lastError=null;const proof={at:new Date().toISOString(),previousError:clone(error)};if(schoolRetry692)op.schoolRecovery692=proof;if(licenseRetry514)op.licenseScopeRecovery514=proof;if(importRetry431)op.gradePartitionRecovery431=proof;if(documentRetry431)op.financialDocumentRecovery431=proof;if(admissionRetry431)op.admissionIdentityRecovery431=proof;if(yearRetry431)op.yearReplayRecovery431=proof;if(encodedBookRetry431)op.encodedBookRecovery431=proof;if(financialRetry431)op.financialReplayRecovery431=proof;if(bookRetry429)op.bookIdentityRecovery429=proof;if(publicationRetry425)op.publicationRecovery425=proof;if(emptyBranchRetry405)op.emptyBranchInitRecovery405=proof;if(invoiceRetry405)op.invoiceFeeRecovery405=proof;if(memoryRetry)op.memoryRecovery365=proof;if(auditMemoryRetry)op.memoryRecovery369=proof;if(workflowRetry)op.workflowRecovery369=proof;if(compactRetry374)op.memoryRecovery374=proof;if(importRetry393)op.gradeImportRecovery393=proof;if(paymentRetry393)op.paymentExtraRecovery393=proof;if(registrationRetry395)op.registrationRecovery395=proof;if(academicRetry401)op.academicRecovery401=proof;if(registrationRetry402)op.registrationBatchRecovery402=proof;if(yearRetry389)op.yearBudgetRecovery389=proof;}
   try{if(recovered.length)await persist(j);}catch(error){for(const saved of recovered){saved.op.status=saved.status;saved.op.lastError=saved.error;for(const [field,prior]of [['schoolRecovery692',saved.prior692],['licenseScopeRecovery514',saved.priorLicense514],['gradePartitionRecovery431',saved.priorImport431],['financialDocumentRecovery431',saved.priorDocument431],['admissionIdentityRecovery431',saved.priorAdmission431],['yearReplayRecovery431',saved.priorYear431],['encodedBookRecovery431',saved.priorEncodedBook431],['financialReplayRecovery431',saved.priorFinancial431],['bookIdentityRecovery429',saved.priorBook429],['publicationRecovery425',saved.priorPublication425],['registrationBatchRecovery402',saved.priorRegistration402],['academicRecovery401',saved.priorAcademic401],['registrationRecovery395',saved.priorRegistration395],['memoryRecovery365',saved.priorMemory],['memoryRecovery369',saved.priorMemory369],['workflowRecovery369',saved.priorWorkflow369],['memoryRecovery374',saved.priorMemory374],['gradeImportRecovery393',saved.priorImport393],['paymentExtraRecovery393',saved.priorPayment393],['invoiceFeeRecovery405',saved.priorInvoice405],['emptyBranchInitRecovery405',saved.priorEmptyBranch405],['yearBudgetRecovery389',saved.priorYear389]])if(prior===undefined)delete saved.op[field];else saved.op[field]=prior;}throw error;}
 // A repaired rejection can already have an Applied receipt for its original
 // payload. Restore that actual receipt through the durable two-phase ACK;
 // Prepared witnesses and malformed/duplicate receipts remain rejected.
 for(const {op,row}of applied)await acceptAppliedStatus317(j,op,row);
 try{if(applied.length)await persist(j);}catch(error){for(const {op}of applied){op.status='AppliedButAckLost';delete op.acknowledgedAt;}throw error;}
 guardChecks346.set(j,{signature,at:Date.now()});return recovered.length+applied.length+aliasRecovered448;
}
const revalidateConflicts=(ids,reason)=>revalidate(ids,reason,true);
function skippedNoopBankAudit359(op){
 if(op?.status!=='Skipped'||op.repairKind326==='CorrectedLocalData'||op.payload?.transactionId||op.payload?.yearCloseTransactionId)return false;
 const changes=op.payload?.changes;if(!Array.isArray(changes)||changes.length<1||changes.length>20)return false;
 const bank=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='operationLedger');if(bank.length!==1)return false;
 const a=bank[0].after;if(a?.kind!=='bankSettings'||a.table!=='financialAccounts'||a.action!=='edit'||!a.before||!a.after||String(a.before.id)!==String(a.recordId)||String(a.after.id)!==String(a.recordId)||String(a.userId)!==String(w.currentUser?.id)||!['cash','bank'].includes(a.before.type))return false;
 const value=r=>{const v=clone(r);delete v.updatedAt;return v;};if(!D().equal(value(a.before),value(a.after)))return false;
 return changes.every(c=>c.beforeExists===false&&c.afterExists===true&&c.path?.length===(c.path[0]==='v6AuditLog'?2:3)&&c.path.at(-1)?.id&&c.after&&String(c.after.id)===String(c.path.at(-1).id)&&((c.path[0]==='v12'&&['auditChain','operationLedger'].includes(c.path[1]))||c.path[0]==='v6AuditLog'));
}
async function restoreSkippedBankAudit359(operationIds,reason,send){
 const j=w.db?._localSyncAck317;assertJournal(j);const cfg=w.SchoolSyncProfileCore?.config(w.db),ids=new Set(operationIds.map(String)),ops=j.operations.filter(o=>ids.has(o.operationId)),groups=j.groups.filter(g=>g.operationIds.some(id=>ids.has(id)));
 if(!w.SchoolSetupCore?.manager(w.currentUser)||!cfg||!scope(j,cfg.endpoint,{schoolId:cfg.schoolId})||w.SchoolAutoSync?.state?.().running)throw sessionError();
 if(String(reason||'').trim().length<5||!ids.size||ops.length!==ids.size||ops.some(o=>!skippedNoopBankAudit359(o))||groups.length!==1||groups.some(g=>g.kind!=='data'||g.transactionId||!g.completed||!g.skipped326||g.operationIds.some(id=>!ids.has(id))))throw Error('الاستعادة لتدقيق تعديل حساب لم يغيّر بياناته، بمجموعة أصلية مستقلة كاملة فقط.');
 if(operationIds.length!==ids.size||!D().equal(groups[0].changes,ops.flatMap(o=>o.payload.changes)))throw Error('مجموعة التدقيق لا تطابق أصل العمليات المحفوظ؛ لم تتغير حالتها.');
 const checked=ops.map(o=>JSON.stringify(o)),checkedGroup=JSON.stringify(groups[0]);
 for(const o of ops)if(await sha(o.payloadJson)!==o.payloadHash||JSON.stringify(canonical(JSON.parse(o.payloadJson)))!==JSON.stringify(canonical(o.payload)))throw Error('تغير أصل التدقيق؛ بقي محفوظًا ولم يُعَد إرساله.');
 const health=await send({action:'health'});if(health?.runtime!=='ASP.NET Core'||health.fundAudit359Version!==1)throw Error('الخدمة تحتاج إصلاح تدقيق الحسابات359 قبل استعادة الأصل.');
 const result=await send({action:'sync_status',operationIds:[...ids]});assertJournal(j);const now=w.SchoolSyncProfileCore?.config(w.db);
 if(!now||!scope(j,now.endpoint,{schoolId:now.schoolId})||!w.SchoolSetupCore?.manager(w.currentUser)||w.SchoolAutoSync?.state?.().running||JSON.stringify(groups[0])!==checkedGroup||ops.some((o,i)=>JSON.stringify(o)!==checked[i])||result?.ok!==true||String(result.schoolId)!==j.schoolId)throw sessionError();
 for(const o of ops){const matches=(result.operations||[]).filter(r=>r.operationId===o.operationId),r=matches.length===1?matches[0]:null;if(!r||r.status!=='Failed'||r.phase!=='Failed'||r.revision!==0||r.retryable!==true||r.guardRetryVersion345!==1||r.payloadHash!==o.payloadHash)throw Error('إيصال الخادم لا يثبت رفض الأصل نفسه القابل لإعادة الفحص؛ لم تتغير حالته المحلية.');}
 const before=clone(j),prior=clone(w.db._localSyncV2||{}),changes=groups.flatMap(g=>g.changes),at=new Date().toISOString();
 for(const g of groups){g.completed=false;g.skipped326=false;}
 for(const o of ops){o.status='RetryWaiting';o.lastError=null;o.restoredSkippedAudit359={at,userId:j.userId,reason:String(reason).trim(),previousSkipReason:o.skipReason||''};}
 if(w.db._localSyncV2?.excludedChanges326)w.db._localSyncV2.excludedChanges326=w.db._localSyncV2.excludedChanges326.filter(x=>!changes.some(c=>D().equal(c.path,x.path)&&c.afterExists===x.afterExists&&D().equal(c.after,x.after)));
 try{await persist(j);}catch(error){Object.keys(j).forEach(k=>delete j[k]);Object.assign(j,before);w.db._localSyncV2=prior;throw error;}
 return {restored:ops.length,originalsPreserved:true,acknowledged:false};
}
function gradeBatchRepair331(j,d){
 const groups=(j?.groups||[]).filter(g=>!g.completed&&g.changes?.some(c=>c.path[0]==='v12'&&c.path[1]==='gradeSubmissions'));
 if(!groups.length)throw Error('لا توجد دفعة درجات قديمة تحتاج إعادة إعداد.');
 const selectedGroups484=new Set(groups),submissions=new Map((d?.v12?.gradeSubmissions||[]).map(r=>[String(r.id),r])),ledger=new Map((d?.v12?.operationLedger||[]).map(r=>[String(r.id),r]));
 // Include old audit-only chunks referencing the same pending grade cycles.
 const recordIds=new Set(groups.flatMap(g=>g.changes.filter(c=>c.path[1]==='gradeSubmissions').map(c=>String(c.path[2]?.id))));
 for(const g of j.groups)if(!g.completed&&!selectedGroups484.has(g)&&g.changes?.some(c=>{const r=c.after?.kind?c.after:ledger.get(String(c.path[2]?.id));return r?.kind==='gradeWorkflow326'&&recordIds.has(String(r.recordId));})){groups.push(g);selectedGroups484.add(g);}
 for(const g of groups){if(g.kind!=='data'||g.transactionId||g.changes.some(c=>{const p=c.path||[];if(p[0]!=='v12'||!p[2]?.id)return true;if(p[1]==='auditChain')return c.beforeExists!==false||c.afterExists!==true||c.after?.action!=='تحديث دورة الدرجات'||String(c.after?.userId)!==String(j.userId);if(p[1]==='gradeSubmissions')return Number(submissions.get(String(p[2].id))?.workflowVersion326)!==1;const r=c.after?.kind?c.after:ledger.get(String(p[2].id));return p[1]!=='operationLedger'||r?.kind!=='gradeWorkflow326'||Number(submissions.get(String(r.recordId))?.workflowVersion326)!==1;}))throw Error('دفعة الدرجات مختلطة بعمليات أخرى؛ احتفظ بها للمراجعة.');}
 const operations484=new Map();for(const op of j.operations)if(!operations484.has(op.operationId))operations484.set(op.operationId,op);
 const ids=groups.flatMap(g=>g.operationIds),ops=ids.map(id=>operations484.get(id));
 if(new Set(ids).size!==ids.length||ops.some(o=>!o||o.yearCloseTransactionId||o.payload?.transactionId||o.payload?.yearCloseTransactionId||!(o.status==='Rejected'&&o.lastError?.code==='OPERATION_VALIDATION'||o.status==='Pending'&&o.retryCount===0&&o.receivedByServer!==true))||!ops.some(o=>o.status==='Rejected'))throw Error('لم تثبت قابلية إعادة إعداد دفعة الدرجات؛ افحص الإقرار المفقود أو التعارض أولاً.');
 return ids;
}
async function rebuildGradeBatches331(reason,send){
 const j=w.db?._localSyncAck317;assertJournal(j);const ids=gradeBatchRepair331(j,w.db);
 for(const id of ids){const op=j.operations.find(o=>o.operationId===id);if(await sha(op.payloadJson)!==op.payloadHash||JSON.stringify(canonical(JSON.parse(op.payloadJson)))!==JSON.stringify(canonical(op.payload)))throw Error('تغير محتوى العملية الأصلية؛ لا تعاد دفعة الدرجات.');}
 // The existing terminal/NotFound receipt verification retains immutable
 // originals. No business data is removed and the new delta awaits real ACKs.
 return skip326(ids,reason,send,{rebuild:true});
}
// One canonical planner serves both background delivery and the short local
// boundary before a replay-validated action is saved. Wire bytes stay identical.
async function hashPlan510(plan){let step=plan.next();while(!step.done)step=plan.next(await sha(step.value));return step.value;}
function localHashPlan510(plan,hash){let step=plan.next();while(!step.done)step=plan.next(hash(step.value));return step.value;}
async function createJournal(endpoint,auth,known,target){return hashPlan510(journalPlan510(endpoint,auth,known,target));}
// Last local check against the actual server delta, after batching and
// before allocating a wire identity. An audit alone would attempt to add
// an already present version, even if the form passed its local check.
function checkAttachmentPacket(group){
 const table='studentAttachments292',rows=new Map(),events=new Map();
 const fail=(recordId,detail)=>{throw Object.assign(Error('المرفق: '+detail+' لم تُرسل المجموعة. راجع ملف الطالب وسجل الإصدارات مع آخر نسخة معتمدة.'),{code:'ATTACHMENT_PACKET_INVALID',localValidation512:true,table,recordId});};
 for(const c of group){
  const p=c.path||[];
  if(p[0]===table){
   if(p.length===1){
    if(c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&!c.after.length)continue;
    fail('','لا يمكن استبدال سجل المرفقات بالكامل.');
   }
   if(p.length!==2)continue;
   const id=String(p[1]?.id??'');
   if(!c.afterExists)fail(id,'لحذف المرفق استخدم زر الحذف مع تسجيل السبب ليبقى تاريخه محفوظًا.');
   if(c.beforeExists===false){
    if(!id||String(c.after?.id)!==id||rows.has(id))fail(id,'هوية النسخة ناقصة أو مكررة.');
    rows.set(id,c.after);
   }
  }else if(p[0]==='v12'&&p[1]==='operationLedger'&&c.after?.kind==='studentAttachment292'){
   const a=c.after,id=String(a.recordId??'');
   if(!['add','replace','migrate','migrateReplace'].includes(a.action))continue;
   if(p.length!==3||c.beforeExists!==false||c.afterExists!==true||!a.id||String(a.id)!==String(p[2]?.id)||a.table!==table||!id||String(a.after?.id)!==id||events.has(id))fail(id,'تدقيق إضافة النسخة ناقص أو مكرر.');
   events.set(id,a);
  }
 }
 for(const [id,a]of events){
  const row=rows.get(id);
  if(!row||!String(row.studentId??'')||String(row.studentId)!==String(a.studentId)||String(row.studentId)!==String(a.after.studentId))fail(id,'تدقيق الإضافة لا يطابق نسخة جديدة لنفس الطالب.');
 }
 for(const [id,row]of rows)if((row.attachmentVersion===292||id.startsWith('ATT-'))&&!events.has(id))fail(id,'لا يوجد تدقيق إضافة مطابق للنسخة الجديدة.');
}
function* journalPlan510(endpoint,auth,known,target,stages528){
 const actor=String(w.currentUser?.id||auth.userId||'');
 const operations=[],groups=[],stages=stages528||w.SchoolLocalYearSync316?.plan(known.database,target)||[{kind:'data',database:target}];let base=clone(known.database);
 const closingIds=new Map(stages.filter(x=>x.kind==='close').map(x=>[x,'YC-'+String(x.id||id('close')).replace(/[^A-Za-z0-9-]/g,'-')]));
 const steps=['CreateNextAcademicYear','CreateNextFinancialYear','CreateClassesForNewYear','CarryForwardStudentBalances','CarryForwardStaffBalances','CarryForwardVendorBalances','LockPreviousYear','CreateYearCloseAudit'];
 for(const stage of stages){
  // Preparatory year/class definitions must be saved before the financial
  // close guard, but retain the same close correlation for audit/recovery.
  const nextClose=stages.slice(stages.indexOf(stage)).find(x=>x.kind==='close'),yearCloseTransactionId=closingIds.get(nextClose)||'';
  const changes=D().diff(base,stage.database);if(!changes.length)continue;
  // Opening an inventory screen on an older workspace may initialize empty tables.
  // Keep collection creation alongside the first real row and all year-close steps.
  if(stages.length===1&&stage.kind==='data'&&changes.every(change=>change.ensureCollection===true&&change.path.length===1))continue;
  for(const change of changes){
   const nested=change.path?.[0]==='v12'&&change.path[1]==='auditChain'&&change.path.length===3;
   if(!(nested||change.path?.[0]==='v6AuditLog'&&change.path.length===2)||change.beforeExists!==false||change.afterExists!==true)continue;
   const row=change.after,dateField=nested?'at':'createdAt';
   if(actor&&String(row?.userId)!==actor&&!(row?.userId==null&&row?.username==='system'))
    throw Object.assign(Error('توجد عملية تدقيق معلّقة لحساب آخر. سجّل الدخول بالحساب الذي نفذها لمزامنتها؛ بقي السجل الأصلي على الجهاز.'),{code:'AUDIT_ACTOR_MISMATCH',recordId:row?.id});
   if(!row||String(row.id)!==String(change.path.at(-1)?.id)||!Number.isFinite(Date.parse(row[dateField]))||typeof row.action!=='string'||row.action.length>500||JSON.stringify(row).length>65536)
    throw Object.assign(Error('تعذر تجهيز سجل التدقيق '+String(row?.id||'')+'؛ راجع معرّفه وتاريخه ووصف العملية.'),{code:'AUDIT_RECORD_INVALID',recordId:row?.id});
  }
  const lifecycle=stage.kind==='close'||stage.kind==='reopen';
  // Grade-only draft imports have no financial/audit dependency graph. Fill
  // the existing 50-change wire limit instead of validating mostly empty
  // 20-change operations. Existing journal identities and receipts stay intact.
  const batchSize407=changes.every(c=>['monthlyAssessments','grades'].includes(c.path?.[0]))?50:20;
  const source=lifecycle?[changes]:(w.SchoolOperationBatch305?.batches(changes,stage.database,batchSize407)||[changes]);
  for(const groupChanges of source)checkAttachmentPacket(groupChanges);
  for(const groupChanges of source){
   const grouped=[];
   if(stage.kind==='close'){
    // Each logical close step is durably received; only the final audit commits
    // the whole validated financial transaction. No partial balance is visible.
    const buckets=steps.map(()=>[]);
    for(const c of groupChanges){const root=c.path[0],party=c.after?.partyType||c.before?.partyType;
     const at=root==='years'?0:root==='financialYears'?1:['classes','gradeLevels292','classCurricula','classSubjects','feePlans','feeRangePlans'].includes(root)?2:root==='openingBalances'?party==='student'?3:['staff','teacher','employee'].includes(party)?4:5:root==='settings'||['invoices','financialVouchers','payments','expenses','salaryTransactions','bookPurchases'].includes(root)?6:7;buckets[at].push(c);}
    for(let at=0;at<steps.length;at++){const list=buckets[at];if(!list.length)grouped.push({step:steps[at],changes:[]});for(let i=0;i<list.length;i+=50)grouped.push({step:steps[at],changes:list.slice(i,i+50)});}
   }else for(let i=0;i<groupChanges.length;i+=50)grouped.push({step:stage.kind==='reopen'?'ReopenYear':'Data',changes:groupChanges.slice(i,i+50)});
   // Count limits cannot split one large value. Fragment canonical UTF8 bytes,
   // never partial field values, and apply only at the final SQL commit.
   const pieces=[];
   for(let pieceIndex=0;pieceIndex<grouped.length;pieceIndex++){
    const piece=grouped[pieceIndex],text=JSON.stringify(canonical(piece.changes)),bytes=new TextEncoder().encode(text);
    if(bytes.length>40*1024*1024)throw Object.assign(Error('تغيير واحد يتجاوز حد النقل الآمن40MiB؛ محفوظ محلياً ولم يُرسل أو يغيّر معرفاً سابقاً.'),{code:'OPERATION_TOO_LARGE'});
    if(bytes.length<=fragmentBytes){pieces.push({...piece,first:piece.changes[0]});continue;}
    const contentHash=(yield text),count=Math.ceil(bytes.length/fragmentBytes);
    for(let index=0;index<count;index++)pieces.push({step:piece.step,first:piece.changes[0],changes:'FRAGMENTED_CHANGES_V1',fragment:{encoding:'json-utf8-base64-v1',pieceIndex,index,count,contentBytes:bytes.length,contentHash,data:base64(bytes.subarray(index*fragmentBytes,(index+1)*fragmentBytes))}});
   }
   const transaction=lifecycle||groupChanges.length>50||pieces.some(x=>x.fragment);
   const transactionId=transaction?(stage.kind==='close'?yearCloseTransactionId:id('TX')):'';
   const group={operationIds:[],kind:stage.kind,transactionId,changes:groupChanges,completed:false,usageEpoch327:usageEpoch327(base)};
   if(groupChanges.some(c=>accountingPath327(c.path))&&w.SchoolSyncMerge?.equivalentAccountingRepair327?.(base,stage.database,stage.database))group.coaBase327=accountingBase327(base);
   for(let i=0;i<pieces.length;i++){
    const piece=pieces[i],payload={changes:piece.changes};if(piece.fragment)payload.fragment=piece.fragment;if(yearCloseTransactionId)payload.yearCloseTransactionId=yearCloseTransactionId;if(transaction)Object.assign(payload,{transactionId,partIndex:i,partCount:pieces.length,step:piece.step,commit:i===pieces.length-1});
    const payloadJson=JSON.stringify(canonical(payload));if(new TextEncoder().encode(payloadJson).length>1024*1024)throw Object.assign(Error('جزء العملية أكبر من1MiB؛ محفوظ محليًا ولم يرسل. راجع المرفق الكبير في مركز المزامنة.'),{code:'OPERATION_TOO_LARGE'});
    const first=piece.first,entityType=String(first?.path?.[0]||piece.step),entityId=String(first?.path?.find(x=>x&&typeof x==='object')?.id||stage.id||''),row=(target[entityType]||[]).find?.(x=>String(x.id)===entityId)||first?.after||first?.before;
    const op={operationId:id('OP'),entityType,entityId,recordName:String(row?.name||row?.fullName||row?.number||piece.step),action:piece.step==='Data'?(Array.isArray(piece.changes)&&piece.changes.every(c=>!c.beforeExists)?'Create':Array.isArray(piece.changes)&&piece.changes.every(c=>!c.afterExists)?'Delete':'Update'):piece.step,payload,payloadJson,payloadHash:(yield payloadJson),createdAt:new Date().toISOString(),baseRevision:known.revision,retryCount:0,lastAttemptAt:null,status:'Pending',lastError:null,serverRevision:null,receivedByServer:null};
    if(yearCloseTransactionId)op.yearCloseTransactionId=yearCloseTransactionId;operations.push(op);group.operationIds.push(op.operationId);
   }
   groups.push(group);
  }
  // The last stage has no successor diff. Cloning its large local Outbox and
  // baseline here only blocks navigation and cannot contribute a wire change.
  if(stage!==stages.at(-1))base=clone(stage.database);
 }
 return {version:1,endpoint,schoolId:String(auth.schoolId),deviceId:String(auth.deviceId||auth.installationId||w.__schoolNativeInstallationId||''),userId:actor||String(auth.username),createdAt:new Date().toISOString(),operations,groups};
}
function validateAck(out,j,requested){
 // Validate the complete reply before staging even one receipt. A malformed
 // response is not evidence that a committed write failed. Keep the original
 // wire and query status using the original operation IDs and hashes.
 const invalid=()=>Object.assign(Error('لم يصل إقرار متسق لعمليات المدرسة؛ ستُراجع حالة الأصول المحفوظة قبل اعتمادها.'),{code:'SYNC_PUSH_ACK_UNVERIFIED596',details:{retryable:true}});
 if(out?.ok!==true||String(out.schoolId)!==j.schoolId||!Number.isSafeInteger(out.serverRevision)||out.serverRevision<0)throw invalid();
 const sent=new Map(requested.map(x=>[x.operationId,x])),accepted=new Set(),rejected=new Set(),states=new Set();
 if(sent.size!==requested.length)throw invalid();
 for(const key of ['acknowledgedOperationIds','rejectedOperations','operations'])if(out[key]!=null&&!Array.isArray(out[key]))throw invalid();
 for(const id of out.acknowledgedOperationIds||[]){if(!sent.has(id)||accepted.has(id))throw invalid();accepted.add(id);}
 for(const row of out.rejectedOperations||[]){if(!row||!sent.has(row.operationId)||accepted.has(row.operationId)||rejected.has(row.operationId)||typeof row.errorCode!=='string'||!row.errorCode)throw invalid();rejected.add(row.operationId);}
 for(const row of out.operations||[]){
  if(!row||!sent.has(row.operationId)||states.has(row.operationId))throw invalid();
  states.add(row.operationId);
  if(row.payloadHash!=null&&row.payloadHash!==sent.get(row.operationId).payloadHash)throw invalid();
  if(accepted.has(row.operationId)){
   if(!['Applied','Prepared','Acknowledged'].includes(row.status)||row.serverRevision!=null&&(!Number.isSafeInteger(row.serverRevision)||row.serverRevision<0||row.serverRevision>out.serverRevision))throw invalid();
  }else if(rejected.has(row.operationId)&&['Applied','Prepared','Acknowledged'].includes(row.status))throw invalid();
 }
 // Legacy responses without a status array remain supported; the explicitly
 // supplied contradictory states above never become local acknowledgments.
}
async function acceptAppliedStatus317(j,op,row){
 if(row.status!=='Applied'||row.phase!=='Applied'||row.payloadHash!==op.payloadHash||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('إقرار الحالة لا يطابق محتوى العملية المحفوظ.');
 op.status='AppliedButAckLost';op.receivedByServer=true;op.serverRevision=row.revision;op.serverPhase=row.phase;await persist(j);op.status='Acknowledged';op.acknowledgedAt=new Date().toISOString();op.lastError=null;
}
function statusPage477(out,ops){
 const invalid=()=>Object.assign(Error('إقرار الحالة لا يطابق العمليات المحفوظة أو لم يصل كاملًا؛ بقيت الأصول محفوظة لإعادة التحقق.'),{code:'SYNC_STATUS_UNVERIFIED',details:{retryable:true}}),expected=new Map(ops.map(op=>[op.operationId,op])),rows=new Map();
 if(expected.size!==ops.length||!Array.isArray(out.operations)||out.operations.length!==ops.length)throw invalid();
 for(const row of out.operations){
  const op=row&&expected.get(row.operationId);if(!op||rows.has(row.operationId))throw invalid();
  if(row.status==='Applied'){
   if(!['Applied','Prepared'].includes(row.phase)||row.payloadHash!==op.payloadHash||!Number.isSafeInteger(row.revision)||row.revision<(row.phase==='Applied'?1:0))throw invalid();
  }else if(row.status==='Failed'){
   if(row.phase!=='Failed'||row.revision!==0||row.payloadHash!==op.payloadHash)throw invalid();
  }else if(row.status!=='NotFound')throw invalid();
  rows.set(row.operationId,row);
 }
 return rows;
}
async function statusCheck(j,ops,send){
 const out=await send({action:'sync_status',operationIds:ops.map(x=>x.operationId)});assertJournal(j);if(out?.ok!==true||String(out.schoolId)!==j.schoolId)throw Error('استجابة حالة العمليات تخص مدرسة أخرى.');
 const applied=[],verified=statusPage477(out,ops);
 // Verify the whole status page before staging it. One matching receipt is
 // still required for each original; Prepared is never an operation ACK.
 for(const op of ops){const row=verified.get(op.operationId);if(row.status==='Applied'&&row.phase==='Applied')applied.push({op,row});}
 for(const op of ops){const row=verified.get(op.operationId);
  if(row.status==='Applied'&&row.phase==='Applied'){
   op.status='AppliedButAckLost';op.receivedByServer=true;op.serverRevision=row.revision;op.serverPhase=row.phase;
  }else if(row.status==='NotFound'){op.status='RetryWaiting';op.receivedByServer=false;}else if(row.status==='Failed'&&row.retryable!==true){op.status=/CONFLICT|REUSED/.test(row.errorCode||'')?'Conflict':'Rejected';op.receivedByServer=true;op.lastError={code:row.errorCode,message:row.message,retryable:false,details:row.details||(op.lastError?.code===row.errorCode?op.lastError.details:undefined)};}else op.status='RetryWaiting';
 }
 // Persist all verified recovery receipts atomically before marking any ACK.
 // N status receipts require two durable checkpoints, rather than N+1 full
 // school saves. A failed final save keeps the recoverable receipt state.
 await persist(j);
 if(applied.length){for(const {op}of applied){op.status='Acknowledged';op.acknowledgedAt=new Date().toISOString();op.lastError=null;}try{await persist(j);}catch(error){for(const {op}of applied){op.status='AppliedButAckLost';delete op.acknowledgedAt;}throw error;}}
 return out;
}
// A download preview reads receipts without changing the live journal. The
// resulting lease can stage only hash-bound final ACKs in the same local
// transaction as its reviewed server baseline. It never retires an original.
async function reviewApprovedSnapshot489(known,remote,revision,send){
 const database=w.db,user=w.currentUser,j=database?._localSyncAck317,cfg=w.SchoolSyncProfileCore?.config?.(database);
 const invalid=(code,message)=>Object.assign(Error(message),{code});
 if(!cfg||!known?.database||!Number.isSafeInteger(known.revision)||!Number.isSafeInteger(revision)||revision<known.revision||!remote||remote===database)
  throw invalid('SNAPSHOT_BASE_UNVERIFIED','لم يثبت أساس النسخة ومراجعتها؛ بقيت البيانات والعمليات محفوظة.');
 const initial=j?repairText461(j):'',current=()=>w.db===database&&w.currentUser===user&&w.db?._localSyncAck317===j;
 const live=()=>current()&&(!j||repairText461(j)===initial);
 const requireLive=()=>{if(!live())throw invalid('SNAPSHOT_REVIEW_CHANGED','تغيرت أصول المزامنة أثناء فحص النسخة؛ أعد المعاينة.');};
 if(!j)return {journal:j,predicted:known.database,rows:[],confirmedCount:0,pendingCount:0,valid:()=>current(),stage:()=>null,rollback:()=>true};
 if(!Array.isArray(j.operations)||!Array.isArray(j.groups)||new Set(j.operations.map(o=>o.operationId)).size!==j.operations.length)
  throw invalid('SNAPSHOT_JOURNAL_INVALID','دفتر العمليات يحتاج مراجعة سلامة؛ لم يُستبدل أو يُحذف.');
 const incomplete=j.groups.filter(g=>!g.completed),ids=new Set(incomplete.flatMap(g=>g.operationIds||[]));
 for(const op of j.operations)if(!completed326(op))ids.add(op.operationId);
 if(ids.size&&!scope(j,cfg.endpoint,{schoolId:cfg.schoolId,userId:user?.id}))
  throw invalid('SNAPSHOT_JOURNAL_SCOPE','المعلقات تخص جلسة إدارة أخرى؛ افتحها بحسابها قبل اعتماد التنزيل.');
 const byId=new Map(j.operations.map(o=>[o.operationId,o])),ops=[...ids].map(id=>byId.get(id));
 if(ops.some(o=>!o)||incomplete.some(g=>!Array.isArray(g.operationIds)||!g.operationIds.length||new Set(g.operationIds).size!==g.operationIds.length))
  throw invalid('SNAPSHOT_JOURNAL_INVALID','أحد أصول المجموعة غير موجود؛ بقيت النسخة الأصلية للمراجعة.');
 const states=new Map(),proofs=[];
 for(let at=0;at<ops.length;at+=50){
  const page=ops.slice(at,at+50),out=await send({action:'sync_status',operationIds:page.map(o=>o.operationId)});requireLive();
  if(out?.ok!==true||String(out.schoolId)!==cfg.schoolId)throw invalid('SCHOOL_ID_MISMATCH','إقرارات النسخة لا تخص المدرسة الحالية.');
  if(out.serverRevision!=null&&(!Number.isSafeInteger(out.serverRevision)||out.serverRevision>revision))throw invalid('SNAPSHOT_SERVER_CHANGED','وصل تعديل أحدث على الخادم أثناء المعاينة؛ نزّل معاينة حديثة.');
  for(const [id,row]of statusPage477(out,page)){
   if(row.status==='Applied'&&row.phase==='Applied'&&row.revision>revision)throw invalid('SNAPSHOT_SERVER_CHANGED','تسبق نسخة الخادم أحد الإقرارات؛ أعد المعاينة.');
   states.set(id,clone(row));
  }
 }
 const final=op=>{const row=states.get(op.operationId);return row?.status==='Applied'&&row.phase==='Applied';},accepted=[];
 for(const group of incomplete){
  const originals=group.operationIds.map(id=>byId.get(id));
  if(!originals.every(final))continue;
  const last=group.transactionId?originals.find(o=>o.payload?.commit===true):originals[0],proof=last&&await guardOriginals431(j,last);requireLive();
  if(!proof||!D().equal(proof.changes,group.changes)||group.operationIds.some(id=>j.groups.filter(g=>g.operationIds?.includes(id)).length!==1))
   throw invalid('SNAPSHOT_ORIGINAL_UNVERIFIED','لا تطابق المجموعة أصولها المحفوظة؛ لم يُعتمد إقرار بديل.');
  proofs.push(proof);accepted.push({...group,acceptedRevision327:Math.max(...originals.map(o=>states.get(o.operationId).revision))});
 }
 const acceptedIds=new Set(accepted.flatMap(g=>g.operationIds)),predicted=predictAccepted327(known.database,accepted,known.revision,null);
 requireLive();
 const rows=ops.map(op=>{const row=states.get(op.operationId),applied=acceptedIds.has(op.operationId);return {operationId:op.operationId,entityType:op.entityType,entityId:op.entityId,recordName:op.recordName||op.entityId||op.entityType,
  localStatus:op.status,serverStatus:row.status,serverPhase:row.phase||'',serverRevision:row.revision??null,confirmed:applied,
  state:applied?'confirmed':row.status==='Applied'&&row.phase==='Prepared'?'prepared':row.status==='Failed'?'rejected':row.status==='NotFound'?'unconfirmed':'review',
  errorCode:row.errorCode||op.lastError?.code||'',message:row.message||op.lastError?.message||''};});
 let staged=null,mutations=[];
 const change=(target,key,value)=>{mutations.push({target,key,exists:Object.hasOwn(target,key),before:clone(target[key]),after:clone(value)});if(value===undefined)delete target[key];else target[key]=value;};
 return {journal:j,predicted,rows,confirmedCount:rows.filter(r=>r.confirmed).length,pendingCount:rows.filter(r=>!r.confirmed).length,
  valid:phase=>current()&&proofs.every(p=>p.valid())&&repairText461(j)===(phase==='staged'||phase==='after'?staged:initial),
  stage:()=>{requireLive();if(proofs.some(p=>!p.valid()))throw invalid('SNAPSHOT_ORIGINAL_UNVERIFIED','تغير أصل العملية قبل تثبيت الإقرار.');
   for(const id of acceptedIds){const op=byId.get(id),row=states.get(id);for(const [key,value]of Object.entries({status:'Acknowledged',serverPhase:'Applied',serverRevision:row.revision,receivedByServer:true,acknowledgedAt:new Date().toISOString(),lastError:null}))change(op,key,value);}
   for(const selected of accepted){const group=j.groups.find(g=>D().equal(g.operationIds,selected.operationIds));change(group,'completed',true);}
   staged=repairText461(j);return true;},
  rollback:()=>{if(!current())return false;let complete=true;for(const m of mutations.reverse()){if(!D().equal(m.target[m.key],m.after)){complete=false;continue;}if(m.exists)m.target[m.key]=m.before;else delete m.target[m.key];}mutations=[];staged=null;return complete;}
 };
}
function retryable(e){
 const code=String(e?.code||e?.details?.code||'');
 // An explicit rejection, authentication or certificate error is not a lost
 // acknowledgment, even if its explanatory text mentions the network.
 if(e?.retryable===false||e?.details?.retryable===false||/TLS_|CERTIFICATE|AUTH|VALIDATION|CONFLICT|BUSINESS_RULE|DOMAIN_GUARD|REUSED|SESSION_CHANGED|STAFF_NOT_IN_ACTIVE_YEAR|SCHOOL_TOKEN_INVALID|SCHOOL_ADMIN_KEY_INVALID/.test(code)||/^HTTP_(401|403|404)$/.test(code))return false;
 // A non-JSON 200 or transient HTTP response does not establish whether Push
 // committed. Ask status with the saved IDs before retrying the same payload.
 return e?.details?.retryable===true||/^HTTP_(200|408|423|429|5\d\d)$/.test(code)||['SYNC_BUSY','SYNC_ACK_TIMEOUT','NETWORK_TIMEOUT','NETWORK_READ_INTERRUPTED','NATIVE_RESPONSE_DELIVERY_TIMEOUT','SERVER_ERROR','SERVER_RESOURCE_LIMIT'].includes(code)||(!code||['NETWORK_ERROR','NETWORK_UNCERTAIN'].includes(code))&&/net_io_readfailure|software caused connection abort|connection (?:aborted|reset by peer)|unexpected end of (?:response|stream)|response ended prematurely/i.test(String(e?.message||''))||/network|timeout|socket|DNS|اتصال|انقطع|الإقرار/.test(String(e?.message||''));
}
function assertDeliverable(ops){const blocked=ops.find(x=>['Conflict','Rejected'].includes(x.status));if(blocked)throw Object.assign(Error(blocked.lastError?.message||'هذه العملية تحتاج مراجعة ولا تعاد بمحتوى آخر.'),{code:blocked.lastError?.code||'OPERATION_VALIDATION',details:{...blocked.lastError?.details,operationId:blocked.operationId,retryable:false}});}
async function deliver(j,ops,send,options={}){
 for(let attempt=0;attempt<=delays.length;attempt++){
  assertDeliverable(ops);
  const pending=options.atomicAuditCohort348===true||options.atomicAttendanceCohort492===true?ops:ops.filter(x=>x.status!=='Acknowledged');if(!pending.length)return;
  if((w.navigator?.onLine===false&&!w.SchoolHybrid435?.canUseLocal?.()))throw Object.assign(Error('العمليات محفوظة محلياً؛ يستأنف الإرسال عند عودة الإنترنت.'),{code:'SYNC_PENDING_RETRY',details:{retryable:true}});
  for(const op of pending){op.status='Sending';op.lastAttemptAt=new Date().toISOString();op.retryCount++;}
  // A multipart grade transaction already saved every immutable original before
  // its first request. Streaming subsequent packets does not rewrite the whole
  // school for transient Sending metadata. A crash replays the same durable IDs;
  // real receipts are still stored by Native and the final checkpoint is awaited.
  // Ordinary independent windows use the same durable-original proof. Their
  // existing checkpoint still commits at most100 ACKs before the next group;
  // uncertain responses and failed saves keep their original recovery path.
  if(!(options.streamGradeOriginals374===true&&durableGradePacket374(j,pending))&&!(options.streamOrdinaryOriginals404===true&&durableOrdinaryPacket404(j,pending))&&!(options.streamYearOriginals448===true&&durableYearPacket448(j,pending))&&!(options.streamDocumentOriginals460===true&&durableDocumentPacket460(j,pending)))await persist(j);
  try{
   announce('جارٍ إرسال '+pending.length+' من العمليات المحفوظة إلى خدمة المدرسة.');
   const prepared455=options.preparedOperations455||[],preparedIds455=new Set(prepared455.map(o=>o.operationId));
   const out=await send({action:'sync_push',operations:pending.filter(o=>!preparedIds455.has(o.operationId)).map(wireOperation),...(options.atomicAuditCohort348===true?{atomicAuditCohort348:true}:{}),...(options.atomicAttendanceCohort492===true?{atomicAttendanceCohort492:true}:{}),...(prepared455.length?{preparedOperations455:prepared455,auditCohortOrder455:pending.map(o=>o.operationId)}:{})});validateAck(out,j,pending);
   if(options.atomicAttendanceCohort492===true&&(!Array.isArray(out.acknowledgedOperationIds)||out.acknowledgedOperationIds.length!==pending.length||new Set(out.acknowledgedOperationIds).size!==pending.length||!Array.isArray(out.operations)||out.operations.length!==pending.length||(out.rejectedOperations||[]).length||out.serverRevision<1||pending.some(op=>{const rows=out.operations.filter(row=>row.operationId===op.operationId);return rows.length!==1||rows[0].status!=='Applied'||rows[0].serverRevision!==out.serverRevision;})))throw Object.assign(Error('لم يصل إقرار ذري كامل لأصول التحضير؛ ستُفحص الإيصالات الأصلية قبل أي إعادة.'),{code:'ATTENDANCE_COHORT_ACK_UNVERIFIED',details:{retryable:true}});
   for(const op of pending){const accepted=(out.acknowledgedOperationIds||[]).includes(op.operationId),rejected=out.rejectedOperations?.find(x=>x.operationId===op.operationId),state=out.operations?.find(x=>x.operationId===op.operationId);
    if(accepted){op.status='Acknowledged';op.acknowledgedAt=new Date().toISOString();op.receivedByServer=true;op.serverRevision=state?.serverRevision??out.serverRevision;op.serverPhase=state?.status;op.lastError=null;}
    else if(rejected){op.lastError={code:rejected.errorCode,message:rejected.message,retryable:rejected.retryable,details:clone(rejected.details)};op.status=rejected.retryable?'RetryWaiting':/CONFLICT|REUSED/.test(rejected.errorCode)?'Conflict':'Rejected';op.receivedByServer=true;}
    else{op.status='RetryWaiting';op.lastError={code:'ACK_MISSING',message:'لم يقر الخادم هذه العملية.'};}
   }
   // Only the normal coordinator can atomically save ACKs with the next
   // baseline and completed groups. Until then the durable Sending IDs remain
   // recoverable by sync_status; no subsequent write is sent before checkpoint.
   if(!(options.deferAckCommit317===true&&pending.every(x=>x.status==='Acknowledged')))await persist(j);
   assertDeliverable(pending);
   if(pending.every(x=>x.status==='Acknowledged')){announce(pending.some(x=>x.serverPhase==='Prepared')?'وصلت أجزاء العملية؛ جارٍ إكمال المجموعة وتثبيت الإقرار.':'وصل إقرار الخادم؛ جارٍ تثبيت المزامنة على الجهاز.');return;}
   // A valid per-operation response is enough to defer this attempt. The
   // coordinator checkpoints real ACKs and continues independent groups;
   // global authentication, storage and network failures still stop the cycle.
   if(options.deferPending360===true&&pending.every(x=>x.status!=='Sending'))return {pending:true};
  }catch(error){
   // A server ACK does not excuse a rejected local SQLite commit. Stop here,
   // retain its IDs and expose the actual storage failure to the coordinator.
   if(error.localSave327)throw error;
   const unknown=pending.filter(x=>x.status==='Sending');if(unknown.length){for(const op of unknown){op.status='RetryWaiting';op.lastError={code:error.code||'NETWORK_UNCERTAIN',message:String(error.message),retryable:retryable(error)};}await persist(j);
    if(retryable(error)){announce('لم يصل الإقرار، جارٍ التحقق من حالة العملية على الخادم.');try{await statusCheck(j,unknown,send);}catch(checkError){
     if(checkError.localSave327)throw checkError;
     // A failed status request can reveal an expired login, rejected device or
     // certificate failure. Preserve the original uncertain operation, but do
     // not mask that cause as another transport timeout and resend it in a loop.
     const canRetryStatus482=retryable(checkError);
     for(const op of unknown)if(op.status!=='Acknowledged')op.lastError={code:checkError.code||'STATUS_UNAVAILABLE',message:String(checkError.message),retryable:canRetryStatus482};
     await persist(j);if(!canRetryStatus482)throw checkError;
    }}
   }
   if(ops.every(x=>x.status==='Acknowledged'))return;
   if(!retryable(error))throw error;
  }
  // Status may have returned a permanent failure after an uncertain Push.
  // Do not turn that rejection back into Sending on the next retry.
  assertDeliverable(ops);
  if(attempt===delays.length||(w.navigator?.onLine===false&&!w.SchoolHybrid435?.canUseLocal?.()))throw Object.assign(Error('بقيت العمليات محفوظة؛ تعذر تأكيد حالتها الآن. ستُستأنف بنفس المعرفات في الخلفية.'),{code:'SYNC_PENDING_RETRY',details:{retryable:true}});
  announce('العمل محفوظ محليًا؛ إعادة المحاولة بنفس العمليات بعد '+delays[attempt]/1000+' ثانية.');await(options.wait|| (ms=>new Promise(r=>setTimeout(r,ms))))(delays[attempt]);
 }
}
async function pull(auth,known,send){let database=background368()?known.database:clone(known.database),revision=known.revision;for(let n=0;n<1000;n++){
 const out=await send({action:'sync_pull',after:revision});if(out.ok!==true||String(out.schoolId)!==String(auth.schoolId)||out.deltaFrom!==revision||!Number.isSafeInteger(out.revision)||out.revision<revision)throw Error('استجابة الفروق غير مطابقة للأساس.');
 if(out.serverRevision!=null&&(!Number.isSafeInteger(out.serverRevision)||out.serverRevision<out.revision))throw Object.assign(Error('أساس هذا الجهاز متقدم على نسخة الخادم؛ لم تُعتبر المزامنة ناجحة ولم تُحذف المعلقات. راجع استعادة الخدمة الصحيحة أو نسخة الأساس.'),{code:'SYNC_CURSOR_AHEAD'});if(!Array.isArray(out.changes)||typeof out.hasMore!=='boolean')throw Object.assign(Error('استجابة الفروق غير مكتملة؛ لم يتقدم مؤشر التنزيل.'),{code:'SYNC_PULL_INCOMPLETE'});
 if(!out.hasMore&&out.serverRevision!=null&&out.revision!==out.serverRevision)throw Object.assign(Error('لم تصل جميع تغييرات الخادم؛ ستعاد المحاولة بدون حذف المعلقات.'),{code:'SYNC_PULL_INCOMPLETE',details:{retryable:true,revision:out.revision,serverRevision:out.serverRevision}});
 // Empty delta pages advance only the cursor (e.g. prepared transaction parts).
 // Avoid copying the entire school through the worker for a page with no data.
 if(out.changes.length)database=background368()?await w.SchoolBackgroundSync349.apply368(database,out.changes):D().apply(database,out.changes);revision=out.revision;if(!out.hasMore)return {...out,database,data:database,revision};if(!out.changes?.length&&out.revision===out.deltaFrom)throw Error('لم تتقدم مراجعة الفروق.');
 }throw Error('سجل الفروق طويل؛ محفوظ ويمكن استئنافه.');}
// Only window scheduling uses this projection. A transaction always forms
// its own window. It cannot be packed or inspected for dependencies here.
// Keep ordinary operation bodies intact for exact byte and overlap checks.
function windowPlan768(j){
 if(!j.groups.some(g=>g.transactionId||g.completed))return j;
 const ordinary=new Set();
 const groups=j.groups.map(g=>{
  if(!g.completed&&!g.transactionId){for(const id of g.operationIds)ordinary.add(id);return g;}
  return {operationIds:g.operationIds,completed:g.completed,transactionId:g.transactionId,kind:g.kind};
 });
 const operations=j.operations.map(op=>ordinary.has(op.operationId)?op:{operationId:op.operationId});
 return {groups,operations};
}
function deliveryWindows(j){
 // Keep persisted IDs, payloads and business-group boundaries immutable. Only
 // coalesce transport/checkpoint work for independent data groups. Financial,
 // academic lifecycle and guardian graph transactions stay isolated and ordered.
 const protectedTables=new Set(['years','financialYears','academicStages292','gradeLevels292','classes','classCurricula','classSubjects','feePlans','feeRangePlans','invoices','financialVouchers','payments','expenses','salaryTransactions','openingBalances','bookPurchases','purchaseReturns','studentInvoiceReturns','financialAccounts','inventoryMovements292','inventoryOpeningBalances','stockTransfers','stockAdjustments']);
 const byId=new Map(j.operations.map(op=>[op.operationId,op])),windows=[];let packed=[],info=[],count=0,bytes=0;
 const flush=()=>{if(packed.length)windows.push(packed);packed=[];info=[];count=0;bytes=0;};
 for(const group of j.groups){if(group.completed)continue;
  const ops=group.operationIds.map(id=>byId.get(id));if(ops.some(x=>!x))throw Error('معرف عملية مفقود من دفتر المزامنة؛ لم تُرسل الدفعة.');
  const protectedGroup=!!group.dependsOnOperationIds510?.length||group.kind!=='data'||!!group.transactionId||ops.some(op=>op.payload.transactionId)||group.changes.some(c=>protectedTables.has(c.path[0])||c.path[0]==='v12'&&['journalEntries','journalLines','yearClosings','yearReopenings','feePolicies250','feeSettingsAudit292','studentCreditApplications326'].includes(c.path[1])||c.beforeExists&&(['guardians','guardianLinks','studentGuardians292'].includes(c.path[0])||c.path[0]==='students'&&c.path.includes('guardianId')));
  if(protectedGroup||ops.length>20){flush();windows.push([group]);continue;}
  const size=ops.reduce((sum,op)=>sum+new TextEncoder().encode(JSON.stringify(op)).length,0);
  // Byte cap includes both payload and payloadJson in the actual wire object.
  // A single previously accepted large part remains intact, never re-ID'd.
  const currentInfo=groupInfo326(group);if(info.some(p=>{return currentInfo.paths.some(a=>p.paths.some(b=>overlap326(a,b)))||[...currentInfo.reads,...currentInfo.writes].some(k=>p.writes.has(k));}))flush();
  if(count+ops.length>20||packed.length&&bytes+size>512*1024)flush();
  packed.push(group);info.push(currentInfo);count+=ops.length;bytes+=size;
 }flush();return windows;
}
// Old 490 ordinary chunks can split one attendance finalization between its
// deleted/updated records and its lock. Recover only that complete, narrow
// proposal; the immutable originals and their original grouping remain intact.
const attendanceMessages492=new Set(['تغيير هذا السجل لا يطابق القرار المتحقق: attendance','تغيير هذا السجل لا يطابق القرار المتحقق: attendancePeriods','حذف التحضير لا يطابق اختصار يوم مرحّل.','ترحيل التحضير غير مكتمل.']);
const attendanceLegacyError492=error=>error?.code==='BUSINESS_RULE_REJECTED'&&attendanceMessages492.has(error.message);
function attendanceShape492(changes,base,userId){
 const selector=p=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===1&&['string','number'].includes(typeof p.id)&&String(p.id)!==''?String(p.id):null;
 const locks=changes.filter(c=>['attendanceLocks','attendancePeriodLocks'].includes(c.path?.[0]));if(locks.length!==1)return null;
 const lockChange=locks[0],p=lockChange.path,lock=lockChange.after;
 if(p.length!==2||selector(p[1])===null||lockChange.beforeExists!==false||lockChange.afterExists!==true||!lock||String(lock.id)!==selector(p[1])||lock.locked!==true)return null;
 const period=p[0]==='attendancePeriodLocks',table=period?'attendancePeriods':'attendance',fields=period?['yearId','classId','date','period','subjectId','staffId']:['yearId','classId','date'];
 if(fields.some(k=>lock[k]==null||String(lock[k])===''))return null;
 const same=row=>!!row&&fields.every(k=>String(row[k]??(k==='yearId'?base?.settings?.academicYearId:''))===String(lock[k]));
 const record=(c,before)=>c.path.length===2?(before?c.beforeExists&&c.before:c.afterExists&&c.after):(base?.[table]||[]).find(row=>String(row.id)===selector(c.path[1]));
 let audit=0,mirror=0,records=0;const seen=new Set();
 const belongs=c=>{
  const path=c.path;if(!Array.isArray(path)||c.ensureCollection===true)return false;
  if(path[0]===p[0])return c===lockChange;
  if(path[0]===table){if(path.length<2||path.length>3||selector(path[1])===null||path.length===3&&typeof path[2]!=='string')return false;const prior=record(c,true),next=record(c,false);return !!(prior||next)&&(!prior||same(prior))&&(!next||same(next));}
  const a=path[0]==='v12'&&path.length===3&&path[1]==='auditChain',m=path[0]==='v6AuditLog'&&path.length===2,row=c.after;
  return (a||m)&&selector(path.at(-1))!==null&&c.beforeExists===false&&c.afterExists===true&&row&&String(row.id)===selector(path.at(-1))&&String(row.userId)===String(userId)&&row.action==='حفظ التحضير';
 };
 for(const c of changes){const key=JSON.stringify(c.path);if(seen.has(key)||!belongs(c))return null;seen.add(key);if(c.path[0]===table)records++;else if(c.path[0]==='v12')audit++;else if(c.path[0]==='v6AuditLog')mirror++;}
 if(!records||audit!==1||mirror!==1)return null;
 return {key:JSON.stringify([table,...fields.map(k=>String(lock[k]))]),table,lockChange,belongs};
}
function attendanceCohorts492(j,base){
 if(!systemAdministrator461()||!Array.isArray(j?.groups)||!Array.isArray(j.operations))return [];
 const byId=new Map(j.operations.map(op=>[op.operationId,op]));if(byId.size!==j.operations.length)return [];
 const candidates=j.groups.filter(group=>!group.completed&&group.kind==='data'&&!group.transactionId&&group.operationIds?.length===1).map(group=>({group,op:byId.get(group.operationIds[0])})).filter(({group,op})=>op&&op.payload&&Object.keys(op.payload).length===1&&Array.isArray(op.payload.changes)&&op.payload.changes.length>0&&op.payload.changes.length<=50&&!op.yearCloseTransactionId&&D().equal(canonical(group.changes),canonical(op.payload.changes)));
 const out=[],used=new Set();
 for(const seed of candidates){
  const locks=seed.op.payload.changes.filter(c=>['attendanceLocks','attendancePeriodLocks'].includes(c.path?.[0]));if(locks.length!==1||used.has(seed.group))continue;
  const lock=locks[0],period=lock.path[0]==='attendancePeriodLocks',table=period?'attendancePeriods':'attendance',fields=period?['yearId','classId','date','period','subjectId','staffId']:['yearId','classId','date'];
  if(!lock.after||lock.after.locked!==true)continue;
  const inScope=c=>{if(![table,lock.path[0]].includes(c.path?.[0]))return false;const row=c.path.length===2?(c.afterExists?c.after:c.before):(base?.[table]||[]).find(row=>String(row.id)===String(c.path[1]?.id));return !!row&&fields.every(k=>String(row[k]??(k==='yearId'?base?.settings?.academicYearId:''))===String(lock.after[k]));};
  const selected=candidates.filter(item=>item.op.baseRevision===seed.op.baseRevision&&item.op.payload.changes.some(inScope));
  if(selected.length<2||selected.length>20||selected.some(item=>used.has(item.group)))continue;
  const changes=selected.flatMap(item=>item.op.payload.changes),shape=attendanceShape492(changes,base,j.userId);if(!shape)continue;
  const groups=selected.map(item=>item.group),ops=selected.map(item=>item.op),wires=ops.map(op=>JSON.stringify(wireOperation(op))),membership=groups.map(g=>JSON.stringify([g.kind,g.transactionId,g.operationIds,g.changes]));
  const identity=JSON.stringify([j.endpoint,j.schoolId,j.userId,j.deviceId]);
  if(new Set(ops.map(op=>op.operationId)).size!==ops.length||ops.some(op=>!Number.isSafeInteger(op.baseRevision)||op.baseRevision<0))continue;
  const valid=()=>systemAdministrator461()&&identity===JSON.stringify([j.endpoint,j.schoolId,j.userId,j.deviceId])&&scope(j,w.SchoolSyncProfileCore?.config?.(w.db)?.endpoint,{schoolId:w.SchoolSyncProfileCore?.config?.(w.db)?.schoolId})&&ops.every((op,i)=>j.operations.includes(op)&&j.operations.filter(row=>row.operationId===op.operationId).length===1&&j.groups.filter(group=>group.operationIds?.includes(op.operationId)).length===1&&JSON.stringify(wireOperation(op))===wires[i])&&groups.every((group,i)=>j.groups.includes(group)&&JSON.stringify([group.kind,group.transactionId,group.operationIds,group.changes])===membership[i]);
  if(!valid())continue;out.push({groups,ops,valid,key:shape.key});groups.forEach(g=>used.add(g));
 }
 return out;
}
async function verifyAttendanceOriginals492(proof){
 if(!proof.valid())throw sessionError();
 for(const op of proof.ops){if(typeof op.payloadJson!=='string'||new TextEncoder().encode(op.payloadJson).length>1024*1024||await sha(op.payloadJson)!==op.payloadHash||!D().equal(canonical(JSON.parse(op.payloadJson)),canonical(op.payload)))throw Object.assign(Error('تغير أصل التحضير المحفوظ؛ لم يُعَد استخدام معرفه.'),{code:'PAYLOAD_HASH_MISMATCH'});if(!proof.valid())throw sessionError();}
}

// The authenticated principal is an immutable user id. A login rename can commit
// between sync_apply and its receipt lookup. Never retry as an unverified account.
function ownRename720(known,d,user){
 const id=String(user?.id??'');if(!id)return null;
 const byId=(database)=>(database?.users||[]).find(row=>String(row.id)===id);
 const proposed=byId(d),prior=byId(known?.database);
 const name=value=>String(value||'').trim().toLowerCase();
 const next=name(proposed?.username),base=name(prior?.username),session=name(user.username);
 const old=base!==next?base:session;
 if(!next||!old||old===next||!proposed||proposed.active===false||proposed.deletedAt)return null;
 const audit=(d.v12?.accountAudit292||[]).find(row=>row.action==='update'&&String(row.actorId)===id&&String(row.targetUserId)===id&&
  String(row.before?.id)===id&&String(row.after?.id)===id&&name(row.before.username)===old&&name(row.after.username)===next);
 return audit?{id,old,next}:null;
}
function renameTransport720(endpoint,auth,rename,transmit,assertSession){
 let verified='',grant='',checking=null;
 const packet=(action,username)=>({...auth,...action,username,adminUsername:username,expectedActorId720:rename.id,...(grant?{managerCredential375:grant}:{})});
 const refused=e=>(e?.code||e?.details?.code||e?.errorCode)==='LOGIN_FAILED';
 async function authorize(username){
  const probe=packet({action:'account_login',authorizationOnly:true,managerCredential375Version:1,adminAccessVersion:2},username);
  const result=await transmit(probe);assertSession();
  if(result?.ok===false)throw Object.assign(Error(result.message||'تعذر التحقق من الحساب.'),{code:result.code||result.errorCode});
  if(result?.actorBinding720Version!==1||result.authorizationOnly!==true||result.accountAuthenticated!==true||result.syncAuthorized!==true||result.adminKeyVerified!==true||
     String(result.user?.id)!==rename.id||String(result.user?.username||'').toLowerCase()!==username||result.schoolId!==auth.schoolId||!/^MG375-[a-f0-9]{64}$/.test(result.managerCredential375||''))
    throw Error('لم يؤكد خادم المدرسة حساب المدير بعد تغيير اسم الدخول. حدّث خدمة المزامنة ثم أعد المحاولة.');
  verified=username;grant=result.managerCredential375;
  const settings=w.db.settings,installationId=auth.installationId||auth.deviceId;
  settings.managerCredential375={credential:grant,userId:rename.id,username,schoolId:auth.schoolId,endpoint,installationId};
  if(username===rename.next){
   const local=w.db.users.find(row=>String(row.id)===rename.id);w.currentUser.username=local.username;w.currentUser.name=local.name;
   if(String(settings.offlineAccount?.userId)===rename.id)settings.offlineAccount.username=username;
  }
  await w.SchoolAutoSync?.saveLocal370?.(w.db);assertSession();
  if(username===rename.next&&w.__schoolNativeHost&&w.schoolAppNavigate){
   w.__schoolSessionPersist={userId:rename.id,username,password:auth.password||auth.adminPassword,schoolId:auth.schoolId};
   w.schoolAppNavigate('schoolapp://session-set');
  }
 }
 async function initialize(){
  const capability=await transmit({action:'health'});assertSession();
  if(capability?.actorBinding720Version!==1)throw Error('يتطلب تغيير اسم دخول المدير تحديث خدمة المزامنة إلى الإصدار 720.');
  const first=String(auth.username||auth.adminUsername||'').toLowerCase()===rename.next?rename.next:rename.old;
  try{await authorize(first);}catch(e){if(!refused(e))throw e;await authorize(first===rename.old?rename.next:rename.old);}
 }
 return async action=>{
  if(!checking)checking=initialize();
  await checking;assertSession();
  try{
   const result=await transmit(packet(action,verified));assertSession();
   if(result?.ok===false&&refused(result))throw Object.assign(Error(result.message),{code:'LOGIN_FAILED'});
   return result;
  }catch(e){
   if(!refused(e)||verified!==rename.old)throw e;
   await authorize(rename.next);assertSession();
   return transmit(packet(action,verified));
  }
 };
}

function completedHistory768(j){
 // Do not materialize a single attachment just to discard the two payload fields.
 const tail=j.operations.slice(-500).map(op=>Object.fromEntries(Object.keys(op)
  .filter(key=>key!=='payload'&&key!=='payloadJson').map(key=>[key,op[key]])));
 return tail.length===500?tail:[...(j.history||[]).slice(tail.length-500),...tail];
}
async function request(endpoint,body,known,raw,options={}){
 const auth={...body};delete auth.database;delete auth.data;auth.responseMode='compact';delete auth.action;
 const assertSession=sessionGuard479();
 const yieldToInput365=async(j,ops)=>{
  if(!w.SchoolInputActivity302){
   if(typeof setTimeout==='function'&&ops.some(op=>op.payload?.fragment)){
    await new Promise(resolve=>setTimeout(resolve,0));assertSession();assertJournal(j);
   }
   return;
  }
  const started445=Date.now();
  await new Promise(resolve=>setTimeout(resolve,0));assertSession();
  // The worker handles preparation and these exact originals already have a
  // native commit. Yield to UI tasks, then dispatch without waiting for typing
  // or scrolling to end. Cold, changed and browser journals keep the idle gate.
  if(inputIndependentPacket446(j,ops))return;
  while(Date.now()-started445<800&&(w.SchoolInputActivity302.typing?.()||w.SchoolInputActivity302.busy?.())){
   await new Promise(resolve=>setTimeout(resolve,100));assertSession();
  }
 };
 if(!auth.deviceId)auth.deviceId=String(auth.installationId||w.SchoolAutoSync?.deviceId326?.()||w.__schoolNativeInstallationId||'');
 const transmit=value=>w.SchoolReliableSync?w.SchoolReliableSync.request(endpoint,value,raw):raw(endpoint,value);
 const rename=ownRename720(known,w.db,w.currentUser);
 const guarded=rename?renameTransport720(endpoint,auth,rename,transmit,assertSession):null;
 const send=async packet=>{
  await w.SchoolAutoSync?.waitForLocalWrites430?.();assertSession();
  try{return await(guarded?guarded(packet):transmit({...auth,...packet}));}
  finally{await w.SchoolAutoSync?.waitForLocalWrites430?.();assertSession();}
 };
 if(['pull','download'].includes(body.action)){
  try{const result=await pull(auth,known,send);assertSession();return result;}catch(e){if(['ACK_BOOTSTRAP_REQUIRED','DELTA_BASE_UNAVAILABLE'].includes(e.code||e.details?.code))return null;throw e;}
 }
 let j=w.db._localSyncAck317;
 if(j?.operations?.some(x=>x.status!=='Acknowledged')&&!scope(j,endpoint,auth))throw Error('يوجد Outbox لمدرسة أو مستخدم آخر؛ لا يجوز إرساله بهذه الجلسة.');
 if(!scope(j,endpoint,auth)){const assertPlan=asyncPlanGuard510(j,known),next=await planJournal368(endpoint,auth,known,body.database||w.db);assertPlan();await w.SchoolAutoSync?.waitForLocalWrites430?.();assertPlan();j=next;w.db._localSyncAck317=j;await persist(j);}
 else if(j.groups?.every(x=>x.completed)){const history=completedHistory768(j);j.operations=[];j.groups=[];j.history=history;await appendIndependent326(j,endpoint,auth,known,body.database||w.db);await persist(j);}
 else await appendIndependent326(j,endpoint,auth,known,body.database||w.db);
 // A legacy server must not ACK fragments as empty changes. Keep durable IDs
 // pending until the matching extension is installed; never use legacy Push.
 const fragments=j.operations.some(x=>x.payload?.fragment)&&j.groups.some(x=>!x.completed),usageMetadata=j.groups.some(g=>!g.completed&&g.changes.some(c=>c.path[0]==='v12'&&(c.path.length===2&&c.path[1]==='operationCount'||c.path.length===3&&c.path[1]==='schoolLicenseUsage'&&['trialUsed','licenseUsed'].includes(c.path[2]))));
 if(fragments||usageMetadata){const capability=await send({action:'health'});if(fragments&&(capability?.ok!==true||Number(capability.syncPayloadFragmentVersion)!==1))throw Object.assign(Error('خدمة المدرسة تحتاج تحديث تجزئة المرفقات322. ارفع School_Sync_ACK_317.php وSchool_Sync_API_v13_9_3.php المطابقين ثم أعد المحاولة؛ العمليات محفوظة بنفس المعرفات ولم ترسل بطريقة قديمة.'),{code:'SYNC_FRAGMENT_UPGRADE_REQUIRED',details:{retryable:true}});
  if(usageMetadata&&(capability?.ok!==true||Number(capability.syncUsageMetadataVersion)!==1))throw Object.assign(Error('خدمة المدرسة تحتاج ملفات المزامنة327 لمعالجة سجلات العمليات بين الكمبيوتر والجوال. ارفع حزمة PHP المطابقة ثم أعد المحاولة؛ البيانات محفوظة محليًا بنفس معرّفات العمليات.'),{code:'SYNC_METADATA_UPGRADE_REQUIRED',details:{retryable:true}});
 }
 await recoverGuardRejections346(j,send);assertSession();
 const liveUser=w.currentUser,liveDb=w.db;let current=known,downloaded=false,localCommitProof317=null;
 const checkpoint=async (groups,atSend=accountingPaths327.map(path=>({path,field:accountingValue327(w.db,path)})))=>{
  const {accepted,acceptedGroups,priorPhases,validate}=checkpointWindow760(j,groups);
  const out=await pull(auth,current,send);
  assertSession();validate();
  const accounting=await accountingContext327(j,accepted,current,out,atSend,known.database,send),fused408=background368()&&!accounting&&w.SchoolAutoSync?.checkpoint408===true&&typeof w.SchoolBackgroundSync349.mergeAccepted408==='function',predicted=fused408?null:background368()&&!accounting?await w.SchoolBackgroundSync349.predict368(current.database,acceptedGroups,current.revision):predictAccepted327(current.database,acceptedGroups,current.revision,accounting);await w.SchoolAutoSync?.waitForLocalWrites430?.();assertSession();
  validate();
  const priorGroups=accepted.map(group=>({group,completed:group.completed})),priorExclusions=clone(w.db?._localSyncV2?.excludedChanges326);
  for(const group of accepted)group.completed=true;for(const {op} of priorPhases){if(op.serverPhase==='Prepared')op.serverPhase='Applied';}
  try{
   const checkpointContext515={database:liveDb,user:liveUser,schoolId:body.schoolId,endpoint,predicted,...(fused408?{prediction408:{base:current.database,groups:acceptedGroups,revision:current.revision}}:{}),accounting327:accounting,allowPartial326:true,serverRevision:out.serverRevision??out.revision,journal317:j,final317:j.groups.every(g=>g.completed)};
   checkpointProofs515.set(checkpointContext515,{database:liveDb,user:liveUser,epoch:w.__workspaceEpoch,schoolId:body.schoolId,endpoint,journal:j,remote:out.database,revision:out.revision,before:w.SchoolLocalBaseline428?.isSealedBase431?.(current.database)===true&&Object.isFrozen(current.database)?current.database:clone(current.database),priorRevision:current.revision,predicted:predicted?clone(predicted):null,plan:fused408?{groups:clone(acceptedGroups),revision:current.revision}:null});
   let committed;
   try{committed=await w.SchoolAutoSync?.checkpoint316?.(out.database,out.revision,checkpointContext515);}
   finally{checkpointProofs515.delete(checkpointContext515);}
   if(committed?.journalCommitted317!==true){const exclusions=w.db?._localSyncV2?.excludedChanges326;if(exclusions?.length){const remaining=D().diff(out.database,w.db);w.db._localSyncV2.excludedChanges326=exclusions.filter(x=>remaining.some(c=>overlap326(x.path,c.path)));}await persist(j);}
   localCommitProof317=committed?.localCommitProof317||null;current={database:out.database,revision:out.revision};downloaded=true;
  }catch(error){for(const before of priorGroups)before.group.completed=before.completed;for(const before of priorPhases){if(before.phase===undefined)delete before.op.serverPhase;else before.op.serverPhase=before.phase;}if(w.db===liveDb&&w.db._localSyncV2){if(priorExclusions===undefined)delete w.db._localSyncV2.excludedChanges326;else w.db._localSyncV2.excludedChanges326=priorExclusions;}localCommitProof317=null;throw error;}
  finally{if(accounting)accountingContexts327.delete(accounting);}
 };
 // Recover only the verified complete attendance proposal from ordinary old
 // groups. A missing capability, incomplete cohort or real rejection never
 // causes its individual chunks to be sent independently by this cycle.
 const attendanceProofs492=attendanceCohorts492(j,current.database),attendanceDeferred492=new Set(attendanceProofs492.flatMap(proof=>proof.groups));
 let attendanceHealth492;
 for(const proof of attendanceProofs492){
  const {groups,ops}=proof;
  if(w.SchoolAutoSync?.localWritesWaiting402?.())break;
  if(String(j.deviceId)!==String(auth.deviceId||auth.installationId||''))continue;
  const eligible=op=>!['Skipped','Conflict'].includes(op.status)&&(op.status!=='Rejected'||attendanceLegacyError492(op.lastError)&&!op.attendanceCohortRecovery492);
  if(ops.some(op=>!eligible(op)))continue;
  const ours=new Set(ops),externalHeld=heldGroups326({groups:j.groups,operations:j.operations.map(op=>ours.has(op)?{...op,status:'Pending'}:op)});
  if(groups.some(group=>externalHeld.has(group)))continue;
  await verifyAttendanceOriginals492(proof);assertSession();assertJournal(j);
  if(!attendanceHealth492)attendanceHealth492=await send({action:'health'});
  if(attendanceHealth492?.ok!==true||attendanceHealth492.runtime!=='ASP.NET Core'||attendanceHealth492.atomicAttendanceCohort492Version!==1){announce('أصول التحضير القديمة محفوظة؛ يلزم تحديث خدمة المدرسة لاسترداد اليوم كاملًا.');continue;}
  if(!proof.valid())throw sessionError();
  const prior=ops.map(op=>({status:op.status,error:clone(op.lastError),review:op.revalidationHistory?.at(-1)}));
  const receipts=await send({action:'sync_status',operationIds:ops.map(op=>op.operationId)});assertSession();assertJournal(j);if(!proof.valid())throw sessionError();
  if(receipts?.ok!==true||String(receipts.schoolId)!==j.schoolId)throw sessionError();
  const states=statusPage477(receipts,ops),applied=[...states.values()].filter(row=>row.status==='Applied'&&row.phase==='Applied');
  if(applied.length&&(applied.length!==ops.length||new Set(applied.map(row=>row.revision)).size!==1))throw Object.assign(Error('بعض أصول التحضير اعتمدت بحالة مختلفة؛ يلزم مراجعة الإقرارات قبل الاسترداد، دون تكرار الأثر.'),{code:'ATTENDANCE_COHORT_PARTIALLY_APPLIED',details:{retryable:false}});
  if(!applied.length&&ops.some((op,i)=>{const row=states.get(op.operationId);return row.status!=='NotFound'&&(row.status!=='Failed'||!attendanceLegacyError492({code:row.errorCode,message:row.message})||op.attendanceCohortRecovery492&&!(prior[i].status==='Pending'&&prior[i].review?.kind==='ValidationRetry')&&prior[i].error?.retryable!==true);}))continue;
  await statusCheck(j,ops,async()=>receipts);assertSession();if(!proof.valid())throw sessionError();
  if(!applied.length){
   for(const op of ops){if(op.status==='Rejected'){op.attendanceCohortRecovery492={at:new Date().toISOString(),previousError:clone(op.lastError)};op.status='RetryWaiting';}op.lastError=null;}
   await persist(j);assertSession();if(!proof.valid())throw sessionError();
   try{await deliver(j,ops,send,{...options,atomicAttendanceCohort492:true,deferPending360:true,deferAckCommit317:!!w.SchoolAutoSync?.commitLocal327});}
   catch(error){
    const code=String(error.code||error.details?.code||'');
    if(error.localSave327||retryable(error)||!(/^(ATTENDANCE_COHORT_|AUDIT_COHORT_PARTIALLY_APPLIED|BUSINESS_RULE_REJECTED|OPERATION_CONFLICT|OPERATION_VALIDATION)/.test(code)))throw error;
    for(const op of ops)if(op.status!=='Acknowledged'){op.status=/CONFLICT|PARTIALLY/.test(code)?'Conflict':'Rejected';op.lastError={code,message:String(error.message),retryable:false};}
    await persist(j);announce('بقيت أصول التحضير للمراجعة بعد تحقق الخدمة؛ تستمر العمليات المستقلة.');continue;
   }
  }
  if(!proof.valid())throw sessionError();await checkpoint(groups);
 }

 // Recover existing interleaved audit transactions without rewriting a single
 // original part. Prepared receipts alone are not a completed transaction.
 const auditCycles=w.SchoolOperationBatch305?.auditCycles348?.(j.groups.filter(g=>!g.completed))||[];
 let auditCapability455=null;
 if(auditCycles.length){auditCapability455=await send({action:'health'});if(auditCapability455?.runtime!=='ASP.NET Core'||Number(auditCapability455.atomicAuditCohort348Version)!==1)throw Object.assign(Error('خدمة API تحتاج تحديث معالجة مجموعات التدقيق المترابطة؛ الأصول محفوظة محليًا.'),{code:'AUDIT_COHORT_UPGRADE_REQUIRED',details:{retryable:true}});}
 for(const groups of auditCycles){
  if(w.SchoolAutoSync?.localWritesWaiting402?.())break;
  const held=heldGroups326(j);if(groups.some(g=>held.has(g)))continue;
  const ops=windowOperations760(j,groups);if(ops.some(o=>!o))throw Object.assign(Error('أحد أصول دفعة التدقيق غير موجود؛ لم يُنشأ بديل عنه.'),{code:'AUDIT_COHORT_LIMIT',details:{retryable:false}});
  const prepared455=ops.length>20?ops.filter(o=>o.payload?.transactionId&&o.payload.commit===false&&Number.isSafeInteger(o.payload.partIndex)&&o.payload.partIndex>=0&&o.payload.partIndex<o.payload.partCount-1):[];
  if(ops.length>20&&(Number(auditCapability455?.preparedAuditCohort455Version)!==1||!prepared455.length||ops.length-prepared455.length>20))throw Object.assign(Error('استرداد أجزاء التدقيق الكبيرة يحتاج خدمة استقبال الأجزاء المحفوظة المطابقة؛ بقيت الأصول محفوظة.'),{code:'AUDIT_COHORT_LIMIT',details:{retryable:false}});
  if(rememberAccountingBase327(w.db?._localSyncV2?.conflictBase326||known.database))await persist(j);
  const atSend=accountingPaths327.map(path=>({path,field:accountingValue327(w.db,path)}));
  const statuses455=async packet=>{const pages=[];for(let at=0;at<packet.operationIds.length;at+=50){const page=await send({action:'sync_status',operationIds:packet.operationIds.slice(at,at+50)});if(page?.ok!==true||String(page.schoolId)!==j.schoolId)throw Error('استجابة إقرارات الأجزاء لا تطابق المدرسة الحالية.');pages.push(...(page.operations||[]));}return {ok:true,schoolId:j.schoolId,operations:pages};};
  await statusCheck(j,ops,ops.length>50?statuses455:send);
  try{
   // Existing multipart receipts are durable preparation only. No final part
   // is sent alone: the original business groups still commit atomically.
   if(prepared455.length)for(const group455 of groups){const partIds455=new Set(group455.operationIds),parts455=prepared455.filter(o=>partIds455.has(o.operationId));for(const packet455 of operationPackets(parts455))await deliver(j,packet455,send,{...options,streamYearOriginals448:yearStream448([group455]),deferPending360:true,deferAckCommit317:!!w.SchoolAutoSync?.commitLocal327});}
   await deliver(j,ops,send,{...options,atomicAuditCohort348:true,...(prepared455.length?{preparedOperations455:prepared455.map(o=>({operationId:o.operationId,payloadHash:o.payloadHash}))}:{}),deferPending360:true,deferAckCommit317:!!w.SchoolAutoSync?.commitLocal327});
  }
  catch(error){if(error.localSave327||!ops.some(permanent326))throw error;announce('بقيت مجموعات التدقيق المرفوضة للمراجعة؛ يجري استكمال المجموعات المستقلة.');continue;}
  await checkpoint(groups,atSend);
 }
 const windowIds368=background368()?await w.SchoolBackgroundSync349.windows368(windowPlan768(j)):null;assertSession();assertJournal(j);
 const byFirst368=windowIds368&&new Map(j.groups.map(group=>[group.operationIds[0],group]));
 const windows368=windowIds368?windowIds368.map(ids=>ids.map(id=>{const group=byFirst368.get(id);if(!group)throw sessionError();return group;})):deliveryWindows(j);
 let checkpoints368=[],checkpointFields368;
 const flushCheckpoints368=async()=>{if(!checkpoints368.length)return;const groups=checkpoints368,fields=checkpointFields368;checkpoints368=[];checkpointFields368=null;await checkpoint(groups,fields);};
 for(const windowGroups of windows368){
  // Yield only between complete business groups. The current multipart group
  // and its durable checkpoint retain the original receipts. Response application
  // waits for a local writer; it never makes that writer await the network.
  // Deferred originals retain their IDs and resume after the writer releases.
  if(w.SchoolAutoSync?.localWritesWaiting402?.())break;
  // These windows were already proved independent by deliveryWindows. Keep
  // transport packets at20, with immutable originals proved durably saved;
  // download/baseline/ACK checkpoints remain at100 ordinary/grade originals.
  // Financial, year, fragments, usage and accounting proof windows retain their
  // immediate checkpoint and existing transaction/Prepared semantics.
  const batchCheckpoint368=background368()&&windowGroups.length>1&&windowGroups.every(g=>g.kind==='data'&&!g.transactionId&&g.changes.every(c=>!accountingPath327(c.path)&&(c.path[0]!=='v12'||['gradeSubmissions','gradeReopenGrants','operationLedger','notifications'].includes(c.path[1]))));
  if(!batchCheckpoint368)await flushCheckpoints368();
  const held=heldGroups326(j),groups=windowGroups.filter(g=>!held.has(g)&&!attendanceDeferred492.has(g));if(!groups.length)continue;
  if(rememberAccountingBase327(w.db?._localSyncV2?.conflictBase326||known.database))await persist(j);
  const atSend=accountingPaths327.map(path=>({path,field:accountingValue327(w.db,path)})),ops=windowOperations760(j,groups),uncertain=ops.filter(o=>['Sending','RetryWaiting','AppliedButAckLost'].includes(o.status));
  for(let at=0;at<uncertain.length;at+=50){announce('جارٍ التحقق من إقرارات العمليات المحفوظة.');try{await statusCheck(j,uncertain.slice(at,at+50),send);}catch(error){if(error.localSave327||!retryable(error))throw error;}}
  // Let the first navigation event run before measuring large JSON bodies.
  // No durable original, local-write barrier or acknowledgement is skipped.
  if(ops.some(op=>op.payload?.fragment)&&typeof setTimeout==='function'){
   await new Promise(resolve=>setTimeout(resolve,0));assertSession();assertJournal(j);
  }
  for(const packet of packetStream(ops)){await yieldToInput365(j,packet);const blocked=heldGroups326(j),eligible=new Set(groups.filter(g=>!blocked.has(g)).flatMap(g=>g.operationIds)),pending=packet.filter(o=>eligible.has(o.operationId));if(!pending.length)continue;
    try{await deliver(j,pending,send,{...options,streamGradeOriginals374:gradeStream374(groups)&&!pending.some(o=>o.payload?.fragment),streamOrdinaryOriginals404:batchCheckpoint368&&typeof w.SchoolAutoSync?.commitLocal327==='function'&&typeof w.SchoolAutoSync?.checkpoint316==='function',streamYearOriginals448:yearStream448(groups),streamDocumentOriginals460:groups.every(g=>g.kind==='data'),deferPending360:true,deferAckCommit317:!!w.SchoolAutoSync?.commitLocal327});}catch(error){if(error.localSave327||!pending.some(permanent326))throw error;announce('بقيت العملية المرفوضة للمراجعة؛ يجري استكمال المجموعات المستقلة.');}
  }
  if(batchCheckpoint368){if(!checkpoints368.length)checkpointFields368=atSend;checkpoints368.push(...groups);if(checkpoints368.reduce((count,g)=>count+g.operationIds.length,0)>=100)await flushCheckpoints368();}
  else await checkpoint(groups,atSend);
 }
 await flushCheckpoints368();
 if(!downloaded)await checkpoint([]);
 const held=heldGroups326(j),pending=j.operations.filter(o=>!completed326(o)),rejected=pending.filter(o=>o.status==='Rejected'),conflicts=pending.filter(o=>o.status==='Conflict'),skipped=j.operations.filter(excluded326).length+(j.history||[]).filter(excluded326).length;
 const finalById760=held.size?operationIndex760(j).first:null,heldCount=[...held].filter(([group])=>!group.operationIds.some(id=>permanent326(finalById760.get(id)))).length,partial=pending.length>0||!!w.db?._localSyncV2?.conflictPaths326?.length||!!w.db?._localSyncV2?.excludedChanges326?.length;
 return {ok:true,partial,schoolId:body.schoolId,revision:current.revision,serverRevision:current.revision,database:current.database,data:current.database,pendingCount:pending.length,rejectedCount:rejected.length,conflictCount:conflicts.length,dependencyGroupCount:heldCount,skippedCount:skipped,acknowledgedOperationIds:j.operations.filter(x=>x.status==='Acknowledged').map(x=>x.operationId),localCommitProof317};
}
return {ownRename720,renameTransport720,yearRepairId691,correctYear691,request,rows,createJournal,planIndependent768,validationBoundaries528,checkpointProjection515,captureLocalBoundary510,guardLocalBoundary510,sealLocalBoundary510,deliver,statusCheck,attendanceCohorts492,verifyAttendanceOriginals492,reviewApprovedSnapshot489,inspectRejected472,revalidateRejected,revalidateConflicts,recoverGuardRejections346,skippedNoopBankAudit359,restoreSkippedBankAudit359,validationRetryCode338,deliveryWindows,operationPackets,wireOperation,canonical,delays,heldGroups326,appendIndependent326,skip326,rebuildRejected326,rebuildGradeBatches331,gradeBatchRepair331,overlap326,predictAccepted327,predictBackground368,usageEpoch327,accountingCheckpoint327,rememberAccountingBase327,hasDurableOriginals445,reviewRejected461,applyRepair461,discardRepair461,systemAdministrator461,repairProjection461,repairDependencies461,ownsRepairCommit513};
});
