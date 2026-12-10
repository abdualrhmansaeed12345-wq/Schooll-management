'use strict';
// Canonical financial operations on synthetic schools only; exported packets also feed HTTP/Jint integration.
const H=require('../SyncPeriods448/ui-periods-harness.cjs'),Y=require('../Sync445/year-fixture.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),L=require('../../Resources/Raw/ledger250-core.js'),assert=require('node:assert/strict');
const copy=x=>JSON.parse(JSON.stringify(x)),day='2026-10-25',at='2026-11-04T04:00:00.000Z';
function packet(before,after,name){const changes=copy(D.diff(before,after));return {before:copy(before),after:copy(D.apply(before,changes)),actor:copy(before.users[0]),changes,compactValidation350:true,operationId:'OP-FIN-CORRECTION490-'+name};}
function seed(c){const d=Y.fixture();d.financialAccounts[0].openingBalance=10000;d.financialAccounts.push({id:'BANK490',name:'Synthetic bank',type:'bank',currency:'YER',active:true,openingBalance:10000});d.settings.allowBackdatedFinancialOperations=true;return d;}
const voucher=(id,extra={})=>({id,number:'QA-COR490-'+id,type:'receipt',invoiceId:'I445',studentId:'S1',date:day,method:'cash',accountId:'CASH1',amount:300,currency:'YER',exchangeRate:1,description:'Synthetic correction',correctionReason:'Reason A',...extra});
function secondInvoice(c,d,{student='S1',currency='YER',rate=1,price=500,id='I2490'}={}){const i=c.SchoolErpCore.invoice(d,d.users[0],{id,number:'QA-'+id,studentId:student,classId:'C1',date:day,term:'الفصل الأول',currency,items:[{type:'book',bookId:'B1',warehouseId:'W1',quantity:1,unitPrice:price}]});if(currency!=='YER')Object.assign(i,{currency,exchangeRate:rate});c.SchoolFinanceCore.postInvoiceJournal(d,d.users[0],i,rate);return i;}
function build(kind='lower'){const c=H.context448(),d=seed(c),u=d.users[0],f=c.SchoolFinanceCore;let source='V445',extra={};
 if(kind==='fx'){secondInvoice(c,d,{id:'FXI490',currency:'USD',rate:250,price:10});f.post(d,u,voucher('FXV490',{invoiceId:'FXI490',currency:'USD',amount:4,exchangeRate:300}));source='FXV490';extra={invoiceId:'FXI490',currency:'USD',amount:3,exchangeRate:350};}
 if(kind==='allocation'){secondInvoice(c,d);f.post(d,u,voucher('ALLOC490',{invoiceId:'',amount:400,allocations:[{targetType:'invoice',targetId:'I445',amount:250},{targetType:'invoice',targetId:'I2490',amount:150}],allocationPolicy:'manual'}));source='ALLOC490';extra={invoiceId:'',amount:300,allocations:[{targetType:'invoice',targetId:'I445',amount:200},{targetType:'invoice',targetId:'I2490',amount:100}],allocationPolicy:'manual'};}
 if(kind==='purchase'){f.post(d,u,voucher('BUYV490',{type:'payment',invoiceId:'',studentId:'',purchaseId:'P445',amount:400}));source='BUYV490';extra={type:'payment',invoiceId:'',studentId:'',purchaseId:'P445',amount:300};}
 if(['multiple','interleaved','mixed-cancel'].includes(kind)){secondInvoice(c,d,{student:'S2'});f.post(d,u,voucher('SECOND490',{invoiceId:'I2490',studentId:'S2',amount:200}));}
 if(kind==='subsequent'){f.correct(d,u,source,voucher('PRIOR490',{amount:350}));source='PRIOR490';}
 if(kind==='older-open-year')d.settings.academicYearId=2;
 if(kind==='restricted-accountant')Object.assign(u,{isFullAdmin:false,role:'accountant',financialAccountId:'CASH1',officePermissions:{finance:{view:true,add:true,edit:true,delete:true}}});
 const before=copy(d);
 if(kind==='cancel')f.deleteVoucher(d,u,source);
 else {
  f.correct(d,u,source,voucher('NEXT490',{...extra,...kind==='increase'?{amount:600}:{},...kind==='bank'?{method:'bank',accountId:'BANK490'}:{},...kind==='blank-reason'?{correctionReason:' '}:{}}));
  if(['multiple','interleaved'].includes(kind))f.correct(d,u,'SECOND490',voucher('OTHER490',{invoiceId:'I2490',studentId:'S2',amount:150,correctionReason:'Independent reason'}));
  if(['chain','interleaved'].includes(kind))f.correct(d,u,'NEXT490',voucher('LAST490',{amount:250,correctionReason:'Reason B'}));
  if(kind==='mixed-cancel')f.deleteVoucher(d,u,'SECOND490');
 }
 return packet(before,d,kind);
}
function cases(){const list=[];for(const name of ['lower','increase','bank','fx','allocation','purchase','multiple','chain','interleaved','subsequent','mixed-cancel','blank-reason','older-open-year','restricted-accountant','cancel']){try{list.push({name:'correction.'+name,family:'financial-corrections',accept:true,input:build(name)});}catch(e){list.push({name:'correction.'+name,family:'financial-corrections',accept:true,fixtureError:e.message});}}
 const valid=list.find(c=>c.name==='correction.lower'&&!c.fixtureError)?.input;if(!valid)throw Error('Primary canonical correction fixture failed');
 const v=(d,id)=>d.financialVouchers.find(v=>v.id===id),j=d=>d.v12.journalEntries.find(j=>j.sourceType==='reversal'),line=(d,id)=>d.v12.journalLines.find(l=>l.journalId===id);
 function bad(name,mutate,source=valid){try{const b=copy(source.before),a=copy(source.after);mutate(b,a);const input=packet(b,a,name);assert(D.diff(source.after,input.after).length||!D.equal(source.before,input.before),'Intended mutation disappeared from actual delta: '+name);list.push({name:'correction.reject.'+name,family:'financial-corrections',accept:false,input});}catch(e){list.push({name:'correction.reject.'+name,family:'financial-corrections',accept:false,fixtureError:e.message});}}
 bad('missing-original',(b,a)=>{a.financialVouchers=a.financialVouchers.filter(v=>v.id!=='V445');});
 bad('missing-replacement',(b,a)=>{a.financialVouchers=a.financialVouchers.filter(v=>v.id!=='NEXT490');});
 bad('missing-old-link',(b,a)=>{delete v(a,'V445').correctedByVoucherId;});
 bad('missing-new-link',(b,a)=>{delete v(a,'NEXT490').correctsVoucherId;});
 bad('wrong-original-link',(b,a)=>{v(a,'NEXT490').correctsVoucherId='FOREIGN-VOUCHER';});
 bad('wrong-original-number',(b,a)=>{v(a,'NEXT490').correctsVoucherNumber='FORGED';});
 bad('different-reason',(b,a)=>{v(a,'NEXT490').correctionReason='Different reason';});
 bad('reuse-old-id',(b,a)=>{v(a,'V445').correctedByVoucherId='V445';});
 bad('fork',(b,a)=>{a.financialVouchers.push({...copy(v(a,'NEXT490')),id:'FORK490',number:'QA-FORK490'});});
 bad('cycle',(b,a)=>{v(a,'NEXT490').correctedByVoucherId='NEXT490';});
 bad('rewrite-original-amount',(b,a)=>{v(a,'V445').amount=399;});
 bad('rewrite-original-date',(b,a)=>{v(a,'V445').date='2026-10-24';});
 bad('original-unreversed',(b,a)=>{Object.assign(v(a,'V445'),{status:'posted',cancelled:false});delete v(a,'V445').cancelledAt;});
 bad('foreign-actor',(b,a)=>{v(a,'NEXT490').createdBy='FOREIGN-ACTOR';});
 bad('foreign-school-voucher',(b,a)=>{v(a,'NEXT490').schoolId='SCH-FOREIGN490';});
 {const b=copy(valid.before),a=copy(valid.after);a.settings.schoolCode='SCH-FOREIGN490';a.v12.tenant.schoolId='SCH-FOREIGN490';const input=packet(b,a,'protected-school-locals');assert.equal(input.after.settings.schoolCode,b.settings.schoolCode);assert.equal(input.after.v12.tenant.schoolId,b.v12.tenant.schoolId);assert(!input.changes.some(c=>c.path[0]==='settings'&&c.path[1]==='schoolCode'||c.path[0]==='v12'&&c.path[1]==='tenant'));list.push({name:'correction.protected-school-locals',family:'financial-corrections',accept:true,input,scope:'Local school/tenant fields are omitted by the unchanged delta contract; this packet cannot change server school identity.'});}
 bad('foreign-invoice',(b,a)=>{v(a,'NEXT490').invoiceId='FOREIGN-INVOICE';});
 bad('foreign-student',(b,a)=>{v(a,'NEXT490').studentId='S2';});
 bad('closed-academic-year',(b,a)=>{for(const d of [b,a])Object.assign(d.years[0],{status:'closed',closed:true,isClosed:true});});
 bad('closed-financial-period',(b,a)=>{L.closePeriod(b,b.users[0],{kind:'monthly',from:'2026-10-01',to:'2026-10-31'});a.v12.ledger250=copy(b.v12.ledger250);assert(b.v12.ledger250.periods.some(p=>p.status==='closed'&&p.from==='2026-10-01'));});
 bad('locked-original',(b,a)=>{for(const d of [b,a])v(d,'V445').yearLocked=true;});
 bad('no-financial-permission',(b,a)=>{for(const d of [b,a])Object.assign(d.users[0],{isFullAdmin:false,role:'teacher',officePermissions:{finance:{view:true,add:false,edit:false,delete:false}}});});
 for(const missing of ['add','edit','delete'])bad('missing-right-'+missing,(b,a)=>{for(const d of [b,a])Object.assign(d.users[0],{isFullAdmin:false,role:'accountant',financialAccountId:'CASH1',officePermissions:{finance:{view:true,add:true,edit:true,delete:true,[missing]:false}}});});
 bad('missing-payment-mirror',(b,a)=>{a.payments=a.payments.filter(p=>p.voucherId!=='NEXT490');});
 bad('extra-payment-mirror',(b,a)=>{a.payments.push({...copy(a.payments.find(p=>p.voucherId==='NEXT490')),id:'EXTRA-PAY490'});});
 bad('mirror-amount',(b,a)=>{a.payments.find(p=>p.voucherId==='NEXT490').amount++;});
 bad('invoice-paid',(b,a)=>{a.invoices.find(i=>i.id==='I445').paid++;});
 bad('invoice-remaining',(b,a)=>{a.invoices.find(i=>i.id==='I445').remaining++;});
 bad('missing-reversal-head',(b,a)=>{const id=j(a).id;a.v12.journalEntries=a.v12.journalEntries.filter(x=>x.id!==id);});
 bad('missing-reversal-line',(b,a)=>{const id=j(a).id,drop=line(a,id).id;a.v12.journalLines=a.v12.journalLines.filter(x=>x.id!==drop);});
 bad('unbalanced-reversal',(b,a)=>{line(a,j(a).id).debit++;});
 bad('balanced-forged-reversal',(b,a)=>{for(const l of a.v12.journalLines.filter(l=>l.journalId===j(a).id)){if(l.debit)l.debit--;if(l.credit)l.credit--;}});
 bad('rewrite-original-journal',(b,a)=>{const old=b.v12.journalEntries.find(x=>x.sourceType==='payment');line(a,old.id).credit++;});
 bad('extra-journal-line',(b,a)=>{const l=copy(line(a,j(a).id));l.id='EXTRA-LINE490';a.v12.journalLines.push(l);});
 bad('cancel-audit-forgery',(b,a)=>{a.v12.operationLedger.push({id:'FORGED-AUDIT490',kind:'financialCancellation292',action:'cancel',table:'financialVouchers',recordId:'V445',userId:b.users[0].id,at,before:null,after:{id:'V445',status:'cancelled',cancelledAt:v(a,'V445').cancelledAt}});});
 bad('mixed-definition',(b,a)=>{a.financialAccounts[0].openingBalance++;});
 for(const family of ['fx','allocation']){const source=list.find(x=>x.name==='correction.'+family)?.input;if(source)bad(family+'-valuation',(b,a)=>{v(a,'NEXT490').settledBaseAmount326++;},source);}
 const chain=list.find(x=>x.name==='correction.chain')?.input;if(chain){bad('chain-missing-middle',(b,a)=>{a.financialVouchers=a.financialVouchers.filter(v=>v.id!=='NEXT490');},chain);bad('chain-last-reason',(b,a)=>{v(a,'LAST490').correctionReason='FORGED';},chain);bad('chain-rewrite-middle',(b,a)=>{v(a,'NEXT490').amount++;},chain);}
 list.push(...require('./independent490.cjs').cases());
 for(const item of list)if(item.input){item.httpMode=item.accept?'canonical':'adversarial';if(item.input.actor.isFullAdmin!==true)item.httpRequirements=['authenticate-the-specific-actor-role'];}
 return list;
}
module.exports={cases,build,packet,copy};
