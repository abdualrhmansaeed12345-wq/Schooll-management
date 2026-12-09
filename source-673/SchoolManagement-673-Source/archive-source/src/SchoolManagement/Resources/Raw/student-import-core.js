(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolStudentImportCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const Identity=typeof globalThis!=='undefined'&&globalThis.SchoolStudentIdentityCore?globalThis.SchoolStudentIdentityCore:(typeof require==='function'?require('./student-identity-core.js'):null);
const Guardian=typeof globalThis!=='undefined'&&globalThis.SchoolGuardianProvision292?globalThis.SchoolGuardianProvision292:(typeof require==='function'?require('./guardian-provision292.js'):null);
const gender404=()=>globalThis.SchoolGenderClasses257||(typeof require==='function'?require('./release257-gender.js'):null);
const registration404=()=>globalThis.SchoolOnlineRegistration||(typeof require==='function'?require('./online-registration-core.js'):null);
const norm=x=>String(x??'').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s+/g,' ').trim().toLowerCase();
const next=rows=>(typeof module==='object'&&module.exports?require('./record-ids302.js'):globalThis.SchoolRecordIds302).next(rows||[]);
const addIndex=(m,k,value)=>{if(k)m.set(k,m.has(k)?null:value);};
function nextStudentNumber(db,students){const p=db.settings?.studentNumbering||{},prefix=String(p.prefix||'ST'),digits=Math.max(1,Math.min(12,Number(p.digits)||5));let n=Math.max(1,Number(p.start)||1);const used=new Set(students.flatMap(s=>[String(s.studentNo||''),String(s.code||'')]));while(used.has(prefix+String(n).padStart(digits,'0')))n++;return prefix+String(n).padStart(digits,'0');}
const Portal403=typeof globalThis!=='undefined'&&globalThis.SchoolPortalCore?globalThis.SchoolPortalCore:(typeof require==='function'?require('./portal-core.js'):null);
const hasId403=value=>value!==undefined&&value!==null&&String(value).trim()!=='';
// Never let a name-only match silently replace a previously issued academic number.
function existingNumber644(student,incoming){const stored=[student?.studentNo,student?.studentNumber,student?.code].find(hasId403);if(!hasId403(stored))return incoming;const normalize=Identity?.token||norm;if(hasId403(incoming)&&normalize(stored)!==normalize(incoming))throw Error('رقم السجل الأكاديمي المستورد يختلف عن الرقم المحفوظ؛ راجع هوية الطالب قبل التحديث.');return stored;}
function yearOpen403(db){const year=db.settings?.academicYearId;return hasId403(year)&&typeof Portal403?.yearClosed==='function'&&!Portal403.yearClosed(db,year);}
function classesForYear403(db,actor){
 const year=db.settings?.academicYearId;if(!yearOpen403(db)||actor&&(actor.active===false||actor.deletedAt||actor.accountStatus==='deleted'))return[];
 const roles=typeof globalThis!=='undefined'?globalThis.SchoolRolePermissions292Core:null,branch=hasId403(db.settings?.activeBranchId)?db.settings.activeBranchId:actor?.branchId,manual449=(db.years||[]).some(y=>String(y.id)===String(year)&&y.structureMode449==='manual');
 return(db.classes||[]).filter(c=>c&&hasId403(c.id)&&c.active!==false&&c.deleted!==true&&!c.deletedAt&&!c.archivedAt&&!['closed','archived','stopped','deleted','مغلق','مغلقه','مؤرشف','مؤرشفه','متوقف','متوقفه','محذوف','محذوفه'].includes(norm(c.status))&&(!manual449||hasId403(c.yearId)||hasId403(c.academicYearId))&&[c.yearId,c.academicYearId].every(id=>!hasId403(id)||String(id)===String(year))&&(!db.settings?.branchScoped||!hasId403(branch)||String(c.branchId??'')===String(branch))&&(!actor||!roles?.recordAllowed||roles.recordAllowed(db,actor,{...c,classId:c.id,yearId:year,academicYearId:year},{module:'students',dataType:'academic'})));
}
async function prepare(db,source,options={},hooks={}){
 const students=(db.students||[]).slice(),guardians=(db.guardians||[]).map(g=>({...g})),enrollments=(db.enrollments||[]).slice(),studentGuardians292=(db.studentGuardians292||[]).map(l=>({...l})),classes=new Map((db.classes||[]).map(c=>[String(c.id),c]));
 if(!Guardian)throw Error('خدمة إنشاء أولياء الأمور غير متاحة؛ لم يبدأ الاستيراد.');const guardianLookup=Guardian.resolver(guardians),accepted=[];
 const byName=new Map(),byCode=new Map(),enrolled=new Map(),firstCurrent644=new Map(),seen=new Set(),seenCodes=new Set(),identityIndex=Identity?.createIndex(students),history644=Identity?.enrollmentLookup644?.(db);let sid=next(students),eid=next(enrollments);const year=db.settings?.academicYearId;
 const numbering=db.settings?.studentNumbering||{},prefix=String(numbering.prefix||'ST'),digits=Math.max(1,Math.min(12,Number(numbering.digits)||5)),usedNumbers=new Set(students.flatMap(s=>[String(s.studentNo||''),String(s.code||'')]));let numberCursor=Math.max(1,Number(numbering.start)||1);
 function allocateNumber(){let value;do{value=prefix+String(numberCursor++).padStart(digits,'0');}while(usedNumbers.has(value));usedNumbers.add(value);return value;}
 const geography={},geoIndex={};for(const table of ['countries','governorates','directorates','uzlas']){geography[table]=(db[table]||[]).slice();geoIndex[table]=new Map(geography[table].map(r=>[norm(r.name)+'|'+String(r.countryId||r.governorateId||r.directorateId||''),r.id]));}
 const geoNext=Object.fromEntries(Object.keys(geography).map(t=>[t,next(geography[t])]));
 function place(table,name,parentField,parentId){if(!name)return'';const key=norm(name)+'|'+String(parentId||'');if(geoIndex[table].has(key))return geoIndex[table].get(key);const row={id:geoNext[table]++,name,active:true};if(parentField)row[parentField]=parentId;geography[table].push(row);geoIndex[table].set(key,row.id);return row.id;}
 if(!hasId403(year))throw Error('اختر السنة الدراسية النشطة قبل الاستيراد.');if(!yearOpen403(db))throw Error('السنة الدراسية الحالية مغلقة للاستيراد.');const permittedClasses=new Set(classesForYear403(db,options.actor).map(c=>String(c.id)));
 students.forEach((s,i)=>{addIndex(byName,norm(s.fullName||s.name)+'|'+s.classId,i);addIndex(byCode,norm(s.studentNo||s.code),i);});enrollments.forEach((e,i)=>{if(String(e.yearId)===String(year)){const id=String(e.studentId);enrolled.set(id,i);if(!firstCurrent644.has(id))firstCurrent644.set(id,e);}});
 const capacity=Number(db.settings?.classCapacity)||0,occupancy=new Map();enrollments.filter(e=>String(e.yearId)===String(year)).forEach(e=>occupancy.set(String(e.classId),(occupancy.get(String(e.classId))||0)+1));
 const G=gender404(),R=registration404(),schoolProfile={...db.settings?.schoolProfile,...db.v12?.schoolProfile};
 if(!G&&(schoolProfile.genderPolicy404||['boys','girls'].includes(schoolProfile.educationGender)||['classes','separate'].includes(schoolProfile.educationLayout306)))throw Error('خدمة سياسة الطلاب غير متاحة؛ أعد فتح التطبيق قبل الاستيراد.');
 const structure404=G?{...db,students,enrollments,classes:(db.classes||[]).slice(),gradeLevels292:(db.gradeLevels292||[]).slice(),classCurricula:(db.classCurricula||[]).slice(),v12:{...db.v12,academicStructureAudit292:(db.v12?.academicStructureAudit292||[]).slice(),operationLedger:(db.v12?.operationLedger||[]).slice()}}:null;
 let genderScope404=G?.readScope(structure404,{yearId:year});const period404=R?.period(db,year)||{yearId:year};
 const classCapacity404=c=>{if(R?.registrationCapacity403)return R.registrationCapacity403(structure404||db,period404,c);const b=genderScope404?.branchMap.get(String(c.branchId||'')),limits=[c.capacity,capacity,b?.classCapacity].map(Number).filter(n=>n>0);return limits.length?Math.min(...limits):0;};
 const stats={added:0,updated:0,skipped:0,invalid:0,classesCreated:0},preview=[];
 for(let i=0;i<source.length;i++){
  if(i%100===0){hooks.progress?.(i,source.length);await (hooks.yield?hooks.yield():new Promise(r=>setTimeout(r,0)));if(hooks.cancelled?.())throw Error('تم إلغاء الاستيراد. لم تتغير البيانات.');}
  const s=Object.fromEntries(Object.entries(source[i]).map(([k,v])=>[k,['country','governorate','directorate','uzla'].includes(k)&&typeof v==='string'?v.trim():v])),name=String(s.name||'').trim(),sourceClassId=hasId403(options.classId)?options.classId:s.classId,code=norm(s.studentNo),key=norm(name)+'|'+sourceClassId,parts=name.split(/\s+/).filter(Boolean);let classId=sourceClassId,cls=classes.get(String(classId)),error='',genderPlan404=null;
  if(parts.length<2)error='اسم الطالب غير مكتمل';else if(!cls)error='اختر الفصل لهذه الورقة';else if(!permittedClasses.has(String(classId)))error='الفصل غير متاح في السنة الحالية أو خارج نطاق الحساب؛ اختر فصلًا حاليًا متاحًا';else if(options.mode==='admission'&&db.settings?.strictStudentName!==false&&(parts.length<4||parts.length>6))error='القبول الجديد يتطلب اسماً رباعياً أو خماسياً أو سداسياً';else if(options.mode==='admission'&&db.settings?.allowNewAnyGrade!==true&&Number(s.classOrder||cls.order||cls.gradeOrder||1)>1&&(!/منقول|transfer/.test(norm(s.enrollmentType))||!s.previousSchool||(db.settings?.requireTransferDocuments!==false&&!s.docsVerified)))error='يلزم نقل موثق واسم المدرسة السابقة';
  if(!error&&(['country','governorate','directorate','uzla'].some(k=>String(s[k]||'').length>250)||s.directorate&&!s.governorate||s.uzla&&!s.directorate))error='راجع تسلسل عنوان الطالب: المحافظة ثم المديرية ثم العزلة';
  if(!error&&options.mode==='admission'&&db.settings?.requireGuardianPhone!==false&&!s.guardianPhone)error='هاتف ولي الأمر مطلوب';if(!error&&options.mode==='admission'&&db.settings?.allowWithoutBirthCertificate!==true&&Number(s.classOrder||cls?.order||cls?.gradeOrder||1)===1&&!s.birthCertificateNo&&!s.birthCertificate)error='شهادة الميلاد مطلوبة للقبول الجديد؛ أضف رقمها أو اسمح بالتسجيل دونها من الإعدادات';
  const identityMatch=identityIndex?.match(s,{allowNameOnly:true});let at;
  if(identityMatch?.ambiguous)error='أكثر من سجل مطابق؛ راجع رقم الطالب أو شهادة الميلاد';
  else if(identityMatch?.student)at=identityMatch.index;
  else at=code&&byCode.has(code)?byCode.get(code):byName.get(key);
  if(!error&&at===null)error='أكثر من سجل مطابق؛ راجع الرقم والاسم';
  if(!error&&code&&byCode.has(code)&&at!==undefined&&norm(students[at]?.fullName||students[at]?.name)!==norm(name))error='رقم الطالب مستخدم باسم آخر';
  let permanent644;if(!error&&at!==undefined){try{permanent644=existingNumber644(students[at],s.studentNo);}catch(e){error=e.message;}}
  const seenKey=at!==undefined?'student:'+String(students[at]?.id):'name:'+norm(name);if(!error&&(seen.has(seenKey)||code&&seenCodes.has(code))){stats.skipped++;preview.push({sourceIndex534:i,name,className:cls?.name,status:'مكرر داخل الملف'});continue;}
  if(error){stats.invalid++;preview.push({sourceIndex534:i,name,className:cls?.name||s.className,status:error,error:true});continue;}
  if(at!==undefined&&options.duplicates!=='update'&&guardianLookup.byId.has(String(students[at].guardianId))){stats.skipped++;preview.push({sourceIndex534:i,name,className:cls.name,status:'موجود — سيتم تجاهله'});continue;}
  // A blank spreadsheet cell must not override a girls section with the old male default.
  const classGender526=G?.effective(structure404,cls,{scope:genderScope404,yearId:year}).gender;
  const genderValue404=s.gender||students[at]?.gender||students[at]?.sex||(['boys','girls'].includes(classGender526)?classGender526:G?.sex(cls.gender)||'');
  try{if(!genderValue404)throw Error('الجنس غير محدد في الملف والشعبة مشتركة؛ أضف عمود الجنس قبل الاستيراد.');if(G){if(s.gender&&!G.sex(s.gender))throw Error('جنس الطالب غير معروف؛ حدد ذكر أو أنثى.');genderPlan404=G.planIntake(structure404,sourceClassId,genderValue404,{actor:options.actor,yearId:year,allowCreate:true,scope:genderScope404});cls=genderPlan404.target;classId=cls.id;}
   const limit=classCapacity404(cls),ei=at===undefined?undefined:enrolled.get(String(students[at]?.id)),own=ei!==undefined&&String(enrollments[ei].classId)===String(classId);
   if(limit&&(occupancy.get(String(classId))||0)>=limit&&!own)throw Error('وصل الفصل إلى الحد الأقصى للطلاب');
  }catch(e){stats.invalid++;preview.push({sourceIndex534:i,name,className:cls?.name||s.className,status:e.message,error:true});continue;}
  const existing=at!==undefined?students[at]:null,pupil={...(existing||{}),name,fullName:name,classId:cls.id,branchId:cls.branchId||'',updatedAt:new Date().toISOString()};
  if(!existing){pupil.id=sid++;pupil.createdAt=pupil.updatedAt;pupil.registrationDate=String(options.registrationDate||new Date().toISOString().slice(0,10));pupil.registeredAt=pupil.registrationDate;pupil.joinDate=pupil.registrationDate;pupil.studentNo=s.studentNo||allocateNumber();usedNumbers.add(String(pupil.studentNo));pupil.code=pupil.studentNo;pupil.status='active';pupil.gender=G?.sex(genderValue404)==='girls'?'female':'male';}
  const fields={studentNo:'studentNo',birthCertificateNo:'birthCertificateNo',phone:'phone',birthDate:'birthDate',examSecretNo:'examSecretNo',village:'village',address:'addressDetails',country:'country',governorate:'governorate',directorate:'directorate',uzla:'uzla',previousSchool:'previousSchoolName',previousGrade:'previousGrade',previousResult:'previousResult',transferNo:'transferCertificateNo',sourceSheet:'sourceSheet'};
  Object.entries(fields).forEach(([src,dest])=>{if(src==='studentNo'&&existing)return;if(s[src]!==undefined&&s[src]!==null&&String(s[src]).trim()!=='')pupil[dest]=s[src];});
  if(existing&&hasId403(permanent644)&&!hasId403(pupil.studentNo))pupil.studentNo=permanent644;
  if(s.gender)pupil.gender=(G?G.sex(s.gender)==='girls':/انث|female|بنات|بنت/.test(norm(s.gender)))?'female':'male';if(s.status)pupil.status=/منسحب|withdrawn/.test(norm(s.status))?'withdrawn':'active';
  const candidate={...pupil,guardianName:s.guardianName||pupil.guardianName||parts.slice(1).join(' '),guardianPhone:s.guardianPhone||pupil.guardianPhone||'',guardianRelation:s.guardianRelation||pupil.guardianRelation||'أب'},resolved=guardianLookup.resolve(candidate,{preserveExisting:!s.guardianPhone&&!s.guardianName});
  if(resolved.error){stats.invalid++;preview.push({sourceIndex534:i,name,className:cls.name,status:resolved.error,error:true});continue;}
  if(genderPlan404?.additions.classes.length){G.applyIntakePlan(structure404,genderPlan404,options.actor);stats.classesCreated+=genderPlan404.additions.classes.length;genderScope404=G.readScope(structure404,{yearId:year});for(const c of genderPlan404.additions.classes)classes.set(String(c.id),c);}
  const parent=resolved.guardian;
  if(!parent.phone&&s.guardianPhone){parent.phone=String(s.guardianPhone).trim();guardianLookup.index(parent);}
  pupil.guardianId=parent.id;pupil.guardianName=parent.name;pupil.guardianPhone=parent.phone;pupil.guardianRelation=parent.relation||candidate.guardianRelation;
  const countryId=place('countries',s.country||'اليمن'),governorateId=place('governorates',s.governorate,'countryId',countryId),directorateId=place('directorates',s.directorate,'governorateId',governorateId),uzlaId=place('uzlas',s.uzla,'directorateId',directorateId);
  for(const [field,value]of Object.entries({countryId,governorateId,directorateId,uzlaId}))if(value)pupil[field]=value;
  const previousEnrollment=existing&&firstCurrent644.get(String(pupil.id)),lastHistorical=existing&&!previousEnrollment&&(history644?history644.latest(pupil.id,year):Identity?.latestEnrollment(db,pupil.id,year)),returning=!!(existing&&!previousEnrollment&&lastHistorical);
  pupil.nameReviewRequired=parts.length<4||parts.length>5;pupil.enrollmentType=returning?'returning':options.mode==='admission'?(Number(s.classOrder||1)>1?'transfer':'new'):'existing';if(s.docsVerified)pupil.documentsVerified=true;
  if(returning){pupil.status='active';pupil.active=true;pupil.returnAfterTransfer=true;pupil.lastEnrollmentYearId=lastHistorical.yearId;pupil.returnedAt=pupil.updatedAt;}
  if(!previousEnrollment||String(previousEnrollment.classId)!==String(cls.id)){occupancy.set(String(cls.id),(occupancy.get(String(cls.id))||0)+1);if(previousEnrollment)occupancy.set(String(previousEnrollment.classId),Math.max(0,(occupancy.get(String(previousEnrollment.classId))||0)-1));}
  if(existing){students[at]=pupil;stats.updated++;}else{at=students.length;students.push(pupil);identityIndex?.add(pupil,at);stats.added++;}byName.set(key,at);if(code)byCode.set(code,at);
  const ei=enrolled.get(String(pupil.id));if(ei===undefined){enrolled.set(String(pupil.id),enrollments.length);enrollments.push({id:eid++,studentId:pupil.id,classId:cls.id,branchId:cls.branchId||'',yearId:year,status:'active'});}else enrollments[ei]={...enrollments[ei],classId:cls.id,branchId:cls.branchId||''};
  preview.push({sourceIndex534:i,name,className:cls.name,gender:pupil.gender,genderLabel:G?.sex(pupil.gender)==='girls'?'أنثى':'ذكر',genderSource:s.gender?'الملف':existing?'السجل الحالي':'نوع الشعبة',status:returning?'استعادة السجل السابق بنفس الرقم':existing?'تحديث السجل':'طالب جديد'});
  seen.add(seenKey);seen.add('student:'+String(pupil.id));if(code)seenCodes.add(code);if(hasId403(pupil.studentNo))usedNumbers.add(String(pupil.studentNo));accepted.push(pupil);
 }
 Guardian.linkStudents({students,guardians,studentGuardians292},accepted);
 hooks.progress?.(source.length,source.length);const genderStructure404=stats.classesCreated?{classes:structure404.classes,gradeLevels292:structure404.gradeLevels292,classCurricula:structure404.classCurricula,academicStructureAudit292:structure404.v12.academicStructureAudit292,operationLedger:structure404.v12.operationLedger}:null;return{students,guardians,enrollments,studentGuardians292,...geography,stats,preview,...(genderStructure404?{genderStructure404}:{})};
}
// Resolve only within the caller's already-authorized year/branch classes.
// A tie stays unresolved; never move a pupil into the first matching section.
function resolveClass531(classes,row={},context={}){
 const clean=value=>norm(value).replace(/[٠-٩۰-۹]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.includes(c)?'٠١٢٣٤٥٦٧٨٩'.indexOf(c):'۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/ـ/g,'');
 const grade=value=>{
  const s=clean(value),compact=s.replace(/[^\p{L}\p{N}]/gu,'');
  for(const [n,forms] of [[12,['الثالثالثانوي','ثالثثانوي','الثانيعشر']],[11,['الثانيالثانوي','ثانيثانوي','الحاديعشر']],[10,['الاولالثانوي','الاولثانوي','اولثانوي']],[9,['التاسع']],[8,['الثامن']],[7,['السابع']],[6,['السادس']],[5,['الخامس']],[4,['الرابع']],[3,['الثالث']],[2,['الثاني']],[1,['الاول']]])if(forms.some(f=>compact.includes(f)))return n;
  const m=s.match(/(?:^|[^\p{L}\p{N}])(1[0-2]|[1-9])(?:$|[^\p{L}\p{N}])/u);return m?Number(m[1]):0;
 };
 const sex=value=>{const s=clean(value);if(/(?:^|[^\p{L}])(female|girls?|انثي|انثى|اناث|بنات|طالبات|الطالبات)(?:$|[^\p{L}])/u.test(s))return'girls';if(/(?:^|[^\p{L}])(male|boys?|ذكر|ذكور|بنين)(?:$|[^\p{L}])/u.test(s))return'boys';return'';};
 const section=value=>{const s=clean(value),m=s.match(/(?:الشعبه|شعبه|section)\s*[:\-]?\s*([\p{L}\p{N}]+)|[-–—/]\s*([ابجدهوa-z]|\d+)\s*$/u);return m?m[1]||m[2]:'';};
 const labels=[row.className,row.gradeName,context.sheetName,context.headerText,context.fileName].filter(Boolean);
 const explicit=(row.classId!=null&&String(row.classId)!=='')?classes.filter(c=>String(c.id)===String(row.classId)):[];
 if(row.classId!=null&&String(row.classId)!==''&&!explicit.length)return {classId:null,candidates:[],reason:'unmatched'};
 const exact=classes.filter(c=>row.className&&clean(c.name)===clean(row.className));
 const order=Number(row.gradeOrder||row.classOrder)||labels.map(grade).find(Boolean)||0;
 const boysFile531=/^(?:الطلاب|طلاب|البنين|بنين)(?:\s*\(\d+\))?\.(?:xlsx|csv)$/u.test(clean(context.fileName));
 const gender=sex(row.gender)||[row.className,context.sheetName,context.headerText,context.fileName].map(sex).find(Boolean)||(boysFile531?'boys':'');
 const part=clean(row.section||row.sectionName||'')||labels.map(section).find(Boolean)||'';
 const branch=String(row.branchId||context.branchId||'');
 let matches=explicit.length?explicit:exact.length?exact:classes.filter(c=>{
  const n=Number(c.gradeOrder||c.order||c.grade)||grade([c.gradeName,c.name,c.stage].filter(Boolean).join(' '));return order&&n===order;
 });
 matches=matches.filter(c=>{
  const g=sex(c.gender||c.sex||c.classGender)||sex(c.name),p=clean(c.section||c.sectionName||'')||section(c.name);
  return(!gender||!g||g===gender)&&(!part||p===part)&&(!branch||String(c.branchId||'')===branch);
 });
 return matches.length===1?{classId:matches[0].id,className:matches[0].name,gradeOrder:order||Number(matches[0].gradeOrder||matches[0].order||matches[0].grade)||grade(matches[0].name),gender:gender||sex(matches[0].gender)||sex(matches[0].name),reason:'matched'}:{classId:null,candidates:matches.map(c=>c.id),reason:matches.length?'ambiguous':'unmatched'};
}
return{prepare,norm,classesForYear403,resolveClass531};
});
