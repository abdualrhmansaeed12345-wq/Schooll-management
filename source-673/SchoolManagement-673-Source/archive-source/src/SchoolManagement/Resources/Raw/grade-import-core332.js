(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolGradeImportCore332=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const dependency=(name,file)=>typeof module==='object'&&module.exports?require('./'+file+'.js'):globalThis[name];
const P=dependency('SchoolGradePolicyCore','grade-policy-core'),G=dependency('SchoolGradeWorkflowCore','grade-workflow-core'),C=dependency('SchoolPortalCore','portal-core');
const text=x=>String(x??'').trim(),norm=x=>text(x).normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/\s+/g,' ').toLowerCase(),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[];
const numeric=x=>{const value=text(x).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776).replace(/٫/g,'.');return value!==''&&Number.isFinite(Number(value))?Number(value):null;};
const aliases={studentNo:['رقم الطالب','studentNo'],name:['اسم الطالب','name'],className:['الصف','الفصل','className'],gradeOrder:['ترتيب الصف','gradeOrder'],subject:['المادة','subject'],term:['الفصل الدراسي','term'],mode:['نوع التقييم','mode'],monthNumber:['ترتيب الشهر','monthNumber'],note:['ملاحظات','note']};
function parse(payload){
 const output=[];
 for(const sheet of payload?.sheets||[]){const data=sheet.rows||[];let header=-1,columns;
  for(let i=0;i<Math.min(30,data.length);i++){const candidate=data[i].map(norm);if(aliases.studentNo.some(a=>candidate.includes(norm(a)))&&aliases.subject.some(a=>candidate.includes(norm(a)))){header=i;columns=data[i].map(text);break;}}
  if(header<0)continue;
  const fields={};for(const [key,list]of Object.entries(aliases)){const found=columns.map((h,i)=>list.some(a=>norm(h)===norm(a))?i:-1).filter(i=>i>=0);if(found.length>1)throw Error('عمود مكرر في '+sheet.name+': '+key);if(found.length)fields[key]=found[0];}
  if(!['studentNo','subject','term','mode'].every(k=>fields[k]!==undefined))throw Error('أعمدة تعريف الدرجات ناقصة في '+sheet.name+'.');
  const seen=new Set();for(const title of columns.filter(Boolean)){const key=norm(title);if(seen.has(key))throw Error('عنوان عمود مكرر في '+sheet.name+': '+title);seen.add(key);}
  for(let i=header+1;i<data.length;i++){const cells=data[i];if(!cells.some(x=>text(x)))continue;const item={sheet:sheet.name,row:i+1,values:{}};for(const [key,col]of Object.entries(fields))item[key]=cells[col]??'';columns.forEach((title,col)=>{if(title&&!Object.values(fields).includes(col))item.values[title]=cells[col]??'';});output.push(item);}
 }
 if(!output.length)throw Error('لم يُعثر على درجات. استخدم ملف الدرجات وليس ملف الطلاب.');if(output.length>10000)throw Error('الحد الأقصى10000 سجل درجات لكل دفعة.');return output;
}
function allowed(db,user){return !!user?.id&&user.active!==false&&!user.deletedAt&&(G.administrator(user)||C.profileRole(user)==='teacher'&&C.can(db,user,'grades','edit'));}
function score(item,field){
 const options=[field.key,field.label,field.legacyKey,({monitoring:'practical',monthlyTest:'oral',homework:'assignments'})[field.key],({monitoring:'الاختبار التحريري الشهري',monthlyTest:'الاختبار الشفوي',homework:'الواجبات والأنشطة'})[field.key]].filter(Boolean),matches=[];
 for(const [title,value]of Object.entries(item.values)){const percentage=/\s*\(%\)\s*$/.test(title),plain=title.replace(/\s*\(%\)\s*$/,'');if(options.some(x=>norm(x)===norm(plain)))matches.push({value,percentage,title});}
 if(matches.length>1)throw Error('درجة المكون مكررة: '+field.label);if(!matches.length||text(matches[0].value)==='')return null;
 const input=numeric(matches[0].value),limit=matches[0].percentage?100:Number(field.max);if(input===null||input<0||input>limit)throw Error(field.label+' خارج المدى0 إلى'+limit+'.');return P.round(matches[0].percentage?input*Number(field.max)/100:input);
}
function classYear(c,year){return !c.yearId&&!c.academicYearId||P.same(c.yearId||c.academicYearId,year);}
// Each existing policy/workflow function still decides eligibility. Restrict its
// record search to the student, retaining every student-wide/wildcard lock.
function studentViews(db){
 const sources=[['monthlyAssessments',db],['grades',db],['termStates',db],['gradeSubmissions',db.v12],['gradeReopenGrants',db.v12]],indexes=sources.map(([table,parent])=>{const map=new Map(),general=[];rows(parent,table).forEach((row,order)=>{const entry={row,order};if(!row.studentId){general.push(entry);return;}const key=text(row.studentId);if(!map.has(key))map.set(key,[]);map.get(key).push(entry);});return{table,map,general};}),cache=new Map();
 return studentId=>{const key=text(studentId);if(!cache.has(key)){const view={...db,v12:{...db.v12}};for(const {table,map,general}of indexes)(table==='gradeSubmissions'||table==='gradeReopenGrants'?view.v12:view)[table]=general.concat(map.get(key)||[]).sort((a,b)=>a.order-b.order).map(entry=>entry.row);cache.set(key,view);}return cache.get(key);};
}
async function prepare(db,user,input,options={},hooks={}){
 if(!allowed(db,user))throw Error('استيراد الدرجات متاح للإدارة والمعلم المكلف فقط.');
 const yearId=db.settings?.academicYearId,year=rows(db,'years').find(y=>P.same(y.id,yearId));if(!year)throw Error('اختر السنة الدراسية النشطة.');P.assertWritable(db,{yearId});
 const teacher=!G.administrator(user),assignments=teacher?C.assignments(db,user):[],classes=rows(db,'classes').filter(c=>c.active!==false&&!c.deletedAt&&classYear(c,yearId));
 const studentMap=new Map();for(const s of rows(db,'students').filter(P.active)){for(const code of new Set([s.studentNo,s.code].map(text).filter(Boolean))){if(!studentMap.has(code))studentMap.set(code,[]);studentMap.get(code).push(s);}}
 const enrollments=new Map();for(const e of rows(db,'enrollments').filter(e=>P.active(e)&&P.same(e.yearId,yearId))){const code=text(e.studentId);if(!enrollments.has(code))enrollments.set(code,[]);enrollments.get(code).push(e);}
 const subjects=rows(db,'subjects').filter(P.active),records={monthly:new Map(),term:new Map()};for(const [mode,table]of [['monthly','monthlyAssessments'],['term','grades']])for(const g of rows(db,table).filter(P.active)){const key=P.naturalKey(g,mode);if(!records[mode].has(key))records[mode].set(key,[]);records[mode].get(key).push(g);}
 if(options.classIds!=null&&!Array.isArray(options.classIds))throw Error('حدد فصول الاستيراد من القائمة.');const selectedClasses=options.classIds==null?null:new Set(options.classIds.map(text));if(selectedClasses&&(!selectedClasses.size||[...selectedClasses].some(id=>!rows(db,'classes').some(c=>P.same(c.id,id)&&classYear(c,yearId)))))throw Error('حدد فصلاً واحداً على الأقل من السنة النشطة.');
 const plan={changes:[],preview:[],stats:{added:0,updated:0,skipped:0,invalid:0,skippedClosed:0,skippedExisting:0,skippedClasses:0},warnings:new Set()},seen=new Set(),attendance=new Map(),homework=new Map(),studentView=studentViews(db);
 for(let i=0;i<input.length;i++){
  if(i%100===0){await (hooks.yield?hooks.yield():new Promise(r=>setTimeout(r,0)));if(hooks.cancelled?.())throw Error('تم إلغاء المعاينة دون تغيير البيانات.');hooks.progress?.(i,input.length);}
  const item=input[i],preview={sheet:item.sheet,row:item.row,studentNo:text(item.studentNo),name:text(item.name),subject:text(item.subject)};
  try{
   const term=['1','الفصل الأول'].includes(text(item.term))?'الفصل الأول':['2','الفصل الثاني'].includes(text(item.term))?'الفصل الثاني':'';
   const mode=['monthly','شهري','متابعة شهرية'].includes(text(item.mode))?'monthly':['term','نهاية الفصل'].includes(text(item.mode))?'term':'';if(!term||!mode)throw Error('الفصل الدراسي أو نوع التقييم غير صالح.');
   const declared=rows(db,'classes').filter(c=>classYear(c,yearId)&&(numeric(item.gradeOrder)!==null?Number(c.gradeOrder||c.order)===numeric(item.gradeOrder):item.className&&norm(c.name)===norm(item.className)));
   if(selectedClasses&&declared.length&&declared.every(c=>!selectedClasses.has(text(c.id)))){plan.stats.skipped++;plan.stats.skippedClasses++;preview.status='فصل غير محدد — مستبعد من الاستيراد';plan.preview.push(preview);continue;}
   const candidates=studentMap.get(text(item.studentNo))||[];if(candidates.length!==1)throw Error(candidates.length?'رقم الطالب مكرر في النظام.':'استورد الطالب أولاً؛ رقم الطالب غير موجود.');const student=candidates[0];preview.name=student.fullName||student.name;
   if(item.name&&norm(item.name)!==norm(preview.name))throw Error('اسم الطالب لا يطابق الرقم.');
   const enrollment=enrollments.get(text(student.id))||[];if(enrollment.length!==1)throw Error('تسجيل الطالب في السنة النشطة مفقود أو مكرر.');const enrolledClass=rows(db,'classes').find(c=>P.same(c.id,enrollment[0].classId)&&classYear(c,yearId));if(selectedClasses&&enrolledClass&&!selectedClasses.has(text(enrolledClass.id))){plan.stats.skipped++;plan.stats.skippedClasses++;preview.className=enrolledClass.name;preview.status='فصل غير محدد — مستبعد من الاستيراد';plan.preview.push(preview);continue;}const cls=classes.find(c=>P.same(c.id,enrollment[0].classId));if(!cls){if(options.skipClosed===true&&enrolledClass){plan.stats.skipped++;plan.stats.skippedClosed++;preview.className=enrolledClass.name;preview.status='فصل موقوف أو مؤرشف — لم يتغير';plan.preview.push(preview);continue;}throw Error('فصل الطالب غير نشط في هذه السنة.');}preview.className=cls.name;
   const grade=numeric(item.gradeOrder);if(grade!==null&&Number(cls.gradeOrder||cls.order)!==grade)throw Error('ترتيب الصف لا يطابق تسجيل الطالب.');
   if(item.className&&!grade&&norm(item.className)!==norm(cls.name))throw Error('الفصل لا يطابق تسجيل الطالب.');
   const subjectCandidates=subjects.filter(s=>norm(s.name)===norm(item.subject)||norm(s.code)===norm(item.subject));if(subjectCandidates.length!==1)throw Error('المادة غير موجودة أو اسمها مكرر.');const subject=subjectCandidates[0];
   if(!P.curriculumSubjects(db,cls.id,yearId).includes(text(subject.id)))throw Error('المادة غير مرتبطة بمنهج الفصل في السنة النشطة.');
   if(teacher&&!assignments.some(a=>P.same(a.classId,cls.id)&&P.same(a.subjectId,subject.id))){if(options.assignedOnly){plan.stats.skipped++;preview.status='خارج تكليفك — مستبعد من الاستيراد';plan.preview.push(preview);continue;}throw Error('المادة أو الفصل خارج تكليف المعلم.');}
   const ordinal=numeric(item.monthNumber),months=options.months?.[term]||[],month=mode==='monthly'?options.monthOverride||months[(ordinal||0)-1]:'';
   if(mode==='monthly'&&(!Number.isInteger(ordinal)||ordinal<1||ordinal>12||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!months.includes(month)))throw Error('اختر شهراً صحيحاً ضمن الفصل الدراسي.');
   const assignment=rows(db,'classSubjects').find(a=>P.active(a)&&P.same(a.classId,cls.id)&&P.same(a.subjectId,subject.id)&&(!a.yearId||P.same(a.yearId,yearId))),scope={studentId:student.id,classId:cls.id,subjectId:subject.id,yearId,term,mode,...(mode==='monthly'?{month}:{month:''})};
   const key=P.naturalKey(scope,mode);if(seen.has(key))throw Error('درجة الطالب والمادة والفترة مكررة داخل الملف.');seen.add(key);
   const evidenceDb=studentView(student.id);
   if(G.locked(evidenceDb,scope)||rows(evidenceDb,'termStates').some(s=>G.matches(s,scope)&&(s.locked||s.closed||s.finalized))){if(options.skipClosed===true){plan.stats.skipped++;plan.stats.skippedClosed++;preview.status='درجات مقفلة — لم تتغير';plan.preview.push(preview);continue;}throw Error('درجات الفترة مقفلة؛ اطلب إعادة فتحها أولاً.');}
   const prior=records[mode].get(key)||[];if(prior.length>1)throw Error('سجل الدرجات الحالي مكرر؛ راجعه قبل الاستيراد.');if(prior.length&&options.duplicates!=='update'){plan.stats.skipped++;plan.stats.skippedExisting++;preview.status='سجل موجود — لم يتغير';plan.preview.push(preview);continue;}
   const policy=P.policy(db,yearId,scope),g={...(prior[0]||{}),...scope,staffId:assignment?.staffId||assignment?.teacherId||'',workflowVersion326:1,approved:false,published:false,status:'draft',draftLocal:teacher,draftOwnerId:teacher?user.id:'',note:text(item.note),importSource332:'excel'};
   if(g.note.length>1000)throw Error('الملاحظة أطول من1000حرف.');
   if(mode==='monthly'){
    for(const field of policy.monthlyComponents.filter(f=>f.active!==false)){
     const source=P.componentSource326(db,g,field),value=score(item,field);
     if(source==='attendance'){const A=dependency('SchoolAttendanceCore','attendance-core'),cacheKey=[yearId,term,month,cls.id].join('|');if(!attendance.has(cacheKey))attendance.set(cacheKey,A.index(db,scope));g[field.key]=A.score(db,g,attendance.get(cacheKey),field);if(g[field.key]==null&&field.required!==false)throw Error('الحضور التلقائي بلا سجلات في هذا الشهر؛ أكمل التحضير أو اختر مصدر الحضور اليدوي من سياسة النطاق قبل إدخال درجاته.');g.attendanceSource='attendance';plan.warnings.add('الحضور التلقائي يُحتسب من التحضير؛ لا يستبدله عمود Excel.');}
     else if(source==='homework'){const H=dependency('SchoolTeacherHomeworkScores','teacher-homework-scores'),cacheKey=[yearId,term,month,cls.id,subject.id].join('|');if(!homework.has(cacheKey))homework.set(cacheKey,H.evidenceIndex326(db,scope));const evidence=H.evidence(db,student.id,g,field,homework.get(cacheKey));g[field.key]=evidence.score;g.homeworkSource='proportional';g.homeworkEvidence=evidence;g.homework=evidence.score;g.homeworkBaseline=0;g.homeworkAssignmentScore=evidence.score;plan.warnings.add('الواجبات التلقائية تُحتسب من سجلات تسليم الواجبات.');}
     else g[field.key]=value;
    }
    g.total=P.monthlyTotal(g,policy);if(g.total===null)throw Error('المكونات الشهرية المطلوبة ناقصة أو خارج سياسة الدرجات.');
   }else{
    g.examStatus='present';g.assessmentSource326='monthly';g.assessmentOverride=null;g[policy.finalExam.key]=score(item,policy.finalExam);if(g[policy.finalExam.key]===null)throw Error('درجة امتحان الفصل مطلوبة.');
    let legacyComplete=true;if(!policy.strictWorkflow){const months=P.monthRows(evidenceDb,g,true);for(const field of policy.monthlyComponents){const values=months.map(row=>P.fieldValue(row,field));g[field.key]=values.length&&values.every(value=>value!==null)?P.round(values.reduce((sum,value)=>sum+value,0)/values.length):null;}legacyComplete=policy.monthlyComponents.every(field=>g[field.key]!==null);g.assessment=legacyComplete?P.round(policy.monthlyComponents.reduce((sum,field)=>sum+g[field.key],0)):null;}
    const parts=P.termParts(evidenceDb,g);g.assessment=legacyComplete?parts.assessment:null;g.total=legacyComplete?parts.total:null;if(!parts.complete||!legacyComplete)plan.warnings.add('محصلة نهاية الفصل تنتظر اعتماد المتابعات الشهرية؛ لا تُنشر قبل اكتمالها.');
   }
   if(teacher)C.gradeCheck(db,user,g);plan.changes.push({table:mode==='monthly'?'monthlyAssessments':'grades',priorId:prior[0]?.id,grade:g});prior.length?plan.stats.updated++:plan.stats.added++;preview.status=prior.length?'تحديث مسودة':'مسودة جديدة';preview.total=g.total;plan.preview.push(preview);
  }catch(e){plan.stats.invalid++;preview.status=e.message;preview.error=true;plan.preview.push(preview);}
 }
 hooks.progress?.(input.length,input.length);plan.warnings=[...plan.warnings];return plan;
}
// Ignore transport/session clocks while retaining every policy, grade, lock,
// actor permission and academic witness used by the importer.
function previewFingerprint526(db,user){
 const D=dependency('SchoolDelta250','operation-delta250');
 const view={settings:db.settings,actor:user};
 for(const k of ['years','terms','classes','gradeLevels292','academicStages292','subjects','students','enrollments','classSubjects','teacherAssignments','teacherClassAssignments','classCurricula','monthlyAssessments','grades','termStates','attendance','attendanceLocks','homeworks','homeworkSubmissions','branches'])view[k]=db[k];
 view.v12={};for(const k of ['gradeSubmissions','gradeReopenGrants','yearClosings','roleTemplates250','branches250','gradePolicies','assessmentPolicies'])view.v12[k]=db.v12?.[k];
 function stable(value,path=[]){
  if(D.ignore(path)||path.length===2&&path[0]==='settings'&&path[1]==='lastLocalChangeAt')return undefined;
  if(!value||typeof value!=='object')return value;
  if(Array.isArray(value))return value.map((v,i)=>stable(v,[...path,String(i)]));
  const out={};for(const k of Object.keys(value).sort()){const v=stable(value[k],[...path,k]);if(v!==undefined)out[k]=v;}return out;
 }
 return JSON.stringify(stable(view));
}
return{parse,prepare,allowed,norm,numeric,previewFingerprint526};
});
