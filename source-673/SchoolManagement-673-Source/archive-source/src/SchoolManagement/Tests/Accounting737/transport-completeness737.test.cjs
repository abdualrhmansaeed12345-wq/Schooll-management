'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Q=require('../Sync445/year-fixture.cjs'),A=require('../../Resources/Raw/accounting-v56-core.js'),T=require('../../Resources/Raw/transport-management292-core.js'),R=require('../../Resources/Raw/recurring-expenses534-core.js');
const E=Q.E,F=Q.F,filter={yearId:1,from:'2026-11-01',to:'2026-11-30',branchId:'BR1'};
function fixture(){
 const d=Q.fixture(),user=d.users[0];T.init(d);
 for(const key of ['invoices','bookPurchases','financialVouchers','payments','expenses','transportAssignments'])d[key]=[];
 d.v12.journalEntries=[];d.v12.journalLines=[];d.settings.transportManagement292.billingCycle='monthly';
 d.v12.branches250=[{id:'BR1',name:'Synthetic first branch',active:true},{id:'BR2',name:'Synthetic second branch',active:true}];
 d.classes[0].branchId='BR1';d.financialAccounts[0].branchId='BR1';
 d.staff=[{id:'DR737',name:'Synthetic contract driver',type:'سائق',active:true}];
 d.buses=[{id:'BUS737',name:'Synthetic school bus',yearId:1,branchId:'BR1',driverId:'DR737',active:true,status:'active',capacity:20,contractMode692:'monthly',contractRate692:50000,createdAt:'2026-11-01T00:00:00.000Z'}];
 d.routes=[{id:'ROUTE737',name:'Synthetic school route',yearId:1,branchId:'BR1',busId:'BUS737',driverId:'DR737',fee:15000,active:true,createdAt:'2026-11-01T00:00:00.000Z'}];
 d.students=Array.from({length:5},(_,i)=>({id:'ST737-'+i,name:'Synthetic pupil '+i,classId:'C1',branchId:'BR1',active:true,status:'active'}));
 d.enrollments=d.students.map(s=>({id:'EN737-'+s.id,studentId:s.id,classId:'C1',yearId:1,branchId:'BR1',active:true,status:'مسجل'}));
 for(const [i,student] of d.students.entries()){
  const invoice=E.invoice(d,user,{id:'HIRE-INV737-'+i,date:'2026-11-01',studentId:student.id,classId:'C1',term:'الفصل الثاني',items:[{type:'fee',isTransport:true,busId:'BUS737',routeId:'ROUTE737',driverId:'DR737',quantity:1,unitPrice:15000}]});
  F.postInvoiceJournal(d,user,invoice);
  d.transportAssignments.push({id:'HIRE-ASSIGN737-'+i,studentId:student.id,invoiceId:invoice.id,yearId:1,branchId:'BR1',busId:'BUS737',routeId:'ROUTE737',driverId:'DR737',from:'2026-11-01',to:'2026-11-30',status:'active',active:true});
 }
 return {d,user};
}
function report(f,scope=filter,user=f.user){return A.managerSummary737(f.d,scope,user);}
function hire(f){return R.apply(f.d,f.user,{id:'APPROVE-HIRE737',action:'approveHire695',at:'2026-11-28T01:00:00.000Z',date:'2026-11-28',busId:'BUS737',driverId:'DR737',amountCents:5000000,separateFromPayroll:true,effectsVersion535:1});}
const transport=r=>r.activities.find(a=>a.key==='transport'),pending=r=>r.issues.filter(i=>i.code==='TRANSPORT_HIRE_PENDING');
function freeze(value){if(value&&typeof value==='object'){Object.freeze(value);for(const child of Object.values(value))freeze(child);}return value;}

test('five posted fares of 15000 cannot confirm a 75000 transport margin while the configured 50000 hire is missing',()=>{
 const f=fixture(),before=JSON.stringify(f.d);freeze(f.d);const r=report(f),warning=pending(r)[0];
 assert.deepEqual([r.totals.revenue,r.totals.expenses,r.totals.profit,r.totals.payable],[75000,0,75000,0]);
 assert.equal(r.complete,false);assert.equal(transport(r).complete,false);assert.equal(warning.expectedAmount,50000);assert.equal(warning.currency,'YER');assert.deepEqual(warning.periods,['2026-11']);assert.equal(warning.id,'BUS737');assert.equal(warning.action,'approveHire695');assert.match(warning.message,/50000.*أجرة الحافلة/);assert.equal(JSON.stringify(f.d),before);
});
test('actual hire recognition and cash payment produce one 50000 cost, 25000 margin, and a settled payable',()=>{
 const f=fixture();hire(f);const recognized=report(f);
 assert.equal(pending(recognized).length,0);assert.equal(recognized.complete,true);assert.equal(transport(recognized).complete,true);
 assert.deepEqual([recognized.totals.revenue,recognized.totals.expenses,recognized.totals.profit,recognized.totals.payable,transport(recognized).margin],[75000,50000,25000,50000,25000]);
 f.d.buses[0].contractRate692=70000;assert.equal(pending(report(f)).length,0,'a later contract rate must not replace the approved historical cost');
 for(const invoice of f.d.invoices)F.post(f.d,f.user,{id:'COLLECT737-'+invoice.id,number:'COLLECT737-'+invoice.id,type:'receipt',date:'2026-11-28',studentId:invoice.studentId,invoiceId:invoice.id,accountId:'CASH1',method:'cash',currency:'YER',amount:15000});
 const due=f.d.recurringDues534[0];R.apply(f.d,f.user,{id:'PAY-HIRE737',action:'pay',at:'2026-11-29T01:00:00.000Z',date:'2026-11-29',obligationId:due.obligationId,accountId:'CASH1',allocations:[{dueId:due.id,amount:50000}],effectsVersion535:1});
 const paid=report(f);assert.equal(paid.complete,true);assert.deepEqual([paid.totals.expenses,paid.totals.profit,paid.totals.payable,paid.totals.receivable,paid.totals.cash,transport(paid).margin],[50000,25000,0,0,25000,25000]);assert.equal(paid.totals.balanceDifference,0);
});
test('an unrecognized or reversed hire and a posting beyond the cutoff cannot complete transport costs',()=>{
 const f=fixture();hire(f);const due=f.d.recurringDues534[0];
 const earlier=report(f,{...filter,to:'2026-11-15'});assert.equal(earlier.totals.expenses,0);assert.equal(pending(earlier).length,1);assert.equal(transport(earlier).complete,false);
 R.apply(f.d,f.user,{id:'REVERSE-HIRE737',action:'unrecognize',at:'2026-11-29T01:00:00.000Z',date:'2026-11-29',dueId:due.id,reason:'Synthetic reversal of incorrect hire',effectsVersion535:1});
 const r=report(f);assert.equal(r.totals.expenses,0);assert.equal(pending(r).length,1);assert(r.issues.some(i=>i.code==='UNPOSTED_OBLIGATION'));assert.equal(transport(r).complete,false);
});
test('future, other-year, inactive and direct external agreements do not create missing school hire',()=>{
 for(const change of [f=>{f.d.buses[0].createdAt='2099-11-01T00:00:00.000Z';},f=>{f.d.buses[0].yearId=2;},f=>{f.d.buses[0].active=false;},f=>{f.d.buses[0].contractMode692='owned';},f=>{f.d.routes=[];for(const row of f.d.transportAssignments)row.externalTransport=true;}]){
  const f=fixture();change(f);assert.equal(pending(report(f)).length,0);
 }
 const future=fixture();future.d.years[1].start='2099-09-01';future.d.years[1].end='2100-08-31';future.d.buses[0].yearId=2;future.d.routes[0].yearId=2;assert.equal(pending(report(future,{yearId:2,from:'2099-11-01',to:'2099-11-30',branchId:'BR1'})).length,0);
 const zeroRiders=fixture();zeroRiders.d.transportAssignments=[];assert.equal(pending(report(zeroRiders))[0].expectedAmount,50000,'an active monthly school contract still has a fixed hire without riders');
});
test('branch and financial-year scopes cannot leak another bus or use its hidden cost as proof',()=>{
 const f=fixture(),u={id:'SCOPE-HIRE737',role:'customFinance737',active:true,roleTemplatePermissions:{finance:{view:true}},roleTemplateScope:{branchMode:'selected',branchIds:['BR1'],academicYearMode:'selected',academicYearIds:['1'],financialYearMode:'all',dataScope:'school',dataTypes:['financial']}};
 f.d.buses.push({...f.d.buses[0],id:'PRIVATE-BUS737',name:'PRIVATE-SECOND-BRANCH-BUS',branchId:'BR2'});f.d.routes.push({...f.d.routes[0],id:'PRIVATE-ROUTE737',busId:'PRIVATE-BUS737',branchId:'BR2'});
 let r=report(f,{...filter,branchId:''},u);assert.equal(pending(r).length,1);assert.equal(JSON.stringify(r).includes('PRIVATE-SECOND-BRANCH-BUS'),false);assert.equal(JSON.stringify(r).includes('PRIVATE-BUS737'),false);assert.throws(()=>report(f,{...filter,branchId:'BR2'},u),/نطاق/);
 hire(f);const due=f.d.recurringDues534[0];for(const line of f.d.v12.journalLines.filter(l=>l.journalId===due.journalId))line.branchId='BR2';r=report(f,filter,u);assert.equal(r.totals.expenses,0);assert.equal(pending(r).length,1);assert.equal(transport(r).complete,false);
 u.roleTemplateScope.academicYearIds=['2'];r=report(f,{yearId:'*',from:'2026-11-01',to:'2026-11-30'},u);assert.equal(pending(r).length,0);assert.equal(r.issues.some(i=>i.id==='BUS737'),false);
});
test('missing transport proof module leaves a visible incomplete result without initializing the database',()=>{
 const f=fixture(),before=JSON.stringify(f.d),original=T.monthlyRoster695;try{delete T.monthlyRoster695;const r=report(f);assert.equal(r.complete,false);assert.equal(transport(r).complete,false);assert(r.issues.some(i=>i.code==='TRANSPORT_HIRE_PROOF_UNAVAILABLE'));assert.equal(JSON.stringify(f.d),before);}finally{T.monthlyRoster695=original;}
});
test('a previously paid driver salary calls for linking its existing expense instead of paying the hire again',()=>{
 const f=fixture();f.d.settings.allowNegativeFinancialBalance=true;
 F.post(f.d,f.user,{id:'DRIVER-SALARY737',number:'PAID-DRIVER737',type:'payment',date:'2026-11-10',staffId:'DR737',accountId:'CASH1',method:'cash',currency:'YER',amount:50000,expenseKind:'driverMonthly',expensePeriod:'2026-11',description:'Synthetic existing monthly driver payment'});
 const r=report(f),warning=r.issues.find(i=>i.code==='UNALLOCATED_TRANSPORT_PAYROLL');assert(warning);assert.equal(warning.action,'reviewDriverPayroll');assert.match(warning.message,/PAID-DRIVER737/);assert.equal(pending(r).length,0);assert.equal(transport(r).complete,false);assert.deepEqual([r.totals.expenses,r.totals.profit],[50000,25000]);
});
test('a permitted hire definition posted to a book-cost account cannot certify the transport margin',()=>{
 const f=fixture(),plan=T.contractMonth(f.d,f.d.buses[0],'2026-11-28');
 if(!f.d.v12.accounts.some(a=>a.id==='5202-BOOK-COST'))f.d.v12.accounts.push({id:'5202-BOOK-COST',code:'5202',name:'Synthetic book cost',type:'expense',level:5,posting:true,active:true});
 R.apply(f.d,f.user,{id:'DEFINE-HIRE737',action:'define',at:'2026-11-28T00:00:00.000Z',input:{...plan,amount:50000,currency:'YER',expenseAccountId:'5202-BOOK-COST'}});hire(f);
 const r=report(f);assert.deepEqual([r.totals.expenses,r.totals.profit,transport(r).expenses],[50000,25000,0]);assert.equal(transport(r).complete,false);assert.equal(r.complete,false);assert.equal(pending(r).length,1);
});
