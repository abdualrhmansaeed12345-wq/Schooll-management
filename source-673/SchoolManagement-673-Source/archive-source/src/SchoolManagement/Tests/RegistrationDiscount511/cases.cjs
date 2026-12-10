'use strict';
// Every fixture starts from the shared registration client cores. No school
// data, password or operational record is read by this fixture generator.
const fs=require('node:fs'),vm=require('node:vm'),F=require('../RegistrationSync510/cases.cjs'),A=require('../Sync445/history-actions.cjs'),Q=require('../SyncMutations470/fixtures.cjs');
const copy=structuredClone;
const verifyTables=F.verifyTables.concat([['v12','feePolicies250'],['v12','feeSettingsAudit292']]);
function electronic(options={}){
 const original=F.electronic({paid:options.paid||0,autoInstallments:false}),db=copy(original.before),c=A.environment(db),actor=c.currentUser,request=db.v12.registrationRequests[0];
 if(options.merit)db.students.find(s=>s.id==='S1').meritStudent=true;
 if(options.free)db.students.find(s=>s.id==='S1').meritFree=true;
 if(options.create){const ids=new Set(db.v12.feeSettingsAudit292.filter(a=>a.table==='v12.feePolicies250').map(a=>a.id));db.v12.feePolicies250=[];db.v12.feeSettingsAudit292=db.v12.feeSettingsAudit292.filter(a=>!ids.has(a.id));db.v12.operationLedger=db.v12.operationLedger.filter(a=>!ids.has(a.id));}
 const initial=copy(original.before.v12.feePolicies250[0]),before=copy(db),RealDate=vm.runInContext('Date',c),start=Date.parse(request.createdAt)+1000;
 let tick=start;
 c.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[tick]));}static now(){return tick;}};
 const save=(percentage=20,extra={})=>c.SchoolFeePolicy250.save(db,actor,{...(db.v12.feePolicies250[0]||initial),siblingDiscount:percentage,autoInstallments:options.autoInstallments===true,...extra});
 if(!options.control){
  if(options.deactivate)c.SchoolFeePolicy250.setActive(db,actor,request.classId,false);
  else save(20,options.merit?{discountRules:[{kind:'merit',percentage:30,active:true}]}:options.free?{freeMeritEnabled:true}:{});
  if(options.multiple){tick+=1000;save(25);}
 }
 tick+=1000;
 const out=c.SchoolOnlineRegistration.approveRegistration(db,actor,request.id,{transferVerified:true});
 if(options.later){tick+=options.sameClock?0:1000;save(30);}
 if(options.reverseClock){tick+=1000;save(30);tick-=2000;save(40);}
 if(options.following)F.postFollowing({db,c,actor,out},{amount:100,delay:5000});
 const input=Q.packet({c,u:actor},before,db);return{db,c,actor,before,out,input,clock(value){tick=value;},start};
}
function cases(){
 const make=(name,options={},alter)=>{const f=electronic(options);if(alter)alter(f);f.input=Q.packet({c:f.c,u:f.actor},f.before,f.db);return{name,accepted:!alter,input:f.input,verifyTables,...(options.inactiveAccount?{authenticationRejected:true}:{}),...(!alter&&!options.control?{baselineRejected:options.free?'أثر التسجيل غير مطابق: freeTuition':'أثر التسجيل غير مطابق: discount'}:{})};};
 const audit=f=>f.db.v12.feeSettingsAudit292.at(-1),log=(f,a)=>f.db.v12.operationLedger.find(r=>r.id===a.id);
 return[
  make('unchanged saved policy remains accepted',{control:true}),
  make('policy save then unpaid registration approval'),
  make('policy save then bank-funded registration approval',{paid:500}),
  make('policy save then approval and later direct bank receipt',{paid:500,following:true}),
  make('new policy creation then registration approval',{create:true}),
  make('merit discount rule then registration approval',{merit:true}),
  make('full tuition exemption then registration approval',{free:true}),
  make('two verified policy edits before registration approval',{multiple:true}),
  make('later policy edit does not rewrite approved invoice discount',{later:true}),
  make('same-millisecond later edit preserves approved policy version',{later:true,sameClock:true}),
  make('policy deactivation before approval removes its discount',{deactivate:true}),
  make('policy discount and automatic installment schedule',{autoInstallments:true}),
  make('missing fee audit cannot authorize discount',{},f=>{const a=audit(f);f.db.v12.feeSettingsAudit292=f.db.v12.feeSettingsAudit292.filter(r=>r.id!==a.id);}),
  make('missing operation audit cannot authorize discount',{},f=>{const a=audit(f);f.db.v12.operationLedger=f.db.v12.operationLedger.filter(r=>r.id!==a.id);}),
  make('fee audit cannot impersonate another actor',{},f=>{const a=audit(f);a.actorId='FOREIGN511';log(f,a).userId='FOREIGN511';}),
  make('fee audit preimage must match the saved policy',{},f=>{const a=audit(f);a.before.siblingDiscount=99;log(f,a).before.siblingDiscount=99;}),
  make('final fee policy must match its complete audit',{},f=>{f.db.v12.feePolicies250[0].siblingDiscount=99;}),
  make('verified policy never authorizes a fabricated discount',{},f=>{f.out.invoice.discount+=1;}),
  make('discount approval still requires exact invoice journal',{},f=>{f.db.v12.journalLines.find(l=>l.journalId===f.db.v12.journalEntries.find(j=>j.sourceId===f.out.invoice.id).id).debit+=1;}),
  make('invoice policy snapshot is mandatory for coalesced approval',{},f=>{delete f.out.invoice.feePolicy250;}),
  make('future invoice policy clock cannot select a later policy',{},f=>{const stamp=new Date(Date.parse(f.out.request.approvedAt)+1000).toISOString();f.out.invoice.feePolicy250.appliedAt=stamp;f.out.invoice.request.feePolicy250.appliedAt=stamp;}),
  make('old policy version cannot bypass a prior verified update',{},f=>{f.out.invoice.feePolicy250.policyVersion=1;f.out.invoice.request.feePolicy250.policyVersion=1;}),
  make('entire audit chain rejects a later backdated edit',{reverseClock:true},()=>{}),
  make('closed academic year still rejects discounted approval',{},f=>{f.before.settings.closedYearIds=[2];f.db.settings.closedYearIds=[2];}),
  make('inactive actor cannot authorize a policy discount',{inactiveAccount:true},f=>{f.before.users.find(u=>u.id===f.actor.id).active=false;f.db.users.find(u=>u.id===f.actor.id).active=false;f.actor.active=false;}),
  make('missing following receipt cannot authorize paid totals',{paid:500,following:true},f=>{f.db.financialVouchers=f.db.financialVouchers.filter(v=>v.id!=='PAY510-SECOND');}),
  make('discount approval cannot change its invoice total',{},f=>{f.out.invoice.total+=1;}),
  make('discount approval cannot change submitted registration fees',{},f=>{f.out.request.fees[0].amount+=1;})
 ];
}
module.exports={electronic,cases,verifyTables,copy};
if(require.main===module){const value={format:'synthetic-registration-discount511',syntheticOnly:true,productionTouched:false,cases:cases()},text=JSON.stringify(value);if(process.argv[2])fs.writeFileSync(process.argv[2],text);else process.stdout.write(text);}
