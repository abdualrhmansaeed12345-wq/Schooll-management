'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
module.exports=async function(h){
 const {area,copy,D,post,check,sha,api,sql,q}=h,{client,before490,wire490}=require('./client-harness.cjs');
 const evidence={version:492,ok:false,syntheticOnly:true,realTls:true,realPostgreSql:true,scenarios:[],limitations:['Local durable checkpoints use a controlled persistence adapter; this gate does not claim native SQLite execution.','Recovery is intentionally limited to a complete single-day ordinary attendance split; mixed financial or grade originals are not reinterpreted.']};
 const save=()=>fs.writeFileSync(path.join(area,'CASES492.json'),JSON.stringify(evidence,null,2)+'\n');
 const school=()=> 'SCH-QA492'+crypto.randomBytes(6).toString('hex').toUpperCase(),originalOps=wire490.journal.operations.map(o=>copy(wire490.original.find(x=>x.operationId===o.operationId)||o));
 const wireFields=o=>Object.fromEntries(['operationId','entityType','entityId','action','payload','payloadJson','payloadHash','createdAt','baseRevision'].filter(k=>o[k]!==undefined).map(k=>[k,o[k]]));
 const originals=originalOps.map(wireFields),originalText=JSON.stringify(originals),changes=originals.flatMap(o=>o.payload.changes);
 evidence.originals={sha256:sha(originalText),operationIds:originals.map(o=>o.operationId),hashes:originals.map(o=>o.payloadHash),changesPerOriginal:originals.map(o=>o.payload.changes.length)};
 async function scenario(name,family,fn){const row={name,family,ok:false};evidence.scenarios.push(row);save();try{await fn(row);row.ok=true;}catch(e){row.failure={code:e.code||e.name,message:e.code==='QA_ASSERT'?h.report.failedCheck:e.message};delete h.report.failedCheck;console.log('FAIL '+name+' '+row.failure.message);}save();}
 async function fixture(mutate){const before=copy(before490);mutate?.(before);const auth=await h.imported(before,school(),'ADM',wire490.journal.deviceId),initial=await post({...auth.a,action:'pull'});check(initial.ok===true,'Original administrator pulls the isolated fixture');return {auth,initial};}
 const push=(auth,ops=originals,extra={})=>post({...auth,action:'sync_push',atomicAttendanceCohort492:true,operations:copy(ops),...extra});
 async function unchanged(x,label){const out=await post({...x.auth.b,action:'pull'});check(out.ok&&out.revision===x.initial.revision&&D.diff(x.initial.database,out.database).length===0,label+' keeps B revision and every business value unchanged');return out;}
 function variant(mutate){const ops=copy(originals);ops.forEach(o=>o.operationId='OP-QA492-'+crypto.randomUUID());mutate(ops);for(const o of ops){o.payloadJson=JSON.stringify(h.canonical(o.payload));o.payloadHash=sha(o.payloadJson);}return ops;}
 async function deny(x,label,ops,codes,extra={},auth=x.auth.a){const out=await push(auth,ops,extra);check(out.ok!==true&&out.http>=400&&out.http<500&&!(out.acknowledgedOperationIds||[]).length&&(!codes||codes.includes(out.code)),label+' rejects before ACK with a defined client error ('+(out.code||out.http)+')');await unchanged(x,label);return {http:out.http,code:out.code,message:out.message};}
 function seedReceipt(x,op,status,revision,{user='ADM',device=x.auth.a.deviceId,code=null,message=null}={}){check(x.auth.schoolId.startsWith('SCH-QA492')&&h.dbName.startsWith('school_qa492_'),'Receipt corruption fixture is confined to its new synthetic school and cluster');sql('INSERT INTO native_operations(school_id,operation_id,device_id,user_id,payload_hash,status,result_revision,transaction_id,error_code,error_message,retryable) VALUES('+[x.auth.schoolId,op.operationId,device,user,op.payloadHash,status].map(q).join(',')+','+revision+','+q('')+','+(code==null?'NULL':q(code))+','+(message==null?'NULL':"convert_from(decode("+q(Buffer.from(message,'utf8').toString('hex'))+",'hex'),'UTF8')")+',false)');}
 await scenario('original490-rejections-recover-atomically-and-replica-b','legacy-recovery',async row=>{
  const x=await fixture(),a=x.auth.a,health=await post({action:'health'});check(health.ok&&health.atomicAttendanceCohort492Version===1&&health.atomicAuditCohort348Version===1,'Backend advertises both distinct recovery capabilities');
  const ordinary=await post({...a,action:'sync_push',operations:copy(originals)});row.originalRejections=ordinary.rejectedOperations?.map(o=>({id:o.operationId,code:o.errorCode,message:o.message}));check(ordinary.ok&&ordinary.rejectedOperations?.length===2&&ordinary.rejectedOperations.every(o=>o.errorCode==='BUSINESS_RULE_REJECTED')&&ordinary.acknowledgedOperationIds?.length===0,'Unchanged 490 ordinary 20+3 groups still receive original full business rejection');await unchanged(x,'Legacy independent rejection');
  const oldMode=await post({...a,action:'sync_push',atomicAuditCohort348:true,operations:copy(originals)});check(!oldMode.ok&&oldMode.code==='AUDIT_COHORT_NOT_CYCLIC','Existing audit SCC mode remains strict for these noncyclic groups');await unchanged(x,'Old SCC mode');
  row.foreignDevice=await deny(x,'Another valid installation cannot recover original device receipts',originals,['ATTENDANCE_COHORT_IDENTITY_MISMATCH'],{},x.auth.b);
  row.incomplete=await deny(x,'One unchanged original without its partner',originals.slice(0,1),['INVALID_AUDIT_COHORT']);
  const failedStatus=await post({...a,action:'sync_status',operationIds:originals.map(o=>o.operationId)});check(failedStatus.ok&&failedStatus.operations.length===2&&failedStatus.operations.every((o,i)=>o.status==='Failed'&&o.payloadHash===originals.find(p=>p.operationId===o.operationId).payloadHash),'Original failed receipts retain their exact immutable hashes');
  const journal=copy(wire490.journal);for(const o of journal.operations){const r=failedStatus.operations.find(v=>v.operationId===o.operationId);Object.assign(o,{status:'Rejected',receivedByServer:true,lastError:{code:r.errorCode,message:r.message,retryable:false}});}
  const c=client({before:copy(x.initial.database),journal,endpoint:api,schoolId:a.schoolId,deviceId:a.deviceId,userId:'ADM',knownRevision:x.initial.revision});Object.assign(c.auth,a);const beforeWire=c.wire();let pushed=0,lost=false;
  const raw=async(_url,p)=>{if(p.action==='sync_push'){pushed++;check(p.atomicAttendanceCohort492===true&&p.operations.length===2,'Real coordinator sends both unchanged original groups in the new atomic mode');check(JSON.stringify(p.operations)===beforeWire,'Real outgoing operation wire equals the retained originals byte for byte');}const out=await post(p);if(out.ok!==true)throw Object.assign(Error(out.message||out.code),{code:out.code,details:out});if(p.action==='sync_push'&&!lost){lost=true;check(out.acknowledgedOperationIds.length===2,'Actual server commits both originals before the response is dropped');throw Object.assign(Error('Synthetic lost response after real SQL commit'),{code:'NETWORK_TIMEOUT',details:{retryable:true}});}return out;};
  const result=await c.request(raw);check(!result.partial&&result.pendingCount===0&&pushed===1,'Genuine sync_status recovers the lost committed response without a second push');check(c.wire()===beforeWire&&c.j.groups.every(g=>g.completed)&&c.j.operations.every(o=>o.status==='Acknowledged'),'Client completes both groups after original hash-bound receipts and durable checkpoint');check(c.saves.some(d=>d._localSyncAck317.operations.every(o=>o.status==='AppliedButAckLost'))&&c.saves.at(-1)._localSyncAck317.groups.every(g=>g.completed),'Controlled durable adapter records uncertainty then the completed checkpoint');
  const status=await post({...a,action:'sync_status',operationIds:originals.map(o=>o.operationId)}),revisions=new Set(status.operations.map(o=>o.revision));check(status.ok&&status.operations.length===2&&revisions.size===1&&status.operations.every(o=>o.status==='Applied'&&o.phase==='Applied'&&o.payloadHash===originals.find(p=>p.operationId===o.operationId).payloadHash),'Every immutable original has its own Applied receipt at the one committed revision');
  const final=await post({...x.auth.b,action:'pull'}),expected=D.apply(x.initial.database,changes),diff=D.diff(expected,final.database);if(diff.length)fs.writeFileSync(path.join(area,'DIFF-ORIGINAL492.json'),JSON.stringify(diff,null,2));check(final.ok&&final.revision===x.initial.revision+1&&!diff.length&&final.database.attendance.length===0&&final.database.attendanceLocks.length===1,'B receives exactly the complete 20-pupil lock and compact attendance in one revision');
  const delta=await post({...x.auth.b,action:'sync_pull',after:x.initial.revision});check(delta.ok&&delta.deltaFrom===x.initial.revision&&delta.revision===final.revision&&!D.diff(D.apply(x.initial.database,delta.changes),expected).length,'Replica B converges through the real incremental delta as well as full pull');
  const replay=await push(a);check(replay.ok&&replay.operations.length===2&&replay.operations.every(o=>o.alreadyApplied&&o.serverRevision===final.revision)&&replay.serverRevision===final.revision,'Retry acknowledges the same original transaction without another revision');
  const stored=h.sqlJson('SELECT json_agg(json_build_object(\'id\',operation_id,\'hash\',payload_hash,\'status\',status,\'revision\',result_revision,\'device\',device_id,\'user\',user_id)) FROM native_operations WHERE school_id='+q(a.schoolId));check(stored.length===2&&stored.every(o=>o.status==='Applied'&&o.revision===final.revision&&o.device===a.deviceId&&o.user==='ADM'&&originals.some(p=>p.operationId===o.id&&p.payloadHash===o.hash)),'Real PostgreSQL holds exactly two original receipts bound to their original device user and hashes');
  row.originalWireSha256=sha(beforeWire);row.finalRevision=final.revision;row.localPersistenceAdapter=true;row.droppedReplyAfterSqlCommit=true;
 });
 await scenario('malformed-incomplete-and-foreign-scopes','narrow-scope',async row=>{
  const x=await fixture();row.cases=[];
  const attacks=[
   ['missing-attendance-member',o=>o[0].payload.changes.splice(1,1),null],
   ['extra-audit-mirror',o=>{const c=copy(o[1].payload.changes.at(-1));c.path[1].id=c.after.id='EXTRA492';o[1].payload.changes.push(c);},['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['missing-audit-mirror',o=>o[1].payload.changes.pop(),['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['wrong-day',o=>o[1].payload.changes.find(c=>c.path[0]==='attendanceLocks').after.date='2026-11-03',['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['wrong-class',o=>o[1].payload.changes.find(c=>c.path[0]==='attendanceLocks').after.classId='C2',['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['wrong-year',o=>o[1].payload.changes.find(c=>c.path[0]==='attendanceLocks').after.yearId=2,['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['false-audit-actor',o=>o[0].payload.changes[0].after.userId='OTHER492',['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['wrong-record-id',o=>o[0].payload.changes[1].before.id='OTHER492',null],
   ['empty-path',o=>o[0].payload.changes[1].path=[],['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['nonstring-field-selector',o=>o[0].payload.changes[1].path.push({field:'status'}),['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['duplicate-path',o=>o[0].payload.changes.push(copy(o[0].payload.changes[1])),null],
   ['financial-payload',o=>o[1].payload.changes.push({path:['payments',{id:'BAD492'}],beforeExists:false,afterExists:true,after:{id:'BAD492',amount:9000}}),['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['period-and-daily-mixed',o=>o[0].payload.changes[1].path[0]='attendancePeriods',null],
   ['different-original-revisions',o=>o[1].baseRevision=1,['ATTENDANCE_COHORT_SCOPE_INVALID']],
   ['future-original-revision',o=>o.forEach(p=>p.baseRevision=x.initial.revision+1),['SYNC_CURSOR_AHEAD']],
   ['fragment-or-transaction-metadata',o=>o[0].payload.transactionId='TX-QA492-'+crypto.randomUUID(),['ATTENDANCE_COHORT_SCOPE_INVALID']],
  ];
  for(const [name,mutate,codes]of attacks)row.cases.push({name,...await deny(x,name,variant(mutate),codes)});
  for(const [name,mutate,codes]of [['missing-original-hash',o=>delete o[0].payloadHash,['PAYLOAD_HASH_MISMATCH']],['changed-original-hash',o=>o[0].payloadHash='0'.repeat(64),['PAYLOAD_HASH_MISMATCH']],['changed-original-wire',o=>o[0].payloadJson+=' ',['PAYLOAD_HASH_MISMATCH']],['duplicate-original-id',o=>o[1].operationId=o[0].operationId,['INVALID_OPERATION_ID']]]){const ops=copy(originals);mutate(ops);row.cases.push({name,...await deny(x,name,ops,codes)});}
  row.cases.push({name:'wrong-school',...await deny(x,'Wrong-school authentication',originals,null,{}, {...x.auth.a,schoolId:school()})});
  row.cases.push({name:'combined-mode-flags',...await deny(x,'Separate protocol modes cannot be combined',originals,['ATTENDANCE_COHORT_SCOPE_INVALID'],{atomicAuditCohort348:true})});
 });
 for(const kind of ['partial-applied','different-applied-revisions','foreign-receipt-user','unrelated-business-failure'])await scenario(kind,'receipt-integrity',async row=>{
  const x=await fixture();
  if(kind==='partial-applied')seedReceipt(x,originals[0],'Applied',1);
  if(kind==='different-applied-revisions'){seedReceipt(x,originals[0],'Applied',1);seedReceipt(x,originals[1],'Applied',2);}
  if(kind==='foreign-receipt-user')seedReceipt(x,originals[0],'Failed',1,{user:'HEAD479',code:'BUSINESS_RULE_REJECTED',message:'ترحيل التحضير غير مكتمل.'});
  if(kind==='unrelated-business-failure')seedReceipt(x,originals[0],'Failed',1,{code:'BUSINESS_RULE_REJECTED',message:'طالب غير مسجل في الفصل والسنة.'});
  const expected=kind==='foreign-receipt-user'?'OPERATION_ID_REUSED_WITH_DIFFERENT_PAYLOAD':kind==='unrelated-business-failure'?'ATTENDANCE_COHORT_REVIEW_REQUIRED':'AUDIT_COHORT_PARTIALLY_APPLIED';row.denied=await deny(x,kind,originals,[expected]);row.syntheticReceiptCorruption=true;
 });
 await scenario('stale-current-record-and-closed-year','authoritative-rules',async row=>{
  const stale=await fixture(b=>b.attendance[0].note='Changed by another valid installation');row.stale=await deny(stale,'Original before-value differs from actual current state',originals,null);
  const closed=await fixture(b=>{b.years.find(y=>y.id===1).closed=true;b.v12.yearClosings=[{id:'CLOSED492',yearId:1,status:'closed'}];});row.closed=await deny(closed,'Full 491 closed-year rule still rejects a complete original cohort',originals,null);
 });
 await scenario('durable-ack-failure-reopens-and-recovers-real-receipts','durable-recovery',async row=>{
  const x=await fixture(),a=x.auth.a,c=client({before:copy(x.initial.database),journal:copy(wire490.journal),endpoint:api,schoolId:a.schoolId,deviceId:a.deviceId,userId:'ADM',knownRevision:x.initial.revision});Object.assign(c.auth,a);let pushes=0,fail=true;const raw=async(_url,p)=>{if(p.action==='sync_push')pushes++;const out=await post(p);if(!out.ok)throw Object.assign(Error(out.message),{code:out.code,details:out});return out;};
  c.w.localStorage.setItem=(key,value)=>{const d=JSON.parse(value);if(fail&&d._localSyncAck317.operations.every(o=>o.status==='Acknowledged')){fail=false;throw Error('Synthetic durable ACK checkpoint fault');}c.saves.push(d);};
  let caught;try{await c.request(raw);}catch(e){caught=e;}check(caught?.localSave327===true&&pushes===1&&c.j.groups.every(g=>!g.completed),'Local checkpoint failure after real apply leaves originals unfinished');
  const saved=c.saves.at(-1),pending=copy(saved._localSyncAck317);check(pending.operations.every(o=>o.status==='Sending'),'Last durable image remains Sending rather than a fabricated local success');
  const reopened=client({before:copy(x.initial.database),journal:pending,endpoint:api,schoolId:a.schoolId,deviceId:a.deviceId,userId:'ADM',knownRevision:x.initial.revision});Object.assign(reopened.auth,a);const done=await reopened.request(raw);check(!done.partial&&pushes===1&&reopened.j.groups.every(g=>g.completed),'Reopened client verifies genuine original receipts and completes without another apply');
  const b=await post({...x.auth.b,action:'pull'});check(b.revision===x.initial.revision+1&&!D.diff(D.apply(x.initial.database,changes),b.database).length,'ACK persistence fault and recovery do not duplicate B business data');row.localPersistenceAdapter=true;row.realHttpApplyCount=pushes;
 });
 check(JSON.stringify(originals)===originalText,'All HTTP scenarios preserve the exact archived original ID payload JSON and hash fixture');
 evidence.coverage=[...new Set(evidence.scenarios.map(s=>s.family))].map(family=>({family,passed:evidence.scenarios.filter(s=>s.family===family&&s.ok).length,failed:evidence.scenarios.filter(s=>s.family===family&&!s.ok).length}));evidence.ok=evidence.scenarios.length>0&&evidence.scenarios.every(s=>s.ok);save();return evidence;
};
