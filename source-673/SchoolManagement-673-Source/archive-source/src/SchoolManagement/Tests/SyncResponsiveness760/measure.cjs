'use strict';
// Invoke with an absolute path to an unmodified Resources/Raw directory for comparison.
const path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const raw=process.argv[2]||path.resolve(__dirname,'../../Resources/Raw');
const A=require(path.join(raw,'sync-ack317.js'));
const {harness}=require('../AutoSync493/harness.cjs');
process.env.AUTO_SYNC493_SOURCE=path.join(raw,'admin-auto-sync.js');
const h=harness();h.w.SchoolSyncAck317=A;
const operations=Array.from({length:12000},(_,i)=>({operationId:'X'+i,status:'Pending'}));
const groups=operations.map(({operationId:id})=>({operationIds:[id],changes:[{path:['students',{id}],after:{name:id}}]}));
const j=h.db._localSyncAck317={operations,groups};
function time(fn){fn();const a=performance.now();for(let i=0;i<25;i++)fn();return Math.round((performance.now()-a)*10)/10;}
const status=time(()=>{h.api.refreshIndicator328();assert.equal(h.badge.dataset.syncState,'pending');});
const graph=time(()=>assert.equal(A.heldGroups326(j).size,0));
const src=fs.readFileSync(path.join(raw,'background-sync349.js'),'utf8');
const small=vm.runInNewContext(src.slice(src.indexOf('function smallInput368'),src.indexOf('// Drop superseded inputs'))+'\nsmallInput368',{root:{}});
const rows=Array.from({length:54000},(_,i)=>({id:i,studentId:'S'+i%1200,mark:i%101,yearId:4,note:'x'.repeat(1990)}));
const parents=new WeakSet();
let bytes=0;const a=performance.now();for(const row of rows)bytes+=small(row,parents).bytes;
const rowsMs=Math.round((performance.now()-a)*10)/10;
operations[0].status='Rejected';h.api.refreshIndicator328();assert.equal(h.badge.dataset.syncState,'problem');
console.log(JSON.stringify({status,graph,rowsMs,bytes}));
