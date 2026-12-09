require('node:test')('transit, cash reconciliation and approved partner settlement',()=>{
const root=require('node:path').resolve(__dirname,'../..'),Q=require(root+'/Tests/Update534/fixture.cjs'),L=require(root+'/Resources/Raw/ledger250-core.js'),F=require(root+'/Resources/Raw/finance-core.js'),A=require(root+'/Resources/Raw/accounting-v56-core.js'),assert=require('node:assert/strict');
let d=Q.fixture(),u=d.users[0],date='2026-11-21'; d.financialAccounts[0].openingBalance=150000;
d.financialAccounts.push({id:'HQ702',name:'صندوق الإدارة',type:'cash',active:true,currency:'YER',openingBalance:0});
const bal=()=>[F.balance(d,'CASH1'),F.balance(d,'HQ702'),A.statements(d,{to:date}).totals.profit];
const before=bal(),s=L.supplyAdmin(d,u,{financialAccountId:'CASH1',amount:40000,currency:'YER',date});
const mid=bal(); L.post(d,u,{date,number:'HQ-RECEIVE-702',description:'استلام التوريد',reference:s.number,lines:[{accountId:'1101-CASH',financialAccountId:'HQ702',debit:40000},{accountId:'1201-HQ-CURRENT',credit:40000}]});const end=bal();console.log('supply',before,mid,end);assert.deepEqual(end.map((v,i)=>v-before[i]),[-40000,40000,0]);
d=Q.fixture();u=d.users[0];const l=L.init(d),a=L.partnerSave(d,u,{name:'شريك أول'}),b=L.partnerSave(d,u,{name:'شريك ثان'});
for(const [p,amount] of [[a,60000],[b,40000]])L.contribute(d,u,{partnerId:p.id,financialAccountId:'CASH1',amount,date:'2026-10-01'});
// Seed the already-approved profit specified in the example.
l.periods.push({id:'APPROVED702',kind:'annual',status:'closed',from:'2025-11-01',to:'2026-10-31',profitCents:10000000});
const dist=L.distribute(d,u,{id:'DIST702',periodId:'APPROVED702',date,amount:100000});
const pay=dist.parts[0],analytic=l.analytics.find(x=>x.code==='PROFIT-'+pay.id);
const profit=A.statements(d,{to:date}).totals.profit;
L.post(d,u,{date,number:'PARTNER702',description:'صرف جزئي من نصيب الشريك',reference:dist.id,lines:[{accountId:'2103-PARTNERS',analyticAccountId:analytic.id,debit:20000},{accountId:'1101-CASH',financialAccountId:'CASH1',credit:20000}]});
const balances=dist.parts.map(p=>-L.ledger(d,{accountId:'2103-PARTNERS',analyticAccountId:l.analytics.find(x=>x.code==='PROFIT-'+p.id).id}).closing);
console.log('partner',dist.parts.map(x=>x.amountCents/100),balances,A.statements(d,{to:date}).totals.profit-profit);assert.deepEqual(balances,[40000,40000]);

});
