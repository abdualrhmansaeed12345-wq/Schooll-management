/* Notices originate in the explicit grade transaction, never in a database load. */
(function(w,d){'use strict';
const same=(a,b)=>String(a??'')===String(b??''),rows=(db,key)=>Array.isArray(db[key])?db[key]:[],clone=x=>JSON.parse(JSON.stringify(x));
const fields={practical:'العملي',assignments:'الواجبات',oral:'الشفهي',attendanceScore:'الحضور',assessment:'المحصلة',termExam:'اختبار نهاية الفصل',homework:'الواجبات القديمة',monitoring:'المتابعة القديمة',monthlyTest:'الاختبار الشهري القديم'};
let idSequence=0;function noticeId(){if(typeof w.crypto?.randomUUID==='function')return w.crypto.randomUUID();if(typeof w.crypto?.getRandomValues==='function'){const bytes=new Uint8Array(16);w.crypto.getRandomValues(bytes);return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');}return Date.now().toString(36)+'-'+(++idSequence).toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);}
function match(x,s){return ['classId','subjectId','yearId','term'].every(k=>same(x[k],s[k]))&&(!s.month||!x.month||same(x.month,s.month));}
function key(table,x){return [table,x.studentId,x.classId,x.subjectId,x.yearId,x.term,x.month||''].join('|');}
function capture(db,scope){const saved={db,scope,tables:{},notices:clone(db.v12?.notifications||[])};for(const table of ['grades','monthlyAssessments'])saved.tables[table]=clone(rows(db,table).filter(x=>match(x,scope)));return saved;}
function changes(db,before,actor){
 if(!actor||w.SchoolPortalCore?.role(actor)==='teacher')return [];
 const old=new Map();for(const [table,list]of Object.entries(before.tables))for(const g of list)old.set(key(table,g),g);
 const out=[];for(const table of ['grades','monthlyAssessments'])for(const g of rows(db,table).filter(x=>match(x,before.scope))){
  const prior=old.get(key(table,g));if(!prior)continue;
  const changed=Object.keys(fields).filter(k=>Number(prior[k]||0)!==Number(g[k]||0));if(!changed.length)continue;
  const staff=new Set(rows(db,'classSubjects').filter(a=>a.active!==false&&same(a.classId,g.classId)&&same(a.subjectId,g.subjectId)&&(!a.yearId||same(a.yearId,g.yearId))).map(a=>String(a.staffId||a.teacherId)));
  const recipients=rows(db,'users').filter(u=>u.active!==false&&!same(u.id,actor.id)&&w.SchoolPortalCore.role(u)==='teacher'&&staff.has(String(u.staffId||u.teacherId))).map(u=>String(u.id));if(!recipients.length)continue;
  const who=actor.fullName||actor.name||actor.username,pupil=rows(db,'students').find(s=>same(s.id,g.studentId)),subject=rows(db,'subjects').find(s=>same(s.id,g.subjectId)),values=changed.map(k=>fields[k]+': '+Number(prior[k]||0)+' ← '+Number(g[k]||0));
  out.push({id:'GRADE-EDIT-'+(g.id||g.studentId)+'-'+noticeId(),type:'admin_grade_edit',sourceType:'gradeEdit290',sourceId:g.id,gradeTable:table,studentId:g.studentId,classId:g.classId,subjectId:g.subjectId,yearId:g.yearId,term:g.term,month:g.month||'',beforeValues:Object.fromEntries(changed.map(k=>[k,Number(prior[k]||0)])),afterValues:Object.fromEntries(changed.map(k=>[k,Number(g[k]||0)])),title:'تم تعديل درجة الطالب '+(pupil?.fullName||pupil?.name||''),body:'قام '+who+' بتعديل درجة '+(pupil?.fullName||pupil?.name||'الطالب')+' في '+(subject?.name||'المادة')+' — '+g.term+'\n'+values.join('\n'),recipients,createdBy:actor.id,createdByName:who,createdAt:new Date().toISOString(),active:true,sound:true,route:'grades'});
 }
 return out;
}
function persist(reason,before){const db=w.db;if(db!==before.db)throw Error('تغيرت مساحة المدرسة قبل حفظ الدرجات.');const added=changes(db,before,w.currentUser);db.v12=db.v12||{};db.v12.notifications=rows(db.v12,'notifications').concat(added);
 try{if(typeof w.saveDb!=='function'||w.saveDb(reason)===false)throw Error('تعذر حفظ الدرجات على الجهاز. لم تُرسل إشعارات التعديل.');return true;}
 catch(error){for(const table of ['grades','monthlyAssessments'])db[table]=rows(db,table).filter(x=>!match(x,before.scope)).concat(before.tables[table]);db.v12.notifications=before.notices;w.toast?.(error.message);return false;}}
function search(input){const card=input.closest('#content')||d.getElementById('content'),text=w.SchoolWorkspaceCore.norm(input.value);for(const tr of card?.querySelectorAll('tbody tr')||[]){const name=w.SchoolWorkspaceCore.norm(Array.from(tr.children).slice(0,2).map(c=>c.textContent).join(' '));tr.hidden=!!text&&!name.includes(text);}}
w.SchoolGradeEvents290={capture,changes,persist,search};
})(window,document);
