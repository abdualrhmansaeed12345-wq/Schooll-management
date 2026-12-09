/* School portals: shared data scope and validation, no UI dependencies. */
(function (root) {
'use strict';
const text = v => String(v == null ? '' : v), id = v => text(v);
const same = (a,b) => a != null && b != null && id(a) !== '' && id(a) === id(b);
const rows = (d,k) => Array.isArray(d && d[k]) ? d[k] : [];
const norm = v => text(v).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_\-]/g,'').toLowerCase();
function role(u) { const r=norm(u && u.role); return ({student:'student',طالب:'student',parent:'parent',guardian:'parent',وليامر:'parent',وليالامر:'parent',driver:'driver',سائق:'driver',tailor:'tailor',خياط:'tailor',الخياط:'tailor',teacher:'teacher',معلم:'teacher',مدرس:'teacher',classhead:'classHead',رئيسفصل:'classHead',رئيسالفصل:'classHead',ريسالفصل:'classHead',ريسفصل:'classHead'})[r] || r; }
function profileRole(u) { const r=role(u);if(r!=='classHead')return r;if(u&&u.studentId!=null&&text(u.studentId)!=='')return'student';if(u&&(u.staffId!=null||u.teacherId!=null)&&text(u.staffId??u.teacherId)!=='')return'teacher';return'classHead'; }
const isPortal = u => ['student','parent','teacher','classHead','driver','tailor'].includes(role(u));
const projectionScopes355=new WeakMap();
let gradeCheckScope371=null;
// Only a synchronous grade batch may share read-only access predicates. Grade
// records, locks and reopen grants remain live and are checked for every entry.
function withGradeCheckScope371(d,u,callback){
 const previous=gradeCheckScope371,allowed=students(d,u),assigned=assignments(d,u);
 gradeCheckScope371={u,settings:d.settings,years:d.years,classes:d.classes,classSubjects:d.classSubjects,
  students:new Map(allowed.map(s=>[id(s.id),{student:s,classId:classId(d,s)}])),assigned};
 try{return callback();}finally{gradeCheckScope371=previous;}
}
function year(d) { return projectionScopes355.get(d)?.year||rows(d,'years').find(y=>same(y.id,d.settings && d.settings.academicYearId)) || rows(d,'years').find(y=>y.active) || rows(d,'years')[0] || {}; }
// A read-only account projection can resolve its enrollment lookup once. The
// scope exists only for this synchronous call and never survives a local edit.
function withProjectionScope355(d,callback){
 if(projectionScopes355.has(d))return callback();
 const selected=year(d),enrollments=new Map();
 for(const e of rows(d,'enrollments'))if(e.studentId!=null&&id(e.studentId)!==''&&same(e.yearId,selected.id)&&!enrollments.has(id(e.studentId)))enrollments.set(id(e.studentId),e);
 projectionScopes355.set(d,{year:selected,enrollments});
 try{return callback();}finally{projectionScopes355.delete(d);}
}
function yearClosed(d,yearId=year(d)?.id) {
  if(!yearId)return false;
  const y=rows(d,'years').find(x=>same(x.id,yearId));
  return !!(y&&(y.closed||y.locked||y.archived||/^(closed|locked|archived|مقفلة|مغلق)$/.test(text(y.status))))||rows(d.settings,'closedYearIds').some(x=>same(x,yearId))||rows(d.v12,'yearClosings').some(x=>same(x.fromYearId,yearId)&&x.status==='posted');
}
function recordYear(d,r) {
  const direct=r?.yearId||r?.academicYearId;if(direct)return direct;
  const cls=rows(d,'classes').find(x=>same(x.id,r?.classId||r?.classroomId));if(cls?.yearId||cls?.academicYearId)return cls.yearId||cls.academicYearId;
  const invoice=rows(d,'invoices').find(x=>same(x.id,r?.invoiceId));if(invoice?.yearId)return invoice.yearId;
  const date=text(r?.date||r?.transactionDate).slice(0,10);
  if(/^\d{4}-\d{2}-\d{2}$/.test(date)){const y=rows(d,'years').find(x=>x.start&&x.end&&x.start<=date&&date<=x.end);if(y)return y.id;}
  return '';
}
function inYear(d,r) { const selected=year(d)?.id,record=recordYear(d,r);return !yearClosed(d,selected)&&(!record||same(record,selected)); }
function classId(d,s) { const scope=projectionScopes355.get(d),e=scope?scope.enrollments.get(id(s.id)):rows(d,'enrollments').find(e=>same(e.studentId,s.id)&&same(e.yearId,year(d).id)); return e ? e.classId : s.classId; }
function assignments(d,u) { let sid=u && (u.staffId || u.teacherId || u.employeeId); if (!sid && u?.id) { const linked=rows(d,'staff').concat(rows(d,'teachers')).filter(s=>same(s.userId,u.id)||same(s.accountUserId,u.id)); if(linked.length===1)sid=linked[0].id; } if (!sid) return []; const y=year(d).id,selected=rows(d,'staffYears').filter(r=>same(r.yearId||r.academicYearId,y)); const bounded=y&&Array.isArray(d.staffYears)&&(!!d.settings?.academicBoundariesVersion||selected.length>0); if(bounded&&!d.settings?.portalScoped&&!d.settings?.isScopedDevice&&!d.v12?.scopedBootstrap){const academic=typeof module==='object'&&module.exports?require('./academic-core.js'):root.SchoolAcademicCore;if(!academic?.staffForYear532(d,y,false).some(s=>same(s.id,sid)))return [];} return rows(d,'classSubjects').filter(a=>same(a.staffId || a.teacherId,sid)&&inYear(d,a)&&a.active!==false); }
function headClass(d,u) { return attendanceCore()?.headClass465(d,u)||''; }
function guardianStudentIds(d,guardianId) { const ids=new Set(rows(d,'students').filter(s=>same(s.guardianId,guardianId)).map(s=>id(s.id))); for(const table of ['guardianLinks','studentGuardians292'])for(const link of rows(d,table))if(link&&link.active!==false&&!link.deletedAt&&same(link.guardianId,guardianId)&&link.studentId!=null)ids.add(id(link.studentId)); return ids; }
// Match the existing family notification predicate for one known student.
// Enumerating every parent's full student list repeats the school's enrollment
// and relationship scans for each account on every registration approval.
function familyRecipients402(d,s) {
 if(!s)return [];
 const guardians=new Set();if(id(s.guardianId)!=='')guardians.add(id(s.guardianId));
 for(const table of ['guardianLinks','studentGuardians292'])for(const link of rows(d,table))
  if(link&&link.active!==false&&!link.deletedAt&&same(link.studentId,s.id)&&id(link.guardianId)!=='')guardians.add(id(link.guardianId));
 // For a parent, an enrollment in any year satisfies the existing boundary
 // predicate; students without history remain excluded when it is enabled.
 const visible=!d.settings?.academicBoundariesVersion||rows(d,'enrollments').some(e=>same(e.studentId,s.id));
 return rows(d,'users').filter(u=>u.active!==false&&(same(u.studentId,s.id)||
  visible&&!u.deletedAt&&role(u)==='parent'&&guardians.has(id(u.guardianId)))).map(u=>u.id);
}
const attendanceCore=()=>typeof module==='object'&&module.exports?require('./attendance-core.js'):root.SchoolAttendanceCore;
const gradePolicyCore=()=>typeof module==='object'&&module.exports?require('./grade-policy-core.js'):root.SchoolGradePolicyCore;
function students(d,u) {
  if (!u || u.active===false || u.deletedAt || !isPortal(u)) return [];
  if(role(u)==='tailor')return [];
  if(role(u)==='driver')return (typeof module==='object'&&module.exports?require('./transport-management292-core.js'):root.SchoolTransportManagement292Core)?.driverView509(d,u).students||[];
  const att=attendanceCore()?.classes(d,u)||[];
  const r=role(u), cids=assignments(d,u).map(a=>id(a.classId));
  const enrolled=new Set(rows(d,'enrollments').filter(e=>same(e.yearId,year(d).id)).map(e=>id(e.studentId))),historical=new Set(rows(d,'enrollments').map(e=>id(e.studentId)));
  const guardianIds=r==='parent'?guardianStudentIds(d,u.guardianId):null;
  return rows(d,'students').filter(s=>{
    if(d.settings?.academicBoundariesVersion&&!enrolled.has(id(s.id))&&(!['student','parent'].includes(r)||!historical.has(id(s.id))))return false;
    if (r==='student') return same(s.id,u.studentId);
    if (r==='parent') return guardianIds.has(id(s.id));
    if(yearClosed(d)||!inYear(d,{classId:classId(d,s)}))return false;
    if (['withdrawn','منسحب','transferred','منقول','stopped','متوقف','graduated','متخرج','historical','تاريخي'].includes(s.status)) return false;
    if(att.some(cid=>same(cid,classId(d,s))))return true;
    return r==='classHead' ? same(classId(d,s),headClass(d,u)) : cids.includes(id(classId(d,s)));
  });
}
function personalStudents(d,u) { const all=students(d,u);return profileRole(u)==='student'?all.filter(s=>same(s.id,u&&u.studentId)):all; }
const rolePermissionsCore349=()=>typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):root.SchoolRolePermissions292Core;
function legacyPersonalDefaults435(permissions,r){
 const views={teacher:['dashboard','students','subjects','timetable','examSchedule','grades','attendance','notifications','complaints','reports','dataRequests'],student:['dashboard','students','grades','attendance','examSchedule','notifications','reports','dataRequests'],classHead:['dashboard','students','timetable','examSchedule','attendance','notifications','reports','leaveRequests','dataRequests']};
 if(!permissions||!views[r]||Object.keys(permissions).length<20)return false;
 const expected=new Set(views[r].map(k=>k+'.view'));
 const writes={teacher:['grades.add','grades.edit','staffAttendance.add','notifications.add','complaints.add','dataRequests.add'],student:['dataRequests.add'],classHead:['attendance.add','attendance.edit','notifications.add','dataRequests.add']};
 for(const key of writes[r])expected.add(key);
 const actual=[];for(const [module,rule]of Object.entries(permissions))for(const [action,value]of Object.entries(rule||{}))if(value===true)actual.push(module+'.'+action);else if(value!==false)return false;
 return actual.length===expected.size&&actual.every(key=>expected.has(key));
}
function can(d,u,module,action) {
  if (!u || u.active===false || !isPortal(u)) return false;
  if(role(u)==='tailor')return !u.deletedAt&&module==='uniform'&&action==='view'&&!!u.tailorSupplierId;
  const R=rolePermissionsCore349(),template=R?.template?.(d,u.role,true),bound=template?template.permissions:u.roleTemplateActive===true?u.roleTemplatePermissions:null;
  if(template?.active===false||u.roleTemplateActive===false)return false;
  const requestModule406=['leaveRequests','dataRequests'].includes(module),permissionModule406=requestModule406&&!Object.prototype.hasOwnProperty.call(bound||{},module)?'requests':module;
  if(bound&&!R?.actionAllowed?.(bound,permissionModule406,action))return false;
  const r=role(u), profile=profileRole(u), read={driver:['transport','notifications'],student:['finance','grades','attendance','notifications','reports','dataRequests','leaveRequests','homeworks','timetable','dailyPlan','activities','competitions','behaviors','excellence'],parent:['grades','attendance','notifications','reports','finance','dataRequests','leaveRequests','homeworks','timetable','dailyPlan','activities','competitions','behaviors','excellence'],teacher:['grades','attendance','notifications','reports','students','timetable','homeworks','dataRequests','leaveRequests','dailyPlan','activities','competitions','behaviors','excellence'],classHead:['attendance','notifications','students','dataRequests','timetable','homeworks','activities','competitions','behaviors','excellence']};
  const writes={teacher:{grades:['add','edit'],homeworks:['add','edit'],dataRequests:['add'],leaveRequests:['add']},classHead:{attendance:['add','edit','finalize'],dataRequests:['add']},parent:{dataRequests:['add'],leaveRequests:['add']},student:{dataRequests:['add'],leaveRequests:['add']}};
  const writeRole=r==='classHead'&&!requestModule406?'classHead':profile,base=module==='attendance'&&action!=='view'?['add','edit','finalize'].includes(action)&&!!attendanceCore()?.classes(d,u).length:action==='view' ? ((read[profile]||read[r]||[]).includes(module)||module==='finance'&&profile==='student'&&(bound&&R?.actionAllowed?.(bound,module,action)||u.v12Permissions?.finance?.view===true)) : !!(writes[writeRole]&&writes[writeRole][module]&&writes[writeRole][module].includes(action));
  if (!base) return false;
  if(yearClosed(d)&&!['notifications','dataRequests','leaveRequests'].includes(module))return false;
  if(action==='view'&&module==='grades'&&profile==='parent'&&gradePolicyCore()?.canView&&!gradePolicyCore().canView(d,'parent','term',year(d)?.id)&&!gradePolicyCore().scopedPolicies326?.(d,year(d)?.id).some(x=>x.policy.guardianVisibility!=='hidden'))return false;
  const p=u.v12Permissions || u.permissionsV1393T || {};
  if(requestModule406&&p.requests&&p.requests[action]===false)return false;
  const check=module==='homeworks'?'grades':module;
  const upgradedDefault435=legacyPersonalDefaults435(p,r)&&((module==='finance'&&profile==='student'&&action==='view')||(module==='leaveRequests'&&['view','add'].includes(action)));
  return !(p[check] && p[check][action]===false&&!upgradedDefault435);
}
function grades(d,u,sid) {
  const r=profileRole(u);if (!can(d,u,'grades','view') || !personalStudents(d,u).some(s=>same(s.id,sid))) return [];
  const policy=gradePolicyCore();return rows(d,'grades').filter(g=>same(g.studentId,sid)&&inYear(d,g)&&(r!=='teacher'||assignments(d,u).some(a=>same(a.classId,g.classId)&&same(a.subjectId,g.subjectId)))&&(!['student','parent'].includes(r)||!policy||policy.visible(d,g,'term',r)));
}
function studentRowFilter(d,u,key,requestedYearId) {
  const r=profileRole(u),history=(r==='student'||r==='parent')&&key==='enrollments',requested=String(requestedYearId||''),policy=gradePolicyCore(),gradeMode=key==='monthlyAssessments'?'monthly':'term',gradeData=['grades','monthlyAssessments','academicHistory','certificates'].includes(key);
  return x=>{
    if(history){if(requested&&!same(x.yearId,requested))return false;}else if(requested&&!same(requested,year(d)?.id)||!inYear(d,x))return false;
    if(!gradeData||!['student','parent'].includes(r)||!policy)return true;
    if(['grades','monthlyAssessments'].includes(key))return policy.visible(d,x,gradeMode,r);
    return r!=='parent'||!policy.canView||policy.canView(d,r,'term',x.yearId||requested||year(d)?.id,x);
  };
}
function studentRows(d,u,key,sid,requestedYearId) {
  if(['invoices','payments','financialVouchers'].includes(key)&&!can(d,u,'finance','view'))return [];
  if(!personalStudents(d,u).some(s=>same(s.id,sid)))return [];
  const allowed=studentRowFilter(d,u,key,requestedYearId);
  return rows(d,key).filter(x=>same(x.studentId,sid)&&allowed(x));
}
// A complete account projection resolves its student scope once, then scans each
// collection once. Keep the existing student order and visibility rules exactly.
function scopedStudentRows(d,u,keys) {
  const selected=personalStudents(d,u),ids=new Set(selected.map(s=>id(s.id))),result={};
  for(const key of keys){
    if(['invoices','payments','financialVouchers'].includes(key)&&!can(d,u,'finance','view')){result[key]=[];continue;}
    const allowed=studentRowFilter(d,u,key),groups=new Map();
    for(const row of rows(d,key))if(ids.has(id(row.studentId))&&allowed(row)){
      const sid=id(row.studentId);if(!groups.has(sid))groups.set(sid,[]);groups.get(sid).push(row);
    }
    result[key]=selected.flatMap(s=>groups.get(id(s.id))||[]);
  }
  return result;
}
function partyOpeningBalances(d,partyType,partyId,yearId) {
  const type=text(partyType),target=id(partyId),selected=id(yearId||year(d)?.id),field=type==='student'?'studentId':type==='staff'?'staffId':type==='supplier'?'supplierId':'accountId';
  if(!target||!selected||!same(selected,year(d)?.id)||yearClosed(d,selected))return [];
  return rows(d,'openingBalances').filter(x=>x&&x.active!==false&&!x.deletedAt&&same(x.yearId,selected)&&(same(x[field],target)||same(x.partyId,target)&&(!x.partyType||same(x.partyType,type)))).map(x=>({...x,signedAmount:(x.side==='credit'?-1:1)*Math.abs(Number(x.amount)||0)}));
}
// Read-only projection of the real ledger. No new voucher, invoice or stored balance.
function studentAccount(d,studentId,selectedYearId=year(d)?.id,filter={}) {
  const v60=typeof module==='object'&&module.exports?require('./v60-core.js'):root.SchoolV60Core,Y326=typeof module==='object'&&module.exports?require('./financial-year326-core.js'):root.SchoolFinancialYear326;
  if(!v60?.ledger)throw Error('تعذر تحميل دفتر الحساب؛ أعد فتح التطبيق.');
  const base=text(d.settings?.baseCurrency||'YER'),selected=id(selectedYearId),empty={invoices:[],vouchers:[],payments:[],openings:[],rows:[],groups:[],invoiceBalances:{},total:0,paid:0,remaining:0,opening:0,diagnostics:[],currency:base};
  if(!studentId||!same(selected,year(d)?.id)||yearClosed(d,selected))return {...empty,closed:true};
  const unique=list=>{const seen=new Set();return list.filter(x=>{const key=id(x.id)||[x.number,x.date,x.studentId,x.invoiceId,x.total??x.amount,x.type].join('|');if(seen.has(key))return false;seen.add(key);return true;});};
  const eligible=x=>v60.active(x)&&inYear(d,x),invoices=unique(rows(d,'invoices').filter(x=>eligible(x)&&same(x.studentId,studentId))),invoiceIds=new Set(invoices.map(x=>id(x.id)));
  const owns=x=>x.studentId?same(x.studentId,studentId):invoiceIds.has(id(x.invoiceId))||x.partyType==='student'&&same(x.partyId,studentId);
  const project=x=>({...x,yearId:selected,studentId,amount:x.amount??x.total??x.baseAmount??0,baseAmount:x.amount??x.total??x.baseAmount??0,currency:x.currency||base});
  const vouchers=unique(rows(d,'financialVouchers').filter(x=>eligible(x)&&owns(x))).map(x=>({...project(x),type:/payment|صرف/i.test(x.type||'')?'payment':/receipt|قبض/i.test(x.type||'')||!x.type?'receipt':x.type}));
  const payments=unique(rows(d,'payments').filter(x=>eligible(x)&&owns(x))).map(project),expenses=unique(rows(d,'expenses').filter(x=>eligible(x)&&owns(x))).map(project);
  const openings=unique(partyOpeningBalances(d,'student',studentId,selected)).map(x=>({...x,studentId,currency:x.currency||base,date:x.date||year(d).start||''}));
  const view={settings:{...d.settings,numbering:{...d.settings?.numbering}},v12:{},years:rows(d,'years'),currencies:rows(d,'currencies').map(x=>({...x})),invoices:invoices.map(x=>({...x,yearId:selected,total:x.total??x.grandTotal??x.netTotal??x.amount})),financialVouchers:vouchers,payments,expenses,openingBalances:openings};
  const ledger=v60.ledger(view,{studentId,yearId:selected}),adjustments=Y326.studentAdjustments(d,studentId,selected);for(const a of adjustments)ledger.rows.push({id:a.id,date:a.date,type:a.side==='credit'?'تسوية دائنة يدوية':'تسوية مدينة يدوية',number:a.number,partyId:studentId,partyType:'student',description:'تسوية يدوية '+a.number,debit:a.debit,credit:a.credit,currency:a.currency,sourceJournalId:a.sourceJournalId});const groups=new Map(),groupFor=unit=>{unit=text(unit||base);if(!groups.has(unit))groups.set(unit,{currency:unit,opening:0,total:0,paid:0,debit:0,credit:0,balance:0,rows:[]});return groups.get(unit);};
  for(const o of openings)groupFor(o.currency).opening=v60.round(groupFor(o.currency).opening+o.signedAmount);
  for(const i of invoices)groupFor(i.currency).total=v60.round(groupFor(i.currency).total+Number(i.total??i.grandTotal??i.netTotal??i.amount??0));
  for(const movement of ledger.rows.slice().sort((a,b)=>(a.type==='رصيد سابق'?-1:0)-(b.type==='رصيد سابق'?-1:0)||text(a.date).localeCompare(text(b.date))||text(a.number).localeCompare(text(b.number)))){const g=groupFor(movement.currency),opening=openings.find(x=>same(x.id,movement.id)&&movement.type==='رصيد سابق'),source=opening&&rows(d,'years').find(x=>same(x.id,opening.sourceYearId));const row={...movement,sourceYearId:opening?.sourceYearId||'',sourceYearName:source?.name||source?.title||opening?.sourceYearId||'',description:opening?'رصيد مرحل من السنة '+(source?.name||source?.title||opening.sourceYearId||'السابقة'):movement.description};g.debit=v60.round(g.debit+row.debit);g.credit=v60.round(g.credit+row.credit);g.balance=v60.round(g.balance+row.debit-row.credit);row.balance=g.balance;if(!opening&&!row.sourceJournalId)g.paid=v60.round(g.paid+row.credit-row.debit*(row.type==='سند صرف'||row.type==='سند صرف قديم'?1:0));g.rows.push(row);}
  // Only dated, actual receipts settle an invoice; mirrored legacy payments count once.
  const countedPaymentIds=new Set(ledger.rows.filter(x=>x.type==='سند قبض قديم').map(x=>id(x.id))),invoiceBalances={},diagnostics=[];
  const from=text(filter.from).slice(0,10),to=text(filter.to).slice(0,10);
  const receipts=vouchers.filter(x=>x.type==='receipt').concat(payments.filter(x=>countedPaymentIds.has(id(x.id))));
  const credits=rows(d.v12,'studentCreditApplications326').filter(x=>Y326.active(x)&&x.targetInvoiceId);
  const throughEnd=row=>{
    const day=text(row.date||row.createdAt).slice(0,10);
    return !to||!day||day<=to;
  };
  const paidFor=(invoiceId,documents,applications)=>v60.round(
    documents.reduce((sum,row)=>sum+Y326.invoiceAmount(row,invoiceId),0)+
    v60.round(applications.reduce((sum,row)=>sum+(same(row.targetInvoiceId,invoiceId)?Number(row.amount||0):0),0))
  );
  const periodReceipts=to?receipts.filter(throughEnd):receipts;
  const periodCredits=to?credits.filter(throughEnd):credits;
  for(const invoice of invoices){
    const total=Number(invoice.total??invoice.grandTotal??invoice.netTotal??invoice.amount??0);
    const paid=paidFor(invoice.id,periodReceipts,periodCredits);
    invoiceBalances[id(invoice.id)]={total,paid,remaining:Math.max(0,v60.round(total-paid))};
    // The stored paid field is current even when the report ends in a past month.
    if(Number(invoice.paid||0)>paid+.01&&(!to||Number(invoice.paid)>paidFor(invoice.id,receipts,credits)+.01))
      diagnostics.push('الفاتورة '+text(invoice.number||invoice.id)+': مدفوع مسجل دون سند ظاهر؛ راجع إدارة الحسابات للمطابقة.');
  }
  if(from||to)for(const g of groups.values()){const before=from?g.rows.filter(x=>x.date&&text(x.date).slice(0,10)<from):[],prior=v60.round(before.reduce((n,x)=>n+x.debit-x.credit,0)),inside=g.rows.filter(x=>(!from||!x.date||text(x.date).slice(0,10)>=from||x.type==='رصيد سابق'&&!before.includes(x))&&(!to||!x.date||text(x.date).slice(0,10)<=to||x.type==='رصيد سابق'));g.rows=[];g.debit=0;g.credit=0;g.balance=0;g.paid=0;g.opening=from?v60.round(prior+inside.filter(x=>x.type==='رصيد سابق').reduce((n,x)=>n+x.debit-x.credit,0)):g.opening;g.total=v60.round(invoices.filter(i=>text(i.currency||base)===g.currency&&(!from||!i.date||text(i.date).slice(0,10)>=from)&&(!to||!i.date||text(i.date).slice(0,10)<=to)).reduce((n,i)=>n+Number(i.total??i.grandTotal??i.netTotal??i.amount??0),0));if(prior)inside.unshift({id:'BEFORE-'+g.currency,date:from,type:'رصيد قبل الفترة',description:'رصيد الحركات السابقة لبداية الفترة المحددة',currency:g.currency,debit:prior>0?prior:0,credit:prior<0?-prior:0});for(const x of inside){g.debit=v60.round(g.debit+x.debit);g.credit=v60.round(g.credit+x.credit);g.balance=v60.round(g.balance+x.debit-x.credit);if(!['رصيد سابق','رصيد قبل الفترة'].includes(x.type)&&!x.sourceJournalId)g.paid=v60.round(g.paid+x.credit-x.debit*(/سند صرف/.test(x.type)?1:0));g.rows.push({...x,balance:g.balance});}}
  if(!groups.size)groupFor(base);const main=groups.get(base)||{currency:base,total:0,paid:0,balance:0,opening:0},movementRows=[...groups.values()].flatMap(g=>g.rows).sort((a,b)=>(/رصيد سابق|رصيد قبل الفترة/.test(a.type)?-1:0)-(/رصيد سابق|رصيد قبل الفترة/.test(b.type)?-1:0)||text(a.date).localeCompare(text(b.date))||text(a.number).localeCompare(text(b.number)));
  for(const g of groups.values()){g.adjustmentDebit=v60.round(g.rows.filter(x=>x.sourceJournalId).reduce((n,x)=>n+x.debit,0));g.adjustmentCredit=v60.round(g.rows.filter(x=>x.sourceJournalId).reduce((n,x)=>n+x.credit,0));const sameCurrency=openings.filter(o=>text(o.currency||base)===g.currency);g.openingRemaining=v60.round(sameCurrency.reduce((n,o)=>n+(o.side==='credit'?-1:1)*Y326.openingRemaining(d,o.id),0));g.openingSettled=v60.round(sameCurrency.filter(o=>o.side!=='credit').reduce((n,o)=>n+Number(o.amount)-Y326.openingRemaining(d,o.id),0));}const openingRemaining=groups.get(base)?.openingRemaining||0;
  return {invoices,vouchers,payments,openings,adjustments:adjustments.map(a=>({...a,remaining:Y326.adjustmentRemaining(d,a.id,adjustments),settled:v60.round(a.amount-Y326.adjustmentRemaining(d,a.id,adjustments))})),openingRemaining,openingDetails:openings.map(o=>({...o,remaining:Y326.openingRemaining(d,o.id),settled:v60.round(Number(o.amount)-Y326.openingRemaining(d,o.id))})),rows:movementRows,groups:[...groups.values()],invoiceBalances,diagnostics,total:main.total,paid:main.paid,remaining:main.balance,opening:main.opening,currency:base,closed:false};
}
function studentStatement(d,u,studentId) {
  if(!can(d,u,'finance','view')||!personalStudents(d,u).some(s=>same(s.id,studentId)))throw Error('كشف الحساب خارج صلاحية المستخدم أو السنة مقفلة.');
  return studentAccount(d,studentId);
}
function addressed(d,u,x,s) {
  if (!inYear(d,x) || x.active===false) return false;
  let restricted=false;
  if (Array.isArray(x.recipients)) { if (!x.recipients.map(id).includes(id(u.id))) return false; restricted=true; }
  if (x.userId || x.recipientUserId) { if (!same(x.userId || x.recipientUserId,u.id)) return false; restricted=true; }
  if (x.studentId) { if (!personalStudents(d,u).some(t=>same(t.id,x.studentId)) || (s&&!same(s.id,x.studentId))) return false; restricted=true; }
  if (x.classId) { if (!personalStudents(d,u).some(t=>same(classId(d,t),x.classId)) || (s&&!same(classId(d,s),x.classId))) return false; restricted=true; }
  if (x.targetRole && !['all','عام','الجميع'].includes(x.targetRole)) { if(role({role:x.targetRole})!==profileRole(u))return false; restricted=true; }
  return restricted || x.public===true || ['all','عام','الجميع','public'].includes(x.target || x.audience || x.targetRole || x.type);
}
function notices(d,u,s) { if(!can(d,u,'notifications','view'))return[];if(role(u)==='driver')return (typeof module==='object'&&module.exports?require('./transport-management292-core.js'):root.SchoolTransportManagement292Core)?.driverView509(d,u).notifications||[];const now=Date.now(),N=root.SchoolNotificationYear312||(typeof module==='object'&&module.exports?require('./notification-year312-core.js'):null),scope=N?.context(d,u),finance=can(d,u,'finance','view'),financial=x=>!!x.invoiceId||['invoices','invoice','invoice250','installmentPlan250','installment250','payments','financialVouchers'].includes(x.sourceType)||['invoice','installment','installmentDue'].includes(x.type);return [...rows(d.v12,'notifications').filter(x=>!same(x.createdBy,u?.id)).map(x=>({...x,_readKey:'n:'+x.id})),...rows(d,'announcements').filter(x=>!/واجب/.test(x.type||'')).map(x=>({...x,_readKey:'a:'+x.id}))].filter(x=>(x.type!=='attendance_absence503'||profileRole(u)==='parent'&&can(d,u,'attendance','view'))&&(finance||!financial(x))&&(!scope||N.visible(d,x,u,x._readKey.startsWith('a:')?'a:':'n:',scope))&&(!x.scheduledAt||new Date(x.scheduledAt).getTime()<=now)&&addressed(d,u,x,s)); }
function homeworks(d,u,s) { if(!can(d,u,'homeworks','view'))return [];return rows(d,'homeworks').filter(x=>!x.deletedAt&&addressed(d,u,x,s)&&(profileRole(u)!=='teacher'||assignments(d,u).some(a=>same(a.classId,x.classId)&&same(a.subjectId,x.subjectId)))); }
function today(db) { const d=new Date();try{if(db&&db.settings&&db.settings.timezone){const p=new Intl.DateTimeFormat('en',{timeZone:db.settings.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d),v=k=>p.find(x=>x.type===k).value;return v('year')+'-'+v('month')+'-'+v('day');}}catch(_){}return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
function locked(d,cid,date) { return rows(d,'attendanceLocks').some(x=>same(x.classId,cid)&&x.date===date&&inYear(d,x)&&x.locked); }
function protectedAttendance(d,sid,date){return rows(d,'attendance').some(x=>same(x.studentId,sid)&&x.date===date&&inYear(d,x)&&(x.locked||x.excused))||rows(d.v12,'leaveRequests').some(x=>same(x.studentId,sid)&&inYear(d,x)&&!['earlyLeave','خروج مبكر'].includes(x.requestType||x.leaveType)&&['معتمد','approved','موافق'].includes(x.status)&&date>=(x.date||x.from)&&date<=(x.date||x.to||x.from));}
function attendanceCheck(d,u,sid,date,status) {
  if (!can(d,u,'attendance','edit')) throw Error('لا توجد صلاحية لتعديل التحضير.');
  if (date!==today(d)) throw Error('التحضير متاح لليوم الحالي فقط.');
  const s=students(d,u).find(s=>same(s.id,sid)); if(!s||!attendanceCore()?.classes(d,u).some(cid=>same(cid,classId(d,s)))) throw Error('الطالب غير مرتبط بفصلك.');
  if (locked(d,classId(d,s),date)) throw Error('تم ترحيل التحضير وإغلاقه؛ لا يمكن تعديله.');
  if (protectedAttendance(d,sid,date)) throw Error('غياب بعذر معتمد من الإدارة؛ لا يمكن تغييره.');
  if (status && !['حاضر','غائب','متأخر'].includes(status)) throw Error('حالة التحضير غير صالحة.');
  return s;
}
function gradeCheck(d,u,g) {
  if(!can(d,u,'grades','edit') || profileRole(u)!=='teacher') throw Error('لا توجد صلاحية لإدخال الدرجات.');
  const cached=gradeCheckScope371,scope=cached&&cached.u===u&&cached.settings===d.settings&&cached.years===d.years&&cached.classes===d.classes&&cached.classSubjects===d.classSubjects?cached:null;
  const selected=scope?.students.get(id(g.studentId)),s=scope?selected?.student:students(d,u).find(s=>same(s.id,g.studentId));
  if (!s || !same(scope?selected.classId:classId(d,s),g.classId) || !(scope?scope.assigned:assignments(d,u)).some(a=>same(a.classId,g.classId)&&same(a.subjectId,g.subjectId)) || !same(g.yearId,year(d).id)) throw Error('الطالب أو المادة خارج التكليف الحالي.');
  const states=rows(d,'termStates').concat(rows(d.v12,'gradeSubmissions')),policy=gradePolicyCore();if(policy)policy.assertWritable(d,g);
  const workflow=typeof module==='object'&&module.exports?require('./grade-workflow-core.js'):root.SchoolGradeWorkflowCore;if(workflow&&workflow.locked(d,g))throw Error('هذه الدرجات مغلقة؛ أرسل طلب فتح للإدارة.');
  if(!workflow&&states.some(x=>same(x.classId,g.classId)&&(!x.subjectId||same(x.subjectId,g.subjectId))&&inYear(d,x)&&(!x.term||x.term===g.term)&&(!x.month||x.month===g.month)&&(x.locked||x.closed||x.finalized||['closed','approved','submitted','مرحل','معتمد','مغلق'].includes(x.status)))) throw Error('هذه الدرجات مغلقة أو معتمدة؛ راجع الإدارة.');
  const mode=g.mode||(g.month?'monthly':'term'),pending=policy?.examPending?.(g,mode)===true,configured=policy?.policy(d,g.yearId,g),limits={};if(g.assessmentSource326!==undefined){if(mode!=='term')throw Error('مصدر المحصلة متاح لنتيجة الفصل فقط.');const manual=policy.assessmentManual(g,configured);if(manual&&(g.assessmentOverride==null||String(g.assessmentOverride).trim()===''))throw Error('أدخل المحصلة اليدوية صراحة.');}if(pending&&(g[configured?.finalExam?.key||'termExam']!=null||g.total!=null))throw Error('الاختبار الغائب أو المؤجل يبقى دون درجة أو مجموع حتى استكماله.');if(configured?.strictWorkflow){if((g.mode||(g.month?'monthly':'term'))==='monthly')for(const field of configured.monthlyComponents)limits[field.key]=field.max;else limits[configured.finalExam.key]=configured.finalExam.max;}else{const settings=d.settings||{};Object.assign(limits,{homework:settings.homeworkMax??10,monitoring:settings.monitoringMax??5,attendanceScore:settings.attendanceMax??5,monthlyTest:settings.monthlyTestMax??10,termExam:settings.termExamMax??20});}
  Object.keys(limits).forEach(k=>{if(pending&&k===(configured?.finalExam?.key||'termExam'))return;if(!configured?.strictWorkflow&&g[k]==null)return;if(configured?.strictWorkflow&&(g.mode||(g.month?'monthly':'term'))==='monthly'&&configured.monthlyComponents.find(x=>x.key===k)?.required===false&&(g[k]==null||text(g[k]).trim()===''))return;if(g[k]==null||text(g[k]).trim()===''||!Number.isFinite(Number(g[k]))||Number(g[k])<0||Number(g[k])>Number(limits[k]))throw Error('الدرجة خارج الحد المسموح: '+limits[k]);});
  if(configured?.strictWorkflow&&g.assessmentOverride!=null&&(!configured.termAssessment.allowTeacherOverride||text(g.assessmentOverride).trim()===''||!Number.isFinite(Number(g.assessmentOverride))||Number(g.assessmentOverride)<0||Number(g.assessmentOverride)>Number(configured.termAssessment.max)))throw Error('تعديل المحصلة غير مسموح أو خارج حد سياسة المدرسة.');
  return g;
}
// One staff excuse may cover a day in this school/year, including a rejected
// request. Exact original-operation retries are resolved before this guard.
function assertStaffLeaveAvailable461(d,proposal){
 const validDate=value=>{const s=text(value);return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;};
 const directStaff=r=>r?.staffId||r?.teacherId||r?.employeeId||(r?.targetType==='staff'?r.targetId:'');
 const owner=rows(d,'users').find(u=>same(u.id,proposal?.userId)),linked=rows(d,'staff').concat(rows(d,'teachers')).filter(s=>same(s.userId,proposal?.userId)||same(s.accountUserId,proposal?.userId));
 const staffId=directStaff(proposal)||directStaff(owner)||(linked.length===1?linked[0].id:''),yearId=proposal?.yearId||proposal?.academicYearId||year(d).id;
 const from=text(proposal?.from||proposal?.date),to=text(proposal?.to||from);
 if(!staffId)throw Error('حساب المعلم غير مرتبط بموظف؛ راجع الإدارة.');
 if(!validDate(from)||!validDate(to)||to<from||Date.parse(to)-Date.parse(from)>31*86400000)throw Error('حدد فترة صحيحة لا تتجاوز 31 يوماً.');
 const existing=rows(d.v12,'leaveRequests').find(r=>{
  if(!r||r.studentId||r.targetType&&r.targetType!=='staff')return false;
  const oldStaff=directStaff(r),oldYear=r.yearId||r.academicYearId||year(d).id;
  if(!same(oldYear,yearId)||!(same(oldStaff,staffId)||!oldStaff&&same(r.userId,proposal.userId)))return false;
  const oldFrom=text(r.from||r.date),oldTo=text(r.to||oldFrom);
  return validDate(oldFrom)&&validDate(oldTo)&&oldFrom<=to&&from<=oldTo;
 });
 if(existing){const error=Error('سبق تقديم طلب عذر لهذا المعلم في التاريخ المحدد ('+text(existing.from||existing.date)+(existing.to&&existing.to!==(existing.from||existing.date)?' إلى '+text(existing.to):'')+'). لا يمكن تقديم طلب آخر لليوم نفسه حتى إذا رُفض الطلب السابق. راجع الطلب السابق أو الإدارة.');error.code='STAFF_LEAVE_DATE_ALREADY_REQUESTED';error.requestId=existing.id;throw error;}
 return proposal;
}
const api={text,id,same,rows,role,profileRole,isPortal,year,assertStaffLeaveAvailable461,withProjectionScope355,withGradeCheckScope371,yearClosed,recordYear,inYear,classId,assignments,headClass,guardianStudentIds,familyRecipients402,students,personalStudents,can,grades,studentRows,scopedStudentRows,partyOpeningBalances,studentAccount,studentStatement,addressed,notices,homeworks,today,locked,protectedAttendance,attendanceCheck,gradeCheck};
if(typeof module!=='undefined'&&module.exports)module.exports=api; else root.SchoolPortalCore=api;
})(typeof window!=='undefined'?window:globalThis);
