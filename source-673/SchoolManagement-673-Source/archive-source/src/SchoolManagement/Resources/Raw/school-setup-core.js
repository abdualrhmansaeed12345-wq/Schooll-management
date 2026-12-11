(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolSetupCore=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const rows=(db,k)=>Array.isArray(db?.[k])?db[k]:[],same=(a,b)=>String(a??'')===String(b??'');
function registered(db){return db?.v12?.tenant?.registered===true;}
function pendingRegistration(db,profile){const s=db?.settings||{};return [s.setupRegistration323,s.setupRegistrationReceipt].some(x=>x&&x.endpoint===profile?.endpoint&&String(x.schoolId||'').trim().toUpperCase()===String(profile?.schoolId||'').trim().toUpperCase())&&!registered(db);}
function registrationBlockedMessage496(hostedInvitation=false){return 'رفض الخادم إنشاء المساحة لأن تسجيل المدارس الجديدة معطّل على هذا الرابط. لم تُنشأ مساحة بهذه المحاولة؛ بقيت بيانات المدرسة ورمزها محفوظين. '+(hostedInvitation?'تعتمد هذه الاستضافة دعوة تهيئة مؤقتة. أدخل الدعوة الصادرة من مسؤولها في إعداد الاستضافة ثم أعد المحاولة بالرابط ورمز المدرسة نفسيهما.':'راجع مسؤول الخادم لتفعيل الإنشاء أو اعتماد مسار الاستضافة المناسب للمدرسة نفسها.');}
function registrationCapability496(health,profile){
 if(health?.ok!==true||health.schoolRegistrationEnabled!==false)return null;
 let target;try{target=endpoint(profile?.endpoint);}catch{return null;}
 const hostedInvitation=health.hostedPrimary489Version===1&&health.hostedRegistration489Enabled===true&&health.hostedEndpoint489===target&&health.storageWritable===true&&health.syncAckVersion===317&&health.operationDeltaVersion===1;
 return{code:'REGISTRATION_DISABLED',message:registrationBlockedMessage496(hostedInvitation),hostedInvitationAvailable496:hostedInvitation};
}
function registrationMessage(db,profile){const s=db?.settings||{},matching=x=>x&&x.endpoint===profile?.endpoint&&String(x.schoolId||'').trim().toUpperCase()===String(profile?.schoolId||'').trim().toUpperCase();if(registered(db))return 'إنشاء المساحة: ناجح. التحقق من المدرسة: ناجح. المزامنة جاهزة.';if(!pendingRegistration(db,profile))return 'لم تُنشأ المساحة بعد.';if(matching(s.setupRegistration323)&&s.setupRegistration323.spaceCreated||matching(s.setupRegistrationReceipt)){const state=s.setupRegistration323,detail=state?.lastError?String(state.lastError).slice(0,500):'';return 'تم إنشاء مساحة المدرسة؛ تأكيد حساب المدير والاتصال لم يكتمل. اضغط إكمال التأكيد بنفس الحساب والرابط.'+(detail?' آخر سبب: '+detail+(state.lastErrorCode?' ['+String(state.lastErrorCode)+']':''):'');}if(matching(s.setupRegistration323)){const state=s.setupRegistration323;if(['CreationBlocked','CreationUnconfirmed'].includes(state.phase)&&['REGISTRATION_DISABLED','HOSTED_REGISTRATION_DISABLED'].includes(state.lastErrorCode))return registrationBlockedMessage496(state.hostedInvitationAvailable496===true);if(state.phase==='CreationBlocked')return 'لم يُعتمد إنشاء المساحة بهذه المحاولة؛ بقيت بيانات المدرسة ورمزها محفوظين. '+String(state.lastError||'راجع إعداد الاستضافة ودعوة التهيئة ثم أعد المحاولة.');}return 'لم يصل الإقرار؛ حالة المساحة غير مؤكدة. سيُفحص وجودها بنفس الرمز قبل أي إنشاء.';}
function linked(db){return !!(db?.settings?.workspaceOfficialAuthenticated||db?.settings?.offlineAccount?.username||registered(db));}
function manager(user){return !!user&&user.active!==false&&!user.deletedAt&&(user.isFullAdmin===true||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسة','مديرالمدرسه'].includes(String(user.role||'').replace(/\s/g,'')));}
function seedInitialFunds(db,owner){
 const s=db.settings||{},v=db.v12||{},accounts=rows(db,'financialAccounts'),ledger=rows(v,'operationLedger');
 if(!manager(owner)||owner.branchId||rows(db,'users').length!==1||!manager(db.users[0])||!same(db.users[0].id,owner.id)||
    s.demoOffline||s.offlineAccount||s.workspaceOfficialAuthenticated||s.isScopedDevice||s.portalScoped||s.branchScoped||s.localRestoreAwaitingSyncSetup||
    v.scopedBootstrap||v.branchScope250||registered(db)||Number(v.tenant?.revision||db._sync?.revision||0)>0)return;
 if(['students','staff','financialVouchers','invoices','payments','expenses','bookPurchases'].some(k=>rows(db,k).length)||
    ledger.some(event=>event.table==='financialAccounts')||accounts.length>1)return;
 if(accounts.length&&!(same(accounts[0].id,1)&&accounts[0].isDefault===true&&accounts[0].type==='cash'&&accounts[0].active!==false&&!accounts[0].deletedAt))return;
 const now=new Date().toISOString(),funds=[],audits=[];
 function add(id,type,name){
  const row={id,type,name,bankName:type==='bank'?name:'',accountNo:'',openingBalance:0,active:true,
   branchId:'',showToParents:false,showInParentPortal:false,createdAt:now,updatedAt:now};
  const auditId='BANKCFG-INITIAL-'+id;
  funds.push(row);
  audits.push({id:auditId,operationId:auditId,recordId:id,table:'financialAccounts',kind:'bankSettings',action:'add',
   userId:owner.id,userName:owner.name||owner.fullName||owner.username,deviceId:owner.installationId||owner.deviceId||'',at:now,before:null,after:{...row}});
 }
 if(!accounts.length)add(1,'cash','الصندوق الرئيسي');
 add(2,'bank','بنك الكريمي');
 db.financialAccounts=accounts.concat(funds);
 db.v12={...v,operationLedger:ledger.concat(audits)};
}
function localOwnerAllowed(db,user,locked=false){if(locked||linked(db)||db?.settings?.demoOffline||!manager(user))return false;const owner=db?.settings?.localSetupOwnerId;if(owner!=null)return same(owner,user.id);if(String(user.username||'').toLowerCase()!=='admin')return false;
 const users=rows(db,'users').filter(u=>u.active!==false&&!u.deletedAt);if(users.length!==1||!same(users[0].id,user.id))return false;
 return ['students','staff','grades','attendance','invoices','financialVouchers','payments','expenses','bookPurchases','schoolAssets'].every(k=>rows(db,k).every(x=>!x||x.demo===true||x.demoSource===true||x.sample===true||x.seed===true));}
function localAccountAllowed(db,user,locked=false){
 if(locked||linked(db)||db?.settings?.demoOffline||db?.settings?.isScopedDevice||db?.v12?.scopedBootstrap||!user||user.active===false||user.deletedAt)return false;
 if(localOwnerAllowed(db,user,false))return true;
 const settings=db?.settings||{},owner=rows(db,'users').find(u=>same(u.id,settings.localSetupOwnerId));
 if(!settings.localSetupPending||!manager(owner))return false;
 // An uncertain first-link attempt must not disable an already authenticated local school.
 // This does not set registered/verified and does not authorize any remote request.
 const school=String(settings.schoolCode||db.v12?.tenant?.schoolId||'').trim().toUpperCase();
 for(const pending of [settings.setupRegistration323,settings.setupRegistrationReceipt])if(pending?.schoolId&&String(pending.schoolId).trim().toUpperCase()!==school)return false;
 return rows(db,'users').some(u=>u===user&&u.active!==false&&!u.deletedAt);
}
// A restored backup is local data, never a server or device grant.
function localDisasterManager574(db,user,requestSchool,context){
 const school=String(db?.settings?.schoolCode||'').trim().toUpperCase(),tenant=String(db?.v12?.tenant?.schoolId||school).toUpperCase();
 return context?.native===true&&context?.locked===true&&context?.ready===true&&context?.demo!==true&&
  /^[a-f0-9]{32}$/.test(String(context?.scope||''))&&/^SCH-[A-Z2-9]{6,24}$/.test(school)&&context?.receiptSchool===school&&
  String(requestSchool||school).trim().toUpperCase()===school&&tenant===school&&linked(db)&&
  db?.settings?.localRestoreAwaitingSyncSetup===true&&db?.settings?.demoOffline!==true&&!db?.settings?.officeScoped&&!db?.settings?.isScopedDevice&&!db?.v12?.scopedBootstrap&&
  db?._localSyncV2?.quarantineReviewOnly512!==true&&manager(user)&&(!user.branchId||user.isFullAdmin===true||String(user.username||'').toLowerCase()==='admin')&&
  Array.isArray(db.users)&&db.users.includes(user);
}
function endpoint(value){const api=typeof module==='object'&&module.exports?require('./school-connection-core.js'):window.SchoolConnectionCore;return api.endpoint(value);}
function schoolName(value){const text=String(value||'').trim();if(text.length<3||text.length>120||/\p{Cc}/u.test(text))throw Error('اكتب اسم المدرسة من 3 إلى 120 حرفاً.');return text;}
function ownerCredentials(username,password,confirm){username=String(username||'').trim().toLowerCase();if(!/^[a-z][a-z0-9]{2,39}$/.test(username))throw Error('اسم المدير: من 3 إلى 40 حرفاً إنجليزياً أو رقماً ويبدأ بحرف.');if(password!==confirm)throw Error('كلمتا المرور غير متطابقتين.');if(String(password).length<8||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password))throw Error('كلمة مرور المدير من 8 خانات على الأقل، وبها حروف وأرقام.');return {username,password};}
function assertPublication(db,user,password,options={}){if(db?.settings?.demoOffline||!manager(user))throw Error('إنشاء مساحة المدرسة لحساب المدير المحلي فقط، وليس للتجربة.');schoolName(db?.settings?.schoolName);if(db.settings.schoolName==='نظام إدارة المدارس المتكامل')throw Error('اكتب اسم مدرستك واحفظه قبل إنشاء المساحة.');if((!options.recovery&&!user.passwordChangedAt)||password==='1234'||String(password||'').length<8)throw Error('احفظ بيانات المدرسة وكلمة مرور قوية للمدير قبل رفعها.');if(!/^[a-z][a-z0-9]{2,39}$/.test(user.username))throw Error('راجع اسم مستخدم المدير.');return true;}
function accountSignature(users){return JSON.stringify((users||[]).map(u=>({id:u.id,username:u.username,active:u.active!==false,role:u.role,hash:u.passwordHash||u.hash||'',salt:u.passwordSalt||u.salt||'',version:u.passwordVersion||0})).sort((a,b)=>String(a.id).localeCompare(String(b.id))));}
// 547: Only the account being printed/sent needs server acknowledgement.
// A change to another user's password must not block this user's card. A
// successful *local* save or stale in-memory "publishedSignature" is not ACK.
function accountPublished547(local,confirmed,account){
 if(!account||account.id==null||account.active===false||account.deletedAt)return false;
 const school=x=>String(x?.settings?.schoolCode||x?.v12?.tenant?.schoolId||'').trim().toUpperCase();
 if(!school(local)||school(local)!==school(confirmed)||!registered(local))return false;
 const own=rows(local,'users').find(x=>same(x.id,account.id)),remote=rows(confirmed,'users').find(x=>same(x.id,account.id));
 return !!own&&!!remote&&accountSignature([own])===accountSignature([remote])&&
  same(own.username,account.username)&&accountSignature([account])===accountSignature([own]);
}
// The first registration has an exact submitted anchor, unlike a later restore.
// Carry authenticated server normalization into that same local school before
// establishing its baseline. New edits are merged; device journals stay local.
function reconcileInitial526(submitted,current,remote,actor){
 const dep=(name,file)=>typeof module==='object'&&module.exports?require('./'+file+'.js'):window[name];
 const D=dep('SchoolDelta250','operation-delta250'),M=dep('SchoolSyncMerge','sync-merge');
 const school=current.settings?.schoolCode;
 if(!school||submitted.settings?.schoolCode!==school||remote.settings?.schoolCode!==school||remote.v12?.scopedBootstrap||!manager(actor)||!D||!M)throw Error('لم تكتمل مطابقة نسخة التهيئة والمدرسة؛ لم يُعتمد أساس المزامنة.');
 const target=M.merge(submitted,current,remote);
 if(!target.ok)throw Error('تغيرت بيانات التهيئة على الجهاز والخادم؛ أعد معاينة النسخة المعتمدة قبل المزامنة.');
 const merged=target.database,account=rows(merged,'users').find(u=>same(u.id,actor.id)&&String(u.username).toLowerCase()===String(actor.username).toLowerCase());
 if(!account||!manager(account)||String(account.role)!==String(actor.role)||(account.isFullAdmin===true)!==(actor.isFullAdmin===true))throw Error('لم تتطابق صلاحية مدير التهيئة مع نسخة الخادم.');
 // A registration download omits device-local connection fields. The
 // verified registration receipt belongs to the connection used to upload.
 // Never import another device's owner, local mode or pending route.
 for(const key of ['setupRegistration323','setupRegistrationReceipt','localWorkspace435','hybridLink435','localSetupOwnerId','localSetupPending','syncUrl','syncApiUrl','syncToken','syncValidatedAt','syncValidatedEndpoint']){
  if(Object.hasOwn(current.settings,key))merged.settings[key]=current.settings[key];
  else delete merged.settings[key];
 }
 if(current.settings.syncV6)merged.settings.syncV6??={};
 if(current.v12?.tenant){merged.v12??={};merged.v12.tenant??={};}
 for(const [dest,source] of [[merged.settings.syncV6,current.settings.syncV6],[merged.v12?.tenant,current.v12?.tenant]]){
  if(!dest||!source)continue;
  for(const key of ['endpoint','token'])if(Object.hasOwn(source,key))dest[key]=source[key];
 }
 for(const key of Object.keys(actor))if(!Object.hasOwn(account,key))delete actor[key];
 Object.assign(actor,account);merged.users[merged.users.indexOf(account)]=actor;
 for(const key of Object.keys(current))delete current[key];Object.assign(current,merged);
 return current;
}
function prepareSchedule526(data){
 if(registered(data))return false;
 const s=data.settings||(data.settings={}),v=data.v12||(data.v12={}),c=v.schoolCalendar||{},number=(value,fallback)=>value==null?fallback:Number(value);
 const count=number(s.lessonCount,number(c.lessonsPerDay,8)),duration=number(s.lessonDurationMinutes,number(c.lessonMinutes,40)),breakAfter=number(s.breakAfterPeriod,number(c.breakAfter,Math.min(4,count))),pause=number(s.breakMinutes,number(c.breakMinutes,20)),start=String(s.schoolDayStart||c.dayStart||'07:30');
 if(!Number.isInteger(count)||count<1||count>12||!Number.isInteger(duration)||duration<5||duration>180||!Number.isInteger(breakAfter)||breakAfter<1||breakAfter>count||!Number.isInteger(pause)||pause<0||pause>120||!/^([01]\d|2[0-3]):[0-5]\d$/.test(start))throw Error('راجع سياسة الحصص وأوقات اليوم قبل إنشاء المدرسة.');
 const periods=[],clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');let cursor=Number(start.slice(0,2))*60+Number(start.slice(3));
 for(let i=1;i<=count;i++){const end=cursor+duration;if(end>=1440)throw Error('الحصص تتجاوز نهاية اليوم؛ راجع وقت بداية الدراسة.');periods.push({id:i,number:i,start:clock(cursor),end:clock(end),duration});cursor=end+(i===breakAfter?pause:0);}
 Object.assign(s,{lessonCount:count,lessonDurationMinutes:duration,periodDuration:duration,classDuration:duration,schoolDayStart:start,breakAfterPeriod:breakAfter,breakMinutes:pause});
 v.schoolCalendar={weekStart:'sunday',weekDays:['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'],weekend:['الجمعة','السبت'],...c,dayStart:start,lessonsPerDay:count,lessonMinutes:duration,breakAfter,breakMinutes:pause};data.lessonPeriods=periods;return true;
}
return{seedInitialFunds,localDisasterManager574,reconcileInitial526,prepareSchedule526,registered,pendingRegistration,registrationMessage,registrationBlockedMessage496,registrationCapability496,linked,manager,localOwnerAllowed,localAccountAllowed,endpoint,schoolName,ownerCredentials,assertPublication,accountSignature,accountPublished547};});
