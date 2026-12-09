'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const Batch=require('../../Resources/Raw/operation-batch305.js');
const Delta=require('../../Resources/Raw/operation-delta250.js');

const copy=structuredClone;
const add=(table,id,extra={})=>({path:[table,{id}],beforeExists:false,before:null,afterExists:true,after:{id,...extra}});
const v12add=(table,id,extra={})=>({path:['v12',table,{id}],beforeExists:false,before:null,afterExists:true,after:{id,...extra}});
const close=()=>v12add('yearClosings','CLOSE-546',{fromYearId:'2026',toYearId:'2027',status:'posted'});
const policy=()=>add('inventoryPolicies292','INV-POLICY-292',{active:true,yearId:'2026'});
const witness=()=>v12add('operationLedger','POLICY-AUDIT-546',{kind:'inventoryManagement292',table:'inventoryPolicies292',recordId:'INV-POLICY-292'});

test('546: a pre-existing inventory policy and its own ledger audit must NOT be folded into a year-close transaction',()=>{
 const input=[policy(),witness(),close()],original=copy(input);
 const groups=Batch.batches(input,{v12:{operationLedger:[input[1].after]}},200);
 assert.deepEqual(input,original,'no original delta can be rewritten');
 assert.equal(groups.flat().length,input.length,'no delta can disappear or duplicate');
 assert.equal(new Set(groups.flat()).size,input.length);
 const p=groups.findIndex(g=>g.includes(input[0])),a=groups.findIndex(g=>g.includes(input[1])),y=groups.findIndex(g=>g.includes(input[2]));
 assert.equal(p,a,'policy and its original witness remain atomic');
 assert.notEqual(p,y,'the year-close guard must not own inventory-policy create');
 assert.ok(p<y,'unrelated policy is committed before the close');
});

test('546: a true year close still retains all of its existing atomic changes',()=>{
 const c=close(),activation={path:['settings','academicYearId'],beforeExists:true,before:'2026',afterExists:true,after:'2027'};
 const input=[c,activation],groups=Batch.batches(input,{settings:{academicYearId:'2027'}},1);
 assert.equal(groups.length,1);
 assert.deepEqual(groups[0],input);
});

for(const [label,unrelated] of [
 ['historical audit row update',{path:['v6AuditLog',{id:'2879029729353579'},'record'],beforeExists:true,before:{name:'old'},afterExists:true,after:{name:'changed'}}],
 ['historical academic grade',add('grades','GRADE-PREVIOUS',{yearId:'2026',value:20})],
 ['historical grade approval',v12add('gradeSubmissions','SUB-546',{status:'approved'})],
]){
 test('546: reject mixed '+label+' before a new close ID is issued',()=>{
  const changes=[close(),unrelated],before=copy(changes);
  assert.throws(()=>Batch.batches(changes,{v12:{yearClosings:[changes[0].after]}},200),e=>{
   assert.equal(e.code,'YEAR_CLOSE_UNRELATED_HISTORY546');
   assert.deepEqual(e.path,unrelated.path);
   assert.match(e.message,/مركز المزامنة/);
   return true;
  });
  assert.deepEqual(changes,before,'preserve all rejected original edits without erasure');
 });
}

test('546: a newly appended year-close audit may accompany the close without rewriting old history',()=>{
 const closing=close(),freshAudit=add('v6AuditLog','NEW-YEAR-546',{action:'year-close',record:'CLOSE-546'}),changes=[closing,freshAudit],original=copy(changes);
 const groups=Batch.batches(changes,{v12:{yearClosings:[closing.after]},v6AuditLog:[freshAudit.after]},200);
 assert.equal(groups.length,1,'append-only year close audit remains in original atomic transaction');
 assert.deepEqual(groups[0],changes);
 assert.deepEqual(changes,original);
});

test('546: a missing row ancestor gives the exact conflict path; leaves old server snapshot untouched',()=>{
 const remote={v12:{auditLog:[{id:'KNOWN',record:{value:1}}]}};
 const before=copy(remote),path=['v12','auditLog',{id:'2879029729353579'},'record'];
 assert.throws(()=>Delta.apply(remote,[{path,beforeExists:true,before:{value:2},afterExists:true,after:{value:3}}]),e=>{
  assert.equal(e.code,'OPERATION_CONFLICT');
  assert.deepEqual(e.path,path);
  assert.equal(e.missingAt,2);
  assert.match(e.message,/v12.auditLog.\[id\]/);
  assert.ok(!e.message.includes('2879029729353579'),'diagnostics do not disclose ID in plain error');
  return true;
 });
 assert.deepEqual(remote,before);
});

test('546: missing collection ancestor never creates a synthetic document',()=>{
 const remote={v12:{}},original=copy(remote),path=['v12','auditLog',{id:'NO-ROOT'},'record'];
 assert.throws(()=>Delta.apply(remote,[{path,beforeExists:false,afterExists:true,after:'bad'}]),e=>{
  assert.equal(e.code,'OPERATION_CONFLICT');
  assert.deepEqual(e.path,path);
  return true;
 });
 assert.deepEqual(remote,original);
});

test('546: accepted old delta still applies exactly once and repeat is idempotent',()=>{
 const original={v12:{auditLog:[{id:'AUD1',record:{count:1}}]}};
 const path=['v12','auditLog',{id:'AUD1'},'record'],change={path,beforeExists:true,before:{count:1},afterExists:true,after:{count:2}};
 const after=Delta.apply(original,[change]);
 assert.equal(after.v12.auditLog[0].record.count,2);
 assert.deepEqual(Delta.apply(after,[change]),after);
 assert.equal(original.v12.auditLog[0].record.count,1);
});

test('546: a genuinely diverged historical record still produces a conflict and never silently overwrites it',()=>{
 const before={v12:{auditLog:[{id:'AUD1',record:{count:5}}]}},copyBefore=copy(before);
 const change={path:['v12','auditLog',{id:'AUD1'},'record'],beforeExists:true,before:{count:1},afterExists:true,after:{count:2}};
 assert.throws(()=>Delta.apply(before,[change]),e=>e.code==='OPERATION_CONFLICT');
 assert.deepEqual(before,copyBefore);
});
