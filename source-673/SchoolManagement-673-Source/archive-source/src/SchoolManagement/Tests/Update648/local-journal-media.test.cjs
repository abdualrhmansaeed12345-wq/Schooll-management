'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const P=require('../../Resources/Raw/local-save-parts403.js');
const hash=s=>Promise.resolve(createHash('sha256').update(s).digest('hex'));
test('648: journal metadata change uses verified same-path body references instead of full snapshot',async()=>{
 const p=P.create({hash,journalMedia648:true,streamJournal408:true,retainLargeParts409:true,maxPartBytes:1024*1024,maxChangedBytes:2*1024*1024});
 const body='data:application/pdf;base64,'+'A'.repeat(2*1024*1024),db={settings:{schoolCode:'SCH-QA'},_localSyncAck317:{operations:[{operationId:'OP',status:'Pending',payload:{before:{data:body},after:{data:body}}}]},studentAttachments292:[]};
 const seed=await p.prepare(db);db._localSyncAck317.operations[0].status='Acknowledged';const plan=await p.prepare(db,seed.manifest);
 const change=plan.changes.find(x=>x.path.join('.')==='_localSyncAck317.operations');assert.equal(change.pages[0].reuseJournalMedia648,true);assert.ok(change.pages[0].json.length<1000);assert.equal(JSON.parse(change.pages[0].json)[0].payload.before.data.$schoolReuseJournalBlob648,await hash(body));
 assert.equal(db._localSyncAck317.operations[0].payload.after.data,body);
});
test('648: new media cannot reuse an unrelated saved body',async()=>{
 const p=P.create({hash,journalMedia648:true,streamJournal408:true,retainLargeParts409:true,maxPartBytes:1024*1024,maxChangedBytes:2*1024*1024});
 const db={_localSyncAck317:{operations:[{data:'data:image/jpeg;base64,AAAA'}]}},seed=await p.prepare(db);db._localSyncAck317.operations[0].data='data:image/jpeg;base64,BBBB';
 const plan=await p.prepare(db,seed.manifest),page=plan.changes[0].pages[0];assert.equal(page.reuseJournalMedia648,undefined);assert.equal(JSON.parse(page.json)[0].data,db._localSyncAck317.operations[0].data);
});
