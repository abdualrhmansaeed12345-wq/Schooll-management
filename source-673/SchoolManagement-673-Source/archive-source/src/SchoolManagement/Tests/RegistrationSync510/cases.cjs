'use strict';
const fs=require('node:fs'),vm=require('node:vm'),F=require('../RegistrationSync505/fixtures.cjs'),A=require('../Sync445/history-actions.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
const copy=F.copy;
const verifyTables=[['students'],['enrollments'],['invoices'],['financialVouchers'],['payments'],['v12','registrationRequests'],['v12','installmentPlans'],['v12','journalEntries'],['v12','journalLines']];
function electronic(options={}){
 const original=F.electronic(options),db=copy(original.before),c=A.environment(db),actor=c.currentUser,r=db.v12.registrationRequests[0];
 if(options.paid)Object.assign(r,{paidAmount:options.paid,bankAccountId:'BANK-EN477',transferDate:db.years.find(y=>y.id===2).start,proofId:'PROOF-SYNTHETIC510',transferReference:'SYNTHETIC510'});
 const before=copy(db),out=c.SchoolOnlineRegistration.approveRegistration(db,actor,r.id,{transferVerified:true});
 return {db,c,actor,before,out,input:Q.packet({c,u:actor},before,db)};
}
function postFollowing(f,{id='PAY510-SECOND',amount=100,method='bank',delay=1000}={}){
 const OriginalDate=vm.runInContext('Date',f.c),at=Date.parse(f.out.request.approvedAt)+delay;
 f.c.Date=class extends OriginalDate{constructor(...args){super(...(args.length?args:[at]));}static now(){return at;}};
 try{return f.c.SchoolFinanceCore.post(f.db,f.actor,{id,number:'SYNTHETIC510-'+id,type:'receipt',invoiceId:f.out.invoice.id,studentId:'S1',yearId:2,date:f.db.years.find(y=>y.id===2).start,method,accountId:method==='bank'?'BANK-EN477':'CASH1',amount,currency:'YER',exchangeRate:1,description:'Synthetic following payment'});}
 finally{f.c.Date=OriginalDate;}
}
function following(options={}){
 const f=electronic({paid:500,autoInstallments:true,...options});f.approved=copy(f.db);
 postFollowing(f,options.receipt);f.input=Q.packet({c:f.c,u:f.actor},f.before,f.db);return f;
}
function caseOf(name,f,accepted=true,extra={}){return {name,accepted,input:f.input,verifyTables,...extra};}
function mutate(name,fn){const f=following();fn(f);f.input=Q.packet({c:f.c,u:f.actor},f.before,f.db);return caseOf(name,f,false,name==='missing following voucher cannot authorize an increased balance'?{baselineRejected:'أثر التسجيل غير مطابق: paid'}:{});}
function cases(){
 const good=[caseOf('unpaid electronic approval',electronic()),caseOf('bank transfer approval and automatic installments',electronic({paid:500,autoInstallments:true})),caseOf('paid approval retains guardian links and discounts',electronic({paid:500,autoInstallments:true,parentIds:true})),caseOf('approval then direct bank receipt in one original operation',following(),true,{baselineRejected:'أثر التسجيل غير مطابق: paid'}),caseOf('approval then next-day direct receipt retains its exact update clock',following({receipt:{delay:86400000}}),true,{baselineRejected:'أثر التسجيل غير مطابق: paid'}),caseOf('unpaid approval then later direct receipt',following({paid:0}),true,{baselineRejected:'أثر التسجيل غير مطابق: paid'})];
 const split=following({receipt:{method:'cash',delay:60000}});postFollowing(split,{id:'PAY510-THIRD',method:'bank',amount:300,delay:7200000});split.input=Q.packet({c:split.c,u:split.actor},split.before,split.db);good.push(caseOf('approval then cash and bank receipts settle once',split,true,{baselineRejected:'أثر التسجيل غير مطابق: paid'}));
 const receipt=f=>f.db.financialVouchers.find(v=>v.id==='PAY510-SECOND');
 return good.concat([
  mutate('missing following voucher cannot authorize an increased balance',f=>{f.db.financialVouchers=f.db.financialVouchers.filter(v=>v.id!=='PAY510-SECOND');}),
  mutate('following voucher without its journal stays rejected',f=>{const ids=new Set(f.db.v12.journalEntries.filter(j=>j.sourceId==='P-PAY510-SECOND').map(j=>j.id));f.db.v12.journalEntries=f.db.v12.journalEntries.filter(j=>!ids.has(j.id));f.db.v12.journalLines=f.db.v12.journalLines.filter(l=>!ids.has(l.journalId));}),
  mutate('fabricated payment mirror cannot accompany a genuine voucher',f=>{f.db.payments.find(p=>p.voucherId==='PAY510-SECOND').amount=101;}),
  mutate('following voucher cannot move to another pupil',f=>{receipt(f).studentId='S2';}),
  mutate('following voucher cannot move to another academic year',f=>{receipt(f).yearId=1;}),
  mutate('following voucher cannot use a missing account',f=>{receipt(f).accountId='MISSING510';}),
  mutate('following voucher currency must match the calculated settlement',f=>{receipt(f).currency='USD';}),
  mutate('following receipt amount must match the original journal',f=>{receipt(f).receivedAmount=99;}),
  mutate('following receipt cannot overpay the invoice',f=>{receipt(f).receivedAmount=1000;}),
  mutate('negative following receipt stays rejected',f=>{receipt(f).receivedAmount=-100;}),
  mutate('cancelled following receipt cannot be treated as a new receipt',f=>{receipt(f).status='cancelled';receipt(f).cancelled=true;}),
  mutate('following receipt cannot predate its approval',f=>{receipt(f).createdAt=new Date(Date.parse(f.out.request.approvedAt)-1).toISOString();}),
  mutate('following receipt never authorizes invoice total edits',f=>{f.out.invoice.total+=1;}),
  mutate('following receipt never authorizes invoice fee edits',f=>{f.out.invoice.items[0].unitPrice+=1;}),
  mutate('following receipt never authorizes invoice discount edits',f=>{f.out.invoice.discount+=1;}),
  mutate('following receipt never authorizes request fee edits',f=>{f.out.request.fees[0].amount+=1;}),
  mutate('following receipt never authorizes registration origin changes',f=>{f.out.invoice.registrationRequestId='OTHER510';}),
  mutate('following receipt update clock must match the replayed final receipt',f=>{f.out.invoice.updatedAt=new Date(Date.parse(f.out.invoice.updatedAt)+1).toISOString();})
 ]);
}
module.exports={electronic,postFollowing,following,cases,verifyTables,copy};
if(require.main===module)(async()=>{const all=cases().concat(require('./financial-cases.cjs').cases());all.push(await require('./ui-fixture.cjs').sealedHttpCase(),await require('./ui-fixture.cjs').automaticHttpCase());const value={format:'synthetic-registration-native510',syntheticOnly:true,productionTouched:false,cases:all},text=JSON.stringify(value);if(process.argv[2])fs.writeFileSync(process.argv[2],text);else process.stdout.write(text);})().catch(error=>{console.error(error);process.exitCode=1;});
