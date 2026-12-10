(function(root){'use strict';
const D=root.SchoolDelta250,rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],copy=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>String(a??'')===String(b??'');
const chartKeys=new Set(['accounts','ledger250','accountConsolidationLog']);
function chartImage431(before){
 // These are all fields read/remapped by the existing accounting/ledger
 // initializers. Account permissions, marks and academic audit bodies never
 // participate in initializing a chart. Their authoritative input stays intact.
 const out={settings:copy(before.settings||{}),v12:{}};
 for(const key of ['financialAccounts','financialVouchers','payments','expenses','bookPurchases','purchaseInvoices','schoolAssets'])if(Object.hasOwn(before,key))out[key]=copy(before[key]);
 for(const key of ['accounts','journalEntries','journalLines','ledger250','accountConsolidationLog'])if(Object.hasOwn(before.v12||{},key))out.v12[key]=copy(before.v12[key]);
 root.SchoolAccountingV56Core.init(out);root.SchoolLedger250.init(out);return out;
}
const ordered=value=>Array.isArray(value)?[...value].sort((a,b)=>String(a.id||'').localeCompare(String(b.id||''))):value;
const eq=(a,b)=>D.equal(ordered(a),ordered(b));
function hash(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}return ('00000000'+(h>>>0).toString(16)).slice(-8);}
function validateFundDefinitions345({before,after,actor,changes},initialized){
 const selected=changes.filter(c=>c.path?.[0]==='financialAccounts');
 // Identical audit images cannot introduce or delete a bank witness.
 if(!selected.length&&D.equal(rows(before.v12,'operationLedger'),rows(after.v12,'operationLedger')))return;
 const empty=c=>c.path.length===1&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0;
 const canonical=r=>{if(r==null)return null;const q=copy(r),code=r.type==='bank'?'1102-BANK':'1101-CASH';delete q.updatedAt;if(q.glAccountId&&same(q.glAccountId,code))delete q.glAccountId;return q;};
 const oldAudit=new Map(rows(before.v12,'operationLedger').map(r=>[String(r.id),r]));
 const freshAudit=rows(after.v12,'operationLedger').filter(r=>!oldAudit.has(String(r.id)));
 for(const a of rows(before.v12,'operationLedger').filter(r=>r.kind==='bankSettings'))if(!rows(after.v12,'operationLedger').some(r=>same(r.id,a.id)&&D.equal(r,a)))throw Error('تدقيق تعريف الحساب المالي السابق لا يمكن تغييره أو حذفه.');
 const noOpIds=new Set(freshAudit.filter(a=>a.kind==='bankSettings').map(a=>String(a.recordId)));
 if(!selected.length&&!noOpIds.size)return;
 if(!noOpIds.size&&selected.every(empty)&&rows(after,'financialAccounts').length===0)return;
 // Preserve the existing, exact initializer for automatic GL links. It cannot
 // create a fund, edit metadata, or authorize an opening-balance operation.
 if(!freshAudit.some(a=>a.kind==='bankSettings')&&selected.every(c=>c.path.length===3&&c.path[2]==='glAccountId')&&eq(initialized.financialAccounts,after.financialAccounts))return;
 const role=String(actor.role||'').replace(/[\s_-]/g,'').toLowerCase();
 const full=actor.active!==false&&!actor.deletedAt&&(actor.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة'].includes(role));
 const branchScope=before.settings?.branchScoped===true||actor.branchId&&actor.isFullAdmin!==true&&String(actor.username||'').toLowerCase()!=='admin';
 if(!full||branchScope)throw Error('حفظ تعريف الصندوق أو البنك متاح لمدير النظام العام فقط.');
 const active=r=>r&&r.active!==false&&!r.deletedAt;
 const old=new Map(rows(before,'financialAccounts').map(r=>[String(r.id),r])),next=new Map(rows(after,'financialAccounts').map(r=>[String(r.id),r]));
 const ids=new Set(noOpIds);for(const c of selected){if(empty(c)||c.ensureCollection===true)continue;if(c.path.length<2||c.path.length>3||!c.path[1]||typeof c.path[1]!=='object'||!Object.hasOwn(c.path[1],'id'))throw Error('تعريف الحساب المالي يحتاج مسار سجل مستقل؛ لا يستبدل دليل الصناديق.');ids.add(String(c.path[1].id));}
 const allowed=new Set(['id','createdAt','name','type','branchId','bankName','accountNo','showToParents','showInParentPortal','openingBalance','active','updatedAt','glAccountId','currency','openingDate']);
 const branches=[...rows(after,'branches'),...rows(after.v12,'branches250')];
 const history=new Set((before._nativeFundHistory345||[]).map(String)),referenceFields=['accountId','financialAccountId','cashAccountId','bankAccountId','paymentAccountId','fundingAccountId','cashboxId','assignedFinancialAccountId'];
 const references=['financialVouchers','payments','expenses','salaryTransactions','salaryPayments','invoices','bookPurchases','purchaseInvoices','openingBalances','schoolAssets','users'];let unattributed=false;
 for(const data of [before,after]){
  for(const r of [...references.flatMap(k=>rows(data,k)),...rows(data.v12,'journalLines'),...rows(data.v12,'journalEntries').flatMap(r=>rows(r,'lines'))]){
   for(const k of referenceFields)if(r[k]!=null)history.add(String(r[k]));
   for(const v of r.allowedFinancialAccountIds||[])history.add(String(v));
   if(!r.financialAccountId&&['1101-CASH','1102-BANK'].includes(r.accountId))unattributed=true;
  }
  if(data.settings?.defaultFinancialAccountId!=null)history.add(String(data.settings.defaultFinancialAccountId));
 }
 const metadata=(row,prior,id)=>{
  if(!row||row.deletedAt||!same(row.id,id)||prior&&(!D.equal(row.id,prior.id)||!D.equal(row.createdAt,prior.createdAt)))throw Error('لا يمكن تغيير هوية أو تاريخ إنشاء الحساب المالي.');
  if(!String(row.name||'').trim()||String(row.name).length>150||!['cash','bank'].includes(row.type)||(!Number.isFinite(Date.parse(row.createdAt))&&!(prior&&row.createdAt===undefined&&prior.createdAt===undefined))||!Number.isFinite(Date.parse(row.updatedAt)))throw Error('بيانات تعريف الصندوق أو البنك غير صالحة.');
  for(const k of new Set([...Object.keys(prior||{}),...Object.keys(row)]))if(!allowed.has(k)&&!D.equal(prior?.[k],row[k]))throw Error('حقل الحساب المالي يحتاج حارسه المعتمد: '+k);
  const opening=Number(row.openingBalance??0);if(!Number.isFinite(opening)||Math.abs(opening)>1e12||opening!==Number(prior?.openingBalance??0))throw Error('الرصيد الافتتاحي يحتاج حارس العملية المالية؛ لا يعدل ضمن تعريف الصندوق.');
  if(row.branchId&&!branches.some(b=>same(b.id,row.branchId)&&active(b)))throw Error('فرع الحساب المالي غير موجود أو موقوف.');
  if(String(row.bankName||'').length>150||String(row.accountNo||'').length>120||['showToParents','showInParentPortal','active'].some(k=>row[k]!=null&&typeof row[k]!=='boolean'))throw Error('بيانات البنك أو حالة الحساب غير صالحة.');
  if((row.showToParents===true||row.showInParentPortal===true)&&(row.type!=='bank'||!String(row.accountNo||'').trim())||row.type==='cash'&&(row.bankName||row.accountNo))throw Error('عرض البنك لولي الأمر يحتاج حسابًا بنكياً ورقم حساب صحيحاً.');
  const gl=row.type==='bank'?'1102-BANK':'1101-CASH';if(row.glAccountId&&!same(row.glAccountId,gl))throw Error('ربط الصندوق لا يطابق الحساب الأساسي المعتمد.');
  if(row.currency!=null&&!/^[A-Z]{3}$/.test(row.currency))throw Error('عملة تعريف الحساب غير صالحة.');
  if(row.openingDate!=null&&(!/^\d{4}-\d{2}-\d{2}$/.test(row.openingDate)||!Number.isFinite(Date.parse(row.openingDate+'T12:00:00Z'))||new Date(row.openingDate+'T12:00:00Z').toISOString().slice(0,10)!==row.openingDate))throw Error('تاريخ افتتاح الحساب غير صالح.');
  if(prior&&history.has(id)&&['type','branchId','currency','openingDate'].some(k=>!D.equal(prior[k]??'',row[k]??'')))throw Error('لا يمكن تغيير نوع أو فرع أو عملة حساب مرتبط بحركات أو مستخدمين سابقين.');
 };
 for(const id of ids){
  const prior=old.get(id)||null,row=next.get(id)||null,audits=freshAudit.filter(a=>a.kind==='bankSettings'&&same(a.recordId,id));let current=prior;
  for(const a of audits){
   if(a.table!=='financialAccounts'||!same(a.userId,actor.id)||a.userName!==String(actor.name||actor.fullName||actor.username||'مستخدم')||!same(a.id,a.operationId)||!Number.isFinite(Date.parse(a.at))||!D.equal(canonical(a.before??null),canonical(current)))throw Error('تدقيق تعريف الحساب المالي لا يطابق المنفذ أو تسلسل القيمة السابقة والجديدة.');
   if(a.action==='delete'){
    if(!current||a.after!==null||Number(current.openingBalance??0)!==0||history.has(id)||unattributed||current.isDefault===true)throw Error('هذا الحساب له رصيد أو ارتباطات سابقة؛ أوقفه بدل حذف تاريخه.');current=null;
   }else{
    if(a.action!==(current?'edit':'add'))throw Error('تدقيق تعريف الحساب لا يطابق إجراء الإنشاء أو التعديل.');metadata(a.after,current,id);current=a.after;
   }
  }
  if(!audits.length)throw Object.assign(Error('تعريف الصندوق أو البنك يحتاج تدقيقًا جديدًا في المعاملة نفسها؛ سجل bankSettings للحساب '+id+' غير موجود ضمن التغييرات الجديدة. راجع المجموعة الأصلية في مركز المزامنة.'),{table:'financialAccounts',recordId:id,field:'bankSettings'});
  if(!D.equal(canonical(current),canonical(row))){const keys=new Set([...Object.keys(canonical(current)||{}),...Object.keys(canonical(row)||{})]),field=[...keys].find(k=>!D.equal(canonical(current)?.[k],canonical(row)?.[k]))||'after';throw Object.assign(Error('تعريف الصندوق أو البنك لا يطابق قيمة التدقيق الجديدة؛ الحقل '+field+' في الحساب '+id+'. أعد مراجعة القيمة وسجلها الأصلي دون حذف المعلقات.'),{table:'financialAccounts',recordId:id,field});}
  if(row)metadata({...row,updatedAt:current.updatedAt},prior,id);
 }
}
function validateFloorAssignments452({before,after,actor:requested,changes}){
 const selected=changes.filter(c=>c.path?.[0]==='floorAssignments');if(!selected.length)return;
 const empty=c=>c.path.length===1&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0;
 if(selected.every(empty)&&rows(after,'floorAssignments').length===0)return;
 const actor=rows(before,'users').find(u=>same(u.id,requested?.id)),R=root.SchoolRolePermissions292Core,E=root.SchoolErpCore,Y=root.SchoolAcademicYearScope326;
 if(!actor||actor.active===false||actor.deletedAt||!E.admin(actor))throw Error('تكليف مشرف الدور متاح لإدارة المدرسة فقط.');
 const current=String(before.settings?.academicYearId||''),year=rows(before,'years').find(y=>same(y.id,current));
 const closed=new Set((before.settings?.closedYearIds||[]).map(String));
 for(const y of rows(before,'years'))if(y.closed===true||y.locked===true||y.archived===true||['closed','archived','locked','مغلق','مقفلة'].includes(y.status))closed.add(String(y.id));
 for(const closing of rows(before.v12,'yearClosings'))if(closing.active!==false&&!closing.deletedAt&&closing.status==='posted')closed.add(String(closing.fromYearId));
 if(!year||closed.has(current))throw Error('تكليف مشرف الدور يحتاج السنة الدراسية الحالية المفتوحة.');
 const identity=v=>(typeof v==='string'&&v.trim().length>0&&v.length<=200)||(typeof v==='number'&&Number.isFinite(v));
 const old=new Map(rows(before,'floorAssignments').map(r=>[String(r.id),r])),next=new Map(rows(after,'floorAssignments').map(r=>[String(r.id),r])),ids=new Set();
 if(old.size!==rows(before,'floorAssignments').length||next.size!==rows(after,'floorAssignments').length)throw Error('معرف تكليف مشرف الدور مكرر.');
 for(const c of selected){if(empty(c))continue;const p=c.path;
  if(p.length<2||p.length>3||!p[1]||typeof p[1]!=='object'||Array.isArray(p[1])||Object.keys(p[1]).length!==1||!identity(p[1].id)||p.length===3&&typeof p[2]!=='string')throw Error('تكليف مشرف الدور يحتاج مسار سجل محدد؛ لا تستبدل قائمة التكليفات.');
  ids.add(String(p[1].id));
 }
 const classes=new Map(rows(after,'classes').map(c=>[String(c.id),c])),staff=new Map(rows(after,'staff').map(s=>[String(s.id),s]));
 const allowedClasses=new Set(Y.classes(after,current).map(c=>String(c.id))),active=r=>r&&r.active!==false&&!r.deletedAt&&!r.cancelled&&!r.cancelledAt&&!r.deleted;
 const assignmentYear=r=>{const explicit=Y.yearOf(r);if(explicit)return String(explicit);const linked=[...new Set((r.classIds||[]).map(id=>Y.yearOf(classes.get(String(id)))).filter(Boolean).map(String))];return linked.length===1?linked[0]:current;};
 const scope=(data,row)=>{if(R.isSystemAdmin(actor))return;const branch=R.recordBranch(data,row);if(actor.branchId&&(!branch||!same(branch,actor.branchId))||!R.recordAllowed(data,actor,row,{module:'academic',dataType:'academic'}))throw Error('تكليف مشرف الدور أو أحد فصوله خارج نطاق حساب الإدارة.');};
 const mutable=new Set(['floorId','floor','staffId','classIds','active','yearId','updatedAt','updatedBy']),created=new Set(['id','floorId','floor','staffId','classIds','active','yearId','createdAt','updatedAt','createdBy']);
 const comparable=r=>Object.fromEntries(Object.entries(r||{}).filter(([k])=>!['active','updatedAt','updatedBy'].includes(k)));
 for(const id of ids){
  const prior=old.get(id),row=next.get(id);if(!row)throw Error('تكليف مشرف الدور يحتفظ بأصله؛ أوقف التكليف بدلاً من حذفه.');
  E.requireRight(before,actor,'academic',prior?'edit':'add');
  if(!identity(row.id)||!same(row.id,id)||prior&&!D.equal(row.id,prior.id))throw Error('هوية تكليف مشرف الدور ثابتة.');
  if(prior&&(assignmentYear(prior)!==current||closed.has(assignmentYear(prior)))||assignmentYear(row)!==current||row.yearId&&!same(row.yearId,current)||row.academicYearId&&!same(row.academicYearId,current)||!prior&&!same(row.yearId,current))throw Error('لا يمكن نقل تكليف مشرف الدور بين السنوات.');
  if(prior&&(prior.deletedAt||prior.cancelled||prior.cancelledAt||prior.deleted))throw Error('تكليف مشرف الدور المحذوف أو الملغى يحتفظ بأصله التاريخي.');
  for(const key of new Set([...Object.keys(prior||{}),...Object.keys(row)]))if(prior?!mutable.has(key)&&!D.equal(prior[key],row[key]):!created.has(key))throw Error('حقل تكليف مشرف الدور لا يطابق عقده المعتمد: '+key);
  if(typeof row.floor!=='string'||!row.floor.trim()||row.floor.length>150||!identity(row.staffId)||!Array.isArray(row.classIds)||!row.classIds.length||row.classIds.length>1000||row.classIds.some(v=>!identity(v))||new Set(row.classIds.map(String)).size!==row.classIds.length||row.active!=null&&typeof row.active!=='boolean')throw Error('حدد الدور ومشرفاً وفصولاً صحيحة دون تكرار.');
  if(!prior&&(!same(row.createdBy,actor.id)||!Number.isFinite(Date.parse(row.createdAt)))||row.updatedAt!=null&&!Number.isFinite(Date.parse(row.updatedAt))||!D.equal(prior?.updatedBy,row.updatedBy)&&row.updatedBy!=null&&!same(row.updatedBy,actor.id))throw Error('منشئ تكليف مشرف الدور أو تحديثه غير صالح.');
  const disableOnly=!!prior&&row.active===false&&D.equal(comparable(prior),comparable(row));
  for(const [data,value]of [[before,prior],[after,row]])if(value){
   scope(data,{...value,yearId:current,academicYearId:current});
   for(const cid of value.classIds||[]){const c=rows(data,'classes').find(c=>same(c.id,cid));if(c)scope(data,{...c,classId:c.id,yearId:current,academicYearId:current});}
  }
  if(disableOnly)continue; // Revoking an unchanged legacy assignment cannot widen access.
  if(row.floorId){const floor=rows(after,'schoolFloors').find(f=>same(f.id,row.floorId)&&active(f));if(!floor||row.floor!==floor.name||row.classIds.some(id=>!same(classes.get(String(id))?.floorId,floor.id)))throw Error('دور المشرف أو اسمه لا يطابق فصوله المرتبطة.');}
  const person=staff.get(String(row.staffId));if(!active(person))throw Error('الموظف المشرف غير موجود أو غير فعال.');
  scope(after,{...person,staffId:person.id,yearId:current,academicYearId:current});
  for(const cid of row.classIds){const c=classes.get(String(cid));if(!c||!allowedClasses.has(String(cid)))throw Error('اختر فصول السنة الحالية الفعالة فقط لتكليف مشرف الدور.');if(row.branchId&&!same(row.branchId,c.branchId))throw Error('فرع تكليف مشرف الدور لا يطابق فصوله.');}
 }
 const seen=new Map();for(const row of rows(after,'floorAssignments').filter(active)){
  const key=assignmentYear(row)+'|'+String(row.floor||'').trim(),prior=seen.get(key);
  if(prior&&(ids.has(String(row.id))||ids.has(String(prior.id))))throw Error('يوجد مشرف نشط لهذا الدور في السنة نفسها؛ عدّل التكليف الحالي.');seen.set(key,row);
 }
}
function validateAcademic({before,after,changes,archivedClasses350=[]}){
 const tables=['staffYears','classCurricula','classSubjects','timetable'];
 const relevant=changes.filter(c=>tables.includes(c.path?.[0])||['staff','classes','subjects'].includes(c.path?.[0]));
 if(!relevant.length)return;
 const active=r=>r&&r.active!==false&&!r.deletedAt&&!r.deleted;
 const idMap=(d,k)=>new Map(rows(d,k).map(r=>[String(r.id),r]));
 const old=Object.fromEntries(tables.map(k=>[k,idMap(before,k)])),next=Object.fromEntries(tables.map(k=>[k,idMap(after,k)]));
 const years=idMap(after,'years'),staff=idMap(after,'staff'),classes=idMap(after,'classes'),subjects=idMap(after,'subjects');
 const closed=new Set((before.settings?.closedYearIds||[]).map(String));
 for(const y of rows(before,'years'))if(y.closed===true||y.locked===true||['closed','مغلق'].includes(y.status))closed.add(String(y.id));
 const yearOf=r=>String(r?.yearId||r?.academicYearId||classes.get(String(r?.classId))?.yearId||classes.get(String(r?.classId))?.academicYearId||before.settings?.academicYearId||'');
 const teacher=r=>String(r?.staffId||r?.teacherId||'');
 const changed=Object.fromEntries(tables.map(k=>[k,new Set()]));
 const staffIds=new Set(),classIds=new Set(),subjectIds=new Set();
 const priorStaff=new Map();for(const row of rows(before,'staff')){const id=String(row.id??'');if(!priorStaff.has(id))priorStaff.set(id,row);}
 const academicStaffChanged509=id=>{
  const prior=priorStaff.get(id),current=staff.get(id);
  if(!prior||!current)return true;
  // Profile edits do not change an existing academic assignment. Keep the
  // dependency guard for identity, activation, deletion, type and branch;
  // old rows may omit the same active/teacher defaults used by the form.
  return active(prior)!==active(current)||!D.equal(prior.deletedAt??null,current.deletedAt??null)||!D.equal(prior.deleted??false,current.deleted??false)||String(prior.type||'معلم').trim().toLowerCase()!==String(current.type||'معلم').trim().toLowerCase()||String(prior.branchId??'')!==String(current.branchId??'');
 };
 for(const c of relevant){
  const table=c.path[0],part=c.path[1];
  if(!tables.includes(table)){if(part&&typeof part==='object'&&(table!=='staff'||academicStaffChanged509(String(part.id))))({'staff':staffIds,'classes':classIds,'subjects':subjectIds}[table]).add(String(part.id));continue;}
  if(c.path.length===1&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&!c.after.length)continue;
  if(!part||typeof part!=='object'||part.id==null)throw Error('المزامنة الأكاديمية تقبل سجلات محددة بمعرفاتها؛ لا تستبدل المجموعة كاملة.');
  const id=String(part.id);changed[table].add(id);
  for(const r of [old[table].get(id),next[table].get(id)])if(r&&closed.has(yearOf(r)))throw Error('السنة الدراسية مقفلة؛ لا يمكن تغيير الكادر أو المنهج أو التكليف أو الجدول.');
 }
 const archived=new Set(archivedClasses350);
 // Only a definition replayed by the real archive guard can preserve an
 // unchanged historical assignment. New/edited rows still require active refs.
 const classAffected=(table,r)=>classIds.has(String(r.classId))&&!(archived.has(String(r.classId))&&!changed[table].has(String(r.id))&&D.operationEqual(old[table].get(String(r.id)),r));
 const affected=(table,r)=>(changed[table].has(String(r.id))||staffIds.has(teacher(r))||classAffected(table,r)||subjectIds.has(String(r.subjectId)))&&(changed[table].has(String(r.id))||!closed.has(yearOf(r)));
 const duplicate=(table,key)=>{
  const seen=new Map();for(const r of rows(after,table).filter(active)){const signature=key(r),prior=seen.get(signature);if(prior&&(affected(table,r)||affected(table,prior)))throw Error('السجل الأكاديمي مكرر في السنة والنطاق نفسه: '+table);seen.set(signature,r);}
 };
 duplicate('staffYears',r=>yearOf(r)+'|'+r.staffId);
 for(const table of ['classCurricula','classSubjects'])duplicate(table,r=>yearOf(r)+'|'+r.classId+'|'+r.subjectId);
 const assertYear=r=>{const id=yearOf(r);if(!years.has(id))throw Error('السنة الدراسية المرتبطة بالسجل غير موجودة.');if(closed.has(id))throw Error('السنة الدراسية مقفلة للقراءة فقط.');return id;};
 const assertClassSubject=r=>{
  const year=assertYear(r),c=classes.get(String(r.classId)),s=subjects.get(String(r.subjectId));
  if(!active(c)||!active(s))throw Error('الفصل أو المادة غير موجود أو موقوف.');
  const cy=String(c.yearId||c.academicYearId||'');if(cy&&cy!==year)throw Error('الفصل لا يتبع سنة المنهج أو التكليف.');
  if(r.branchId&&String(r.branchId)!==String(c.branchId||''))throw Error('فرع السجل لا يطابق فرع الفصل.');
  if(c.branchId&&!r.branchId)r.branchId=c.branchId;
  return year;
 };
 for(const r of rows(after,'staffYears').filter(r=>active(r)&&affected('staffYears',r))){assertYear(r);if(!active(staff.get(String(r.staffId))))throw Error('موظف السنة غير موجود أو موقوف.');}
 for(const table of ['classCurricula','classSubjects'])for(const r of rows(after,table).filter(r=>active(r)&&affected(table,r))){
  const y=assertClassSubject(r),periods=Number(r.weeklyPeriods);
  if(!Number.isInteger(periods)||periods<1||periods>60)throw Error('عدد حصص المادة يجب أن يكون من 1 إلى 60.');
  if(table==='classSubjects'&&teacher(r)){
   const member=staff.get(teacher(r));if(!active(member)||!/معلم|مدرس|teacher/i.test(String(member.type||'معلم')))throw Error('التكليف يحتاج معلماً نشطاً من الموظفين.');
   if(r.staffId&&r.teacherId&&!same(r.staffId,r.teacherId))throw Error('معرفا المعلم في التكليف غير متطابقين.');
   // Legacy schools may predate memberships/curricula. Enforce a configured
   // scope; the current assignment screen creates the membership atomically.
   const memberships=rows(after,'staffYears').filter(m=>same(m.yearId,y));
   if(memberships.length&&!memberships.some(m=>active(m)&&same(m.staffId,teacher(r))))throw Error('المعلم غير مسجل ضمن كادر السنة الدراسية.');
   const curricula=rows(after,'classCurricula').filter(m=>same(m.yearId,y)&&same(m.classId,r.classId));
   if(curricula.length&&!curricula.some(m=>active(m)&&same(m.subjectId,r.subjectId)))throw Error('مادة التكليف غير موجودة ضمن منهج الفصل.');
  }
 }
 const A=root.SchoolAcademicCore;
 const scopes=new Set(rows(after,'classCurricula').filter(r=>active(r)&&affected('classCurricula',r)).map(r=>yearOf(r)+'|'+r.classId));
 for(const scope of scopes){const total=rows(after,'classCurricula').filter(r=>active(r)&&yearOf(r)+'|'+r.classId===scope).reduce((n,r)=>n+Number(r.weeklyPeriods),0);if(!Number.isFinite(total)||total>A.calendar(after).weeklyPeriods)throw Error('مجموع حصص المنهج يتجاوز الحصص الأسبوعية للفصل.');}
 // Validate retained neighbours as well: removing a membership/curriculum or
 // changing a teacher must never strand a surviving assignment or lesson.
 for(const [id,r]of old.staffYears)if(active(r)&&changed.staffYears.has(id)&&!active(next.staffYears.get(id)))if(rows(after,'classSubjects').some(a=>active(a)&&yearOf(a)===yearOf(r)&&same(teacher(a),r.staffId)))throw Error('أزل تكليفات المعلم قبل إخراجه من كادر السنة.');
 for(const [id,r]of old.classCurricula)if(active(r)&&changed.classCurricula.has(id)&&!active(next.classCurricula.get(id)))if(rows(after,'classSubjects').some(a=>active(a)&&teacher(a)&&yearOf(a)===yearOf(r)&&same(a.classId,r.classId)&&same(a.subjectId,r.subjectId))||rows(after,'timetable').some(a=>active(a)&&yearOf(a)===yearOf(r)&&same(a.classId,r.classId)&&same(a.subjectId,r.subjectId)))throw Error('أزل التكليف والحصص قبل حذف مادة المنهج.');
 const assignmentScopes=new Set([...changed.classSubjects].flatMap(id=>[old.classSubjects.get(id),next.classSubjects.get(id)].filter(Boolean).map(r=>yearOf(r)+'|'+r.classId+'|'+r.subjectId)));
 const lessons=rows(after,'timetable').filter(active);
 for(const r of lessons)if(affected('timetable',r)||assignmentScopes.has(yearOf(r)+'|'+r.classId+'|'+r.subjectId)){
  assertClassSubject(r);
  const candidate={...r,yearId:r.yearId||r.academicYearId,staffId:r.staffId||r.teacherId,start:r.start||r.startTime,end:r.end||r.endTime};
  A.validateLesson(after,candidate,lessons);
 }
}
function validateGradePolicies344({before,after,actor,changes}){
 const touched=changes.some(c=>c.path?.[0]==='years'||c.path?.[0]==='v12'&&c.path[1]==='gradeConfig');if(!touched)return;
 const P=root.SchoolGradePolicyCore,oldYears=new Map(rows(before,'years').map(y=>[String(y.id),y]));
 const history={...before,grades:[...rows(before,'grades'),...rows(before,'_nativeGradeHistory344')]};
 const sameCalc=(a,b)=>P.calculationSignature(a)===P.calculationSignature(b);
 const responsible=p=>{for(const id of Object.values(p.responsibilities||{}))if(id&&!rows(after,'users').some(u=>same(u.id,id)&&u.active!==false&&!u.deletedAt))throw Error('حساب مسؤول التقييم غير موجود أو موقوف.');};
 for(const prior of oldYears.values())if(!rows(after,'years').some(y=>same(y.id,prior.id))&&P.scopeHistory326(history,prior.id,{}))throw Error('لا يمكن حذف سنة لها درجات أو نتائج تاريخية.');
 for(const y of rows(after,'years')){
  const prior=oldYears.get(String(y.id)),old=prior?.gradePolicy||{},next=y.gradePolicy||{},changed=!D.equal(old,next);
  if(!changed)continue;
  if(P.closed(before,y.id)||prior?.closed||prior?.locked||prior?.archived||['closed','archived','مغلق'].includes(prior?.status))throw Error('سياسة السنة المقفلة للقراءة فقط.');
  if(!next.assessmentPolicy||typeof next.assessmentPolicy!=='object')throw Error('سياسة تقييم السنة مطلوبة؛ لا تحذف الحسابات التاريخية.');
  const base=P.validate(next.assessmentPolicy);responsible(base);
  if(prior&& !D.equal(old.assessmentPolicy,next.assessmentPolicy))P.assertPolicyChange(history,y.id,base);
  const list=next.scopedAssessmentPolicies326||[],previous=old.scopedAssessmentPolicies326||[];
  if(!Array.isArray(list)||list.length>500||!Array.isArray(previous))throw Error('قائمة نطاقات التقييم غير صالحة أو تجاوزت الحد.');
  const keys=new Set(),ids=new Set();
  for(const entry of list){
   if(!entry||typeof entry!=='object'||!entry.id||!entry.scope||!entry.policy)throw Error('نطاق التقييم يحتاج معرفاً وسياسة متحققة.');
   const scope=P.validateScope326(after,y.id,entry.scope),key=P.scopeKey326(scope);
   if(keys.has(key)||ids.has(String(entry.id)))throw Error('تكرر نطاق سياسة التقييم أو معرفه.');keys.add(key);ids.add(String(entry.id));
   const policy=P.validate(entry.policy);responsible(policy);
   const prev=previous.find(r=>P.scopeKey326(r.scope)===key);
   if(prior&&!D.equal(prev?.policy,entry.policy)&&P.scopeHistory326(history,y.id,scope)&&!sameCalc(P.policy(before,y.id,scope),policy))throw Error('توجد درجات تاريخية في نطاق التقييم؛ لا يمكن تغيير حساباتها.');
  }
  for(const entry of previous)if(!keys.has(P.scopeKey326(entry.scope))&&P.scopeHistory326(history,y.id,entry.scope)&&!sameCalc(P.policy(before,y.id,entry.scope),P.policy(after,y.id,entry.scope)))throw Error('لا يمكن حذف سياسة نطاق يغيّر حسابات الدرجات التاريخية.');
  const months=P.monthlyAttendanceSources503(after,y.id),priorMonths=P.monthlyAttendanceSources503(before,y.id),monthKeys=new Set(),monthIds=new Set();
  if(months.length>500)throw Error('الحد الأقصى 500 تخصيص حضور شهري في السنة.');
  for(const entry of months){
   if(!entry||typeof entry!=='object'||Array.isArray(entry)||Object.keys(entry).some(k=>!['id','scope','source','revision','updatedAt','updatedBy'].includes(k))||typeof entry.id!=='string'||!entry.id||entry.id.length>2048||!['manual','attendance'].includes(entry.source)||!Number.isSafeInteger(entry.revision)||entry.revision<1)throw Error('تخصيص مصدر الحضور الشهري غير صالح.');
   const scope=P.validateMonthlyAttendanceScope503(after,y.id,entry.scope),key=P.monthlyAttendanceKey503(scope);
   if(monthKeys.has(key)||monthIds.has(entry.id))throw Error('تكرر تخصيص الحضور الشهري أو معرفه.');monthKeys.add(key);monthIds.add(entry.id);
   const prev=priorMonths.find(x=>P.monthlyAttendanceKey503(x.scope)===key);if(prev&&entry.id!==prev.id)throw Error('لا يمكن استبدال معرف تخصيص الحضور الشهري.');
   if(prior)P.assertMonthlyAttendanceChange503(history,after,y.id,scope);
  }
  for(const entry of priorMonths)if(!monthKeys.has(P.monthlyAttendanceKey503(entry.scope)))P.assertMonthlyAttendanceChange503(history,after,y.id,entry.scope);
 }
 if(changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='gradeConfig')){
  const cfg=after.v12?.gradeConfig,allowed=new Set(['version','guardianVisibility','monthlyPeriods','monthlyComponents','termAssessment','finalExam','total','responsibleUsers']);
  if(!cfg||typeof cfg!=='object'||Array.isArray(cfg)||Object.keys(cfg).some(k=>!allowed.has(k)))throw Error('نسخة إعدادات الدرجات تحتاج سياسة سنة متحققة.');
  if(!Number.isInteger(cfg.version)||cfg.version<0||cfg.version>4||!Array.isArray(cfg.monthlyComponents)||!['monthly','term','hidden'].includes(cfg.guardianVisibility)||!cfg.responsibleUsers||typeof cfg.responsibleUsers!=='object'||Array.isArray(cfg.responsibleUsers))throw Error('نسخة إعدادات الدرجات غير صالحة.');
  // The existing immutable planner sends this UI projection before the year
  // policy in a separate transaction. It never determines canonical scores.
  // Validate its bounds independently; require history freezes on the actual
  // year policies and on legacy settings that still determine calculations.
  const maximum=(cfg.monthlyComponents||[]).filter(f=>f.active!==false&&f.includeInTotal!==false).reduce((n,f)=>n+Number(f.max),0);
  let mirror;try{mirror=P.validate({...P.defaults(),...cfg,version:Math.max(3,Number(cfg.version)),monthlyMaximum:maximum,allowCustomMonthlyMaximum:maximum!==100,termTotal:cfg.total,responsibilities:cfg.responsibleUsers});}catch(error){throw Error('نسخة إعدادات الدرجات غير صالحة: '+error.message);}
  responsible(mirror);
  for(const prior of oldYears.values())if(!prior.gradePolicy?.assessmentPolicy&&!sameCalc(P.policy(before,prior.id),P.policy(after,prior.id)))P.assertPolicyChange(history,prior.id,P.policy(after,prior.id));
 }
}
function validateActivities475(x){
 const E=root.SchoolErpCore,b=x.before,a=x.after,u=rows(b,'users').find(v=>same(v.id,x.actor?.id)),changes=x.changes||[],tables=['radioSegments','radioPrograms','morningAssembly'];
 const list=(d,key)=>E.activityRows475(d,key),table=c=>c.path?.[0]==='v12'&&c.path[1]==='morningAssembly'?'morningAssembly':['radioPrograms','radioSegments'].includes(c.path?.[0])?c.path[0]:'';
 const radio=n=>n?.sourceType==='radioProgram475'||!n?.sourceType&&n?.type==='الإذاعة المدرسية'&&String(n.message||'').startsWith('موعد الإذاعة ')&&String(n.title||'').startsWith('تكليف ');
 const noticeChanges=changes.some(c=>c.path?.[0]==='v12'&&c.path[1]==='notifications'),domain=changes.some(c=>table(c));
 if(!domain&&!noticeChanges)return;
 const work={...b,settings:{...b.settings,closedYearIds:[...new Set([...(b.settings?.closedYearIds||[]),...(a.settings?.closedYearIds||[])])]},years:rows(a,'years'),classes:rows(a,'classes'),staff:rows(a,'staff'),students:rows(a,'students'),enrollments:rows(a,'enrollments'),guardians:rows(a,'guardians'),studentGuardians292:rows(a,'studentGuardians292'),guardianLinks:rows(a,'guardianLinks'),radioPrograms:list(a,'radioPrograms'),radioSegments:list(a,'radioSegments'),v12:{...b.v12,yearClosings:a.v12?.yearClosings||b.v12?.yearClosings,notifications:rows(a.v12,'notifications')}};
 for(const key of tables){
  const selected=changes.filter(c=>table(c)===key);if(!selected.length)continue;
  const offset=key==='morningAssembly'?2:1,ids=new Set(),before=new Map(list(b,key).map(v=>[String(v.id),v])),after=new Map(list(a,key).map(v=>[String(v.id),v]));
  if(before.size!==list(b,key).length||after.size!==list(a,key).length)throw Error('هوية برنامج أو فقرة مكررة.');
  for(const c of selected){const p=c.path;if(p.length===offset&&!c.beforeExists&&c.afterExists&&Array.isArray(c.after)&&!c.after.length)continue;if(p.length<offset+1||p.length>offset+2||!p[offset]||typeof p[offset]!=='object'||Object.keys(p[offset]).length!==1||!['string','number'].includes(typeof p[offset].id))throw Error('البرامج تحتاج مسار سجل مستقل؛ لا تستبدل قائمة الإذاعة أو الطابور.');ids.add(String(p[offset].id));}
  for(const id of ids){const prior=before.get(id),row=after.get(id);if(!row)throw Error('لا يحذف أصل برنامج أو فقرة؛ استخدم الحذف المنطقي.');E.activityValidate475(work,u,key,row,prior);}
 }
 if(!noticeChanges)return;
 const old=new Map(rows(b.v12,'notifications').map(n=>[String(n.id),n])),next=new Map(rows(a.v12,'notifications').map(n=>[String(n.id),n]));
 const programs=list(a,'radioPrograms').filter(p=>p.active!==false),current=String(b.settings?.academicYearId||'');
 const realDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
 const clearing=root.SchoolNotificationYear312.validateClear461(x)===true;
 const deletionAudit=rows(a.v12,'operationLedger').some(n=>n.kind==='communicationLifecycle451'&&n.action==='delete'&&same(n.userId,u?.id)&&!rows(b.v12,'operationLedger').some(o=>same(o.id,n.id)));
 for(const id of new Set([...old.keys(),...next.keys()])){
  const prior=old.get(id),n=next.get(id);if(D.operationEqual(prior,n)||!radio(prior)&&!radio(n))continue;
  if(prior){
   if(clearing||deletionAudit)continue; // The independent communication guard has already verified its exact audited deletion.
   if(!n)throw Error('إشعار الإذاعة يحتفظ بتاريخه؛ استخدم حذف التواصل الموثق.');
   const mutable=new Set(['scheduledAt','visibleFrom','active','archivedAt','archivedBy','updatedAt','updatedBy']);
   if(!E.admin(u))throw Error('تعديل توقيت إشعار الإذاعة متاح لإدارة المدرسة فقط.');
   for(const k of new Set([...Object.keys(prior),...Object.keys(n)]))if(!mutable.has(k)&&!D.equal(prior[k],n[k]))throw Error('لا تغير رسالة الإذاعة التاريخية أو مشاركها ومستلميها.');
   for(const k of ['scheduledAt','visibleFrom','archivedAt'])if(n[k]!=null&&!realDate(n[k]))throw Error('توقيت إشعار الإذاعة غير صالح.');continue;
  }
  if(!n||!['string','number'].includes(typeof n.id)||String(n.id).length>200||!String(n.id)||!same(n.createdBy,u?.id)||!realDate(n.createdAt)||n.public===true||n.deletedAt||n.active!==true||!Array.isArray(n.recipients)||new Set(n.recipients.map(String)).size!==n.recipients.length)throw Error('هوية إشعار الإذاعة أو منشئه أو خصوصيته غير صالحة.');
  const allowed=new Set(['id','type','title','message','studentId','classId','yearId','segmentId','sourceType','sourceId','recipients','public','createdAt','createdBy','active']);
  if(Object.keys(n).some(k=>!allowed.has(k))||typeof n.title!=='string'||!n.title.trim()||n.title.length>600||typeof n.message!=='string'||n.message.length>2000)throw Error('حقول إشعار الإذاعة غير صالحة.');
  const student=rows(a,'students').find(v=>same(v.id,n.studentId));if(!student)throw Error('مشارك إشعار الإذاعة غير موجود.');
  const event=/^موعد الإذاعة (\d{4}-\d{2}-\d{2}) ((?:[01]\d|2[0-3]):[0-5]\d)، المشرف /.exec(n.message),year=rows(work,'years').find(y=>same(y.id,current)),cls=rows(work,'classes').find(c=>same(c.id,n.classId));
  if(!event||!Number.isFinite(Date.parse(event[1]+'T12:00:00Z'))||new Date(event[1]+'T12:00:00Z').toISOString().slice(0,10)!==event[1]||!year||year.start&&event[1]<year.start||year.end&&event[1]>year.end||!cls||cls.active===false||cls.deletedAt||(cls.yearId||cls.academicYearId)&&!same(cls.yearId||cls.academicYearId,current))throw Error('موعد إشعار الإذاعة أو فصله غير صالح.');
  const candidates=programs.filter(p=>(n.sourceType==='radioProgram475'?same(p.id,n.sourceId):same(p.classId,n.classId))&&same(p.yearId,current)&&(!n.yearId||same(n.yearId,p.yearId)));
  const program=candidates.find(p=>{
   const assigned=same(p.classId,n.classId)&&((p.participants||[]).some(v=>same(v.studentId,n.studentId))||same(p.studentId,n.studentId)),enrolled=E.enrolled(work,n.classId,current).some(s=>same(s.id,n.studentId));
   // An assignment notice is a historical event. Later local edits may replace
   // the final roster in the same offline batch; membership and scope still hold.
   return enrolled||assigned&&E.admin(u);
  });
  if(!program)throw Error('إشعار الإذاعة يحتاج برنامجًا حقيقيًا ومشاركًا من فصله.');
  E.activityYearOpen475(work);if(program.deletedAt&&n.createdAt>program.deletedAt)throw Error('الإشعار يسبق حذف برنامجه ويحتفظ بتاريخه فقط.');
  const priorProgram=list(b,'radioPrograms').find(p=>same(p.id,program.id));E.requireRight(b,u,'activities',priorProgram&&!same(priorProgram.createdBy,u.id)?'edit':'add');E.activityScope475(work,u,program);E.activityScope475(work,u,{...program,classId:n.classId,studentId:n.studentId});
  if(!n.title.startsWith('تكليف ')||!n.title.includes(' بفقرة '))throw Error('عنوان إشعار الإذاعة غير صالح.');
  if(n.sourceType==='radioProgram475'&&n.segmentId&&!rows(a,'radioSegments').some(s=>same(s.id,n.segmentId)))throw Error('مرجع فقرة إشعار الإذاعة غير موجود.');
  const family=new Set(E.activityFamily475(work,student,false).map(String));if(n.recipients.some(id=>!family.has(String(id))))throw Error('مستلم إشعار الإذاعة لا يتبع الطالب وعائلته.');
  // Scoped office clients do not download family accounts. Resolve recipients
  // from authoritative identities; the existing canonical-delta path persists it.
  n.recipients=E.activityFamily475(work,student,true);n.public=false;n.yearId=program.yearId;
 }
}

// Version514: the existing currency screen is an audited configuration operation,
// not a deterministic seed. Replay its append-only chain without repricing any
// invoice, voucher, ledger line or inventory history. All other domain guards
// still validate the complete transaction independently.
function validateCurrencies514({before,after,actor,changes}){
 const selected=changes.filter(c=>c.path?.[0]==='currencies'||c.path?.[0]==='settings'&&c.path[1]==='inventoryCurrencyCode');
 if(!selected.length&&D.equal(rows(before.v12,'operationLedger'),rows(after.v12,'operationLedger')))return;
 const currencyAudit=a=>a?.kind==='settings'&&a.section==='currencies';
 const fresh=rows(after.v12,'operationLedger').filter(currencyAudit);
 if(!selected.length&&!fresh.length)return;
 const currencyIds=new Set(fresh.map(a=>String(a.id))),previousIds=new Set();
 if(currencyIds.size)for(const a of rows(before.v12,'operationLedger')){const id=String(a.id);if(currencyIds.has(id))previousIds.add(id);}
 for(let i=fresh.length-1;i>=0;i--)if(previousIds.has(String(fresh[i].id)))fresh.splice(i,1);
 if(!selected.length&&!fresh.length)return;
 const initialized={settings:copy(before.settings||{}),currencies:copy(rows(before,'currencies'))};root.SchoolV60Core.init(initialized);
 const inventoryCode=d=>d.settings?.inventoryCurrencyCode||null;
 const empty=selected.length&&selected.every(c=>c.path.length===1&&c.path[0]==='currencies'&&!c.beforeExists&&c.afterExists&&Array.isArray(c.after)&&!c.after.length)&&!rows(after,'currencies').length;
 if(!fresh.length&&(empty||eq(initialized.currencies,after.currencies)&&D.equal(inventoryCode(before),inventoryCode(after))))return;
 const role=String(actor?.role||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
 const system=root.SchoolRolePermissions292Core.isSystemAdmin(actor);
 if(!actor||actor.active===false||actor.deletedAt||!(system||['manager','schoolmanager','مديرالمدرسه'].includes(role))||actor.branchId&&!system||before.settings?.branchScoped===true)throw Error('تعريف العملات وأسعارها متاح لمدير المدرسة العام فقط.');
 for(const a of rows(before.v12,'operationLedger'))if(currencyAudit(a)&&!rows(after.v12,'operationLedger').some(n=>same(n.id,a.id)&&D.equal(n,a)))throw Error('لا يمكن تغيير أو حذف تدقيق عملة سابق.');
 if(!fresh.length)throw Error('تعديل العملة يحتاج تدقيق إعداداتها في العملية نفسها.');
 const canonical=row=>{if(row==null)return null;const v=copy(row);delete v.updatedAt;return v;};
 const image=copy(initialized.currencies),original=new Map(rows(before,'currencies').map(row=>[String(row.id),row]));
 let code=inventoryCode(before),last=-Infinity;const ids=new Set(),changed=new Set();
 const allowed=new Set(['id','code','name','symbol','buyRate','sellRate','rate','inventoryCurrency','active','updatedAt','updatedBy']);
 const stamp=v=>typeof v==='string'&&v.length===24&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
 for(const audit of fresh){
  if(!audit.id||ids.has(String(audit.id))||!same(audit.id,audit.operationId)||audit.table!=='settings'||audit.recordId!=='settings:currencies'||audit.action!=='update'||audit.revision!==1||!same(audit.userId,actor.id)||!stamp(audit.at)||Date.parse(audit.at)<last)throw Error('تدقيق العملة لا يطابق هوية المنفذ أو ترتيب الحفظ.');
  ids.add(String(audit.id));last=Date.parse(audit.at);
  const value=audit.after?.currency,id=String(value?.id??''),prior=image.find(row=>same(row.id,id));
  if(!value||Array.isArray(value)||!id||id.length>128||!D.equal(canonical(prior),canonical(audit.before?.currency))||!D.equal(audit.before?.inventoryCurrencyCode??null,code))throw Error('تدقيق العملة لا يطابق القيمة السابقة؛ أعد تحميل التعريف قبل تعديله.');
  if(typeof value.code!=='string'||!/^[A-Z0-9]{2,8}$/.test(value.code)||prior&&value.code!==String(prior.code||prior.id)||!prior&&id!==value.code)throw Error('اختصار وهوية العملة ثابتان؛ أضف عملة مستقلة بدل تغيير رمز عملة موجودة.');
  if(typeof value.name!=='string'||!value.name.trim()||value.name.length>150||typeof value.symbol!=='string'||!value.symbol.trim()||value.symbol.length>32||/[\u0000-\u001f\u007f]/.test(value.name+value.symbol))throw Error('اسم العملة ورمز عرضها غير صالحين.');
  if(['buyRate','sellRate','rate'].some(k=>typeof value[k]!=='number'||!Number.isFinite(value[k])||value[k]<=0||value[k]>1e12)||value.rate!==(value.buyRate+value.sellRate)/2)throw Error('أسعار العملة يجب أن تكون أرقامًا موجبة محدودة ومتوسطها مطابقًا.');
  if(value.code===String(before.settings?.baseCurrency||'YER').trim().toUpperCase()&&(value.buyRate!==1||value.sellRate!==1||value.rate!==1))throw Error('سعر العملة الأساسية ثابت ويساوي واحدًا.');
  if(value.active!==true||typeof value.inventoryCurrency!=='boolean'||!same(value.updatedBy,actor.id)||!stamp(value.updatedAt)||Date.parse(value.updatedAt)>last||last-Date.parse(value.updatedAt)>60000)throw Error('حالة العملة أو وقت الحفظ أو هوية معدّلها غير صالحة.');
  for(const key of new Set([...Object.keys(prior||{}),...Object.keys(value)]))if(!allowed.has(key)&&!D.equal(prior?.[key],value[key]))throw Error('لا يغيّر إعداد العملة حقلاً تاريخيًا أو غير معتمد: '+key);
  const nextCode=audit.after.inventoryCurrencyCode??null;
  if(value.inventoryCurrency===true&&nextCode===value.code){for(const row of image)row.inventoryCurrency=false;code=nextCode;}
  else if(!D.equal(nextCode,code)||value.inventoryCurrency===true&&code!==value.code)throw Error('اختيار عملة المخزون لا يطابق تعريفها وتدقيقها.');
  if(prior)Object.assign(prior,copy(value));else image.push(copy(value));changed.add(id);
  const codes=new Set();for(const row of image){const c=String(row.code||row.id).toUpperCase();if(codes.has(c))throw Error('لا يمكن تكرار اختصار العملة.');codes.add(c);}
 }
 const actual=rows(after,'currencies');
 if(image.length!==actual.length||new Set(actual.map(row=>String(row.id))).size!==actual.length||!D.equal(code,inventoryCode(after)))throw Error('تعريف العملات أو عملة المخزون لا يطابق سلسلة التدقيق.');
 for(const row of image){const value=actual.find(v=>same(v.id,row.id));if(!value||!D.equal(canonical(value),canonical(row)))throw Error('نهاية تدقيق العملات لا تطابق القيم المحفوظة.');
  // Legacy immutable field deltas deliberately omit updatedAt. Only the exact
  // old/absent SQL clock or the final audited clock is accepted, never a third.
  if(!D.equal(value.updatedAt,row.updatedAt)){const prior=original.get(String(row.id)),prefix=['currencies',{id:row.id},'updatedAt'];
   const written=changes.some(c=>!c.ensureCollection&&c.path?.length<=prefix.length&&c.path.every((p,i)=>typeof p==='object'?typeof prefix[i]==='object'&&same(p.id,prefix[i].id):p===prefix[i]));
   if(!prior||written||Object.hasOwn(prior,'updatedAt')!==Object.hasOwn(value,'updatedAt')||!D.equal(value.updatedAt,prior.updatedAt))throw Error('توقيت تعريف العملة لا يطابق التدقيق أو القيمة المؤكدة السابقة.');
  }
 }
}

// Account editor292 writes a separate immutable audit. It is NOT a permission
// bypass: native account, branch, credential and driver-link guards still run.
function validateAccountAudit519({before,after,actor,changes}){
 const selected=changes.filter(c=>c.path?.[0]==='v12'&&c.path[1]==='accountAudit292');
 if(!selected.length)return;
 const prior=rows(before.v12,'accountAudit292'),next=rows(after.v12,'accountAudit292');
 const system=root.SchoolRolePermissions292Core.isSystemAdmin(actor),role=String(actor?.role||'').replace(/[\s_-]/g,'').toLowerCase();
 if(!actor||actor.active===false||actor.deletedAt||!(system||['manager','schoolmanager','مديرالمدرسة','مديرالمدرسه'].includes(role))||before.settings?.branchScoped===true||actor.branchId&&!system)throw Error('تدقيق إدارة الحسابات يحتاج مدير المدرسة الكامل المعتمد.');
 const old=new Map(prior.map(r=>[String(r.id),r])),latest=new Map(next.map(r=>[String(r.id),r]));
 if(old.size!==prior.length||latest.size!==next.length)throw Error('سجل تدقيق الحسابات مكرر أو تجاوز حد المراجعة؛ لم يحذف تاريخه.');
 for(const [id,row]of old)if(!latest.has(id)||!D.equal(row,latest.get(id)))throw Error('لا يمكن تعديل أو حذف تدقيق حساب سابق.');
 const fields=new Set(['id','at','action','actorId','actorUsername','targetUserId','targetUsername','before','after','details']);
 const secret=new Set(['password','temporaryPassword','passwordHash','passwordSalt','hash','salt','syncToken','fixedSecurityCode','otpSecret','resetToken','activationToken']);
 // The actual password encoder runs after account-editor.save. Its credential
 // metadata is validated by the existing credential rules, not inferred here.
 const credentialMetadata=new Set(['passwordAlgorithm','passwordIterations','passwordChangedAt','passwordUpdatedAt']);
 const snapshot=value=>{if(value==null)return null;const o={};for(const k of Object.keys(value))if(!secret.has(k)&&!credentialMetadata.has(k))o[k]=value[k];return o;};
 const publicEqual=(a,b)=>D.operationEqual(snapshot(a),snapshot(b));
 const stamp=t=>typeof t==='string'&&t.length===24&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===t;
 const idValue=v=>(typeof v==='string'&&v.length>0&&v.length<=200)||(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0);
 const touched=new Set(),fresh=[];
 for(const change of selected){
  const p=change.path;
  if(p.length===2&&change.beforeExists===false&&change.afterExists===true&&Array.isArray(change.after)&&change.after.length===0)continue;
  if(p.length!==3||!p[2]||typeof p[2]!=='object'||Object.keys(p[2]).length!==1||!idValue(p[2].id)||change.beforeExists!==false||change.afterExists!==true)throw Error('تدقيق الحساب يقبل إضافة أصل مستقل فقط.');
  const row=change.after;
  if(!row||Array.isArray(row)||typeof row.id!=='string'||!/^ACC-[A-Za-z0-9_-]{5,196}$/.test(row.id)||!same(row.id,p[2].id)||old.has(String(row.id))||touched.has(String(row.id))||!D.equal(latest.get(String(row.id)),row)||Object.keys(row).some(k=>!fields.has(k))||JSON.stringify(row).length>65536)throw Error('بنية تدقيق الحساب أو معرفه غير صحيح.');
  if(!same(row.actorId,actor.id)||row.actorUsername!==String(actor.username||'system').trim()||!stamp(row.at)||!idValue(row.targetUserId)||!['create','update','restore','softDelete','endSessions'].includes(row.action))throw Error('تدقيق الحساب لا يطابق المنفذ المعتمد أو الإجراء.');
  for(const image of [row.before,row.after])if(image!=null&&(typeof image!=='object'||Array.isArray(image)||Object.keys(image).some(k=>secret.has(k))))throw Error('لا تضع بيانات دخول سرية أو صورة غير صالحة في تدقيق الحساب.');
  if(!row.after||!same(row.after.id,row.targetUserId)||row.targetUsername!==String(row.after.username||'').trim()||row.before!=null&&!same(row.before.id,row.targetUserId))throw Error('مرجع حساب التدقيق لا يطابق صورته.');
  touched.add(String(row.id));fresh.push(row);
 }
 if(fresh.length>1000||next.some(r=>!old.has(String(r.id))&&!touched.has(String(r.id))))throw Error('تدقيق حساب جديد غير مربوط بتغييره الأصلي.');
 const beforeUsers=new Map(rows(before,'users').map(u=>[String(u.id),u])),afterUsers=new Map(rows(after,'users').map(u=>[String(u.id),u]));
 const fingerprint=u=>[u?.active,u?.deletedAt,u?.blockedUntil,u?.role,u?.branchId,u?.dataScope,u?.staffId,u?.tailorSupplierId].map(v=>String(v??'')).join('|');
 for(const target of new Set(fresh.map(r=>String(r.targetUserId)))){
  const original=beforeUsers.get(target)||null,final=afterUsers.get(target);
  if(!final)throw Error('حساب التدقيق غير موجود في المعاملة؛ لم يحفظ تدقيق منفصل عنه.');
  let state=original,last=-Infinity;const remaining=fresh.filter(r=>String(r.targetUserId)===target);
  while(remaining.length){
   const candidates=remaining.filter(r=>publicEqual(r.before,state)).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
   if(!candidates.length)throw Error('تسلسل تدقيق الحساب لا يطابق صورته السابقة.');
   const entry=candidates[0],value=entry.after;remaining.splice(remaining.indexOf(entry),1);
   if(Date.parse(entry.at)<last)throw Error('توقيت تدقيق الحساب خارج ترتيب التعديلات.');last=Date.parse(entry.at);
   if(entry.action==='create'){
    if(state||entry.before!==null||!same(value.createdAt,entry.at)||Number(value.sessionVersion)!==0||value.deletedAt||!same(value.updatedBy,actor.id)||!D.equal(entry.details,{securityChanged:true}))throw Error('تدقيق إنشاء الحساب لا يطابق التهيئة الأصلية.');
   }else{
    if(!state)throw Error('لا يمكن تعديل حساب قبل إنشاء أصله.');
    if(entry.action==='endSessions'||entry.action==='softDelete'){
     if(String(state.username||'').toLowerCase()==='admin'||state.isFullAdmin===true||same(state.id,actor.id)||entry.details!==null)throw Error('لا يمكن استعمال التدقيق لتجاوز حماية حساب المدير.');
     const expected={...state,sessionVersion:Number(state.sessionVersion||0)+1,sessionsEndedAt:entry.at,sessionsEndedBy:actor.id,updatedAt:entry.at};
     if(entry.action==='softDelete')Object.assign(expected,{active:false,accountStatus:'deleted',deletedAt:entry.at,deletedBy:actor.id});
     if(!publicEqual(expected,value))throw Error('تدقيق إيقاف الحساب أو جلساته يتضمن تغييرًا غير مرتبط.');
    }else{
     const securityChanged=fingerprint(state)!==fingerprint(value);
     if(!D.equal(entry.details,{securityChanged})||!same(value.updatedBy,actor.id)||!D.equal(state.createdAt,value.createdAt))throw Error('تدقيق تعديل الحساب لا يطابق هوية معدله أو تغيير الأمان.');
     if(securityChanged&&(Number(value.sessionVersion)!==Number(state.sessionVersion||0)+1||value.sessionsEndedAt!==entry.at||!same(value.sessionsEndedBy,actor.id)))throw Error('تغيير أمان الحساب يحتاج إنهاء جلساته السابقة.');
     if(!securityChanged&&['sessionVersion','sessionsEndedAt','sessionsEndedBy'].some(k=>!D.equal(state[k],value[k])))throw Error('تغيرت جلسات الحساب دون إجراء موثق.');
     if(entry.action==='restore'&&(!state.deletedAt||value.deletedAt||value.deletedBy||value.active!==true||value.restoredAt!==entry.at||!same(value.restoredBy,actor.id)))throw Error('تدقيق استعادة الحساب غير مطابق.');
     if(entry.action==='update'&&['deletedAt','deletedBy','restoredAt','restoredBy'].some(k=>!D.equal(state[k],value[k])))throw Error('حذف الحساب واستعادته يحتاجان الإجراء المستقل.');
    }
   }
   state=value;
  }
  const encoded527=state&&final&&D.equal(state.passwordVersion,original?.passwordVersion)&&D.equal(state.passwordResetAt,original?.passwordResetAt)&&final.passwordVersion===Number(original?.passwordVersion||0)+1&&stamp(final.passwordResetAt)&&Date.parse(final.passwordResetAt)>=last&&final.passwordAlgorithm==='pbkdf2-sha256'&&/^PBKDF2-SHA256\$600000\$[a-f0-9]{64}$/.test(final.passwordHash||'')&&/^[a-f0-9]{32}$/.test(final.passwordSalt||'')&&!D.equal(final.passwordHash,original?.passwordHash)&&final.mustChangePassword===true&&final.forcePasswordChange===true;
  const expected527=encoded527?{...state,passwordVersion:final.passwordVersion,passwordResetAt:final.passwordResetAt}:state;
  if(!publicEqual(expected527,final))throw Error('الصورة الأخيرة لتدقيق الحساب لا تطابق الحساب المحفوظ.');
 }
}

function validateTransferLetters({before,after,actor,changes,schoolAdmin452}){
 const selected=changes.filter(c=>c.path?.[0]==='studentDocuments'&&!(c.path.length===1&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0));
 if(!selected.length)return;
 const permissions=root.SchoolRolePermissions292Core,certificates=root.SchoolCertificateCore;
 const office=actor.officePermissions?.reports||actor.roleTemplatePermissions?.reports||actor.permissionsV1393T?.reports;
 const allowed=schoolAdmin452===true||permissions.isSystemAdmin(actor)||(permissions.template(before,actor.role,true)
  ?permissions.can(before,actor,'reports','add')
  :office?.view!==false&&(office?.add===true||office?.approve===true));
 if(!allowed)throw Error('تسجيل خطاب نقل الطالب يحتاج صلاحية إصدار مستندات التقارير.');
 const groups=new Set();
 for(const {path} of selected){
  if(path.length<2||typeof path[1]?.id!=='string'||!path[1].id)throw Error('خطاب النقل يحتاج معرف سجل مستقلًا.');
  groups.add(path[1].id);
 }
 const old=new Map(rows(before,'studentDocuments').map(row=>[String(row.id),row]));
 const records=rows(after,'studentDocuments');
 const next=new Map(records.map(row=>[String(row.id),row]));
 const keyCounts=new Map();
 for(const row of records)keyCounts.set(row.documentKey,(keyCounts.get(row.documentKey)||0)+1);
 const limits={reference:60,recipient:120,toSchool:100,toClass:60,issuedBy:150};
 const fields=new Set(['id','documentKey','type','studentId','yearId','createdAt','date',...Object.keys(limits)]);
 const eligibleByYear=new Map();
 for(const id of groups){
  const row=next.get(id),prior=old.get(id);
  if(!row||row.type!=='transferLetter'||!/^TD-[a-z0-9-]{1,116}$/.test(id)
   ||(prior&&['id','documentKey','type','studentId','yearId','createdAt'].some(key=>!D.equal(row[key],prior[key])))
   ||[...new Set([...Object.keys(row),...Object.keys(prior||{})])].some(key=>!fields.has(key)&&(!prior||!D.equal(row[key],prior[key]))))
   throw Error('لا يمكن حذف خطاب نقل أو تغيير هويته أو مصدره التاريخي.');
  const date=String(row.date||''),stamp=Date.parse(row.createdAt);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date
   ||typeof row.createdAt!=='string'||!Number.isFinite(stamp)||new Date(stamp).toISOString()!==row.createdAt
   ||Object.entries(limits).some(([key,max])=>typeof row[key]!=='string'||row[key].length>max)
   ||row.issuedBy!==(actor.username||actor.name||''))
   throw Error('بيانات خطاب النقل أو توقيتُه أو هوية مُصدره غير صالحة.');
  const yearId=String(row.yearId??''),studentId=String(row.studentId??'');
  if(!studentId||!yearId||!rows(after,'years').some(y=>same(y.id,yearId))
   ||row.documentKey!==['transfer-letter',studentId,yearId,row.reference||date].join('|')||keyCounts.get(row.documentKey)!==1)
   throw Error('مرجع الطالب أو السنة أو رقم خطاب النقل غير مطابق أو مكرر.');
  if(!eligibleByYear.has(yearId))eligibleByYear.set(yearId,new Set(certificates.students(after,yearId).map(s=>String(s.id))));
  const student=rows(after,'students').find(s=>same(s.id,studentId));
  const issued=rows(after,'certificates').find(c=>same(c.studentId,studentId)&&same(c.yearId,yearId)&&c.document
   &&c.published===true&&c.active!==false&&!c.deletedAt&&!c.withdrawn&&!['cancelled','canceled','withdrawn','superseded','ملغاة','مسحوبة'].includes(String(c.status||'').toLowerCase()));
  if(!student||!issued&&!eligibleByYear.get(yearId).has(studentId))throw Error('الطالب غير مسجل في السنة المحددة.');
  const classId=certificates.classFor(after,student,yearId)||issued?.classId||issued?.document?.classId||'';
  const branchId=rows(after,'classes').find(c=>same(c.id,classId))?.branchId||(same(after.settings?.academicYearId,yearId)?student.branchId:'')||'';
  if(!permissions.recordAllowed(before,actor,{studentId,yearId,classId,branchId},{module:'reports',dataType:'academic'}))
   throw Error('الطالب خارج نطاق صلاحية تسجيل الخطاب.');
 }
}

function immutableAuditError533(collection,before,after){
 let field=after?'body':'record';if(after){const visit=(a,b,path='')=>{if(D.equal(a,b))return'';if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)||Array.isArray(b))return path||'body';for(const key of new Set([...Object.keys(a),...Object.keys(b)])){if(!Object.hasOwn(a,key)||!Object.hasOwn(b,key))return path?path+'.'+key:key;const hit=visit(a[key],b[key],path?path+'.'+key:key);if(hit)return hit;}return path||'body';};field=visit(before,after);}
 return Object.assign(Error('لا يمكن تغيير أو حذف سجل تدقيق سابق ضمن هذه الخدمة. السجل: '+collection+' / '+String(before?.id||'—')+'؛ الحقل: '+field+'.'),{code:'AUDIT_HISTORY_IMMUTABLE',recordPath:collection,recordId:before?.id,field});
}
function* steps618(x,lifecycle349=false){
 const changedAudit528=(x.changes||[]).some(c=>c.path?.[0]==='v12'&&(c.path.length===1||c.path[1]==='operationLedger'));
 if(changedAudit528){const next528=new Map(rows(x.after.v12,'operationLedger').map(r=>[String(r.id),r]));let checked618=0;for(const row528 of rows(x.before.v12,'operationLedger')){if(!next528.has(String(row528.id))||!D.equal(row528,next528.get(String(row528.id))))throw immutableAuditError533('v12.operationLedger',row528,next528.get(String(row528.id)));if(++checked618%512===0)yield 'infrastructure-audit618';}}
 yield 'infrastructure-audit618';

 root.SchoolNativeRecurring534.validate(x);
 validateTransferLetters(x);
 validateAccountAudit519(x);
 root.SchoolAuditLog527.validate(x);
 yield 'infrastructure-services618';
 root.SchoolNativeInventory463.validate(x,lifecycle349);
 root.SchoolBookPricing527.validate(x);
 validateActivities475(x);
 yield 'infrastructure-services618';
 const {before,after,actor,changes}=x;
 validateCurrencies514(x);
 // A complete year replay has already compared every floor assignment,
 // including its source/year/class identities, against the canonical engine.
 // Ordinary edits retain the stricter current-open-year assignment contract.
 if(!lifecycle349)validateFloorAssignments452(x);
 validateAcademic(x);
 validateGradePolicies344(x);
 const staffBefore730=new Map();for(const row of rows(before,'staff'))if(!staffBefore730.has(String(row.id??'')))staffBefore730.set(String(row.id??''),row);
 for(const staff of rows(after,'staff')){
  const previous=staffBefore730.get(String(staff.id??''));
  if(eq(previous?.salaryAccrualPolicies435,staff.salaryAccrualPolicies435))continue;
  const full=root.SchoolRolePermissions292Core.isSystemAdmin(actor)||!actor.branchId&&['manager','schoolmanager','مديرالمدرسة','مديرالمدرسه'].includes(String(actor.role||'').replace(/[\s_-]/g,'').toLowerCase());
  if(!full)throw Error('سياسة أشهر استحقاق الراتب متاحة لمدير المدرسة الكامل فقط.');
  root.SchoolPayrollV57.validateTeachingPolicies435(after,staff,previous||{});
 }
 const mirrorFromStaff=staff=>({...copy(staff),type:/^(معلم|مدرس|teacher)$/i.test(String(staff.type||'').trim())?'معلم':staff.type});
 const teacherChanges=changes.filter(c=>c.path?.[0]==='teachers');
 for(const c of teacherChanges){
  if(c.path.length===1&&c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0)continue;
  if(c.path.length<2||!c.path[1]||typeof c.path[1]!=='object')throw Error('سجل المعلمين للتوافق يقبل سجلات محددة مرتبطة بالموظفين فقط.');
  const id=c.path[1].id,staff=rows(after,'staff').find(r=>same(r.id,id)),teacher=rows(after,'teachers').find(r=>same(r.id,id));
  if(!teacher){if(staff&&!staff.deletedAt)throw Error('لا يمكن حذف نسخة المعلم مع بقاء سجل الموظف.');continue;}
  if(!staff||!same(teacher.id,id)||!String(teacher.fullName||teacher.name||'').trim()||Object.keys(teacher).some(k=>!Object.hasOwn(staff,k)))throw Error('نسخة المعلم يجب أن ترتبط بسجل موظف بنفس المعرف والحقول المعتمدة.');
  // Old import screens copy staff into teachers, but later staff edits do not
  // refresh that mirror. Always derive this compatibility copy from canonical
  // staff; mirror fields never change a salary, identity or account permission.
  after.teachers[after.teachers.indexOf(teacher)]=mirrorFromStaff(staff);
 }
 const changedStaff=new Set(changes.filter(c=>c.path?.[0]==='staff'&&typeof c.path[1]==='object').map(c=>String(c.path[1].id)));
 for(const [index,teacher]of rows(after,'teachers').entries())if(changedStaff.has(String(teacher.id))){const staff=rows(after,'staff').find(r=>same(r.id,teacher.id));if(staff)after.teachers[index]=mirrorFromStaff(staff);}
 // Only ledger IDs actually touched by the delta can change a bank audit.
 const auditIds369=new Set();
 for(const c of changes)if(c.path?.[0]==='v12'&&c.path[1]==='operationLedger'&&c.path[2]?.id!=null) auditIds369.add(String(c.path[2].id));
 let fundAuditChanged=false;
 if(auditIds369.size)for(const image of [before,after]){
  for(const audit of rows(image.v12,'operationLedger'))if(audit.kind==='bankSettings'&&auditIds369.has(String(audit.id??''))){fundAuditChanged=true;break;}
  if(fundAuditChanged)break;
 }
 if(fundAuditChanged||changes.some(c=>c.path?.[0]==='v12'&&chartKeys.has(c.path[1])||c.path?.[0]==='financialAccounts')){
  // A partner-only change has no chart initializer to compare. Its complete
  // ledger replay below still verifies every definition, balance and journal.
  const needsChart431=fundAuditChanged||changes.some(c=>c.path?.[0]==='financialAccounts'||c.path?.[0]==='v12'&&['accounts','accountConsolidationLog'].includes(c.path[1]));
  const expected=needsChart431?chartImage431(before):null;
  for(const key of chartKeys){
   if(!changes.some(c=>c.path?.[0]==='v12'&&c.path[1]===key))continue;
   if(key==='ledger250'){root.SchoolNativeFinancial346.validateLedger347(before,after,actor);continue;}
   const normalize=value=>key==='accountConsolidationLog'?rows({value},'value').map(r=>{const q=copy(r);delete q.at;return q;}):value;
   if(!eq(normalize(expected.v12[key]),normalize(after.v12?.[key])))throw Error('تغيير الدليل مسموح لتهيئته المطابقة للمصدر فقط؛ العمليات المحاسبية تحتاج حارسها المعتمد: '+key);
  }
  validateFundDefinitions345(x,expected);
 }
 for(const [key,nested,limit,dateField] of [['v6AuditLog',false,3000,'createdAt'],['auditChain',true,10000,'at']]){
  const selected=changes.filter(c=>c.path?.[0]===(nested?'v12':key)&&(!nested||c.path[1]===key));if(!selected.length)continue;
  const old=rows(nested?before.v12:before,key),next=rows(nested?after.v12:after,key),oldById=new Map(old.map(r=>[String(r.id),r]));
  if(next.length>limit)throw Error('سجل التدقيق تجاوز حد الاحتفاظ المعتمد.');
  const nextById618=new Map();for(const row of next){const id=String(row.id);if(!nextById618.has(id))nextById618.set(id,[]);nextById618.get(id).push(row);}let checked618=0;
  for(const prior of old){const matches=nextById618.get(String(prior.id))||[];if(!matches.some(r=>D.equal(r,prior)))throw immutableAuditError533((nested?'v12.':'')+key,prior,matches[0]);if(++checked618%512===0)yield 'infrastructure-audit618';}
  const hashes=new Set([...old,...next].map(r=>String(r.hash||'')));
  for(const c of selected){const offset=nested?2:1;if(c.path.length===offset&&c.beforeExists===false&&Array.isArray(c.after)&&!c.after.length)continue;
   if(c.path.length!==offset+1||!c.path[offset]||typeof c.path[offset]!=='object'||c.beforeExists!==false||c.afterExists!==true)throw Error('التدقيق يقبل إضافة سجل مستقل فقط.');
   const row=c.after;if(!row||!same(row.id,c.path[offset].id)||oldById.has(String(row.id))&&!D.equal(oldById.get(String(row.id)),row)||!same(row.userId,actor.id)&&!(row.userId==null&&row.username==='system')||!Number.isFinite(Date.parse(row[dateField]))||typeof row.action!=='string'||row.action.length>500||JSON.stringify(row).length>65536)throw Error('سجل التدقيق لا يطابق هوية المنفذ أو بنيته.');
   if(nested&&(row.hash!==hash([row.at,row.user,row.action,row.detail,row.prev].join('|'))||row.prev===row.hash))throw Error('بصمة سجل التدقيق غير صحيحة.');
   if(nested&&row.prev&&!hashes.has(row.prev))throw Error('مرجع سجل التدقيق السابق لم يصل بعد؛ العملية محفوظة لإعادة المحاولة.');
  }
 }
 for(const c of changes.filter(c=>c.path?.[0]==='v6StudentClassSnapshot')){
  const entries=c.path.length===1&&c.beforeExists===false&&c.after&&typeof c.after==='object'&&!Array.isArray(c.after)?Object.entries(c.after):c.path.length===2?[[c.path[1],c.after]]:null;
  if(!entries||c.afterExists!==true)throw Error('مؤشر الصف يقبل خريطة الطلاب أو حقل طالب محدد فقط.');
  for(const [id,value]of entries){const student=rows(after,'students').find(r=>same(r.id,id)),classId=student&&(student.classId||student.classroomId||student.gradeId||student.sectionId||'');
   if(!student||!same(value,classId))throw Error('مؤشر الصف يجب أن يطابق صف الطالب المحفوظ.');}
 }
}
function validate(x,lifecycle349=false){const it=steps618(x,lifecycle349);while(!it.next().done){}}
root.SchoolNativeInfrastructure338={validate,steps618};
})(globalThis);
