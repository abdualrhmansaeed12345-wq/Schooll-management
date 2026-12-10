/* School Design 13.10.23: view-only helpers. No persistence or access grants. */
(function(root,factory){
  const branches=typeof module==='object'&&module.exports?require('./branches250-core.js'):root.SchoolBranches250Core;
  const api=factory(branches);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SchoolDesignCore=api;
})(typeof window!=='undefined'?window:globalThis,function(Branches){
  'use strict';
  const rows=(d,k)=>Array.isArray(d&&d[k])?d[k]:[];
  const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
  const text=v=>String(v==null?'':v);
  const esc=v=>text(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num=v=>Number.isFinite(Number(v))?Number(v):0;
  const alive=x=>!!x&&x.active!==false&&!x.deletedAt&&!x.cancelledAt&&!x.canceledAt&&!/^(deleted|cancelled|canceled|ملغى|ملغاة|محذوف)$/i.test(x.status||'');
  const activeStudent=x=>alive(x)&&!/^(withdrawn|graduated|historical|excluded|transferred|منسحب|متخرج|تاريخي|منقول)$/i.test(x.status||'');
  function normalize(s){return text(s).normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).toLowerCase().trim();}
  const inYear=(x,y)=>!y||!x.yearId&&!x.academicYearId||same(x.yearId||x.academicYearId,y);
  function studentBranch(db,student){
    if(Branches&&typeof Branches.studentBranch==='function')return text(Branches.studentBranch(db,student));
    return text(rows(db,'classes').find(c=>same(c.id,student?.classId||student?.classroomId))?.branchId||student?.branchId);
  }
  function pupils(db,yearId=db.settings?.academicYearId,classId='',branchId=''){
    const all=rows(db,'enrollments'),en=all.filter(x=>same(x.yearId||x.academicYearId,yearId)&&alive(x)&&!/excluded|notCopied|withdrawn|غير منسوخ/.test(x.status||''));
    const strict=!!(all.length||db.settings?.strictAcademicBoundaries||db.settings?.academicBoundariesVersion);
    const map=new Map(en.map(x=>[String(x.studentId),x.classId]));
    return rows(db,'students').filter(s=>activeStudent(s)&&(!strict||map.has(String(s.id))))
      .map(s=>({...s,classId:map.get(String(s.id))||s.classId}))
      .filter(s=>(!classId||same(s.classId,classId))&&(!branchId||same(studentBranch(db,s),branchId)));
  }
  function invoiceState(i,today=''){
    if(!alive(i))return {key:'cancelled',label:'ملغاة',remaining:0};
    const remaining=Math.max(0,num(i.total??i.amount)-num(i.paid));
    if(remaining===0)return {key:'paid',label:'مدفوع',remaining};
    if(/^\d{4}-\d{2}-\d{2}$/.test(text(i.dueDate))&&today&&i.dueDate<today)return {key:'overdue',label:'متأخر',remaining};
    return {key:num(i.paid)>0?'partial':'pending',label:num(i.paid)>0?'مدفوع جزئياً':'بانتظار السداد',remaining};
  }
  function moneyGroups(list,defaultCurrency='YER',today=''){
    const groups=new Map();
    for(const i of list.filter(alive)){
      const currency=i.currency||i.currencyCode||defaultCurrency;
      const x=groups.get(currency)||{currency,total:0,paid:0,remaining:0,overdue:0,count:0};
      const state=invoiceState(i,today);
      x.total+=num(i.total??i.amount);x.paid+=num(i.paid);x.remaining+=state.remaining;x.overdue+=state.key==='overdue'?state.remaining:0;x.count++;
      groups.set(currency,x);
    }
    return [...groups.values()].map(g=>Object.fromEntries(Object.entries(g).map(([k,v])=>[k,typeof v==='number'?Math.round(v*100)/100:v])));
  }
  function selectedStaff526(db,yearId=db.settings?.academicYearId,branchId='',assigned=new Set()){
    const C=typeof module==='object'&&module.exports?require('./academic-core.js'):globalThis.SchoolAcademicCore;
    return C.staffForYear532(db,yearId,false,{branchId});
  }
  // Directory shortcuts only need the selected-year roster counts. Do not
  // walk attendance, grade histories or invoices to decorate a student list.
  function directorySummary729(db={},student=true){
    const yearId=db.settings?.academicYearId;
    if(student){const roster=pupils(db,yearId);return {yearId,studentCount:roster.length,classCount:new Set(roster.map(s=>text(s.classId)).filter(Boolean)).size};}
    const staff=selectedStaff526(db,yearId);
    return {yearId,teacherCount:staff.filter(s=>/معلم|مدرس|teacher/i.test(text(s.type||s.jobTitle))).length};
  }
  function summary(db={},filter={}){
    const y=filter.yearId||db.settings?.academicYearId,cls=filter.classId||'',term=filter.term||'',branchId=filter.branchId||'';
    const students=pupils(db,y,cls,branchId),ids=new Set(students.map(s=>String(s.id))),classMap=new Map(rows(db,'classes').map(c=>[String(c.id),c]));
    const classIds=new Set(students.map(s=>text(s.classId)).filter(Boolean));
    const scopedClassIds=new Set(rows(db,'classes').filter(c=>alive(c)&&(!cls||same(c.id,cls))&&(!branchId||same(c.branchId,branchId))).map(c=>text(c.id)));
    const assignments=rows(db,'classSubjects').filter(x=>alive(x)&&inYear(x,y)&&scopedClassIds.has(text(x.classId)));
    const assignedStaffIds=new Set(assignments.flatMap(x=>[x.staffId,x.teacherId,x.employeeId]).map(text).filter(Boolean));
    const scopedStaff=selectedStaff526(db,y,branchId,assignedStaffIds);
    const assignedSubjectIds=new Set(assignments.map(x=>text(x.subjectId)).filter(Boolean));
    const belongs=x=>inYear(x,y)&&(!term||!x.term||x.term===term)&&ids.has(String(x.studentId));
    const gradeMap=new Map();
    for(const g of rows(db,'grades').filter(x=>alive(x)&&belongs(x))){
      const key=[g.studentId,g.subjectId,g.term||'',g.type||''].join('|'),old=gradeMap.get(key);
      if(!old||text(g.updatedAt)>=text(old.updatedAt))gradeMap.set(key,g);
    }
    const gs=[...gradeMap.values()];
    const totals=new Map();
    const settings=db.settings||{};
    const defaultMax=num(settings.homeworkMax??10)+num(settings.monitoringMax??5)+num(settings.attendanceMax??5)+num(settings.monthlyTestMax??10)+num(settings.termExamMax??20);
    for(const g of gs){
      const raw=g.total??g.finalTotal;
      if(raw==null||raw===''||!Number.isFinite(Number(raw)))continue;
      const max=num(g.maxTotal||g.totalMax||defaultMax);
      if(max<=0||num(raw)<0||num(raw)>max)continue; // Unknown scales must not produce fabricated percentages.
      const a=totals.get(String(g.studentId))||[];
      a.push(num(raw)/max*100);totals.set(String(g.studentId),a);
    }
    const results=students.map(s=>{const values=totals.get(String(s.id))||[];return {id:s.id,name:s.fullName||s.name||'',classId:s.classId,className:classMap.get(String(s.classId))?.name||'—',subjects:values.length,average:values.length?Math.round(values.reduce((n,v)=>n+v,0)/values.length*10)/10:null};});
    const marked=results.filter(x=>x.average!=null),average=marked.length?Math.round(marked.reduce((n,x)=>n+x.average,0)/marked.length*10)/10:null;
    const attMap=new Map();
    for(const a of rows(db,'attendance').filter(x=>alive(x)&&belongs(x)&&(!filter.from||x.date>=filter.from)&&(!filter.to||x.date<=filter.to))){
      const k=[a.studentId,a.date].join('|'),old=attMap.get(k);
      if(!old||text(a.updatedAt)>=text(old.updatedAt))attMap.set(k,a);
    }
    const attendance=[...attMap.values()],present=attendance.filter(a=>['حاضر','متأخر','present','late'].includes(a.status)).length;
    const counted=attendance.filter(a=>a.status&&!['pending','قيد الانتظار'].includes(a.status)).length;
    const monthly=new Map();
    for(const a of attendance){
      if(!/^\d{4}-\d{2}/.test(text(a.date))||!a.status)continue;
      const k=a.date.slice(0,7),m=monthly.get(k)||{month:k,present:0,total:0};
      m.total++;if(['حاضر','متأخر','present','late'].includes(a.status))m.present++;monthly.set(k,m);
    }
    const invoices=rows(db,'invoices').filter(x=>belongs(x)&&(!filter.studentId||same(x.studentId,filter.studentId)));
    return {yearId:y,branchId,students,studentCount:students.length,classCount:classIds.size,
      staffCount:scopedStaff.length,
      teacherCount:scopedStaff.filter(s=>/معلم|مدرس|teacher/i.test(text(s.type||s.jobTitle))).length,
      subjectCount:rows(db,'subjects').filter(s=>alive(s)&&(!branchId||assignedSubjectIds.has(text(s.id)))).length,gradeCount:gs.length,results,markedCount:marked.length,average,
      passed:marked.filter(x=>x.average>=num(settings.passPercent||50)).length,
      attendance,attendanceCount:counted,present,attendancePercent:counted?Math.round(present/counted*1000)/10:null,
      months:[...monthly.values()].sort((a,b)=>a.month.localeCompare(b.month)).slice(-6).map(m=>({...m,percent:Math.round(m.present/m.total*100)})),
      distribution:[90,80,70,60,0].map((min,i)=>({min,count:marked.filter(x=>x.average>=min&&x.average<(i===0?101:[90,80,70,60][i-1])).length})),
      invoices,money:moneyGroups(invoices,settings.legacyCurrency||settings.baseCurrency||'YER',filter.today||'')};
  }
  // Dashboard does not consume academic result distributions or grade history.
  // Keep its existing scoped KPI semantics without constructing report snapshots.
  function dashboardDocumentYear326(db,row){
    const explicit=row?.yearId??row?.academicYearId;if(explicit!=null&&text(explicit)!=='')return text(explicit);
    const day=text(row?.date||row?.createdAt||'').slice(0,10);if(!day)return '';
    const matches=rows(db,'years').filter(y=>y.start&&y.end&&day>=text(y.start)&&day<=text(y.end));return matches.length===1?text(matches[0].id):'';
  }
  function dashboardSummary(db={},filter={}){
    const y=filter.yearId||db.settings?.academicYearId,cls=filter.classId||'',term=filter.term||'',branchId=filter.branchId||'';
    const students=pupils(db,y,cls,branchId),ids=new Set(students.map(s=>String(s.id)));
    const scopedClassIds=new Set(rows(db,'classes').filter(c=>alive(c)&&(!cls||same(c.id,cls))&&(!branchId||same(c.branchId,branchId))).map(c=>text(c.id)));
    const assignments=rows(db,'classSubjects').filter(x=>alive(x)&&inYear(x,y)&&scopedClassIds.has(text(x.classId)));
    const staffIds=new Set(assignments.flatMap(x=>[x.staffId,x.teacherId,x.employeeId]).map(text).filter(Boolean));
    const staff=selectedStaff526(db,y,branchId,staffIds);
    const subjects=new Set(assignments.map(x=>text(x.subjectId)).filter(Boolean));
    const belongs=x=>!!text(y)&&dashboardDocumentYear326(db,x)===text(y)&&(!term||!x.term||x.term===term)&&ids.has(String(x.studentId));
    const attendanceKeys=new Set();for(const x of rows(db,'attendance'))if(alive(x)&&belongs(x)&&(!filter.from||x.date>=filter.from)&&(!filter.to||x.date<=filter.to))attendanceKeys.add([x.studentId,x.date].join('|'));
    const invoices=rows(db,'invoices').filter(x=>belongs(x)&&(!filter.studentId||same(x.studentId,filter.studentId)));
    const settings=db.settings||{};
    return {yearId:y,branchId,students,studentCount:students.length,staffCount:staff.length,
      teacherCount:staff.filter(s=>/معلم|مدرس|teacher/i.test(text(s.type||s.jobTitle))).length,
      subjectCount:rows(db,'subjects').filter(s=>alive(s)&&(!branchId||subjects.has(text(s.id)))).length,
      attendanceRecordCount:attendanceKeys.size,invoices,money:moneyGroups(invoices,settings.legacyCurrency||settings.baseCurrency||'YER',filter.today||'')};
  }
  function dashboardScope(db={},user={},requested={}){
    const years=rows(db,'years').filter(x=>x&&!x.deletedAt&&!x.cancelledAt),branches=rows(db.v12,'branches250').filter(x=>x&&!x.deletedAt&&!x.cancelledAt);
    const configured=db.settings?.academicYearId||years[0]?.id||'',forced=Branches&&typeof Branches.scope==='function'?Branches.scope(db,user):'';
    let yearId=requested.yearId||configured;if(yearId&&!years.some(x=>same(x.id,yearId))&&configured)yearId=configured;
    let branchId=forced||requested.branchId||'';if(branchId&&!branches.some(x=>same(x.id,branchId))&&!forced)branchId='';
    return {yearId,branchId,forced,years,branches};
  }
  function dashboardCounts(db={},filter={},snapshot){
    const s=snapshot||summary(db,filter),y=s.yearId,branchId=s.branchId||'',studentIds=new Set(s.students.map(x=>text(x.id)));
    const scopedClasses=rows(db,'classes').filter(x=>alive(x)&&(!branchId||same(x.branchId,branchId))),classIds=new Set(scopedClasses.map(x=>text(x.id))),allStaff=rows(db,'staff').filter(alive);
    const assignedStaffIds=new Set(rows(db,'classSubjects').filter(x=>alive(x)&&inYear(x,y)&&classIds.has(text(x.classId))).flatMap(x=>[x.staffId,x.teacherId,x.employeeId]).map(text).filter(Boolean));
    const scopedStaffIds=new Set(allStaff.filter(x=>!branchId||same(x.branchId,branchId)||assignedStaffIds.has(text(x.id))).map(x=>text(x.id)));
    const guardianIds=new Set(s.students.flatMap(x=>[x.guardianId,x.guardianID,x.parentId]).map(text).filter(Boolean));
    const scopedYear=x=>inYear(x,y);
    const scoped=x=>{
      if(!alive(x)||!scopedYear(x))return false;
      if(!branchId)return true;
      if(text(x.branchId))return same(x.branchId,branchId);
      if(text(x.studentId))return studentIds.has(text(x.studentId));
      if(text(x.classId||x.classroomId))return classIds.has(text(x.classId||x.classroomId));
      return false;
    };
    const warehouses=rows(db,'schoolWarehouses').filter(x=>alive(x)&&scopedYear(x)&&(!branchId||!text(x.branchId)||same(x.branchId,branchId)));
    const warehouseIds=new Set(warehouses.map(x=>text(x.id)));
    const books=rows(db,'schoolBooks').filter(x=>alive(x)&&scopedYear(x)&&(!branchId||(text(x.branchId)?same(x.branchId,branchId):text(x.classId)?classIds.has(text(x.classId)):text(x.warehouseId)?warehouseIds.has(text(x.warehouseId)):true)));
    const users=rows(db,'users').filter(x=>alive(x)&&(!branchId||same(x.branchId,branchId)||studentIds.has(text(x.studentId))||scopedStaffIds.has(text(x.staffId||x.teacherId||x.employeeId))||guardianIds.has(text(x.guardianId))));
    const pendingStatus=x=>['pending','local_pending','waiting','قيد الانتظار','معلق','معلقة'].includes(text(x.status||'pending').toLowerCase());
    const registrationRequests=rows(db.v12,'registrationRequests').filter(x=>pendingStatus(x)&&scoped(x));
    const onlinePaymentRequests=rows(db.v12,'onlinePaymentRequests').filter(x=>pendingStatus(x)&&scoped(x));
    const overdueInvoices=s.invoices.filter(x=>invoiceState(x,filter.today||'').key==='overdue');
    const queue=rows(db.v12,'portalQueue').filter(x=>alive(x)&&pendingStatus(x)&&scoped(x));
    return {classes:scopedClasses.length,transport:rows(db,'transportAssignments').filter(scoped).length,books:books.length,warehouses:warehouses.length,users:users.length,
      registrationRequests:registrationRequests.length,onlinePaymentRequests:onlinePaymentRequests.length,overdueInvoices:overdueInvoices.length,unsynced:queue.length};
  }
  function passwordStrength(value){
    const s=text(value),letters=/[A-Za-z\u0621-\u064a]/.test(s),digits=/[0-9٠-٩]/.test(s),symbol=/[^A-Za-z\u0621-\u064a0-9٠-٩\s]/.test(s);
    const criteria={length:s.length>=7,letters,digits,symbol};
    return {criteria,score:!s?0:Number(s.length>=7)+Number(letters&&digits)+Number(symbol)+Number(s.length>=12),label:!s?'لم تُدخل كلمة مرور':s.length<7?'قصيرة':letters&&digits&&symbol&&s.length>=12?'قوية':letters&&digits?'متوسطة':'ضعيفة'};
  }
  function csv(matrix){return '\ufeff'+matrix.map(row=>row.map(v=>{let s=text(v);if(/^[=+@\t\r-]/.test(s)&&!/^[-+]?\d+(\.\d+)?$/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}).join(',')).join('\r\n');}
  return {selectedStaff526,rows,same,esc,num,alive,activeStudent,normalize,inYear,studentBranch,pupils,invoiceState,moneyGroups,directorySummary729,summary,dashboardSummary,dashboardScope,dashboardCounts,passwordStrength,csv};
});
