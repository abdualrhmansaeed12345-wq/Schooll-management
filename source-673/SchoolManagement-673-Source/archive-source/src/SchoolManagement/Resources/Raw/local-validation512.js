/* Offline, before-write checks. The unchanged server still decides acceptance. */
(function(w,d){
'use strict';
const D=w.SchoolDelta250,core=w.SchoolLocalValidation512Core?.create({delta:D,rules:w.SchoolLocalBusinessRules512,retainCheckedSnapshot});
function retainCheckedSnapshot(input,proof,snapshot){
 if(active&&active.checkingInput===input)active.checkedSnapshot={proof,snapshot};
}
if(!core)throw Error('تعذر تحميل فحص العمليات قبل الحفظ.');
let baseline=null,owner=null,active=null,projection=null,remoteBase=null,remoteRevision515=null,knownCheckpoint515=null,examinedCheckpoint529=null,knownRestore='',knownRepair513=null,examinedRepair730=null,reviewRequired=false,preparation730=null,authenticatedLocal580=null;
const copy=value=>value===undefined?undefined:D.copy(value);
const rejectedRollbacks529=new WeakMap();
let accepted753=null;
const school=database=>String(database?.settings?.schoolCode||database?.v12?.tenant?.schoolId||database?.settings?.syncV6?.schoolId||'');
const session=()=>({database:w.db,actor:w.currentUser,actorId:String(w.currentUser?.id??''),epoch:w.__workspaceEpoch,school:school(w.db)});
const same=(a,b)=>!!a&&!!b&&a.database===b.database&&a.actor===b.actor&&a.actorId===b.actorId&&a.epoch===b.epoch&&a.school===b.school;
const sameWorkspace=(a,b)=>!!a&&!!b&&a.epoch===b.epoch&&a.school===b.school;
const restoreKey=database=>{const marker=database?._localSyncV2?.authoritativeRestore512;return marker?.applied===true?JSON.stringify([marker.restoreId,marker.schoolId,marker.revision]):'';};
function eligible(){const u=w.currentUser,data=w.db;return !!u&&!!data&&u.active!==false&&!u.deletedAt&&w.SchoolPortalCore?.isPortal?.(u)!==true&&!data.settings?.branchScoped&&!data.v12?.branchScope250;}
function snapshot(database){return D.uploadSnapshot346(database);}
function serverBaseline(){const known=w.SchoolAutoSync?.baseline?.();return known?.database&&Number.isSafeInteger(known.revision)&&known.revision>=0&&w.SchoolAutoSync?.ownsBaseline431?.(known.database)===true?known:null;}
function preparedContext730(){return !!baseline&&preparation730?.status==='ready'&&w.SchoolAutoSync?.baselinePreparation730?.().ready!==false;}
function contextChanged730(){return Object.assign(Error('تغيرت جلسة المدرسة أثناء تجهيز فحص العمليات.'),{code:'SESSION_CHANGED',localValidation512:true});}
function beginPreparation730(next){
 const state=preparation730={context:next,status:'pending',promise:null,error:null};
 try{
  const known=serverBaseline();
  if(remoteBase===null){remoteBase=known?.database?snapshot(known.database):baseline;remoteRevision515=known?.revision??null;}
  state.status='ready';
 }catch(error){if(error.code!=='SYNC_BASELINE_PREPARING730'){state.status='failed';state.error=error;}}
 return state;
}
async function prepareContext730(authenticatedLocalAccount){
 // beginLocal() verifies and durably saves this exact local account before
 // finishLogin sets currentUser. Preserve that narrow existing handoff and its
 // checked snapshot; this does not adopt a form or create a server baseline.
 const local=authenticatedLocal580;
 if(local&&authenticatedLocalAccount===local.account&&!w.currentUser&&local.database===w.db&&local.epoch===w.__workspaceEpoch&&local.document===w.__schoolUiGeneration313&&owner===local.owner&&baseline===local.baseline&&preparedContext730()&&w.SchoolSetupCore?.localAccountAllowed(w.db,local.account,false)===true&&Array.isArray(w.db.users)&&w.db.users.includes(local.account))return true;
 const next=session();if(!baseline||!sameWorkspace(owner,next))adopt();
 if(!same(owner,next))throw contextChanged730();
 if(preparedContext730())return true;
 let state=preparation730;
 if(!state||!same(state.context,next))state=beginPreparation730(next);
 if(state.promise)return state.promise;
 // The before-image was captured by adopt() before this await. Neither live
 // edits nor an actor appearing while verification runs can become its base.
 state.status='pending';state.error=null;
 state.promise=(async()=>{
  if(typeof w.SchoolAutoSync?.prepareBaseline730==='function')await w.SchoolAutoSync.prepareBaseline730();
  if(preparation730!==state||!same(state.context,session())||!same(owner,state.context))throw contextChanged730();
  const known=serverBaseline();
  if(remoteBase===null){remoteBase=known?.database?snapshot(known.database):baseline;remoteRevision515=known?.revision??null;}
  state.status='ready';
  return true;
 })().catch(error=>{state.status='failed';state.error=error;throw error;}).finally(()=>{state.promise=null;});
 return state.promise;
}
function adopt(){
 if(active)return false;const next=session();
 if(owner&&sameWorkspace(owner,next)&&baseline){
  const entered=owner.actorId!==next.actorId&&!!next.actorId&&eligible();
  const changed=!same(owner,next);if(changed&&preparation730?.status!=='ready')beginPreparation730(next);
  owner=next;
  // Authentication can replace a pre-login/scoped user image without changing
  // the school's workspace epoch. Rebase from the owned server response only;
  // never bless the live form, manufacture an actor or discard checked edits.
  if(entered&&!w.SchoolSchoolSetup?.localSession?.()&&preparedContext730())acceptServer();
  return true;
 }
 accepted753=null;owner=next;baseline=owner.database?snapshot(owner.database):null;projection=null;knownRepair513=null;examinedRepair730=null;knownCheckpoint515=null;examinedCheckpoint529=null;reviewRequired=false;
 // Capture the checked local before-image now. The remote anchor stays absent
 // until the independently verified owned baseline is ready; pending is not a
 // missing base and must never bless a later live form as the remote image.
 remoteBase=null;remoteRevision515=null;knownRestore=restoreKey(owner.database);beginPreparation730(next);return true;
}
// The authenticated LOCAL login is a trusted lifecycle boundary, not an ACK.
// Only after local storage confirms, adopt the exact current school and stored
// account. Never rebase a linked/remote/restore workspace through this entry.
function adoptAuthenticatedLocal580(data,account,epoch){
 if(active||w.currentUser||data!==w.db||epoch!==w.__workspaceEpoch||w.SchoolEntryIsolation?.demo||w.SchoolEntryIsolation?.locked?.()||
    !w.SchoolSetupCore?.localAccountAllowed(data,account,false)||data.settings?.localRestoreAwaitingSyncSetup||data._localSyncV2?.quarantineReviewOnly512||
    data.v12?.tenant?.registered===true||Number(data.v12?.tenant?.revision||0)>0||data.settings?.workspaceOfficialAuthenticated||data.settings?.offlineAccount)return false;
 if(!Array.isArray(data.users)||!data.users.includes(account)||!String(account.id??'').trim())return false;
 owner={...session(),actor:account,actorId:String(account.id)};baseline=snapshot(data);projection=null;remoteBase=baseline;remoteRevision515=null;knownRepair513=null;examinedRepair730=null;knownCheckpoint515=null;examinedCheckpoint529=null;reviewRequired=false;knownRestore=restoreKey(data);preparation730={context:owner,status:'ready',promise:null,error:null};authenticatedLocal580={database:data,account,epoch,document:w.__schoolUiGeneration313,owner,baseline};return true;
}
function reviewedFields513(database,remote,changes){
 const at=(value,path)=>{for(const part of path){if(typeof part==='string'){if(!value||typeof value!=='object'||!Object.hasOwn(value,part))return{exists:false};value=value[part];}else{if(!Array.isArray(value))return{exists:false};value=value.find(row=>row&&String(row.id)===String(part.id));if(value===undefined)return{exists:false};}}return{exists:true,value};};
 const matches=(field,exists,value,path)=>field.exists===exists&&(!exists||D.operationEqual(field.value,value,path));
 // A verified cancellation changes only fields restored to the owned server
 // image. Unchanged local drafts and newer edits never become a checked base.
 const selected=changes.filter(change=>{const current=at(database,change.path),accepted=at(remote,change.path);return matches(current,change.beforeExists,change.before,change.path)&&(change.ensureCollection===true?accepted.exists&&Array.isArray(accepted.value):matches(accepted,change.afterExists,change.after,change.path));});
 return selected.length?D.apply(database,selected):database;
}
// Run only following an owned sync response, never inside a form save.
// A partial UI projection must not turn an unrelated edit into a request
// to purge historical versions. Hard deletes still hit the shared guard.
function restoreConfirmedVersions(next,remote){
 const live=next.database.studentAttachments292,prior=baseline?.studentAttachments292;
 if(!eligible()||!Array.isArray(live)||!Array.isArray(prior)||live.length>=prior.length||
    next.actor?.branchId||!(next.actor?.isFullAdmin===true||String(next.actor?.role).toLowerCase()==='admin'))return;
 const result=w.SchoolSyncMerge?.attachmentHistory?.(baseline,next.database,remote);
 if(result?.missing)next.database.studentAttachments292=live.concat(result.missing.map(row=>copy(row)));
}
function acceptServer(){
 if(active||!preparedContext730())return false;const next=session(),known=serverBaseline();
 if(!baseline||!sameWorkspace(owner,next)||!known)return false;
 if(school(known.database)&&school(known.database)!==next.school)return false;
 // Delayed responses cannot move the private validation baseline backwards.
 if(remoteRevision515!==null&&known.revision<remoteRevision515)return false;
 const remote=snapshot(known.database),marker=next.database?._localSyncV2?.authoritativeRestore512,newRestore=restoreKey(next.database),repair=w.SchoolAutoSync?.reviewedCommit513?.(knownRepair513);
 const reviewed=repair&&repair.token!==knownRepair513&&repair.remote===known.database&&repair.revision===known.revision;
 if(repair)examinedRepair730=repair.token;
 const checkpoint=w.SchoolAutoSync?.acknowledgedCheckpoint515?.(knownCheckpoint515);
 if(checkpoint)examinedCheckpoint529=checkpoint.token;
 const acknowledged=checkpoint&&checkpoint.token!==knownCheckpoint515&&checkpoint.remote===known.database&&checkpoint.revision===known.revision&&checkpoint.priorRevision===remoteRevision515&&checkpoint.before&&checkpoint.predicted&&school(checkpoint.predicted)===next.school&&!D.diff(remoteBase||baseline,checkpoint.before).length;
 // Repeated session notifications may change only the actor. Reuse a
 // successful check only for its exact immutable local before-image and
 // an exactly equal, owned server image. Revisions alone never prove equality.
 if(!reviewRequired&&!reviewed&&!acknowledged&&accepted753&&
    accepted753.database===next.database&&accepted753.epoch===next.epoch&&
    accepted753.document===w.__schoolUiGeneration313&&accepted753.baseline===baseline&&
    accepted753.projection===projection&&accepted753.remote===remoteBase&&
    known.revision===remoteRevision515&&newRestore===knownRestore&&D.equal(remote,remoteBase)){
  const sameActor=same(owner,next);owner=next;preparation730={context:next,status:'ready',promise:null,error:null};
  if(sameActor){restoreConfirmedVersions(next,remote);prepareAuditHistory(next.database);}
  return true;
 }
 if(newRestore&&newRestore!==knownRestore&&marker.schoolId===next.school&&marker.revision===known.revision){baseline=remote;projection=null;reviewRequired=false;}
 else{
  const restored=reviewed?reviewedFields513(baseline,remote,repair.changes):baseline;
  const local=core.withAuthoritativeFields(projection,restored,remote);
  // A then B can both be locally checked before the ACK for A arrives. The
  // ACK journal proves A's predicted image; comparing B against the older
  // remote base would invent a same-field conflict. Only that owned receipt
  // projection can advance this anchor, never a live UI image or plain event.
  const anchor=acknowledged?snapshot(checkpoint.predicted):(remoteBase||baseline);
  const result=w.SchoolSyncMerge?.mergeAcknowledged327?.(anchor,local,remote)||w.SchoolSyncMerge?.merge?.(anchor,local,remote);
  if(!result?.ok){accepted753=null;reviewRequired=true;owner=next;return false;}
  baseline=snapshot(result.database);projection=core.rebaseProof(projection,baseline);reviewRequired=false;
 }
 remoteBase=remote;remoteRevision515=known.revision;knownRestore=newRestore;if(reviewed)knownRepair513=repair.token;if(acknowledged)knownCheckpoint515=checkpoint.token;accepted753={database:next.database,epoch:next.epoch,document:w.__schoolUiGeneration313,baseline,projection,remote:remoteBase};const sameActor=same(owner,next);owner=next;preparation730={context:next,status:'ready',promise:null,error:null};if(sameActor){restoreConfirmedVersions(next,remote);prepareAuditHistory(next.database);}return true;
}
function refreshChecked515(){
 // An unresolved checkpoint stays unaccepted, but its full school snapshots
 // need not be copied and merged again for every keystroke in a voucher.
 // A reviewed repair can also leave a genuine merge conflict. Its receipt is
 // examined once; reviewRequired still blocks writes until a new owned state.
 const repair=w.SchoolAutoSync?.reviewedCommit513?.(examinedRepair730),checkpoint=w.SchoolAutoSync?.acknowledgedCheckpoint515?.(examinedCheckpoint529);
 if(repair&&repair.token!==knownRepair513||checkpoint&&checkpoint.token!==knownCheckpoint515)acceptServer();
}
// A refreshed form can lag the private, checked history. Restore only missing
// rows before a new business transaction takes its snapshot. Existing rows
// (including conflicting bodies) still pass through the immutable-history guard.
function prepareAuditHistory(database){
 if(active||reviewRequired||!eligible()||database!==w.db||!same(owner,session()))return;
 const actor=w.currentUser;
 if(actor.branchId||!(actor.isFullAdmin===true||String(actor.role).toLowerCase()==='admin'))return;
 // Both fee history and its operation witness are append-only, just like
 // the audit chain. A refreshed/scoped view may omit checked older rows;
 // restoring their exact bodies is not a new business edit or a server ACK.
 for(const table of ['auditChain','feeSettingsAudit292','operationLedger']){
  const prior=baseline?.v12?.[table],live=database.v12?.[table];
  if(!Array.isArray(prior)||!prior.length||!Array.isArray(live)||D.equal(prior,live))continue;
  const valid=row=>row&&typeof row==='object'&&!Array.isArray(row)&&(typeof row.id==='string'&&row.id.trim()!==''||typeof row.id==='number'&&Number.isFinite(row.id));
  if(!prior.every(valid)||!live.every(valid))continue;
  const ids=new Set(live.map(row=>String(row.id)));
  if(ids.size!==live.length||new Set(prior.map(row=>String(row.id))).size!==prior.length)continue;
  if(!prior.some(row=>!ids.has(String(row.id))))continue;
  // Keep every live body, including a conflicting historical row for the
  // original guard to reject. Insert only missing known IDs beside their
  // surviving predecessor, preserving the recorded history order.
  const additions=new Map();let anchor=null;
  for(const row of prior){
   if(ids.has(String(row.id))){anchor=String(row.id);continue;}
   if(!additions.has(anchor))additions.set(anchor,[]);
   additions.get(anchor).push(copy(row));
  }
  const restored=[];
  function append(rows){if(rows)for(const row of rows)restored.push(row);}
  const firstShared=prior.find(row=>ids.has(String(row.id)));
  for(const row of live){
   if(firstShared&&String(row.id)===String(firstShared.id))append(additions.get(null));
   restored.push(row);append(additions.get(String(row.id)));
  }
  if(!firstShared)append(additions.get(null));
  database.v12[table]=restored;
 }
}
function captureContext(){if(!same(owner,session()))adopt();if(preparedContext730())refreshChecked515();install();}
function businessRestore(target,source,path=[]){
 // Restore rejected business changes in place. Device credentials, connection,
 // queue originals and concurrent native write state never belong to this undo.
 for(const key of new Set([...Object.keys(target||{}),...Object.keys(source||{})])){
  const here=path.concat(key);if(D.ignore(here)&&!(here.length===1&&here[0]==='audit'))continue;
  if(!Object.hasOwn(source,key)){delete target[key];continue;}
  const a=target[key],b=source[key];
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){businessRestore(a,b,here);continue;}
  if(Array.isArray(a)&&Array.isArray(b)){
   if(D.equal(a,b))continue;
   const keyed=b.every(row=>row&&typeof row==='object'&&row.id!=null)&&a.every(row=>row&&typeof row==='object'&&row.id!=null);
   if(keyed){
    const prior=new Map(a.map(row=>[String(row.id),row]));
    for(let i=0;i<b.length;i++){
     const row=b[i],id=String(row.id),old=prior.get(id);
     if(old){businessRestore(old,row,here.concat({id}));a[i]=old;}
     else a[i]=copy(row);
    }
    a.length=b.length;
   }else target[key]=copy(b);
  }else if(!D.equal(a,b))target[key]=copy(b);
 }
}
function beforeWrite(candidate){
 if(!active)return true;
 if(active.error)throw active.error;
 try{
  if(!same(active.context,session()))throw Object.assign(Error('تغيرت جلسة المدرسة قبل الحفظ؛ أعد فتح العملية.'),{code:'LOCAL_VALIDATION_CONTEXT_REQUIRED',localValidation512:true});
  if(active.checked&&active.candidate&&!D.diff(active.candidate,candidate).length)return true;
  active.checkingInput=candidate;active.checkedSnapshot=null;
  const options528={reason:active.reason,previousProof:active.projection};let checked;
  try{checked=core.assertTransition(active.before,candidate,active.context.actor,options528);}catch(error){
   if(error.code==='LOCAL_VALIDATION_TIMEOUT'||!error.localValidation512||!w.db?._localSyncAck317||!w.SchoolSyncAck317?.validationBoundaries528||D.diff(candidate,w.db).length)throw error;
   let boundaries528;try{boundaries528=w.SchoolSyncAck317.validationBoundaries528(w.db);}catch(proofError){error.cause=proofError;throw error;}
   if(!boundaries528.length)throw error;
   checked=core.assertTransition(active.before,candidate,active.context.actor,{...options528,boundaries528});
  }
  active.acceptedProof=checked.proof;
  active.checked=true;
  active.candidate=active.checkedSnapshot&&active.checkedSnapshot.proof===checked.proof?active.checkedSnapshot.snapshot:snapshot(candidate);
  return true;
 }catch(error){active.error=error;throw error;}
 finally{active.checkingInput=null;active.checkedSnapshot=null;}
}
function run(callback,context,args){
 if(w.db?._localSyncV2?.quarantineReviewOnly512===true){const error=Object.assign(Error('هذه نسخة العمل المحلي المحفوظة للمراجعة. ارجع إلى مساحة المدرسة الحالية لإجراء التعديلات؛ لا تُرسل عمليات هذه النسخة إلى الخادم.'),{code:'QUARANTINE_READ_ONLY512',localValidation512:true});w.SchoolSaveFeedback?.rejected?.(error.message);throw error;}
 if(active||!eligible())return callback.apply(context,args);
 if(!preparedContext730())throw Object.assign(Error('جارٍ تجهيز أساس فحص المدرسة أو تعذر التحقق منه؛ لم تُرسل العملية. انتظر اكتمال الفحص قبل الحفظ.'),{code:'LOCAL_VALIDATION_CONTEXT_REQUIRED',localValidation512:true,cause:preparation730?.error});
 refreshChecked515();
 const current=session();
 if(reviewRequired)throw Object.assign(Error('تغيّرت بيانات هذه العملية على الخادم. راجع التغييرات في مركز المزامنة قبل حفظ تعديل جديد؛ لم تُرسل هذه المحاولة.'),{code:'LOCAL_VALIDATION_SERVER_CONFLICT',localValidation512:true});
 if(!same(owner,current)||!baseline){
  // Interactive events/session events capture this before a handler mutates it.
  // A programmatic caller in a new workspace must establish its own before image.
  throw Object.assign(Error('لم يجهز أساس فحص المدرسة بعد. أعد فتح الشاشة قبل الحفظ؛ لم تُرسل العملية.'),{code:'LOCAL_VALIDATION_CONTEXT_REQUIRED',localValidation512:true});
 }
 prepareAuditHistory(current.database);
 const transaction={context:current,before:baseline,projection,reason:String(args[0]||''),checked:false,error:null,candidate:null,acceptedProof:null};active=transaction;
 try{
  const result=callback.apply(context,args);
  if(result&&typeof result.then==='function')throw Object.assign(Error('مسار الحفظ المحلي غير متوافق مع فحص العملية قبل الكتابة.'),{code:'LOCAL_VALIDATION_CONTEXT_REQUIRED',localValidation512:true});
  if(transaction.error)throw transaction.error;
  if(result===false)return false;
  if(!transaction.checked)beforeWrite(w.db);
  accepted753=null;baseline=transaction.candidate;projection=transaction.acceptedProof;owner=session();return result;
 }catch(error){
  if(error.localValidation512||error.code==='LOCAL_VALIDATION_CONTEXT_REQUIRED'){
   const now=session();
   if(sameWorkspace(now,current)&&String(now.actor?.id)===String(current.actor?.id)&&now.database){businessRestore(now.database,transaction.before);owner=now;baseline=snapshot(now.database);projection=transaction.projection;rejectedRollbacks529.set(error,now);}
   w.SchoolSaveFeedback?.rejected?.(error.message);
  }
  throw error;
 }finally{active=null;}
}
function wrap(name){const original=w[name];if(typeof original!=='function'||original.__localValidation512)return;const wrapped=function(...args){return run(original,this,args);};Object.assign(wrapped,original);Object.defineProperty(wrapped,'__localValidation512',{value:true});w[name]=wrapped;}
function install(){for(const name of ['saveDb','schoolV8Persist'])wrap(name);}
w.SchoolLocalValidation512=Object.freeze({assertTransition:(before,after,actor,options={})=>core.assertTransition(before,after,actor,{reason:options.reason,previousProof:core.compatible(projection,before)?projection:null}),beforeWrite,prepareContext730,prepareAuditHistory,adoptAuthenticatedLocal580,adoptServerState:acceptServer,install,ownsRollback529:(error,database)=>database===w.db&&same(rejectedRollbacks529.get(error),session()),state:()=>({ready:preparedContext730(),preparing:preparation730?.status==='pending',error:preparation730?.error||null,active:!!active,reviewRequired,school:owner?.school||'',serverRevision:remoteRevision515})});
// These are local lifecycle signals, not an acknowledgement to any server.
d.addEventListener('school:session',adopt);w.addEventListener('school:session',adopt);
d.addEventListener('school-sync-applied',acceptServer);w.addEventListener('school-sync-applied',acceptServer);
for(const name of ['pointerdown','submit','keydown'])d.addEventListener(name,captureContext,true);
function init(){adopt();install();if(d.readyState!=='loading')void prepareContext730().catch(()=>{});}
init();if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',()=>queueMicrotask(init),{once:true});
})(window,document);
