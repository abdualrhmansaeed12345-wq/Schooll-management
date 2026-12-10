'use strict';
const assert=require('node:assert/strict');
module.exports=async h=>{
 await h.scenario('manager-grade-publication499','grade-publication',async row=>{
  const f=await require('./measure.cjs')(80,12),auth=await h.imported(f.before,h.school().replace(/0/g,'Q').replace(/1/g,'R'),f.actorId);
  const d=structuredClone(f.before),G=require(h.root+'/Resources/Raw/grade-workflow-core.js'),B=require(h.root+'/Resources/Raw/operation-batch305.js'),targets=d.v12.gradeSubmissions.filter(r=>r.mode==='term'),u=d.users.find(u=>u.id===f.actorId);
  const plan=await G.prepareBatch404(d,u,targets.map(G.batchSnapshot333),'publish',{}, {at:'2026-11-07T00:00:00Z',batchId336:'GW336-SYNTHETIC-PUBLISH499',yieldUi:()=>new Promise(setImmediate)});for(const r of plan.originals)Object.assign(r,plan.copies.get(String(r.id)));d.v12.operationLedger=plan.ledger;
  const groups=B.batches(h.D.diff(f.before,d),d,20);let revision=1,replica=structuredClone(f.before);const timings=[];
  for(const group of groups){const ops=h.wires(group,revision),wire=JSON.stringify(ops),start=performance.now();
   for(let at=0;at<ops.length;at+=20){const sent=performance.now(),out=await h.post({...auth.a,action:'sync_push',operations:ops.slice(at,at+20)});timings.push({phase:'push',parts:Math.min(20,ops.length-at),ms:Math.round(performance.now()-sent),ok:out.ok,codes:out.rejectedOperations?.map(r=>r.errorCode)});h.check(out.ok&&!out.rejectedOperations?.length,'Publication packet is accepted without partial rejection');}
   for(let at=0;at<ops.length;at+=50){const part=ops.slice(at,at+50),out=await h.post({...auth.a,action:'sync_status',operationIds:part.map(o=>o.operationId)});h.check(out.ok&&part.every(o=>out.operations?.some(r=>r.operationId===o.operationId&&r.payloadHash===o.payloadHash&&r.phase==='Applied')),'Every original publication has its exact final ACK');}
   const expected=h.D.apply(replica,group);for(let n=0;n<150;n++){const sent=performance.now(),out=await h.post({...auth.b,action:'sync_pull',after:revision});h.check(out.ok&&out.deltaFrom===revision,'Second device receives contiguous publication changes');replica=h.D.apply(replica,out.changes);revision=out.revision;timings.push({phase:'pull',changes:out.changes.length,ms:Math.round(performance.now()-sent)});if(!out.hasMore)break;assert(n<149);}
   h.check(h.D.diff(expected,replica).length===0,'Second device has the exact published state');h.check(wire===JSON.stringify(ops),'Publication originals retain their payload and hashes');
   const replay=await h.post({...auth.a,action:'sync_push',operations:ops.slice(0,20)});h.check(replay.ok&&!replay.rejectedOperations?.length&&replay.serverRevision===revision,'Retry cannot duplicate publication or increase revision');timings.push({phase:'group-total',ms:Math.round(performance.now()-start)});
  }
  h.check(replica.v12.gradeSubmissions.filter(r=>r.mode==='term'&&r.status==='published').length===960,'All 960 requested grades reach the second device');h.check(h.D.equal(replica.grades,f.before.grades)&&h.D.equal(replica.monthlyAssessments,f.before.monthlyAssessments),'Publication preserves every grade value');
  row.measurements={local:f.timing,timings};h.report.gradePublication499=row.measurements;h.save();
 });
};
