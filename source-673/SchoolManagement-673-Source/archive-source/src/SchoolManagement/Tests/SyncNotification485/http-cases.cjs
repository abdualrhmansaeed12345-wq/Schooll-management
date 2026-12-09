'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
module.exports=async function(h,expectOldFailure=false){
 const {root,area,copy,D,wires,imported,post,check,sha,report,save}=h;
 const Q=require('../Sync445/year-fixture.cjs'),UI=require('../Sync445/year-creation-ui-fixture.cjs');
 const evidence={ok:false,baselineReproduction:expectOldFailure,scenarios:[]};
 for(const mode of (expectOldFailure?['existing']:['existing','absent','empty'])){
  let before=(await UI.prepare(Q.fixture({withTarget:false}))).after;
  if(mode==='absent')delete before.v12.notifications;
  else before.v12.notifications=mode==='empty'?[]:Array.from({length:125},(_,i)=>({id:'OLD-NOTICE485-'+i,yearId:1,type:'school_notice',sourceType:'synthetic485',title:'Synthetic historical notice',body:'Prior year',createdBy:'ADM',createdAt:'2026-01-01T00:00:00.000Z',recipients:['ADM'],active:true}));
  const auth=await imported(before,'SCH-NOTICE485'+crypto.randomBytes(5).toString('hex').toUpperCase());
  const importedSnapshot=await post({...auth.b,action:'pull'});check(importedSnapshot.ok&&importedSnapshot.database,'Initial authoritative synthetic snapshot available');
  fs.writeFileSync(path.join(area,'IMPORT_DIFFERENCE485-'+mode+'.json'),JSON.stringify({syntheticOnly:true,differences:D.diff(before,importedSnapshot.database),reverse:D.diff(importedSnapshot.database,before)},null,2),{flag:'wx'});
  before=copy(importedSnapshot.database);
  const after=(await UI.create(before)).after,changes=D.diff(before,after),ops=wires(changes,1),original=JSON.stringify(ops);
  check(changes.some(c=>c.path[0]==='years')&&changes.some(c=>c.path[0]==='yearTransitions'),mode+' actual year wizard graph');
  if(mode==='existing')check(changes.some(c=>c.path[0]==='v12'&&c.path[1]==='notifications'&&c.path.length>3&&typeof c.after==='string'),mode+' reproduces scalar notification changes');
  const journal=path.join(area,'ORIGINALS485-'+mode+'.json');fs.writeFileSync(journal,JSON.stringify({syntheticOnly:true,schoolId:auth.a.schoolId,operations:ops},null,2),{flag:'wx'});
  const prefix=ops.slice(0,-1),last=ops.at(-1);
  for(let i=0;i<prefix.length;i+=20){const out=await post({...auth.a,action:'sync_push',operations:prefix.slice(i,i+20)});check(out.ok&&!(out.rejectedOperations||[]).length,mode+' original prefix prepared '+i);}
  const pending=await post({...auth.b,action:'pull'});check(pending.ok&&D.equal(pending.database,before),mode+' incomplete transaction publishes no partial year/balances');
  const out=await post({...auth.a,action:'sync_push',operations:[last]});
  if(expectOldFailure){
   check(out.http===500&&out.code==='SERVER_ERROR','Accepted release484 reproduces reported SERVER_ERROR with actual year wizard');
   const unchanged=await post({...auth.b,action:'pull'});check(unchanged.ok&&D.equal(unchanged.database,before),'Old failing transaction leaves original business data intact');
   evidence.scenarios.push({mode,parts:ops.length,http:out.http,code:out.code,originalSha256:sha(original)});continue;
  }
  check(out.ok&&!(out.rejectedOperations||[]).length&&out.operations?.some(x=>x.operationId===last.operationId&&x.status==='Applied'),mode+' final original commit Applied '+JSON.stringify(out.rejectedOperations||out.code));
  const revision=out.serverRevision;
  for(let i=0;i<ops.length;i+=50){
   const batch=ops.slice(i,i+50),status=await post({...auth.a,action:'sync_status',operationIds:batch.map(x=>x.operationId)});
   check(status.ok&&batch.every(o=>status.operations?.some(r=>r.operationId===o.operationId&&r.payloadHash===o.payloadHash&&r.phase==='Applied')),mode+' every original part exact durable Applied hash '+i);
  }
  let replica=copy(before),cursor=1;
  for(let n=0;n<100;n++){const delta=await post({...auth.b,action:'sync_pull',after:cursor});check(delta.ok&&delta.deltaFrom===cursor,mode+' second replica contiguous delta');replica=D.apply(replica,delta.changes);cursor=delta.revision;if(!delta.hasMore)break;if(n===99)throw Error('pagination');}
  const expected=D.apply(before,changes);
  if(!D.equal(replica,expected))fs.writeFileSync(path.join(area,'DIFFERENCE485-'+mode+'.json'),JSON.stringify({differences:D.diff(expected,replica),expected,replica},null,2));
  check(D.equal(replica,expected),mode+' second replica exact year, notifications, history and finances');
  const snapshot=await post({...auth.b,action:'pull'});check(snapshot.ok&&D.equal(snapshot.database,replica),mode+' full and incremental second replicas agree');
  for(let i=0;i<ops.length;i+=20){const retry=await post({...auth.a,action:'sync_push',operations:ops.slice(i,i+20)});check(retry.ok&&retry.serverRevision===revision&&retry.operations.every(x=>x.alreadyApplied),mode+' lost ACK retry changes neither revision nor business effect '+i);}
  check(JSON.stringify(ops)===original,mode+' original IDs and payloads retained');
  evidence.scenarios.push({mode,parts:ops.length,changes:changes.length,revision,originalSha256:sha(original)});
 }
 if(!expectOldFailure)evidence.regression=await require(path.join(root,'artifacts/Upgrade483/AttachmentGuardHttp483-R1/attachment483-http-cases.cjs'))(h);
 evidence.ok=true;report.notification485=evidence;save();return evidence;
};