(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolHistoricalImport452Core=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const dependency=(name,file)=>typeof module==='object'&&module.exports?require('./'+file+'.js'):root[name];
const roots=['years','classes','subjects','classSubjects','students','enrollments','grades','academicHistory','historicalResultImports','guardians','studentGuardians292','users'];
const preparedPlans452=new WeakMap();let saveScope452=null;
const readRoots=[...roots,'termStates','v12.gradeSubmissions'],same=(a,b)=>String(a??'')===String(b??''),list=(d,k)=>Array.isArray(d?.[k])?d[k]:[],text=v=>String(v??'').trim();
const norm=v=>text(v).normalize('NFKD').replace(/\p{M}+/gu,'').replace(/\u0640/g,'').replace(/[إأآٱٲٳٵ]/g,'ا').replace(/[ىۍې]/g,'ي').replace(/[ؤۄۆۈ]/g,'و').replace(/[ئٸ]/g,'ي').replace(/ة/g,'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+/g,' ').trim();
// The legacy "number" column is normally a row serial, not a student ID.
 // Only ACAD: values from an explicitly titled academic-record column bind
 // permanent studentNo across separately imported historical years.
 const academicRecord561=source=>{
  const value=text(source?.number);if(!value.startsWith('ACAD:'))return '';
  const record=value.slice(5).trim().toUpperCase();
  if(!/^[A-Z0-9_-]{1,75}$/.test(record))throw Error('رقم السجل الأكاديمي الموحد غير صالح.');
  return record;
 };
const digits=v=>text(v).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c)));
function object(value,allowed,label){if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k)))throw Error('حقول '+label+' غير صالحة.');}
function label(value,max,required=true){if(typeof value!=='string'||value!==value.trim()||value.length>max||(required&&!value)||/[\u0000-\u001f\u007f]/.test(value))throw Error('نص الاستيراد غير صالح أو أطول من الحد المسموح.');return value;}
function id(value){if(!['number','string'].includes(typeof value)||!text(value)||text(value).length>200||typeof value==='number'&&!Number.isSafeInteger(value))throw Error('معرف السجل التاريخي غير صالح.');return value;}
function yearNumbers(value){const m=digits(value).match(/^((?:19|20)\d{2})\s*[/-]\s*((?:19|20)\d{2})$/);if(!m||Number(m[2])!==Number(m[1])+1)throw Error('اكتب سنة دراسية متتالية مثل 2024 / 2025.');return [Number(m[1]),Number(m[2])];}
function utf8Bytes(value){let n=0;for(let i=0;i<value.length;i++){const c=value.charCodeAt(i);if(c<128)n++;else if(c<2048)n+=2;else if(c>=0xd800&&c<=0xdbff&&value.charCodeAt(i+1)>=0xdc00&&value.charCodeAt(i+1)<=0xdfff){n+=4;i++;}else n+=3;}return n;}
function mark(value,optional){if(optional&&(value===''||value===null))return null;if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>50)throw Error('درجة تاريخية خارج المدى 0 إلى 50.');return value;}
function canonicalRequest(input){
 object(input,['version','commandId','at','schoolId','yearId','newYearLabel','term','fileName','sheets','createMissing','confirmYearMismatch'],'طلب الاستيراد');
 if(input.version!==1||typeof input.commandId!=='string'||!/^HIST452-[A-Za-z0-9-]{8,100}$/.test(input.commandId)||typeof input.at!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(input.at)||!Number.isFinite(Date.parse(input.at))||new Date(input.at).toISOString()!==input.at)throw Error('هوية أو توقيت اعتماد النتائج غير صالح.');
 const schoolId=label(input.schoolId,80);if(!/^[A-Z0-9][A-Z0-9_-]{2,79}$/.test(schoolId))throw Error('رمز المدرسة في الاستيراد غير صالح.');
 const yearId=input.yearId==null?null:id(input.yearId),newYearLabel=label(input.newYearLabel,50,false);if(yearId===null?!newYearLabel:!!newYearLabel)throw Error('حدد سنة موجودة أو إنشاء سنة تاريخية واحدة.');if(newYearLabel)yearNumbers(newYearLabel);
 if(!['الفصل الأول','الفصل الثاني'].includes(input.term)||typeof input.createMissing!=='boolean'||typeof input.confirmYearMismatch!=='boolean')throw Error('خيارات الاستيراد التاريخي غير صالحة.');
 const fileName=label(input.fileName,255);if(!Array.isArray(input.sheets)||!input.sheets.length||input.sheets.length>30)throw Error('حدد من كشف واحد إلى 30 كشفًا لكل اعتماد.');
 let pupilCount=0,gradeCount=0;const sheets=input.sheets.map(sheet=>{
  object(sheet,['name','className','destinationClassId','templateClassId','chartAccountId','academicYear','subjects','students'],'الكشف');const name=label(sheet.name,200),className=label(sheet.className,200),academicYear=label(sheet.academicYear,50,false);if(academicYear)yearNumbers(academicYear);
  if(!Array.isArray(sheet.subjects)||!sheet.subjects.length||sheet.subjects.length>100)throw Error('مواد الكشف غير صالحة.');const subjectKeys=new Set(),subjects=sheet.subjects.map(subject=>{object(subject,['name'],'المادة');const name=label(subject.name,200),key=norm(name);if(!key||subjectKeys.has(key))throw Error('المادة مكررة أو غير صالحة في الكشف.');subjectKeys.add(key);return{name};});
  if(!Array.isArray(sheet.students)||!sheet.students.length||(pupilCount+=sheet.students.length)>2000)throw Error('الحد الأقصى 2000 صف طالب لكل اعتماد.');
  const students=sheet.students.map(student=>{
   object(student,['name','number','result','grades'],'الطالب');const name=label(student.name,250).replace(/\s+/g,' '),number=label(student.number,100,false),result=label(student.result,200,false);
   if(!norm(name)||!Array.isArray(student.grades)||student.grades.length!==subjects.length||(gradeCount+=student.grades.length)>20000)throw Error('صف الطالب أو عدد الدرجات غير صالح.');const seen=new Set();
   const grades=student.grades.map(grade=>{object(grade,['subject','assessment','final','total'],'الدرجة');const subject=label(grade.subject,200),key=norm(subject);if(!subjectKeys.has(key)||seen.has(key))throw Error('المادة في درجة الطالب مفقودة أو مكررة.');seen.add(key);return{subject,assessment:mark(grade.assessment,true),final:mark(grade.final,true),total:mark(grade.total,true)};});
   return{name,number,result,grades};
  });return{name,className,...(sheet.destinationClassId===undefined?{}:{destinationClassId:id(sheet.destinationClassId)}),...(sheet.templateClassId===undefined?{}:{templateClassId:id(sheet.templateClassId)}),...(sheet.chartAccountId===undefined?{}:{chartAccountId:id(sheet.chartAccountId)}),academicYear,subjects,students};
 });
 const request={version:1,commandId:input.commandId,at:input.at,schoolId,yearId,newYearLabel,term:input.term,fileName,sheets,createMissing:input.createMissing,confirmYearMismatch:input.confirmYearMismatch};
 if(utf8Bytes(JSON.stringify(request))>2*1024*1024)throw Error('حجم بيانات الاستيراد يتجاوز 2 MiB؛ قسم الملف إلى كشوف أصغر.');return request;
}
function administrator(actor){return !!actor?.id&&actor.active!==false&&!actor.deletedAt&&(actor.isFullAdmin===true||text(actor.username).toLowerCase()==='admin'||['admin','manager','schoolmanager','systemadmin','مدير','مدير النظام','مدير المدرسة'].map(v=>norm(v).replace(/\s/g,'')).includes(norm(actor.role).replace(/\s/g,'')));}
function hash32(value,seed){let hash=seed>>>0;for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619)>>>0;return hash>>>0;}
function prepare(before,actor,input){return prepareCore(before,actor,input,true);}
// Server replay only needs canonical effects and receipt. A replay-only plan
// has no local save authorization and cannot be passed to withSave452.
function replay566(before,actor,input){return prepareCore(before,actor,input,false);}
function prepareCore(before,actor,input,localProof){const it=prepareSteps635(before,actor,input,localProof);let step;do{step=it.next();}while(!step.done);return step.value;}
function replaySteps635(before,actor,input){return prepareSteps635(before,actor,input,false);}
function* prepareSteps635(before,actor,input,localProof){
 if(!administrator(actor)||actor.branchId&&!actor.isFullAdmin&&text(actor.username).toLowerCase()!=='admin')throw Error('اعتماد السنوات التاريخية متاح لمدير النظام المخول لكل المدرسة.');
 const request=canonicalRequest(input),D=dependency('SchoolDelta250','operation-delta250'),H=dependency('SchoolHistoricalResultsV72','historical-results-v72'),Guardians=dependency('SchoolGuardianProvision292','guardian-provision292');
 if(!D||!H||!Guardians)throw Error('تعذر تحميل محرك الاستيراد التاريخي.');
 const bound=[before?.settings?.schoolCode,before?.v12?.tenant?.schoolId].map(v=>text(v).toUpperCase()).filter(Boolean);if(!bound.length||bound.some(v=>v!==request.schoolId))throw Error('رمز المدرسة لا يطابق مساحة البيانات الحالية.');
 if(list(before?.v12,'operationLedger').some(row=>same(row.id,request.commandId)))throw Error('هوية اعتماد النتائج محفوظة مسبقًا؛ لا تكرر العملية.');
 yield 'historical-prepare635';
 const after={...before,v12:{...before.v12}},used=new Map(),counters=new Map(),references=new Map();
 for(const table of roots){if(before[table]!=null&&!Array.isArray(before[table]))throw Error('مجموعة تاريخية غير صالحة: '+table);after[table]=list(before,table).slice();const ids=new Set();for(const row of after[table]){if(!row||row.id==null||ids.has(String(row.id)))throw Error('سجلات مكررة أو بلا هوية في '+table);ids.add(String(row.id));}used.set(table,ids);}
 function nextId(table){const ordinal=(counters.get(table)||0)+1;counters.set(table,ordinal);const seed=request.commandId+'|'+table+'|'+ordinal,value=1099511627776+(hash32(seed,2166136261)&0xfffff)*4294967296+hash32(seed,3339675911);if(!Number.isSafeInteger(value)||used.get(table).has(String(value)))throw Error('تعارض معرف مولد؛ أعد بدء الاستيراد.');used.get(table).add(String(value));return value;}
 function ref(table,row){if(row?.id!=null)references.set(table+'|'+row.id,{table,id:row.id});return row;}
 const rowPositions=new Map(),indices=new Map();
 function positions(table){let state=rowPositions.get(table);if(!state){state={count:0,byId:new Map()};rowPositions.set(table,state);}for(;state.count<after[table].length;state.count++)state.byId.set(String(after[table][state.count].id),state.count);return state.byId;}
 function matching(table,tag,keyOf,wanted,eligible=()=>true){const token=table+'|'+tag;let index=indices.get(token);if(!index){index={count:0,keys:new Map()};indices.set(token,index);}for(;index.count<after[table].length;index.count++){const row=after[table][index.count];if(!eligible(row))continue;const key=keyOf(row),ids=index.keys.get(key)||[];ids.push(String(row.id));index.keys.set(key,ids);}const map=positions(table);return(index.keys.get(wanted)||[]).map(rowId=>after[table][map.get(rowId)]);}
 function by(table,tag,keyOf,wanted,message,eligible){const rows=matching(table,tag,keyOf,wanted,eligible);if(rows.length>1)throw Error(message);return rows[0]||null;}
 function edit(table,row){const index=positions(table).get(String(row.id));if(index===undefined)throw Error('تعذر تحديد سجل الاستيراد.');const copy={...row};after[table][index]=copy;return copy;}
 const official452=value=>!!value&&(value.approved===true||value.published===true||value.locked===true||value.closed===true||value.finalized===true||['approvedAt','publishedAt','submittedAt','approvedBy','publishedBy','submittedBy'].some(k=>text(value[k]))||Number(value.workflowVersion326)===1||['status','approvalStatus','workflowStatus'].some(k=>/^(approved|published|submitted|closed|locked|finalized|معتمد|منشور|مرسل|مقفل|مغلق)$/i.test(text(value[k]))));
 const lockFields=['yearId','classId','subjectId','studentId','term'],lockKey=row=>JSON.stringify(lockFields.map(k=>row[k]==null||row[k]===''||row[k]===false||row[k]===0?'*':String(row[k]))),locks=new Set();
 for(const row of [...list(before.v12,'gradeSubmissions'),...list(before,'termStates').filter(official452)])if(row&&row.active!==false&&!row.deletedAt&&!row.cancelledAt&&(!row.mode||row.mode==='term'))locks.add(lockKey(row));
 function locked452(scope){if(!locks.size)return false;for(let mask=0;mask<32;mask++)if(locks.has(JSON.stringify(lockFields.map((k,i)=>mask&(1<<i)?'*':String(scope[k])))))return true;return false;}

 function unique(table,predicate,message){const found=after[table].filter(predicate);if(found.length>1)throw Error(message);return found[0]||null;}
 const activeId=before.settings?.academicYearId;
 let year=request.yearId===null?unique('years',y=>{try{return yearNumbers(y.name).join('/')===yearNumbers(request.newYearLabel).join('/');}catch{return false;}},'تعريف السنة التاريخية مكرر.'):unique('years',y=>same(y.id,request.yearId),'معرف السنة التاريخية مكرر.');
 if(!year&&request.yearId!==null)throw Error('السنة التاريخية المختارة غير موجودة.');
 if(!year){const [start,end]=yearNumbers(request.newYearLabel),gradePolicy={passMark:Number(before.settings?.passMark??50),gradeGood:Number(before.settings?.gradeGood??65),gradeVeryGood:Number(before.settings?.gradeVeryGood??80),gradeExcellent:Number(before.settings?.gradeExcellent??90)},limits=Object.values(gradePolicy);if(limits.some((v,i)=>!Number.isFinite(v)||v<0||v>100||i>0&&v<limits[i-1]))throw Error('حدود التقدير الحالية غير صالحة لحفظ سياسة السنة التاريخية.');year={id:nextId('years'),name:start+' / '+end,start:start+'-09-01',end:end+'-06-30',active:false,archived:true,historical:true,gradePolicy,createdAt:request.at};after.years.push(year);}
 if(same(year.id,activeId)||year.active!==false||year.archived!==true||year.historical!==true||!/^(?:19|20)\d{2}-\d{2}-\d{2}$/.test(text(year.end))||year.end>=request.at.slice(0,10)||year.gradePolicy?.assessmentPolicy?.strictWorkflow===true)throw Error('اختر سنة تاريخية مؤرشفة سابقة؛ لا يغير هذا المسار السنة النشطة أو درجاتها الرسمية.');
 const current=before.years.find(y=>same(y.id,activeId));if(!current||!/^\d{4}-\d{2}-\d{2}$/.test(text(current.start))||!/^\d{4}-\d{2}-\d{2}$/.test(text(year.start))||year.start>=current.start)throw Error('السنة التاريخية يجب أن تسبق بداية السنة النشطة.');
 ref('years',year);const yearKey=yearNumbers(year.name).join('/');
 if(!request.confirmYearMismatch&&request.sheets.some(s=>s.academicYear&&yearNumbers(s.academicYear).join('/')!==yearKey))throw Error('السنة المكتوبة في الكشف تختلف عن السنة المختارة.');
 const summary={created:0,matched:0,skipped:0,gradeCount:0,guardiansCreated:0,guardiansLinked:0,inconsistent:0,yearId:year.id,term:request.term},studentIds=new Set(),seenRows=new Set(),sheets=[];
 let work635=0;
 for(const sheet of request.sheets){
  yield 'historical-pupils635';
  const eligibleClasses=after.classes.filter(c=>!c.deletedAt&&(!c.yearId&&!c.academicYearId||same(c.yearId||c.academicYearId,year.id)));
  const classKey=value=>norm(value).replace(/^الصف\s+/,'').replace(/\s+الابتدايي$/,''),exact=eligibleClasses.filter(c=>classKey(c.name||c.title)===classKey(sheet.className));let cls;
  const scoped=sheet.destinationClassId!==undefined||sheet.templateClassId!==undefined;
  let template;
  if(sheet.templateClassId!==undefined){
   if(sheet.destinationClassId!==undefined)throw Error('اختر شعبة تاريخية أو نموذج شعبة واحدًا.');
   template=after.classes.find(c=>same(c.id,sheet.templateClassId)&&same(c.yearId||c.academicYearId,activeId)&&!c.deletedAt&&c.active!==false);
   if(!template)throw Error('نموذج الشعبة غير متاح في السنة النشطة.');
   ref('classes',template);
   const order=Number(template.gradeOrder)||H.classOrder(template.name);
   if(!order||order!==H.classOrder(sheet.className))throw Error('صف الكشف لا يطابق نموذج الشعبة.');
   const matches=eligibleClasses.filter(c=>same(c.yearId||c.academicYearId,year.id)&&
    (Number(c.gradeOrder)||H.classOrder(c.name))===order&&String(c.branchId||'')===String(template.branchId||'')&&
    String(c.gender||'mixed')===String(template.gender||'mixed')&&String(c.section||'')===String(template.section||'')&&
    String(c.studyTypeId||'')===String(template.studyTypeId||''));
   if(matches.length>1)throw Error('توجد عدة شعب تاريخية مطابقة؛ حدد الشعبة من قائمة السنة.');
   cls=matches[0];
  }else if(sheet.destinationClassId!==undefined){
   cls=eligibleClasses.find(c=>same(c.id,sheet.destinationClassId)&&same(c.yearId||c.academicYearId,year.id));
   if(!cls)throw Error('الشعبة المختارة لا تتبع السنة التاريخية.');
   const sheetOrder=H.classOrder(sheet.className),classOrder=Number(cls.gradeOrder)||H.classOrder(cls.name);
   if(!(sheetOrder>0&&sheetOrder===classOrder)&&classKey(cls.name)!==classKey(sheet.className))throw Error('صف الكشف لا يطابق الشعبة المختارة.');
  }else{
   if(exact.length>1)throw Error('اسم الفصل التاريخي مكرر؛ حدد شعبة الكشف وفرعها.');
   cls=exact[0];
  }
  if(!cls){cls={id:nextId('classes'),name:sheet.className,gradeOrder:H.classOrder(sheet.className),yearId:year.id,section:'',room:'',capacity:0,active:false,archived:true,historicalOnly:true,createdAt:request.at};if(template){
    for(const key of ['branchId','gender','studyTypeId','section'])if(template[key]!=null)cls[key]=template[key];
    cls.officialGradeCode489='YE-G'+String(cls.gradeOrder).padStart(2,'0');
    cls.name=template.name||sheet.className;
   }after.classes.push(cls);}
  if(sheet.chartAccountId!==undefined){
   const account=list(before.v12,'accounts').find(a=>same(a.id,sheet.chartAccountId)&&Number(a.level)===5&&a.active!==false&&!a.deletedAt);
   if(!account||!same(cls.yearId||cls.academicYearId,year.id))throw Error('اختر حسابًا تفصيليًا فعالًا وشعبة تتبع سنة الكشف.');
   if(account.branchId&&!same(account.branchId,cls.branchId))throw Error('فرع الحساب المحاسبي لا يطابق فرع الشعبة.');
   if(cls.chartAccountId693&&!same(cls.chartAccountId693,account.id))throw Error('الشعبة مرتبطة بحساب آخر؛ راجع الربط قبل اعتماد الكشف.');
   if(!cls.chartAccountId693){cls=edit('classes',cls);cls.chartAccountId693=account.id;}
  }
  ref('classes',cls);
  const subjects=new Map();for(const entry of sheet.subjects){let subject=by('subjects','name',s=>norm(s.name),norm(entry.name),'اسم مادة مكرر؛ صحح التعريف قبل الاستيراد.',s=>!s.deletedAt);if(!subject){const sid=nextId('subjects');subject={id:sid,name:entry.name,code:'HIST-'+sid,maxGrade:100,active:true,historical:true};after.subjects.push(subject);}subjects.set(norm(entry.name),ref('subjects',subject));
   let link=unique('classSubjects',s=>!s.deletedAt&&same(s.classId,cls.id)&&same(s.subjectId,subject.id)&&(!s.yearId||same(s.yearId,year.id)),'منهج الفصل التاريخي مكرر.');if(!link){link={id:nextId('classSubjects'),classId:cls.id,subjectId:subject.id,yearId:year.id,staffId:'',weeklyPeriods:0,active:false,archived:true,historical:true};after.classSubjects.push(link);}ref('classSubjects',link);
  }
  let sheetCount=0;
  for(const source of sheet.students){
   if(++work635%16===0)yield 'historical-pupils635';
   if(source.grades.every(g=>g.total===null))continue;
   const record561=academicRecord561(source);
   // Strong match by the verified academic record number first. Never merge
   // two different names or overwrite a real student number by name alone.
   const byRecord561=record561?by('students','record561',s=>text(s.studentNo).toUpperCase(),record561,'رقم السجل الأكاديمي مكرر بين طلاب مختلفين.'):null;
   const byName561=by('students','name',s=>norm(s.fullName||s.name),norm(source.name),'اسم طالب مكرر يحتاج مراجعة قبل الاستيراد: '+source.name);
   if(byRecord561&&norm(byRecord561.fullName||byRecord561.name)!==norm(source.name))throw Error('رقم السجل الأكاديمي مرتبط باسم طالب مختلف؛ راجع الملف قبل الاستيراد.');
   if(byRecord561&&byName561&&!same(byRecord561.id,byName561.id))throw Error('رقم السجل الأكاديمي والاسم يشيران لطالبين مختلفين؛ لا يتم دمجهما.');
   let student=byRecord561||byName561;
   if(scoped&&student){
    const known=norm(student.gender||student.sex),gender=['girls','انثي','انثى','انثا','female'].includes(known)?'girls':['boys','ذكر','male'].includes(known)?'boys':'';
    if(gender&&['girls','boys'].includes(cls.gender)&&cls.gender!==gender)throw Error('جنس الطالب المسجل لا يطابق شعبة الكشف: '+source.name);
    if(!byRecord561&&student.branchId&&cls.branchId&&!same(student.branchId,cls.branchId))throw Error('تطابق الاسم مع فرع آخر؛ تحقق من رقم السجل الأكاديمي للطالب: '+source.name);
   }
   if(record561&&student&&text(student.studentNo)&&!/^HIST-/.test(text(student.studentNo))&&text(student.studentNo).toUpperCase()!==record561)throw Error('رقم السجل الأكاديمي لا يطابق الرقم الموحد المسجل للطالب.');

   if(student&&(student.deletedAt||student.deleted===true||student.cancelledAt||student.cancelled===true||/^(cancelled|canceled|deleted|ملغي|ملغى|محذوف)$/i.test(text(student.status))))throw Error('الطالب المطابق محذوف أو ملغى؛ صحح حالته من ملف الطالب قبل الاستيراد.');
   if(!student&&!request.createMissing){summary.skipped++;continue;}
   if(!student){const sid=nextId('students');student={id:sid,name:source.name,fullName:source.name,studentNo:record561||'HIST-'+sid,code:'HIST-'+sid,classId:'',historicalClassId:cls.id,...(scoped?{branchId:cls.branchId||'',...(['boys','girls'].includes(cls.gender)?{gender:cls.gender==='girls'?'أنثى':'ذكر'}:{})}:{}),guardianId:'',status:'historical',historicalOnly:true,excludedFromCurrentYear:true,createdAt:request.at};after.students.push(student);summary.created++;}else{student=edit('students',student);if(record561&&(!text(student.studentNo)||/^HIST-/.test(text(student.studentNo)))){
    // matching() indexes append-only collections. This particular edit also
    // changes an indexed key on an existing row; update that bucket in place.
    // Do not rebuild the full student index for every converted legacy number.
    const index=indices.get('students|record561'),previous=text(student.studentNo).toUpperCase(),sid=String(student.id);
    if(index&&previous!==record561){
     const remaining=(index.keys.get(previous)||[]).filter(value=>value!==sid);
     if(remaining.length)index.keys.set(previous,remaining);else index.keys.delete(previous);
     const bucket=index.keys.get(record561)||[];if(!bucket.includes(sid))bucket.push(sid);index.keys.set(record561,bucket);
    }
    student.studentNo=record561;
   }summary.matched++;}
   const studentKey=String(student.id);studentIds.add(studentKey);ref('students',student);sheetCount++;
   let enrollment=by('enrollments','studentYear',e=>[e.studentId,e.yearId].map(String).join('|'),[student.id,year.id].map(String).join('|'),'تسجيل الطالب في السنة التاريخية مكرر.',e=>!e.deletedAt);if(enrollment&&!same(enrollment.classId,cls.id))throw Error('الطالب مسجل في فصل آخر بالسنة التاريخية؛ صحح التسجيل أولًا.');if(!enrollment){enrollment={id:nextId('enrollments'),studentId:student.id,yearId:year.id,classId:cls.id,...(scoped&&cls.branchId?{branchId:cls.branchId}:{}),status:source.result||'مكتمل',historical:true,startDate:year.start||'',createdAt:request.at};after.enrollments.push(enrollment);}ref('enrollments',enrollment);
   for(const grade of source.grades){if(grade.total===null)continue;const subject=subjects.get(norm(grade.subject)),key=[student.id,year.id,subject.id,request.term].join('|');if(seenRows.has(key))throw Error('درجة الطالب والمادة مكررة داخل الكشوف.');seenRows.add(key);
    let row=by('grades','natural',g=>[g.studentId,g.yearId,g.subjectId,g.term].map(String).join('|'),key,'الدرجة الحالية مكررة؛ راجع السجل قبل الاستيراد.');
    if(locked452({yearId:year.id,classId:cls.id,subjectId:subject.id,studentId:student.id,term:request.term}))throw Error('للدرجة دورة اعتماد أو قفل رسمي؛ لا يستبدلها الاستيراد التاريخي.');
    if(row&&(row.imported!==true||row.importSource!==request.fileName||!same(row.classId,cls.id)||official452(row)))throw Error('لا يمكن استبدال درجة رسمية أو معتمدة أو مستوردة من ملف آخر.');
    if(row)row=edit('grades',row);else{row={id:nextId('grades'),studentId:student.id,subjectId:subject.id,classId:cls.id,yearId:year.id,term:request.term,createdAt:request.at};after.grades.push(row);}
    Object.assign(row,{classId:cls.id,imported:true,importSource:request.fileName,assessment:grade.assessment,termExam:grade.final,importedTotal:grade.total,total:grade.total,max:50,historicalImport452:1,updatedAt:request.at});summary.gradeCount++;if(grade.assessment!==null&&grade.final!==null&&Math.abs(grade.assessment+grade.final-grade.total)>0.000001)summary.inconsistent++;
   }
   let history=by('academicHistory','studentYearClass',h=>[h.studentId,h.yearId,h.classId].map(String).join('|'),[student.id,year.id,cls.id].map(String).join('|'),'السجل الأكاديمي التاريخي مكرر.');if(history&&(history.imported!==true||official452(history)))throw Error('السجل الأكاديمي الرسمي محفوظ؛ لا يستبدله الاستيراد.');
   if(history)history=edit('academicHistory',history);else{history={id:nextId('academicHistory'),studentId:student.id,yearId:year.id,classId:cls.id,yearName:year.name,className:cls.name,studentName:student.fullName||student.name,createdAt:request.at};after.academicHistory.push(history);}
   const bucket=matching('grades','studentYearClass',g=>[g.studentId,g.yearId,g.classId].map(String).join('|'),[student.id,year.id,cls.id].map(String).join('|')),aggregate=H.history(bucket,after.subjects,student.id,year.id,cls.id,Number(year.gradePolicy?.passMark??before.settings?.passMark??50));Object.assign(history,{subjects:aggregate.subjects,avg:aggregate.average,result:aggregate.complete?(aggregate.failed?'راسب':'ناجح'):'غير مكتمل',imported:true,historicalImport452:1,savedAt:request.at});
  }
  sheets.push({sheet,cls,subjectIds:[...subjects.values()].map(s=>s.id),studentCount:sheetCount});
 }
 if(!summary.gradeCount)throw Error('لم توجد درجات صالحة للحفظ في الكشوف المحددة.');
 // Only the selected pupils and their links may be repaired. Existing accounts,
 // unrelated family links and all finance roots retain their original values.
 yield 'historical-family635';
 after.guardians=after.guardians.map(g=>({...g}));after.studentGuardians292=after.studentGuardians292.map(link=>studentIds.has(String(link.studentId))?{...link}:link);
 const guardians=Guardians.provision(after,'missing',{studentIds:[...studentIds],includeHistorical:true,scopedLinks452:true,preserveExisting452:true,nextId452:()=>nextId('guardians'),at452:request.at});
 if(guardians.after?.missing)throw Error('تعذر ربط ولي أمر لبعض الطلاب المستوردين.');summary.guardiansCreated=guardians.created;summary.guardiansLinked=guardians.linked;
 yield 'historical-family635';
 const guardianById452=new Map(after.guardians.map(g=>[String(g.id),g])),studentById452=new Map(after.students.map(s=>[String(s.id),s])),families452=new Set(),children452=new Map();
 for(const student of after.students){const key=String(student.guardianId??''),children=children452.get(key)||[];children.push(student);children452.set(key,children);if(studentIds.has(String(student.id))){families452.add(key);const guardian=guardianById452.get(key);if(guardian)ref('guardians',guardian);}}
 for(const key of families452){const guardian=guardianById452.get(key);if(!guardian)continue;if(!text(guardian.fullName)&&text(guardian.name))guardian.fullName=text(guardian.name).replace(/\s+/g,' ');const children=children452.get(key)||[];for(const field of ['studentIds','childrenIds'])if(Array.isArray(guardian[field]))guardian[field]=children.map(s=>s.id);if(Array.isArray(guardian.childNames))guardian.childNames=children.map(s=>text(s.fullName||s.name).replace(/\s+/g,' '));}
 for(let i=0;i<after.users.length;i++){const user=after.users[i],student=studentById452.get(String(user.studentId??''));if(user.studentId!=null&&student&&studentIds.has(String(student.id))){after.users[i]={...user,guardianId:student.guardianId||''};student.userId=user.id;ref('users',after.users[i]);}else if(user.studentId==null&&user.guardianId!=null&&families452.has(String(user.guardianId))){after.users[i]={...user,studentIds:(children452.get(String(user.guardianId))||[]).map(s=>s.id)};const guardian=guardianById452.get(String(user.guardianId));if(guardian)guardian.userId=user.id;ref('users',after.users[i]);}}

 for(const {sheet,cls,subjectIds,studentCount}of sheets){if(!studentCount)continue;let receipt=by('historicalResultImports',sheet.destinationClassId!==undefined||sheet.templateClassId!==undefined?'identity-'+String(cls.id):'identity',r=>JSON.stringify([String(r.yearId),r.term,r.sheetName,r.fileName]),JSON.stringify([String(year.id),request.term,sheet.name,request.fileName]),'سجل اعتماد الكشف مكرر.',r=>sheet.destinationClassId===undefined&&sheet.templateClassId===undefined||same(r.classId,cls.id));if(receipt&&!same(receipt.classId,cls.id))throw Error('الفصل المسجل لهذا الكشف مختلف؛ راجع اسم الكشف.');if(receipt)receipt=edit('historicalResultImports',receipt);else{receipt={id:nextId('historicalResultImports')};after.historicalResultImports.push(receipt);}Object.assign(receipt,{fileName:request.fileName,sheetName:sheet.name,className:cls.name,classId:cls.id,subjectIds,yearId:year.id,term:request.term,studentCount,importedAt:request.at,importedBy:text(actor.username)||String(actor.id),historicalImport452:1});}
 yield 'historical-effects635';
 const effects=localProof?D.diffView566(before,after):(yield* D.diffSteps635(before,after)),affected=new Map();for(const change of effects){if(change.ensureCollection===true)continue;const p=change.path;if(!roots.includes(p[0])||p.length<2||p[1]?.id==null||change.afterExists!==true)throw Error('خرج الاستيراد عن نطاق السجلات التاريخية.');affected.set(p[0]+'|'+p[1].id,{table:p[0],id:p[1].id});}
 yield 'historical-receipt635';
 const sort=(a,b)=>a.table.localeCompare(b.table,'en')||String(a.id).localeCompare(String(b.id),'en');
 const receipt={id:request.commandId,kind:'historicalResults452',action:'importHistoricalResults',version:1,at:request.at,userId:actor.id,username:text(actor.username),yearId:year.id,term:request.term,request,affected:[...affected.values()].sort(sort),references:[...references.values()].sort(sort),summary:{...summary}};
 after.v12.operationLedger=[...list(before.v12,'operationLedger'),receipt];
 const plan={after,summary,receipt};if(!localProof)return plan;
 const beforeGrades=new Map(list(before,'grades').map(g=>[String(g.id),g])),gradeProof=new Map(),effectProof=[];
 const proofRows=new Map(roots.map(table=>[table,new Map(after[table].map(row=>[String(row.id),row]))]));for(const item of receipt.affected){const row=proofRows.get(item.table).get(String(item.id));effectProof.push({table:item.table,id:item.id,value:JSON.parse(JSON.stringify(row))});if(item.table==='grades')gradeProof.set(String(item.id),{before:beforeGrades.has(String(item.id))?JSON.parse(JSON.stringify(beforeGrades.get(String(item.id)))):null,after:JSON.parse(JSON.stringify(row))});}
 const consistencyStudents=new Set(studentIds);for(const student of after.students)if(families452.has(String(student.guardianId??'')))consistencyStudents.add(String(student.id));
 const consistencyProof={};for(const [table,ids]of [['students',consistencyStudents],['guardians',families452],['users',new Set(receipt.references.filter(r=>r.table==='users').map(r=>String(r.id)))]]){const oldRows=new Map(list(before,table).map(row=>[String(row.id),row])),newRows=proofRows.get(table);consistencyProof[table]=[...ids].map(id=>({id,owned:table!=='students'||studentIds.has(id),before:oldRows.has(id)?JSON.parse(JSON.stringify(oldRows.get(id))):null,after:JSON.parse(JSON.stringify(newRows.get(id)))}));}
 preparedPlans452.set(plan,{database:before,receipt,receiptJson:JSON.stringify(receipt),effectProof,gradeProof,consistencyProof});return plan;
}
function withSave452(database,plan,callback){
 const proof=preparedPlans452.get(plan),D=dependency('SchoolDelta250','operation-delta250');if(!proof||proof.database!==database||typeof callback!=='function'||!list(database.v12,'operationLedger').includes(proof.receipt)||JSON.stringify(proof.receipt)!==proof.receiptJson)throw Error('تغيرت معاملة الاستيراد قبل الحفظ.');
 const tables=new Map();for(const item of proof.effectProof){if(!tables.has(item.table))tables.set(item.table,new Map(list(database,item.table).map(row=>[String(row.id),row])));if(!D.equal(item.value,tables.get(item.table).get(String(item.id))))throw Error('تغير سجل تاريخي بعد المراجعة وقبل الحفظ.');}
 const previous=saveScope452;saveScope452=proof;try{const result=callback();if(result&&typeof result.then==='function')throw Error('حد بدء الحفظ المحلي يجب أن يكون متزامنًا.');return result;}finally{saveScope452=previous;}
}
function ownsAuditChange452(database,table,before,after){const proof=saveScope452;if(!proof||proof.database!==database||table!=='grades'||!before||!after)return false;const expected=proof.gradeProof.get(String(after.id)),D=dependency('SchoolDelta250','operation-delta250');return !!expected&&same(before.id,after.id)&&JSON.stringify(proof.receipt)===proof.receiptJson&&list(database.v12,'operationLedger').includes(proof.receipt)&&D.equal(expected.before,before)&&D.equal(expected.after,after);}
// Available only during the synchronous save of the genuine, unchanged plan.
// Reconciliation may exclude exactly these already replayed effects; unrelated
// dirty students and guardians must continue through its ordinary path.
function consistencyScope452(database){const proof=saveScope452;if(!proof||proof.database!==database)return null;const D=dependency('SchoolDelta250','operation-delta250');if(JSON.stringify(proof.receipt)!==proof.receiptJson||!list(database.v12,'operationLedger').includes(proof.receipt))throw Error('تغير سجل اعتماد النتائج أثناء الحفظ.');for(const table of Object.keys(proof.consistencyProof)){const rows=new Map(list(database,table).map(row=>[String(row.id),row]));for(const pair of proof.consistencyProof[table])if(!D.equal(pair.after,rows.get(pair.id)))throw Error('تغير ارتباط طالب أو ولي أمر بعد مراجعة الاستيراد.');}return JSON.parse(JSON.stringify(proof.consistencyProof));}
// Read-only historical comparison. Absence, a legacy serial, or a name
// alone never establishes transfer, graduation, dropout, or a new identity.
// All decisions and financial effects remain in the existing guarded import.
function compareYears566(database,selection,sheets){
 const H=dependency('SchoolHistoricalResultsV72','historical-results-v72'),rows=[],missing=[],selected=Array.isArray(sheets)?sheets:[];
 const ykey=value=>{try{return yearNumbers(value).join('/');}catch{return '';}};
 const year=list(database,'years').find(y=>same(y.id,selection?.yearId)),label=year?.name||selection?.newYearLabel||'';
 const key=ykey(label);if(!key)return {ready:false,rows,missing,previousYear:null,reason:'حدد السنة التاريخية أولًا.'};
 const start=Number(key.slice(0,4)),previous=list(database,'years').filter(y=>ykey(y.name)===(start-1)+'/'+start);
 if(previous.length>1)return {ready:false,rows,missing,previousYear:null,reason:'تعريف السنة السابقة مكرر؛ راجعه أولًا.'};
 const prev=previous[0],students=list(database,'students'),byId=new Map(),byName=new Map(),byNumber=new Map(),incoming=new Map(),seen=new Set(),enroll=new Map(),histories=new Map(),grades=new Map(),classes=new Map(list(database,'classes').map(c=>[String(c.id),c]));
 const push=(m,k,v)=>{const a=m.get(k)||[];a.push(v);m.set(k,a);};
 const active=s=>!s.deletedAt&&!s.cancelledAt&&!s.deleted&&!s.cancelled;
 for(const s of students){byId.set(String(s.id),s);push(byName,norm(s.fullName||s.name),s);const n=text(s.studentNo).toUpperCase();if(n)push(byNumber,n,s);}
 if(prev){for(const e of list(database,'enrollments'))if(same(e.yearId,prev.id)&&!e.deletedAt)push(enroll,String(e.studentId),e);
 for(const h of list(database,'academicHistory'))if(same(h.yearId,prev.id))push(histories,String(h.studentId),h);
 for(const g of list(database,'grades'))if(same(g.yearId,prev.id)&&g.imported===true&&g.historicalImport452===1&&!g.deletedAt&&g.active!==false)push(grades,String(g.studentId),g);}
 for(const sheet of selected)for(const s of sheet.students||[]){let record='';try{record=academicRecord561(s);}catch{};if(record)push(incoming,record,s);}
 function verified(e){if(!prev?.historical||!prev.archived||e.historical!==true||!H?.history)return '';
  const hs=(histories.get(String(e.studentId))||[]).filter(h=>same(h.classId,e.classId)&&h.imported===true&&h.historicalImport452===1);
  if(hs.length!==1)return '';
  const gs=(grades.get(String(e.studentId))||[]).filter(g=>same(g.classId,e.classId)),keys=new Set();for(const g of gs){const k=String(g.subjectId)+'|'+g.term;if(keys.has(k))return '';keys.add(k);}
  const h=hs[0],computed=H.history(gs,list(database,'subjects'),e.studentId,e.yearId,e.classId,Number(prev.gradePolicy?.passMark??database.settings?.passMark??50));
  if(!computed.complete||!Array.isArray(h.subjects)||h.subjects.length!==computed.subjects.length||computed.subjects.some(g=>!h.subjects.some(x=>same(x.subjectId,g.subjectId)&&Number(x.total)===g.total)))return '';
  const result=computed.failed?'راسب':'ناجح';return h.result===result?result:'';
 }
 const order=c=>Number(c?.gradeOrder)||H?.classOrder?.(c?.name)||0;
 for(const sheet of selected){let rowNumber=0;for(const s of sheet.students||[]){rowNumber++;
  const item={sheet:sheet.name||sheet.className,row:rowNumber,name:text(s.name),number:'',status:'review',reason:'',previousClass:'',expectedOrder:null};
  let record;try{record=academicRecord561(s);}catch(error){item.reason=error.message;rows.push(item);continue;}
  item.number=record;
  const numbers=record?(byNumber.get(record)||[]):[],names=byName.get(norm(s.name))||[];
  if(record&&(incoming.get(record)||[]).length>1){item.reason='الرقم الأكاديمي مكرر في الكشوف المختارة؛ راجع الصفوف.';rows.push(item);continue;}
  if(numbers.length>1||names.length>1||numbers[0]&&norm(numbers[0].fullName||numbers[0].name)!==norm(s.name)||numbers[0]&&names[0]&&!same(numbers[0].id,names[0].id)){item.reason='الرقم أو الاسم يشير إلى هوية متعارضة؛ لا يتم الدمج.';rows.push(item);continue;}
  const student=numbers[0]||names[0];
  if(!student){item.status='candidateNew';item.reason='لا توجد مطابقة؛ راجع هل هو مستجد أو منقول من مدرسة أخرى.';rows.push(item);continue;}
  seen.add(String(student.id));
  if(!active(student)||record&&text(student.studentNo)&&!/^HIST-/.test(text(student.studentNo))&&text(student.studentNo).toUpperCase()!==record){item.reason='حالة الطالب أو الرقم الموحد تحتاج مراجعة.';rows.push(item);continue;}
  if(!record||!numbers.length){item.reason='مطابقة بالاسم أو رقم لم يثبت سابقًا؛ تحقق من الهوية.';rows.push(item);continue;}
  const prior=enroll.get(String(student.id))||[];
  if(prior.length!==1){item.reason=prior.length?'تسجيل سابق مكرر يحتاج مراجعة.':'لا يوجد تسجيل مؤكد في السنة السابقة المختارة.';rows.push(item);continue;}
  const e=prior[0],old=classes.get(String(e.classId)),priorOrder=order(old),targetOrder=H?.classOrder?.(sheet.className||sheet.name)||0,result=verified(e);
  item.previousClass=old?.name||'';
  if(!result||!priorOrder||!targetOrder){item.reason='النتيجة السنوية أو ترتيب الصف غير مؤكد؛ لا يُفترض الترفيع.';rows.push(item);continue;}
  item.expectedOrder=priorOrder+(result==='ناجح'?1:0);
  if(item.expectedOrder===targetOrder){item.status=result==='ناجح'?'promoted':'repeated';item.reason=result==='ناجح'?'الصف يطابق الترفيع من نتيجة الفصلين.':'الصف يطابق إعادة الصف بعد الرسوب.';}
  else{item.status='mismatch';item.reason='ترتيب الصف لا يطابق النتيجة السابقة؛ راجع الترفيع أو الانتقال.';}
  rows.push(item);
 }}
 for(const [sid,items]of enroll)if(!seen.has(sid)){const student=byId.get(sid);if(!student)continue;const e=items.length===1?items[0]:null,old=e&&classes.get(String(e.classId)),result=e?verified(e):'';missing.push({name:text(student.fullName||student.name),number:text(student.studentNo),previousClass:old?.name||'',result,status:'review',reason:'غير موجود في الكشوف المختارة فقط؛ راجع النقل أو التخرج أو كشفًا آخر، دون تعديل حالته.'});}
 return {ready:true,rows,missing,previousYear:prev?.name||null};
}
return{compareYears566,prepare,replay566,replaySteps635,canonicalRequest,administrator,normalizeName:norm,roots,readRoots,withSave452,ownsAuditChange452,consistencyScope452};
});
