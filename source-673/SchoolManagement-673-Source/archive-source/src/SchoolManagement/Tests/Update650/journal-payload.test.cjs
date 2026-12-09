'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const P=require('../../Resources/Raw/local-save-parts403.js');
const hash=s=>Promise.resolve(createHash('sha256').update(s).digest('hex'));
const options={hash,streamJournal408:true,retainLargeParts409:true,journalMedia648:true,journalPayload650:true,maxPartBytes:1024*1024,maxChangedBytes:2*1024*1024};
test('650 reuses exact large immutable payloadJson as well as attachment bytes',async()=>{
 const p=P.create(options),body='data:application/pdf;base64,'+'A'.repeat(2*1024*1024),payload={data:body},payloadJson=JSON.stringify(payload),db={_localSyncAck317:{operations:[{operationId:'OP',payload,payloadJson,status:'Pending'}]}};
 const old=await p.prepare(db);db._localSyncAck317.operations[0].status='Acknowledged';
 const patch=(await p.prepare(db,old.manifest)).changes[0].pages[0],row=JSON.parse(patch.json)[0];
 assert.equal(patch.reuseJournalMedia648,true);assert.equal(row.payloadJson.$schoolReuseJournalBlob648,await hash(payloadJson));assert.ok(patch.json.length<1024);assert.equal(db._localSyncAck317.operations[0].payloadJson,payloadJson);
});
test('650 retains empty references for an unchanged old-format page',async()=>{
 const db={_localSyncAck317:{operations:[{payloadJson:'A'.repeat(100000),status:'Pending'}]}},legacy=P.create({...options,journalPayload650:false}),p=P.create(options);
 const base=await legacy.prepare(db),same=await p.prepare(db,base.manifest);
 assert.equal(same.changes.length,0);assert.deepEqual(same.manifest.entries.find(e=>e.path.join('.')==='_localSyncAck317.operations').journalMedia648,[[]]);
 db._localSyncAck317.operations[0].status='Acknowledged';const changed=(await p.prepare(db,same.manifest)).changes[0].pages[0];assert.equal(changed.reuseJournalMedia648,undefined);assert.equal(JSON.parse(changed.json)[0].payloadJson,db._localSyncAck317.operations[0].payloadJson);
});
