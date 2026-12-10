'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),F=require('./ui-fixture.cjs'),H=require('../AcademicSync510/harness510.cjs');
const hold=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
function originals(h){return F.copy(h.database._localSyncAck317.operations.map(op=>h.A.wireOperation(op)));}
test('actual approval handler persists exact immutable originals with its finance before native commit acknowledgement',async()=>{
 const commit=hold(),h=F.harness({committed:()=>commit.promise}),pending=h.approve();await Promise.resolve();
 assert.equal(h.commits(),1);assert.equal(h.notices.length,0);assert.equal(h.renders.length,0);assert.ok(h.database._localSyncAck317.operations.length);
 assert.equal(h.saves.length,1);assert.deepEqual(h.saves[0].database._localSyncAck317.operations.map(op=>({id:op.operationId,hash:op.payloadHash})),F.copy(h.database._localSyncAck317.operations.map(op=>({id:op.operationId,hash:op.payloadHash}))));
 commit.resolve(true);await pending;assert.equal(h.notices.length,1);assert.equal(h.renders.length,1);
});
test('synchronous save failure restores approval and every new immutable original together',async()=>{
 const h=F.harness({save:()=>false}),before=JSON.stringify(h.database);await assert.rejects(h.approve());assert.equal(JSON.stringify(h.database),before);assert.equal(h.notices.length,0);
});
test('failed synchronous sealing rolls back actual enrollment, invoice, voucher and installment plan',async()=>{
 const h=F.harness(),before=JSON.stringify(h.database),original=h.w.SchoolSyncAck317.sealLocalBoundary510;
 h.w.SchoolSyncAck317.sealLocalBoundary510=(...args)=>{original(...args);throw Error('Synthetic seal completion failure510');};
 await assert.rejects(h.approve(),/Synthetic seal completion failure510/);assert.equal(JSON.stringify(h.database),before);assert.equal(h.saves.length,0);assert.equal(h.notices.length,0);
});
test('missing trustworthy baseline fails before actual approval and retains all pending data',async()=>{
 const h=F.harness(),before=JSON.stringify(h.database);h.setKnown(null);await assert.rejects(h.approve(),e=>e.code==='SYNC_BASELINE_REQUIRED');assert.equal(JSON.stringify(h.database),before);assert.equal(h.saves.length,0);
});
test('registered school cannot approve if the boundary service is missing',async()=>{
 const h=F.harness(),before=JSON.stringify(h.database);h.w.SchoolSyncAck317=undefined;await assert.rejects(h.approve(),e=>e.code==='LOCAL_BOUNDARY_UNAVAILABLE');assert.equal(JSON.stringify(h.database),before);assert.equal(h.saves.length,0);
});
test('negative native commit acknowledgement retains decision originals and concurrent data without duplicates',async()=>{
 const commit=hold(),h=F.harness({committed:()=>commit.promise}),pending=h.approve();await Promise.resolve();const wire=originals(h);
 h.database.settings.schoolPhone='Synthetic concurrent phone510';commit.resolve(false);await assert.rejects(pending,e=>e.code==='LOCAL_SAVE_UNCONFIRMED');
 assert.deepEqual(originals(h),wire);assert.equal(h.database.settings.schoolPhone,'Synthetic concurrent phone510');assert.equal(h.notices.length,0);assert.equal(h.database.v12.registrationRequests[0].status,'approved');
 await assert.rejects(h.approve(),/حُسم بالفعل/);assert.deepEqual(originals(h),wire);
});
test('native acknowledgement from another workspace cannot announce or alter its current school',async()=>{
 const commit=hold(),h=F.harness({committed:()=>commit.promise}),pending=h.approve();await Promise.resolve();const next=F.harness();h.w.db=next.database;h.w.currentUser=next.w.currentUser;h.w.__workspaceEpoch='ANOTHER510';const before=JSON.stringify(next.database);
 commit.resolve(true);await pending;assert.equal(JSON.stringify(next.database),before);assert.equal(h.notices.length,0);assert.equal(h.renders.length,0);
});
test('actual UI approval survives offline following receipt and lost applied ACK with original hashes unchanged',async()=>{
 const h=F.harness();await h.approve();const wire=originals(h);h.following({delay:7200000});const server=H.attachServer(h,{loseCommit:true});
 await server.run();const initial=server.server().invoices.find(i=>i.registrationRequestId),paid=server.server().financialVouchers.filter(v=>v.invoiceId===initial.id).reduce((sum,v)=>sum+v.amount,0);assert.equal(initial.paid,paid,'No acknowledged intermediate may contain a receipt without its invoice settlement.');assert.ok(server.sent.some(packet=>packet.action==='sync_status'),'Lost ACK must be resolved by hash-bound status.');assert.deepEqual(originals(h).slice(0,wire.length),wire);assert.ok(h.database._localSyncAck317.operations.every(op=>op.status==='Acknowledged'));
 await server.run();await server.run();assert.equal(server.server().v12.registrationRequests[0].status,'approved');const invoice=server.server().invoices.find(i=>i.registrationRequestId===h.database.v12.registrationRequests[0].id);assert.equal(invoice.paid,600);assert.equal(server.server().invoices.filter(i=>i.id===invoice.id).length,1);assert.equal(server.server().financialVouchers.filter(v=>v.id==='PAY510-SECOND').length,1);
 const submitted=server.sent.filter(packet=>packet.action==='sync_push').flatMap(packet=>packet.operations);for(const op of wire)assert.deepEqual(submitted.find(sent=>sent.operationId===op.operationId),op);assert.equal(server.effects.length,2);assert.ok(h.database._localSyncAck317.operations.every(op=>op.status==='Acknowledged'));
});
