'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const M=require('../../Resources/Raw/sync-merge.js');
test('a download omitting known records retains scoped read receipts and exact audit rows',()=>{
 const receipt={id:123,userId:'ADMIN',notificationId:'A',readAt:'2026-11-26T00:00:00Z',dismissedAt:'2026-11-26T00:01:00Z'};
 const audit={id:'OLD',action:'Recorded action',createdAt:'2026-11-26T00:00:00Z'};
 const local={settings:{schoolCode:'SCH-QATEST'},v12:{readReceipts:[receipt]},v6AuditLog:[audit]};
 const out=M.merge(local,local,{settings:local.settings,v12:{readReceipts:[]},v6AuditLog:[]});
 assert(out.ok);assert.deepEqual(out.database.v12.readReceipts,[receipt]);assert.deepEqual(out.database.v6AuditLog,[audit]);
});
test('conflicting audit bodies remain a conflict and are not rewritten',()=>{
 const local={v6AuditLog:[{id:'OLD',action:'Original'}]};
 const out=M.merge(local,local,{v6AuditLog:[{id:'OLD',action:'Different'}]});
 assert.equal(out.ok,false);assert(out.conflicts.some(x=>x.includes('v6AuditLog')));
});
