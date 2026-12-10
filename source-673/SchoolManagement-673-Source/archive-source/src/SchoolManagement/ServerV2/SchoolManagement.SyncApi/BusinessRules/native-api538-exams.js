/* Exam schedule CRUD/publish domain validator. Trusted server source, not a client waiver. */
(function(root){'use strict';
const D=root.SchoolDelta250,C=root.SchoolExamGridCore;
const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const list=(o,k)=>Array.isArray(o?.[k])?o[k]:[],active=r=>r&&r.active!==false&&!r.deletedAt&&!r.archived;
const id=r=>String(r?.id??'');
const allowed=new Set(['id','yearId','academicYearId','classId','subjectId','date','start','end','room','roomId','supervisorId','term','notes','active','published','publishedAt','publishedBy','publishVersion','createdAt','createdBy','updatedAt','updatedBy','deletedAt','deletedBy']);
const editable=new Set(['classId','subjectId','date','start','end','room','roomId','supervisorId','term','notes','active','published','updatedAt','updatedBy']);
const publication=new Set(['published','publishedAt','publishedBy','publishVersion']);
const deleted=new Set(['active','deletedAt','deletedBy','published']);
const rows=(d,p)=>p==='v12.examSchedules'?list(d.v12,'examSchedules'):list(d,'examSchedules');
function identify(rows,label){const map=new Map();for(const r of rows){if(!r||typeof r!=='object'||!id(r)||map.has(id(r)))throw Error('معرف جدول الاختبارات مفقود أو مكرر في '+label);map.set(id(r),r);}return map;}
function stamp(s){return typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;}
function date(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;}
function time(s){return typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);}
function rowShape(x,r,old,mode){
 if(!r||!same(r.id,old?.id??r.id)||!/^[-\w]{1,110}$/.test(id(r)))throw Error('معرف الاختبار غير صالح أو تغير.');
 if(!old&&Object.keys(r).some(k=>!allowed.has(k)))throw Error('تعريف اختبار جديد يحتوي حقولًا غير معتمدة.');
 if(!date(r.date)||!time(r.start)||!time(r.end)||r.end<=r.start||!['الفصل الأول','الفصل الثاني'].includes(r.term))throw Error('تاريخ أو فترة جدول الاختبارات غير صالحة.');
 const y=x.before.settings?.academicYearId;
 if(!y||!same(r.yearId||r.academicYearId,y))throw Error('جدول الاختبارات لا يتبع السنة الحالية.');
 if((x.before.settings?.closedYearIds||[]).some(v=>same(v,y)))throw Error('لا يمكن تغيير اختبار في سنة مقفلة.');
 const classes=C.classes(x.before),clazz=classes.find(v=>same(v.id,r.classId));if(!clazz||!active(clazz))throw Error('فصل الاختبار غير نشط في السنة الحالية.');
 if(!C.subjects(x.before,r.classId).some(v=>same(v.id,r.subjectId)&&active(v)))throw Error('المادة غير مرتبطة بالفصل في السنة الحالية.');
 if(r.supervisorId&&!list(x.before,'staff').some(v=>same(v.id,r.supervisorId)&&active(v)))throw Error('المراقب غير موجود أو غير نشط.');
 if(r.roomId){const room=C.rooms(x.before,r.classId).find(v=>same(v.id,r.roomId));if(!room){if(!old||!same(old.roomId,r.roomId)||!same(old.classId,r.classId))throw Error('قاعة الاختبار غير معتمدة للفصل.');}else if(String(r.room||'')!==String(room.name||room.title||room.id))throw Error('اسم القاعة لا يطابق معرفها.');}
 if(r.notes!=null&&(typeof r.notes!=='string'||r.notes.length>1500))throw Error('ملاحظات الاختبار طويلة أو غير صحيحة.');
 if(old&&Object.keys(old).some(k=>!Object.hasOwn(r,k)&&!['updatedAt','updatedBy'].includes(k)))throw Error('التعديل يمحو جزءًا من بيانات الاختبار السابقة.');
 if(old&&(!D.equal(r.id,old.id)||!same(r.yearId||r.academicYearId,old.yearId||old.academicYearId)||!D.equal(r.createdAt,old.createdAt)||!D.equal(r.createdBy,old.createdBy)))throw Error('لا يمكن تغيير هوية أو مصدر تاريخ الاختبار.');
 if(!old&&(r.published===true||r.active===false||r.deletedAt))throw Error('يجب حفظ موعد الاختبار مسودة قبل نشره.');
 if(!old&&(!stamp(r.createdAt)||!same(r.createdBy,x.actor.id)))throw Error('إنشاء موعد الاختبار يتطلب هوية المنفذ وتوقيته.');
 if(old&&mode==='edit'&&!D.equal(old.active,r.active))throw Error('إلغاء نشاط الاختبار يتطلب إجراء الحذف الموثق.');
 if(mode==='publish'&&(!r.publishedAt||!stamp(r.publishedAt)||!same(r.publishedBy,x.actor.id)))throw Error('توثيق نشر جدول الاختبارات لا يطابق الحساب.');
 if(mode==='delete'&&(!stamp(r.deletedAt)||!same(r.deletedBy,x.actor.id)||r.published===true||r.active!==false))throw Error('حذف الاختبار يحتاج هوية المنفذ وإلغاء النشر.');
 if(old){const permitted=mode==='publish'?publication:mode==='delete'?deleted:editable;for(const k of new Set([...Object.keys(old),...Object.keys(r)]))if(!D.equal(old[k],r[k])&&!permitted.has(k))throw Error('تعديل '+k+' خارج نطاق عملية '+mode+' للاختبار.');}
}
function verify(x){
 const paths=(x.changes||[]).filter(c=>Array.isArray(c.path)&&(c.path[0]==='examSchedules'||c.path[0]==='v12'&&c.path[1]==='examSchedules'));
 if(!paths.length)return false;
 const proper=paths.filter(c=>!(c.beforeExists===false&&c.afterExists===true&&Array.isArray(c.after)&&c.after.length===0&&c.path.length===(c.path[0]==='v12'?2:1)));
 if(proper.length>150)throw Error('عدد تعديلات الاختبارات في دفعة واحدة كبير؛ احفظ دفعات أصغر.');
 for(const c of proper){const prefix=c.path[0]==='v12'?2:1,part=c.path[prefix];if(!part||typeof part!=='object'||!id(part)||c.path.length>prefix+2)throw Error('تعديل جدول الاختبارات يجب أن يحدد سجل الاختبار نفسه.');if(c.path.length===prefix+2&&c.path[prefix+1]==='id')throw Error('لا يمكن تغيير معرف الاختبار.');}
 const beforeN=identify(rows(x.before,'v12.examSchedules'),'v12'),afterN=identify(rows(x.after,'v12.examSchedules'),'v12'),beforeT=identify(rows(x.before,'examSchedules'),'legacy'),afterT=identify(rows(x.after,'examSchedules'),'legacy');
 const touched=new Set([...beforeN.keys(),...afterN.keys()].filter(key=>!D.equal(beforeN.get(key),afterN.get(key))));
 const moved=new Set([...beforeT.keys(),...afterT.keys()].filter(key=>!D.equal(beforeT.get(key),afterT.get(key))));
 if(touched.size+moved.size>150)throw Error('جدول الاختبارات كبير جدًا في عملية واحدة.');
 let edits=0;
 for(const key of moved){const old=beforeT.get(key),next=afterT.get(key);if(next){if(!old||!D.equal(old,next))throw Error('تعريف الاختبارات القديم لا يدعم التعديل المباشر؛ استخدم نموذج الاختبارات الجديد.');continue;}
  const replacement=afterN.get(key);if(!old||!replacement||!same(old.id,replacement.id))throw Error('نقل سجل الاختبار القديم يحتاج سجلًا معتمدًا في المسار الجديد.');}
 for(const key of touched){const old=beforeN.get(key)||beforeT.get(key),next=afterN.get(key);if(!next)throw Error('حذف جدول الاختبارات يجب أن يكون حذفًا منطقيًا قابلًا للمراجعة.');
  let action;
  if(!old)action='add';
  else if(next.deletedAt&&!old.deletedAt)action='delete';
  else if(next.published===true&&old.published!==true)action='publish';
  else action='edit';
  if(old?.deletedAt)throw Error('لا يمكن إعادة تنشيط اختبار محذوف من دون عملية استعادة موثقة.');
  if(!C.can(x.before,x.actor,action==='publish'?'edit':action))throw Error('ليست لديك صلاحية '+action+' جدول الاختبارات.');
  rowShape(x,next,old,action);
  if(action==='edit'&&old?.published===true&&next.published!==false)throw Error('تعديل اختبار منشور يتطلب إلغاء نشر نسخته القديمة.');
  edits++;
 }
 const out=C.records(x.after),byDay=new Map();for(const row of out){if(!byDay.has(row.date))byDay.set(row.date,[]);byDay.get(row.date).push(row);}
 for(const r of out.filter(r=>touched.has(id(r))&&active(r))){for(const q of byDay.get(r.date)||[]){if(q===r||r.start>=q.end||r.end<=q.start)continue;
  if(same(r.classId,q.classId))throw Error('تعارض وقت الاختبار داخل الفصل.');
  if(r.supervisorId&&same(r.supervisorId,q.supervisorId))throw Error('المراقب له اختباران في الوقت نفسه.');
  if(r.roomId&&same(r.roomId,q.roomId)||r.room&&!r.roomId&&q.room===r.room)throw Error('قاعة الاختبار مستخدمة في نفس الوقت.');
 }}
 return edits>0;
}
function validateSeats(x){
 const paths=(x.changes||[]).filter(c=>c.path?.[0]==='examSeats'&&!(c.path.length===1&&c.beforeExists===false&&Array.isArray(c.after)&&!c.after.length));
 if(!paths.length)return;
 const d=x.before,u=x.actor,E=root.SchoolErpCore,y=d.settings?.academicYearId;
 if(!C.can(d,u,'edit')||root.SchoolPortalCore.yearClosed(d,y)||root.SchoolPortalCore.yearClosed(x.after,y))throw Error('توزيع الجلوس يحتاج صلاحية الاختبارات وسنة مفتوحة.');
 const keys=new Set();
 for(const c of paths){if(c.path.length<2||c.path.length>3||!id(c.path[1]))throw Error('حدد سجل رقم الجلوس.');keys.add(id(c.path[1]));}
 const prior=identify(list(d,'examSeats'),'examSeats'),next=identify(list(x.after,'examSeats'),'examSeats'),used=new Map(),assigned=new Map(),classes=new Map(C.classes(d).map(c=>[id(c),c])),rosters=new Map();
 for(const r of next.values()){if(!same(r.yearId,y))continue;const pupil=JSON.stringify([r.exam,String(r.studentId)]);if(assigned.has(pupil)&&(keys.has(id(r))||keys.has(assigned.get(pupil))))throw Error('للطالب أكثر من رقم جلوس في الاختبار نفسه.');assigned.set(pupil,id(r));const k=JSON.stringify([r.exam,String(r.number)]);if(used.has(k)&&(keys.has(id(r))||keys.has(used.get(k))))throw Error('رقم الجلوس مستخدم في الاختبار.');used.set(k,id(r));}
 for(const key of keys){
  const r=next.get(key),old=prior.get(key),clazz=classes.get(String(r?.classId));
  if(!r||!clazz||!same(r.yearId,y)||typeof r.exam!=='string'||!r.exam.trim()||r.exam.length>120||typeof r.number!=='string'||!/^.{0,32}[0-9]+$/u.test(r.number)||r.number.length>48||!stamp(r.updatedAt)&&!(old&&old.updatedAt===r.updatedAt)||!old&&key!=='SEAT-'+y+'-'+encodeURIComponent(r.exam)+'-'+r.studentId)throw Error('بيانات رقم الجلوس أو الفصل غير صالحة.');
  if([...new Set([...Object.keys(r),...Object.keys(old||{})])].some(k=>!['id','yearId','exam','studentId','classId','number','updatedAt'].includes(k)&&(!old||!Object.hasOwn(old,k)||!Object.hasOwn(r,k)||!D.operationEqual(old[k],r[k])))||old&&(!same(old.yearId,y)||!same(old.studentId,r.studentId)||old.exam!==r.exam))throw Error('لا يمكن تغيير هوية سجل الجلوس.');
  if(!root.SchoolRolePermissions292Core.recordAllowed(d,u,{...r,branchId:clazz.branchId},{module:'academic',dataType:'academic'})||u.branchId&&!u.isFullAdmin&&!same(u.branchId,clazz.branchId))throw Error('فصل الجلوس خارج نطاق الحساب.');
  if(!rosters.has(id(clazz)))rosters.set(id(clazz),new Set(E.enrolled(d,clazz.id,y).map(id)));
  if(!rosters.get(id(clazz)).has(String(r.studentId)))throw Error('الطالب غير مقيد في فصل الجلوس.');
 }
}
root.SchoolNativeExams538={validate:verify,validateSeats};
})(globalThis);
