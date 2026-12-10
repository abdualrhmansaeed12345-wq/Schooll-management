'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{harness}=require('../AutoSync493/harness.cjs');
test('large journal summary matches the original count predicates with a single pass',()=>{
 const h=harness(),statuses=['Pending','Sending','RetryWaiting','AppliedButAckLost','Acknowledged','Rejected','Conflict','Skipped','legacy'],kinds=['','CorrectedLocalData','CorrectedData461','CancelledData461','Manual'];
 const operations=Array.from({length:50000},(_,i)=>({operationId:'QA620-'+i,status:statuses[i%statuses.length],repairKind326:kinds[i%kinds.length]})),history=Array.from({length:10000},(_,i)=>({operationId:'H620-'+i,status:statuses[i%statuses.length],repairKind326:kinds[i%kinds.length]}));
 const skipped=o=>o.status==='Skipped'&&!['CorrectedLocalData','CorrectedData461','CancelledData461'].includes(o.repairKind326),expected={pendingCount:operations.filter(o=>!['Acknowledged','Skipped','Rejected','Conflict'].includes(o.status)).length,failedCount:operations.filter(o=>o.status==='Rejected').length,conflictCount:operations.filter(o=>o.status==='Conflict').length,skippedCount:operations.filter(skipped).length+history.filter(skipped).length};
 const exact=JSON.stringify({operations,history});let reads=0;const observed=new Proxy(operations,{get(target,key,receiver){if(typeof key==='string'&&/^\d+$/.test(key))reads++;return Reflect.get(target,key,receiver);}});
 h.db._localSyncAck317={operations:observed,history,groups:[]};const out=h.api.diagnostics326();
 for(const [key,value] of Object.entries(expected))assert.equal(out[key],value,key);
 assert.equal(reads,operations.length,'one traversal, no temporary filtered operation arrays');
 assert.equal(JSON.stringify({operations,history}),exact);
});
test('burst of 1000 native progress events repaints at bounded intervals while completion and failure are immediate',async()=>{
 const h=harness({native:true});let paints=0;const attribute=h.badge.setAttribute.bind(h.badge);h.badge.setAttribute=(k,v)=>{if(k==='aria-label')paints++;attribute(k,v);};
 h.w.__schoolNativeSavePending=true;
 for(let i=0;i<1000;i++)h.emit('document','school-native-save-progress',{phase:'reading',completed:i,total:1000,seq:1,generation:1});
 assert.equal(paints,1);assert.equal(h.badge.dataset.syncState,'busy');
 await h.advance(119);assert.equal(paints,1);await h.advance(1);assert.equal(paints,2);
 h.w.__schoolNativeSavePending=false;h.w.__schoolNativeSaveFailed=true;
 h.emit('document','school-native-save-progress',{phase:'complete',seq:1,generation:1});assert.equal(paints,3);assert.equal(h.badge.dataset.syncState,'problem');
 await h.advance(200);assert.equal(paints,3);
});
test('queued progress redraw uses live session and never revives a previous school indicator',async()=>{
 const h=harness({native:true});h.w.__schoolNativeSavePending=true;h.emit('document','school-native-save-progress',{phase:'reading'});h.emit('document','school-native-save-progress',{phase:'reading'});h.w.currentUser={id:'P620',username:'parent',role:'parent'};h.emit('document','school:session');await h.advance(120);assert.equal(h.badge.hidden,true);
});

test('repair preview never serializes the full attachment and nested large arrays, and retains secret masking',()=>{
 const I=require('../../Resources/Raw/sync-issue415-core.js'),body='data:image/png;base64,'+'A'.repeat(8*1024*1024),values=Array.from({length:20000},(_,i)=>({id:'R'+i,text:'x'.repeat(400)}));let reads=0;
 const items=new Proxy(values,{get(target,key,receiver){if(typeof key==='string'&&/^\d+$/.test(key))reads++;return Reflect.get(target,key,receiver);}});
 const row={id:'ATT620',password:'synthetic-sensitive-password',data:body,nested:{securityToken:'synthetic-sensitive-token'},items};
 const display=I.previewValue620(row);assert(display.length<2500);assert.match(display,/ATT620/);assert.match(display,/بيان أمني محفوظ/);assert.match(display,/مرفق محفوظ/);assert.doesNotMatch(display,/synthetic-sensitive|AAAAAA/);assert(reads<=24);assert.equal(row.data,body);assert.equal(row.items.length,20000);
});
test('small ordinary values and zero remain visible, preview does not mutate originals',()=>{
 const I=require('../../Resources/Raw/sync-issue415-core.js'),row={name:'طالب تجريبي',total:0,active:false,extra:{id:'R1',code:'000125'}};const before=structuredClone(row);
 assert.deepEqual(JSON.parse(I.previewValue620(row)),row);assert.equal(I.previewValue620(''), '');assert.equal(I.previewValue620(0),'0');assert.deepEqual(row,before);
});
