'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture,request,C,D,copy}=require('./fixtures.cjs'),UI=require('./ui-fixture.cjs');
const json=value=>JSON.parse(JSON.stringify(value));
const financialRoots=new Set(['invoices','financialVouchers','payments','expenses','salaryTransactions','financialYears','financialAccounts','openingBalances','bookPurchases','purchaseInvoices','stockTransfers','stockAdjustments']);
function financialChanges(before,after){return D.diff(before,after).filter(c=>financialRoots.has(c.path[0])||c.path[0]==='v12'&&['accounts','journalEntries','journalLines','schoolLicenseUsage','operationCount'].includes(c.path[1]));}
function success(f){assert(f.messages.some(m=>m.success&&m.title==='حُفظت النتائج التاريخية'),JSON.stringify(f.messages));assert.equal(f.context.SchoolHistoricalImport452Core.consistencyScope452(f.database()),null);}
function fixtureWithFamily(){const d=fixture();d.guardians=[{id:'GF452',name:'تاريخي تجريبي فقط',fullName:'تاريخي تجريبي فقط',studentIds:['S2'],childrenIds:['S2'],childNames:['Synthetic pupil2'],active:true}];d.students[1].guardianId='GF452';d.users.push({id:'P452',username:'synthetic-parent',role:'parent',guardianId:'GF452',studentIds:['S2'],passwordHash:'synthetic-secret-unchanged',permissions:{invoices:{view:true}},active:true});return d;}
test('real historical UI and complete save chain preserve a blank invoice guardian mirror and current year',async()=>{
 const d=fixture();d.invoices[0].guardianName='';d.invoices[0].guardianId='';const f=UI.create(d),before=copy(f.database()),owner=f.database();f.preview();await f.commit();success(f);
 assert.equal(f.disk.length,1);assert.equal(f.database(),owner);assert.deepEqual(financialChanges(before,f.database()),[]);assert.equal(f.database().invoices[0].guardianName,'');assert.deepEqual(f.database().years[0],before.years[0]);assert.deepEqual(f.database().grades.filter(g=>g.yearId===1),before.grades);
 const receipt=f.database().v12.operationLedger.find(r=>r.kind==='historicalResults452'),replay=C.prepare(before,before.users[0],copy(receipt.request));for(const table of C.roots)assert(D.equal(f.database()[table],replay.after[table]),table+' exact deterministic persisted effects');assert.deepEqual(copy(f.database().settings),before.settings);assert.equal(f.API.historicalState,null);assert.equal(f.nodes.v1393tHistoricalCommit.disabled,true);
});
test('real save with an existing parent preserves password, permissions, current sibling and finances',async()=>{
 const f=UI.create(fixtureWithFamily()),before=copy(f.database()),parent=copy(f.database().users.find(u=>u.id==='P452'));f.preview();await f.commit();success(f);
 assert.deepEqual(f.database().students.find(s=>s.id==='S2'),before.students.find(s=>s.id==='S2'));assert.deepEqual(financialChanges(before,f.database()),[]);
 const next=f.database().users.find(u=>u.id==='P452');assert.deepEqual({...copy(next),studentIds:parent.studentIds},parent);assert.equal(next.studentIds.length,2);
});
for(const native of [false,true])test((native?'native':'browser')+' complete save failure restores exact roots and identity, then retry saves once',async()=>{
 const f=UI.create(undefined,{native}),before=copy(f.database()),owner=f.database(),audit=copy(f.context.v11LastDbSnapshot);f.preview();const preview=f.API.historicalState;f.control.failDisk=true;await f.commit();
 assert.equal(f.database(),owner);assert.deepEqual(json(f.database()),json(before));assert.deepEqual(f.context.v11LastDbSnapshot,audit);assert.equal(f.disk.length,0);assert.equal(f.API.historicalState,preview);assert.equal(f.nodes.v1393tHistoricalCommit.disabled,false);assert.equal(f.API.historicalBusy452,false);assert.equal(f.context.SchoolHistoricalImport452Core.consistencyScope452(owner),null);assert(!f.messages.some(m=>m.success));
 f.control.failDisk=false;await f.commit();success(f);assert.equal(f.disk.length,1);assert.equal(f.database().v12.operationLedger.filter(r=>r.kind==='historicalResults452').length,1);assert.deepEqual(financialChanges(before,f.database()),[]);
});
test('unsaved selected student or guardian identity changes fail without losing the prior edit',async()=>{
 for(const kind of ['student','guardian']){
  const d=fixture();if(kind==='guardian'){d.guardians=[{id:'G452',name:'ولي تجريبي',fullName:'ولي تجريبي',phone:'000',active:true}];d.students[0].guardianId='G452';}
  const f=UI.create(d);if(kind==='student')f.database().students[0].phone='001';else f.database().guardians[0].phone='002';const dirty=copy(f.database());f.preview();await f.commit();
  assert.equal(f.disk.length,0);assert.deepEqual(json(f.database()),json(dirty));assert(f.messages.some(m=>m.message.includes('تعديل غير محفوظ')),JSON.stringify(f.messages));assert(!f.messages.some(m=>m.success));assert.equal(f.context.SchoolHistoricalImport452Core.consistencyScope452(f.database()),null);
 }
});
test('unrelated dirty pupil keeps live reconciliation while historical and ordinary saves preserve issued invoice snapshots',async()=>{
 const d=fixture();d.invoices[0].guardianName='';d.invoices.push({id:'S2-MIRROR452',studentId:'S2',studentName:'Synthetic pupil2',total:0});const f=UI.create(d),firstInvoice=copy(f.database().invoices[0]);f.database().students[1].name='Synthetic pupil2 corrected';f.preview();await f.commit();success(f);
 assert.equal(f.database().students[1].fullName,'Synthetic pupil2 corrected');assert.equal(f.database().invoices.find(i=>i.id==='S2-MIRROR452').studentName,'Synthetic pupil2');assert.deepEqual(f.database().invoices[0],firstInvoice);
 f.database().students[0].name='Synthetic pupil1 ordinary correction';assert.equal(f.normalSave(),true);assert.equal(f.database().students[0].fullName,'Synthetic pupil1 ordinary correction');assert.deepEqual(f.database().invoices[0],firstInvoice);assert.equal(f.context.SchoolHistoricalImport452Core.consistencyScope452(f.database()),null);
});
test('reimport omits only its exact duplicate sensitive audit and retains unrelated dirty grade audit',async()=>{
 const f=UI.create();f.preview();await f.commit();success(f);const first=f.database().v12.operationLedger.find(r=>r.kind==='historicalResults452'),r=request({yearId:first.yearId}),originalCount=f.database().grades.length,priorAudit=(f.database().auditLog||[]).length;
 r.sheets[0].students[0].grades[0].final=24;r.sheets[0].students[0].grades[0].total=44;f.preview(r);await f.commit();assert.equal(f.disk.length,2);assert.equal(f.database().grades.length,originalCount);assert.equal((f.database().auditLog||[]).length,priorAudit);assert.equal(f.notifications.length,0);
 const current=f.database().grades.find(g=>g.yearId===1);current.total=Number(current.total||0)-1;r.sheets[0].students[0].grades[0].final=23;r.sheets[0].students[0].grades[0].total=43;f.preview(r);await f.commit();
 assert.equal(f.disk.length,3);const audits=(f.database().auditLog||[]).slice(0,(f.database().auditLog||[]).length-priorAudit);assert(audits.length>0);assert(audits.every(a=>a.data.recordKey==='id:'+current.id));assert(f.notifications.every(n=>n.row.id===current.id));assert.equal(f.database().v12.operationLedger.filter(x=>x.kind==='historicalResults452').length,3);
});
test('unconfirmed native disk completion retains queued records and prevents stale-preview double import',async()=>{
 let reject;const f=UI.create(undefined,{native:true});f.control.confirmation=new Promise((_,no)=>reject=no);f.preview();const saving=f.commit();assert.equal(f.disk.length,1);assert.equal(f.API.historicalState,null);assert.equal(f.API.historicalBusy452,true);await f.commit();assert.equal(f.disk.length,1);assert(!f.messages.some(m=>m.success));reject(Error('SYNTHETIC_NATIVE_ACK_FAILURE'));await saving;
 assert.equal(f.API.historicalBusy452,false);assert.equal(f.API.historicalState,null);assert.equal(f.disk.length,1);assert.equal(f.database().v12.operationLedger.filter(r=>r.kind==='historicalResults452').length,1);assert(f.messages.some(m=>m.message.includes('لم يتأكد اكتماله')));assert(!f.messages.some(m=>m.success));await f.commit();assert.equal(f.disk.length,1);
});
test('save proof rejects altered historical rows and leaves no consistency exclusion after throw',()=>{
 const f=UI.create(),d=f.database(),core=f.context.SchoolHistoricalImport452Core,plan=core.prepare(d,f.context.currentUser,request());for(const table of core.roots)d[table]=plan.after[table];d.v12=plan.after.v12;
 const imported=d.grades.find(g=>g.imported);imported.total=1;assert.throws(()=>core.withSave452(d,plan,()=>true),/تغير سجل تاريخي/);assert.equal(core.consistencyScope452(d),null);imported.total=45;assert.throws(()=>core.withSave452(d,plan,()=>{throw Error('SYNTHETIC_CALLBACK_FAILURE');}),/SYNTHETIC_CALLBACK_FAILURE/);assert.equal(core.consistencyScope452(d),null);
});
test('current/future years and changed preview term never reach local persistence',async()=>{
 for(const options of [{start:2026},{start:2027},{yearId:1}]){const f=UI.create(),before=copy(f.database());f.preview(request(options));await f.commit();assert.equal(f.disk.length,0);assert.deepEqual(json(f.database()),json(before));assert(!f.messages.some(m=>m.success));}
 const f=UI.create(),before=copy(f.database());f.preview();f.nodes.v1393tHistoricalTerm.value='الفصل الثاني';await f.commit();assert.equal(f.disk.length,0);assert.deepEqual(json(f.database()),json(before));assert(f.messages.some(m=>m.message.includes('تغير الفصل')));
});

test('an unsaved current sibling edit cannot be absorbed into its parent mirror by historical import',async()=>{const f=UI.create(fixtureWithFamily());f.database().students[1].name='Synthetic sibling still editing';const dirty=json(f.database());f.preview();await f.commit();assert.equal(f.disk.length,0);assert.deepEqual(json(f.database()),dirty);assert(f.messages.some(m=>m.message.includes('تعديل غير محفوظ')));assert.equal(f.context.SchoolHistoricalImport452Core.consistencyScope452(f.database()),null);});
for(const native of [false,true])test((native?'native':'browser')+' failed import preserves issued invoice snapshots and prior unsaved name, then retries once',async()=>{
 const d=fixture();d.invoices.push({id:'UNRELATED-ROLLBACK452',studentId:'S2',studentName:'Synthetic pupil2',total:0});const f=UI.create(d,{native}),owner=f.database();f.database().students[1].name='Synthetic pupil2 unsaved edit';const dirty=json(f.database());f.preview();f.control.failDisk=true;await f.commit();
 assert.equal(f.disk.length,0);assert.equal(f.database(),owner);assert.deepEqual(json(f.database()),dirty);assert.equal(f.database().students[1].name,'Synthetic pupil2 unsaved edit');assert.equal(f.database().students[1].fullName,'Synthetic pupil2');assert.equal(f.database().invoices.find(i=>i.id==='UNRELATED-ROLLBACK452').studentName,'Synthetic pupil2');assert.equal(f.context.SchoolHistoricalImport452Core.consistencyScope452(f.database()),null);
 f.control.failDisk=false;await f.commit();success(f);assert.equal(f.disk.length,1);assert.equal(f.database(),owner);assert.equal(f.database().v12.operationLedger.filter(r=>r.kind==='historicalResults452').length,1);assert.equal(f.database().students[1].name,'Synthetic pupil2 unsaved edit');assert.equal(f.database().students[1].fullName,'Synthetic pupil2 unsaved edit');assert.equal(f.database().invoices.find(i=>i.id==='UNRELATED-ROLLBACK452').studentName,'Synthetic pupil2');
});
