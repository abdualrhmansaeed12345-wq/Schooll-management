'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const H=require('../Inventory495/harness.cjs'),Q=require('../Sync445/year-fixture.cjs'),U=require('../../Resources/Raw/school-uniform555-core.js'),E=require('../../Resources/Raw/erp-core.js'),F=require('../../Resources/Raw/finance-core.js'),Fees=require('../../Resources/Raw/fee-settings292-core.js'),A=require('../../Resources/Raw/account-management292.js');
const cases=[],steps=['policy','fee','invoice','cost','receipt','payment','edit','disable-fee','archive'];
for(let index=0;index<steps.length;index++){
 const h=H.fixture(),d=Q.fixture({withTarget:false}),u=d.users[0],school='SCH-REGISTRATION510-CURRENT-'+String(index).padStart(3,'0');
 d.settings.schoolCode=d.v12.tenant.schoolId=school;u.username='registrationadmin510';
 d.suppliers.push({id:'TAILOR571',name:'Synthetic tailor',active:true});
 h.I.init(d);
 const tailor=A.save(d,u,null,{name:'Synthetic tailor',username:'tailorqa571',role:'tailor',tailorSupplierId:'TAILOR571',active:true}).user;
 let fee,invoice,cost;
 const tasks={
 policy:()=>U.save(d,u,{gradeId:'LEVEL1',price:30000,tailorCost571:20000,tailorSupplierId:'TAILOR571',components:['قميص','بنطال'],measurementAddress:'Synthetic measurement shop'}),
 fee:()=>fee=U.feeLink(d,u,{gradeId:'LEVEL1',classId:'C1',dueDate:'2026-11-01'}),
 invoice:()=>{invoice=E.invoice(d,u,{id:'QA571-INVOICE',studentId:'S1',classId:'C1',date:'2026-10-25',term:'السنة كاملة',items:[{type:'fee',feePlanId:fee.id,quantity:1,unitPrice:30000}],discount:0});F.postInvoiceJournal(d,u,invoice);},
 cost:()=>cost=U.recognizeCost571(d,u,{invoiceId:invoice.id,feePlanId:fee.id,date:'2026-10-25',warehouseId:'W1'}),
 receipt:()=>F.post(d,u,{id:'QA571-RECEIVE',number:'QA571-R-1',type:'receipt',date:'2026-10-25',method:'cash',accountId:'CASH1',invoiceId:invoice.id,studentId:'S1',amount:30000,currency:'YER',exchangeRate:1,description:'Synthetic uniform fee receipt'}),
 payment:()=>F.post(d,u,{id:'QA571-PAY',number:'QA571-PAY-1',type:'payment',date:'2026-10-25',method:'cash',accountId:'CASH1',purchaseId:cost.id,amount:8000,currency:'YER',exchangeRate:1,description:'Synthetic supplier payment'}),
 edit:()=>U.save(d,u,{gradeId:'LEVEL1',price:35000,tailorCost571:25000,tailorSupplierId:'TAILOR571',components:['قميص','بنطال']}),
 'disable-fee':()=>Fees.setActive(d,u,'feePlans',fee.id,false),
 archive:()=>U.archive(d,u,'LEVEL1')
 };
 for(const step of steps.slice(0,index))tasks[step]();
 const before=structuredClone(d);tasks[steps[index]]();
 const input=h.packet(before,d);h.validate(input);
 const entry={name:'uniform571.'+steps[index],accepted:true,input,verifyTables:[['schoolSupplies'],['feePlans'],['invoices'],['bookPurchases'],['financialVouchers'],['v12','journalEntries'],['v12','journalLines'],['v12','operationLedger'],['students'],['inventoryMovements292']]};
 if(steps[index]==='payment'||steps[index]==='archive'){entry.tailorLogin571=true;entry.tailorUserId=tailor.id;}
 cases.push(entry);
}
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
