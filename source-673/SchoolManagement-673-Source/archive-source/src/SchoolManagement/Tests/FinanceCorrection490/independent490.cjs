'use strict';
// Independently authored canonical scenarios; no network, service or school data access.
const assert=require('node:assert/strict'),vm=require('node:vm'),H=require('../SyncPeriods448/ui-periods-harness.cjs');
function freshInput(id,amount,reason){return {id,number:'QA-INDEPENDENT490-'+id,type:'receipt',invoiceId:'I445',studentId:'S1',date:'2026-10-25',method:'cash',accountId:'CASH1',amount,currency:'YER',exchangeRate:1,description:'Synthetic independent correction review',correctionReason:reason};}
function build(name){
 const C=require('./cases.cjs'),ctx=H.context448(),before=C.build('lower').before,after=C.copy(before),user=after.users[0],F=ctx.SchoolFinanceCore;
 const RealmDate=vm.runInContext('Date',ctx),stamp=new Date().toISOString();
 ctx.Date=class extends RealmDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealmDate.parse(stamp);}};
 const post=(id,amount)=>F.post(after,user,freshInput(id,amount,'Creation input'));
 const correct=(id,next,amount,reason)=>F.correct(after,user,id,freshInput(next,amount,reason));
 assert(F.remaining(after.invoices.find(i=>i.id==='I445'))>=220,'Independent fixture needs its genuine remaining invoice balance');
 post('FRESH490',100);
 if(name==='fresh-root')correct('FRESH490','FRESHNEXT490',50,'Fresh reason A');
 else if(name==='fresh-chain'){correct('FRESH490','FRESHNEXT490',80,'Fresh reason A');correct('FRESHNEXT490','FRESHLAST490',60,'Fresh reason B');}
 else if(name==='multiple-fresh'){post('SECONDROOT490',120);correct('FRESH490','FRESHNEXT490',70,'Fresh reason A');correct('SECONDROOT490','SECONDNEXT490',90,'Second reason A');}
 else if(name==='mixed-fresh-existing-chain'){
  post('SECONDROOT490',120);correct('FRESH490','FRESHNEXT490',70,'Fresh reason A');correct('V445','EXISTINGNEXT490',300,'Existing reason A');
  correct('SECONDROOT490','SECONDNEXT490',90,'Second reason A');correct('FRESHNEXT490','FRESHLAST490',45,'Fresh reason B');correct('EXISTINGNEXT490','EXISTINGLAST490',250,'Existing reason B');
 }else throw Error('Unknown independent scenario: '+name);
 const input=C.packet(before,after,'independent-'+name);
 assert(!input.before.financialVouchers.some(v=>v.id==='FRESH490'));
 assert(input.after.financialVouchers.some(v=>v.id==='FRESH490'&&v.status==='cancelled'&&v.cancelled===true));
 return input;
}
function cases(){
 const C=require('./cases.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),list=[];
 for(const name of ['fresh-root','fresh-chain','multiple-fresh','mixed-fresh-existing-chain'])list.push({name:'correction.independent.'+name,family:'financial-correction-independent',accept:true,input:build(name)});
 const fresh=list.find(x=>x.name.endsWith('.fresh-root')).input,chain=list.find(x=>x.name.endsWith('.fresh-chain')).input,mixed=list.find(x=>x.name.endsWith('.mixed-fresh-existing-chain')).input;
 const voucher=(d,id)=>{const row=d.financialVouchers.find(v=>v.id===id);assert(row,'Missing test voucher '+id);return row;};
 const journal=(d,id)=>{const row=d.v12.journalEntries.find(j=>j.sourceType==='payment'&&j.sourceId==='P-'+id);assert(row,'Missing test journal '+id);return row;};
 function bad(name,mutate,source=fresh){
  const before=C.copy(source.before),after=C.copy(source.after);mutate(before,after);const input=C.packet(before,after,'independent-reject-'+name);
  assert(D.diff(source.after,input.after).length||!D.equal(source.before,input.before),'Intended mutation disappeared from the actual delta: '+name);
  list.push({name:'correction.independent.reject.'+name,family:'financial-correction-independent',accept:false,input});
 }
 bad('cycle-without-root',(b,a)=>{const root=voucher(a,'FRESH490'),next=voucher(a,'FRESHNEXT490');Object.assign(root,{correctsVoucherId:next.id,correctsVoucherNumber:next.number});Object.assign(next,{correctedByVoucherId:root.id,status:'cancelled',cancelled:true,cancelledAt:root.cancelledAt,cancelledBy:b.users[0].id});});
 bad('fork-unclaimed-child',(b,a)=>{a.financialVouchers.push({...C.copy(voucher(a,'FRESHNEXT490')),id:'FORGEDFORK490',number:'QA-INDEPENDENT490-FORK'});});
 bad('reuse-existing-original-id',(b,a)=>{voucher(a,'FRESH490').correctedByVoucherId='V445';});
 bad('missing-fresh-original',(b,a)=>{a.financialVouchers=a.financialVouchers.filter(v=>v.id!=='FRESH490');});
 bad('missing-original-journal-and-lines',(b,a)=>{const original=journal(a,'FRESH490');a.v12.journalEntries=a.v12.journalEntries.filter(j=>j.id!==original.id);a.v12.journalLines=a.v12.journalLines.filter(l=>l.journalId!==original.id);});
 bad('balanced-forged-original-journal',(b,a)=>{const original=journal(a,'FRESH490');original.total=Number(original.total)+1;for(const l of a.v12.journalLines.filter(l=>l.journalId===original.id)){if(l.debit)l.debit++;if(l.credit)l.credit++;}});
 bad('missing-original-payment-mirror',(b,a)=>{a.payments=a.payments.filter(p=>p.voucherId!=='FRESH490');});
 bad('extra-payment-mirror',(b,a)=>{const source=a.payments.find(p=>p.voucherId==='FRESHNEXT490');assert(source);a.payments.push({...C.copy(source),id:'FORGEDPAYMENT490'});});
 bad('foreign-original-actor',(b,a)=>{voucher(a,'FRESH490').createdBy='ANOTHER-ACTOR490';});
 bad('foreign-replacement-actor',(b,a)=>{voucher(a,'FRESHNEXT490').createdBy='ANOTHER-ACTOR490';});
 bad('unknown-original-year',(b,a)=>{voucher(a,'FRESH490').yearId='FOREIGN-YEAR490';});
 bad('closed-original-year',(b,a)=>{for(const d of [b,a]){const y=d.years.find(y=>String(y.id)===String(voucher(a,'FRESH490').yearId));assert(y);Object.assign(y,{status:'closed',closed:true});}});
 bad('missing-chain-middle',(b,a)=>{a.financialVouchers=a.financialVouchers.filter(v=>v.id!=='FRESHNEXT490');},chain);
 bad('chain-final-reason',(b,a)=>{voucher(a,'FRESHLAST490').correctionReason='Forged final reason';},chain);
 bad('mixed-rewrite-historical-amount',(b,a)=>{voucher(a,'V445').amount++;},mixed);
 bad('mixed-existing-origin-reused-as-fresh',(b,a)=>{voucher(a,'V445').correctsVoucherId='FRESH490';voucher(a,'V445').correctsVoucherNumber=voucher(a,'FRESH490').number;},mixed);
 return list;
}
module.exports={cases,build};
