/* Read-only grade procurement scope. Quantities never merge different stock identities. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolPurchaseGrade415=api;})(typeof window==='undefined'?globalThis:window,function(root){'use strict';
const list=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>String(a??'')===String(b??''),active=r=>!!r&&r.active!==false&&!r.deletedAt&&!r.archived&&!r.archivedAt&&!['deleted','archived','cancelled','inactive'].includes(r.status);
const erp=()=>typeof module==='object'&&module.exports?require('./erp-core.js'):root.SchoolErpCore;
const permissions=()=>typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):root.SchoolRolePermissions292Core;
const gender=v=>/أنث|انث|بنت|بنات|female|girls/i.test(String(v||''))?'girls':/ذكر|ولد|بنين|male|boys/i.test(String(v||''))?'boys':'unknown';
function scope(d,actor){const y=d.settings?.academicYearId,R=permissions(),E=erp();if(!active(actor)||!E?.can(d,actor,'books','view'))throw Error('لا توجد صلاحية لعرض نطاق شراء الكتب.');return list(d,'classes').filter(c=>active(c)&&(!c.yearId&&!c.academicYearId||same(c.yearId||c.academicYearId,y))&&(!actor.branchId||actor.isFullAdmin===true||String(actor.username).toLowerCase()==='admin'||same(c.branchId,actor.branchId))&&(!R?.recordAllowed||R.recordAllowed(d,actor,{...c,classId:c.id,yearId:y},{module:'books',dataType:'academic'})));}
function key(d,c){return String(c.studyTypeId||list(d,'gradeLevels292').find(g=>same(g.id,c.gradeLevelId))?.studyTypeId||'')+'|'+erp().classOrder(d,c);}
function groups(d,actor){const by=new Map();for(const c of scope(d,actor)){const order=erp().classOrder(d,c);if(!order)continue;const id=key(d,c),g=by.get(id)||{id,order,name:c.gradeName||list(d,'gradeLevels292').find(g=>same(g.id,c.gradeLevelId))?.name||'الصف '+order,classes:[]};g.classes.push(c);by.set(id,g);}return [...by.values()].sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name,'ar'));}
function selection(d,actor,{grade='',classId='',sex='all'}={}){const all=scope(d,actor),classes=all.filter(c=>(!grade||key(d,c)===grade)&&(!classId||same(c.id,classId)));const ids=new Set(classes.map(c=>String(c.id))),enrollment=new Map(),year=d.settings?.academicYearId;
 for(const r of list(d,'enrollments'))if(active(r)&&same(r.yearId||r.academicYearId,year)){const k=String(r.studentId);if(!enrollment.has(k))enrollment.set(k,new Set());enrollment.get(k).add(String(r.classId));}
 const students=[],counts=new Map(classes.map(c=>[String(c.id),{boys:0,girls:0,unknown:0,total:0}]));let boys=0,girls=0,unknown=0;const seen=new Set();
 for(const s of list(d,'students')){if(!active(s)||seen.has(String(s.id)))continue;const recorded=enrollment.get(String(s.id)),candidate=recorded?[...recorded]:[String(s.classId||'')],eligible=candidate.filter(id=>ids.has(id));if(!eligible.length)continue;if(candidate.length>1)throw Error('للطالب '+(s.name||s.id)+' أكثر من قيد فعال في السنة؛ صحح القيد قبل اعتماد كميات الشراء.');const g=gender(s.gender||s.sex);if(sex!=='all'&&g!==sex)continue;seen.add(String(s.id));const c=counts.get(eligible[0]);c[g]++;c.total++;if(g==='boys')boys++;else if(g==='girls')girls++;else unknown++;students.push({student:s,classId:eligible[0],gender:g});}
 return{classes,students,counts,boys,girls,unknown,total:students.length};
}
function subjects(d,actor,options){const selected=selection(d,actor,options),ids=new Set(selected.classes.flatMap(c=>erp().curriculumBooks(d,c.id).map(b=>String(b.subjectId))));return list(d,'subjects').filter(s=>active(s)&&ids.has(String(s.id)));}
function lines(d,actor,options){const selected=selection(d,actor,options),per=Number(options.perStudent??1),cost=Number(options.unitCost);if(!Number.isInteger(per)||per<1||per>100||!Number.isFinite(cost)||cost<0)throw Error('حدد عدد نسخ صحيحاً لكل طالب وسعراً غير سالب.');if(!selected.total)throw Error('لا يوجد طلاب مطابقون لهذا الصف والجنس والشعبة.');const out=[];
 for(const c of selected.classes){const n=selected.counts.get(String(c.id)).total;if(!n)continue;const books=erp().curriculumBooks(d,c.id).filter(b=>same(b.subjectId,options.subjectId));if(books.length!==1)throw Error('الفصل '+c.name+' يحتاج عنوان كتاب واحداً واضحاً للمادة المختارة؛ لا تدمج طبعات أو أصنافاً مختلفة.');out.push({bookId:books[0].id,quantity:n*per,unitCost:cost,salePrice:null});}
 return{...selected,lines:out,copies:out.reduce((n,r)=>n+r.quantity,0)};
}
function allLines(d,actor,options={}){
 const manual=options.quantityMode==='manual',sex=options.sex||'all';
 const selected=manual?{classes:scope(d,actor).filter(c=>(!options.grade||key(d,c)===options.grade)&&(!options.classId||same(c.id,options.classId))&&(sex==='all'||gender(c.gender)==='unknown'||gender(c.gender)===sex))}:selection(d,actor,options);
 const per=Number(options.perStudent??1),out=new Map();
 if(!manual&&(!Number.isInteger(per)||per<1||per>100||!selected.total))throw Error('لا يوجد طلاب مطابقون أو عدد النسخ غير صالح.');
 for(const c of selected.classes){const count=manual?0:selected.counts.get(String(c.id)).total;if(!manual&&!count)continue;const books=erp().curriculumBooks(d,c.id),subjects=new Set();
  if(!manual&&!books.length)throw Error('لم تحدد كتب المنهج للفصل '+c.name);
  for(const book of books){const subject=String(book.subjectId||book.name);if(!manual&&subjects.has(subject))throw Error('توجد طبعات متعددة للمادة في الفصل '+c.name+'؛ اختر الطبعة قبل التعبئة.');subjects.add(subject);
   const id=String(book.id),existing=out.get(id);if(existing){if(!manual)existing.quantity+=count*per;continue;}
   out.set(id,{itemType:'book',bookId:book.id,quantity:manual?'':count*per,unitCost:Number(book.lastPurchasePrice)||0,salePrice:null});
  }
 }
 if(!out.size)throw Error('لم تحدد كتب المنهج للصف والشعب المختارة.');
 const result=[...out.values()];return{...selected,manualQuantities:manual,lines:result,copies:result.reduce((sum,row)=>sum+(Number(row.quantity)||0),0)};
}
return{allLines,scope,groups,selection,subjects,lines,gender};
});
