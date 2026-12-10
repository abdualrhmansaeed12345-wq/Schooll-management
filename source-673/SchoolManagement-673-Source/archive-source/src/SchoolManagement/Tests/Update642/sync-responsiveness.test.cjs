'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {harness}=require('../AutoSync493/harness.cjs');
const source=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/admin-auto-sync.js'),'utf8');
test('indicator counts 50,000 operations in one pass, without changing the journal',()=>{
 const statuses=['Pending','Sending','RetryWaiting','Acknowledged','Skipped','Rejected','Conflict','legacy'];
 const rows=Array.from({length:50000},(_,i)=>({status:statuses[i%statuses.length],repairKind326:i%3?'CorrectedData461':''}));
 let reads=0;const operations=new Proxy(rows,{get(t,k,r){if(typeof k==='string'&&/^\d+$/.test(k))reads++;return Reflect.get(t,k,r);}});
 const start=source.indexOf('function indicatorJournal642('),end=source.indexOf('function syncIndicatorState328(',start),box={};
 vm.runInNewContext(source.slice(start,end),box);
 const j={operations,history:[{status:'Skipped',repairKind326:''}]},out=box.indicatorJournal642(j);
 assert.equal(out.pending,rows.filter(o=>!['Acknowledged','Skipped','Rejected','Conflict'].includes(o.status)).length);
 assert.equal(out.rejected,true);assert.equal(out.skipped,true);assert.equal(reads,rows.length);
});
test('verified idle polling is throttled but explicit reconnect is immediate',async()=>{
 const h=harness({boot:true});await h.advance(1000);assert.equal(h.requests.length,1);
 await h.advance(8000);assert.equal(h.requests.length,1);
 await h.advance(1000);assert.equal(h.requests.length,2);
 h.emit('window','online');await h.advance(150);assert.equal(h.requests.length,3);
});
test('local saves bypass idle polling delay and retain original scheduling',async()=>{
 const h=harness({boot:true});await h.advance(1000);assert.equal(h.requests.length,1);
 h.api.saved();await h.advance(250);assert.equal(h.requests.length,2);
});
test('closed status overlay does not serialize large diagnostic records',()=>{
 const h=harness();let visits=0;const detail={title:'QA642',message:'QA642',records:{toJSON(){visits++;return [];}}};
 h.db.v12.tenant.lastDiagnostic=detail;h.emit('document','school-sync-progress','QA642 progress');
 assert.equal(visits,0);
});
