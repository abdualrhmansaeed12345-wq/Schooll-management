'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Q=require('../Sync445/year-fixture.cjs'),A=require('../../Resources/Raw/accounting-v56-core.js'),L=require('../../Resources/Raw/ledger250-core.js');
const F=Q.F,filter={yearId:1,from:'2026-09-01',to:'2027-08-31'};
function fixture(){const d=Q.fixture();F.postPurchaseJournal(d,d.users[0],d.bookPurchases[0]);return d;}
const report=(d,f=filter,user=d.users[0])=>A.managerSummary737(d,f,user);
function empty(){const d=fixture();for(const key of ['invoices','financialVouchers','payments','expenses','bookPurchases'])d[key]=[];d.v12.journalEntries=[];d.v12.journalLines=[];return d;}
function post(d,lines,extra={}){return L.post(d,d.users[0],{date:'2026-10-25',yearId:1,lines,...extra});}
function freeze(value){if(value&&typeof value==='object'){Object.freeze(value);for(const x of Object.values(value))freeze(x);}return value;}
test('posted invoice, purchase, receipt, payment and expense reconcile without source mirrors double counting',()=>{
 const d=fixture(),u=d.users[0];F.post(d,u,{id:'EXP737',number:'EXP737',partyName:'Synthetic operating payee',type:'payment',date:'2026-10-25',method:'cash',accountId:'CASH1',amount:100,currency:'YER',category:'تشغيل عام',description:'Actual expense'});
 F.post(d,u,{id:'SUP737',number:'SUP737',type:'payment',purchaseId:'P445',supplierId:'SUP1',date:'2026-10-25',method:'cash',accountId:'CASH1',amount:100,currency:'YER',description:'Actual supplier settlement'});
 const before=JSON.stringify(d),r=report(d);
 assert.deepEqual([r.totals.revenue,r.totals.expenses,r.totals.profit,r.totals.cash,r.totals.inventory,r.totals.receivable,r.totals.payable],[1000,100,900,200,5000,600,4900]);
 assert.deepEqual([r.totals.assets,r.totals.liabilities,r.totals.equity,r.totals.balanceDifference],[5800,4900,900,0]);assert.equal(r.balanced,true);assert.equal(r.complete,true);
 assert.equal(r.journals.length,d.v12.journalEntries.length);assert.equal(r.activities.reduce((n,x)=>n+x.margin,0),r.totals.profit);assert(r.issues.some(i=>i.code==='UNALLOCATED_ACTIVITY'));
 assert.equal(r.activities.find(x=>x.key==='tuition').complete,true,'unallocated overhead does not pretend tuition direct costs are missing');assert.equal(JSON.stringify(d),before);
});
test('manager read accepts a deeply frozen database without adding chart, rate, ledger or defaults',()=>{
 const d=fixture(),before=JSON.stringify(d);freeze(d);const r=report(d);assert.equal(r.totals.profit,1000);assert.equal(r.balanced,true);assert.equal(JSON.stringify(d),before);
});
test('cancelling a real receipt retains original posting and counts the reversal once',()=>{
 const d=fixture();F.cancel(d,d.users[0],'V445');const before=JSON.stringify(d),r=report(d);
 assert.deepEqual([r.totals.cash,r.totals.revenue,r.totals.receivable,r.totals.profit],[0,1000,1000,1000]);assert.equal(r.journals.filter(j=>j.status==='reversed').length,1);assert.equal(r.journals.filter(j=>j.sourceType==='reversal').length,1);assert.equal(JSON.stringify(d),before);
});
test('period profit and cumulative signed balances differ and preserve actual loss',()=>{
 const d=fixture();d.settings.allowNegativeFinancialBalance=true;F.post(d,d.users[0],{id:'LOSS737',number:'LOSS737',partyName:'Synthetic operating payee',type:'payment',date:'2026-11-25',method:'cash',accountId:'CASH1',amount:1400,currency:'YER',description:'Actual loss'});
 const r=report(d,{yearId:1,from:'2026-11-01',to:'2026-11-30'});
 assert.deepEqual([r.totals.revenue,r.totals.expenses,r.totals.profit,r.totals.cashOpening,r.totals.cashMovement,r.totals.cash,r.totals.equity],[0,1400,-1400,400,-1400,-1000,-400]);assert.equal(r.totals.balanceDifference,0);
 assert.equal(r.accounts.find(a=>a.id==='1101-CASH').balance,-1000);assert.equal(r.accounts.find(a=>a.id==='2101-AP').naturalBalance,5000);
});
test('capital, supplier payments and purchased inventory do not create operating revenue or expenses',()=>{
 const d=empty();post(d,[{accountId:'1101-CASH',debit:3000,financialAccountId:'CASH1'},{accountId:'3101-CAPITAL',credit:3000}]);
 const r=report(d);assert.deepEqual([r.totals.revenue,r.totals.expenses,r.totals.profit,r.totals.assets,r.totals.equity],[0,0,0,3000,3000]);assert.equal(r.complete,true);
});
test('actual annual close and reopen keep period profit and balance sheet equity consistent',()=>{
 const d=fixture(),before=report(d),period=L.closePeriod(d,d.users[0],{from:'2026-09-01',to:'2027-08-31',kind:'annual'}),closed=report(d);
 assert.deepEqual([closed.totals.profit,closed.totals.equity,closed.totals.balanceDifference],[before.totals.profit,before.totals.equity,0]);assert.equal(closed.totals.currentResult,0);
 L.reopenPeriod(d,d.users[0],period.id,'Synthetic reopening for regression');const reopened=report(d);assert.equal(reopened.totals.profit,before.totals.profit);assert.equal(reopened.totals.equity,before.totals.equity);assert.equal(reopened.totals.balanceDifference,0);
});
test('cumulative position keeps source-year inventory while profit uses the selected year and carry copies are excluded',()=>{
 const d=fixture(),before=report(d);Q.close(d);
 const next=report(d,{yearId:2,from:'2027-09-01',to:'2028-08-31'}),all=report(d,{yearId:'*',from:'2026-09-01',to:'2028-08-31'});
 assert.equal(next.totals.assets,before.totals.assets);assert.equal(next.totals.profit,0);assert.equal(next.totals.balanceDifference,0);assert.equal(all.totals.assets,before.totals.assets);assert.equal(all.totals.revenue,before.totals.revenue);assert.equal(all.totals.balanceDifference,0);
 assert.equal(next.scope.positionBasis,'cumulative-authorized-postings');assert(next.scope.positionFrom<'2027-09-01');assert(next.journals.every(j=>j.sourceType!=='yearOpening292'));
});
test('missing legacy postings remain exceptions and never become inferred balances',()=>{
 const d=fixture();d.v12.journalEntries=[];d.v12.journalLines=[];d.financialAccounts[0].openingBalance=200;d.financialAccounts[0].openingDate='2026-09-01';
 A.saveAsset(d,d.users[0],{code:'AS737',name:'Actual registered asset',acquisitionDate:'2026-09-01',cost:500,salvageValue:0,usefulLifeMonths:12});
 const before=JSON.stringify(d),r=report(d);assert.deepEqual([r.totals.assets,r.totals.revenue,r.totals.profit],[0,0,0]);assert.equal(r.complete,false);
 for(const code of ['UNPOSTED_INVOICE','UNPOSTED_PURCHASE','UNPOSTED_VOUCHER','UNPOSTED_FUND_OPENING','UNLINKED_ASSET_POSTING'])assert(r.issues.some(i=>i.code===code),code);assert.equal(JSON.stringify(d),before);
});
test('account consolidation never changes journal account identities or deletes their chart records',()=>{
 const d=empty();d.v12.accounts.push({id:'HISTORIC-REVENUE737',code:'HIST737',name:'Historic configured tuition',type:'revenue',level:5,posting:true,active:true});
 post(d,[{accountId:'1103-AR',studentId:'S1',debit:100},{accountId:'HISTORIC-REVENUE737',studentId:'S1',credit:100}]);d.v12.accounts.find(a=>a.id==='HISTORIC-REVENUE737').code='4101';const entries=structuredClone(d.v12.journalEntries),lines=structuredClone(d.v12.journalLines);
 const merge=A.consolidateAccounts(d);A.init(d);L.init(d);assert(merge.protectedCodes737.includes('4101'));assert(d.v12.accounts.some(a=>a.id==='HISTORIC-REVENUE737'));assert.deepEqual(d.v12.journalEntries,entries);assert.deepEqual(d.v12.journalLines,lines);
 const r=report(d);assert.equal(r.totals.revenue,100);assert(r.issues.some(i=>i.code==='DUPLICATE_ACCOUNT_CODE'));
});
test('a corrupt account mapping and an empty posted journal cannot produce a complete manager report',()=>{
 const d=fixture();d.v12.accounts=d.v12.accounts.filter(a=>a.id!=='4101-FEES');d.v12.journalEntries.push({id:'EMPTY737',date:'2026-11-01',yearId:1,status:'posted',sourceType:'manualJournal',sourceId:'EMPTY737'});
 const r=report(d);for(const code of ['MISSING_ACCOUNT','MISSING_FEE_ACCOUNT','INCOMPLETE_JOURNAL'])assert(r.issues.some(i=>i.code===code),code);assert.equal(r.complete,false);assert.equal(r.balanced,false);
});
function scoped(){const d=empty();d.v12.branches250=[{id:'B1',active:true},{id:'B2',active:true}];for(const [branch,amount]of [['B1',100],['B2',900]])post(d,[{accountId:'1103-AR',studentId:branch==='B1'?'S1':'S2',branchId:branch,debit:amount},{accountId:'4101-FEES',branchId:branch,credit:amount}],{description:branch+' source'});return d;}
const scopedUser=()=>({id:'READ737',role:'customFinance737',active:true,roleTemplatePermissions:{finance:{view:true}},roleTemplateScope:{branchMode:'selected',branchIds:['B1'],academicYearMode:'selected',academicYearIds:['1'],financialYearMode:'all',dataScope:'school',dataTypes:['financial']}});
test('a selected-branch role without user.branchId only receives allowed branch values and journal lines',()=>{
 const d=scoped(),u=scopedUser(),r=report(d,filter,u);assert.equal(r.totals.revenue,100);assert.equal(r.journals.length,1);assert(r.journals.every(j=>j.lines.every(l=>l.branchId==='B1')));assert(!JSON.stringify(r).includes('B2 source'));
 assert.throws(()=>report(d,{...filter,branchId:'B2'},u),/نطاق/);assert.equal(JSON.stringify(d).includes('READ737'),false);
});
test('role year and financial data scopes apply to totals and unposted-source diagnostics',()=>{
 const d=scoped(),u=scopedUser();d.invoices.push({id:'FOREIGN-GAP737',studentId:'S2',branchId:'B2',yearId:1,status:'posted',date:'2026-10-25',total:999});
 post(d,[{accountId:'1103-AR',studentId:'S1',branchId:'B1',debit:200},{accountId:'4101-FEES',branchId:'B1',credit:200}],{date:'2027-10-25',yearId:2});
 const r=report(d,{yearId:'*',from:'2026-09-01',to:'2028-08-31'},u);assert.equal(r.totals.revenue,100);assert(!r.issues.some(i=>i.id==='FOREIGN-GAP737'));assert(r.journals.every(j=>String(j.yearId)==='1'));
 assert.throws(()=>report(d,filter,{...u,roleTemplateScope:{...u.roleTemplateScope,dataTypes:['academic']}}),/البيانات المالية/);
});
test('unattributed shared journal lines are excluded from a restricted branch with a non-identifying warning',()=>{
 const d=scoped(),u=scopedUser();post(d,[{accountId:'5102-GENERAL',debit:777},{accountId:'2104-ACCRUED534',credit:777}],{description:'SECRET-OUTSIDE-BRANCH'});
 const r=report(d,filter,u);assert.equal(r.totals.expenses,0);assert(r.issues.some(i=>i.code==='UNSCOPED_BRANCH_JOURNALS'));assert(!JSON.stringify(r).includes('SECRET-OUTSIDE-BRANCH'));
});
test('view permission, disabled sessions and school boundaries are enforced before reading accounting data',()=>{
 const d=fixture();assert.throws(()=>report(d,filter,{id:'S1',role:'student',active:true}),/صلاحية/);assert.throws(()=>report(d,filter,{...d.users[0],active:false}),/صلاحية/);assert.throws(()=>report(d,filter,{...d.users[0],schoolId:'OTHER-SCHOOL'}),/المدرسة/);
});
test('missing historic book cost stays visible when the invoice is cancelled after the report end date',()=>{
 const {books737}=require('./activity-fixtures.cjs'),f=books737();f.purchase();f.db.schoolBooks.push({id:'UNKNOWN737',name:'Unknown historical cost book',classId:'C1',subjectId:'SUB1',price:500,active:true});
 const invoice=f.bill({items:[{type:'book',bookId:'UNKNOWN737',warehouseId:'W1',quantity:1,unitPrice:500}]});f.ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:['2026-12-10T02:00:00.000Z']));}static now(){return Date.parse('2026-12-10T02:00:00.000Z');}};f.step(()=>f.E.returnStudentInvoice(f.db,f.actor,invoice.id,'Synthetic later return of unknown-cost book'));
 const r=report(f.db,{yearId:f.db.settings.academicYearId,from:'2026-11-01',to:'2026-11-30'},f.actor);assert.equal(r.totals.revenue,500);assert.equal(r.activities.find(a=>a.key==='books').complete,false);assert(r.issues.some(i=>i.code==='UNKNOWN_BOOK_COST'&&i.id===invoice.id));assert.equal(r.complete,false);
});
test('a year-limited role gets no earlier values and is told cumulative position lacks that history',()=>{
 const d=scoped(),u=scopedUser();u.roleTemplateScope.academicYearIds=['2'];post(d,[{accountId:'1103-AR',studentId:'S1',branchId:'B1',debit:200},{accountId:'4101-FEES',branchId:'B1',credit:200}],{date:'2027-10-25',yearId:2});
 const r=report(d,{yearId:2,from:'2027-09-01',to:'2028-08-31'},u);assert.deepEqual([r.totals.assets,r.totals.revenue],[200,200]);assert(r.journals.every(j=>String(j.yearId)==='2'));assert(r.issues.some(i=>i.code==='POSITION_HISTORY_RESTRICTED'));assert.equal(r.complete,false);
});
test('a cost journal assigned outside the allowed branch cannot prove the visible book margin',()=>{
 const {books737}=require('./activity-fixtures.cjs'),f=books737();f.db.classes[0].branchId='B1';f.db.schoolWarehouses[0].branchId='B1';f.purchase();const invoice=f.bill(),cost=f.db.v12.journalEntries.find(j=>j.sourceType==='bookCost');
 cost.branchId='B2';for(const l of f.db.v12.journalLines.filter(l=>l.journalId===cost.id))l.branchId='B2';
 const r=report(f.db,{yearId:1,from:'2026-11-01',to:'2026-11-30',branchId:'B1'},f.actor);assert.equal(r.totals.revenue,500);assert.equal(r.totals.expenses,0);assert.equal(r.complete,false);assert.equal(r.activities.find(a=>a.key==='books').complete,false);assert(r.issues.some(i=>i.id===invoice.id&&i.code==='MISSING_BOOK_COST_POSTING'));assert(r.issues.some(i=>i.id===invoice.id&&i.code==='BOOK_COST_SCOPE_MISMATCH'));assert(!r.journals.some(j=>j.id===cost.id));
});
test('standalone legacy money rows without a voucher or actual journal stay excluded and visibly incomplete',()=>{
 const d=empty();d.expenses.push({id:'LEGACY-EXP737',date:'2026-10-25',yearId:1,amount:23,financialAccountId:'CASH1',status:'posted'});d.payments.push({id:'LEGACY-PAY737',date:'2026-10-25',yearId:1,amount:7,financialAccountId:'CASH1',studentId:'S1',status:'posted'});
 const before=JSON.stringify(d),r=report(d);assert.equal(r.totals.revenue,0);assert.equal(r.totals.expenses,0);assert.equal(r.totals.cash,0);assert.equal(r.issues.filter(i=>i.code==='UNPOSTED_LEGACY_MOVEMENT').length,2);assert.equal(r.complete,false);assert.equal(JSON.stringify(d),before);
});
test('737 book margin proof rounds each frozen cost line exactly like the actual posting and ignores absent legacy cost fields',()=>{
 const d=empty(),invoice={id:'FRACTION737',studentId:'S1',date:'2026-10-25',yearId:1,currency:'YER',status:'posted',accountingVersion737:737,total:12,items:Array.from({length:4},(_,i)=>({type:'book',bookId:'ROUND-'+i,warehouseId:'W1',quantity:3,unitPrice:1,revenueAccountId:'4102-BOOKS',bookCost737:{version:737,known:true,baseCurrency:'YER',unitCost:0.005,sourceCurrency:'YER',exchangeRate:1}}))};d.invoices.push(invoice);F.postInvoiceJournal(d,d.users[0],invoice);
 const cost=d.v12.journalEntries.find(j=>j.sourceType==='bookCost'),r=A.profitComparison524(d,filter);assert.equal(cost.total,0.08);assert.equal(r.accrual.bookCostOfSales,0.08);assert.equal(r.accrual.bookMarginProof547.verified,true);assert.equal(r.accrual.bookProfit,11.92);assert.equal(report(d).activities.find(a=>a.key==='books').complete,true);
});
test('missing earlier receipt and recurring liability remain visible in a later cumulative position',()=>{
 const d=fixture(),receipt=d.financialVouchers[0],jid=d.v12.journalEntries.find(j=>j.sourceType===receipt.journalSourceType&&j.sourceId===receipt.journalSourceId).id;d.v12.journalEntries=d.v12.journalEntries.filter(j=>j.id!==jid);d.v12.journalLines=d.v12.journalLines.filter(l=>l.journalId!==jid);d.recurringObligations534=[{id:'OLD-RENT737',kind:'rent',active:true}];d.recurringDues534=[{id:'OLD-DUE737',obligationId:'OLD-RENT737',dueDate:'2026-10-01',amountCents:2500,status:'scheduled'}];
 const r=report(d,{yearId:1,from:'2026-11-01',to:'2026-11-30'});assert.equal(r.totals.cash,0);assert.equal(r.totals.profit,0);assert(r.issues.some(i=>i.code==='UNPOSTED_VOUCHER'&&i.id===receipt.id));assert(r.issues.some(i=>i.code==='UNPOSTED_OBLIGATION'&&i.id==='OLD-DUE737'));assert.equal(r.complete,false);
});
