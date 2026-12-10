(function(root){'use strict';
const D=root.SchoolDelta250,A=root.SchoolAcademicStructure292Core,C=root.SchoolYearClosing292Core,P=root.SchoolGradePolicyCore;
const copy=x=>JSON.parse(JSON.stringify(x)),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??'');
const excluded=new Set(['graduated','متخرج','transferred','منقول','stopped','متوقف','historical','تاريخي','notCopied','غير منسوخ']);
const nextId=list=>list.reduce((n,r)=>Math.max(n,Number(r.id)||0),0)+1;
const classFor=(d,s,y)=>rows(d,'enrollments').find(e=>same(e.studentId,s.id)&&same(e.yearId,y))?.classId||(rows(d,'years').find(r=>same(r.id,y))?.requiresEnrollment?'':s.classId)||'';
const clockKeys=new Set(['createdAt','updatedAt','at','savedAt','completedAt','notCopiedAt','structureCopiedAt','notificationStartedAt312','startedAt','deletedAt']);
const aliasKeys=new Set(['id','operationId','recordId','termId','termIds','classId','gradeLevelId','entryId','journalId','curriculumId','subjectId']);
const readOnly389=['grades','monthlyAssessments','v12.gradeSubmissions'];
const table389=(d,key)=>key.startsWith('v12.')?d.v12?.[key.slice(4)]:d[key];
function composeAfter389(before,patch){const after={...before};if(before.v12)after.v12={...before.v12};for(const field of patch.fields||[]){const p=field.path;if(!Array.isArray(p)||p.length<1||p.length>2||p.length===2&&p[0]!=='v12')throw Error('نطاق صورة إنشاء السنة غير صالح.');const parent=p.length===1?after:(after.v12||(after.v12={})),key=p.at(-1);if(field.exists)parent[key]=field.value;else delete parent[key];}return after;}
function replayView389(before){
 const seen=new WeakSet(),freeze=value=>{if(!value||typeof value!=='object'||seen.has(value))return;seen.add(value);for(const v of Object.values(value))freeze(v);Object.freeze(value);};
 const light={...before,v12:{...before.v12}};
 for(const key of readOnly389){const list=table389(before,key);if(Array.isArray(list))freeze(list);if(key.startsWith('v12.'))delete light.v12[key.slice(4)];else delete light[key];}
 const d=copy(light);
 for(const key of readOnly389){const list=table389(before,key);if(!Array.isArray(list))continue;const writable=list.some(row=>row&&!row.yearId)?list.map(row=>row&&!row.yearId?copy(row):row):list;if(key.startsWith('v12.'))d.v12[key.slice(4)]=writable;else d[key]=writable;}
 return d;
}
// Internal host call only, using a database-derived cohort. Every academic row
// is covered by the host partition; wildcard workflow rows are kept in each
// cohort. The original calculation and readiness predicates are unchanged.
function evidence389(x){
 const d=x.before,target=x.target,source=x.sourceYearId,ids=new Set(x.cohort.map(String)),auto=new Set(x.autoStudents.map(String));
 P.newYearDefaults326(d,target);
 const readiness={...d,enrollments:rows(d,'enrollments').filter(e=>ids.has(String(e.studentId??'')))};
 const financialAdministrative617=d.settings?.usagePolicy617==='financial-administrative';if(financialAdministrative617&&auto.size)throw Error('حدد انتقال الطلاب إداريًا دون نتائج تلقائية.');const issues=financialAdministrative617?[]:P.readiness(readiness,source);if(issues.length)throw Error('لا يمكن إنشاء السنة الجديدة قبل معالجة النتائج الأكاديمية غير المكتملة أو غير المعتمدة: '+issues.length);
 const outcomes=[];P.withReadScope377(d,()=>{for(const s of rows(d,'students'))if(auto.has(String(s.id))){const cid=classFor(d,s,source),result=root.SchoolCertificateCore.annualSummary(d,s.id,source,cid),next=result.result==='ناجح'?A.nextClass(d,cid,source):null;outcomes.push({studentId:s.id,classId:cid,result:result.result,nextClassId:next?.id??''});}});
 return {ready:true,sourceYearId:source,targetYearId:target.id,outcomes};
}
// A manual year may also contain newly saved grades and classes before its
// first ACK. Replay only new target-year definitions with a one-to-one original
// creation audit and ledger mirror. Existing definitions and all other effects
// remain outside this projection and must pass the complete year comparison.
function manualDefinitionsAfterCreation510(expected,actual,target,actor){
 if(target.structureMode449!=='manual')return;
 const tables=['gradeLevels292','classes'],fresh=new Map(),changes=[],auditIds=new Set(),oldAudits=new Set(rows(expected.v12,'academicStructureAudit292').map(row=>String(row.id))),oldLedger=new Set(rows(expected.v12,'operationLedger').map(row=>String(row.id))),byRecord=new Map(),ledgerById=new Map();
 for(const audit of rows(actual.v12,'academicStructureAudit292'))if(!oldAudits.has(String(audit.id))&&tables.includes(audit.entity)){const key=audit.entity+'|'+String(audit.recordId);if(!byRecord.has(key))byRecord.set(key,[]);byRecord.get(key).push(audit);}
 for(const entry of rows(actual.v12,'operationLedger')){const key=String(entry.id);if(!ledgerById.has(key))ledgerById.set(key,[]);ledgerById.get(key).push(entry);}
 for(const table of tables){
  const old=new Set(rows(expected,table).map(row=>String(row.id))),added=rows(actual,table).filter(row=>!old.has(String(row?.id)));
  if(new Set(added.map(row=>String(row?.id))).size!==added.length)throw Error('معرف تعريف السنة الجديدة مكرر.');
  for(const row of added){
   if(!row||!['string','number'].includes(typeof row.id)||!String(row.id)||!same(row.yearId,target.id)||(table==='classes'||Object.hasOwn(row,'academicYearId'))&&!same(row.academicYearId,target.id))throw Error('تعريف السنة المرافق للمنهج يجب أن يخص السنة الجديدة فقط.');
   const matching=byRecord.get(table+'|'+String(row.id))||[];
   if(matching.length!==1||matching[0].action!==(table==='classes'?'addClass':'addGrade')||matching[0].before!==null||auditIds.has(String(matching[0].id)))throw Error('كل تعريف جديد يحتاج أصل إنشاء واحدًا وتدقيقًا مطابقًا.');
   const audit=matching[0],matchingLedger=ledgerById.get(String(audit.id))||[],mirror={...copy(audit),operationId:audit.id,table,kind:'academicStructure292'};
   if(oldLedger.has(String(audit.id))||matchingLedger.length!==1||!D.equal(matchingLedger[0],mirror))throw Error('تعريف السنة الجديدة يحتاج دفتره الأصلي المطابق مرة واحدة.');
   auditIds.add(String(audit.id));
   changes.push({path:[table,{id:row.id}],beforeExists:false,afterExists:true,after:copy(row)});
  }
  fresh.set(table,copy(added));
 }
 if(!changes.length)return;
 const projected={...expected,v12:{...expected.v12}},audits=copy(rows(actual.v12,'academicStructureAudit292').filter(row=>auditIds.has(String(row.id)))),mirrors=copy(rows(actual.v12,'operationLedger').filter(row=>auditIds.has(String(row.id))));
 for(const table of tables)projected[table]=[...rows(expected,table),...fresh.get(table)];
 for(const [table,added]of [['academicStructureAudit292',audits],['operationLedger',mirrors]]){
  projected.v12[table]=[...rows(expected.v12,table),...added];
  for(const row of added)changes.push({path:['v12',table,{id:row.id}],beforeExists:false,afterExists:true,after:row});
 }
 const x={before:expected,after:projected,actor,changes},metadata=root.SchoolNativeMetadata347.validate(x);
 root.SchoolNativeInfrastructure338.validate({...x,...metadata});
 for(const table of tables)expected[table]=projected[table];
 for(const table of ['academicStructureAudit292','operationLedger'])expected.v12[table]=projected.v12[table];
}
// An old client may have saved the new year's curriculum before its first
// network ACK. Replay that editor after the canonical wizard; do not rewrite
// the immutable operation or accept unrelated changes in the year transaction.
function curriculumAfterCreation510(expected,actual,target,actor){
 const prior=expected.settings?.curriculumConfiguredScopes||[],requested=actual.settings?.curriculumConfiguredScopes||[];
 if(!Array.isArray(prior)||!Array.isArray(requested))throw Error('نطاقات منهج السنة غير صالحة.');
 if(D.equal(prior,requested))return [];
 if(requested.length<prior.length||!D.equal(prior,requested.slice(0,prior.length))||new Set(requested).size!==requested.length)throw Error('لا يمكن تغيير نطاقات مناهج السنوات السابقة عند إنشاء سنة.');
 const added=requested.slice(prior.length),prefix=String(target.id)+'|',classIds=new Set();
 for(const scope of added){
  if(typeof scope!=='string'||!scope.startsWith(prefix))throw Error('حفظ المنهج المرافق لإنشاء السنة يجب أن يخص السنة الجديدة.');
  const id=scope.slice(prefix.length),cls=rows(expected,'classes').find(row=>same(row.id,id)&&same(row.yearId||row.academicYearId,target.id)&&row.active!==false&&!row.deletedAt);
  if(!cls||classIds.has(id))throw Error('فصل منهج السنة الجديدة غير صالح أو مكرر.');classIds.add(id);
 }
 if(!classIds.size)return [];
 const before={...expected,settings:copy(expected.settings),classCurricula:copy(rows(expected,'classCurricula')),classSubjects:copy(rows(expected,'classSubjects'))};
 const all=rows(actual,'classCurricula'),byId=new Map();
 for(const row of all){if(!row||row.id==null||byId.has(String(row.id)))throw Error('معرف مادة المنهج مفقود أو مكرر.');byId.set(String(row.id),row);}
 for(const id of classIds){
  const selected=all.filter(row=>same(row.classId,id)&&same(row.yearId,target.id));
  if(selected.some(row=>row.active!==true))throw Error('حفظ منهج الفصل يحتاج مواد فعالة.');
  const priorRows=rows(expected,'classCurricula').filter(row=>same(row.classId,id)&&same(row.yearId,target.id)&&row.active!==false);
  for(const row of selected){const old=priorRows.find(item=>same(item.subjectId,row.subjectId));if(old&&!same(old.id,row.id))throw Error('معرف مادة المنهج المنسوخة لا يطابق أصلها.');}
  root.SchoolAcademicCore.setCurriculum(expected,id,selected.map(row=>({subjectId:row.subjectId,weeklyPeriods:row.weeklyPeriods})));
  // New subject rows use the client's original unique IDs. Retained copied
  // rows keep the deterministic wizard identity checked above.
  for(const row of rows(expected,'classCurricula').filter(row=>same(row.classId,id)&&same(row.yearId,target.id))){const incoming=selected.find(item=>same(item.subjectId,row.subjectId));if(!incoming)throw Error('أثر منهج الفصل غير مكتمل.');row.id=incoming.id;}
 }
 // The ordinary academic dependency, active-reference, quota and timetable
 // validators still apply to the replayed editor, after the wizard's replay.
 root.SchoolNativeInfrastructure338.validate({before,after:expected,actor,changes:D.diff(before,expected)});
 const canonicalChanges350=[],legacyKeys=new Set(['id','classId','yearId','subjectId','weeklyPeriods','active']);
 for(const row of rows(expected,'classCurricula').filter(row=>classIds.has(String(row.classId))&&same(row.yearId,target.id))){
  const incoming=byId.get(String(row.id));
  // Exact legacy editor rows had only these six fields. Reconstruct omitted
  // copy/branch metadata solely from the canonical server replay. A supplied
  // value, unknown extra field or partially altered modern row is not repaired.
  if(!incoming||Object.keys(incoming).length!==legacyKeys.size||Object.keys(incoming).some(key=>!legacyKeys.has(key)))continue;
  for(const key of Object.keys(row))if(!legacyKeys.has(key)){
   canonicalChanges350.push({path:['classCurricula',{id:row.id},key],beforeExists:false,afterExists:true,after:copy(row[key])});
   // Compare the complete legacy wire image exactly. Corrections are returned
   // separately and applied only after every year/audit check has succeeded.
   delete row[key];
  }
 }
 return canonicalChanges350;
}

function validate(x,capture394=false,detail510=false){
 let b=x.before;const a=x.after,u=x.actor,changes=x.changes||[];
 const empty=c=>c.beforeExists===false&&Array.isArray(c.after)&&c.after.length===0;
 if(!changes.some(c=>['yearSnapshots','yearTransitions'].includes(c.path?.[0])&&!empty(c)))return false;
 const prelude453=root.SchoolNativeMetadata347.yearDefinitionPrelude453({...x,before:b});
 if(prelude453.changes.length)b=D.apply(b,prelude453.changes);
 const full=u.active!==false&&!u.deletedAt&&(u.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة'].includes(String(u.role||'').replace(/[\s_-]/g,'').toLowerCase()));
 if(!full||b.settings?.officeScoped||b.settings?.portalScoped||b.settings?.branchScoped||u.branchId&&u.isFullAdmin!==true&&String(u.username).toLowerCase()!=='admin')throw Error('إنشاء السنة ونقل سجلها يحتاجان مدير المدرسة الكامل.');
 const oldIds=new Set(rows(b,'years').map(r=>String(r.id))),fresh=rows(a,'years').filter(r=>!oldIds.has(String(r.id)));
 if(fresh.length!==1)throw Error('أرشيف السنة والانتقالات يحتاجان سنة جديدة واحدة في المعاملة نفسها.');
 const target=fresh[0],manual449=target.structureMode449==='manual',source=rows(b,'years').find(y=>same(y.id,b.settings?.academicYearId))||rows(b,'years').find(y=>y.active),stamp=Date.parse(target.createdAt);
 if(Object.hasOwn(target,'structureMode449')&&!manual449)throw Error('طريقة تجهيز هيكل السنة الجديدة غير صالحة.');
 if(Object.hasOwn(target,'inheritSettings455')&&target.inheritSettings455!==true)throw Error('خيار نسخ إعدادات السنة غير صالح.');
 if(!source||!same(target.copiedFromYearId,source.id)||!manual449&&!same(target.structureCopiedFromYearId,source.id)||!same(a.settings?.academicYearId,target.id)||target.active!==true||target.archived!==false||target.requiresEnrollment!==true||!Number.isFinite(stamp))throw Error('السنة الجديدة لا تطابق السنة المصدر أو تفعيلها.');
 if(typeof target.name!=='string'||!target.name.trim()||rows(b,'years').some(y=>String(y.name||'').trim()===target.name.trim()))throw Error('اسم السنة الجديدة غير صالح أو مكرر.');
  root.__nativeRulePhase350?.('year-create-copy');
  const RealDate=root.Date,previousActor=root.currentUser,d=x.compactYearCreation389===true?replayView389(b):copy(b);
 class ReplayDate extends RealDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return stamp;}}
 try{
  root.Date=ReplayDate;root.currentUser=u;
  C.assertAcademicYearPeriod(d,{start:target.start,end:target.end});
  if(!A.allowed(d,u,'manageSettings'))throw Error('إنشاء السنة يحتاج صلاحية إدارة إعدادات السنوات.');
    root.__nativeRulePhase350?.('year-create-readiness');
   const witness=x.yearAcademicEvidence389;
   if(witness&&(!witness.ready||!same(witness.sourceYearId,source.id)||!same(witness.targetYearId,target.id)))throw Error('دليل فحص السنة لا يطابق نطاقها.');
   // Academic readiness was checked on every full cohort in fresh bounded
   // engines. Check all financial and operational readiness here unchanged.
   root.SchoolCloseReadiness268.assertReady(witness?{...d,enrollments:[]}:d,{yearId:source.id,from:source.start,to:source.end});
  const y={id:target.id,name:target.name,start:target.start,end:target.end,active:true,archived:false,requiresEnrollment:true,...(target.inheritSettings455===true?{inheritSettings455:true}:{}),copiedFromYearId:source.id,...(manual449?{structureMode449:'manual'}:{structureCopiedFromYearId:source.id}),createdAt:new ReplayDate().toISOString()};
   const policyView=witness?{...d,grades:[],monthlyAssessments:[],v12:{...d.v12,gradeSubmissions:[]}}:d;
   // The trusted cohort pass already checked the full academic bodies, including
   // nested year references. Recheck target and remaining history here.
   Object.assign(y,P.newYearDefaults326(policyView,y));
  const oldTransitions=new Set(rows(b,'yearTransitions').map(t=>String(t.id))),transitions=rows(a,'yearTransitions').filter(t=>!oldTransitions.has(String(t.id))),students=rows(d,'students').filter(s=>!excluded.has(String(s.status))),byStudent=new Map();
  for(const t of transitions){if(byStudent.has(String(t.studentId))||!same(t.sourceYearId,source.id)||!same(t.targetYearId,y.id)||!['auto','stay','transfer','stopped','exclude','pending688','promote617','graduate617'].includes(t.action)||typeof t.note!=='string')throw Error('انتقال الطالب مكرر أو خارج السنة أو نوعه غير صالح.');byStudent.set(String(t.studentId),t);}
  const financial617=d.settings?.usagePolicy617==='financial-administrative';if(transitions.some(t=>financial617?t.action==='auto':['promote617','graduate617','pending688'].includes(t.action)))throw Error('انتقال الطلاب لا يطابق سياسة الاستخدام المعتمدة.');
  if(transitions.length!==students.length||students.some(s=>!byStudent.has(String(s.id))))throw Error('مراجعة انتقال السنة يجب أن تشمل طلابها مرة واحدة دون تسجيل تلقائي.');
   const sourceEnrollments431=new Map();for(const row of rows(d,'enrollments'))if(same(row.yearId,source.id)&&!sourceEnrollments431.has(String(row.studentId)))sourceEnrollments431.set(String(row.studentId),row);
   const sourceClass431=s=>sourceEnrollments431.get(String(s.id))?.classId||(source.requiresEnrollment?'':s.classId)||'';
   const results=new Map(),nextClasses=new Map();
    root.__nativeRulePhase350?.('year-create-results');
   const checked=new Map((witness?.outcomes||[]).map(r=>[String(r.studentId),r]));if(witness&&(checked.size!==witness.outcomes.length||checked.size!==students.filter(s=>byStudent.get(String(s.id)).action==='auto').length))throw Error('تغطية نتائج انتقال السنة غير مكتملة.');
   P.withReadScope377(d,()=>students.forEach(s=>{const t=byStudent.get(String(s.id));if(t.action!=='auto')return;const cid=sourceClass431(s),proof=checked.get(String(s.id));if(witness&&(!proof||!same(proof.classId,cid)||!['ناجح','راسب','غير مكتمل'].includes(proof.result)))throw Error('نتيجة انتقال السنة خارج نطاق الطالب المتحقق.');const result=witness?{result:proof.result}:root.SchoolCertificateCore.annualSummary(d,s.id,source.id,cid);results.set(String(s.id),result);if(result.result==='ناجح'&&!nextClasses.has(String(cid)))nextClasses.set(String(cid),witness?(A.init(d),proof.nextClassId?{id:proof.nextClassId}:null):(A.init(d),A.nextClass(d,cid,source.id)));}));
   if(financial617)for(const s of students){const t=byStudent.get(String(s.id));if(!['promote617','graduate617'].includes(t.action))continue;const cid=sourceClass431(s);if(!cid||!rows(d,'classes').some(c=>same(c.id,cid)&&c.active!==false&&!c.deletedAt))throw Error('الصف المصدر غير صالح للانتقال الإداري.');if(!nextClasses.has(String(cid)))nextClasses.set(String(cid),(A.init(d),A.nextClass(d,cid,source.id)));const next=nextClasses.get(String(cid));if(t.action==='promote617'&&!next)throw Error('حدد الصف التالي للترقية الإدارية.');if(t.action==='graduate617'&&next)throw Error('التخرج الإداري متاح للصف النهائي فقط.');}
   root.__nativeRulePhase350?.('year-create-replay');
  root.SchoolAcademicCore.init(d);
  for(const row of rows(d,'enrollments'))if(same(row.yearId,source.id)&&!sourceEnrollments431.has(String(row.studentId)))sourceEnrollments431.set(String(row.studentId),row);
  for(const k of ['grades','attendance','monthlyAssessments','staffAttendance','officialResultImports','examSchedules','termExamSchedules','examResults','homework','homeworks','homeworkAssignments','promotions','invoices','payments','expenses']){d[k]=rows(d,k);for(const r of d[k])if(!r.yearId)r.yearId=source.id;}
  d.yearSnapshots=rows(d,'yearSnapshots');
  if(!d.yearSnapshots.some(s=>same(s.yearId,source.id))){
   const requested=rows(a,'yearSnapshots').filter(s=>same(s.yearId,source.id));
   if(requested.length!==1)throw Error('لقطة السنة المصدر مفقودة أو مكررة.');
   const scoped453=requested[0].storageScope453==='source-year';
   if(Object.hasOwn(requested[0],'storageScope453')&&!scoped453)throw Error('نطاق لقطة السنة غير معتمد.');
   // Marker-free immutable operations keep the original complete snapshot.
   // New snapshots omit only definitions explicitly assigned to another year.
   // Historical snapshots, unscoped definitions, staff and roster remain exact.
   const definitions453=table=>scoped453?rows(d,table).filter(row=>{const scoped=row&&(row.yearId||row.academicYearId);return!scoped||same(scoped,source.id);}):rows(d,table);
   d.yearSnapshots.push({...(scoped453?{storageScope453:'source-year'}:{}),id:nextId(d.yearSnapshots),yearId:source.id,savedAt:new ReplayDate().toISOString(),classes:copy(definitions453('classes')),staff:copy(rows(d,'staff')),classSubjects:copy(definitions453('classSubjects')),timetable:copy(definitions453('timetable')),studentRoster:rows(d,'students').map(s=>({studentId:s.id,classId:sourceClass431(s),status:s.status}))});
  }
  const oldYear=rows(d,'years').find(r=>same(r.id,source.id));oldYear.active=false;oldYear.archived=true;d.years.push(y);d.settings.academicYearId=y.id;
  const pair=rows(a,'terms').filter(t=>same(t.yearId,y.id)),first=pair.find(t=>Number(t.order)===1),second=pair.find(t=>Number(t.order)===2);
  if(pair.length!==2||!first||!second)throw Error('إنشاء السنة يحتاج تعريف الفصلين وحالتيهما وتدقيقهما معًا.');
  A.init(d);A.saveTermPair(d,u,{yearId:y.id,firstStart:first.start,firstEnd:first.end,secondStart:second.start,secondEnd:second.end,firstStatus:'open',secondStatus:'future'});C.migrate(d);
  d.yearTransitions=rows(d,'yearTransitions');let nextTransition431=nextId(d.yearTransitions);
  for(const s of students){const t=byStudent.get(String(s.id)),oldClass=sourceClass431(s),e=sourceEnrollments431.get(String(s.id));if(e)Object.assign(e,{completedAt:new ReplayDate().toISOString(),transitionAction:t.action,transitionNote:t.note});let toClass=oldClass;
   if(t.action==='pending688')toClass='';
   else if(t.action==='promote617')toClass=nextClasses.get(String(oldClass)).id;
   else if(t.action==='graduate617'){s.status='graduated';toClass='';}
   else if(t.action==='auto'&&results.get(String(s.id)).result==='ناجح'){const next=nextClasses.get(String(oldClass));if(next)toClass=next.id;else{s.status='graduated';toClass='';}}
   else if(t.action==='transfer'){Object.assign(s,{status:'transferred',transferOutSchool:t.note,transferOutDate:y.start});toClass='';}
   else if(t.action==='stopped'){Object.assign(s,{status:'stopped',stopReason:t.note,stopDate:y.start});toClass='';}
   else if(t.action==='exclude'){Object.assign(s,{notCopiedToYearId:y.id,notCopiedAt:new ReplayDate().toISOString()});toClass='';}
   d.yearTransitions.push({id:nextTransition431++,studentId:s.id,sourceYearId:source.id,targetYearId:y.id,fromClassId:oldClass,toClassId:toClass,action:t.action,note:t.note,createdAt:new ReplayDate().toISOString()});
  }
  root.__nativeRulePhase350?.('year-create-structure');
  y.structureCopySummary=C.cloneYearStructure(d,oldYear,y,u);if(!manual449)y.structureCopiedAt=new ReplayDate().toISOString();
  const mapped=cid=>{const sourceClass=rows(d,'classes').find(c=>c.active!==false&&same(c.id,cid));if(!sourceClass)return '';return rows(d,'classes').find(c=>c.active!==false&&same(c.copiedFromClassId,sourceClass.id)&&same(c.yearId||c.academicYearId,y.id))?.id||(!sourceClass.yearId&&!sourceClass.academicYearId||same(sourceClass.yearId||sourceClass.academicYearId,y.id)?sourceClass.id:'');};
  d.classFees=rows(d,'classFees');if(!manual449&&rows(a,'classFees').some(r=>same(r.yearId,y.id)))for(const r of d.classFees.filter(r=>same(r.yearId,source.id))){const cid=mapped(r.classId);if(cid&&!d.classFees.some(x=>same(x.yearId,y.id)&&same(x.classId,cid)))d.classFees.push({...copy(r),id:nextId(d.classFees),yearId:y.id,classId:cid,sourceId:r.id});}
  const copyTimetable=rows(a,'timetable').some(r=>same(r.yearId,y.id)),copyTeachers=copyTimetable||rows(a,'staffYears').some(r=>same(r.yearId,y.id)&&r.sourceId!=null);
  if(!manual449)root.SchoolAcademicCore.copyYear(d,source.id,y.id,copyTeachers);
  if(!manual449&&copyTimetable)for(const r of rows(d,'timetable').filter(r=>!r.yearId||same(r.yearId,source.id))){const cid=mapped(r.classId);if(cid)d.timetable.push({...copy(r),id:nextId(d.timetable),yearId:y.id,classId:cid,branchId:rows(d,'classes').find(c=>same(c.id,cid))?.branchId||'',sourceId:r.id});}
  for(const k of ['attendanceLocks','yearTransitions','yearSnapshots','historicalResultImports','permissionAudit','academicHistory','enrollments'])d[k]=rows(d,k);
  Object.assign(d.settings,{targetedPatch:'23-requirements-no-tab-removal',duplicateStudentScope:d.settings.duplicateNameScope||d.settings.duplicateStudentScope||'school',duplicateStaffScope:'school',duplicateGuardianScope:'school',countryDialCode:String(d.settings.countryDialCode||'967')});
  // Opening the completed wizard installs SchoolWorkspace, which turns off
  // legacy automatic account creation. It cannot enable it or alter accounts.
  if(a.settings?.autoCreateAccounts===false)d.settings.autoCreateAccounts=false;
  root.__nativeRulePhase350?.('year-create-notifications');
  root.SchoolNotificationYear312.beginYear(d,u,y.id);
   if(rows(a,'schoolBooks').some(book=>!rows(b,'schoolBooks').some(old=>same(old.id,book.id)))){
    let sequence=0;const id=(list,prefix)=>{let value;do value=prefix+'-'+ReplayDate.now().toString(36)+'-'+(++sequence).toString(36);while(list.some(r=>same(r.id,value)));return value;};
    for(const cls of rows(d,'classes'))if(cls.active!==false&&(!cls.yearId&&!cls.academicYearId||same(cls.yearId||cls.academicYearId,y.id))&&root.SchoolCurriculumBooksCore389.gradeOf(cls)){const options={id,now:()=>new ReplayDate().toISOString()};root.SchoolCurriculumBooksCore389.ensureCurriculum(d,cls,options);root.SchoolCurriculumBooksCore389.ensureBooksForClass(d,cls.id,options);}
   }
   manualDefinitionsAfterCreation510(d,a,y,u);
   const canonicalChanges350=curriculumAfterCreation510(d,a,y,u);
   if(capture394){
    // Internal host stage: return the replay only. It is not an approval; a
    // second bounded engine must compare it with the original transaction.
    const expected={...d,v12:{...d.v12}},shared=readOnly389.filter(key=>Array.isArray(table389(b,key))&&table389(d,key)===table389(b,key)&&table389(a,key)===table389(b,key));
    for(const key of shared){if(key.startsWith('v12.'))delete expected.v12[key.slice(4)];else delete expected[key];}
    return {expected,shared,stamp,canonicalChanges350};
   }
   root.__nativeRulePhase350?.('year-create-compare');compare(d,a,b,stamp,x.compactYearCreation389===true);
   if(detail510)return {canonicalChanges350};
 }finally{root.Date=RealDate;root.currentUser=previousActor;}
 return true;
}
function compare(expected,actual,before,stamp,compact389=false,parts431={}){
 if(compact389){const shared=readOnly389.filter(key=>Array.isArray(table389(before,key))&&table389(expected,key)===table389(before,key)&&table389(actual,key)===table389(before,key));const trim=d=>{const view={...d,v12:{...d.v12}};for(const key of shared){if(key.startsWith('v12.'))delete view.v12[key.slice(4)];else delete view[key];}return view;};expected=trim(expected);actual=trim(actual);}
 const clock=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Math.abs(Date.parse(v)-stamp)<60000,aliases=new Map(parts431.aliases431||[]);
  const tables=[...Object.keys(expected).filter(k=>Array.isArray(expected[k])),...Object.keys(expected.v12||{}).filter(k=>Array.isArray(expected.v12[k])).map(k=>'v12.'+k)],get=(d,t)=>t.startsWith('v12.')?rows(d.v12,t.slice(4)):rows(d,t);
  const dependency=k=>k==='subjects'?-2:k==='classCurricula'?-1:k==='schoolBooks'?1:0;tables.sort((a,b)=>dependency(a)-dependency(b));
 const ignored=new Set(['v6AuditLog','v12.auditChain','v12.operationCount','v12.schoolLicenseUsage']);
 const substitute=(v,key,match=false,snapshot=false,depth=0)=>{if(typeof v==='string'||typeof v==='number'){if(snapshot&&depth>1)return v;if(match&&['id','operationId'].includes(key))return '@new-id';return aliasKeys.has(key)&&aliases.has(String(v))&&!same(v,aliases.get(String(v)))?aliases.get(String(v)):v;}if(Array.isArray(v))return v.map(x=>substitute(x,key,match,snapshot,depth+1));if(v&&typeof v==='object'){const o={};for(const[k,x]of Object.entries(v)){if(match&&clockKeys.has(k)&&clock(x)&&(!snapshot||depth===0))o[k]='@year-clock';else o[k]=substitute(x,k,match,snapshot,depth+1);}return o;}return v;};
  // Stable scalar fields cannot change through ID aliases or clock matching.
  // Index them once, then retain the original exact comparison on candidates.
  const stable431=v=>v===null||['string','number','boolean'].includes(typeof v);
  const fingerprint=r=>JSON.stringify(Object.keys(r).sort().filter(k=>!aliasKeys.has(k)&&!clockKeys.has(k)&&!D.ignore([k])&&(stable431(r[k])||Array.isArray(r[k])&&r[k].every(stable431))).map(k=>[k,r[k]]));
  if(!parts431.valuesOnly431)for(const table of tables){if(ignored.has(table))continue;const prior=new Set(get(before,table).map(r=>String(r?.id))),generated=get(expected,table).filter(r=>r&&r.id!=null&&!prior.has(String(r.id))),candidates=get(actual,table).filter(r=>r&&r.id!=null&&!prior.has(String(r.id))),used=new Set(),index=new Map();
   for(const c of candidates){const key=fingerprint(c),list=index.get(key)||[];list.push(c);index.set(key,list);}
   for(const r of generated){const snapshot=table==='yearSnapshots',wanted=copy(substitute(r,'',true,snapshot)),matches=(index.get(fingerprint(r))||[]).filter(c=>!used.has(c)&&D.operationEqual(wanted,copy(substitute(c,'',true,snapshot))));if(matches.length!==1)throw Error('أثر إنشاء السنة لا يطابق المحرك المعتمد: '+table);const c=matches[0];used.add(c);for(const k of ['id','operationId'])if(r[k]!=null&&c[k]!=null){const id=String(r[k]);if(aliases.has(id)&&!same(aliases.get(id),c[k]))throw Error('مرجع السنة المولد غير متسق.');aliases.set(id,c[k]);}}
 }
  if(parts431.aliasesOnly431)return [...aliases];
  if(compact389){
   for(const table of tables)if(!ignored.has(table))for(const image of [expected,actual]){const list=get(image,table);if(list.every(r=>r&&r.id!=null)&&new Set(list.map(r=>String(r.id))).size!==list.length)throw Error('معرف أثر السنة مكرر.');}
   compareStream389(expected,actual,before,stamp,aliases,ignored);return;
  }
 const e=copy(substitute(expected,'',false)),a=copy(actual);
  // Match each historical identity once. Repeated find() over a large audit
  // ledger made this clock-only verification quadratic even with small payloads.
  const firstById=list=>{const out=new Map();for(const row of rows({list},'list')){const id=String(row?.id??'');if(!out.has(id))out.set(id,row);}return out;};
  const clocks=(e,a,b,snapshot=false,depth=0,path=[])=>{if(Array.isArray(e)){const actualById=firstById(a),beforeById=firstById(b);for(const r of e)if(r&&r.id!=null)clocks(r,actualById.get(String(r.id)),beforeById.get(String(r.id)),snapshot,depth,path.concat('0'));return;}if(!e||typeof e!=='object')return;for(const k of Object.keys(e)){const nested=path.concat(k);if(clockKeys.has(k)&&clock(e[k])&&(!snapshot||depth===0)&&!D.equal(e[k],b?.[k])){
   // Existing ignored device clocks do not occur in immutable field deltas.
   // Accept only the exact prior value of an existing object; generated clocks,
   // business timestamps and a third arbitrary value retain the original guard.
   if(b&&D.ignore(nested)&&D.equal(a?.[k],b[k]))continue;
   if(!clock(a?.[k]))throw Error('توقيت معاملة إنشاء السنة غير متسق.');e[k]=a[k];
  }else if(k==='yearSnapshots')clocks(e[k],a?.[k],b?.[k],true,0,nested);else clocks(e[k],a?.[k],b?.[k],snapshot,depth+1,nested);}};clocks(e,a,before);
 for(const key of ignored){const p=key.split('.'),k=p.pop();let ep=e,ap=a;for(const n of p){ep=ep?.[n];ap=ap?.[n];}if(ep)delete ep[k];if(ap)delete ap[k];}
 for(const value of [e,a])for(const object of [value,value.v12])if(object)for(const [key,list]of Object.entries(object))if(Array.isArray(list)&&list.every(r=>r&&r.id!=null)){if(new Set(list.map(r=>String(r.id))).size!==list.length)throw Error('معرف أثر السنة مكرر.');object[key]=list.slice().sort((x,y)=>String(x.id).localeCompare(String(y.id)));}
 if(!D.operationEqual(e,a))throw Error('إنشاء السنة يتضمن تغييرًا خارج انتقالها المتحقق؛ لم تتغير الدرجات أو المستندات التاريخية.');
}
function compareStream389(expected,actual,before,stamp,aliases,ignored){
 root.SchoolStudentConsistency.materializeYearAliases529(expected,actual);
 const path=[];let mismatchTable='';const clock=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&Math.abs(Date.parse(v)-stamp)<60000;
 const fail=()=>{if(!mismatchTable)mismatchTable=path.slice(0,path[0]==='v12'?2:1).join('.');return false;};
 const scalar=(v,key)=>aliasKeys.has(key)&&aliases.has(String(v))&&!same(v,aliases.get(String(v)))?aliases.get(String(v)):v;
 const keys=o=>Object.keys(o).filter(k=>o[k]!==undefined);
 function visit(e,a,b,key='',snapshot=false,depth=0){
  if(clockKeys.has(key)&&clock(e)&&(!snapshot||depth===0)&&!D.equal(e,b)){
   // Existing ignored device clocks are absent from immutable deltas. Their
   // stored original is valid here; changed/new clocks must still be in-window.
   if(D.ignore(path)&&D.equal(a,b))return true;
   if(!clock(a))throw Error('توقيت معاملة إنشاء السنة غير متسق: '+path.filter(k=>k!=='0').join('.'));return true;
  }
  if(D.ignore(path)||ignored.has(path.join('.')))return true;
  if(e===a)return true;
  // Walk each branch once. A deep equality preflight on every ancestor scans
  // large year snapshots repeatedly before reaching the changed leaf and can
  // exhaust the same bounded engine that already replayed the full wizard.
  if(!e||!a||typeof e!=='object'||typeof a!=='object'){const equal=D.equal(scalar(e,key),a);return equal||fail();}
  if(Array.isArray(e)!==Array.isArray(a))return fail();
  if(Array.isArray(e)){
   if(e.length!==a.length)return fail();
   const keyed=path.length===1||path.length===2&&path[0]==='v12';
   if(keyed&&e.every(r=>r&&r.id!=null)&&a.every(r=>r&&r.id!=null)){
    const em=new Map(),am=new Map(a.map(r=>[String(r.id),r])),bm=new Map((Array.isArray(b)?b:[]).map(r=>[String(r?.id),r]));
    if(am.size!==a.length)throw Error('معرف أثر السنة مكرر.');
    for(const row of e){const id=String(scalar(row.id,'id'));if(em.has(id))throw Error('معرف أثر السنة مكرر.');em.set(id,row);path.push('0');const ok=visit(row,am.get(id),bm.get(String(row.id)),'',snapshot,0);path.pop();if(!ok)return false;}return true;
   }
   for(let i=0;i<e.length;i++){path.push(String(i));const ok=visit(e[i],a[i],Array.isArray(b)?b[i]:undefined,'',snapshot,depth);path.pop();if(!ok)return false;}return true;
  }
  for(const k of new Set([...keys(e),...keys(a)])){path.push(k);const skip=D.ignore(path)||ignored.has(path.join('.'));if(!skip&&(Object.hasOwn(e,k)&&e[k]!==undefined)!==(Object.hasOwn(a,k)&&a[k]!==undefined)){const no=fail();path.pop();return no;}const nested=snapshot&&e[k]&&typeof e[k]==='object'?depth+1:depth,ok=visit(e[k],a[k],b?.[k],k,snapshot||k==='yearSnapshots',nested);path.pop();if(!ok)return false;}return true;
 }
 if(!visit(expected,actual,before))throw Error('إنشاء السنة يتضمن تغييرًا خارج انتقالها المتحقق؛ لم تتغير الدرجات أو المستندات التاريخية. نطاق المقارنة: '+mismatchTable);
}
function verify394(x,plan){
 const expected=plan.expected;
 for(const key of plan.shared){if(!readOnly389.includes(key)||table389(x.after,key)!==table389(x.before,key))throw Error('نطاق تاريخ السنة تغير بين التحقق والمقارنة.');if(key.startsWith('v12.'))expected.v12[key.slice(4)]=table389(x.before,key);else expected[key]=table389(x.before,key);}
 // The host compared these whole unchanged branches byte-for-value in all
 // three images. Keep them available to account/audit guards, while the exact
 // alias/clock comparison spends its budget on the remaining changed graph.
 const trim=d=>{const view={...d,v12:{...d.v12}};for(const path of plan.unchanged394||[]){if(path.length===1)delete view[path[0]];else if(path.length===2&&path[0]==='v12')delete view.v12[path[1]];else throw Error('نطاق مقارنة السنة غير صالح.');}return view;};
 root.__nativeRulePhase350?.('year-create-compare');compare(expected,trim(x.after),trim(x.before),plan.stamp,true);return true;
}
root.SchoolNativeYearCreate388={validate,validation510:x=>validate(x,false,true),composeAfter389,evidence389,capture394:x=>validate(x,true),verify394,aliases431:x=>({aliases431:compare(x.expected,x.actual,x.before,x.stamp,true,{aliases431:x.aliases431,aliasesOnly431:true})}),values431:x=>{compare(x.expected,x.actual,x.before,x.stamp,true,{aliases431:x.aliases431,valuesOnly431:true});return{ok:true};}};
})(globalThis);
