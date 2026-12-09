(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolGradePolicyCore=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),num=v=>v==null||String(v).trim()===''?null:Number.isFinite(Number(v))?Number(v):null,round=v=>Math.round((Number(v)+Number.EPSILON)*100)/100;
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],active=x=>!!x&&x.active!==false&&!x.deletedAt&&!x.cancelledAt&&!['cancelled','deleted','excluded','notCopied','ملغى','محذوف','غير منسوخ'].includes(String(x.status||''));
const legacyDefaults=()=>({version:2,strictWorkflow:true,guardianVisibility:'monthly',monthlyPeriods:2,monthlyComponents:[{key:'attendanceScore',label:'الحضور والمواظبة',max:20},{key:'practical',label:'الاختبار التحريري الشهري',max:40,legacyKey:'monitoring'},{key:'oral',label:'الاختبار الشفوي',max:20,legacyKey:'monthlyTest'},{key:'assignments',label:'الواجبات والأنشطة',max:20,legacyKey:'homework'}],termAssessment:{key:'assessment',label:'محصلة الفصل',max:20,source:'approved-monthly-average',allowTeacherOverride:true},finalExam:{key:'termExam',label:'اختبار نهاية الفصل',max:30},termTotal:50,responsibilities:{entryUserId:'',reviewUserId:'',approvalUserId:''}});
const defaults=()=>{const p=legacyDefaults();return {...p,monthlyComponents:['practical','assignments','oral','attendanceScore'].map(key=>p.monthlyComponents.find(x=>x.key===key)),version:4,monthlyMaximum:100,allowCustomMonthlyMaximum:false,termAssessment:{...p.termAssessment,label:'المحصلة',max:20},termTotal:50};};
// Called only for an explicitly new year; never during adoption of existing years.
function newYearDefaults326(d,next,{historicalDefinition=false}={}){
 if(!next||next.id==null||String(next.id)==='')throw Error('حدد معرف السنة الجديدة.');
 if(rows(d,'years').some(y=>same(y.id,next.id)))throw Error('السياسة الافتراضية تخص السنة الجديدة فقط.');
 const closedDefinition=next.archived===true||next.closed===true||['closed','archived','مقفلة','مؤرشفة'].includes(String(next.status||''));
 const today=new Date().toISOString().slice(0,10);
 if(historicalDefinition&&(closedDefinition||String(next.end||'')&&String(next.end)<today))return {};
 if(closedDefinition||(d?.settings?.closedYearIds||[]).some(id=>same(id,next.id)))throw Error('لا يمكن تثبيت سياسة جديدة على سنة مقفلة أو مؤرشفة.');
 const known=new Set();for(const year of [...rows(d,'years'),next]){const id=String(year.id??'');if(!id||known.has(id))throw Error('راجع معرفات السنوات قبل إنشاء السنة الجديدة.');known.add(id);}
 function visit(row,inherited=''){
  if(!row||typeof row!=='object'||Array.isArray(row))throw Error('يوجد سجل أكاديمي غير صالح؛ راجعه قبل إنشاء السنة الجديدة.');
  const years=new Set(inherited?[inherited]:[]);for(const key of ['yearId','academicYearId'])if(row[key]!=null&&row[key]!==''){if(!['string','number'].includes(typeof row[key])||typeof row[key]==='number'&&!Number.isSafeInteger(row[key]))throw Error('مرجع سنة السجل الأكاديمي غير صالح.');years.add(String(row[key]));}
  if(years.size!==1)throw Error('يوجد سجل درجات أو نتيجة بسنة مفقودة أو مبهمة؛ راجعه قبل إنشاء السنة الجديدة.');
  const id=[...years][0];if(!known.has(id))throw Error('يوجد سجل أكاديمي مرتبط بسنة غير موجودة؛ راجعه قبل إنشاء السنة الجديدة.');if(id===String(next.id))throw Error('توجد سجلات أكاديمية مرتبطة بمعرف السنة الجديدة؛ راجعها أولاً.');
  for(const key of ['gradeData','document','resultSnapshot'])if(row[key]!=null){const value=row[key];if(typeof value!=='object')throw Error('تفاصيل السجل الأكاديمي غير صالحة.');for(const child of Array.isArray(value)?value:[value])visit(child,id);}
 }
 for(const table of ['grades','monthlyAssessments','gradeSubmissions','gradeReopenGrants','gradePublicationEvents','certificates','annualResults','examResults','results','savedResults','resultSummaries'])for(const root of [d,d?.v12]){const values=root?.[table]??[];if(!Array.isArray(values))throw Error('سجل الدرجات أو النتائج غير صالح؛ راجعه قبل إنشاء السنة الجديدة.');values.forEach(row=>visit(row));}
 for(const row of rows(d?.v12,'unlockRequests'))if(row?.type==='grade')visit(row);
 for(const row of rows(d,'enrollments'))if(['annualResult','resultStatus','finalResult','resultSnapshot'].some(key=>row?.[key]!=null&&row[key]!==''))visit(row);
 if(next.inheritSettings455===true){const source=year(d),assessment=source?.gradePolicy?.assessmentPolicy;if(assessment){const inherited=JSON.parse(JSON.stringify(assessment));inherited.strictWorkflow=true;return {gradePolicy:{assessmentPolicy:validate(inherited)},gradePolicySource:'copied-year-policy455'};}}
 return {gradePolicy:{assessmentPolicy:validate(defaults())},gradePolicySource:'new-year-default326'};
}
function legacy(d){const s=d?.settings||{},monthlyComponents=[{key:'monitoring',label:'متابعة',max:Number(s.monitoringMax??5)},{key:'homework',label:'واجبات',max:Number(s.homeworkMax??10)},{key:'monthlyTest',label:'اختبار شهري',max:Number(s.monthlyTestMax??10)},{key:'attendanceScore',label:'حضور',max:Number(s.attendanceMax??5)}],assessmentMax=monthlyComponents.reduce((n,x)=>n+x.max,0),examMax=Number(s.termExamMax??20);return {version:0,strictWorkflow:false,guardianVisibility:'monthly',monthlyPeriods:1,monthlyComponents,termAssessment:{key:'assessment',label:'أعمال الفصل',max:assessmentMax,source:'legacy-term-components'},finalExam:{key:'termExam',label:'اختبار الفصل',max:examMax},termTotal:assessmentMax+examMax,responsibilities:{entryUserId:'',reviewUserId:'',approvalUserId:''}};}
function normalize(source,fallback){
 if(!fallback)fallback=source&&Number(source.version??2)<4?legacyDefaults():defaults();
 const p=source&&typeof source==='object'?source:{},components=Array.isArray(p.monthlyComponents)?p.monthlyComponents:[];
 const dynamic=Number(p.version??fallback.version)>=3;
 const monthlyComponents=(components.length?components:fallback.monthlyComponents).map((x,i)=>({key:String(x.key||fallback.monthlyComponents[i]?.key||'component'+(i+1)),label:String(x.label||fallback.monthlyComponents[i]?.label||'تقييم '+(i+1)),max:Math.max(0,Number(x.max??fallback.monthlyComponents[i]?.max??0)),...(x.legacyKey?{legacyKey:String(x.legacyKey)}:{}),...(x.source326&&x.source326!=='inherit'?{source326:String(x.source326)}:{}),...(dynamic?{order:Number(x.order??i),required:x.required!==false,includeInTotal:x.includeInTotal!==false,active:x.active!==false,visibleToStudent:x.visibleToStudent!==false,visibleToGuardian:x.visibleToGuardian!==false}:{} )}));
 if(dynamic)monthlyComponents.sort((a,b)=>a.order-b.order);
 const assessment=Object.assign({},fallback.termAssessment,p.termAssessment||{}),exam=Object.assign({},fallback.finalExam,p.finalExam||{});
 assessment.allowTeacherOverride=p.termAssessment?.allowTeacherOverride===true||!source&&fallback.termAssessment?.allowTeacherOverride===true;
 assessment.max=Math.max(0,Number(assessment.max||0));exam.max=Math.max(0,Number(exam.max||0));
 const guardianVisibility=['monthly','term','hidden'].includes(String(p.guardianVisibility||''))?String(p.guardianVisibility):(['monthly','term','hidden'].includes(String(fallback.guardianVisibility||''))?String(fallback.guardianVisibility):'monthly');
 return {version:Number(p.version??fallback.version??1),strictWorkflow:p.strictWorkflow!==false,guardianVisibility,monthlyPeriods:Math.max(1,Math.min(12,Math.trunc(Number(p.monthlyPeriods??fallback.monthlyPeriods??2))||2)),monthlyComponents,termAssessment:assessment,finalExam:exam,termTotal:Number(p.termTotal??assessment.max+exam.max),responsibilities:Object.assign({},fallback.responsibilities,p.responsibilities||{}),...(dynamic?{monthlyMaximum:Number(p.monthlyMaximum??100),allowCustomMonthlyMaximum:p.allowCustomMonthlyMaximum===true,...(p.homeworkCalculation?{homeworkCalculation:{mode:p.homeworkCalculation.mode,points:Number(p.homeworkCalculation.points??1)}}:{})}:{})};
}
function monthlyMaximum(p){return p.monthlyComponents.filter(x=>x.active!==false&&x.includeInTotal!==false).reduce((n,x)=>n+Number(x.max||0),0);}
const reservedKeys=new Set(['id','yearId','classId','subjectId','studentId','staffId','term','mode','month','total','assessment','assessmentOverride','termExam','status','approved','published','updatedAt','createdAt','constructor','prototype','__proto__','toString','homeworkBaseline','homeworkAssignmentScore','homeworkSource','homeworkEvidence','draftLocal','draftOwnerId','homework','monitoring','monthlyTest','attendanceSource','calculatedAssessment','assessmentOverrideBy','assessmentOverrideAt','approvedBy','approvedAt','publishedAt','submittedAt','createdBy','locked','closed','finalized','by','byName','valueOf','hasOwnProperty','isPrototypeOf','propertyIsEnumerable','toLocaleString','examStatus','complete','workflowVersion326','assessmentSource326']);
function validate(input){
 if(Number(input?.version||0)<3)return normalize(input);
 if(input.strictWorkflow!==true)throw Error('السياسة الديناميكية تتطلب التحقق من اكتمال الدرجات.');
 const fields=input.monthlyComponents,maximum=num(input.monthlyMaximum??100),periods=num(input.monthlyPeriods);
 if(!Array.isArray(fields)||fields.length<1||fields.length>24)throw Error('حدد من مكون واحد إلى24 مكوناً شهرياً.');
 const keys=new Set();for(const x of fields){const key=String(x?.key||''),max=num(x?.max),order=num(x?.order??keys.size);if(!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(key)||reservedKeys.has(key)||keys.has(key)||!String(x.label||'').trim()||String(x.label).length>120||max===null||max<0||max>1000||order===null||!Number.isSafeInteger(order)||order<0||order>1000)throw Error('اسم أو مفتاح أو حد أو ترتيب مكون التقييم غير صالح أو مكرر.');if(x.source326!==undefined&&!['inherit','manual','attendance','homework'].includes(x.source326))throw Error('مصدر احتساب المكون غير صالح.');keys.add(key);if(x.legacyKey&&({practical:'monitoring',assignments:'homework',oral:'monthlyTest'})[key]!==x.legacyKey)throw Error('ربط المكون التاريخي غير صالح.');for(const key of ['required','includeInTotal','active','visibleToStudent','visibleToGuardian'])if(x[key]!==undefined&&typeof x[key]!=='boolean')throw Error('خيارات مكون التقييم غير صالحة.');}
 if(input.homeworkCalculation!==undefined&&(!input.homeworkCalculation||typeof input.homeworkCalculation!=='object'||!['manual','on_receipt','proportional'].includes(input.homeworkCalculation.mode)||num(input.homeworkCalculation.points??1)===null||Number(input.homeworkCalculation.points??1)<0||Number(input.homeworkCalculation.points??1)>1000))throw Error('سياسة احتساب الواجبات غير صالحة.');
 const p=normalize(input);if(!Number.isInteger(periods)||periods<1||periods>12||maximum===null||maximum<=0||maximum>1000||(!p.allowCustomMonthlyMaximum&&maximum!==100)||Math.abs(monthlyMaximum(p)-maximum)>0.00001)throw Error('يجب أن يساوي مجموع المكونات المحتسبة حد الشهر؛ الافتراضي100، وتغيير الحد يحتاج تفعيل السماح بمجموع مختلف.');
 const assessment=num(input.termAssessment?.max),exam=num(input.finalExam?.max),total=num(input.termTotal);if(assessment===null||exam===null||total===null||assessment<0||exam<0||assessment>1000||exam>1000||(Number(input.version)<4?total!==50:total<=0||total>2000)||Math.abs(assessment+exam-total)>0.00001||typeof input.termAssessment?.allowTeacherOverride!=='boolean')throw Error('حدود محصلة واختبار الفصل غير صالحة.');
 if(Number(input.version)>=4&&(!['approved-monthly-average','manual'].includes(p.termAssessment.source)||p.termAssessment.source==='manual'&&!p.termAssessment.allowTeacherOverride))throw Error('اختر محصلة تلقائية من الأشهر أو إدخالاً يدوياً بصلاحية تعديل المحصلة.');
 return p;
}
function calculationSignature(p){const x=normalize(p);return JSON.stringify({strict:x.strictWorkflow,months:x.monthlyPeriods,extraMonths:Number(x.version)>=4?'reject':'first-configured',homework:x.homeworkCalculation??null,fields:x.monthlyComponents.filter(f=>f.active!==false).map(f=>({key:f.key,max:f.max,legacyKey:f.legacyKey||'',required:f.required!==false,counted:f.includeInTotal!==false,active:f.active!==false,...(f.source326&&f.source326!=='inherit'?{source326:f.source326}:{})})).sort((a,b)=>a.key.localeCompare(b.key,'en')),assessment:{max:x.termAssessment.max,source:x.termAssessment.source,allowTeacherOverride:x.termAssessment.allowTeacherOverride},exam:{key:x.finalExam.key,max:x.finalExam.max},total:x.termTotal});}
function hasHistory(d,yearId){return ['monthlyAssessments','grades'].some(k=>rows(d,k).some(x=>same(x.yearId,yearId)));}
function assertPolicyChange(d,yearId,input){if(closed(d,yearId))throw Error('السنة الدراسية مقفلة؛ لا يمكن تغيير سياسة درجاتها.');if(scopeHistory326(d,yearId,{})&&calculationSignature(policy(d,yearId))!==calculationSignature(input))throw Error('توجد درجات تاريخية في هذه السنة؛ لا يمكن تغيير حدودها أو مكوناتها أو عدد أشهرها دون عملية مراجعة رسمية تحفظ النتائج السابقة. يمكنك تعديل الأسماء والترتيب والعرض فقط. لتغيير فصل دراسي لم تُسجل درجاته، استخدم «سياسة مستقلة للفصل الدراسي أو الصف والمادة» وحدد ذلك الفصل، أو أعد سياسة سنة جديدة.');return true;}
function year(d,yearId=d?.settings?.academicYearId){return rows(d,'years').find(x=>same(x.id,yearId));}
let policyScope371=null,readScope377=null;
// Synchronous, read-only calculation scope. Indexes are released on return or
// error and never survive a save, sync merge, approval or policy change.
function withReadScope377(d,callback){
 if(readScope377?.db===d&&!readScope377.queryOnly382)return callback();
 const reader=createReadSnapshotScope377(d);try{return reader.read(callback);}finally{reader.dispose();}
}
// A card asks about one pupil repeatedly. Memoize those exact queries within
// this synchronous event instead of indexing every pupil in the school.
function withQueryReadScope382(d,callback){
 if(readScope377?.db===d&&readScope377.queryOnly382)return callback();
 const reader=createReadSnapshotScope377(d,{queryOnly382:true});try{return reader.read(callback);}finally{reader.dispose();}
}
// Reusable only with a detached immutable snapshot, for yielding report batches.
// Live database callers use withReadScope377, whose lifetime is one call.
function createReadSnapshotScope377(d,{queryOnly382=false}={}){
 let scope={db:d,indexes:new WeakMap(),workflow:new WeakMap(),queryOnly382},policyCache={years:d.years,classes:d.classes,levels:d.gradeLevels292,settings:d.settings,values:new Map()};
 return {read(callback){if(!scope)throw Error('انتهت قراءة التقرير.');const previous=readScope377,previousPolicy=policyScope371;readScope377=scope;policyScope371=policyCache;try{return callback();}finally{readScope377=previous;policyScope371=previousPolicy;}},dispose(){scope=null;policyCache=null;}};
}
function readRows377(d,path,scope={}){
 const source=path.split('.').reduce((value,key)=>value?.[key],d),list=Array.isArray(source)?source:[];
 const keys=Object.keys(scope).filter(k=>scope[k]!=null&&String(scope[k])!=='').sort();
 if(!keys.length)return list.slice();
 if(readScope377?.db!==d)return list.filter(row=>keys.every(k=>same(row?.[k],scope[k])));
 let indexes=readScope377.indexes.get(list);if(!indexes){indexes=new Map();readScope377.indexes.set(list,indexes);}
 if(readScope377.queryOnly382){
  const key=JSON.stringify([keys,keys.map(k=>String(scope[k]))]);
  if(!indexes.has(key))indexes.set(key,list.filter(row=>keys.every(k=>same(row?.[k],scope[k]))));
  return indexes.get(key).slice();
 }
 const mask=JSON.stringify(keys);let index=indexes.get(mask);
 if(!index){index=new Map();for(const row of list){if(!keys.every(k=>row?.[k]!=null))continue;const key=JSON.stringify(keys.map(k=>String(row[k])));if(!index.has(key))index.set(key,[]);index.get(key).push(row);}indexes.set(mask,index);}
 return (index.get(JSON.stringify(keys.map(k=>String(scope[k]))))||[]).slice();
}
function workflowRows377(d,path,g,mode){
 const list=rows(d?.v12,path),wanted=modeOf(g,mode);
 if(readScope377?.db!==d)return list.filter(x=>matches(x,g,mode));
 let variants=readScope377.workflow.get(list);if(!variants){variants=new Map();readScope377.workflow.set(list,variants);}
 if(readScope377.queryOnly382){
  let queries=variants.get(wanted);if(!queries){queries=new Map();variants.set(wanted,queries);}
  const key=JSON.stringify(['yearId','classId','subjectId','studentId','term','month'].map(k=>g?.[k]==null?null:String(g[k])));
  if(!queries.has(key))queries.set(key,list.filter(x=>matches(x,g,mode)));
  return queries.get(key).slice();
 }
 let groups=variants.get(wanted);
 if(!groups){groups=new Map();list.forEach((row,ordinal)=>{
  if(row?.mode&&row.mode!==wanted)return;
  const keys=['yearId','classId','subjectId','studentId','term'].filter(k=>row?.[k]!=null&&String(row[k])!=='');
  if(wanted==='monthly'&&row?.month)keys.push('month');
  const mask=JSON.stringify(keys);if(!groups.has(mask))groups.set(mask,{keys,values:new Map()});
  const values=groups.get(mask).values,key=JSON.stringify(keys.map(k=>String(row[k])));
  if(!values.has(key))values.set(key,[]);values.get(key).push({row,ordinal});
 });variants.set(wanted,groups);}
 const found=[];for(const {keys,values} of groups.values()){if(keys.some(k=>g?.[k]==null))continue;const key=JSON.stringify(keys.map(k=>String(g[k])));for(const item of values.get(key)||[])found.push(item);}
 // Preserve source order for tied revisions/timestamps, including wildcards.
 return found.sort((a,b)=>a.ordinal-b.ordinal).map(x=>x.row).filter(x=>matches(x,g,mode));
}
// Definitions cannot change inside this synchronous submit transaction. This
// cache ends on success or error; grade evidence and locks are never cached.
function withPolicyScope371(d,callback){const previous=policyScope371;policyScope371={years:d.years,classes:d.classes,levels:d.gradeLevels292,settings:d.settings,values:new Map()};try{return callback();}finally{policyScope371=previous;}}
function policy(d,yearId=d?.settings?.academicYearId,scope={}){
 if(yearId&&typeof yearId==='object'){scope=yearId;yearId=scope.yearId||d?.settings?.academicYearId;}
 const context=scopeContext326(d,yearId,scope||{}),cache=policyScope371&&policyScope371.years===d.years&&policyScope371.classes===d.classes&&policyScope371.levels===d.gradeLevels292&&policyScope371.settings===d.settings?policyScope371.values:null,key=cache?JSON.stringify([String(yearId??''),...scopeKeys326.map(k=>String(context[k]??'')),String(context.month||''),String(context.mode||'')]):'';
 if(cache?.has(key))return cache.get(key);
 const entries=scopedPolicies326(d,yearId).filter(x=>x?.scope&&x?.policy&&scopeMatches326(x.scope,context)).sort((a,b)=>scopeRank326(b.scope)-scopeRank326(a.scope));
 if(entries.length>1&&scopeRank326(entries[0].scope)===scopeRank326(entries[1].scope))throw Error('توجد سياسات تقييم متعارضة للنطاق نفسه؛ راجع إعدادات الدرجات.');
 const saved=entries[0]?.policy||year(d,yearId)?.gradePolicy?.assessmentPolicy,p=saved?normalize(saved):legacy(d);
 p.monthlyComponents=p.monthlyComponents.filter(x=>x.active!==false);
 if(context.mode!=='term'&&context.month){
  const monthly=monthlyAttendanceSources503(d,yearId).filter(x=>x?.scope&&same(x.scope.month,context.month)&&scopeMatches326(x.scope,context)).sort((a,b)=>scopeRank326(b.scope)-scopeRank326(a.scope));
  if(monthly.length>1&&scopeRank326(monthly[0].scope)===scopeRank326(monthly[1].scope))throw Error('توجد تخصيصات حضور شهرية متعارضة؛ راجع سياسة الدرجات.');
  if(monthly.length){if(!['manual','attendance'].includes(monthly[0].source))throw Error('مصدر الحضور الشهري غير صالح.');const field=p.monthlyComponents.find(f=>f.key==='attendanceScore');if(!field)throw Error('تخصيص الحضور الشهري يحتاج مكون الحضور في سياسة الفصل.');field.source326=monthly[0].source;}
 }
 if(cache)cache.set(key,p);return p;
}

const scopeKeys326=['studyTypeId','gradeLevelId','classId','subjectId','term'];
function scopeContext326(d,yearId,scope={}){
 const c=rows(d,'classes').find(x=>same(x.id,scope.classId)),g=rows(d,'gradeLevels292').find(x=>same(x.id,scope.gradeLevelId||c?.gradeLevelId));
 return {...scope,yearId,gradeLevelId:scope.gradeLevelId||c?.gradeLevelId||'',studyTypeId:scope.studyTypeId||c?.studyTypeId||c?.stageId||c?.academicStageId||g?.studyTypeId||g?.stageId||''};
}
function scopeKey326(scope){return JSON.stringify(scopeKeys326.map(k=>String(scope?.[k]??'')));}
function scopeMatches326(rule,context){return scopeKeys326.every(k=>!rule?.[k]||same(rule[k],context?.[k]));}
function scopeRank326(scope){return ['term','subjectId','studyTypeId','gradeLevelId','classId'].reduce((n,k,i)=>n+(scope?.[k]?2**i:0),0);}
function scopedPolicies326(d,yearId){const entries=year(d,yearId)?.gradePolicy?.scopedAssessmentPolicies326;return Array.isArray(entries)?entries:[];}
function validateScope326(d,yearId,input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!scopeKeys326.includes(k)))throw Error('نطاق سياسة التقييم غير صالح.');
 const scope={};for(const k of scopeKeys326){const value=input[k];if(value!=null&&value!==''){if(!['number','string'].includes(typeof value)||String(value).length>160)throw Error('مرجع نطاق التقييم غير صالح.');scope[k]=String(value);}}
 if(!Object.keys(scope).length)throw Error('حدد مرحلة أو صفاً أو فصلاً أو مادة أو فترة للتخصيص.');
 const allowed=(table,id)=>rows(d,table).some(x=>same(x.id,id)&&(!x.yearId&&!x.academicYearId||same(x.yearId||x.academicYearId,yearId))&&active(x));
 if(scope.classId&&!allowed('classes',scope.classId))throw Error('الفصل ليس ضمن السنة المختارة.');
 if(scope.gradeLevelId&&!allowed('gradeLevels292',scope.gradeLevelId))throw Error('الصف ليس ضمن السنة المختارة.');
 if(scope.subjectId&&!rows(d,'subjects').some(x=>same(x.id,scope.subjectId)&&active(x)))throw Error('المادة غير موجودة أو غير فعالة.');
 if(scope.studyTypeId&&!rows(d,'academicStages292').some(x=>same(x.id,scope.studyTypeId)&&active(x))&&!rows(d,'gradeLevels292').some(x=>same(x.studyTypeId,scope.studyTypeId)))throw Error('المرحلة غير موجودة.');
 if(scope.term&&!['الفصل الأول','الفصل الثاني'].includes(scope.term))throw Error('اختر الفصل الدراسي الأول أو الثاني.');
 if(scope.classId){const c=rows(d,'classes').find(x=>same(x.id,scope.classId)),g=rows(d,'gradeLevels292').find(x=>same(x.id,c.gradeLevelId));
 if(scope.gradeLevelId&&!same(c.gradeLevelId,scope.gradeLevelId)||scope.studyTypeId&&!same(c.studyTypeId||c.stageId||c.academicStageId||g?.studyTypeId||g?.stageId,scope.studyTypeId))throw Error('الفصل والصف والمرحلة لا تنتمي إلى النطاق نفسه.');}
 if(scope.gradeLevelId&&scope.studyTypeId){const g=rows(d,'gradeLevels292').find(x=>same(x.id,scope.gradeLevelId));if(!same(g.studyTypeId||g.stageId,scope.studyTypeId))throw Error('الصف لا يتبع المرحلة المحددة.');}
 return scope;
}

function scopeHistory326(d,yearId,scope){
 const tables=['monthlyAssessments','grades','gradeSubmissions','gradeReopenGrants','gradePublicationEvents','certificates','annualResults','examResults','results','savedResults','resultSummaries'];
 const known=new Set(rows(d,'years').map(x=>String(x.id))),items=[];
 for(const table of tables)for(const root of [d,d?.v12]){
  const value=root?.[table];if(value==null)continue;if(!Array.isArray(value))return true;items.push(...value);
 }
 items.push(...rows(d?.v12,'unlockRequests').filter(x=>x?.type==='grade'));
 items.push(...rows(d,'enrollments').filter(x=>['annualResult','resultStatus','finalResult','resultSnapshot'].some(k=>x[k]!=null&&x[k]!=='')));
 function visit(row,inherited=''){
  if(!row||typeof row!=='object'||Array.isArray(row))return true;
  const ys=[inherited,row.yearId,row.academicYearId].filter(x=>x!=null&&x!=='');
  if(ys.some(x=>!['string','number'].includes(typeof x)))return true;
  const values=[...new Set(ys.map(String))];
  if(values.length!==1||!known.has(values[0]))return true;
  const y=values[0],context=scopeContext326(d,y,row);
  if(scope.month&&same(y,yearId)&&row.month!=null&&row.month!==''&&(typeof row.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(row.month)))return true;
  if(same(y,yearId)&&(scope.month?[...scopeKeys326,'month']:scopeKeys326).every(k=>!scope[k]||!context[k]||same(scope[k],context[k])))return true;
  for(const key of ['gradeData','document','resultSnapshot'])if(row[key]!=null){
   const child=row[key];if(typeof child!=='object')return true;
   if((Array.isArray(child)?child:[child]).some(x=>visit(x,y)))return true;
  }
  return false;
 }
 return items.some(x=>visit(x));
}
function installScope326(d,yearId,rawScope,input,actor){
 const y=year(d,yearId);if(!y)throw Error('حدد السنة الدراسية.');
 const scope=validateScope326(d,yearId,rawScope),next=validate(input);
 if(closed(d,yearId)||y.archived||y.closed||['closed','archived'].includes(y.status))throw Error('سياسة السنة المقفلة للقراءة فقط.');
 const list=scopedPolicies326(d,yearId),key=scopeKey326(scope),old=list.find(x=>scopeKey326(x.scope)===key);
 if(!old&&list.length>=500)throw Error('الحد الأقصى 500 تخصيص في السنة.');
 const prior=old?.policy||policy(d,yearId,scope);
 if(scopeHistory326(d,yearId,scope)&&calculationSignature(prior)!==calculationSignature(next))throw Error('توجد درجات أو نتائج في هذا النطاق؛ لا يمكن تغيير الحسابات التاريخية. غيّر الأسماء والعرض فقط أو استخدم سنة جديدة.');
 const at=new Date().toISOString(),entry={id:old?.id||'GSP326-'+encodeURIComponent(String(yearId))+'-'+encodeURIComponent(key),scope,policy:next,revision:(Number(old?.revision)||0)+1,updatedAt:at,updatedBy:String(actor?.id||'')};
 y.gradePolicy=y.gradePolicy||{};y.gradePolicy.scopedAssessmentPolicies326=list.filter(x=>scopeKey326(x.scope)!==key).concat(entry);y.gradePolicy.scopeVersion326=1;
 return entry;
}
// Monthly sources are separate from legacy term scopes: old readers must not
// mistake a month-only override for a policy covering the entire term.
function monthlyAttendanceSources503(d,yearId){const list=year(d,yearId)?.gradePolicy?.monthlyAttendanceSources503;if(list==null)return [];if(!Array.isArray(list))throw Error('قائمة تخصيص الحضور الشهري غير صالحة.');return list;}
function monthlyAttendanceKey503(scope){return scopeKey326(scope)+'|'+String(scope?.month||'');}
function validateMonthlyAttendanceScope503(d,yearId,input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('حدد نطاق الحضور الشهري.');
 const {month,...rest}=input,scope=validateScope326(d,yearId,rest);
 if(!scope.term||typeof month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('حدد الفصل الدراسي والشهر.');
 const months=termMonths406(d,yearId,scope.term);if(!months?.includes(month))throw Error('الشهر خارج تواريخ الفصل الدراسي؛ راجع إعدادات الفصل.');
 return {...scope,month};
}
function monthlyAttendanceSource503(d,yearId,scope){const g={...scope,yearId,mode:'monthly'},p=policy(d,yearId,g),field=p.monthlyComponents.find(x=>x.key==='attendanceScore');if(!field)throw Error('لا يوجد مكون حضور فعال في سياسة هذا النطاق.');return componentSource326(d,g,field);}
function assertMonthlyAttendanceChange503(before,after,yearId,scope){
 if(monthlyAttendanceSource503(before,yearId,scope)===monthlyAttendanceSource503(after,yearId,scope))return true;
 const lockedTerm=rows(before,'termStates').some(r=>active(r)&&same(r.yearId||r.academicYearId||before.settings?.academicYearId,yearId)&&[...scopeKeys326,'month'].every(k=>!scope[k]||!r[k]||same(scope[k],r[k]))&&(r.locked||r.closed||r.finalized||['closed','approved','published','مقفل','مغلق','معتمد','منشور'].includes(String(r.status||''))));
 if(lockedTerm||scopeHistory326(before,yearId,scope))throw Error('لهذا الشهر درجات أو نتائج أو إقفال محفوظ؛ لا يمكن تغيير مصدر حضوره التاريخي. اختر شهراً لم تُسجل درجاته بعد.');
 return true;
}
function installMonthlyAttendance503(d,yearId,input,source,actor){
 const y=year(d,yearId),scope=validateMonthlyAttendanceScope503(d,yearId,input);
 if(!y||closed(d,yearId)||y.closed||y.locked||y.archived||['closed','archived','مغلق'].includes(y.status))throw Error('سياسة السنة المقفلة للقراءة فقط.');
 if(!['manual','attendance'].includes(source))throw Error('اختر الإدخال اليدوي أو الحضور المرحّل.');
 if(!y.gradePolicy?.assessmentPolicy)throw Error('احفظ سياسة تقييم السنة قبل تخصيص مصدر الحضور للشهر.');
 const list=monthlyAttendanceSources503(d,yearId),key=monthlyAttendanceKey503(scope),old=list.find(x=>monthlyAttendanceKey503(x.scope)===key);
 if(!old&&list.length>=500)throw Error('الحد الأقصى 500 تخصيص حضور شهري في السنة.');
 const entry={id:old?.id||'GMA503-'+encodeURIComponent(String(yearId))+'-'+encodeURIComponent(key),scope,source,revision:(Number(old?.revision)||0)+1,updatedAt:new Date().toISOString(),updatedBy:String(actor?.id||'')},next=list.filter(x=>monthlyAttendanceKey503(x.scope)!==key).concat(entry);
 const after={...d,years:rows(d,'years').map(row=>row===y?{...y,gradePolicy:{...y.gradePolicy,monthlyAttendanceSources503:next}}:row)};
 assertMonthlyAttendanceChange503(d,after,yearId,scope);
 y.gradePolicy=y.gradePolicy||{};y.gradePolicy.monthlyAttendanceSources503=next;return entry;
}
function componentSource326(d,g,field){
 if(field?.source326&&field.source326!=='inherit')return field.source326;
 if(field?.key==='attendanceScore')return d?.settings?.attendancePolicy?.autoScore!==false?'attendance':'manual';
 const p=policy(d,g?.yearId||d?.settings?.academicYearId,g);
 if(['assignments','homework'].includes(field?.key)&&p.homeworkCalculation?.mode==='proportional')return 'homework';
 return 'manual';
}

function install(d,yearId=d?.settings?.academicYearId,input=defaults()){
 const y=year(d,yearId);if(!y)throw Error('أنشئ السنة الدراسية وحددها قبل حفظ سياسة الدرجات.');
 const next=validate(input);assertPolicyChange(d,yearId,next);y.gradePolicy=y.gradePolicy&&typeof y.gradePolicy==='object'?y.gradePolicy:{};y.gradePolicy.assessmentPolicy=next;y.gradePolicySource=y.gradePolicySource||'manager-settings';return y.gradePolicy.assessmentPolicy;
}
function fieldValue(row,field){const direct=num(row?.[field.key]);if(direct!==null)return direct;const legacyValue=field.legacyKey?num(row?.[field.legacyKey]):null;return legacyValue;}
function monthlyTotal(row,p){let total=0;for(const field of p.monthlyComponents.filter(x=>x.active!==false)){const value=fieldValue(row,field);if(value===null){const raw=row?.[field.key]??(field.legacyKey?row?.[field.legacyKey]:null);if(field.required!==false||raw!=null&&String(raw).trim()!=='')return null;continue;}if(value<0||value>field.max)return null;if(field.includeInTotal!==false)total+=value;}total=round(total);return total>=0&&total<=monthlyMaximum(p)?total:null;}
function modeOf(row,mode){return mode||row?.mode||(row?.month?'monthly':'term');}
function matches(x,g,mode){const wanted=modeOf(g,mode);if(x?.mode&&x.mode!==wanted)return false;for(const k of ['yearId','classId','subjectId','studentId','term'])if(x?.[k]!=null&&String(x[k])!==''&&!same(x[k],g?.[k]))return false;return wanted!=='monthly'||!x?.month||same(x.month,g?.month);}
function reopened(d,g,mode){return workflowRows377(d,'gradeReopenGrants',g,mode).some(x=>x.active!==false);}
function submission(d,g,mode){return workflowRows377(d,'gradeSubmissions',g,mode).sort((a,b)=>String(b.approvedAt||b.returnedAt||b.submittedAt||b.updatedAt||'').localeCompare(String(a.approvedAt||a.returnedAt||a.submittedAt||a.updatedAt||'')))[0]||null;}
function workflowSubmission326(d,g,mode){return workflowRows377(d,'gradeSubmissions',g,mode).filter(x=>Number(x.workflowVersion326)===1).sort((a,b)=>Number(b.workflowRevision326||0)-Number(a.workflowRevision326||0)||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')))[0]||null;}
function approved(d,g,mode){const modern=workflowSubmission326(d,g,mode);if(modern)return !reopened(d,g,mode)&&['approved','published'].includes(modern.status);if(Number(g?.workflowVersion326)===1)return false;const p=policy(d,g?.yearId,g);if(!p.strictWorkflow)return true;if(reopened(d,g,mode))return false;if(g?.approved===true||g?.published===true||['approved','published','معتمد','منشور'].includes(String(g?.status||'')))return true;const s=submission(d,g,mode);return !!s&&['approved','published','معتمد','منشور'].includes(String(s.status||''));}
function automaticFrozen(d,g,mode){const scope={...g,mode:modeOf(g,mode)};if(closed(d,scope.yearId))return true;const workflow=typeof module==='object'&&module.exports?require('./grade-workflow-core.js'):globalThis.SchoolGradeWorkflowCore;if(workflow?.locked?.(d,scope))return true;return policy(d,scope.yearId,scope).strictWorkflow&&approved(d,scope,scope.mode);}
function guardianVisibility(d,yearId=d?.settings?.academicYearId,scope={}){return policy(d,yearId,scope).guardianVisibility||'monthly';}
function canView(d,viewerRole,mode,yearId=d?.settings?.academicYearId,scope={}){
 if(viewerRole!=='parent')return true;
 const visibility=guardianVisibility(d,yearId,scope);
 if(!(visibility==='monthly'||visibility==='term'&&modeOf({},mode)==='term'))return false;
 const doc=scope.document||scope,subjects=doc.subjects;
 if(Array.isArray(subjects))return subjects.every(subject=>{
  const subjectId=subject.subjectId??subject.id;
  if(subjectId==null&&scopedPolicies326(d,yearId).some(x=>x.policy.guardianVisibility==='hidden'))return false;
  const context={classId:scope.classId||doc.classId,subjectId};
  return ['الفصل الأول','الفصل الثاني'].every(term=>canView(d,viewerRole,'term',yearId,{...context,term}));
 });
 return true;
}
function visible(d,g,mode,viewerRole=''){const modern=workflowSubmission326(d,g,mode);if(modern)return modern.status==='published'&&modern.published===true&&!reopened(d,g,mode)&&canView(d,viewerRole,modeOf(g,mode),g?.yearId,g);if(Number(g?.workflowVersion326)===1)return false;return approved(d,g,mode)&&canView(d,viewerRole,modeOf(g,mode),g?.yearId,g);}
function monthRows(d,scope,approvedOnly=true){
 const latest=new Map();for(const row of readRows377(d,'monthlyAssessments',Object.fromEntries(['yearId','classId','subjectId','studentId','term','month'].filter(k=>k!=='month'||scope?.month).map(k=>[k,scope?.[k]])))){if(!active(row)||!matches({...scope,mode:'monthly'},row,'monthly'))continue;if(approvedOnly&&!approved(d,row,'monthly'))continue;const key=String(row.month||'');if(!key)continue;const prior=latest.get(key);if(!prior||String(row.updatedAt||row.createdAt||'')>=String(prior.updatedAt||prior.createdAt||''))latest.set(key,row);}
 return [...latest.values()].sort((a,b)=>String(a.month).localeCompare(String(b.month)));
}
function monthlyEvidence(d,scope){
 const p=policy(d,scope?.yearId,scope),all=monthRows(d,scope,true),selected=Number(p.version)>=4?all:all.slice(0,p.monthlyPeriods),maximum=monthlyMaximum(p),values=selected.map(row=>monthlyTotal(row,p)),complete=selected.length===p.monthlyPeriods&&maximum>0&&values.every(v=>v!==null),issues=[];
 if(selected.length!==p.monthlyPeriods)issues.push({type:selected.length>p.monthlyPeriods?'extra-months':'missing-months',found:selected.length,required:p.monthlyPeriods});
 for(const row of monthRows(d,scope,false)){if(!approved(d,row,'monthly'))issues.push({type:'unapproved-month',month:row.month});for(const field of p.monthlyComponents.filter(x=>x.active!==false)){const value=fieldValue(row,field),raw=row?.[field.key]??(field.legacyKey?row?.[field.legacyKey]:null);if(value===null&&(field.required!==false||raw!=null&&String(raw).trim()!==''))issues.push({type:'missing-component',month:row.month,key:field.key,label:field.label});else if(value!==null&&(value<0||value>field.max))issues.push({type:'invalid-component',month:row.month,key:field.key,label:field.label});}}
 return {policy:p,rows:selected,found:all.length,required:p.monthlyPeriods,maximum,values,issues,complete,assessment:complete?round(values.reduce((n,v)=>n+v,0)/values.length/maximum*Number(p.termAssessment.max||0)):null};
}
function examStatus(g,mode=modeOf(g)){const raw=g?.examStatus;if(mode==='monthly'){if(raw!==undefined&&raw!==null&&raw!=='')throw Error('حالة الاختبار متاحة لنتيجة الفصل فقط.');return 'present';}const status=raw===undefined?'present':raw;if(!['present','absent','excused','deferred','makeup'].includes(status))throw Error('حالة اختبار الفصل غير صالحة.');return status;}
function examPending(g,mode=modeOf(g)){return ['absent','excused','deferred'].includes(examStatus(g,mode));}
function assessmentManual(g,p){const source=g?.assessmentSource326;if(source!==undefined){if(!['monthly','manual'].includes(source))throw Error('اختر مصدر المحصلة: المتابعة الشهرية أو إدخال يدوي.');if(source==='monthly'&&g.assessmentOverride!=null)throw Error('المصدر الشهري لا يقبل محصلة يدوية؛ اختر الإدخال اليدوي.');if(source==='manual'&&p.termAssessment.allowTeacherOverride!==true)throw Error('الإدخال اليدوي للمحصلة غير مسموح في سياسة السنة.');return source==='manual';}return Number(p.version)>=4&&p.termAssessment.source==='manual';}
function termParts(d,g){const p=policy(d,g?.yearId,g),pending=examPending(g,'term');if(!p.strictWorkflow){const assessment=num(g?.assessment);const legacyAssessment=assessment!==null?assessment:p.monthlyComponents.reduce((n,x)=>n+(fieldValue(g,x)||0),0),exam=pending?null:num(g?.[p.finalExam.key]??g?.termExam);if(exam===null)return {policy:p,assessment:legacyAssessment,exam:null,total:null,complete:false};const total=round(legacyAssessment+exam);return {policy:p,assessment:legacyAssessment,exam,total,complete:total<=p.termTotal};}
 const evidence=monthlyEvidence(d,g),manual=assessmentManual(g,p),exam=pending?null:num(g?.[p.finalExam.key]??g?.termExam),override=num(g?.assessmentOverride),assessment=override!==null&&p.termAssessment.allowTeacherOverride?override:manual?null:evidence.assessment,invalidOverride=override!==null&&(!p.termAssessment.allowTeacherOverride||override<0||override>Number(p.termAssessment.max));if(!manual&&!evidence.complete||assessment===null||assessment<0||assessment>Number(p.termAssessment.max)||invalidOverride||exam===null||exam<0||exam>Number(p.finalExam.max))return {policy:p,evidence,assessment,exam,total:null,complete:false};return {policy:p,evidence,assessment,calculatedAssessment:evidence.assessment,overridden:override!==null,exam,total:round(assessment+exam),complete:true};
}
function termTotal(d,g){return termParts(d,g).total;}
// Display-only server result when guardian policy withholds monthly components.
// Approval, submission and year readiness continue using authoritative termParts.
function familyTermParts(d,g,role){const sub=submission(d,g,'term'),result=sub?.result330,p=policy(d,g?.yearId,g);if(!result||!visible(d,g,'term',role))return termParts(d,g);const assessment=num(result.assessment),exam=num(result.exam),total=num(result.total);if(assessment===null||exam===null||total===null||assessment<0||assessment>p.termAssessment.max||exam<0||exam>p.finalExam.max||Math.abs(round(assessment+exam)-total)>.001)return termParts(d,g);return {policy:p,assessment,exam,total,complete:true};}
function naturalKey(g,mode=modeOf(g)){return [mode,g?.studentId,g?.classId,g?.subjectId,g?.yearId,g?.term,mode==='monthly'?g?.month:''].map(x=>String(x??'')).join('|');}
function closed(d,yearId){return (d?.settings?.closedYearIds||[]).some(id=>same(id,yearId))||rows(d?.v12,'yearClosings').some(x=>active(x)&&same(x.fromYearId,yearId)&&x.status==='posted');}
// Calendar months come from the selected academic year's term, never the
// device date or the dates of another year. Null preserves unconfigured legacy
// records; the teacher UI asks the manager to configure dates before entry.
function termMonths406(d,yearId,term){
 const order=term==='الفصل الأول'?1:term==='الفصل الثاني'?2:0;if(!order)return [];
 const y=rows(d,'years').find(x=>same(x.id,yearId)),settings=same(d?.settings?.academicYearId,yearId)?d.settings||{}:{};
 const definitions=rows(d,'terms').filter(x=>active(x)&&same(x.yearId||x.academicYearId,yearId));
 const definition=definitions.find(x=>Number(x.order)===order)||definitions.find(x=>x.name===term);
 const start=String(definition?.start||y?.['term'+order+'Start']||settings['term'+order+'Start']||''),end=String(definition?.end||y?.['term'+order+'End']||settings['term'+order+'End']||'');
 if(!start&&!end)return null;
 const valid=value=>/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
 if(!valid(start)||!valid(end)||start>end)return [];
 const first=Number(start.slice(0,4))*12+Number(start.slice(5,7))-1,last=Number(end.slice(0,4))*12+Number(end.slice(5,7))-1;
 if(last-first>23)return [];
 return Array.from({length:last-first+1},(_,i)=>Math.floor((first+i)/12)+'-'+String((first+i)%12+1).padStart(2,'0'));
}
function assertMonthlyPeriod406(d,g){if(modeOf(g)!=='monthly')return true;const months=termMonths406(d,g?.yearId,g?.term);if(months!==null&&!months.includes(String(g?.month||'')))throw Error('الشهر المحدد خارج أشهر الفصل الدراسي؛ راجع تواريخ الفصل في السنة المختارة.');return true;}
function assertWritable(d,g){if(closed(d,g?.yearId))throw Error('السنة الدراسية مقفلة؛ الدرجات والنتائج للقراءة فقط.');assertMonthlyPeriod406(d,g);return true;}
function curriculumSubjects(d,classId,yearId){const source=readRows377(d,'classCurricula',{classId,yearId}).filter(x=>active(x)&&same(x.classId,classId)&&same(x.yearId,yearId));const list=source.length?source:readRows377(d,'classSubjects',{classId}).filter(x=>active(x)&&same(x.classId,classId)&&(!x.yearId||same(x.yearId,yearId)));return [...new Set(list.map(x=>String(x.subjectId||'')).filter(Boolean))];}
// A yielded item covers one subject/term. The iterator never changes school data.
function* readinessSteps378(d,yearId){
 const p=policy(d,yearId);if(!p.strictWorkflow&&!scopedPolicies326(d,yearId).some(x=>x.policy?.strictWorkflow))return;
 const terms=['الفصل الأول','الفصل الثاني'],enrollments=readRows377(d,'enrollments',{yearId}).filter(x=>active(x)&&same(x.yearId,yearId));
 for(const enrollment of enrollments)for(const subjectId of curriculumSubjects(d,enrollment.classId,yearId))for(const term of terms){
  const scope={studentId:enrollment.studentId,classId:enrollment.classId,subjectId,yearId,term},evidence=monthlyEvidence(d,scope),grades=readRows377(d,'grades',scope).filter(x=>active(x)&&matches({...scope,mode:'term'},x,'term')).sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))),grade=grades[0];let issue=null;
  if(evidence.policy.strictWorkflow){if(!assessmentManual(grade,evidence.policy)&&!evidence.complete)issue={type:'monthly',...scope,message:'لم يكتمل اعتماد '+evidence.policy.monthlyPeriods+' سجل شهري'};else if(!grade)issue={type:'term',...scope,message:'نتيجة الفصل غير موجودة'};else if(!termParts(d,grade).complete)issue={type:'term',...scope,message:'محصلة الفصل أو الاختبار النهائي غير مكتمل'};else if(!approved(d,grade,'term'))issue={type:'approval',...scope,message:'نتيجة الفصل غير معتمدة'};}
  yield issue;
 }
}
function readiness(d,yearId){return withReadScope377(d,()=>{const issues=[];for(const issue of readinessSteps378(d,yearId))if(issue)issues.push(issue);return issues;});}

function assertReady(d,yearId){const issues=readiness(d,yearId);if(issues.length)throw Error('لا يمكن إقفال السنة قبل اكتمال واعتماد النتائج الأكاديمية: '+issues.length+' حالة. '+issues.slice(0,3).map(x=>x.message).join('، '));return true;}
// UI compatibility mirror only; calculation remains owned by the original year policy.
function uiProjection527(d,yearId=d?.settings?.academicYearId){
 const p=policy(d,yearId),names={monitoring:'practical',homework:'assignments',monthlyTest:'oral'};
 return {version:Number(p.version||0),guardianVisibility:p.guardianVisibility||'monthly',monthlyPeriods:p.monthlyPeriods,monthlyComponents:p.monthlyComponents.map(f=>({...f,key:names[f.key]||f.key,...(names[f.key]?{legacyKey:f.key}:{})})),termAssessment:{...p.termAssessment,...(p.termAssessment.source==='legacy-term-components'?{source:'manual',allowTeacherOverride:true}:{})},finalExam:{...p.finalExam},total:p.termTotal,responsibleUsers:{...p.responsibilities}};
}
function prepareInitialUi527(d){
 const t=d?.v12?.tenant||{};if(t.registered===true||d?.v12?.scopedBootstrap||d?.settings?.isScopedDevice||d?.settings?.portalScoped)return false;
 const v=d.v12||(d.v12={}),cfg=v.gradeConfig,legacyKeys=['homework','attendance','behavior','monthlyTests','finalExam','total'];
 if(cfg&&(!Object.keys(cfg).every(k=>legacyKeys.includes(k))||!legacyKeys.every(k=>Number.isFinite(Number(cfg[k])))))return false;
 v.gradeConfig=uiProjection527(d);return true;
}
return {uiProjection527,prepareInitialUi527,monthlyAttendanceSources503,monthlyAttendanceKey503,validateMonthlyAttendanceScope503,monthlyAttendanceSource503,assertMonthlyAttendanceChange503,installMonthlyAttendance503,termMonths406,assertMonthlyPeriod406,scopeContext326,scopeKey326,scopeMatches326,scopeRank326,scopedPolicies326,validateScope326,scopeHistory326,installScope326,componentSource326,same,num,round,active,defaults,newYearDefaults326,legacyDefaults,legacy,normalize,validate,monthlyMaximum,calculationSignature,hasHistory,assertPolicyChange,year,policy,withPolicyScope371,withReadScope377,withQueryReadScope382,createReadSnapshotScope377,readRows377,install,fieldValue,monthlyTotal,matches,reopened,submission,approved,automaticFrozen,guardianVisibility,canView,visible,monthRows,monthlyEvidence,examStatus,examPending,assessmentManual,termParts,termTotal,familyTermParts,naturalKey,closed,assertWritable,curriculumSubjects,readinessSteps378,readiness,assertReady};
});
