'use strict';
// Exercise the existing single-group manager repair exactly as shipped.
// No forged recoveredRequest, combined retirement, queue reset, or API change.
const fs=require('node:fs'),path=require('node:path'),F=require('./fixtures.cjs');
module.exports=async function(h){
 const {root,area,client,auth,built,original,initial,remote,goodOps,badOps,post,send,check,D,copy,sha,row}=h,w=client.w,A=w.SchoolSyncAck317,j=w.db._localSyncAck317;
 w.SchoolSetupCore=require(path.join(root,'Resources/Raw/school-setup-core.js'));
 w.SchoolSyncConflict305=require(path.join(root,'Resources/Raw/sync-conflict305-core.js'));
 client.api.pause();
 const request=packet=>post({...auth.a,...packet}),originalIds=new Set(built.j.operations.map(o=>o.operationId)),originalWires=()=>JSON.stringify(j.operations.filter(o=>originalIds.has(o.operationId)).map(A.wireOperation));
 await A.statusCheck(j,badOps.map(o=>j.operations.find(x=>x.operationId===o.operationId)),request);
 check(badOps.every(o=>j.operations.find(x=>x.operationId===o.operationId).status==='Rejected'),'Real status proof records both historical calendar originals as Rejected');
 const corrected=await F.calendar(0,{database:w.db,values:{lessonsPerDay:7,weeklyPeriods:35}}),delta=D.diff(w.db,corrected.after),updated=D.apply(w.db,delta);
 check(corrected.saveCount===1&&delta.length>0,'Manager saves a real calendar form correction to seven periods and thirty-five weekly periods');
 // Commit only the form's business changes; keep the live journal identity.
 for(const key of new Set(delta.map(c=>c.path[0])))w.db[key]=updated[key];
 const target=D.uploadSnapshot346(w.db),known=client.api.baseline(),savedBefore=client.snapshots.length;
 w.v139NativeSaveJson(JSON.stringify(w.db));await w.SchoolOfflineData.committed();
 check(client.snapshots.length>savedBefore&&originalWires()===original,'Corrected calendar is saved through the existing coordinator boundary with every old original intact');
 const chosen=j.groups.find(g=>!g.completed&&g.operationIds.includes(badOps[0].operationId)),dependencies=A.repairDependencies461(j,[chosen],known.database,target),reason='تصحيح المدير الفعلي للتقويم بعد تحديث الخدمة مع حفظ الأصول';
 const beforeServer=await post({...auth.b,action:'pull'}),review=await A.reviewRejected461(badOps[0].operationId,'correct',reason,request);
 check(review.groupCount===1&&review.operationIds.length===1&&review.operationIds[0]===badOps[0].operationId&&review.conflicts.length===0,'Existing manager review selects one rejected original and does not combine the other calendar group');
 const previousIds=new Set(j.operations.map(o=>o.operationId)),selectedOriginal=JSON.stringify(j.operations.filter(o=>review.operationIds.includes(o.operationId)).map(A.wireOperation)),result=await A.applyRepair461(review.token,{},request);
 check(result.ok&&result.acknowledged===false&&result.retired===1,'Existing repair retires one proved failed original and grants it no ACK');
 check(originalWires()===original,'Existing manager repair retains all original IDs and complete wire bytes');
 const audit=j.repairAudit461.find(a=>a.repairId===result.repairId);check(audit&&JSON.stringify(audit.originals.map(A.wireOperation))===selectedOriginal,'Repair audit retains the exact retired original');
 check(goodOps.every(o=>j.operations.find(x=>x.operationId===o.operationId).status==='Acknowledged'),'Repair does not revoke any of the nine existing local ACKs');
 const replacements=j.operations.filter(o=>!previousIds.has(o.operationId)),replacementWire=JSON.stringify(replacements.map(A.wireOperation));check(replacements.length===result.replacements&&replacements.length>0&&replacements.every(o=>!originalIds.has(o.operationId)&&o.status==='Pending'),'Repair creates explicit new Pending IDs while preserving the historical identities');
 const replies=await send(auth.a,{A,j,w},replacements),status=await post({...auth.a,action:'sync_status',operationIds:replacements.map(o=>o.operationId)});
 check(status.ok&&status.operations.length===replacements.length&&status.operations.every(s=>replacements.some(o=>o.operationId===s.operationId&&o.payloadHash===s.payloadHash)),'Every repair replacement receives a matching real server status');
 const acceptedIds=new Set(status.operations.filter(s=>s.status==='Applied'&&s.phase==='Applied').map(s=>s.operationId)),replacementIds=new Set(replacements.map(o=>o.operationId)),acceptedGroups=j.groups.filter(g=>g.operationIds.length&&g.operationIds.every(id=>replacementIds.has(id)&&acceptedIds.has(id)));
 const expected=D.apply(beforeServer.database,acceptedGroups.flatMap(g=>g.changes)),after=await post({...auth.b,action:'pull'});
 check(after.ok&&D.diff(expected,after.database).length===0,'Only independently accepted replacement groups have business effects');
 await A.statusCheck(j,replacements,request);
 const originalStatus=await post({...auth.a,action:'sync_status',operationIds:[...originalIds]});
 check(originalStatus.ok&&goodOps.every(o=>originalStatus.operations.some(s=>s.operationId===o.operationId&&s.payloadHash===o.payloadHash&&s.status==='Applied'&&s.phase==='Applied')),'All nine prior server ACKs remain final and hash bound after manager repair');
 check(originalStatus.operations.some(s=>s.operationId===review.operationIds[0]&&s.status==='Failed'&&s.phase==='Failed'&&s.revision===0&&s.errorCode==='OPERATION_RETIRED461'),'Retired original remains a failed audited identity, never a false ACK');
 check(originalWires()===original&&JSON.stringify(replacements.map(A.wireOperation))===replacementWire,'Original and replacement wire identities remain immutable after the repair attempt and status saves');
 const legacyCalendarConverged=D.diff(target,after.database).length===0,rejections=replies.flatMap(r=>r.rejectedOperations||[]).map(r=>({operationId:r.operationId,code:r.errorCode||r.code,message:r.message}));
 check(!legacyCalendarConverged&&rejections.some(r=>r.code==='BUSINESS_RULE_REJECTED'),'Single-group historical repair does not falsely claim convergence of this split calendar');
 row.originalsPreserved=true;row.legacyCalendarConverged=legacyCalendarConverged;row.replacementStatus=status.operations;
 row.managerRepair461={actualReviewAndApply:true,reason,reviewGroupCount:review.groupCount,reviewOperationIds:review.operationIds,dependencies:{groups:dependencies.groups.map(g=>g.operationIds),local:dependencies.local},nativeStorageBoundary:'actual JS coordinator; acknowledged synthetic Native save boundary',result,retiredOriginalHasNoAck:true,previousNineAcknowledgementsPreserved:true,originalsPreserved:true,legacyCalendarConverged,replacementStatus:status.operations,rejections,recommendedForThisHistoricalSplit:false};
 row.supportedRoute='Approved snapshot safely preserves the actual489 originals and consumes only nine exact ACKs. The existing single-group manager correction was exercised once in QA: it retires one failed original with audit and creates fresh IDs, but the split calendar still does not converge. Do not recommend this partial procedure for this historical split.';
 fs.writeFileSync(path.join(area,'calendar-actual489-repair461.json'),JSON.stringify({originalIds:[...originalIds],originalWireSha256:sha(original),originalStatus,originalsPreserved:true,legacyCalendarConverged,review,result,replacementWireSha256:sha(replacementWire),replacementStatus:status,rejections,nativeStorageBoundary:row.managerRepair461.nativeStorageBoundary,recommendedForThisHistoricalSplit:false},null,2)+'\n');
};
