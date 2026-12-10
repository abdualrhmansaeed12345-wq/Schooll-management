'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {ui,fixture,validate,clone,D}=require('./ui-fixture.cjs'),{trip,fleet,expense}=require('./actions.cjs');
const B=require('../../Resources/Raw/operation-batch305.js');
const snapshot=h=>JSON.stringify(h.database);
const guarded=(before,after)=>assert.doesNotThrow(()=>validate(before,after));
async function waitsFor(check){for(let i=0;i<30&&!check();i++)await new Promise(resolve=>setImmediate(resolve));assert.ok(check(),'The real durable-commit promise must be reached');}

test('actual trip form refuses a missing driver before disk write and keeps its data',async()=>{
 const d=fixture();d.routes[0].driverId='';d.buses[0].driverId='';const h=ui(d),before=snapshot(h);await trip(h);
 assert.equal(h.saved.length,0);assert.equal(snapshot(h),before);assert.equal(h.modalOpen,true);assert.match(h.error,/حدد سائق/);assert.equal(h.nodes.get('tm292TripRoute').value,'R1');
});
test('actual trip driver selection fixes an unassigned route and respects driver roster scope',async()=>{
 const d=fixture();d.routes[0].driverId='';d.buses[0].driverId='';d.transportAssignments[0].subscriptionType='morning';const h=ui(d);const row=await trip(h,{tm292TripDriver:'D2'});
 assert.equal(h.error,'');assert.equal(h.saved.length,1);assert.equal(row.driverId,'D2');assert.equal(row.busId,'B1');guarded(d,h.saved[0].data);
 assert.ok(h.ctx.SchoolTransportManagement292Core.driverView509(h.database,h.database.users.find(u=>u.id==='DRIVER2'),'2026-10-29').students.some(s=>s.id==='S1'));
 assert.ok(!h.ctx.SchoolTransportManagement292Core.driverView509(h.database,h.database.users.find(u=>u.id==='DRIVER1'),'2026-10-29').students.some(s=>s.id==='S1'));
});
test('trip pre-save validation rejects inactive drivers, expired licenses and a mismatched academic date',async()=>{
 for(const mode of ['inactive','expired','outside-year']){const d=fixture();if(mode==='inactive')d.staff.find(s=>s.id==='D1').active=false;if(mode==='expired')d.staff.find(s=>s.id==='D1').licenseExpiry='2026-10-01';const h=ui(d),before=snapshot(h);await trip(h,mode==='outside-year'?{tm292TripDate:'2028-01-01'}:{});assert.equal(h.saved.length,0,mode);assert.equal(snapshot(h),before,mode);assert.equal(h.modalOpen,true,mode);assert.ok(h.error,mode);}
});
test('actual trip, maintenance and fuel saves form a valid original mixed synchronization group',async()=>{
 const d=fixture(),h=ui(d);await trip(h);await fleet(h,'maintenance');await fleet(h,'fuel');assert.equal(h.saved.length,3);guarded(d,h.saved.at(-1).data);
 const changes=D.diff(d,h.saved.at(-1).data),groups=B.batches(changes,h.saved.at(-1).data,1);assert.equal(groups.length,1);for(const table of ['transportTrips292','vehicleMaintenance292','fuelTransactions292'])assert.ok(groups[0].some(c=>c.path[0]===table));
 const applied=D.apply(d,groups[0]);assert.deepEqual(D.apply(applied,groups[0]),applied,'Retry preserves the original record and audit identities');
});
test('maintenance start and completion retain their ID and include the coupled vehicle audit',async()=>{
 const d=fixture(),h=ui(d),row=await fleet(h,'maintenance',{tm292MaintenanceStatus:'in_progress'});assert.equal(h.error,'');assert.equal(h.database.buses[0].status,'maintenance');guarded(d,h.saved.at(-1).data);
 const before=clone(h.database),id=row.id;await fleet(h,'maintenance',{tm292MaintenanceStatus:'completed',tm292MaintenanceCompleted:'2026-10-29'},id);
 assert.equal(h.error,'');assert.equal(h.database.vehicleMaintenance292.length,1);assert.equal(h.database.vehicleMaintenance292[0].id,id);assert.equal(h.database.buses[0].status,'active');guarded(before,h.saved.at(-1).data);
 const audit=h.database.v12.operationLedger.find(a=>a.action==='updateMaintenance');assert.equal(audit.before.status,'in_progress');assert.equal(audit.after.status,'completed');assert.equal(h.database.v12.operationLedger.filter(a=>a.action==='maintenanceVehicleStatus512').length,2);
});
test('starting maintenance during an active trip refuses the mutation before enqueue',async()=>{
 const h=ui(fixture()),row=await trip(h);await h.click('trip-start',row.id);const before=snapshot(h),count=h.saved.length;await fleet(h,'maintenance',{tm292MaintenanceStatus:'in_progress'});assert.equal(h.saved.length,count);assert.equal(snapshot(h),before);assert.match(h.error,/الرحلة النشطة/);assert.equal(h.modalOpen,true);
});
test('actual fuel expense uses the financial cost-center core and balanced existing cash journal',async()=>{
 const d=fixture(),h=ui(d),fuel=await fleet(h,'fuel');const before=clone(h.database),voucher=await expense(h,'fuel',fuel.id);
 assert.equal(h.error,'');assert.equal(voucher.amount,2000);assert.equal(voucher.yearId,'Y1');assert.equal(voucher.expenseKind,'transportfuel');assert.equal(h.database.financialCostCenters292.length,1);assert.equal(h.database.expenses.length,1);
 const center=h.database.financialCostCenters292[0];assert.equal(voucher.costCenterId,center.id);assert.equal(h.database.fuelTransactions292[0].expenseVoucherId,voucher.id);assert.ok(h.database.v12.operationLedger.some(a=>a.kind==='financialManagement292'&&a.table==='financialCostCenters292'&&a.action==='create'));
 const lines=h.database.v12.journalLines;assert.ok(lines.length>=2);assert.equal(lines.reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0),0);guarded(before,h.saved.at(-1).data);
});
test('maintenance and fuel reuse one cost center while each source keeps its own single voucher',async()=>{
 const d=fixture(),h=ui(d),m=await fleet(h,'maintenance');await expense(h,'maintenance',m.id);const f=await fleet(h,'fuel');await expense(h,'fuel',f.id);
 assert.equal(h.error,'');assert.equal(h.database.financialCostCenters292.length,1);assert.equal(h.database.financialVouchers.length,2);assert.equal(new Set(h.database.financialVouchers.map(v=>v.id)).size,2);assert.equal(h.database.expenses.length,2);guarded(d,h.saved.at(-1).data);
 const before=snapshot(h);await expense(h,'fuel',f.id);assert.equal(snapshot(h),before);assert.equal(h.database.financialVouchers.length,2);
});
test('invalid monetary values and an inconsistent fuel date/odometer never reach disk',async()=>{
 for(const values of [{tm292FleetAmount:'-1'},{tm292FuelQty:'0'},{tm292Odometer:'NaN'},{tm292FleetDate:'2026-02-30'},{tm292FleetDate:'2028-01-01'}]){const h=ui(fixture()),before=snapshot(h);await fleet(h,'fuel',values);assert.equal(h.saved.length,0);assert.equal(snapshot(h),before);assert.equal(h.modalOpen,true);assert.ok(h.error);}
});
test('valid backdated fuel remains between adjacent readings and impossible order is caught locally',async()=>{
 const h=ui(fixture());await fleet(h,'fuel',{tm292FleetDate:'2026-10-20',tm292Odometer:'4000'});await fleet(h,'fuel',{tm292FleetDate:'2026-10-29',tm292Odometer:'5000'});const before=clone(h.database);await fleet(h,'fuel',{tm292FleetDate:'2026-10-25',tm292Odometer:'4500'});assert.equal(h.database.fuelTransactions292.length,3);guarded(before,h.saved.at(-1).data);
 const valid=snapshot(h),saves=h.saved.length;await fleet(h,'fuel',{tm292FleetDate:'2026-10-22',tm292Odometer:'6000'});assert.equal(h.saved.length,saves);assert.equal(snapshot(h),valid);assert.match(h.error,/ترتيب سجلات/);
});
test('administrator edits unposted fuel in place with a real before/after audit and unchanged ID',async()=>{
 const h=ui(fixture()),row=await fleet(h,'fuel'),before=clone(h.database);await fleet(h,'fuel',{tm292FleetText:'Corrected synthetic station',tm292FleetAmount:'120',tm292FuelReceipt:'SYNTHETIC-RECEIPT'},row.id);
 assert.equal(h.error,'');assert.equal(h.database.fuelTransactions292.length,1);assert.equal(h.database.fuelTransactions292[0].id,row.id);assert.equal(h.database.fuelTransactions292[0].total,2400);const audit=h.database.v12.operationLedger.at(-1);assert.equal(audit.action,'updateFuel');assert.equal(audit.before.unitPrice,100);assert.equal(audit.after.unitPrice,120);guarded(before,h.saved.at(-1).data);
});
test('posted fuel amount is protected while legitimate station metadata remains editable',async()=>{
 const h=ui(fixture()),row=await fleet(h,'fuel');await expense(h,'fuel',row.id);const before=clone(h.database),saves=h.saved.length;await fleet(h,'fuel',{tm292FleetAmount:'1'},row.id);assert.equal(h.saved.length,saves);assert.equal(snapshot(h),JSON.stringify(before));assert.match(h.error,/سند صرف مرحّل/);
 await fleet(h,'fuel',{tm292FleetText:'Corrected receipt station'},row.id);assert.equal(h.error,'');assert.equal(h.database.financialVouchers.length,1);guarded(before,h.saved.at(-1).data);
 const forged=clone(before);forged.fuelTransactions292[0].total=1;assert.throws(()=>validate(before,forged),/إجمالي الوقود|مصروف النقل/);
});
test('posted maintenance description remains editable but a changed cost needs financial correction',async()=>{
 const h=ui(fixture()),row=await fleet(h,'maintenance');await expense(h,'maintenance',row.id);const before=clone(h.database),saves=h.saved.length;await fleet(h,'maintenance',{tm292FleetAmount:'1'},row.id);assert.equal(h.saved.length,saves);assert.equal(snapshot(h),JSON.stringify(before));assert.match(h.error,/سند صرف مرحّل/);
 await fleet(h,'maintenance',{tm292FleetText:'Corrected operational description'},row.id);assert.equal(h.error,'');guarded(before,h.saved.at(-1).data);
});
test('failed financial posting leaves no orphan cost center, voucher, expense or journal',async()=>{
 for(const mode of ['balance','period']){const d=fixture();if(mode==='balance')d.financialAccounts[0].openingBalance=0;else d.v12.ledger250={periods:[{id:'CLOSED512',from:'2026-10-01',to:'2026-10-31',status:'closed'}]};const h=ui(d),row=await fleet(h,'maintenance'),before=snapshot(h),saves=h.saved.length;await expense(h,'maintenance',row.id);assert.equal(h.saved.length,saves,mode);assert.equal(snapshot(h),before,mode);assert.equal(h.database.financialCostCenters292.length,0);assert.equal(h.database.financialVouchers.length,0);assert.equal(h.modalOpen,true);assert.ok(h.error);}
});
test('save=false keeps the real fleet form and allows one clean retry without ghost rows',async()=>{
 const h=ui(fixture()),before=snapshot(h);h.failSave();await fleet(h,'maintenance');assert.equal(h.saved.length,0);assert.equal(snapshot(h),before);assert.equal(h.modalOpen,true);assert.equal(h.nodes.get('tm292FleetText').value,'Synthetic maintenance service');assert.match(h.error,/لم يثبت حفظ/);h.failSave(false);await h.submit('tm292Fleet');assert.equal(h.saved.length,1);assert.equal(h.database.vehicleMaintenance292.length,1);assert.equal(h.modalOpen,false);
});
test('an uncertain native maintenance write retains IDs and repeats no audit after disk ACK retry',async()=>{
 const h=ui(fixture()),waits=[];h.ctx.__schoolNativeHost=true;h.ctx.SchoolOfflineData={committed:()=>new Promise((resolve,reject)=>waits.push({resolve,reject}))};
 const first=fleet(h,'maintenance');await waitsFor(()=>waits.length===1);const accepted=snapshot(h);waits[0].reject(Error('Synthetic delayed native ACK'));await first;assert.equal(snapshot(h),accepted);assert.equal(h.modalOpen,true);assert.match(h.error,/لم يتأكد حفظ/);assert.equal(h.events.length,0);
 const second=h.submit('tm292Fleet');await waitsFor(()=>waits.length===2);assert.equal(snapshot(h),accepted);waits[1].resolve();await second;assert.equal(h.database.vehicleMaintenance292.length,1);assert.equal(h.database.v12.operationLedger.filter(a=>a.action==='createMaintenance').length,1);assert.equal(h.events.length,1);assert.equal(h.modalOpen,false);
});
test('actual event picker follows the subscription leg and records delay with its trip audit',async()=>{
 const d=fixture();d.transportAssignments[0].subscriptionType='morning';const h=ui(d),row=await trip(h,{tm292TripDirection:'return'});await h.click('trip-start',row.id);const before=clone(h.database);await h.click('event-new');await h.submit('tm292Event',{tm292EventTrip:row.id,tm292EventStudent:'S1',tm292EventType:'board'});assert.equal(snapshot(h),JSON.stringify(before));assert.match(h.error,/غير مشترك/);
 await h.submit('tm292Event',{tm292EventStudent:'',tm292EventType:'delay',tm292EventNotes:'Synthetic traffic delay'});assert.equal(h.database.transportTrips292[0].status,'delayed');assert.equal(h.database.transportTripEvents292.length,1);assert.ok(h.database.v12.operationLedger.some(a=>a.action==='tripEventStatus512'));guarded(before,h.saved.at(-1).data);
});
test('native financial and transport guards still reject detached cost centers and forged source links',async()=>{
 const d=fixture(),h=ui(d),row=await fleet(h,'maintenance');const before=clone(h.database);await expense(h,'maintenance',row.id);const after=h.saved.at(-1).data;
 for(const tamper of [a=>{a.financialCostCenters292[0].name='Forged center';},a=>{a.vehicleMaintenance292[0].cost=1;},a=>{a.vehicleMaintenance292[0].expenseVoucherId='UNKNOWN-VOUCHER';},a=>{a.vehicleMaintenance292[0].costCenterId='UNKNOWN-CENTER';}]){const forged=clone(after);tamper(forged);assert.throws(()=>validate(before,forged));}
 const unauthorized=ui(fixture(),{actorId:'T1'});await unauthorized.click('fuel-new');assert.equal(unauthorized.saved.length,0);assert.equal(unauthorized.modalOpen,false);assert.match(unauthorized.error,/صلاحية/);
});

test('expense retry preserves its original account and date instead of silently accepting changed input',async()=>{
 const h=ui(fixture()),row=await fleet(h,'fuel');await expense(h,'fuel',row.id);const before=snapshot(h),count=h.saved.length;await expense(h,'fuel',row.id,{tm512ExpenseDate:'2026-10-28'});assert.equal(snapshot(h),before);assert.equal(h.saved.length,count);assert.match(h.error,/القيم الأصلية/);assert.equal(h.modalOpen,true);
});

test('real mixed queue binds a new cost center and both expenses while preserving original delta bytes',async()=>{
 const d=fixture(),h=ui(d);await trip(h);const m=await fleet(h,'maintenance'),f=await fleet(h,'fuel');await expense(h,'maintenance',m.id);await expense(h,'fuel',f.id);const changes=D.diff(d,h.database),groups=B.batches(changes,h.database,1),linked=groups.filter(g=>g.some(c=>c.path[0]==='financialVouchers'));assert.equal(linked.length,1);assert.equal(linked[0].filter(c=>c.path[0]==='financialVouchers').length,2);assert.ok(linked[0].some(c=>c.path[0]==='financialCostCenters292'));assert.equal(groups.flat().length,changes.length);assert.ok(groups.flat().every(c=>changes.includes(c)));let current=clone(d);for(const group of groups){const after=D.apply(current,group);guarded(current,after);assert.deepEqual(D.apply(after,group),after);current=after;}assert.equal(D.diff(current,h.database).length,0);
});

test('in-progress maintenance cannot leave its original vehicle stranded by changing bus ID',async()=>{
 const h=ui(),row=await fleet(h,'maintenance',{tm292MaintenanceStatus:'in_progress'}),before=clone(h.database),count=h.saved.length;await fleet(h,'maintenance',{tm292FleetBus:'B2'},row.id);assert.equal(h.saved.length,count);assert.equal(snapshot(h),JSON.stringify(before));assert.match(h.error,/المركبة الأصلية/);const forged=clone(before);forged.vehicleMaintenance292[0].busId='B2';assert.throws(()=>validate(before,forged),/أنهِ الصيانة/);
});

test('a second pending trip save validates against server clocks without writing fake server timestamps',async()=>{
 const h=ui(),row=await trip(h);await h.click('trip-start',row.id);await h.click('event-new');await h.submit('tm292Event',{tm292EventTrip:row.id,tm292EventType:'delay',tm292EventStudent:'',tm292EventNotes:'Synthetic traffic delay'});const original=JSON.stringify(h.database.transportTripEvents292),count=h.saved.length;await h.click('trip-substitute',row.id);await h.submit('tm512Substitute',{tm512SubstituteBus:'B2',tm512SubstituteDriver:'D2',tm512SubstituteReason:'Synthetic replacement vehicle'});assert.equal(h.error,'');assert.equal(h.saved.length,count+1);assert.equal(h.database.transportTrips292[0].busId,'B2');assert.equal(JSON.stringify(h.database.transportTripEvents292),original);assert.equal(h.database.transportTripEvents292[0].serverAt,'');
});
