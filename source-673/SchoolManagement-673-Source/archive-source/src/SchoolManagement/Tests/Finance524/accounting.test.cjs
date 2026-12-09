'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../../Resources/Raw/accounting-v56-core.js'),F=require('../../Resources/Raw/finance-core.js'),L=require('../../Resources/Raw/ledger250-core.js'),Y=require('../Sync445/year-fixture.cjs'),C=require('../FinanceCorrection490/cases.cjs'),P=require('../../Resources/Raw/payroll-v57-core.js');
const copy=structuredClone;
const period={from:'2026-09-01',to:'2027-08-31',yearId:1};
test('uncollected invoices are accrual revenue, never cash profit or supplier cash expense',()=>{
 const d=Y.fixture(),before=JSON.stringify(d),s=A.statements(d,period);
 assert.equal(s.totals.revenue,1000);assert.equal(s.cashTotals.revenue,400);assert.equal(s.cashTotals.profit,400);assert.equal(s.cashTotals.purchaseExpense,0);assert.equal(s.position.receivables,600);assert.equal(JSON.stringify(d),before);
 const totals=F.unifiedTotals(d,period);assert.equal(totals.profitLoss,400);assert.equal(totals.accrualProfit,1000);assert.equal(totals.cashExpenses,0);
});
for(const [kind,expected]of [['lower',300],['increase',600],['bank',300],['chain',250],['cancel',0],['allocation',700],['fx',1450],['mixed-cancel',300]])test('cash uses original journals and reversals exactly once: '+kind,()=>{
 const d=C.build(kind).after,before=JSON.stringify(d),s=A.statements(d,{to:'2026-12-31'});assert.equal(s.cashTotals.revenue,expected);assert.equal(JSON.stringify(d),before);assert.equal(s.difference,0);
});
test('receipt period, academic year and realised exchange rate remain frozen',()=>{
 const d=C.build('fx').after;d.currencies.push({id:'USD',code:'USD',rate:999,active:true});
 assert.equal(A.cashTotals524(d,{from:'2026-10-25',to:'2026-10-25',yearId:1}).revenue,1450);
 assert.equal(A.cashTotals524(d,{from:'2026-11-01',to:'2026-11-30',yearId:1}).revenue,0);
 assert.equal(A.cashTotals524(d,{yearId:2}).revenue,0);
});
test('capital, transfers, loans, staff advances and asset payments do not create cash profit',()=>{
 const d=Y.fixture(),u=d.users[0],before=A.cashTotals524(d,period);d.financialAccounts.push({id:'BANK524',type:'bank',currency:'YER',active:true});
 const post=(other,receipt,amount)=>A.postJournal(d,u,{date:'2026-11-01',lines:[{accountId:'1101-CASH',financialAccountId:'CASH1',debit:receipt?amount:0,credit:receipt?0:amount},{accountId:other,debit:receipt?0:amount,credit:receipt?amount:0}]});
 L.accountSave(d,u,{code:'2399',name:'Synthetic loan',parentId:d.v12.accounts.find(a=>a.id==='2101-AP').parentId});const loan=d.v12.accounts.find(a=>a.code==='2399');post('3101-CAPITAL',true,300);post(loan.id,true,200);post('1105-ADVANCES',false,50);post('1301-ASSETS',false,75);
 A.postJournal(d,u,{date:'2026-11-01',lines:[{accountId:'1102-BANK',financialAccountId:'BANK524',debit:100},{accountId:'1101-CASH',financialAccountId:'CASH1',credit:100}]});
 const after=A.cashTotals524(d,period);assert.equal(after.revenue,before.revenue);assert.equal(after.profit,before.profit);
 assert.equal(after.purchaseExpense,0);assert.equal(after.excludedNet,375);
});
test('manual mixed financing and operating cash splits by the actual counterpart accounts',()=>{
 const d=Y.fixture();A.postJournal(d,d.users[0],{date:'2026-11-01',lines:[{accountId:'1101-CASH',financialAccountId:'CASH1',debit:1000},{accountId:'3101-CAPITAL',credit:900},{accountId:'4103-OTHER',credit:100}]});
 const s=A.cashTotals524(d,period);assert.equal(s.revenue,500);assert.equal(s.otherRevenue,100);assert.equal(s.excludedNet,900);
});
test('salary commitment follows the selected year roster and teaching months without losing historical pay',()=>{
 const d=Y.fixture();d.staff=[{id:'T1',salary:80000,active:true},{id:'T2',salary:90000,active:true},{id:'T3',salary:30000,active:false}];d.staffYears=[{id:'SY1',staffId:'T1',yearId:1,active:true},{id:'SY3',staffId:'T3',yearId:1,active:true}];
 const before=JSON.stringify(d),t=F.salaryCommitment524(d,{yearId:1,month:'2026-11'});assert.equal(t.salaryCommitment,80000);assert.equal(t.salariedStaffCount,1);assert.equal(JSON.stringify(d),before);
 d.staff[0].salarySchedules=[{month:'2026-11',baseSalary:85000,allowance:5000,bonus:0,deduction:1000}];assert.equal(F.salaryCommitment524(d,{yearId:1,month:'2026-11'}).salaryCommitment,85000);assert.equal(F.salaryCommitment524(d,{yearId:1,month:'2026-11'}).salaryNetCommitment,89000);
 d.staff[0].salaryAccrualPolicies435=[{yearId:1,months:['2026-09']}];assert.equal(F.salaryCommitment524(d,{yearId:1,month:'2026-11'}).salaryCommitment,0);
 d.staffYears=[];assert.equal(F.salaryCommitment524(d,{yearId:1,month:'2026-11'}).salariedStaffCount,0);
 delete d.staffYears;delete d.staff[0].salaryAccrualPolicies435;assert.equal(F.salaryCommitment524(d,{yearId:1,month:'2026-11'}).salariedStaffCount,2);
 assert.equal(P.yearStaffEligible465(d,d.staff[0],1),true);
});
test('trial opening, movement and closing debit/credit totals reconcile with every ledger account',()=>{
 const d=C.build('allocation').after,t=L.trial(copy(d),{from:'2026-11-01',to:'2026-12-31'});
 for(const [left,right]of [['openingDebit','openingCredit'],['debit','credit'],['closingDebit','closingCredit']])assert.equal(t.totals[left],t.totals[right]);assert.equal(t.balanced,true);
 for(const row of t.rows){const l=L.ledger(copy(d),{accountId:row.id,from:'2026-11-01',to:'2026-12-31'});assert.equal(Math.round(l.opening*100),row.openingCents);assert.equal(Math.round(l.closing*100),row.closingCents);}
});
test('posting to group accounts is refused and corrupt historical posting remains visible in review',()=>{
 const d=Y.fixture(),group=d.v12.accounts.find(a=>a.level===1),before=JSON.stringify(d);
 assert.throws(()=>A.postJournal(d,d.users[0],{date:'2026-11-01',lines:[{accountId:group.id,debit:10},{accountId:'4103-OTHER',credit:10}]}),/الرتبة الخامسة/);assert.equal(JSON.stringify(d),before);
 d.v12.journalLines.find(l=>l.accountId==='1103-AR').accountId=group.id;const t=L.trial(d,period);assert.equal(t.balanced,false);assert(t.diagnostics.some(s=>s.includes('حساب تجميعي')));
});
test('annual managed opening does not duplicate the full-school cash ledger or trial balance',()=>{
 const d=Y.fixture(),before=L.ledger(copy(d),{accountId:'1101-CASH',to:'2028-08-31'});Y.close(d);
 const after=L.ledger(copy(d),{accountId:'1101-CASH',to:'2028-08-31'});assert.equal(after.closing,before.closing);assert.equal(after.closing,400);
 const trial=L.trial(copy(d),{to:'2028-08-31'});assert.equal(trial.rows.find(a=>a.id==='1101-CASH').closingCents,40000);assert.equal(trial.totals.debit,trial.totals.credit);
 assert.equal(A.cashTotals524(d,{to:'2028-08-31'}).revenue,400);assert.equal(A.cashTotals524(d,{yearId:2,to:'2028-08-31'}).revenue,0);
});
test('cash purchasing expense follows the supplier payment and its reversal rather than the invoice total',()=>{
 const d=Y.fixture(),u=d.users[0];F.post(d,u,{id:'PAY524',number:'QA-PAY524',date:'2026-11-01',type:'payment',purchaseId:'P445',accountId:'CASH1',method:'cash',amount:100,currency:'YER',exchangeRate:1,description:'Synthetic supplier payment524'});
 const paid=A.statements(d,{to:'2026-12-31'});assert.equal(paid.cashTotals.purchaseExpense,100);assert.equal(paid.cashTotals.profit,300);assert.equal(paid.totals.expenses,0);
 F.cancel(d,u,'PAY524');assert.equal(A.cashTotals524(d,{to:'2026-12-31'}).purchaseExpense,0);assert.equal(A.cashTotals524(d,{to:'2026-12-31'}).profit,400);
});
module.exports={period};
