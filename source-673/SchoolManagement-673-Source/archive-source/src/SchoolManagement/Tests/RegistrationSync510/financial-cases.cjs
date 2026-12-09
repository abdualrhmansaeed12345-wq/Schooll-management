'use strict';
const F=require('./cases.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
const verifyTables=[['invoices'],['bookPurchases'],['financialVouchers'],['payments'],['expenses'],['salaryTransactions'],['v12','journalEntries'],['v12','journalLines']];
function regularReceipt(allocated=false){
 const f=F.electronic({paid:500,autoInstallments:true});f.before=F.copy(f.db);
 if(allocated)f.c.SchoolFinanceCore.post(f.db,f.actor,{id:'PAY510-ALLOCATED',number:'SYNTHETIC510-ALLOCATED',type:'receipt',studentId:'S1',date:f.db.years.find(y=>y.id===2).start,method:'bank',accountId:'BANK-EN477',amount:100,currency:'YER',exchangeRate:1,allocations:[{targetType:'invoice',targetId:f.out.invoice.id,amount:100}],description:'Synthetic allocated following payment'});
 else F.postFollowing(f);
 f.input=Q.packet({c:f.c,u:f.actor},f.before,f.db);return f;
}
function expense(kind='expense'){
 const e=Q.environment(),d=e.d;d.settings.schoolCode='SCH-FINANCIAL510';d.v12.tenant={schoolId:d.settings.schoolCode};
 if(kind==='salary')d.staff.push({id:'STAFF510',name:'Synthetic employee510',active:true,salary:1000,currency:'YER'});
 if(kind==='purchase'){
  d.suppliers.push({id:'SUP510',name:'Synthetic supplier510',active:true});d.schoolWarehouses.push({id:'W510',name:'Synthetic warehouse510',active:true});
  d.schoolBooks.push({id:'B510',name:'Synthetic book510',active:true,price:10});
  d.bookPurchases.push({id:'PUR510',number:'SYNTHETIC-PUR510',supplierId:'SUP510',yearId:'Y1',date:'2026-10-25',currency:'YER',total:100,paid:0,paidCash:0,paidBank:0,credit:100,paymentStatus:'credit',status:'posted',warehouseId:'W510',lines:[{bookId:'B510',quantity:10,unitCost:10}]});
  e.c.SchoolFinanceCore.postPurchaseJournal(d,e.u,d.bookPurchases.at(-1),1);
 }
 const before=F.copy(d),input={id:'EXP510-'+kind,number:'SYNTHETIC-EXP510-'+kind,type:'payment',method:'cash',accountId:'CASH',amount:25,currency:'YER',date:'2026-10-25',partyName:'Synthetic recipient510',description:'Synthetic financial consistency510'};
 if(kind==='salary')Object.assign(input,{staffId:'STAFF510',expenseKind:'staffSalary',expensePeriod:'2026-10',category:'salary'});
 if(kind==='purchase')input.purchaseId='PUR510';
 const voucher=e.c.SchoolFinanceCore.post(d,e.u,input);return{c:e.c,db:d,actor:e.u,before,out:{voucher},input:Q.packet(e,before,d)};
}
function cases(){
 const make=(name,create,alter)=>{const f=create();if(alter)alter(f);f.input=Q.packet({c:f.c,u:f.actor},f.before,f.db);return{name,accepted:!alter,input:f.input,verifyTables};};
 return[
  make('complete following receipt has its invoice settlement and payment mirror',()=>regularReceipt()),
  make('voucher-only receipt cannot ACK without invoice balance changes',()=>regularReceipt(),f=>{f.db.invoices=F.copy(f.before.invoices);}),
  make('following receipt cannot ACK without its payment mirror',()=>regularReceipt(),f=>{f.db.payments=f.db.payments.filter(p=>p.voucherId!=='PAY510-SECOND');}),
  make('complete allocated receipt includes the affected invoice settlement',()=>regularReceipt(true)),
  make('allocated receipt cannot omit the target invoice settlement',()=>regularReceipt(true),f=>{f.db.invoices=F.copy(f.before.invoices);}),
  make('complete expense includes its exact movement mirror',()=>expense()),
  make('expense cannot omit the generated expense mirror',()=>expense(),f=>{f.db.expenses=[];}),
  make('complete salary payment includes expense and payroll mirrors',()=>expense('salary')),
  make('salary payment cannot omit the generated payroll mirror',()=>expense('salary'),f=>{f.db.salaryTransactions=[];}),
  make('salary payment cannot omit its corresponding expense mirror',()=>expense('salary'),f=>{f.db.expenses=[];}),
  make('complete purchase payment includes the payable balance',()=>expense('purchase')),
  make('purchase payment cannot omit the changed purchase balance',()=>expense('purchase'),f=>{f.db.bookPurchases=F.copy(f.before.bookPurchases);}),
  make('purchase payment cannot omit the expense mirror',()=>expense('purchase'),f=>{f.db.expenses=[];})
 ];
}
module.exports={cases,regularReceipt,expense};
