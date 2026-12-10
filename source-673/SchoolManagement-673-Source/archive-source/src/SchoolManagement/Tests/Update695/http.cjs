const fs=require('node:fs'),Q=require('../Update534/fixture.cjs'),fixture=require('./fixture.cjs'),D=require('../../Resources/Raw/operation-delta250.js');
const cases=[];
for(const mode of ['approve','pay','altered amount']){
 const db=fixture(),date='2026-11-21';db.users[0].username='registrationadmin510';
 db.v12.tenant??={};db.v12.tenant.schoolId=db.settings.schoolCode='SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
 let event=Q.run(db,'approveHire695',{date,busId:'BUS1',driverId:'DR',amountCents:5000000,separateFromPayroll:true,effectsVersion535:1});
 if(mode==='pay'){
  const due=db.recurringDues534.at(-1);
  event=Q.run(db,'pay',{date,obligationId:due.obligationId,accountId:'CASH1',allocations:[{dueId:due.id,amount:20000}],effectsVersion535:1});
 }
 if(mode==='altered amount')event.after.recurringDues534.at(-1).amountCents++;
 const {before,after}=event,changes=D.diff(before,after);
 cases.push({name:'transport '+mode,accepted:mode!=='altered amount',input:{before,after:D.apply(before,changes),changes},verifyTables:[['recurringDues534'],['recurringAllocations534'],['financialVouchers'],['v12','journalLines']]});
}
{
 const F=require('../../Resources/Raw/finance-core'),T=require('../../Resources/Raw/transport-management292-core'),db=fixture(),u=db.users[0],date='2026-11-21';
 u.username='registrationadmin510';db.v12.tenant??={};db.v12.tenant.schoolId=db.settings.schoolCode='SCH-REGISTRATION510-CURRENT-003';
 T.init(db);T.saveFuel(db,u,{id:'FUEL695',busId:'BUS1',date,quantity:10,unitPrice:500,odometer:100});
 const before=structuredClone(db),operations=[],checkpoints=[];
 function step(fn){
  const old=structuredClone(db);fn();
  const changes=D.diff(old,db),operationId='OP-TRANSPORT695-'+operations.length,payload={changes},payloadJson=JSON.stringify(payload),payloadHash=require('node:crypto').createHash('sha256').update(payloadJson).digest('hex');
  operations.push({operationId,entityType:'v12',entityId:'operationLedger',action:'Update',baseRevision:operations.length,createdAt:date+'T00:00:00Z',payload,payloadJson,payloadHash});
  checkpoints.push({operationIds:[operationId],expected:D.apply(checkpoints.at(-1)?.expected||before,changes)});
 }
 step(()=>Q.run(db,'approveHire695',{date,busId:'BUS1',driverId:'DR',amountCents:5000000,separateFromPayroll:true,effectsVersion535:1}));
 for(let i=1;i<=3;i++)step(()=>F.post(db,u,{id:'RC'+i,number:'RC'+i,type:'receipt',invoiceId:'INV'+i,accountId:'CASH1',paymentMethod:'cash',date,amount:30000}));
 const due=db.recurringDues534.at(-1);
 step(()=>Q.run(db,'pay',{date,obligationId:due.obligationId,accountId:'CASH1',allocations:[{dueId:due.id,amount:20000}],effectsVersion535:1}));
 step(()=>T.postExpense(db,u,{sourceType:'fuel',sourceId:'FUEL695',accountId:'CASH1',date,isOnline:false}));
 cases.push({name:'offline bus month through second-device pull',accepted:true,operations,checkpoints,input:{before,after:checkpoints.at(-1).expected,changes:D.diff(before,db)},verifyTables:[['invoices'],['recurringDues534'],['recurringAllocations534'],['financialVouchers'],['v12','journalLines'],['fuelTransactions292']]});
}
for(const forged of [false,true]){
 const E=require('../../Resources/Raw/erp-core'),F=require('../../Resources/Raw/finance-core'),T=require('../../Resources/Raw/transport-management292-core'),db=Q.fixture(),u=db.users[0];
 u.username='registrationadmin510';db.v12.tenant??={};db.v12.tenant.schoolId=db.settings.schoolCode='SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
 T.init(db);E.init(db);db.routes=[{id:'R',name:'Route',busId:'B',active:true}];db.buses=[{id:'B',name:'Bus',driverId:'DR',active:true}];
 const before=structuredClone(db);
 const invoice=E.invoice(db,u,{id:'TR695',classId:'C1',studentId:'S1',date:'2026-09-01',term:'الفصل الأول',items:[{type:'fee',name:'رسوم النقل',isTransport:true,routeId:'R',unitPrice:61000,quantity:1}]});
 F.postInvoiceJournal(db,u,invoice);
 if(forged)invoice.items[0].servicePeriod695.to='2028-12-31';
 const changes=D.diff(before,db);
 cases.push({name:forged?'invalid transport period':'issued term transport invoice',accepted:!forged,input:{before,after:D.apply(before,changes),changes},verifyTables:[['invoices'],['transportAssignments'],['v12','journalLines']]});
}
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
