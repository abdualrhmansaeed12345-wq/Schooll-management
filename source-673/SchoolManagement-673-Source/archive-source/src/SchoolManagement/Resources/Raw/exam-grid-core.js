(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolExamGridCore=api;})(typeof window!=='undefined'?window:globalThis,function(root){
'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),active=x=>!!x&&x.active!==false&&x.deleted!==true&&!x.deletedAt&&!x.archived&&!['archived','deleted','stopped','مؤرشف','محذوف','موقوف'].includes(String(x.status||'').toLowerCase()),year=d=>d.settings?.academicYearId||'',current=(d,x)=>[x.yearId,x.academicYearId].filter(v=>v!=null&&v!=='').every(v=>same(v,year(d)));
const academic=()=>typeof module==='object'&&module.exports?require('./academic-core.js'):root.SchoolAcademicCore;
function classes(d){return academic().classes(d,year(d)).filter(c=>active(c)&&current(d,c));}
function subjects(d,classId){return academic().subjectsForClass(d,classId,year(d));}
function rooms(d,classId){
 const clazz=classes(d).find(c=>same(c.id,classId));if(!clazz)return [];
 return rows(d,'schoolRooms').filter(room=>{if(!active(room)||!current(d,room))return false;const floor=rows(d,'schoolFloors').find(x=>same(x.id,room.floorId));if(floor&&!active(floor))return false;const branch=room.branchId||floor?.branchId||'';return !branch||same(branch,clazz.branchId);});
}
function selectedRoom(d,input,old){
 const available=rooms(d,input.classId),roomId=input.roomId??old?.roomId??'',name=String(input.room||'').trim();
 if(roomId!==''&&roomId!=null){const room=available.find(r=>same(r.id,roomId));if(room)return {roomId:room.id,room:String(room.name||room.title||room.id).slice(0,100)};
  if(old&&same(old.classId,input.classId)&&same(old.roomId,roomId))return {roomId:old.roomId,room:String(old.room||'')};
  throw Error('القاعة المحددة غير متاحة لهذا الفصل؛ اختر من القاعات المعرفة في النظام.');
 }
 if(!name)return {roomId:'',room:''};
 const matching=available.filter(r=>String(r.name||r.title||'').trim()===name);if(matching.length===1)return {roomId:matching[0].id,room:name};
 if(old&&same(old.classId,input.classId)&&!old.roomId&&String(old.room||'').trim()===name)return {roomId:'',room:name};
 throw Error('اختر القاعة من القاعات المعرفة في النظام.');
}
const admin=u=>!!u&&u.active!==false&&(u.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(String(u.role).replace(/[\s_-]/g,'').toLowerCase()));
function can(d,u,action='view',record){
 const rolesCore=typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):root.SchoolRolePermissions292Core;
 if(!u||u.disabled||u.deletedAt||u.active===false||u.accountStatus==='disabled'||rolesCore?.activeUser&&!rolesCore.activeUser(u))return false;
 if(rolesCore?.template(d,u.role,true))return rolesCore.can(d,u,'academic',action,record?{record}:undefined);
 if(admin(u))return true;if(!u||u.active===false)return false;const roles=['controller','viceprincipal'];if(!roles.includes(String(u.role).toLowerCase()))return false;const permission=u.officePermissions?.academic||{};return permission.view!==false&&(action==='view'||permission[action]===true);}
function validateDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(String(s))&&!Number.isNaN(Date.parse(s+'T12:00:00'))&&new Date(s+'T12:00:00').toISOString().slice(0,10)===s;}
function records(d){const out=[],seen=new Set();for(const x of rows(d.v12,'examSchedules').concat(rows(d,'examSchedules'))){const key=String(x.id);if(!current(d,x)||seen.has(key))continue;seen.add(key);if(active(x))out.push(x);}return out;}
function save(d,u,input){academic().requireOpenYear(d);const old=records(d).find(x=>same(x.id,input.id));if(!can(d,u,old?'edit':'add',classes(d).find(row=>same(row.id,input.classId)))||old&&!can(d,u,'edit',classes(d).find(row=>same(row.id,old.classId))))throw Error('لا توجد صلاحية لإضافة أو تعديل الاختبارات.');if(input.id&&!old)throw Error('الاختبار غير موجود أو خارج السنة الحالية.');const date=String(input.date||''),start=String(input.start||''),end=String(input.end||''),time=/^([01]\d|2[0-3]):[0-5]\d$/;if(!validateDate(date)||!time.test(start)||!time.test(end)||end<=start)throw Error('حدد تاريخاً وزمناً صحيحين؛ النهاية بعد البداية.');
 const cls=classes(d).find(x=>same(x.id,input.classId)),subject=subjects(d,input.classId).find(x=>same(x.id,input.subjectId));if(!cls)throw Error('اختر الفصل من السنة الدراسية الحالية.');if(!subject)throw Error('المادة غير مرتبطة بهذا الفصل؛ حدد مواد الفصل أولاً.');if(!['الفصل الأول','الفصل الثاني'].includes(input.term))throw Error('حدد الفصل الدراسي.');if(input.supervisorId&&!rows(d,'staff').some(x=>same(x.id,input.supervisorId)&&active(x)))throw Error('المراقب غير متاح.');const selected=selectedRoom(d,input,old);
 for(const x of records(d).filter(x=>!same(x.id,old?.id)&&x.date===date)){if(start<x.end&&end>x.start){if(same(x.classId,input.classId))throw Error('يوجد اختبار آخر للفصل في نفس الوقت.');if(input.supervisorId&&same(x.supervisorId,input.supervisorId))throw Error('المراقب مرتبط باختبار متداخل.');if(selected.roomId&&x.roomId?same(selected.roomId,x.roomId):selected.room&&String(x.room||'').trim()===selected.room)throw Error('القاعة مشغولة باختبار آخر في نفس الوقت.');}}
 const now=new Date().toISOString(),id=old?.id||'EX-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9),row={...old,id,classId:cls.id,subjectId:subject.id,date,start,end,...selected,supervisorId:input.supervisorId||'',term:input.term,notes:String(input.notes||'').slice(0,1500),yearId:year(d),active:true,published:false,createdAt:old?.createdAt||now,createdBy:old?.createdBy||u.id,updatedAt:now,updatedBy:u.id};if(old&&['classId','subjectId','date','start','end','room','roomId','supervisorId','term','notes'].every(k=>String(old[k]??'')===String(row[k]??'')))return old;
 d.v12=d.v12||{};d.v12.examSchedules=rows(d.v12,'examSchedules');const target=d.v12.examSchedules.find(x=>same(x.id,id));if(target)Object.assign(target,row);else d.v12.examSchedules.push(row);if(Array.isArray(d.examSchedules))d.examSchedules=d.examSchedules.filter(x=>!same(x.id,id));return row;}
function remove(d,u,id){academic().requireOpenYear(d);const record=records(d).find(x=>same(x.id,id));if(!can(d,u,'delete',classes(d).find(row=>same(row.id,record?.classId))))throw Error('لا توجد صلاحية لحذف الاختبار.');if(!record)throw Error('الاختبار غير موجود.');const at=new Date().toISOString();for(const list of [rows(d.v12,'examSchedules'),rows(d,'examSchedules')])for(const row of list)if(same(row.id,id))Object.assign(row,{deletedAt:at,deletedBy:u.id,active:false,published:false});return true;}
function dates(from,count=7){if(!validateDate(from))throw Error('حدد بداية صحيحة للأسبوع.');return Array.from({length:count},(_,i)=>{const day=new Date(from+'T12:00:00');day.setDate(day.getDate()+i);return day.toISOString().slice(0,10);});}
return{can,admin,classes,subjects,rooms,records,save,remove,dates,validateDate};
});
