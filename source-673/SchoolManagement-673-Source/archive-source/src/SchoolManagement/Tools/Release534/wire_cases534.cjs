'use strict';
// Replay the exact production upload projection before comparing database rows.
const fs=require('node:fs'),path=require('node:path'),root=process.argv[2],file=process.argv[3],D=require(path.join(root,'Resources/Raw/operation-delta250.js')),H=require(path.join(root,'Tests/AcademicSync510/harness510.cjs')),p=JSON.parse(fs.readFileSync(file));
(async()=>{
 for(const c of p.cases){
  c.input.after=D.apply(c.input.before,c.input.changes);
  const h=H.harness({database:c.input.before});
  // Malicious delta cases deliberately submit one atomic transaction. Valid
  // cases retain the actual production partitioner and all real wire bytes.
  if(!c.accepted)h.w.SchoolOperationBatch305.batches=changes=>[changes];
  const j=await h.A.createJournal('https://synthetic.invalid/api/sync',{schoolId:c.input.before.settings.schoolCode,deviceId:'SYNTHETIC-534-WIRE',userId:String(c.input.actor.id),username:c.input.actor.username},{database:c.input.before,revision:0},c.input.after);
  c.operations=j.operations.map(o=>structuredClone(h.A.wireOperation(o)));
  if(c.rejectPrepared533){const preparatory=c.operations.filter(o=>!o.payload.transactionId);c.rejectedBefore533=D.apply(c.input.before,H.decode(preparatory));}
  if(c.accepted){let image=c.input.before;c.checkpoints=j.groups.map(g=>{const ids=new Set(g.operationIds);image=D.apply(image,H.decode(c.operations.filter(o=>ids.has(o.operationId))));return{operationIds:structuredClone(g.operationIds),expected:structuredClone(image)};});}
 }
 p.expectedImage533='production delta apply and actual production journal partitioning; original business changes retained';fs.writeFileSync(file,JSON.stringify(p));
})().catch(e=>{console.error(e);process.exitCode=1;});
