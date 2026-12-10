(function(root){
'use strict';
const same=(a,b)=>a!=null&&b!=null&&String(a)!==''&&String(a)===String(b), rows=(d,k)=>Array.isArray(d&&d[k])?d[k]:[];
const role=u=>String(u.role||'').replace(/[أإآ]/g,'ا').replace(/[\s_-]/g,'').toLowerCase();
const label={name:'الاسم',phone:'رقم الهاتف',address:'العنوان',country:'الدولة',governorate:'المحافظة',district:'المديرية',subdistrict:'العزلة',residence:'السكن الحالي',street:'الشارع',surname:'اللقب',fullAddress:'العنوان الكامل',attachments:'مرفقات الطالب فقط'};
const addressKeys=['country','governorate','district','subdistrict','residence','street','address'];
const geography=[['country','countries','countryId',null],['governorate','governorates','governorateId','countryId'],['district','directorates','directorateId','governorateId'],['subdistrict','uzlas','uzlaId','directorateId']];
function addressValue(d,t){return Object.fromEntries(addressKeys.map(key=>{const geo=geography.find(x=>x[0]===key),record=t.record;return[key,String(geo?(rows(d,geo[1]).find(x=>same(x.id,record[geo[2]]))?.name||record[key]||record[key==='district'?'directorate':key==='subdistrict'?'uzla':key]||''):record[key]||'')];}));}
function validateAddress(input){if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!addressKeys.includes(k)))throw Error('بيانات العنوان غير صالحة.');const out={};for(const key of addressKeys){out[key]=String(input[key]??'').trim();if(out[key].length>250)throw Error('كل حقل عنوان بحد أقصى 250 حرفاً.');}if(!Object.values(out).some(Boolean))throw Error('أدخل العنوان الجديد.');for(let i=1;i<4;i++)if(out[addressKeys[i]]&&!out[addressKeys[i-1]])throw Error('حدد الموقع الأعلى قبل الموقع التابع.');return out;}
function applyAddress(d,record,values){for(const key of addressKeys)record[key]=values[key];for(const [key,table,idKey,parent]of geography){d[table]=rows(d,table);if(!values[key]){record[idKey]='';continue;}let place=d[table].find(x=>x.active!==false&&String(x.name||'').trim()===values[key]&&(!parent||same(x[parent],record[parent])));if(!place){place={id:'GEO-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),name:values[key],active:true};if(parent)place[parent]=record[parent];d[table].push(place);}record[idKey]=place.id;}record.directorate=values.district;record.uzla=values.subdistrict;record.districtId=record.directorateId;record.uzlahId=record.uzlaId;record.addressDetails=values.address;}
function field(r){const key=r.fieldCode||r.field;return ({'الاسم':'name','اسم الطالب':'name','اسم ولي الأمر':'name','رقم الهاتف':'phone','الهاتف':'phone','الرقم':'phone','رقم الجوال':'phone','رقم الطالب':'studentNo','العنوان':'address','اللقب':'surname'})[key]||key;}
function targets(d,u){
 const r=role(u),out=[],add=(type,id,key)=>{const record=rows(d,key).find(x=>same(x.id,id));if(record)out.push({type,id:record.id,record,label:(type==='guardian'?'بياناتي كولي أمر':type==='student'?'الطالب':'بياناتي')+' — '+(record.fullName||record.name||u.name||u.username)});};
 if(['parent','guardian','وليامر','وليالامر'].includes(r)){
  add('guardian',u.guardianId,'guardians');
  const C=typeof module==='object'&&module.exports?require('./portal-core.js'):root.SchoolPortalCore;
  const allowed=C?.guardianStudentIds?C.guardianStudentIds(d,u.guardianId):new Set(rows(d,'students').filter(s=>same(s.guardianId,u.guardianId)).map(s=>String(s.id)));
  rows(d,'students').filter(s=>allowed.has(String(s.id))).forEach(s=>add('student',s.id,'students'));
 }else if(u.studentId)add('student',u.studentId,'students');
 else if(u.staffId||u.teacherId)add('staff',u.staffId||u.teacherId,'staff');
 if(!out.length)add('user',u.id,'users');
 return out;
}
function target(d,r){const u=rows(d,'users').find(u=>same(u.id,r.userId));if(!u)throw Error('صاحب الطلب غير موجود.');const type=r.targetType||(r.studentId?'student':u.guardianId?'guardian':u.staffId||u.teacherId?'staff':'user'),id=r.targetId||r.studentId||u.guardianId||u.staffId||u.teacherId||u.id;
 const found=targets(d,u).find(t=>t.type===type&&same(t.id,id));if(!found)throw Error('السجل غير مرتبط بصاحب الطلب.');return found;
}
function phone(v){let x=String(v??'').trim().replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));x=x.replace(/\.0+$/,'').replace(/[,،٬\s()-]/g,'').replace(/[.٫]/g,'');return x.replace(/[^+\d]/g,'');}
function value(t,key){const x=t.record;return String(key==='name'?x.fullName||x.name||'':key==='phone'?phone(x.phone||x.mobile||''):key==='studentNo'?x.studentNo||x.code||'':x[key]||'');}
function validate(r,t){if(Array.isArray(r.attachments)&&r.attachments.length&&t.type==='guardian')throw Error('مرفقات الطالب مرتبطة بالطالب فقط؛ اختر الطالب قبل إضافة مرفق.');const key=field(r);if(key==='fullAddress')return{key,next:validateAddress(r.addressValues)};if(key==='attachments'){if(t.type!=='student'||!Array.isArray(r.attachments)||!r.attachments.length||r.attachments.length>5)throw Error('اختر الطالب وأرفق وثيقة واحدة على الأقل.');return{key,next:'إضافة مرفقات الطالب'};}const next=key==='phone'?phone(r.requestedValue??r.newValue??''):String(r.requestedValue??r.newValue??'').trim();if(!Object.prototype.hasOwnProperty.call(label,key))throw Error('حدد حقلاً صالحاً للتعديل.');if(!next||next.length>250)throw Error('القيمة الجديدة مطلوبة وبحد أقصى 250 حرفاً.');if(key==='phone'&&!/^[+\d٠-٩۰-۹\s()-]{5,30}$/.test(next))throw Error('رقم الهاتف غير صالح.');return {key,next};}
function addressChildren(d,r,t){
 if(r.addressStudentIds===undefined)return [];
 if(field(r)!=='fullAddress'||t.type!=='guardian')throw Error('تحديد الأبناء لتحديث العنوان متاح لطلب ولي الأمر فقط.');
 const ids=r.addressStudentIds;if(!Array.isArray(ids)||ids.length>50||ids.some(id=>!['number','string'].includes(typeof id)||!String(id).trim()))throw Error('قائمة الأبناء المشمولين غير صالحة.');
 if(new Set(ids.map(String)).size!==ids.length)throw Error('تحديد ابن مكرر.');
 return ids.map(id=>{const s=rows(d,'students').find(s=>same(s.id,id)&&same(s.guardianId,t.id)&&s.active!==false&&!s.deletedAt);if(!s)throw Error('الطالب '+id+' غير مرتبط بولي الأمر أو موقوف.');return s;});
}
function apply(d,r,actor){const t=target(d,r),{key,next}=validate(r,t),current=value(t,key),previous=r.previousValue,children=addressChildren(d,r,t);
 if(r.attachments!=null&&(!Array.isArray(r.attachments)||r.attachments.length>5||r.attachments.some(a=>!['birthCertificate','guardianId','studentId','studentPhoto','other'].includes(a.kind)||!/^PROOF-[a-f0-9]{64}$/i.test(a.proofId||''))))throw Error('مرفقات الطلب غير صالحة.');
 if(key==='fullAddress'){const now=addressValue(d,t);if(r.previousAddress&&addressKeys.some(k=>String(now[k])!==String(r.previousAddress[k]??'')&&String(now[k])!==next[k]))throw Error('تغير العنوان منذ تقديم الطلب؛ راجع القيمة الحالية قبل الاعتماد.');}
 else if(key!=='attachments'&&previous!=null&&current!==(key==='phone'?phone(previous):String(previous))&&current!==next)throw Error('تغيرت البيانات منذ تقديم الطلب؛ راجع القيمة الحالية قبل الاعتماد.');
 if(key==='name'&&(d.v12?.dataChangeRequests||[]).some(other=>!same(other.id,r.id)&&other.targetType===t.type&&same(other.targetId,t.id)&&field(other)==='name'&&['معتمد','approved','موافق','مقبول'].includes(other.status)))throw Error('تم تصحيح الاسم سابقاً؛ يحتاج التعديل اللاحق إلى صلاحية إدارية خاصة.');
 const x=t.record;for(const child of children){const previousAddress=r.previousStudentAddresses?.[String(child.id)];if(previousAddress){const currentAddress=addressValue(d,{record:child});if(addressKeys.some(k=>currentAddress[k]!==String(previousAddress[k]??'')&&currentAddress[k]!==next[k]))throw Error('تغير عنوان الطالب '+(child.fullName||child.name||child.id)+' منذ تقديم الطلب؛ لم يعتمد أي عنوان.');}}
 if(key==='fullAddress')applyAddress(d,x,next);else if(key==='name'){x.name=next;x.fullName=next;}else if(key!=='attachments'){x[key]=next;if(key==='phone'&&Object.prototype.hasOwnProperty.call(x,'mobile'))x.mobile=next;}
 if(t.type==='student'&&r.attachments?.length){x.portalDocuments313=Array.isArray(x.portalDocuments313)?x.portalDocuments313:[];for(const a of r.attachments){if(!x.portalDocuments313.some(p=>p.proofId===a.proofId&&p.kind===a.kind))x.portalDocuments313.push({kind:a.kind,name:a.name,proofId:a.proofId,requestId:r.id,approvedBy:actor.id});}}
 x.updatedAt=new Date().toISOString();x.updatedBy=actor.id;if(key==='fullAddress'&&children.length){for(const child of children){applyAddress(d,child,next);child.updatedAt=x.updatedAt;child.updatedBy=actor.id;}r.appliedStudentIds=children.map(s=>s.id);}
 rows(d,'users').filter(u=>t.type==='student'?same(u.studentId,t.id):t.type==='guardian'?same(u.guardianId,t.id):t.type==='staff'?same(u.staffId||u.teacherId,t.id):same(u.id,t.id)).forEach(u=>{if(key==='name'){u.name=next;u.fullName=next;}else if(key==='phone'){u.phone=next;if(Object.prototype.hasOwnProperty.call(u,'mobile'))u.mobile=next;}});
 if(t.type==='guardian')rows(d,'students').filter(s=>same(s.guardianId,t.id)).forEach(s=>{if(key==='name')s.guardianName=next;else if(key==='phone')s.guardianPhone=next;});
 Object.assign(r,{targetType:t.type,targetId:t.id,fieldCode:key,field:label[key],previousValue:previous??current,requestedValue:key==='fullAddress'?addressKeys.map(k=>next[k]).filter(Boolean).join(' — '):next,appliedAt:x.updatedAt,appliedBy:actor.id});return t;
}
const api={phone,targets,target,field,value,validate,apply,addressChildren,addressValue,validateAddress,addressKeys,geography,labels:label};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SchoolDataRequests=api;
})(typeof window!=='undefined'?window:globalThis);
