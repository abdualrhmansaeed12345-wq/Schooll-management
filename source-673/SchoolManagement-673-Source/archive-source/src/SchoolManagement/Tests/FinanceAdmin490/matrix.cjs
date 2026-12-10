'use strict';
// Canonical client actions only. All records and accounts are synthetic.
const F=require('./fixtures.cjs'),H=F.H,D=require('../../Resources/Raw/operation-delta250.js');
const Fin=require('../Sync445/financial-management-fixture.cjs'),Y=require('../Sync445/year-fixture.cjs'),Aca=require('../Academic489/fixture.cjs');
const Mut=require('../SyncMutations470/build-fixtures.cjs'),Intake=require('../SyncIntake450/fixtures.cjs'),Building=require('../BuildingSync474/fixtures.cjs'),Activities=require('../ActivitiesSync475/fixtures.cjs');
const clone=F.copy,day='2026-10-25';
function input(before,after,actor=before.users[0]){const changes=clone(D.diff(before,after));return {before:clone(before),after:clone(D.apply(before,changes)),actor:clone(actor),changes,compactValidation350:true,operationId:'OP-SYNTHETIC-FINADMIN490'};}
function base(ctx){
 const d=Y.fixture();d.staff=[{id:'STF490',name:'Synthetic salaried staff',type:'employee',salary:1000,active:true},{id:'DRIVER490',name:'Synthetic licensed driver',type:'driver',active:true,licenseExpiry:'2030-12-31'}];
 d.staffYears=[{id:'SY490',staffId:'STF490',yearId:1,active:true}];
 d.financialAccounts.push({id:'BANK490',name:'Synthetic bank',type:'bank',currency:'YER',openingBalance:10000,active:true});
 d.financialAccounts.find(a=>a.id==='CASH1').openingBalance=10000;
 ctx.SchoolInventoryManagement292Core.init(d);ctx.SchoolTransportManagement292Core.init(d);
 d.schoolWarehouses.push({id:'W2490',name:'Synthetic second warehouse',active:true});
 return d;
}
async function cases(){
 const out=[];
 async function add(name,family,build,accept=true,extra={}){try{const x=await build();for(const image of [x.before,x.after])for(const u of image.users||[])if(!u.username)u.username='synthetic490-'+String(u.id).toLowerCase();if(!x.actor.username)x.actor.username=x.before.users.find(u=>String(u.id)===String(x.actor.id))?.username;out.push({name,family,accept,input:x,...extra});}catch(e){out.push({name,family,accept,fixtureError:e.message});}}
 for(const action of Object.keys(Fin.actions))await add('financial-management.'+action,'financial-management',()=>{const f=Fin.fixture(action);return input(f.before,f.after,f.actor);});
 for(const c of Mut.cases())if(c.accept||/^update\.(missing-audit|missing-ledger|actor|business-before|business-after|closed-year|foreign-class)$/.test(c.name))await add('fees.'+c.name,c.name.startsWith('inventory-')?'inventory-definitions':c.name.startsWith('financial-')?'financial-definitions':'fees',()=>c.input,c.accept);
 for(const name of ['structure','share','invoiceBoys','invoiceGirls','legacyStructure'])await add('academic.'+name,name.startsWith('invoice')?'books-and-invoices':'academic-structure',()=>Aca[name]());
 for(const name of ['crossGrade','oversell'])await add('academic.reject.'+name,'books-and-invoices',()=>Aca[name](),false);
 const intake=await Intake.make(1);
 for(const [name,x]of Object.entries(intake.cases))await add('intake.'+name,name.startsWith('profile')?'school-profile':name==='guardian_accounts'?'accounts':'registration',()=>x);
 for(const name of ['floor.create','room.create','class.link'])await add('building.'+name,'building',async()=>{const f=await Building.scenario(name);return f.input;});
 for(const name of ['floor.update','floor.deactivate','floor.activate','room.update','room.deactivate','room.activate','class.move','supervisor.create'])await add('building.'+name,'building',async()=>{const f=await Building.mutation(name);return f.input;});
 for(const name of ['radio','radio.participants','radio.segment','assembly','assembly.school','radio.edit','assembly.edit','radio.delete','assembly.delete'])await add('activities.'+name,'activities-and-notifications',async()=>{const f=await Activities.scenario(name);return f.input;});
 for(const n of [0,199])await add('calendar.offline-'+n,'calendar',async()=>{const f=await F.calendar(n,{values:{term1End:'2026-12-30',term2Start:'2027-01-02',dayStart:'08:00',lessonMinutes:35}});return input(f.before,f.after);});
 await add('years.close','year-lifecycle',()=>{const b=Y.fixture(),a=clone(b);Y.close(a);return input(b,a);});
 await add('years.reopen','year-lifecycle',()=>{const b=Y.fixture();Y.close(b);const a=clone(b);Y.reopen(a);return input(b,a);});
 async function business(name,family,mutate,prepare){await add(name,family,()=>{const ctx=H.context448(),d=base(ctx),u=d.users[0];prepare?.(ctx,d,u);const before=clone(d);mutate(ctx,d,u);return input(before,d,u);});}
 const voucher=(id,extra={})=>({id,number:'QA490-'+id,type:'payment',date:day,method:'cash',accountId:'CASH1',amount:100,currency:'YER',exchangeRate:1,description:'Synthetic payment',partyName:'Synthetic supplier',...extra});
 await business('finance.invoice-fee','invoices',(c,d,u)=>{const i=c.SchoolErpCore.invoice(d,u,{id:'I490',number:'QA490-INVOICE',studentId:'S2',classId:'C1',date:day,term:'الفصل الأول',items:[{type:'fee',feePlanId:'FP1',quantity:1,unitPrice:1000}]});c.SchoolFinanceCore.postInvoiceJournal(d,u,i);});
 await business('finance.cash-receipt','receipts',(c,d,u)=>c.SchoolFinanceCore.post(d,u,voucher('REC490',{type:'receipt',invoiceId:'I445',studentId:'S1'})));
 await business('finance.bank-receipt','receipts',(c,d,u)=>c.SchoolFinanceCore.post(d,u,voucher('REC-BANK490',{type:'receipt',invoiceId:'I445',studentId:'S1',method:'bank',accountId:'BANK490'})));
 await business('finance.expense','expenses',(c,d,u)=>c.SchoolFinanceCore.post(d,u,voucher('EXP490',{category:'Synthetic office expense'})));
 await business('finance.salary','payroll',(c,d,u)=>c.SchoolFinanceCore.post(d,u,voucher('SAL490',{staffId:'STF490',expenseKind:'staffSalary',expensePeriod:'2026-10',category:'راتب'})));
 await business('finance.staff-advance','payroll',(c,d,u)=>c.SchoolFinanceCore.post(d,u,voucher('ADV490',{staffId:'STF490',expenseKind:'staffAdvance',category:'سلفة'})),(c,d,u)=>c.SchoolFinanceCore.post(d,u,voucher('SAL-BASE490',{staffId:'STF490',expenseKind:'staffSalary',expensePeriod:'2026-10',category:'راتب',amount:1000})));
 await business('finance.staff-repayment','payroll',(c,d,u)=>c.SchoolFinanceCore.post(d,u,voucher('RETURN490',{type:'receipt',staffId:'STF490',receiptKind:'staffRepayment',amount:50})));
 await business('finance.supplier-payment','supplier-payments',(c,d,u)=>c.SchoolFinanceCore.post(d,u,voucher('SUP-PAY490',{purchaseId:'P445'})));
 await business('finance.cancel-receipt','corrections',(c,d,u)=>c.SchoolFinanceCore.deleteVoucher(d,u,'V445'));
 await business('finance.correct-receipt','corrections',(c,d,u)=>c.SchoolFinanceCore.correct(d,u,'V445',voucher('COR490',{type:'receipt',invoiceId:'I445',studentId:'S1',amount:300,correctionReason:'Synthetic correction keeps original'})));
 await business('books.purchase','book-purchases',(c,d,u)=>{const p=c.SchoolErpCore.purchase(d,u,{id:'PUR490',number:'QA490-PURCHASE',supplierId:'SUP1',warehouseId:'W1',date:day,currency:'YER',lines:[{bookId:'B1',quantity:3,unitCost:250}]});c.SchoolFinanceCore.postPurchaseJournal(d,u,p);});
 await business('books.stock-transfer','stock-transfers',(c,d,u)=>c.SchoolErpCore.transfer(d,u,{id:'TR490',bookId:'B1',fromId:'W1',toId:'W2490',quantity:3,date:day}));
 const bookInvoice=(c,d,u)=>{const i=c.SchoolErpCore.invoice(d,u,{id:'BOOK490',number:'QA490-BOOK',studentId:'S1',classId:'C1',date:day,term:'الفصل الأول',items:[{type:'book',bookId:'B1',warehouseId:'W1',quantity:1,unitPrice:500}]});c.SchoolFinanceCore.postInvoiceJournal(d,u,i);};
 await business('books.invoice-and-delivery','book-deliveries',(c,d,u)=>{bookInvoice(c,d,u);c.SchoolErpCore.distribute(d,u,{id:'DIST490',classId:'C1',studentId:'S1',bookId:'B1',warehouseId:'W1',received:true});});
 const transport=(c,d,u)=>{c.SchoolTransportManagement292Core.saveVehicle(d,u,{id:'BUS490',name:'Synthetic bus',plate:'QA490',capacity:12,driverId:'DRIVER490'});c.SchoolTransportManagement292Core.saveRoute(d,u,{id:'ROUTE490',name:'Synthetic route',code:'QA490',busId:'BUS490',capacity:12,yearId:1,fee:300});};
 await business('transport.vehicle-route-stop','transport',(c,d,u)=>{transport(c,d,u);c.SchoolTransportManagement292Core.saveStop(d,u,{id:'STOP490',routeId:'ROUTE490',name:'Synthetic stop',order:1,direction:'morning'});});
 await business('transport.vehicle-update','transport',(c,d,u)=>c.SchoolTransportManagement292Core.saveVehicle(d,u,{...d.buses[0],name:'Synthetic updated bus',studentCapacity:14,capacity:14}),transport);
 await business('transport.route-update','transport',(c,d,u)=>c.SchoolTransportManagement292Core.saveRoute(d,u,{...d.routes[0],name:'Synthetic updated route',fee:350}),transport);
 await business('staff.approve-leave','staff-attendance-and-leave',(c,d,u)=>{const R=require('../../Resources/Raw/request-decision406-core.js'),K=require('../../Resources/Raw/staff-attendance-v56-core.js'),A=require('../../Resources/Raw/staff-day-actions.js'),plan=R.prepare(d,u,'leave','LEAVE490',true,{admin:A.manager,staff:K,actions:A});R.apply(d,plan);},(c,d)=>{d.staffAttendance=[];d.staffAttendanceDays=[];d.staffDeductions=[];d.leaves=[];d.v12.leaveRequests=[];const teacher={id:'TEACHER-STAFF490',username:'qa-linked-teacher490',name:'Synthetic linked request owner',role:'teacher',active:true,staffId:'STF490'};d.users.push(teacher);c.SchoolNativePortal362.apply(d,teacher,{id:'QA490-LEAVE-CREATE',type:'request',userId:teacher.id,payload:{id:'LEAVE490',kind:'leave',yearId:1,staffId:'STF490',targetType:'staff',from:day,to:day,reason:'Synthetic actual portal leave',leaveType:'Medical leave'}},[],true);});
 await business('users.rename-independent-account','accounts',(c,d)=>{d.users.find(u=>u.id==='ADM490B').name='Synthetic new colleague name';},(c,d)=>d.users.push({id:'ADM490B',username:'synthetic-colleague490',name:'Synthetic colleague',role:'admin',isFullAdmin:true,active:true}));

 await add('mixed.calendar-users-receipt','mixed-queue',async()=>{const ctx=H.context448(),seed=base(ctx),dates=Object.fromEntries(['term1Start','term1End','term2Start','term2End'].map(k=>[k,seed.settings[k]])),prepared=await F.calendar(0,{database:seed,values:{...dates,lessonsPerDay:5,weeklyPeriods:25}}),initial=F.validate(ctx,prepared.before,prepared.after,'mixed-calendar-seed');if(!initial.accepted)throw Error('Mixed fixture calendar initialization: '+initial.error);const f=await F.calendar(199,{database:prepared.after,values:{...dates,dayStart:'08:00',lessonMinutes:35}}),a=clone(f.after);ctx.SchoolFinanceCore.post(a,a.users[0],voucher('MIXREC490',{type:'receipt',invoiceId:'I445',studentId:'S1'}));return input(f.before,a);});
 const mixed=out.find(c=>c.name==='mixed.calendar-users-receipt');
 await add('mixed.reject-calendar-and-receipt-atomically','mixed-queue',()=>{if(mixed.fixtureError)throw Error(mixed.fixtureError);const x=mixed.input,a=D.apply(x.before,x.changes.filter(c=>c.path[0]!=='users'));a.lessonPeriods[0].end='23:59';return input(x.before,a);},false);
 await add('calendar.invalid-mirror','calendar',async()=>{const f=await F.calendar(0),a=clone(f.after);a.lessonPeriods[0].end='23:59';return input(f.before,a);},false);
 out.excludedHttpCases=[];for(const c of require('../FinanceCorrection490/cases.cjs').cases()){if(c.httpRequirements?.length){out.excludedHttpCases.push({name:c.name,requirements:c.httpRequirements,coveredBy:'Tests/FinanceCorrection490 Node validation; not executed under a substituted administrator in HTTP'});continue;}await add(c.name,c.family||'financial-corrections',()=>{if(c.fixtureError)throw Error(c.fixtureError);return c.input;},c.accept,{httpMode:c.httpMode});}
 return out;
}
module.exports={cases,input,base};
