/* Authoritative replay for staff days. Never accepts an isolated deduction. */
(function(root){'use strict';
const rows=(d,k)=>Array.isArray(d?.[k])?d[k]:[],copy=x=>JSON.parse(JSON.stringify(x)),same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const tables=['staffAttendance','staffAttendanceDays','staffDeductions'],actions={saveStaffAttendanceDay:'save',postStaffAttendanceDay:'post',resetStaffAttendanceDay:'reset',unpostStaffAttendance:'unpost'};
const generatedTimes=new Set(['createdAt','updatedAt','savedAt','finalizedAt','resetAt','reopenedAt','reversedAt','biometricImportedAt406']);
const eq=(a,b)=>root.SchoolDelta250.operationEqual(a,b);
const school=d=>d._nativeSchoolId406||d.settings?.schoolCode;
function date(value){const parsed=new Date(value+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(value||'')||!Number.isFinite(+parsed)||parsed.toISOString().slice(0,10)!==value)throw Error('تاريخ حافظة غير صالح.');}
function open(d,yearId,day){date(day);const y=rows(d,'years').find(x=>same(x.id,yearId));if(!y||!same(yearId,d.settings?.academicYearId)||y.closed||y.locked||/closed|مغلق|مقفل/.test(y.status||'')||rows(d.settings,'closedYearIds').some(x=>same(x,yearId))||rows(d.v12,'yearClosings').some(x=>same(x.fromYearId,yearId)&&x.status==='posted'))throw Error('لا تعدل حافظة سنة غير نشطة أو مقفلة.');if((y.start||y.startDate)&&day<(y.start||y.startDate)||(y.end||y.endDate)&&day>(y.end||y.endDate))throw Error('الحافظة خارج فترة السنة.');}
function clock(at,fn){if(!Number.isFinite(Date.parse(at)))throw Error('توقيت إجراء الدوام غير صالح.');const Real=root.Date;try{root.Date=class extends Real{constructor(...args){super(...(args.length?args:[at]));}static now(){return Real.parse(at);}};return fn();}finally{root.Date=Real;}}
function comparable(expected,actual,prior){
 if(!expected||!actual)return eq(expected,actual);const value={...actual};
 for(const field of generatedTimes)if(expected[field]!==undefined&&expected[field]!==prior?.[field]){
  if(!Number.isFinite(Date.parse(actual[field]))||Math.abs(Date.parse(actual[field])-Date.parse(expected[field]))>30000)return false;
  value[field]=expected[field];
 }
 return eq(expected,value);
}
function policy(value){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('سياسة الدوام غير صالحة.');for(const key of ['workStart','workEnd'])if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value[key]||''))throw Error('وقت سياسة الدوام غير صالح.');if(value.workEnd<=value.workStart)throw Error('نهاية الدوام قبل بدايته.');for(const key of ['lateGraceMinutes','absenceDeductionAmount','lateDeductionPerMinute','maxLateDeduction'])if(!Number.isFinite(Number(value[key]))||Number(value[key])<0)throw Error('قيمة سياسة الخصم غير صالحة.');}
function configuration(before,after,actor){
 if(!eq(before.settings?.staffAttendancePolicy,after.settings?.staffAttendancePolicy))policy(after.settings?.staffAttendancePolicy);
 if(eq(before.settings?.staffTimeDevices406,after.settings?.staffTimeDevices406))return;
 const list=after.settings?.staffTimeDevices406;if(!Array.isArray(list)||list.length>200)throw Error('قائمة أجهزة الدوام غير صالحة.');const ids=new Set(),staff=new Map(rows(after,'staff').filter(x=>x.active!==false&&!x.deletedAt).map(x=>[String(x.id),x]));
 for(const d of list){const old=rows(before.settings,'staffTimeDevices406').find(x=>x.id===d.id);if(!/^[A-Za-z0-9_-]{1,64}$/.test(d.id||'')||ids.has(d.id)||!same(d.schoolId,school(before))||typeof d.name!=='string'||!d.name.trim()||d.name.length>120||!same(d.updatedBy,actor.id)&&!eq(d,old))throw Error('هوية جهاز الدوام أو مدرسته غير صالحة.');ids.add(d.id);if(eq(d,old))continue;
  if(!/^[A-Za-z_]+(?:\/[A-Za-z0-9_+.-]+)+$/.test(d.timeZone||'')||d.endpoint&&!/^https:\/\/[^\s@/?#]+(?::\d+)?(?:\/[^\s?#]*)?$/.test(d.endpoint)||!d.inValue||!d.outValue||d.inValue===d.outValue||d.inValue.length>30||d.outValue.length>30||!Array.isArray(d.bindings)||!Number.isFinite(Date.parse(d.createdAt))||!Number.isFinite(Date.parse(d.updatedAt))||Object.keys(d).some(k=>!['id','schoolId','name','timeZone','endpoint','inValue','outValue','bindings','active','createdAt','updatedAt','updatedBy'].includes(k)))throw Error('إعداد بوابة الدوام غير صالح.');
  const seen=new Set();for(const b of d.bindings){if(typeof b.employee!=='string'||!b.employee||b.employee.length>100||seen.has(b.employee)||!staff.has(String(b.staffId))||Object.keys(b).some(k=>!['employee','staffId'].includes(k)))throw Error('ربط موظف البصمة غير صالح.');seen.add(b.employee);if(rows(before,'_nativeStaffDeviceHistory406').some(p=>p.deviceId===d.id&&p.employee===b.employee&&!same(p.staffId,b.staffId)))throw Error('لا تعيد ربط بصمة تاريخية بموظف آخر.');for(const r of rows(before,'staffAttendance'))if(rows(r,'biometricPunches406').some(p=>p.deviceId===d.id&&p.employee===b.employee)&&!same(r.staffId,b.staffId))throw Error('لا تعيد ربط بصمة لها حضور تاريخي بموظف آخر.');}
 }
 for(const d of rows(before.settings,'staffTimeDevices406'))if(!ids.has(d.id))throw Error('أوقف الجهاز بدل حذف تعريفه التاريخي.');
}
function punches(before,after,expected,actor){
 const devices=new Map(rows(after.settings,'staffTimeDevices406').map(d=>[d.id,d])),prior=new Map(rows(before,'staffAttendance').map(r=>[String(r.id),r])),targets=new Map(rows(expected,'staffAttendance').map(r=>[String(r.id),r]));
 for(const row of rows(after,'staffAttendance')){const old=prior.get(String(row.id));if(eq(old?.biometricPunches406,row.biometricPunches406)&&eq(old?.biometricImportedAt406,row.biometricImportedAt406))continue;
  const target=targets.get(String(row.id));if(!target||!Array.isArray(row.biometricPunches406)||row.biometricPunches406.length>100)throw Error('حركات البصمة لا تتبع حافظة متحققة.');
  if(root.SchoolStaffDayActions.protectedRow(old)||old?.officialHoliday||old?.status&&!old?.biometricPunches406)throw Error('سجل الدوام السابق محمي من استيراد البصمة.');
  const seen=new Set();for(const p of row.biometricPunches406){const device=devices.get(p.deviceId),retained=rows(old,'biometricPunches406').some(v=>eq(v,p));if(!retained&&(!device||device.active===false||!same(device.schoolId,school(before))||!device.bindings.some(b=>b.employee===p.employee&&same(b.staffId,row.staffId)))||p.key!==JSON.stringify([p.deviceId,p.employee,p.stamp,p.direction])||seen.has(p.key)||!/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(p.stamp||'')||p.stamp.slice(0,10)!==row.date||p.time!==p.stamp.slice(11,16)||!['IN','OUT'].includes(p.direction)||Object.keys(p).some(k=>!['key','deviceId','employee','stamp','time','direction'].includes(k)))throw Error('حركة بصمة غير صالحة أو مكررة.');seen.add(p.key);}
  for(const p of rows(old,'biometricPunches406'))if(!row.biometricPunches406.some(x=>eq(x,p)))throw Error('لا تحذف حركة بصمة تاريخية.');
  const ins=row.biometricPunches406.filter(p=>p.direction==='IN').map(p=>p.time).sort(),outs=row.biometricPunches406.filter(p=>p.direction==='OUT').map(p=>p.time).sort();if(!ins.length||row.checkIn!==ins[0]||row.checkOut!==(outs.at(-1)||'')||row.checkOut&&row.checkOut<row.checkIn)throw Error('أوقات الحافظة لا تطابق حركات البصمة.');
  if(!Number.isFinite(Date.parse(row.biometricImportedAt406)))throw Error('توقيت استيراد غير صالح.');target.biometricPunches406=copy(row.biometricPunches406);target.biometricImportedAt406=row.biometricImportedAt406;
 }
}
function validate(x){
 const {before,after,actor}=x,changed=x.changes||[];let requestIds,auditRows;
 const relevant=changed.some(c=>{
  const p=c.path||[];if(tables.includes(p[0]))return true;
  if(p[0]==='settings')return ['staffAttendancePolicy','staffTimeDevices406'].some(k=>(p.length===1||p[1]===k)&&!eq(before.settings?.[k],after.settings?.[k]));
  if(p[0]!=='v12')return false;
  if(p[1]==='leaveRequests'){
   requestIds??=new Set([...rows(before.v12,'leaveRequests'),...rows(after.v12,'leaveRequests')].filter(r=>r.staffId).map(r=>String(r.id)));
   return p[2]?.id!=null?requestIds.has(String(p[2].id)):c.ensureCollection!==true&&requestIds.size>0;
  }
  if(p[1]==='operationLedger'){
   auditRows??=new Map(rows(before.v12,'operationLedger').map(r=>[String(r.id),r]));
   return [c.before,c.after,auditRows.get(String(p[2]?.id))].some(a=>actions[a?.action]||a?.action==='importStaffDevice406');
  }
  return false;
 });if(!relevant)return;
 const A=root.SchoolStaffDayActions,K=root.SchoolStaffAttendanceV56Core,S=root.SchoolOperationsSafety,R=root.SchoolRequestDecision406;
 if(!A.manager(actor)||actor.branchId||actor.branchIds?.length||actor.allowedBranchIds?.length)throw Error('إدارة حافظة الموظفين تتطلب مدير المدرسة الكامل.');configuration(before,after,actor);
 let expected={...before,settings:copy(after.settings||{}),...Object.fromEntries(tables.map(k=>[k,copy(rows(before,k))])),leaves:copy(rows(before,'leaves')),v12:{...before.v12,leaveRequests:copy(rows(before.v12,'leaveRequests')),operationLedger:[]}};
 const priorAudit=new Map(rows(before.v12,'operationLedger').map(a=>[String(a.id),a])),events=[];
 const afterAudit=new Map(rows(after.v12,'operationLedger').map(r=>[String(r.id),r]));for(const a of priorAudit.values())if((actions[a.action]||a.action==='importStaffDevice406')&&!eq(a,afterAudit.get(String(a.id))))throw Error('تدقيق الدوام التاريخي لا يمكن تعديله أو حذفه.');
 for(const a of rows(after.v12,'operationLedger'))if((actions[a.action]||a.action==='importStaffDevice406')&&!priorAudit.has(String(a.id)))events.push({at:a.at,a});
 for(const r of rows(after.v12,'leaveRequests')){const old=rows(before.v12,'leaveRequests').find(o=>same(o.id,r.id));if(old&&old.staffId&&!eq(old,r))events.push({at:r.decidedAt,r});}
 events.sort((a,b)=>String(a.at).localeCompare(String(b.at)));
 for(const event of events)clock(event.at,()=>{
  if(event.r){const r=event.r,plan=R.prepare(expected,actor,'leave',r.id,['معتمد','approved','موافق','مقبول'].includes(r.status),{admin:A.manager,staff:K,actions:A});expected=plan.database;return;}
  const a=event.a;if(!same(a.userId,actor.id)||a.userName!==(actor.name||actor.fullName||actor.username||''))throw Error('صاحب تدقيق الحافظة غير صحيح.');
  if(a.action==='importStaffDevice406'){
   if(!same(a.schoolId,school(before))||!Number.isInteger(a.duplicate)||a.duplicate<0||a.duplicate>20000)throw Error('تدقيق استيراد البصمة غير صالح.');
   const records=a.rows406||rows(after,'staffAttendance').filter(r=>rows(r,'biometricPunches406').some(p=>p.deviceId===a.deviceId)&&!eq(r.biometricPunches406,rows(before,'staffAttendance').find(b=>same(b.id,r.id))?.biometricPunches406));
   if(!Array.isArray(records)||records.length!==a.records||!records.length)throw Error('عدد سجلات استيراد البصمة غير صحيح.');
   const view={...expected,staffAttendance:copy(expected.staffAttendance)},seen=new Set();let count=0;
   for(const r of records){open(expected,a.yearId,r.date);const key=String(r.staffId)+'|'+r.date;if(seen.has(key))throw Error('تدقيق استيراد مكرر.');seen.add(key);const target=view.staffAttendance.find(row=>same(row.staffId,r.staffId)&&row.date===r.date&&same(row.yearId,a.yearId));if(!target)throw Error('حافظة الاستيراد مفقودة.');for(const p of rows(r,'biometricPunches406'))if(!rows(target,'biometricPunches406').some(old=>eq(p,old))){if(p.deviceId!==a.deviceId)throw Error('الجهاز لا يطابق سجل الاستيراد.');count++;}target.biometricPunches406=copy(r.biometricPunches406);target.biometricImportedAt406=a.at;}
   if(count!==a.punches||!count)throw Error('عدد حركات الاستيراد غير صحيح.');punches({...expected,staffAttendance:rows(before,'staffAttendance')},view,expected,actor);return;
  }
  open(expected,a.yearId,a.date);
  const action=actions[a.action],inputs=a.inputs406||rows(after,'staffAttendance').filter(r=>r.date===a.date&&(!r.yearId||same(r.yearId,a.yearId))).map(r=>({staffId:r.staffId,status:r.status,checkIn:r.checkIn,checkOut:r.checkOut,note:r.note}));
  // Replay only this day's owned arrays. Other dates stay shared, immutable
  // witnesses instead of being cloned for every day in a monthly import.
  const inDay=r=>r.date===a.date&&(!r.yearId||same(r.yearId,a.yearId)),view={...expected,v12:{...expected.v12,operationLedger:[]}},indexes={},dayRows=expected.staffAttendance.filter(inDay),attendanceIds=new Set(dayRows.map(r=>String(r.id))),sourceKeys=new Set(dayRows.map(r=>'STAFF-ATT-'+r.date+'-'+r.staffId));
  for(const table of tables){indexes[table]=[];view[table]=[];expected[table].forEach((r,i)=>{if(inDay(r)||table==='staffDeductions'&&(!r.yearId||same(r.yearId,a.yearId))&&(attendanceIds.has(String(r.attendanceId))||sourceKeys.has(r.sourceKey))){indexes[table].push(i);view[table].push(r);}});}
  // Older clients stamped the day before appending its audit on slower devices.
  const marker=rows(after,'staffAttendanceDays').find(r=>r.date===a.date&&same(r.yearId,a.yearId)&&same(r.savedBy,actor.id));
  const lag=Date.parse(a.at)-Date.parse(marker?.savedAt);
  const replayAt=['save','post'].includes(action)&&lag>30000&&lag<=600000?marker.savedAt:a.at;
  const result=clock(replayAt,()=>A.prepare(view,actor,a.date,inputs,action,{attendance:K,safety:S,reason:a.reason,rosterPolicy532:a.rosterPolicy532})),audit=rows(result.database.v12,'operationLedger').at(-1),clean=v=>Object.fromEntries(Object.entries(v).filter(([k])=>!['id','at','inputs406'].includes(k)));
  const actualAudit=clean(a),expectedAudit=clean(audit);if(Array.isArray(expectedAudit.previousRows)&&Array.isArray(actualAudit.previousRows)&&expectedAudit.previousRows.length===actualAudit.previousRows.length&&expectedAudit.previousRows.every((r,i)=>comparable(r,actualAudit.previousRows[i],rows(before,'staffAttendance').find(old=>same(old.id,r.id)))))actualAudit.previousRows=expectedAudit.previousRows;
  if(!eq(actualAudit,expectedAudit))throw Error('تدقيق الحافظة لا يطابق إعادة حساب الإجراء.');for(const table of tables){indexes[table].forEach((index,i)=>expected[table][index]=result.database[table][i]);expected[table].push(...result.database[table].slice(indexes[table].length));}
 });
 // Each changed row must be produced by the replay; untouched legacy rows are
 // compared exactly and never normalized merely because a new day was saved.
 const onlyDecision=events.length>0&&events.every(e=>e.r);
 for(const table of tables){const actual=rows(after,table),prior=new Map(rows(before,table).map(r=>[String(r.id),r])),wanted=rows(expected,table),seen=new Map(),wantedIds=new Set(wanted.map(r=>String(r.id)));
  for(const r of actual){if(seen.has(String(r.id)))throw Error('سجل دوام مكرر.');seen.set(String(r.id),r);}
  for(const r of wanted){const old=prior.get(String(r.id)),value=seen.get(String(r.id));if(eq(r,old)){if(!eq(value,old))throw Error('تغيير سجل دوام خارج الإجراء المتحقق: '+table);continue;}
   if(!comparable(r,value,old)){if(onlyDecision&&eq(value,old)){after[table]=actual;const index=actual.findIndex(a=>same(a.id,r.id));if(index<0)actual.push(copy(r));else actual[index]=copy(r);}else throw Error('أثر الحافظة أو الخصم لا يطابق الحساب المتحقق: '+table);}
  }
  if(actual.some(r=>!wantedIds.has(String(r.id))))throw Error('إضافة أثر دوام دون إجراء متحقق: '+table);
 }
}
root.SchoolNativeStaff406={validate};
})(globalThis);
