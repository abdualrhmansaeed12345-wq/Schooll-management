'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const order=require('../TransportRepair512/index-script-order512.json');
const files=['sync-provider-core412.js','school-connection-core.js','sync-profile-core.js','school-setup-core.js','operation-delta250.js','operation-batch305.js','sync-merge.js','server-restore512-core.js','sync-ack317.js','admin-auto-sync.js','school-sync-center.js','school-sync-actions.js'];
function verifyOrder(raw){
 const digest=value=>createHash('sha256').update(value).digest('hex'),selected=new Set(['operation-delta250.js','operation-batch305.js','sync-ack317.js']);
 assert.equal(digest(JSON.stringify(order.scripts)),order.scriptsSha256);
 assert.deepEqual(files.filter(file=>selected.has(file)),order.scripts.filter(file=>selected.has(file)));
 if(fs.existsSync(path.join(raw,'index.html'))){
  const index=fs.readFileSync(path.join(raw,'index.html'));assert.equal(digest(index),order.indexSha256);
  assert.deepEqual([...index.toString('utf8').matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(match=>match[1]),order.scripts);
 }
}
// This exact function runs in Node and is injected into the browser fixture.
// Only status/rejection responses are synthetic; IDs, grouping and payloads
// come from the production planner with its real operation-batch305 module.
async function create(ack,endpoint,auth,known,target){
 const journal=await ack.createJournal(endpoint,auth,known,target);
 if(journal.operations.length!==2||journal.groups.length!==2||new Set(journal.operations.map(op=>op.operationId)).size!==2
  ||JSON.stringify(journal.operations.map(op=>op.entityType).sort())!==JSON.stringify(['students','users']))
  throw Error('Restore fixture requires the real planner to create two independent student/user originals.');
 journal.operations.forEach(op=>{op.status=op.entityType==='students'?'Rejected':'Pending';if(op.status==='Rejected')op.lastError={code:'BUSINESS_RULE_REJECTED',message:'رفض اصطناعي محفوظ دون أي بيانات مدرسة'};});
 return journal;
}
module.exports={files,verifyOrder,create};
