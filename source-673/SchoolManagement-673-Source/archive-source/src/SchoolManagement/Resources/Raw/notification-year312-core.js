/* One read-only year scope for inboxes, admin lists and native notifications. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolNotificationYear312=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const rows=(db,key)=>Array.isArray(db?.[key])?db[key]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const current=db=>String(db.settings?.academicYearId||rows(db,'years').find(y=>y.active)?.id||'');
const system=n=>n?.sourceType==='systemUpdate250'||n?.type==='appUpdate';
// Publication is a family/teacher notice, not a system administrator inbox item.
// These aliases mirror the existing system-role and full-school query gates.
const systemAdministrator=u=>!!u&&u.active!==false&&!u.deletedAt&&u.accountStatus!=='deleted'&&(u.isFullAdmin===true||String(u.username||'').trim().toLowerCase()==='admin'||['admin','administrator','systemadmin','systemadministrator','مدير','مديرالنظام'].includes(String(u.role||'').replace(/[\s_-]/g,'').toLowerCase()));
const gradePublication=n=>!!n&&(n.type==='grade_publication404'||n.gradePublication427===true||n.workflowAction326==='publish'&&(n.type==='grade_workflow'||String(n.sourceType||'').replace(/^v12\./,'')==='gradeSubmissions'));
const financialNotice451=n=>!!n&&(!!n.invoiceId||!!n.sourceFinancialId||['invoice','invoices','invoice250','installmentPlan250','installment250','payments','financialVouchers'].includes(n.sourceType)||['invoice','installment','installmentDue','تحديث مالي'].includes(n.type));
const time=value=>Date.parse(value||'')||0;
const admin=u=>!!u&&u.active!==false&&!u.deletedAt&&(u.isFullAdmin===true||String(u.username||'').toLowerCase()==='admin'||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(String(u.role||'').replace(/[\s_-]/g,'').toLowerCase()));
function context(db,user){
 const sources=new Map(),classes=new Map(rows(db,'classes').map(x=>[String(x.id),x]));
 // Most notices already carry yearId. Build a source index only if a legacy
 // notice actually needs that collection, never all years of grades on a bell refresh.
 const loaded=new Set();
 const sourceYear403=(key,id)=>{if(!loaded.has(key)){loaded.add(key);if(!['notifications','readReceipts','operationLedger','announcements'].includes(key))for(const owner of [db,db.v12])for(const row of rows(owner,key))if(row?.id!=null&&(row.yearId||row.academicYearId))sources.set(key+'|'+String(row.id),String(row.yearId||row.academicYearId));}return sources.get(key+'|'+String(id));};
 const dismissed=new Set(rows(db.v12,'readReceipts').filter(x=>same(x.userId,user?.id)&&x.dismissedAt).map(x=>x.noticeKey));
 return{db,current:current(db),sources,classes,dismissed,sourceYear403};
}
function recordYear(db,n,scope=context(db)){
 if(n.yearId||n.academicYearId)return String(n.yearId||n.academicYearId);
 const type=String(n.sourceType||'').replace(/^v12\./,'');
 const aliases={invoice:'invoices',invoice250:'invoices',registrationPeriod:'registrationPeriods',installmentPlan250:'installmentPlans',installment250:'installmentPlans',evaluation250:'evaluations'};
 const source=scope.sourceYear403?scope.sourceYear403(aliases[type]||type,n.sourceId||''):scope.sources.get((aliases[type]||type)+'|'+String(n.sourceId||''));if(source)return source;
 const cls=scope.classes.get(String(n.classId||''));if(cls?.yearId||cls?.academicYearId)return String(cls.yearId||cls.academicYearId);
 if(n.invoiceId){const invoice=rows(db,'invoices').find(x=>same(x.id,n.invoiceId));if(invoice?.yearId)return String(invoice.yearId);}
 const cycle=db.settings?.notificationCycle312;if(cycle&&same(cycle.yearId,scope.current)&&n.createdAt&&time(n.createdAt)>=time(cycle.startedAt))return scope.current;
 const date=String(n.date||n.createdAt||'').slice(0,10);if(/^\d{4}-\d{2}-\d{2}$/.test(date)){const y=rows(db,'years').find(x=>x.start&&x.end&&x.start<=date&&date<=x.end);if(y)return String(y.id);}
 return '';
}
function visible(db,n,user,prefix='n:',scope=context(db,user)){
 if(!n||n.active===false||n.deletedAt||n.cancelledAt||scope.dismissed.has(prefix+n.id))return false;
 if(systemAdministrator(user)&&(gradePublication(n)||same(n.createdBy,user.id)&&financialNotice451(n)))return false;
 if(system(n))return true; // App updates are independent of a school year.
 const y=rows(db,'years').find(x=>same(x.id,scope.current));if(y&&(y.archived||y.closed||y.locked||['closed','archived'].includes(y.status))||(db.settings?.closedYearIds||[]).some(x=>same(x,scope.current)))return false;
 const source=recordYear(db,n,scope);if(source&&!same(source,scope.current))return false;
 const cutoff=db.settings?.notificationClearedBefore312;if(cutoff&&(!n.createdAt||time(n.createdAt)<=time(cutoff)))return false;
 const cycle=db.settings?.notificationCycle312;if(cycle&&same(cycle.yearId,scope.current)&&!source&&(!n.createdAt||time(n.createdAt)<time(cycle.startedAt)))return false;
 return true;
}
function audit(db,user,action,ids,yearId,at,summary){db.v12=db.v12||{};db.v12.operationLedger=rows(db.v12,'operationLedger');const row={id:'NOTIFY312-'+action+'-'+at+'-'+String(user?.id||''),kind:'notificationLifecycle312',action,table:'v12.notifications',recordId:yearId||'',userId:user?.id||'',at,after:summary||{yearId:yearId||'',notificationIds:ids,count:ids.length}};db.v12.operationLedger.push(row);return row;}
function removeRows(db,user,predicate,reason,at){const removed=[];for(const [prefix,list]of [['n:',rows(db.v12,'notifications')],['a:',rows(db,'announcements')]])for(const n of list){if(n.deletedAt||system(n)||prefix==='a:'&&/واجب/.test(n.type||'')||!predicate(n))continue;Object.assign(n,{deletedAt:at,deletedBy:user?.id||'',deletedReason:reason,updatedAt:at});removed.push(prefix+n.id);}return removed;}
function beginYear(db,user,yearId){
 if(!admin(user))throw Error('بداية إشعارات السنة متاحة للإدارة المخولة فقط.');
 const year=rows(db,'years').find(y=>same(y.id,yearId));if(!year)throw Error('السنة غير موجودة.');const prior=rows(db,'years').find(y=>same(y.id,current(db)));if(year.start&&prior?.start&&year.start<prior.start)return{removed:0,created:false};if(year.notificationStartedAt312){db.settings.notificationCycle312={yearId:String(yearId),startedAt:year.notificationStartedAt312};return{removed:0,created:false};}
 const at=new Date().toISOString(),scope=context(db),ids=removeRows(db,user,n=>!system(n)&&!same(recordYear(db,n,scope),yearId),'بداية السنة '+String(year.name||yearId),at);
 year.notificationStartedAt312=at;db.settings=db.settings||{};db.settings.notificationCycle312={yearId:String(yearId),startedAt:at};db.v12=db.v12||{};db.v12.notifications=rows(db.v12,'notifications');
 const id='YEAR-OPEN312-'+yearId,recipients=rows(db,'users').filter(u=>u.active!==false&&!u.deletedAt&&!same(u.id,user?.id)).map(u=>u.id);
 if(!db.v12.notifications.some(n=>same(n.id,id)))db.v12.notifications.push({id,yearId,sourceType:'yearOpened312',sourceId:yearId,title:'بداية السنة الدراسية '+String(year.name||yearId),body:'بدأت سنة دراسية جديدة. تعرض الشاشات عملياتها والأرصدة المرحّلة إليها فقط.',message:'بداية سنة دراسية جديدة',createdAt:at,createdBy:user?.id||'',recipients,active:true,sound:true});
 audit(db,user,'beginYear',ids,String(yearId),at);return{removed:ids.length,created:true};
}
function clearAll(db,user,options={}){
 if(!admin(user))throw Error('حذف إشعارات المدرسة متاح للإدارة المخولة فقط.');
 const hadSettings=Object.hasOwn(db,'settings'),settings=db.settings||{},hadCutoff=Object.hasOwn(settings,'notificationClearedBefore312'),priorCutoff=settings.notificationClearedBefore312;
 // A monotonic cutoff cannot reveal previously cleared notices after a clock
 // correction. The ordinary case changes one scalar and one compact audit row.
 const at=new Date(Math.max(Date.now(),time(priorCutoff)+1)).toISOString(),future=[],yearId=current(db),reason='حذف جميع الإشعارات بواسطة الإدارة';
 let count=0;
 for(const [prefix,list]of [['n:',rows(db.v12,'notifications')],['a:',rows(db,'announcements')]])for(const n of list){
  if(!n||n.deletedAt||system(n)||prefix==='a:'&&/واجب/.test(n.type||'')||priorCutoff&&(!n.createdAt||time(n.createdAt)<=time(priorCutoff)))continue;
  count++;
  // Preserve the existing treatment of future-dated notices without letting
  // their timestamps move the cutoff over notices arriving during this save.
  if(time(n.createdAt)>time(at))future.push({row:n,id:prefix+n.id,before:Object.fromEntries(['deletedAt','deletedBy','deletedReason','updatedAt'].map(key=>[key,{exists:Object.hasOwn(n,key),value:n[key]}]))});
 }
 const written={deletedAt:at,deletedBy:user?.id||'',deletedReason:reason,updatedAt:at},hadLedger=Object.hasOwn(db.v12||{},'operationLedger');let entry=null,ledger=null,rolledBack=false;
 const rollback=()=>{
  if(rolledBack)return;rolledBack=true;
  if(db.settings===settings&&settings.notificationClearedBefore312===at){if(hadCutoff)settings.notificationClearedBefore312=priorCutoff;else delete settings.notificationClearedBefore312;if(!hadSettings&&!Object.keys(settings).length)delete db.settings;}
  for(const item of future)if(Object.entries(written).every(([key,value])=>item.row[key]===value))for(const [key,old]of Object.entries(item.before))if(old.exists)item.row[key]=old.value;else delete item.row[key];
  if(entry&&Array.isArray(ledger)){const index=ledger.indexOf(entry);if(index>=0)ledger.splice(index,1);if(!hadLedger&&db.v12?.operationLedger===ledger&&!ledger.length)delete db.v12.operationLedger;}
 };
 options.captureRollback?.(rollback);
 db.settings=settings;settings.notificationClearedBefore312=at;
 for(const item of future)Object.assign(item.row,written);
 entry=audit(db,user,'clearAll',[],yearId,at,{yearId:yearId||'',mode:'cutoff461',cutoff:at,count,futureNotificationIds:future.map(item=>item.id)});ledger=db.v12.operationLedger;
 return count;
}
// A school-wide clear is an administrative action. Bind its cutoff and any
// exceptional row tombstones to the same append-only audit. The compact
// count describes notices known on that device, not later server arrivals.
function validateClear461(input){
 const before=input.before||{},after=input.after||{},actor=input.actor,prior=before.settings?.notificationClearedBefore312,cutoff=after.settings?.notificationClearedBefore312;
 const oldLedger=rows(before.v12,'operationLedger'),ledger=rows(after.v12,'operationLedger');
 const D=typeof module==='object'&&module.exports?require('./operation-delta250.js'):globalThis.SchoolDelta250;
 // Identical history cannot contain a new/edited clear command. Compare the
 // complete images (including native page fingerprints), not a claimed delta.
 if(prior===cutoff&&D.equal(oldLedger,ledger))return false;
 const oldIds=new Set(oldLedger.map(r=>String(r.id))),isClear=r=>r?.kind==='notificationLifecycle312'&&r.action==='clearAll',added=ledger.filter(r=>isClear(r)&&!oldIds.has(String(r.id)));
 const equal=D.operationEqual,newLedger=new Map(ledger.map(row=>[String(row.id),row])),changedHistory=oldLedger.filter(isClear).some(old=>!equal(newLedger.get(String(old.id)),old));
 if(prior===cutoff&&!added.length&&!changedHistory)return false;
 if(!admin(actor)||actor.branchId&&!actor.isFullAdmin&&!systemAdministrator(actor))throw Error('حذف إشعارات المدرسة متاح لمدير النظام المخول فقط.');
 if(typeof cutoff!=='string'||!Number.isFinite(Date.parse(cutoff))||new Date(cutoff).toISOString()!==cutoff)throw Error('تاريخ مسح الإشعارات غير صالح.');
 for(const old of oldLedger.filter(isClear))if(!equal(newLedger.get(String(old.id)),old))throw Error('سجل مسح الإشعارات السابق غير قابل للتغيير.');
 if(added.length!==1)throw Error('مسح الإشعارات يحتاج سجل تدقيق واحدًا مطابقًا.');
 const audit=added[0],summary=audit.after||{},yearId=current(before),compact=summary.mode==='cutoff461';
 if(audit.id!=='NOTIFY312-clearAll-'+cutoff+'-'+String(actor.id||'')||audit.at!==cutoff||!same(audit.userId,actor.id)||audit.table!=='v12.notifications'||String(audit.recordId||'')!==yearId||String(summary.yearId||'')!==yearId)throw Error('سجل مسح الإشعارات لا يطابق المدير أو السنة أو التاريخ.');
 if(compact&&(summary.cutoff!==cutoff||prior&&time(cutoff)<time(prior))||!compact&&summary.mode!==undefined)throw Error('نطاق مسح الإشعارات لا يطابق سجل التدقيق.');
 const ids=compact?summary.futureNotificationIds:summary.notificationIds;
 if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!/^([na]):.+$/.test(id))||new Set(ids).size!==ids.length||!Number.isSafeInteger(summary.count)||summary.count<ids.length||!compact&&summary.count!==ids.length)throw Error('قائمة مسح الإشعارات أو عددها غير صالح.');
 const selected=new Set(ids),found=new Set(),reason='حذف جميع الإشعارات بواسطة الإدارة';
 for(const [prefix,key]of [['n:','notifications'],['a:','announcements']]){
  const original=prefix==='n:'?rows(before.v12,key):rows(before,key),actual=prefix==='n:'?rows(after.v12,key):rows(after,key);
  const expected=original.map(row=>{
   const id=prefix+row.id;if(!selected.has(id))return row;
   if(found.has(id)||row.deletedAt||system(row)||prefix==='a:'&&/واجب/.test(row.type||'')||compact&&time(row.createdAt)<=time(cutoff))throw Error('استثناء مسح الإشعارات لا يطابق إشعارًا مسموحًا.');
   found.add(id);return {...row,deletedAt:cutoff,deletedBy:actor.id,deletedReason:reason,updatedAt:cutoff};
  });
  if(!equal(expected,actual))throw Error('تغييرات الإشعارات لا تطابق المسح الموثق.');
 }
 if(found.size!==selected.size)throw Error('يوجد إشعار غير موجود ضمن سجل المسح.');
 return true;
}
function mayReceive(d,u,root){
 if(!u||u.id==null||u.active===false||u.deletedAt||['deleted','disabled'].includes(String(u.accountStatus||'').trim().toLowerCase())||Date.parse(u.blockedUntil||'')>Date.now())return false;
 const C=root.SchoolPortalCore;
 const alias=u.v12Permissions||u.permissionsV1393T||{},R=root.SchoolRolePermissions292Core,W=root.SchoolWorkspaceCore,E=root.SchoolErpCore;
 if(alias.notifications?.view===false||u.roleTemplateActive===false)return false;
 if(C.isPortal(u))return (C.can(d,u,'notifications','view'));
 const template=R?.template(d,u.role,true);
 if(template)return (template.active!==false&&!template.deletedAt&&template.accountStatus!=='deleted'&&R.can(d,u,'notifications','view'));
 if(String(u.role||'').startsWith('role250'))return false;
 if(u.roleTemplateActive===true&&!R?.actionAllowed(u.roleTemplatePermissions,'notifications','view'))return false;
 // The existing native client permits legacy office accounts by default;
 // E.can does not define a notifications module for these legacy roles.
 return (!!(W?.admin(u)||E?.admin(u)||E?.office(u)||W?.role(u)==='floorsupervisor'));
}
return{mayReceive,context,recordYear,visible,beginYear,clearAll,validateClear461,system};
});
