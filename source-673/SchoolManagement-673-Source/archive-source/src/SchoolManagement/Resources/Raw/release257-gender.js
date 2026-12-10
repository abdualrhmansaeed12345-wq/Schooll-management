(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolGenderClasses257=api;})(typeof window!=='undefined'?window:globalThis,function(root){'use strict';
const same=(a,b)=>String(a??'')===String(b??''),active=x=>x&&x.active!==false&&x.deleted!==true&&!x.deletedAt&&!x.archived&&!x.archivedAt&&!['archived','deleted','stopped','cancelled','closed','locked','مغلق','مؤرشف','محذوف','متوقف','ملغى'].includes(String(x.status||'').toLowerCase());
const sex=x=>{const v=String(x||'').trim();return /female|girl|أنث|انث|بنت|بنات/i.test(v)||/^f$/i.test(v)?'girls':/male|boy|ذكر|ولد|بنين|بنون/i.test(v)||/^m$/i.test(v)?'boys':'';};
/* Legacy splitter retained for history, but registration no longer calls it. */
function resolveLegacy(db,selectedId,value,actor){const wanted=sex(value),classes=db.classes||[],students=db.students||[],selected=classes.find(c=>same(c.id,selectedId));if(!selected||!wanted)return selectedId;if(selected.gender==='girls'&&!selected.splitSourceClassId){if(wanted==='girls')return selected.id;throw Error('اختر شعبة البنين المناسبة لهذا الطالب.');}const base=selected.splitSourceClassId?classes.find(c=>same(c.id,selected.splitSourceClassId))||selected:selected;
let girls=classes.find(c=>same(c.splitSourceClassId,base.id)&&c.gender==='girls'&&active(c));
const originalGirls=students.filter(s=>active(s)&&same(s.classId,base.id)&&sex(s.gender||s.sex)==='girls');
if(!girls&&(wanted==='girls'||originalGirls.length)){const id='CLASS-GIRLS-'+String(base.id),now=new Date().toISOString();girls=classes.find(c=>same(c.id,id));if(!girls){girls={...base,id,name:String(base.name||'فصل').replace(/\s*[-–]\s*(بنين|بنات)\s*$/,'')+' - بنات',gender:'girls',splitSourceClassId:base.id,teacherId:'',headTeacherId:'',headStaffId:'',classHeadId:'',headStudentId:'',room:'',createdAt:now,updatedAt:now,createdBy:actor?.id||''};classes.push(girls);const year=String(db.settings?.academicYearId||'');db.classSubjects=db.classSubjects||[];for(const subject of db.classSubjects.slice().filter(x=>active(x)&&same(x.classId,base.id)&&(!year||!x.yearId||same(x.yearId,year)))){const sid='CS-GIRLS-'+String(subject.id);if(!db.classSubjects.some(x=>same(x.id,sid)))db.classSubjects.push({...subject,id:sid,classId:id,staffId:'',teacherId:'',headStaffId:'',createdAt:now,updatedAt:now});}for(const fee of (db.classFees||[]).slice().filter(x=>active(x)&&same(x.classId,base.id))){const fid='FEE-GIRLS-'+String(fee.id);if(!db.classFees.some(x=>same(x.id,fid)))db.classFees.push({...fee,id:fid,classId:id,createdAt:now,updatedAt:now});}}}
if(girls){base.gender='boys';for(const s of originalGirls){s.classId=girls.id;s.updatedAt=new Date().toISOString();for(const e of db.enrollments||[])if(same(e.studentId,s.id)&&same(e.classId,base.id))e.classId=girls.id;}const policies=db.v12?.feePolicies250;if(Array.isArray(policies)){const source=policies.find(x=>active(x)&&same(x.classId,base.id));if(source){let copy=policies.find(x=>same(x.classId,girls.id));const girlIds=new Set(originalGirls.map(x=>String(x.id)));if(!copy){copy={...source,id:'FP250-'+String(girls.id),classId:girls.id,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};policies.push(copy);}copy.freeStudentIds=(source.freeStudentIds||[]).filter(id=>girlIds.has(String(id)));source.freeStudentIds=(source.freeStudentIds||[]).filter(id=>!girlIds.has(String(id)));}}return wanted==='girls'?girls.id:base.id;}
if(selected.gender&&selected.gender!=='mixed'&&selected.gender!==wanted)throw Error('نوع الطالب لا يطابق شعبة الفصل المختارة.');
return selectedId;}
// Policies constrain new admissions. Reading them never splits a class or rewrites history.
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],text=v=>String(v??''),clone=v=>JSON.parse(JSON.stringify(v));
const has=v=>v!==null&&v!==undefined&&text(v).trim()!=='',modes=['shared','classes','buildings','boys','girls'];
const profile=d=>({...d.settings?.schoolProfile,...d.v12?.schoolProfile});
const genderValue=v=>sex(v)||(['boys','girls','mixed'].includes(text(v))?text(v):'mixed');
const inYear=(r,y)=>[r?.yearId,r?.academicYearId].filter(has).every(v=>same(v,y));
const academic=()=>typeof module==='object'&&module.exports?require('./academic-core.js'):root.SchoolAcademicCore;
const permissions=()=>typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):root.SchoolRolePermissions292Core;
const portal=()=>typeof module==='object'&&module.exports?require('./portal-core.js'):root.SchoolPortalCore;
function yearOf(d,options={}){return options.yearId??d.settings?.academicYearId??rows(d,'years').find(y=>y.active)?.id??'';}
function branchRows(d){const found=new Map();for(const b of rows(d,'branches').concat(rows(d.v12,'branches250')))if(b&&has(b.id))found.set(text(b.id),b);return [...found.values()];}
function readScope(db,options={}){
 const yearId=yearOf(db,options),p=profile(db),manual449=rows(db,'years').some(y=>same(y.id,yearId)&&y.structureMode449==='manual'),scoped449=r=>!manual449||same(r.yearId||r.academicYearId,yearId),classes=rows(db,'classes').filter(scoped449),grades=rows(db,'gradeLevels292').filter(scoped449),branches=branchRows(db);
 const scope={db,yearId,closed:yearClosed(db,yearId),profile:p,policy:p.genderPolicy404||{},classes,grades,branches,classMap:new Map(classes.map(c=>[text(c.id),c])),gradeMap:new Map(grades.map(g=>[text(g.id),g])),branchMap:new Map(branches.map(b=>[text(b.id),b]))};
 return scope;
}
function scopeFor(db,options={}){return options.scope?.db===db&&same(options.scope.yearId,yearOf(db,options))?options.scope:readScope(db,options);}
function orderOf(c,scope){const value=c?.gradeOrder??c?.order??c?.grade??scope.gradeMap.get(text(c?.gradeLevelId))?.order;return has(value)&&Number.isFinite(Number(value))?Number(value):null;}
function effective(db,clazz,options={}){
 const scope=scopeFor(db,options),p=scope.profile,schoolGender=genderValue(p.educationGender),branch=scope.branchMap.get(text(clazz?.branchId)),gradeOrder=orderOf(clazz,scope);
 if(scope.closed)return {gender:genderValue(clazz?.gender),layout:'shared',mode:genderValue(clazz?.gender)==='mixed'?'shared':genderValue(clazz?.gender),schoolGender:'mixed',branchGender:'mixed',gradeOrder,yearId:scope.yearId,branchId:clazz?.branchId??'',conflict:false};
 let mode=schoolGender==='mixed'?(p.educationLayout306==='separate'?'buildings':p.educationLayout306==='classes'?'classes':'shared'):schoolGender;
 const rules=(scope.policy.rules||[]).filter(r=>r&&same(r.yearId,scope.yearId));
 const chosen=[rules.find(r=>has(r.branchId)&&same(r.branchId,clazz?.branchId)&&r.gradeOrder==null),rules.find(r=>!has(r.branchId)&&r.gradeOrder!=null&&Number(r.gradeOrder)===gradeOrder),rules.find(r=>has(r.branchId)&&same(r.branchId,clazz?.branchId)&&r.gradeOrder!=null&&Number(r.gradeOrder)===gradeOrder)];
 for(const rule of chosen)if(rule&&modes.includes(rule.mode))mode=rule.mode;
 const restrictions=[schoolGender,branch?genderValue(branch.gender):'mixed',mode==='boys'||mode==='girls'?mode:'mixed',genderValue(clazz?.gender)].filter(g=>g!=='mixed');
 const distinct=[...new Set(restrictions)],conflict=distinct.length>1||has(clazz?.branchId)&&(branch?!active(branch):scope.policy.version===1);
 return {gender:conflict?'conflict':distinct[0]||'mixed',layout:mode==='boys'||mode==='girls'?'shared':mode,mode,schoolGender,branchGender:branch?genderValue(branch.gender):'mixed',gradeOrder,yearId:scope.yearId,branchId:clazz?.branchId||'',conflict};
}
function actorAllowed(db,actor,clazz,module='students'){
 if(!actor)return true;if(!active(actor))return false;
 if(has(actor.branchId)&&actor.isFullAdmin!==true&&text(actor.username).toLowerCase()!=='admin'&&!same(actor.branchId,clazz.branchId))return false;
 const R=permissions();return !R?.recordAllowed||R.recordAllowed(db,actor,{...clazz,classId:clazz.id,yearId:clazz.yearId||clazz.academicYearId||db.settings?.academicYearId},{module,dataType:'academic'});
}
function canCreate(db,actor,clazz){
 if(!actor||!actorAllowed(db,actor,clazz,'academic'))return false;
 const R=permissions();return !!(R?.can?.(db,actor,'academic','manageSettings')||R?.can?.(db,actor,'academic','configure'));
}
function yearClosed(db,yearId){const y=rows(db,'years').find(x=>same(x.id,yearId));return has(yearId)&&!!(portal()?.yearClosed?.(db,yearId)||y&&(y.closed===true||y.locked===true||y.archived===true||['closed','locked','archived','مقفل','مقفلة','مغلق'].includes(y.status)));}
function assertYearOpen(db,yearId){if(yearClosed(db,yearId))throw Error('السنة الدراسية مقفلة؛ لا يمكن إنشاء قيد أو شعبة فيها.');}
function accepts(db,clazz,wanted,scope){const e=effective(db,clazz,{scope,yearId:scope.yearId});return !e.conflict&&(wanted?e.gender===wanted||e.gender==='mixed'&&e.layout==='shared':e.gender==='mixed'&&e.layout==='shared');}
function sameGrade(a,b,scope){
 if(!inYear(b,scope.yearId)||!active(b))return false;
 const ao=orderOf(a,scope),bo=orderOf(b,scope),as=a.studyTypeId||scope.gradeMap.get(text(a.gradeLevelId))?.studyTypeId||'',bs=b.studyTypeId||scope.gradeMap.get(text(b.gradeLevelId))?.studyTypeId||'';
 return ao!==null&&ao===bo&&same(as,bs);
}
function targetBranch(scope,selected,layout,wanted){
 if(layout!=='buildings')return selected.branchId||'';
 const configured=scope.policy[wanted==='girls'?'girlsBranchId':'boysBranchId'];
 const matches=scope.branches.filter(b=>active(b)&&genderValue(b.gender)===wanted&&(!has(configured)||same(b.id,configured)));
 if(matches.length!==1){const field=wanted==='girls'?'girlsBranchId':'boysBranchId';throw Object.assign(Error('حدد فرع '+(wanted==='girls'?'البنات':'البنين')+' الفعال بوضوح في سياسة الطلاب — الحقل: genderPolicy404.'+field+'.'),{code:'GENDER_BRANCH_REQUIRED',table:'settings.schoolProfile',field:'genderPolicy404.'+field});}return matches[0].id;
}
function classesForStudent(db,reference,value,options={}){
 const scope=scopeFor(db,options),wanted=sex(value),gradeOrder=Number(options.gradeOrder??orderOf(reference,scope)),probe={...reference,gradeOrder,yearId:scope.yearId,academicYearId:scope.yearId,gender:'mixed'},e=effective(db,probe,{scope,yearId:scope.yearId});assertYearOpen(db,scope.yearId);
 if(!Number.isFinite(gradeOrder))return[];
 if(e.schoolGender!=='mixed'&&wanted&&wanted!==e.schoolGender)throw Error('جنس الطالب لا يطابق نظام الطلاب في إعدادات المدرسة.');
 if(!wanted&&(e.gender!=='mixed'||e.layout!=='shared'))throw Error('حدد جنس الطالب قبل توزيع الصف التالي حسب السياسة.');
 const branchId=targetBranch(scope,probe,e.layout,wanted),strictBranch=e.layout==='buildings'||has(reference.branchId)||scope.policy.version===1;
 return scope.classes.filter(c=>active(c)&&inYear(c,scope.yearId)&&orderOf(c,scope)===gradeOrder&&(!strictBranch||same(c.branchId||'',branchId))&&(!options.studyTypeId||same(c.studyTypeId||scope.gradeMap.get(text(c.gradeLevelId))?.studyTypeId,options.studyTypeId))&&accepts(db,c,wanted,scope)&&actorAllowed(db,options.actor,c)&&(typeof options.eligibleClass!=='function'||options.eligibleClass(c)===true));
}
const stableId=(prefix,...parts)=>prefix+'-'+parts.map(x=>encodeURIComponent(text(x)||'ALL')).join('-');
function planIntake(db,selectedId,value,options={}){
 // The old fourth argument was the actor itself; retain that call shape.
 if(options&&options.id&&!options.actor)options={actor:options};
 const scope=scopeFor(db,options),yearId=scope.yearId,selected=scope.classMap.get(text(selectedId)),wanted=sex(value),e=effective(db,selected,{scope,yearId});
 assertYearOpen(db,yearId);
 if(!selected||!active(selected)||!inYear(selected,yearId))throw Error('اختر فصلاً فعالاً في السنة الدراسية المطلوبة.');
 if(!actorAllowed(db,options.actor,selected))throw Error('الفصل خارج نطاق صلاحية الحساب.');
 if(e.schoolGender!=='mixed'&&wanted&&e.schoolGender!==wanted)throw Error('جنس الطالب لا يطابق نظام الطلاب في إعدادات المدرسة.');
 if(!wanted&&(e.gender!=='mixed'||e.layout!=='shared'))throw Error('حدد جنس الطالب قبل توزيعه حسب سياسة الطلاب.');
 const additions={classes:[],gradeLevels292:[],classCurricula:[]},at=options.at||new Date().toISOString(),eligible=c=>typeof options.eligibleClass!=='function'||options.eligibleClass(c)===true;
 const result=target=>({sourceClassId:selected.id,gender:value,yearId,target,additions,at,allowCreate:options.allowCreate===true});
 if(accepts(db,selected,wanted,scope)&&eligible(selected))return result(selected);
 const branchId=targetBranch(scope,selected,e.layout,wanted),possible=scope.classes.filter(c=>sameGrade(selected,c,scope)&&same(c.branchId||'',branchId)&&accepts(db,c,wanted,scope)&&eligible(c));
 const permitted=possible.filter(c=>actorAllowed(db,options.actor,c)),sameSection=permitted.filter(c=>same(text(c.section).trim(),text(selected.section).trim())),candidates=sameSection.length?sameSection:permitted;
 if(candidates.length===1)return result(candidates[0]);if(candidates.length>1)throw Error('يوجد أكثر من شعبة مناسبة؛ اختر شعبة '+(wanted==='girls'?'البنات':'البنين')+' بوضوح.');
 if(possible.length)throw Error('الشعبة المناسبة خارج نطاق صلاحية الحساب.');
 if(typeof options.eligibleClass==='function')throw Error('التسجيل غير مفتوح لهذا الصف أو الفرع؛ لا توجد شعبة مناسبة مفتوحة ضمن نطاق فترة التسجيل.');
 if(options.allowCreate!==true||scope.policy.autoCreateSections!==true||e.layout==='shared')throw Error('اختر شعبة '+(wanted==='girls'?'البنات':'البنين')+' المناسبة لهذا الصف؛ عرّف الشعبة أو فعّل تجهيز الشعب حسب السياسة.');
 const order=orderOf(selected,scope),sourceGrade=scope.gradeMap.get(text(selected.gradeLevelId)),studyTypeId=selected.studyTypeId||sourceGrade?.studyTypeId||'';
 if(order===null||!has(studyTypeId))throw Error('عرّف ترتيب الصف والمرحلة قبل تجهيز شعبة منفصلة.');
 const prototype={...selected,branchId,gender:wanted,yearId,academicYearId:yearId};
 if(!canCreate(db,options.actor,prototype))throw Error('إنشاء شعبة جديدة يحتاج صلاحية إعدادات أكاديمية في الفرع المستهدف.');
 const grades=scope.grades.filter(g=>active(g)&&inYear(g,yearId)&&same(g.branchId||'',branchId)&&same(g.studyTypeId,studyTypeId)&&Number(g.order??g.gradeOrder)===order);
 if(grades.length>1)throw Error('يوجد أكثر من تعريف للصف في الفرع المستهدف؛ راجع الهيكل الأكاديمي.');
 let grade=grades[0];
 if(!grade){
  const id=stableId('GRADE-GENDER404',yearId,studyTypeId,order,branchId);if(scope.gradeMap.has(id))throw Error('معرف الصف الجديد مرتبط بتعريف سابق؛ لم يتغير أي سجل.');
  grade={id,name:sourceGrade?.name||selected.gradeName||selected.name,yearId,branchId,studyTypeId,order,passMark:Number(sourceGrade?.passMark??db.settings?.passMark??50),maxFailedSubjects:Number(sourceGrade?.maxFailedSubjects||0),passRule:sourceGrade?.passRule||'allSubjects',active:true,status:'active',createdAt:at,updatedAt:at,createdBy:options.actor.id,updatedBy:options.actor.id};additions.gradeLevels292.push(grade);
 }
 const id=stableId('CLASS-GENDER404',yearId,studyTypeId,order,branchId,selected.section||'أ',wanted);if(scope.classMap.has(id))throw Error('معرف الشعبة الجديدة مرتبط بسجل سابق؛ لم يُعد استخدامه أو تغيير تاريخه.');
 const target={id,name:String(grade.name||selected.name)+' - '+String(selected.section||'أ')+' - '+(wanted==='girls'?'بنات':'بنين'),gradeName:grade.name,gradeLevelId:grade.id,gradeOrder:order,gradeKey:selected.gradeKey||'G'+order,studyTypeId,stage:selected.stage||studyTypeId,section:selected.section||'أ',yearId,academicYearId:yearId,branchId,gender:wanted,capacity:Number(selected.capacity)||35,roomId:'',room:'',active:true,status:'active',genderPolicySourceClassId404:selected.id,createdAt:at,updatedAt:at,createdBy:options.actor.id,updatedBy:options.actor.id};
 validateClass(db,target,{scope});additions.classes.push(target);
 const subjects=academic()?.subjectsForClass?.(db,selected.id,yearId)||[],sourceRows=new Map();for(const row of rows(db,'classCurricula').concat(rows(db,'classSubjects'),rows(db,'teacherClassAssignments'),rows(db,'teacherAssignments')))if(active(row)&&same(row.classId,selected.id)&&inYear(row,yearId)&&!sourceRows.has(text(row.subjectId)))sourceRows.set(text(row.subjectId),row);
 for(const subject of subjects){const row=sourceRows.get(text(subject.id)),cid=stableId('CUR-GENDER404',id,subject.id);if(rows(db,'classCurricula').some(x=>same(x.id,cid)))throw Error('معرف مادة الشعبة الجديدة مستخدم مسبقاً.');additions.classCurricula.push({id:cid,classId:id,subjectId:subject.id,yearId,academicYearId:yearId,branchId,weeklyPeriods:Math.min(60,Math.max(1,Number(row?.weeklyPeriods)||4)),active:true,createdAt:at,updatedAt:at,createdBy:options.actor.id});}
 return result(target);
}
function resolve(db,selectedId,value,options={}){return planIntake(db,selectedId,value,options).target.id;}
function applyIntakePlan(db,plan,actor){
 const verified=planIntake(db,plan.sourceClassId,plan.gender,{actor,yearId:plan.yearId,allowCreate:plan.allowCreate,at:plan.at});
 if(!same(verified.target.id,plan.target.id)||JSON.stringify(verified.additions)!==JSON.stringify(plan.additions))throw Error('تغيرت سياسة الطلاب أو الشعبة منذ المعاينة؛ أعد المعاينة قبل الحفظ.');
 if(!verified.additions.classes.length)return rows(db,'classes').find(c=>same(c.id,verified.target.id))||verified.target;
 const audit=[];for(const table of ['gradeLevels292','classes','classCurricula'])for(const row of verified.additions[table]){const id=stableId('ASTR-AUDIT-GENDER404',table,row.id);audit.push({id,operationId:id,action:table==='classes'?'addClass':table==='gradeLevels292'?'addGrade':'addCurriculum',entity:table,table,kind:'academicStructure292',recordId:text(row.id),userId:text(actor.id),at:verified.at,branchId:row.branchId||'',yearId:verified.yearId,before:null,after:clone(row)});}
 for(const table of ['gradeLevels292','classes','classCurricula'])if(verified.additions[table].length)db[table]=rows(db,table).concat(verified.additions[table]);
 db.v12=db.v12||{};db.v12.academicStructureAudit292=rows(db.v12,'academicStructureAudit292').concat(audit);db.v12.operationLedger=rows(db.v12,'operationLedger').concat(audit);
 return rows(db,'classes').find(c=>same(c.id,verified.target.id));
}
function validateClass(db,candidate,options={}){
 const scope=scopeFor(db,{...options,yearId:candidate.yearId||candidate.academicYearId||options.yearId}),e=effective(db,candidate,{scope,yearId:scope.yearId});
 if(e.conflict)throw Error('نوع الشعبة يتعارض مع سياسة المدرسة أو الفرع أو الصف.');
 const old=options.old,unchanged=old&&same(old.gender||'mixed',candidate.gender||'mixed')&&same(old.branchId||'',candidate.branchId||'')&&same(old.gradeLevelId??'',candidate.gradeLevelId??'')&&orderOf(old,scope)===orderOf(candidate,scope)&&same(old.studyTypeId??'',candidate.studyTypeId??'')&&same(old.yearId||old.academicYearId||'',candidate.yearId||candidate.academicYearId||'');
 if(!unchanged&&e.gender==='mixed'&&e.layout!=='shared')throw Error('اختر شعبة بنين أو بنات وفق سياسة فصل الطلاب.');
 if(old&&!unchanged&&e.gender!=='mixed'){
  const ids=new Set(rows(db,'enrollments').filter(r=>active(r)&&same(r.yearId,scope.yearId)&&same(r.classId,old.id)).map(r=>text(r.studentId)));
  if(rows(db,'students').some(s=>ids.has(text(s.id))&&sex(s.gender||s.sex)&&sex(s.gender||s.sex)!==e.gender))throw Error('الفصل يحتوي طلاباً من جنس آخر؛ لا تغير تعريفه قبل نقلهم بإجراء موثق.');
 }
 return candidate;
}
function validateProfile(db,input){
 const p={...input},old=profile(db).genderPolicy404||{},policy=p.genderPolicy404||{};
 if(!['mixed','boys','girls'].includes(p.educationGender)||!['shared','classes','separate'].includes(p.educationLayout306))throw Error('اختر نظام الطلاب وطريقة توزيعهم.');
 const branches=branchRows(db),rules=[],seen=new Set();
 for(const r of policy.rules||[]){
  const yearId=r?.yearId,branchId=r?.branchId||'',gradeOrder=r?.gradeOrder==null?null:Number(r.gradeOrder),mode=r?.mode;
  if(!has(yearId)||!rows(db,'years').some(y=>same(y.id,yearId))||!modes.includes(mode)||gradeOrder!==null&&(!Number.isInteger(gradeOrder)||gradeOrder<0||gradeOrder>30)||gradeOrder===null&&!has(branchId))throw Error('سياسة الصف أو الفرع غير صالحة.');
  const rule={yearId,branchId,gradeOrder,mode},key=JSON.stringify([text(yearId),text(branchId),gradeOrder]);if(seen.has(key))throw Error('سياسة الصف أو الفرع مكررة.');seen.add(key);
  const before=(old.rules||[]).find(x=>same(x.yearId,yearId)&&same(x.branchId||'',branchId)&&x.gradeOrder===gradeOrder);
  // JSONB may reorder object properties without changing a closed-year rule.
  // Its scope was matched above; only its mode can still differ.
  const changed=!before||before.mode!==mode;if(changed)assertYearOpen(db,yearId);
  if((changed||!yearClosed(db,yearId))&&has(branchId)&&!branches.some(b=>same(b.id,branchId)&&active(b)))throw Error('اختر فرعاً فعالاً لسياسة الطلاب.');
  if(!yearClosed(db,yearId)&&(mode==='boys'||mode==='girls')&&p.educationGender!=='mixed'&&mode!==p.educationGender)throw Error('سياسة الصف تتعارض مع نظام الطلاب في المدرسة.');rules.push(!changed&&yearClosed(db,yearId)?clone(before):rule);
 }
 for(const before of old.rules||[])if(!rules.some(r=>same(r.yearId,before.yearId)&&same(r.branchId||'',before.branchId||'')&&r.gradeOrder===before.gradeOrder))assertYearOpen(db,before.yearId);
 const route={boysBranchId:policy.boysBranchId||'',girlsBranchId:policy.girlsBranchId||''};for(const [key,gender]of [['boysBranchId','boys'],['girlsBranchId','girls']])if(has(route[key])&&!branches.some(b=>same(b.id,route[key])&&active(b)&&genderValue(b.gender)===gender))throw Error('فرع '+(gender==='girls'?'البنات':'البنين')+' يجب أن يكون فعالاً ومحدد الجنس.');
 p.genderPolicy404={version:1,autoCreateSections:policy.autoCreateSections===true,...route,rules};return p;
}
function sameCorrectionGrade526(source,target,scope){const a=scope.gradeMap.get(text(source.gradeLevelId)),b=scope.gradeMap.get(text(target.gradeLevelId));if(source.gradeLevelId&&target.gradeLevelId){if(!a||!b||!active(a)||!active(b)||!inYear(a,scope.yearId)||!inYear(b,scope.yearId))return false;if(same(source.gradeLevelId,target.gradeLevelId))return true;}const x=a?Number(a.order||a.gradeNumber):orderOf(source,scope),y=b?Number(b.order||b.gradeNumber):orderOf(target,scope);return x>0&&x===y&&same(source.studyTypeId||a?.studyTypeId,target.studyTypeId||b?.studyTypeId)&&same(source.stageId||a?.stageId,target.stageId||b?.stageId);}
function correctionTargets526(db,actor,studentId,value){
 const yearId=yearOf(db),student=rows(db,'students').find(s=>same(s.id,studentId)),enrollment=rows(db,'enrollments').find(e=>active(e)&&same(e.studentId,studentId)&&same(e.yearId||e.academicYearId,yearId)),source=rows(db,'classes').find(c=>same(c.id,enrollment?.classId));
 if(!source||!student)return[];const scope=readScope(db,{yearId}),wanted=sex(value);
 return rows(db,'classes').filter(target=>active(target)&&inYear(target,yearId)&&actorAllowed(db,actor,target)&&accepts(db,target,wanted,scope)&&sameCorrectionGrade526(source,target,scope));
}
function correctionImage526(student,enrollment){const pick=(row,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(row,k)).map(k=>[k,clone(row[k])]));return{student:pick(student,['id','gender','sex','classId','branchId']),enrollment:pick(enrollment,['id','studentId','yearId','academicYearId','classId','branchId'])};}
function correctStudent526(db,actor,input){
 const R=permissions(),role=text(actor?.role).replace(/[\s_-]/g,'').toLowerCase();
 if(!active(actor)||!has(actor.id)||!(R?.isSystemAdmin?.(actor)||actor.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(role)))throw Error('تصحيح الجنس والشعبة متاح لمدير المدرسة فقط.');
 const yearId=yearOf(db);if(input.yearId&&!same(input.yearId,yearId))throw Error('التصحيح للقيد الحالي فقط.');assertYearOpen(db,yearId);
 const student=rows(db,'students').find(s=>same(s.id,input.studentId)),enrollments=rows(db,'enrollments').filter(e=>active(e)&&same(e.studentId,input.studentId)&&same(e.yearId||e.academicYearId,yearId));
 if(!active(student)||enrollments.length!==1)throw Error('يلزم طالب نشط وقيد حالي واحد لتصحيح الجنس والشعبة.');
 if(input.expectedUpdatedAt!=null&&text(student.updatedAt)!==text(input.expectedUpdatedAt))throw Error('تغير ملف الطالب؛ افتحه من جديد قبل التصحيح.');
 const enrollment=enrollments[0],target=correctionTargets526(db,actor,student.id,input.gender).find(c=>same(c.id,input.classId)),wanted=sex(input.gender),reason=text(input.reason).trim();
 if(!wanted||!target)throw Error('اختر شعبة متاحة من الصف نفسه تطابق الجنس الصحيح.');if(reason.length<5||reason.length>1000)throw Error('اكتب سبب التصحيح من 5 إلى 1000 حرف.');
 if(!actorAllowed(db,actor,rows(db,'classes').find(c=>same(c.id,enrollment.classId))))throw Error('قيد الطالب خارج نطاق الحساب.');
 const branch526=rows(db,'branches').concat(rows(db.v12,'branches250')).find(b=>same(b.id,target.branchId));const capacities=[target.capacity,branch526?.classCapacity,db.settings?.classCapacity].map(Number).filter(v=>v>0),limit=capacities.length?Math.min(...capacities):0;
 if(limit&&rows(db,'enrollments').filter(e=>active(e)&&same(e.yearId||e.academicYearId,yearId)&&same(e.classId,target.id)&&!same(e.studentId,student.id)).length>=limit)throw Error('الشعبة المختارة ممتلئة؛ لم يتغير الجنس أو القيد.');
 const gender=wanted==='girls'?'female':'male';if(sex(student.gender||student.sex)===wanted&&same(enrollment.classId,target.id))throw Error('الجنس والشعبة مطابقان بالفعل.');
 const at=input.at||new Date().toISOString(),id=input.id||'SG526-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);if(!/^SG526-[A-Za-z0-9_-]{6,120}$/.test(id)||!Number.isFinite(Date.parse(at))||rows(db.v12,'operationLedger').some(a=>same(a.id,id)))throw Error('هوية تدقيق التصحيح غير صالحة أو مكررة.');
 const before=correctionImage526(student,enrollment),nextStudent={...student,gender,classId:target.id,branchId:target.branchId||'',updatedAt:at,updatedBy:actor.id},nextEnrollment={...enrollment,classId:target.id,branchId:target.branchId||'',updatedAt:at,updatedBy:actor.id};if(Object.hasOwn(student,'sex'))nextStudent.sex=gender;
 const audit={id,operationId:id,kind:'studentGender526',table:'students',recordId:student.id,studentId:student.id,yearId,action:'correctGenderAndEnrollment',userId:actor.id,userName:actor.name||actor.fullName||actor.username||'',at,reason,before,after:correctionImage526(nextStudent,nextEnrollment)};
 Object.assign(student,nextStudent);Object.assign(enrollment,nextEnrollment);db.v12=db.v12||{};db.v12.operationLedger=rows(db.v12,'operationLedger').slice();db.v12.operationLedger.push(audit);return audit;
}
return {correctionTargets526,correctStudent526,correctionImage526,resolve,sex,readScope,effective,classesForStudent,planIntake,applyIntakePlan,validateClass,validateProfile,actorAllowed};
});
