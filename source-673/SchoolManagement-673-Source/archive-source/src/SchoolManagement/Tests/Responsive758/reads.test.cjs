'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const I=require('../../Resources/Raw/inventory-management292-core.js'),T=require('../../Resources/Raw/transport-management292-core.js');
const H=require('../AcademicSync510/harness510.cjs');
test('stock read matches individual balances, reservations, rounding, transfers and same-tick edits',()=>{
 const d={schoolWarehouses:[{id:'A'},{id:'W|A'}],schoolBooks:[{id:'B'}],schoolSupplies:[{id:'X|W',warehouseId:'A'},{id:'X'}],
 supplyMovements:[{supplyId:'X|W',quantity:10.004},{itemId:'X',storeId:'W|A',signedQuantity:3}],
 stockTransfers:[{itemId:'X',itemType:'supply',fromId:'W|A',toId:'A',quantity:1,status:'received'},{itemId:'X',itemType:'supply',fromId:'A',toId:'W|A',quantity:2,status:'sent'}],
 bookPurchases:[{warehouseId:'A',lines:[{bookId:'B',quantity:30}]}],
 inventoryMovements292:[{itemType:'book',itemId:'B',warehouseId:'A',status:'posted',signedQuantity:2},{itemType:'supply',itemId:'X|W',warehouseId:'A',status:'posted',signedQuantity:2.004},{itemType:'supply',itemId:'X',warehouseId:'A',status:'posted',active:false,signedQuantity:25}],
 inventoryReservations292:['active','approved','released'].map(status=>({itemType:'supply',itemId:'X',warehouseId:'A',quantity:3,consumedQuantity:1,status}))};
 I.init(d);
 for(let i=0;i<2;i++){
  const read=I.stockReader758(d);
  for(const e of I.catalog(d))for(const w of d.schoolWarehouses)for(const f of ['balance','reserved','available']){
   const args=[e.itemType,e.itemId,w.id];
   assert.equal(read[f](...args),I[f](d,...args));
  }
  assert.equal(read.balance('book','B','A'),32+i);
  assert.equal(read.balance('supply','X|W','A'),12+i);
  d.inventoryMovements292[0].signedQuantity++;d.inventoryMovements292[1].signedQuantity++;
 }
});
test('capacity matches scalar path for shared buses, monthly staff, duplicate passengers, years and exclusions',()=>{
 const d={routes:[{id:'r',busId:'b',capacity:3},{id:'x',busId:'b'}],buses:[{id:'b',capacity:4}],
 transportAssignments:['a','b','a','c','d'].map((studentId,i)=>({studentId,yearId:i===4?'Y2':'',routeId:i===3?'x':'r',busId:'b'}))};
 for(const salaryMonth of ['2099-01','2099-02','2099-02'])d.transportAssignments.push({passengerKind:'staff',salaryMonth,staffId:'f',routeId:'r',busId:'b'});
 d.transportAssignments.push({studentId:'k',busId:'b',status:'cancelled'});
 const read=T.capacityReader758(d);
 for(const routeId of ['r','x','','invalid'])for(const busId of ['b',''])for(const yearId of ['Y','Y2',''])for(const month of ['','2099-01','2099-03'])for(const excludeStudentId of ['a','']){
  const q={routeId,busId,yearId,month,excludeStudentId};
  assert.deepEqual(read(q),T.capacity(d,q));
 }
 d.transportAssignments[0].studentId='new';
 assert.equal(T.capacityReader758(d)({routeId:'r'}).busUsed,read({routeId:'r'}).busUsed+1);
});
test('finance owner switch clears filters even on storage denial and rechecks cashier assignments',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/finance-center-v54.js'),'utf8');
 const window={db:{settings:{schoolId:'A',academicYearId:'Y1'},financialVouchers:[{id:'a',accountId:'a',createdBy:2},{id:'b',accountId:'b',createdBy:2},{id:'c',accountId:'b',createdBy:3}]},
 currentUser:{id:1,role:'accountant'},localStorage:{getItem:()=>JSON.stringify({dateFrom:'2026-01-01',yearId:'Y0',branchId:'old',tab:'accounting'})}};
 vm.runInNewContext(source.replace('const api={show:render','w.read758={restoreState,state,vouchers};const api={show:render'),{window,document:{addEventListener(){}},setTimeout(){}});
 const f=window.read758;f.restoreState();assert.equal(f.state.yearId,'Y0');
 window.currentUser={id:2,role:'cashier',cashboxId:'a'};window.localStorage.getItem=()=>{throw Error('blocked');};f.restoreState();
 assert.deepEqual([f.state.tab,f.state.yearId,f.state.dateFrom,f.state.branchId],['overview','','','']);
 assert.deepEqual(f.vouchers().map(r=>r.id),['a']);
 window.currentUser.cashboxId='b';assert.deepEqual(f.vouchers().map(r=>r.id),['b']);
});
test('pending proof rechecks changed bytes, duplicate IDs and replaced operations',async()=>{
 const h=H.harness();await h.create();const j=h.database._localSyncAck317;
 assert.ok(h.A.validationBoundaries528(h.database).length);
 const op=j.operations[0],token=h.A.captureLocalBoundary510(h.database);
 j.operations.push({...op});assert.throws(()=>h.A.validationBoundaries528(h.database));j.operations.pop();
 const hash=op.payloadHash;op.payloadHash='0'.repeat(64);assert.throws(()=>h.A.guardLocalBoundary510(token,h.database),e=>e.code==='LOCAL_BOUNDARY_CHANGED');op.payloadHash=hash;
 j.operations[0]={...op};assert.throws(()=>h.A.guardLocalBoundary510(token,h.database),e=>e.code==='LOCAL_BOUNDARY_CHANGED');
});
test('worker input yields to a task without scheduling support and preserves queue order',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/background-sync349.js'),'utf8');
 const start=source.indexOf('let yieldChannel758='),end=source.indexOf('function smallInput368',start);
 assert.ok(start>0&&end>start);
 const pending=[],root={MessageChannel:class{
  port1={};
  port2={postMessage:()=>pending.push(()=>this.port1.onmessage())};
 }};
 const yieldSlice=vm.runInNewContext(source.slice(start,end)+'\nyieldSlice758;', {root,setTimeout});
 const received=[],tasks=[1,2,3].map(n=>yieldSlice(true).then(()=>received.push(n)));
 await Promise.resolve();assert.deepEqual(received,[]);assert.equal(pending.length,3);
 for(const next of pending)next();
 await Promise.all(tasks);assert.deepEqual(received,[1,2,3]);
 root.scheduler={postTask:(fn,opts)=>Promise.resolve(opts.priority)};
 assert.equal(await yieldSlice(false),'background');assert.equal(await yieldSlice(true),'user-visible');
 const fallback=vm.runInNewContext(source.slice(start,end)+'\nyieldSlice758;', {root:{},setTimeout});
 await fallback(false);
});
