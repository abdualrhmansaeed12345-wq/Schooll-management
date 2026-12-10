const assert=require('node:assert/strict'),test=require('node:test');
const base=require('node:path').resolve(__dirname,'../../Resources/Raw')+'/';
const F=require(base+'finance-core.js');
const user={id:'owner',role:'admin'},invoice={id:'i',studentId:'s',yearId:'y',total:100,paid:0};
const db={settings:{academicYearId:'y'},years:[{id:'y'}],invoices:[invoice]};
for(const marker of [{status:'ملغاة'},{canceledAt:'2026-01-01'},{cancelledAt:'2026-01-01'},{status:'reversed'}]){
 test('cancelled invoice '+JSON.stringify(marker),()=>{
 const snapshot={...db,invoices:[{...invoice,...marker}]};
 assert.equal(F.invoiceSettlementTargets392(snapshot,user).length,0);
 assert.equal(F.studentTargets(snapshot,'s','y').length,0);
 const target=F.invoiceSettlementTargets392(db,user)[0];
 assert.throws(()=>F.invoiceSettlementInput392(snapshot,user,target,{}),/تغير رصيد/);
 assert.equal(F.dashboardReceivables575(snapshot,'y').due,0);
 });
}
test('open invoice remains collectible',()=>assert.equal(F.invoiceSettlementTargets392(db,user)[0].amount,100));
