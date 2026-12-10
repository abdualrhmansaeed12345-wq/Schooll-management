(function (root) {
'use strict';
// Port of School_Transport_Guard_292.php; field names and historical IDs stay unchanged.
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],text=v=>String(v??''),same=(a,b)=>root.SchoolDelta250.equal(a??null,b??null);
const tables=['transportPolicies292','routeStops292','transportRequests292','transportWaitlist292','transportHistory292','transportTrips292','transportTripEvents292','vehicleMaintenance292','fuelTransactions292','vehicleDocuments292','vehicleIncidents292','transportGps292','buses','routes','transportAssignments','salaryDeductions'];
const yearTables=tables.filter(k=>!['transportPolicies292','buses','vehicleDocuments292'].includes(k));
const operational=['transportAssignments','transportRequests292','transportWaitlist292','transportTrips292','transportTripEvents292','vehicleMaintenance292','fuelTransactions292','vehicleIncidents292','transportGps292'];
const map=(d,k)=>new Map(rows(d,k).map(r=>[text(r.id),r]));
const active=r=>!!r&&r.active!==false&&!r.deletedAt&&!r.cancelledAt&&!['cancelled','canceled','deleted','rejected','void','inactive'].includes(text(r.status).toLowerCase());
const norm=v=>text(v).trim().toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآةى]/g,c=>({أ:'ا',إ:'ا',آ:'ا',ة:'ه',ى:'ي'}[c])).replace(/\s+/g,' ');
const number=(v,fallback=0)=>{const n=Number(v??fallback);if(!Number.isFinite(n))throw Error('قيمة رقمية غير صالحة في المواصلات.');return n;};
const integer=(v,fallback=0)=>Math.trunc(number(v,fallback));
const requireRule=(ok,message)=>{if(!ok)throw Error(message);};
function replayCredit737(x){
 const {before,after,actor}=x,D=root.SchoolDelta250,T=root.SchoolTransportManagement292Core,Y=root.SchoolFinancialYear326,F=root.SchoolFinanceCore,copy=v=>JSON.parse(JSON.stringify(v));
 const sourceTables=new Set(['invoices','studentInvoiceReturns','transportAssignments','transportHistory292','v12.journalEntries','v12.journalLines','v12.studentCreditApplications326']),pathKey=c=>c.path?.[0]==='v12'?'v12.'+c.path[1]:c.path?.[0];
 if(x.changes&&!x.changes.some(c=>sourceTables.has(pathKey(c))||c.path?.[0]==='v12'&&c.path.length===1))return false;
 const applicationKey='studentCreditApplications326',applicationChanged=Object.hasOwn(before.v12||{},applicationKey)!==Object.hasOwn(after.v12||{},applicationKey)||!same(before.v12?.[applicationKey],after.v12?.[applicationKey]);
 if(applicationChanged&&Object.hasOwn(after.v12||{},applicationKey))requireRule(Array.isArray(after.v12[applicationKey]),'تخصيصات رصيد الطالب يجب أن تكون قائمة سجلات صحيحة.');
 const read=(d,p)=>p.startsWith('v12.')?rows(d.v12,p.slice(4)):rows(d,p),index=(d,p)=>new Map(read(d,p).map(r=>[text(r.id),r]));
 const oldHistory=index(before,'transportHistory292'),oldEntries=index(before,'v12.journalEntries'),oldCredits=index(before,'studentInvoiceReturns'),oldApps=index(before,'v12.studentCreditApplications326');
 const newHistory=index(after,'transportHistory292'),newEntries=index(after,'v12.journalEntries'),newCredits=index(after,'studentInvoiceReturns'),newApps=index(after,'v12.studentCreditApplications326');
 const events=rows(after,'transportHistory292').filter(h=>!oldHistory.has(text(h.id))&&h.transportCredit737!=null),apps=rows(after.v12,'studentCreditApplications326').filter(a=>!oldApps.has(text(a.id)));
 const linkedApp=(a,entries=newEntries)=>{const parts=text(a.sourceAdjustmentId).split('|');if(parts.length!==4||parts[0]!=='MA326'||parts[2]!=='student')return false;let id;try{id=decodeURIComponent(parts[1]);}catch(_){return false;}return entries.get(id)?.transportCredit737?.version===737;};
 const evidence=events.length||apps.some(a=>linkedApp(a))||rows(after,'studentInvoiceReturns').some(r=>r.transportCreditVersion737!=null&&!oldCredits.has(text(r.id)))||rows(after.v12,'journalEntries').some(j=>j.transportCredit737!=null&&!oldEntries.has(text(j.id)));
 // A source credit and its audit remain immutable even after its available
 // balance has been consumed or the original receipt has been cancelled.
 for(const [old,next,marked]of [[oldCredits,newCredits,r=>r.transportCreditVersion737===737],[oldEntries,newEntries,r=>r.transportCredit737?.version===737],[oldHistory,newHistory,r=>r.transportCredit737?.version===737]])for(const r of old.values())if(marked(r))requireRule(same(r,next.get(text(r.id))),'تسوية النقل المرحّلة وأصلها ثابتان؛ لا تحذف أو تعكس جزءًا منهما منفردًا.');
 for(const app of oldApps.values())if(linkedApp(app,oldEntries))requireRule(same(app,newApps.get(text(app.id))),'تخصيص رصيد النقل السابق ثابت ولا يستخدم أو يحذف مرة ثانية.');
 if(!evidence){
  // Registering the extension on the SQL host must not admit an orphan or
  // unported credit source. Empty collection initialization has no effect;
  // every actual application change needs the complete737 replay below.
  requireRule(same(rows(before.v12,'studentCreditApplications326'),rows(after.v12,'studentCreditApplications326')),'تخصيص رصيد الطالب يحتاج مصدر نقل مرحّل موثق وكامل أثره المالي.');
  return false;
 }
 const allowed=new Set(['invoices','studentInvoiceReturns','transportAssignments','transportHistory292','v12.journalEntries','v12.journalLines','v12.studentCreditApplications326','v12.operationLedger','v12.notifications']);
 const key=c=>c.path?.[0]==='v12'?'v12.'+c.path[1]:c.path?.[0],business=changes=>changes.filter(c=>allowed.has(key(c)));
 requireRule((x.changes||D.diff(before,after)).every(c=>allowed.has(key(c))||key(c)==='v6AuditLog'||key(c)==='v12.auditChain'),'احفظ تسوية النقل مستقلة عن تغيير التعريفات أو أي حركة مالية أخرى.');
 const expected={...before,settings:copy(before.settings||{}),v12:{...before.v12}};
 for(const p of allowed){const parts=p.split('.');if(parts.length===2)expected.v12[parts[1]]=copy(read(before,p));else expected[p]=copy(read(before,p));}
 const RealDate=root.Date,at=(stamp,action)=>{requireRule(typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))&&new RealDate(stamp).toISOString()===stamp,'توقيت تسوية النقل غير صالح.');try{root.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return RealDate.parse(stamp);}};return action();}finally{root.Date=RealDate;}};
 requireRule(events.length<=100,'قسّم تسويات النقل إلى عمليات مستقلة.');
 for(const event of events){const command=event.transportCredit737;
  requireRule(command?.version===737&&text(event.createdBy)===text(actor.id)&&text(event.assignmentId)===text(command.assignmentId)&&text(event.id)==='TRN-H-'+command.id,'مصدر أمر تسوية النقل أو منفذه غير مطابق.');
  const assignment=rows(expected,'transportAssignments').find(a=>text(a.id)===text(command.assignmentId));
  if(assignment&&!same(assignment,event.before)){
   const businessRow=row=>{const result={...row};delete result.updatedAt;return result;},witnesses=rows(expected,'transportHistory292').filter(h=>text(h.assignmentId)===text(command.assignmentId)).concat(rows(expected.v12,'operationLedger').filter(a=>a.kind==='transportManagement292'&&a.table==='transportAssignments'&&text(a.recordId)===text(command.assignmentId)));
   // Field deltas historically omit updatedAt. Only a previously persisted
   // immutable audit may supply that exact clock; no business field is relaxed.
   requireRule(same(businessRow(assignment),businessRow(event.before))&&witnesses.some(w=>same(w.after,event.before)),'الصورة السابقة لاشتراك النقل لا تطابق الأصل أو آخر تدقيق محفوظ.');
   if(Object.hasOwn(event.before,'updatedAt'))assignment.updatedAt=event.before.updatedAt;else delete assignment.updatedAt;
  }
  const input={...copy(command),transportCreditVersion737:737,creditId:command.id,isOnline:true};
  at(command.at,()=>command.action==='change'?T.changeAssignment(expected,actor,command.assignmentId,input):command.action==='cancel'?T.cancelAssignment(expected,actor,command.assignmentId,input):requireRule(false,'أمر تسوية النقل غير معتمد.'));
 }
 // A retained transport credit may settle a later verified base-currency
 // invoice. Replay that exact application as well; invoice.paid is never
 // accepted merely because the client supplied a plausible creditApplied.
 for(const actual of apps){if(rows(expected.v12,'studentCreditApplications326').some(a=>text(a.id)===text(actual.id)))continue;
  const adjustment=Y.studentAdjustments(expected).find(a=>text(a.id)===text(actual.sourceAdjustmentId)),journal=rows(expected.v12,'journalEntries').find(j=>text(j.id)===text(adjustment?.sourceJournalId)),meta=journal?.transportCredit737,credit=rows(expected,'studentInvoiceReturns').find(r=>text(r.id)===text(meta?.creditId)),target=rows(expected,'invoices').find(i=>text(i.id)===text(actual.targetInvoiceId)),base=text(expected.settings.baseCurrency||'YER').toUpperCase();
  requireRule(meta?.version===737&&journal.status==='posted'&&journal.sourceType==='manualJournal'&&text(journal.sourceId)===text(journal.id)&&credit?.transportCreditVersion737===737&&text(credit.journalId)===text(journal.id)&&text(credit.sourceAdjustmentId)===text(actual.sourceAdjustmentId)&&text(credit.invoiceId)===text(meta.invoiceId)&&text(credit.studentId)===text(adjustment?.studentId)&&number(credit.total)===number(meta.amount)&&text(credit.currency).toUpperCase()===base,'الرصيد الدائن لا يطابق تسوية نقل مرحّلة موثقة.');
  requireRule(target&&actual.targetInvoiceId&&!actual.targetOpeningBalanceId&&!actual.targetAdjustmentId&&!actual.sourceOpeningBalanceId&&text(target.currency||expected.settings.legacyCurrency||base).toUpperCase()===base,'رصيد النقل يستخدم على فاتورة طالب بالعملة الأساسية فقط.');
  const originalInvoice=rows(expected,'invoices').find(i=>text(i.id)===text(meta.invoiceId)),original=rows(expected.v12,'journalEntries').find(j=>text(j.id)===text(meta.sourceJournalId));requireRule(active(credit)&&active(originalInvoice)&&active(journal)&&original?.sourceType==='invoice'&&original.status==='posted'&&text(original.sourceId)===text(meta.invoiceId)&&text(originalInvoice.studentId)===text(credit.studentId)&&text(originalInvoice.currency||expected.settings.legacyCurrency||base).toUpperCase()===base,'الفاتورة وقيدها الأصليان غير متاحين لإثبات رصيد النقل.');
  const sourceLines=rows(expected.v12,'journalLines').filter(l=>text(l.journalId)===text(journal.id));requireRule(sourceLines.length===2&&sourceLines.some(l=>l.accountId===meta.revenueAccountId&&number(l.debit)===number(meta.amount)&&number(l.credit)===0)&&sourceLines.some(l=>l.accountId==='1103-AR'&&text(l.studentId)===text(credit.studentId)&&number(l.credit)===number(meta.amount)&&number(l.debit)===0),'قيد رصيد النقل لا يثبت طرفيه ومبلغه.');
  const basis=Y.settlementBasis(expected,'invoice',target.id);requireRule(Math.abs(basis.base-basis.total)<.001,'قيمة فاتورة التسوية لا تطابق عملتها الأساسية.');
  at(actual.createdAt,()=>F.applyStudentCredit(expected,actor,{id:actual.id,sourceAdjustmentId:actual.sourceAdjustmentId,targetInvoiceId:actual.targetInvoiceId,amount:actual.amount,date:actual.date}));
 }
 const canonical=changes=>business(changes).sort((a,b)=>JSON.stringify(a.path).localeCompare(JSON.stringify(b.path)));
 requireRule(same(canonical(D.diff(before,expected)),canonical(D.diff(before,after))),'تسوية النقل لا تطابق كامل القيد وتخصيص الرصيد والفاتورة والتدقيق المعتمد.');
 for(const table of ['invoices','transportAssignments']){const old=index(before,table),wanted=index(expected,table);for(const row of read(after,table)){const prior=old.get(text(row.id)),correct=wanted.get(text(row.id));if(prior&&correct&&!same(row.updatedAt,prior.updatedAt))requireRule(same(row.updatedAt,correct.updatedAt),'وقت المستند لا يطابق تسوية النقل المتحققة.');}}
 return true;
}
function closed(d){return new Set([...(d.settings?.closedYearIds||[]).map(text),...rows(d.v12,'yearClosings').filter(r=>r.status==='posted'&&r.active!==false).map(r=>text(r.fromYearId))]);}
// Replay staff transport commands against the same shared core used locally.
// The payroll source is permitted only with its original subscription and audit.
function validateStaff509(before,after,actor){
 const T=root.SchoolTransportManagement292Core,staff=r=>T.staffPassenger509(r),actions=new Set(['requestStaffTransport509','approveStaffTransport509','cancelStaffTransport509']);
 const changedSalary=!same(rows(before,'salaryDeductions'),rows(after,'salaryDeductions'));
 const touched=['transportRequests292','transportAssignments'].some(k=>!same(rows(before,k),rows(after,k))&&!same(rows(before,k).filter(staff),rows(after,k).filter(staff)));
 // Unrelated saves keep their exact audit image. Avoid materializing years of
 // history solely to discover that there are no staff transport commands.
 const unchangedAudit=same(rows(before.v12,'operationLedger'),rows(after.v12,'operationLedger'));
 if(!changedSalary&&!touched&&unchangedAudit)return;
 const oldAudit=map(before.v12,'operationLedger'),audits=rows(after.v12,'operationLedger').filter(a=>!oldAudit.has(text(a.id))&&actions.has(a.action));
 if(!changedSalary&&!touched&&!audits.length)return;
 requireRule(new Set(rows(after,'salaryDeductions').map(r=>text(r.id))).size===rows(after,'salaryDeductions').length,'معرف خصم راتب مكرر.');
 const expected={...before,v12:{...before.v12,operationLedger:JSON.parse(JSON.stringify(rows(before.v12,'operationLedger')))}};
 for(const key of ['transportRequests292','transportAssignments','salaryDeductions'])expected[key]=JSON.parse(JSON.stringify(rows(before,key)));
 // Definitions and salary/period witnesses are read from the actual transaction
 // after-image, so paying a salary in the same packet cannot bypass the lock.
 for(const key of ['staff','teachers','buses','routes','routeStops292','years','financialYears','settings','financialVouchers','salaryTransactions','salaryPayments','staffPayments','employeePayments','teacherPayments','payroll','payrolls','staffDeductions','payrollDeductions','employeeDeductions','expenses','staffAttendance'])if(Object.hasOwn(after,key))expected[key]=after[key];
 for(const key of ['yearClosings','ledger250'])if(Object.hasOwn(after.v12||{},key))expected.v12[key]=after.v12[key];
 for(const a of audits.filter(a=>a.table==='transportRequests292')){
  requireRule(a.kind==='transportManagement292'&&text(a.userId)===text(actor.id)&&Number.isFinite(Date.parse(a.at)),'تدقيق نقل الموظف لا يطابق المنفذ والوقت.');
  const r=a.after||{},command=a.command509||{};
  if(a.action==='requestStaffTransport509')T.requestStaffTransport509(expected,actor,{id:r.id,staffId:r.staffId,routeId:r.routeId,stopId:r.stopId,subscriptionType:r.subscriptionType,yearId:r.yearId,salaryMonth:r.salaryMonth,at:a.at});
  else if(a.action==='approveStaffTransport509')T.approveStaffTransport509(expected,actor,a.recordId,{...command,at:a.at,isOnline:true});
  else T.cancelStaffTransport509(expected,actor,a.recordId,{...command,at:a.at,isOnline:true});
 }
 for(const key of ['transportRequests292','transportAssignments'])requireRule(same(rows(expected,key).filter(staff),rows(after,key).filter(staff)),'اشتراك الموظف لا يطابق طلبًا وقرارًا متحققين: '+key);
 requireRule(same(expected.salaryDeductions,rows(after,'salaryDeductions')),'خصم النقل يجب أن يطابق اشتراك الشهر وقراره؛ لا تقبل خصومات منفردة أو تغيير الخصومات السابقة.');
 const replay=rows(expected.v12,'operationLedger').filter(a=>!oldAudit.has(text(a.id))&&actions.has(a.action));
 requireRule(same(replay,audits),'تدقيق اشتراك الموظف أو خصمه ناقص أو زائد أو لا يطابق إعادة التنفيذ.');
}

function validate(before,after,actor,changes){
 if(replayCredit737({before,after,actor,changes:changes||root.SchoolDelta250.diff(before,after)}))return;
 validateStaff509(before,after,actor);
 const oldClosings=map(before.v12,'yearClosings');
 for(const next of rows(after.v12,'yearClosings')){
  const prior=oldClosings.get(text(next.id)),closing=next.status==='posted'&&next.active!==false&&(!prior||prior.status!=='posted'),reopening=prior?.status==='posted'&&next.status==='reopened';
  if(closing||reopening){const target=text(next.toYearId??prior?.toYearId);requireRule(!operational.some(k=>rows(after,k).some(r=>active(r)&&text(r.yearId)===target)),closing?'السنة الجديدة تحتوي عمليات نقل؛ لا يمكن اعتماد الإقفال فوقها.':'لا يمكن إعادة فتح السنة بعد بدء عمليات النقل في السنة الجديدة.');}
 }
 const changedTables=tables.filter(k=>!same(rows(before,k),rows(after,k)));if(!changedTables.length)return;
 const old=Object.fromEntries(tables.map(k=>[k,map(before,k)])),next=Object.fromEntries(tables.map(k=>[k,map(after,k)])),changed=(k,id,r)=>!same(old[k].get(text(id)),r);
 const locks=closed(before),afterLocks=closed(after);
 for(const k of yearTables)for(const id of new Set([...old[k].keys(),...next[k].keys()]))if(changed(k,id,next[k].get(id)))for(const r of [old[k].get(id),next[k].get(id)])requireRule(!r?.yearId||!locks.has(text(r.yearId))||!afterLocks.has(text(r.yearId)),'السنة الدراسية مقفلة للقراءة فقط؛ لا يمكن تعديل '+k+'.');
 const portalOnly=changedTables.length===1&&changedTables[0]==='transportRequests292'&&[...old.transportRequests292].every(([id,r])=>same(r,next.transportRequests292.get(id)))&&[...next.transportRequests292].every(([id,r])=>old.transportRequests292.has(id)||(['parent','student'].includes(r.source)||r.source==='teacher'&&r.passengerKind==='staff')&&text(r.createdBy)===text(actor.id)&&r.status==='pending');
 requireRule(portalOnly||root.SchoolGradeWorkflowCore.administrator(actor),'تغييرات النقل المدرسي تحتاج صلاحية مركز النقل.');
 for(const k of ['transportTripEvents292','transportGps292'])for(const r of rows(after,k))if(!old[k].has(text(r.id))&&!r.serverAt)r.serverAt=new Date().toISOString();
 const policies=next.transportPolicies292;
 const fullOfficeManager432=actor.active!==false&&!actor.deletedAt&&(actor.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه'].includes(text(actor.role).replace(/[\s_-]/g,'').toLowerCase()));
 // The office's direct-assignment action creates its request, assignment and
 // invoice together. Keep ordinary self-approval forbidden, including an old
 // request or invoice; the independent financial guard verifies the new bill.
 function officeDirect432(request){
  if(!fullOfficeManager432||request.source!=='office'||old.transportRequests292.has(text(request.id))||text(request.createdBy)!==text(actor.id)||text(request.approvedBy)!==text(actor.id))return false;
  const assignment=next.transportAssignments.get(text(request.assignmentId)),invoice=map(after,'invoices').get(text(request.invoiceId));
  return !!assignment&&!old.transportAssignments.has(text(assignment.id))&&text(assignment.requestId)===text(request.id)&&text(assignment.invoiceId)===text(request.invoiceId)&&text(assignment.approvedBy)===text(actor.id)&&!!invoice&&!map(before,'invoices').has(text(invoice.id))&&text(invoice.createdBy)===text(actor.id)&&text(invoice.studentId)===text(request.studentId);
 }
 requireRule(policies.size<=1,'يسمح بسياسة نقل مركزية واحدة فقط.');
 const policy=policies.get('TRN-POLICY-292')||{allowOverCapacity:false,separationOfDuties:true,gpsEnabled:false};
 if(policies.size)requireRule(integer(policy.version)===292&&['monthly','term','annual'].includes(policy.billingCycle)&&['fixed','area','route','stop','distance','subscription'].includes(policy.feeMethod)&&integer(policy.documentAlertDays,-1)>=0&&integer(policy.documentAlertDays)<=365&&(policy.annualRenewalAutomatic??false)===false&&(policy.absenceAffectsSchoolAttendance??false)===false,'سياسة النقل المدرسي غير صالحة أو تسمح بنسخ/دمج محظور.');
 for(const k of ['transportHistory292','transportTripEvents292','transportGps292'])for(const [id,r] of old[k])requireRule(same(r,next[k].get(id)),'سجل النقل المتسلسل ثابت ويصحح بإضافة سجل جديد: '+k);
 for(const k of ['transportAssignments','transportTrips292','vehicleMaintenance292','fuelTransactions292','vehicleDocuments292','vehicleIncidents292'])for(const id of old[k].keys())requireRule(next[k].has(id),'سجل النقل لا يحذف فعليًا؛ استخدم الإلغاء الموثق: '+k);
 const buses=next.buses,routes=next.routes,students=map(after,'students'),staff=map(after,'staff'),invoices=map(after,'invoices');
 for(const [id,r] of old.buses)if(active(r)&&!active(buses.get(id)))requireRule(![...routes.values()].some(r=>active(r)&&text(r.busId??r.vehicleId)===id)&&!rows(after,'transportAssignments').some(r=>active(r)&&root.SchoolTransportManagement292Core.serviceOpen509(after,r)&&text(r.busId)===id),'المركبة مرتبطة بمسار أو اشتراك نقل فعال.');
 for(const [id,r] of old.routes)if(active(r)&&!active(routes.get(id)))requireRule(!rows(after,'transportAssignments').some(r=>active(r)&&root.SchoolTransportManagement292Core.serviceOpen509(after,r)&&text(r.routeId)===id),'المسار مرتبط باشتراك نقل فعال؛ انقله أو ألغِه قبل حذف المسار.');
 for(const r of next.transportTrips292.values())if(active(r)&&['scheduled','in_progress','delayed','emergency'].includes(r.status))requireRule(active(buses.get(text(r.busId)))&&active(routes.get(text(r.routeId))),'لا تحذف مركبة أو مسارًا مرتبطًا برحلة مفتوحة.');
 const plates=new Map(),codes=new Map(),vins=new Map();
 for(const [id,bus] of buses)if(active(bus)){
  const changedRow=changed('buses',id,bus),plate=norm(bus.plate??bus.number),code=norm(bus.internalNo??bus.code),vin=norm(bus.chassisNo),capacity=integer(bus.studentCapacity??bus.capacity),duplicate=plate&&plates.get(plate)||code&&codes.get(code)||vin&&vins.get(vin),otherChanged=duplicate&&changed('buses',duplicate,buses.get(duplicate));
  requireRule(!(changedRow&&(capacity<1||capacity>200)||duplicate&&(changedRow||otherChanged)),'سعة المركبة غير صالحة أو اللوحة/الرقم الداخلي/الهيكل مكرر.');
  if(plate)plates.set(plate,id);if(code)codes.set(code,id);if(vin)vins.set(vin,id);
  if(changedRow&&bus.contractMode692)root.SchoolTransportManagement292Core.contractEstimate(bus,0);
  if(changedRow&&bus.driverId)requireRule(staff.has(text(bus.driverId)),'سائق المركبة غير موجود في سجل الموظفين.');
 }
 const routeKeys=new Map();
 for(const [id,route] of routes)if(active(route)){
  const previous531=old.routes.get(id),year531=text(route.yearId||route.academicYearId||after.settings?.academicYearId),bus531=text(route.busId||route.vehicleId),keepsLink531=active(previous531)&&text(previous531.busId||previous531.vehicleId)===bus531&&text(previous531.yearId||previous531.academicYearId||before.settings?.academicYearId)===year531;
  if(changed('routes',id,route)&&!keepsLink531)requireRule(root.SchoolTransportManagement292Core.vehicleRoutes531(after,bus531,year531).length<=2,'المركبة مرتبطة بمسارين في هذه السنة؛ لا يمكن إضافة مسار ثالث.');
  const changedRow=changed('routes',id,route),code=text(route.code??route.routeNo).trim().toUpperCase(),key=text(route.yearId)+'|'+code,vehicle=buses.get(text(route.busId??route.vehicleId)),limit=integer(route.capacity),vehicleCapacity=integer(vehicle?.studentCapacity??vehicle?.capacity),duplicate=code&&routeKeys.get(key),otherChanged=duplicate&&changed('routes',duplicate,routes.get(duplicate));
  requireRule(!(changedRow&&(!code||!active(vehicle)||limit<1||vehicleCapacity>0&&limit>vehicleCapacity)||duplicate&&(changedRow||otherChanged)),'المسار مرتبط برمز أو مركبة أو سعة غير صالحة.');
  if(code)routeKeys.set(key,id);for(const k of ['driverId','supervisorId'])if(changedRow&&route[k])requireRule(staff.has(text(route[k])),'سائق أو مشرف المسار غير موجود في سجل الموظفين.');
 }
 const stopKeys=new Set();
 for(const stop of next.routeStops292.values())if(active(stop)){
  const key=text(stop.routeId)+'|'+text(stop.direction)+'|'+integer(stop.order);
  requireRule(routes.has(text(stop.routeId))&&['morning','return'].includes(stop.direction)&&integer(stop.order)>=1&&text(stop.name).trim()&&!stopKeys.has(key),'محطة المسار أو ترتيبها غير صالح/مكرر.');stopKeys.add(key);
 }
 const studentYears=new Set(),busOccupancy=new Map(),routeOccupancy=new Map(),staffOccupancy509=[],add=(m,k,n=1)=>m.set(k,(m.get(k)||0)+n);
 for(const [id,a] of next.transportAssignments){
  const changedRow=changed('transportAssignments',id,a),student=text(a.studentId),year=text(a.yearId),routeId=text(a.routeId),busId=text(a.busId),route=routes.get(routeId),bus=buses.get(busId);
  if(a.passengerKind==='staff'){if(active(a)&&root.SchoolTransportManagement292Core.serviceOpen509(after,a)&&['active','approved','subscribed',''].includes(text(a.status??'active').toLowerCase()))staffOccupancy509.push(a);continue;}
  if(changedRow){requireRule(students.has(student)&&route&&bus,'اشتراك النقل مرتبط بطالب أو مسار أو مركبة غير موجودة.');if(a.stopId)requireRule(next.routeStops292.has(text(a.stopId)),'محطة اشتراك الطالب غير موجودة.');}
  if(active(a)&&['active','approved','subscribed',''].includes(text(a.status??'active').toLowerCase())){
   if(changedRow){
    requireRule(active(bus)&&active(route)&&!['inactive','maintenance','retired','disabled','موقوف','صيانة','خارج الخدمة'].includes(text(bus.status).trim().toLowerCase()),'الحافلة أو المسار غير فعالين لاشتراك الطالب '+student+'.');
    const declared=route.busId||route.vehicleId;
    requireRule((!declared||text(declared)===busId)&&(!route.branchId||!bus.branchId||text(route.branchId)===text(bus.branchId)),'الحافلة ليست مرتبطة بالمسار أو تقع بفرع مختلف.');
    const invoice=invoices.get(text(a.invoiceId)),request=next.transportRequests292.get(text(a.requestId)),free=a.freeTransport===true&&number(a.fee)===0&&!a.invoiceId&&request?.status==='approved'&&text(request.assignmentId)===id&&text(request.studentId)===student&&text(request.yearId)===year&&(text(request.routeId)===routeId||text(old.transportAssignments.get(id)?.requestId)===text(a.requestId))&&number(request.requestedFee)===0&&text(request.approvedBy)===text(a.approvedBy);
    const prior=old.transportAssignments.get(id);
    if(a.externalTransport===true)requireRule(free&&request.externalTransport===true&&(!prior||prior.externalTransport===true),'النقل الخارجي يحتاج اعتمادًا موثقًا دون فاتورة مدرسية.');
    if(prior?.externalTransport===true||request?.externalTransport===true)requireRule(a.externalTransport===true,'لا يمكن تحويل ربط النقل الخارجي إلى رسوم مدرسية.');
    requireRule(free||invoice&&text(invoice.studentId)===student&&rows(invoice,'items').some(l=>l.isTransport===true||text(l.serviceCode).startsWith('transport')||/نقل|مواصل|حافل|باص/.test(text(l.name))),'الاشتراك الفعال يحتاج فاتورة نقل تخص الطالب أو اعتماد نقل مجاني موثق.');
   }
   const key=year+'|'+student;requireRule(!studentYears.has(key),'لا يسمح بأكثر من اشتراك نقل فعال للطالب في السنة نفسها.');studentYears.add(key);add(busOccupancy,year+'|'+busId);add(routeOccupancy,year+'|'+routeId);
  }
 }
 if(!policy.allowOverCapacity){
  const counts509=new Map();for(const a of staffOccupancy509)for(const [field,index,definitions]of [['busId',busOccupancy,buses],['routeId',routeOccupancy,routes]]){const key=JSON.stringify([field,text(a.yearId),text(a[field]),text(a.salaryMonth)]),count=(counts509.get(key)||0)+1;counts509.set(key,count);const definition=definitions.get(text(a[field])),limit=integer(field==='busId'?definition?.studentCapacity??definition?.capacity:definition?.capacity);requireRule(limit<=0||(index.get(text(a.yearId)+'|'+text(a[field]))||0)+count<=limit,'اشتراكات الموظفين والطلاب تتجاوز سعة النقل في شهر الاشتراك.');}
  for(const [key,used] of busOccupancy){const bus=buses.get(key.slice(key.indexOf('|')+1)),limit=integer(bus?.studentCapacity??bus?.capacity);requireRule(limit<=0||used<=limit,'عدد اشتراكات النقل تجاوز سعة الحافلة عبر جميع مساراتها؛ اختر حافلة أخرى.');}
  for(const [key,used] of routeOccupancy){const route=routes.get(key.slice(key.indexOf('|')+1)),limit=integer(route?.capacity);requireRule(limit<=0||used<=limit,'عدد اشتراكات النقل تجاوز سعة المسار.');}
 }
 for(const [id,r] of old.transportRequests292)if(!next.transportRequests292.has(id))requireRule(fullOfficeManager432&&['pending','waitlisted','cancelled'].includes(r.status)&&r.type!=='refund'&&!r.assignmentId&&!r.invoiceId&&!rows(before,'transportAssignments').some(a=>text(a.requestId)===id)&&!rows(after,'transportAssignments').some(a=>text(a.requestId)===id)&&!rows(before,'invoices').concat(rows(after,'invoices')).some(a=>text(a.transportRequestId)===id||text(a.id)==='TRN-INV-'+id),'لا يحذف طلب نقل مرتبط بأثر معتمد؛ استخدم الإلغاء الموثق.');
 const requestNumbers=new Set();
 for(const r of next.transportRequests292.values()){
  const n=norm(r.number);requireRule(n&&!requestNumbers.has(n)&&(r.passengerKind==='staff'?staff.has(text(r.staffId))||map(after,'teachers').has(text(r.staffId)):students.has(text(r.studentId)))&&(r.type==='refund'||routes.has(text(r.routeId))),'طلب النقل مرتبط بمرجع أو رقم غير صالح/مكرر.');requestNumbers.add(n);
  if(r.externalTransport===true&&changed('transportRequests292',r.id,r))requireRule(fullOfficeManager432&&r.source==='office'&&number(r.requestedFee)===0&&!r.invoiceId,'طلب النقل الخارجي يسجل من الإدارة دون رسوم مدرسية.');
  if(r.status==='approved'){requireRule(r.assignmentId&&next.transportAssignments.has(text(r.assignmentId)),'طلب النقل المعتمد يحتاج اشتراكًا فعليًا.');requireRule(!changed('transportRequests292',r.id,r)||!policy.separationOfDuties||text(r.createdBy)!==text(r.approvedBy)||officeDirect432(r)||fullOfficeManager432&&text(r.approvedBy)===text(actor.id),'منشئ طلب النقل لا يعتمد طلبه.');}
 }
 for(const r of next.transportWaitlist292.values())requireRule(next.transportRequests292.has(text(r.requestId))&&students.has(text(r.studentId))&&routes.has(text(r.routeId))&&integer(r.priority)>=1,'سجل قائمة انتظار النقل غير صالح.');
 const tripKeys=new Set();
 for(const trip of next.transportTrips292.values()){
  const k=text(trip.naturalKey);requireRule(k&&!tripKeys.has(k)&&routes.has(text(trip.routeId))&&buses.has(text(trip.busId))&&staff.has(text(trip.driverId))&&['morning','return'].includes(trip.direction)&&['scheduled','in_progress','delayed','emergency','completed','cancelled'].includes(trip.status),'الرحلة اليومية ناقصة أو مكررة أو مرتبطة بمراجع غير صالحة.');tripKeys.add(k);
  if(changed('transportTrips292',trip.id,trip)){
   const prior=old.transportTrips292.get(text(trip.id)),route=routes.get(text(trip.routeId)),bus=buses.get(text(trip.busId)),driver=staff.get(text(trip.driverId)),sequence=Number(trip.sequence??k.slice(k.lastIndexOf('|')+1));
   root.SchoolTransportManagement292Core.date512(after,trip.yearId,trip.date,'تاريخ الرحلة');
   requireRule(Number.isSafeInteger(sequence)&&sequence>0&&k===[trip.yearId,trip.date,trip.routeId,trip.direction,sequence].join('|'),'هوية الرحلة لا تطابق السنة والتاريخ والمسار والاتجاه.');
   requireRule(!route.yearId||text(route.yearId)===text(trip.yearId),'المسار لا يخص سنة الرحلة.');
   requireRule(!route.branchId||!bus.branchId||text(route.branchId)===text(bus.branchId),'مركبة الرحلة تقع في فرع مختلف عن المسار.');
   if(!prior||!['completed','cancelled'].includes(trip.status)){
    requireRule(active(route)&&active(bus)&&!['maintenance','out_of_service'].includes(text(bus.status))&&active(driver),'المسار أو المركبة أو السائق غير متاحين للرحلة.');
    requireRule(policy.licenseEnforcement===false||!driver.licenseExpiry&&!driver.drivingLicenseExpiry||text(driver.licenseExpiry||driver.drivingLicenseExpiry).slice(0,10)>=trip.date,'رخصة سائق الرحلة منتهية.');
    const studentRiders=root.SchoolTransportManagement292Core.tripStudents(after,trip).length,staffRiders=rows(after,'transportAssignments').filter(a=>a.passengerKind==='staff'&&active(a)&&text(a.yearId)===text(trip.yearId)&&text(a.routeId)===text(trip.routeId)&&a.salaryMonth===trip.date.slice(0,7)&&(!['morning','return'].includes(a.subscriptionType)||a.subscriptionType===trip.direction)).length,limit=integer(bus.studentCapacity??bus.capacity);
    requireRule(policy.allowOverCapacity||limit<=0||studentRiders+staffRiders<=limit,'المركبة لا تتسع لركاب الرحلة.');
   }
  }
  if(trip.status==='completed')requireRule(trip.completedAt&&trip.completedBy,'إكمال الرحلة يحتاج هوية ووقت المنفذ.');
 }
 const eventKeys=new Set(),studentTrips=new Map();
 for(const event of next.transportTripEvents292.values()){
  const k=text(event.semanticKey),type=event.type;requireRule(k&&!eventKeys.has(k)&&next.transportTrips292.has(text(event.tripId))&&['board','exit','no_show','absent','delay','emergency','arrived_school','arrived_stop'].includes(type)&&event.deviceAt&&event.serverAt,'حدث الرحلة ناقص أو مكرر أو بلا توقيت جهاز/خادم.');eventKeys.add(k);
  if(['board','exit','no_show','absent'].includes(type))requireRule(students.has(text(event.studentId)),'حدث صعود/نزول يحتاج طالبًا موجودًا.');
  if(!old.transportTripEvents292.has(text(event.id))){
   const trip=next.transportTrips292.get(text(event.tripId)),tripImages=[trip,old.transportTrips292.get(text(trip.id)),...rows(after.v12,'operationLedger').filter(a=>a.kind==='transportManagement292'&&a.table==='transportTrips292'&&text(a.recordId)===text(trip.id)&&text(a.userId)===text(actor.id)).flatMap(a=>[a.before,a.after])].filter(Boolean);
   requireRule(text(event.routeId)===text(trip.routeId)&&tripImages.some(t=>text(t.busId)===text(event.busId))&&text(event.yearId)===text(trip.yearId)&&event.direction===trip.direction,'حدث النقل لا يطابق الرحلة ومركبتها وسنتها.');
   if(event.studentId){const assignmentImages=rows(before,'transportAssignments').concat(rows(after,'transportAssignments'),rows(after.v12,'operationLedger').filter(a=>a.kind==='transportManagement292'&&a.table==='transportAssignments'&&text(a.userId)===text(actor.id)).flatMap(a=>[a.before,a.after]).filter(Boolean)),assignment=root.SchoolTransportManagement292Core.tripStudents({...after,transportAssignments:assignmentImages},trip).find(a=>text(a.studentId)===text(event.studentId)&&text(a.id)===text(event.assignmentId));requireRule(assignment,'الطالب غير مشترك في اتجاه الرحلة أو تاريخها.');}
   if(event.stopId){const stop=next.routeStops292.get(text(event.stopId));requireRule(active(stop)&&text(stop.routeId)===text(trip.routeId)&&stop.direction===trip.direction,'محطة الحدث لا تخص مسار الرحلة واتجاهها.');}
  }
  const pair=text(event.tripId)+'|'+text(event.studentId);if(!studentTrips.has(pair))studentTrips.set(pair,new Set());studentTrips.get(pair).add(type);
 }
 for(const types of studentTrips.values())requireRule(!types.has('board')||!types.has('no_show')&&!types.has('absent'),'لا يمكن تسجيل صعود وغياب للطالب في الرحلة نفسها.');
 requireRule(policy.gpsEnabled||same(rows(before,'transportGps292'),rows(after,'transportGps292')),'لا يمكن حفظ موقع مركبة وسياسة GPS موقوفة.');
 for(const r of next.transportGps292.values()){
  const trip=next.transportTrips292.get(text(r.tripId)),lat=number(r.latitude,999),lng=number(r.longitude,999);
  requireRule(trip&&['in_progress','delayed','emergency'].includes(trip.status)&&lat>=-90&&lat<=90&&lng>=-180&&lng<=180&&r.deviceAt&&r.serverAt,'موقع المركبة خارج رحلة نشطة أو إحداثياته غير صالحة.');
 }
 for(const r of next.vehicleMaintenance292.values()){
  requireRule(buses.has(text(r.busId))&&['scheduled','in_progress','completed','cancelled'].includes(r.status)&&number(r.cost)>=0,'سجل صيانة المركبة غير صالح.');
  if(changed('vehicleMaintenance292',r.id,r)){
   const prior=old.vehicleMaintenance292.get(text(r.id));
   requireRule(prior?.status!=='in_progress'||text(prior.busId)===text(r.busId),'أنهِ الصيانة الجارية أو ألغِها قبل نقلها إلى مركبة أخرى.');
   if(!prior||!same(prior.scheduledDate,r.scheduledDate)||!same(prior.yearId,r.yearId))root.SchoolTransportManagement292Core.date512(after,r.yearId,r.scheduledDate,'تاريخ الصيانة');
   if(r.status==='completed'&&(!prior||prior.status!=='completed'||prior.completedDate!==r.completedDate)){root.SchoolTransportManagement292Core.date512(after,r.yearId,r.completedDate,'تاريخ إكمال الصيانة');requireRule(r.completedDate>=r.scheduledDate,'تاريخ إكمال الصيانة يسبق تاريخها.');}
   if(r.status==='in_progress')requireRule(buses.get(text(r.busId)).status==='maintenance','بدء الصيانة يحتاج تحديث حالة المركبة في العملية نفسها.');
  }
 }
 const fuelKeys=new Set(),fuelByBus=new Map();
 for(const r of next.fuelTransactions292.values()){
  const k=text(r.naturalKey),busId=text(r.busId),meter=number(r.odometer,-1);requireRule(buses.has(busId)&&k&&!fuelKeys.has(k)&&number(r.quantity)>0&&number(r.unitPrice,-1)>=0&&meter>=0,'سجل الوقود ناقص أو مكرر.');fuelKeys.add(k);
  if(changed('fuelTransactions292',r.id,r)){
   root.SchoolTransportManagement292Core.date512(after,r.yearId,r.date,'تاريخ الوقود');
   requireRule(number(r.quantity)<=10000&&Math.abs(number(r.total)-Math.round(number(r.quantity)*number(r.unitPrice)*100)/100)<0.001,'إجمالي الوقود لا يطابق الكمية وسعر الوحدة.');
   requireRule(k===[r.busId,r.date,r.odometer,r.quantity].join('|'),'هوية سجل الوقود لا تطابق مصدره.');
  }
  if(!fuelByBus.has(busId))fuelByBus.set(busId,[]);fuelByBus.get(busId).push([text(r.date??r.createdAt),meter]);
 }
 for(const list of fuelByBus.values()){list.sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);let last=-1;for(const [,meter] of list){requireRule(meter>=last,'قراءة عداد الوقود تراجعت عن سجل سابق.');last=meter;}}
 const documentKeys=new Set();
 for(const r of next.vehicleDocuments292.values()){
  const k=text(r.busId)+'|'+norm(r.type)+'|'+norm(r.number);requireRule(buses.has(text(r.busId))&&text(r.type).trim()&&text(r.number).trim()&&!documentKeys.has(k),'وثيقة المركبة ناقصة أو مكررة.');documentKeys.add(k);
 }
 const utf8Length=s=>Array.from(s).reduce((n,c)=>{const code=c.codePointAt(0);return n+(code<128?1:code<2048?2:code<65536?3:4);},0);
 for(const r of next.vehicleIncidents292.values())requireRule(buses.has(text(r.busId))&&utf8Length(text(r.description).trim())>=5&&number(r.amount)>=0,'سجل الحادث أو المخالفة غير صالح.');
 // A transport cost stays linked to its one verified financial voucher. This
 // supplements the existing monetary replay; it never creates a cash effect.
 const vouchers=map(after,'financialVouchers'),beforeVouchers=map(before,'financialVouchers'),centers=map(after,'financialCostCenters292'),costVoucherLinks512=new Map();
 for(const table of ['vehicleMaintenance292','fuelTransactions292','vehicleIncidents292'])for(const row of next[table].values())if(row.expenseVoucherId){const key=text(row.expenseVoucherId),prior=costVoucherLinks512.get(key);requireRule(!prior||!changed(table,row.id,row)&&!changed(prior.table,prior.row.id,prior.row),'سند صرف النقل مرتبط بأكثر من مصدر.');costVoucherLinks512.set(key,{table,row});}
 for(const [table,kind,amountField,immutable]of [
  ['vehicleMaintenance292','maintenance','cost',['busId','yearId','cost']],
  ['fuelTransactions292','fuel','total',['busId','yearId','date','quantity','unitPrice','total']],
  ['vehicleIncidents292','incident','amount',['busId','yearId','amount']]
 ])for(const r of next[table].values())if(changed(table,r.id,r)){
  const prior=old[table].get(text(r.id));
  if(prior?.expenseVoucherId){requireRule(text(prior.expenseVoucherId)===text(r.expenseVoucherId)&&immutable.every(k=>same(prior[k],r[k])),'لا يغير أصل مصروف النقل بعد ربطه بسند مرحّل؛ استخدم التصحيح المالي.');continue;}
  if(!r.expenseVoucherId)continue;
  const voucher=vouchers.get(text(r.expenseVoucherId)),center=centers.get(text(r.costCenterId));
  requireRule(active(r)&&active(voucher)&&voucher.status==='posted'&&voucher.type==='payment'&&!beforeVouchers.has(text(voucher.id))&&text(voucher.expenseKind)==='transport'+kind&&text(voucher.yearId)===text(r.yearId)&&Math.abs(number(voucher.amount)-number(r[amountField]))<0.001&&number(r[amountField])>0,'سند صرف النقل لا يطابق مصدره ومبلغه وسنته.');
  requireRule(active(center)&&text(voucher.costCenterId)===text(center.id)&&text(voucher.currency)===text(r.currency||after.settings?.baseCurrency||'YER'),'عملة مصروف النقل أو مركز تكلفته غير مطابق.');
 }
 const priorAudit=map(before.v12,'operationLedger'),audited=new Set(rows(after.v12,'operationLedger').filter(r=>!priorAudit.has(text(r.id))&&r.kind==='transportManagement292'&&text(r.userId)===text(actor.id)).map(r=>text(r.table)+'|'+text(r.recordId)));
 const historyAudits432=new Set();
 function historyAudited432(record){
  if(!record||old.transportHistory292.has(text(record.id))||rows(after,'transportHistory292').filter(r=>text(r.id)===text(record.id)).length!==1)return false;
  const candidates=rows(after.v12,'operationLedger').filter(r=>!priorAudit.has(text(r.id))&&!historyAudits432.has(text(r.id))&&r.kind==='transportManagement292'&&r.table==='transportAssignments'&&text(r.userId)===text(actor.id)&&text(r.recordId)===text(record.assignmentId)&&r.action===record.action&&same(r.before,record.before)&&same(r.after,record.after));
  if(candidates.length!==1)return false;const audit=candidates[0],at=Date.parse(record.createdAt),clock=Date.parse(audit.at),value=audit.after||audit.before;
  if(!value||!Number.isFinite(at)||!Number.isFinite(clock)||Math.abs(at-clock)>1000)return false;
  const expected={id:record.id,assignmentId:text(audit.recordId),studentId:text(value.studentId),yearId:text(value.yearId),action:audit.action,reason:text(audit.reason),before:audit.before,after:audit.after,createdAt:record.createdAt,createdBy:text(audit.userId)};
  if(audit.action==='approveSubscription')Object.assign(expected,{requestId:value.requestId,invoiceId:value.invoiceId});
  else if(audit.action==='cancelSubscription')Object.assign(expected,{refundAmount:value.refundAmount,financialId:value.refundRecordId});
  else if(audit.action==='changeSubscription'&&audit.before?.externalTransport===true&&value.externalTransport===true&&number(audit.before.fee)===0&&number(value.fee)===0)Object.assign(expected,{difference:0,adjustmentId:''});
  else return false;
  if(!same(expected,record))return false;historyAudits432.add(text(audit.id));return true;
 }
 for(const k of tables)for(const id of new Set([...old[k].keys(),...next[k].keys()]))if(changed(k,id,next[k].get(id)))requireRule(audited.has(k+'|'+id)||k==='transportHistory292'&&historyAudited432(next[k].get(id)),'تغيير النقل يحتاج قيد تدقيق باسم المنفذ: '+k);
}
root.SchoolNativeTransport337={validate,tables,replayCredit737};
})(globalThis);
