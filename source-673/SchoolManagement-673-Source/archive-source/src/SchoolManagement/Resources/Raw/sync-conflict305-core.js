(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSyncConflict305=api;})(typeof window==='undefined'?globalThis:window,function(root){
'use strict';
const delta=()=>root.SchoolDelta250||(typeof require==='function'?require('./operation-delta250.js'):null);
const tables={students:'الطلاب',guardians:'أولياء الأمور',studentGuardians292:'روابط أولياء الأمور',staff:'المعلمون والموظفون',users:'المستخدمون',classes:'الفصول',gradeLevels292:'الصفوف',grades:'الدرجات',monthlyAssessments:'الدرجات الشهرية',enrollments:'التسجيل',invoices:'الفواتير',financialVouchers:'السندات',payments:'الدفعات',expenses:'المصروفات',salaryTransactions:'الرواتب',openingBalances:'الأرصدة الافتتاحية',years:'السنوات الدراسية',financialYears:'السنوات المالية',settings:'الإعدادات'};
const fields={name:'الاسم',fullName:'الاسم الكامل',guardianId:'ولي الأمر الرئيسي',guardianName:'اسم ولي الأمر',phone:'الهاتف',guardianPhone:'هاتف ولي الأمر',classId:'الفصل',active:'حالة التفعيل',status:'الحالة',amount:'المبلغ',total:'الإجمالي',balance:'الرصيد',yearId:'السنة',studentId:'الطالب',isPrimary:'ولي الأمر الرئيسي',address:'العنوان',birthDate:'تاريخ الميلاد'};
const protectedRoots=new Set(['invoices','financialVouchers','payments','expenses','salaryTransactions','openingBalances','financialYears','financialAccounts','bookPurchases','purchaseReturns','studentInvoiceReturns','purchaseInvoices','inventoryOpeningBalances','inventoryMovements292','supplyMovements','stockTransfers','stockAdjustments','cashSessions292','bankReconciliations292','financialTransfers292']);
function read(db,path){let v=db;for(const part of path){if(typeof part==='object'){if(!Array.isArray(v))return {exists:false};v=v.find(r=>String(r?.id)===String(part.id));}else{if(!v||!Object.hasOwn(v,part))return {exists:false};v=v[part];}if(v===undefined)return {exists:false};}return {exists:true,value:v};}
function guarded(path,db){return protectedRoots.has(path[0])||path[0]==='years'||path[0]==='settings'&&['academicYearId','financialYearId','closedYearIds','yearClosingPolicy'].includes(path[1])||path[0]==='v12'&&['journalEntries','journalLines','yearClosings','yearClosingReports','yearReopenings','accounts','ledger250','onlineActivation299','schoolLicense','schoolLicenseUsage','operationCount'].includes(path[1]);}
function describe(path,base,local,remote){const rowPos=path.findIndex(x=>typeof x==='object'),rowPath=rowPos<0?path:path.slice(0,rowPos+1),record=read(local,rowPath).value||read(remote,rowPath).value||read(base,rowPath).value||{},table=path[0]==='v12'?path[1]:path[0],id=rowPos<0?'':String(path[rowPos].id),field=rowPos>=0&&path.length===rowPos+1?'السجل كاملًا':fields[path.at(-1)]||String(path.at(-1));
 let name=(['name','fullName'].includes(path.at(-1))?record[path.at(-1)]:'')||record.fullName||record.name||record.studentName||record.username||record.number||record.invoiceNo||record.voucherNo||'';
 const studentId=record.studentId;if(!name&&studentId){const s=(local.students||remote.students||[]).find(s=>String(s.id)===String(studentId));name=s?.fullName||s?.name||'';}
 return {table,tableLabel:tables[table]||table,recordId:id,recordName:String(name||id||tables[table]||table),field,route:protectedRoots.has(table)?'financialManagement292':['students','guardians','studentGuardians292','enrollments'].includes(table)?'guardians':['classes','gradeLevels292'].includes(table)?'schoolStructureV12':table==='staff'?'staff':table==='users'?'users':'syncTenantV12'};
}
function review(base,local,remote){
 const D=delta(),changes=D.diff(base,local),applicable=[],conflicts=[];
 for(const change of changes){const current=read(remote,change.path),same=(exists,value)=>current.exists===exists&&(!exists||D.operationEqual(current.value,value,change.path));
  if(change.ensureCollection&&current.exists&&Array.isArray(current.value))continue;
  if(same(change.afterExists,change.after))continue;if(same(change.beforeExists,change.before)){applicable.push(change);continue;}
  const id=JSON.stringify(change.path),protectedValue=guarded(change.path,local)||guarded(change.path,remote);conflicts.push({id,path:change.path,...describe(change.path,base,local,remote),beforeExists:change.beforeExists,before:change.before,localExists:change.afterExists,local:change.after,remoteExists:current.exists,remote:current.value??null,protected:protectedValue});
 }
 return {applicable,conflicts,localCount:changes.length};
}
function resolve(base,local,remote,choices={}){
 const D=delta(),plan=review(base,local,remote),selected=plan.applicable.slice();
 for(const c of plan.conflicts){const choice=choices[c.id];if(!['local','server'].includes(choice))throw Error('اختر قيمة لكل حقل متعارض: '+c.recordName+' — '+c.field);if(choice==='local'){if(c.protected)throw Error('لا يسمح باستبدال عملية مالية أو قفل أو تفعيل؛ اعتمد نسخة الخادم ثم أنشئ تصحيحًا موثقًا.');selected.push({path:c.path,beforeExists:c.remoteExists,before:c.remote,afterExists:c.localExists,after:c.local});}}
 return {database:D.apply(remote,selected),conflicts:plan.conflicts,changes:selected,archive:plan.conflicts.map(c=>({...c,choice:choices[c.id]}))};
}
return {review,resolve,read,describe,guarded};
});
