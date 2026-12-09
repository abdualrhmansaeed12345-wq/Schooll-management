(function(root,factory){
'use strict';
const api=factory();
if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolAcademicHistory292Core=api;
})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const policyCore=()=>typeof module==='object'&&module.exports?require('./grade-policy-core.js'):globalThis.SchoolGradePolicyCore;
const certificateCore=()=>typeof module==='object'&&module.exports?require('./certificate-core.js'):globalThis.SchoolCertificateCore;
const list=(db,key)=>Array.isArray(db?.[key])?db[key]:[];
const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const text=value=>String(value??'').trim();
const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const first=(...values)=>values.find(value=>value!==undefined&&value!==null&&text(value)!=='');
const numeric=value=>{if(value===undefined||value===null||text(value)==='')return null;const number=Number(value);return Number.isFinite(number)?number:null;};
const rowName=row=>text(row?.fullName||row?.name||row?.title||row?.label);
const norm=value=>text(value).toLocaleLowerCase('ar').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[\s_-]+/g,'');
function termInfo(value){
 const raw=text(value)||'النتيجة السنوية',n=norm(raw);
 if(/^(1|t1|term1|semester1)$/.test(n)||/الاول|first/.test(n))return{key:'term1',label:'الفصل الأول',rank:1};
 if(/^(2|t2|term2|semester2)$/.test(n)||/الثاني|second/.test(n))return{key:'term2',label:'الفصل الثاني',rank:2};
 if(/^(3|t3|term3|semester3)$/.test(n)||/الثالث|third/.test(n))return{key:'term3',label:'الفصل الثالث',rank:3};
 if(/سنوي|السنةكاملة|annual|year/.test(n))return{key:'annual',label:'النتيجة السنوية',rank:9};
 return{key:'term-'+n,label:raw,rank:8};
}
function resultInfo(value){
 const raw=text(value),n=norm(raw);
 if(/بانتظار|pending|awaiting|submitted|مرسل/.test(n))return{code:'pending',label:'بانتظار الاعتماد'};
 if(/غيرمكتمل|ناقص|incomplete|missing/.test(n))return{code:'incomplete',label:'غير مكتمل'};
 if(/غيرناجح|لمينجح|راسب|failed|fail|repeat/.test(n))return{code:'failed',label:'راسب'};
 if(/ناجح|passed|pass|promoted/.test(n))return{code:'passed',label:'ناجح'};
 return raw?{code:'recorded',label:raw}:{code:'incomplete',label:'غير مكتمل'};
}
function yearPolicy(db,yearId){const year=list(db,'years').find(row=>same(row.id,yearId));return{...(db.settings||{}),...(year?.gradePolicy||{})};}
function rating(db,yearId,score,maximum){
 if(score==null||maximum==null||maximum<=0)return'—';
 const policy=yearPolicy(db,yearId),percent=score/maximum*100;
 return percent>=Number(policy.gradeExcellent??90)?'ممتاز':percent>=Number(policy.gradeVeryGood??80)?'جيد جداً':percent>=Number(policy.gradeGood??65)?'جيد':percent>=Number(policy.passMark??50)?'مقبول':'راسب';
}
function statusFromRow(db,source,context,complete){
 const P=policyCore();if(context.origin==='grades'&&P?.policy(db,context.yearId,{...source,...context})?.strictWorkflow)return P.approved(db,{...context,...source},'term')?'approved':'pending';
 const explicit=text(source.approvalStatus||source.workflowStatus||source.status),n=norm(explicit);
 if(source.approved===false||source.published===false||/draft|pending|submitted|returned|مسوده|بانتظار|مرسل|معاد/.test(n))return'pending';
 if(source.approved===true||source.published===true||/approved|published|معتمد|منشور|مرحل|closed|مغلق/.test(n))return'approved';
 const submission=(db.v12?.gradeSubmissions||[]).filter(row=>same(row.studentId||context.studentId,context.studentId)&&same(row.yearId,context.yearId)&&same(row.classId||context.classId,context.classId)&&same(row.subjectId||context.subjectId,context.subjectId)&&termInfo(row.term).key===context.termKey).sort((a,b)=>text(b.updatedAt||b.approvedAt||b.submittedAt).localeCompare(text(a.updatedAt||a.approvedAt||a.submittedAt)))[0];
 if(submission){const state=norm(submission.status);if(submission.approved===true||submission.published===true||/approved|published|معتمد|منشور/.test(state))return'approved';return'pending';}
 if(context.origin==='history')return'approved';
 return complete?'recorded':'incomplete';
}
function aggregateComponents(source){
 const direct=numeric(first(source.coursework,source.assessment,source.yearWork,source.works,source.courseWork));if(direct!=null)return direct;
 const keys=['homework','monitoring','activities','activity','attendanceScore','monthlyTest','midterm'];let found=false,total=0;
 for(const key of keys){const value=numeric(source[key]);if(value!=null){found=true;total+=value;}}
 return found?total:null;
}
function scoreRow(db,source,context){
 const P=policyCore(),scope={...context,...source,term:source.term||context.termLabel},policy=P?.policy(db,context.yearId,scope);
 if(policy?.strictWorkflow&&['grades','monthly'].includes(context.origin)){
  const family=context.viewerRole==='parent'||context.viewerRole==='student',mode=context.origin==='monthly'?'monthly':'term',allowed=!family||P.visible(db,scope,mode,context.viewerRole),parts=mode==='term'?(family?P.familyTermParts(db,scope,context.viewerRole):P.termParts(db,scope)):null,evidence=parts?.evidence||P.monthlyEvidence(db,scope);
  const coursework=allowed?(parts?parts.assessment:evidence.assessment):null,exam=allowed?parts?.exam??null:null,final=allowed&&parts?.complete?parts.total:null,maximum=policy.termTotal,complete=final!==null,status=allowed&&P.approved(db,scope,mode)?'approved':'pending',pass=Number(yearPolicy(db,context.yearId).passMark??50);
  const result=!allowed?resultInfo('pending'):!complete?resultInfo('incomplete'):status==='pending'?resultInfo('pending'):resultInfo(final/maximum*100>=pass?'passed':'failed');
  return{subjectId:text(context.subjectId),subjectName:text(context.subjectName)||'مادة غير مسماة',coursework,courseworkMaximum:policy.termAssessment.max,exam,examMaximum:policy.finalExam.max,final,maximum,rating:complete&&status==='approved'?rating(db,context.yearId,final,maximum):'—',result:result.label,resultCode:result.code,notes:text(source.notes||source.note||source.remarks),approvalStatus:status,updatedAt:text(source.updatedAt||source.approvedAt||source.createdAt),origin:context.origin,priority:context.priority};
 }

 const coursework=aggregateComponents(source),exam=numeric(first(source.termExam,source.finalExam,source.examScore,source.exam,source.final)),recorded=numeric(first(source.importedTotal,source.termTotal,source.total,source.score,source.mark,source.grade,source.finalScore));
 const final=recorded!=null?recorded:coursework!=null||exam!=null?(coursework||0)+(exam||0):null;
 const maximum=numeric(first(source.maximum,source.maxScore,source.totalMax,source.fullMark,context.maximum))??(context.termKey==='annual'?100:50);
 const complete=final!=null&&maximum>0,status=statusFromRow(db,source,context,complete),pass=Number(yearPolicy(db,context.yearId).passMark??50),explicit=text(source.result||source.resultStatus||source.outcome);
 let result;if(explicit)result=resultInfo(explicit);else if(!complete)result={code:'incomplete',label:'غير مكتمل'};else if(status==='pending')result={code:'pending',label:'بانتظار الاعتماد'};else result=final/maximum*100>=pass?{code:'passed',label:'ناجح'}:{code:'failed',label:'راسب'};
 return{subjectId:text(context.subjectId),subjectName:text(context.subjectName)||'مادة غير مسماة',coursework,exam,final,maximum,rating:text(source.rating||source.gradeRating)||rating(db,context.yearId,final,maximum),result:result.label,resultCode:result.code,notes:text(source.notes||source.note||source.remarks),approvalStatus:status,updatedAt:text(source.updatedAt||source.approvedAt||source.createdAt),origin:context.origin,priority:context.priority};
}
function canView(db,user,student){
 if(!student||!user||user.active===false)return false;
 const role=norm(user.role);if(user.isFullAdmin===true||/admin|manager|مدير|وكيل|viceprincipal|controller|كنترول/.test(role))return true;
 if(same(user.studentId,student.id))return true;
 if(student.guardianId&&same(user.guardianId,student.guardianId))return true;
 if(Array.isArray(user.studentIds)&&user.studentIds.some(id=>same(id,student.id)))return true;
 return /teacher|معلم|مدرس|classhead|رئيسفصل|employee|موظف|supervisor|مشرف|accountant|محاسب|archivist|ارشيف/.test(role);
}
function build(db,studentId,options={}){const P=policyCore();return P?.withReadScope377?P.withReadScope377(db||{},()=>build377(db,studentId,options)):build377(db,studentId,options);}
function build377(db,studentId,options={}){
 db=db||{};const student=list(db,'students').find(row=>same(row.id,studentId));if(!student)return{student:null,years:[],terms:[],stats:{years:0,terms:0,subjects:0}};
 const years=new Map(list(db,'years').map(row=>[String(row.id),row])),classes=new Map(list(db,'classes').map(row=>[String(row.id),row])),grades=new Map(list(db,'gradeLevels292').map(row=>[String(row.id),row])),subjects=new Map(list(db,'subjects').map(row=>[String(row.id),row]));
 const branches=new Map();for(const row of [...list(db,'branches'),...(db.v12?.branches250||[])])if(row?.id!=null)branches.set(String(row.id),row);
 const role=norm(options.user?.role),viewerRole=/parent|guardian|ولي/.test(role)?'parent':/student|طالب/.test(role)?'student':'';
 const activeYear=text(db.settings?.academicYearId),closedYears=new Set((db.settings?.closedYearIds||[]).map(String));for(const row of db.v12?.yearClosings||[])if(row?.status==='posted'&&row.active!==false)closedYears.add(String(row.fromYearId||''));
 const groups=new Map(),rowMap=new Map(),annualCandidates=new Map();
 const yearName=(id,fallback)=>text(fallback)||rowName(years.get(String(id)))||text(id)||'سنة غير محددة';
 const className=(id,fallback)=>text(fallback)||rowName(classes.get(String(id)))||text(id)||'صف غير محدد';
 const ensure=(seed={})=>{
  const yearId=text(seed.yearId||activeYear),yName=yearName(yearId,seed.yearName||seed.academicYear),classId=text(seed.classId||student.classId),c=classes.get(classId),cName=className(classId,seed.className||seed.gradeName),key=(yearId||yName)+'|'+(classId||cName);
  if(!groups.has(key)){const grade=grades.get(String(c?.gradeLevelId||seed.gradeLevelId||'')),branchId=text(seed.branchId||c?.branchId||student.branchId),branch=branches.get(branchId);groups.set(key,{key,yearId,yearName:yName,classId,className:cName,gradeName:rowName(grade)||text(seed.gradeName)||cName,sectionName:text(seed.sectionName||c?.section||c?.division||cName),branchId,branchName:rowName(branch)||text(seed.branchName)||'الفرع الرئيسي',schoolName:text(branch?.schoolName||db.settings?.schoolName||db.v12?.schoolProfile?.name||'المدرسة'),readOnly:closedYears.has(yearId)||!!yearId&&!same(yearId,activeYear),enrollment:null,termMap:new Map()});}
  return groups.get(key);
 };
 const addAnnual=(group,value,priority,updatedAt='')=>{if(!text(value))return;const old=annualCandidates.get(group.key);if(!old||priority>old.priority||priority===old.priority&&text(updatedAt)>=old.updatedAt)annualCandidates.set(group.key,{value,priority,updatedAt:text(updatedAt)});};
 for(const enrollment of list(db,'enrollments').filter(row=>same(row.studentId,student.id)&&row.deletedAt==null)){
  const group=ensure(enrollment);group.enrollment=enrollment;addAnnual(group,first(enrollment.annualResult,enrollment.finalResult,enrollment.resultStatus,enrollment.result),60,enrollment.updatedAt);
 }
 const add=(source,parent,origin,priority,forcedTerm)=>{
  const seed={...parent,...source},group=ensure(seed),term=termInfo(forcedTerm||source.term||parent.term),subjectId=text(source.subjectId||parent.subjectId),subjectName=text(source.subjectName||source.name||source.subject||parent.subjectName||parent.name||parent.subject||rowName(subjects.get(subjectId)));
  if(term.key==='annual'&&!subjectId&&!subjectName){addAnnual(group,first(source.result,source.resultStatus,parent.result,parent.annualResult,parent.finalResult),priority,source.updatedAt||parent.updatedAt);return;}
  const context={studentId:student.id,yearId:group.yearId,classId:group.classId,subjectId,subjectName:subjectName||rowName(subjects.get(subjectId)),termKey:term.key,termLabel:term.label,viewerRole,origin,priority,maximum:first(source.maximum,parent.maximum)};
  const scored=scoreRow(db,source,context),natural=[group.key,term.key,subjectId||norm(scored.subjectName)].join('|'),candidate={...scored,termKey:term.key,termLabel:term.label,termRank:term.rank,naturalKey:natural};
  const old=rowMap.get(natural);if(!old||candidate.priority>old.priority||candidate.priority===old.priority&&candidate.updatedAt>=old.updatedAt)rowMap.set(natural,candidate);
 };
 for(const record of list(db,'academicHistory').filter(row=>same(row.studentId,student.id))){
  const group=ensure(record);if(record.annualResult||termInfo(record.term).key==='annual'&&record.result)addAnnual(group,record.annualResult||record.result,35,record.updatedAt);
  const nested=Array.isArray(record.subjects)?record.subjects:[];
  if(!nested.length)add(record,{},'history',35);
  for(const subject of nested){
   if(Array.isArray(subject.terms))for(const term of subject.terms)add(term,{...record,...subject},'history',35,term.term||term.name);
   else if(subject.term||record.term)add(subject,record,'history',35,subject.term||record.term);
   else{
    const values=[['term1',['t1','term1','firstTerm','semester1']],['term2',['t2','term2','secondTerm','semester2']],['term3',['t3','term3','thirdTerm','semester3']]];
    let found=false;for(const [termKey,keys] of values){const value=keys.map(key=>subject[key]).find(item=>item!==undefined&&item!==null&&text(item)!=='');if(value===undefined)continue;found=true;add(typeof value==='object'?value:{score:value},{...record,...subject},'history',35,termKey);}
    if(!found)add(subject,record,'history',35,'annual');
   }
  }
 }
 const posted533=new Set((db.v12?.yearClosings||[]).filter(r=>r.status==='posted'&&r.active!==false&&!r.cancelledAt).map(r=>String(r.closingBatchId)));
 for(const report of db.v12?.yearClosingReports||[]){
  if(report.academicFinalVersion533!==1||report.status!=='posted'||!posted533.has(String(report.closingBatchId)))continue;
  for(const record of report.academicResults533||[]){if(!same(record.studentId,student.id))continue;const group=ensure(record);group.finalSnapshot533=record;group.annualTotal=record.total;group.annualMaximum=record.maximum;group.annualPercent=record.percent;addAnnual(group,record.result,95);
   for(const subject of record.subjects||[])for(const key of ['t1','t2'])add({subjectId:subject.subjectId,subjectName:subject.subjectName,total:subject[key],maximum:subject[key==='t1'?'term1Maximum':'term2Maximum'],approvalStatus:subject[key+'Status']||'approved',notes:'محفوظة مع إقفال السنة'},{studentId:student.id,yearId:record.yearId,yearName:record.yearName,classId:record.classId,className:record.className},'history',95,key==='t1'?'term1':'term2');
  }
 }
 for(const grade of list(db,'grades').filter(row=>same(row.studentId,student.id)&&row.active!==false&&!row.deletedAt)){
  const approved=statusFromRow(db,grade,{studentId:student.id,yearId:text(grade.yearId||activeYear),classId:text(grade.classId||student.classId),subjectId:text(grade.subjectId),termKey:termInfo(grade.term).key,origin:'grades'},true)==='approved';
  add(grade,{},'grades',approved?55:same(grade.yearId||activeYear,activeYear)?45:25);
 }
 const monthlyGroups=new Map();for(const row of list(db,'monthlyAssessments').filter(item=>same(item.studentId,student.id)&&item.active!==false&&!item.deletedAt)){const group=ensure(row),term=termInfo(row.term),subjectId=text(row.subjectId),key=[group.key,term.key,subjectId].join('|');if(!monthlyGroups.has(key))monthlyGroups.set(key,{group,term,subjectId,rows:[]});monthlyGroups.get(key).rows.push(row);}
 for(const item of monthlyGroups.values()){
  const natural=[item.group.key,item.term.key,item.subjectId||'monthly'].join('|');if(rowMap.has(natural))continue;
  const ordered=item.rows.sort((a,b)=>text(a.month||a.date||a.updatedAt).localeCompare(text(b.month||b.date||b.updatedAt))).slice(-2),coursework=ordered.reduce((sum,row)=>sum+(numeric(first(row.total,row.score,aggregateComponents(row)))||0),0),source={coursework,notes:'سجلا المتابعة الشهرية: '+ordered.map(row=>text(row.month||row.date)||'شهر').join('، '),approvalStatus:ordered.every(row=>statusFromRow(db,row,{studentId:student.id,yearId:item.group.yearId,classId:item.group.classId,subjectId:item.subjectId,termKey:item.term.key,origin:'monthly'},true)==='approved')?'approved':'pending'};
  add(source,{yearId:item.group.yearId,classId:item.group.classId,subjectId:item.subjectId,subjectName:rowName(subjects.get(item.subjectId))},'monthly',15,item.term.key);
 }
 for(const certificate of list(db,'certificates').filter(row=>same(row.studentId,student.id)&&termInfo(row.term).key==='annual')){const group=ensure(certificate);if(certificate.approved===true||certificate.published===true)addAnnual(group,certificate.result,70,certificate.updatedAt||certificate.approvedAt);}
 for(const row of rowMap.values()){const group=groups.get(row.naturalKey.split('|').slice(0,2).join('|'));if(!group)continue;if(!group.termMap.has(row.termKey))group.termMap.set(row.termKey,{key:row.termKey,label:row.termLabel,rank:row.termRank,rows:[]});group.termMap.get(row.termKey).rows.push(row);}
 const configuredTerms=list(db,'terms').filter(row=>row.active!==false&&!row.deletedAt);
 for(const group of groups.values()){
  const definitions=configuredTerms.filter(row=>!row.yearId||same(row.yearId,group.yearId));for(const row of definitions){const term=termInfo(row.name||row.title||row.code||row.id);if(term.key!=='annual'&&!group.termMap.has(term.key))group.termMap.set(term.key,{...term,rows:[]});}
  if(!group.termMap.size)for(const value of ['الفصل الأول','الفصل الثاني']){const term=termInfo(value);group.termMap.set(term.key,{...term,rows:[]});}
 }
 const byYear=new Map();for(const group of groups.values()){
  group.terms=[...group.termMap.values()].sort((a,b)=>a.rank-b.rank||a.label.localeCompare(b.label,'ar')).map(term=>{const sequence=group.finalSnapshot533?.subjects?.map(s=>String(s.subjectId))||certificateCore()?.subjectList?.(db,group.classId,group.yearId)?.map(s=>String(s.id))||[],rank=new Map(sequence.map((id,index)=>[id,index]));term.rows.sort((a,b)=>(rank.get(String(a.subjectId))??99999)-(rank.get(String(b.subjectId))??99999)||a.subjectName.localeCompare(b.subjectName,'ar'));const codes=term.rows.map(row=>row.resultCode);term.state=!term.rows.length?'incomplete':codes.includes('failed')?'failed':codes.includes('incomplete')?'incomplete':codes.includes('pending')?'pending':'passed';term.stateLabel=resultInfo(term.state).label;return term;});delete group.termMap;
  let annual=annualCandidates.get(group.key)?.value;const P=policyCore(),strict=group.terms.some(term=>term.rows.some(row=>Object.prototype.hasOwnProperty.call(row,'courseworkMaximum')))||['الفصل الأول','الفصل الثاني'].some(term=>P?.policy(db,group.yearId,{classId:group.classId,term})?.strictWorkflow);
  if(strict&&!group.readOnly&&group.enrollment&&annualCandidates.get(group.key)?.priority!==70){const C=certificateCore(),model=C?.model(db,student.id,group.yearId);if(model&&same(model.classId,group.classId)){group.annualTotal=model.total;group.annualMaximum=model.maximum;group.annualPercent=model.percent;const codes=group.terms.flatMap(term=>term.rows.map(row=>row.resultCode));const withheld=viewerRole&&codes.includes('pending');if(withheld){group.annualTotal=null;group.annualPercent=null;}annual=model.complete&&!withheld?model.result:codes.includes('pending')?'بانتظار الاعتماد':'غير مكتمل';}}
  if(!annual){const codes=group.terms.flatMap(term=>term.rows.map(row=>row.resultCode));annual=!codes.length?'غير مكتمل':codes.includes('incomplete')?'غير مكتمل':codes.includes('pending')?'بانتظار الاعتماد':codes.includes('failed')?'راسب':'ناجح';}const result=resultInfo(annual);group.annualResult=result.label;group.annualResultCode=result.code;
  const yKey=group.yearId||group.yearName;if(!byYear.has(yKey))byYear.set(yKey,{key:yKey,id:group.yearId,name:group.yearName,order:text(years.get(String(group.yearId))?.start||years.get(String(group.yearId))?.order||group.yearName),classes:[]});byYear.get(yKey).classes.push(group);
 }
 const output=[...byYear.values()].sort((a,b)=>b.order.localeCompare(a.order,'ar',{numeric:true})||b.name.localeCompare(a.name,'ar')).map(year=>{year.classes.sort((a,b)=>Number(classes.get(String(a.classId))?.gradeOrder??999)-Number(classes.get(String(b.classId))?.gradeOrder??999)||a.className.localeCompare(b.className,'ar'));return year;});
 const terms=[...new Map(output.flatMap(year=>year.classes.flatMap(group=>group.terms)).map(term=>[term.key,{key:term.key,label:term.label,rank:term.rank}])).values()].sort((a,b)=>a.rank-b.rank);
 return{student,years:output,terms,stats:{years:output.length,terms:output.reduce((sum,year)=>sum+year.classes.reduce((n,group)=>n+group.terms.length,0),0),subjects:rowMap.size},generatedAt:new Date().toISOString(),canView:options.user?canView(db,options.user,student):true};
}
function profileRows377(db,studentId,options={}){
 const P=policyCore(),orders533=new Map(),subjectRank533=row=>{const key=String(row.yearId)+'|'+String(row.classId);if(!orders533.has(key))orders533.set(key,new Map((certificateCore()?.subjectList?.(db,row.classId,row.yearId)||[]).map((s,i)=>[String(s.id),i])));return orders533.get(key).get(String(row.subjectId))??99999;},read=()=>{const role=norm(options.user?.role),viewerRole=/parent|guardian|ولي/.test(role)?'parent':/student|طالب/.test(role)?'student':'',family=!!viewerRole,years=new Map(list(db,'years').map(y=>[String(y.id),y])),classes=new Map(list(db,'classes').map(c=>[String(c.id),c])),subjects=new Map(list(db,'subjects').map(s=>[String(s.id),s]));
  const scope619=options.scope619||{},tables619=scope619.monthlyOnly?['monthlyAssessments']:['monthlyAssessments','grades'];
  return tables619.flatMap(table=>list(db,table).filter(row=>same(row.studentId,studentId)&&row.active!==false&&!row.deletedAt&&(!scope619.yearId||same(row.yearId,scope619.yearId))&&(!scope619.classId||same(row.classId,scope619.classId))&&(!scope619.termKey||termInfo(row.term).key===scope619.termKey)&&(!scope619.month||same(row.month,scope619.month))).map(source=>{
   const monthly=table==='monthlyAssessments',term=termInfo(source.term),policy=P?.policy(db,source.yearId,source),allowed=!family||!policy?.strictWorkflow||P.visible(db,source,monthly?'monthly':'term',viewerRole),context={studentId,yearId:source.yearId,classId:source.classId,subjectId:source.subjectId,subjectName:rowName(subjects.get(String(source.subjectId))),termKey:term.key,termLabel:term.label,viewerRole,origin:'grades',priority:55},scored=monthly?null:scoreRow(db,source,context),value=monthly?(policy?.strictWorkflow?P.monthlyTotal(source,policy):numeric(first(source.total,source.score))??(P?P.monthlyTotal(source,policy):null)):scored.final,maximum=monthly?(P?P.monthlyMaximum(policy):100):scored.maximum,status=monthly?(policy?.strictWorkflow||Number(source.workflowVersion326)===1?(P?.approved(db,source,'monthly')?'approved':'pending'):statusFromRow(db,source,{...context,origin:'monthly'},value!==null)):scored.approvalStatus;
   return {yearId:source.yearId,yearName:rowName(years.get(String(source.yearId)))||text(source.yearId),yearOrder:text(years.get(String(source.yearId))?.start||source.yearId),classId:source.classId,subjectId:source.subjectId,className:rowName(classes.get(String(source.classId))),subjectName:context.subjectName,term:term.label,termRank:term.rank,month:text(source.month),monthly,coursework:!monthly&&allowed?scored.coursework:null,courseworkMaximum:scored?.courseworkMaximum,exam:!monthly&&allowed?scored.exam:null,examMaximum:scored?.examMaximum,total:allowed?value:null,maximum,approvalStatus:allowed?status:'pending'};
  })).sort((a,b)=>b.yearOrder.localeCompare(a.yearOrder,'ar',{numeric:true})||a.termRank-b.termRank||a.className.localeCompare(b.className,'ar')||subjectRank533(a)-subjectRank533(b)||a.subjectName.localeCompare(b.subjectName,'ar')||Number(b.monthly)-Number(a.monthly)||a.month.localeCompare(b.month));};
 return P?.withReadScope377?P.withReadScope377(db,read):read();
}
function badge(code,label){return'<span class="ah292-badge '+esc(code)+'">'+esc(label)+'</span>';}
function componentDisplay377(value,maximum){return value==null?'—':maximum==null?value:value+' / '+maximum;}
function assessmentGroups526(term){const groups=new Map();for(const row of term.rows){const key=JSON.stringify([row.courseworkMaximum??null,row.examMaximum??null,row.maximum??null]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}return groups.size?[...groups.values()]:[[]];}
function maximumHeading526(label,value){return label+(value==null?'':' ('+value+')');}
function table(term){
 return assessmentGroups526(term).map(rows=>{const first=rows[0]||{},headers=['المادة',maximumHeading526('أعمال السنة',first.courseworkMaximum),maximumHeading526('الاختبارات',first.examMaximum),maximumHeading526('الدرجة النهائية',first.maximum),'التقدير','النتيجة','ملاحظات'];
 const body=rows.map(row=>'<tr><td>'+esc(row.subjectName)+'</td><td class="ah292-grade">'+esc(row.coursework??'—')+'</td><td class="ah292-grade">'+esc(row.exam??'—')+'</td><td class="ah292-grade">'+esc(row.final??'—')+'</td><td>'+esc(row.rating)+'</td><td>'+badge(row.resultCode,row.result)+'</td><td>'+esc(row.notes||'—')+'</td></tr>').join('');
 return'<div class="ah292-table-wrap"><table class="ah292-table"><thead><tr>'+headers.map(label=>'<th>'+esc(label)+'</th>').join('')+'</tr></thead><tbody>'+(body||'<tr><td colspan="7" class="ah292-empty">لم ترصد نتيجة هذا الفصل بعد.</td></tr>')+'</tbody></table></div>';}).join('');
}
function finalTable533(group){
 const byTerm=['term1','term2'].map(key=>new Map((group.terms.find(t=>t.key===key)?.rows||[]).map(r=>[r.subjectId||norm(r.subjectName),r]))),subjects=new Map();for(const term of group.terms)for(const r of term.rows)if(['term1','term2'].includes(term.key))subjects.set(r.subjectId||norm(r.subjectName),r.subjectName);
 const valid=r=>r&&r.final!=null&&['approved','recorded'].includes(r.approvalStatus),body=[...subjects].map(([id,name])=>{const a=byTerm[0].get(id),b=byTerm[1].get(id),ready=valid(a)&&valid(b),total=ready?Math.round((a.final+b.final)*100)/100:null;return'<tr><td class="ah533-subject">'+esc(name)+'</td><td class="ah292-grade">'+esc(valid(a)?a.final:'—')+'</td><td class="ah292-grade">'+esc(valid(b)?b.final:'—')+'</td><td class="ah292-grade">'+esc(total??'—')+'</td></tr>';}).join('');
 return'<section class="ah533-final"><h4>النتيجة النهائية للفصلين</h4><small>'+(group.finalSnapshot533?'محفوظة مع إقفال السنة؛ الفصل الأول والفصل الثاني مستقلان.':'ملخص الدرجات المعتمدة أو المسجلة؛ تبقى النتيجة غير المكتملة فارغة.')+'</small><div class="ah292-table-wrap"><table class="ah292-table"><thead><tr><th>المادة</th><th>الفصل الأول</th><th>الفصل الثاني</th><th>المجموع السنوي</th></tr></thead><tbody>'+(body||'<tr><td colspan="4">لم ترصد نتائج الفصلين بعد.</td></tr>')+'</tbody></table></div></section>';
}
function monthlySummary709(db,studentId,options={}){
 const student=list(db,'students').find(s=>same(s.id,studentId));if(!student||options.user&&!canView(db,options.user,student))return [];
 const details=profileRows377(db,studentId,options).filter(r=>r.monthly&&r.month),groups=new Map(),C=certificateCore(),P=policyCore();
 const structure=typeof module==='object'&&module.exports?require('./academic-structure292-core.js'):globalThis.SchoolAcademicStructure292Core;
 for(const row of details){const key=JSON.stringify([row.yearId,row.classId,termInfo(row.term).key,row.month]);if(!groups.has(key))groups.set(key,{key,yearId:row.yearId,yearName:row.yearName,yearOrder:row.yearOrder,classId:row.classId,className:row.className,term:row.term,termRank:row.termRank,month:row.month,records:[]});groups.get(key).records.push(row);}
 const round=value=>Math.round(value*100)/100;
 return [...groups.values()].map(group=>{
  const syllabus=C?.subjectList?.(db,group.classId,group.yearId)||[],bySubject=new Map();
  for(const row of group.records){const id=String(row.subjectId||norm(row.subjectName));if(!bySubject.has(id))bySubject.set(id,[]);bySubject.get(id).push(row);}
  const subjects=[...new Map([...syllabus.map(s=>[String(s.id),{id:s.id,name:s.name}]),...group.records.filter(r=>!syllabus.some(s=>same(s.id,r.subjectId))).map(r=>[String(r.subjectId||norm(r.subjectName)),{id:r.subjectId,name:r.subjectName}])]).values()];
  const rows=subjects.map(subject=>{const matches=bySubject.get(String(subject.id||norm(subject.name)))||[],row=matches[0];if(matches.length>1)return {...row,total:null,approvalStatus:'incomplete',note:'توجد درجات مكررة؛ راجع سجل المادة'};if(row)return {...row,note:''};const policy=P?.policy?.(db,group.yearId,{classId:group.classId,subjectId:subject.id,term:group.term,month:group.month});return {subjectId:subject.id,subjectName:subject.name,total:null,maximum:policy?P.monthlyMaximum(policy):null,approvalStatus:'incomplete',note:'لم ترصد درجة المادة'};});
  const classPolicy=structure?.gradePolicy?.(db,group.classId,group.yearId)||{},grade=list(db,'gradeLevels292').find(g=>same(g.id,classPolicy.gradeLevelId)),year=yearPolicy(db,group.yearId);
  const passMark=Number(grade?.passMark??year.passMark??classPolicy.passMark??50),passRule=grade?.passRule||year.passRule||classPolicy.passRule||'allSubjects',maxFailedSubjects=Number(grade?.maxFailedSubjects??year.maxFailedSubjects??classPolicy.maxFailedSubjects??0);
  const numericRows=rows.filter(r=>numeric(r.total)!==null&&numeric(r.maximum)!==null&&r.maximum>0&&r.total>=0&&r.total<=r.maximum),pending=rows.some(r=>r.approvalStatus==='pending');
  const complete=syllabus.length>0&&rows.length>0&&numericRows.length===rows.length&&!pending&&rows.every(r=>['approved','recorded'].includes(r.approvalStatus));
  const recordedTotal=round(numericRows.reduce((sum,r)=>sum+Number(r.total),0)),maximum=rows.every(r=>numeric(r.maximum)!==null&&r.maximum>0)?round(rows.reduce((sum,r)=>sum+Number(r.maximum),0)):null;
  const total=complete?recordedTotal:null,average=complete&&maximum>0?round(total/maximum*100):null,failedSubjects=numericRows.filter(r=>r.total/r.maximum*100<passMark).length;
  const passed=complete&&(passRule==='average'?average>=passMark&&failedSubjects<=maxFailedSubjects:failedSubjects===0),resultCode=pending?'pending':!complete?'incomplete':passed?'passed':'failed';
  return {...group,records:undefined,rows,complete,total,recordedTotal,maximum,average,failedSubjects,resultCode,result:resultInfo(resultCode).label,passMark,passRule,maxFailedSubjects,missingCurriculum:!syllabus.length};
 }).sort((a,b)=>b.yearOrder.localeCompare(a.yearOrder,'ar',{numeric:true})||a.termRank-b.termRank||a.month.localeCompare(b.month,'ar',{numeric:true})||a.className.localeCompare(b.className,'ar'));
}
function monthlyTable709(group){
 const number=value=>value==null?'—':Number(value).toLocaleString('ar-EG',{maximumFractionDigits:2});
 return '<article class="ah709-month"><h5>'+esc(group.term)+' — '+esc(group.month)+'</h5><div class="ah709-summary"><span>الإجمالي <b>'+esc(number(group.total))+' / '+esc(number(group.maximum))+'</b></span><span>المعدل <b>'+esc(number(group.average))+(group.average==null?'':'٪')+'</b></span><span>النتيجة '+badge(group.resultCode,group.result)+'</span></div>'+(!group.complete?'<p class="ah709-note">'+(group.missingCurriculum?'حدد مواد الصف في السنة الدراسية لإكمال النتيجة.':'تكتمل النتيجة بعد رصد كل مواد الشهر واعتماد ما يتطلب الاعتماد.')+' المجموع المرصود: '+esc(number(group.recordedTotal))+'</p>':'')+'<details><summary>درجات مواد الشهر</summary><div class="ah292-table-wrap"><table class="ah292-table"><thead><tr><th>المادة</th><th>الدرجة</th><th>الدرجة العظمى</th><th>الحالة</th></tr></thead><tbody>'+group.rows.map(r=>'<tr><td>'+esc(r.subjectName)+'</td><td class="ah292-grade">'+esc(number(r.total))+'</td><td class="ah292-grade">'+esc(number(r.maximum))+'</td><td>'+esc(r.note||(r.approvalStatus==='approved'?'معتمدة':r.approvalStatus==='pending'?'بانتظار الاعتماد':r.total==null?'غير مكتملة':'مسجلة'))+'</td></tr>').join('')+'</tbody></table></div></details></article>';
}
function renderGrades533(db,studentId,options={}){
 const model=build(db,studentId,options);if(!model.student||model.canView===false)return'<div class="empty">لا تملك صلاحية عرض درجات هذا الطالب.</div>';
 const details=profileRows377(db,studentId,options),monthly=monthlySummary709(db,studentId,options);
 return '<section class="sm292-panel ah709-grades"><style>.ah709-grades .ah709-month{padding:12px;margin:8px 0;border:1px solid #cbdce9;border-radius:12px;background:#f4f8fc}.ah709-grades h5{margin:0 0 10px;font-size:15px}.ah709-summary{display:flex;flex-wrap:wrap;gap:8px}.ah709-summary>span{flex:1;min-width:140px;padding:9px;background:white;border:1px solid #dce6ef;border-radius:8px}.ah709-summary b{display:block;color:#163d5e;margin-top:4px}.ah709-note{font-size:12px;color:#5b4c26}.ah709-grades .ah292-grade{text-align:center!important}.ah709-grades details{margin-top:8px}.ah709-grades summary{cursor:pointer;font-weight:700}</style><h3>درجات الطالب حسب الشهر</h3>'+model.years.map(year=>'<section class="ah533-grades-year"><h4>'+esc(year.name)+'</h4>'+year.classes.map(group=>{const months=monthly.filter(r=>same(r.yearId,year.id)&&same(r.classId,group.classId));return '<h4>'+esc(group.className)+'</h4>'+(months.length?months.map(monthlyTable709).join(''):'<p class="ah709-note">لم ترصد درجات شهرية لهذا الصف في السنة المحددة.</p>')+finalTable533(group);}).join('')+'<details class="ah533-monthly"><summary>المتابعات والدرجات التفصيلية</summary><div class="ah292-table-wrap"><table class="ah292-table"><thead><tr><th>الفصل الدراسي</th><th>المادة</th><th>الشهر / التقييم</th><th>الدرجة</th><th>الاعتماد</th></tr></thead><tbody>'+details.filter(r=>same(r.yearId,year.id)).map(r=>'<tr><td>'+esc(r.term)+'</td><td>'+esc(r.subjectName)+'</td><td>'+esc(r.month||'نهاية الفصل')+'</td><td class="ah292-grade">'+esc(r.total??'—')+'</td><td>'+esc(r.approvalStatus==='approved'?'معتمدة':r.approvalStatus==='pending'?'بانتظار الاعتماد':r.approvalStatus==='incomplete'?'غير مكتملة':'مسجلة')+'</td></tr>').join('')+'</tbody></table></div></details></section>').join('')+'</section>';
}
function render(model){
 if(!model?.student)return'<div class="empty">ملف الطالب غير موجود.</div>';if(model.canView===false)return'<div class="empty">لا تملك صلاحية عرض هذا السجل الأكاديمي.</div>';
 const yearOptions=model.years.map(year=>'<option value="'+esc(year.key)+'">'+esc(year.name)+'</option>').join(''),termOptions=model.terms.map(term=>'<option value="'+esc(term.key)+'">'+esc(term.label)+'</option>').join('');
 const years=model.years.map(year=>'<section class="ah292-year" data-ah292-year="'+esc(year.key)+'"><header><div><small>السنة الدراسية</small><h3>'+esc(year.name)+'</h3></div><span>'+year.classes.length+' صف/شعبة</span></header>'+year.classes.map(group=>'<article class="ah292-class"><div class="ah292-class-head"><div><h4>الصف: '+esc(group.gradeName)+'</h4><p>الشعبة: '+esc(group.sectionName)+' · المدرسة/الفرع: '+esc(group.schoolName)+' / '+esc(group.branchName)+'</p></div><div><small>النتيجة السنوية</small>'+badge(group.annualResultCode,group.annualResult)+(group.annualTotal==null?'':'<small>المجموع: <bdi dir="ltr">'+esc(group.annualTotal+' / '+group.annualMaximum)+'</bdi> · <bdi dir="ltr">'+esc(group.annualPercent)+'%</bdi></small>')+(group.readOnly?'<span class="ah292-readonly">للقراءة فقط</span>':'')+'</div></div>'+finalTable533(group)+group.terms.map(term=>'<details class="ah292-term" data-ah292-term="'+esc(term.key)+'"><summary><span>'+esc(term.label)+'</span>'+badge(term.state,term.stateLabel)+'</summary>'+table(term)+'</details>').join('')+'</article>').join('')+'</section>').join('');
 return'<div class="ah292-shell" data-ah292-student="'+esc(model.student.id)+'"><div class="ah292-summary"><article><small>السنوات</small><b>'+model.stats.years+'</b></article><article><small>الفصول المسجلة</small><b>'+model.stats.terms+'</b></article><article><small>نتائج المواد</small><b>'+model.stats.subjects+'</b></article></div><div class="ah292-toolbar no-print"><label>السنة<select data-ah292-filter="year"><option value="all">كل السنوات</option>'+yearOptions+'</select></label><label>الفصل<select data-ah292-filter="term"><option value="all">كل الفصول</option>'+termOptions+'</select></label><label>الصف / الشعبة<select data-ah292-filter="class"><option value="">اختر الصف</option></select></label><label>الشهر<select data-ah292-filter="month"><option value="">اختر الشهر</option></select></label><button type="button" class="btn outline" data-ah292-print="monthly">طباعة سجل شهري</button><button type="button" class="btn outline" data-ah292-print="term-final">طباعة نهاية الفصل</button><label class="ah292-print-options"><input type="checkbox" data-ah292-print-details> تفاصيل التقييم في السجل الشامل</label><button type="button" class="btn outline" data-ah292-print="year">طباعة سنة</button><button type="button" class="btn primary" data-ah292-print="all">طباعة السجل الكامل</button></div><p class="ah292-filter-note" data-ah292-note>يعرض السجل جميع السنوات والفصول المرتبطة برقم الطالب نفسه.</p>'+(years||'<div class="empty">لا توجد سنوات دراسية مرتبطة بهذا الطالب بعد.</div>')+'</div>';
}
function selection(model,yearKey='all',termKey='all'){
 return model.years.filter(year=>yearKey==='all'||same(year.key,yearKey)).map(year=>({...year,classes:year.classes.map(group=>({...group,terms:group.terms.filter(term=>termKey==='all'||same(term.key,termKey))})).filter(group=>group.terms.length)})).filter(year=>year.classes.length);
}
function printTable(term,details=false){
 return'<h4>'+esc(term.label)+'</h4>'+assessmentGroups526(term).map(rows=>{const first=rows[0]||{},headers=details?['المادة',maximumHeading526('أعمال السنة',first.courseworkMaximum),maximumHeading526('الاختبارات',first.examMaximum),maximumHeading526('الدرجة النهائية',first.maximum),'التقدير','النتيجة','ملاحظات']:['المادة',maximumHeading526('الدرجة النهائية',first.maximum),'التقدير','النتيجة'];
 const body=rows.map(row=>'<tr><td>'+esc(row.subjectName)+'</td>'+(details?'<td class="ah292-grade">'+esc(row.coursework??'—')+'</td><td class="ah292-grade">'+esc(row.exam??'—')+'</td>':'')+'<td class="ah292-grade">'+esc(row.final??'—')+'</td><td>'+esc(row.rating)+'</td><td>'+esc(row.result)+'</td>'+(details?'<td>'+esc(row.notes||'—')+'</td>':'')+'</tr>').join('');
 return'<table><thead><tr>'+headers.map(label=>'<th>'+esc(label)+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table>';}).join('');
}

function schoolHeader619(db,school,title){
 const C=certificateCore(),model=C.headerModel709(db),lines=side=>C.headerLines709(model,side),logo=model.logo?'<img class="school-logo619" src="'+esc(model.logo)+'" alt="شعار المدرسة">':'';
 const identity=model.enabled?'<div class="identity-grid"><div class="identity-right">'+lines('right')+'</div><div class="identity-school">'+logo+(model.name?'<h1>'+esc(model.name)+'</h1>':'')+'<div class="identity-extra school-header-below709">'+lines('below')+'</div></div><div class="identity-left">'+lines('left')+'</div></div>':'';
 return '<header class="identity-mast">'+identity+'<h2 class="identity-title619">'+esc(title)+'</h2></header>';
}
function periodDocument619(db,model,filters={}){
 if(!model?.student||model.canView===false)throw Error('لا تملك صلاحية طباعة هذا السجل الأكاديمي.');
 if(!filters.yearKey||filters.yearKey==='all'||!filters.termKey||filters.termKey==='all')throw Error('اختر السنة والفصل الدراسي أولاً.');
 const year=model.years.find(y=>same(y.key,filters.yearKey)),groups=(year?.classes||[]).filter(g=>!filters.classKey||same(g.key,filters.classKey));
 if(groups.length!==1)throw Error('اختر صفاً وشعبة محددين لهذا السجل.');
 const group=groups[0],monthly=filters.mode==='monthly',term=group.terms.find(t=>same(t.key,filters.termKey));
 if(!term)throw Error('الفصل غير موجود ضمن السجل.');
 if(monthly&&!filters.month)throw Error('اختر الشهر المطلوب.');
 if(!filters.user||!canView(db,filters.user,model.student))throw Error('لا تملك صلاحية طباعة درجات المتابعة الشهرية.');
 const family=/parent|guardian|ولي|student|طالب/.test(norm(filters.user?.role));
 const rows=monthly?profileRows377(db,model.student.id,{user:filters.user,scope619:{monthlyOnly:true,yearId:group.yearId,classId:group.classId,termKey:term.key,month:filters.month}}).map(r=>({subjectName:r.subjectName,total:family&&r.approvalStatus==='pending'?null:r.total,maximum:r.maximum,status:r.approvalStatus})):term.rows.filter(r=>r.origin!=='monthly').map(r=>({subjectName:r.subjectName,coursework:family&&r.approvalStatus==='pending'?null:r.coursework,courseworkMaximum:r.courseworkMaximum,exam:family&&r.approvalStatus==='pending'?null:r.exam,examMaximum:r.examMaximum,total:family&&r.approvalStatus==='pending'?null:r.final,maximum:r.maximum,status:r.approvalStatus,rating:family&&r.approvalStatus==='pending'?'—':r.rating,result:family&&r.approvalStatus==='pending'?'بانتظار الاعتماد':r.result}));
 const title=monthly?'سجل درجات المتابعة الشهرية':'سجل درجات نهاية الفصل الدراسي',school=text(db.settings?.schoolName||db.v12?.schoolProfile?.name||'المدرسة'),student=model.student,head=monthly?['المادة','الدرجة','الدرجة العظمى','النسبة المئوية','التقدير','الاعتماد']:['المادة','أعمال السنة','الاختبار النهائي','الدرجة النهائية','العظمى','التقدير','النتيجة / الاعتماد'];
 const status=v=>({approved:'معتمد',recorded:'مرصود',pending:'بانتظار الاعتماد',incomplete:'غير مكتمل'}[v]||'غير محدد'),num=(v,max)=>'<td class="mark619" dir="ltr">'+esc(v==null?'—':max==null?v:v+' / '+max)+'</td>';
 const body=rows.map(r=>'<tr><td class="subject619">'+esc(r.subjectName)+'</td>'+(monthly?num(r.total)+num(r.maximum)+'<td class="percentage619" dir="ltr">'+esc(r.total!=null&&r.maximum>0?Number((100*r.total/r.maximum).toFixed(1))+'٪':'—')+'</td><td>'+esc(rating(db,group.yearId,r.total,r.maximum))+'</td><td>'+esc(status(r.status))+'</td>':num(r.coursework,r.courseworkMaximum)+num(r.exam,r.examMaximum)+num(r.total)+num(r.maximum)+'<td>'+esc(r.rating||'—')+'</td><td>'+esc(r.result||'—')+'<small>'+esc(status(r.status))+'</small></td>')+'</tr>').join('');
 const meta=[['اسم الطالب',rowName(student)],['رقم السجل الأكاديمي',student.studentNo||student.academicRecordNo||student.academicRecordNumber||student.code||student.id],['السنة',year.name],['الصف والشعبة',group.gradeName+' / '+group.sectionName],['الفرع',group.branchName],['الفصل',term.label],...(monthly?[['الشهر',filters.month]]:[])];
 // Compact standard class sheets; unusually long curricula may paginate rather than clipping a subject.
 const complete=rows.length>0&&rows.every(r=>r.total!=null&&Number.isFinite(Number(r.total))&&Number(r.maximum)>0&&['recorded','approved'].includes(r.status));
 const earned=complete?rows.reduce((sum,r)=>sum+Number(r.total),0):null;
 const possible=complete?rows.reduce((sum,r)=>sum+Number(r.maximum),0):null;
 const summary=complete?'<div class="record-total">مجموع الدرجات المعروضة <b dir="ltr">'+esc(Number(earned.toFixed(2)))+' / '+esc(Number(possible.toFixed(2)))+'</b></div>':'';
 meta.push(['تاريخ الإصدار',new Date().toLocaleDateString('ar-YE')]);
 const dense=rows.length>21?' dense619':rows.length>12?' short-record dense619':' short-record',rowHeight=rows.length<=12?Math.min(15,Math.max(7,90/Math.max(1,rows.length))):6.2;
 return '<!doctype html><html dir="rtl" lang="ar" data-school-report-header="provided" data-school-print-kind="academic-history619" data-school-print-orientation="portrait"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>'+printCss619()+'</style>'+previewStyle718()+'</head><body class="period619'+dense+'" style="--record-row-height:'+rowHeight.toFixed(2)+'mm">'+schoolHeader619(db,school,title)+'<div class="student619">'+meta.map(([k,v])=>'<div><b>'+esc(k)+':</b> '+esc(v)+'</div>').join('')+'</div><table class="period-table619"><thead><tr>'+head.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+(body||'<tr><td colspan="'+head.length+'">لا توجد درجات مرصودة في النطاق المحدد.</td></tr>')+'</tbody></table>'+summary+recordFooter(complete?rating(db,group.yearId,earned,possible):'—',db)+'</body></html>';
}
function recordFooter(overall,db){
 const footer=db.settings?.printFooterEnabled!==false?text(db.settings?.printFooterText):'';
 const lines='<div class="record-lines" aria-hidden="true"></div>';
 return '<footer class="record-footer"><div class="record-notes"><section><strong>ملاحظات ولي الأمر</strong>'+lines+'</section><section><strong>التقدير العام</strong><b>'+esc(overall||'—')+'</b></section></div><div class="record-sign">'+['معلم المادة','المشرف الأكاديمي / رئيس الكنترول','مدير المدرسة والختم'].map(label=>'<section><strong>'+label+'</strong>'+lines+'</section>').join('')+'</div><div class="identity-footer">'+esc(footer)+'</div></footer>';
}
// These rules travel with the document into both native preview hosts.
function previewStyle718(){
 return '<style data-academic-preview718>@media screen{html{background:#dfe7ef}body,.academic-record709{box-sizing:border-box;width:100%;max-width:210mm;min-height:min(297mm,141.4286vw);margin:8px auto;padding:clamp(6px,3.8vw,8mm);background:white;color:#11294b;box-shadow:0 2px 12px #102c482b;overflow-wrap:anywhere}body:has(>.academic-record709){max-width:none;min-height:0;margin:0;padding:0;background:transparent;box-shadow:none}.academic-record709{margin:10px auto}img{max-width:100%}th,td{overflow-wrap:anywhere}}@media print{html{background:white}}</style>';
}
function printCss619(){return certificateCore().headerCss709()+`
@page{size:A4 portrait;margin:8mm}
*{box-sizing:border-box}html{color-scheme:light}body{font:13px/1.5 Tahoma,Arial,sans-serif;color:#11294b;margin:0;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.identity-mast{direction:rtl;border:0;border-top:4px solid #112e52;border-bottom:2px solid #bc964b;padding:2.5mm 0;margin:0 0 3.5mm;text-align:center;break-inside:avoid}
.identity-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(0,1fr);gap:3mm;align-items:center;overflow-wrap:anywhere}
.identity-grid>div{min-width:0}.identity-right{text-align:right}.identity-left{text-align:left}.identity-school{text-align:center}.identity-grid h1{font-size:19px;line-height:1.4;margin:1mm 0}.identity-grid .school-logo619{width:24mm;height:16mm;object-fit:contain;display:block;margin:0 auto 1mm}
.identity-mast .identity-title619{display:table;max-width:100%;margin:2mm auto 0;padding:1.5mm 9mm;color:#fff;background:#132f52;border:1px solid #c69d4b;border-radius:18px;font-size:18px;line-height:1.4}
.identity-mast .identity-extra{margin:1mm 0;color:#354f67;font-size:11px}
.student619,.student{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2mm 5mm;border:1px solid #294767;border-radius:7px;background:#f5f8fc;padding:3.5mm 4mm;margin:0 0 4mm;font-size:13px;line-height:1.55;break-inside:avoid;overflow-wrap:anywhere}
.period-table619,.ah292-table{width:100%;border-collapse:collapse;table-layout:fixed;border:1px solid #294767;margin:0;break-inside:auto}
.period-table619 th,.period-table619 td,.ah292-table th,.ah292-table td{border:1px solid #708198;text-align:center;vertical-align:middle;padding:1.3mm 1mm;overflow-wrap:anywhere;line-height:1.45}
.period-table619 thead,.ah292-table thead,thead{display:table-header-group}.period-table619 th,.ah292-table th{background:#132f52;color:#fff;font-size:12px;font-weight:700}.period-table619 th:first-child{width:26%}.period-table619 td,.ah292-table td{font-size:14px}.period-table619 td.subject619,.ah292-table td:first-child{text-align:right}.period-table619 td.subject619{font-weight:700;padding-inline:3mm}
.period-table619 td.mark619,.period-table619 .percentage619,.ah292-table td.ah292-grade{font-variant-numeric:tabular-nums;unicode-bidi:isolate;white-space:nowrap;text-align:center;vertical-align:middle}.period-table619 tbody tr{height:var(--record-row-height,8mm)}.period-table619 tbody tr:nth-child(even),.ah292-table tbody tr:nth-child(even){background:#f1f5fa}.period-table619 small{display:block;font-size:10px}.period-table619 tr,.ah292-table tr,tr{break-inside:avoid}
.record-total{display:flex;align-items:center;justify-content:space-between;gap:3mm;border:1px solid #294767;border-top:0;background:#dce8f7;color:#132f52;font-weight:bold;padding:2.5mm 3mm;font-size:13px;break-inside:avoid}.record-total b{font-variant-numeric:tabular-nums}
.record-footer{margin-top:4mm;break-inside:avoid}.record-notes,.record-sign{display:grid;gap:3mm}.record-notes{grid-template-columns:1.25fr 1fr}.record-sign{margin-top:3mm;grid-template-columns:repeat(3,minmax(0,1fr))}.record-footer section{border:1px solid #294767;border-radius:6px;overflow:hidden;text-align:center}.record-footer strong{display:block;background:#132f52;color:#fff;padding:2mm 1mm;font-size:12px;line-height:1.4}.record-notes section{background:#fcf2db}.record-lines{margin:3mm;border-bottom:1px dotted #738196;height:7mm}.record-notes .record-lines{height:9mm}.record-notes b{display:block;min-height:15mm;padding:4mm 0;margin:0;font-size:15px}.identity-footer{margin-top:3mm;text-align:center;border-bottom:3px double #ad8949;white-space:pre-line;padding-bottom:2mm;font-size:11px}
.year table{break-inside:auto}.short-record,.short-history{display:block;min-height:0}.dense619 .period-table619 th,.dense619 .period-table619 td{padding:.85mm 1mm;font-size:11px}.dense619 .period-table619 small{display:inline;font-size:9px}.dense619 .period-table619 small:before{content:" · "}.dense619 .identity-grid .school-logo619{height:14mm}.dense619 .identity-grid h1{font-size:17px}.dense619 .identity-mast .identity-title619{font-size:18px}.dense619 .student619{font-size:12px;padding:3mm;gap:1mm 4mm;margin-bottom:3mm}.dense619 .record-footer{margin-top:2mm}.dense619 .record-footer strong{padding:1.5mm 1mm}.dense619 .record-lines{height:4mm;margin:2mm}.dense619 .record-notes b{min-height:10mm;padding:2mm}.dense619 .record-sign{margin-top:2mm}
`;}

function documentHtml(db,model,filters={}){
 if(!model?.student||model.canView===false)throw Error('لا تملك صلاحية طباعة هذا السجل الأكاديمي.');
 if(['monthly','term-final'].includes(filters.mode))return periodDocument619(db,model,filters);
 const selected=selection(model,filters.yearKey||'all',filters.termKey||'all'),student=model.student,title=filters.termKey&&filters.termKey!=='all'?'السجل الأكاديمي لفصل دراسي':filters.yearKey&&filters.yearKey!=='all'?'السجل الأكاديمي لسنة دراسية':'السجل الأكاديمي الكامل',school=text(db?.settings?.schoolName||db?.v12?.schoolProfile?.name||'المدرسة');
 const body=selected.map(year=>'<section class="year"><h2>'+esc(year.name)+'</h2>'+year.classes.map(group=>'<article><div class="meta"><b>الصف: '+esc(group.gradeName)+'</b><b>الشعبة: '+esc(group.sectionName)+'</b><b>الفرع: '+esc(group.branchName||'الرئيسي')+(group.schoolName&&group.schoolName!==school?' — '+esc(group.schoolName):'')+'</b><b>النتيجة السنوية: '+esc(group.annualResult)+'</b></div>'+((filters.termKey||'all')==='all'?finalTable533(group):'')+group.terms.map(term=>printTable(term,filters.includeAssessmentDetails===true)).join('')+'</article>').join('')+'</section>').join('');
 return'<!doctype html><html dir="rtl" lang="ar" data-school-report-header="provided" data-school-print-kind="academic-history526" data-school-print-orientation="portrait"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>@page{size:A4 portrait;margin:11mm}*{box-sizing:border-box}body{font:11px/1.6 Tahoma,Arial;color:#17364f;margin:0}header{text-align:center;border:2px solid #284f6e;padding:10px;margin-bottom:12px}header h1{margin:0;font-size:20px}header p{margin:2px}.student{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;border:1px solid #6f8798;padding:8px;margin-bottom:12px}.year{break-before:page}.year:first-of-type{break-before:auto}.year h2{background:#dfeaf2;padding:7px;border:1px solid #6f8798}.meta{display:grid;grid-template-columns:repeat(2,1fr);gap:5px;margin:8px 0}h4{margin:10px 0 4px}table{width:100%;border-collapse:collapse;break-inside:avoid}th,td{border:1px solid #6f8798;padding:5px;text-align:center;vertical-align:middle}td:first-child{text-align:right}th{background:#edf3f7}td.ah292-grade{direction:ltr;unicode-bidi:isolate;white-space:nowrap;text-align:center}.signatures{display:flex;justify-content:space-around;margin-top:22px;break-inside:avoid}'+printCss619()+'</style>'+previewStyle718()+'</head><body class="'+(selected.length===1&&selected[0].classes.length===1&&selected[0].classes[0].terms.reduce((count,t)=>count+t.rows.length,0)<=8?'short-history':'')+'">'+schoolHeader619(db,school,title)+'<div class="student"><b>اسم الطالب: '+esc(rowName(student))+'</b><b>رقم الطالب: '+esc(student.studentNo||student.code||student.id)+'</b><b>تاريخ الطباعة: '+esc(new Date().toLocaleDateString('en-CA'))+'</b></div>'+(body||'<p>لا توجد بيانات ضمن النطاق المحدد.</p>')+recordFooter('',db)+'</body></html>';
}
return{same,text,norm,termInfo,resultInfo,canView,build,profileRows377,render,renderGrades533,monthlySummary709,finalTable533,selection,documentHtml,previewStyle718,periodDocument619,schoolHeader619};
});
