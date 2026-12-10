const test=require('node:test'),assert=require('node:assert/strict');
const Q=require('../Update534/fixture.cjs'),T=require('../../Resources/Raw/transport-management292-core.js'),C=require('../../Resources/Raw/recurring-expenses534-core.js');
const date='2026-11-21',month='2026-11';
const fixture=require('./fixture.cjs');
test('approved hire, partial payment, mixed receipts, two routes and posted fuel',()=>{
 const d=fixture(),u=d.users[0],busId='BUS1',report=(filter={})=>T.monthlyFinance695(d,u,{month,busId,...filter});
 const {command}=Q.run(d,'approveHire695',{date,busId,driverId:'DR',amountCents:5000000,separateFromPayroll:true,effectsVersion535:1});
 const due=d.recurringDues534.at(-1);
 assert.equal(report().profit,25000);assert.equal(report().collected,0);
 const F=require('../../Resources/Raw/finance-core');
 for(let i=1;i<=3;i++){
  F.post(d,u,{id:'RC'+i,number:'RC'+i,type:'receipt',invoiceId:'INV'+i,accountId:'CASH1',paymentMethod:'cash',date,amount:30000});
 }
 assert.equal(report().details.filter(x=>x.receiptIds?.length).length,3);
 assert.deepEqual([report().revenue,report().profit,report().collected,report().receivable],[75000,25000,45000,30000]);
 assert.equal(report({routeId:'R1'}).hire,30000);assert.equal(report({routeId:'R2'}).hire,20000);
 C.apply(d,u,command);assert.equal(report().hire,50000);
 const pay=Q.run(d,'pay',{date,obligationId:due.obligationId,accountId:'CASH1',allocations:[{dueId:due.id,amount:20000}],effectsVersion535:1});
 C.apply(d,u,pay.command);
 const driver={id:'DUSER',role:'driver',staffId:'DR',active:true,v12Permissions:{transport:{view:true,viewFinance:true}}};
 d.users.push(driver);
 const statement=T.driverFinance525(d,driver);
 assert.deepEqual(statement.hire.map(x=>[x.due,x.paid,x.remaining]),[[50000,20000,30000]]);
 assert.throws(()=>T.monthlyFinance695(d,driver,{month}));
 assert.deepEqual([report().paid,report().payable,report().profit],[20000,30000,25000]);
 d.fuelTransactions292=[{id:'FUEL1',busId,yearId:d.settings.academicYearId,date,total:5000,active:true}];
 const fuel={sourceType:'fuel',sourceId:'FUEL1',date,accountId:'CASH1',isOnline:false};
 const voucher=T.postExpense(d,u,fuel);assert.equal(T.postExpense(d,u,fuel).id,voucher.id);
 assert.deepEqual([report().expense,report().profit],[5000,20000]);assert.equal(report().roster.length,5);
});

test('term split conserves cents and assigns the second month to the replacement vehicle',()=>{
 const d=fixture(),u=d.users[0],inv=d.invoices[0];
 d.invoices=[inv];d.transportAssignments=d.transportAssignments.slice(0,1);
 inv.total=60001;inv.items=[{amount:60001,isTransport:true,busId:'BUS1',routeId:'R1',servicePeriod695:{from:'2026-09-01',to:'2026-10-31'}}];
 const a=d.transportAssignments[0],before={...a};Object.assign(a,{busId:'BUS2',routeId:'R3'});
 d.transportHistory292=[{assignmentId:a.id,yearId:a.yearId,createdAt:'2026-10-01T00:00:00Z',before,after:{...a}}];
 const calc=(month,busId)=>T.monthlyFinance695(d,u,{month,busId}).revenue;
 assert.equal(calc('2026-09','BUS2'),0);assert.equal(calc('2026-10','BUS1'),0);
 assert.equal(calc('2026-09','BUS1')+calc('2026-10','BUS2'),60001);
});
test('cancelling a bus subscription on an unpaid mixed bill preserves the student invoice',()=>{
 const db=fixture(),u=db.users[0],a=db.transportAssignments[0];a.fee=15000;
 const result=T.cancelAssignment(db,u,a.id,{reason:'توقف اشتراك النقل فقط',isOnline:false});
 assert.equal(result.assignment.status,'cancelled');assert.equal(result.financial.status,'pending_finance');
 assert.equal(result.financial.requestedFee,15000);assert.equal(result.financial.invoiceId,'INV1');
 assert.equal(db.invoices[0].total,30000);assert.equal(db.invoices[0].returnId,undefined);
});
