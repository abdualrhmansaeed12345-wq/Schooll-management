/* Device-neutral attendance import. Preparing never mutates the school. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolStaffDevice406Core=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],same=(a,b)=>a!=null&&b!=null&&String(a)===String(b),copy=x=>JSON.parse(JSON.stringify(x)),text=x=>String(x??'').trim();
function manager(u){return !!u&&u.active!==false&&!u.deletedAt&&(u.isFullAdmin===true||!u.branchId&&['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(text(u.role).replace(/[\s_-]/g,'').toLowerCase()));}
function requireManager(u){if(!manager(u))throw Error('إدارة أجهزة الدوام متاحة لإدارة المدرسة الكاملة فقط.');}
function school(d){return text(d.settings?.schoolCode||d.settings?.syncV6?.schoolId||d.v12?.tenant?.schoolId);}
function devices(d){return rows(d.settings,'staffTimeDevices406').filter(x=>x&&x.schoolId===school(d));}
function csv(source){
 if(typeof source!=='string'||source.length>5*1024*1024)throw Error('ملف الدوام أكبر من 5 ميجابايت؛ قسمه إلى فترات أقصر.');
 const out=[];let row=[],field='',quoted=false,closed=false;source=source.replace(/^\uFEFF/,'');
 for(let i=0;i<=source.length;i++){const c=source[i];if(quoted){if(c==='"'){if(source[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else if(c===undefined)throw Error('علامة اقتباس غير مكتملة في الملف.');else field+=c;continue;}
  if(c==='"'&&!field&&!closed){quoted=true;continue;}if(c===','||c==='\n'||c==='\r'||c===undefined){row.push(field.trim());field='';closed=false;if(c!==','){if(row.some(Boolean))out.push(row);row=[];if(c==='\r'&&source[i+1]==='\n')i++;}if(out.length>20001)throw Error('الحد الأقصى 20000 حركة في الدفعة.');}
  else{if(closed&&!/\s/.test(c))throw Error('فاصل CSV غير صالح.');field+=c;}
 }return out;
}
function endpoint(value){if(!text(value))return '';let url;try{url=new URL(text(value));}catch{throw Error('رابط بوابة البصمة غير صالح.');}if(url.protocol!=='https:'||url.username||url.password||url.hash||url.search)throw Error('استخدم رابط HTTPS دون كلمة مرور أو معاملات؛ رمز الوصول يُدخل عند الجلب فقط.');return url.href;}
function configuration(d,u,input){
 requireManager(u);if(!school(d))throw Error('احفظ هوية المدرسة قبل إعداد الجهاز.');
 const id=text(input.id),name=text(input.name),zone=text(input.timeZone)||'Asia/Riyadh';
 if(!/^[A-Za-z0-9_-]{1,64}$/.test(id)||!name||name.length>120)throw Error('أدخل رمز جهاز إنجليزي حتى 64 حرفًا واسمًا واضحًا.');
 try{new Intl.DateTimeFormat('en',{timeZone:zone}).format(new Date());}catch{throw Error('المنطقة الزمنية غير صالحة.');}
 const bindingRows=csv(text(input.bindings)),bindings=[],seen=new Set(),staff=rows(d,'staff').filter(x=>x.active!==false&&!x.deletedAt);
 for(const pair of bindingRows){if(pair.length!==2||!pair[0]||!pair[1]||pair[0].length>100)throw Error('الربط بصيغة: رقم البصمة,رقم الموظف أو معرّفه.');if(seen.has(pair[0]))throw Error('رقم بصمة مكرر في الربط: '+pair[0]);seen.add(pair[0]);const matches=staff.filter(x=>same(x.id,pair[1])||text(x.employeeNo)===pair[1]);if(matches.length!==1)throw Error('رقم الموظف غير موجود أو غير فريد: '+pair[1]);bindings.push({employee:pair[0],staffId:String(matches[0].id)});}
 const inValue=text(input.inValue)||'IN',outValue=text(input.outValue)||'OUT';if(inValue===outValue||inValue.length>30||outValue.length>30)throw Error('رمزا الحضور والانصراف يجب أن يكونا مختلفين.');
 const old=devices(d).find(x=>x.id===id),history=new Map();for(const row of rows(d,'staffAttendance'))for(const punch of rows(row,'biometricPunches406'))if(punch.deviceId===id){if(!history.has(punch.employee))history.set(punch.employee,new Set());history.get(punch.employee).add(String(row.staffId));}for(const binding of bindings)if(history.has(binding.employee)&&[...history.get(binding.employee)].some(s=>s!==binding.staffId))throw Error('رقم البصمة مرتبط بسجل تاريخي لموظف آخر؛ استخدم رقمًا جديدًا.');
 return {id,schoolId:school(d),name,timeZone:zone,endpoint:endpoint(input.endpoint),inValue,outValue,bindings,active:input.active!==false,createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString(),updatedBy:u.id};
}
function parse(source,kind,device,d){
 let events;
 if(kind==='json'){
  if(typeof source!=='string'||source.length>5*1024*1024)throw Error('استجابة البوابة أكبر من الحد المسموح.');const packet=JSON.parse(source);
  if(packet.version!==1||packet.schoolId!==school(d)||packet.deviceId!==device.id||packet.timeZone!==device.timeZone)throw Error('ملف البصمة لا يطابق المدرسة والجهاز والمنطقة الزمنية المختارة.');events=packet.events;
 }else{const data=csv(source),header=data.shift()||[];if(header.join(',')!=='employee,timestamp,direction')throw Error('عناوين CSV المطلوبة: employee,timestamp,direction');events=data.map((r,i)=>{if(r.length!==3)throw Error('عدد أعمدة غير صالح في السطر '+(i+2));return{employee:r[0],timestamp:r[1],direction:r[2]};});}
 if(!Array.isArray(events)||!events.length||events.length>20000)throw Error('الدفعة يجب أن تحتوي من 1 إلى 20000 حركة.');return events;
}
function localTime(raw,zone){
 const value=text(raw),sourceDate=new Date(value.slice(0,10)+'T12:00:00Z');if(!Number.isFinite(sourceDate.valueOf())||sourceDate.toISOString().slice(0,10)!==value.slice(0,10))throw Error('تاريخ حركة غير صالح.');let local=value;
 if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(value)){
  const date=new Date(value);if(!Number.isFinite(date.valueOf()))throw Error('توقيت حركة غير صالح.');const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(date).map(x=>[x.type,x.value]));local=p.year+'-'+p.month+'-'+p.day+'T'+p.hour+':'+p.minute+':'+p.second;
 }
 const match=local.match(/^(\d{4}-\d{2}-\d{2})[T ]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/);if(!match)throw Error('التوقيت مطلوب بصيغة YYYY-MM-DD HH:mm:ss.');const day=match[1],date=new Date(day+'T12:00:00Z');if(!Number.isFinite(date.valueOf())||date.toISOString().slice(0,10)!==day)throw Error('تاريخ حركة غير صالح.');return{date:day,time:match[2]+':'+match[3],stamp:day+'T'+match[2]+':'+match[3]+':'+(match[4]||'00')};
}
function activeYear(d){const id=d.settings?.academicYearId,y=rows(d,'years').find(x=>same(x.id,id));if(!y)throw Error('حدد السنة الدراسية الحالية.');if(y.closed===true||y.locked===true||/closed|مغلق|مقفل/.test(text(y.status))||rows(d.settings,'closedYearIds').some(x=>same(x,id))||rows(d.v12,'yearClosings').some(x=>same(x.fromYearId,id)&&x.status==='posted'))throw Error('السنة الحالية مقفلة.');const start=text(y.start||y.startDate),end=text(y.end||y.endDate);if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||end<start)throw Error('اضبط بداية السنة ونهايتها قبل الاستيراد.');return{id,start,end};}
function preview(d,u,deviceId,events,deps){
 requireManager(u);const device=devices(d).find(x=>x.id===deviceId&&x.active!==false);if(!device)throw Error('الجهاز غير مفعّل في هذه المدرسة.');const year=activeYear(d),A=deps.actions,K=deps.attendance;if(!A||!K)throw Error('خدمات الحافظة غير مكتملة.');
 if(!Array.isArray(events)||!events.length||events.length>20000)throw Error('عدد حركات غير صالح.');const bindings=new Map(device.bindings.map(x=>[x.employee,x.staffId])),staff=new Map(rows(d,'staff').filter(x=>x.active!==false&&!x.deletedAt).map(x=>[String(x.id),x])),groups=new Map(),errors=[],seen=new Set(),currentRows=new Map(),otherYears=new Set();let duplicate=0;
 for(const row of rows(d,'staffAttendance')){const key=String(row.staffId)+'|'+row.date;if(row.yearId&&!same(row.yearId,year.id))otherYears.add(key);else if(!currentRows.has(key))currentRows.set(key,row);}
 for(let i=0;i<events.length;i++)try{
  const event=events[i],employee=text(event.employee),staffId=bindings.get(employee);if(!staff.has(staffId))throw Error('رقم البصمة غير مربوط بموظف فعال: '+employee);
  const time=localTime(event.timestamp,device.timeZone);if(time.date<year.start||time.date>year.end)throw Error('الحركة خارج السنة الحالية.');if(otherYears.has(staffId+'|'+time.date))throw Error('يوجد سجل للتاريخ نفسه في سنة أخرى؛ راجع تواريخ السنوات قبل الاستيراد.');const direction=text(event.direction)===device.inValue?'IN':text(event.direction)===device.outValue?'OUT':'';if(!direction)throw Error('رمز الحضور أو الانصراف غير معرّف.');
  const key=JSON.stringify([device.id,employee,time.stamp,direction]),groupKey=staffId+'|'+time.date;
  if(seen.has(key)){duplicate++;continue;}seen.add(key);let group=groups.get(groupKey);
  if(!group){const prior=currentRows.get(groupKey);group={staffId,date:time.date,name:staff.get(staffId).fullName||staff.get(staffId).name||staffId,prior,punches:copy(prior?.biometricPunches406||[]),added:0};groups.set(groupKey,group);}
  if(group.punches.some(x=>x.key===key)){duplicate++;continue;}if(A.locked(d,time.date)||group.prior?.locked||group.prior?.finalized)throw Error('حافظة '+time.date+' مرحّلة؛ ألغِ ترحيلها قبل التعديل.');if(A.protectedRow(group.prior)||group.prior?.officialHoliday||deps.holiday?.(time.date))throw Error('إذن معتمد أو إجازة رسمية في '+time.date+'.');
  if(group.prior?.status&&!group.prior?.biometricPunches406)throw Error('يوجد سجل يدوي للموظف في '+time.date+'؛ راجعه قبل الاستيراد.');
  if(group.punches.length>=100)throw Error('تجاوز عدد الحركات لليوم الواحد 100 حركة.');group.punches.push({key,deviceId:device.id,employee,stamp:time.stamp,time:time.time,direction});group.added++;
 }catch(error){errors.push({line:i+1,message:error.message});}
 const changes=[];for(const group of groups.values()){if(!group.added)continue;const ins=group.punches.filter(x=>x.direction==='IN').map(x=>x.time).sort(),outs=group.punches.filter(x=>x.direction==='OUT').map(x=>x.time).sort(),checkIn=ins[0]||'',checkOut=outs.at(-1)||'';
  if(!checkIn||checkOut&&checkOut<checkIn){errors.push({message:'حركات '+group.name+' في '+group.date+' تحتاج حضورًا صحيحًا قبل الانصراف.'});continue;}
  const status=K.lateMinutes({status:'حاضر',checkIn},K.policy({...d,settings:{...d.settings}}))>0?'متأخر':'حاضر';changes.push({...group,checkIn,checkOut,status});
 }return{schoolId:school(d),yearId:year.id,deviceId,changes,errors,duplicate,total:events.length};
}
function prepare(d,u,deviceId,events,deps){
 const plan=preview(d,u,deviceId,events,deps);if(plan.errors.length)throw Error(plan.errors.slice(0,5).map(x=>(x.line?'سطر '+x.line+': ':'')+x.message).join('\n'));if(!plan.changes.length)return{...plan,database:null};
 const A=deps.actions,days=new Map();for(const change of plan.changes){if(!days.has(change.date))days.set(change.date,[]);days.get(change.date).push(change);}if(days.size>31)throw Error('استورد فترة لا تتجاوز 31 يومًا في الدفعة.');
 // Existing day validation operates on owned rows for these dates only. Keep
 // historic rows and the previous audit outside repeated daily cloning.
 const inScope=row=>(!row.yearId||same(row.yearId,plan.yearId))&&days.has(row.date),indexes={},state={};
 const attendanceIds=new Set(rows(d,'staffAttendance').filter(inScope).map(x=>String(x.id))),sourceKeys=new Set(plan.changes.map(x=>'STAFF-ATT-'+x.date+'-'+x.staffId));
 for(const key of ['staffAttendance','staffAttendanceDays','staffDeductions']){indexes[key]=[];state[key]=[];rows(d,key).forEach((row,index)=>{if(key==='staffDeductions'?(!row.yearId||same(row.yearId,plan.yearId))&&(days.has(row.date)||attendanceIds.has(String(row.attendanceId))||sourceKeys.has(row.sourceKey)):inScope(row)){indexes[key].push(index);state[key].push(copy(row));}});}
 let next={...d,...state,v12:{...d.v12,operationLedger:[]}};
 for(const [date,changes] of days){const result=A.prepare(next,u,date,changes.map(x=>({staffId:x.staffId,status:x.status,checkIn:x.checkIn,checkOut:x.checkOut,note:x.prior?.note||''})),'save',{attendance:deps.attendance,safety:deps.safety});next=result.database;for(const change of changes){const row=deps.attendance.record(next,change.staffId,date);row.biometricPunches406=change.punches;row.biometricImportedAt406=new Date().toISOString();}}
 deps.safety.audit(next,u,'importStaffDevice406',{deviceId,schoolId:plan.schoolId,yearId:plan.yearId,records:plan.changes.length,punches:plan.changes.reduce((n,x)=>n+x.added,0),duplicate:plan.duplicate,rows406:plan.changes.map(change=>({staffId:change.staffId,date:change.date,biometricPunches406:copy(change.punches)}))});
 for(const key of Object.keys(indexes)){const merged=rows(d,key).slice();indexes[key].forEach((index,i)=>merged[index]=next[key][i]);merged.push(...next[key].slice(indexes[key].length));next[key]=merged;}next.v12.operationLedger=[...rows(d.v12,'operationLedger'),...next.v12.operationLedger];return{...plan,database:next};
}
return{manager,requireManager,school,devices,csv,configuration,endpoint,parse,localTime,preview,prepare};
});
