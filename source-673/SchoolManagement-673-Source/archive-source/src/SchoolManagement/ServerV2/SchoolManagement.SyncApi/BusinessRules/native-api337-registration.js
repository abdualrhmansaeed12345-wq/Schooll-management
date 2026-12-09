(function(root){'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??''),copy=x=>JSON.parse(JSON.stringify(x)),D=root.SchoolDelta250,R=root.SchoolOnlineRegistration;
const family399=u=>['parent','student'].includes(root.SchoolPortalCore.profileRole(u));
// A gender policy may send an owned child's promotion to a different building.
// Only a successful quote may add such a period/target to the family projection.
function admissionTargets404(d,u,students){
 const periods=new Set(),classIds=new Set(),gradeIds=new Set();
 const available=R.availablePeriods(d);if(!students.length||!available.length)return {periods,classIds,gradeIds};
 // nextClass initializes legacy structural definitions. Isolate those definitions
 // once, while retaining the large read-only grade/history collections by reference.
 const work={...d,settings:{...d.settings},v12:{...d.v12},...Object.fromEntries(
  ['classes','gradeLevels292','academicStages292','terms','classSubjects'].map(k=>[k,copy(rows(d,k))]))};
 const classes=new Map(rows(d,'classes').map(c=>[String(c.id),c])),grades=new Map(rows(d,'gradeLevels292').map(g=>[String(g.id),g]));
 const add=id=>{if(id!=null&&classes.has(String(id)))classIds.add(String(id));};
 for(const p of available)for(const student of students){
  const pending=rows(d.v12,'registrationRequests').find(r=>r.status==='pending'&&same(r.userId,u.id)&&same(r.studentId,student.id)&&same(r.yearId,p.yearId));
  let quote,view=work;
  if(pending){
   const remaining=rows(work.v12,'registrationRequests').filter(r=>!same(r.id,pending.id));
   view={...work,v12:{...work.v12,registrationRequests:remaining}};
   const year=String(p.yearId),id=String(pending.classId),counts=work.v12.registrationSeatCounts?.[year],count=counts?.[id];
   if(Number.isSafeInteger(count)&&count>=0){
    // Preserve the school's aggregate seats. Falling back to the family's
    // partial enrollments here would make other pupils' reservations disappear.
    // The internal SQL witness covers all accounts, including imported duplicate
    // requests for the same pupil. Absence in this family's view is not proof.
    const credit=work.v12.registrationSeatCredits404?.[String(pending.id)]===1?1:0;
    view.v12.registrationSeatCounts={...work.v12.registrationSeatCounts,[year]:{...counts,[id]:Math.max(0,count-credit)}};
   }
  }
  try{quote=R.quote(view,u,student.id,p.yearId);}
  catch(error){continue;}// Ineligible children must not expand the visible scope.
  const target=classes.get(String(quote.classId));
  if(!same(quote.periodId,p.id)||!target||!R.registrationClassAllowed404(p,target)||
   target.yearId&&!same(target.yearId,p.yearId)||target.academicYearId&&!same(target.academicYearId,p.yearId))continue;
  periods.add(p);add(target.id);add(quote.requestedClassId403);
  const previous=classes.get(String(quote.previousClassId)),prior=rows(work,'enrollments').find(e=>same(e.studentId,student.id)&&same(e.yearId,p.previousYearId)&&same(e.classId,quote.previousClassId)),reference=work.settings?.usagePolicy617==='financial-administrative'&&prior?R.administrativeDecision635(work,prior,p.yearId)?.toClassId:['passed','administrative-promote'].includes(quote.result)?
   p.promotionClassMap?.[String(previous?.id)]||previous?.nextClassId:previous?.id;
  if(reference){
   add(reference);const source=work.classes.find(c=>same(c.id,reference));
   const current=source&&R.targetYearClass(work,source,p.yearId);if(current)add(current.id);
  }
  // A linked next grade can cross stages; keep its definition without exposing
  // additional classes in that grade or branch.
  const nextGrade=grades.get(String(previous?.gradeLevelId))?.nextGradeLevelId;
  if(nextGrade!=null&&grades.has(String(nextGrade)))gradeIds.add(String(nextGrade));
 }
 return {periods,classIds,gradeIds};
}
function project399(d,u,out){
 if(!family399(u))return;
 const ids=new Set(out.students.map(s=>String(s.id))),enrollments=rows(d,'enrollments').filter(e=>ids.has(String(e.studentId))),ownClasses=new Set([...out.students.map(s=>String(s.classId)),...enrollments.map(e=>String(e.classId))]);
 const branches=new Set([...out.students.map(s=>s.branchId),...rows(d,'classes').filter(c=>ownClasses.has(String(c.id))).map(c=>c.branchId)].filter(Boolean).map(String));
 const legacyPeriods=rows(d.v12,'registrationPeriods').filter(p=>!p.allowedBranchIds?.length||p.allowedBranchIds.some(id=>branches.has(String(id)))||Object.entries(p.promotionClassMap||{}).some(([id,target])=>ownClasses.has(id)&&rows(d,'classes').some(c=>same(c.id,target)&&p.allowedBranchIds.some(b=>same(b,c.branchId)))));
 const admissions=admissionTargets404(d,u,out.students),periods=rows(d.v12,'registrationPeriods').filter(p=>legacyPeriods.includes(p)||admissions.periods.has(p));
 const explicit=new Set(legacyPeriods.flatMap(p=>[...Object.entries(p.promotionClassMap||{}).filter(([id])=>ownClasses.has(id)).map(([,id])=>String(id)),...rows(d,'classes').filter(c=>ownClasses.has(String(c.id))).map(c=>String(c.nextClassId||''))]));
 out.classes=copy(rows(d,'classes').filter(c=>ownClasses.has(String(c.id))||admissions.classIds.has(String(c.id))||legacyPeriods.some(p=>(!c.yearId&&!c.academicYearId||same(c.yearId??c.academicYearId,p.yearId))&&(!c.branchId||branches.has(String(c.branchId))||explicit.has(String(c.id))||explicit.has(String(c.copiedFromClassId))))));
 out.enrollments=copy(enrollments);
 out.settings.usagePolicy617=d.settings?.usagePolicy617==='financial-administrative'?'financial-administrative':'integrated';
 if(out.settings.usagePolicy617==='financial-administrative'){const fields635=['id','studentId','sourceYearId','targetYearId','fromClassId','toClassId','action','supersedesDecisionId718','revision718'];out.yearTransitions=rows(d,'yearTransitions').filter(t=>ids.has(String(t.studentId))&&periods.some(p=>same(p.yearId,t.targetYearId)&&same(p.previousYearId,t.sourceYearId))).map(t=>Object.fromEntries(fields635.filter(k=>Object.hasOwn(t,k)).map(k=>[k,copy(t[k])])));}
 const fields=['id','yearId','previousYearId','start','end','open','active','deletedAt','minimumPayment','allowedClassIds','allowedBranchIds','promotionClassMap','classPolicies','termPolicies','fees','updatedAt'];
 out.v12.registrationPeriods=periods.map(p=>Object.fromEntries(fields.filter(k=>Object.hasOwn(p,k)).map(k=>[k,copy(p[k])])));
 out.v12.registrationRequests=copy(rows(d.v12,'registrationRequests').filter(r=>ids.has(String(r.studentId))&&same(r.userId,u.id)));
 out.v12.registrationAnnualResults=[];const seen=new Set();
 if(out.settings.usagePolicy617!=='financial-administrative')for(const e of enrollments.filter(e=>periods.some(p=>same(p.previousYearId,e.yearId)))){const key=JSON.stringify([e.studentId,e.yearId,e.classId]);if(seen.has(key))continue;seen.add(key);const result={studentId:e.studentId,yearId:e.yearId,classId:e.classId};try{result.result=R.annualResult(d,e);result.approved=true;}catch(error){result.approved=false;result.error=String(error.message);}out.v12.registrationAnnualResults.push(result);}
 out.settings.portalScoped=true;if(d.settings?.schoolType!=null)out.settings.schoolType=d.settings.schoolType;
 out.gradeLevels292=copy(rows(d,'gradeLevels292').filter(g=>admissions.gradeIds.has(String(g.id))||out.classes.some(c=>same(c.gradeLevelId,g.id))));
 const stageIds=new Set(out.classes.concat(out.gradeLevels292).map(row=>String(row.studyTypeId||'')).filter(Boolean));
 const stageFields=['id','name','minGrade','maxGrade','order','active','status'],stages=rows(d,'academicStages292').length?rows(d,'academicStages292'):rows(d.settings,'studyTypes250');
 out.academicStages292=stages.filter(stage=>stageIds.has(String(stage.id))).map(stage=>Object.fromEntries(stageFields.filter(key=>Object.hasOwn(stage,key)).map(key=>[key,copy(stage[key])])));
 root.SchoolNativeGender404?.project(d,out);
 out.v12.registrationFeeCatalog={};out.v12.registrationSeatCounts={};out.v12.registrationCapacities403={};
 for(const p of periods){const fees={},seats={},capacities={};for(const c of out.classes){capacities[String(c.id)]=R.registrationCapacity403(d,p,c);fees[String(c.id)]=R.registrationFees(d,p,c.id);seats[String(c.id)]=R.occupiedSeats(d,p,c.id);}out.v12.registrationFeeCatalog[String(p.yearId)]=fees;out.v12.registrationSeatCounts[String(p.yearId)]=seats;out.v12.registrationCapacities403[String(p.yearId)]=capacities;}
 const bankFields=['id','name','type','active','currency','bankName','accountNo','accountNumber','iban','branchId','showToParents','showInParentPortal'];
 out.financialAccounts=rows(d,'financialAccounts').filter(a=>a.type==='bank'&&a.active!==false&&!a.deletedAt&&!a.cancelled&&a.showToParents!==false&&a.showInParentPortal!==false&&(!a.branchId||out.classes.some(c=>same(c.branchId,a.branchId)))).map(a=>Object.fromEntries(bankFields.filter(k=>Object.hasOwn(a,k)).map(k=>[k,copy(a[k])])));
}
function apply399(d,u,op,proof){
 if(!['registration_request','registration_edit','registration_cancel'].includes(op.type))return false;
 if(!family399(u))throw Error('التسجيل الإلكتروني مخصص للطالب وولي الأمر.');
 R.init(d);const p=op.payload||{},old=d.v12.registrationRequests.find(r=>same(r.id,p.requestId)),prior=old?copy(old):null,noticeIds=new Set(d.v12.notifications.map(n=>String(n.id)));
 if(op.type==='registration_request'&&old)throw Error('معرف الطلب مستخدم؛ استعد إقرار العملية الأصلية.');
 if(op.type!=='registration_request'&&(!old||!same(old.userId,u.id)||!root.SchoolPortalCore.personalStudents(d,u).some(s=>same(s.id,old.studentId))))throw Error('طلب التسجيل خارج نطاق الحساب.');
 if(old&&(old.status!=='pending'||Number(p.expectedRevision)!==Number(old.operationRevision||0)))throw Error('تغير طلب التسجيل؛ حدّث البيانات قبل تعديله.');
 let row;
 if(op.type==='registration_cancel'){row=old;Object.assign(row,{status:'cancelled',cancelledAt:op.createdAt,cancelledBy:u.id});}
 else{
  const input=Object.fromEntries(['requestId','studentId','yearId','selectedFeeIds','paidAmount','bankAccountId','proofId','transferDate','transferReference','entryTerm','expectedClassId403'].filter(k=>Object.hasOwn(p,k)).map(k=>[k,p[k]]));
  input.onDate=root.__nativeToday362||root.SchoolPortalCore.today(d);
  if(old&&(!same(old.studentId,input.studentId)||!same(old.yearId,input.yearId)))throw Error('لا يمكن تغيير الطالب أو سنة طلب سابق.');
  if(Number(input.paidAmount)>0&&(!proof||proof!==input.proofId))throw Error('إثبات التحويل لم يُتحقق منه.');
  if(Number(input.paidAmount||0)===0)Object.assign(input,{proofId:'',bankAccountId:'',transferDate:'',transferReference:''});
  if(old)d.v12.registrationRequests=d.v12.registrationRequests.filter(r=>r!==old);
  row=R.submitRegistration(d,u,input);
  if(old){const generated=row;row=Object.assign(old,generated,{createdAt:prior.createdAt,createdBy:prior.createdBy});d.v12.registrationRequests[d.v12.registrationRequests.indexOf(generated)]=row;}else row.createdAt=op.createdAt;
 }
 Object.assign(row,{clientOperationId:op.id,operationRevision:Number(prior?.operationRevision||0)+1,updatedAt:op.createdAt});
 d.v12.operationLedger.push({id:'AUD-'+op.id,operationId:op.id,recordId:row.id,table:'v12.registrationRequests',kind:'online_registration_request',action:op.type,userId:u.id,at:op.createdAt,before:prior,after:copy(row)});
 for(const n of d.v12.notifications.filter(n=>!noticeIds.has(String(n.id))&&same(n.sourceId,row.id)))Object.assign(n,{yearId:row.yearId,sourceType:'registrationRequests',targetRoute:'onlineRegistrationReview275'});
 return true;
}
// Invoice replay creates installment plans. They belong to the detached replay,
// never the authoritative preimage used by the following financial validator.
function working399(before){return {...before,settings:{...before.settings},...Object.fromEntries(['students','enrollments','invoices','bookPurchases','financialVouchers','financialAccounts','payments','expenses','salaryTransactions','transportAssignments'].map(k=>[k,copy(rows(before,k))])),v12:{...before.v12,...Object.fromEntries(['registrationRequests','onlinePaymentRequests','journalEntries','journalLines','installmentPlans','notifications','operationLedger','accounts','ledger250'].map(k=>[k,copy(rows(before.v12,k))]))}};}
// An older offline client may seal approval and a later direct receipt in one
// immutable operation. Rebuild those receipts on the private approval image;
// the mandatory financial pass still verifies every voucher, mirror and journal.
// This does not accept allocated settlements, reversals or edited old vouchers.
function directReceipts510(x,image,out,stamp){
 const prior=new Set(rows(x.before,'financialVouchers').map(v=>String(v.id))),invoice=out.invoice;
 const receipts=rows(x.after,'financialVouchers').filter(v=>!prior.has(String(v.id))&&!same(v.id,out.voucher?.id)&&same(v.invoiceId,invoice.id)).sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))||String(a.id).localeCompare(String(b.id)));
 for(const row of receipts){
  const at=Date.parse(row.createdAt);
  if(row.type!=='receipt'||row.status!=='posted'||row.active===false||row.cancelled||row.deletedAt||row.allocations!=null||!same(row.createdBy,x.actor.id)||!same(row.studentId,invoice.studentId)||!same(row.yearId,invoice.yearId)||!Number.isFinite(at)||new Date(at).toISOString()!==row.createdAt||at<stamp)throw Error('التحصيل اللاحق للتسجيل يحتاج سند قبض مباشرًا متحققًا.');
  const PreviousDate=root.Date;class ReceiptDate510 extends PreviousDate{constructor(...args){super(...(args.length?args:[at]));}static now(){return at;}}
  try{root.Date=ReceiptDate510;root.SchoolFinanceCore.post(image,x.actor,{...copy(row),amount:row.receivedAmount??row.amount,currency:row.receivedCurrency||row.currency});}
  finally{root.Date=PreviousDate;}
 }
 return receipts.length>0;
}
// Legacy clients without a school timezone use the device calendar day.
// Replaying at the same instant on a UTC server must preserve the issued
// invoice's day, not regenerate it from the host timezone. Date remains
// bounded to legal UTC offsets and the academic year; no arbitrary backdating.
function approvalInvoiceDate586(image,request,invoice,stamp,replayStamp){
 if(!invoice||!same(invoice.id,'INV-'+request.id)||!same(invoice.studentId,request.studentId)||!same(invoice.yearId,request.yearId)||!same(invoice.classId,request.classId))throw Error('فاتورة التسجيل الأصلية غير مطابقة للطلب.');
 const value=invoice.date;
 if(typeof value!=='string'||R.managementRegistrationDate331(image,request.yearId,value)!==value)throw Error('تاريخ فاتورة التسجيل غير صالح.');
 const yr=rows(image,'years').find(y=>same(y.id,request.yearId)),clamp=day=>yr?.start&&day<yr.start?yr.start:yr?.end&&day>yr.end?yr.end:day;
 const days=new Set(),zone=String(image.settings?.timezone||'').trim();
 let configured=false;
 if(zone){try{
   const fmt=new Intl.DateTimeFormat('en',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
   for(const instant of [stamp,replayStamp]){const p=fmt.formatToParts(new Date(instant)),get=k=>p.find(x=>x.type===k).value;days.add(clamp(get('year')+'-'+get('month')+'-'+get('day')));}
   configured=true;
 }catch(_){}}
 if(!configured)for(const instant of [stamp,replayStamp])for(const offset of [-12*60,0,14*60])days.add(clamp(new Date(instant+offset*60000).toISOString().slice(0,10)));
 if(!days.has(value))throw Error('تاريخ فاتورة التسجيل لا يطابق يوم الاعتماد حسب توقيت المدرسة أو الجهاز.');
 return value;
}
function changed399(x,old,next){
 const image=working399(x.before),id=next.id;
 if(family399(x.actor)){
  if(!same(next.clientOperationId,x.operationId))throw Error('التسجيل يحتاج عملية البوابة الأصلية.');
  const type=!old?'registration_request':next.status==='cancelled'?'registration_cancel':'registration_edit';
  const at=next.updatedAt,payload={...next,expectedClassId403:next.classId,requestId:id,expectedRevision:old?.operationRevision||0,selectedFeeIds:rows(next,'fees').filter(f=>f.optional).map(f=>f.id)};
  apply399(image,x.actor,{id:x.operationId,type,createdAt:at,payload},next.proofId);
  if(!D.equal(image.v12.registrationRequests.find(r=>same(r.id,id)),next))throw Error('طلب التسجيل لا يطابق الأهلية والرسوم والأثر المتحقق.');
  return [];
 }
 if(!old||old.source==='management'||old.status!=='pending')throw Error('طلب التسجيل التاريخي لا يعدل أو يحذف بهذا المسار.');
 const clock=next.status==='approved'?next.approvedAt:next.rejectedAt,stamp=Date.parse(clock);
 if(!Number.isFinite(stamp))throw Error('توقيت قرار التسجيل غير صالح.');
 let replayStamp=stamp;
 if(!old.deviceOperationId&&next.deviceOperationId){const tail=String(next.operationId||next.id).slice(-12),template=root.SchoolV60Core.uid('DEVICE',x.actor.id,0,tail),prefix=template.slice(0,template.indexOf('-0-'+tail)+1),key=String(next.deviceOperationId),generated=Number.parseInt(key.slice(prefix.length,-('-'+tail).length),36);if(!Number.isFinite(generated)||Math.abs(generated-stamp)>60000||root.SchoolV60Core.uid('DEVICE',x.actor.id,generated,tail)!==key)throw Error('هوية قرار التسجيل لا تطابق المنفذ والتوقيت.');replayStamp=generated;}
 const RealDate=root.Date;class ReplayDate extends RealDate{constructor(...args){super(...(args.length?args:[replayStamp]));}static now(){return replayStamp;}}
 let expected,verified=[];
 const compare=(wanted,actual,ignore=[])=>{if(!actual)throw Error('أثر التسجيل ناقص.');
 // Only generated policy clocks inside the existing decision window may differ.
 // All other request, policy, fee and item fields retain exact comparison.
 if(wanted.request&&actual.request&&wanted.feePolicy250&&actual.feePolicy250){
  wanted=copy(wanted);actual=copy(actual);
  const a=actual.feePolicy250.appliedAt,b=actual.request.feePolicy250?.appliedAt;
  if(a!==b||!Number.isFinite(Date.parse(a))||Math.abs(Date.parse(a)-stamp)>60000)throw Error('توقيت سياسة فاتورة التسجيل غير مطابق.');
  actual.feePolicy250.appliedAt=wanted.feePolicy250.appliedAt;
  actual.request.feePolicy250.appliedAt=wanted.request.feePolicy250.appliedAt;
 }
for(const k of new Set([...Object.keys(wanted),...Object.keys(actual)]))if(!ignore.includes(k)&&!D.equal(wanted[k]??null,actual[k]??null)){const nested590=(a,b,path)=>{if(D.equal(a??null,b??null))return null;if(a&&b&&typeof a==='object'&&typeof b==='object'){for(const key of new Set([...Object.keys(a),...Object.keys(b)])){const child=nested590(a[key],b[key],path+'.'+key);if(child)return child;}}return path;};throw Error('أثر التسجيل غير مطابق: '+(nested590(wanted[k],actual[k],k)||k));}for(const k of ['createdAt','updatedAt','feeSettingsSnapshotAt','stockCheckedAt'].filter(k=>ignore.includes(k)))if(actual[k]!=null&&(!Number.isFinite(Date.parse(actual[k]))||Math.abs(Date.parse(actual[k])-stamp)>60000))throw Error('توقيت أثر التسجيل غير مطابق.');};
 try{root.Date=ReplayDate;
  if(next.status==='approved'){
   root.SchoolNativeFinancial346.registrationPolicies511(x,image,rows(x.after,'invoices').find(v=>same(v.id,next.invoiceId)),stamp);
   const actualInvoice586=rows(x.after,'invoices').find(v=>same(v.id,next.invoiceId)),originalDate586=approvalInvoiceDate586(image,old,actualInvoice586,stamp,replayStamp);
   const voucher=rows(x.after,'financialVouchers').find(v=>same(v.id,next.voucherId)),out=R.approveRegistration(image,x.actor,id,{replayRegistrationDate586:originalDate586,transferVerified:true,exchangeRate:voucher?.exchangeRate,invoiceExchangeRate:voucher?.invoiceExchangeRate,accountExchangeRate:voucher?.accountExchangeRate});expected=out.request;
   compare(out.enrollment,rows(x.after,'enrollments').find(r=>same(r.id,out.enrollment.id)),['createdAt']);
   const oldStudent585=rows(x.before,'students').find(s=>same(s.id,old.studentId)),expectedStudent585=rows(image,'students').find(s=>same(s.id,old.studentId)),actualStudent585=rows(x.after,'students').find(s=>same(s.id,old.studentId));
   if(oldStudent585?.historicalOnly===true&&['historical','تاريخي'].includes(String(oldStudent585.status||'').toLowerCase())){
    const expected585=copy(expectedStudent585),actual585=copy(actualStudent585);
    if(!actual585)throw Error('تحديث ملف الطالب التاريخي مفقود.');
    if(D.equal(actual585.updatedAt,oldStudent585.updatedAt))expected585.updatedAt=actual585.updatedAt;
    compare(expected585,actual585,['updatedAt']);
   }
   const followingReceipts510=directReceipts510(x,image,out,stamp);
   compare(out.invoice,rows(x.after,'invoices').find(r=>same(r.id,out.invoice.id)),['number','createdAt',...(!followingReceipts510?['updatedAt']:[]),'feeSettingsSnapshotAt','stockCheckedAt']);
   if(out.voucher){if(!voucher)throw Error('سند قبض التسجيل مفقود.');for(const k of ['id','studentId','invoiceId','accountId','amount','currency','date','type','allocations'])if(!D.equal(out.voucher[k]??null,voucher[k]??null))throw Error('سند التسجيل لا يطابق التحويل: '+k);}
   verified.push(String(out.invoice.id));
  }else if(next.status==='rejected')expected=R.reject(image,x.actor,'registration',id,next.rejectionReason);
  else throw Error('تعديل الطلب يحتاج قرار اعتماد أو رفض.');
 }finally{root.Date=RealDate;}
 // The immutable wire delta omits updatedAt on an existing row. Preserve the
 // exact previous clock only; any newly supplied clock must match this decision.
 const expectedForCompare={...expected},nextForCompare={...next};delete expectedForCompare.updatedAt;delete nextForCompare.updatedAt;
 if(!D.equal(next.updatedAt,old.updatedAt)&&next.updatedAt!=null&&(!Number.isFinite(Date.parse(next.updatedAt))||Math.abs(Date.parse(next.updatedAt)-stamp)>60000))throw Error('توقيت قرار التسجيل غير مطابق.');
 compare(expectedForCompare,nextForCompare,['approvedAt','rejectedAt']);return verified;
}
function* registrationSteps700(x){const {before,after,actor,changes}=x;
 // A saved approval permanently binds this enrollment to its own child/year.
 // Changing a class or an active status is handled by the existing procedures;
 // it must not reassign a sibling's approved registration by changing one FK.
 const enrollmentChanges529=changes.filter(c=>c.path?.[0]==='enrollments'&&c.ensureCollection!==true),enrollmentIds529=enrollmentChanges529.every(c=>c.path.length>1&&c.path[1]?.id!=null)?new Set(enrollmentChanges529.map(c=>String(c.path[1].id))):null;
 const priorEnrollments529=enrollmentChanges529.length?rows(before,'enrollments').filter(row=>!enrollmentIds529||enrollmentIds529.has(String(row.id))):[];
 if(priorEnrollments529.length){
  const requests529=new Map(rows(before.v12,'registrationRequests').filter(r=>r.status==='approved').map(r=>[String(r.id),r])),nextRequests529=new Map(rows(after.v12,'registrationRequests').map(r=>[String(r.id),r])),enrollments529=new Map(rows(after,'enrollments').map(r=>[String(r.id),r]));
  for(const old529 of priorEnrollments529){
   const approved529=requests529.get(String(old529.sourceRequestId||''));if(!approved529||!same(approved529.enrollmentId,old529.id))continue;
   const row529=enrollments529.get(String(old529.id));if(row529&&D.equal(old529,row529))continue;
   const request529=nextRequests529.get(String(approved529.id)),pupil529=rows(before,'students').find(s=>same(s.id,approved529.studentId));
   if(!row529||!request529||!same(row529.sourceRequestId,request529.id)||!same(request529.enrollmentId,row529.id)||!same(row529.studentId,request529.studentId)||!same(row529.yearId,request529.yearId))throw Error('قيد الطالب «'+String(pupil529?.fullName||pupil529?.name||approved529.studentId)+'» مرتبط بطلبه المعتمد؛ لا يمكن نقله إلى طالب أو سنة مختلفة أو حذف أصله.');
  }
 }

 if(!changes.some(c=>c.path?.[0]==='v12'&&['registrationRequests','studentStatusHistory'].includes(c.path[1])))return;
 const old=new Map(rows(before.v12,'registrationRequests').map(r=>[String(r.id),r])),next=rows(after.v12,'registrationRequests');
 yield 'registration-history700';
 const byId=new Map(next.map(r=>[String(r.id),r]));
 if(byId.size!==next.length)throw Error('معرف طلب التسجيل مكرر.');
 const verified399=[];
 let scanned=0;
 for(const [id,row]of old){if(++scanned%64===0)yield 'registration-history700';const value=byId.get(id);if(!value)throw Error('حذف طلب التسجيل التاريخي غير مسموح.');if(!D.equal(row,value))verified399.push(...changed399(x,row,value));}
 if(family399(actor)){for(const record of next.filter(r=>!old.has(String(r.id))))changed399(x,null,record);if(!D.equal(before.v12?.studentStatusHistory,after.v12?.studentStatusHistory))throw Error('حالة الطالب تحتاج قرار الإدارة.');return [];}
 yield 'registration-work700';
 const work={...before,settings:{...before.settings},students:copy(rows(before,'students')),enrollments:copy(rows(before,'enrollments')),invoices:copy(rows(before,'invoices')),bookPurchases:copy(rows(before,'bookPurchases')),v12:{...before.v12,registrationRequests:copy(rows(before.v12,'registrationRequests')),journalEntries:copy(rows(before.v12,'journalEntries')),journalLines:copy(rows(before.v12,'journalLines')),installmentPlans:copy(rows(before.v12,'installmentPlans')),operationLedger:[],notifications:[]}};
 let record529=null;
 function difference529(expected,actual,path){
  if(D.equal(expected,actual))return null;
  if(expected&&actual&&typeof expected==='object'&&typeof actual==='object'){
   for(const key of new Set([...Object.keys(expected),...Object.keys(actual)])){const found=difference529(expected[key],actual[key],path+'.'+key);if(found)return found;}
  }
  return{path,expected,actual};
 }
 function reject529(field,expected,actual){
  const student=rows(after,'students').find(s=>same(s.id,record529?.studentId)),name=String(student?.fullName||student?.name||record529?.studentId||'غير محدد');
  const value=v=>v===undefined?'غير موجود':JSON.stringify(v).slice(0,120);
  throw Error('تعذر تسجيل الطالب «'+name+'»: الحقل «'+field+'» لا يطابق السياسة المعتمدة؛ المتوقع '+value(expected)+'، والمحفوظ '+value(actual)+'. أعد معاينة رسوم هذا الطالب وخصوماته قبل الحفظ.');
 }
 const compare=(expected,actual,ignore=[],label='registration')=>{const strip=r=>Object.fromEntries(Object.entries(r||{}).filter(([key])=>!ignore.includes(key))),found=difference529(strip(expected),strip(actual),label);if(found)reject529(found.path,found.expected,found.actual);};
 const histories=[],verified=[];
 for(const record of next.filter(r=>!old.has(String(r.id))).sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt)))){
  yield 'registration-pupil700';
  record529=record;
  if(record.source!=='management'||record.status!=='approved'||!same(record.createdBy,actor.id)||!same(record.approvedBy,actor.id)||!same(record.userId,actor.id)||!Number.isFinite(Date.parse(record.createdAt))||!Number.isFinite(Date.parse(record.approvedAt)))throw Error('هذا المسار يقبل التسجيل الإداري المعتمد فقط.');
  const student=work.students.find(s=>same(s.id,record.studentId)&&!s.deletedAt);if(!student)throw Error('ملف الطالب غير موجود.');
  if(!R.canRegisterManagement718(work,actor,record))throw Error('التسجيل يحتاج صلاحية الاعتماد.');
  if(!same(record.yearId,work.settings.academicYearId))throw Error('اختر سنة التسجيل الحالية.');
  const built=root.SchoolManagementRegistration392.buildRequest(work,student,{classId:record.requestedClassId403||record.classId,entryTerm:record.entryTerm,registrationType:record.registrationType,selectedFeeIds:rows(record,'fees').map(f=>f.id),academicOnly674:record.academicOnly674===true,overrideReason:record.overrideReason,capacityOverride:record.capacityOverride},actor),pending=built.request;
  Object.assign(pending,{id:record.id,createdAt:record.createdAt,registrationDate:R.managementRegistrationDate331(work,record.yearId,record.registrationDate)});
  const oldStatus=student.status||'',oldActive=student.active;
  work.v12.registrationRequests.push(pending);Object.assign(student,{classId:pending.classId,status:'نشط',active:true,registrationType:pending.registrationType});
  const out=R.approveRegistration(work,actor,pending.id,{transferVerified:true});
  Object.assign(out.enrollment,{registrationType:pending.registrationType,entryTerm:pending.entryTerm,source:'management',overrideReason:pending.overrideReason,previousYearId:pending.previousYearId,lastEnrollmentYearId:pending.lastEnrollmentYearId,returnAfterTransfer:pending.returnAfterTransfer});
  if(!Number.isFinite(Date.parse(record.updatedAt))||typeof record.deviceOperationId!=='string'||record.deviceOperationId.length>256)throw Error('بيانات تدقيق التسجيل غير صالحة.');
  compare(out.request,record,['approvedAt','updatedAt','deviceOperationId'],'request');
  const enrollment=rows(after,'enrollments').find(e=>same(e.id,out.enrollment.id));compare(out.enrollment,enrollment,['createdAt'],'enrollment');
  if(out.invoice){const invoice=rows(after,'invoices').find(i=>same(i.id,out.invoice.id));if(!invoice||invoice.registrationSource!=='management'||!same(invoice.registrationRequestId,pending.id)||!same(invoice.studentId,student.id)||Number(invoice.total)!==Number(out.invoice.total))throw Error('فاتورة التسجيل مفقودة أو لا تطابق الرسوم.');compare(out.invoice.items,invoice.items,[],'invoice.items');verified.push(String(invoice.id));}else if(pending.academicOnly674!==true||rows(after,'invoices').some(i=>same(i.registrationRequestId,pending.id)||same(i.id,'INV-'+pending.id))||rows(after,'financialVouchers').some(v=>same(v.registrationRequestId,pending.id)||same(v.invoiceId,'INV-'+pending.id)||same(v.id,'RV-'+pending.id)))throw Error('لا يجوز ربط التسجيل الأكاديمي بفاتورة أو سند مالي.');
  const saved=rows(after,'students').find(s=>same(s.id,student.id));for(const field of ['classId','status','active','registrationType'])if(!D.equal(saved?.[field],student[field]))throw Error('حالة الطالب لا تطابق تسجيله المعتمد.');
  if(pending.returnAfterTransfer){
   // The wire delta omits updatedAt on an existing pupil. The immutable return
   // history carries its own clock; bind it to this approval instead of the
   // pupil's old persisted clock or a later unrelated local profile edit.
   const history=rows(after.v12,'studentStatusHistory').find(h=>same(h.id,'RETURN-'+pending.id)),stamp=Date.parse(history?.at),approved=Date.parse(record.approvedAt);
   if(!Number.isFinite(stamp)||new Date(stamp).toISOString()!==history.at||stamp<approved||stamp-approved>60000)throw Error('توقيت عودة الطالب لا يطابق اعتماد التسجيل.');
   histories.push({id:'RETURN-'+pending.id,studentId:student.id,studentNo:student.studentNo||student.code||'',fromStatus:oldStatus,fromActive:oldActive!==false,fromYearId:pending.lastEnrollmentYearId,toStatus:'نشط',toYearId:pending.yearId,classId:pending.classId,action:'return-after-transfer',at:history.at,userId:actor.id});
  }
 }
 const oldHistory=rows(before.v12,'studentStatusHistory'),historyAfter=rows(after.v12,'studentStatusHistory');
 const oldIds=new Set(oldHistory.map(r=>String(r.id))),historyById=new Map(historyAfter.map(r=>[String(r.id),r]));
 if(historyById.size!==historyAfter.length)throw Error('معرف سجل حالة الطالب مكرر.');
 const added=historyAfter.filter(r=>!oldIds.has(String(r.id)));
 for(const row of oldHistory){if(++scanned%64===0)yield 'registration-history700';compare(row,historyById.get(String(row.id)));}
 compare(histories,added);return verified.concat(verified399);
}
function validate(x){const steps=registrationSteps700(x);let result;do{result=steps.next();}while(!result.done);return result.value;}
root.SchoolNativeRegistration392={validate,registrationSteps700,project399,apply399};
})(globalThis);
