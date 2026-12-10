'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../../Resources/Raw/accounting-v56-core.js'),L=require('../../Resources/Raw/ledger250-core.js');
const C=require('../FinanceCorrection490/cases.cjs');
const H=require('../Sync445/financial-management-fixture.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
function expected(d){const b=L.trial(copy(d),{to:'2026-12-31'}),sum=type=>b.rows.filter(a=>a.type===type).reduce((s,a)=>s+a.closingCents,0)/100;return {b,revenue:-sum('revenue'),expenses:sum('expense'),assets:sum('asset')+sum('contraAsset'),liabilities:-sum('liability'),equity:-sum('equity')-sum('revenue')-sum('expense')};}
for(const name of ['lower','increase','bank','fx','allocation','purchase','multiple','chain','interleaved','subsequent','mixed-cancel','older-open-year','cancel'])test('canonical '+name+' statements agree with posted trial and preserve history',()=>{
 const d=C.build(name).after,history=JSON.stringify(d),e=expected(d),s=A.statements(d,{to:'2026-12-31'});
 assert.equal(s.totals.revenue,e.revenue);assert.equal(s.totals.expenses,e.expenses);assert.equal(s.totalAssets,e.assets);assert.equal(s.liabilities,e.liabilities);assert.equal(s.equity,e.equity);assert.equal(s.difference,0);assert.equal(JSON.stringify(d),history);
});
test('balance position keeps earlier receivables while current period profit is zero',()=>{
 const e=H.environment(),{data:d}=H.sample(e),s=A.statements(d,{from:'2026-11-01',to:'2026-11-08',yearId:'Y1'});
 assert.equal(s.totals.revenue,0);assert.equal(s.position.receivables,10);assert.equal(s.totalAssets,2010);assert.equal(s.equity,2010);
});
test('legacy expense and receipt are included once alongside their voucher mirrors',()=>{
 const e=H.environment(),{data:d}=H.sample(e);d.expenses=[{id:'E-OLD',amount:23,date:'2026-10-26',accountId:'CASH',yearId:'Y1'}];d.payments=[{id:'P-OLD',amount:7,date:'2026-10-26',accountId:'CASH',yearId:'Y1'}];
 let s=A.statements(d,{to:'2026-12-31'});assert.equal(s.totals.otherExpense,23);assert.equal(s.totals.otherRevenue,7);assert.equal(s.cash,1984);assert.equal(s.difference,0);
 d.financialVouchers=[{...d.expenses[0],id:'V-OLD',type:'payment',journalSourceId:'E-OLD',journalSourceType:'expense'}];d.expenses[0].voucherId='V-OLD';s=A.statements(d,{to:'2026-12-31'});assert.equal(s.totals.otherExpense,23);assert.equal(s.cash,1984);
});
test('reports include a partner contribution without recording revenue or writing chart initialization',()=>{
 const e=H.environment(),{data:d,actor:u}=H.sample(e),ledger=e.context.SchoolLedger250,partner=ledger.partnerSave(d,u,{name:'Synthetic owner'});ledger.contribute(d,u,{partnerId:partner.id,financialAccountId:'CASH',amount:50,currency:'YER',date:'2026-10-26'});
 const before=JSON.stringify(d),s=A.statements(d,{to:'2026-12-31'});assert.equal(s.cash,2050);assert.equal(s.equity,2060);assert.equal(s.totals.revenue,10);assert.equal(s.difference,0);assert.equal(JSON.stringify(d),before);
});
test('unposted asset registry does not hide funding differences or double count posted depreciation',()=>{
 const e=H.environment(),{data:d,actor:u}=H.sample(e);d.schoolAssets=[{id:'ASSET',name:'Synthetic asset',cost:1200,usefulLifeMonths:12,acquisitionDate:'2026-01-01',active:true}];
 let s=A.statements(d,{to:'2026-01-31'});assert.equal(s.fixedCost,1200);assert(s.diagnostics.some(x=>x.code==='BALANCE_DIFFERENCE'));
 A.postJournal(d,u,{date:'2026-01-01',description:'Synthetic funded asset',lines:[{accountId:'1301-ASSETS',debit:1200},{accountId:'3101-CAPITAL',credit:1200}]});A.postJournal(d,u,{date:'2026-01-31',description:'Synthetic depreciation',lines:[{accountId:'5201-DEPRECIATION',debit:100},{accountId:'1391-DEPRECIATION',credit:100}]});s=A.statements(d,{to:'2026-01-31'});assert.equal(s.fixedCost,1200);assert.equal(s.depreciation,100);assert.equal(s.totals.expenses,100);assert.equal(s.difference,0);
});
test('closing and carrying a year does not double school assets or erase retained profit',()=>{
 const Q=require('../Sync445/year-fixture.cjs'),d=Q.fixture(),before=A.statements(d,{to:'2028-08-31'});Q.close(d);const history=JSON.stringify(d),after=A.statements(d,{to:'2028-08-31',yearId:2});
 for(const field of ['cash','inventory','totalAssets','liabilities','equity','difference'])assert.equal(after[field],before[field],field);
 assert.equal(after.position.receivables,600);assert.equal(after.totals.profit,0);assert.equal(JSON.stringify(d),history);
});
