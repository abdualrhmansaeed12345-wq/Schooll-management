'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),H=require('./fixtures.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),B=require('../../Resources/Raw/operation-batch305.js');
test('shared ledger initialization survives rejected profile so independent invoice remains deliverable',async()=>{
 const ctx=H.context(),before=H.seed();before.invoices=[];delete before.v12.operationLedger;const after=structuredClone(before);after.settings.schoolProfile.educationGender=after.v12.schoolProfile.educationGender='girls';
 after.v12.operationLedger=[{id:'PROFILE450',kind:'settings',section:'profile',recordId:'school-settings:profile',table:'settings'},{id:'INVOICE-AUDIT450',kind:'invoice',recordId:'INVOICE450',table:'invoices'}];after.invoices.push({id:'INVOICE450',number:'450',total:10});
 const changes=D.diff(before,after),groups=B.batches(changes,after,20),initial=groups.find(g=>g.some(c=>c.ensureCollection===true&&c.path[1]==='operationLedger')),profile=groups.find(g=>g.some(c=>c.path[1]==='schoolProfile')),invoice=groups.find(g=>g.some(c=>c.path[0]==='invoices'));
 assert(initial&&profile&&invoice);assert.notEqual(initial,profile);assert.notEqual(profile,invoice);
 const initialized=D.apply(before,initial);assert.equal(D.apply(initialized,invoice).invoices.length,1);
 const j=await H.journal(ctx,before,after,{schoolId:'SCH-TEST450',deviceId:'TEST450'},0);ctx.db={...after,_localSyncAck317:j};
 for(const g of j.groups){if(g.changes.some(c=>c.ensureCollection===true)){g.completed=true;for(const id of g.operationIds)j.operations.find(o=>o.operationId===id).status='Acknowledged';}else if(g.changes.some(c=>c.path[1]==='schoolProfile'))for(const id of g.operationIds){const op=j.operations.find(o=>o.operationId===id);op.status='Rejected';op.lastError={code:'BUSINESS_RULE_REJECTED'};}}
 const invoiceGroup=j.groups.find(g=>g.changes.some(c=>c.path[0]==='invoices'));assert.equal(ctx.SchoolSyncAck317.heldGroups326(j).has(invoiceGroup),false);
});
