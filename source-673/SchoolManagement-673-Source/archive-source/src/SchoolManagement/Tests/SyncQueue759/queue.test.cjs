'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const raw=name=>fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw',name+'.js'),'utf8');
const D=global.SchoolDelta250=require('../../Resources/Raw/operation-delta250.js');
const A=require('../../Resources/Raw/sync-ack317.js');
test('ordered acknowledgement prediction matches individual applications and retains independent values',()=>{
 const base={students:[{id:1,name:'A'}],financialAccounts:[{id:9,openingBalance:0}]};
 const states=[base,{...base,students:[...base.students,{id:2,name:'B'}]},{...base,students:[{id:2,name:'C'}]},{students:[{id:2,name:'D'}],financialAccounts:[{id:9,openingBalance:25}]}];
 const groups=states.slice(1).map((row,i)=>({changes:D.diff(states[i],row)}));
 const ref=groups.reduce((db,g)=>D.apply(db,g.changes),base),before=JSON.stringify([base,groups]);
 const got=A.predictAccepted327(base,groups,1,null);
 assert.deepEqual(got,ref);assert.deepEqual(got,states.at(-1));
 got.students[0].name='X';got.financialAccounts[0].openingBalance=-1;
 assert.equal(JSON.stringify([base,groups]),before);
});
test('a later conflict cannot reach the original school, a subsequent retry or another student',()=>{
 const base={students:[{id:'A',name:'first'},{id:'B',name:'second'}]};
 const edit=(id,before,after)=>({path:['students',{id},'name'],beforeExists:true,afterExists:true,before,after});
 const good=edit('A','first','approved'),bad=edit('B','stale','erase');
 const draft=D.beginPrediction759(base);
 assert.throws(()=>draft.apply([good,bad]));
 assert.throws(()=>draft.apply([]));
 assert.throws(()=>A.predictAccepted327(base,[[good],[bad]],1,null));
 assert.equal(base.students[0].name,'first');
 const retried=A.predictAccepted327(base,[[good]],1,null);
 assert.deepEqual(retried.students.map(s=>s.name),['approved','second']);
});
test('only verified historical enrollments qualify, matching first active class, student and previous year',()=>{
 const c={document:{readyState:'loading',addEventListener(){}},currentUser:{id:'A',role:'admin'}};c.window=c;
 vm.runInNewContext(raw('year-registration292'),c);
 const prior={yearId:1,studentId:8,historical:true};
 const h={...prior,classId:'C',imported:true,historicalImport452:1};
 const db={years:[{id:1,historical:true,archived:true},{id:2}],settings:{academicYearId:2},classes:[{id:'C',gradeOrder:1}],
 students:[{id:'8',status:'historical',historicalOnly:true}],
 enrollments:[{...prior,id:'a',classId:'D',active:false},{...prior,id:'b',classId:'C'}],academicHistory:[h]};
 const count=()=>c.SchoolYearRegistration292.studentScope(db).unregistered.length;
 assert.equal(count(),1);
 db.enrollments[0].active=true;assert.equal(count(),0);
 db.enrollments[0].cancelledAt='y';assert.equal(count(),1);
 h.imported=false;assert.equal(count(),0);h.imported=true;
 h.yearId=2;assert.equal(count(),0);h.yearId=1;
 db.years[0].archived=false;assert.equal(count(),0);db.years[0].archived=true;
 db.students[0].active=false;assert.equal(count(),0);
});
function harness(handle,scheduler,staged=false){
 const created=[];
 class Worker{constructor(){created.push(this);}terminate(){this.dead=true;}postMessage(req){handle(this,req);}}
 const ctx={Worker,setTimeout,clearTimeout,Blob,URL,scheduler,__schoolBackgroundWorkerSource349:'',__schoolBackgroundProtocol368:staged?1:0,console:{warn(){}}};
 ctx.window=ctx;
 vm.runInNewContext(raw('background-sync349'),ctx);
 return {created,api:ctx.SchoolBackgroundSync349};
}
test('unreadable worker output aborts immediately and a stale error cannot stop a subsequent operation',{timeout:2000},async()=>{
 const {created,api}=harness((worker,{id})=>queueMicrotask(()=>{
  created[0].onmessageerror({});
  if(created.length>1)worker.onmessage({data:{id,ok:true,result:'ready'}});
 }));
 try{
  await assert.rejects(api.signature367({}),{code:'BACKGROUND_RESULT_INVALID'});
  assert.equal(created[0].dead,true);assert.equal(await api.signature367({}),'ready');
 }finally{api.stop();}
});
test('failed staged dispatch and cancellation settle the caller and allow another worker',{timeout:2000},async()=>{
 const {created,api}=harness((worker,{task,id})=>{
  if(created.length===1)throw Error(task);
  if(task==='stage-compute368')queueMicrotask(()=>worker.onmessage({data:{id,ok:true,result:'next'}}));
 },undefined,true);
 try{await assert.rejects(api.signature367({}),/stage-/);assert.equal(created[0].dead,true);assert.equal(await api.signature367({}),'next');}
 finally{api.stop();}
});
test('credit handoff survives scheduler failure and fails closed if the channel breaks',{timeout:2000},async()=>{
 let credits=0;
 const {api}=harness((worker,{id,task})=>{
  if(task==='return-credit400'){credits++;throw Error('closed');}
  queueMicrotask(()=>worker.onmessage({data:{id,parts400:[],credit400:true}}));
 },{postTask:()=>Promise.reject(Error('aborted'))});
 try{await assert.rejects(api.signature367({}),{code:'BACKGROUND_SAVE_FAILED'});assert.equal(credits,1);}
 finally{api.stop();}
});
