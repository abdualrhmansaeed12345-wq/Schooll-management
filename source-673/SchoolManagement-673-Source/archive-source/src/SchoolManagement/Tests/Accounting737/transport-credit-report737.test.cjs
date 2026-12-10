'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {finance}=require('../Transport709/finance-fixture.cjs');
const filter={yearId:'Y1',from:'2026-10-01',to:'2026-10-31'};
function fixture(){const f=finance('owned');for(const fund of f.db.financialAccounts)fund.openingBalance=0;return f;}
const report=(f,scope=filter,user=f.actor)=>f.ctx.SchoolAccountingV56Core.managerSummary737(f.db,scope,user);
const activity=(r,key)=>r.activities.find(a=>a.key===key);
function credit(f,patch={}){
 const a=f.db.transportAssignments[0];
 return f.ctx.SchoolTransportManagement292Core.changeAssignment(f.db,f.actor,a.id,{transportCreditVersion737:737,creditId:'CREDIT-REPORT737',at:'2026-10-29T01:00:00.000Z',date:'2026-10-29',routeId:a.routeId,busId:a.busId,fee:2000,reason:'Synthetic transport fare reduction',isOnline:true,...patch}).adjustment;
}
function freeze(value){if(value&&typeof value==='object'){Object.freeze(value);for(const v of Object.values(value))freeze(v);}return value;}
test('the real transport reduction debits transport revenue only and reconciles the student receivable without a cash refund',()=>{
 const f=fixture(),before=report(f),memo=credit(f),snapshot=JSON.stringify(f.db);freeze(f.db);const r=report(f);
 assert.deepEqual([before.totals.revenue,r.totals.revenue,r.totals.expenses,r.totals.profit],[5000,4000,300,3700]);
 assert.deepEqual([activity(r,'tuition').revenue,activity(r,'transport').revenue,activity(r,'transport').expenses,activity(r,'transport').margin],[2000,2000,300,1700]);
 assert.deepEqual([r.totals.receivable,r.totals.payable,r.totals.cash,r.totals.balanceDifference],[1500,0,2200,0]);assert.equal(f.ctx.SchoolFinanceCore.remaining(f.db.invoices[0]),1500);
 assert.equal(memo.appliedAmount737,1000);assert.equal(memo.retainedAmount737,0);assert.equal(r.complete,true);assert.equal(activity(r,'transport').complete,true);assert.equal(JSON.stringify(f.db),snapshot);
});
test('a fully paid invoice leaves a real credit liability and does not invent a cash payment',()=>{
 const f=fixture();f.ctx.SchoolFinanceCore.post(f.db,f.actor,{id:'PAID-REPORT737',number:'PAID-REPORT737',type:'receipt',invoiceId:f.invoice.id,accountId:'CASH512',paymentMethod:'cash',date:'2026-10-29',amount:2500});
 const memo=credit(f),r=report(f);
 assert.deepEqual([memo.appliedAmount737,memo.retainedAmount737,memo.applicationId],[0,1000,'']);
 assert.deepEqual([r.totals.revenue,r.totals.studentReceivableNet,r.totals.receivable,r.totals.payable,r.totals.cash],[4000,-1000,0,1000,4700]);assert.equal(r.totals.balanceDifference,0);assert.equal(r.complete,true);
 assert.equal(r.parties.find(p=>p.partyType==='student'&&p.partyId==='S1').payable,1000);assert.equal(activity(r,'transport').margin,1700);
});
test('a later posted reduction leaves the prior period intact and appears on its real posting date',()=>{
 const f=fixture();credit(f,{date:'2026-11-10',at:'2026-11-10T01:00:00.000Z'});
 const october=report(f),november=report(f,{...filter,from:'2026-11-01',to:'2026-11-30'});
 assert.deepEqual([october.totals.revenue,october.totals.receivable,activity(october,'transport').revenue],[5000,2500,3000]);
 assert.deepEqual([november.totals.revenue,november.totals.profit,november.totals.receivable,november.totals.cashMovement,activity(november,'transport').revenue,activity(november,'tuition').revenue],[-1000,-1000,1500,0,-1000,0]);
 assert.equal(october.issues.some(i=>i.code==='UNPOSTED_TRANSPORT_CREDIT'),false);assert.equal(november.issues.some(i=>i.code==='UNPOSTED_TRANSPORT_CREDIT'),false);
});
test('legacy labels, mismatched source metadata and missing initial credit applications never prove a completed transport balance',()=>{
 for(const mutate of [
  (f,m)=>{delete m.transportCreditVersion737;},
  (f,m)=>{f.db.v12.journalEntries.find(j=>j.id===m.journalId).transportCredit737.invoiceId='OTHER-INVOICE';},
  (f,m)=>{f.db.v12.studentCreditApplications326=[];},
  (f,m)=>{const line=f.db.v12.journalLines.find(l=>l.journalId===m.journalId&&l.debit>0);line.accountId=line.accountId==='4103-OTHER'?'4101-FEES':'4103-OTHER';}
 ]){
  const f=fixture(),memo=credit(f);mutate(f,memo);const before=JSON.stringify(f.db),r=report(f);
  assert.equal(r.totals.revenue,4000,'actual journal values remain visible');assert.equal(r.totals.cash,2200);assert(r.issues.some(i=>i.code==='UNPOSTED_TRANSPORT_CREDIT'&&i.id===memo.id));assert.equal(r.complete,false);assert.equal(activity(r,'transport').complete,false);assert.equal(JSON.stringify(f.db),before);
 }
});
test('a credit journal hidden by branch permissions cannot certify the visible memo or leak its hidden branch',()=>{
 const f=fixture();f.db.v12.branches250=[{id:'BR1',active:true},{id:'BR2',active:true}];
 for(const key of ['invoices','classes','students','transportAssignments','financialAccounts','financialVouchers','expenses','payments'])for(const row of f.db[key]||[])row.branchId='BR1';
 for(const row of f.db.v12.journalLines)row.branchId='BR1';
 const memo=credit(f);for(const line of f.db.v12.journalLines.filter(l=>l.journalId===memo.journalId))line.branchId='BR2';
 const user={id:'SCOPED-CREDIT737',role:'customFinance737',active:true,roleTemplatePermissions:{finance:{view:true}},roleTemplateScope:{branchMode:'selected',branchIds:['BR1'],academicYearMode:'selected',academicYearIds:['Y1'],financialYearMode:'all',dataScope:'school',dataTypes:['financial']}};
 const r=report(f,{...filter,branchId:'BR1'},user);
 assert.deepEqual([r.totals.revenue,r.totals.receivable],[5000,2500]);assert(r.issues.some(i=>i.code==='UNPOSTED_TRANSPORT_CREDIT'&&i.id===memo.id));assert.equal(activity(r,'transport').complete,false);assert.equal(JSON.stringify(r).includes('BR2'),false);assert.equal(r.journals.some(j=>j.id===memo.journalId),false);
});
