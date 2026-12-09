(function(root,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolGradeWorkflowCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const same=(a,b)=>String(a??'')===String(b??''),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],clone=x=>JSON.parse(JSON.stringify(x));
const core=(name,file)=>typeof module==='object'&&module.exports?require('./'+file+'.js'):globalThis[name],policyCore=()=>core('SchoolGradePolicyCore','grade-policy-core');
// Only a synchronous view may reuse these indexes. Mutation/validation callers
// outside the view keep reading the live arrays; no index survives a repaint.
let readScope381=null;
function withReadScope381(d,callback){
 if(readScope381?.db===d)return callback();
 const previous=readScope381;readScope381={db:d,indexes:new WeakMap()};
 try{return callback();}finally{readScope381=previous;}
}
function readCandidates381(d,path,g,reverse=false){
 const source=path.split('.').reduce((value,key)=>value?.[key],d),list=Array.isArray(source)?source:[];
 if(readScope381?.db!==d)return list;
 const field=['studentId','subjectId','classId','yearId'].find(k=>reverse?!!g?.[k]:g?.[k]!=null&&String(g[k])!=='');
 if(!field)return list;
 let fields=readScope381.indexes.get(list);if(!fields){fields=new Map();readScope381.indexes.set(list,fields);}
 let index=fields.get(field);
 if(!index){index={values:new Map(),wildcards:[],invalid:false};list.forEach((row,ordinal)=>{
  if(!row||typeof row!=='object'){index.invalid=true;return;}
  const value=row[field],key=String(value??''),item={row,ordinal};
  if(!index.values.has(key))index.values.set(key,[]);index.values.get(key).push(item);
  if(!value)index.wildcards.push(item);
 });fields.set(field,index);}
 if(index.invalid)return list;
 const exact=index.values.get(String(g[field]??''))||[];
 // matches() treats falsy fields on its first argument as wildcards, including
 // legacy numeric zero. Reverse queries constrain the grade record instead.
 const found=reverse?exact:[...new Set([...exact,...index.wildcards])];
 return found.slice().sort((a,b)=>a.ordinal-b.ordinal).map(item=>item.row);
}
const auditScopes371=new WeakMap();
function withAuditScope371(d,callback){d.v12=d.v12||{};const ledger=d.v12.operationLedger=rows(d.v12,'operationLedger');if(auditScopes371.has(ledger))return callback();auditScopes371.set(ledger,new Set(ledger.map(x=>x.id)));try{return callback();}finally{auditScopes371.delete(ledger);}}
function matches(x,g){return (!x.studentId||same(x.studentId,g.studentId))&&(!x.yearId||same(x.yearId,g.yearId))&&(!x.classId||same(x.classId,g.classId))&&(!x.subjectId||same(x.subjectId,g.subjectId))&&(!x.term||x.term===g.term)&&(!x.mode||!g.mode||x.mode===g.mode)&&(!x.month||x.month===(g.mode==='term'?'':g.month));}
function scope(x,g){return ['yearId','classId','subjectId','studentId','term','mode'].every(k=>same(x[k],g[k]))&&same(x.month||'',g.mode==='term'?'':g.month||'');}
function signature(x){return ['id','status','locked','closed','finalized','submittedAt','closedAt','finalizedAt','updatedAt'].map(k=>typeof x[k]==='boolean'?(x[k]?'1':'0'):String(x[k]??'')).join('|');}
const modern=x=>Number(x?.workflowVersion326)===1,modeOf=g=>g.mode||(g.month?'monthly':'term');
function latest(d,g){const mode=modeOf(g);return readCandidates381(d,'v12.gradeSubmissions',g).filter(x=>modern(x)&&matches(x,{...g,mode})).sort((a,b)=>Number(b.workflowRevision326||0)-Number(a.workflowRevision326||0)||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))[0]||null;}
function legacyLocks(d,g){const mode=modeOf(g);return readCandidates381(d,mode==='monthly'?'monthlyAssessments':'grades',g,true).filter(x=>!modern(x)&&x.active!==false&&!x.deletedAt&&matches(g,{...x,mode})&&(x.approved===true||x.published===true||['approved','published','معتمد','منشور'].includes(x.status))&&!latest(d,{...x,mode})).map(x=>({...x,mode,locked:true}));}
function locks(d,g){return readCandidates381(d,'termStates',g).concat(readCandidates381(d,'v12.gradeSubmissions',g)).filter(x=>matches(x,g)&&(x.locked||x.closed||x.finalized||['closed','approved','published','submitted','under_review','مرحل','معتمد','مغلق'].includes(x.status))).concat(legacyLocks(d,g));}
function locked(d,g){const list=locks(d,g);if(!list.length)return false;const signatures=list.map(signature).sort();return !readCandidates381(d,'v12.gradeReopenGrants',g).some(x=>scope({...x,studentId:x.studentId||g.studentId},g)&&x.active!==false&&JSON.stringify(x.lockSignatures)===JSON.stringify(signatures));}
function reopenRestricted503(d,g){return locks(d,g).some(r=>r.active!==false&&!r.deletedAt&&(r.approved===true||r.published===true||['approved','published','معتمد','منشور'].includes(String(r.status||''))));}
function assertRequestReopen503(d,g){if(reopenRestricted503(d,g))throw Error('هذه الدرجات معتمدة أو منشورة؛ لا يُسمح بطلب إعادة فتحها.');if(!locked(d,g))throw Error('هذه الدرجات مفتوحة بالفعل.');return true;}
function administrator(u){const role=String(u?.role||'').replace(/[\s_-]/g,'').toLowerCase();return !!u&&u.active!==false&&!u.deletedAt&&(u.isFullAdmin===true||String(u.username||'').toLowerCase()==='admin'||['admin','manager','schoolmanager','viceprincipal','deputy','assistantmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه','وكيل','وكيلالمدرسة','وكيلالمدرسه','نائبمدير','نائبمديرالمدرسة','نائبمديرالمدرسه'].includes(role));}
const permissions={view:'view',start_review:'edit',approve:'approve',return:'reject',publish:'post',reopen:'reopen'},responsibility={start_review:'reviewUserId',return:'reviewUserId',approve:'approvalUserId',publish:'publishUserId'};
function can(d,u,g,action){const P=policyCore();if(!u?.id||u.active===false||u.deletedAt||!same(g?.yearId,d.settings?.academicYearId)||P.closed(d,g.yearId))return false;if(!permissions[action])return false;if(administrator(u))return true;const R=core('SchoolRolePermissions292Core','role-permissions292-core'),E=core('SchoolErpCore','erp-core'),permitted=a=>R?.template?.(d,u.role,true)?R.can(d,u,'grades',a,{record:g}):E?.can(d,u,'grades',a);if(!permitted('view')||!permitted(permissions[action])||R?.recordAllowed&&!R.recordAllowed(d,u,g,{module:'grades'}))return false;const branch=String(u.branchId||''),recordBranch=R?.recordBranch?.(d,g)||'';if(branch&&branch!==recordBranch)return false;const owner=P.policy(d,g.yearId,g).responsibilities?.[responsibility[action]];return !owner||same(owner,u.id);}
function gradeRecord(d,r){const mode=modeOf(r),table=mode==='monthly'?'monthlyAssessments':'grades';return readCandidates381(d,table,r,true).filter(g=>g.active!==false&&!g.deletedAt&&matches(r,{...g,mode})).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))[0]||null;}
function complete(d,g){if(!g?.studentId||!['monthly','term'].includes(modeOf(g)))throw Error('حدد طالباً وفترة صحيحة لدورة الدرجات.');const record=gradeRecord(d,g);if(!record)throw Error('سجل الدرجات المرتبط غير موجود.');const P=policyCore(),p=P.policy(d,g.yearId,g),mode=modeOf(g);P.assertWritable(d,g);if(mode==='term'&&P.examPending?.(record,'term'))throw Error('حالة الاختبار غير مكتملة؛ سجل الاختبار قبل إرسال النتيجة.');if(p.strictWorkflow){if(mode==='monthly'&&P.monthlyTotal(record,p)===null)throw Error('السجل الشهري غير مكتمل أو خارج حدود السياسة.');if(mode==='term'&&!P.termParts(d,record).complete)throw Error('نتيجة الفصل غير مكتملة أو متابعتها الشهرية غير معتمدة.');}else{const limits={homework:['homeworkMax',10],monitoring:['monitoringMax',5],attendanceScore:['attendanceMax',5],monthlyTest:['monthlyTestMax',10]};if(mode==='term')limits.termExam=['termExamMax',20];for(const [key,[setting,fallback]]of Object.entries(limits)){const n=P.num(record[key]),max=Number(d.settings?.[setting]??fallback);if(n===null||n<0||n>max)throw Error('مكون مطلوب ناقص أو خارج النطاق: '+key);}}return record;}
function state(row){if(!row)return null;return Object.fromEntries(['status','locked','published','workflowVersion326','workflowRevision326','submittedAt','reviewedAt','reviewedBy','approvedAt','approvedBy','publishedAt','publishedBy','returnedAt','returnedBy','returnReason'].filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]]));}
function audit(d,row,actor,action,before,at,reason=''){d.v12=d.v12||{};d.v12.operationLedger=rows(d.v12,'operationLedger');const id='GRADE-WORKFLOW326-'+row.id+'-'+Number(row.workflowRevision326||0)+'-'+action,index=auditScopes371.get(d.v12.operationLedger);if(index?index.has(id):d.v12.operationLedger.some(x=>x.id===id))return;d.v12.operationLedger.push({...Object.fromEntries(['yearId','classId','subjectId','studentId','term','month','mode'].map(k=>[k,row[k]])),id,operationId:id,recordId:row.id,table:'v12.gradeSubmissions',kind:'gradeWorkflow326',action,userId:actor.id,userName:actor.fullName||actor.name||actor.username||'',at,reason,before,after:state(row)});index?.add(id);}
function transfer(d,g,actor,input={}){const C=core('SchoolPortalCore','portal-core'),mode=modeOf(g),target={...g,mode};if(!actor?.id||actor.active===false||actor.deletedAt||C.profileRole(actor)!=='teacher'||!C.can(d,actor,'grades','edit')||!same(g.yearId,d.settings?.academicYearId))throw Error('إرسال الدرجات خارج صلاحيات المعلم أو السنة النشطة.');const record=complete(d,target);C.gradeCheck(d,actor,{...record,...target});if(locked(d,target))throw Error('الدرجات مقفلة؛ اطلب إعادة فتحها أولاً.');const at=input.at||new Date().toISOString();d.v12=d.v12||{};const old=rows(d.v12,'gradeSubmissions').find(x=>scope(x,target)),before=state(old),row={...Object.fromEntries(['yearId','classId','subjectId','studentId','term'].map(k=>[k,g[k]])),mode,month:mode==='monthly'?g.month||'':'',id:old?.id||input.id||'GRADE-SUBMIT-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),createdAt:old?.createdAt||at,by:actor.id,byName:actor.fullName||actor.name||actor.username||'',workflowVersion326:1,workflowRevision326:Number(old?.workflowRevision326||0)+1,status:'submitted',locked:true,published:false,teacherTransfer:false,approvalSource:'control_workflow326',submittedAt:at,updatedAt:at};d.v12.gradeSubmissions=rows(d.v12,'gradeSubmissions').filter(x=>!scope(x,target)).concat(row);d.v12.gradeReopenGrants=rows(d.v12,'gradeReopenGrants').filter(x=>!scope(x,target));Object.assign(record,{workflowVersion326:1,draftLocal:false,draftOwnerId:''});audit(d,row,actor,'submit',before,at);return row;}
function transition(d,r,actor,action,reason='',input={}){const target={start_review:'under_review',approve:'approved',return:'returned',publish:'published'}[action],allowed={submitted:['under_review','returned'],under_review:['approved','returned'],approved:['published']};if(!modern(r)||!target||!allowed[r.status]?.includes(target))throw Error('انتقال دورة الدرجات غير صالح؛ اتبع التدقيق ثم الاعتماد ثم النشر.');const live=rows(d.v12,'gradeSubmissions').find(x=>same(x.id,r.id));if(live!==r)throw Error('تغيّرت دورة الدرجات؛ افتح السجل الحالي.');if(!can(d,actor,r,action))throw Error('الإجراء خارج صلاحياتك أو نطاق الدرجات.');if(['approved','published'].includes(target))complete(d,r);const note=String(reason||'').trim();if(target==='returned'&&(Array.from(note).length<3||Array.from(note).length>1000))throw Error('سبب إعادة الدرجات مطلوب من3 إلى1000حرف.');const before=state(r),at=input.at||new Date().toISOString(),prefix={under_review:'reviewed',approved:'approved',published:'published',returned:'returned'}[target];Object.assign(r,{status:target,locked:target!=='returned',published:target==='published',updatedAt:at,[prefix+'At']:at,[prefix+'By']:actor.id,[prefix+'ByName']:actor.fullName||actor.name||actor.username||''});if(target==='returned'){r.returnReason=note;d.v12.gradeReopenGrants=rows(d.v12,'gradeReopenGrants').filter(x=>!scope(x,r));}audit(d,r,actor,action,before,at,note);return r;}
function review(d,r,actor,accept,reason=''){return transition(d,r,actor,accept?'approve':'return',reason);}
function approveImported387(d,g,actor,input={}){
 const role=String(actor?.role||'').replace(/[\s_-]/g,'').toLowerCase();
 if(!actor?.id||actor.active===false||actor.deletedAt||!(actor.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(role)))throw Error('اعتماد الدرجات المستوردة متاح لمدير المدرسة المخول فقط.');
 const target={...g,mode:modeOf(g)},record=gradeRecord(d,target),P=policyCore();
 const cls=rows(d,'classes').find(c=>same(c.id,g.classId)),student=rows(d,'students').find(s=>same(s.id,g.studentId)),branch=cls?.branchId||student?.branchId||'';
 if(actor.branchId&&!actor.isFullAdmin&&!same(actor.branchId,branch))throw Error('مسودة الدرجات خارج فرع المدير المخول.');
 if(record!==g||record.importSource332!=='excel'||record.draftLocal||record.draftOwnerId)throw Error('اختر مسودة مستوردة من إدارة المدرسة؛ طلبات المعلمين تتبع التدقيق المعتاد.');
 if(record.approved||record.published||['approved','published','معتمد','منشور'].includes(String(record.status||'')))throw Error('هذه درجات معتمدة أو منشورة؛ لا يعاد اعتمادها من الاستيراد.');
 if(rows(d,target.mode==='monthly'?'monthlyAssessments':'grades').filter(r=>r.active!==false&&!r.deletedAt&&scope({...r,mode:target.mode},target)).length!==1)throw Error('سجل الطالب والمادة والفترة مكرر؛ صحح الاستيراد قبل الاعتماد.');
 P.assertWritable(d,target);if(latest(d,target)||locked(d,target))throw Error('توجد دورة أو درجات مقفلة لهذا السجل؛ لم تتغير الدرجات المعتمدة.');
 complete(d,target);const C=core('SchoolPortalCore','portal-core'),assigned=new Set(rows(d,'classSubjects').concat(rows(d,'teacherClassAssignments')).filter(a=>a.active!==false&&!a.deletedAt&&same(a.classId,g.classId)&&(!a.subjectId||same(a.subjectId,g.subjectId))&&(!a.yearId&&!a.academicYearId||same(a.yearId||a.academicYearId,g.yearId))).map(a=>String(a.staffId||a.teacherId||a.employeeId||'')).filter(Boolean));if(!assigned.size&&g.staffId)assigned.add(String(g.staffId));
 const teachers=rows(d,'users').filter(u=>u.active!==false&&!u.deletedAt&&['staffId','teacherId','employeeId'].some(k=>u[k]!=null&&assigned.has(String(u[k])))&&C.profileRole(u)==='teacher');
 if(teachers.length>1)throw Error('يوجد أكثر من حساب معلم مرتبط بالسجل؛ راجع الحسابات قبل الاعتماد.');
 const owner=teachers[0]||actor,at=input.at||new Date().toISOString(),id=input.id||'GRADE-IMPORT387-'+Date.now()+'-'+Math.random().toString(36).slice(2,10);
 if(!Number.isFinite(Date.parse(at))||rows(d.v12,'gradeSubmissions').some(r=>same(r.id,id)))throw Error('هوية اعتماد الاستيراد أو وقته غير صالح.');
 const row={...Object.fromEntries(['yearId','classId','subjectId','studentId','term'].map(k=>[k,g[k]])),id,mode:target.mode,month:target.mode==='monthly'?g.month||'':'',createdAt:at,by:owner.id,byName:owner.fullName||owner.name||owner.username||'',workflowVersion326:1,workflowRevision326:1,status:'approved',locked:true,published:false,teacherTransfer:false,approvalSource:'manager_import387',importedBy387:actor.id,importedAt387:at,approvedAt:at,approvedBy:actor.id,approvedByName:actor.fullName||actor.name||actor.username||'',updatedAt:at};
 if(input.batchId){if(!/^GW336-IMPORT387-[a-zA-Z0-9-]{5,80}$/.test(input.batchId))throw Error('معرف دفعة اعتماد الاستيراد غير صالح.');row.approvedBatchId336=input.batchId;}
 d.v12=d.v12||{};d.v12.gradeSubmissions=rows(d.v12,'gradeSubmissions').concat(row);
 Object.assign(record,{workflowVersion326:1,draftLocal:false,draftOwnerId:''});
 audit(d,row,actor,'import_approve387',null,at,'اعتماد مدير المدرسة لدرجات مستوردة بعد التحقق من مكوناتها');return row;
}
function batchSnapshot333(r){return {...Object.fromEntries(['id','yearId','classId','subjectId','studentId','term','mode','month','status','workflowVersion326','workflowRevision326','updatedAt','active','deletedAt'].map(k=>[k,r[k]??null]))};}
// Prepare imported approvals on private copies. Live arrays and existing audits
// remain untouched until the interface verifies its save/session boundary.
async function prepareImportedBatch390(d,actor,selection,input={}){
 if(!Array.isArray(selection)||!selection.length||selection.length>10000)throw Error('حدد من1 إلى10000 سجل؛ استخدم الفلاتر لتقسيم المدارس الكبيرة.');
 const chosen=new Set(),copies=new Map();for(const g of selection){const table=modeOf(g)==='monthly'?'monthlyAssessments':'grades',key=table+'|'+String(g.id);if(chosen.has(key)||!g.id||!g.studentId)throw Error('هوية سجل مستورد مكررة أو غير صالحة.');chosen.add(key);copies.set(key,{...g});}
 // Resolve account roles once for this private preparation. Reject teacher
 // ownership changes during a yield before returning a plan, so this list cannot
 // hide a newly assigned or duplicate teacher account.
 const C=core('SchoolPortalCore','portal-core'),teachers=()=>rows(d,'users').filter(u=>C.profileRole(u)==='teacher'),accountSignature=users=>JSON.stringify(users.map(u=>[u.id,u.active!==false,!!u.deletedAt,u.staffId,u.teacherId,u.employeeId,u.fullName||u.name||u.username||''])),teacherAccounts=teachers(),accountsBefore=accountSignature(teacherAccounts);
 const shadow={...d,users:teacherAccounts,v12:{...d.v12,gradeSubmissions:rows(d.v12,'gradeSubmissions').slice(),operationLedger:rows(d.v12,'operationLedger').slice()}},indexes=[],recordCounts=new Map();
 for(const table of ['monthlyAssessments','grades'])shadow[table]=rows(d,table).map(g=>{const key=table+'|'+String(g.id);if(chosen.has(key))recordCounts.set(key,(recordCounts.get(key)||0)+1);return copies.get(key)||g;});
 if([...chosen].some(key=>recordCounts.get(key)!==1))throw Error('سجل مستورد مكرر أو مفقود؛ حدّث القائمة.');
 for(const [table,parent]of [['monthlyAssessments',shadow],['grades',shadow],['termStates',shadow],['gradeSubmissions',shadow.v12],['gradeReopenGrants',shadow.v12]]){const map=new Map(),general=[];rows(parent,table).forEach((row,order)=>{const item={row,order};if(!row.studentId)general.push(item);else{const id=String(row.studentId);if(!map.has(id))map.set(id,[]);map.get(id).push(item);}});indexes.push({table,map,general});}
 const students=new Map(),views=new Map(),newCycles=[],cycleIds=new Set(rows(d.v12,'gradeSubmissions').map(r=>String(r.id)));for(const s of rows(d,'students')){const id=String(s.id);if(!students.has(id))students.set(id,[]);students.get(id).push(s);}
 const viewOf=g=>{const id=String(g.studentId);if(!views.has(id)){const view={...shadow,students:students.get(id)||[],v12:{...shadow.v12}};for(const {table,map,general}of indexes)(['gradeSubmissions','gradeReopenGrants'].includes(table)?view.v12:view)[table]=general.concat(map.get(id)||[]).sort((a,b)=>a.order-b.order).map(x=>x.row);views.set(id,view);}return views.get(id);};
 const ordered=[...copies.values()].sort((a,b)=>(modeOf(a)==='monthly'?0:1)-(modeOf(b)==='monthly'?0:1)),ledger=shadow.v12.operationLedger,P=policyCore(),at=input.at||new Date().toISOString();auditScopes371.set(ledger,new Set(ledger.map(x=>x.id)));
 try{for(let n=0;n<ordered.length;){const stop=Math.min(n+12,ordered.length);while(n<stop){if(input.cancelled?.())throw Error('تغيرت الشاشة أو الجلسة قبل الاعتماد.');const g=ordered[n++],view=viewOf(g),id=input.id?.()||'GRADE-IMPORT387-'+Date.now()+'-'+Math.random().toString(36).slice(2,12);if(cycleIds.has(String(id)))throw Error('هوية اعتماد الاستيراد مكررة.');cycleIds.add(String(id));const row=P.withPolicyScope371(view,()=>approveImported387(view,g,actor,{id,batchId:input.batchId,at}));newCycles.push(row);}input.progress?.(n,ordered.length);if(n<ordered.length)await (input.yieldUi?.()||new Promise(r=>setTimeout(r,0)));}
 }finally{auditScopes371.delete(ledger);}
 if(accountSignature(teachers())!==accountsBefore)throw Error('تغيرت حسابات المستخدمين أثناء تجهيز الاعتماد؛ أعد مراجعة الدفعة.');
 shadow.v12.gradeSubmissions=rows(d.v12,'gradeSubmissions').concat(newCycles);return {monthlyAssessments:shadow.monthlyAssessments,grades:shadow.grades,v12:shadow.v12,count:ordered.length};
}
// The synchronous API and the yielding UI use the same validation and replay.
// Only private workflow rows and a private audit array are changed while a plan
// is prepared; yielding never exposes a partially approved live school.
function* batchSteps404(d,actor,selection,action,filter={},input={}){
 if(!['start_review','approve'].includes(action)&&!(action==='publish'&&input.publishBatch336===true))throw Error('الإجراء الجماعي متاح للتدقيق والاعتماد فقط.');
 if(!Array.isArray(selection)||!selection.length||selection.length>10000)throw Error('حدد من1 إلى10000 سجل؛ ضيق النطاق بالشعبة والفترة عند الحاجة.');
 const source=rows(d.v12,'gradeSubmissions'),byId=new Map(),chosen=new Set();let scanned=0;
 for(const r of source){const id=String(r.id);if(!byId.has(id))byId.set(id,[]);byId.get(id).push(r);if(++scanned%512===0)yield {phase:'prepare',done:0,total:selection.length};}
 const originals=[];
 for(const expected of selection){const id=String(expected.id),list=byId.get(id)||[];if(chosen.has(id)||list.length!==1)throw Error('سجل مكرر أو مفقود في الاختيار؛ حدّث القائمة.');chosen.add(id);const r=list[0];if(JSON.stringify(batchSnapshot333(r))!==JSON.stringify(expected))throw Error('تغيرت حالة سجل محدد؛ حدّث الاختيار قبل الاعتماد.');if(!modern(r)||r.active===false||r.deletedAt||!same(r.yearId,d.settings?.academicYearId)||Object.entries(filter).some(([k,v])=>v!==''&&v!=null&&!same(r[k],v)))throw Error('السجل خارج السنة أو نطاق الاختيار الحالي.');originals.push(r);if(originals.length%512===0)yield {phase:'prepare',done:0,total:selection.length};}
 const copies=new Map();for(const r of originals){copies.set(String(r.id),clone(r));if(copies.size%512===0)yield {phase:'prepare',done:0,total:selection.length};}
 const shadow={...d,v12:{...d.v12,gradeSubmissions:source.map(r=>copies.get(String(r.id))||r),operationLedger:rows(d.v12,'operationLedger').slice()}},indexes=[];
 for(const [table,parent]of [['monthlyAssessments',shadow],['grades',shadow],['termStates',shadow],['gradeSubmissions',shadow.v12],['gradeReopenGrants',shadow.v12]]){
  const map=new Map(),general=[];let index=0;
  for(const row of rows(parent,table)){const entry={row,index:index++};if(!row.studentId)general.push(entry);else{const id=String(row.studentId);if(!map.has(id))map.set(id,[]);map.get(id).push(entry);}if(index%512===0)yield {phase:'prepare',done:0,total:selection.length};}indexes.push({table,map,general});
 }
 const views=new Map(),viewOf=r=>{const id=String(r.studentId);if(!views.has(id)){const view={...shadow,v12:{...shadow.v12}};for(const {table,map,general}of indexes)(['gradeSubmissions','gradeReopenGrants'].includes(table)?view.v12:view)[table]=general.concat(map.get(id)||[]).sort((a,b)=>a.index-b.index).map(x=>x.row);views.set(id,view);}return views.get(id);};
 const ordered=[...copies.values()].sort((a,b)=>(modeOf(a)==='monthly'?0:1)-(modeOf(b)==='monthly'?0:1)||String(a.month||'').localeCompare(String(b.month||''))),at=input.at||new Date().toISOString(),ledger=shadow.v12.operationLedger,auditIds=new Set();
 scanned=0;for(const row of ledger){auditIds.add(row.id);if(++scanned%1024===0)yield {phase:'prepare',done:0,total:ordered.length};}
 auditScopes371.set(ledger,auditIds);
 try{let done=0;for(const r of ordered){
  if(input.cancelled?.())throw Error('تغيرت الشاشة أو الجلسة؛ أعد معاينة الدفعة.');
  try{const view=viewOf(r),exact={v12:{gradeSubmissions:rows(view.v12,'gradeSubmissions').filter(x=>scope(x,r))}};if(latest(exact,r)!==r)throw Error('السجل ليس آخر دورة مرسلة لهذا النطاق.');if(rows(view,'termStates').some(x=>matches(x,r)&&(x.locked||x.closed||x.finalized)))throw Error('الفترة مقفلة؛ اطلب إعادة فتحها قبل التدقيق أو الاعتماد.');transition(view,r,actor,action,'',{at});if(input.batchId336){const prefix={start_review:'reviewed',approve:'approved',publish:'published'}[action];r[prefix+'BatchId336']=input.batchId336;}}
  catch(error){throw Error('تعذر '+(action==='publish'?'نشر':action==='approve'?'اعتماد':'بدء تدقيق')+' سجل الطالب '+r.studentId+'، المادة '+r.subjectId+': '+error.message);}
  if(++done%32===0)yield {phase:'validate',done,total:ordered.length};
 }}finally{auditScopes371.delete(ledger);}
 const priorCount=rows(d.v12,'operationLedger').length,sourceOrder=new Map(source.map((r,index)=>[String(r.id),index])),orderedLedger=ledger.slice(0,priorCount).concat(ledger.slice(priorCount).sort((a,b)=>sourceOrder.get(String(a.recordId))-sourceOrder.get(String(b.recordId))));
 return {originals,copies,ledger:orderedLedger,count:originals.length,students:new Set(originals.map(r=>String(r.studentId))).size,subjects:new Set(originals.map(r=>String(r.subjectId))).size};
}
function batchPlan333(d,actor,selection,action,filter={},input={}){const steps=batchSteps404(d,actor,selection,action,filter,input);try{for(;;){const step=steps.next();if(step.done)return step.value;}}finally{steps.return();}}
async function prepareBatch404(d,actor,selection,action,filter={},input={}){
 const steps=batchSteps404(d,actor,selection,action,filter,{...input,publishBatch336:true}),P=policyCore();
 try{for(;;){if(input.cancelled?.())throw Error('تغيرت الشاشة أو الجلسة؛ أعد معاينة الدفعة.');const step=P.withPolicyScope371(d,()=>steps.next());if(step.done)return step.value;input.progress?.(step.value);await (input.yieldUi?.()||new Promise(r=>setTimeout(r,0)));}}
 finally{steps.return();}
}
// Build a teacher's entire selection privately, reusing the same transfer
// guards as an individual request. The host still receives existing <=1000-row
// immutable grade_submit_batch336 operations through one local queue save.
function* submitSteps404(d,actor,selection,input={}){
 if(!Array.isArray(selection)||!selection.length||selection.length>10000)throw Error('حدد من1 إلى10000 سجل؛ ضيق النطاق بالشعبة والفترة عند الحاجة.');
 const sourceKey=g=>(modeOf(g)==='monthly'?'monthlyAssessments':'grades')+'|'+String(g.id),chosen=new Map(),counts=new Map(),copies=new Map(),originals=[];
 for(const g of selection){const key=sourceKey(g);if(!g.id||!g.studentId||chosen.has(key))throw Error('سجل إرسال مكرر أو بلا هوية.');chosen.set(key,g);}
 const shadow={...d,v12:{...d.v12,operationLedger:rows(d.v12,'operationLedger').slice()}},indexes=[];
 for(const table of ['monthlyAssessments','grades']){
  shadow[table]=[];let done=0;
  for(const record of rows(d,table)){const key=table+'|'+String(record.id),selected=chosen.get(key);if(selected){counts.set(key,(counts.get(key)||0)+1);const value={...record},expected={...record,mode:modeOf(selected),...(modeOf(selected)==='term'?{month:''}:{})};if(JSON.stringify(expected)!==JSON.stringify(selected))throw Error('تغيرت مسودة محددة؛ افتح الاختيار من جديد.');copies.set(key,value);originals.push(record);shadow[table].push(value);}else shadow[table].push(record);if(++done%512===0)yield{phase:'prepare',done:0,total:selection.length};}
 }
 if([...chosen.keys()].some(key=>counts.get(key)!==1))throw Error('سجل الإرسال مكرر أو مفقود؛ حدّث القائمة.');
 for(const [table,parent]of [['students',shadow],['enrollments',shadow],['monthlyAssessments',shadow],['grades',shadow],['termStates',shadow],['gradeSubmissions',shadow.v12],['gradeReopenGrants',shadow.v12]]){
  const values=new Map(),general=[];let order=0;for(const row of rows(parent,table)){const item={row,order:order++},id=String((table==='students'?row.id:row.studentId)||'');if(!id)general.push(item);else{if(!values.has(id))values.set(id,[]);values.get(id).push(item);}if(order%512===0)yield{phase:'prepare',done:0,total:selection.length};}indexes.push({table,values,general});
 }
 const views=new Map(),viewOf=g=>{const id=String(g.studentId);if(!views.has(id)){const view={...shadow,v12:{...shadow.v12}};for(const {table,values,general}of indexes)(['gradeSubmissions','gradeReopenGrants'].includes(table)?view.v12:view)[table]=general.concat(values.get(id)||[]).sort((a,b)=>a.order-b.order).map(x=>x.row);views.set(id,view);}return views.get(id);};
 const ordered=selection.slice().sort((a,b)=>(modeOf(a)==='monthly'?0:1)-(modeOf(b)==='monthly'?0:1)||String(a.month||'').localeCompare(String(b.month||''))),ledger=shadow.v12.operationLedger,ids=new Set(),removedSubmissions=new Set(),removedGrants=new Set(),cycles=[],operations=[],at=input.at||new Date().toISOString();
 let scanned=0;for(const row of ledger){ids.add(row.id);if(++scanned%1024===0)yield{phase:'prepare',done:0,total:ordered.length};}auditScopes371.set(ledger,ids);
 try{for(let n=0;n<ordered.length;n++){
  if(input.cancelled?.())throw Error('تغيرت الشاشة أو الجلسة؛ أعد معاينة الدفعة.');
  const g=ordered[n],view=viewOf(g),oldSubmissions=rows(view.v12,'gradeSubmissions'),oldGrants=rows(view.v12,'gradeReopenGrants'),chunk=Math.floor(n/1000);
  if(!operations[chunk]){const id=input.batchId?.(chunk);if(typeof id!=='string'||!id||operations.some(op=>op.payload.id===id))throw Error('هوية دفعة الإرسال غير صالحة.');operations.push({type:'grade_submit_batch336',payload:{id,yearId:g.yearId,entries:[]}});}
  const operation=operations[chunk];if(input.requestId424){operation.payload.teacherRequestId424=input.requestId424;operation.payload.teacherRequestCount424=ordered.length;}if(!same(operation.payload.yearId,g.yearId))throw Error('دفعة الإرسال يجب أن تتبع السنة النشطة.');
  if(gradeRecord(view,g)!==copies.get(sourceKey(g)))throw Error('توجد مسودة أخرى أحدث لهذا النطاق؛ افتح الاختيار من جديد.');
  const cycle=transfer(view,{...g,mode:modeOf(g)},actor,{id:input.id?.(),at});cycle.submittedBatchId336=operation.payload.id;if(input.requestId424){cycle.teacherRequestId424=input.requestId424;cycle.teacherRequestCount424=ordered.length;}cycles.push(cycle);
  for(const row of oldSubmissions)if(scope(row,g))removedSubmissions.add(row);for(const row of oldGrants)if(scope(row,g))removedGrants.add(row);
  operation.payload.entries.push({...cycle,gradeData:{...copies.get(sourceKey(g)),mode:modeOf(g),...(modeOf(g)==='term'?{month:''}:{})}});
  if((n+1)%32===0)yield{phase:'validate',done:n+1,total:ordered.length};
 }}finally{auditScopes371.delete(ledger);}
 shadow.v12.gradeSubmissions=rows(d.v12,'gradeSubmissions').filter(row=>!removedSubmissions.has(row)).concat(cycles);shadow.v12.gradeReopenGrants=rows(d.v12,'gradeReopenGrants').filter(row=>!removedGrants.has(row));
 return{grades:shadow.grades,monthlyAssessments:shadow.monthlyAssessments,gradeSubmissions:shadow.v12.gradeSubmissions,gradeReopenGrants:shadow.v12.gradeReopenGrants,ledger,operations,count:ordered.length};
}
async function prepareSubmit404(d,actor,selection,input={}){
 const steps=submitSteps404(d,actor,selection,input),P=policyCore();
 try{for(;;){if(input.cancelled?.())throw Error('تغيرت الشاشة أو الجلسة؛ أعد معاينة الدفعة.');const step=P.withPolicyScope371(d,()=>steps.next());if(step.done)return step.value;input.progress?.(step.value);await(input.yieldUi?.()||new Promise(resolve=>setTimeout(resolve,0)));}}finally{steps.return();}
}
function previewBatch333(d,actor,selection,action,filter={}){const plan=batchPlan333(d,actor,selection,action,filter);return {count:plan.count,students:plan.students,subjects:plan.subjects};}
function transitionBatch333(d,actor,selection,action,filter={},input={}){const plan=batchPlan333(d,actor,selection,action,filter,input);for(const r of plan.originals)Object.assign(r,plan.copies.get(String(r.id)));d.v12.operationLedger=plan.ledger;return {count:plan.count,students:plan.students,subjects:plan.subjects};}
function previewBatch336(d,actor,selection,action,filter={}){const plan=batchPlan333(d,actor,selection,action,filter,{publishBatch336:true});return {count:plan.count,students:plan.students,subjects:plan.subjects};}
function transitionBatch336(d,actor,selection,action,filter={},input={}){return transitionBatch333(d,actor,selection,action,filter,{...input,publishBatch336:true});}
function decide(d,r,actor,accept){if(r.type!=='grade'||r.status!=='pending')throw Error('تم حسم هذا الطلب أو نوعه غير صالح.');if(!can(d,actor,r,'reopen'))throw Error('لا توجد صلاحية لإعادة فتح هذه الدرجات.');const why=String(r.reason||'').trim();if(Array.from(why).length<3||Array.from(why).length>1000)throw Error('سبب إعادة الفتح مطلوب من3 إلى1000حرف.');if(accept)assertRequestReopen503(d,r);if(!locked(d,r))throw Error('الدرجة لم تعد مقفلة؛ حدّث طلب إعادة الفتح.');d.v12=d.v12||{};const before=state(r),at=new Date().toISOString();if(accept){d.v12.gradeReopenGrants=rows(d.v12,'gradeReopenGrants').filter(g=>!scope(g,r));d.v12.gradeReopenGrants.push({id:'GR-'+r.id,yearId:r.yearId,classId:r.classId,subjectId:r.subjectId,studentId:r.studentId,term:r.term,mode:r.mode,month:r.month||'',requestId:r.id,lockSignatures:locks(d,r).map(signature).sort(),active:true,approvedAt:at,approvedBy:actor.id});}Object.assign(r,{status:accept?'approved':'rejected',decidedAt:at,decidedBy:actor.id});audit(d,r,actor,'reopen_'+r.status,before,at,why);return r;}

// Bulk decisions contain individual, existing teacher requests. No wildcard
// permission or new request is manufactured by selecting an entire class.
function reopenSnapshot376(r){return Object.fromEntries(['id','type','yearId','classId','subjectId','studentId','term','mode','month','reason','status','requestedBy','createdAt','decidedAt','decidedBy','active','deletedAt'].map(k=>[k,r[k]??null]));}
function reopenPlan376(d,actor,selection,accept,filter={}){
 if(!Array.isArray(selection)||!selection.length||selection.length>10000)throw Error('حدد من1 إلى10000 طلب فتح.');
 const source=rows(d.v12,'unlockRequests'),index=new Map(),ids=new Set();for(const r of source){const id=String(r.id);if(!index.has(id))index.set(id,[]);index.get(id).push(r);}
 const originals=selection.map(s=>{const id=String(s.id),found=index.get(id)||[];if(ids.has(id)||found.length!==1)throw Error('طلب فتح مكرر أو مفقود؛ حدّث القائمة.');ids.add(id);const r=found[0];if(JSON.stringify(reopenSnapshot376(r))!==JSON.stringify(s))throw Error('تغير طلب فتح محدد؛ أعد المعاينة.');if(r.type!=='grade'||r.status!=='pending'||r.active===false||r.deletedAt||!r.studentId||!r.subjectId||!r.classId||!same(r.yearId,d.settings?.academicYearId)||Object.entries(filter).some(([k,v])=>v!==''&&v!=null&&!same(r[k],v)))throw Error('طلب الفتح خارج النطاق المحدد أو لم يعد معلقاً.');return r;});
 const shadow={...d,v12:{...d.v12,operationLedger:rows(d.v12,'operationLedger').slice()}},indexes=[];
 for(const [table,parent]of [['monthlyAssessments',d],['grades',d],['termStates',d],['gradeSubmissions',d.v12],['gradeReopenGrants',d.v12]]){const map=new Map(),general=[];rows(parent,table).forEach((row,order)=>{const entry={row,order},id=String(row.studentId||'');if(!id)general.push(entry);else{if(!map.has(id))map.set(id,[]);map.get(id).push(entry);}});indexes.push({table,map,general});}
 const views=new Map(),copies=[];withAuditScope371(shadow,()=>{for(const r of originals){const id=String(r.studentId);if(!views.has(id)){const view={...shadow,v12:{...shadow.v12}};for(const {table,map,general}of indexes)(['gradeSubmissions','gradeReopenGrants'].includes(table)?view.v12:view)[table]=general.concat(map.get(id)||[]).sort((a,b)=>a.order-b.order).map(x=>x.row);views.set(id,view);}const value=clone(r);decide(views.get(id),value,actor,accept);copies.push(value);}});
 const grants=accept?rows(d.v12,'gradeReopenGrants').filter(g=>!originals.some(r=>scope(g,r))).concat([...views.values()].flatMap(v=>rows(v.v12,'gradeReopenGrants').filter(g=>ids.has(String(g.requestId))))):rows(d.v12,'gradeReopenGrants');
 return {originals,copies,grants,ledger:shadow.v12.operationLedger,count:originals.length,students:new Set(originals.map(r=>String(r.studentId))).size,subjects:new Set(originals.map(r=>String(r.subjectId))).size};
}
function previewReopen376(d,actor,selection,accept,filter={}){const p=reopenPlan376(d,actor,selection,accept,filter);return {count:p.count,students:p.students,subjects:p.subjects};}
function decideReopen376(d,actor,selection,accept,filter={}){const p=reopenPlan376(d,actor,selection,accept,filter);p.originals.forEach((r,i)=>Object.assign(r,p.copies[i]));d.v12.gradeReopenGrants=p.grants;d.v12.operationLedger=p.ledger;return {count:p.count,students:p.students,subjects:p.subjects};}
return {reopenRestricted503,assertRequestReopen503,prepareSubmit404,prepareBatch404,prepareImportedBatch390,approveImported387,reopenSnapshot376,previewReopen376,decideReopen376,same,matches,scope,signature,locks,legacyLocks,locked,decide,gradeRecord,transfer,review,transition,can,administrator,complete,latest,state,withAuditScope371,withReadScope381,batchSnapshot333,previewBatch333,transitionBatch333,previewBatch336,transitionBatch336};
});
