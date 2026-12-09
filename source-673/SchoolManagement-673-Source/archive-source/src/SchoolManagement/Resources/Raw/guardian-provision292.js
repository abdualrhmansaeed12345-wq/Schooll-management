(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolGuardianProvision292=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const rows=(d,key)=>Array.isArray(d?.[key])?d[key]:(d[key]=[]),same=(a,b)=>String(a??'')===String(b??'');
function normalizeName(value){return String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g,'').replace(/[إأآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/ـ/g,'').replace(/\s+/g,' ').trim().toLowerCase();}
function phone(value){return String(value||'').replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c>='۰'?0x6f0:0x660))).replace(/\D/g,'').replace(/^00/,'');}
function eligibleStudent(student,options={}){if(!student||student.deletedAt||student.cancelledAt)return false;const includeHistorical=options.includeHistorical===true,status=String(student.status||'');if(student.active===false&&!includeHistorical)return false;if(['withdrawn','منسحب','graduated','متخرج','transferred','منقول','stopped','متوقف','notCopied','غير منسوخ','historical','تاريخي'].includes(status))return includeHistorical;return true;}
function activeStudent(student){return eligibleStudent(student);}
function validGuardian(guardians,id){return id!==''&&id!=null&&guardians.find(g=>same(g.id,id)&&g.active!==false&&!g.deletedAt&&!g.cancelledAt)||null;}
function guardianData(student){const explicit=String(student.guardianName||student.parentName||student.fatherName||student.motherName||'').replace(/\s+/g,' ').trim(),studentName=String(student.fullName||student.name||'').replace(/\s+/g,' ').trim(),parts=studentName.split(' ').filter(Boolean),derived=parts.length>1?parts.slice(1).join(' '):'ولي أمر '+(studentName||student.studentNo||student.id),name=explicit||derived,number=String(student.guardianPhone||student.parentPhone||student.fatherPhone||student.motherPhone||'').trim(),relation=String(student.guardianRelation||student.parentRelation||'أب').trim()||'أب',key=phone(number)?'phone:'+phone(number):(explicit?'name:'+normalizeName(explicit):'auto-family:'+normalizeName(derived));return {name,explicit:!!explicit,phone:number,relation,key};}
function selectedStudents(d,options={}){const ids=Array.isArray(options.studentIds)?new Set(options.studentIds.map(String)):null,includeHistorical=options.includeHistorical===true&&ids!==null;return rows(d,'students').filter(student=>(!ids||ids.has(String(student?.id)))&&eligibleStudent(student,{includeHistorical}));}
function preview(d,options={}){const guardians=rows(d,'guardians'),students=selectedStudents(d,options);
 const live=guardians.filter(g=>g&&g.active!==false&&!g.deletedAt&&!g.cancelledAt);
 // Historical replay frequently contains thousands of previously linked pupils.
 // Use the same live-ID predicate, not a scan of all guardians per pupil.
 const ids=options.scopedLinks452===true?new Set(live.map(g=>String(g.id??''))):null;
 const linked=students.filter(s=>ids?s.guardianId!==''&&s.guardianId!=null&&ids.has(String(s.guardianId)):!!validGuardian(guardians,s.guardianId)).length;
 return {students:students.length,linked,missing:students.length-linked,guardians:live.length};}
// One indexed identity resolver is shared by imports and the guardian screen.
// A short name alone is not evidence that two unrelated families are the same.
function resolver(guardians,options={}){
 const byId=new Map(),byPhone=new Map(),byName=new Map(),used=new Set(guardians.map(g=>String(g.id)));
 const live=g=>g&&g.active!==false&&!g.deletedAt&&!g.cancelledAt;
 function index(g){if(!live(g))return;byId.set(String(g.id),g);for(const p of new Set([phone(g.phone),phone(g.altPhone)].filter(Boolean))){const list=byPhone.get(p)||[];if(!list.some(x=>same(x.id,g.id)))list.push(g);byPhone.set(p,list);}const n=normalizeName(g.name||g.fullName);if(n){const list=byName.get(n)||[];if(!list.some(x=>same(x.id,g.id)))list.push(g);byName.set(n,list);}}
 guardians.forEach(index);
 function resolve(student,{preserveExisting=true}={}){
  const data=guardianData(student),number=phone(data.phone),name=normalizeName(data.name);
  const existing=byId.get(String(student.guardianId));if(existing&&(preserveExisting||normalizeName(existing.name||existing.fullName)===name&&(!number||!phone(existing.phone)||phone(existing.phone)===number)))return {guardian:existing,created:false};
  let candidates=number?(byPhone.get(number)||[]):[];
  if(candidates.length>1){const exact=candidates.filter(g=>normalizeName(g.name||g.fullName)===name);if(exact.length===1)candidates=exact;else return {error:'هاتف ولي الأمر مرتبط بسجلات متعددة: '+candidates.map(g=>(g.name||g.fullName)+' ('+g.id+')').join('، ')};}
  if(!candidates.length&&name.split(' ').length>=3){candidates=(byName.get(name)||[]).filter(g=>!number||!phone(g.phone)||phone(g.phone)===number);if(candidates.length>1)return {error:'اسم ولي الأمر يطابق أكثر من سجل؛ أضف الهاتف أو صحح الروابط: '+data.name};}
  if(candidates.length===1)return {guardian:candidates[0],created:false};
  const ids=root.SchoolRecordIds302||(typeof require==='function'?require('./record-ids302.js'):null),next=typeof options.nextId452==='function'?options.nextId452:()=>ids.next();if(!ids&&typeof options.nextId452!=='function')throw Error('خدمة معرفات السجلات غير متاحة.');let id;do{id=next();}while(used.has(String(id)));used.add(String(id));
  const guardian={id,name:data.name,phone:data.phone,relation:data.relation,email:'',address:student.address||student.addressDetails||'',active:true,autoFromStudent:true,sourceStudentId:student.id,provisionKey:data.key,createdAt:student.createdAt||options.at452||new Date().toISOString()};guardians.push(guardian);index(guardian);return {guardian,created:true};
 }
 return {resolve,index,byId};
}
function linkStudents(d,students,options={}){
 const links=rows(d,'studentGuardians292'),byId=new Map(links.map(l=>[String(l.id),l])),live=l=>l.active!==false&&!l.deletedAt&&!l.cancelledAt,pairs=new Map(),guardians=new Set(rows(d,'guardians').filter(g=>g.active!==false&&!g.deletedAt&&!g.cancelledAt).map(g=>String(g.id))),studentIds=new Set(rows(d,'students').map(s=>String(s.id)));
 const selected452=options.scopedLinks452===true?new Set(students.map(s=>String(s.id))):null;
 for(const link of links){if(selected452&&!selected452.has(String(link.studentId)))continue;if(!live(link))continue;const key=String(link.studentId)+'|'+String(link.guardianId);if(!guardians.has(String(link.guardianId))||!studentIds.has(String(link.studentId))||pairs.has(key)){link.active=false;link.repairReason292='استيراد: رابط مكرر أو مرجع غير موجود';continue;}pairs.set(key,link);}
 const primary=new Map(students.map(s=>[String(s.id),String(s.guardianId)]));for(const link of links)if(live(link)&&primary.has(String(link.studentId)))link.isPrimary=primary.get(String(link.studentId))===String(link.guardianId);
 let created=0;for(const s of students){if(!guardians.has(String(s.guardianId)))continue;const key=String(s.id)+'|'+String(s.guardianId);if(pairs.has(key))continue;const link={id:'SG292-'+s.id+'-'+s.guardianId,studentId:s.id,guardianId:s.guardianId,relation:s.guardianRelation||'أب',isPrimary:true,canReceive:true,canCollect:true,canApprove:true,active:true,createdAt:s.createdAt||options.at452||new Date().toISOString()};const inactive=byId.get(link.id);if(inactive&&options.scopedLinks452===true&&(!same(inactive.studentId,link.studentId)||!same(inactive.guardianId,link.guardianId)))throw Error('معرف رابط ولي الأمر مستخدم لطالب أو ولي آخر؛ صحح الرابط قبل الاستيراد.');if(inactive)Object.assign(inactive,link);else{links.push(link);byId.set(link.id,link);}pairs.set(key,link);created++;}return created;
}
function provision(d,mode='missing',options={}){
 if(!d||!['missing','all'].includes(mode))throw Error('نطاق إنشاء أولياء الأمور غير صالح.');
 const guardians=rows(d,'guardians'),students=selectedStudents(d,options),before=preview(d,options),lookup=resolver(guardians,options);let created=0,linked=0,updated=0,unchanged=0;
 for(const student of students){const existing=lookup.byId.get(String(student.guardianId));if(existing&&mode==='missing'){unchanged++;continue;}const data=guardianData(student),resolved=lookup.resolve(student);if(resolved.error)throw Error(resolved.error);const guardian=resolved.guardian;
  if(resolved.created)created++;else if(!existing)linked++;student.guardianId=guardian.id;let changed=false;
  if(options.preserveExisting452!==true||resolved.created)for(const [key,value]of Object.entries({name:data.name,phone:data.phone,relation:data.relation}))if(!guardian[key]&&value){guardian[key]=value;changed=true;}
  for(const [key,value]of Object.entries({guardianName:guardian.name||'',guardianPhone:guardian.phone||'',guardianRelation:guardian.relation||'أب'}))if(student[key]!==value){student[key]=value;changed=true;}
  if(changed){lookup.index(guardian);updated++;}else unchanged++;
 }
 const linksCreated=linkStudents(d,students,options),after=preview(d,options);return {mode,created,linked,updated,unchanged,linksCreated,before,after};
}
const contactTables682=['users','guardians','staff','teachers','students'];
function contactKey682(field,value){
 if(field!=='email'){const digits=phone(value);if(/^0+$/.test(digits))return '';return /^7\d{8}$/.test(digits)?'967'+digits:digits;}
 const address=String(value||'').trim().toLowerCase(),gmail=/^([^@]+)@(gmail|googlemail)\.com$/.exec(address);
 return gmail?gmail[1].split('+')[0].replace(/\./g,'')+'@gmail.com':address;
}
function linkedContact682(a,b){
 if(((a.table==='teachers'&&b.table==='staff')||(a.table==='staff'&&b.table==='teachers'))&&a.row.id!=null&&same(a.row.id,b.row.id))return true;
 if(b.table==='users'&&a.table!=='users')return linkedContact682(b,a);
 if(a.table!=='users'||b.table==='users')return false;
 const fields={guardians:['guardianId'],staff:['staffId','employeeId','teacherId'],teachers:['staffId','employeeId','teacherId'],students:['studentId']};
 return fields[b.table]?.some(k=>a.row[k]!=null&&same(a.row[k],b.row.id));
}
function validateContacts682(before,after,changes){
 const affected=new Map(),pending=new Map();
 for(const change of changes){
  const [table,selector,field]=change.path||[];
  if(!contactTables682.includes(table)||field&&!['email','mobile','phone'].includes(field))continue;
  if(!affected.has(table))affected.set(table,new Set());
  affected.get(table).add(selector?.id==null?'*':String(selector.id));
 }
 for(const [table,ids] of affected){
  const old=new Map((before[table]||[]).map(r=>[String(r.id),r]));
  for(const row of after[table]||[]){
   if(!ids.has('*')&&!ids.has(String(row.id)))continue;
   for(const field of ['email','phone','mobile']){
    const value=contactKey682(field,row[field]);
    if(!value||value===contactKey682(field,old.get(String(row.id))?.[field]))continue;
    const key=(field==='email'?'email:':'phone:')+value;
    if(!pending.has(key))pending.set(key,[]);
    pending.get(key).push({table,row});
   }
  }
 }
 if(!pending.size)return;
 for(const table of contactTables682)for(const row of after[table]||[])for(const field of ['email','phone','mobile']){
  const hits=pending.get((field==='email'?'email:':'phone:')+contactKey682(field,row[field]));
  const conflicting=hits?.find(h=>!(h.table===table&&same(h.row.id,row.id))&&!linkedContact682(h,{table,row}));
  if(conflicting)throw Object.assign(Error(field==='email'?'البريد الإلكتروني مستخدم لشخص آخر في المدرسة.':'رقم الهاتف مستخدم لشخص آخر في المدرسة.'),{table:conflicting.table,recordId:conflicting.row.id,field});
 }
}
return {validateContacts682,contactKey682,normalizeName,phone,activeStudent,eligibleStudent,guardianData,preview,provision,resolver,linkStudents};
});
