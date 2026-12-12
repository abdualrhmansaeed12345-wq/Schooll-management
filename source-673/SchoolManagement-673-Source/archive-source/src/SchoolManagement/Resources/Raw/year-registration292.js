(function(w,d){
'use strict';
if(w.SchoolYearRegistration292)return;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rows=(db,key)=>Array.isArray(db?.[key])?db[key]:[];
const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const D=()=>w.db||{},U=()=>w.currentUser||{},R=()=>w.SchoolOnlineRegistration,S=()=>w.SchoolAcademicStructure292Core;
const activeEnrollment=e=>!!e&&e.active!==false&&!e.deletedAt&&!e.cancelledAt&&!['cancelled','deleted','excluded','notCopied','ملغى','محذوف','غير منسوخ'].includes(String(e.status||''));
const roleKey=u=>String(u?.role||'').replace(/[\s_-]/g,'').toLowerCase();
const manager=()=>!!R()?.manager?.(U());
const canRegister=()=>!!R()?.canRegisterManagement718?.(D(),U());
const currentYearId=db=>db?.settings?.academicYearId||'';
let structureRead401=null;
// Private indexes last only for one synchronous read. A save, sync or year
// switch always starts from the current arrays; no permission result is cached.
function enrollmentsForStudent465(db,list,studentId){
 if(structureRead401?.db!==db||list.length<64)return list;
 if(studentId==null)return [];
 const cache=structureRead401.enrollmentIndexes465||(structureRead401.enrollmentIndexes465=new WeakMap());
 let index=cache.get(list);if(!index||index.length!==list.length){const values=new Map();for(const row of list){if(row?.studentId==null)continue;const key=String(row.studentId);if(!values.has(key))values.set(key,[]);values.get(key).push(row);}index={length:list.length,values};cache.set(list,index);}
 return index.values.get(String(studentId))||[];
}
function firstEnrollment465(db,list,studentId){return enrollmentsForStudent465(db,list,studentId).find(e=>same(e.studentId,studentId));}
const currentClasses=db=>{if(structureRead401?.db===db&&structureRead401.classes)return structureRead401.classes;const classes=S()?.classesForYear?.(db,currentYearId(db))||rows(db,'classes').filter(c=>c.active!==false&&!c.deletedAt&&(!(c.yearId||c.academicYearId)||same(c.yearId||c.academicYearId,currentYearId(db))));if(structureRead401?.db===db)structureRead401.classes=classes;return classes;};
function currentCopy(db,source){if(!source)return null;const classes=currentClasses(db);return classes.find(c=>same(c.id,source.id))||classes.find(c=>same(c.copiedFromClassId,source.id))||null;}
const yearName=(db,id)=>rows(db,'years').find(y=>same(y.id,id))?.name||String(id||'—');
const className=(db,id)=>rows(db,'classes').find(c=>same(c.id,id))?.name||'—';
const personName=s=>String(s?.fullName||s?.name||s?.studentName||'').trim()||'طالب';
const statusText=s=>String(s?.status||'').toLowerCase();
const transferOut=s=>/منقول|transferred|transfer-out|outbound/.test(statusText(s))&&!/منقول\s*إلى\s*المدرسة/.test(statusText(s));
const graduated=s=>/متخرج|graduated|graduate/.test(statusText(s));
const withdrawn=s=>/منسحب|withdrawn|متوقف|stopped|historical|تاريخي/.test(statusText(s));
// Importing historic grades does not reopen the archived year or convert it
// into an active school year. Only the next year's NORMAL registration/promotion
// may read its completed, verified previous-year enrollment as a source.
// Preserve the first active historical enrollment, including its class. The
// reader belongs to this scope or the detached preview, never the next session.
function historicalReader759(db,previousId){
 let verified=null;
 function build(){
  const result=new Set(),year=rows(db,'years').find(y=>same(y.id,previousId));
  if(year?.historical!==true||year.archived!==true)return result;
  const first=new Map();
  for(const e of rows(db,'enrollments')){
   if(!activeEnrollment(e)||e.historical!==true||e.studentId==null||!same(e.yearId,previousId))continue;
   const key=String(e.studentId);if(!first.has(key))first.set(key,e.classId);
  }
  for(const h of rows(db,'academicHistory')){
   if(h?.historicalImport452!==1||h.imported!==true||h.studentId==null||!same(h.yearId,previousId))continue;
   const key=String(h.studentId);if(same(h.classId,first.get(key)))result.add(key);
  }
  return result;
 }
 return student=>{
  if(!student||student.id==null||student.active===false||!student.historicalOnly||
     !/^(historical|تاريخي)$/i.test(statusText(student)))return false;
  return (verified??=build()).has(String(student.id));
 };
}
function previousYearId(db,yearId=currentYearId(db)){
 if(structureRead401?.db!==db)return previousYearRead465(db,yearId);
 const cache=structureRead401.previousYears465||(structureRead401.previousYears465=new Map()),key=String(yearId);if(!cache.has(key))cache.set(key,previousYearRead465(db,yearId));return cache.get(key);
}
function previousYearRead465(db,yearId){
 const close=(db.v12?.yearClosings||[]).filter(x=>x.active!==false&&!x.deletedAt&&same(x.toYearId,yearId)).sort((a,b)=>String(b.closedAt||'').localeCompare(String(a.closedAt||'')))[0];
 if(close?.fromYearId)return close.fromYearId;
 const period=R()?.period?.(db,yearId);if(period?.previousYearId)return period.previousYearId;
 const ys=rows(db,'years').slice().sort((a,b)=>String(a.start||a.name||a.id).localeCompare(String(b.start||b.name||b.id)));
 const i=ys.findIndex(y=>same(y.id,yearId));return i>0?ys[i-1].id:'';
}
function yearOpen(db,id=currentYearId(db)){const y=rows(db,'years').find(x=>same(x.id,id));return !(db.settings?.closedYearIds||[]).some(x=>same(x,id))&&!['closed','archived','مقفلة','مغلقة','مؤرشفة'].includes(String(y?.status||'').toLowerCase());}
function lastEnrollment(db,studentId,beforeYearId=currentYearId(db)){
 const list=enrollmentsForStudent465(db,rows(db,'enrollments'),studentId),core=w.SchoolStudentIdentityCore;if(core?.latestEnrollment)return core.latestEnrollment(list===db.enrollments?db:{...db,enrollments:list},studentId,beforeYearId);
 const order=new Map(rows(db,'years').slice().sort((a,b)=>String(a.start||a.name||a.id).localeCompare(String(b.start||b.name||b.id))).map((year,index)=>[String(year.id),index])),before=order.get(String(beforeYearId));
 return list.filter(e=>activeEnrollment(e)&&same(e.studentId,studentId)&&!same(e.yearId,beforeYearId)&&(before==null||order.get(String(e.yearId))==null||order.get(String(e.yearId))<before)).sort((a,b)=>(order.get(String(b.yearId))??-1)-(order.get(String(a.yearId))??-1))[0]||null;
}
// Administrative graduation is an explicit recorded decision, not an inferred exam result.
function reviewAdministrativeDecision(db,enrollment,yearId,index){
 try{return {decision:R().administrativeDecision635(db,enrollment,yearId,index)};}
 catch(error){return {error:error.message||String(error)};}
}
function administrativeGraduates647(db,prior,yearId){
 const index=R().decisionIndex718(db,yearId),result=new Set();
 for(const e of prior)if(reviewAdministrativeDecision(db,e,yearId,index).decision?.action==='graduate617')result.add(String(e.studentId));
 return result;
}
function studentScope(db){return w.SchoolGradePolicyCore?.withReadScope377?w.SchoolGradePolicyCore.withReadScope377(db,()=>studentScopeRead403(db)):studentScopeRead403(db);}
function studentScopeRead403(db,terminalResults=null,terminalPending=null){
 const yearId=currentYearId(db),previousId=previousYearId(db,yearId),actor=U();
 const scope=roleKey(actor)==='registrar'?w.SchoolRolePermissions292Core?.createReadScopeChecker(db,actor):null;
 const allowed=row=>!scope||scope({...row,yearId},{module:'students'});
 const current=rows(db,'enrollments').filter(e=>activeEnrollment(e)&&same(e.yearId,yearId)&&allowed(e));
 const currentIds=new Set(current.map(e=>String(e.studentId))),prior=rows(db,'enrollments').filter(e=>activeEnrollment(e)&&same(e.yearId,previousId));
 const verifiedHistory759=historicalReader759(db,previousId);
 const priorIds=new Set(prior.map(e=>String(e.studentId))),historicalIds=new Set(rows(db,'enrollments').filter(e=>activeEnrollment(e)&&!same(e.yearId,yearId)).map(e=>String(e.studentId))),eligibleStudents=rows(db,'students').filter(s=>allowed(s)&&!s.deletedAt&&(s.active!==false||transferOut(s)||/transfer|منقول/.test(String(s.registrationType||'').toLowerCase()))),studentMap=new Map(eligibleStudents.map(s=>[String(s.id),s]));
 const extra=rows(db,'students').filter(s=>!currentIds.has(String(s.id))&&(same(s.targetYearId,yearId)||same(s.registrationYearId,yearId)||/مستجد|new|transfer/.test(String(s.registrationType||s.status||'').toLowerCase())));
 const candidates=[...new Set([...priorIds,...historicalIds,...extra.map(s=>String(s.id))])].map(id=>studentMap.get(id)).filter(Boolean);
 const classes=rows(db,'classes').filter(c=>c.active!==false&&!c.deletedAt),period=R()?.period?.(db,yearId),promotion=period?.promotionClassMap||db.settings?.promotionClassMap||{};const priorFirst457=new Map(),classFirst457=new Map(); for(const e of prior)if(e?.studentId!=null&&!priorFirst457.has(String(e.studentId)))priorFirst457.set(String(e.studentId),e); for(const c of classes)if(c?.id!=null&&!classFirst457.has(String(c.id)))classFirst457.set(String(c.id),c); const terminalPassed=db.settings?.usagePolicy617==='financial-administrative'?administrativeGraduates647(db,prior,yearId):new Set(candidates.filter(st=>{const pe=st.id!=null?priorFirst457.get(String(st.id)):null;if(!pe)return false;const pc=pe.classId!=null?classFirst457.get(String(pe.classId)):null;if(!pc)return false;if(promotion[String(pc.id)]||pc.nextClassId)return false;const order=gradeOrder(pc);if(order==null||classes.some(c=>gradeOrder(c)===order+1&&(!pc.branchId||same(c.branchId,pc.branchId))))return false;if(terminalResults){if(terminalPending)terminalPending.push(pe);return terminalResults.get(String(st.id))===true;}try{return R()?.annualResult?.(db,pe)==='passed';}catch(_){return false;}}).map(st=>String(st.id)));const out=candidates.filter(s=>transferOut(s)),grad=candidates.filter(s=>graduated(s)||terminalPassed.has(String(s.id))),withdraw=candidates.filter(s=>withdrawn(s)&&!verifiedHistory759(s));
 const excluded=new Set([...grad,...withdraw].map(s=>String(s.id)));
 const unregistered=candidates.filter(s=>!currentIds.has(String(s.id))&&!excluded.has(String(s.id)));
 const returningTransfer=out.filter(s=>!currentIds.has(String(s.id))&&historicalIds.has(String(s.id)));
 const transferInIds=new Set(current.filter(e=>String(e.registrationType||'').toLowerCase().includes('transfer')||String(e.source||'').toLowerCase().includes('transfer')).map(e=>String(e.studentId)));
 for(const s of rows(db,'students'))if(currentIds.has(String(s.id))&&String(s.registrationType||'').toLowerCase().includes('transfer'))transferInIds.add(String(s.id));
 return {yearId,previousId,current,currentIds,prior,studentMap,candidates,unregistered,transferOut:out,returningTransfer,graduated:grad,withdrawn:withdraw,transferInIds};
}
function summary(db=D()){return summaryFromScope403(db,studentScope(db));}
function summaryFromScope403(db,s){
 const registeredIds=new Set(s.current.map(e=>String(e.studentId)));
 return {yearId:s.yearId,yearName:yearName(db,s.yearId),previousYearId:s.previousId,previousYearName:yearName(db,s.previousId),registered:registeredIds.size,unregistered:s.unregistered.length,transferred:new Set([...s.transferOut.map(x=>String(x.id)),...s.transferInIds]).size,transferredOut:s.transferOut.length,transferredIn:s.transferInIds.size,scope:s};
}
// Display-only summary: no grade index survives a yield and no business save
// uses these partial results. The host/context guard cancels an obsolete view.
async function summaryAsync403(db=D(),current=()=>D()===db){
 const results=new Map(),pending=[],initial=studentScopeRead403(db,results,pending);
 if(!pending.length)return current()?summaryFromScope403(db,initial):null;
 for(let offset=0;offset<pending.length;offset+=24){await registrationYield401();if(!current())return null;const read=()=>{for(const enrollment of pending.slice(offset,offset+24)){try{results.set(String(enrollment.studentId),R().annualResult(db,enrollment)==='passed');}catch(error){results.set(String(enrollment.studentId),false);}}};if(w.SchoolGradePolicyCore?.withReadScope377)w.SchoolGradePolicyCore.withReadScope377(db,read);else read();}
 if(!current())return null;return summaryFromScope403(db,studentScopeRead403(db,results));
}
function gradeOrder(c){const n=Number(c?.gradeOrder??c?.order??c?.grade);return Number.isFinite(n)?n:null;}
function genderReadScope404(db){const G=w.SchoolGenderClasses257;if(!G)return null;if(structureRead401?.db===db)return structureRead401.genderScope404||(structureRead401.genderScope404=G.readScope(db,{yearId:currentYearId(db)}));return G.readScope(db,{yearId:currentYearId(db)});}
function genderTarget404(db,student,target,reference=null){
 const G=w.SchoolGenderClasses257;if(!G||!target)return target;
 const id=G.resolve(db,target.id,student.gender||student.sex||reference?.gender||'',{yearId:currentYearId(db),scope:genderReadScope404(db)});
 return currentClasses(db).find(c=>same(c.id,id))||null;
}
function targetInfo(db,student,forcedClassId='',annualResults403=null){
 const yearId=currentYearId(db),previousId=previousYearId(db,yearId),classes=currentClasses(db);
 const immediate=enrollmentsForStudent465(db,rows(db,'enrollments'),student.id).find(e=>activeEnrollment(e)&&same(e.studentId,student.id)&&same(e.yearId,previousId)),prior=immediate||lastEnrollment(db,student.id,yearId);
 if(!prior){const source=rows(db,'classes').find(c=>same(c.id,student.classId)),direct=genderTarget404(db,student,forcedClassId?classes.find(c=>same(c.id,forcedClassId)):currentCopy(db,source),source);return {prior:null,result:'new',suggested:direct||null,target:direct||null,previousClass:null,lastEnrollmentYearId:'',gapYears:0,returnAfterTransfer:false};}
 const previousClass=classes.find(c=>same(c.id,prior.classId))||rows(db,'classes').find(c=>same(c.id,prior.classId));
 if(!previousClass)throw Error('الصف السابق للطالب غير موجود في هيكل المدرسة.');
 const cachedResult403=db.settings?.usagePolicy617==='financial-administrative'?null:annualResults403?.get(prior);if(cachedResult403?.error)throw cachedResult403.error;
 const result=cachedResult403?cachedResult403.value:R().registrationResult617(db,prior,yearId,{management:true}),period=R()?.period?.(db,yearId),map=period?.promotionClassMap||db.settings?.promotionClassMap||{};
 let suggested=currentCopy(db,previousClass),manualTarget489=false;
 const approvedAdministrative635=db.settings?.usagePolicy617==='financial-administrative'&&R().administrativeDecision635(db,prior,yearId);
 if(approvedAdministrative635)suggested=R().administrativeTarget635(db,prior,yearId);
 else if(result==='passed'||result==='administrative-promote'){
  try{
  const explicit=map[String(previousClass.id)]||previousClass.nextClassId;
  if(explicit){if(!S()?.nextClass)throw Error('خدمة التحقق من الصف التالي غير متاحة؛ أعد فتح النظام قبل الترحيل.');const resolved=currentCopy(db,rows(db,'classes').find(c=>same(c.id,explicit)));suggested=S().nextClass(db,previousClass.id,yearId,{gender:student.gender||student.sex||previousClass.gender||'',scope:genderReadScope404(db),explicitClassId489:resolved?.id||explicit});}
  else if(S()?.nextClass)suggested=S().nextClass(db,previousClass.id,yearId,{gender:student.gender||student.sex||previousClass.gender||'',scope:genderReadScope404(db)});
  else{const order=gradeOrder(previousClass),next=classes.filter(c=>gradeOrder(c)===order+1&&(!previousClass.branchId||same(c.branchId,previousClass.branchId)));if(next.length===1)suggested=next[0];else if(!next.length)suggested=null;else throw Error('يوجد أكثر من صف تالٍ؛ حدد ربط الصف التالي في إعدادات التسجيل.');}

  }catch(error){if(!forcedClassId||!S()?.nextClass)throw error;suggested=S().nextClass(db,previousClass.id,yearId,{gender:student.gender||student.sex||previousClass.gender||'',scope:genderReadScope404(db),explicitClassId489:forcedClassId});manualTarget489=true;}
 }
 if(!suggested&&!['passed','administrative-promote'].includes(result)&&w.SchoolGenderClasses257?.classesForStudent){const choices=w.SchoolGenderClasses257.classesForStudent(db,previousClass,student.gender||student.sex||previousClass.gender||'',{yearId,gradeOrder:gradeOrder(previousClass),studyTypeId:previousClass.studyTypeId,scope:genderReadScope404(db)}),matching=choices.filter(c=>String(c.section||'')===String(previousClass.section||''));if(matching.length===1)suggested=matching[0];else if(choices.length===1)suggested=choices[0];}
 suggested=genderTarget404(db,student,suggested,previousClass);
 const target=forcedClassId?genderTarget404(db,student,classes.find(c=>same(c.id,forcedClassId)),previousClass):suggested;
 const gapYears=w.SchoolStudentIdentityCore?.gapYears?.(db,prior.yearId,yearId)??(immediate?0:null),returnAfterTransfer=!immediate||transferOut(student);
 return {prior,result,suggested,target,previousClass,lastEnrollmentYearId:prior.yearId,gapYears,returnAfterTransfer,manualTarget489};
}
function feeCatalog(db,classId){
 const yearId=currentYearId(db),p=R()?.period?.(db,yearId)||{yearId,fees:[]};
 return R()?.registrationFees?.(db,p,classId)||[];
}
function availableTerms(db){
 const p=R()?.period?.(db,currentYearId(db)),rules=p?.termPolicies;
 const out=[];if(!rules||rules.first!==false)out.push('first');if(!rules||rules.second!==false)out.push('second');return out;
}
function capacity(db,classId){
 const y=currentYearId(db),p=R()?.period?.(db,y)||{yearId:y},limit=R().registrationCapacity403(db,p,classId),used=R().occupiedSeats(db,p,classId);return {capacity:limit,used,remaining:limit?Math.max(0,limit-used):null};
}
function registrationType(student,info){if(info.prior)return 'returning';const raw=String(student.registrationType||'').toLowerCase();return raw.includes('transfer')?'transfer':'new';}
function buildRequest(db,student,input,actor=U(),annualResults403=null){
 const yearId=currentYearId(db);
 if(rows(db,'enrollments').some(e=>activeEnrollment(e)&&same(e.studentId,student.id)&&same(e.yearId,yearId)))throw Error('الطالب مسجل لهذا العام بالفعل.');
 if(rows(db.v12,'registrationRequests').some(r=>same(r.studentId,student.id)&&same(r.yearId,yearId)&&!['rejected','مرفوض','cancelled','canceled'].includes(String(r.status).trim().toLowerCase())))throw Error('يوجد طلب تسجيل لهذا الطالب في هذه السنة؛ راجع الطلب الموجود.');
 if(!R().canRegisterManagement718(db,actor,{...student,studentId:student.id,yearId}))throw Error('تسجيل الطالب خارج نطاق حسابك.');
 const info=targetInfo(db,student,input.requestedClassId403||input.classId,annualResults403);
 if(info.target&&!R().canRegisterManagement718(db,actor,{studentId:student.id,yearId,classId:info.target.id,branchId:info.target.branchId||student.branchId||''}))throw Error('الشعبة خارج نطاق حسابك.');
 if(!info.target)throw Error(info.result==='passed'?'لا يوجد صف تالٍ معرف؛ راجع حالة التخرج أو اربط الصف التالي.':'حدد الصف المطلوب للتسجيل.');
 if(info.manualTarget489&&(!R().manager(actor)||String(input.overrideReason||'').trim().length<5))throw Error('تحديد شعبة بدل الربط الملتبس يحتاج مديرًا وسببًا موثقًا.');
 if(info.prior&&['passed','administrative-promote'].includes(info.result)&&!info.suggested){if(!R().manager(actor)||String(input.overrideReason||'').trim().length<5)throw Error('الطالب ناجح في آخر صف معرف؛ تسجيله في صف آخر يحتاج مديراً وسبباً موثقاً.');}if(info.suggested&&!same(info.target.id,info.suggested.id)){if(!R().manager(actor))throw Error('تغيير الصف المقترح متاح لمدير المدرسة فقط.');if(String(input.overrideReason||'').trim().length<5)throw Error('اكتب سبب تغيير الصف المقترح.');}
 if(info.prior&&db.settings?.usagePolicy617==='financial-administrative'&&info.suggested&&!same(info.suggested.id,info.target.id))throw Error('اختر الشعبة المعتمدة في قرار الإدارة.');
 const requested=info.target,gender404=student.gender||student.sex||info.previousClass?.gender||'';if(!input.capacityOverride)info.target=R().allocateClass403(db,R().period(db,yearId),requested,{management:true,actor,gender:gender404,genderScope404:genderReadScope404(db)});else if(w.SchoolGenderClasses257){const id404=w.SchoolGenderClasses257.resolve(db,requested.id,gender404,{actor,yearId,scope:genderReadScope404(db)});info.target=currentClasses(db).find(c=>same(c.id,id404));}
 if(input.expectedClassId403&&!same(input.expectedClassId403,info.target.id))throw Error('تغيرت سعة الشعبة منذ فتح النموذج؛ أعد فتحه لمراجعة الشعبة والرسوم قبل الحفظ.');
 if(info.prior&&db.settings?.usagePolicy617==='financial-administrative'&&!same(requested.id,info.target.id))throw Error('تغيّرت سعة الشعبة المعتمدة؛ راجع التسجيل.');
 const cap=capacity(db,info.target.id);if(cap.remaining===0&&!input.capacityOverride)throw Error('الفصل ممتلئ حسب السعة المحددة.');if(cap.remaining===0&&(!R().manager(actor)||String(input.overrideReason||'').trim().length<5))throw Error('تجاوز السعة يحتاج مديراً وسبباً إدارياً.');
 const academicOnly674=input.academicOnly674===true;if(academicOnly674&&(!R().manager(actor)||actor.deletedAt))throw Error('التسجيل الأكاديمي دون فواتير متاح للمدير فقط.');
 const available=academicOnly674?[]:feeCatalog(db,info.target.id),picked=new Set(academicOnly674?[]:(input.selectedFeeIds||[]).map(String));
 if(!same(requested.id,info.target.id)&&[...picked].some(id=>!available.some(f=>String(f.id)===id)))throw Error('تغيرت الشعبة؛ افتح النموذج واختر خدماتها قبل التسجيل.');
 const fees=available.filter(f=>!f.optional||picked.has(String(f.id))),total=Math.round((fees.reduce((n,f)=>n+Number(f.amount||0),0)+Number.EPSILON)*100)/100,schoolType=String(db.settings?.schoolType||'');if(!academicOnly674&&total===0&&!/حكومي|government|public/i.test(schoolType))throw Error('لم تُعرّف رسوم التسجيل لهذا الصف؛ عرّف الرسوم أولاً قبل التسجيل الإداري.');
 const terms=availableTerms(db),type=input.registrationType||registrationType(student,info),term=input.entryTerm||terms[0];if(!term||!terms.includes(term))throw Error('الفصل الدراسي مغلق للتسجيل؛ افتحه من إعدادات التسجيل أولاً.');
 return {info,request:{id:'MREG-'+yearId+'-'+student.id+'-'+Date.now().toString(36),source:'management',...(academicOnly674?{academicOnly674:true}:{}),registrationType:type,userId:actor.id,guardianId:student.guardianId||'',studentId:student.id,yearId,entryTerm:term,previousYearId:info.lastEnrollmentYearId||previousYearId(db,yearId),previousClassId:info.prior?.classId||'',lastEnrollmentYearId:info.lastEnrollmentYearId||'',gapYears:info.gapYears,returnAfterTransfer:info.returnAfterTransfer,classId:info.target.id,...(!same(requested.id,info.target.id)?{requestedClassId403:requested.id}:{}),branchId:info.target.branchId??'',priorResult:info.result,fees,total,minimumPayment:0,paidAmount:0,status:'pending',overrideReason:String(input.overrideReason||'').trim(),capacityOverride:!!input.capacityOverride,createdAt:new Date().toISOString(),createdBy:actor.id}};
}
function registerStudent(studentId,input={}){return registerStudent401(studentId,input);}
function registrationCheckpoint403(db,lease432=null){w.SchoolLocalValidation512?.prepareAuditHistory?.(db);return lease432&&w.SchoolLocalCheckpoint403?.captureShared432?w.SchoolLocalCheckpoint403.captureShared432(db,lease432):w.SchoolLocalCheckpoint403?w.SchoolLocalCheckpoint403.capture(db):JSON.stringify(db);}
function restoreRegistration401(db,snapshot,error){if(w.SchoolLocalValidation512?.ownsRollback529?.(error,db))return;if(w.SchoolLocalCheckpoint403?.isCheckpoint(snapshot))return w.SchoolLocalCheckpoint403.restore(db,snapshot);const restored=JSON.parse(snapshot);for(const key of Object.keys(db))delete db[key];Object.assign(db,restored);}
function saveRegistration403(db,snapshot,label){const save=()=>{if(typeof w.saveDb!=='function'||w.saveDb(label)===false)throw Error('تعذر حفظ التسجيل على الجهاز. لم تُنشأ فاتورة أو تسجيل؛ أعد المحاولة.');};try{return w.SchoolLocalCheckpoint403?.isCheckpoint(snapshot)?w.SchoolLocalCheckpoint403.run(db,snapshot,save):save();}catch(error){restoreRegistration401(db,snapshot,error);throw error;}}
function registerStudent401(studentId,input={},batch401=null){
 const db=D();if(!canRegister())throw Error('تسجيل الطلاب لهذا العام يحتاج صلاحية تسجيل الطلاب.');
 const yearId=currentYearId(db);if(!yearId||!yearOpen(db,yearId))throw Error('السنة الحالية غير مفتوحة للتسجيل.');
 if(rows(db,'enrollments').some(e=>activeEnrollment(e)&&same(e.yearId,yearId)&&same(e.studentId,studentId)))throw Error('الطالب مسجل لهذا العام بالفعل.');
 const student=rows(db,'students').find(s=>same(s.id,studentId)&&!s.deletedAt);if(!student)throw Error('ملف الطالب غير موجود.');
 const registrationDate=R().managementRegistrationDate331(db,yearId,input.registrationDate),built=batch401?.built||buildRequest(db,student,input);
 built.request.registrationDate=registrationDate;
 const checkpoint=batch401?.checkpoint||registrationCheckpoint403(db);
 try{
  const apply=()=>applyManagement718(db,U(),student,built);
  const result=w.SchoolLocalCheckpoint403?.isCheckpoint(checkpoint)?w.SchoolLocalCheckpoint403.run(db,checkpoint,apply):apply();
  if(!batch401)saveRegistration403(db,checkpoint,'تسجيل الطالب '+personName(student)+' للعام '+yearName(db,yearId));
  return result;
 }catch(error){if(!batch401)restoreRegistration401(db,checkpoint,error);throw error;}
}
function applyManagement718(db,actor,student,built){
 const yearId=built.request.yearId,oldStatus=student.status||'',oldActive=student.active;
 db.v12=db.v12||{};db.v12.registrationRequests=Array.isArray(db.v12.registrationRequests)?db.v12.registrationRequests:[];
 db.v12.registrationRequests.push(built.request);
 Object.assign(student,{classId:built.request.classId,branchId:built.request.branchId,status:'نشط',active:true,registrationType:built.request.registrationType});
 const result=R().approveRegistration(db,actor,built.request.id,{transferVerified:true});
 Object.assign(result.enrollment,{registrationType:built.request.registrationType,entryTerm:built.request.entryTerm,source:'management',overrideReason:built.request.overrideReason,previousYearId:built.request.previousYearId,lastEnrollmentYearId:built.request.lastEnrollmentYearId,returnAfterTransfer:built.request.returnAfterTransfer});
 Object.assign(student,{classId:built.request.classId,branchId:built.request.branchId,status:'نشط',active:true,registrationType:built.request.registrationType,returnAfterTransfer:built.request.returnAfterTransfer,lastEnrollmentYearId:built.request.lastEnrollmentYearId,updatedAt:new Date().toISOString()});
 if(built.request.returnAfterTransfer){db.v12.studentStatusHistory=Array.isArray(db.v12.studentStatusHistory)?db.v12.studentStatusHistory:[];db.v12.studentStatusHistory.push({id:'RETURN-'+built.request.id,studentId:student.id,studentNo:student.studentNo||student.code||'',fromStatus:oldStatus,fromActive:oldActive!==false,fromYearId:built.request.lastEnrollmentYearId,toStatus:'نشط',toYearId:yearId,classId:built.request.classId,action:'return-after-transfer',at:student.updatedAt,userId:actor.id});}
 if(result.invoice)Object.assign(result.invoice,{registrationSource:'management',registrationRequestId:built.request.id});
 return result;
}
if(!d){w.SchoolManagementRegistration392={buildRequest,applyManagement718};return;}
// One synchronous read scope shares grade indexes only while no mutation can run.
function registrationRead401(callback,database=D()){const previous=structureRead401;if(previous?.db===database)return callback();structureRead401={db:database};try{return w.SchoolGradePolicyCore?.withReadScope377?w.SchoolGradePolicyCore.withReadScope377(database,callback):callback();}finally{structureRead401=previous;}}
function registrationYield401(){return new Promise(resolve=>{if(typeof w.requestAnimationFrame==='function'&&!d.hidden)w.requestAnimationFrame(()=>setTimeout(resolve,0));else setTimeout(resolve,0);});}
// A display query gets its own detached academic image. Its grade indexes can
// then survive yields without caching a mutable school or copying its journal,
// invoices, attachments and old grade bodies unrelated to the last enrollments.
async function registrationSnapshot455(database,current){
 const stamp=()=>{const values=['students','enrollments','yearTransitions','years','classes','subjects','classSubjects','classCurricula','gradeLevels292','academicStages292','terms','termStates','schoolRooms','grades','monthlyAssessments','certificates','annualResults','examResults','results','savedResults','resultSummaries','registrationAnnualResults','academicHistory'].flatMap(key=>[database[key],Array.isArray(database[key])?database[key].length:0]);for(const key of ['gradeSubmissions','gradeReopenGrants','gradePublicationEvents','unlockRequests','yearClosings','registrationPeriods','registrationRequests','branches250','schoolProfile','annualResults','academicHistory']){const value=database.v12?.[key];values.push(value,Array.isArray(value)?value.length:0);}return[database.settings,database.settings?.usagePolicy617,currentYearId(database),...values,database.v12?.operationCount,database.v12?.tenant?.revision,w.__schoolNativeSaveGeneration,bulkPreviewEpoch489];},initial=stamp();
 const unchanged=()=>current()&&stamp().every((value,i)=>value===initial[i]),clone=value=>w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(value):JSON.parse(JSON.stringify(value)),snapshot={settings:{},v12:{}};
 const local=new Set(['offlineAccount','officeBaseline','managerCredential375','localWorkspace435','hybridLink435','syncV6']);
 for(const[key,value]of Object.entries(database.settings||{}))if(!local.has(key)&&value!==undefined)snapshot.settings[key]=clone(value);
 const ordered=new Map(rows(database,'years').slice().sort((a,b)=>String(a.start||a.name||a.id).localeCompare(String(b.start||b.name||b.id))).map((year,i)=>[String(year.id),i])),yearId=currentYearId(database),last=new Map();
 for(const enrollment of rows(database,'enrollments'))if(activeEnrollment(enrollment)&&!same(enrollment.yearId,yearId)&&(ordered.get(String(yearId))==null||ordered.get(String(enrollment.yearId))==null||ordered.get(String(enrollment.yearId))<ordered.get(String(yearId)))){const key=String(enrollment.studentId),old=last.get(key);if(!old||(ordered.get(String(enrollment.yearId))??-1)>(ordered.get(String(old.yearId))??-1))last.set(key,enrollment);}
 const pairs=new Set([...last.values()].map(e=>String(e.studentId)+'|'+String(e.yearId))),years=new Set([...last.values()].map(e=>String(e.yearId)));
 const previous455=previousYearId(database,yearId);for(const enrollment of rows(database,'enrollments'))if(activeEnrollment(enrollment)&&same(enrollment.yearId,previous455)){pairs.add(String(enrollment.studentId)+'|'+String(enrollment.yearId));years.add(String(enrollment.yearId));}
 const selected=row=>!row?.yearId&&!row?.academicYearId||!row?.studentId?(!row?.yearId&&!row?.academicYearId||years.has(String(row.yearId||row.academicYearId))):pairs.has(String(row.studentId)+'|'+String(row.yearId||row.academicYearId));
 const academic=['grades','monthlyAssessments','gradeSubmissions','gradeReopenGrants','gradePublicationEvents','certificates','annualResults','examResults','results','savedResults','resultSummaries','registrationAnnualResults','academicHistory'];
 const definitions=['yearTransitions','years','classes','subjects','classSubjects','classCurricula','gradeLevels292','academicStages292','terms','termStates','schoolRooms','enrollments'];
 const studentKeys=['id','name','fullName','studentName','classId','classroomId','studentNo','code','phone','guardianPhone','status','active','deletedAt','registrationType','targetYearId','registrationYearId','gender','sex','branchId','historicalOnly'];
 for(const key of [...definitions,'students',...academic]){
  const input=rows(database,key),out=[];let scanned=0;
  for(const row of input){if(!academic.includes(key)||selected(row))out.push(clone(key==='students'?Object.fromEntries(studentKeys.filter(k=>Object.hasOwn(row,k)).map(k=>[k,row[k]])):row));if(++scanned%250===0){await registrationYield401();if(!unchanged())return null;}}
  if(Object.hasOwn(database,key)||out.length)snapshot[key]=out;
 }
 for(const key of [...academic,'unlockRequests','yearClosings','registrationPeriods','registrationRequests','branches250','schoolProfile']){
  const input=database.v12?.[key];if(input===undefined)continue;
  if(!Array.isArray(input)){snapshot.v12[key]=clone(input);continue;}
  const out=[];let scanned=0;for(const row of input){if(!academic.includes(key)||selected(row))out.push(clone(row));if(++scanned%250===0){await registrationYield401();if(!unchanged())return null;}}snapshot.v12[key]=out;
 }
 return unchanged()?{database:snapshot,current:unchanged}:null;
}
let registrationJob458=null;
function registrationStatus458(){
 const host=d.getElementById("yr392Job458");if(!host)return;
 const j=registrationJob458;host.textContent=j?.message||"";host.hidden=!j;
}
function registrationReport458(message,running,total){
 registrationJob458={running:!!running,total:Number(total||0),message};registrationStatus458();
}
let batchRegistrationBusy392=false;
let bulkPreviewCache489=new WeakMap(),bulkPreviewEpoch489=0;
function clearBulkPreview489(){bulkPreviewEpoch489++;bulkPreviewCache489=new WeakMap();}
d.addEventListener('school-sync-applied',event=>{
 if(event.detail?.businessChanged===false)return;
 clearBulkPreview489();
 if(d.getElementById('yrRegistrationLoading')){show();return;}
 if(d.getElementById('yr292Body')&&canRegister())refreshListOnly();
});
d.addEventListener('school:session',clearBulkPreview489);
async function bulkCandidates401(database,classId='',selected=null,current=()=>D()===database,index489=null){
 const view455=await registrationSnapshot455(database,current);if(!view455)throw Error('تغيرت بيانات التسجيل أثناء تجهيز القائمة؛ اختر الفصل مجددًا.');const snapshot=view455.database;
 const reader=w.SchoolGradePolicyCore?.createReadSnapshotScope377?.(snapshot),structural489={db:snapshot};
 const scoped489=callback=>{const previous=structureRead401;structureRead401=structural489;try{return callback();}finally{structureRead401=previous;}};
 const read=callback=>reader?reader.read(()=>scoped489(callback)):w.SchoolGradePolicyCore?.withReadScope377?w.SchoolGradePolicyCore.withReadScope377(snapshot,()=>scoped489(callback)):scoped489(callback);
 if(index489){index489.byClass=new Map();index489.current=view455.current;}
 try{
 const wanted=selected==null?null:new Set(selected.map(String)),scope=read(()=>studentScope(snapshot)),source=scope.unregistered.filter(student=>!wanted||wanted.has(String(student.id))),result=[];
 for(let offset=0;offset<source.length;offset+=24){
  await registrationYield401();if(!view455.current())throw Error('تغيرت الشاشة أو الحساب أثناء تجهيز الطلاب؛ حدّث القائمة.');
  result.push(...read(()=>source.slice(offset,offset+24).filter(student=>{const target=classId||index489?String(intendedClassId(snapshot,student,scope)):'';if(index489){if(!index489.byClass.has(target))index489.byClass.set(target,[]);index489.byClass.get(target).push(student);}return!classId||same(target,classId);})));
 }
 return result;
 }finally{reader?.dispose();}
}
// The reusable result is display-only, tied to one native modal and save generation.
// Admissions always call bulkCandidates401 again and validate live fees/capacity.
async function bulkPreview489(database,classId,form,current=()=>D()===database){
 if(w.__schoolNativeHost!==true||!Number.isSafeInteger(w.__schoolNativeSaveGeneration))return bulkCandidates401(database,classId,null,current);
 const actor=U(),yearId=currentYearId(database),epoch=bulkPreviewEpoch489;
 let cached=bulkPreviewCache489.get(form);
 if(!cached||cached.database!==database||cached.actor!==actor||cached.epoch!==epoch||!cached.alive()||cached.ready&&!cached.ready.current()){
  const alive=()=>D()===database&&U()===actor&&same(currentYearId(database),yearId)&&d.getElementById('yr392AllForm')===form&&bulkPreviewEpoch489===epoch&&manager()&&!actor.deletedAt;
  cached={database,actor,epoch,alive,ready:null,promise:null};
  const item=cached;item.promise=(async()=>{const index={};await bulkCandidates401(database,'',null,alive,index);if(!alive()||!index.current())throw Error('تغيرت بيانات التسجيل أثناء تجهيز القائمة؛ اختر الفصل مجددًا.');item.ready=index;return index;})().catch(error=>{if(bulkPreviewCache489.get(form)===item)bulkPreviewCache489.delete(form);throw error;});
  bulkPreviewCache489.set(form,item);
 }
 const index=await cached.promise;if(!current()||!cached.alive()||!index.current())throw Error('تغيرت الشاشة أو الحساب أثناء تجهيز الطلاب؛ حدّث القائمة.');
 return(index.byClass.get(String(classId))||[]).slice();
}
async function registrationCommit401(){
 if(!w.__schoolNativeHost)return;
 if(typeof w.SchoolAutoSync?.flushLocal400==='function'){if(await w.SchoolAutoSync.flushLocal400()===false)throw Error('لم يتأكد حفظ التسجيل محليًا.');return;}
 if(typeof w.SchoolOfflineData?.committed!=='function')throw Error('خدمة تأكيد الحفظ المحلي غير متاحة.');
 if(await w.SchoolOfflineData.committed()===false)throw Error('لم يصل تأكيد الحفظ المحلي للتسجيل.');
}
// Only previous results are read ahead. Release the read scope before any
// approval changes the database; allocation, fees and permissions remain live.
// The group runs without yielding, and the next ACK creates a fresh result map.
function registrationResults403(database,ids){
 const results=new WeakMap(),yearId=currentYearId(database),previousId=previousYearId(database,yearId);
 return registrationRead401(()=>{for(const id of ids){
  const prior=enrollmentsForStudent465(database,rows(database,'enrollments'),id).find(e=>activeEnrollment(e)&&same(e.studentId,id)&&same(e.yearId,previousId))||lastEnrollment(database,id,yearId);
  if(!prior||results.has(prior))continue;
  try{results.set(prior,{value:R().registrationResult617(database,prior,yearId,{management:true})});}catch(error){results.set(prior,{error});}
 }return results;});
}
async function registerAll392(input={},progress=()=>{}){
 if(!manager()||U().deletedAt)throw Error('التسجيل الجماعي متاح للمدير فقط.');
 if(batchRegistrationBusy392)throw Error('التسجيل الجماعي جارٍ بالفعل.');
 const database=D(),actor=U(),yearId=currentYearId(database),classId=String(input.classId||''),result={registered:[],skipped:[],unconfirmed:[],stopped:false};
 R().managementRegistrationDate331(database,yearId,input.registrationDate);
 if(!yearOpen(database,yearId))throw Error('السنة الحالية غير مفتوحة للتسجيل.');
 if(classId&&!currentClasses(database).some(c=>same(c.id,classId)))throw Error('اختر فصلًا متاحًا في السنة الحالية.');
 const sameContext=()=>D()===database&&U()===actor&&same(currentYearId(database),yearId)&&manager()&&!actor.deletedAt&&yearOpen(database,yearId);
 batchRegistrationBusy392=true;
 let releaseSync402=null,snapshotLease432=null;
 try{
 if(typeof w.SchoolAutoSync?.holdLocalWrites402==='function')releaseSync402=await w.SchoolAutoSync.holdLocalWrites402();
 const candidates=await bulkCandidates401(database,classId,input.studentIds,sameContext),eligible=new Map(candidates.map(s=>[String(s.id),s]));
 if(!sameContext())throw Error('تغير الحساب أو السنة أثناء تجهيز التسجيل.');
 const selected=input.studentIds==null?[...eligible.keys()]:[...new Set(input.studentIds.map(String))];
 if(selected.some(id=>!eligible.has(id)))throw Error('تغيرت أهلية أحد الطلاب أو أنه خارج الفصل المختار؛ حدّث القائمة ثم حدد الطلاب.');
 const ids=selected.map(id=>eligible.get(id).id);
 // Sharing repays its comparison overhead across three or more save groups.
 // Small selections keep the original independent checkpoint for each group.
 if(ids.length>16)snapshotLease432=w.SchoolLocalCheckpoint403?.beginShared432?.(database)||null;
 const chunkSize455=24;
 for(let offset=0;offset<ids.length;offset+=chunkSize455){
  await registrationYield401();
  if(!sameContext()){result.stopped=true;break;}
  // One local checkpoint covers at most24 individually guarded admissions.
  // A synchronous failure restores this whole chunk; previously ACKed chunks stay.
  const group403=ids.slice(offset,offset+chunkSize455),annualResults403=registrationResults403(database,group403);
  let checkpoint=null,chunk=[];
  try{for(const id of group403){
   const student=rows(database,'students').find(s=>same(s.id,id)&&!s.deletedAt),choice489=input.promotionChoices489?.[String(id)],itemInput489=choice489?{...input,classId:choice489,requestedClassId403:choice489,expectedClassId403:choice489,overrideReason:'تحديد شعبة ضمن الصف الرسمي في معاينة الترفيع المعتمدة'}:input;let built;
   try{if(!student)throw Error('ملف الطالب غير موجود.');if(rows(database,'enrollments').some(e=>activeEnrollment(e)&&same(e.yearId,yearId)&&same(e.studentId,id)))throw Error('الطالب مسجل لهذا العام بالفعل.');built=registrationRead401(()=>buildRequest(database,student,itemInput489,U(),annualResults403));const reviewed489=input.promotionReview489?.[String(id)];if(reviewed489&&(built.info.result!==reviewed489.result||S()?.classOfficialGrade489?.(database,built.info.target)?.code!==reviewed489.officialGradeCode489))throw Error('تغيرت نتيجة الطالب أو الصف الرسمي منذ المعاينة.');}
   catch(error){result.skipped.push({id,name:personName(student),reason:error.message});continue;}
   checkpoint??=registrationCheckpoint403(database,snapshotLease432);
   const out=registerStudent401(id,itemInput489,{built,checkpoint});chunk.push({id,name:personName(student),invoiceId:out.invoice?.id});
  }
  if(chunk.length)saveRegistration403(database,checkpoint,'تسجيل '+chunk.length+' طلاب للعام '+yearName(database,yearId));
  }catch(error){if(checkpoint)restoreRegistration401(database,checkpoint,error);result.skipped.push({reason:error.message,name:'مجموعة التسجيل'});result.stopped=true;break;}
  if(chunk.length){try{await registrationCommit401();result.registered.push(...chunk);}catch(error){result.unconfirmed.push(...chunk.map(x=>({...x,reason:error.message})));result.stopped=true;break;}}
  progress(result,ids.length);
 }}finally{if(snapshotLease432)w.SchoolLocalCheckpoint403?.releaseShared432?.(snapshotLease432);releaseSync402?.();batchRegistrationBusy392=false;}
 return result;
}

async function previewPromotion489(yearId=currentYearId(D()),current=()=>true){
 const database=D(),actor=U(),originalYear=currentYearId(database);if(!manager())throw Error('معاينة الترفيع متاحة لمدير المدرسة المخول.');
 if(!rows(database,'years').some(y=>same(y.id,yearId)))throw Error('اختر السنة المستهدفة.');
 const context=()=>current()&&D()===database&&U()===actor&&same(currentYearId(database),originalYear)&&manager();
 const targetDatabase={...database,settings:{...database.settings,academicYearId:yearId}};
 const view=await registrationSnapshot455(targetDatabase,context);if(!view)throw Error('تغيرت بيانات السنة؛ أعد المعاينة.');
 const snapshot=view.database,reader=w.SchoolGradePolicyCore?.createReadSnapshotScope377?.(snapshot),structure={db:snapshot};
 const read=callback=>{const previous=structureRead401;structureRead401=structure;try{return reader?reader.read(callback):callback();}finally{structureRead401=previous;}};
 try{
  const sourceYearId=previousYearId(snapshot,yearId),students=new Map(rows(snapshot,'students').map(s=>[String(s.id),s])),existing=new Map(rows(snapshot,'enrollments').filter(e=>activeEnrollment(e)&&same(e.yearId,yearId)).map(e=>[String(e.studentId),e])),prior=new Map();
  for(const e of rows(snapshot,'enrollments'))if(activeEnrollment(e)&&same(e.yearId,sourceYearId)&&!prior.has(String(e.studentId)))prior.set(String(e.studentId),e);
  const graduation647=snapshot.settings?.usagePolicy617==='financial-administrative'?administrativeGraduates647(snapshot,[...prior.values()],yearId):new Set();
  const verifiedHistory759=historicalReader759(snapshot,sourceYearId);
  const decisionSections=new Map(),seatAvailability=new Map(),decisionIndex=R().decisionIndex718(snapshot,yearId);
  const requested=new Set(rows(snapshot.v12,'registrationRequests').filter(r=>same(r.yearId,yearId)&&!['rejected','cancelled','canceled','مرفوض'].includes(r.status)).map(r=>String(r.studentId)));
  const values=[...prior.values()],items=[],counts={passed:0,failed:0,ready:0,missingClass:0,chooseClass:0,missingResult:0,graduated:0,registered:0,excluded:0};
  for(let offset=0;offset<values.length;offset+=24){
   await registrationYield401();if(!context()||!view.current())throw Error('تغيرت البيانات أثناء المعاينة؛ أعد الفحص.');
   read(()=>{for(const enrollment of values.slice(offset,offset+24)){
    const student=students.get(String(enrollment.studentId));if(!student||student.deletedAt)continue;
    const previousClass=rows(snapshot,'classes').find(c=>same(c.id,enrollment.classId)),sourceGrade=S()?.classOfficialGrade489?.(snapshot,previousClass),row={studentId:student.id,name:personName(student),studentNo:student.studentNo||student.code||'',previousClassId:enrollment.classId,previousClassName:className(snapshot,enrollment.classId),sourceYearId,result:'',status:'',message:'',choices:[],targetId:'',officialGradeCode489:''};
    if(snapshot.settings?.usagePolicy617==='financial-administrative'){
     row.sourceSection=previousClass?.section||'';row.branchKey=previousClass?.branchId||student.branchId||'';if(actor.branchId&&!actor.isFullAdmin&&!same(actor.branchId,row.branchKey))continue;
     row.branchName=rows(snapshot.v12,'branches250').find(b=>same(b.id,row.branchKey))?.name||row.branchKey;
     row.gradeKey=sourceGrade?.order||gradeOrder(previousClass);row.gradeName=sourceGrade?.name||String(row.gradeKey);row.finalGrade=Number(row.gradeKey)===12;
     const review=reviewAdministrativeDecision(snapshot,enrollment,yearId,decisionIndex);
     if(review.error){row.status='missingResult';row.message=review.error;counts.missingResult++;items.push(row);continue;}
     const decision=review.decision;
     row.approvedAction=labels688[decision?.action]?decision.action:'';
     row.baseDecision=decision&&(same(decision.id,R().decisionId688(yearId,student.id))||decision.revision718>0)?decision.id:'';
     const openDecision=!requested.has(String(student.id))&&!existing.has(String(student.id))&&student.active!==false&&(!withdrawn(student)||verifiedHistory759(student))&&!transferOut(student)&&!graduated(student);
     row.canCorrect=!!row.baseDecision&&openDecision;
     row.editable=openDecision&&!row.baseDecision&&(!decision||['pending688','stay','promote617'].includes(decision.action));
     row.options={};if(row.editable||row.canCorrect)for(const action of ['stay','promote617']){
      try{
       const key=JSON.stringify([enrollment.classId,student.gender||student.sex||'',action]);
       if(!decisionSections.has(key))decisionSections.set(key,R().decisionOptions688(snapshot,enrollment,action).map(c=>{
        if(!seatAvailability.has(c.id))seatAvailability.set(c.id,capacity(snapshot,c.id).remaining);
        return {id:c.id,label:[c.name,c.section].filter(Boolean).join(' · '),section:c.section||'',remaining:seatAvailability.get(c.id),full:seatAvailability.get(c.id)===0};
       }));row.options[action]=decisionSections.get(key);
      }
      catch(error){row.optionError=error.message;}
     }
    }
    if(existing.has(String(student.id))){row.status='registered';row.targetId=existing.get(String(student.id)).classId;row.message='مسجل في السنة المستهدفة';counts.registered++;items.push(row);continue;}
    if(student.active===false||(withdrawn(student)&&!verifiedHistory759(student))||transferOut(student)||graduated(student)){row.status='excluded';row.message='ملف غير مرشح للترحيل التلقائي';counts.excluded++;items.push(row);continue;}
    if(graduation647.has(String(student.id))){row.status='graduated';row.result='administrative-graduate';row.message='تخرج حسب قرار الإدارة المعتمد دون درجات';counts.graduated++;items.push(row);continue;}
    try{
     row.result=R().registrationResult617(snapshot,enrollment,yearId,{management:true,decisionIndex});if(!['passed','failed','administrative-promote','administrative-stay'].includes(row.result))throw Error('النتيجة السنوية غير مكتملة أو غير معتمدة.');if(row.result==='passed'||row.result==='failed')counts[row.result]++;
     if(!sourceGrade)throw Error('اربط الصف السابق بالدليل الرسمي قبل الترفيع.');
     const next=S().officialGrade489(sourceGrade.order+(['passed','administrative-promote'].includes(row.result)?1:0));
     if(!next&&row.result==='passed'&&sourceGrade.order===12){row.status='graduated';row.message='ناجح في الثالث الثانوي — نهاية الهيكل';counts.graduated++;items.push(row);continue;}
     if(!next)throw Error('تعذر تحديد الصف الرسمي المستهدف.');row.officialGradeCode489=next.code;
     const gender=student.gender||student.sex||previousClass?.gender||'',G=w.SchoolGenderClasses257;
     const choices=G?.classesForStudent?G.classesForStudent(snapshot,previousClass,gender,{yearId,gradeOrder:next.order,scope:genderReadScope404(snapshot)}):currentClasses(snapshot).filter(c=>S().classOfficialGrade489(snapshot,c)?.code===next.code&&(!previousClass?.branchId||same(c.branchId,previousClass.branchId))&&(!gender||gender==='mixed'||!c.gender||c.gender==='mixed'||same(c.gender,gender)));
     row.choices=choices.filter(c=>S().classOfficialGrade489(snapshot,c)?.code===next.code).map(c=>({id:c.id,name:c.name||c.id,section:c.section||'',gender:c.gender||'mixed',capacity:Number(c.capacity)||0}));
     if(!row.choices.length){row.status='missingClass';row.message='أنشئ شعبة مناسبة في '+next.name+' والجنس والفرع الصحيحين.';counts.missingClass++;items.push(row);continue;}
     try{const info=row.baseDecision?{target:R().administrativeTarget635(snapshot,enrollment,yearId,decisionIndex)}:targetInfo(snapshot,student);row.targetId=row.choices.some(c=>same(c.id,info.target?.id))?info.target.id:'';if(info.target&&!row.targetId)row.message='الربط السابق لا يطابق الصف الرسمي التالي؛ اختر الشعبة الصحيحة.';}
     catch(error){row.message=error.message;}
     if(!row.targetId&&row.choices.length===1)row.targetId=row.choices[0].id;
     row.status=row.targetId?'ready':'chooseClass';if(row.status==='ready'){if(row.approvedAction&&!row.editable)row.message='قرار الإدارة معتمد — جاهز للتسجيل';row.message=row.message||'جاهز لمراجعة التسجيل والسعة والرسوم';counts.ready++;}else{row.message=row.message||'اختر شعبة من الصف الرسمي الصحيح.';counts.chooseClass++;}
    }catch(error){row.status='missingResult';row.message=error.message;counts.missingResult++;}
    items.push(row);
   }});
  }
  return {financial:snapshot.settings?.usagePolicy617==='financial-administrative',database,actor,yearId,sourceYearId,items,counts,sessionCurrent:context,current:()=>context()&&view.current()};
 }finally{reader?.dispose();}
}
let promotionView489=null,promotionPage489=0,promotionBusy489=false;
function promotionSelected489(){return promotionView489?[...promotionView489.selected].filter(id=>promotionView489.choices.has(id)):[];}
const labels688={'':'بانتظار القرار',promote617:'ترقية إلى الصف التالي',stay:'بقاء في الصف',graduate617:'تخرّج'};
function decisionSelect688(value,final){
 return Object.entries(labels688).filter(([k])=>k!=='graduate617'||final).map(([k,label])=>'<option value="'+k+'" '+(k===value?'selected':'')+'>'+label+'</option>').join('');
}
function reviewRows688(view){
 return view.items.filter(r=>Object.entries(view.filters).every(([key,val])=>!val||same(r[key],val)));
}
function renderAdministrative688(form,view){
 const filtered=reviewRows688(view),pages=Math.max(1,Math.ceil(filtered.length/60));
 promotionPage489=Math.max(0,Math.min(promotionPage489,pages-1));
 const html=filtered.slice(60*promotionPage489,60*(promotionPage489+1)).map(r=>{
  const id=String(r.studentId),item=view.drafts.get(id),action=item?.action??r.approvedAction,target=item?.target??r.targetId;
  const choices=r.options?.[action]||[],editable=r.editable,check=view.picked.has(id);
  const select=editable?'<select data-action688="'+esc(id)+'">'+decisionSelect688(action,r.finalGrade)+'</select>':esc(labels688[action]||'—');
  const correction=r.canCorrect?(editable?'<label>سبب تعديل القرار<input data-reason718="'+esc(id)+'" maxlength="300" value="'+esc(r.reason718||'')+'"></label>':' <button type="button" data-correct718="'+esc(id)+'">تعديل القرار</button>'):'';
  const status=item?.issue||(item?(action==='graduate617'?'تخرّج دون تسجيل':!action?'بانتظار القرار':!choices.length?(r.optionError||'لا توجد شعبة مفعلة مناسبة في الصف والفرع'):choices.every(c=>c.full)?'الشعب المناسبة ممتلئة':!target?'حدد شعبة السنة الجديدة':choices.find(c=>same(c.id,target))?.full?'الشعبة ممتلئة':'جاهز لاعتماد القرار'):r.message);
  const dest=editable&&action&&action!=='graduate617'?'<select data-section688="'+esc(id)+'"><option value="">حدد الشعبة</option>'+choices.map(c=>'<option value="'+esc(c.id)+'" '+(same(c.id,target)?'selected':'')+' '+(c.full?'disabled':'')+'>'+esc(c.label+(c.full?' — ممتلئة':''))+'</option>').join('')+'</select>':target?esc(className(view.database,target)):'—';
  return '<tr><td><input type="checkbox" data-pick688="'+esc(id)+'" '+(check?'checked ':'')+(editable||r.status==='ready'?'':'disabled')+' aria-label="اختيار '+esc(r.name)+'"></td><td>'+esc(r.name)+'<small>'+esc(r.studentNo)+'</small></td><td>'+esc(r.previousClassName)+'</td><td>'+select+'</td><td>'+dest+'</td><td>'+esc(status)+correction+'</td></tr>';
 }).join('');
 d.getElementById('yr489PromotionRows').innerHTML=html||'<tr><td colspan="6">لا توجد نتائج</td></tr>';
 const chosen=view.items.filter(r=>view.picked.has(String(r.studentId)));
 view.selected=new Set(chosen.filter(r=>!view.drafts.has(String(r.studentId))&&r.status==='ready').map(r=>String(r.studentId)));
 form.querySelector('[type="submit"]').disabled=promotionBusy489||!view.selected.size||chosen.length!==view.selected.size;
 form.querySelector('[data-save688]').disabled=promotionBusy489||!chosen.some(r=>view.drafts.get(String(r.studentId))?.action);
 d.getElementById('yr489PromotionSelection').textContent='المحددون '+chosen.length+' · صفحة '+(promotionPage489+1)+' من '+pages;
}
function applyDraft688(view,r,action){
 if(!r?.editable||!Object.hasOwn(labels688,action)||action==='graduate617'&&!r.finalGrade)return;
 const open=(r.options[action]||[]).filter(c=>!c.full);
 view.drafts.set(String(r.studentId),{action,target:open.length===1?open[0].id:''});
 view.picked.add(String(r.studentId));
}
function applyGroupDecision705(view,action,individual=null){
 const reserved=new Map();
 const reserve=target=>{if(target)reserved.set(String(target),(reserved.get(String(target))||0)+1);};
 for(const row of view.items){
  const key=String(row.studentId),draft=view.drafts.get(key);
  if(row.baseDecision&&row.status==='ready'&&!(view.picked.has(key)&&draft)&&row!==individual)reserve(row.targetId);
  else if(view.picked.has(key)&&draft&&((individual&&row!==individual)||(row!==individual&&draft.manual&&draft.action===action)))reserve(draft.target);
 }
 for(const row of individual?[individual]:reviewRows688(view)){
  const key=String(row.studentId);
  if(!view.picked.has(key)||!row.editable)continue;
  const prior=view.drafts.get(key);
  if(!individual&&prior?.manual&&prior.action===action)continue;
  if(action==='promote617'&&row.finalGrade){
   view.drafts.set(key,{action:'',target:'',issue:'الصف النهائي: اختر التخرج أو البقاء حسب قرار الإدارة.'});continue;
  }
  if(action==='graduate617'&&!row.finalGrade){
   view.drafts.set(key,{action:'',target:'',issue:'التخرج متاح للصف النهائي فقط.'});continue;
  }
  applyDraft688(view,row,action);
  const draft=view.drafts.get(key);
  if(!draft||!['promote617','stay'].includes(action))continue;
  const options=row.options[action]||[];
  const used=c=>reserved.get(String(c.id))||0;
  const eligible=options.filter(c=>!c.full&&(c.remaining==null||used(c)<c.remaining));
  eligible.sort((a,b)=>Number(b.section===row.sourceSection)-Number(a.section===row.sourceSection)||used(a)-used(b)||String(a.id).localeCompare(String(b.id)));
  draft.target=eligible[0]?.id||'';
  draft.issue=draft.target?'':options.length?'لا يوجد مقعد متاح في الشعب المناسبة.':row.optionError||'راجع وجود شعبة مفعلة للصف المستهدف في السنة والفرع ونوع الدراسة المناسب.';
  reserve(draft.target);
 }
}
function mountReview688(form,view){
 const controls=form.querySelector('[data-controls688]');
 controls.replaceChildren();
 for(const [key,label] of [['gradeKey','الصف السابق'],['previousClassId','الشعبة السابقة'],['branchKey','الفرع']]){
  const select=d.createElement('select');select.setAttribute('aria-label',label);
  select.add(new Option('كل الخيارات — '+label,''));
  const values=new Map(view.items.map(r=>[String(r[key]||''),key==='previousClassId'?r.previousClassName:key==='branchKey'?r.branchName:r.gradeName]));
  for(const [id,name] of values)if(id)select.add(new Option(name||id,id));
  select.onchange=()=>{view.filters[key]=select.value;view.picked.clear();promotionPage489=0;renderAdministrative688(form,view);};controls.appendChild(select);
 }
 controls.insertAdjacentHTML('beforeend','<select aria-label="القرار الجماعي" data-bulk688>'+decisionSelect688('',true)+'</select><button type="button" data-apply688>تطبيق القرار على المحددين</button><button type="button" data-save688>اعتماد قرارات المحددين دون تسجيل أو فواتير</button>');
 form.querySelector('[data-apply688]').onclick=()=>{const action=form.querySelector('[data-bulk688]').value;applyGroupDecision705(view,action);renderAdministrative688(form,view);};
 form.querySelector('[data-save688]').onclick=async()=>{
  if(promotionBusy489)return;
  const db=D(),actor=U(),output=d.getElementById('yr489PromotionResult');
  try{
   promotionBusy489=true;await registrationCommit401();
   if(promotionView489!==view||!view.sessionCurrent()||db!==view.database||actor!==view.actor)throw Error('تغيرت جلسة المدرسة أو نافذة التسجيل. أعد فتح المعاينة.');
   if(!same(view.yearId,currentYearId(db))||!yearOpen(db,view.yearId))throw Error('فعّل السنة المستهدفة المفتوحة ثم أعد المعاينة.');
   // Recheck each selected decision on the live enrollment, branch and remaining capacity.
   // An unrelated disk acknowledgement need not invalidate a paper decision.
   const stamp=new Date().toISOString(),newRows=[],issues=[],available=new Map();
   for(const r of view.items)if(r.baseDecision&&r.status==='ready'&&r.targetId&&!(view.picked.has(String(r.studentId))&&view.drafts.has(String(r.studentId)))){
    const k=String(r.targetId);
    if(!available.has(k))available.set(k,capacity(db,r.targetId).remaining??Infinity);
    available.set(k,available.get(k)-1);
   }
   for(const r of view.items){const id=String(r.studentId),draft=view.drafts.get(id);if(!view.picked.has(id)||!draft)continue;
    try{
    if(!draft.action||draft.action!=='graduate617'&&!draft.target)throw Error(draft.issue||'اختر القرار والشعبة المناسبة.');
    const e=enrollmentsForStudent465(db,rows(db,'enrollments'),id).find(e=>same(e.studentId,id)&&activeEnrollment(e)&&same(e.yearId,view.sourceYearId)&&same(e.classId,r.previousClassId));
    if(!e)throw Error('تغيّر القيد السابق.');
    const correction=r.baseDecision?{previousId:r.baseDecision,reason:r.reason718||''}:null;
    const decision=R().approvedDecision688(db,actor,e,draft.action,draft.target,stamp,correction);
    if(draft.target){
     const k=String(draft.target);
     if(!available.has(k))available.set(k,capacity(db,draft.target).remaining??Infinity);
     if(available.get(k)<=0)throw Error('لا يوجد مقعد متاح في الشعبة المختارة.');
     available.set(k,available.get(k)-1);
    }
    newRows.push(decision);
    }catch(error){issues.push(r.name+' ('+r.previousClassName+'): '+error.message);}
   }
   if(!newRows.length&&issues.length)throw Error(issues.join('\n'));
   if(!newRows.length)throw Error('حدّد الطلاب واختر قراراً وشعبة مناسبة لكل طالب قبل الاعتماد.');
   const snap=registrationCheckpoint403(db);
   db.yearTransitions=(db.yearTransitions||[]).concat(newRows);
   await saveRegistration403(db,snap,'اعتماد كشف قرارات الانتقال الإداري');
   await registrationCommit401();
   promotionBusy489=false;await refreshPromotion489(view.yearId);
   const next=promotionView489;
   if(next!==view&&next?.database===db){next.picked=new Set([...view.selected,...newRows.filter(t=>t.action!=='graduate617').map(t=>String(t.studentId))]);renderAdministrative688(form,next);}
   output.textContent='تم اعتماد '+newRows.length+' قراراً محلياً. يمكنك الآن تنفيذ تسجيل المحددين.'+(issues.length?' يحتاج مراجعة '+issues.length+' — '+issues.join('، '):'');
  }catch(err){output.textContent=err.message;}finally{promotionBusy489=false;}
 };
}
function renderPromotion489(){
 const form=d.getElementById('yr489PromotionForm'),view=promotionView489;if(!form||!view)return;
 if(view.financial)return renderAdministrative688(form,view);
 const count=view.items.length,pages=Math.max(1,Math.ceil(count/60));promotionPage489=Math.max(0,Math.min(promotionPage489,pages-1));
 const body=view.items.slice(promotionPage489*60,promotionPage489*60+60).map(row=>{
  const key=String(row.studentId),choice=view.choices.get(key)||'',selectable=['ready','chooseClass'].includes(row.status),label={passed:'ناجح',failed:'راسب','administrative-promote':'ترقية إدارية','administrative-stay':'استمرار إداري'}[row.result]||'—';
  return '<tr><td><input type="checkbox" data-yr489-pick="'+esc(key)+'" '+(view.selected.has(key)?'checked':'')+' '+(!selectable||!choice?'disabled':'')+' aria-label="اختيار '+esc(row.name)+'"></td><td><b>'+esc(row.name)+'</b><small>'+esc(row.studentNo)+'</small></td><td>'+esc(row.previousClassName)+'</td><td>'+label+'</td><td>'+(selectable?'<select data-yr489-target="'+esc(key)+'"><option value="">حدد الشعبة</option>'+row.choices.map(c=>'<option value="'+esc(c.id)+'" '+(same(c.id,choice)?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select>':esc(className(view.database,row.targetId)))+'</td><td>'+esc(row.message)+'</td></tr>';
 }).join('');
 d.getElementById('yr489PromotionRows').innerHTML=body||'<tr><td colspan="6">لا يوجد طلاب مقيدون في السنة السابقة ضمن هذه المعاينة.</td></tr>';
 const c=view.counts;d.getElementById('yr489PromotionSummary').textContent='ناجحون '+c.passed+' · راسبون '+c.failed+' · مسجلون سابقًا '+c.registered+' · بلا شعبة '+c.missingClass+' · يحتاجون اختيار شعبة '+c.chooseClass+' · نتيجة/تعريف يحتاج مراجعة '+c.missingResult+' · نهاية الهيكل '+c.graduated+' · مستبعدون '+c.excluded;
 d.getElementById('yr489PromotionSelection').textContent='المحددون: '+promotionSelected489().length+' · صفحة '+(promotionPage489+1)+' من '+pages+' · إجمالي '+count;
 form.querySelector('[type="submit"]').disabled=promotionBusy489||!promotionSelected489().length||!same(currentYearId(D()),view.yearId)||!yearOpen(D(),view.yearId);
}
async function refreshPromotion489(yearId){
 const form=d.getElementById('yr489PromotionForm'),database=D(),actor=U();if(!form||promotionBusy489)return;
 const generation=String(Number(form.dataset.generation||0)+1);form.dataset.generation=generation;form.querySelector('[type="submit"]').disabled=true;
 d.getElementById('yr489PromotionStatus').textContent='جارٍ فحص النتائج والشعب دون تغيير السجلات…';
 const current=()=>D()===database&&U()===actor&&d.getElementById('yr489PromotionForm')===form&&form.dataset.generation===generation;
 try{
  const view=await previewPromotion489(yearId,current);if(!current())return;
  view.choices=new Map(view.items.filter(r=>r.targetId&&r.status==='ready').map(r=>[String(r.studentId),String(r.targetId)]));view.selected=new Set();promotionView489=view;promotionPage489=0;
  if(view.financial){view.filters={};view.drafts=new Map();view.picked=new Set();mountReview688(form,view);}renderPromotion489();
  d.getElementById('yr489PromotionStatus').textContent='المصدر: '+yearName(D(),view.sourceYearId)+' · الهدف: '+yearName(D(),view.yearId)+(same(currentYearId(D()),view.yearId)?' · راجع الشعب ثم حدد الطلاب.':' · للاعتماد: أقفل السنة السابقة وفعّل السنة المستهدفة، ثم أعد المعاينة.');
 }catch(error){if(current())d.getElementById('yr489PromotionStatus').textContent=error.message;}
}
function openPromotion489(yearId=currentYearId(D())){
 if(!manager())return showActionError('معاينة واعتماد الترفيع متاحان لمدير المدرسة.');
 if(promotionBusy489||batchRegistrationBusy392)return showActionError('انتظر اكتمال تأكيد مجموعة التسجيل الحالية.');
 promotionView489=null;promotionPage489=0;
 const year=rows(D(),'years').find(y=>same(y.id,yearId));if(!year)return showActionError('السنة المستهدفة غير موجودة.');
 const date=R().managementRegistrationDate331({...D(),settings:{...D().settings,academicYearId:yearId}},yearId);
 w.showModal('معاينة ترفيع الطلاب وتسجيل السنة','<form id="yr489PromotionForm" data-year="'+esc(yearId)+'"><p>الناجح إلى الصف الرسمي التالي والراسب في صفه نفسه. اختر الشعب المناسبة قبل الاعتماد. يُحفظ التسجيل مع التحقق من السعة، وتُنشأ الفاتورة إلا عند اختيار التسجيل الأكاديمي فقط. إعادة المعاينة تستبعد الطلاب الذين سُجلوا بالفعل، فتستكمل الباقي دون تكرارهم.</p><p id="yr489PromotionSummary" role="status"></p><p id="yr489PromotionStatus" role="status" aria-live="polite"></p><label>تاريخ التسجيل<input type="date" name="registrationDate" required min="'+esc(year.start||'')+'" max="'+esc(year.end||'')+'" value="'+esc(date)+'"></label><label class="yr292-check"><input name="academicOnly674" type="checkbox"> تسجيل أكاديمي فقط دون فواتير (تمت التسوية سابقًا)</label><div class="yr292-actions"><button type="button" data-yr489-refresh>إعادة معاينة المتبقي</button><button type="button" data-yr489-all>تحديد الجاهزين</button><button type="button" data-yr489-none>إلغاء التحديد</button><button type="button" data-yr489-prepare>تهيئة صفوف السنة</button><button type="button" data-yr489-close-year>إقفال السنة والترحيل المالي</button><button type="button" data-yr489-confirm-local>تأكيد الحفظ المعلق</button></div><p id="yr489PromotionSelection"></p><div class="yr489-table"><table><thead><tr><th>اختيار</th><th>الطالب</th><th>الصف السابق</th><th>النتيجة</th><th>شعبة السنة الجديدة</th><th>المراجعة</th></tr></thead><tbody id="yr489PromotionRows"></tbody></table></div><div class="yr292-actions yr635-promotion-footer"><button type="button" data-yr489-page="-1">السابق</button><button type="button" data-yr489-page="1">التالي</button><button type="submit" class="yr292-primary" disabled>اعتماد تسجيل المحددين واستكمال الترحيل</button></div><div id="yr489PromotionResult"></div></form>');
 if(D().settings?.usagePolicy617==='financial-administrative'){
  const form=d.getElementById('yr489PromotionForm');
  form.querySelector('p').textContent='حدد أسماء الكشف الورقي ثم راجع القرار والشعبة واعتمد القرارات أولاً. نفّذ التسجيل عند جاهزية الرسوم.';
  form.querySelectorAll('th')[3].textContent='قرار الإدارة';form.querySelector('[type="submit"]').textContent='تنفيذ تسجيل المحددين';
  form.querySelector('[data-yr489-all]').textContent='تحديد جميع نتائج التصفية';
  form.querySelector('table').insertAdjacentHTML('beforebegin','<div class="yr292-actions" data-controls688></div>');
 }
 void refreshPromotion489(yearId);return true;
}
async function commitPromotion489(form){
 if(promotionBusy489||batchRegistrationBusy392||!promotionView489)return;
 const view=promotionView489,database=D(),actor=U(),ids=promotionSelected489(),output=d.getElementById('yr489PromotionResult');
 try{
  if(!manager()||view.database!==database||view.actor!==actor||!same(currentYearId(database),view.yearId)||!yearOpen(database,view.yearId))throw Error('فعّل السنة المستهدفة المفتوحة ثم أعد المعاينة.');
  if(!ids.length)throw Error('حدد الطلاب الجاهزين أولاً.');
  const expected=new Map(view.items.map(r=>[String(r.studentId),r])),choices=Object.fromEntries(ids.map(id=>[id,view.choices.get(id)])),registrationDate=form.elements.registrationDate.value,academicOnly674=form.elements.academicOnly674.checked;
  promotionBusy489=true;for(const el of form.querySelectorAll('button,input,select'))el.disabled=true;output.textContent='جارٍ تأكيد آخر حفظ ثم إعادة فحص النتائج والشعب…';
  await registrationCommit401();
  const latest=await previewPromotion489(view.yearId,()=>D()===database&&U()===actor&&d.getElementById('yr489PromotionForm')===form),latestById=new Map(latest.items.map(r=>[String(r.studentId),r])),review={};
  for(const id of ids){const before=expected.get(id),now=latestById.get(id),classId=choices[id];if(!now||!['ready','chooseClass'].includes(now.status)||now.result!==before.result||now.officialGradeCode489!==before.officialGradeCode489||!now.choices.some(c=>same(c.id,classId)))throw Error('تغيرت نتيجة أو شعبة أحد المحددين؛ أعد المعاينة.');
   review[id]={result:now.result,officialGradeCode489:now.officialGradeCode489};
  }
  const result=await registerAll392({studentIds:ids,registrationDate,academicOnly674,promotionChoices489:choices,promotionReview489:review},(r,total)=>{if(D()===database&&U()===actor&&output.isConnected)output.textContent='حُفظ محليًا '+r.registered.length+' / '+total+' · يحتاج مراجعة '+r.skipped.length+' · غير مؤكد '+r.unconfirmed.length;});
  if(D()===database&&U()===actor&&output.isConnected)output.innerHTML='<p>حُفظ محليًا '+result.registered.length+' تسجيلًا · يحتاج مراجعة '+result.skipped.length+' · غير مؤكد '+result.unconfirmed.length+(result.stopped?' · توقفت المجموعة.':' · اكتملت المجموعة.')+' راجع حالة اعتماد المزامنة، ثم أعد معاينة المتبقي للاستكمال.</p>'+((result.skipped.length||result.unconfirmed.length)?'<ul>'+[...result.skipped,...result.unconfirmed].slice(0,100).map(r=>'<li>'+esc(r.name||r.id||'المجموعة')+': '+esc(r.reason)+'</li>').join('')+'</ul>':'');
  view.selected.clear();if(view.financial){promotionBusy489=false;await refreshPromotion489(view.yearId);}return result;
 }catch(error){if(output?.isConnected)output.textContent=error.message;return false;}
 finally{promotionBusy489=false;if(form.isConnected){for(const el of form.querySelectorAll('button,input,select'))el.disabled=false;renderPromotion489();}}
}
d.addEventListener('click',event=>{
 const button=event.target.closest?.('[data-correct718],[data-yr489-open],[data-yr489-refresh],[data-yr489-all],[data-yr489-none],[data-yr489-page],[data-yr489-prepare],[data-yr489-close-year],[data-yr489-confirm-local]');if(!button)return;event.preventDefault();if(promotionBusy489)return;
 if(button.hasAttribute('data-yr489-open'))return openPromotion489(currentYearId(D()));
 const form=d.getElementById('yr489PromotionForm');if(!form)return;
 if(button.hasAttribute('data-yr489-refresh'))return refreshPromotion489(form.dataset.year);
 if(button.hasAttribute('data-yr489-prepare')){w.closeModal?.();return w.SchoolAcademicStructure292?.prepareYear489?.(form.dataset.year);}
 if(button.hasAttribute('data-yr489-close-year')){w.closeModal?.();return w.SchoolYearClosing292?.open?.();}
 if(button.hasAttribute('data-yr489-confirm-local'))return registrationCommit401().then(()=>{w.toast?.('تأكد الحفظ المحلي. أعد معاينة المتبقي.');},error=>showActionError(error.message));
 if(!promotionView489)return;
 if(promotionView489.financial){
  if(button.hasAttribute('data-correct718')){
   const row=promotionView489.items.find(r=>same(r.studentId,button.dataset.correct718));
   if(!row?.canCorrect||!manager()||!promotionView489.sessionCurrent())return;
   row.editable=true;promotionView489.picked.add(String(row.studentId));
   promotionView489.drafts.set(String(row.studentId),{action:row.approvedAction,target:row.targetId});
   return renderPromotion489();
  }
  if(button.hasAttribute('data-yr489-all'))promotionView489.picked=new Set(reviewRows688(promotionView489).filter(r=>r.editable||r.status==='ready').map(r=>String(r.studentId)));
  if(button.hasAttribute('data-yr489-none'))promotionView489.picked.clear();
 }
 if(button.hasAttribute('data-yr489-all'))promotionView489.selected=new Set(promotionView489.items.filter(r=>['ready','chooseClass'].includes(r.status)&&promotionView489.choices.has(String(r.studentId))).map(r=>String(r.studentId)));
 if(button.hasAttribute('data-yr489-none'))promotionView489.selected.clear();
 if(button.hasAttribute('data-yr489-page'))promotionPage489+=Number(button.dataset.yr489Page)||0;
 renderPromotion489();
},true);
d.addEventListener('change',event=>{
 if(promotionBusy489||!promotionView489)return;
 const target=event.target,v=promotionView489;
 if(v.financial&&target.matches?.('[data-reason718]')){
  const row=v.items.find(r=>same(r.studentId,target.dataset.reason718));
  if(row?.canCorrect&&row.editable)row.reason718=target.value.trim();
  return;
 }
 if(v.financial&&target.matches?.('[data-action688],[data-section688],[data-pick688]')){
  const id=target.dataset.action688||target.dataset.section688||target.dataset.pick688,row=v.items.find(r=>same(r.studentId,id));if(!row)return;
  if(target.hasAttribute('data-pick688')){if(target.checked)v.picked.add(id);else v.picked.delete(id);}
  else if(target.hasAttribute('data-action688')){v.picked.add(id);applyGroupDecision705(v,target.value,row);}
  else{const current=v.drafts.get(id)||{action:row.approvedAction};current.target=target.value;current.manual=true;current.issue='';v.drafts.set(id,current);v.picked.add(id);}
  return renderPromotion489();
 }
 if(target.matches?.('[data-yr489-target]')){const key=target.dataset.yr489Target,row=promotionView489.items.find(r=>same(r.studentId,key));if(row?.choices.some(c=>same(c.id,target.value)))promotionView489.choices.set(key,target.value);else{promotionView489.choices.delete(key);promotionView489.selected.delete(key);}renderPromotion489();}
 else if(target.matches?.('[data-yr489-pick]')){target.checked?promotionView489.selected.add(target.dataset.yr489Pick):promotionView489.selected.delete(target.dataset.yr489Pick);renderPromotion489();}
},true);
d.addEventListener('submit',event=>{if(event.target.id!=='yr489PromotionForm')return;event.preventDefault();void commitPromotion489(event.target);},true);

function updateBulkSelection401(){const form=d.getElementById('yr392AllForm');if(!form)return;const checks=[...form.querySelectorAll('[data-yr401-student]')],count=checks.filter(x=>x.checked).length;form.querySelector('[type="submit"]').disabled=!count;d.getElementById('yr401SelectionCount').textContent='المحددون: '+count+' من '+checks.length;const all=d.getElementById('yr401SelectAll');all.disabled=!checks.length;all.checked=!!checks.length&&count===checks.length;all.indeterminate=count>0&&count<checks.length;}
async function refreshBulkCandidates401(){
 const form=d.getElementById('yr392AllForm'),db=D(),actor=U(),yearId=currentYearId(db),classId=d.getElementById('yr401Class').value,box=d.getElementById('yr401Students'),generation=String(Number(form.dataset.query401||0)+1);
 form.dataset.query401=generation;form.dataset.loading401='1';box.innerHTML=classId?'<p role="status">جارٍ تجهيز طلاب الفصل…</p>':'<p>اختر الفصل أولًا لعرض طلابه.</p>';updateBulkSelection401();
 const current=()=>D()===db&&U()===actor&&same(currentYearId(db),yearId)&&d.getElementById('yr392AllForm')===form&&form.dataset.query401===generation;
 try{const candidates=classId?await bulkPreview489(db,classId,form,current):[];if(!current())return;
  if(classId)box.innerHTML=candidates.map(student=>'<label class="yr292-check"><input type="checkbox" data-yr401-student="'+esc(student.id)+'">'+esc(personName(student))+' <small>'+esc(student.studentNo||student.code||'')+'</small></label>').join('')||'<p>لا يوجد طلاب غير مسجلين لهذا الفصل.</p>';
 }catch(error){if(current())box.textContent=error.message;}
 finally{if(current()){form.dataset.loading401='0';updateBulkSelection401();}}
}
function openRegisterAll392(){
 if(!manager())return showActionError('التسجيل الجماعي متاح للمدير فقط.');
 const date=R().managementRegistrationDate331(D(),currentYearId(D())),options=currentClasses(D()).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name||c.id)+'</option>').join('');
 w.showModal('تسجيل الكل لهذا العام','<form id="yr392AllForm"><p>اختر الفصل المراد التسجيل فيه لهذا العام، ثم حدد طلابه. تُراجع النتيجة والسعة والرسوم والصلاحيات لكل طالب قبل إنشاء تسجيله وفاتورته.</p><label>الفصل<select id="yr401Class" required><option value="">اختر الفصل أولًا</option>'+options+'</select></label><label>تاريخ التسجيل<input id="yr392AllDate" type="date" required value="'+esc(date)+'"></label><label class="yr292-check"><input name="academicOnly674" type="checkbox"> تسجيل أكاديمي فقط دون فواتير (تمت التسوية سابقًا)</label><label class="yr292-check"><input id="yr401SelectAll" type="checkbox" disabled> تحديد كل طلاب الفصل</label><p id="yr401SelectionCount" role="status">المحددون: 0</p><div id="yr401Students" style="max-height:40vh;overflow:auto;display:grid;gap:8px"><p>اختر الفصل أولًا لعرض طلابه.</p></div><p>تُسجل الرسوم الإلزامية. الكتب والنقل الاختيارية تبقى في التسجيل الفردي، ولا يُتجاوز نقص النتيجة أو السعة تلقائيًا.</p><button type="submit" class="yr292-primary" disabled>تسجيل الطلاب المحددين</button><p id="yr392AllProgress" role="status" aria-live="polite"></p><div id="yr392AllResult"></div></form>');
}
d.addEventListener('change',event=>{const form=d.getElementById('yr392AllForm');if(!form||form.dataset.busy==='1')return;if(event.target.id==='yr401Class')refreshBulkCandidates401();else if(event.target.id==='yr401SelectAll'){form.querySelectorAll('[data-yr401-student]').forEach(x=>x.checked=event.target.checked);updateBulkSelection401();}else if(event.target.matches?.('[data-yr401-student]'))updateBulkSelection401();},true);
d.addEventListener('submit',async event=>{
 if(event.target.id!=='yr392AllForm')return;event.preventDefault();
 const form=event.target,progress=d.getElementById('yr392AllProgress');
 if(form.dataset.busy==='1'||form.dataset.loading401==='1'||batchRegistrationBusy392)return;
 const classId=d.getElementById('yr401Class').value,studentIds=[...form.querySelectorAll('[data-yr401-student]:checked')].map(x=>x.dataset.yr401Student),registrationDate=d.getElementById('yr392AllDate').value,academicOnly674=form.elements.academicOnly674.checked;
 if(!classId||!studentIds.length){if(progress)progress.textContent='اختر الفصل وحدد الطلاب أولًا.';return;}
 const db=D(),actor=U();form.dataset.busy='1';
 for(const el of form.querySelectorAll('button,input,select'))el.disabled=true;
 registrationReport458('بدأ تجهيز '+studentIds.length+' تسجيلًا؛ سيُثبّت كل جزء محليًا قبل احتسابه. يمكنك متابعة العمل داخل البرنامج.',true,studentIds.length);
 // The original registerAll392 retains its immutable saved chunks and session guards.
 // Leaving the modal does not claim a successful registration or server ACK.
 const job=registerAll392({classId,studentIds,registrationDate,academicOnly674},(r,n)=>{
  registrationReport458('تسجيل الطلاب في الخلفية: حُفظ محليًا '+r.registered.length+' / '+n+' · يحتاج مراجعة '+r.skipped.length+(r.unconfirmed.length?' · غير مؤكد '+r.unconfirmed.length:''),true,n);
 });
 if(typeof w.closeModal==='function')w.closeModal();
 else{const shell=form.closest('[role="dialog"]');if(shell?.parentElement&&shell.parentElement!==d.body)shell.parentElement.remove();else shell?.remove();}
 w.toast?.('بدأ تسجيل المحددين محليًا في الخلفية. راجع إشعار التقدم والنتيجة.');
 try{
  const r=await job,valid=D()===db&&U()===actor;
  const message='حُفظ تسجيل '+r.registered.length+' طالبًا محليًا'+(r.skipped.length?'، وتحتاج مراجعة '+r.skipped.length:'')+(r.unconfirmed.length?'، وغير مؤكد '+r.unconfirmed.length:'')+(r.stopped?' · توقف قبل انتهاء الاختيار.':' · اكتملت الدفعة.')+' المزامنة تُرسل الأصول المحفوظة تلقائيًا.';
  registrationReport458(message,false,studentIds.length);
  if(valid){if(d.getElementById('yr292Body'))refreshListOnly();w.toast?.(message);}
 }catch(error){
  const message='تعذر إكمال التسجيل الجماعي: '+String(error.message||error)+'؛ راجع عدد المسجلين فعليًا قبل أي إعادة.';
  registrationReport458(message,false,studentIds.length);w.toast?.(message);
 }finally{form.dataset.busy='0';}
},true);
let selectedClassId='',query='',selectedStudentId='',searchIndex=null,lastSummary=null,searchTimer=0,searchGeneration=0,listGeneration401=0;
function studentRow(db,student,kind,scope,displayClassId=''){
 const prior=firstEnrollment465(db,scope.prior,student.id),current=scope.current.find(e=>same(e.studentId,student.id));
 const cls=displayClassId||current?.classId||prior?.classId||lastEnrollment(db,student.id)?.classId||student.classId||'',label=kind==='registered'?'مسجل لهذا العام':kind==='returning'?'عائد بعد نقل':kind==='transferOut'?'منقول خارج المدرسة':kind==='transferIn'?'منقول إلى المدرسة':'غير مسجل';
 const action=kind==='unregistered'||kind==='returning'?'<button type="button" class="yr292-primary" data-yr292-register="'+esc(student.id)+'">'+(kind==='returning'?'إعادة تسجيل':'تسجيل')+'</button>':kind==='registered'||kind==='transferIn'?'<button type="button" data-yr292-profile="'+esc(student.id)+'">فتح الملف</button>':'';
 return '<article class="yr292-row" data-search="'+esc([personName(student),student.studentNo,student.code,className(db,cls),student.phone,label].join(' ').toLowerCase())+'"><div><b>'+esc(personName(student))+'</b><small>'+esc(student.studentNo||student.code||'')+' · '+esc(className(db,cls))+' · '+esc(label)+'</small></div><div class="yr292-actions">'+action+'</div></article>';
}
function policyHtml(s,db=D()){
 const administrative=db.settings?.usagePolicy617==='financial-administrative';
 return '<section class="yr292-policy"><h3>سياسة إقفال السنة الدراسية والترحيل للسنة الجديدة</h3><ol>'+
 '<li><b>إقفال السنة لا يسجل الطلاب تلقائياً في السنة الجديدة.</b> يبقى ملف الطالب الدائم كما هو، وتبقى كل سنواته محفوظة.</li>'+
 '<li>تُرحّل الأرصدة المالية المفتوحة فقط وفق قيود الافتتاح، ولا تُنسخ الفواتير أو السندات القديمة كسجلات جديدة.</li>'+
 (administrative?'<li><b>النظام المالي والإداري دون درجات:</b> الانتقال إلى الصف التالي أو البقاء أو التخرج حسب قرار الإدارة، دون اشتراط النتائج أو إنشاء درجات وهمية. التسجيل الإلكتروني يحتاج قرار انتقال معتمد، والتسجيل الإداري يخضع للتحقق من الصف والصلاحيات.</li>':'<li>الطالب الناجح يُقترح له الصف التالي عند التسجيل، والراسب يبقى في نفس الصف. النتيجة السنوية يجب أن تكون مكتملة ومعتمدة.</li>')+
 '<li>يمكن لولي الأمر إرسال طلب تسجيل إلكتروني. ومن شاشة <b>تسجيل لهذا العام</b> يسجّل المدير أو المحاسب المخوّل الطالب، ويرسل موظف التسجيل المخوّل طلباً يُعتمد عند المزامنة.</li>'+
 '<li>لا يسمح النظام بأكثر من Enrollment فعال لنفس الطالب في نفس السنة.</li>'+
 '<li>الطالب العائد بعد النقل يُستدعى من ملفه الدائم ورقمه السابق، ويُنشأ له قيد السنة الحالية فقط مع بقاء سنواته السابقة وفجوة النقل في السجل.</li>'+
 '<li>التسجيل الإداري ينشئ الفاتورة من تعريفات رسوم الصف، والكتب والنقل المختارة، ثم تُسجل الدفعات من الإدارة المالية.</li>'+
 '<li>المتخرجون والمنسحبون لا يدخلون ضمن عدد غير المسجلين، أما المنقول العائد فيظهر مستقلًا وقابلًا لإعادة التسجيل على ملفه السابق.</li>'+
 '<li>عدادات الرئيسية تعتمد على تسجيلات السنة الحالية، وليس على عدد ملفات الطلاب التاريخية.</li></ol>'+
 '<div class="yr292-note">السنة الحالية: <b>'+esc(s.yearName)+'</b> · السنة السابقة: <b>'+esc(s.previousYearName)+'</b></div></section>';
}
function registrationCounts709(db,s,classId=''){
 if(!classId)return {registered:s.registered,unregistered:s.unregistered,transferred:s.transferred,transferredIn:s.transferredIn,transferredOut:s.transferredOut};
 const ids=new Set(s.scope.current.filter(e=>same(e.classId,classId)).map(e=>String(e.studentId)));
 const belongs=student=>same(intendedClassId(db,student,s.scope),classId),out=s.scope.transferOut.filter(belongs),incoming=[...s.scope.transferInIds].filter(id=>ids.has(String(id)));
 return {registered:ids.size,unregistered:s.scope.unregistered.filter(belongs).length,transferred:new Set([...out.map(s=>String(s.id)),...incoming]).size,transferredIn:incoming.length,transferredOut:out.length};
}
function classFilterOptions(db){
 const source=currentClasses(db),classes=S()?.sortClasses709?.(db,source)||source;
 if(selectedClassId&&!classes.some(c=>same(c.id,selectedClassId)))selectedClassId='';
 return '<option value="">اختر الصف</option>'+classes.map(c=>'<option value="'+esc(c.id)+'" '+(same(c.id,selectedClassId)?'selected':'')+'>'+esc(c.name||c.id)+'</option>').join('');
}
function refreshCounts709(){
 const s=lastSummary||summary(D()),counts=registrationCounts709(D(),s,selectedClassId);
 for(const [id,key] of [['yr292RegisteredCount','registered'],['yr292UnregisteredCount','unregistered'],['yr292TransferCount','transferred']]){const node=d.getElementById(id);if(node)node.textContent=counts[key].toLocaleString('ar-EG');}
 const detail=d.getElementById('yr292TransferDetail');if(detail)detail.textContent='إلى المدرسة '+counts.transferredIn.toLocaleString('ar-EG')+' · خارجها '+counts.transferredOut.toLocaleString('ar-EG');
 const scope=d.getElementById('yr709CountScope');if(scope)scope.textContent=selectedClassId?'إحصاء الصف: '+className(D(),selectedClassId):'إحصاء جميع الصفوف ضمن السنة الحالية';
}
function intendedClassId(db,student,scope){
 const current=firstEnrollment465(db,scope.current,student.id);if(current)return current.classId;
 const prior=firstEnrollment465(db,scope.prior,student.id)||lastEnrollment(db,student.id,currentYearId(db));
 try{const info=targetInfo(db,student);return info.target?.id||info.suggested?.id||prior?.classId||student.classId||'';}catch(_){return prior?.classId||student.classId||'';}
}
function registrationSearchScope(scope){
 const current=new Map(),out=new Set(),returning=new Set();
 for(const row of scope.current)if(row.studentId!=null&&!current.has(String(row.studentId)))current.set(String(row.studentId),row);
 for(const row of scope.transferOut)out.add(String(row.id));
 for(const row of scope.returningTransfer)returning.add(String(row.id));
 return {current,out,returning};
}
function searchItems(db,s,onlyIds401=null,lookup=registrationSearchScope(s.scope)){
 const ids=onlyIds401||new Set([...s.scope.current.map(e=>String(e.studentId)),...s.scope.unregistered.map(x=>String(x.id)),...s.scope.transferOut.map(x=>String(x.id)),...s.scope.transferInIds]);
 const items=Array.from(ids).map(id=>s.scope.studentMap.get(id)||rows(db,'students').find(x=>same(x.id,id))).filter(Boolean).map(student=>{
  const id=String(student.id),current=lookup.current.get(id),classId=current?current.classId:intendedClassId(db,student,s.scope);
  const transferIn=s.scope.transferInIds.has(id),transferOut=lookup.out.has(id),returning=lookup.returning.has(id);
  const kind=current?(transferIn?'transferIn':'registered'):returning?'returning':transferOut?'transferOut':'unregistered';
  return {student,studentId:student.id,name:personName(student),studentNo:student.studentNo||'',code:student.code||'',phone:student.phone||student.guardianPhone||'',classId,className:className(db,classId),kind,label:kind==='registered'?'مسجل لهذا العام':kind==='returning'?'عائد بعد نقل':kind==='transferIn'?'منقول إلى المدرسة':kind==='transferOut'?'منقول خارج المدرسة':'غير مسجل'};
 });
 const order={returning:0,unregistered:1,transferIn:2,registered:3,transferOut:4};items.sort((a,b)=>(order[a.kind]-order[b.kind])||personName(a.student).localeCompare(personName(b.student),'ar'));
 return items;
}
function rebuildSearchIndex(db,s,prepared401=null){lastSummary=s;const items=prepared401||searchItems(db,s),core=w.SchoolStudentRegistrationSearchCore;searchIndex=core?.create?core.create(items):{size:items.length,find:(value,options={})=>items.filter(item=>(!options.classId||same(item.classId,options.classId))&&(!options.studentId||same(item.student.id,options.studentId))&&(!value||[item.name,item.studentNo,item.code,item.phone,item.className,item.label].join(' ').toLowerCase().includes(String(value).toLowerCase()))).slice(0,Number(options.limit)||100),suggest:value=>items.filter(item=>[item.name,item.studentNo,item.code,item.phone].join(' ').toLowerCase().includes(String(value).toLowerCase())).slice(0,12)};return searchIndex;}
function combinedSearch401(parts){
 const order={returning:0,unregistered:1,transferIn:2,registered:3,transferOut:4};
 const find=(value,options={})=>parts.flatMap(index=>index.find(value,{...options,limit:200})).sort((a,b)=>(order[a.kind]-order[b.kind])||personName(a.student).localeCompare(personName(b.student),'ar')).slice(0,Math.max(1,Math.min(200,Number(options.limit)||50)));
 return {get size(){return parts.reduce((count,index)=>count+index.size,0);},find,suggest:value=>find(value,{limit:12})};
}
async function buildScreenIndex401(db,s,body,actor){
 const generation=++listGeneration401,ids=[...new Set([...s.scope.current.map(e=>String(e.studentId)),...s.scope.unregistered.map(x=>String(x.id)),...s.scope.transferOut.map(x=>String(x.id)),...s.scope.transferInIds])],parts=[];
 if(body)body.dataset.loading401='1';lastSummary=s;searchIndex=combinedSearch401(parts);
 const current=()=>generation===listGeneration401&&!!body&&D()===db&&U()===actor&&same(currentYearId(db),s.yearId)&&d.getElementById('yr292Body')===body;
 const lookup=registrationSearchScope(s.scope);let lastPaint=-Infinity;
 const chunkSize403=w.matchMedia?.('(max-width:700px)')?.matches?8:16;
 try{for(let offset=0;offset<ids.length;offset+=chunkSize403){
  await registrationYield401();if(!current())return;
  const items=registrationRead401(()=>searchItems(db,s,ids.slice(offset,offset+chunkSize403),lookup));parts.push(rebuildSearchIndex(db,s,items));
  searchIndex=combinedSearch401(parts);
  const now=Date.now();if(now>=lastPaint&&now-lastPaint<200)continue;lastPaint=now;
  if(selectedClassId||query||selectedStudentId){refreshSearchResults();renderSuggestions(query);}
  const status=d.getElementById('yr292SearchStatus');if(status)status.textContent='تجهيز قائمة الطلاب '+Math.min(offset+chunkSize403,ids.length)+' / '+ids.length;
 }
 if(!current())return;refreshSearchResults();renderSuggestions(query);
 }catch(error){if(current()){body.textContent=error.message;showActionError(error.message);}}
 finally{if(current())body.dataset.loading401='0';}
}
function listFor(db,s){
 if(!searchIndex)rebuildSearchIndex(db,s);
 if(!selectedClassId&&!String(query||'').trim()&&!selectedStudentId)return '<div class="yr292-empty yr292-pick-first"><b>اختر الصف أو ابدأ البحث</b><span>البحث يعمل في جميع ملفات الطلاب بالاسم أو الرقم أو الهاتف دون اختيار صف.</span></div>';
 const items=searchIndex.find(query,{classId:String(query||'').trim()?'':selectedClassId,studentId:selectedStudentId,limit:String(query||'').trim()?100:200});
 return '<div class="yr292-list">'+items.map(x=>studentRow(db,x.student,x.kind,s.scope,x.classId)).join('')+(items.length?'':'<div class="yr292-empty">لا توجد سجلات لهذا الصف.</div>')+'</div>';
}
function showActionError(message){const text=String(message||'تعذر تنفيذ العملية.');if(typeof w.toast==='function')w.toast(text);else if(typeof w.alert==='function')w.alert(text);else console.error(text);}
function bindRegistrationButtons(root=d){const scope=root&&typeof root.querySelectorAll==='function'?root:d;scope.querySelectorAll('[data-yr292-register]').forEach(btn=>{if(btn.dataset.yr292Bound==='1')return;btn.dataset.yr292Bound='1';btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const id=btn.dataset.yr292Register;if(!id)return showActionError('تعذر تحديد الطالب المطلوب تسجيله.');try{if(openForm(id)===false)showActionError('تعذر فتح نموذج تسجيل الطالب.');}catch(ex){showActionError(ex?.message||ex);}});});}
function refreshSearchResults(){refreshCounts709();const body=d.getElementById('yr292Body'),s=lastSummary||summary(D());if(body){body.innerHTML=listFor(D(),s);bindRegistrationButtons(body);}const status=d.getElementById('yr292SearchStatus');if(status){const count=body?.querySelectorAll?.('.yr292-row')?.length||0;status.textContent=String(query||'').trim()?(count+(count===100?' أو أكثر':'')+' نتيجة'):(selectedClassId?count+' طالب':'');}}
function refreshListOnly(){return registrationRead401(refreshList401);}
function refreshList401(){const db=D(),s=summary(db),body=d.getElementById('yr292Body');lastSummary=s;const filter=d.getElementById('yr292ClassFilter');if(filter)filter.innerHTML=classFilterOptions(db);if(s.scope.studentMap.size>80&&body){searchIndex=null;lastSummary=s;body.innerHTML='<p role="status">جارٍ تجهيز قائمة الطلاب…</p>';void buildScreenIndex401(db,s,body,U());}else{rebuildSearchIndex(db,s);refreshSearchResults();}refreshCounts709();}
function renderSuggestions(value){const box=d.getElementById('yr292Suggestions');if(!box||!searchIndex)return;const text=String(value||'').trim();if(!text){box.hidden=true;box.innerHTML='';return;}const items=searchIndex.suggest(text);box.innerHTML=items.map(item=>'<button type="button" data-yr292-suggest="'+esc(item.student.id)+'"><b>'+esc(item.name)+'</b><small>'+esc(item.studentNo||item.code||'بدون رقم')+' · '+esc(item.className)+' · '+esc(item.label)+'</small></button>').join('')+(items.length?'':'<div>لا توجد مطابقة.</div>');box.hidden=false;}
function scheduleSearch(value){query=value;selectedStudentId='';if(String(value||'').trim()){selectedClassId='';const classes=d.getElementById('yr292ClassFilter');if(classes)classes.value='';}const generation=++searchGeneration;if(searchTimer)clearTimeout(searchTimer);const status=d.getElementById('yr292SearchStatus');if(status)status.textContent='جاري البحث…';searchTimer=setTimeout(()=>{if(generation!==searchGeneration)return;renderSuggestions(query);refreshSearchResults();},140);}
function showRegistrarQueue718(db,actor){
 if(roleKey(actor)!=='registrar')return;
 const school=String(db.settings?.schoolCode||'').trim().toUpperCase();
 const queue=(db.settings?.registrarQueue718||[]).filter(row=>same(row.actorId,actor.id)&&row.schoolId===school);
 const hero=d.querySelector('.yr292-hero');if(!hero||!queue.length)return;
 const names=new Map(rows(db,'students').map(s=>[String(s.id),personName(s)]));
 const panel=d.createElement('details');panel.className='yr292-filter';panel.open=true;
 panel.innerHTML='<summary>طلبات التسجيل المحفوظة ('+queue.length+')</summary>'+queue.map(row=>{
  const pending=db.settings.officePending?.registrarId718===row.id,rejected=pending&&db.settings.registrarRejected718?.requestId===db.settings.officePending.requestId;
  const status=rejected?db.settings.registrarRejected718.message:pending?'أُرسل الطلب، بانتظار إقرار المدرسة':'بانتظار المزامنة';
  return '<p><b>'+esc(names.get(String(row.studentId))||row.studentId)+'</b> · '+esc(status)+' '+(!pending||rejected?'<button type="button" data-cancel-registrar718="'+esc(row.id)+'">سحب الطلب</button>':'')+'</p>';
 }).join('');
 panel.onclick=async event=>{
  const button=event.target.closest('[data-cancel-registrar718]');if(!button||db!==D()||actor!==U())return;
  if(!w.confirm('سحب طلب التسجيل المحفوظ لهذا الطالب؟'))return;
  try{await w.SchoolOfficeSync.cancelRegistrar718(button.dataset.cancelRegistrar718);if(db===D()&&actor===U())show();}
  catch(error){w.toast?.(error.message);}
 };
 hero.insertAdjacentElement('afterend',panel);
}
function show(){
 const db=D(),actor=U(),year=currentYearId(db);
 if(rows(db,'students').length<=80||!canRegister())return registrationRead401(show401);
 w.closeDrawer?.();
 w.setContent?.('تسجيل الطلاب لهذا العام','<section class="yr292-page" id="yrRegistrationLoading"><h2>تسجيل الطلاب لهذا العام</h2><p role="status">جارٍ تجهيز قائمة الطلاب…</p></section>');
 const host=d.getElementById('yrRegistrationLoading');
 const current=()=>!!host&&d.getElementById('yrRegistrationLoading')===host&&D()===db&&U()===actor&&same(currentYearId(db),year);
 void (async()=>{
  await registrationYield401();
  if(!current())return;
  const s=await summaryAsync403(db,current);
  if(s&&current())registrationRead401(()=>show401(s));
 })().catch(error=>{if(current())host.textContent=String(error.message||error);});
 return true;
}
function show401(prepared=null){
 selectedClassId='';query='';selectedStudentId='';searchGeneration++;if(searchTimer)clearTimeout(searchTimer);if(!canRegister())return w.toast?.('هذه الشاشة تحتاج صلاحية تسجيل الطلاب.');
 const db=D(),s=prepared||summary(db),year=rows(db,'years').find(y=>same(y.id,s.yearId)),deferred401=s.scope.studentMap.size>80;searchIndex=null;lastSummary=s;
 if(!deferred401)rebuildSearchIndex(db,s);w.closeDrawer?.();w.setContent?.('تسجيل الطلاب لهذا العام','<section class="yr292-page"><header class="yr292-hero"><div><small>السنة الدراسية الحالية</small><h2>تسجيل الطلاب لهذا العام</h2><p>'+esc(year?.name||s.yearName)+' · اختر صفًا أو ابحث مباشرة في جميع الطلاب.</p></div><div class="yr292-actions">'+(manager()?'<button type="button" data-yr392-all>تسجيل الكل لهذا العام</button><button type="button" data-yr489-open>معاينة الترفيع واستكمال التسجيل</button>':'')+'<button type="button" data-yr292-policy>سياسة الإقفال</button><button type="button" data-yr292-refresh>تحديث</button></div></header>'+
 '<p id="yr709CountScope" role="status">إحصاء جميع الصفوف ضمن السنة الحالية</p><div class="yr292-kpis"><article><small>المسجلون لهذا العام</small><strong id="yr292RegisteredCount">'+s.registered+'</strong></article><article><small>غير المسجلين</small><strong id="yr292UnregisteredCount">'+s.unregistered+'</strong></article><article><small>المنقولون</small><strong id="yr292TransferCount">'+s.transferred+'</strong><em id="yr292TransferDetail">إلى المدرسة '+s.transferredIn+' · خارجها '+s.transferredOut+'</em></article></div>'+
 '<div class="yr292-filter yr292-class-filter"><label>الصف<select id="yr292ClassFilter" class="select">'+classFilterOptions(db)+'</select></label><label class="yr292-search-wrap">بحث في جميع الطلاب<input id="yr292Search" role="combobox" aria-autocomplete="list" aria-controls="yr292Suggestions" autocomplete="off" placeholder="اكتب الاسم أو الرقم أو الهاتف" value="'+esc(query)+'"><small id="yr292SearchStatus" aria-live="polite"></small><div id="yr292Suggestions" class="yr292-suggestions" role="listbox" hidden></div></label></div><div id="yr292Body">'+(deferred401?'<p role="status">جارٍ تجهيز قائمة الطلاب…</p>':listFor(db,s))+'</div></section>');
 showRegistrarQueue718(db,U());
 if(registrationJob458){const hero=d.querySelector('.yr292-hero');if(hero){const banner=d.createElement('p');banner.id='yr392Job458';banner.setAttribute('role','status');banner.setAttribute('aria-live','polite');hero.insertAdjacentElement('afterend',banner);registrationStatus458();}}
 w.SchoolBack?.enter?.('yearRegistration292');w.SchoolAppearance?.apply?.();bindRegistrationButtons(d.getElementById('yr292Body')||d);
 if(deferred401){void buildScreenIndex401(db,s,d.getElementById('yr292Body'),U());}
}
function targetClassOptions(db,info,selected){
 const classes=currentClasses(db),allowed=manager()||!info.suggested?classes:classes.filter(c=>same(c.id,info.suggested.id)||same(c.id,selected)&&R().siblingSection403(db,info.suggested,c));
 return '<option value="" '+(!selected?'selected':'')+'>اختر الصف</option>'+allowed.map(c=>'<option value="'+esc(c.id)+'" '+(same(c.id,selected)?'selected':'')+'>'+esc(c.name)+(same(c.id,info.suggested?.id)?' — المقترح':'')+'</option>').join('');
}
function formFees(db,classId){
 const fees=feeCatalog(db,classId);return {fees,html:fees.map(f=>'<label class="yr292-fee"><input type="checkbox" data-yr292-fee="'+esc(f.id)+'" data-amount="'+Number(f.amount||0)+'" '+(f.optional?'':'checked disabled')+'><span>'+esc(f.name)+'</span><b>'+esc(Number(f.amount||0).toLocaleString('en-US'))+'</b></label>').join('')||'<div class="yr292-empty">لا توجد رسوم معرفة لهذا الصف. يمكن التسجيل المجاني فقط إذا كانت سياسة المدرسة تسمح بذلك.</div>'};
}
function registrarForm718(db,actor,student){
 const yearId=currentYearId(db),schoolId=String(db.settings.schoolCode||'').trim().toUpperCase();
 const choices=currentClasses(db).filter(c=>R().canRegisterManagement718(db,actor,{studentId:student.id,yearId,classId:c.id,branchId:c.branchId||student.branchId||''}));
 const terms=availableTerms(db);
 w.showModal('تسجيل الطالب لهذا العام','<form id="registrarForm718"><h3>'+esc(personName(student))+'</h3><p>'+esc(yearName(db,yearId))+'</p><label>الصف والشعبة<select required name="classId"><option value="">اختر الشعبة</option>'+choices.map(c=>'<option value="'+esc(c.id)+'">'+esc([c.name,c.section].filter(Boolean).join(' · '))+'</option>').join('')+'</select></label><label>الفصل الدراسي<select name="entryTerm">'+terms.map(t=>'<option value="'+esc(t)+'">'+esc(t==='first'?'الأول':'الثاني')+'</option>').join('')+'</select></label><label>تاريخ التسجيل<input type="date" name="date" required value="'+esc(R().managementRegistrationDate331(db,yearId))+'"></label><p>يُحفظ الطلب على الجهاز. عند المزامنة تعتمد المدرسة القيد وتحتسب الرسوم الإلزامية من سياستها.</p><button type="submit">حفظ طلب التسجيل</button><p role="status"></p></form>');
 const form=d.getElementById('registrarForm718');
 form.onsubmit=async event=>{
  event.preventDefault();const button=form.querySelector('button');if(button.disabled)return;button.disabled=true;
  try{
   const target=choices.find(c=>same(c.id,form.elements.classId.value));
   if(db!==D()||actor!==U()||!same(currentYearId(db),yearId)||!schoolId||!yearOpen(db,yearId)||!target||!R().canRegisterManagement718(db,actor,{studentId:student.id,yearId,classId:target.id,branchId:target.branchId||student.branchId||''}))throw Error('تغيرت جلسة التسجيل أو صلاحيتها.');
   const queue=db.settings.registrarQueue718||[];
   if(queue.some(x=>x.schoolId===schoolId&&same(x.actorId,actor.id)&&same(x.studentId,student.id)&&same(x.yearId,yearId))||rows(db,'enrollments').some(e=>same(e.yearId,yearId)&&same(e.studentId,student.id)&&activeEnrollment(e)))throw Error('للطالب تسجيل أو طلب محفوظ لهذه السنة.');
   const id='MREG718-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
   const item={id,actorId:actor.id,schoolId,studentId:student.id,yearId,classId:target.id,entryTerm:form.elements.entryTerm.value,registrationDate:R().managementRegistrationDate331(db,yearId,form.elements.date.value)};
   db.settings.registrarQueue718=[...queue,item];
   try{if(w.saveDb('حفظ طلب تسجيل الطالب')===false)throw Error('تعذر حفظ طلب التسجيل على الجهاز.');await registrationCommit401();}
   catch(error){if(D()===db)db.settings.registrarQueue718=(db.settings.registrarQueue718||[]).filter(q=>q.id!==id);throw error;}
   if(db!==D()||actor!==U())return;
   w.SchoolOfficeSync?.saved?.();w.closeModal?.();show();w.toast?.('حُفظ الطلب على الجهاز. يظهر القيد بعد اعتماد المزامنة.');
  }catch(error){form.querySelector('[role=status]').textContent=error.message;button.disabled=false;}
 };
}
function openForm(studentId,forcedClassId=''){
 const db=D(),student=rows(db,'students').find(s=>same(s.id,studentId));if(!student||!R().canRegisterManagement718(db,U(),{...student,studentId:student.id,yearId:currentYearId(db)}))return w.toast?.('ملف الطالب خارج الصلاحية أو غير موجود.');
 if(roleKey(U())==='registrar')return registrarForm718(db,U(),student);
 let info;try{info=targetInfo(db,student,forcedClassId);}catch(error){return w.toast?.(error.message);}
 const requested=forcedClassId||info.suggested?.id||(!info.prior?info.target?.id||student.classId:'')||'';let selected=requested,allocationNote='';
 if(selected){try{const target=R().allocateClass403(db,R().period(db,currentYearId(db)),currentClasses(db).find(c=>same(c.id,selected)),{management:true,actor:U()});selected=target.id;if(!same(selected,requested))allocationNote='الشعبة المطلوبة ممتلئة؛ التسجيل سيكون في '+className(db,selected)+' من الصف نفسه، بالرسوم المعروضة أدناه.';}catch(error){allocationNote=error.message;}}
 const fees=formFees(db,selected),cap=selected?capacity(db,selected):{remaining:null},terms=availableTerms(db);
 const resultLabel=info.returnAfterTransfer?'عائد بعد نقل':info.result==='passed'?'ناجح':info.result==='failed'?'راسب':info.result==='administrative-promote'?'ترقية إدارية':info.result==='administrative-stay'?'استمرار إداري':'مستجد/منقول';
 const html='<form id="yr292RegistrationForm" data-student="'+esc(student.id)+'" data-requested403="'+esc(requested)+'" data-suggested="'+esc(info.suggested?.id||'')+'"><div class="yr292-form-head"><b>'+esc(personName(student))+'</b><span>'+esc(resultLabel)+'</span></div>'+
 '<div class="form-grid"><label>السنة الحالية<input class="input" readonly value="'+esc(yearName(db,currentYearId(db)))+'"></label><label>الصف السابق<input class="input" readonly value="'+esc(className(db,info.prior?.classId||student.classId))+'"></label>'+
 '<label>تاريخ التسجيل والفاتورة<input id="yr292Date" type="date" class="input" required min="'+esc(rows(db,'years').find(y=>same(y.id,currentYearId(db)))?.start||'')+'" max="'+esc(rows(db,'years').find(y=>same(y.id,currentYearId(db)))?.end||'')+'" value="'+esc(R().managementRegistrationDate331(db,currentYearId(db)))+'"></label><label>الصف المطلوب<select id="yr292TargetClass" class="select">'+targetClassOptions(db,info,selected)+'</select></label><label>الفصل الدراسي<select id="yr292EntryTerm" class="select">'+terms.map(t=>'<option value="'+t+'">'+(t==='first'?'الفصل الأول':'الفصل الثاني')+'</option>').join('')+'</select></label>'+
 '<label>نوع التسجيل<select id="yr292Type" class="select"><option value="returning" '+(registrationType(student,info)==='returning'?'selected':'')+'>'+(info.returnAfterTransfer?'عائد بعد نقل — نفس الملف والرقم':'مستمر من السنة السابقة')+'</option><option value="new" '+(registrationType(student,info)==='new'?'selected':'')+'>مستجد</option><option value="transfer" '+(registrationType(student,info)==='transfer'?'selected':'')+'>منقول إلى المدرسة</option></select></label><label>سبب تغيير الصف/تجاوز السعة<input id="yr292Reason" class="input" placeholder="يطلب عند تغيير الصف أو تجاوز السعة"></label></div>'+
 (allocationNote?'<p role="status">'+esc(allocationNote)+'</p>':'')+ (manager()?'<label class="yr292-check"><input id="yr292AcademicOnly674" type="checkbox"> تسجيل أكاديمي فقط دون فواتير (تمت التسوية سابقًا)</label>':'')+'<h4>الرسوم والخدمات</h4><div class="yr292-fees">'+fees.html+'</div><label class="yr292-check"><input id="yr292CapacityOverride" type="checkbox" '+(manager()?'':'disabled')+'> تجاوز السعة بإذن المدير عند الضرورة</label>'+
 '<div class="yr292-total">إجمالي الفاتورة: <b id="yr292Total">0</b></div><div class="toolbar"><button id="yr292Submit" class="yr292-primary" type="submit">تسجيل وإنشاء الفاتورة</button><button type="button" onclick="closeModal()">إلغاء</button></div><div id="yr292Progress" class="alert info" hidden></div><div id="yr292Error" class="alert danger" hidden></div></form>';
 try{if(typeof w.showModal!=='function')throw Error('خدمة النوافذ غير جاهزة.');w.showModal('تسجيل الطالب لهذا العام',html,()=>{const form=d.getElementById('yr292RegistrationForm');if(!form)return showActionError('لم يتم إنشاء نموذج التسجيل داخل الواجهة.');updateTotal();if(cap.remaining===0)w.toast?.('تنبيه: الفصل المحدد بلغ السعة القصوى.');});return true;}catch(error){showActionError('تعذر فتح نموذج التسجيل: '+(error?.message||error));return false;}
}
function updateTotal(){
 const total=[...d.querySelectorAll('[data-yr292-fee]:checked')].reduce((n,x)=>n+Number(x.dataset.amount||0),0),box=d.getElementById('yr292Total');
 const only=d.getElementById('yr292AcademicOnly674')?.checked===true,button=d.getElementById('yr292Submit');if(box)box.textContent=only?'لا توجد فاتورة':total.toLocaleString('en-US');if(button&&!button.disabled)button.textContent=only?'تسجيل أكاديمي فقط':'تسجيل وإنشاء الفاتورة';
}
function decorateStudents(){
 const roster=d.getElementById('swRoster');if(!roster||d.getElementById('yr292StudentsShortcut')||!canRegister())return;
 const host=roster.closest('.sw-card')||roster.parentElement;if(!host)return;
 const bar=d.createElement('div');bar.id='yr292StudentsShortcut';bar.className='yr292-shortcut';bar.innerHTML='<div><b>التسجيل السنوي</b><small>متابعة المسجلين وغير المسجلين بعد فتح السنة الجديدة</small></div><button type="button" data-yr292-open>تسجيل لهذا العام</button>';
 host.insertAdjacentElement('beforebegin',bar);
}
function patchExperience(){
 const x=w.SchoolExperience;if(!x||x.__yr292)return false;const oldHandles=x.handles,oldShow=x.show;
 x.handles=function(route){return route==='yearRegistration292'||oldHandles?.call(this,route);};
 x.show=function(route){if(route==='yearRegistration292')return show();return oldShow?.apply(this,arguments);};
 x.__yr292=true;return true;
}
d.addEventListener('click',e=>{
 const target=e.target&&typeof e.target.closest==='function'?e.target:e.target?.parentElement;if(!target)return;
 const policy=target.closest('[data-yr292-policy]');if(policy){e.preventDefault();const s=summary(D());return typeof w.showModal==='function'?w.showModal('سياسة الإقفال والترحيل',policyHtml(s)):showActionError('تعذر فتح سياسة الإقفال.');}
 if(target.closest('[data-yr392-all]')){e.preventDefault();try{return openRegisterAll392();}catch(error){showActionError(error.message);}return;}
 if(target.closest('[data-yr292-refresh]')){e.preventDefault();return refreshListOnly();}
 if(target.closest('[data-yr292-open]')){e.preventDefault();return (w.SchoolV1393Revision?.go||w.go)?.('yearRegistration292');}
 const suggestion=target.closest('[data-yr292-suggest]');if(suggestion){e.preventDefault();const item=searchIndex?.find('',{studentId:suggestion.dataset.yr292Suggest,limit:1})?.[0];if(!item)return;selectedStudentId=String(item.student.id);query=item.name;const input=d.getElementById('yr292Search'),box=d.getElementById('yr292Suggestions');if(input)input.value=item.name;if(box)box.hidden=true;return refreshSearchResults();}
 const reg=target.closest('[data-yr292-register]');if(reg){e.preventDefault();if(reg.dataset.yr292Bound==='1')return;return openForm(reg.dataset.yr292Register);}
 const profile=target.closest('[data-yr292-profile]');if(profile){e.preventDefault();return w.openStudentProfile?.(profile.dataset.yr292Profile);}
},true);
d.addEventListener('input',e=>{if(e.target.id==='yr292Search'){if(!e.isComposing)scheduleSearch(e.target.value);}if(e.target.matches('[data-yr292-fee],#yr292AcademicOnly674'))updateTotal();},true);
d.addEventListener('compositionend',e=>{if(e.target.id==='yr292Search')scheduleSearch(e.target.value);},true);
d.addEventListener('change',e=>{if(e.target.id==='yr292ClassFilter'){selectedClassId=e.target.value;query='';selectedStudentId='';searchGeneration++;if(searchTimer)clearTimeout(searchTimer);const search=d.getElementById('yr292Search'),box=d.getElementById('yr292Suggestions');if(search)search.value='';if(box)box.hidden=true;return refreshSearchResults();}if(e.target.id==='yr292TargetClass'){const form=e.target.closest('form');return openForm(form?.dataset.student,e.target.value);}},true);
d.addEventListener('submit',async e=>{
 if(e.target.id!=='yr292RegistrationForm')return;e.preventDefault();const f=e.target,error=d.getElementById('yr292Error'),progress=d.getElementById('yr292Progress'),button=d.getElementById('yr292Submit');if(f.dataset.busy==='1')return;f.dataset.busy='1';if(button){button.disabled=true;button.textContent='جاري التسجيل…';}if(error){error.hidden=true;error.textContent='';}if(progress){progress.hidden=false;progress.textContent='جاري حفظ التسجيل محلياً…';}
 await new Promise(resolve=>setTimeout(resolve,25));
 try{const result=registerStudent(f.dataset.student,{classId:d.getElementById('yr292TargetClass').value,requestedClassId403:f.dataset.requested403,expectedClassId403:d.getElementById('yr292TargetClass').value,entryTerm:d.getElementById('yr292EntryTerm').value,registrationDate:d.getElementById('yr292Date').value,registrationType:d.getElementById('yr292Type').value,overrideReason:d.getElementById('yr292Reason').value,capacityOverride:d.getElementById('yr292CapacityOverride').checked,academicOnly674:d.getElementById('yr292AcademicOnly674')?.checked===true,selectedFeeIds:[...f.querySelectorAll('[data-yr292-fee]:checked:not(:disabled)')].map(x=>x.dataset.yr292Fee)});if(progress)progress.textContent='تم الحفظ على الجهاز. ستتم المزامنة بهدوء عند توفر الإنترنت.';await new Promise(resolve=>setTimeout(resolve,40));w.closeModal?.();refreshListOnly();w.toast?.(result.invoice?'تم تسجيل الطالب وإنشاء الفاتورة رقم '+(result.invoice.number||result.invoice.id||''):'تم تسجيل الطالب أكاديميًا دون فاتورة.');}
 catch(ex){if(error){error.hidden=false;error.textContent=ex.message;}else w.toast?.(ex.message);if(progress)progress.hidden=true;}
 finally{f.dataset.busy='0';if(button){button.disabled=false;updateTotal();}}
},true);
function installStyle(){
 if(d.getElementById('yr292Style'))return;const s=d.createElement('style');s.id='yr292Style';s.textContent='#yr489PromotionForm{display:grid;gap:12px;min-width:0}#yr489PromotionForm>p{margin:0}#yr489PromotionForm .yr292-actions{flex-wrap:wrap}#yr489PromotionForm select{max-width:260px;min-width:160px}.yr489-table{max-width:100%;max-height:52vh;overflow:auto}.yr489-table table{min-width:640px;width:100%;border-collapse:collapse}.yr489-table th,.yr489-table td{padding:8px;border:1px solid #dce6ef;text-align:right}.yr489-table small{display:block}.yr292-page{display:grid;gap:14px}.yr292-hero,.yr292-shortcut{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:16px;border:1px solid #d9e4ee;border-radius:18px;background:#fff}.yr292-hero h2{margin:2px 0}.yr292-hero p,.yr292-shortcut small{display:block;margin:4px 0 0;color:#64748b}.yr292-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.yr292-kpis article{padding:14px;border:1px solid #dbe6ef;border-radius:16px;background:#fff;text-align:right}.yr292-kpis strong{display:block;font-size:28px;margin-top:4px}.yr292-kpis em{display:block;font-size:12px;color:#64748b;font-style:normal}.yr292-tabs{display:flex;gap:8px;flex-wrap:wrap}.yr292-tabs button,.yr292-shortcut button,.yr292-primary{border:0;border-radius:12px;padding:10px 14px}.yr292-tabs .active,.yr292-primary,.yr292-shortcut button{background:#087d8b;color:#fff}.yr292-filter{display:grid;grid-template-columns:minmax(180px,320px) 1fr;gap:10px}.yr292-filter label{display:grid;gap:5px}.yr292-filter input,.yr292-filter select{width:100%;padding:12px;border:1px solid #ccd9e5;border-radius:12px}.yr292-search-wrap{position:relative}.yr292-search-wrap>small{min-height:18px;color:#64748b}.yr292-suggestions{position:absolute;z-index:20;top:74px;inset-inline:0;max-height:340px;overflow:auto;padding:6px;background:#fff;border:1px solid #cbd9e5;border-radius:12px;box-shadow:0 14px 30px #18384f22}.yr292-suggestions button{display:grid;width:100%;gap:3px;padding:10px;text-align:right;border:0;border-bottom:1px solid #edf2f6;background:#fff}.yr292-suggestions button:hover,.yr292-suggestions button:focus{background:#eef8f8}.yr292-suggestions small{color:#64748b}.yr292-pick-first{display:grid;gap:5px;background:#fff;border:1px dashed #b9cbd8;border-radius:14px}.yr292-list{display:grid;gap:8px}.yr292-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 15px;background:#fff;border:1px solid #e0e8ef;border-radius:14px}.yr292-row small{display:block;color:#64748b;margin-top:4px}.yr292-actions{display:flex;gap:8px}.yr292-policy{background:#fff;border:1px solid #dce6ef;border-radius:16px;padding:18px}.yr292-policy li{margin:9px 0;line-height:1.8}.yr292-note{padding:12px;border-radius:12px;background:#eef8f8}.yr292-form-head{display:flex;justify-content:space-between;gap:12px;padding:10px 0}.yr292-fees{display:grid;gap:7px}.yr292-fee{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;padding:10px;border:1px solid #e2e8f0;border-radius:10px}.yr292-total{font-size:18px;padding:12px;background:#f5fafb;border-radius:12px;margin:12px 0}.yr292-empty{padding:18px;text-align:center;color:#64748b}#yr392AllForm{display:grid;gap:12px;min-width:0}#yr392AllForm>label:not(.yr292-check){display:grid;gap:6px}#yr392AllForm .yr292-check{display:flex;align-items:center;gap:8px}#yr392AllForm input[type=checkbox]{flex:0 0 auto}#yr392AllForm select,#yr392AllForm input[type=date]{width:100%;min-width:0;box-sizing:border-box}#yr392AllForm p{margin:0}@media(max-width:700px){.yr292-kpis,.yr292-filter{grid-template-columns:1fr}.yr292-row,.yr292-hero,.yr292-shortcut{align-items:stretch;flex-direction:column}.yr292-actions button{width:100%}.yr292-suggestions{top:92px}}';d.head.appendChild(s);
}
function install(){
 installStyle();patchExperience();
 decorateStudents();
 const observer=new MutationObserver(()=>{decorateStudents();patchExperience();});observer.observe(d.body,{childList:true,subtree:true});
 setInterval(()=>{patchExperience();decorateStudents();},1500);
}
w.SchoolYearRegistration292={show,previewPromotion489,openPromotion489,openForm,summary,summaryAsync403,studentScope,previousYearId,lastEnrollment,targetInfo,feeCatalog,registerStudent,registerAll392,registrationJob:()=>registrationJob458,canRegister,registrationCounts709,policy:()=>D().settings?.yearRolloverPolicy292||({autoEnrollOnClose:false,registrationSource:'electronic-or-management',oneEnrollmentPerStudentYear:true,invoiceOnRegistration:true,carryFinancialBalances:true,preserveStudentHistory:true})};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(typeof window==='undefined'?globalThis:window,typeof document==='undefined'?null:document);
