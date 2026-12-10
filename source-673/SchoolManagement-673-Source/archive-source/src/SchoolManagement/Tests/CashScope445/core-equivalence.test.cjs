'use strict';
// Run the compiled CashScope445 projection test first. This compares the real
// shared financial Core and Native replay; it does not replace HTTP/ACK proof.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Q=require('../Sync445/financial-management-fixture.cjs'),root=Q.root,artifact=path.join(root,'artifacts/Sync445');
const fields=JSON.parse(fs.readFileSync(path.join(artifact,'CASH_FIELDS445.json'),'utf8')),clone=Q.clone;
function project(d){const out=clone(d);for(const [name,keep]of Object.entries(fields)){const keys=name.split('.'),parent=keys.length===1?out:out.v12;if(!parent||!Array.isArray(parent[keys.at(-1)]))continue;parent[keys.at(-1)]=parent[keys.at(-1)].map(r=>r&&typeof r==='object'&&!Array.isArray(r)?Object.fromEntries(keep.filter(k=>Object.hasOwn(r,k)).map(k=>[k,clone(r[k])])):r);}return out;}
function fixture(){const e=Q.environment(),{data,actor}=Q.sample(e);for(const table of e.M.TABLES)delete data[table];delete data.settings.financeManagement292;const before=clone(data);e.setClock('2026-10-25T10:00:02.000Z');e.M.openCashSession(data,actor,{id:'FIRST-CASH',accountId:'CASH',yearId:'Y1',date:'2026-10-25'},e.F);e.M.closeCashSession(data,actor,'FIRST-CASH',{counted:e.F.balance(data,'CASH',{yearId:'Y1'})},e.F);const changes=e.D.diff(before,data);return{before,after:e.D.apply(clone(before),changes),actor:clone(actor),changes};}
function outcome(input){const e=Q.environment(),original=JSON.stringify(input);try{e.context.SchoolNativeFinancial346.validate(input);assert.equal(JSON.stringify(input),original);return{accepted:true};}catch(error){assert.equal(JSON.stringify(input),original);return{accepted:false,message:error.message};}}
function parity(input,accepted){const a=outcome(clone(input)),p=clone(input);p.before=project(p.before);p.after=project(p.after);assert.deepEqual(outcome(p),a);assert.equal(a.accepted,accepted);}
test('first use cash open/close with exact defaults passes full and projected Native replay',()=>parity(fixture(),true));
for(const [name,mutate]of [
 ['malicious first-use settings',x=>x.after.settings.financeManagement292.mode='advanced'],
 ['nonempty first-use policy collection',x=>x.after.financialPolicies292.push({id:'FORGED',active:true})],
 ['tampered counted cash',x=>x.after.cashSessions292[0].countedClosing=999],
 ['tampered expected cash',x=>x.after.cashSessions292[0].expectedClosing=999],
 ['tampered actor',x=>x.actor.role='teacher'],
 ['tampered audit actor',x=>x.after.v12.operationLedger.at(-1).userId='OTHER'],
 ['missing decision audit',x=>x.after.v12.operationLedger.pop()],
 ['forged explicit field',x=>x.after.cashSessions292[0].unapproved='extra'],
 ['posted closed year',x=>{for(const image of [x.before,x.after]){image.settings.closedYearIds=['Y1'];image.v12.yearClosings=[{id:'CLOSED',fromYearId:'Y1',status:'posted',active:true}];}}],
 ['restricted account',x=>{x.actor.role='accountant';x.actor.isFullAdmin=false;x.actor.financialAccountId='OTHER';}]
])test('Native rejection parity: '+name,()=>{const x=fixture();mutate(x);parity(x,false);});
const F=require('../../Resources/Raw/finance-core.js'),M=require('../../Resources/Raw/financial-management292-core.js'),A=require('../../Resources/Raw/accounting-v56-core.js');
function fixed(work){const RealDate=global.Date,random=Math.random;let seed=445;global.Date=class extends RealDate{constructor(...a){super(...(a.length?a:['2026-10-25T12:00:00.000Z']));}static now(){return RealDate.parse('2026-10-25T12:00:00.000Z');}};Math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);try{return work();}finally{global.Date=RealDate;Math.random=random;}}
function cash(d){return fixed(()=>{const user=d.users.find(u=>u.id==='ADM'),offset=d.v12.operationLedger.length,open=clone(M.openCashSession(d,user,{id:'SYNTHETIC-CASH-COMPILED445',accountId:'CASH1',yearId:1,date:'2026-10-25'},F)),counted=F.balance(d,'CASH1',{yearId:1}),close=clone(M.closeCashSession(d,user,open.id,{counted,reason:'Synthetic exact cash reconciliation'},F));return{open,close,audits:d.v12.operationLedger.slice(offset)};});}
const source=path.join(root,'artifacts/Network437/Integration-d627246a136f41478ee5c44f9a355019/history445-large-initialized.synthetic.json'),large=JSON.parse(fs.readFileSync(source,'utf8')),thin=JSON.parse(fs.readFileSync(path.join(artifact,'cash-projected.synthetic.json'),'utf8'));
assert.equal(large.format,'synthetic-five-year445');assert.equal(large.metrics.syntheticDataOnly,true);
test('actual compiled C# projection preserves all full cash session fields and both audits on five-year history',()=>assert.deepEqual(cash(clone(thin)),cash(clone(large.database))));
for(const [name,filter]of [['unfiltered no-year balance',{}],['current-year counted balance',{yearId:1}],['historic dated balance',{to:'2025-06-01'}]])test(name,()=>assert.equal(F.balance(thin,'CASH1',filter),F.balance(large.database,'CASH1',filter)));
test('manual/reversal movements match across actual compiled projection',()=>assert.equal(A.accountMovements(thin,'CASH1'),A.accountMovements(large.database,'CASH1')));
function small(){return{settings:{baseCurrency:'YER',academicYearId:'Y2'},years:[{id:'Y1',start:'2024-01-01',end:'2024-12-31'},{id:'Y2',start:'2025-01-01',end:'2025-12-31'}],financialAccounts:[{id:'A',type:'cash',currency:'YER',openingBalance:0},{id:'B',type:'cash',currency:'YER',openingBalance:0}],financialVouchers:[],payments:[],expenses:[],currencies:[],v12:{journalEntries:[],journalLines:[],yearClosings:[]}};}
function compare(d,expected,filter={}){assert.equal(F.balance(d,'A',filter),expected);assert.equal(F.balance(project(d),'A',filter),expected);}
test('historical voucher remains in no-year balance',()=>{const d=small();d.financialVouchers.push({id:'OLD',accountId:'A',type:'receipt',amount:50,yearId:'Y1',date:'2024-01-01'});compare(d,50);});
test('inactive other-account voucher still suppresses linked mirror',()=>{const d=small();d.financialVouchers.push({id:'OTHER',accountId:'B',active:false,type:'receipt',amount:10});d.payments.push({id:'P',financialAccountId:'A',voucherId:'OTHER',amount:10});compare(d,0);});
test('voided status is retained',()=>{const d=small();d.financialVouchers.push({id:'VOID',accountId:'A',type:'receipt',amount:10,status:'voided'});compare(d,0);});
test('other fund definitions preserve ambiguous manual account assignment',()=>{const d=small();d.v12.journalEntries.push({id:'MAN',sourceType:'manualJournal',status:'posted',date:'2025-01-01'});d.v12.journalLines.push({id:'ML',journalId:'MAN',accountId:'1101-CASH',debit:10,credit:0});compare(d,0);});
test('reversal ancestry includes ineligible original headers',()=>{const d=small();d.financialAccounts.splice(1);d.v12.journalEntries.push({id:'MAN',sourceType:'manualJournal',status:'draft',date:'2025-01-01'},{id:'REV',sourceType:'reversal',sourceId:'MAN',status:'posted',date:'2025-01-02'});d.v12.journalLines.push({id:'RL',journalId:'REV',accountId:'1101-CASH',debit:0,credit:10});compare(d,-10);});
test('account opening date remains authoritative',()=>{const d=small();d.financialAccounts[0].openingBalance=20;d.financialAccounts[0].openingDate='2025-12-01';compare(d,0,{to:'2025-01-01'});});
test('legacy number/date/year/party/invoice matching suppresses mirror exactly',()=>{const d=small();d.financialVouchers.push({id:'OLD',number:'N1',date:'2025-01-01',yearId:'',accountId:'A',type:'receipt',amount:10,studentId:'S',invoiceId:'I'});d.payments.push({id:'P1',number:'N1',date:'2025-01-01',yearId:'Y2',financialAccountId:'A',amount:10,studentId:'S',invoiceId:'I'});compare(d,10);});
