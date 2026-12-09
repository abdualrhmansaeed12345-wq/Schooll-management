/* Immutable operations, acknowledged batches, bounded rebase after a concurrent write. */
(function(w){'use strict';const caps=new Map(),D=()=>w.SchoolDelta250;
async function capability(endpoint,raw){let c=caps.get(endpoint);if(c&&c.until>Date.now())return c.promise;const promise=(w.SchoolFastHealth?w.SchoolFastHealth.check(endpoint):raw(endpoint,{action:'health'})).then(x=>{w.SchoolReliableSync?.observe?.(endpoint,x);return x;});caps.set(endpoint,{until:Date.now()+300000,promise});try{return await promise;}catch(e){caps.delete(endpoint);throw e;}}
async function supported(endpoint,raw){return Number((await capability(endpoint,raw)).operationDeltaVersion)>=1;}
async function digest(endpoint,auth,revision,changes){const bytes=new TextEncoder().encode(JSON.stringify([endpoint,auth.schoolId,auth.username,auth.deviceId||auth.installationId,revision,changes]));return [...new Uint8Array(await w.crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');}
function unpack(result,base,revision,schoolId){if(!result||result.ok===false||result.conflict)return null;if(String(result.schoolId)!==String(schoolId))throw Error('استجابة المزامنة تخص مدرسة أخرى.');if(!Number.isSafeInteger(Number(result.revision))||Number(result.revision)<revision)throw Error('رقم مراجعة الخادم غير صالح.');if(Array.isArray(result.changes)){if(Number(result.deltaFrom)!==revision)throw Error('نسخة العمليات لا تطابق مراجعة الدفعة.');return D().apply(base,result.changes);}if(result.database&&typeof result.database==='object')return result.database;throw Error('لم يرجع الخادم نسخة مؤكدة بعد دفعة المزامنة.');}
async function request(endpoint,body,raw){
 const type=String(body.action||''),known=w.SchoolAutoSync?.baseline?.();
 if(!['sync','push','admin_sync','pull','download'].includes(type))return w.SchoolReliableSync?w.SchoolReliableSync.request(endpoint,body,raw):raw(endpoint,body);
 // Capture before the public capability probe or asynchronous hashing. A later
 // transport guard cannot protect a journal already planned in a new session.
 const liveDatabase=w.db,liveUser=w.currentUser,epoch479=w.__workspaceEpoch,installation479=w.__schoolNativeInstallationId;
 const presentationProfile730=w.SchoolSyncProfileCore?.config?.(liveDatabase)||{endpoint,schoolId:body.schoolId};
 let presentationInstallation730=String(installation479||'').trim();
 if(!presentationInstallation730)try{presentationInstallation730=String(w.localStorage?.getItem?.('school.v1393.installation.id')||'').trim();}catch{/* Presentation may lack browser storage access; the original request/session guards remain authoritative. */}
 const presentationContext730={database:liveDatabase,user:liveUser,epoch:epoch479,installationId:presentationInstallation730,endpoint:presentationProfile730.endpoint,schoolId:presentationProfile730.schoolId};
 const assertSession479=()=>{if(w.db!==liveDatabase||w.currentUser!==liveUser||w.__workspaceEpoch!==epoch479||w.__schoolNativeInstallationId!==installation479)throw Object.assign(Error('تغيرت جلسة المدرسة؛ بقيت العمليات الأصلية محفوظة ولم تُنقل إلى الجلسة الجديدة.'),{code:'SESSION_CHANGED'});};
 const checked479=async pending=>{try{const result=await pending;assertSession479();return result;}catch(error){assertSession479();throw error;}};
 const sessionRaw479=(ep,value)=>{assertSession479();return checked479(raw(ep,value));};
 const send=value=>{assertSession479();return checked479(w.SchoolReliableSync?w.SchoolReliableSync.request(endpoint,value,sessionRaw479):sessionRaw479(endpoint,value));},fallback=()=>send(body);
 // Recovery must authenticate and download the full server image; a delta
 // reconstructed from a device baseline cannot serve as an independent backup.
 if(['pull','download'].includes(type)&&body.fullSnapshot526===true)return fallback();
 // Keep the existing branch-filtered protocol. The general revision stream
 // contains the whole school and must never be exposed to a branch account.
 const u=w.currentUser,scoped=!!(w.db?.settings?.branchScoped||w.db?.v12?.branchScope250||u?.branchId&&u.isFullAdmin!==true&&String(u.username||'').toLowerCase()!=='admin');
 const strictWrite=w.SchoolSyncAck317&&!scoped&&['sync','push','admin_sync'].includes(type)&&w.db?.settings?.syncProtocol!=='V1';
 if(!known?.database||!Number.isSafeInteger(known.revision)){if(strictWrite)throw Object.assign(Error('لا يوجد أساس مزامنة مؤكد لهذا الجهاز. اربطه بنسخة المدرسة مع الحفاظ على العمل المحلي؛ لم يرسل النظام نسخة كاملة أو يحذف المعلقات.'),{code:'SYNC_BASELINE_REQUIRED'});return fallback();}
 if(!await checked479(supported(endpoint,raw))){if(strictWrite)throw Object.assign(Error('خدمة المدرسة تحتاج ملفات PHP317 وPDO_SQLite قبل إرسال العمليات. بيانات الجهاز محفوظة.'),{code:'SYNC_ACK_SERVER_REQUIRED'});return fallback();}
 const advancedGrades326=(w.db?.years||[]).some(y=>y.gradePolicy?.scopedAssessmentPolicies326?.length||(y.gradePolicy?.assessmentPolicy?.monthlyComponents||[]).some(f=>f.source326&&f.source326!=='inherit'));
 if(advancedGrades326&&!(Number((await checked479(capability(endpoint,raw))).gradePolicyScopes326)>=1))throw Object.assign(Error('إعدادات التقييم المخصصة تحتاج ملفات الخادم المرفقة في هذا المصدر. الحفظ المحلي مستمر؛ لم تُرسل درجات إلى خادم لا يدعم حسابها.'),{code:'GRADE_SCOPE_SERVER_REQUIRED'});
 if(w.SchoolSyncAck317&&!scoped&&Number((await checked479(capability(endpoint,raw))).syncAckVersion)>=1){const result=await checked479(w.SchoolSyncAck317.request(endpoint,body,known,sessionRaw479));if(result)return result;}
 if(w.SchoolSyncAck317&&!scoped&&['sync','push','admin_sync'].includes(type)&&w.db?.settings?.syncProtocol!=='V1')throw Object.assign(Error('خدمة المدرسة لا تعلن ACK الدائم. ارفع جميع ملفات PHP المطابقة وفعّل PDO_SQLite في الاستضافة، ثم اختبر الاتصال. الحفظ والإقفال المحليان مستمران ولم ترسل المعلقات بطريقة قديمة.'),{code:'SYNC_ACK_SERVER_REQUIRED'});
 if(w.db?._localSyncAck317?.operations?.some(x=>x.status!=='Acknowledged')&&['sync','push','admin_sync'].includes(type))throw Object.assign(Error('المعلقات تستخدم ACK الدائم. الخادم الحالي لا يدعمه؛ فعّل PDO_SQLite وارفع ملفات الخدمة المطابقة. لم تعاد العمليات عبر مسار قديم.'),{code:'SYNC_ACK_SERVER_REQUIRED'});
 const auth={...body};delete auth.database;delete auth.data;auth.responseMode='compact';auth.resumableResponse=true;
 if(!['sync','push','admin_sync'].includes(type)){const result=await send({...auth,action:'admin_delta',revision:known.revision}),database=unpack(result,D().copy(known.database),known.revision,body.schoolId);return database?{...result,database,data:database}:result;}
 let base=D().copy(known.database),target=D().copy(body.database||w.db),revision=known.revision;
 for(let attempt=0;attempt<3;attempt++){
  const stages=w.SchoolLocalYearSync316?.plan(base,target)||[{kind:'data',database:target}];
  let database=D().copy(base),batchRevision=revision,result={ok:true,schoolId:body.schoolId,revision},confirmedCount=0;
  try{
   for(const stage of stages){
    const changes=D().diff(database,stage.database);if(!changes.length)continue;
    const annualClose=stage.kind==='close'||stage.kind==='reopen'||changes.some(c=>c.path?.[0]==='v12'&&['yearClosings','yearReopenings'].includes(c.path?.[1]));
    const closeAllowedSettings=new Set(['closedYearIds','yearClosingPolicy','financialYearId','academicYearId','academicYearLabel']),deferred=annualClose?changes.filter(c=>c.path?.[0]==='settings'&&!closeAllowedSettings.has(String(c.path?.[1]||''))):[],primary=annualClose?changes.filter(c=>!deferred.includes(c)):changes;
    const batches=[];if(annualClose){batches.push(primary);for(let offset=0;offset<deferred.length;offset+=200)batches.push(deferred.slice(offset,offset+200));}else if(w.SchoolOperationBatch305)batches.push(...w.SchoolOperationBatch305.batches(changes,stage.database,200));else for(let offset=0;offset<changes.length;offset+=200)batches.push(changes.slice(offset,offset+200));
    if(batches.some(c=>c.length>10000||new TextEncoder().encode(JSON.stringify(c)).length>32*1024*1024))throw Error('حُفظ العمل والإقفال محليًا. مجموعة البيانات المرتبطة أكبر من حد الإرسال الحالي؛ لم يُرسل أي جزء من هذه المجموعة. راجع تفاصيلها في مركز المزامنة.');
    for(const chunk of batches){
     if(!chunk.length)continue;
     const requestBody={...auth,action:'admin_patch',revision:batchRevision,changes:chunk,lifecycleBatch:annualClose};
     requestBody.clientRequestId=await checked479(digest(endpoint,requestBody,batchRevision,chunk));
     const predicted=D().apply(database,chunk);
     result=await send(requestBody);if(result?.code==='OPERATION_CONFLICT')throw Object.assign(Error(result.message),{code:result.code,details:result});
     const confirmed=unpack(result,database,batchRevision,body.schoolId);if(!confirmed)return result;
     // Server-created audit/link rows are not local deletions. Carry those
     // verified normalizations into remaining checkpoints before computing
     // their diffs, while retaining the local year state and in-flight edits.
     if(w.SchoolSyncMerge){
      const normalized=w.SchoolSyncMerge.merge(predicted,target,confirmed);
      if(!normalized.ok)throw Object.assign(Error('وصل تعديل متعارض؛ العمل المحلي محفوظ. راجع الحقل في مركز المزامنة.'),{code:'OPERATION_CONFLICT',details:{conflicts:normalized.conflicts}});
      target=normalized.database;
      for(const pendingStage of stages){const merged=w.SchoolSyncMerge.merge(predicted,pendingStage.database,confirmed);if(merged.ok)pendingStage.database=merged.database;}
     }
     database=confirmed;batchRevision=Number(result.revision);confirmedCount+=chunk.length;
     // Persist each verified ACK. If a later packet fails, the next run sends
     // only the remaining data. This never replaces the live local workspace.
     if(w.SchoolAutoSync?.checkpoint316)await checked479(w.SchoolAutoSync.checkpoint316(database,batchRevision,{database:liveDatabase,user:liveUser,schoolId:body.schoolId,endpoint,predicted}));
     base=D().copy(database);revision=batchRevision;
     if(typeof document!=='undefined'){const event=new CustomEvent('school-sync-progress',{detail:'العمل محفوظ محليًا · تمت مزامنة '+confirmedCount+' تغييرًا في الخلفية'});Object.defineProperty(event,'syncContext730',{value:presentationContext730});document.dispatchEvent(event);}
    }
   }
   return {...result,database,data:database};
  }catch(error){
   if(String(error.code||error.details?.code)!=='OPERATION_CONFLICT'||attempt===2||!w.SchoolSyncMerge)throw error;
   // Rebase from the last individually confirmed checkpoint, never force a
   // replacement of a competing field or roll back the local workspace.
   const latest=await send({...auth,action:'admin_delta',revision}),remote=unpack(latest,base,revision,body.schoolId);
   if(!remote)throw error;
   const merged=w.SchoolSyncMerge.merge(base,target,remote);
   if(!merged.ok){error.details={...(error.details||{}),conflicts:merged.conflicts,revision:Number(latest.revision),records:w.SchoolSyncConflict305?.review(base,target,remote).conflicts};throw error;}
   base=remote;target=merged.database;revision=Number(latest.revision);
  }
 }
}
w.SchoolOperationSync250={request,supported};
})(window);
