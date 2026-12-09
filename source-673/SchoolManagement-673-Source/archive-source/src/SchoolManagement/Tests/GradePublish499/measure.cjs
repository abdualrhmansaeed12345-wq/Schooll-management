'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),G=require(path.join(root,'Resources/Raw/grade-workflow-core.js')),D=require(path.join(root,'Resources/Raw/operation-delta250.js')),B=require(path.join(root,'Resources/Raw/operation-batch305.js'));
module.exports=async function measure(students=80,subjects=12){
 const started=performance.now(),f=await require('./fixture.cjs').create({root,students,subjects}),ready=performance.now(),before=structuredClone(f.after),d=f.after,u=d.users.find(u=>u.id===f.actorId),targets=d.v12.gradeSubmissions.filter(r=>r.mode==='term');
 const plan=await G.prepareBatch404(d,u,targets.map(G.batchSnapshot333),'publish',{}, {at:'2026-11-07T00:00:00Z',batchId336:'GW336-SYNTHETIC-PUBLISH499',yieldUi:()=>new Promise(setImmediate)});const validated=performance.now();
 for(const r of plan.originals)Object.assign(r,plan.copies.get(String(r.id)));d.v12.operationLedger=plan.ledger;
 const changes=D.diff(before,d),diffed=performance.now(),groups=B.batches(changes,d,20),batched=performance.now();
 assert.equal(plan.count,students*subjects);assert(D.equal(before.grades,d.grades));assert(D.equal(before.monthlyAssessments,d.monthlyAssessments));assert.equal(D.diff(D.apply(before,groups.flat()),d).length,0);
 return {before,after:d,groups,changes,actorId:f.actorId,timing:{students,subjects,records:plan.count,fixtureMs:Math.round(ready-started),validateMs:Math.round(validated-ready),diffMs:Math.round(diffed-validated),batchMs:Math.round(batched-diffed),groups:groups.length,changes:changes.length,wireParts50:groups.reduce((n,g)=>n+Math.ceil(g.length/50),0),wireBytes:Buffer.byteLength(JSON.stringify(groups))}};
};
if(require.main===module)module.exports(Number(process.argv[2]||80),Number(process.argv[3]||12)).then(r=>{console.log(JSON.stringify(r.timing));if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(r.timing,null,2));}).catch(e=>{console.error(e);process.exitCode=1;});
