(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolServerRestore512=api;})(typeof window==='undefined'?globalThis:window,function(root){'use strict';
const copy=value=>value===undefined?undefined:root.SchoolLazyMedia723?.enabled()?root.SchoolLazyMedia723.cloneJson(value):JSON.parse(JSON.stringify(value));
const fail=(code,message)=>{throw Object.assign(Error(message),{code});};
const phrase='استعادة نسخة الخادم';
function confirm(value,school){
 if(value?.quarantineConfirmed!==true||String(value.schoolId||'').trim()!==school||String(value.phrase||'').trim()!==phrase)
  fail('SERVER_RESTORE_CONFIRMATION_REQUIRED','اكتب رمز المدرسة و«'+phrase+'» وأكد حفظ التعديلات المحلية في نسخة الرجوع أولًا.');
 return true;
}
function counts(database){
 const journal=database?._localSyncAck317,operations=Array.isArray(journal?.operations)?journal.operations:[];
 const result={operations:operations.length,pending:0,rejected:0,conflicts:0,acknowledged:0,
  deviceCommands:Object.keys(database?._localDeviceCommands326||{}).length,
  legacyChanges:Array.isArray(database?._localSync302?.changes)?database._localSync302.changes.length:0};
 for(const op of operations){if(op.status==='Acknowledged')result.acknowledged++;else if(op.status==='Rejected')result.rejected++;else if(op.status==='Conflict')result.conflicts++;else if(op.status!=='Skipped')result.pending++;}
 return result;
}
function validateBackup(receipt,school,revision){
 if(receipt?.outboxComplete512!==true||receipt.schoolId!==school||receipt.reviewedRevision!==revision
  ||!/^Approved489-[0-9]{8}-[0-9]{6}-[a-f0-9]{32}$/.test(receipt.backupId||'')
  ||![receipt.sha256,receipt.workspaceSha512,receipt.outboxSha512].every(x=>/^[a-f0-9]{64}$/.test(x||''))
  ||!Number.isSafeInteger(receipt.nativeOperations512)||receipt.nativeOperations512<0)
  fail('SERVER_RESTORE_BACKUP_INCOMPLETE','لم تثبت نسخة كاملة لبيانات الجهاز وطابور SQLite؛ بقيت البيانات المحلية كما هي.');
 return true;
}
function recordRollback(database,receipt,identity){
 validateBackup(receipt,identity.schoolId,identity.revision);
 const state=database._localSyncV2=database._localSyncV2||{},list=state.approvedSnapshots489=state.approvedSnapshots489||[];
 if(!list.some(row=>row.backupId===receipt.backupId))list.push({...receipt,mode:'server512',applied:false,reviewedRevision:identity.revision,preservedOperations:counts(database).operations});
 state.rollbackRestore512={version:512,restoreId:receipt.backupId,backupId:receipt.backupId,schoolId:identity.schoolId,endpoint:identity.endpoint,
  userId:identity.userId,revision:identity.revision,workspaceSha512:receipt.workspaceSha512,backupSha256:receipt.sha256};
 return state.rollbackRestore512;
}
// Keep current installation settings, credentials and trust. Business settings
// come only from the full authenticated server snapshot.
const localSettings=['localWorkspace435','hybridLink435','hostedPrimary489','managerCredential375','syncV6','syncUrl','syncApiUrl','syncToken','fixedSecurityCode','fixedSchoolCode','schoolConnectionSchoolId','syncEnabled','autoSync','syncPolicyConfigured','syncValidatedAt','syncValidatedEndpoint','syncOriginalUrl','syncRoutePending','localSetupPending','localSetupOwnerId','appVersion','appBuild','workspaceOfficialAuthenticated'];
function keepConnection(local,target){
 target.settings=target.settings||{};
 for(const name of localSettings){if(Object.hasOwn(local.settings||{},name))target.settings[name]=copy(local.settings[name]);else delete target.settings[name];}
 for(const name of ['officePending','officeBaseline','localRestoreAwaitingSyncSetup','localRestorePreviousAutoSync'])delete target.settings[name];
 const tenant=target.v12?.tenant;if(tenant){tenant.conflict=false;tenant.requiresReview=false;tenant.conflictRevision=null;delete tenant.conflictFields;delete tenant.conflictRecords;delete tenant.lastDiagnostic;}
 return target;
}
// The old journal is held verbatim for rollback and in the durable native backup.
// Its operations are never relabelled Acknowledged/Skipped, replayed or rewritten.
function lease(database,identity){
 const old=database._localSyncAck317,D=root.SchoolDelta250,oldState=database._localSyncV2,oldCommands=database._localDeviceCommands326;
 // Keep an independent original with its registered native page/media refs.
 // JSON.stringify expanded every historical payload on each liveness check.
 const original=D?.copy?D.copy(old):copy(old),originalText=D?.equal?null:JSON.stringify(original);
 const empty={version:1,endpoint:identity.endpoint,schoolId:identity.schoolId,deviceId:identity.deviceId,userId:identity.userId,operations:[],groups:[],history:[]};
 let active=old,staged=false,state=null;
 const valid=phase=>database._localSyncAck317===active&&(D?.equal?D.equal(active,staged?empty:original):JSON.stringify(active)===(staged?JSON.stringify(empty):originalText))
  &&(!staged||database._localSyncV2===state);
 const totals=counts(database);
 return {journal:old,currentJournal:()=>active,rows:[],confirmedCount:0,pendingCount:totals.pending+totals.rejected+totals.conflicts,
  valid,stage(receipt){
   if(staged||!valid('before'))fail('SNAPSHOT_REVIEW_CHANGED','تغير دفتر العمليات قبل حفظ قرار الاستعادة.');
   validateBackup(receipt,identity.schoolId,identity.revision);
   active={version:1,endpoint:identity.endpoint,schoolId:identity.schoolId,deviceId:identity.deviceId,userId:identity.userId,operations:[],groups:[],history:[]};
   state=copy(oldState)||{};
   for(const name of ['excludedChanges326','conflictPaths326','conflictBase326','rollbackRestore512'])delete state[name];
   const record={version:512,restoreId:receipt.backupId,schoolId:identity.schoolId,endpoint:identity.endpoint,userId:identity.userId,revision:identity.revision,
    backupId:receipt.backupId,backupSha256:receipt.sha256,workspaceSha512:receipt.workspaceSha512,outboxSha512:receipt.outboxSha512,
    nativeOperations512:receipt.nativeOperations512,quarantinedCounts:counts(database),createdAt:receipt.createdAt,applied:true,...(identity.preserveLocal570===true?{preserveLocal570:true}:{})};
   state.authoritativeRestore512=record;
   state.approvedSnapshots489=[...(state.approvedSnapshots489||[]),{...receipt,beforeRevision:identity.beforeRevision??null,
    reviewedRevision:identity.revision,applied:true,mode:'server512',preservedOperations:record.quarantinedCounts.operations}];
   state.authoritativeRestores512=[...(state.authoritativeRestores512||[]),record];
   database._localSyncAck317=active;database._localSyncV2=state;database._localDeviceCommands326={};staged=true;return record;
  },rollback(){
   if(!staged)return true;if(database._localSyncAck317!==active||database._localSyncV2!==state)return false;
   if(old===undefined)delete database._localSyncAck317;else database._localSyncAck317=old;
   if(oldState===undefined)delete database._localSyncV2;else database._localSyncV2=oldState;
   if(oldCommands===undefined)delete database._localDeviceCommands326;else database._localDeviceCommands326=oldCommands;
   active=old;staged=false;state=null;return true;
  }};
}
// Recovery rebase is not an upload or an ACK. It can retain local data only
// when a full authenticated server image already contains it, or the exact
// original pending changes replay without any conflict on that image.
function rebase570(database,remote,known,revision,identity,D){
 const bad=(message)=>fail('RESTORE_REBASE_REVIEW_REQUIRED570',message);
 const j=database?._localSyncAck317,school=identity.schoolId;
 if(!D||!Number.isSafeInteger(revision)||revision<0||database?.settings?.schoolCode!==school||remote?.settings?.schoolCode!==school||remote?.v12?.scopedBootstrap===true||database?.v12?.scopedBootstrap===true)bad('لم تثبت نسخة كاملة لنفس المدرسة.');
 const ops=Array.isArray(j?.operations)?j.operations:[],groups=Array.isArray(j?.groups)?j.groups:[];
 if(!ops.some(o=>!['Acknowledged','Skipped'].includes(o.status)&&Number.isSafeInteger(o.baseRevision)&&o.baseRevision>revision)&&!(Number.isSafeInteger(known?.revision)&&known.revision>revision))bad('لم يثبت أن أساس النسخة المستعادة متقدم على الخادم.');
 if(j&&(j.schoolId!==school||j.endpoint!==identity.endpoint||String(j.userId)!==String(identity.userId)))bad('طابور النسخة يخص اتصالًا أو حسابًا آخر؛ لم يُنقل.');
 if(Object.keys(database._localDeviceCommands326||{}).length||database._localSyncV2?.excludedChanges326?.length||database._localSyncV2?.conflictPaths326?.length||j?.repairIntent461)bad('راجع أوامر الأجهزة أو الاستثناءات أو التصحيحات المعلقة أولًا؛ لم يُحذف شيء.');
 // Never move a license epoch or reset its counters as part of cursor repair.
 for(const key of ['schoolLicense','schoolLicenseUsage','operationCount'])if(!D.operationEqual(database.v12?.[key],remote.v12?.[key],['v12',key]))bad('ترخيص المدرسة أو عداداتها لا تطابق نسخة الخادم؛ يلزم مراجعة مستقلة.');
 const local=D.uploadSnapshot346(database);
 if(D.operationEqual(local,remote))return {database:local,pendingChanges:0,mode:'identical'};
 // If the confirmed former base is still exactly present, every local edit
 // can be replanned on the authenticated revision. Otherwise require replay
 // of the original pending groups, never an arbitrary local overwrite.
 if(Number.isSafeInteger(known?.revision)&&known.revision>revision&&known.database&&D.operationEqual(known.database,remote))return {database:local,pendingChanges:D.diff(remote,local).length,mode:'same-base'};
 let replay=D.uploadSnapshot346(remote);
 try{
  for(const g of groups.filter(x=>!x.completed)){
   if(!Array.isArray(g.changes)||!Array.isArray(g.operationIds)||!g.operationIds.length||g.operationIds.some(id=>!ops.some(o=>o.operationId===id&&!['Skipped','Conflict'].includes(o.status))))bad('لم يثبت اكتمال أصول مجموعة المزامنة.');
   replay=D.apply(replay,g.changes);
  }
 }catch(error){bad('توجد بيانات مختلفة على الخادم أو مجموعة غير مكتملة؛ بقيت النسخة الأصلية محفوظة.');}
 if(!D.operationEqual(replay,local))bad('النسخة المحلية لا تطابق الخادم بعد إعادة تطبيق أصول المعلقات؛ راجع الفروق دون استبدال أي بيانات.');
 return {database:local,pendingChanges:D.diff(remote,local).length,mode:'replay'};
}
return {phrase,confirm,counts,validateBackup,keepConnection,recordRollback,lease,rebase570};
});
