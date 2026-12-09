'use strict';
const A=require('../../Resources/Raw/accounting-v56-core.js'),D=require('../../Resources/Raw/operation-delta250.js'),Y=require('../Sync445/year-fixture.cjs');
const input={invoiceId:'I445',serviceStart:'2026-09-01',serviceEnd:'2026-10-31',withdrawalDate:'2026-09-30',date:'2026-11-01'};
function fixture(){const d=Y.fixture();d.students[0].status='withdrawn';d.students[0].active=false;d.enrollments[0].active=false;d.enrollments[0].status='withdrawn';return d;}
function clock(at,work){const RealDate=globalThis.Date;try{globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[at]));}static now(){return RealDate.parse(at);}};return work();}finally{globalThis.Date=RealDate;}}
function packet(name,b,a,accepted=true){return {name:'finance524.'+name,accepted,verifyTables:['invoices','financialVouchers','v12.journalEntries','v12.journalLines'],input:{before:structuredClone(b),after:structuredClone(a),actor:structuredClone(b.users[0]),changes:D.diff(b,a),compactValidation350:true}};}
function cases(){
 const out=[],before=fixture(),after=structuredClone(before);clock('2026-11-01T10:00:00.000Z',()=>A.postWithdrawal524(after,after.users[0],input));out.push(packet('withdrawal',before,after));
 const post=d=>clock('2026-11-01T10:00:00.000Z',()=>A.postJournal(d,d.users[0],{date:'2026-11-01',description:'Synthetic manual cash receipt524',lines:[{accountId:'1101-CASH',financialAccountId:'CASH1',debit:55},{accountId:'4103-OTHER',credit:55}]}));
 {const b=fixture(),a=structuredClone(b);post(a);out.push(packet('manual-cash',b,a));}
 {const b=fixture(),source=post(b),a=structuredClone(b);clock('2026-11-02T10:00:00.000Z',()=>A.reverseJournal(a,a.users[0],source.id,'Synthetic documented reversal524'));out.push(packet('manual-reversal',b,a));}
 {const b=fixture(),a=structuredClone(b),source=post(a);clock('2026-11-02T10:00:00.000Z',()=>A.reverseJournal(a,a.users[0],source.id,'Synthetic offline reversal524'));out.push(packet('manual-create-and-reverse',b,a));}
 function bad(name,mutate,source=out[0]){const b=structuredClone(source.input.before),a=structuredClone(source.input.after);mutate(b,a);out.push(packet(name,b,a,false));}
 bad('withdrawal-amount-forgery',(_,a)=>a.v12.journalEntries[0].withdrawal524.tuitionAmount+=1);
 bad('withdrawal-unbalanced',(_,a)=>a.v12.journalLines.find(l=>l.journalId===a.v12.journalEntries[0].id&&l.accountId==='1103-AR').credit+=1);
 bad('withdrawal-wrong-student',(_,a)=>a.v12.journalLines.find(l=>l.journalId===a.v12.journalEntries[0].id&&l.accountId==='1103-AR').studentId='S2');
 bad('withdrawal-no-policy',(_,a)=>delete a.v12.journalEntries[0].withdrawal524);
 bad('withdrawal-extra-policy',(_,a)=>a.v12.journalEntries[0].withdrawal524.allowClosed=true);
 bad('unauthorized', (b,a)=>{for(const d of [b,a])Object.assign(d.users[0],{role:'teacher',isFullAdmin:false});});
 bad('closed-year',(b,a)=>{b.years[0].closed=true;a.years[0].closed=true;});
 bad('immutable-invoice',(b,a)=>a.invoices[0].total-=1);
 bad('manual-extra-field',(_,a)=>a.v12.journalEntries[0].approvedExternally=true,out[1]);
 bad('manual-forged-quote',(_,a)=>a.v12.journalLines.find(l=>l.journalId===a.v12.journalEntries[0].id&&l.financialAccountId).accountAmount+=1,out[1]);
 bad('manual-foreign-fund',(_,a)=>a.v12.journalLines.find(l=>l.journalId===a.v12.journalEntries[0].id&&l.financialAccountId).financialAccountId='FOREIGN',out[1]);
 bad('manual-unbalanced',(_,a)=>a.v12.journalLines.find(l=>l.journalId===a.v12.journalEntries[0].id&&l.credit).credit+=1,out[1]);
 bad('manual-reversal-wrong-amount',(_,a)=>a.v12.journalLines.find(l=>l.journalId===a.v12.journalEntries[0].id&&l.debit).debit+=1,out[2]);
 bad('manual-original-rewrite',(_,a)=>a.v12.journalLines.find(l=>l.journalId!==a.v12.journalEntries[0].id&&l.financialAccountId).accountAmount+=1,out[2]);
 return out;
}
module.exports={fixture,input,cases,clock};
if(require.main===module)require('node:fs').writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases:cases()},null,2));
