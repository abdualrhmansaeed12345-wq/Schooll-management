/* Shared branch configuration guard. It grants no permission and performs no writes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolBranchesGuard415=api;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const text=v=>String(v??'').trim(),same=(a,b)=>text(a)===text(b),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],active=r=>!!r&&r.active!==false&&!r.deletedAt&&!['archived','deleted','cancelled'].includes(r.status);
const role=u=>text(u?.role).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();
const manager=u=>['manager','schoolmanager','مدير','مديرالمدرسه'].includes(role(u));
const controller=u=>['controller','رئيسالكنترول','كنترول'].includes(role(u));
const central=u=>active(u)&&(u.isFullAdmin===true||text(u.username).toLowerCase()==='admin'||!text(u.branchId)&&(['admin','مديرالنظام'].includes(role(u))||manager(u)));
const equal=(a,b)=>{if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;if(Array.isArray(a)!==Array.isArray(b))return false;const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&ak.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));};
function fail(code,message,recordId=''){throw Object.assign(Error(message),{code,recordId,table:'v12.branches250'});}
function references(d,id){const result=[];for(const [prefix,parent]of [['',d],['v12.',d?.v12||{}]])for(const [key,values]of Object.entries(parent)){if(!Array.isArray(values)||['branches250','operationLedger','auditChain','audit','v6AuditLog','logs','roleAudit','roleAudit250','roleAudit292'].includes(key))continue;for(const r of values)if(r&&same(r.branchId,id))result.push({table:prefix+key,id:r.id});}return result;}
function managerPeople534(d){
 const A=typeof module==='object'&&module.exports?require('./academic-core.js'):globalThis.SchoolAcademicCore,year=d.settings?.academicYearId,allowed=new Set((A?.staffForYear532(d,year)||[]).map(r=>text(r.id))),members=(d.staffYears||[]).filter(r=>same(r.yearId||r.academicYearId,year)&&active(r)),seen=new Set(),out=[];
 for(const table of ['staff','teachers','employees'])for(const row of rows(d,table)){
  const id=text(row.id),canonical=text(row.staffId||row.id),selected=table==='staff'?allowed.has(id):allowed.has(canonical)||!Array.isArray(d.staffYears)&&active(row)||members.some(m=>same(m.staffId||m.teacherId||m.employeeId,id));
  if(!id||!selected||!active(row)||seen.has(canonical))continue;
  seen.add(canonical);out.push({ref:table+':'+id,table,row,label:row.fullName||row.name||row.employeeName||id,number:row.employeeNo||row.staffNo||row.code||id});
 }
 return out;
}
// Deletion is only for an unused non-main branch, with its original image
// retained in a new immutable audit. Check nested policy/history references too.
function deletionReferences580(data,id){
 const found=references(data,id),skip=new Set(['_localSync302','_localSyncAck317','_localSyncV2','_localDeviceCommands326','branches250','operationLedger','auditChain','audit','v6AuditLog','logs','roleAudit','roleAudit250','roleAudit292','officeBaseline','officeBaselinePatch447']);
 const seen=new WeakSet(),keyRef=k=>/(?:^|[A-Za-z])branchId(?:s)?(?:[0-9]+)?$/i.test(k)||/^(?:branchScope250|branchId|branchIds)$/i.test(k);
 function walk(v,path,depth=0){if(!v||typeof v!=='object'||seen.has(v))return;if(depth>128)fail('BRANCH_REFERENCE_DEPTH','تعذر فحص مراجع الفرع بأمان.',text(id));seen.add(v);
  for(const [k,x] of Object.entries(v)){if(skip.has(k))continue;const here=path.concat(k);if(keyRef(k)&&(Array.isArray(x)?x.some(y=>same(y,id)):typeof x!=='object'&&same(x,id)))found.push({table:here.join('.')});if(x&&typeof x==='object')walk(x,here,depth+1);}
 }
 walk(data,[]);
 if(rows(data,'branches').some(b=>same(b.id,id)))found.push({table:'branches',id});
 return found;
}
function deleteAdmin580(u){return central(u)&&(!text(u.branchId)||u.mainBranchAdmin680===true&&u.isFullAdmin===true)&&(u.isFullAdmin===true||text(u.username).toLowerCase()==='admin'||['admin','مديرالنظام'].includes(role(u)));}
function validate(x){
 const before=x.before||{},after=x.after||{},old=rows(before.v12,'branches250'),next=rows(after.v12,'branches250');
 const auditBefore=rows(before.v12,'operationLedger'),auditAfter=rows(after.v12,'operationLedger'),delta730=typeof module==='object'&&module.exports?require('./operation-delta250.js'):globalThis.SchoolDelta250;
 const sameAudit730=delta730?.equal?delta730.equal(auditBefore,auditAfter):equal(auditBefore,auditAfter);
 const oldAudits=sameAudit730?null:new Set(auditBefore.map(a=>text(a.id))),newDeletionAudits=sameAudit730?[]:auditAfter.filter(a=>a.kind==='branchDeletion580'&&!oldAudits.has(text(a.id)));
 const mainAccount=(branches,u)=>active(u)&&u.branchManager===true&&manager(u)&&branches.some(b=>active(b)&&b.isMain===true&&same(b.id,u.branchId)&&same(b.managerUserId,u.id));
 const changed=!equal(old,next),beforeUsers=new Map(rows(before,'users').map(u=>[text(u.id),u]));
 for(const user of rows(after,'users')){
  const prior=beforeUsers.get(text(user.id));
  if((changed||!prior||prior.mainBranchAdmin680!==user.mainBranchAdmin680||prior.branchId!==user.branchId||prior.role!==user.role||prior.isFullAdmin!==user.isFullAdmin)&&user.mainBranchAdmin680===true&&(!mainAccount(next,user)||user.isFullAdmin!==true))fail('BRANCH_ACCOUNT_SCOPE','تفويض الإدارة العامة يتطلب تعيين مدير الفرع الرئيسي الفعال.');
  if(prior?.mainBranchAdmin680!==user.mainBranchAdmin680||prior?.mainBranchAdmin680===true&&user.isFullAdmin!==true){
   if(!central(beforeUsers.get(text(x.actor?.id))||x.actor)||prior?.mainBranchAdmin680===true&&user.mainBranchAdmin680!==true&&user.isFullAdmin===true)fail('BRANCH_ADMIN_REQUIRED','تغيير تفويض مدير الفرع يتطلب الإدارة العامة.');
  }
 }
 const reassigned=rows(after,'users').filter(u=>{const p=beforeUsers.get(text(u.id));return p&&(!same(p.branchId,u.branchId)||p.branchManager!==u.branchManager||p.branchController!==u.branchController);});
 const assignments=['classes','staff','teachers','employees','financialAccounts','schoolWarehouses'].flatMap(table=>{const previous=new Map(rows(before,table).map(r=>[text(r.id),r]));return rows(after,table).filter(r=>{const p=previous.get(text(r.id));return p&&!same(p.branchId,r.branchId);}).map(r=>({table,row:r}));});
 if(!changed&&!old.length&&!next.length&&!newDeletionAudits.length)return {checked:false};
 if(!changed&&!reassigned.length&&!assignments.length&&!newDeletionAudits.length)return {checked:false};
 const actor=beforeUsers.get(text(x.actor?.id))||x.actor;
 if(changed||reassigned.length){if(!central(actor))fail('BRANCH_ADMIN_REQUIRED','تعريف الفروع وتعيين إدارتها متاح للإدارة العامة فقط.');}
 if(next.length>100)fail('BRANCH_LIMIT','تجاوز عدد الفروع الحد المعتمد.');
 const ids=new Set(),codes=new Set(),names=new Set(),assigned=new Map();let main=0;
 for(const b of next){
  const id=text(b?.id),code=text(b?.code),name=text(b?.name);
  if(!b||!id||id.length>128||ids.has(id))fail('BRANCH_ID_INVALID','معرف فرع مكرر أو غير صالح.',id);ids.add(id);
  if(!/^[A-Z0-9-]{2,20}$/.test(code)||!name||name.length>160||/[\x00-\x1f]/.test(name)||!['boys','girls','mixed'].includes(b.gender))fail('BRANCH_DEFINITION_INVALID','راجع اسم الفرع ورمزه ونوع الطلاب.',id);
  if(b.classCapacity!=null&&(!Number.isInteger(Number(b.classCapacity))||Number(b.classCapacity)<0||Number(b.classCapacity)>1000))fail('BRANCH_CAPACITY_INVALID','حد طلاب الفرع يجب أن يكون عدداً بين صفر و1000.',id);
  if(['active','isMain'].some(k=>Object.hasOwn(b,k)&&typeof b[k]!=='boolean'))fail('BRANCH_DEFINITION_INVALID','حالة الفرع أو تعيين الرئيسي غير صالح.',id);
  if(!active(b))continue;
  const prior=old.find(r=>same(r.id,id)),ref=text(b.managerPersonRef);
  if(ref&&(!prior||!same(prior.managerPersonRef,ref))){
   if(!managerPeople534(after).some(p=>same(p.ref,ref)))fail('BRANCH_MANAGER_ROSTER','اختر مدير الفرع من الكوادر المعتمدة والنشطة للسنة الحالية.',id);
   if(next.some(other=>other!==b&&active(other)&&same(other.managerPersonRef,ref)))fail('BRANCH_PERSON_REUSED','الموظف معين مديراً لفرع آخر؛ ألغ تعيينه السابق أولاً.',id);
  }

  if(codes.has(code)||names.has(name))fail('BRANCH_DUPLICATE','اسم الفرع أو رمزه مستخدم في فرع فعال آخر.',id);codes.add(code);names.add(name);
  if(b.isMain===true)main++;
  for(const [field,allowed]of [['managerUserId',manager],['controllerUserId',controller]]){
   const uid=text(b[field]);if(!uid)continue;const u=rows(after,'users').find(r=>same(r.id,uid));
   if(!active(u)||!allowed(u)||u.isFullAdmin===true&&!(field==='managerUserId'&&u.mainBranchAdmin680===true&&mainAccount(next,u))||text(u.username).toLowerCase()==='admin'||!same(u.branchId,id))fail('BRANCH_ACCOUNT_INVALID','حساب '+(field==='managerUserId'?'مدير الفرع':'الكنترول')+' غير صالح أو لا يتبع الفرع.',id);
   if(assigned.has(uid)&&assigned.get(uid)!==id)fail('BRANCH_ACCOUNT_REUSED','الحساب معين لإدارة فرع آخر.',id);assigned.set(uid,id);
  }
 }
 if(main>1)fail('BRANCH_MAIN_REQUIRED','حدد فرعاً رئيسياً فعالاً واحداً، دون فقد الفرع الرئيسي السابق.');
 const deleted=old.filter(b=>!ids.has(text(b.id)));
 if(newDeletionAudits.length!==deleted.length)fail('BRANCH_DELETE_REQUIRES_REVIEW','حذف الفرع يحتاج سجل تدقيق مطابق لكل فرع.');
 for(const b of deleted){
  const id=text(b.id),saved=beforeUsers.get(text(x.actor?.id));
  if(!deleteAdmin580(saved))fail('BRANCH_ADMIN_REQUIRED','حذف فرع فارغ متاح لمدير النظام العام فقط.',id);
  if(b.isMain===true)fail('BRANCH_MAIN_REQUIRED','لا تحذف الفرع الرئيسي؛ عيّن فرعاً رئيسياً آخر أولاً.',id);
  if(deletionReferences580(before,id).length||deletionReferences580(after,id).length)fail('BRANCH_REFERENCED','الفرع مرتبط بسجلات أو تاريخ محفوظ؛ أوقفه بدلاً من حذف مرجعه.',id);
  const proofs=newDeletionAudits.filter(a=>same(a.recordId,id));
  const p=proofs[0];
  if(proofs.length!==1||!p.id||!same(p.operationId,p.id)||p.table!=='branches250'||p.action!=='delete'||!same(p.userId,saved.id)||!same(p.branchId,id)||!Number.isFinite(Date.parse(p.at))||!equal(p.before,b)||p.after!==null)fail('BRANCH_DELETE_REQUIRES_REVIEW','تدقيق حذف الفرع لا يطابق تعريفه ومنفذ العملية.',id);
 }
 const validBranch=id=>!text(id)||next.some(b=>active(b)&&same(b.id,id));
 for(const u of reassigned)if(!validBranch(u.branchId)||u.isFullAdmin===true&&text(u.branchId)&&!(u.mainBranchAdmin680===true&&mainAccount(next,u)))fail('BRANCH_ACCOUNT_SCOPE','لا يمكن تقييد المدير العام أو إسناد الحساب إلى فرع غير فعال.',text(u.branchId));
 for(const {table,row}of assignments){if(!central(actor)&&!same(actor?.branchId,row.branchId))fail('BRANCH_SCOPE_DENIED','لا يمكن نقل سجل إلى فرع آخر بهذه الصلاحية.',text(row.branchId));if(!validBranch(row.branchId))fail('BRANCH_REFERENCE_INVALID','فرع '+table+' غير موجود أو موقوف.',text(row.branchId));}
 return {checked:true};
}
return {central,manager,controller,managerPeople534,references,deletionReferences580,deleteAdmin580,validate,equal};
});
