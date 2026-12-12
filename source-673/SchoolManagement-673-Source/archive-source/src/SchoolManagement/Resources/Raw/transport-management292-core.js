(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SchoolTransportManagement292Core=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
const TABLES=['transportPolicies292','routeStops292','transportRequests292','transportWaitlist292','transportHistory292','transportTrips292','transportTripEvents292','vehicleMaintenance292','fuelTransactions292','vehicleDocuments292','vehicleIncidents292','transportGps292'];
const clone=value=>value==null?value:JSON.parse(JSON.stringify(value));
const same=(a,b)=>String(a??'')===String(b??'');
const active=row=>!!row&&row.active!==false&&!row.deletedAt&&!row.cancelledAt&&!['cancelled','canceled','deleted','rejected','void','inactive'].includes(String(row.status||'').toLowerCase());
const rows=(d,key)=>key.includes('.')?(d.v12?.[key.split('.')[1]]||[]):(d[key]||[]);
const round=value=>Math.round((Number(value)||0)*100)/100;
const now=()=>new Date().toISOString();
const day=value=>String(value||'').slice(0,10);
const makeId=prefix=>prefix+'-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
const normalize=value=>String(value??'').normalize('NFKD').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,' ').trim().toLowerCase();
const name=row=>String(row?.name||row?.fullName||row?.title||row?.number||row?.id||'');
function role(user){return normalize(user?.role||user?.type||'').replace(/[\s_-]+/g,'');}
function admin(user){return user?.active!==false&&(user?.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه'].includes(role(user)));}
function init(d){
 d.settings=d.settings||{};d.v12=d.v12||{};d.v12.operationLedger=Array.isArray(d.v12.operationLedger)?d.v12.operationLedger:[];d.v12.notifications=Array.isArray(d.v12.notifications)?d.v12.notifications:[];
 for(const table of TABLES.concat(['buses','routes','transportAssignments','staff','students','users','guardians','studentGuardians292','enrollments','classes','invoices','studentInvoiceReturns','financialAccounts','financialCostCenters292','financialVouchers','payments','expenses']))if(!Array.isArray(d[table]))d[table]=[];
 const cfg=d.settings.transportManagement292=d.settings.transportManagement292||{},defaults={version:292,enabled:true,serviceMode:'optional',billingCycle:'term',feeMethod:'route',allowMorningOnly:true,allowReturnOnly:true,requireApproval:true,allowWaitlist:true,allowOverCapacity:false,capacityOverrideRequiresManager:true,separationOfDuties:true,blockSensitiveOffline:true,parentRequests:true,parentChanges:true,parentCancellation:true,notifyBoarding:true,notifyExit:true,notifyArrival:true,notifyDelay:true,gpsEnabled:false,parentGpsEnabled:false,showDriverPhone:false,licenseEnforcement:true,documentEnforcement:true,documentAlertDays:30,refundMethod:'remainingDays',refundRequiresApproval:true,annualRenewalAutomatic:false,absenceAffectsSchoolAttendance:false};
 for(const [key,value]of Object.entries(defaults))if(cfg[key]==null)cfg[key]=value;
 const saved=d.transportPolicies292.find(row=>row?.id==='TRN-POLICY-292'&&row.active!==false);if(saved&&String(saved.updatedAt||'')>String(cfg.updatedAt||''))for(const key of Object.keys(defaults))if(saved[key]!=null)cfg[key]=saved[key];
 return cfg;
}
function policy(d){return init(d);}
function basePermission(user,action='view'){
 if(admin(user))return true;const rule=user?.roleTemplatePermissions?.transport||user?.officePermissions?.transport||user?.permissions?.transport||{},aliases={approve:'finalize',finalize:'approve',dispatch:'edit',operate:'edit',recordEvent:'edit',configure:'manageSettings',manageSettings:'configure',viewFinance:'finance',finance:'viewFinance',viewGps:'view',track:'view'};
 if(rule[action]===true||rule[aliases[action]]===true)return true;const r=role(user);if(['supervisor','مشرف','transportsupervisor','مشرفالنقل'].includes(r))return !['delete','configure','manageSettings','viewFinance'].includes(action);if(['driver','سائق'].includes(r))return ['view','dispatch','operate','recordEvent','viewGps'].includes(action);if(['accountant','محاسب'].includes(r))return ['view','viewFinance','finance','print','export'].includes(action);return false;
}
function permission(d,user,action='view'){init(d);return basePermission(user,action);}
function requirePermission(d,user,action='view'){if(!permission(d,user,action))throw Error('ليست لديك صلاحية تنفيذ عملية النقل المطلوبة.');}
function assertOpenYear(d,yearId){const closed=new Set((d.settings?.closedYearIds||[]).map(String));for(const row of d.v12?.yearClosings||[])if(active(row)&&row.status==='posted')closed.add(String(row.fromYearId||''));if(yearId&&closed.has(String(yearId)))throw Error('السنة الدراسية مقفلة، وعمليات النقل فيها للقراءة فقط.');}
function assertSensitiveOnline(d,isOnline,label='العملية'){if(policy(d).blockSensitiveOffline&&isOnline===false)throw Error(label+' تتطلب اتصالاً بالخادم حسب سياسة المدير.');return true;}
function audit(d,user,action,table,recordId,before,after,reason=''){
 init(d);const entry={id:makeId('TRN-AUD'),operationId:makeId('TRN-OP'),kind:'transportManagement292',action,table,recordId:String(recordId||''),reason:String(reason||''),userId:String(user?.id||''),userName:name(user)||String(user?.username||''),at:now(),before:clone(before),after:clone(after)};d.v12.operationLedger.push(entry);return entry;
}
function saveSettings(d,user,input={}){
 requirePermission(d,user,'manageSettings');const cfg=init(d),before=clone(cfg),allowedCycles=['monthly','term','annual'],allowedFees=['fixed','area','route','stop','distance','subscription'];
 const alertDays=Math.trunc(Number(input.documentAlertDays??cfg.documentAlertDays));if(alertDays<0||alertDays>365)throw Error('مدة تنبيه الوثائق غير صالحة.');
 Object.assign(cfg,{version:292,enabled:input.enabled!==false,serviceMode:input.serviceMode==='mandatory'?'mandatory':'optional',billingCycle:allowedCycles.includes(input.billingCycle)?input.billingCycle:cfg.billingCycle,feeMethod:allowedFees.includes(input.feeMethod)?input.feeMethod:cfg.feeMethod,allowMorningOnly:input.allowMorningOnly!==false,allowReturnOnly:input.allowReturnOnly!==false,requireApproval:input.requireApproval!==false,allowWaitlist:input.allowWaitlist!==false,allowOverCapacity:input.allowOverCapacity===true,capacityOverrideRequiresManager:input.capacityOverrideRequiresManager!==false,separationOfDuties:input.separationOfDuties!==false,blockSensitiveOffline:input.blockSensitiveOffline!==false,parentRequests:input.parentRequests!==false,parentChanges:input.parentChanges!==false,parentCancellation:input.parentCancellation!==false,notifyBoarding:input.notifyBoarding!==false,notifyExit:input.notifyExit!==false,notifyArrival:input.notifyArrival!==false,notifyDelay:input.notifyDelay!==false,gpsEnabled:input.gpsEnabled===true,parentGpsEnabled:input.gpsEnabled===true&&input.parentGpsEnabled===true,showDriverPhone:input.showDriverPhone===true,licenseEnforcement:input.licenseEnforcement!==false,documentEnforcement:input.documentEnforcement!==false,documentAlertDays:alertDays,refundMethod:['none','remainingDays','remainingMonths','manual'].includes(input.refundMethod)?input.refundMethod:cfg.refundMethod,refundRequiresApproval:input.refundRequiresApproval!==false,annualRenewalAutomatic:false,absenceAffectsSchoolAttendance:false,updatedAt:now(),updatedBy:String(user?.id||'')});
 const old=d.transportPolicies292.find(row=>row.id==='TRN-POLICY-292'),record={...clone(cfg),id:'TRN-POLICY-292',active:true};if(old)Object.assign(old,record);else d.transportPolicies292.push(record);audit(d,user,'configure','transportPolicies292',record.id,before,record,'تحديث سياسة المواصلات');return cfg;
}
function studentClass(d,studentId,yearId){return d.enrollments.filter(active).filter(row=>same(row.studentId,studentId)&&same(row.yearId,yearId)).at(-1)?.classId||d.students.find(row=>same(row.id,studentId))?.classId||'';}
function staffMember(d,idValue,kind=''){const row=d.staff.find(item=>same(item.id,idValue));if(!active(row))return null;const text=normalize([row.type,row.jobTitle,row.position].join(' '));if(kind==='driver'&&!/سائق|driver/.test(text))return null;if(kind==='supervisor'&&!/مشرف|supervisor|escort/.test(text))return null;return row;}
function validOn(dateValue,at=day(now())){return !dateValue||String(dateValue).slice(0,10)>=at;}
function vehicleCapacity(vehicle){return Math.max(0,Math.trunc(Number(vehicle?.studentCapacity??vehicle?.capacity??0)));}
function status306Blocked(status){return ['inactive','maintenance','out_of_service'].includes(status);}
function driverEligible527(d,row){return !!row&&active(row)&&(row.isDriver===true||row.drivingAuthorized===true||/سائق|سايق|driver/i.test([row.type,row.role,row.jobTitle,row.position].join(' '))||d.users?.some(u=>active(u)&&String(u.role).toLowerCase()==='driver'&&same(u.staffId,row.id))||['buses','routes'].some(k=>(d[k]||[]).some(a=>active(a)&&same(a.driverId,row.id))));}
function validateDriver(d,driverId,at=day(now())){if(!driverId)return null;const driver=staffMember(d,driverId);if(!driverEligible527(d,driver))throw Error('اختر سائقاً فعالاً أو كادرًا مخولًا بالقيادة من سجل الموظفين أو المتعاقدين.');if(policy(d).licenseEnforcement&&!validOn(driver.licenseExpiry||driver.drivingLicenseExpiry,at))throw Error('رخصة السائق منتهية ولا يمكن إسناده.');return driver;}
 function date512(d,yearId,value,label='التاريخ'){
  const result=String(value||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(result)||!Number.isFinite(Date.parse(result+'T12:00:00Z'))||new Date(result+'T12:00:00Z').toISOString().slice(0,10)!==result)throw Error(label+' غير صالح.');
  const year=rows(d,'years').find(r=>same(r.id,yearId));
  if(!year)throw Error('اختر سنة دراسية موجودة للسجل.');
  assertOpenYear(d,yearId);if(year.closed===true||['closed','archived'].includes(String(year.status||'').toLowerCase()))throw Error('السنة الدراسية مقفلة للقراءة فقط.');
  const start=day(year.start||year.startDate),end=day(year.end||year.endDate);
  if(start&&result<start||end&&result>end)throw Error(label+' خارج حدود السنة الدراسية المختارة.');
  return result;
 }
 function amount512(value,label,minimum=0){const number=Number(value);if(!Number.isFinite(number)||number<minimum||!Number.isSafeInteger(Math.round(number*100)))throw Error(label+' غير صالح.');return round(number);}
 function unchanged512(before,after){const ignore=new Set(['updatedAt','updatedBy']);return !!before&&[...new Set([...Object.keys(before),...Object.keys(after)])].every(k=>ignore.has(k)||JSON.stringify(before[k])===JSON.stringify(after[k]));}
 function postedFleetEdit512(before,after,fields){if(before?.expenseVoucherId&&fields.some(k=>JSON.stringify(before[k])!==JSON.stringify(after[k])))throw Error('السجل مرتبط بسند صرف مرحّل. صحح السند من المركز المالي قبل تغيير المبلغ أو مصدر المصروف.');}
function saveDriver313(d,user,input={}){if(!admin(user))throw Error('تعريف سائق متعاقد متاح للإدارة فقط.');init(d);const driverName=String(input.name||'').trim(),phone=String(input.phone||'').trim(),dailyRate=Number(input.dailyRate||0);if(driverName.length<3||driverName.length>150||!Number.isFinite(dailyRate)||dailyRate<0)throw Error('اكتب اسم السائق وأجرة يومية صالحة.');const existing=d.staff.find(x=>active(x)&&normalize(name(x))===normalize(driverName)&&String(x.phone||x.mobile||'').trim()===phone);if(existing)return existing;const record={id:makeId('DRV'),name:driverName,fullName:driverName,type:'سائق',jobTitle:'سائق نقل',employmentType:input.employmentType==='daily'?'daily':'contract',dailyRate,phone,licenseExpiry:day(input.licenseExpiry||''),salary:0,baseSalary:0,active:true,createdAt:now(),createdBy:String(user.id),updatedAt:now(),updatedBy:String(user.id)};d.staff.push(record);audit(d,user,'createContractDriver','staff',record.id,null,record,'تعريف سائق متعاقد دون إنشاء حساب دخول أو راتب شهري');return record;}
function saveVehicle(d,user,input={}){
 requirePermission(d,user,input.id?'edit':'add');init(d);const list=d.buses,old=list.find(row=>same(row.id,input.id)),previous=old?clone(old):null,plate=String(input.plate??input.number??'').trim().toUpperCase(),internalNo=String(input.internalNo??input.code??'').trim().toUpperCase(),chassis=String(input.chassisNo||'').trim().toUpperCase(),capacity=Math.trunc(Number(input.studentCapacity??input.capacity));if(!Number.isFinite(capacity)||capacity<1||capacity>200)throw Error('سعة الطلاب مطلوبة من 1 إلى 200؛ اللوحة والرقم الداخلي اختياريان.');
 for(const row of list)if(active(row)&&!same(row.id,input.id)&&(plate&&normalize(row.plate??row.number)===normalize(plate)||internalNo&&normalize(row.internalNo||row.code)===normalize(internalNo)||chassis&&normalize(row.chassisNo)===normalize(chassis)))throw Error('لوحة المركبة أو رقمها الداخلي أو الهيكل مستخدم مسبقاً.');
 if(old&&d.routes.some(row=>active(row)&&same(row.busId||row.vehicleId,old?.id)&&Number(row.capacity)>capacity))throw Error('سعة المركبة أقل من سعة مسار مرتبط؛ عدّل المسار أولًا.');if(status306Blocked(input.status)&&old&&(d.routes.some(row=>active(row)&&same(row.busId||row.vehicleId,old.id))||d.transportTrips292.some(row=>active(row)&&same(row.busId,old.id)&&['scheduled','in_progress','delayed','emergency'].includes(row.status))))throw Error('انقل المسارات وأكمل الرحلات المفتوحة قبل إيقاف المركبة.');
 const driver=input.driverId?validateDriver(d,input.driverId):null,status=['active','maintenance','out_of_service','inactive'].includes(input.status)?input.status:'active',stamp=now(),record={...old,...input,id:old?.id||input.id||makeId('BUS'),name:String(input.name||old?.name||('حافلة '+(plate||internalNo||String(list.length+1)))).trim(),plate,number:plate,internalNo,chassisNo:chassis,make:String(input.make||''),model:String(input.model||''),modelYear:String(input.modelYear||''),ownership:String(input.ownership||'owned'),studentCapacity:capacity,capacity,assistantCapacity:Math.max(0,Math.trunc(Number(input.assistantCapacity||0))),driverId:String(driver?.id||''),status,active:status!=='inactive',branchId:String(input.branchId||old?.branchId||''),inspectionExpiry:day(input.inspectionExpiry||''),insuranceExpiry:day(input.insuranceExpiry||''),registrationExpiry:day(input.registrationExpiry||''),updatedAt:stamp,updatedBy:String(user?.id||''),createdAt:old?.createdAt||stamp,createdBy:old?.createdBy||String(user?.id||'')};contractEstimate(record,0);if(unchanged512(old,record))return old;if(old)Object.assign(old,record);else list.push(record);audit(d,user,old?'updateVehicle':'createVehicle','buses',record.id,previous,record,'حفظ المركبة');return record;
}
function vehicleRoutes531(d,vehicleId,yearId=d.settings?.academicYearId){return(d.routes||[]).filter(r=>active(r)&&r.status!=='inactive'&&same(r.busId||r.vehicleId,vehicleId)&&same(r.yearId||r.academicYearId||d.settings?.academicYearId,yearId));}
function saveRoute(d,user,input={}){
 requirePermission(d,user,input.id?'edit':'add');init(d);const list=d.routes,old=list.find(row=>same(row.id,input.id)),previous=old?clone(old):null,yearId=String(input.yearId||d.settings.academicYearId||''),code=String(input.code||input.routeNo||'').trim().toUpperCase(),routeName=String(input.name||'').trim();assertOpenYear(d,yearId);if(old)assertOpenYear(d,old.yearId||yearId);if(!code||!routeName)throw Error('رمز واسم المسار مطلوبان.');if(list.some(row=>active(row)&&!same(row.id,input.id)&&same(row.yearId||yearId,yearId)&&normalize(row.code||row.routeNo)===normalize(code)))throw Error('رمز المسار مستخدم في السنة نفسها.');
 const vehicle=d.buses.find(row=>same(row.id,input.vehicleId||input.busId));if(!active(vehicle)||['maintenance','out_of_service'].includes(String(vehicle.status)))throw Error('اختر مركبة فعالة وغير متوقفة للصيانة.');const driver=validateDriver(d,input.driverId||vehicle.driverId),supervisor=input.supervisorId?staffMember(d,input.supervisorId,'supervisor'):null;if(input.supervisorId&&!supervisor)throw Error('اختر مشرف نقل فعالاً من سجل الموظفين.');const capacity=Math.trunc(Number(input.capacity||vehicleCapacity(vehicle)));if(!Number.isFinite(capacity)||capacity<1||capacity>vehicleCapacity(vehicle))throw Error('سعة المسار لا تتجاوز سعة المركبة.');
 if(old&&d.transportAssignments.some(row=>assignmentActive(row)&&same(row.routeId,old.id))&&(!same(old.busId||old.vehicleId,vehicle.id)||input.status==='inactive'||input.active===false))throw Error('المسار مرتبط باشتراكات فعالة؛ استخدم تغيير الاشتراك أو إلغاءه قبل تبديل المركبة/إيقاف المسار.');
 const keepsExistingLink531=old&&active(old)&&old.status!=='inactive'&&same(old.busId||old.vehicleId,vehicle.id)&&same(old.yearId||old.academicYearId||d.settings.academicYearId,yearId);
 if(input.active!==false&&input.status!=='inactive'&&!keepsExistingLink531&&vehicleRoutes531(d,vehicle.id,yearId).filter(r=>!same(r.id,input.id)).length>=2)throw Error('المركبة «'+name(vehicle)+'» مرتبطة بمسارين في هذه السنة؛ اختر مركبة أخرى أو أوقف مسارًا غير مستخدم قبل إضافة مسار.');
 const stamp=now(),record={...old,...input,id:old?.id||input.id||makeId('ROUTE'),code,name:routeName,yearId,branchId:String(input.branchId||vehicle.branchId||''),busId:String(vehicle.id),vehicleId:String(vehicle.id),driverId:String(driver?.id||''),supervisorId:String(supervisor?.id||''),capacity,start:String(input.start||input.morningStart||''),returnStart:String(input.returnStart||''),fee:round(input.fee??input.amount??0),monthlyFee:round(input.monthlyFee??input.fee??0),termFee:round(input.termFee??input.fee??0),annualFee:round(input.annualFee??input.fee??0),days:Array.isArray(input.days)?input.days.slice():[],status:['active','suspended','inactive'].includes(input.status)?input.status:'active',active:input.active!==false&&input.status!=='inactive',updatedAt:stamp,updatedBy:String(user?.id||''),createdAt:old?.createdAt||stamp,createdBy:old?.createdBy||String(user?.id||'')};if(old)Object.assign(old,record);else list.push(record);audit(d,user,old?'updateRoute':'createRoute','routes',record.id,previous,record,'حفظ المسار');return record;
}
function saveStop(d,user,input={}){
 // Numeric controls may be empty: never let NaN pass minimum comparisons.
 requirePermission(d,user,input.id?'edit':'add');init(d);const route=d.routes.find(row=>same(row.id,input.routeId));if(!active(route))throw Error('المسار غير موجود أو موقوف.');assertOpenYear(d,route.yearId||d.settings.academicYearId);const direction=input.direction==='return'?'return':'morning',order=Math.trunc(Number(input.order));if(!Number.isFinite(order)||order<1||order>500)throw Error('ترتيب المحطة يجب أن يكون من 1 إلى 500.');const title=String(input.name||input.title||'').trim();if(!title)throw Error('اسم المحطة مطلوب.');const old=d.routeStops292.find(row=>same(row.id,input.id)),previous=old?clone(old):null;if(old)assertOpenYear(d,old.yearId||route.yearId);if(d.routeStops292.some(row=>active(row)&&!same(row.id,input.id)&&same(row.routeId,route.id)&&row.direction===direction&&Number(row.order)===order))throw Error('ترتيب المحطة مستخدم في الاتجاه نفسه.');const stamp=now(),record={...old,...input,id:old?.id||input.id||makeId('STOP'),routeId:String(route.id),yearId:String(route.yearId||d.settings.academicYearId||''),branchId:String(route.branchId||''),direction,order,name:title,area:String(input.area||''),scheduledTime:String(input.scheduledTime||''),latitude:Number.isFinite(Number(input.latitude))?Number(input.latitude):null,longitude:Number.isFinite(Number(input.longitude))?Number(input.longitude):null,fee:round(input.fee||0),active:input.active!==false,updatedAt:stamp,updatedBy:String(user?.id||''),createdAt:old?.createdAt||stamp};if(old)Object.assign(old,record);else d.routeStops292.push(record);audit(d,user,old?'updateStop':'createStop','routeStops292',record.id,previous,record,'حفظ محطة المسار');return record;
}
function assignmentActive(row){return active(row)&&['active','approved','subscribed',''].includes(String(row.status||'active').toLowerCase());}
// Monthly staff subscriptions retain their payroll history after service ends.
function serviceOpen509(d,row){return !staffPassenger509(row)||!/^\d{4}-\d{2}-\d{2}$/.test(String(row.to||''))||row.to>=(portal509()?.today(d)||day(now()));}
function passengerCount509(entries,month=''){const students=new Set(entries.filter(r=>!staffPassenger509(r)).map(r=>String(r.studentId))),months=new Map();for(const r of entries.filter(staffPassenger509)){if(month&&r.salaryMonth!==month)continue;const key=String(r.salaryMonth);if(!months.has(key))months.set(key,new Set());months.get(key).add(String(r.staffId));}return students.size+Math.max(0,...[...months.values()].map(group=>group.size));}
function archiveVehicle(d,user,idValue,reason=''){
 requirePermission(d,user,'delete');init(d);const vehicle=d.buses.find(row=>same(row.id,idValue));if(!vehicle)throw Error('المركبة غير موجودة.');
 const routesList=d.routes.filter(row=>active(row)&&same(row.busId||row.vehicleId,idValue)),assignments=d.transportAssignments.filter(row=>assignmentActive(row)&&serviceOpen509(d,row)&&same(row.busId,idValue)),trips=d.transportTrips292.filter(row=>active(row)&&same(row.busId,idValue)&&['scheduled','in_progress','delayed','emergency'].includes(row.status));
 if(routesList.length||assignments.length||trips.length)throw Error('لا يمكن حذف المركبة قبل نقل/إلغاء ارتباطاتها الفعالة: '+routesList.map(name).join('، ')+'؛ '+assignments.length+' اشتراك و'+trips.length+' رحلة مفتوحة.');
 if(String(reason).trim().length<3)throw Error('اكتب سبب حذف المركبة.');const before=clone(vehicle);Object.assign(vehicle,{active:false,status:'inactive',deletedAt:now(),deletedBy:String(user.id),deletionReason:String(reason).trim(),updatedAt:now()});audit(d,user,'archiveVehicle','buses',vehicle.id,before,vehicle,reason);return vehicle;
}
function archiveRoute(d,user,idValue,reason=''){
 requirePermission(d,user,'delete');init(d);const route=d.routes.find(row=>same(row.id,idValue));if(!route)throw Error('المسار غير موجود.');assertOpenYear(d,route.yearId||d.settings.academicYearId);
 const assignments=d.transportAssignments.filter(row=>assignmentActive(row)&&serviceOpen509(d,row)&&same(row.routeId,idValue)),trips=d.transportTrips292.filter(row=>active(row)&&same(row.routeId,idValue)&&['scheduled','in_progress','delayed','emergency'].includes(row.status)),requests=d.transportRequests292.filter(row=>active(row)&&serviceOpen509(d,row)&&same(row.routeId,idValue)&&['pending','waitlisted','approved'].includes(row.status));
 if(assignments.length||trips.length||requests.length)throw Error('المسار مرتبط بـ '+assignments.length+' اشتراك و'+trips.length+' رحلة مفتوحة و'+requests.length+' طلب؛ انقلها أو ألغها أولًا.');
 if(String(reason).trim().length<3)throw Error('اكتب سبب حذف المسار.');const before=clone(route);Object.assign(route,{active:false,status:'inactive',deletedAt:now(),deletedBy:String(user.id),deletionReason:String(reason).trim(),updatedAt:now()});
 for(const stop of d.routeStops292.filter(row=>active(row)&&same(row.routeId,idValue))){const old=clone(stop);Object.assign(stop,{active:false,deletedAt:now(),updatedAt:now()});audit(d,user,'archiveStop','routeStops292',stop.id,old,stop,reason);}
 audit(d,user,'archiveRoute','routes',route.id,before,route,reason);return route;
}
// Keep the single-record path for approvals. Within a view, group open subscriptions once.
function capacityReader758(d){
 init(d);
 const all=[],buses=new Map(),routes=new Map(),first=list=>{
  const map=new Map();
  for(const row of list){const id=String(row.id??'');if(!map.has(id))map.set(id,row);}
  return id=>map.get(String(id??''));
 };
 const routeById=first(d.routes),vehicleById=first(d.buses);
 const put=(map,id,row)=>{if(!id)return;const k=String(id);if(!map.has(k))map.set(k,[]);map.get(k).push(row);};
 for(const row of d.transportAssignments)if(assignmentActive(row)&&serviceOpen509(d,row)){
  all.push(row);put(buses,String(row.busId??''),row);put(routes,String(row.routeId??''),row);
 }
 const counts=new Map();
 return function read({routeId='',busId='',yearId='',excludeStudentId='',month=''}={}){
  const route=routeById(routeId),vehicle=vehicleById(busId||route?.busId||route?.vehicleId),busKey=vehicle?.id||busId;
  function passengers(map,id){
   const key=JSON.stringify([!id?'all':map===buses?'bus':'route',String(id||''),String(yearId||''),String(excludeStudentId||''),month]);
   if(!counts.has(key)){
    const entries=id?map.get(String(id))||[]:all;
    counts.set(key,passengerCount509(entries.filter(row=>(!yearId||!row.yearId||same(row.yearId,yearId))&&(!excludeStudentId||staffPassenger509(row)||!same(row.studentId,excludeStudentId))),month));
   }
   return counts.get(key);
  }
  return capacityTotals758(route,vehicle,passengers(buses,busKey),passengers(routes,routeId));
 };
}
function capacityTotals758(route,vehicle,busUsed,routeUsed){const busLimit=vehicleCapacity(vehicle)||Infinity,routeLimit=Number(route?.capacity)>0?Number(route.capacity):Infinity,busLeft=busLimit-busUsed,routeLeft=routeLimit-routeUsed,byBus=busLeft<=routeLeft,limit=byBus?busLimit:routeLimit,used=byBus?busUsed:routeUsed,available=Math.min(busLeft,routeLeft);return {limit:Number.isFinite(limit)?limit:0,used,available:Number.isFinite(available)?Math.max(0,available):0,full:Number.isFinite(available)&&available<=0,busUsed,routeUsed};}
function capacity(d,{routeId='',busId='',yearId='',excludeStudentId='',month=''}={}){init(d);const route=d.routes.find(row=>same(row.id,routeId)),vehicle=d.buses.find(row=>same(row.id,busId||route?.busId||route?.vehicleId)),busKey=vehicle?.id||busId,entries=d.transportAssignments.filter(assignmentActive).filter(row=>serviceOpen509(d,row)&&(!yearId||!row.yearId||same(row.yearId,yearId))&&(!excludeStudentId||staffPassenger509(row)||!same(row.studentId,excludeStudentId))),busUsed=passengerCount509(entries.filter(row=>!busKey||same(row.busId,busKey)),month),routeUsed=passengerCount509(entries.filter(row=>!routeId||same(row.routeId,routeId)),month);return capacityTotals758(route,vehicle,busUsed,routeUsed);}
function calculateFee(d,route,stop,subscriptionType='roundTrip'){const cfg=policy(d);let fee=Number(route?.fee||0);if(cfg.billingCycle==='monthly')fee=Number(route?.monthlyFee??fee);else if(cfg.billingCycle==='annual')fee=Number(route?.annualFee??fee);else fee=Number(route?.termFee??fee);if(cfg.feeMethod==='stop'&&Number(stop?.fee)>=0)fee=Number(stop.fee);if(subscriptionType==='morning'||subscriptionType==='return')fee=round(fee/2);return Math.max(0,round(fee));}
function requestSave(d,user,input={}){
 init(d);const old=input.id?d.transportRequests292.find(row=>same(row.id,input.id)):null,portal=input.source==='parent'||input.source==='student';
 if(input.id&&!old)throw Error('طلب النقل غير موجود.');
 if(old){requirePermission(d,user,'edit');if(!['pending','waitlisted'].includes(old.status)||old.type==='refund')throw Error('يمكن تعديل طلب الاشتراك المعلق فقط؛ الاشتراك المعتمد يعدل من سجل الاشتراكات.');if(!same(old.studentId,input.studentId)||!same(old.yearId,input.yearId||old.yearId))throw Error('لا يمكن تغيير طالب أو سنة طلب قائم.');}
 else if(portal){if(!policy(d).parentRequests)throw Error('طلبات النقل من البوابة موقوفة حسب سياسة المدرسة.');}
 else requirePermission(d,user,'add');
 const student=d.students.find(row=>same(row.id,input.studentId));if(!active(student))throw Error('الطالب غير موجود أو غير فعال.');
 const yearId=String(old?.yearId||input.yearId||d.settings.academicYearId||''),route=d.routes.find(row=>same(row.id,input.routeId));assertOpenYear(d,yearId);if(!active(route)||!same(route.yearId||yearId,yearId))throw Error('المسار غير متاح للسنة المحددة.');
 const stop=input.stopId?d.routeStops292.find(row=>same(row.id,input.stopId)&&same(row.routeId,route.id)):null;if(input.stopId&&!active(stop))throw Error('المحطة لا تتبع المسار المحدد.');
 const subscriptionType=['roundTrip','morning','return'].includes(input.subscriptionType)?input.subscriptionType:'roundTrip';if(subscriptionType==='morning'&&!policy(d).allowMorningOnly||subscriptionType==='return'&&!policy(d).allowReturnOnly)throw Error('نوع الاشتراك غير متاح حسب سياسة المدرسة.');
 const duplicate=d.transportRequests292.find(row=>!same(row.id,old?.id)&&active(row)&&same(row.studentId,student.id)&&same(row.yearId,yearId)&&(['pending','waitlisted'].includes(row.status)||row.status==='approved'&&(!row.assignmentId||d.transportAssignments.some(a=>same(a.id,row.assignmentId)&&assignmentActive(a)))));if(duplicate){if(old)throw Error('للطالب طلب نقل آخر قائم في السنة نفسها.');return duplicate;}
 const externalTransport=input.externalTransport===true||old?.externalTransport===true&&input.externalTransport!==false;
 if(externalTransport&&(portal||!admin(user)))throw Error('ربط النقل باتفاق مباشر مع السائق متاح للإدارة فقط.');
 const requestedFee=externalTransport?0:input.requestedFee!=null&&input.requestedFee!==''&&admin(user)?Number(input.requestedFee):calculateFee(d,route,stop,subscriptionType);if(!Number.isFinite(requestedFee)||requestedFee<0)throw Error('رسم النقل يجب أن يكون صفرًا أو مبلغًا موجبًا.');
 const stamp=now(),before=clone(old),record={...old,id:old?.id||input.id||makeId('TRQ'),number:old?.number||String(input.number||'TRQ-'+String(d.transportRequests292.length+1).padStart(6,'0')),type:'subscription',source:old?.source||String(input.source||'office'),studentId:String(student.id),studentName:name(student),classId:String(old?.classId||input.classId||studentClass(d,student.id,yearId)),routeId:String(route.id),busId:String(route.busId||route.vehicleId||''),stopId:String(stop?.id||''),subscriptionType,yearId,branchId:String(old?.branchId||input.branchId||route.branchId||student.branchId||''),requestedFee:round(requestedFee),...(externalTransport?{externalTransport:true}:{}),notes:String(input.notes||''),status:'pending',active:true,createdAt:old?.createdAt||stamp,createdBy:old?.createdBy||String(user?.id||''),updatedAt:stamp,updatedBy:String(user?.id||'')};
 if(!externalTransport)delete record.externalTransport;
 if(old){if(!externalTransport)delete old.externalTransport;Object.assign(old,record);for(const wait of d.transportWaitlist292.filter(row=>active(row)&&same(row.requestId,record.id))){const prior=clone(wait);Object.assign(wait,{status:'cancelled',active:false,cancelledAt:stamp,updatedAt:stamp});audit(d,user,'cancelWaitlist','transportWaitlist292',wait.id,prior,wait,'تعديل طلب النقل');}}else d.transportRequests292.push(record);
 audit(d,user,old?'updateRequest':'createRequest','transportRequests292',record.id,before,record,old?'تعديل طلب اشتراك نقل':'طلب اشتراك نقل');return old||record;
}
function cancelRequest(d,user,requestId,input={}){
 requirePermission(d,user,input.remove===true?'delete':'edit');init(d);const request=d.transportRequests292.find(row=>same(row.id,requestId));if(!request)throw Error('طلب النقل غير موجود.');
 if(request.status==='cancelled'&&input.remove!==true)return request;
 if(!['pending','waitlisted','cancelled'].includes(request.status)||request.type==='refund'||request.assignmentId||request.invoiceId)throw Error('الطلب مرتبط باشتراك أو أثر مالي؛ عالجه من سجل الاشتراكات أو المالية.');
 assertOpenYear(d,request.yearId);const reason=String(input.reason||'').trim();if(reason.length<5)throw Error('اكتب سببًا واضحًا من خمسة أحرف على الأقل.');
 if(d.transportAssignments.some(row=>same(row.requestId,request.id))||d.invoices.some(row=>same(row.transportRequestId,request.id)||same(row.id,'TRN-INV-'+request.id)))throw Error('للطلب أثر مرتبط؛ لا يمكن حذفه أو إلغاؤه دون مراجعة الاشتراك.');
 const before=clone(request),stamp=now();for(const wait of d.transportWaitlist292.filter(row=>same(row.requestId,request.id))){const prior=clone(wait);if(input.remove===true)d.transportWaitlist292.splice(d.transportWaitlist292.indexOf(wait),1);else Object.assign(wait,{status:'cancelled',active:false,cancelledAt:stamp,updatedAt:stamp});audit(d,user,input.remove===true?'deleteWaitlist':'cancelWaitlist','transportWaitlist292',wait.id,prior,input.remove===true?null:wait,reason);}
 if(input.remove===true)d.transportRequests292.splice(d.transportRequests292.indexOf(request),1);else Object.assign(request,{status:'cancelled',active:false,cancelledAt:stamp,cancelledBy:String(user?.id||''),cancellationReason:reason,updatedAt:stamp,updatedBy:String(user?.id||'')});
 audit(d,user,input.remove===true?'deleteRequest':'cancelRequest','transportRequests292',request.id,before,input.remove===true?null:request,reason);return request;
}
function erp(){if(typeof module==='object'&&module.exports)try{return require('./erp-core.js');}catch(_){return null;}return globalThis.SchoolErpCore;}
function finance(){if(typeof module==='object'&&module.exports)try{return require('./finance-core.js');}catch(_){return null;}return globalThis.SchoolFinanceCore;}
// The native verifier alone owns a disposable replay image and its SQL rollback.
// Browser/Node business actions retain their complete original rollback tables.
function snapshotTables(d,keys){if(typeof module!=='object'&&globalThis.__nativeOwnedTransportReplay432===d)return null;return Object.fromEntries(keys.map(key=>[key,clone(rows(d,key))]));}
function restoreTables(d,snapshot){if(!snapshot)return;for(const [key,value]of Object.entries(snapshot)){if(key.includes('.'))d.v12[key.split('.')[1]]=value;else d[key]=value;}}
function notify(d,user,studentId,title,message,type='النقل المدرسي',extra={}){init(d);const student=d.students.find(row=>same(row.id,studentId)),guardianIds=new Set([student?.guardianId,student?.parentId,...d.studentGuardians292.filter(row=>active(row)&&same(row.studentId,studentId)).map(row=>row.guardianId)].filter(Boolean).map(String)),recipients=d.users.filter(account=>same(account.studentId,studentId)||guardianIds.has(String(account.guardianId||account.parentId||''))).map(account=>String(account.id)).filter(id=>!same(id,user?.id));if(!recipients.length)return null;const record={id:makeId('TRN-NOT'),type,title,message,studentId:String(studentId||''),recipients:[...new Set(recipients)],createdAt:now(),createdBy:String(user?.id||''),createdByName:name(user)||String(user?.username||''),priority:extra.priority||'normal',...extra};d.v12.notifications.unshift(record);return record;}
function history(d,user,assignment,action,before,reason='',extra={}){const row={id:makeId('TRH'),assignmentId:String(assignment?.id||''),studentId:String(assignment?.studentId||before?.studentId||''),yearId:String(assignment?.yearId||before?.yearId||''),action,reason:String(reason||''),before:clone(before),after:clone(assignment),createdAt:now(),createdBy:String(user?.id||''),...extra};d.transportHistory292.push(row);audit(d,user,action,'transportAssignments',assignment?.id||before?.id,before,assignment,reason);return row;}
function approveRequest(d,user,requestId,input={}){
 requirePermission(d,user,'approve');init(d);assertSensitiveOnline(d,input.isOnline,'اعتماد اشتراك النقل');const request=d.transportRequests292.find(row=>same(row.id,requestId));if(!request)throw Error('طلب النقل غير موجود.');const requestBefore465=clone(request);if(request.status==='approved'&&request.assignmentId)return d.transportAssignments.find(row=>same(row.id,request.assignmentId));if(request.status!=='pending'&&request.status!=='waitlisted')throw Error('الطلب ليس بانتظار الاعتماد.');if(policy(d).separationOfDuties&&same(request.createdBy,user?.id)&&!admin(user))throw Error('فصل المهام يمنع منشئ الطلب من اعتماده.');assertOpenYear(d,request.yearId);const route=d.routes.find(row=>same(row.id,input.routeId||request.routeId)),vehicle=d.buses.find(row=>same(row.id,input.busId||route?.busId||route?.vehicleId));if(!active(route)||!active(vehicle)||['maintenance','out_of_service'].includes(String(vehicle.status)))throw Error('المسار أو المركبة غير متاحين للاعتماد.');validateDriver(d,input.driverId||route.driverId||vehicle.driverId);const stop=request.stopId&&d.routeStops292.find(row=>same(row.id,request.stopId)&&same(row.routeId,route.id));if(request.stopId&&!active(stop))throw Error('محطة الطالب غير متاحة.');const occupancy=capacity(d,{routeId:route.id,busId:vehicle.id,yearId:request.yearId,excludeStudentId:request.studentId});if(occupancy.full&&!policy(d).allowOverCapacity&&!input.overrideCapacity){if(!policy(d).allowWaitlist)throw Error('المسار مكتمل السعة ولا تسمح السياسة بقائمة انتظار.');request.status='waitlisted';request.updatedAt=now();let wait=d.transportWaitlist292.find(row=>active(row)&&same(row.requestId,request.id));if(!wait){wait={id:makeId('WAIT'),requestId:request.id,studentId:request.studentId,routeId:route.id,yearId:request.yearId,priority:d.transportWaitlist292.filter(active).filter(row=>same(row.routeId,route.id)&&same(row.yearId,request.yearId)).length+1,status:'waiting',active:true,createdAt:now(),createdBy:String(user?.id||'')};d.transportWaitlist292.push(wait);audit(d,user,'createWaitlist','transportWaitlist292',wait.id,null,wait,'السعة مكتملة');}audit(d,user,'waitlist','transportRequests292',request.id,requestBefore465,request,'السعة مكتملة');return wait;}if(input.overrideCapacity&&policy(d).capacityOverrideRequiresManager&&!admin(user))throw Error('تجاوز السعة يتطلب اعتماد المدير.');
 const externalTransport=request.externalTransport===true;const service=erp();if(!externalTransport&&!service?.invoice)throw Error('محرك فواتير المدرسة غير متاح.');const student=d.students.find(row=>same(row.id,request.studentId)),classId=request.classId||studentClass(d,request.studentId,request.yearId),fee=externalTransport?0:round(input.fee??request.requestedFee??calculateFee(d,route,stop,request.subscriptionType)),invoiceId=String(input.invoiceId||'TRN-INV-'+request.id),term=String(input.term||d.settings.activeTerm||'الفصل الأول'),snapshot=snapshotTables(d,['invoices','transportAssignments','studentInvoiceReturns','transportRequests292','transportWaitlist292','transportHistory292','v12.journalEntries','v12.journalLines','v12.notifications','v12.operationLedger']);
 try{
 if(!Number.isFinite(fee)||fee<0)throw Error('رسم النقل غير صالح.');
 const existing=d.transportAssignments.find(row=>assignmentActive(row)&&same(row.studentId,student.id)&&same(row.yearId,request.yearId));
 if(existing&&(!same(existing.routeId,route.id)||!same(existing.busId,vehicle.id)||existing.requestId&&!same(existing.requestId,request.id)))throw Error('يوجد اشتراك نقل فعال مختلف؛ عدله من سجل الاشتراكات أو ألغِ الطلب المكرر.');
 const assignmentBefore=clone(existing)||null;let invoice=existing?.invoiceId?d.invoices.find(row=>same(row.id,existing.invoiceId)):null;
 if(existing&&externalTransport!==(existing.externalTransport===true))throw Error('ألغِ الارتباط القائم قبل تغيير طريقة النقل.');
 if(existing&&existing.invoiceId&&(!invoice||!active(invoice)||!same(invoice.studentId,student.id)))throw Error('فاتورة الاشتراك القائم تحتاج مراجعة قبل ربط الطلب.');
 if(!existing&&fee>0){invoice=d.invoices.find(row=>same(row.id,invoiceId))||service.invoice(d,user,{id:invoiceId,studentId:student.id,classId,yearId:request.yearId,term,date:day(input.date||now()),discount:round(input.discount||0),items:[{type:'fee',name:'رسوم النقل المدرسي - '+name(route),definitionName:'رسوم النقل المدرسي',isTransport:true,busId:vehicle.id,routeId:route.id,driverId:input.driverId||route.driverId||vehicle.driverId||'',unitPrice:fee,quantity:1,feeType:'transport',serviceCode:'transport',term}]});const accounting=finance();if(accounting?.postInvoiceJournal&&!d.v12.journalEntries.some(row=>row.sourceType==='invoice'&&same(row.sourceId,invoice.id)))accounting.postInvoiceJournal(d,user,invoice);}
 let assignment=existing||d.transportAssignments.find(row=>invoice&&same(row.invoiceId,invoice.id));if(!assignment&&fee===0){assignment={id:'TRN-FREE-'+request.id,createdAt:now(),createdBy:String(user?.id||'')};d.transportAssignments.push(assignment);}if(!assignment)throw Error('تعذر إنشاء اشتراك النقل من الفاتورة.');
 const effectiveFee=existing?round(existing.fee):fee;Object.assign(assignment,{requestId:request.id,studentId:student.id,classId,routeId:route.id,busId:vehicle.id,stopId:String(stop?.id||''),subscriptionType:existing?.subscriptionType||request.subscriptionType,fee:effectiveFee,...(externalTransport?{externalTransport:true}:{}),freeTransport:!invoice&&effectiveFee===0,invoiceId:invoice?.id||'',yearId:request.yearId,branchId:request.branchId,status:'active',active:true,driverId:String(input.driverId||route.driverId||vehicle.driverId||''),supervisorId:String(route.supervisorId||''),approvedAt:now(),approvedBy:String(user?.id||''),updatedAt:now()});
 Object.assign(request,{status:'approved',assignmentId:assignment.id,invoiceId:invoice?.id||'',approvedAt:now(),approvedBy:String(user?.id||''),updatedAt:now()});audit(d,user,'approveRequest','transportRequests292',request.id,requestBefore465,request,'اعتماد طلب النقل');
 for(const wait of d.transportWaitlist292.filter(row=>same(row.requestId,request.id)&&active(row))){const prior=clone(wait);Object.assign(wait,{status:'promoted',active:false,promotedAt:now(),assignmentId:assignment.id});audit(d,user,'promoteWaitlist','transportWaitlist292',wait.id,prior,wait,'اعتماد طلب النقل');}
 history(d,user,assignment,'approveSubscription',assignmentBefore,'اعتماد طلب النقل',{requestId:request.id,invoiceId:invoice?.id||''});notify(d,user,student.id,externalTransport?'تم تسجيل مسار النقل الخارجي':'تم اعتماد النقل المدرسي',externalTransport?'تم تسجيل مسار '+name(route)+' للتنسيق. السداد باتفاق مباشر مع الناقل.':'اعتمد اشتراك '+name(route)+'، ويمكن متابعة التفاصيل من بوابة الطالب.','النقل المدرسي',{routeId:route.id});return assignment;
 }catch(error){restoreTables(d,snapshot);throw error;}
}
function directAssign(d,user,input={}){requirePermission(d,user,'add');const existing=d.transportAssignments.find(row=>assignmentActive(row)&&same(row.studentId,input.studentId)&&same(row.yearId,input.yearId||d.settings.academicYearId));if(existing)return existing;const request=requestSave(d,user,{...input,source:'office'});return approveRequest(d,user,request.id,input);}
function createAdjustmentInvoice(d,user,assignment,amount,route,input={}){if(amount<=0)return null;const service=erp(),student=d.students.find(row=>same(row.id,assignment.studentId)),classId=assignment.classId||studentClass(d,student.id,assignment.yearId),invoice=service.invoice(d,user,{id:input.invoiceId||makeId('TRN-ADJ'),studentId:student.id,classId,yearId:assignment.yearId,term:input.term||d.settings.activeTerm||'الفصل الأول',date:day(input.date||now()),discount:0,items:[{type:'fee',name:'فرق رسوم نقل - '+name(route),definitionName:'فرق رسوم نقل',isTransport:true,busId:assignment.busId,routeId:route.id,unitPrice:amount,quantity:1,feeType:'transportAdjustment',serviceCode:'transport-adjustment'}]});const accounting=finance();if(accounting?.postInvoiceJournal&&!d.v12.journalEntries.some(row=>row.sourceType==='invoice'&&same(row.sourceId,invoice.id)))accounting.postInvoiceJournal(d,user,invoice);return invoice;}
// New clients opt in explicitly. Historical transport returns keep their old
// meaning; a missing posting is never silently backfilled by this operation.
function creditServices737(){return typeof module==='object'&&module.exports?{A:require('./accounting-v56-core.js'),Y:require('./financial-year326-core.js'),L:require('./ledger250-core.js'),R:require('./role-permissions292-core.js')}:{A:globalThis.SchoolAccountingV56Core,Y:globalThis.SchoolFinancialYear326,L:globalThis.SchoolLedger250,R:globalThis.SchoolRolePermissions292Core};}
function creditAmount737(value,label){if(!(['number','string'].includes(typeof value))||typeof value==='string'&&!value.trim())throw Error(label+' مطلوب بقيمة رقمية صالحة.');return amount512(value,label);}
function creditCommand737(d,action,assignmentId,input){
 if(input.transportCreditVersion737!==737)throw Error('إصدار تسوية النقل غير معتمد.');
 if(input.refundAccountId||Number(input.cashRefundAmount||0)>0)throw Error('هذه التسوية تخفض المديونية وتحفظ الزائد رصيدًا دائنًا؛ الاسترداد النقدي غير متاح من تغيير اشتراك النقل.');
 const id=String(input.creditId||input.operationId||makeId('TC737'));if(!/^[A-Za-z0-9_-]{4,64}$/.test(id))throw Error('معرف تسوية النقل غير صالح.');
 const prior=rows(d,'transportHistory292').find(h=>h.transportCredit737?.id===id),a=rows(d,'transportAssignments').find(a=>same(a.id,assignmentId)),stamp=String(input.at||prior?.transportCredit737?.at||now());
 if(!a)throw Error('اشتراك النقل غير موجود.');if(!Number.isFinite(Date.parse(stamp))||new Date(stamp).toISOString()!==stamp)throw Error('توقيت تسوية النقل غير صالح.');
 const reason=String(input.reason||'').trim();if(reason.length<5||reason.length>400)throw Error('اكتب سببًا واضحًا لتسوية النقل من خمسة أحرف إلى 400 حرف.');
 const command={version:737,id,action,assignmentId:String(assignmentId),at:stamp,date:day(input.date||prior?.transportCredit737?.date||stamp),reason};
 if(action==='change')Object.assign(command,{routeId:String(input.routeId||''),busId:String(input.busId||''),stopId:String(input.stopId||''),subscriptionType:String(input.subscriptionType||a.subscriptionType||'roundTrip'),fee:creditAmount737(input.fee,'الرسم الجديد'),overrideCapacity:input.overrideCapacity===true});
 else if(action==='cancel')Object.assign(command,{refundAmount:policy({...d,settings:clone(d.settings),v12:{...d.v12}})?.refundMethod==='none'?0:creditAmount737(input.refundAmount,'مبلغ تخفيض رسوم النقل')});
 else throw Error('عملية تسوية النقل غير معتمدة.');
 if(prior&&!same(JSON.stringify(prior.transportCredit737),JSON.stringify(command)))throw Error('معرف تسوية النقل مستخدم بطلب مختلف.');
 return {command,prior};
}
function assignmentCredit737(d,user,action,assignmentId,input){
 const {command,prior}=creditCommand737(d,action,assignmentId,input),F=finance(),{A,Y,L,R}=creditServices737();
 // An isolated financial draft keeps failed permission, lineage and account
 // checks from leaving a changed route, partial credit or altered chart.
 const detached=value=>globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.cloneJson(value):clone(value),work={...d,settings:detached(d.settings||{}),v12:{...d.v12}};
 const top=['invoices','transportAssignments','studentInvoiceReturns','transportHistory292','financialAccounts','financialVouchers','payments','expenses','bookPurchases'];
 const nested=['journalEntries','journalLines','operationLedger','notifications','studentCreditApplications326','accounts','ledger250'];
 for(const key of top)work[key]=detached(rows(d,key));for(const key of nested)work.v12[key]=detached(d.v12?.[key]??(key==='ledger250'?{}:[]));
 requirePermission(work,user,'edit');assertSensitiveOnline(work,input.isOnline,'تسوية اشتراك النقل');erp().requireRight(work,user,'finance','add');L.admin(user);
 const a=work.transportAssignments.find(a=>same(a.id,assignmentId));
 if(R?.recordAllowed&&!R.recordAllowed(work,user,a,{module:'finance',dataType:'financial'})||user.branchId&&!user.isFullAdmin&&a.branchId&&!same(a.branchId,user.branchId))throw Error('اشتراك النقل خارج نطاق الفرع المسموح.');
 if(prior){if(!same(prior.createdBy,user?.id))throw Error('منفذ تسوية النقل السابقة مختلف.');const credit=rows(d,'studentInvoiceReturns').find(r=>same(r.id,command.id));return action==='cancel'?{assignment:rows(d,'transportAssignments').find(a=>same(a.id,assignmentId)),refundAmount:command.refundAmount,financial:credit||null}:{assignment:rows(d,'transportAssignments').find(a=>same(a.id,assignmentId)),difference:Number(prior.difference||0),adjustment:credit||null};}
 if(!assignmentActive(a)||a.externalTransport===true||staffPassenger509(a))throw Error('التسوية المالية تحتاج اشتراك طالب مدرسي فعالًا.');
 if(!same(a.yearId,work.settings.academicYearId))throw Error('اختر سنة اشتراك النقل الحالية قبل التسوية.');Y.assertOpen(work,a.yearId);date512(work,a.yearId,command.date,'تاريخ تسوية النقل');F.assertFinancialDateOpen(work,command.date,a.yearId);
 const before=clone(a);let amount,difference=0,route=null,vehicle=null,stop=null;
 if(action==='change'){
  route=work.routes.find(r=>same(r.id,command.routeId));vehicle=work.buses.find(b=>same(b.id,command.busId||route?.busId||route?.vehicleId));stop=command.stopId?rows(work,'routeStops292').find(s=>same(s.id,command.stopId)&&same(s.routeId,command.routeId)):null;
  if(!active(route)||!active(vehicle)||['maintenance','out_of_service'].includes(String(vehicle.status))||command.stopId&&!active(stop)||route.busId&&!same(route.busId,vehicle.id))throw Error('اختر مسارًا ومركبة ومحطة متوافقة وفعالة.');
  const occupancy=capacity(work,{routeId:route.id,busId:vehicle.id,yearId:a.yearId,excludeStudentId:a.studentId});if(occupancy.full&&!policy(work).allowOverCapacity&&!command.overrideCapacity)throw Error('المسار الجديد مكتمل السعة.');
  difference=round(command.fee-Number(a.fee||0));if(difference>0)throw Error('تسوية التخفيض لا تنشئ زيادة رسوم؛ أصدر فاتورة فرق موثقة قبل تغيير الرسم.');amount=-difference;
 }else{amount=command.refundAmount;if(amount>Number(a.fee||0)+.001)throw Error('التخفيض أكبر من رسوم الاشتراك المتبقية.');}
 const invoice=work.invoices.find(i=>same(i.id,a.invoiceId)),currency=String(invoice?.currency||work.settings.legacyCurrency||work.settings.baseCurrency||'YER').toUpperCase(),base=String(work.settings.baseCurrency||'YER').toUpperCase();let credit=null;
 if(amount>0){
  if(!invoice||!active(invoice)||invoice.returnId||['pending','rejected'].includes(invoice.approvalStatus)||!same(invoice.studentId,a.studentId)||!same(invoice.yearId,a.yearId))throw Error('تخفيض النقل يحتاج فاتورة أصلية معتمدة وفعالة تخص الطالب والسنة.');
  if(currency!==base)throw Error('تسوية النقل بهذه الشاشة متاحة بالعملة الأساسية فقط؛ لا تغيّر فاتورة العملة الأجنبية قبل تسوية سعرها الدفتري.');
  if(command.date<day(invoice.date||invoice.createdAt))throw Error('تاريخ التخفيض لا يسبق الفاتورة الأصلية.');
  if(R?.recordAllowed&&!R.recordAllowed(work,user,invoice,{module:'finance',dataType:'financial'}))throw Error('الفاتورة خارج نطاق صلاحية المستخدم.');
  const existing=work.studentInvoiceReturns.filter(r=>active(r)&&same(r.invoiceId,invoice.id));
  if(existing.some(r=>r.source!=='transport292'||r.transportCreditVersion737!==737||!work.v12.journalEntries.some(j=>same(j.id,r.journalId)&&j.status==='posted'&&j.transportCredit737?.version===737&&same(j.transportCredit737.creditId,r.id))))throw Error('توجد تسوية نقل تاريخية غير مربوطة بقيد محاسبي؛ راجع أصلها قبل إضافة تخفيض جديد.');
  if(work.transportHistory292.some(h=>same(h.assignmentId,a.id)&&h.action==='changeSubscription'&&Number(h.difference)>0))throw Error('الاشتراك مرتبط بفاتورة زيادة سابقة؛ يلزم تحديد فواتير الفرق وتسويتها قبل التخفيض من هذه الشاشة.');
  const amounts=invoiceTransport734(work,invoice),service=amounts.lines;
  if(service.length!==1||Math.abs(Number(a.fee)-amounts.billed)>.011||amount>amounts.billed+.001)throw Error('رسوم الاشتراك لا تطابق بند النقل المتبقي في الفاتورة الأصلية؛ راجع الفترات وفواتير الفرق قبل التسوية.');
  const source=work.v12.journalEntries.filter(j=>active(j)&&j.status==='posted'&&j.sourceType==='invoice'&&same(j.sourceId,invoice.id));
  if(source.length!==1||work.v12.journalEntries.some(j=>active(j)&&(same(j.reversesJournalId,source[0]?.id)||j.sourceType==='invoice-reversal'&&same(j.sourceId,invoice.id))))throw Error('التسوية تحتاج قيد الفاتورة الأصلي المرحّل دون عكس.');
  const original=source[0],lines=work.v12.journalLines.filter(l=>same(l.journalId,original.id)),ar=round(lines.filter(l=>l.accountId==='1103-AR'&&same(l.studentId,invoice.studentId)).reduce((n,l)=>n+Number(l.debit||0)-Number(l.credit||0),0)),item=invoice.items[service[0].lineIndex],revenueAccountId=String(item.revenueAccountId||'4101-FEES');
  if(Math.abs(ar-Number(invoice.total))>.011||!lines.some(l=>l.accountId===revenueAccountId&&Number(l.credit)>0))throw Error('قيد الفاتورة لا يثبت قيمة الذمة وحساب إيراد النقل بالعملة الأساسية.');
  for(const [accountId,type]of [[revenueAccountId,'revenue'],['1103-AR','asset']]){const account=work.v12.accounts.find(a=>same(a.id,accountId));if(!account||!active(account)||account.type!==type||account.posting===false||account.level!=null&&Number(account.level)!==5)throw Error('حساب إيراد النقل أو ذمم الطلاب غير صالح للترحيل.');}
  const journalId='TRN-JV-'+command.id,applicationId='TRN-APPLY-'+command.id,applied=round(Math.min(amount,F.remaining(invoice))),branchId=String(invoice.branchId||a.branchId||''),chart=JSON.stringify(work.v12.accounts);
  if(work.v12.journalEntries.some(j=>same(j.id,journalId))||work.studentInvoiceReturns.some(r=>same(r.id,command.id)))throw Error('معرف تسوية النقل مرتبط بعملية سابقة غير مكتملة.');
  const journal=A.postJournal(work,user,{number:'TRC-'+command.id,date:command.date,yearId:invoice.yearId,reference:'TRC737|'+command.id,description:'تخفيض رسوم النقل — '+command.reason,lines:[{accountId:revenueAccountId,debit:amount,branchId},{accountId:'1103-AR',credit:amount,studentId:invoice.studentId,branchId}]});
  if(chart!==JSON.stringify(work.v12.accounts))throw Error('دليل الحسابات يحتاج مراجعة قبل تسوية النقل؛ لم تحفظ العملية.');
  const generated=journal.id;Object.assign(journal,{id:journalId,sourceId:journalId,createdAt:command.at,updatedAt:command.at,transportCredit737:{version:737,creditId:command.id,assignmentId:String(a.id),invoiceId:String(invoice.id),sourceJournalId:String(original.id),amount,currency,revenueAccountId}});
  for(const line of work.v12.journalLines)if(same(line.journalId,generated)){line.journalId=journalId;line.id=journalId+'-'+line.line;}
  const sourceAdjustmentId=Y.adjustmentId(journalId,'student',invoice.studentId);

  credit={id:command.id,number:'TRC-'+command.id,invoiceId:String(invoice.id),invoiceNumber:String(invoice.number||''),studentId:String(a.studentId),classId:String(a.classId||invoice.classId||''),branchId,yearId:String(a.yearId),assignmentId:String(a.id),items:[{name:'تسوية نقل مدرسي',quantity:1,unitPrice:amount}],total:amount,currency,date:command.date,reason:command.reason,status:'posted',source:'transport292',transportCreditVersion737:737,journalId,sourceAdjustmentId,applicationId:applied>0?applicationId:'',appliedAmount737:applied,retainedAmount737:round(amount-applied),createdAt:command.at,createdBy:String(user.id),createdByName:name(user)};work.studentInvoiceReturns.push(credit);
  if(applied>0){const application=F.applyStudentCredit(work,user,{id:applicationId,sourceAdjustmentId,targetInvoiceId:String(invoice.id),amount:applied,date:command.date});application.createdAt=command.at;invoice.updatedAt=command.at;const log=work.v12.operationLedger.find(l=>l.id==='AUD-'+applicationId);log.at=command.at;log.after=clone(application);}
 }
 if(action==='change')Object.assign(a,{routeId:String(route.id),busId:String(vehicle.id),stopId:String(stop?.id||''),driverId:String(route.driverId||vehicle.driverId||''),supervisorId:String(route.supervisorId||''),subscriptionType:command.subscriptionType,fee:command.fee,updatedAt:command.at,updatedBy:String(user.id)});
 else Object.assign(a,{status:'cancelled',active:false,cancelledAt:command.at,cancelledBy:String(user.id),cancellationReason:command.reason,refundAmount:amount,refundRecordId:credit?.id||'',updatedAt:command.at});
 const event=action==='change'?'changeSubscription':'cancelSubscription',extra=action==='change'?{difference,adjustmentId:credit?.id||''}:{refundAmount:amount,financialId:credit?.id||''};
 work.transportHistory292.push({id:'TRN-H-'+command.id,assignmentId:String(a.id),studentId:String(a.studentId),yearId:String(a.yearId),action:event,reason:command.reason,before,after:clone(a),createdAt:command.at,createdBy:String(user.id),...extra,transportCredit737:command});
 work.v12.operationLedger.push({id:'TRN-AUD-'+command.id,operationId:command.id,kind:'transportManagement292',action:event,table:'transportAssignments',recordId:String(a.id),reason:command.reason,userId:String(user.id),userName:name(user)||String(user.username||''),at:command.at,before,after:clone(a)});
 const notification=notify(work,user,a.studentId,action==='change'?'تم تحديث اشتراك النقل':'تم إلغاء اشتراك النقل',amount>0?'خُفضت رسوم النقل بمبلغ '+amount+' '+currency+'، وخُصم المتبقي من المديونية وحُفظ الزائد رصيدًا دائنًا.':command.reason);if(notification){notification.id='TRN-NOT-'+command.id;notification.createdAt=command.at;}
 for(const key of ['invoices','transportAssignments','studentInvoiceReturns','transportHistory292'])d[key]=work[key];d.v12=d.v12||{};for(const key of ['journalEntries','journalLines','operationLedger','notifications','studentCreditApplications326'])d.v12[key]=work.v12[key];
 return action==='cancel'?{assignment:a,refundAmount:amount,financial:credit}:{assignment:a,difference,adjustment:credit};
}
function creditAdjustment(d,user,assignment,amount,reason,input={}){if(amount<=0)return null;const invoice=d.invoices.find(row=>same(row.id,assignment.invoiceId)),record={id:input.creditId||makeId('TRN-CREDIT'),number:'TRC-'+String(d.studentInvoiceReturns.length+1).padStart(6,'0'),invoiceId:String(invoice?.id||''),invoiceNumber:String(invoice?.number||''),studentId:String(assignment.studentId),classId:String(assignment.classId||''),branchId:String(assignment.branchId||''),yearId:String(assignment.yearId||''),items:[{name:'تسوية نقل مدرسي',quantity:1,unitPrice:round(amount)}],total:round(amount),currency:String(invoice?.currency||d.settings.baseCurrency||'YER'),reason,status:'posted',source:'transport292',createdAt:now(),createdBy:String(user?.id||''),createdByName:name(user)};d.studentInvoiceReturns.push(record);if(input.refundAccountId){const core=finance();if(!core?.post)throw Error('محرك سندات الصرف غير متاح.');record.refundVoucherId=(core.post(d,user,{id:'REF-'+record.id,number:'REF-'+String(d.financialVouchers.length+1).padStart(6,'0'),type:'payment',date:day(input.date||now()),method:input.refundMethod||d.financialAccounts.find(row=>same(row.id,input.refundAccountId))?.type||'cash',accountId:input.refundAccountId,studentId:assignment.studentId,amount:record.total,currency:record.currency,partyName:name(d.students.find(row=>same(row.id,assignment.studentId))),expenseKind:'transportRefund',category:'استرداد رسوم نقل',description:reason,reference:record.number})).id;}return record;}
function changeAssignment(d,user,assignmentId,input={}){
 if(input.transportCreditVersion737!=null)return assignmentCredit737(d,user,'change',assignmentId,input);
 requirePermission(d,user,'edit');init(d);assertSensitiveOnline(d,input.isOnline,'تغيير اشتراك النقل');const assignment=d.transportAssignments.find(row=>same(row.id,assignmentId));if(!assignmentActive(assignment))throw Error('اشتراك النقل غير نشط.');assertOpenYear(d,assignment.yearId);const route=d.routes.find(row=>same(row.id,input.routeId));if(!active(route))throw Error('المسار الجديد غير متاح.');const vehicle=d.buses.find(row=>same(row.id,input.busId||route.busId||route.vehicleId));if(!active(vehicle)||['maintenance','out_of_service'].includes(String(vehicle.status)))throw Error('المركبة الجديدة غير متاحة.');const occupancy=capacity(d,{routeId:route.id,busId:vehicle.id,yearId:assignment.yearId,excludeStudentId:assignment.studentId});if(occupancy.full&&!policy(d).allowOverCapacity&&!input.overrideCapacity)throw Error('المسار الجديد مكتمل السعة.');const stop=input.stopId?d.routeStops292.find(row=>same(row.id,input.stopId)&&same(row.routeId,route.id)):null;if(input.stopId&&!active(stop))throw Error('المحطة الجديدة غير متاحة.');const newFee=assignment.externalTransport===true?0:round(input.fee??calculateFee(d,route,stop,input.subscriptionType||assignment.subscriptionType)),oldFee=round(assignment.fee),difference=round(newFee-oldFee),before=clone(assignment),snapshot=snapshotTables(d,['invoices','studentInvoiceReturns','transportAssignments','transportHistory292','financialVouchers','expenses','v12.journalEntries','v12.journalLines','v12.operationLedger']);try{Object.assign(assignment,{routeId:String(route.id),busId:String(vehicle.id),stopId:String(stop?.id||''),driverId:String(route.driverId||vehicle.driverId||''),supervisorId:String(route.supervisorId||''),subscriptionType:String(input.subscriptionType||assignment.subscriptionType||'roundTrip'),fee:newFee,updatedAt:now(),updatedBy:String(user?.id||'')});let adjustment=null;if(difference>0)adjustment=createAdjustmentInvoice(d,user,assignment,difference,route,input);else if(difference<0)adjustment=creditAdjustment(d,user,assignment,Math.abs(difference),String(input.reason||'فرق رسوم تغيير مسار النقل'),input);history(d,user,assignment,'changeSubscription',before,String(input.reason||'تغيير المسار'),{difference,adjustmentId:adjustment?.id||''});notify(d,user,assignment.studentId,'تم تحديث مسار النقل','تغير اشتراك النقل إلى '+name(route)+'.','النقل المدرسي',{routeId:route.id});return {assignment,difference,adjustment};}catch(error){restoreTables(d,snapshot);throw error;}}
function cancelAssignment(d,user,assignmentId,input={}){
 if(input.transportCreditVersion737!=null)return assignmentCredit737(d,user,'cancel',assignmentId,input);
 requirePermission(d,user,'edit');init(d);assertSensitiveOnline(d,input.isOnline,'إلغاء اشتراك النقل');const assignment=d.transportAssignments.find(row=>same(row.id,assignmentId));if(!assignmentActive(assignment))return assignment;const reason=String(input.reason||'').trim();if(reason.length<5)throw Error('اكتب سبب إلغاء واضحاً من خمسة أحرف على الأقل.');assertOpenYear(d,assignment.yearId);const before=clone(assignment),amount=policy(d).refundMethod==='none'?0:Math.max(0,Math.min(Number(assignment.fee||0),input.refundAmount!=null?round(input.refundAmount):round(Number(assignment.fee||0)-Number(input.usedAmount||0)))),invoice=d.invoices.find(row=>same(row.id,assignment.invoiceId)),snapshot=snapshotTables(d,['invoices','studentInvoiceReturns','transportAssignments','transportRequests292','transportHistory292','financialVouchers','payments','expenses','v12.journalEntries','v12.journalLines','v12.notifications','v12.operationLedger']);
 try{let financial=null;if(invoice&&active(invoice)&&Number(invoice.paid||0)<=0&&invoice.items?.length&&invoice.items.every(l=>l.isTransport===true||l.serviceCode==='transport')){const service=erp();if(service?.returnStudentInvoice)financial=service.returnStudentInvoice(d,user,invoice.id,reason);}else if(amount>0&&input.approveRefund===true)financial=creditAdjustment(d,user,assignment,amount,reason,input);else if(amount>0){const refund={id:makeId('TRQ-REFUND'),number:'TRR-'+String(d.transportRequests292.length+1).padStart(6,'0'),type:'refund',source:'office',studentId:assignment.studentId,assignmentId:assignment.id,invoiceId:assignment.invoiceId||'',yearId:assignment.yearId,branchId:assignment.branchId||'',requestedFee:amount,notes:reason,status:'pending_finance',active:true,createdAt:now(),createdBy:String(user?.id||'')};d.transportRequests292.push(refund);financial=refund;}Object.assign(assignment,{status:'cancelled',active:false,cancelledAt:now(),cancelledBy:String(user?.id||''),cancellationReason:reason,refundAmount:amount,refundRecordId:financial?.id||'',updatedAt:now()});history(d,user,assignment,'cancelSubscription',before,reason,{refundAmount:amount,financialId:financial?.id||''});notify(d,user,assignment.studentId,'تم إلغاء اشتراك النقل','أُلغي الاشتراك بسبب: '+reason+'.','النقل المدرسي',{priority:'high'});return {assignment,refundAmount:amount,financial};}catch(error){restoreTables(d,snapshot);throw error;}}
function bulkAssign(d,user,inputs=[]){requirePermission(d,user,'add');const snapshot=globalThis.SchoolLazyMedia723?.enabled()?globalThis.SchoolLazyMedia723.cloneJson(d):clone(d),results=[];try{for(const input of inputs)results.push(directAssign(d,user,input));return results;}catch(error){for(const key of Object.keys(d))delete d[key];Object.assign(d,snapshot);throw error;}}
function createTrip(d,user,input={}){
 requirePermission(d,user,'dispatch');init(d);
 const route=d.routes.find(row=>same(row.id,input.routeId)),yearId=String(input.yearId||route?.yearId||d.settings.academicYearId||'');
 if(!active(route)||route.yearId&&!same(route.yearId,yearId))throw Error('اختر مساراً فعالاً في السنة الدراسية المختارة.');
 const tripDate=date512(d,yearId,input.date||day(now()),'تاريخ الرحلة'),direction=input.direction||'morning',sequence=Number(input.sequence||1);
 if(!['morning','return'].includes(direction)||!Number.isSafeInteger(sequence)||sequence<1)throw Error('اتجاه الرحلة أو رقم تكرارها غير صالح.');
 const vehicle=d.buses.find(row=>same(row.id,input.busId||route.busId||route.vehicleId));
 if(!active(vehicle)||status306Blocked(String(vehicle.status)))throw Error('المركبة غير متاحة للرحلة.');
 if(route.branchId&&vehicle.branchId&&!same(route.branchId,vehicle.branchId))throw Error('مركبة الرحلة تقع في فرع مختلف عن المسار.');
 const driver=validateDriver(d,input.driverId||route.driverId||vehicle.driverId,tripDate);
 if(!driver)throw Error('حدد سائقاً فعالاً للرحلة أو اربط السائق بالمركبة أو المسار أولاً.');
 const supervisorId=input.supervisorId||route.supervisorId,supervisor=supervisorId?staffMember(d,supervisorId,'supervisor'):null;
 if(supervisorId&&!supervisor)throw Error('مشرف الرحلة غير متاح.');
 const naturalKey=[yearId,tripDate,route.id,direction,sequence].join('|'),prior=d.transportTrips292.find(row=>row.naturalKey===naturalKey);
 if(prior){if(!same(prior.busId,vehicle.id)||!same(prior.driverId,driver.id)||!same(prior.supervisorId,supervisor?.id||''))throw Error('الرحلة موجودة بمركبة أو سائق مختلف. استخدم إجراء الاستبدال على الرحلة نفسها.');return prior;}
 if(input.id&&d.transportTrips292.some(row=>same(row.id,input.id)))throw Error('معرف الرحلة مستخدم لسجل آخر.');
 const record={id:input.id||makeId('TRIP'),number:String(input.number||'TRIP-'+tripDate.replaceAll('-','')+'-'+String(d.transportTrips292.length+1).padStart(4,'0')),naturalKey,sequence,routeId:String(route.id),busId:String(vehicle.id),driverId:String(driver.id),supervisorId:String(supervisor?.id||''),direction,date:tripDate,yearId,branchId:String(route.branchId||''),status:'scheduled',scheduledAt:String(input.scheduledAt||''),notes:String(input.notes||''),active:true,createdAt:now(),createdBy:String(user?.id||'')};
 const occupied=tripStudents(d,record).length+d.transportAssignments.filter(row=>staffPassenger509(row)&&assignmentActive(row)&&same(row.routeId,route.id)&&same(row.yearId,yearId)&&row.salaryMonth===tripDate.slice(0,7)&&(!['morning','return'].includes(row.subscriptionType)||row.subscriptionType===direction)).length;
 if(!policy(d).allowOverCapacity&&vehicleCapacity(vehicle)>0&&occupied>vehicleCapacity(vehicle))throw Error('المركبة المختارة لا تتسع لركاب الرحلة.');
 d.transportTrips292.push(record);audit(d,user,'createTrip','transportTrips292',record.id,null,record,'إنشاء رحلة يومية');return record;
}
function tripInScope(d,user,trip){if(admin(user))return true;const sid=String(user?.staffId||user?.teacherId||'');return sid&&(same(trip?.driverId,sid)||same(trip?.supervisorId,sid));}
function startTrip(d,user,tripId,input={}){requirePermission(d,user,'dispatch');const trip=d.transportTrips292.find(row=>same(row.id,tripId));if(!active(trip)||!['scheduled','delayed'].includes(trip.status))throw Error('الرحلة غير قابلة للبدء.');if(!tripInScope(d,user,trip)&&!permission(d,user,'approve'))throw Error('هذه الرحلة ليست مسندة إلى حسابك.');assertOpenYear(d,trip.yearId);const before=clone(trip);Object.assign(trip,{status:'in_progress',startedAt:now(),startedBy:String(user?.id||''),odometerStart:Number(input.odometer||0),updatedAt:now()});audit(d,user,'startTrip','transportTrips292',trip.id,before,trip,'بدء الرحلة');return trip;}
function tripStudents(d,trip){return d.transportAssignments.filter(assignmentActive).filter(row=>!staffPassenger509(row)&&same(row.yearId,trip.yearId)&&same(row.routeId,trip.routeId)&&(!['morning','return'].includes(row.subscriptionType)||row.subscriptionType===trip.direction)&&(!row.from||row.from<=trip.date)&&(!row.to||row.to>=trip.date)&&(!row.startDate||row.startDate<=trip.date)&&(!row.endDate||row.endDate>=trip.date));}
function recordTripEvent(d,user,tripId,input={}){
 requirePermission(d,user,'recordEvent');init(d);const trip=d.transportTrips292.find(row=>same(row.id,tripId));if(!active(trip)||!['in_progress','delayed','emergency'].includes(trip.status))throw Error('الرحلة ليست قيد التنفيذ.');if(!tripInScope(d,user,trip)&&!permission(d,user,'approve'))throw Error('هذه الرحلة ليست مسندة إلى حسابك.');assertOpenYear(d,trip.yearId);const type=String(input.type||''),allowed=['board','exit','no_show','absent','delay','emergency','arrived_school','arrived_stop'];if(!allowed.includes(type))throw Error('نوع حدث الرحلة غير صالح.');if(policy(d).blockSensitiveOffline&&input.isOnline===false&&type==='emergency')throw Error('تسجيل الطوارئ يتطلب اتصالاً بالخادم.');let assignment=null,studentId=String(input.studentId||'');if(studentId){assignment=tripStudents(d,trip).find(row=>same(row.studentId,studentId));if(!assignment)throw Error('الطالب غير مشترك في هذه الرحلة.');}if(['board','exit','no_show','absent'].includes(type)&&!studentId)throw Error('حدد الطالب لهذا الحدث.');const semanticKey=[trip.id,studentId||'-',trip.direction,type].join('|'),prior=d.transportTripEvents292.find(row=>row.semanticKey===semanticKey);if(prior)return prior;const conflicting=d.transportTripEvents292.find(row=>same(row.tripId,trip.id)&&same(row.studentId,studentId)&&((type==='board'&&['no_show','absent'].includes(row.type))||(['no_show','absent'].includes(type)&&row.type==='board')));if(conflicting)throw Error('لا يمكن تسجيل صعود وغياب للطالب في الرحلة نفسها.');if(type==='exit'&&!d.transportTripEvents292.some(row=>same(row.tripId,trip.id)&&same(row.studentId,studentId)&&row.type==='board'))throw Error('سجل صعود الطالب قبل نزوله.');const tripBefore=clone(trip),chosenStop=d.routeStops292.find(row=>same(row.id,input.stopId||assignment?.stopId)&&active(row)&&same(row.routeId,trip.routeId)&&row.direction===trip.direction);if(input.stopId&&!chosenStop)throw Error('المحطة لا تنتمي إلى مسار الرحلة واتجاهها.');if(type==='arrived_stop'&&!chosenStop)throw Error('حدد محطة الرحلة لهذا الحدث.');const record={id:String(input.id||makeId('TRE')),semanticKey,tripId:String(trip.id),routeId:String(trip.routeId),busId:String(trip.busId),studentId,assignmentId:String(assignment?.id||''),stopId:String(chosenStop?.id||''),direction:trip.direction,type,notes:String(input.notes||''),deviceAt:String(input.deviceAt||now()),serverAt:String(input.serverAt||''),offline:input.isOnline===false,yearId:String(trip.yearId),branchId:String(trip.branchId||''),status:'posted',active:true,createdAt:now(),createdBy:String(user?.id||'')};d.transportTripEvents292.push(record);if(type==='delay')Object.assign(trip,{status:'delayed',delayMinutes:Math.max(0,Math.trunc(Number(input.delayMinutes||0))),delayReason:record.notes,updatedAt:now()});if(type==='emergency')Object.assign(trip,{status:'emergency',emergencyReason:record.notes,updatedAt:now()});const shouldNotify=studentId&&(type==='board'&&policy(d).notifyBoarding||type==='exit'&&policy(d).notifyExit||['delay','emergency'].includes(type));if(shouldNotify)notify(d,user,studentId,type==='board'?'صعد الطالب إلى الحافلة':type==='exit'?'نزل الطالب من الحافلة':type==='delay'?'تأخر مسار النقل':'تنبيه طارئ في رحلة النقل',record.notes||('تم تسجيل '+type+' في الرحلة '+trip.number),'النقل المدرسي',{tripId:trip.id,routeId:trip.routeId,priority:type==='emergency'?'high':'normal'});if(!unchanged512(tripBefore,trip))audit(d,user,'tripEventStatus512','transportTrips292',trip.id,tripBefore,trip,'حالة الرحلة حسب الحدث '+type);audit(d,user,'recordTripEvent','transportTripEvents292',record.id,null,record,'حدث رحلة مستقل عن الحضور المدرسي');return record;
}
function completeTrip(d,user,tripId,input={}){requirePermission(d,user,'dispatch');const trip=d.transportTrips292.find(row=>same(row.id,tripId));if(!active(trip)||!['in_progress','delayed','emergency'].includes(trip.status))throw Error('الرحلة غير قابلة للإكمال.');if(!tripInScope(d,user,trip)&&!permission(d,user,'approve'))throw Error('هذه الرحلة ليست مسندة إلى حسابك.');const before=clone(trip);Object.assign(trip,{status:'completed',completedAt:now(),completedBy:String(user?.id||''),odometerEnd:Number(input.odometer||0),completionNotes:String(input.notes||''),updatedAt:now()});audit(d,user,'completeTrip','transportTrips292',trip.id,before,trip,'إكمال الرحلة');if(policy(d).notifyArrival)for(const assignment of tripStudents(d,trip))notify(d,user,assignment.studentId,trip.direction==='morning'?'وصلت الحافلة إلى المدرسة':'اكتملت رحلة العودة','اكتملت الرحلة '+trip.number+'.','النقل المدرسي',{tripId:trip.id,routeId:trip.routeId});return trip;}
function substituteTrip(d,user,tripId,input={}){
 requirePermission(d,user,'approve');const trip=d.transportTrips292.find(row=>same(row.id,tripId));if(!active(trip)||trip.status==='completed')throw Error('الرحلة غير متاحة للاستبدال.');
 date512(d,trip.yearId,trip.date,'تاريخ الرحلة');
 const vehicle=d.buses.find(row=>same(row.id,input.busId||trip.busId));if(!active(vehicle)||status306Blocked(String(vehicle.status)))throw Error('المركبة البديلة غير متاحة.');
 if(trip.branchId&&vehicle.branchId&&!same(trip.branchId,vehicle.branchId))throw Error('المركبة البديلة تقع في فرع مختلف.');
 const driver=validateDriver(d,input.driverId||vehicle.driverId,trip.date);if(!driver)throw Error('حدد سائقاً فعالاً للمركبة البديلة.');
 const reason=String(input.reason||'').trim();if(reason.length<5)throw Error('اكتب سبب الاستبدال.');
 const staffRiders=d.transportAssignments.filter(row=>staffPassenger509(row)&&assignmentActive(row)&&same(row.yearId,trip.yearId)&&same(row.routeId,trip.routeId)&&row.salaryMonth===trip.date.slice(0,7)&&(!['morning','return'].includes(row.subscriptionType)||row.subscriptionType===trip.direction)).length;
 if(!policy(d).allowOverCapacity&&vehicleCapacity(vehicle)>0&&tripStudents(d,trip).length+staffRiders>vehicleCapacity(vehicle))throw Error('المركبة البديلة لا تتسع لركاب الرحلة.');
 if(same(trip.busId,vehicle.id)&&same(trip.driverId,driver.id))return trip;
 const before=clone(trip);Object.assign(trip,{busId:String(vehicle.id),driverId:String(driver.id),substitutedAt:now(),substitutedBy:String(user?.id||''),substitutionReason:reason,updatedAt:now()});audit(d,user,'substituteTrip','transportTrips292',trip.id,before,trip,reason);
 for(const assignment of tripStudents(d,trip))notify(d,user,assignment.studentId,'تحديث مركبة رحلة النقل','تم استبدال المركبة للرحلة '+trip.number+' بسبب: '+reason,'النقل المدرسي',{tripId:trip.id,priority:'high'});return trip;
}
function updateGps(d,user,tripId,input={}){requirePermission(d,user,'viewGps');if(!policy(d).gpsEnabled)throw Error('تتبع المركبات غير مفعل.');const trip=d.transportTrips292.find(row=>same(row.id,tripId));if(!active(trip)||!['in_progress','delayed','emergency'].includes(trip.status))throw Error('يحفظ الموقع للرحلة النشطة فقط.');if(!tripInScope(d,user,trip)&&!permission(d,user,'approve'))throw Error('الرحلة خارج نطاق حسابك.');const lat=Number(input.latitude),lng=Number(input.longitude);if(!Number.isFinite(lat)||lat<-90||lat>90||!Number.isFinite(lng)||lng<-180||lng>180)throw Error('إحداثيات الموقع غير صالحة.');const record={id:input.id||makeId('GPS'),tripId:String(trip.id),routeId:String(trip.routeId),busId:String(trip.busId),latitude:lat,longitude:lng,accuracy:Math.max(0,Number(input.accuracy||0)),speed:Math.max(0,Number(input.speed||0)),deviceAt:String(input.deviceAt||now()),serverAt:String(input.serverAt||''),yearId:String(trip.yearId),status:'posted',active:true,createdAt:now(),createdBy:String(user?.id||'')};d.transportGps292.push(record);audit(d,user,'recordGps','transportGps292',record.id,null,record,'تسجيل موقع رحلة');return record;}
function saveMaintenance(d,user,input={}){
 init(d);const old=d.vehicleMaintenance292.find(row=>same(row.id,input.id));requirePermission(d,user,old?'edit':'add');
 const vehicle=d.buses.find(row=>same(row.id,input.busId||old?.busId));if(!active(vehicle))throw Error('المركبة غير موجودة أو موقوفة.');
 const yearId=String(input.yearId||old?.yearId||d.settings.academicYearId||''),status=input.status||old?.status||'scheduled';
 if(!['scheduled','in_progress','completed','cancelled'].includes(status))throw Error('حالة الصيانة غير صالحة.');
 const cost=amount512(input.cost??old?.cost??0,'تكلفة الصيانة'),odometer=amount512(input.odometer??old?.odometer??0,'قراءة العداد'),description=String(input.description??input.reason??old?.description??'').trim();
 if(!description)throw Error('وصف الصيانة مطلوب.');
 if(old?.status==='in_progress'&&!same(old.busId,vehicle.id))throw Error('أنهِ الصيانة الجارية أو ألغِها قبل نقلها إلى مركبة أخرى؛ تبقى حالة المركبة الأصلية محفوظة.');
 const stamp=now(),scheduledDate=date512(d,yearId,input.scheduledDate||input.date||old?.scheduledDate||day(stamp),'تاريخ الصيانة'),completedDate=status==='completed'?date512(d,yearId,input.completedDate||old?.completedDate||day(stamp),'تاريخ إكمال الصيانة'):'';
 if(completedDate&&completedDate<scheduledDate)throw Error('تاريخ إكمال الصيانة يسبق تاريخها.');
 if(input.expenseVoucherId&&!same(input.expenseVoucherId,old?.expenseVoucherId))throw Error('اربط الصيانة بسندها من إجراء الترحيل المالي.');
 if(status==='in_progress'&&d.transportTrips292.some(row=>active(row)&&same(row.busId,vehicle.id)&&['in_progress','delayed','emergency'].includes(row.status)))throw Error('أكمل الرحلة النشطة أو استبدل مركبتها قبل بدء الصيانة.');
 const before=clone(old),record={...old,id:old?.id||input.id||makeId('MAINT'),number:String(old?.number||input.number||'MNT-'+String(d.vehicleMaintenance292.length+1).padStart(6,'0')),busId:String(vehicle.id),kind:String(input.kind||old?.kind||'preventive'),status,description,scheduledDate,completedDate,odometer,cost,expenseVoucherId:String(old?.expenseVoucherId||''),yearId,branchId:String(input.branchId??old?.branchId??vehicle.branchId??''),active:status!=='cancelled',updatedAt:stamp,updatedBy:String(user?.id||''),createdAt:old?.createdAt||stamp};
 if(!old)record.createdBy=String(user?.id||'');
 postedFleetEdit512(old,record,['busId','yearId','cost']);
 const busBefore=clone(vehicle),nextBusStatus=status==='in_progress'?'maintenance':old?.status==='in_progress'&&status!=='in_progress'&&vehicle.status==='maintenance'&&!d.vehicleMaintenance292.some(row=>!same(row.id,record.id)&&same(row.busId,vehicle.id)&&row.status==='in_progress'&&active(row))?'active':vehicle.status;
 if(unchanged512(old,record)&&nextBusStatus===vehicle.status)return old;
 if(old)Object.assign(old,record);else d.vehicleMaintenance292.push(record);
 if(nextBusStatus!==vehicle.status){Object.assign(vehicle,{status:nextBusStatus,updatedAt:stamp});audit(d,user,'maintenanceVehicleStatus512','buses',vehicle.id,busBefore,vehicle,'حالة المركبة حسب الصيانة '+record.number);}
 audit(d,user,old?'updateMaintenance':'createMaintenance','vehicleMaintenance292',record.id,before,record,description);return old||record;
}
function saveFuel(d,user,input={}){
 init(d);const old=d.fuelTransactions292.find(row=>same(row.id,input.id));requirePermission(d,user,old?'edit':'add');
 if(old&&!active(old))throw Error('سجل الوقود الملغى للقراءة فقط.');
 const vehicle=d.buses.find(row=>same(row.id,input.busId||old?.busId));if(!active(vehicle))throw Error('المركبة غير موجودة أو موقوفة.');
 const quantity=amount512(input.quantity??old?.quantity,'كمية الوقود',0.01),unitPrice=amount512(input.unitPrice??old?.unitPrice,'سعر الوقود'),odometer=amount512(input.odometer??old?.odometer,'قراءة العداد');
 if(quantity>10000)throw Error('كمية الوقود تتجاوز الحد المسموح للسجل.');
 const yearId=String(input.yearId||old?.yearId||d.settings.academicYearId||''),date=date512(d,yearId,input.date||old?.date||day(now()),'تاريخ الوقود'),naturalKey=[vehicle.id,date,odometer,quantity].join('|');
 if(input.expenseVoucherId&&!same(input.expenseVoucherId,old?.expenseVoucherId))throw Error('اربط الوقود بسنده من إجراء الترحيل المالي.');
 const record={...old,id:old?.id||input.id||makeId('FUEL'),naturalKey,number:String(old?.number||input.number||'FUL-'+String(d.fuelTransactions292.length+1).padStart(6,'0')),busId:String(vehicle.id),date,quantity,unitPrice,total:amount512(quantity*unitPrice,'إجمالي الوقود'),odometer,station:String(input.station??old?.station??''),receiptNo:String(input.receiptNo??old?.receiptNo??''),expenseVoucherId:String(old?.expenseVoucherId||''),yearId,branchId:String(input.branchId??old?.branchId??vehicle.branchId??''),status:old?.status||'posted',active:true,createdAt:old?.createdAt||now(),createdBy:old?.createdBy||String(user?.id||'')};
 const duplicate=d.fuelTransactions292.find(row=>!same(row.id,old?.id)&&row.naturalKey===naturalKey);
 if(duplicate){if(!old&&['busId','date','quantity','unitPrice','total','odometer','station','receiptNo','yearId'].every(k=>JSON.stringify(duplicate[k]??'')===JSON.stringify(record[k]??'')))return duplicate;throw Error('سجل الوقود موجود بهذه المركبة والتاريخ والعداد والكمية. افتح السجل الموجود للتعديل.');}
 postedFleetEdit512(old,record,['busId','yearId','date','quantity','unitPrice','total']);
 const timeline=d.fuelTransactions292.map(row=>same(row.id,old?.id)?record:row);if(!old)timeline.push(record);
 const ordered=timeline.filter(row=>same(row.busId,vehicle.id)).sort((a,b)=>String(a.date||a.createdAt).localeCompare(String(b.date||b.createdAt)));
 let last=-1;for(const row of ordered){const meter=Number(row.odometer);if(!Number.isFinite(meter)||meter<last)throw Error('قراءة العداد لا تتفق مع ترتيب سجلات الوقود حسب التاريخ. راجع القراءة السابقة واللاحقة.');last=meter;}
 if(unchanged512(old,record))return old;
 const before=clone(old);if(old){record.updatedAt=now();record.updatedBy=String(user?.id||'');Object.assign(old,record);}else d.fuelTransactions292.push(record);
 audit(d,user,old?'updateFuel':'recordFuel','fuelTransactions292',record.id,before,record,'تسجيل وقود');return old||record;
}
function saveDocument(d,user,input={}){requirePermission(d,user,input.id?'edit':'add');init(d);const vehicle=d.buses.find(row=>same(row.id,input.busId));if(!active(vehicle))throw Error('المركبة غير موجودة.');const type=String(input.type||'').trim(),number=String(input.number||'').trim();if(!type||!number)throw Error('نوع ورقم الوثيقة مطلوبان.');const expiryDate=day(input.expiryDate||'');if(expiryDate&&Number.isNaN(Date.parse(expiryDate+'T12:00:00Z')))throw Error('تاريخ انتهاء الوثيقة غير صالح.');const old=d.vehicleDocuments292.find(row=>same(row.id,input.id)),stamp=now(),record={...old,...input,id:old?.id||input.id||makeId('VDOC'),busId:String(vehicle.id),type,number,issueDate:day(input.issueDate||''),expiryDate,issuer:String(input.issuer||''),attachmentId:String(input.attachmentId||''),status:expiryDate&&expiryDate<day(stamp)?'expired':'valid',active:input.active!==false,updatedAt:stamp,updatedBy:String(user?.id||''),createdAt:old?.createdAt||stamp};if(d.vehicleDocuments292.some(row=>active(row)&&!same(row.id,record.id)&&same(row.busId,record.busId)&&normalize(row.type)===normalize(type)&&normalize(row.number)===normalize(number)))throw Error('الوثيقة مسجلة لهذه المركبة مسبقاً.');if(old)Object.assign(old,record);else d.vehicleDocuments292.push(record);audit(d,user,old?'updateDocument':'createDocument','vehicleDocuments292',record.id,old,record,'وثيقة مركبة');return record;}
function saveIncident(d,user,input={}){requirePermission(d,user,'add');init(d);const vehicle=d.buses.find(row=>same(row.id,input.busId));if(!vehicle)throw Error('المركبة غير موجودة.');const description=String(input.description||'').trim();if(description.length<5)throw Error('اكتب وصفاً واضحاً للحادث أو المخالفة.');const yearId=String(input.yearId||d.settings.academicYearId||'');assertOpenYear(d,yearId);const record={id:input.id||makeId('INC'),number:String(input.number||'INC-'+String(d.vehicleIncidents292.length+1).padStart(6,'0')),busId:String(vehicle.id),tripId:String(input.tripId||''),driverId:String(input.driverId||''),type:String(input.type||'incident'),date:day(input.date||now()),description,severity:String(input.severity||'medium'),status:String(input.status||'open'),amount:Math.max(0,round(input.amount||0)),authorityReference:String(input.authorityReference||''),attachmentId:String(input.attachmentId||''),yearId,branchId:String(input.branchId||vehicle.branchId||''),active:true,createdAt:now(),createdBy:String(user?.id||'')};d.vehicleIncidents292.push(record);audit(d,user,'createIncident','vehicleIncidents292',record.id,null,record,description);return record;}
function ensureCostCenter(d,user,source={}){
 const center=d.financialCostCenters292.find(row=>active(row)&&(String(row.code).toUpperCase()==='TRANSPORT'||normalize(row.name)===normalize('النقل المدرسي')));if(center)return center;
 const management=typeof module==='object'&&module.exports?require('./financial-management292-core.js'):globalThis.SchoolFinancialManagement292Core;
 if(!management?.costCenterSave)throw Error('محرك مراكز التكلفة غير متاح.');
 return management.costCenterSave(d,user,{code:'TRANSPORT',name:'النقل المدرسي',yearId:String(source.yearId||d.settings.academicYearId||''),branchId:String(source.branchId||'')});
}
function postExpense(d,user,input={}){
 requirePermission(d,user,'viewFinance');init(d);assertSensitiveOnline(d,input.isOnline,'ترحيل مصروف النقل');
 const sourceTables={maintenance:'vehicleMaintenance292',fuel:'fuelTransactions292',incident:'vehicleIncidents292'},table=sourceTables[input.sourceType];if(!table)throw Error('نوع مصدر مصروف النقل غير صالح.');
 const source=d[table].find(row=>same(row.id,input.sourceId));if(!active(source))throw Error('مصدر مصروف النقل غير موجود أو ملغى.');
 const amount=amount512(source.total??source.cost??source.amount,'مبلغ المصروف',0.01);
 if(input.amount!=null&&amount512(input.amount,'مبلغ المصروف',0.01)!==amount)throw Error('مبلغ الصرف يجب أن يطابق تكلفة سجل النقل. صحح المصدر قبل ترحيله.');
 if(source.expenseVoucherId){const prior=d.financialVouchers.find(row=>same(row.id,source.expenseVoucherId));if(!active(prior)||prior.status!=='posted'||prior.type!=='payment'||!same(prior.expenseKind,'transport'+input.sourceType)||round(prior.amount)!==amount)throw Error('السند المرتبط يحتاج مراجعة من المركز المالي؛ لن ينشأ صرف آخر.');if(input.accountId&&!same(input.accountId,prior.accountId)||input.date&&!same(input.date,prior.date)||input.currency&&!same(input.currency,prior.currency))throw Error('سبق ترحيل هذا المصدر بحساب وتاريخ محددين. أعد المحاولة بالقيم الأصلية أو صحح السند من المركز المالي.');return prior;}
 const account=d.financialAccounts.find(row=>same(row.id,input.accountId));if(!active(account)||!['cash','bank'].includes(account.type))throw Error('اختر صندوقاً أو حساباً بنكياً فعالاً.');
 const core=finance();if(!core?.post)throw Error('محرك سندات الصرف غير متاح.');core.authorizeAccount(user,account.id,d);
 const yearId=String(source.yearId||d.settings.academicYearId||''),date=date512(d,yearId,input.date||source.date||day(now()),'تاريخ سند الصرف'),currency=String(source.currency||d.settings.baseCurrency||'YER'),voucherId=input.id||'TRN-EXP-'+source.id;if(input.currency&&String(input.currency)!==currency)throw Error('عملة الصرف يجب أن تطابق عملة تكلفة النقل.');if(d.financialVouchers.some(row=>same(row.id,voucherId)))throw Error('معرف سند الصرف مستخدم لمصدر آخر؛ لن يربط بسجل النقل مرة ثانية.');
 const snapshot=snapshotTables(d,['settings','v12',table,'financialPolicies292','financialCostCenters292','financialApprovals292','cashSessions292','bankReconciliations292','financialTransfers292','financialAttachments292','financialAccounts','financialYears','financialVouchers','payments','expenses','salaryTransactions']);
 try{
  const before=clone(source),center=ensureCostCenter(d,user,source),voucher=core.post(d,user,{id:voucherId,number:String(input.number||'TRN-'+String(d.financialVouchers.length+1).padStart(6,'0')),type:'payment',date,yearId,method:account.type,accountId:account.id,amount,currency,partyName:String(input.partyName||source.station||'خدمة نقل مدرسي'),expenseKind:'transport'+String(input.sourceType),category:String(input.category||'مصروفات النقل المدرسي'),description:String(input.description||source.description||('مصروف '+input.sourceType)),reference:String(input.reference||source.number||source.id),costCenterId:center.id});
  source.expenseVoucherId=voucher.id;source.costCenterId=center.id;source.updatedAt=now();audit(d,user,'postExpense',table,source.id,before,source,'ترحيل مصروف النقل');return voucher;
 }catch(error){restoreTables(d,snapshot);throw error;}
}
function portalOwnsStudent(d,user,studentId){if(same(user?.studentId,studentId))return true;const student=d.students.find(row=>same(row.id,studentId));if(!student)return false;const guardianIds=new Set([student.guardianId,student.parentId,...d.studentGuardians292.filter(row=>active(row)&&same(row.studentId,studentId)).map(row=>row.guardianId)].filter(Boolean).map(String));return guardianIds.has(String(user?.guardianId||user?.parentId||''));}
function portalSnapshot(d,user,studentId,yearId=d.settings?.academicYearId){init(d);if(!portalOwnsStudent(d,user,studentId))throw Error('بيانات النقل خارج نطاق هذا الحساب.');const assignment=d.transportAssignments.find(row=>assignmentActive(row)&&same(row.studentId,studentId)&&(!yearId||same(row.yearId,yearId))),request=d.transportRequests292.filter(row=>active(row)&&same(row.studentId,studentId)&&(!yearId||same(row.yearId,yearId))).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0]||null;if(!assignment)return {assignment:null,request,route:null,vehicle:null,trip:null,events:[],gps:null,policy:{parentRequests:policy(d).parentRequests,parentChanges:policy(d).parentChanges,parentCancellation:policy(d).parentCancellation,parentGpsEnabled:policy(d).parentGpsEnabled}};const route=d.routes.find(row=>same(row.id,assignment.routeId)),vehicle=d.buses.find(row=>same(row.id,assignment.busId)),trip=d.transportTrips292.filter(row=>active(row)&&same(row.routeId,assignment.routeId)&&same(row.busId,assignment.busId)&&['in_progress','delayed','emergency'].includes(row.status)).sort((a,b)=>String(b.startedAt).localeCompare(String(a.startedAt)))[0]||null,events=trip?d.transportTripEvents292.filter(row=>same(row.tripId,trip.id)&&same(row.studentId,studentId)):[],gps=trip&&policy(d).gpsEnabled&&policy(d).parentGpsEnabled?d.transportGps292.filter(row=>same(row.tripId,trip.id)).sort((a,b)=>String(b.deviceAt).localeCompare(String(a.deviceAt)))[0]||null:null,driver=staffMember(d,assignment.driverId||route?.driverId||vehicle?.driverId);return {assignment:clone(assignment),request:clone(request),route:route&&{id:route.id,name:route.name,code:route.code,start:route.start,returnStart:route.returnStart},vehicle:vehicle&&{id:vehicle.id,name:vehicle.name,plate:vehicle.plate,status:vehicle.status},driver:driver&&{id:driver.id,name:name(driver),phone:policy(d).showDriverPhone?String(driver.phone||driver.mobile||''):''},trip:clone(trip),events:clone(events),gps:clone(gps),policy:{parentRequests:policy(d).parentRequests,parentChanges:policy(d).parentChanges,parentCancellation:policy(d).parentCancellation,parentGpsEnabled:policy(d).parentGpsEnabled}};}
function portalRequest(d,user,input={}){if(!portalOwnsStudent(d,user,input.studentId))throw Error('الطالب خارج نطاق هذا الحساب.');return requestSave(d,user,{...input,source:role(user).includes('طالب')||role(user)==='student'?'student':'parent'});}
function renewalCandidates(d,fromYearId,toYearId){init(d);const existing=new Set(d.transportAssignments.filter(assignmentActive).filter(row=>same(row.yearId,toYearId)).map(row=>String(row.studentId))),candidates=[];for(const assignment of d.transportAssignments.filter(assignmentActive).filter(row=>same(row.yearId,fromYearId)))if(!existing.has(String(assignment.studentId)))candidates.push({studentId:assignment.studentId,fromAssignmentId:assignment.id,fromRouteId:assignment.routeId,subscriptionType:assignment.subscriptionType,status:'candidate',toYearId,automatic:false});return candidates;}
function inScope(row,filter={}){if(filter.yearId&&row.yearId&&!same(row.yearId,filter.yearId))return false;if(filter.branchId&&row.branchId&&!same(row.branchId,filter.branchId))return false;if(filter.routeId&&row.routeId&&!same(row.routeId,filter.routeId))return false;if(filter.busId&&row.busId&&!same(row.busId,filter.busId))return false;return true;}
function dashboard(d,filter={}){init(d);const vehicles=d.buses.filter(active).filter(row=>inScope(row,filter)),routesList=d.routes.filter(active).filter(row=>inScope(row,filter)),assignments=d.transportAssignments.filter(assignmentActive).filter(row=>inScope(row,filter)),pending=d.transportRequests292.filter(row=>['pending','pending_finance'].includes(row.status)&&inScope(row,filter)).length,waitlisted=d.transportWaitlist292.filter(active).filter(row=>row.status==='waiting'&&inScope(row,filter)).length,trips=d.transportTrips292.filter(row=>inScope(row,filter)&&same(row.date,filter.date||day(now()))),openMaintenance=d.vehicleMaintenance292.filter(row=>['scheduled','in_progress'].includes(row.status)&&inScope(row,filter)).length;return {vehicleCount:vehicles.length,activeVehicles:vehicles.filter(row=>row.status==='active'||!row.status).length,routeCount:routesList.length,studentCount:new Set(assignments.filter(row=>!staffPassenger509(row)).map(row=>String(row.studentId))).size,pending,waitlisted,trips:trips.length,activeTrips:trips.filter(row=>['in_progress','delayed','emergency'].includes(row.status)).length,openMaintenance};}
function controlIssues(d,filter={},read=capacityReader758(d)){init(d);const issues=[],today=day(now()),limitDate=new Date(today+'T12:00:00Z');limitDate.setUTCDate(limitDate.getUTCDate()+policy(d).documentAlertDays);const alert=limitDate.toISOString().slice(0,10);for(const route of d.routes.filter(active).filter(row=>inScope(row,filter))){const cap=read({routeId:route.id,busId:route.busId||route.vehicleId,yearId:route.yearId});if(cap.limit&&cap.used>cap.limit)issues.push({severity:'high',code:'over-capacity',id:route.id,message:'تجاوز سعة المسار '+name(route)+': '+cap.used+'/'+cap.limit});else if(cap.limit&&cap.available<=2)issues.push({severity:'medium',code:'near-capacity',id:route.id,message:'المسار '+name(route)+' قريب من اكتمال السعة.'});}for(const doc of d.vehicleDocuments292.filter(active))if(doc.expiryDate&&doc.expiryDate<today)issues.push({severity:'high',code:'expired-document',id:doc.id,message:'وثيقة مركبة منتهية: '+doc.type+' '+doc.number});else if(doc.expiryDate&&doc.expiryDate<=alert)issues.push({severity:'medium',code:'document-alert',id:doc.id,message:'وثيقة مركبة قاربت الانتهاء: '+doc.type+' '+doc.number});for(const driver of d.staff.filter(active))if(/سائق|driver/.test(normalize([driver.type,driver.jobTitle].join(' ')))&&!validOn(driver.licenseExpiry||driver.drivingLicenseExpiry))issues.push({severity:'high',code:'expired-license',id:driver.id,message:'رخصة السائق منتهية: '+name(driver)});for(const trip of d.transportTrips292.filter(row=>inScope(row,filter)&&['scheduled','in_progress','delayed','emergency'].includes(row.status))){if(trip.date<today)issues.push({severity:'high',code:'open-trip',id:trip.id,message:'رحلة قديمة لم تغلق: '+trip.number});}return issues;}
function invoiceService695(d,invoice,line,subscription){
 const year=rows(d,'years').find(y=>same(y.id,invoice.yearId)),termName=line.term||invoice.term;
 const term=rows(d,'terms').find(t=>same(t.yearId||t.academicYearId,invoice.yearId)&&(same(t.id,termName)||t.name===termName));
 const cycle=d.settings?.transportManagement292?.billingCycle,date=day(invoice.date||invoice.createdAt);
 let from=date,to=date;
 if(cycle==='annual'||cycle!=='monthly'&&termName==='السنة كاملة'){from=year?.start;to=year?.end;}
 else if(cycle!=='monthly'&&term){from=term.start;to=term.end;}
 if(cycle==='monthly'&&date){
  from=date.slice(0,7)+'-01';const last=new Date(Date.UTC(+date.slice(0,4),+date.slice(5,7),0));
  if(Number.isFinite(last.getTime()))to=last.toISOString().slice(0,10);
 }
 const start=subscription?.from||subscription?.startDate,finish=subscription?.to||subscription?.endDate;
 if(start&&start>from)from=start;if(finish&&finish<to)to=finish;
 if(!Number.isFinite(Date.parse(from))||!Number.isFinite(Date.parse(to))||to<from)return null;
 return {from,to};
}
// Historical reports do not reinterpret a saved invoice when today's billing
// cycle changes. New invoices continue using invoiceService695 at creation.
function historicalService736(d,invoice,line){
 const termName=String(line.term||invoice.term||''),year=rows(d,'years').find(y=>same(y.id,invoice.yearId));
 if(termName==='السنة كاملة')return year?.start&&year?.end?{from:year.start,to:year.end}:null;
 const term=rows(d,'terms').find(t=>same(t.yearId||t.academicYearId,invoice.yearId)&&(same(t.id,termName)||t.name===termName));
 if(term?.start&&term?.end)return {from:term.start,to:term.end};
 const match=termName.match(/(?:^|[^\d])(\d{4}-(?:0[1-9]|1[0-2]))(?:$|[^\d])/);if(match){const month=match[1];return {from:month+'-01',to:new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10)};}
 // A very old undated-period line is attributed on its saved invoice date,
 // without deriving a new service period from mutable school settings.
 const date=day(invoice.date||invoice.createdAt);return !termName&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))?{from:date,to:date,legacyInvoiceDate736:true}:null;
}
function monthlyRoster695(d,yearId,month){
 const first=month+'-01',last=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),0)).toISOString().slice(0,10);
 const history=new Map();
 for(const h of rows(d,'transportHistory292')){
  if(!h.assignmentId||!same(h.yearId,yearId))continue;
  const id=String(h.assignmentId),events=history.get(id)||[];events.push(h);history.set(id,events);
 }
 const roster=[];
 for(const a of rows(d,'transportAssignments')){
  if(!same(a.yearId,yearId)||staffPassenger509(a))continue;
  const events=(history.get(String(a.id))||[]).slice().sort((x,y)=>String(x.createdAt).localeCompare(String(y.createdAt)));
  let since=a.from||a.startDate||day(a.approvedAt||a.createdAt)||first,value=events[0]?.before||events[0]?.after||a;
  function segment(until){
   if(!value||!assignmentActive(value)||value.externalTransport)return;
   const start=[first,since,value.from||value.startDate||first].sort().at(-1),end=[last,until,value.to||value.endDate||last].sort()[0];
   if(start<=end)roster.push({studentId:a.studentId,assignmentId:a.id,invoiceId:value.invoiceId||a.invoiceId,busId:value.busId,routeId:value.routeId||'',driverId:value.driverId||'',branchId:value.branchId||'',start,end,days:1+(Date.parse(end)-Date.parse(start))/86400000});
  }
  for(const e of events){const at=day(e.createdAt);if(!Number.isFinite(Date.parse(at)))continue;segment(new Date(Date.parse(at)-86400000).toISOString().slice(0,10));value=e.after;since=at;}
  segment(last);
 }
 return roster;
}
function hireKey695(busId,month){
 const sha=typeof module==='object'&&module.exports?require('./audit-log527-core').sha256:globalThis.SchoolAuditLog527.sha256;
 return 'BUS692-'+sha(JSON.stringify([String(busId),month]));
}
// The student's debt is the unpaid invoice amount, not the service month's
// accrual. Keep both views and allocate mixed-invoice cents deterministically.
function invoiceTransport734(d,invoice,filter={}){
 const currency=String(invoice.currency||d.settings?.baseCurrency||d.settings?.currency||'YER'),lines=invoice.items||[];
 const cents=value=>Math.round(Number(value||0)*100),price=line=>line.unitPrice!=null?Number(line.quantity||1)*Number(line.unitPrice):Number(line.total??line.amount??0);
 const isTransport=line=>!line.externalTransport&&(line.isTransport===true||String(line.serviceCode||'').startsWith('transport')||line.feeType==='transport'||erp()?.transportLike?.(line)===true);
 const empty={currency,lines:[],billed:0,collected:0,creditApplied:0,balance:0};
 if(!active(invoice)||invoice.returnId||!lines.some(line=>isTransport(line)&&price(line)>0))return empty;
 // Use the same frozen fee-policy weights and revenue-account rounding as the
 // posted invoice. A tuition-only discount must never reduce transport fees.
 const normalized=lines.map(line=>({...line,quantity:Number(line.quantity||1),unitPrice:price(line)/Number(line.quantity||1)}));
 const eligible=line=>(line.type==='fee'||!line.type&&!/بيع كتب|book sale/i.test(invoice.term||''))&&line.allowDiscount!==false;
 const eligibleGross=normalized.filter(eligible).reduce((sum,line)=>sum+price(line),0),policyDiscount=invoice.feePolicy250?.tuitionAllocation703?Math.min(eligibleGross,Number(invoice.feePolicy250.discountAmount)||0):0;
 const weights=normalized.map(line=>price(line)*(policyDiscount>0&&eligible(line)?1-policyDiscount/eligibleGross:1));
 const account=line=>String(line.revenueAccountId||(line.type==='book'?'4102-BOOKS':'4101-FEES')),accounts=new Map();
 const F=finance();if(!F?.invoiceRevenueLines)throw Error('خدمة توزيع بنود الفاتورة غير جاهزة.');
 const posted=new Map(F.invoiceRevenueLines({...invoice,items:normalized},Number(invoice.total??normalized.reduce((sum,line)=>sum+price(line),0))).map(row=>[row.accountId,cents(row.credit)]));
 for(const [index,line]of lines.entries()){const id=account(line),value=accounts.get(id)||{gross:0,running:0,assigned:0};value.gross+=weights[index];accounts.set(id,value);}
 const nets=lines.map((line,index)=>{const value=accounts.get(account(line));value.running+=weights[index];const total=value.gross?Math.round((posted.get(account(line))||0)*value.running/value.gross):0,net=total-value.assigned;value.assigned=total;return net;});
 const gross=nets.reduce((sum,value)=>sum+value,0),transportGross=nets.reduce((sum,value,index)=>sum+(isTransport(lines[index])?value:0),0);
 if(!(gross>0)||!(transportGross>0))return empty;
 const allCredits=rows(d,'studentInvoiceReturns').filter(row=>active(row)&&row.source==='transport292'&&same(row.invoiceId,invoice.id));
 const credits=allCredits.filter(row=>row.transportCreditVersion737!==737||!filter.to||day(row.date||row.createdAt)<=filter.to);
 const credit=credits.reduce((sum,row)=>sum+cents(row.total),0),refund=credits.filter(row=>row.refundVoucherId&&rows(d,'financialVouchers').some(v=>same(v.id,row.refundVoucherId)&&active(v)&&v.status!=='reversed')).reduce((sum,row)=>sum+cents(row.total),0);
 // The same memo already reduced billed transport. Its application to this
 // source invoice only consumes that credit; counting it again understates AR.
 const memoSources=new Set(allCredits.filter(r=>r.transportCreditVersion737===737).map(r=>String(r.sourceAdjustmentId))),memoApplied=rows(d,'v12.studentCreditApplications326').filter(a=>active(a)&&same(a.targetInvoiceId,invoice.id)&&memoSources.has(String(a.sourceAdjustmentId))).reduce((sum,a)=>sum+cents(a.amount),0);
 const assignments=rows(d,'transportAssignments').filter(row=>same(row.invoiceId,invoice.id)&&same(row.studentId,invoice.studentId)&&!staffPassenger509(row));
 const list=[];let offset=0,transportOffset=0;
 for(let lineIndex=0;lineIndex<lines.length;lineIndex++){
  const line=lines[lineIndex],amount=nets[lineIndex],prior=offset;offset+=amount;if(!isTransport(line)||amount<=0)continue;
  const priorTransport=transportOffset;transportOffset+=amount;
  const candidates=assignments.filter(row=>(!line.busId||same(row.busId,line.busId))&&(!line.routeId||same(row.routeId,line.routeId))),assignment=candidates.length===1?candidates[0]:null;
  const busId=line.busId||invoice.busId||assignment?.busId||'',routeId=line.routeId||invoice.routeId||assignment?.routeId||'',bus=rows(d,'buses').find(row=>same(row.id,busId)),route=rows(d,'routes').find(row=>same(row.id,routeId));
  const scope={busId,routeId,driverId:line.driverId||assignment?.driverId||route?.driverId||bus?.driverId||'',branchId:invoice.branchId||rows(d,'classes').find(row=>same(row.id,invoice.classId))?.branchId||rows(d,'students').find(row=>same(row.id,invoice.studentId))?.branchId||bus?.branchId||route?.branchId||''};
  if(['busId','routeId','driverId','branchId'].some(key=>filter[key]&&!same(scope[key],filter[key])))continue;
  const cut=total=>Math.round(total*offset/gross)-Math.round(total*prior/gross),transportCut=total=>Math.round(total*transportOffset/transportGross)-Math.round(total*priorTransport/transportGross);
  const billed=amount-transportCut(credit),collected=cut(cents(Math.max(0,Number(invoice.paid||0)-Number(invoice.creditApplied||0))))-transportCut(refund),creditApplied=cut(Math.max(0,cents(invoice.creditApplied)-memoApplied));
  const creditEvents737=credits.filter(r=>r.transportCreditVersion737===737).map(r=>({id:r.id,date:day(r.date||r.createdAt),amount:transportCut(cents(r.total))/100}));
  list.push({...scope,lineIndex,billed:billed/100,collected:collected/100,creditApplied:creditApplied/100,balance:(billed-collected-creditApplied)/100,...(creditEvents737.length?{creditEvents737}:{})});
 }
 const sum=key=>round(list.reduce((total,row)=>total+row[key],0));
 return {currency,lines:list,billed:sum('billed'),collected:sum('collected'),creditApplied:sum('creditApplied'),balance:sum('balance')};
}
function invoiceBalances734(d,user,filter={}){
 if(!basePermission(user,'viewFinance')||['driver','student','parent','tailor'].includes(role(user)))throw Error('كشف ذمم الطلاب متاح للمخولين بالشؤون المالية.');
 const R=typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core;
 const yearId=filter.yearId||d.settings?.academicYearId,branchId=user.branchId&&!user.isFullAdmin?user.branchId:filter.branchId;
 const groups=new Map(),details=[];
 for(const invoice of rows(d,'invoices')){
  if(!active(invoice)||invoice.returnId||yearId&&!same(invoice.yearId,yearId)||filter.studentId&&!same(invoice.studentId,filter.studentId)||filter.classId&&!same(invoice.classId,filter.classId))continue;
  const date=day(invoice.date||invoice.createdAt);if(filter.from&&date<filter.from||filter.to&&date>filter.to)continue;
  if(R?.recordAllowed&&!R.recordAllowed(d,user,invoice,{module:'finance',dataType:'financial'}))continue;
  const amounts=invoiceTransport734(d,invoice,{...filter,branchId});if(!amounts.lines.length)continue;
  const row={id:invoice.id,reference:invoice.number||invoice.id,studentId:invoice.studentId,date,...amounts};details.push(row);
  const total=groups.get(row.currency)||{currency:row.currency,billed:0,collected:0,creditApplied:0,balance:0,receivable:0,studentCredit:0,count:0};
  for(const key of ['billed','collected','creditApplied'])total[key]=round(total[key]+row[key]);
  total.balance=round(total.balance+row.balance);total.receivable=round(total.receivable+Math.max(0,row.balance));total.studentCredit=round(total.studentCredit+Math.max(0,-row.balance));total.count++;groups.set(row.currency,total);
 }
 return {yearId,groups:[...groups.values()],details};
}
function monthlyFinance695(d,user,filter){
 if(!user||user.active===false||user.deletedAt||!basePermission(user,'viewFinance'))throw Error('ليست لديك صلاحية عرض مالية النقل.');
 if(['driver','student','parent','tailor'].includes(portal509()?.role(user)))throw Error('كشف ربحية المدرسة غير متاح لهذا الحساب.');
 const month=String(filter.month||''),yearId=filter.yearId||d.settings.academicYearId;
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))throw Error('اختر شهر الخدمة.');
 const branch=user.branchId&&!user.isFullAdmin?user.branchId:filter.branchId;
 const matches=r=>(!branch||same(r.branchId,branch))&&['routeId','busId','driverId'].every(k=>!filter[k]||same(r[k],filter[k]));
 const potentiallyMatches=(row,weights)=>Object.keys(weights).length?Object.keys(weights).some(routeId=>matches({...row,routeId})):matches(row);
 const roster=monthlyRoster695(d,yearId,month),details=[],issues=[],periodNotes=[],pendingCosts=[],seenVouchers=new Set(),recognizedBuses=new Set(),currency=String(d.settings.baseCurrency||'YER');
 const first=Date.parse(month+'-01'),end=new Date(Date.UTC(+month.slice(0,4),+month.slice(5),1)).getTime(),ms=86400000;
 function share(cents,from,to,start,stop){
  const span=to-from+ms;
  return Math.round(cents*(stop-from+ms)/span)-Math.round(cents*(start-from)/span);
 }
 const receiptRefs=new Map();
 for(const v of rows(d,'financialVouchers'))if(active(v)&&v.status!=='reversed'&&v.type==='receipt'){
  const ids=new Set([v.invoiceId,...(v.allocations||[]).filter(a=>a.targetType==='invoice').map(a=>a.targetId)].filter(Boolean).map(String));
  for(const key of ids){const list=receiptRefs.get(key)||[];list.push(v);receiptRefs.set(key,list);}
 }
 const byInvoice=new Map();
 for(const r of roster){const k=String(r.studentId),list=byInvoice.get(k)||[];list.push(r);byInvoice.set(k,list);}
 const returns=new Map();
 for(const r of rows(d,'studentInvoiceReturns'))if(active(r)&&r.source==='transport292'){const k=String(r.invoiceId),list=returns.get(k)||[];list.push(r);returns.set(k,list);}
 for(const inv of rows(d,'invoices')){
  if(!same(inv.yearId,yearId)||!active(inv)||inv.returnId||branch&&inv.branchId&&!same(inv.branchId,branch))continue;
  const allocations=new Map(invoiceTransport734(d,inv,{to:new Date(end-ms).toISOString().slice(0,10)}).lines.map(line=>[line.lineIndex,line]));
  for(const [lineIndex,line]of (inv.items||[]).entries()){
   const allocated=allocations.get(lineIndex);if(!allocated)continue;
   const range=line.servicePeriod695||historicalService736(d,inv,line);
   if(!range||!Number.isFinite(Date.parse(range.from))||!Number.isFinite(Date.parse(range.to))||range.to<range.from){if(matches({busId:line.busId,routeId:line.routeId,driverId:line.driverId,branchId:inv.branchId}))issues.push(inv.number||inv.id);continue;}
   const from=Date.parse(range.from),to=Date.parse(range.to);
   if(range.legacyInvoiceDate736&&matches(allocated))periodNotes.push('الفاتورة القديمة '+(inv.number||inv.id)+' محسوبة في تاريخ إصدارها لعدم وجود فترة خدمة محفوظة');
   const rate=inv.currency&&inv.currency!==currency?Number(inv.exchangeRate):1;
   if(!Number.isFinite(rate)||rate<=0){if(matches(allocated))issues.push('الفاتورة '+(inv.number||inv.id)+' بلا سعر صرف محفوظ');continue;}
   const credits=returns.get(String(inv.id))||[],newCredits=allocated.creditEvents737||[],net=Math.round((allocated.billed+newCredits.reduce((sum,c)=>sum+c.amount,0))*rate*100),paid=Math.round(allocated.collected*rate*100);
   // A new verified credit reduces revenue on its posted date. Do not spread
   // it backwards over an annual service period and silently restate months.
   if(matches(allocated))for(const credit of newCredits)if(credit.date.slice(0,7)===month)details.push({...allocated,kind:'transportCredit',id:credit.id,reference:credit.id,invoiceId:inv.id,studentId:inv.studentId,start:credit.date,end:credit.date,revenue:-Math.round(credit.amount*rate*100),collected:0,creditApplied:0});
   if(to<first||from>=end)continue;
   const base={busId:line.busId||inv.busId,routeId:line.routeId||inv.routeId,driverId:line.driverId||'',branchId:inv.branchId||rows(d,'buses').find(b=>same(b.id,line.busId))?.branchId||''};
   const candidates=byInvoice.get(String(inv.studentId))||[];
   let linked=candidates.filter(r=>same(r.invoiceId,inv.id));
   if(!linked.length&&new Set(candidates.map(r=>r.assignmentId)).size===1)linked=candidates;
   const segments=[];let cursor=Math.max(first,from);
   const finish=Math.min(end-ms,to),iso=n=>new Date(n).toISOString().slice(0,10);
   for(const r of linked.sort((a,b)=>a.start.localeCompare(b.start))){
    const start=Math.max(cursor,Date.parse(r.start)),stop=Math.min(finish,Date.parse(r.end));
    if(stop<start)continue;
    if(cursor<start)segments.push({...base,start:iso(cursor),end:iso(start-ms)});
    segments.push({...r,start:iso(start),end:iso(stop)});cursor=stop+ms;
   }
   if(cursor<=finish)segments.push({...base,start:iso(cursor),end:iso(finish)});
   for(const seg of segments){
    const start=Math.max(first,from,Date.parse(seg.start)),stop=Math.min(end-ms,to,Date.parse(seg.end));
    const scope={...base,...seg,branchId:seg.branchId||base.branchId,driverId:seg.driverId||base.driverId};
    if(stop<start||!matches(scope))continue;
    details.push({...scope,kind:'invoice',id:inv.id,reference:inv.number||inv.id,studentId:inv.studentId,creditApplied:share(Math.round(allocated.creditApplied*rate*100),from,to,start,stop),receipts:(receiptRefs.get(String(inv.id))||[]).map(v=>v.number||v.id).join('، '),receiptIds:(receiptRefs.get(String(inv.id))||[]).map(v=>v.id),credits:credits.map(r=>r.number||r.id).join('، '),revenue:share(net,from,to,start,stop),collected:share(paid,from,to,start,stop)});
   }
  }
 }
 const allocations=rows(d,'recurringAllocations534'),paymentMap=new Map(rows(d,'recurringPayments534').filter(active).map(r=>[String(r.id),r]));
 const busMap=new Map(rows(d,'buses').map(b=>[hireKey695(b.id,month),b]));
 const obligations=new Map(rows(d,'recurringObligations534').filter(o=>o.kind==='transportHire').map(o=>[String(o.id),o]));
 function allocate(row,weights){
  const pairs=Object.entries(weights).sort(([a],[b])=>a.localeCompare(b)),total=pairs.reduce((s,[,v])=>s+v,0);
  if(!total){if(matches(row))details.push(row);return;}
  let prior=0;for(const [routeId,n] of pairs){
   const record={...row,routeId};if(matches(record)){for(const k of ['hire','paid','settled','expense'])if(row[k]!=null)record[k]=Math.round(row[k]*(prior+n)/total)-Math.round(row[k]*prior/total);details.push(record);}
   prior+=n;
  }
 }
 const weightsFor=bus=>{const weights=Object.create(null);for(const r of roster)if(same(r.busId,bus))weights[r.routeId]=(weights[r.routeId]||0)+r.days;return weights;};
 for(const due of rows(d,'recurringDues534')){
  if(due.period!==month||due.status!=='recognized'||!active(due))continue;
  const o=obligations.get(String(due.obligationId)),bus=busMap.get(String(due.obligationId));
  if(!o||!bus||!rows(d.v12,'journalEntries').some(j=>same(j.id,due.journalId)&&same(j.yearId,yearId)&&j.status==='posted')||rows(d.v12,'journalEntries').some(j=>j.status==='posted'&&same(j.reversesJournalId,due.journalId)))continue;
  if(!potentiallyMatches({busId:bus.id,branchId:o.branchId,driverId:due.hireDriver695||''},due.routeWeights695||weightsFor(bus.id)))continue;
  const links=allocations.filter(a=>same(a.dueId,due.id)&&active(a)&&paymentMap.has(String(a.paymentId)));
  const rate=o.currency&&o.currency!==currency?Number(due.exchangeRate):1,hire=Number(due.expenseBaseCents??Math.round(Number(due.amountCents)*rate));
  if(!Number.isFinite(rate)||rate<=0||!Number.isFinite(hire)){issues.push('استحقاق السائق '+due.id+' بلا تكلفة بالعملة الأساسية');continue;}
  const paid=links.reduce((s,a)=>s+Number(a.baseCents??Math.round(a.amountCents*rate)),0),settled=hire-Math.round((Number(due.amountCents)-links.reduce((s,a)=>s+Number(a.amountCents||0),0))*rate);
  for(const a of links){const id=paymentMap.get(String(a.paymentId)).voucherId;if(id)seenVouchers.add(String(id));}recognizedBuses.add(String(bus.id));
  allocate({kind:'hire',id:due.id,reference:due.journalId,busId:bus.id,branchId:o.branchId,driverId:due.hireDriver695||'',beneficiary:o.beneficiary,hire,paid,settled,voucherIds:links.map(a=>paymentMap.get(String(a.paymentId)).voucherId),vouchers:links.map(a=>paymentMap.get(String(a.paymentId)).voucherId).join('، ')},due.routeWeights695||weightsFor(bus.id));
 }
 const vouchers=new Map(rows(d,'financialVouchers').filter(v=>active(v)&&v.cancelled!==true&&v.status!=='reversed').map(v=>[String(v.id),v]));
 const voucherBase=v=>{const saved=v.baseAmount!=null?Number(v.baseAmount):null,rate=!v.currency||v.currency===currency?1:Number(v.exchangeRate),value=saved??Number(v.amount)*rate;if(!Number.isFinite(value)||value<0||saved==null&&(!Number.isFinite(rate)||rate<=0)){issues.push('سند النقل '+(v.number||v.id)+' بلا قيمة أو سعر صرف محفوظ صالح');return null;}return Math.round(value*100);};
 for(const table of ['fuelTransactions292','vehicleMaintenance292','vehicleIncidents292'])for(const source of rows(d,table)){
  const v=vouchers.get(String(source.expenseVoucherId)),eventDate=source.completedDate||source.date||source.scheduledDate||v?.date;if(!active(source)||String(eventDate||'').slice(0,7)!==month||!same(source.yearId||v?.yearId,yearId))continue;
  const sourceBus=rows(d,'buses').find(b=>same(b.id,source.busId)),sourceScope={...source,branchId:source.branchId||v?.branchId||sourceBus?.branchId,driverId:source.driverId||sourceBus?.driverId};if(!potentiallyMatches(sourceScope,source.routeId?{[source.routeId]:1}:weightsFor(source.busId)))continue;
  if(!v){const amount=Number(source.total??source.cost??source.amount??0);if(amount>0)pendingCosts.push({kind:'expense',id:source.id,reference:source.number||source.id,amount,busId:source.busId});continue;}
  if(seenVouchers.has(String(v.id)))continue;seenVouchers.add(String(v.id));
  const expense=voucherBase(v);if(expense==null)continue;
  allocate({kind:'expense',id:source.id,reference:v.number||v.id,voucherId:v.id,busId:sourceScope.busId,branchId:sourceScope.branchId,driverId:sourceScope.driverId,expense},source.routeId?{[source.routeId]:1}:weightsFor(source.busId));
 }
 for(const v of vouchers.values())if(!seenVouchers.has(String(v.id))&&v.type==='payment'&&same(v.yearId,yearId)&&String(v.date).slice(0,7)===month&&v.expenseKind!=='transportRefund'&&v.expenseKind!=='recurring534'&&(same(v.costCenterId,'CC-TRANSPORT-292')||String(v.expenseKind||'').startsWith('transport'))){seenVouchers.add(String(v.id));const bus=rows(d,'buses').find(b=>same(b.id,v.busId)),scope={busId:v.busId||'',routeId:v.routeId||'',branchId:v.branchId||bus?.branchId,driverId:v.driverId||bus?.driverId||''},weights=v.routeId?{[v.routeId]:1}:weightsFor(v.busId);if(!potentiallyMatches(scope,weights))continue;const expense=voucherBase(v);if(expense==null)continue;allocate({kind:'expense',id:v.id,reference:v.number||v.id,voucherId:v.id,...scope,expense},weights);}
 const schoolYear=rows(d,'years').find(y=>same(y.id,yearId)),lastDay=new Date(end-ms).toISOString().slice(0,10),insideYear=(!schoolYear?.start||schoolYear.start<=lastDay)&&(!schoolYear?.end||schoolYear.end>=month+'-01');
 for(const bus of rows(d,'buses'))if(insideYear&&active(bus)&&['monthly','perRider'].includes(bus.contractMode692)&&!recognizedBuses.has(String(bus.id))){
  if((bus.yearId||bus.academicYearId)&&!same(bus.yearId||bus.academicYearId,yearId)||bus.createdAt&&day(bus.createdAt)>lastDay)continue;
  const passengers=roster.filter(r=>same(r.busId,bus.id)),declared=obligations.get(hireKey695(bus.id,month)),routes=rows(d,'routes').filter(r=>active(r)&&same(r.busId||r.vehicleId,bus.id)&&same(r.yearId||r.academicYearId||d.settings.academicYearId,yearId)),scope={busId:bus.id,branchId:bus.branchId,driverId:bus.driverId,routeId:filter.routeId};
  if(!passengers.length&&!routes.length&&!declared||!matches(scope)||filter.routeId&&!passengers.some(r=>same(r.routeId,filter.routeId))&&!routes.some(r=>same(r.id,filter.routeId)))continue;
  const riders=new Set(passengers.map(r=>String(r.studentId))).size,amount=contractEstimate(bus,riders);if(amount>0)pendingCosts.push({kind:'hire',id:bus.id,reference:bus.name||bus.id,amount,busId:bus.id});
 }
 const sum=k=>round(details.reduce((n,r)=>n+(r[k]||0),0)/100),revenue=sum('revenue'),collected=sum('collected'),hire=sum('hire'),paid=sum('paid'),expense=sum('expense');
 const knownProfit=round(revenue-hire-expense),complete=!issues.length&&!pendingCosts.length;
 return {currency,revenue,collected,receivable:round(revenue-collected-sum('creditApplied')),hire,paid,settled:sum('settled'),payable:round(hire-sum('settled')),expense,knownProfit,profit:complete?knownProfit:null,complete,pendingCosts,periodNotes,allocatedCashBalance:round(collected-paid-expense),roster:roster.filter(matches),details,issues};
}

function contractEstimate(bus,riders){
 const mode=bus.contractMode692||'owned',rate=Number(bus.contractRate692||0);
 if(!['owned','monthly','perRider'].includes(mode)||!Number.isFinite(rate)||rate<0||rate>1e10||mode!=='owned'&&(!bus.driverId||rate<=0))throw Error('اختر السائق وأدخل أجرة عقد صحيحة.');
 return round(mode==='owned'?0:mode==='monthly'?rate:riders*rate);
}
function contractMonth(d,bus,day){
 const month=String(day).slice(0,7),year=rows(d,'years').find(y=>same(y.id,d.settings?.academicYearId));
 if(!year||!/^\d{4}-\d{2}-\d{2}$/.test(day)||day<year.start||day>year.end||!active(bus)||!['monthly','perRider'].includes(bus.contractMode692))throw Error('اختر حافلة متعاقدة ضمن السنة الحالية.');
 const roster=new Set(monthlyRoster695(d,year.id,month).filter(a=>same(a.busId,bus.id)).map(a=>String(a.studentId)));
 const sha=typeof module==='object'&&module.exports?require('./audit-log527-core').sha256:globalThis.SchoolAuditLog527.sha256;
 const driver=rows(d,'staff').find(s=>same(s.id,bus.driverId));
 return {id:'BUS692-'+sha(JSON.stringify([String(bus.id),month])),name:'أجرة حافلة '+name(bus)+' — '+month,beneficiary:name(driver),kind:'transportHire',branchId:bus.branchId||'',amountCents:Math.round(contractEstimate(bus,roster.size)*100),start:day,end:day,dueDay:Number(day.slice(-2)),notes:bus.contractMode692==='monthly'?'أجرة شهرية ثابتة':'عدد الطلاب '+roster.size+' × '+bus.contractRate692};
}
function recognizedHire(d,filter){
 const year=rows(d,'years').find(y=>same(y.id,filter.yearId||d.settings?.academicYearId)),obligations=new Map(rows(d,'recurringObligations534').filter(o=>o.kind==='transportHire'&&!o.deletedAt).map(o=>[String(o.id),o]));
 const journals=new Map(rows(d.v12||{},'journalEntries').map(j=>[String(j.id),j]));
 if(filter.routeId)return 0;
 return rows(d,'recurringDues534').reduce((sum,due)=>{
  const o=obligations.get(String(due.obligationId)),j=journals.get(String(due.journalId));
  if(!o||!j||due.status!=='recognized'||!active(due)||!year||!same(j.yearId,year.id)||filter.branchId&&!same(o.branchId,filter.branchId))return sum;
  if(filter.busId){const sha=typeof module==='object'&&module.exports?require('./audit-log527-core').sha256:globalThis.SchoolAuditLog527.sha256;if(o.id!=='BUS692-'+sha(JSON.stringify([String(filter.busId),due.period])))return sum;}
  return sum+Number(due.expenseBaseCents||0)/100;
 },0);
}
function transportRevenue(invoice,filter){
 const amount=l=>Number(l.total??l.amount??(Number(l.quantity??1)*Number(l.unitPrice??0)));
 const lines=invoice.items||[],gross=lines.reduce((sum,line)=>sum+amount(line),0);
 if(gross<=0)return 0;
 const transport=lines.filter(l=>(l.isTransport===true||String(l.serviceCode||'').startsWith('transport'))&&(!filter.busId||same(l.busId||invoice.busId,filter.busId))&&(!filter.routeId||same(l.routeId||invoice.routeId,filter.routeId))).reduce((sum,l)=>sum+amount(l),0);
 return round(transport*(Number(invoice.total??gross)/gross));
}
function reports(d,filter={}){init(d);const assignments=d.transportAssignments.filter(row=>!staffPassenger509(row)&&inScope(row,filter)),trips=d.transportTrips292.filter(row=>inScope(row,filter)),events=d.transportTripEvents292.filter(row=>inScope(row,filter)),expenses=d.expenses.filter(row=>String(row.expenseKind||'').startsWith('transport')&&inScope(row,filter)),invoices=d.invoices.filter(row=>inScope(row,filter)&&(row.items||[]).some(line=>line.isTransport===true||String(line.serviceCode||'').startsWith('transport')));return {students:assignments,activeStudents:assignments.filter(assignmentActive),cancelledStudents:assignments.filter(row=>row.status==='cancelled'),trips,events,noShows:events.filter(row=>['no_show','absent'].includes(row.type)),vehicles:d.buses.filter(row=>inScope(row,filter)),maintenance:d.vehicleMaintenance292.filter(row=>inScope(row,filter)),fuel:d.fuelTransactions292.filter(row=>inScope(row,filter)),incidents:d.vehicleIncidents292.filter(row=>inScope(row,filter)),invoices,expenses,totalRevenue:round(invoices.filter(active).reduce((sum,row)=>sum+transportRevenue(row,filter),0)),totalExpenses:round(recognizedHire(d,filter)+expenses.filter(active).reduce((sum,row)=>sum+Number(row.amount||row.total||0),0))};}
function search(d,query,filter={}){init(d);const q=normalize(query);if(!q)return[];const out=[];for(const [table,label]of [['buses','مركبة'],['routes','مسار'],['transportAssignments','اشتراك'],['transportRequests292','طلب'],['transportTrips292','رحلة'],['vehicleMaintenance292','صيانة'],['fuelTransactions292','وقود'],['vehicleDocuments292','وثيقة'],['vehicleIncidents292','حادث']])for(const row of d[table].filter(item=>inScope(item,filter)))if(normalize([row.id,row.number,row.name,row.code,row.plate,row.studentName,row.description,row.status].join(' ')).includes(q))out.push({kind:table,label,id:row.id,name:row.name||row.number||row.studentName||row.id,status:row.status||'',row});return out.slice(0,300);}
// Staff subscriptions reuse the transport records and the payroll deduction
// source. A single explicit salary month is approved; there is no auto-renewal.
const payroll509=()=>typeof module==='object'&&module.exports?require('./payroll-v57-core.js'):globalThis.SchoolPayrollV57;
const portal509=()=>typeof module==='object'&&module.exports?require('./portal-core.js'):globalThis.SchoolPortalCore;
function staffPassenger509(row){return row?.passengerKind==='staff';}
function staffIdentity509(d,user){
 const direct=user?.staffId||user?.teacherId||user?.employeeId;
 if(direct)return rows(d,'staff').concat(rows(d,'teachers')).find(s=>same(s.id,direct)&&active(s));
 const linked=rows(d,'staff').concat(rows(d,'teachers')).filter(s=>active(s)&&(same(s.userId,user?.id)||same(s.accountUserId,user?.id)));
 return linked.length===1?linked[0]:null;
}
function staffMonth509(d,staff,month,yearId){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month||'')))throw Error('اختر شهر الخصم بصيغة سنة-شهر.');
 const year=rows(d,'years').find(y=>same(y.id,yearId));
 if(!year||!same(yearId,d.settings?.academicYearId))throw Error('اختر السنة الدراسية الحالية لاشتراك الموظف.');
 assertOpenYear(d,yearId);if(year.closed||year.locked||year.archived||/closed|locked|archived|مغلق|مقفل/.test(String(year.status||'')))throw Error('سنة اشتراك الموظف مقفلة.');
 const first=month+'-01',last=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10),from=year.start&&year.start>first?year.start:first,to=year.end&&year.end<last?year.end:last;
 if(from>to)throw Error('شهر الاشتراك خارج السنة الدراسية.');
 const p=payroll509();if(!p)throw Error('تعذر تحميل قواعد الراتب.');
 const C=typeof module==='object'&&module.exports?require('./academic-core.js'):globalThis.SchoolAcademicCore;if(!C?.staffForYear532(d,yearId).some(r=>same(r.id,staff.id)))throw Error('الموظف غير معتمد ضمن كادر السنة الدراسية الحالية أو موقوف.');
 const currency=String(d.settings?.baseCurrency||d.settings?.currency||'').trim(),staffCurrency=String(staff.salaryCurrency||staff.currency||currency).trim();
 if(!currency||staffCurrency!==currency)throw Error('يلزم أن تكون عملة راتب الموظف وعملة المدرسة واحدة قبل خصم النقل.');
 const periods=d.v12?.ledger250?.periods||[];
 if(periods.some(r=>r.status==='closed'&&r.from<=to&&r.to>=from))throw Error('الفترة المالية مقفلة؛ لا يمكن إنشاء أو إلغاء خصم النقل.');
 const model=p.model(d,staff,{month,yearId}),paid=model.entries.some(e=>e.month===month&&e.kind==='salary'&&e.amount>0),identity=p.identity(d,staff);
 const posted=['payroll','payrolls'].some(k=>rows(d,k).some(r=>p.active(r)&&p.owns(r,identity)&&p.month(r)===month&&(r.locked===true||r.finalized===true||['posted','approved','paid','مرحل','معتمد','مدفوع'].includes(String(r.status||'').toLowerCase()))));
 if(paid||posted)throw Error('راتب الشهر صُرف أو اعتُمد؛ راجع التسوية المالية قبل تغيير خصم النقل.');
 return {from,to,currency,model,month,yearId};
}
function staffKey509(yearId,staffId,month){const key='STAFF-TRN509-'+encodeURIComponent(JSON.stringify([String(yearId),String(staffId),String(month)]));if(key.length>220)throw Error('معرف اشتراك النقل أطول من الحد المسموح.');return key;}
function staffArrays509(d){for(const k of ['transportRequests292','transportAssignments','salaryDeductions'])if(!Array.isArray(d[k]))d[k]=[];d.v12=d.v12||{};if(!Array.isArray(d.v12.operationLedger))d.v12.operationLedger=[];}
function staffAudit509(d,user,action,table,id,before,after,at,command){
 const requestId=after?.requestId||after?.id||before?.requestId||before?.id;
 d.v12.operationLedger.push({id:'TRN509-AUD-'+action+'-'+table+'-'+requestId,operationId:'TRN509-'+requestId,kind:'transportManagement292',action,table,recordId:String(id),reason:String(command?.reason||''),userId:String(user.id),userName:name(user)||String(user.username||''),at,before:clone(before??null),after:clone(after??null),command509:clone(command||{})});
}
function staffRoute509(d,staff,input){
 const route=rows(d,'routes').find(r=>same(r.id,input.routeId)&&active(r)),bus=rows(d,'buses').find(b=>same(b.id,route?.busId||route?.vehicleId)&&active(b));
 if(!route||!bus||route.yearId&&!same(route.yearId,input.yearId)||['maintenance','retired','disabled','inactive','موقوف','صيانة','خارج الخدمة'].includes(String(bus.status||'')))throw Error('اختر مسارًا وحافلة فعالين في سنة الاشتراك.');
 if(staff.branchId&&route.branchId&&!same(staff.branchId,route.branchId)||route.branchId&&bus.branchId&&!same(route.branchId,bus.branchId))throw Error('الموظف والمسار والحافلة يجب أن يكونوا في الفرع نفسه.');
 const stop=rows(d,'routeStops292').find(s=>same(s.id,input.stopId)&&active(s)&&same(s.routeId,route.id));
 if(input.stopId&&!stop)throw Error('المحطة لا تتبع المسار المختار.');
 const subscriptionType=input.subscriptionType||'roundTrip';if(!['roundTrip','morning','return'].includes(subscriptionType))throw Error('نوع اشتراك النقل غير صالح.');
 if(d.settings?.transportManagement292?.enabled===false)throw Error('النقل المدرسي موقوف.');
 const policy=d.settings?.transportManagement292||{};
 if(subscriptionType==='morning'&&policy.allowMorningOnly===false||subscriptionType==='return'&&policy.allowReturnOnly===false)throw Error('هذا النوع من الاشتراك غير مسموح وفق سياسة النقل.');
 return {route,bus,stop,subscriptionType};
}
function requestStaffTransport509(d,user,input={}){
 const personal=portal509()?.profileRole(user)==='teacher'&&portal509().can(d,user,'dataRequests','add');if(!admin(user)&&!personal||user?.deletedAt||user?.active===false)throw Error('طلب اشتراك الموظف متاح للمعلم أو مدير المدرسة فقط.');
 const own=staffIdentity509(d,user),staff=admin(user)?rows(d,'staff').concat(rows(d,'teachers')).find(s=>same(s.id,input.staffId)&&active(s)):own;
 if(!staff||!admin(user)&&input.staffId&&!same(input.staffId,staff.id))throw Error('طلب الاشتراك يجب أن يخص الموظف المرتبط بالحساب.');
 if(user.branchId&&user.isFullAdmin!==true&&String(user.username||'').toLowerCase()!=='admin'&&!same(user.branchId,staff.branchId))throw Error('الموظف خارج فرع الحساب.');
 const yearId=input.yearId||d.settings?.academicYearId,period=staffMonth509(d,staff,String(input.salaryMonth||''),yearId),route=staffRoute509(d,staff,{...input,yearId}),key=staffKey509(yearId,staff.id,period.month);
 const existing=rows(d,'transportRequests292').find(r=>staffPassenger509(r)&&same(r.staffId,staff.id)&&same(r.yearId,yearId)&&r.salaryMonth===period.month);
 if(existing){if(['pending','approved'].includes(existing.status)&&same(existing.routeId,route.route.id)&&same(existing.stopId||'',input.stopId||'')&&existing.subscriptionType===route.subscriptionType)return existing;throw Error('يوجد طلب سابق لهذا الموظف والشهر؛ راجع حالته لدى الإدارة قبل إنشاء طلب آخر.');}
 if(rows(d,'transportAssignments').some(a=>same(a.id,key))||rows(d,'salaryDeductions').some(a=>same(a.id,'DED-'+key)))throw Error('الشهر مرتبط بأثر نقل سابق؛ راجع السجل المالي.');
 const stamp=input.at||now();if(!Number.isFinite(Date.parse(stamp)))throw Error('وقت طلب الاشتراك غير صالح.');
 const quoted=payroll509().round(route.route.monthlyFee??route.route.fee??0),id=String(input.id||makeId('TRN-STAFF509'));
 if(!id||id.length>200||rows(d,'transportRequests292').some(r=>same(r.id,id)))throw Error('معرف طلب النقل غير صالح أو مستخدم.');
 const record={id,number:'ST509-'+id,passengerKind:'staff',staffId:staff.id,staffName:name(staff),routeId:route.route.id,busId:route.bus.id,stopId:route.stop?.id||'',subscriptionType:route.subscriptionType,yearId,branchId:route.route.branchId||staff.branchId||'',salaryMonth:period.month,from:period.from,to:period.to,currency:period.currency,quotedFee:quoted,requestedFee:quoted,source:personal&&!admin(user)?'teacher':'office',status:'pending',active:true,createdBy:user.id,createdAt:stamp};
 staffArrays509(d);d.transportRequests292.push(record);staffAudit509(d,user,'requestStaffTransport509','transportRequests292',record.id,null,record,stamp,{});return record;
}
function approveStaffTransport509(d,user,requestId,input={}){
 if(!admin(user)||user?.deletedAt||user?.branchId)throw Error('اعتماد خصم نقل الموظف متاح لمدير المدرسة الكامل فقط.');
 const request=rows(d,'transportRequests292').find(r=>same(r.id,requestId)&&staffPassenger509(r));if(!request)throw Error('طلب نقل الموظف غير موجود.');
 const key=staffKey509(request.yearId,request.staffId,request.salaryMonth),old=rows(d,'transportAssignments').find(a=>same(a.id,key));
 if(request.status==='approved'&&old&&same(old.requestId,request.id)){if(input.fee!=null&&payroll509().round(input.fee)!==Number(old.fee)||input.currency&&String(input.currency)!==String(old.currency))throw Error('الاشتراك معتمد بمبلغ آخر؛ لا يغير تكرار الطلب الخصم السابق.');return old;}
 if(request.status!=='pending')throw Error('اعتمد طلبًا معلقًا فقط.');
 if(input.isOnline===false&&d.settings?.transportManagement292?.blockSensitiveOffline!==false)throw Error('اعتماد خصم النقل يتطلب اتصالاً بالخادم.');
 if(input.confirmPayrollDeduction!==true)throw Error('أكّد مبلغ خصم النقل من راتب الشهر المحدد.');
 const staff=rows(d,'staff').concat(rows(d,'teachers')).find(s=>same(s.id,request.staffId)&&active(s));if(!staff)throw Error('الموظف غير موجود أو موقوف.');
 const period=staffMonth509(d,staff,request.salaryMonth,request.yearId),{route,bus}=staffRoute509(d,staff,request),p=payroll509(),fee=p.round(input.fee);
 if(input.fee==null||String(input.fee).trim()===''||!['number','string'].includes(typeof input.fee)||!Number.isFinite(Number(String(input.fee).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٬,\s]/g,'').replace(/٫/g,'.')))||fee<=0||fee>period.model.current.remaining)throw Error('أدخل خصمًا موجبًا لا يتجاوز المتبقي من راتب الشهر.');
 if(String(input.currency||period.currency)!==period.currency||route.currency&&String(route.currency)!==period.currency)throw Error('عملة رسوم النقل لا تطابق عملة الراتب؛ لا يخصم مبلغ بعملة أخرى.');
 if(old||rows(d,'salaryDeductions').some(r=>same(r.id,'DED-'+key)))throw Error('سبق تسجيل أثر مالي لاشتراك هذا الشهر.');
 const candidates=rows(d,'transportAssignments').filter(assignmentActive).filter(a=>same(a.yearId,request.yearId)&&(!staffPassenger509(a)||a.salaryMonth===request.salaryMonth));
 if(d.settings?.transportManagement292?.allowOverCapacity!==true){for(const [field,id,limit]of [['busId',bus.id,vehicleCapacity(bus)],['routeId',route.id,Number(route.capacity)||0]])if(limit>0&&candidates.filter(a=>same(a[field],id)).length>=limit)throw Error('سعة الحافلة أو المسار مكتملة في شهر الاشتراك.');}
 const stamp=input.at||now(),before=clone(request),command={fee,currency:period.currency,confirmPayrollDeduction:true};
 const assignment={id:key,passengerKind:'staff',staffId:staff.id,staffName:name(staff),requestId:request.id,routeId:route.id,busId:bus.id,stopId:request.stopId,subscriptionType:request.subscriptionType,yearId:request.yearId,branchId:request.branchId,salaryMonth:request.salaryMonth,from:period.from,to:period.to,fee,currency:period.currency,deductionId:'DED-'+key,status:'active',active:true,approvedBy:user.id,approvedAt:stamp};
 const deduction={id:'DED-'+key,source:'staffTransport509',sourceKey:key,transportAssignmentId:key,requestId:request.id,staffId:staff.id,yearId:request.yearId,branchId:request.branchId,month:request.salaryMonth,salaryMonth:request.salaryMonth,date:period.from,type:'deduction',category:'خصم اشتراك المواصلات',description:'اشتراك المواصلات لشهر '+request.salaryMonth,amount:fee,baseAmount:fee,deduction:fee,currency:period.currency,status:'approved',active:true,approvedBy:user.id,approvedAt:stamp};
 staffArrays509(d);Object.assign(request,{status:'approved',approvedFee:fee,assignmentId:key,deductionId:deduction.id,approvedBy:user.id,approvedAt:stamp});d.transportAssignments.push(assignment);d.salaryDeductions.push(deduction);
 for(const [table,record,prior]of [['transportRequests292',request,before],['transportAssignments',assignment,null],['salaryDeductions',deduction,null]])staffAudit509(d,user,'approveStaffTransport509',table,record.id,prior,record,stamp,command);
 return assignment;
}
function cancelStaffTransport509(d,user,requestId,input={}){
 if(!admin(user)||user?.deletedAt||user?.branchId)throw Error('إلغاء خصم نقل الموظف متاح لمدير المدرسة الكامل فقط.');
 const request=rows(d,'transportRequests292').find(r=>same(r.id,requestId)&&staffPassenger509(r));if(!request)throw Error('طلب نقل الموظف غير موجود.');
 if(['cancelled','rejected'].includes(request.status))return request;
 const reason=String(input.reason||'').trim();if(reason.length<5||reason.length>500)throw Error('اكتب سبب الإلغاء أو الرفض من 5 إلى 500 حرف.');
 if(input.isOnline===false&&d.settings?.transportManagement292?.blockSensitiveOffline!==false)throw Error('إلغاء خصم النقل يتطلب اتصالاً بالخادم.');
 const staff=rows(d,'staff').concat(rows(d,'teachers')).find(s=>same(s.id,request.staffId));if(!staff)throw Error('مرجع الموظف مفقود.');
 staffMonth509(d,staff,request.salaryMonth,request.yearId);
 const assignment=rows(d,'transportAssignments').find(r=>same(r.id,request.assignmentId)),deduction=rows(d,'salaryDeductions').find(r=>same(r.id,request.deductionId));
 if(request.status==='approved'&&(!assignment||!deduction||deduction.source!=='staffTransport509'||!same(deduction.transportAssignmentId,assignment.id)))throw Error('أثر الاشتراك غير مكتمل؛ لا يمكن إلغاء خصم غير متحقق.');
 const stamp=input.at||now(),status=request.status==='pending'?'rejected':'cancelled',command={reason};staffArrays509(d);
 for(const [table,record]of [['transportRequests292',request],['transportAssignments',assignment],['salaryDeductions',deduction]])if(record){const before=clone(record);Object.assign(record,{status,active:false,cancelledAt:stamp,cancelledBy:user.id,cancellationReason:reason});staffAudit509(d,user,'cancelStaffTransport509',table,record.id,before,record,stamp,command);}
 return request;
}
// Personal statements require the existing, explicit transport/viewFinance
// permission. This never grants finance administration or any write action.
function driverFinanceAllowed525(d,user){
 const C=portal509();if(C?.role(user)!=='driver'||!active(user)||!user.staffId||!C.can(d,user,'transport','view'))return false;
 const R=typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core;
 if(R?.activeUser&&!R.activeUser(user))return false;
 const template=R?.template?.(d,user.role,true),bound=template?template.permissions:user.roleTemplateActive===true?user.roleTemplatePermissions:null;
 if(bound&&!R.actionAllowed(bound,'transport','viewFinance'))return false;
 const staff=rows(d,'staff').find(s=>same(s.id,user.staffId)&&active(s));if(!staff)return false;
 const scope={staffId:staff.id,branchId:staff.branchId||'',yearId:d.settings?.academicYearId,financialYearId:d.settings?.financialYearId||rows(d,'years').find(y=>same(y.id,d.settings?.academicYearId))?.financialYearId};
 if(R?.recordAllowed&&!R.recordAllowed(d,user,scope,{module:'finance',dataType:'financial'}))return false;
 const explicit=(user.v12Permissions||user.permissionsV1393T||{}).transport?.viewFinance;
 return explicit!==false&&(explicit===true||!!bound&&R.actionAllowed(bound,'transport','viewFinance'));
}
function driverFinance525(d,user){
 if(!driverFinanceAllowed525(d,user))return null;
 const staff=rows(d,'staff').find(s=>same(s.id,user.staffId)&&active(s)),yearId=d.settings?.academicYearId;
 if(!staff||!yearId)return null;
 const P=payroll509();if(!P)throw Error('خدمة كشف السائق المالي غير جاهزة.');
 const R=typeof module==='object'&&module.exports?require('./role-permissions292-core.js'):globalThis.SchoolRolePermissions292Core,visible=row=>portal509().inYear(d,row)&&(!R?.recordAllowed||R.recordAllowed(d,user,{...row,branchId:row.branchId||staff.branchId||'',yearId:row.yearId||yearId},{module:'finance',dataType:'financial'}));
 const schoolYear=rows(d,'years').find(y=>same(y.id,yearId)),from=schoolYear?.start,to=schoolYear?.end,payroll={...d};for(const key of P.sources)payroll[key]=rows(d,key).filter(row=>portal509().inYear(d,row)).flatMap(row=>visible(row)?[row]:key==='financialVouchers'?[{id:row.id,journalSourceId:row.journalSourceId,active:false}]:key==='staffAttendance'?[{id:row.id,active:false}]:[]);const baseCurrency=String(d.settings?.baseCurrency||d.settings?.currency||'YER'),salaryCurrency=String(staff.salaryCurrency||staff.currency||baseCurrency),foreignSalary=salaryCurrency.toUpperCase()!==baseCurrency.toUpperCase(),model=foreignSalary?{list:[]}:P.model(payroll,staff,{yearId,from,to,user});
 const fields=['month','basic','allowance','bonus','due','paid','advances','absence','deductions','netSalary','balance','remaining','overpaid'],pick=(r,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(r,k)).map(k=>[k,clone(r[k])]));
 const months=model.list.map(month=>({...pick(month,fields),lines:month.lines.map(line=>pick(line,['id','date','month','number','kind','label','addition','reduction','balance']))}));
 const who=P.identity(d,staff,user),payments=rows(d,'financialVouchers').filter(row=>P.active(row)&&row.type==='payment'&&visible(row)&&P.owns(row,who)).map(row=>({id:row.id,number:row.number||row.id,date:P.date(row),amount:P.num(row.baseAmount??row.amount),currency:d.settings?.baseCurrency||d.settings?.currency||'YER',description:row.description||row.category||'سند صرف',kind:P.kind(row,'financialVouchers')}));
 const hire=rows(d,'recurringDues534').filter(r=>active(r)&&r.status==='recognized'&&same(r.hireDriver695,staff.id)&&same(r.hireYear695,yearId)&&visible(r)).map(r=>{
  const allocations=rows(d,'recurringAllocations534').filter(a=>active(a)&&same(a.dueId,r.id));
  const vouchers=allocations.flatMap(a=>{const p=rows(d,'recurringPayments534').find(p=>active(p)&&same(p.id,a.paymentId));return p?[{id:p.voucherId,date:p.date,amount:a.amountCents/100}]:[];});
  const paid=round(vouchers.reduce((s,v)=>s+v.amount,0));return {period:r.period,busId:r.hireBus695,journalId:r.journalId,due:r.amountCents/100,paid,remaining:round(r.amountCents/100-paid),currency:r.currency,vouchers};
 });
 return {hire,version:1,userId:user.id,staffId:staff.id,yearId,staffName:name(staff),currency:salaryCurrency,months,payments,notice:foreignSalary?'الراتب معرف بعملة مختلفة عن عملة المدرسة؛ اطلب كشف الراتب من المالية. تعرض سندات الصرف أدناه بعملة المدرسة دون جمع عملات مختلفة.':''};
}
function driverView509(d,user,date){
 const empty={date:String(date||''),students:[],assignments:[],routes:[],buses:[],stops:[],trips:[],leaves:[],notifications:[],staffPassengers:[]};
 if(portal509()?.role(user)!=='driver'||!active(user)||!user.staffId)return empty;
 const staff=rows(d,'staff').find(s=>same(s.id,user.staffId)&&active(s)),yearId=d.settings?.academicYearId;
 if(!staff||!yearId||portal509()?.yearClosed(d,yearId)||!portal509()?.can(d,user,'transport','view'))return empty;
 const today=String(date||d.settings?.transportDate509||portal509()?.today(d)||day(now()));empty.date=today;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(today))return empty;
 const current=r=>(!r.yearId||same(r.yearId,yearId))&&active(r),allTrips=rows(d,'transportTrips292').filter(r=>current(r)&&r.date===today),ownTrips=allTrips.filter(t=>same(t.driverId,staff.id)),buses=new Map(rows(d,'buses').filter(active).map(b=>[String(b.id),b]));
 const directions509=new Map(),tripDirection509=t=>t.direction==='return'?'return':'morning';
 const routesList=rows(d,'routes').filter(current).filter(r=>{const fallback=same(r.driverId||buses.get(String(r.busId||r.vehicleId))?.driverId,staff.id),legs=['morning','return'].filter(direction=>{const declared=allTrips.filter(t=>same(t.routeId,r.id)&&tripDirection509(t)===direction);return declared.length?declared.some(t=>same(t.driverId,staff.id)):fallback;});if(legs.length)directions509.set(String(r.id),legs);return legs.length>0;}),routeIds=new Set(routesList.map(r=>String(r.id)));
 // This is display/projection metadata only, not a change to the paid subscription.
 // A received scope can only narrow locally derived access, never grant a leg.
 const assignedDirections519=r=>{
  const legs=(directions509.get(String(r.routeId))||[]).filter(leg=>!['morning','return'].includes(r.subscriptionType)||r.subscriptionType===leg);
  if(!Object.hasOwn(r,'driverDirections519'))return legs;
  if(!Array.isArray(r.driverDirections519)||r.driverDirections519.some(leg=>!['morning','return'].includes(leg)))return [];
  return legs.filter(leg=>r.driverDirections519.includes(leg));
 };
 const assignedLeg509=r=>assignedDirections519(r).length>0;
 const validDate=r=>(!r.from||r.from<=today)&&(!r.to||r.to>=today)&&(!r.startDate||r.startDate<=today)&&(!r.endDate||r.endDate>=today);
 const assignments=rows(d,'transportAssignments').filter(r=>assignmentActive(r)&&current(r)&&routeIds.has(String(r.routeId))&&assignedLeg509(r)&&validDate(r)&&(!staffPassenger509(r)||r.salaryMonth===today.slice(0,7))),studentIds=new Set(assignments.filter(r=>!staffPassenger509(r)&&r.studentId).map(r=>String(r.studentId)));
 const pick=(row,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(row,k)).map(k=>[k,clone(row[k])]));
 const students=rows(d,'students').filter(s=>studentIds.has(String(s.id))&&active(s)&&!['withdrawn','transferred','stopped','graduated','historical','منسحب','منقول','متوقف','متخرج','تاريخي'].includes(String(s.status||''))).map(s=>pick(s,['id','name','fullName','studentName','studentNo','studentNumber','classId','active','status'])),visible=new Set(students.map(s=>String(s.id)));
 const visibleAssignments=assignments.filter(a=>!staffPassenger509(a)&&visible.has(String(a.studentId))).map(a=>({...pick(a,['id','studentId','routeId','busId','stopId','subscriptionType','yearId','from','to','startDate','endDate','status','active']),driverDirections519:assignedDirections519(a)}));
 const leaves=(portal509()?.can(d,user,'notifications','view')?rows(d.v12||{},'leaveRequests'):[]).filter(r=>visible.has(String(r.studentId))&&same(r.yearId,yearId)&&['approved','معتمد','موافق','مقبول'].includes(String(r.status||''))&&r.approvedBy&&r.decidedAt&&String(r.from||r.date)<=today&&String(r.to||r.from||r.date)>=today&&['absenceExcuse','earlyLeave','lateArrival'].includes(r.requestType||'absenceExcuse')).map(r=>({...pick(r,['id','studentId','yearId','requestType','status','fromTime','toTime','decidedAt','approvedBy']),from:r.from||r.date,to:r.to||r.from||r.date}));
 const notifications=leaves.map(r=>{const pupil=students.find(s=>same(s.id,r.studentId)),kind=r.requestType||'absenceExcuse',title=(kind==='earlyLeave'?'إذن انصراف اليوم':kind==='lateArrival'?'إذن تأخر اليوم':'إجازة معتمدة اليوم')+' — '+name(pupil),id='TRN-LEAVE509-'+encodeURIComponent(JSON.stringify([String(r.id),today,String(user.id)]));return {id,_readKey:'n:'+id,type:'transport_leave509',sourceType:'leaveRequests',sourceId:r.id,studentId:r.studentId,yearId,title,message:title+(r.fromTime?' · '+r.fromTime:''),date:today,createdAt:r.decidedAt,recipients:[user.id],public:false,targetRoute:'driverTransport509'};});
 const busIds=new Set(routesList.map(r=>String(r.busId||r.vehicleId)).concat(ownTrips.map(t=>String(t.busId))));
 return {date:today,students,assignments:visibleAssignments,routes:routesList.map(r=>pick(r,['id','name','title','code','routeNo','yearId','busId','vehicleId','driverId','start','returnStart','active','status'])),buses:[...buses.values()].filter(b=>busIds.has(String(b.id))).map(b=>pick(b,['id','name','title','plate','number','driverId','active','status'])),stops:rows(d,'routeStops292').filter(r=>current(r)&&routeIds.has(String(r.routeId))).map(r=>pick(r,['id','name','routeId','direction','order','scheduledTime','active'])),trips:ownTrips.filter(t=>routeIds.has(String(t.routeId))).map(r=>pick(r,['id','number','routeId','busId','driverId','yearId','date','direction','status'])),leaves,notifications,staffPassengers:assignments.filter(staffPassenger509).map(a=>({id:a.id,staffId:a.staffId,name:name(rows(d,'staff').concat(rows(d,'teachers')).find(s=>same(s.id,a.staffId)))||a.staffName||'',routeId:a.routeId,busId:a.busId,stopId:a.stopId,subscriptionType:a.subscriptionType,driverDirections519:assignedDirections519(a)}))};
}

return {invoiceTransport734,invoiceBalances734,invoiceService695,monthlyRoster695,monthlyFinance695,hireKey695,contractMonth,contractEstimate,vehicleRoutes531,driverEligible527,driverFinanceAllowed525,driverFinance525,date512,serviceOpen509,staffPassenger509,staffIdentity509,staffMonth509,staffKey509,requestStaffTransport509,approveStaffTransport509,cancelStaffTransport509,driverView509,saveDriver313,TABLES,rows,same,active,round,normalize,role,admin,init,policy,permission,requirePermission,assertOpenYear,assertSensitiveOnline,audit,saveSettings,studentClass,staffMember,vehicleCapacity,validateDriver,saveVehicle,saveRoute,archiveVehicle,archiveRoute,saveStop,capacity,capacityReader758,calculateFee,requestSave,cancelRequest,approveRequest,directAssign,changeAssignment,cancelAssignment,bulkAssign,createTrip,tripInScope,tripStudents,startTrip,recordTripEvent,completeTrip,substituteTrip,updateGps,saveMaintenance,saveFuel,saveDocument,saveIncident,ensureCostCenter,postExpense,portalOwnsStudent,portalSnapshot,portalRequest,renewalCandidates,inScope,dashboard,controlIssues,reports,search};
});
