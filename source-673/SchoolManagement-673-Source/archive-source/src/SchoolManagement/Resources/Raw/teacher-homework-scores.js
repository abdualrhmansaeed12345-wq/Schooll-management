(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SchoolTeacherHomeworkScores=api;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
  const rows=(db,key)=>Array.isArray(db?.[key])?db[key]:[];
  const gradeCore=()=>typeof module==='object'&&module.exports?require('./grade-policy-core.js'):globalThis.SchoolGradePolicyCore;
  const validNumber=value=>Number.isFinite(Number(value))&&Number(value)>=0;
  function policy(db,homework){
    const settings=db?.settings||{};
    const assessment=gradeCore()?.policy(db,homework?.yearId??settings.academicYearId,homework?{...homework,term:term(db,homework)}:{}),annual=assessment?.homeworkCalculation;
    const source=assessment?.monthlyComponents.find(x=>x.source326==='homework')?.source326
 ||assessment?.monthlyComponents.find(x=>['assignments','homework'].includes(x.key))?.source326;
 const mode=source==='manual'?'manual':source==='homework'?'proportional':annual?.mode||(settings.homeworkScoringMode==='on_receipt'?'on_receipt':'manual');
    const max=Number(mode==='proportional'?(homework?.maxScore??settings.homeworkMax??10):(settings.homeworkMax??10));
    const points=Number(annual?.points??settings.homeworkPointsPerSubmission??1);
    return {mode,max:mode==='proportional'?max:(validNumber(max)?max:10),points:validNumber(points)?points:1};
  }
  function term(db,homework){
    if(['الفصل الأول','الفصل الثاني'].includes(homework?.term))return homework.term;
    const date=String(homework?.dueDate||homework?.date||'').slice(0,10),s=db?.settings||{};
    if(date&&s.term2Start&&date>=s.term2Start&&(!s.term2End||date<=s.term2End))return 'الفصل الثاني';
    if(date&&s.term1Start&&date>=s.term1Start&&(!s.term1End||date<=s.term1End))return 'الفصل الأول';
    return s.activeTerm==='الفصل الثاني'?'الفصل الثاني':'الفصل الأول';
  }
  function scope(db,homework){return {yearId:homework.yearId||db?.settings?.academicYearId,classId:homework.classId,subjectId:homework.subjectId,term:term(db,homework),month:String(homework.dueDate||homework.date||'').slice(0,7)};}
  function score(db,homework,submission){
    const p=policy(db,homework);
    if(!submission?.received)return 0;
    if(p.mode==='proportional'){
      const value=gradeCore().num(submission.score);
      if(value===null){if(submission.score!=null&&String(submission.score).trim()!=='')throw Error('درجة الواجب خارج الحد المسموح.');return null;}
      if(!['number','string'].includes(typeof submission.score))throw Error('درجة الواجب خارج الحد المسموح.');
      if(!validNumber(p.max)||p.max<=0||p.max>1000||value<0||value>p.max)throw Error('درجة الواجب خارج الحد المسموح.');
      return value;
    }
    const value=submission.score==null?0:Number(submission.score);
    if(!validNumber(value)||value>p.max)throw Error('درجة الواجب خارج الحد المسموح.');
    return value;
  }
  function aggregate(db,studentId,area){
    if(policy(db,area).mode==='proportional')return evidence(db,studentId,area).score;
    let total=0;
    for(const submission of rows(db,'homeworkSubmissions')){
      if(!same(submission.studentId,studentId)||!same(submission.yearId,area.yearId))continue;
      const homework=rows(db,'homeworks').find(h=>same(h.id,submission.homeworkId)||same(h.clientId,submission.homeworkId));
      if(!homework||homework.deletedAt||homework.active===false)continue;
      const hs=scope(db,homework);
      if(!same(hs.classId,area.classId)||!same(hs.subjectId,area.subjectId)||hs.term!==area.term||area.month&&hs.month!==area.month)continue;
      total+=score(db,homework,submission);
    }
    return Math.min(policy(db).max,Math.round(total*100)/100);
  }
  function evidenceIndex326(db,area){
    const P=gradeCore(),assigned=new Map(),aliases=new Map(),submissions=new Map();
    for(const hw of rows(db,'homeworks')){
      if(!P.active(hw)||!same(hw.yearId||db.settings?.academicYearId,area.yearId)||!same(hw.classId,area.classId)||!same(hw.subjectId,area.subjectId))continue;
      const hs=scope(db,hw);if(hs.term!==area.term||area.month&&hs.month!==area.month)continue;
      const key=String(hw.id??hw.clientId);assigned.set(key,hw);if(hw.id!=null)aliases.set(String(hw.id),key);if(hw.clientId!=null)aliases.set(String(hw.clientId),key);
    }
    for(const row of rows(db,'homeworkSubmissions')){
      if(!same(row.yearId,area.yearId)||!P.active(row))continue;
      const hw=aliases.get(String(row.homeworkId));if(hw===undefined)continue;
      const key=String(row.studentId)+'|'+hw,prior=submissions.get(key);
      if(!prior||String(row.updatedAt||'')>String(prior.updatedAt||''))submissions.set(key,row);
    }
    return {assigned,submissions};
  }
  function evidence(db,studentId,area,targetField,cached){
    const P=gradeCore(),assessment=P.policy(db,area.yearId,area),field=targetField||assessment.monthlyComponents.find(x=>x.source326==='homework'||x.key==='assignments'||x.key==='homework'),missing=[];
    const {assigned,submissions}=cached||evidenceIndex326(db,area);let earned=0,maximum=0,graded=0;
    for(const [id,hw] of assigned){
      const limit=policy(db,hw).max;if(!Number.isFinite(limit)||limit<=0||limit>1000)throw Error('الدرجة الكبرى للواجب غير صالحة.');maximum+=limit;
      const submission=submissions.get(String(studentId)+'|'+id),value=submission?.received===true?P.num(submission.score):null;
      if(value===null){if(submission?.received===true&&submission.score!=null&&String(submission.score).trim()!=='')throw Error('درجة الواجب خارج الحد المسموح.');missing.push(String(hw.id??hw.clientId));continue;}
      if(!['number','string'].includes(typeof submission.score)||value<0||value>limit)throw Error('درجة الواجب خارج الحد المسموح.');
      earned+=value;graded++;
    }
    const complete=!!field&&assigned.size>0&&!missing.length;
    return {earned:P.round(earned),maximum:P.round(maximum),assigned:assigned.size,graded,missing,complete,score:complete?P.round(earned/maximum*field.max):null};
  }
  function applyModern326(db,studentId,homework,area,assessment){
    const P=gradeCore(),fields=assessment.monthlyComponents.filter(f=>P.componentSource326(db,area,f)==='homework');
    if(!fields.length||!/^\d{4}-(0[1-9]|1[0-2])$/.test(area.month))return [];
    const key='monthlyAssessments',source=rows(db,key),old=source.find(x=>same(x.studentId,studentId)&&same(x.classId,area.classId)&&same(x.subjectId,area.subjectId)&&same(x.yearId,area.yearId)&&x.term===area.term&&x.month===area.month);
    if(P.automaticFrozen(db,{...old,...area,studentId},'monthly'))return [];
    const cache=evidenceIndex326(db,area),next={...old,...area,studentId};let useful=false;
    for(const field of fields){
      const details=evidence(db,studentId,area,field,cache);next[field.key]=details.score;
      useful=useful||details.complete;next.homeworkSource='proportional';next.homeworkEvidence=details;
      if(['assignments','homework'].includes(field.key)){next.homework=details.score;next.homeworkBaseline=0;next.homeworkAssignmentScore=details.score;}
    }
    if(!old&&!useful)return [];
    next.total=P.monthlyTotal(next,assessment);
    if(old&&Object.keys(next).every(k=>JSON.stringify(next[k])===JSON.stringify(old[k])))return [];
    next.id=old?.id||'HWG-monthly-'+[studentId,area.yearId,area.classId,area.subjectId,area.term,area.month].join('-');
    next.staffId=old?.staffId||homework.staffId||homework.teacherId||'';next.updatedAt=new Date().toISOString();
    if(old)Object.assign(old,next);else {db[key]=source;source.push(next);}
    return [{mode:'monthly',...next}];
  }
  function apply(db,studentId,homework){
    const area=scope(db,homework),now=new Date().toISOString(),changed=[];
    const P=gradeCore(),assessment=P?.policy?.(db,area.yearId,area),assignmentField=assessment?.monthlyComponents.find(x=>x.key==='assignments'||x.key==='homework');
    if(assessment?.strictWorkflow&&policy(db,area).mode==='proportional')return applyModern326(db,studentId,homework,area,assessment);
    if(assessment?.strictWorkflow&&(policy(db,area).mode==='manual'||!assignmentField))return changed;
    for(const [key,mode] of [['monthlyAssessments','monthly'],['grades','term']]){
      if(mode==='monthly'&&!/^\d{4}-\d{2}$/.test(area.month))continue;
      if(assessment?.strictWorkflow&&mode==='term')continue;
      db[key]=rows(db,key);
      let row=db[key].find(x=>same(x.studentId,studentId)&&same(x.classId,area.classId)&&same(x.subjectId,area.subjectId)&&same(x.yearId,area.yearId)&&x.term===area.term&&(mode!=='monthly'||x.month===area.month));
      if(P?.automaticFrozen?.(db,{...row,...area,studentId},mode))continue;
      const proportional=policy(db,area).mode==='proportional',details=proportional?evidence(db,studentId,{...area,month:mode==='monthly'?area.month:''}):null;
      const assignmentScore=proportional?details.score:aggregate(db,studentId,{...area,month:mode==='monthly'?area.month:''}),baseline=proportional?0:Number(row?.homeworkBaseline??row?.[assignmentField?.key]??row?.homework??0),next=proportional?assignmentScore:Math.max(0,Math.min(assignmentField?.max??policy(db).max,Math.round((baseline+assignmentScore)*100)/100));
      if(!row&&(next===null||!next)||row&&(proportional?row.homeworkSource==='proportional'&&row.homework===next&&JSON.stringify(row.homeworkEvidence)===JSON.stringify(details):Number(row.homework||0)===next))continue;
      if(!row){row={id:'HWG-'+mode+'-'+[studentId,area.yearId,area.classId,area.subjectId,area.term,mode==='monthly'?area.month:''].join('-'),studentId,classId:area.classId,subjectId:area.subjectId,yearId:area.yearId,term:area.term,staffId:homework.staffId||homework.teacherId||'',...(mode==='monthly'?{month:area.month}:{})};db[key].push(row);}
      row.homework=next;row.homeworkBaseline=baseline;row.homeworkAssignmentScore=assignmentScore;
      if(proportional){row.homeworkSource='proportional';row.homeworkEvidence=details;}
      if(assessment?.strictWorkflow){row[assignmentField.key]=next;row.total=P.monthlyTotal(row,assessment);}
      else row.total=['homework','monitoring','attendanceScore','monthlyTest',...(mode==='term'?['termExam']:[])].reduce((sum,field)=>sum+(Number(row[field])||0),0);
      row.updatedAt=now;changed.push({mode,...row});
    }
    return changed;
  }
  function refreshSource(db,homework){
    if(policy(db,homework).mode!=='proportional')return [];
    const area=scope(db,homework),students=new Set(rows(db,'monthlyAssessments').filter(x=>same(x.yearId,area.yearId)&&same(x.classId,area.classId)&&same(x.subjectId,area.subjectId)).map(x=>String(x.studentId))),changed=[];
    for(const studentId of students)changed.push(...apply(db,studentId,homework));
    return changed;
  }
  return {policy,term,scope,score,aggregate,evidenceIndex326,evidence,apply,refreshSource};
});
