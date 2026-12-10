'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../../Resources/Raw/accounting-v56-core.js');
const R=require('../Update534/fixture.cjs');
const H=require('../Sync445/financial-management-fixture.cjs');
const summary=(d,filter={})=>A.managerSummary737(d,{yearId:d.settings.academicYearId,from:'2026-11-01',to:'2026-11-30',...filter},d.users[0]);
const account=(s,id)=>s.accounts.find(a=>a.id===id)?.balance||0;

test('737 director ledger reconciles real prepaid rent, recognized expense and payable without counting cash payment as another expense',()=>{
 const d=R.fixture(),before=summary(d);
 R.define(d);R.schedule(d);R.pay(d,[['2026-11',200000],['2026-12',200000],['2027-01',200000]]);
 const paid=summary(d);assert.equal(paid.totals.profit,before.totals.profit);assert.equal(account(paid,'1106-PREPAID534')-account(before,'1106-PREPAID534'),600000);
 R.recognize(d);
 const text=JSON.stringify(d),after=summary(d);
 assert.equal(after.totals.expenses-before.totals.expenses,200000);assert.equal(after.totals.profit-before.totals.profit,-200000);
 assert.equal(account(after,'1106-PREPAID534')-account(before,'1106-PREPAID534'),400000);
 assert.equal(account(after,'2104-ACCRUED534')-account(before,'2104-ACCRUED534'),0);
 assert.equal(after.totals.cash-before.totals.cash,-600000);assert.equal(after.totals.balanceDifference,0);
 assert.equal(JSON.stringify(d),text,'director read leaves invoices, obligations and audit unchanged');
});
test('737 advance payment cancellation and recognition reversal restore original director balances through actual guarded commands',()=>{
 const d=R.fixture(),before=summary(d);R.define(d);R.schedule(d);
 const payment=R.pay(d,[['2026-11',200000]]).value;R.recognize(d);
 R.run(d,'unrecognize',{dueId:'RENT534:2026-11',reason:'Synthetic accounting review'});
 R.run(d,'cancelPayment',{paymentId:payment.id,reason:'Synthetic reverse approved payment'});
 const after=summary(d);
 for(const key of ['profit','expenses','cash','assets','liabilities','balanceDifference'])assert.equal(after.totals[key],before.totals[key],key);
 assert(d.recurringDues534.find(r=>r.id==='RENT534:2026-11').recognitionHistory.length>0,'recognition correction keeps its history');
 assert(d.recurringPayments534.find(r=>r.id===payment.id).cancelledAt,'cancelled payment remains in its original collection');
});
test('737 owner capital and a loan increase cash without revenue; loan settlement does not duplicate expense',()=>{
 const e=H.environment(),{data:d,actor}=H.sample(e);d.invoices=[];for(const a of d.financialAccounts)a.openingBalance=0;
 const post=(date,description,lines)=>e.A.postJournal(d,actor,{date,yearId:'Y1',description,lines});
 post('2026-11-01','Synthetic owner contribution',[{accountId:'1101-CASH',financialAccountId:'CASH',debit:1000},{accountId:'3101-CAPITAL',credit:1000}]);
 post('2026-11-02','Synthetic school loan',[{accountId:'1101-CASH',financialAccountId:'CASH',debit:500},{accountId:'2104-ACCRUED534',credit:500}]);
 post('2026-11-03','Synthetic general expense',[{accountId:'5102-GENERAL',debit:100},{accountId:'1101-CASH',financialAccountId:'CASH',credit:100}]);
 post('2026-11-04','Synthetic loan repayment',[{accountId:'2104-ACCRUED534',debit:200},{accountId:'1101-CASH',financialAccountId:'CASH',credit:200}]);
 const s=A.managerSummary737(d,{yearId:'Y1',from:'2026-11-01',to:'2026-11-30'},actor);
 assert.deepEqual([s.totals.revenue,s.totals.expenses,s.totals.profit,s.totals.cash,s.totals.liabilities,s.totals.equity,s.totals.balanceDifference],[0,100,-100,1200,300,900,0]);
});
test('737 different pupils debit and credit balances stay separate in amounts due to and from school',()=>{
 const e=H.environment(),{data:d,actor}=H.sample(e);d.invoices=[];for(const a of d.financialAccounts)a.openingBalance=0;
 d.students.push({id:'S2',name:'Synthetic credit pupil',classId:'C1',active:true});
 e.A.postJournal(d,actor,{date:'2026-11-01',yearId:'Y1',description:'Synthetic pupil debit',lines:[{accountId:'1103-AR',studentId:'S1',debit:100},{accountId:'4101-FEES',credit:100}]});
 e.A.postJournal(d,actor,{date:'2026-11-02',yearId:'Y1',description:'Synthetic pupil credit balance',lines:[{accountId:'1101-CASH',financialAccountId:'CASH',debit:40},{accountId:'1103-AR',studentId:'S2',credit:40}]});
 const s=A.managerSummary737(d,{yearId:'Y1',from:'2026-11-01',to:'2026-11-30'},actor);
 assert.equal(s.totals.studentReceivableNet,60);assert.equal(s.totals.receivable,100);assert.equal(s.totals.payable,40);
 const credit=s.parties.find(p=>p.partyType==='student'&&p.partyId==='S2');assert.equal(credit.balance,-40);assert.equal(credit.payable,40);assert.equal(s.totals.balanceDifference,0);
});
