'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const Q=require('../TransportRepair512/ui-fixture.cjs');
const {native,D,clone,validate,currentBundle,raw}=require('./fixture.cjs');
const {finance}=require('./finance-fixture.cjs');
function liveUi(db=Q.fixture()){
 const h=Q.ui(db,{preflight:false});vm.runInContext(currentBundle(),h.ctx);
 for(const file of ['local-validation512-core.js','local-validation512.js'])vm.runInContext(fs.readFileSync(raw+'/'+file,'utf8'),h.ctx);
 return h;
}
test('plate and internal number are optional; nonblank duplicates, invalid capacity and missing hire terms still reject',()=>{
 const d=Q.fixture(),ctx=native(),T=ctx.SchoolTransportManagement292Core,u=d.users[0];
 for(let i=0;i<2;i++){
  const before=clone(d),row=T.saveVehicle(d,u,{studentCapacity:20,plate:'',internalNo:'',contractMode692:'owned'});
  assert.match(row.name,/حافلة/);assert.equal(row.plate,'');validate(before,D.diff(before,d),u);
  const stable=clone(d);assert.equal(T.saveVehicle(d,u,clone(row)).id,row.id);assert.deepEqual(clone(d),stable);
 }
 for(const input of [{plate:'syn-1'},{internalNo:'SAME709'},{studentCapacity:0},{studentCapacity:201},{studentCapacity:'invalid'},{contractMode692:'monthly',contractRate692:2000,driverId:''},{contractMode692:'monthly',contractRate692:0,driverId:'D1'}]){
  d.buses[0].internalNo='SAME709';const before=clone(d);
  assert.throws(()=>T.saveVehicle(d,u,{name:'Rejected bus',studentCapacity:20,...input}));assert.deepEqual(clone(d),before);
 }
 const before=clone(d),id=d.buses[0].id;T.saveVehicle(d,u,{...d.buses[0],plate:'',internalNo:'',studentCapacity:20});
 assert.equal(d.buses[0].id,id);assert.equal(d.buses[0].number,'');validate(before,D.diff(before,d),u);
 const forged=clone(d);forged.buses[1].plate='DUP709';forged.buses[0].plate='DUP709';
 assert.throws(()=>validate(d,D.diff(d,forged),u),/مكرر|تدقيق|النقل/);
 assert.throws(()=>T.saveVehicle(d,d.users.find(u=>u.role==='teacher'),{name:'Denied',studentCapacity:20}),/صلاحية/);
});

test('real vehicle form stays open with values on local save failure then saves one optional-plate monthly vehicle',async()=>{
 const h=liveUi(),before=clone(h.database);await h.click('vehicle-new');h.failSave();
 const values={tm292VehicleName:'حافلة شهرية 709',tm292Plate:'',tm292Internal:'',tm292Capacity:25,tm292Driver:'D2',tm692Mode:'monthly',tm692Rate:2000};
 await h.submit('tm292Vehicle',values);assert.equal(h.modalOpen,true);assert.equal(h.saved.length,0);assert.equal(h.database.buses.length,before.buses.length);assert.match(h.error,/لم يثبت حفظ/);
 for(const [key,value]of Object.entries(values))assert.equal(h.nodes.get(key).value,String(value));
 h.failSave(false);await h.submit('tm292Vehicle');assert.equal(h.modalOpen,false);assert.equal(h.saved.length,1);assert.equal(h.database.buses.length,before.buses.length+1);validate(before,D.diff(before,h.database),before.users[0]);
});

test('lost native local confirmation keeps one vehicle identity and one audit on an unchanged retry',async()=>{
 const h=liveUi(),before=clone(h.database);h.ctx.__schoolNativeHost=true;h.ctx.SchoolOfflineData={committed:async()=>{throw Error('Synthetic lost confirmation709');}};
 await h.click('vehicle-new');await h.submit('tm292Vehicle',{tm292VehicleName:'حافلة المدرسة 709',tm292Capacity:24,tm692Mode:'owned'});
 assert.equal(h.modalOpen,true);const bus=clone(h.database.buses.at(-1)),count=h.database.v12.operationLedger.length;
 assert.equal(h.database.buses.length,before.buses.length+1);assert.match(h.error,/لم يتأكد حفظ/);
 await h.submit('tm292Vehicle',{tm292VehicleName:'Changed before ACK'});assert.match(h.error,/أعد تأكيد/);assert.equal(h.database.buses.at(-1).name,bus.name);
 h.ctx.SchoolOfflineData.committed=async()=>true;await h.submit('tm292Vehicle',{tm292VehicleName:bus.name});
 assert.equal(h.modalOpen,false);assert.equal(h.database.buses.at(-1).id,bus.id);assert.equal(h.database.buses.length,before.buses.length+1);assert.equal(h.database.v12.operationLedger.length,count);
});

for(const mode of ['owned','monthly','perRider'])test('actual '+mode+' ledger separates billed/collected transport, operating cost and driver payable without double payment',()=>{
 const f=finance(mode),{db,actor,ctx}=f,r=f.report();
 assert.deepEqual([r.revenue,r.collected,r.receivable,r.expense],[3000,1500,1500,300]);
 assert.deepEqual([r.hire,r.paid,r.payable,r.profit],mode==='owned'?[0,0,0,2700]:[2000,500,1500,700]);
 const before=clone(db);for(const c of f.commands)ctx.SchoolRecurringExpenses534.apply(db,actor,c);
 ctx.SchoolErpCore.invoice(db,actor,f.request);ctx.SchoolFinanceCore.postInvoiceJournal(db,actor,f.invoice);
 ctx.SchoolTransportManagement292Core.postExpense(db,actor,{sourceType:'fuel',sourceId:f.fuel.id,date:'2026-10-29',accountId:'CASH512',isOnline:true});
 assert.deepEqual(clone(db),before);
 for(const journal of db.v12.journalEntries){const lines=db.v12.journalLines.filter(l=>l.journalId===journal.id);assert.equal(Math.round(lines.reduce((n,l)=>n+(+l.debit||0)-(+l.credit||0),0)*100),0,journal.id);}
 if(mode==='monthly'){
  const driver={id:'DUE709',role:'driver',staffId:'D1',active:true,v12Permissions:{transport:{view:true,viewFinance:true}}};db.users.push(driver);
  const statement=ctx.SchoolTransportManagement292Core.driverFinance525(db,driver);assert.deepEqual(clone(statement.hire.map(x=>[x.due,x.paid,x.remaining])),[[2000,500,1500]]);
  assert.throws(()=>ctx.SchoolTransportManagement292Core.monthlyFinance695(db,driver,{month:'2026-10'}),/صلاحية/);
 }
});
