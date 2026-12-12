/* Managed student attachment writes are replayed against the authenticated
   before image. File bytes are checked by StudentAttachmentFileValidation454
   before this trusted module runs; no client assertion can skip that check. */
(function (root) {
'use strict';
const A=root.SchoolStudentAttachments292,D=root.SchoolDelta250,E=root.SchoolErpCore,R=root.SchoolRolePermissions292Core;
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],text=v=>String(v??'').trim(),same=(a,b)=>String(a??'')===String(b??''),copy=v=>JSON.parse(JSON.stringify(v));
const table='studentAttachments292',kind='studentAttachment292';
const active=r=>!!r&&r.active!==false&&!r.deletedAt&&!r.cancelledAt&&!['deleted','disabled','cancelled'].includes(r.accountStatus||r.status);
function fail(message){throw Error('المرفق: '+message);}
function eq(a,b,message){if(!D.equal(a,b))fail(message);}
function id(value){if(!['string','number'].includes(typeof value)||!text(value)||text(value).length>200)fail('معرف غير صالح.');return String(value);}
function stamp(value){if(typeof value!=='string'||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value)fail('وقت العملية غير صالح.');return value;}
function reason(value,required){if(typeof value!=='string'||value!==text(value)||value.length>2000||required&&value.length<5)fail('سبب العملية غير صالح.');return value;}
function expiration(value,enabled){if(!enabled){if(value!=='')fail('هذا النوع لا يحمل تاريخ انتهاء.');return '';}
 if(typeof value!=='string'||value!==text(value)||value&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value+'T12:00:00Z'))||new Date(value+'T12:00:00Z').toISOString().slice(0,10)!==value))fail('تاريخ انتهاء غير صالح.');return value;}
function index(list){const out=new Map();for(const row of list){if(!row||typeof row!=='object'||Array.isArray(row)||out.has(id(row.id)))fail('سجل أو معرف مكرر.');out.set(String(row.id),row);}return out;}
function hash(value){let h=2166136261;for(const ch of String(value)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return(h>>>0).toString(36);}
function storageName(studentId,typeId,version,mime){const safe=v=>text(v).replace(/[^A-Za-z0-9_-]/g,'').slice(0,36)||'student';return ['STU',safe(studentId),safe(typeId),String(version).padStart(3,'0')].join('-')+'.'+A.MIME_EXTENSIONS[mime][0];}
function actorName(u){return text(u.fullName||u.name||u.username);}
function authority(db,u,action,row){
 const template=R.template(db,u.role,true);
 if(!R.activeUser(u)||template&&!R.activeUser(template))fail('ليست لديك صلاحية '+action+'.');
 if(root.SchoolPortalCore.isPortal(u))fail('صلاحية البوابة الشخصية لا تفتح قناة تعديل مرفقات الإدارة.');
 const pupil=rows(db,'students').find(p=>same(p.id,row.studentId));if(!active(pupil))fail('الطالب غير موجود أو غير فعال.');
 const cls=rows(db,'classes').find(c=>same(c.id,pupil.classId)),witness={...row,classId:pupil.classId||'',branchId:pupil.branchId||cls?.branchId||''};
 if(row.classId&&!same(row.classId,pupil.classId))fail('الفصل لا يطابق الطالب.');
 if(!R.recordAllowed(db,u,witness,{module:'students',dataType:'personnel'})||!R.recordAllowed(db,u,{...pupil,studentId:pupil.id,yearId:row.yearId},{module:'students',dataType:'personnel'}))fail('الطالب أو المرفق خارج نطاق الحساب.');
 const assigned=text(u.branchId),pupilBranch=R.recordBranch(db,pupil),classBranch=cls&&R.recordBranch(db,cls);
 if(assigned&&[pupilBranch,classBranch].filter(Boolean).some(b=>b!==assigned)||pupilBranch&&classBranch&&pupilBranch!==classBranch)fail('فرع الطالب أو الفصل خارج الحساب.');
 if(!A.can(db,u,'view',row)||!A.can(db,u,action,row))fail('ليست لديك صلاحية '+action+'.');
 const year=rows(db,'years').find(y=>same(y.id,row.yearId));if(!row.yearId||!year||year.closed===true||year.locked===true||['closed','مغلق'].includes(year.status))fail('السنة غير موجودة أو مقفلة.');
 root.SchoolFinancialYear326.assertOpen(db,row.yearId);return pupil;
}
function link(db,pupil,type,row){
 const ownerType=row.ownerType;if(!['student','guardian'].includes(ownerType)||type.ownerType==='guardian'&&ownerType!=='guardian')fail('نوع مالك المرفق غير صالح.');
 const ownerId=text(row.ownerId);if(ownerType==='student'&&!same(ownerId,pupil.id)||ownerType==='guardian'&&(!same(ownerId,pupil.guardianId||pupil.parentId)||!rows(db,'guardians').some(g=>active(g)&&same(g.id,ownerId))))fail('مالك المرفق لا يطابق الطالب.');
 const relatedType=row.relatedType,relatedId=row.relatedId;if(typeof relatedType!=='string'||typeof relatedId!=='string'||relatedId!==text(relatedId)||!['','registration','dataRequest','payment','invoice'].includes(relatedType)||relatedType&&!relatedId||!relatedType&&relatedId)fail('الرابط غير صالح.');
 const lists={registration:db.v12?.registrationRequests,dataRequest:db.v12?.dataChangeRequests,payment:db.v12?.onlinePaymentRequests,invoice:db.invoices};
 if(relatedType&&!rows({x:lists[relatedType]},'x').some(r=>same(r.id,relatedId)&&same(r.studentId,pupil.id)))fail('السجل المرتبط غير موجود أو لا يخص الطالب.');
 const prefix=[pupil.id,type.id,ownerType,ownerId,relatedType,relatedId].join('|')+'|';
 if(typeof row.logicalKey!=='string'||!row.logicalKey.startsWith(prefix)||row.logicalKey.length>1000||(!type.multiple&&row.logicalKey!==prefix+'single')||(type.multiple&&!row.logicalKey.slice(prefix.length)))fail('مفتاح النسخة الحالية لا يطابق المالك والرابط.');
 return {ownerType,ownerId,relatedType,relatedId};
}
function contentMetadata(db,row){
 if(typeof row.originalName!=='string'||!row.originalName||row.originalName!==text(row.originalName)||row.originalName.length>150||/[\\/:*?"<>\x00-\x1f]/.test(row.originalName)||['.','..'].includes(row.originalName))fail('اسم الملف غير صالح.');
 const config=A.settings(db),extensions=A.MIME_EXTENSIONS[row.mime],ext=/\.([A-Za-z0-9]{1,8})$/.exec(row.originalName)?.[1]?.toLowerCase();
 if(!extensions||!config.allowedMimes.includes(row.mime)||!extensions.includes(ext)||!Number.isSafeInteger(row.size)||row.size<=0||row.size>config.maxFileBytes)fail('نوع الملف أو حجمه غير صالح.');
 if(typeof row.data!=='string'||!row.data.startsWith('data:')||row.data.length>Math.ceil(config.maxFileBytes/3)*4+200)fail('محتوى الملف غير صالح.');
}
function initial(db,u,row,at){
 const pupil=authority(db,u,'add',row),type=A.typeOf(db,row.typeId),owner=link(db,pupil,type,row);contentMetadata(db,row);
 const expected={id:'ATT-'+hash([pupil.id,row.logicalKey,at,row.size,row.originalName].join('|')),studentId:pupil.id,classId:pupil.classId||'',yearId:row.yearId,typeId:type.id,typeLabel:type.label,logicalKey:row.logicalKey,...owner,originalName:row.originalName,fileName:storageName(pupil.id,type.id,1,row.mime),mime:row.mime,size:row.size,data:row.data,version:1,current:true,status:type.requiresReview?'pending_review':'approved',required:type.required,critical:type.critical,expires:type.expires,expirationDate:expiration(row.expirationDate,type.expires),uploadedAt:at,uploadedBy:u.id||u.username||'',uploadedByName:actorName(u),reviewedAt:type.requiresReview?'':at,reviewedBy:type.requiresReview?'':u.id||u.username||'',active:true,attachmentVersion:292};
 if(row.administrationOnly700===true)expected.administrationOnly700=true;
 else if(row.familyShared701===true)expected.familyShared701=true;
 eq(row,expected,'الإضافة لا تطابق بيانات الطالب والنوع والمنفذ.');return expected;
}
function replacement(db,u,prior,row,at,why){
 authority(db,u,'edit',prior);if(!prior||prior.deletedAt||prior.current===false)fail('النسخة الحالية غير موجودة.');
 const pupil=rows(db,'students').find(p=>same(p.id,prior.studentId)),type=A.typeOf(db,prior.typeId);link(db,pupil,type,prior);contentMetadata(db,row);
 const version=Number(prior.version||1)+1;if(!Number.isSafeInteger(version)||version<2)fail('سلسلة الإصدارات غير صالحة.');
 const expected={...prior,id:'ATT-'+hash([prior.id,version,at,row.size,row.originalName].join('|')),originalName:row.originalName,fileName:storageName(prior.studentId,prior.typeId,version,row.mime),mime:row.mime,size:row.size,data:row.data,version,current:true,status:type.requiresReview?'pending_review':'approved',expirationDate:expiration(row.expirationDate,type.expires),uploadedAt:at,uploadedBy:u.id||u.username||'',uploadedByName:actorName(u),reviewedAt:type.requiresReview?'':at,reviewedBy:type.requiresReview?'':u.id||u.username||'',reviewReason:'',replacementReason:why,replacesId:prior.id,supersededById:'',updatedAt:at};
 eq(row,expected,'الاستبدال لا يحافظ على النسخة السابقة أو هوية المرفق.');return expected;
}
function auditShape(u,a,before,after,action,at,why){
 if(typeof a.id!=='string'||!/^ATT-AUDIT-[a-z0-9]{1,8}$/.test(a.id)||a.operationId!==a.id)fail('هوية التدقيق غير صالحة.');
 const previous=A.metadata(before);
 // Existing delta/apply deliberately omits this device save clock. A reader
 // can therefore have the exact current decision/body with an older clock.
 // It is retained as the client's audit witness, never used as authority or
 // copied over the record. Decision clocks and every other field stay exact.
 if(previous&&a.before&&typeof a.before==='object'&&!Array.isArray(a.before)){if(Object.hasOwn(a.before,'updatedAt'))previous.updatedAt=stamp(a.before.updatedAt);else delete previous.updatedAt;}
 const expected={id:a.id,operationId:a.id,table,kind,action,recordId:text(after?.id||before?.id),studentId:text((after||before||{}).studentId),userId:u.id||u.username||'',userName:actorName(u),at,reason:why,before:previous,after:A.metadata(after)};
 eq(a,expected,'التدقيق لا يطابق السجل والمنفذ والقرار.');
}
function actionForRow454(prior,next){
 if(!next)return 'delete';if(!prior)return next.replacesId?'edit':'add';
 if(!prior.deletedAt&&next.deletedAt)return 'delete';
 if(['approved','rejected','needs_update'].includes(next.status)&&(!D.equal(prior.reviewedAt,next.reviewedAt)||!D.equal(prior.reviewReason,next.reviewReason)||!D.equal(prior.status,next.status)))return next.status==='approved'?'approve':'reject';
 return 'edit';
}
function validate(x){
 const db=x.before,after=x.after,changes=x.changes||[],beforeLedger=rows(db.v12,'operationLedger'),afterLedger=rows(after.v12,'operationLedger');
 const attachmentChanges=changes.filter(c=>c.path?.[0]===table);
 const settingsTouched=changes.some(c=>c.path?.[0]==='settings'&&(c.path.length===1&&!D.equal(c.before?.attachmentSettings292,c.after?.attachmentSettings292)||c.path[1]==='attachmentSettings292'));
 // A grade batch appends many ledger entries. Match touched IDs in a
 // single pass over each image. Inspect both sides even when the delta
 // contains just a leaf or removes the kind from a managed audit.
 const touchedIds=new Set();let wholeLedger=false,touchedAudit=false;
 for(const change of changes){
  const p=change.path;
  if(p?.[0]!=='v12'||p[1]!=='operationLedger')continue;
  if(change.before?.kind===kind||change.after?.kind===kind){touchedAudit=true;break;}
  if(p.length===2)wholeLedger=true;
  else touchedIds.add(String(p[2]?.id??''));
 }
 if(!touchedAudit&&(wholeLedger||touchedIds.size)){
  const matches=a=>a?.kind===kind&&(wholeLedger||touchedIds.has(String(a.id??'')));
  touchedAudit=beforeLedger.some(matches)||afterLedger.some(matches);
 }
 // Unrelated domains must not inherit new validation of legacy audit history.
 // Only trusted changed paths and their actual old/new managed witnesses enter
 // strict indexing; leaf/kind tamper and whole-ledger replacement still do.
 if(!attachmentChanges.length&&!settingsTouched&&!touchedAudit)return false;
 const oldAudits=index(beforeLedger),newAudits=index(afterLedger),audits=[...newAudits.values()].filter(a=>a.kind===kind&&!oldAudits.has(String(a.id)));
 const u=rows(db,'users').find(r=>same(r.id,x.actor?.id));if(!u||!R.activeUser(u))fail('الحساب غير فعال.');
 for(const change of attachmentChanges){const p=change.path;if(p.length===1&&change.beforeExists===false&&change.afterExists===true&&Array.isArray(change.after)&&!change.after.length)continue;
  if(p.length<2||!p[1]||typeof p[1]!=='object'||Array.isArray(p[1])||Object.keys(p[1]).length!==1||!Object.hasOwn(p[1],'id'))fail('لا يستبدل سجل المرفقات كله.');id(p[1].id);
  if(p.length===2&&change.afterExists!==true)fail('الحذف منطقي ومدقق؛ لا يحذف التاريخ.');
 }
 for(const [key,a]of oldAudits)if(a.kind===kind||newAudits.get(key)?.kind===kind)eq(a,newAudits.get(key),'التدقيق السابق ثابت.');
 // Only top-level lifecycle fields are mutated during replay. Keep immutable file strings
 // and untouched nested values by reference instead of JSON encoding every binary body.
 const original=index(rows(db,table)),expected=index(rows(db,table).map(row=>({...row}))),actual=index(rows(after,table)),canonicalChanges454=[];
 if(settingsTouched||audits.length===1&&audits[0].action==='settings'){
  if(attachmentChanges.some(c=>c.path.length>1)||audits.length!==1||audits[0].action!=='settings'||!E.admin(u)||!E.can(db,u,'students','view')||!E.can(db,u,'students','configure'))fail('إعداد المرفقات يحتاج مديرًا مخولًا ومعاملة مستقلة.');
  const a=audits[0],work={settings:copy(db.settings||{}),v12:{operationLedger:[]}},at=stamp(a.at);A.saveSettings(work,u,a.after,at);
  const generated=work.v12.operationLedger[0];generated.id=a.id;generated.operationId=a.id;
  if(!/^ATT-AUDIT-[a-z0-9]{1,8}$/.test(a.id))fail('هوية تدقيق الإعداد غير صالحة.');
  eq(a,generated,'تدقيق الإعداد لا يطابق القيم المعتمدة.');eq(after.settings?.attachmentSettings292,work.settings.attachmentSettings292,'إعداد المرفقات لا يطابق تدقيقه.');
 }else for(const a of audits){
  const at=stamp(a.at),action=a.action,why=reason(a.reason,['replace','reject','delete'].includes(action)),target=id(a.recordId),prior=expected.get(target);
  let result,beforeAudit;
  if(action==='add'){
   if(prior||!a.after||!actual.has(target)||String(a.after.id)!==target)fail('هوية إضافة المرفق موجودة أو ناقصة.');
   result=initial(db,u,{...copy(a.after),data:actual.get(target).data},at);beforeAudit=null;expected.set(target,result);
  }else if(action==='replace'){
   if(prior||!a.after||!actual.has(target)||String(a.after.id)!==target)fail('هوية الاستبدال موجودة أو ناقصة.');
   const previous=expected.get(String(a.after.replacesId));if(!previous)fail('النسخة السابقة غير موجودة.');
   beforeAudit={...previous};result=replacement(db,u,previous,{...copy(a.after),data:actual.get(target).data},at,why);
   previous.current=false;previous.supersededById=result.id;previous.updatedAt=at;expected.set(target,result);
  }else if(action==='migrate'||action==='migrateReplace'){
   if(prior||!a.after||!actual.has(target)||String(a.after.id)!==target)fail('هوية إدراج المرفق القديم موجودة أو ناقصة.');
   const submitted={...copy(a.after),data:actual.get(target).data};
   const pupil=authority(db,u,'edit',submitted);
   contentMetadata(db,submitted);link(db,pupil,A.typeOf(db,submitted.typeId),submitted);
   const plan=A.replayLegacyMigration({...db,[table]:[...expected.values()]},pupil,submitted,at);
   if(!plan)fail('المرفق القديم لا يطابق مصدرًا صالحًا ومحفوظًا في ملف الطالب.');
   eq(submitted,plan.row,'بيانات المرفق المدرج لا تطابق مصدره.');
   const previous=plan.prior;
   if(Boolean(previous)!==(action==='migrateReplace')||why!==(previous?'ترحيل نسخة قديمة':'ترحيل مرفق قديم')||at!==plan.row.uploadedAt)fail('تدقيق إدراج النسخة القديمة غير مطابق.');
   if(previous){
    authority(db,u,'edit',previous);
    beforeAudit={...previous};
    previous.current=false;previous.supersededById=target;previous.updatedAt=at;
    // Earlier clients recorded the superseded predecessor in the audit.
    if(D.equal(a.before,A.metadata(previous)))beforeAudit={...previous};
   }else beforeAudit=null;
   result=plan.row;expected.set(target,result);
  }else if(action==='approve'||action==='reject'){
   if(!prior||prior.deletedAt||prior.current===false)fail('لا تراجع نسخة قديمة أو محذوفة.');authority(db,u,action,prior);
   const decision=a.after?.status;if(action==='approve'?decision!=='approved':!['rejected','needs_update'].includes(decision))fail('قرار المراجعة غير مطابق.');
   if(decision==='approved'&&A.approvalExpired(prior,at))fail('انتهت صلاحية المرفق. اطلب تحديثه قبل الاعتماد.');
   beforeAudit={...prior};result={...prior,status:decision,reviewReason:why,reviewedAt:at,reviewedBy:u.id||u.username||'',reviewedByName:actorName(u),updatedAt:at};expected.set(target,result);
  }else if(action==='delete'){
   if(!prior||prior.deletedAt||prior.current===false)fail('لا تحذف نسخة قديمة أو محذوفة.');authority(db,u,'delete',prior);
   beforeAudit={...prior};result={...prior,deletedAt:at,deletedBy:u.id||u.username||'',deletedByName:actorName(u),deleteReason:why,current:false,active:false,updatedAt:at};expected.set(target,result);
  }else fail('نوع عملية المرفق يحتاج حارسه المتخصص: '+String(action));
  auditShape(u,a,beforeAudit,result,action,at,why);
 }
 if(expected.size!==actual.size)fail('عدد السجلات لا يطابق العمليات المدققة.');
 for(const [key,row]of expected){
  const next=actual.get(key);if(D.equal(next,row))continue;
  // The existing delta protocol omits updatedAt leaves. Only the timestamp
  // proved by the exact lifecycle audit may repair that omitted server leaf;
  // every other property, original precondition and queued byte stays intact.
  const prior=original.get(key),strip=value=>Object.fromEntries(Object.entries(value||{}).filter(([field])=>field!=='updatedAt'));
  if(!prior||!next||!D.equal(strip(next),strip(row))||Object.hasOwn(next,'updatedAt')!==Object.hasOwn(prior,'updatedAt')||!D.equal(next.updatedAt,prior.updatedAt))fail('تغيير المرفق أو تاريخه بلا تدقيق مطابق.');
  canonicalChanges454.push({path:[table,{id:key},'updatedAt'],beforeExists:Object.hasOwn(next,'updatedAt'),before:next.updatedAt??null,afterExists:Object.hasOwn(row,'updatedAt'),after:row.updatedAt??null});
 }
 const pupils=new Set(audits.filter(a=>a.action!=='settings').map(a=>text(a.studentId))),config=A.settings(db);
 for(const pupilId of pupils){let bytes=0;const keys=new Set();for(const row of expected.values())if(same(row.studentId,pupilId)&&!row.deletedAt){if(!Number.isSafeInteger(row.size)||row.size<0)fail('عداد حجم المرفق غير صالح.');bytes+=row.size;if(row.current!==false){if(keys.has(row.logicalKey))fail('نسختان حاليتان للمرفق نفسه.');keys.add(row.logicalKey);}}
  if(!Number.isSafeInteger(bytes)||bytes>config.maxStudentBytes)fail('تجاوز إجمالي مرفقات الطالب مع حفظ الإصدارات.');
 }
 return {canonicalChanges454};
}
root.SchoolNativeAttachments454={validate,actionForRow454};
})(globalThis);
