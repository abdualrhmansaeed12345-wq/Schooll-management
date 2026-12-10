'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Q=require('./fixtures.cjs');
for(const domain of Q.domains)for(const follow of [false,true])test(domain+(follow?' second edit/archive after ACK':' first edit')+' keeps the complete audited contract',()=>{
 const e=Q.crossDomain(domain,follow),before=Q.clone(e.input);assert.ok(Q.validate(e));assert.deepEqual(e.input,before);
});
test('financial policy follow-up cannot forge the stored business preimage',()=>{const e=Q.crossDomain('financial-policy',true),entry=e.input.after.v12.operationLedger.at(-1);entry.before.numberDigits=12;e.input.changes=Q.clone(e.c.SchoolDelta250.diff(e.input.before,e.input.after));assert.throws(()=>Q.validate(e));});
test('financial policy follow-up cannot invent a previous clock absent from stored audit',()=>{const e=Q.crossDomain('financial-policy',true),entry=e.input.after.v12.operationLedger.at(-1);entry.before.updatedAt='2026-10-25T10:00:01.000Z';e.input.changes=Q.clone(e.c.SchoolDelta250.diff(e.input.before,e.input.after));assert.throws(()=>Q.validate(e));});
test('the loaded policy button saves both disable and re-enable through the same guarded core',()=>{
 const e=Q.environment(),c=e.c,fs=require('node:fs'),vm=require('node:vm'),listeners=[],notices=[];let saves=0;
 c.SchoolFeePolicy250.save(e.d,e.u,Q.policy());
 Object.assign(c,{db:e.d,currentUser:e.u,document:{addEventListener:(type,fn)=>{if(type==='click')listeners.push(fn);},getElementById:()=>null},saveDb:()=>{saves++;return true;},SchoolPortal:{notify:m=>notices.push(m)},SchoolOfficeSync:{saved(){}},SchoolFinance250UI:{show(){}}});
 vm.runInContext(fs.readFileSync('Resources/Raw/fee-policy250-ui.js','utf8'),c,{filename:'fee-policy250-ui.js'});
 for(const active of [false,true]){const before=Q.clone(e.d);e.clock(active?'2026-10-25T10:00:04.000Z':Q.next);const button={dataset:{fee250:'toggle',id:'C1'}};for(const fn of listeners)fn({preventDefault(){},target:{closest:s=>s==='[data-fee250]'?button:null}});assert.equal(e.d.v12.feePolicies250[0].active,active);e.input=Q.packet(e,before,e.d);assert.ok(Q.validate(e));}
 assert.equal(saves,2);assert.deepEqual(notices,[]);
});
for(const field of ['updatedAt','name'])test('a follow-up inventory edit rejects an unverified prior '+field,()=>{
 const e=Q.crossDomain('inventory-category',true);
 const audit=e.input.after.v12.operationLedger.at(-1);
 audit.before[field]=field==='updatedAt'?'2026-10-25T10:00:01.000Z':'Unstored name';
 e.input.changes=Q.clone(e.c.SchoolDelta250.diff(e.input.before,e.input.after));
 assert.throws(()=>Q.validate(e),/تدقيق المخزون/);
});
