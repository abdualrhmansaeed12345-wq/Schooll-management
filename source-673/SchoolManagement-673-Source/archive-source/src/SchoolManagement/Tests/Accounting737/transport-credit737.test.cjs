'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {finance}=require('../Transport709/finance-fixture.cjs');
const {clone,D,validate,raw,currentBundle}=require('../Transport709/fixture.cjs');
function fixture(paid=2500){
 const f=finance('owned');Object.assign(f,{T:f.ctx.SchoolTransportManagement292Core,F:f.ctx.SchoolFinanceCore,Y:f.ctx.SchoolFinancialYear326,A:f.ctx.SchoolAccountingV56Core,E:f.ctx.SchoolErpCore});
 vm.runInContext(fs.readFileSync(raw+'/operation-batch305.js','utf8'),f.ctx);
 f.invoiceId=f.invoice.id;f.assignmentId=f.db.transportAssignments[0].id;
 f.step=action=>{const before=clone(f.db),result=action(),changes=D.diff(before,f.db);validate(before,changes,f.actor);const groups=f.ctx.SchoolOperationBatch305.batches(changes,f.db,1);assert.equal(groups.filter(g=>g.some(c=>!c.ensureCollection)).length,changes.some(c=>!c.ensureCollection)?1:0,'all financial and assignment effects remain one atomic group');let image=before;for(const group of groups){validate(image,group,f.actor);image=D.apply(image,group);}return result;};
 if(paid===0)f.step(()=>f.F.cancel(f.db,f.actor,'RC709-owned'));
 else if(paid>2500)f.step(()=>f.F.post(f.db,f.actor,{id:'MORE737',number:'MORE737',type:'receipt',invoiceId:f.invoiceId,accountId:'CASH512',date:'2026-10-29',amount:paid-2500}));
 f.input=(extra={})=>({transportCreditVersion737:737,creditId:'TC737-TEST',at:'2026-10-29T02:00:00.000Z',date:'2026-10-29',routeId:'R1',fee:2000,reason:'تخفيض رسوم خدمة النقل غير المقدمة',isOnline:true,...extra});
 f.change=extra=>f.step(()=>f.T.changeAssignment(f.db,f.actor,f.assignmentId,f.input(extra)));
 f.cancel=extra=>f.step(()=>f.T.cancelAssignment(f.db,f.actor,f.assignmentId,f.input({refundAmount:1000,...extra})));
 f.invoice=()=>f.db.invoices.find(i=>i.id===f.invoiceId);
 f.net=id=>Math.round(f.db.v12.journalLines.filter(l=>l.accountId===id).reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0)*100)/100;
 f.revenue=()=>f.db.v12.accounts.filter(a=>a.type==='revenue').reduce((sum,a)=>sum+f.net(a.id),0);
 return f;
}
test('737 actual mixed invoice credit posts revenue/AR once and caps subsequent collection',()=>{
 const f=fixture(),cash=f.net('1101-CASH'),old=clone(f.invoice()),result=f.change(),credit=result.adjustment;
 assert.equal(credit.total,1000);assert.equal(credit.appliedAmount737,1000);assert.equal(credit.retainedAmount737,0);
 assert.equal(f.revenue(),-4000);assert.equal(f.net('1103-AR'),1500);assert.equal(f.net('1101-CASH'),cash);
 assert.equal(f.invoice().total,old.total);assert.equal(f.invoice().accountingVersion737,old.accountingVersion737);assert.equal(f.invoice().paidCash,2500);assert.equal(f.invoice().paid,3500);assert.equal(f.invoice().creditApplied,1000);assert.equal(f.F.remaining(f.invoice()),1500);
 const transport=f.T.invoiceTransport734(f.db,f.invoice());assert.equal(transport.billed,2000);assert.equal(transport.collected,1500);assert.equal(transport.creditApplied,0);assert.equal(transport.balance,500);assert.equal(f.report().revenue,2000);assert.equal(f.report().receivable,500);
 assert.throws(()=>f.F.post(f.db,f.actor,{id:'OVER737',number:'OVER737',type:'receipt',invoiceId:f.invoiceId,accountId:'CASH512',date:'2026-10-29',amount:1501}),/متبقي|أكبر|تتجاوز/);
 f.step(()=>f.F.post(f.db,f.actor,{id:'FINAL737',number:'FINAL737',type:'receipt',invoiceId:f.invoiceId,accountId:'CASH512',date:'2026-10-29',amount:1500}));assert.equal(f.F.remaining(f.invoice()),0);assert.equal(f.net('1103-AR'),0);
});
test('737 unpaid and partly paid full transport cancellation retain original mixed invoice',()=>{
 for(const paid of [0,2500]){const f=fixture(paid),cash=f.net('1101-CASH'),out=f.cancel({refundAmount:3000});assert.equal(out.assignment.active,false);assert.equal(f.invoice().total,5000);assert(!f.invoice().returnId);assert.equal(f.invoice().status,'posted');assert.equal(f.revenue(),-2000);assert.equal(f.net('1103-AR'),2000-paid);assert.equal(f.net('1101-CASH'),cash);assert.equal(out.financial.appliedAmount737,Math.min(3000,5000-paid));assert.equal(out.financial.retainedAmount737,Math.max(0,paid-2000));}
});
test('737 fully paid reduction is an actual available student credit and can settle a later invoice natively',()=>{
 const f=fixture(5000),credit=f.change().adjustment;assert.equal(credit.appliedAmount737,0);assert.equal(credit.retainedAmount737,1000);assert.equal(f.net('1103-AR'),-1000);assert.equal(f.Y.adjustmentRemaining(f.db,credit.sourceAdjustmentId),1000);assert.equal(f.invoice().paidCash,5000);
 f.ctx.SchoolFeeSettings292.saveDefinition(f.db,f.actor,{id:'ACT737',classId:'C1',yearId:'Y1',name:'نشاط مدرسي مستقل',amount:800,dueDate:'2026-10-29',term:'الفصل الأول',feeType:'activity',active:true});
 const later=f.step(()=>{const row=f.E.invoice(f.db,f.actor,{id:'LATER737',studentId:'S1',classId:'C1',date:'2026-10-29',term:'الفصل الأول',items:[{type:'fee',feePlanId:'ACT737',quantity:1,unitPrice:800}],discount:0});f.F.postInvoiceJournal(f.db,f.actor,row);return row;});
 const input={id:'USE737-CREDIT',sourceAdjustmentId:credit.sourceAdjustmentId,targetInvoiceId:later.id,amount:800,date:'2026-10-29'};
 f.step(()=>f.F.applyStudentCredit(f.db,f.actor,input));assert.equal(f.F.remaining(later),0);assert.equal(f.Y.adjustmentRemaining(f.db,credit.sourceAdjustmentId),200);assert.equal(f.net('1103-AR'),-200);
 const before=clone(f.db);assert.equal(f.F.applyStudentCredit(f.db,f.actor,input).id,input.id);assert.deepEqual(clone(f.db),before);assert.throws(()=>f.F.applyStudentCredit(f.db,f.actor,{...input,id:'USE737-AGAIN',amount:201}),/أكبر|متبقي|الرصيد/);
});
test('737 changing then cancelling credits only the remaining source transport once',()=>{
 const f=fixture(0);f.change();f.cancel({creditId:'TC737-CANCEL2',at:'2026-10-29T03:00:00.000Z',refundAmount:2000});assert.equal(f.revenue(),-2000);assert.equal(f.net('1103-AR'),2000);assert.equal(f.db.studentInvoiceReturns.length,2);assert.equal(f.T.invoiceTransport734(f.db,f.invoice()).billed,0);
 assert.throws(()=>f.E.cancelInvoice(f.db,f.actor,f.invoiceId),/تسوية نقل/);
});
test('737 zero credit and no-refund policy never reverse a whole unpaid invoice',()=>{
 for(const noRefund of [false,true]){const f=fixture(0);if(noRefund)f.db.settings.transportManagement292.refundMethod='none';const out=f.cancel({refundAmount:noRefund?3000:0});assert.equal(out.financial,null);assert.equal(f.invoice().total,5000);assert.equal(f.F.remaining(f.invoice()),5000);assert.equal(f.revenue(),-5000);assert.equal(f.db.studentInvoiceReturns.length,0);}
});
test('737 exact retry is idempotent and altered command ID reuse is rejected atomically',()=>{
 const f=fixture(),input=f.input(),out=f.change(),before=clone(f.db),retry=f.T.changeAssignment(f.db,f.actor,f.assignmentId,input);assert.equal(retry.adjustment.id,out.adjustment.id);assert.deepEqual(clone(f.db),before);assert.throws(()=>f.T.changeAssignment(f.db,f.actor,f.assignmentId,{...input,fee:1500}),/مختلف/);assert.deepEqual(clone(f.db),before);
});
test('737 unsupported cash, FX, unposted sources and ambiguous fare lineage fail without a partial write',()=>{
 const scenarios=[
  f=>({refundAccountId:'CASH512'}),
  f=>{f.invoice().currency='USD';return {};},
  f=>{delete f.invoice().currency;f.db.settings.legacyCurrency='USD';return {};},
  f=>{f.db.v12.journalEntries=f.db.v12.journalEntries.filter(j=>j.sourceType!=='invoice');return {};},
  f=>{f.db.studentInvoiceReturns.push({id:'LEGACY-CREDIT',source:'transport292',invoiceId:f.invoiceId,total:500,status:'posted'});return {};},
  f=>{f.db.transportHistory292.push({id:'FARE-INCREASE',assignmentId:f.assignmentId,action:'changeSubscription',difference:2000,adjustmentId:'OTHER-INV'});return {};},
  f=>{f.db.transportAssignments[0].fee=5000;return {fee:0};},
  f=>{f.db.v12.accounts.find(a=>a.id==='1103-AR').active=false;return {};},
  f=>({fee:''}),f=>({fee:true}),f=>({date:'2026-10-28'}),
 ];
 for(const setup of scenarios){const f=fixture(),extra=setup(f),before=clone(f.db);assert.throws(()=>f.T.changeAssignment(f.db,f.actor,f.assignmentId,f.input(extra)));assert.deepEqual(clone(f.db),before);}
});
test('737 transport permission does not grant financial credit rights or another branch',()=>{
 for(const configure of [f=>{f.actor.role='supervisor';delete f.actor.isFullAdmin;},f=>{f.actor.branchId='OTHER';f.actor.isFullAdmin=false;f.db.transportAssignments[0].branchId='SOURCE';},f=>{f.db.settings.closedYearIds=['Y1'];}]){const f=fixture();configure(f);const before=clone(f.db);assert.throws(()=>f.T.changeAssignment(f.db,f.actor,f.assignmentId,f.input()));assert.deepEqual(clone(f.db),before);}
});
test('737 source credit journal and original invoice cannot be reversed alone even when credit is unused',()=>{
 const f=fixture(5000),credit=f.change().adjustment,before=clone(f.db);assert.throws(()=>f.A.reverseJournal(f.db,f.actor,credit.journalId,'تصحيح غير مترابط'),/تسوية النقل/);const original=f.db.v12.journalEntries.find(j=>j.sourceType==='invoice'&&j.sourceId===f.invoiceId);assert.throws(()=>f.A.reverseJournal(f.db,f.actor,original.id,'تصحيح غير مترابط'),/تسوية النقل/);assert.deepEqual(clone(f.db),before);
});
test('737 native replay requires every posting, application, source and audit effect exactly',()=>{
 const f=fixture(),before=clone(f.db);f.T.changeAssignment(f.db,f.actor,f.assignmentId,f.input());const after=clone(f.db);
 const variants=[
  d=>{d.v12.journalEntries=d.v12.journalEntries.filter(j=>!j.transportCredit737);},
  d=>{d.v12.journalLines.find(l=>l.journalId==='TRN-JV-TC737-TEST').debit+=1;},
  d=>{d.v12.journalLines.find(l=>l.accountId==='1103-AR'&&l.journalId==='TRN-JV-TC737-TEST').studentId='S2';},
  d=>{d.v12.studentCreditApplications326=[];},
  d=>{d.invoices.find(i=>i.id===f.invoiceId).paid=2500;},
  d=>{d.studentInvoiceReturns[0].total=2000;},
  d=>{d.v12.journalEntries.find(j=>j.transportCredit737).transportCredit737.sourceJournalId='MISSING';},
  d=>{d.transportHistory292.at(-1).transportCredit737.fee=1000;},
  d=>{d.v12.operationLedger=d.v12.operationLedger.filter(l=>l.id!=='TRN-AUD-TC737-TEST');},
  d=>{d.financialAccounts[0].openingBalance+=1000;},
 ];
 for(const mutate of variants){const forged=clone(after);mutate(forged);assert.throws(()=>validate(before,D.diff(before,forged),f.actor));}
});
test('737 new partial credits recognize on their own date instead of restating earlier service months',()=>{
 const f=fixture();const line=f.invoice().items.find(l=>l.isTransport);line.servicePeriod695={version:695,from:'2026-09-01',to:'2026-12-31',cycle:'annual'};
 const earlier=f.report({month:'2026-09'}).revenue;f.change();assert.equal(f.report({month:'2026-09'}).revenue,earlier);const october=f.report();assert.equal(october.details.filter(r=>r.kind==='transportCredit').reduce((n,r)=>n+r.revenue,0),-100000);assert.equal(f.T.invoiceTransport734(f.db,f.invoice(),{to:'2026-10-28'}).billed,3000);
});
test('737 real transport UI submits a financial command and preserves form/database on a failed save',async()=>{
 const f=fixture(),{ui}=require('../TransportRepair512/ui-fixture.cjs'),h=ui(f.db,{preflight:false});vm.runInContext(currentBundle(),h.ctx,{filename:'current-local-business-rules512.js'});for(const file of ['local-validation512-core.js','local-validation512.js'])vm.runInContext(fs.readFileSync(raw+'/'+file,'utf8'),h.ctx,{filename:file});
 await h.click('assignment-change',f.assignmentId);assert(h.modalOpen);const values={tm292ChangeFee:2000,tm292ChangeReason:'تخفيض رسوم النقل غير المقدمة',tm737CreditDate:'2026-10-29'};const before=clone(h.database);h.failSave();await h.submit('tm292Change',values);assert(h.modalOpen);assert.deepEqual(clone(h.database),before);assert.match(h.error,/حفظ/);
 h.failSave(false);await h.submit('tm292Change',values);assert.equal(h.error,'');assert.equal(h.saved.length,1);assert.equal(h.database.studentInvoiceReturns[0].transportCreditVersion737,737);assert.equal(h.database.invoices[0].remaining,1500);validate(before,D.diff(before,h.database),f.actor);
});
test('737 transport-only unpaid cancellation reduces its full source once without cancelling the invoice',()=>{
 const {fixture:baseFixture}=require('../TransportRepair512/ui-fixture.cjs'),{native}=require('../Transport709/fixture.cjs'),db=baseFixture(),ctx=native(),E=ctx.SchoolErpCore,F=ctx.SchoolFinanceCore,T=ctx.SchoolTransportManagement292Core,actor=db.users[0];
 ctx.crypto=require('node:crypto').webcrypto;vm.runInContext(fs.readFileSync(raw+'/record-ids302.js','utf8'),ctx);db.invoices=[];db.transportAssignments=[];db.settings.transportManagement292.blockSensitiveOffline=false;const before=clone(db),invoice=E.invoice(db,actor,{id:'PURE-TR737',studentId:'S1',classId:'C1',date:'2026-10-29',term:'الفصل الأول',items:[{type:'fee',isTransport:true,busId:'B1',routeId:'R1',quantity:1,unitPrice:3000}],discount:0});F.postInvoiceJournal(db,actor,invoice);validate(before,D.diff(before,db),actor);
 const original=clone(db),assignment=db.transportAssignments.find(a=>a.invoiceId===invoice.id);T.cancelAssignment(db,actor,assignment.id,{transportCreditVersion737:737,creditId:'PURE737-CANCEL',at:'2026-10-29T02:00:00.000Z',date:'2026-10-29',refundAmount:3000,reason:'إلغاء الخدمة كاملة قبل تقديمها',isOnline:true});validate(original,D.diff(original,db),actor);
 const saved=db.invoices.find(i=>i.id===invoice.id);assert.equal(saved.total,3000);assert.equal(saved.paid,3000);assert.equal(F.remaining(saved),0);assert(!saved.returnId);assert.equal(db.v12.journalLines.filter(l=>l.accountId==='1103-AR').reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0),0);
});
test('737 sequential server ACK replay preserves the historical clock contract',()=>{
 const f=fixture(),serverBefore=clone(f.db),firstBefore=clone(f.db);f.T.changeAssignment(f.db,f.actor,f.assignmentId,f.input());const first=D.diff(firstBefore,f.db),serverAfter=D.apply(serverBefore,first);validate(serverBefore,first,f.actor);
 const nextBefore=clone(f.db);f.T.changeAssignment(f.db,f.actor,f.assignmentId,f.input({creditId:'NEXT737',at:'2026-10-29T03:00:00.000Z',fee:1500}));validate(serverAfter,D.diff(nextBefore,f.db),f.actor);
});
test('737 retained credit source witnesses and old application/line records cannot be omitted or forged',()=>{
 const f=fixture(5000),credit=f.change().adjustment;f.step(()=>f.F.cancel(f.db,f.actor,'MORE737'));
 const before=clone(f.db),input={id:'USE-SOURCE737',sourceAdjustmentId:credit.sourceAdjustmentId,targetInvoiceId:f.invoiceId,amount:500,date:'2026-10-29'};f.step(()=>f.F.applyStudentCredit(f.db,f.actor,input));assert.equal(f.T.invoiceTransport734(f.db,f.invoice()).balance,500);
 const after=clone(f.db),missing=[
  d=>{d.studentInvoiceReturns=[];},
  d=>{d.v12.journalEntries=d.v12.journalEntries.filter(j=>j.id!==credit.journalId);},
  d=>{d.v12.journalEntries=d.v12.journalEntries.filter(j=>j.sourceType!=='invoice');},
  d=>{d.v12.journalLines=d.v12.journalLines.filter(l=>l.journalId!==credit.journalId);},
 ];
 for(const remove of missing){const b=clone(before),a=clone(after);remove(b);remove(a);assert.throws(()=>validate(b,D.diff(b,a),f.actor));}
 for(const mutate of [d=>{d.v12.journalLines.find(l=>l.journalId===credit.journalId).debit+=1;},d=>{d.v12.studentCreditApplications326[0].amount=1;},d=>{d.studentInvoiceReturns=[];},d=>{d.v12.journalEntries.find(j=>j.id===credit.journalId).status='reversed';}]){const forged=clone(after);mutate(forged);assert.throws(()=>validate(after,D.diff(after,forged),f.actor));}
});
test('737 retained credit application rejects backdating and role-template branch scope before changing any balance',()=>{
 for(const scoped of [false,true]){const f=fixture(5000),credit=f.change().adjustment;f.step(()=>f.F.cancel(f.db,f.actor,'MORE737'));let actor=f.actor;
  if(scoped){f.db.students.find(s=>s.id==='S1').branchId='BR2';f.invoice().branchId='BR2';f.db.studentInvoiceReturns[0].branchId='BR2';for(const l of f.db.v12.journalLines.filter(l=>l.journalId===credit.journalId))l.branchId='BR2';actor={id:'SCOPED737',username:'accountant737',role:'accountant',active:true,roleTemplatePermissions:{finance:{view:true,edit:true}},roleTemplateScope:{branchMode:'selected',branchIds:['BR1']}};f.db.users.push(actor);}
  const input={id:'DENIED-USE737',sourceAdjustmentId:credit.sourceAdjustmentId,targetInvoiceId:f.invoiceId,amount:100,date:scoped?'2026-10-29':'2026-10-28'},before=clone(f.db);assert.throws(()=>f.F.applyStudentCredit(f.db,actor,input),scoped?/نطاق/:/تاريخ/);assert.deepEqual(clone(f.db),before);
  f.F.applyStudentCredit(f.db,{...actor,isFullAdmin:true},{...input,date:'2026-10-29'});if(!scoped){f.db.v12.studentCreditApplications326.at(-1).date=input.date;f.db.v12.operationLedger.find(l=>l.id==='AUD-'+input.id).after.date=input.date;}assert.throws(()=>validate(before,D.diff(before,f.db),actor));
 }
});
test('737 extension-only orphan and unported credit applications cannot be added, edited or deleted',()=>{
 const f=fixture(5000),credit=f.change().adjustment;f.step(()=>f.F.cancel(f.db,f.actor,'MORE737'));
 const before=clone(f.db);f.F.applyStudentCredit(f.db,f.actor,{id:'GUARD737-USE',sourceAdjustmentId:credit.sourceAdjustmentId,targetInvoiceId:f.invoiceId,amount:100,date:'2026-10-29'});
 const application=clone(f.db.v12.studentCreditApplications326.find(a=>a.id==='GUARD737-USE'));
 for(const source of ['orphan','orphan-zero','unported'])for(const action of ['add','edit','delete']){
  const b=clone(before),a=clone(before),row={...application,sourceAdjustmentId:source.startsWith('orphan')?'UNVERIFIED-CREDIT':application.sourceAdjustmentId,...(source==='orphan-zero'?{amount:0}:{})};
  if(source==='unported')for(const image of [b,a]){delete image.v12.journalEntries.find(j=>j.id===credit.journalId).transportCredit737;delete image.studentInvoiceReturns.find(r=>r.id===credit.id).transportCreditVersion737;delete image.transportHistory292.find(h=>h.transportCredit737).transportCredit737;}
  if(action!=='add')b.v12.studentCreditApplications326.push(clone(row));
  if(action!=='delete')a.v12.studentCreditApplications326.push({...row,...(action==='edit'?{amount:101}:{})});
  const changes=D.diff(b,a);assert(changes.every(c=>c.path[0]==='v12'&&c.path[1]==='studentCreditApplications326'));
  assert.throws(()=>validate(b,changes,f.actor),/تخصيص رصيد الطالب يحتاج مصدر نقل/);
 }
});
test('737 linked credit application alone rejects missing invoice and audit effects',()=>{
 const f=fixture(5000),credit=f.change().adjustment;f.step(()=>f.F.cancel(f.db,f.actor,'MORE737'));
 const before=clone(f.db);f.F.applyStudentCredit(f.db,f.actor,{id:'GUARD737-PARTIAL',sourceAdjustmentId:credit.sourceAdjustmentId,targetInvoiceId:f.invoiceId,amount:100,date:'2026-10-29'});
 const after=clone(before);after.v12.studentCreditApplications326=clone(f.db.v12.studentCreditApplications326);
 assert.throws(()=>validate(before,D.diff(before,after),f.actor),/تسوية النقل لا تطابق كامل القيد/);
});
test('737 empty credit application collection initialization has no financial effect',()=>{
 const f=fixture(),before=clone(f.db);delete before.v12.studentCreditApplications326;
 const after=clone(before);after.v12.studentCreditApplications326=[];
 const changes=D.diff(before,after);assert(changes.length>0);validate(before,changes,f.actor);
 assert.deepEqual(clone(after.invoices),clone(before.invoices));assert.deepEqual(clone(after.v12.journalEntries),clone(before.v12.journalEntries));
});
test('737 malformed credit application collection replacements fail before row coercion',()=>{
 const f=fixture(),before=clone(f.db);delete before.v12.studentCreditApplications326;
 for(const value of [null,{},'broken',false,0,1]){
  const after=clone(before);after.v12.studentCreditApplications326=value;
  assert.throws(()=>validate(before,D.diff(before,after),f.actor),/تخصيصات رصيد الطالب يجب أن تكون قائمة/);
 }
});
