'use strict';
// Only public synthetic data. The same fixtures feed Node, real Jint and the
// owned PostgreSQL/API harness; no installed school or remote service is read.
const fs=require('node:fs'),path=require('node:path');
const F=require('../TeacherNotifications461/fixtures.cjs'),M=require('../Sync445/financial-management-fixture.cjs');
const D=F.D,stamp='2026-10-28T10:00:00.000Z',later='2026-10-28T11:00:00.000Z',clone=x=>structuredClone(x);
function base(){
 const d=F.database();d.settings.schoolName='Synthetic Regression451';d.settings.baseCurrency='YER';
 d.financialYears=[{id:'FY1',name:'Synthetic financial year',start:'2026-09-01',end:'2027-08-31',status:'active',active:true}];
 d.years[0].financialYearId='FY1';d.years=d.years.slice(0,1);
 d.classes=[{id:'C1',name:'Synthetic class',yearId:'Y1',active:true},{id:'C2',name:'Synthetic other class',yearId:'Y1',active:true}];
 d.guardians=[{id:'G1',name:'Synthetic guardian',active:true},{id:'G2',name:'Synthetic secondary guardian',active:true},{id:'G3',name:'Synthetic unrelated guardian',active:true}];
 d.students=[{id:'S1',name:'Synthetic pupil',classId:'C1',guardianId:'G1',yearId:'Y1',active:true},{id:'S2',name:'Synthetic other pupil',classId:'C2',guardianId:'G3',yearId:'Y1',active:true}];
 d.enrollments=d.students.map(s=>({id:'EN-'+s.id,studentId:s.id,classId:s.classId,yearId:'Y1',active:true}));
 d.studentGuardians292=[{id:'SG1',studentId:'S1',guardianId:'G2',active:true}];
 d.users.push({id:'P1',username:'synthetic-parent451',name:'Synthetic parent',role:'parent',guardianId:'G1',active:true},{id:'P2',username:'synthetic-secondary451',name:'Synthetic secondary parent',role:'parent',guardianId:'G2',active:true},{id:'P3',username:'synthetic-unrelated451',name:'Synthetic unrelated parent',role:'parent',guardianId:'G3',active:true},{id:'U1',username:'synthetic-pupil451',name:'Synthetic pupil account',role:'student',studentId:'S1',active:true});
 d.evaluations=[];d.meetings=[];d.leaves=[];d.v12.appointments=[];
 d.v12.portalFeedback=[{id:'FB1',kind:'complaint',userId:'P1',yearId:'Y1',subject:'Synthetic complaint',message:'Synthetic immutable complaint body',status:'قيد المراجعة',createdAt:stamp},{id:'FB2',kind:'suggestion',userId:'TU1',yearId:'Y1',subject:'Synthetic suggestion',message:'Synthetic immutable suggestion body',status:'قيد المراجعة',createdAt:stamp}];
 return d;
}
const metadata={createdAt:stamp,createdBy:'ADMIN',yearId:'Y1'};
function appointment(id='AP1'){return {...metadata,id,classId:'C1',guardianId:'G1',studentId:'S1',employeeId:'ST1',date:'2026-10-28',time:'09:00',reason:'Synthetic appointment',status:'مجدول'};}
function notice(id='N1'){return {...metadata,id,type:'إشعار عام',sourceType:'manual255',title:'Synthetic selected-student notice',message:'Synthetic manual body',body:'Synthetic manual body',audience:'student',classId:'C1',studentId:'S1',userId:'',recipients:['P1','P2','U1'],public:false,active:true,targetRoute:'notifications'};}
function makeInput(before,after,id='OP-SYNTHETIC451-REGRESSION'){
 const changes=D.diff(before,after);return {before:clone(before),after:D.apply(before,changes),actor:clone(before.users[0]),changes,operationId:id,serverTime451:later,compactValidation350:true};
}
const actions={
 certificate_settings:d=>require('../../Resources/Raw/certificate-lifecycle292-core.js').saveSettings(d,d.users[0],{templateId:'modern'},later),
 evaluation:d=>d.evaluations.push({...metadata,id:'EV1',staffId:'ST1',date:'2026-10-28',score:85,notes:'Synthetic evaluation'}),
 appointment:d=>d.v12.appointments.push(appointment()),
 leave:d=>d.leaves.push({...metadata,id:'LV1',staffId:'ST1',from:'2026-10-28',to:'2026-10-28',reason:'Synthetic manual leave',status:'قيد المراجعة'}),
 manual_student:d=>d.v12.notifications.push(notice()),
 circular:d=>{const n={...notice('CIRC1'),audience:'parents',classId:'',studentId:'',userId:'',recipients:['P1','P2','P3'],title:'Synthetic circular',type:'تعميم عام'};d.v12.notifications.push(n);d.announcements.push({...metadata,id:'ANN-CIRC1',notificationId:'CIRC1',title:n.title,message:n.message,date:'2026-10-28',audience:n.audience,recipients:clone(n.recipients),public:false,active:true});},
 feedback_reply:d=>Object.assign(d.v12.portalFeedback[0],{response:'Synthetic valid response',status:'تم الحل',updatedAt:later,updatedBy:'ADMIN'}),
 feedback_delete:d=>{const ids=d.v12.portalFeedback.map(r=>String(r.id)).sort();for(const r of d.v12.portalFeedback)Object.assign(r,{deletedAt:later,deletedBy:'ADMIN',updatedAt:later,updatedBy:'ADMIN'});d.v12.operationLedger.push({id:'FEEDBACK451-delete-'+later+'-ADMIN',kind:'portalFeedbackLifecycle451',action:'delete',table:'v12.portalFeedback',userId:'ADMIN',at:later,after:{ids,count:ids.length}});},
 circular_delete:d=>{const ids=['a:ANN-CIRC1','n:CIRC1'];for(const r of [d.announcements[0],d.v12.notifications[0]])Object.assign(r,{deletedAt:later,deletedBy:'ADMIN',updatedAt:later,updatedBy:'ADMIN'});d.v12.operationLedger.push({id:'COMMUNICATION451-delete-'+later+'-ADMIN',kind:'communicationLifecycle451',action:'delete',table:'communications',userId:'ADMIN',at:later,after:{ids,count:ids.length}});}
};
function fixture(name){const before=base();if(name==='circular_delete')actions.circular(before);const after=clone(before);actions[name](after);return makeInput(before,after,'OP-SYNTHETIC451-'+name.replaceAll('_','-'));}
function receiptFixture(history=0,backorder=true){
 const e=M.environment(),{data:d,actor}=M.sample(e);d.settings.offlineSalesBackorder=backorder;d.v12.notifications=[];
 const invoice=d.invoices[0];invoice.items=[{type:'fee',name:'Synthetic fee',quantity:1,unitPrice:10,revenueAccountId:'4101-FEES'}];invoice.updatedAt='2026-10-24T10:00:00.000Z';e.F.postInvoiceJournal(d,actor,invoice);
 const originalJournal=clone(d.v12.journalEntries[0]),originalLines=clone(d.v12.journalLines);
 for(let i=0;i<history;i++){
  const id='H451-'+i,jid='JH451-'+i;d.invoices.push({...clone(invoice),id,number:'HIST451-'+i});d.v12.journalEntries.push({...clone(originalJournal),id:jid,number:'HIST-J451-'+i,sourceId:id});for(const [n,line]of originalLines.entries())d.v12.journalLines.push({...clone(line),id:jid+'-'+n,journalId:jid});
 }
 const before=clone(d);e.setClock(later);e.F.post(d,actor,{id:'R451',number:'R451',type:'receipt',invoiceId:'I1',studentId:'S1',date:'2026-10-25',method:'cash',accountId:'CASH',amount:4,currency:'YER',receiptKind:'invoice'});
 const input=makeInput(before,d,'OP-SYNTHETIC451-MANUAL-RECEIPT');
 // Current diff intentionally omits updatedAt. This separate compatibility
 // case is for explicit historical payloads, not the normal wire producer.
 const explicit=clone(input);explicit.changes.push({path:['invoices',{id:'I1'},'updatedAt'],beforeExists:true,before:before.invoices[0].updatedAt,afterExists:true,after:later});explicit.after=D.apply(explicit.before,explicit.changes);
 return {input,explicit,rawAfter:clone(d),history,backorder};
}
function bulkSettlementFixture(){
 const before=receiptFixture(1).input.before,after=clone(before),e=M.environment(),actor=after.users[0];e.setClock(later);
 const targets=e.F.invoiceSettlementTargets392(after,actor),inputs=targets.map((target,i)=>e.F.invoiceSettlementInput392(after,actor,target,{id:'BULK451-'+i,number:'BULK451-'+i,date:'2026-10-28',accountId:'CASH',exchangeRate:1,reference:'Synthetic bulk collection'}));
 for(const [i,target]of targets.entries())e.F.post(after,actor,e.F.invoiceSettlementInput392(after,actor,target,inputs[i]));
 const input=makeInput(before,after),batches=require('../../Resources/Raw/operation-batch305.js').batches(input.changes,input.after,20),groups=[];let current=clone(before);
 for(const changes of batches){const next=D.apply(current,changes);groups.push({...makeInput(current,next),changes});current=next;}
 return {input,groups,receiptKinds:after.financialVouchers.map(v=>v.receiptKind)};
}
function all(){
 const cases=Object.fromEntries(Object.keys(actions).map(name=>[name,fixture(name)]));
 cases.bulk_settlement=bulkSettlementFixture().input;
 for(const denied of [false,true]){
  const book=require('./notification-fixtures451.cjs').bookDeliveryFixture451({denied});cases[denied?'book_delivery_denied':'book_delivery']={...makeInput(book.before,book.after),liveNotificationAccounts451:book.liveNotificationAccounts451};
  if(!denied){const first=makeInput(book.before,D.apply(book.before,book.changes.filter(c=>c.after.bookId==='B1'))),accepted=F.nativeRules()('validate',first),prior=D.apply(first.after,accepted.canonicalChanges350),next=D.apply(prior,book.changes.filter(c=>c.after.bookId==='B2'));cases.book_delivery_update={...makeInput(prior,next),liveNotificationAccounts451:book.liveNotificationAccounts451};}
 }
 return cases;
}
module.exports={F,D,base,metadata,appointment,notice,makeInput,actions,fixture,receiptFixture,bulkSettlementFixture,all,stamp,later,clone};
if(require.main===module){const out=path.resolve(process.argv[2]||path.join(__dirname,'../../artifacts/Regression451-20261029/Sync/Fixtures'));fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'backend451.json'),JSON.stringify({format:'synthetic-backend451',cases:all(),receipt:receiptFixture(),bulk:bulkSettlementFixture()}));console.log(JSON.stringify({syntheticOnly:true,out}));}
