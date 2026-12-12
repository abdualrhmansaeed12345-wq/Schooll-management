'use strict';
// Synthetic operations produced by the frozen application. Output is private
// runner data, never a school snapshot or a replacement business-rule engine.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),config=JSON.parse(fs.readFileSync(path.join(root,'.github/school725/inputs.json'),'utf8'));
const releases=new Map([[737,'13.10.545'],[739,'13.10.547'],[740,'13.10.548'],[741,'13.10.549'],[748,'13.10.556'],[754,'13.10.562'],[755,'13.10.563'],[756,'13.10.564'],[757,'13.10.565'],[758,'13.10.566'],[759,'13.10.567'],[760,'13.10.568'],[761,'13.10.569'],[762,'13.10.570'],[763,'13.10.571'],[764,'13.10.572'],[765,'13.10.573'],[766,'13.10.574'],[767,'13.10.575'],[768,'13.10.576']]);
assert(releases.has(config.versionCode));assert.equal(config.versionName,releases.get(config.versionCode));
const app=path.join(root,config.applicationPath),load=relative=>require(path.join(app,relative));
const {books737,copy}=load('Tests/Accounting737/activity-fixtures.cjs');
const {finance}=load('Tests/Transport709/finance-fixture.cjs'),{D}=load('Tests/Transport709/fixture.cjs');
const cases=[],verifyTables=[['invoices'],['bookPurchases'],['financialVouchers'],['studentInvoiceReturns'],['transportAssignments'],['transportHistory292'],['studentItemDeliveries292'],['inventoryReservations292'],['v12','studentCreditApplications326'],['v12','operationLedger'],['v12','journalEntries'],['v12','journalLines']];
function bind(f){f.db.v12.tenant=f.db.v12.tenant||{};f.db.settings.schoolCode=f.db.v12.tenant.schoolId='SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');f.actor.username='registrationadmin510';return f;}
function packet(f,before,after,actor=f.actor){const changes=copy(D.diff(before,after));return {before:copy(before),after:copy(D.apply(before,changes)),actor:copy(actor),changes,compactValidation350:true,operationId:'HTTP737-'+cases.length,serverTime451:'2026-11-11T00:00:00.000Z'};}
function append(name,f,before,after,accepted=true,extra={}){
 const input=packet(f,before,after,extra.actor||f.actor);assert(input.changes.some(c=>!c.ensureCollection));
 if(accepted)f.ctx.SchoolNativeApi337.validate(copy(input));else assert.throws(()=>f.ctx.SchoolNativeApi337.validate(copy(input)),name);
 cases.push({name:'accounting737.'+name,accepted,input,verifyTables,...extra.actor?{actorId737:extra.actor.id}: {},...extra.admission?{expectedAdmission737:extra.admission}:{}});
}
function book(){const f=bind(books737());f.purchase();return f;}
function capture(name,f,action){const before=copy(f.db);action();append(name,f,before,f.db);}
{
 const f=book();capture('book-invoice-exact-cost',f,()=>f.bill());assert.equal(f.sources('bookCost')[0].total,100);assert.equal(f.net('1104-BOOKS'),300);assert.equal(f.net('5102-GENERAL'),100);
}
{
 const f=book(),invoice=f.bill();capture('book-delivery-no-second-cost',f,()=>f.I.deliverStudentItem(f.db,f.actor,f.delivery(invoice.id)));assert.equal(f.sources('bookCost').length,1);
}
{
 const f=book(),invoice=f.bill();f.purchase({id:'LATER-HTTP737',date:'2026-11-06',lines:[{itemType:'book',bookId:'B1',quantity:2,unitCost:300}],paymentPlan:{cash:0,bank:0,credit:600}});
 capture('book-return-original-frozen-cost',f,()=>f.E.returnStudentInvoice(f.db,f.actor,invoice.id,'Synthetic original cost reversal737'));assert.equal(f.sources('bookCost-reversal')[0].total,100);assert.equal(f.net('5102-GENERAL'),0);
}
for(const [name,mutate] of [
 ['book-cost-forged-positive-snapshot',after=>{after.invoices[0].items[0].bookCost737.unitCost=1;}],
 ['book-cost-negative-bound',after=>{after.invoices[0].items[0].bookCost737.unitCost=-1;}],
 ['book-cost-omitted-journal',after=>{const ids=new Set(after.v12.journalEntries.filter(j=>j.sourceType==='bookCost').map(j=>j.id));after.v12.journalEntries=after.v12.journalEntries.filter(j=>!ids.has(j.id));after.v12.journalLines=after.v12.journalLines.filter(l=>!ids.has(l.journalId));}]
]){const f=book(),before=copy(f.db);f.bill();const after=copy(f.db);mutate(after);append(name,f,before,after,false);}
{
 const f=book(),before=copy(f.db);f.bill();const after=copy(f.db);for(const image of [before,after])image.v12.accounts.find(a=>a.id==='5102-GENERAL').posting=false;
 append('book-disabled-cost-account-atomic-rollback',f,before,after,false);
}
function transport(paid=2500){
 const f=bind(finance('owned'));Object.assign(f,{T:f.ctx.SchoolTransportManagement292Core,F:f.ctx.SchoolFinanceCore,E:f.ctx.SchoolErpCore,Y:f.ctx.SchoolFinancialYear326});
 f.invoiceId=f.invoice.id;f.assignmentId=f.db.transportAssignments[0].id;
 if(paid>2500)f.F.post(f.db,f.actor,{id:'MORE-HTTP737',number:'MORE-HTTP737',type:'receipt',invoiceId:f.invoiceId,accountId:'CASH512',date:'2026-10-29',amount:paid-2500});
 f.change=()=>f.T.changeAssignment(f.db,f.actor,f.assignmentId,{transportCreditVersion737:737,creditId:'TC-HTTP737',at:'2026-10-29T02:00:00.000Z',date:'2026-10-29',routeId:'R1',fee:2000,reason:'Synthetic lower transport service fee737',isOnline:true});
 return f;
}
{
 const f=transport();capture('transport-credit-exact-source-posting',f,()=>f.change());const credit=f.db.studentInvoiceReturns[0];assert.equal(credit.appliedAmount737,1000);assert.equal(credit.retainedAmount737,0);assert.equal(f.db.invoices[0].paid,3500);
}
{
 const f=transport(5000);capture('transport-paid-source-retains-real-credit',f,()=>f.change());assert.equal(f.db.studentInvoiceReturns[0].retainedAmount737,1000);
}
function laterCredit(){
 const f=transport(5000),credit=f.change().adjustment;
 f.ctx.SchoolFeeSettings292.saveDefinition(f.db,f.actor,{id:'ACT-HTTP737',classId:'C1',yearId:'Y1',name:'Synthetic independent activity737',amount:800,dueDate:'2026-10-29',term:'الفصل الأول',feeType:'activity',active:true});
 const later=f.E.invoice(f.db,f.actor,{id:'LATER-INV-HTTP737',studentId:'S1',classId:'C1',date:'2026-10-29',term:'الفصل الأول',items:[{type:'fee',feePlanId:'ACT-HTTP737',quantity:1,unitPrice:800}],discount:0});f.F.postInvoiceJournal(f.db,f.actor,later);
 f.credit=credit;f.laterId=later.id;f.application={id:'USE-HTTP737',sourceAdjustmentId:credit.sourceAdjustmentId,targetInvoiceId:later.id,amount:800,date:'2026-10-29'};return f;
}
{
 const f=laterCredit();capture('transport-retained-credit-later-invoice-application',f,()=>f.F.applyStudentCredit(f.db,f.actor,f.application));assert.equal(f.Y.adjustmentRemaining(f.db,f.credit.sourceAdjustmentId),200);assert.equal(f.F.remaining(f.db.invoices.find(i=>i.id===f.laterId)),0);
}
{
 const f=transport(),before=copy(f.db);f.change();const after=copy(f.db),credit=after.studentInvoiceReturns[0];after.v12.journalLines.find(l=>l.journalId===credit.journalId&&l.accountId==='1103-AR').studentId='S2';append('transport-credit-forged-student-scope',f,before,after,false);
}
{
 const f=laterCredit(),before=copy(f.db);f.F.applyStudentCredit(f.db,f.actor,f.application);const after=copy(f.db);after.v12.studentCreditApplications326.find(a=>a.id===f.application.id).date='2026-10-28';after.v12.operationLedger.find(a=>a.id==='AUD-'+f.application.id).after.date='2026-10-28';append('transport-application-forged-earlier-date',f,before,after,false);
}
{
 const f=laterCredit();f.db.students.find(s=>s.id==='S1').branchId='BR2';for(const invoice of f.db.invoices)invoice.branchId='BR2';f.credit.branchId='BR2';for(const line of f.db.v12.journalLines)line.branchId='BR2';
 const actor={id:'SCOPED-HTTP737',username:'scoped-finance737',name:'Synthetic restricted accountant737',role:'accountant',active:true,isFullAdmin:false,officePermissions:{finance:{view:true,edit:true}},roleTemplatePermissions:{finance:{view:true,edit:true}},roleTemplateScope:{branchMode:'selected',branchIds:['BR1'],academicYearMode:'all',financialYearMode:'all',dataScope:'school',dataTypes:['financial']}};
 f.db.users.push(actor);const before=copy(f.db);f.F.applyStudentCredit(f.db,{...actor,isFullAdmin:true},f.application);append('transport-application-stored-role-endpoint-denied',f,before,f.db,false,{actor,admission:{httpStatus:403,code:'FULL_ADMIN_REQUIRED'}});
}
for(const orphan of [true,false]){
 const f=laterCredit(),before=copy(f.db);f.F.applyStudentCredit(f.db,f.actor,f.application);
 const after=copy(before);after.v12.studentCreditApplications326=copy(f.db.v12.studentCreditApplications326);
 if(orphan)after.v12.studentCreditApplications326.find(a=>a.id===f.application.id).sourceAdjustmentId='UNVERIFIED-CREDIT';
 append(orphan?'transport-application-extension-only-unverified-source':'transport-application-extension-only-missing-effects',f,before,after,false);
}
{
 const f=laterCredit(),before=copy(f.db),after=copy(before);after.v12.studentCreditApplications326={invalidCollection737:true};
 append('transport-application-extension-only-malformed-collection',f,before,after,false);
}
const output=process.argv[2];assert(output,'Pass the private output JSON path.');fs.writeFileSync(output,JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,release737:true,cases}));
console.log(JSON.stringify({suite:'Accounting737',cases:cases.length,accepted:cases.filter(c=>c.accepted).length,rejected:cases.filter(c=>!c.accepted).length,scopedActorCases:cases.filter(c=>c.actorId737).length,applicationTree:config.applicationTree}));
