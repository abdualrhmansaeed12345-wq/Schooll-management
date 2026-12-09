/* Offline administrator commands: saved before HTTP, retried with one immutable ID. */
(function(w){'use strict';let active=null;const verificationContexts=new WeakMap();
const copy=x=>JSON.parse(JSON.stringify(x)),stamp=()=>new Date().toISOString();
function config(){return w.SchoolSyncProfileCore.config(w.db);}
function user(){return w.currentUser;}
function assertManager(){if(!w.SchoolSetupCore?.manager(user())||w.SchoolEntryIsolation?.demo)throw Error('فك ارتباط الجهاز متاح للإدارة المخولة داخل مساحة المدرسة.');}
function list(){return w.db?._localDeviceCommands326?.commands||[];}
function scoped(){const c=config();return list().filter(x=>x.schoolId===c.schoolId&&x.endpoint===c.endpoint);}
function pending(){return scoped().some(c=>c.status!=='Acknowledged');}
function blockedLocal(account){return !!account&&scoped().some(x=>String(x.targetUserId)===String(account.id)&&x.localApprovalRequired!==false);}
function mayVerify(account){return !scoped().some(x=>String(x.targetUserId)===String(account?.id)&&x.status!=='Acknowledged'&&x.localApprovalRequired!==false);}
async function persist(database){
 if(w.db!==database)throw Object.assign(Error('تغيرت مساحة المدرسة؛ بقي أمر الجهاز في مساحته الأصلية.'),{code:'SESSION_CHANGED'});
 if(w.__schoolNativeHost){
  if(typeof w.SchoolAutoSync?.saveLocal370==='function'&&typeof w.SchoolAutoSync?.commitLocal327==='function'){
   const proof=await w.SchoolAutoSync.commitLocal327(()=>w.SchoolAutoSync.saveLocal370(database),true);
   if(!proof)throw Error('لم يصل إقرار مطابق بحفظ أمر الجهاز؛ لم يُرسل إلى الخادم.');
  }else{
   let candidate;
   if(typeof w.SchoolAutoSync?.saveLocal370==='function')candidate=await w.SchoolAutoSync.saveLocal370(database);
   else{const saved=typeof w.v139NativeSaveDatabase403==='function'?w.v139NativeSaveDatabase403(database):w.v139NativeSaveJson(JSON.stringify(database));if(saved===false)throw Error('تعذر حفظ طلب الجهاز محليًا.');}
   const generation=candidate?.localSnapshot400===true?candidate.generation:Number(w.__schoolNativeSaveGeneration||0),sequence=candidate?.localSnapshot400===true?candidate.sequence:Number(w.__schoolNativeSaveSeq||0)+(w.__schoolNativeSaveDispatchedGeneration===w.__schoolNativeSaveGeneration?0:1);
   if(typeof w.SchoolOfflineData?.committed!=='function')throw Error('خدمة تأكيد الحفظ المحلي غير جاهزة.');
   await w.SchoolOfflineData.committed();const ack=w.__schoolNativeSaveAck;
   if(w.__schoolNativeSavePending===true||w.__schoolNativeSaveFailed===true||ack?.ok!==true||ack.current===false||Number(ack.generation)!==generation||Number(ack.seq)!==sequence||Number(w.__schoolNativeSaveGeneration)!==generation||Number(w.__schoolNativeSaveSeq)!==sequence)throw Error('لم يتأكد حفظ نسخة أمر الجهاز على القرص؛ أعد المحاولة دون تغيير معرف الطلب.');
  }
 }else w.localStorage.setItem('school.management.full.v1',JSON.stringify(database));
 if(w.db!==database)throw Object.assign(Error('تغيرت مساحة المدرسة أثناء الحفظ.'),{code:'SESSION_CHANGED'});
 w.document?.dispatchEvent(new w.CustomEvent('school-device-command326'));
}
function beginVerification(account){if(!account||!mayVerify(account))throw Error('لم يؤكد الخادم أمر فك الارتباط بعد.');const token={},c=config();verificationContexts.set(token,{database:w.db,ledger:w.db?._localDeviceCommands326,schoolId:c.schoolId,endpoint:c.endpoint,targetUserId:String(account.id),commandIds:scoped().filter(x=>String(x.targetUserId)===String(account.id)&&x.localApprovalRequired!==false).map(x=>x.commandId)});return token;}
async function verifiedOnline(account,token){const context=verificationContexts.get(token||beginVerification(account));if(!context||String(account?.id)!==context.targetUserId)throw Error('تغير الحساب أثناء اعتماد الجهاز.');const db=w.db;
 // remoteLogin already awaited SchoolOfflineData.downloaded in the selected
 // account workspace. Never copy the administrator ledger into a portal or
 // write that partial database to the old administrator workspace.
 if(db!==context.database||db?._localDeviceCommands326!==context.ledger){const bound=db?.settings?.offlineAccount;if(String(bound?.userId)!==context.targetUserId||bound?.schoolId!==context.schoolId)throw Error('لم يثبت حفظ مساحة الحساب المعتمد.');return {reapproved:true,downloadedWorkspace:true};}
 if(!mayVerify(account))throw Error('ظهر طلب فك ارتباط جديد؛ أكمل اعتماده أولاً.');const changed=scoped().filter(x=>context.commandIds.includes(x.commandId)&&x.localApprovalRequired!==false),before=changed.map(copy);if(!changed.length)return {reapproved:true};for(const item of changed){item.localApprovalRequired=false;item.locallyReapprovedAt=stamp();}try{await persist(db);}catch(error){changed.forEach((item,i)=>{Object.keys(item).forEach(k=>delete item[k]);Object.assign(item,before[i]);});throw error;}return {reapproved:true};}
async function enqueue(targetUserId,reason){
 assertManager();const db=w.db,actor=user(),c=config(),target=(db.users||[]).find(x=>String(x.id)===String(targetUserId));
 if(!target||w.SchoolAccountManagement292?.isProtected?.(target)||w.SchoolSetupCore.manager(target))throw Error('حدد حساباً عادياً موجوداً؛ حساب الإدارة غير مقيد بهاتف واحد.');
 if(w.SchoolAccountManagement292?.canManage&&!w.SchoolAccountManagement292.canManage(db,actor,target))throw Error('الحساب خارج نطاق الفرع المسموح لك.');
 if(!c.schoolId||!c.endpoint)throw Error('اربط مساحة المدرسة قبل تسجيل أمر الجهاز.');if(String(reason||'').trim().length<5)throw Error('اكتب سبب فك الارتباط.');
 const existing=list().find(x=>x.schoolId===c.schoolId&&x.endpoint===c.endpoint&&String(x.targetUserId)===String(targetUserId)&&x.status!=='Acknowledged');if(existing)return existing;
 const bytes=w.crypto.getRandomValues(new Uint8Array(16)),commandId='DC-'+[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');
 const op={commandId,action:'reset_device_binding',schoolId:c.schoolId,endpoint:c.endpoint,targetUserId:String(target.id),targetUsername:String(target.username||''),requestedBy:String(actor.id),createdAt:stamp(),reason:String(reason).trim(),status:'Pending',retryCount:0,localApprovalRequired:true};
 db._localDeviceCommands326=db._localDeviceCommands326||{version:1,commands:[]};db._localDeviceCommands326.commands.push(op);
 try{await persist(db);}catch(error){db._localDeviceCommands326.commands=db._localDeviceCommands326.commands.filter(x=>x!==op);throw error;}
 if((w.navigator?.onLine!==false||w.SchoolHybrid435?.canUseLocal?.()))backgroundFlush();return op;
}
function forTarget(targetUserId){return scoped().filter(x=>String(x.targetUserId)===String(targetUserId)).at(-1)||null;}
function statusText(op){return !op?'':op.status==='Acknowledged'?'أكد الخادم فك الارتباط؛ يلزم اعتماد الجهاز الجديد.':op.status==='Sending'?'جارٍ اعتماد الطلب…':'حُفظ الطلب؛ بانتظار اعتماد الخادم.';}
function backgroundFlush(){void flush().catch(error=>{w.console?.warn?.('تعذر إكمال اعتماد طلب الجهاز في الخلفية.',String(error?.code||'DEVICE_COMMAND_FAILED'));w.document?.dispatchEvent(new w.CustomEvent('school-device-command326'));});}
async function request(targetUserId,username){assertManager();const reason=w.prompt('سبب فك ارتباط حساب '+username+' (يحفظ في سجل المراجعة):');if(reason===null)return null;if(!w.confirm('حفظ طلب فك ارتباط '+username+'؟ يُنفّذ على الخادم عند توفر الاتصال.'))return null;const op=await enqueue(targetUserId,reason);w.document?.dispatchEvent(new w.CustomEvent('school-device-command326'));return op;}
async function flushCore(){
 if(!pending()||(w.navigator?.onLine===false&&!w.SchoolHybrid435?.canUseLocal?.())||!w.SchoolSetupCore?.manager(user()))return {pending:pending()};const db=w.db,actorId=String(user().id),c=config(),password=w.__v113SessionPassword||w.schoolV8SessionPassword||w.SchoolV12?.sessionPassword;if(!password)return {pending:true};
 const auth={username:user().username,password,adminUsername:user().username,adminPassword:password},same=()=>{if(w.db!==db||String(user()?.id)!==actorId)throw Object.assign(Error('تغيرت الجلسة أثناء اعتماد أمر الجهاز.'),{code:'SESSION_CHANGED'});};
 let health;try{health=await w.v1392SyncRequest('health',{});same();}catch(error){return {pending:true,error:String(error.message||error)};}
 if(health?.ok!==true||Number(health?.syncDeviceCommandVersion)!==1)return {pending:true,error:'خادم المدرسة يحتاج تحديث أوامر الأجهزة326 قبل إرسال الأمر المحفوظ.'};
 for(const op of list().filter(x=>x.status!=='Acknowledged'&&x.schoolId===c.schoolId&&x.endpoint===c.endpoint)){
  if(op.requestedBy!==actorId)continue;op.status='Sending';op.retryCount++;op.lastAttemptAt=stamp();await persist(db);
  try{const out=await w.v1392SyncRequest('reset_device_binding',{...auth,commandId:op.commandId,targetUserId:op.targetUserId,reason:op.reason});same();
   if(out?.ok!==true||String(out.commandId)!==op.commandId||String(out.userId)!==op.targetUserId||String(out.schoolId)!==op.schoolId)throw Error('لم يصل إقرار مطابق لأمر الجهاز.');op.status='Acknowledged';op.acknowledgedAt=stamp();op.serverReceipt=copy(out);op.lastError=null;await persist(db);
  }catch(error){same();op.status='Pending';op.lastError=String(error.message||error);await persist(db);}
 }
 return {pending:pending()};
}
function flush(){if(!active)active=flushCore().finally(()=>{active=null;});return active;}
function renderOffline(host){
 if(!host)return;const database=w.db,actor=user(),norm=value=>w.SchoolWorkspaceCore?.norm?.(value)||String(value||'').toLocaleLowerCase('ar').trim(),accounts=(database.users||[]).filter(u=>!u.deletedAt&&!w.SchoolSetupCore.manager(u)&&(!w.SchoolAccountManagement292?.canManage||w.SchoolAccountManagement292.canManage(database,actor,u))),term=host.querySelector('#v38DeviceSearch')?.value||host.dataset.v38SearchTerm||'';
 host.replaceChildren();const note=w.document.createElement('p'),tools=w.document.createElement('div'),input=w.document.createElement('input'),count=w.document.createElement('span'),listHost=w.document.createElement('div');note.textContent='يمكن حفظ طلب فك الارتباط محليًا؛ يعتمد الخادم الطلب عند توفر الاتصال.';tools.className='v38-device-tools';input.id='v38DeviceSearch';input.type='search';input.placeholder='ابحث بالاسم أو اسم المستخدم';input.setAttribute('aria-label','البحث في حسابات الأجهزة المحلية');input.value=term;count.className='v38-device-count';listHost.className='v38-device-list';tools.append(input,count);host.append(note,tools,listHost);
 const render=()=>{if(w.db!==database||user()!==actor||!host.isConnected)return;const term=norm(input.value),matches=accounts.filter(account=>!term||norm([account.name,account.fullName,account.username].join(' ')).includes(term)),shown=matches.slice(0,20);host.dataset.v38SearchTerm=input.value;listHost.replaceChildren();count.textContent='المعروض '+shown.length+' من '+matches.length;for(const account of shown){const row=w.document.createElement('div'),label=w.document.createElement('span'),state=w.document.createElement('span'),button=w.document.createElement('button'),op=forTarget(account.id);row.className='v38-device-body';row.dataset.deviceCommandUser=String(account.id);label.textContent=String(account.name||account.fullName||account.username);state.dataset.deviceCommandStatus='';state.setAttribute('role','status');state.textContent=statusText(op)||'تُحدّث حالة الجهاز من الخادم عند الاتصال.';button.type='button';button.className='btn warn small';button.textContent='حفظ طلب فك ارتباط الجهاز';button.disabled=!!op&&op.status!=='Acknowledged';button.onclick=()=>w.SchoolV1393Revision?.resetDeviceBinding(account.id,account.username);row.append(label,state,button);listHost.appendChild(row);}};
 input.addEventListener('input',render);render();
}
function refreshLocalRows(){w.document?.querySelectorAll?.('[data-device-command-user]').forEach(row=>{const op=forTarget(row.dataset.deviceCommandUser),state=row.querySelector('[data-device-command-status]'),button=row.querySelector('button');if(state)state.textContent=statusText(op);if(button)button.disabled=!!op&&op.status!=='Acknowledged';});}
let individualActive509=null;
const installation509=()=>String(w.__schoolNativeInstallationId||w.SchoolOfflineData?.installationId?.()||'');
function individualCommands509(){const c=config(),actor=user();return (w.db?._localDeviceCommands326?.individual509||[]).filter(op=>op.schoolId===c.schoolId&&op.endpoint===c.endpoint&&op.requestedBy===String(actor?.id)&&op.requestingInstallation509===installation509());}
function individualStatus509(op){return !op?'':op.status==='Acknowledged'?'أكد الخادم إلغاء هذا الجهاز.':op.status==='Conflict'?'لم يُعتمد هذا الطلب؛ تغيّرت قائمة الأجهزة. حدّثها ثم راجع القرار.':op.status==='Sending'?'جارٍ انتظار إقرار الخادم…':'حُفظ طلب الإلغاء؛ لم يتأكد تنفيذه على الخادم بعد.';}
async function enqueueIndividual509(targetUserId,deviceRef509,expectedBindingRevision509,reason){
 const database=w.db,actor=user(),c=config(),installation=installation509();
 if(!database||!actor||w.SchoolEntryIsolation?.demo||installation.length<12||!c.endpoint||!c.schoolId)throw Error('ادخل بحساب المدرسة وجهازه المعتمد قبل طلب الإلغاء.');
 if(!w.SchoolSetupCore?.manager?.(actor)&&String(targetUserId)!==String(actor.id))throw Error('يمكنك إدارة أجهزة حسابك فقط.');
 if(!/^D509-[a-f0-9]{32}$/.test(deviceRef509)||!Number.isSafeInteger(expectedBindingRevision509)||expectedBindingRevision509<0)throw Error('حدّث قائمة الأجهزة من الخادم قبل اختيار الجهاز.');
 reason=String(reason||'').trim();if(reason.length<3||reason.length>1000)throw Error('اكتب سبب إلغاء هذا الجهاز من 3 إلى 1000 حرف.');
 const previous=individualCommands509().find(op=>op.targetUserId===String(targetUserId)&&op.deviceRef509===deviceRef509&&!['Acknowledged','Conflict'].includes(op.status));if(previous)return previous;
 const commandId='DV509-'+[...w.crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
 const op={commandId,action:'device_access_revoke509',targetUserId:String(targetUserId),deviceRef509,expectedBindingRevision509,reason,
  schoolId:c.schoolId,endpoint:c.endpoint,requestedBy:String(actor.id),requestingInstallation509:installation,createdAt:stamp(),status:'Pending',retryCount:0};
 const ledger=database._localDeviceCommands326||(database._localDeviceCommands326={version:1,commands:[]});ledger.individual509=ledger.individual509||[];ledger.individual509.push(op);
 try{await persist(database);}catch(error){op.lastError=String(error?.message||error);throw error;}return op;
}
async function flushIndividualCore509(){
 const database=w.db,actor=user(),c=config(),installation=installation509(),password=w.__v113SessionPassword||w.schoolV8SessionPassword||w.SchoolV12?.sessionPassword;
 const waiting=()=>individualCommands509().filter(op=>!['Acknowledged','Conflict'].includes(op.status));
 if(!actor||!password||(w.navigator?.onLine===false&&!w.SchoolHybrid435?.canUseLocal?.()))return {pending:waiting().length};
 const same=()=>{if(w.db!==database||String(user()?.id)!==String(actor.id)||user()?.username!==actor.username||config().schoolId!==c.schoolId||config().endpoint!==c.endpoint||installation509()!==installation)throw Object.assign(Error('تغير الحساب أو مساحة المدرسة أثناء اعتماد الطلب؛ بقي محفوظاً في مساحته.'),{code:'SESSION_CHANGED'});};
 for(const op of waiting()){
  same();op.status='Sending';op.retryCount++;op.lastAttemptAt=stamp();await persist(database);
  try{
   const out=await w.v1392SyncRequest(op.action,{schoolId:op.schoolId,username:actor.username,password,adminUsername:actor.username,adminPassword:password,
    installationId:installation,deviceId:installation,commandId:op.commandId,targetUserId:op.targetUserId,deviceRef509:op.deviceRef509,expectedBindingRevision509:op.expectedBindingRevision509,reason:op.reason});same();
   if(out?.ok!==true||out.linkedDevices509Version!==1||out.revoked!==true||out.commandId!==op.commandId||String(out.schoolId)!==op.schoolId||String(out.userId)!==op.targetUserId||out.deviceRef509!==op.deviceRef509||out.expectedBindingRevision509!==op.expectedBindingRevision509||!Number.isSafeInteger(out.bindingRevision509)||out.bindingRevision509<op.expectedBindingRevision509||out.bindingRevision509>op.expectedBindingRevision509+1||!Number.isFinite(Date.parse(out.appliedAt)))throw Error('لم يصل إقرار مطابق لإلغاء هذا الجهاز. الطلب محفوظ لإعادة التحقق بالمعرف نفسه.');
   op.status='Acknowledged';op.acknowledgedAt=stamp();op.serverReceipt=copy(out);op.lastError=null;await persist(database);
  }catch(error){same();op.status=['DEVICE_LIST_CHANGED','DEVICE_COMMAND_ID_REUSED','DEVICE_NOT_FOUND'].includes(String(error?.code||error?.details?.code||''))?'Conflict':'Pending';op.lastError=String(error?.message||error);await persist(database);}
 }
 return {pending:waiting().length};
}
function flushIndividual509(){if(!individualActive509)individualActive509=flushIndividualCore509().finally(()=>{individualActive509=null;});return individualActive509;}
w.SchoolDeviceRevocations326={renderOffline,request,forTarget,statusText,enqueue,flush,pending,list,blockedLocal,mayVerify,beginVerification,verifiedOnline,
 enqueueIndividual509,flushIndividual509,individualCommands509,individualStatus509};
w.document?.addEventListener?.('school-device-command326',refreshLocalRows);
w.addEventListener?.('online',backgroundFlush);
w.addEventListener?.('online',()=>{void flushIndividual509().catch(()=>{});});
})(window);
