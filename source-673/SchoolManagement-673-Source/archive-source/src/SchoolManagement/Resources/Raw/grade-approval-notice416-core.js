/* Pure post-validation notification planning. Never grants permission or approves a grade. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolGradeNotice416=api;})(typeof window!=='undefined'?window:globalThis,function(){
'use strict';
const str=v=>String(v??''),rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],validAt=v=>!!v&&Number.isFinite(Date.parse(v));
function key(row,action='approve'){
 if(!row||!['approve','publish','start_review','return'].includes(action))return '';
 if(action==='approve'&&row.approvalSource==='manager_import387')return '';
 if(row.teacherRequestId424)return JSON.stringify([action==='approve'?'approval424':action+'Request444',row.teacherRequestId424,row.by,row.yearId].map(str));
 if(action==='publish')return row.publishedBatchId336?JSON.stringify(['publication427',row.publishedBatchId336,row.by,row.yearId,row.classId,row.term].map(str)):'';
 if(!row.submittedBatchId336&&!row.teacherBatchId336)return '';
 return JSON.stringify([action==='approve'?'approval416':action+'Batch444',row.submittedBatchId336||row.teacherBatchId336,row.by,row.yearId,row.classId,row.term,row.mode,row.mode==='monthly'?row.month||'':''].map(str));
}
function plan(database,touched,actor,action='approve'){
 const targets=new Map();for(const row of touched||[]){const k=key(row,action);if(k)targets.set(k,{row,cycles:[]});}
 if(!targets.size)return [];
 for(const row of rows(database.v12,'gradeSubmissions')){const group=targets.get(key(row,action));if(group&&!row.deletedAt&&row.active!==false)group.cycles.push(row);}
 const notices=rows(database.v12,'notifications'),existing=new Map(notices.map(n=>[str(n.id),n])),classes=new Map(rows(database,'classes').map(c=>[str(c.id),c])),result=[];
 for(const [groupKey,group]of targets){
  const row=group.row,cycles=group.cycles,expected=row.teacherRequestCount424;
  if(str(row.by)===str(actor.id)&&action!=='return')continue;
  // The request may arrive or change in several packets. A partition is never a complete request.
  if(!cycles.length||row.teacherRequestId424&&(!Number.isInteger(expected)||expected<1||expected>10000||cycles.length!==expected||cycles.some(r=>r.teacherRequestCount424!==expected)))continue;
  if(action==='publish'&&cycles.some(r=>r.status!=='published'||r.published!==true||!validAt(r.publishedAt)))continue;
  if(['approve','publish'].includes(action)&&cycles.some(r=>!['approved','published'].includes(r.status)||!validAt(r.approvedAt)))continue;
  if(action==='start_review'&&cycles.some(r=>r.status==='submitted'||!validAt(r.reviewedAt)&&!validAt(r.returnedAt)))continue;
  const affected=action==='return'?cycles.filter(r=>r.status==='returned'&&validAt(r.returnedAt)):cycles;if(!affected.length)continue;
  const id=({publish:'GRADE-PUBLISHED427-',approve:'GRADE-APPROVED416-',start_review:'GRADE-REVIEW444-',return:'GRADE-RETURNED444-'})[action]+encodeURIComponent(groupKey),previous=existing.get(id);
  if(previous&&action!=='return')continue;
  // Historical notices stay intact. Do not append another teacher notice for an already announced request.
  if(!previous&&row.teacherRequestId424&&notices.some(n=>n.type==='grade_workflow'&&n.workflowAction326===action&&str(n.teacherRequestId424)===str(row.teacherRequestId424)&&str(n.yearId)===str(row.yearId)&&n.public===false&&Array.isArray(n.recipients)&&n.recipients.length===1&&str(n.recipients[0])===str(row.by)))continue;
  const uniform=field=>new Set(cycles.map(r=>str(r[field]))).size===1?row[field]??'':'',classId=uniform('classId'),term=uniform('term'),mode=uniform('mode'),month=mode==='monthly'?uniform('month'):'',students=new Set(affected.map(r=>str(r.studentId)).filter(Boolean)),className=str(classes.get(str(classId))?.name||classId);
  const field=({publish:'publishedAt',approve:'approvedAt',start_review:'reviewedAt',return:'returnedAt'})[action],at=affected.map(r=>str(r[field]||r.returnedAt)).filter(validAt).sort().at(-1),source=row.teacherRequestId424||(action==='publish'?row.publishedBatchId336:row.submittedBatchId336||row.teacherBatchId336);
  const title=({publish:row.teacherRequestId424?'تم نشر طلب درجات المعلم':'تم نشر درجات طلاب '+className,approve:row.teacherRequestId424?'تم اعتماد طلب تدقيق الدرجات':'تم اعتماد درجات طلاب '+className,start_review:'بدأ تدقيق طلب الدرجات',return:'أُعيدت درجات من طلب التدقيق للمعلم'})[action];
  const body=title+(month?' لشهر '+month:term?' — '+str(term):'')+' — عدد الطلاب: '+students.size+'، عدد الدرجات: '+affected.length+(action==='approve'?'؛ بانتظار النشر.':action==='return'?'؛ افتح الطلب لعرض أسباب الإعادة.':'.');
  result.push({...previous,id,title,body,message:body,recipients:[row.by],public:false,active:true,type:'grade_workflow',sourceType:'gradeSubmissions',sourceId:source,targetRoute:'workflowApprovalsV121',route:'workflowApprovalsV121',yearId:row.yearId,classId,term,mode,month,createdAt:previous?.createdAt||at,...(action==='return'?{updatedAt:at}:{}),createdBy:previous?.createdBy||actor.id,workflowAction326:action,gradeBatchId336:source,teacherRequestId424:row.teacherRequestId424||'',gradeCount336:affected.length,studentCount416:students.size,...(action==='publish'?{gradePublication427:true}:action==='approve'?{gradeApproval416:true}:{gradeRequestNotice444:true})});
 }
 return result;
}
return {key,plan};
});
