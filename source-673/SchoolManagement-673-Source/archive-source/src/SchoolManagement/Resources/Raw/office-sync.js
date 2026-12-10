(function(w,d){'use strict';
const C=w.SchoolErpCore,clone=x=>{if(x===undefined)return undefined;if(w.SchoolLazyMedia723?.enabled())return w.SchoolLazyMedia723.cloneJson(x);try{if(typeof structuredClone==='function')return structuredClone(x);}catch(_){}return JSON.parse(JSON.stringify(x));},tables={years:'years',financialYears:'years',openingBalances:'years',inventoryOpeningBalances:'years','v12.yearClosings':'years','v12.yearClosingReports':'years','v12.yearReopenings':'years','v12.inventoryCarryForwards':'years',students:'students',guardians:'students',guardianLinks:'students',enrollments:'students',studentAttachments292:'documents',studentGuardians292:'students',studentLifecycle292:'students',studentNotes292:'students',studentHealth292:'students',studentPrivacy292:'students',academicStages292:'academic',gradeLevels292:'academic',terms:'academic',termStates:'academic',classes:'academic',staff:'academic',subjects:'academic',teacherClassAssignments:'academic',schoolBooks:'books',schoolWarehouses:'books',suppliers:'books',bookPurchases:'books',purchaseReturns:'books',studentInvoiceReturns:'finance',stockTransfers:'books',stockAdjustments:'books',bookPriceRules:'books',feePlans:'finance',feeRangePlans:'finance','v12.feePolicies250':'finance','v12.feeSettingsAudit292':'finance',currencies:'finance',invoices:'finance',financialAccounts:'finance',financialVouchers:'finance',payments:'finance',expenses:'finance',salaryTransactions:'finance',salaryPayments:'finance',payrolls:'finance',salaryDeductions:'finance',staffDeductions:'finance','v12.journalEntries':'finance','v12.journalLines':'finance',schoolLibrary:'library',libraryLoans:'library',schoolSupplies:'inventory',supplyMovements:'inventory',examSeats:'academic',classSubjects:'academic',classCurricula:'academic',timetable:'academic','v12.examSchedules':'academic',radioSegments:'activities',radioPrograms:'activities',schoolActivities:'activities',schoolCompetitions:'activities',studentBehaviors:'activities',behaviorRecords:'activities',studentAchievements:'activities',activities:'activities','v12.morningAssembly':'activities',lessonPlans:'academic',homeworkSubmissions:'academic',bookDistributions:'books',grades:'grades',monthlyAssessments:'grades',transportAssignments:'transport',buses:'transport',routes:'transport',schoolFloors:'academic',schoolRooms:'academic',floorAssignments:'academic',schoolAssets:'finance',staffAttendance:'attendance',staffAttendanceDays:'attendance',attendance:'attendance',attendanceLocks:'attendance',leaveRequests:'attendance','v12.leaveRequests':'attendance',announcements:'communications',portalFeedback:'communications','v12.portalFeedback':'communications','v12.notifications':'communications','v12.registrationRequests':'onlineRegistration','v12.onlinePaymentRequests':'onlineRegistration','v12.complaints':'communications','v12.suggestions':'communications'};
Object.assign(tables,{financialPolicies292:'finance',financialCostCenters292:'finance',financialApprovals292:'finance',cashSessions292:'finance',bankReconciliations292:'finance',financialTransfers292:'finance',financialAttachments292:'finance'});
Object.assign(tables,{inventoryPolicies292:'inventory',inventoryCategories292:'inventory',inventoryUnits292:'inventory',warehousePermissions292:'inventory',supplierItemPrices292:'inventory',purchaseRequests292:'inventory',purchaseOrders292:'inventory',goodsReceipts292:'inventory',inventoryMovements292:'inventory',inventoryReservations292:'inventory',inventoryCounts292:'inventory',inventoryRequests292:'inventory',studentItemDeliveries292:'inventory'});
Object.assign(tables,{transportPolicies292:'transport',routeStops292:'transport',transportRequests292:'transport',transportWaitlist292:'transport',transportHistory292:'transport',transportTrips292:'transport',transportTripEvents292:'transport',vehicleMaintenance292:'transport',fuelTransactions292:'transport',vehicleDocuments292:'transport',vehicleIncidents292:'transport',transportGps292:'transport'});
tables.academicHistory='grades';tables.certificates='reports';tables['v12.gradeSubmissions']='grades';tables['v12.unlockRequests']='grades';
const role403=u=>String(u?.role||'').replace(/[\s_-]/g,'').toLowerCase();
const managerRoles403=new Set(['manager','schoolmanager','مدير','مديرالمدرسة','مديرالمدرسه']);
const administrator=u=>{if(!u)return false;const full=u.isFullAdmin===true;if(String(u.branchId||'')&&!full&&String(u.username||'').toLowerCase()!=='admin')return false;const role=String(u.role||'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/[\s_-]/g,'').toLowerCase();return full||['admin','manager','schoolmanager','مدير','مديرالنظام','مديرالمدرسه'].includes(role);};
function eligible(u,database=w.db){
 if(!u||u.active===false||u.disabled===true||u.deletedAt||['deleted','disabled'].includes(u.accountStatus)||Date.parse(u.blockedUntil||'')>Date.now()||administrator(u))return false;
 const role=role403(u);
 if(['driver','سائق','parent','guardian','student','teacher','classhead','وليالامر','وليامر','وليالأمر','طالب','معلم','مدرس','رئيسالفصل','رئيسفصل','ريسالفصل','ريسفصل'].includes(role))return false;
 const template=w.SchoolRolePermissions292Core?.template?.(database,u.role,true),liveTemplate=template&&template.active!==false&&!template.deletedAt;
 if(template&&!liveTemplate)return false;
 // Branch managers require a live scoped template, so ERP's legacy admin
 // fallback cannot select an unrestricted administrative transport.
 const designated=u.branchManager===true&&!!u.branchId&&(database?.v12?.branches250||[]).some(b=>b.active!==false&&!b.deletedAt&&String(b.id)===String(u.branchId)&&String(b.managerUserId)===String(u.id));
 return !!(C.office(u)||liveTemplate&&(role.startsWith('role250')||u.branchId&&managerRoles403.has(role))||designated&&managerRoles403.has(role));
}
let running=false,activeRun403=null,activeContext403=null,timer,timerAt403=0,timerContext403=null,failures=0,next=0,paused403=false,generation403=0,lastPoll403=Date.now(),view403=null,sessionKey403='',lastPassword403='',credentialEpoch403=0,lateWait403=null;
const rows=(db,key)=>key.includes('.')?db.v12?.[key.split('.')[1]]||[]:db[key]||[];
function fingerprint(value){let a=2166136261,b=5381;for(let i=0;i<value.length;i++){a=Math.imul(a^value.charCodeAt(i),16777619);b=((b<<5)+b)^value.charCodeAt(i);}return value.length+':'+(a>>>0)+':'+(b>>>0);}
const marker=field=>'__office'+field[0].toUpperCase()+field.slice(1)+'Fingerprint292';
function compactRow(key,row,cache){const out=clone(row);if(key==='studentAttachments292'&&out)for(const field of['data','dataUrl'])if(typeof out[field]==='string'){let value=cache?.get(out[field]);if(value===undefined){value=fingerprint(out[field]);cache?.set(out[field],value);}out[marker(field)]=value;delete out[field];}return out;}
function cleanRow(row){const out=clone(row);if(out)for(const field of['data','dataUrl'])delete out[marker(field)];return out;}
function compactStored(value){if(!value||typeof value!=='object')return value;let changed=false;const out={...value},cache=new Map();for(const key of Object.keys(out)){const list=Array.isArray(out[key])?out[key]:[];if(key==='studentAttachments292'&&list.some(row=>row&&('data'in row||'dataUrl'in row))){out[key]=list.map(row=>compactRow(key,row,cache));changed=true;}}return changed?out:value;}
function same(a,b){return w.SchoolDelta250?.equal?w.SchoolDelta250.equal(a,b):JSON.stringify(a)===JSON.stringify(b);}
function radioNotice475(row,u){return row?.sourceType==='radioProgram475'&&C.same(row.createdBy,u?.id);}
const auditDomains495=Object.freeze({gradeWorkflow326:new Set(['v12.gradeSubmissions']),inventoryManagement292:new Set(['schoolSupplies','inventoryPolicies292','inventoryCategories292','inventoryUnits292','studentItemDeliveries292','inventoryReservations292','inventoryRequests292']),studentAttachment292:new Set(['studentAttachments292']),feeSettings292:new Set(['feePlans','feeRangePlans','v12.feePolicies250'])});
function auditTable495(row,user){return row&&auditDomains495[row.kind]?.has(row.table)&&C.same(row.userId,user?.id)&&row.recordId!=null?row.table:'';}
function snapshot(db,u){
 const out={},cache=new Map();
 for(const [key,module]of Object.entries(tables))if(C.can(db,u,module)||key==='suppliers'&&C.can(db,u,'finance')||key==='studentAttachments292'&&w.SchoolStudentAttachments292?.can(db,u,'view',{})||w.SchoolOnlineRegistration?.accountant?.(u,'view')&&['enrollments','invoices','financialVouchers','payments','v12.journalEntries','v12.journalLines','v12.registrationRequests','v12.onlinePaymentRequests'].includes(key))out[key]=rows(db,key).map(row=>compactRow(key,row,cache));
 if(!Object.hasOwn(out,'v12.notifications')&&C.can(db,u,'activities'))out['v12.notifications']=rows(db,'v12.notifications').filter(row=>radioNotice475(row,u)).map(row=>compactRow('v12.notifications',row,cache));
 // Audit witnesses are not a writable generic collection. Only this actor's
 // exact domain witnesses enter a snapshot, and changes() additionally binds
 // each appended witness to an actual changed permitted record.
 const recordIds=new Map(Object.entries(out).map(([key,list])=>[key,new Set(list.map(row=>String(row.id)))]));
 out['v12.operationLedger']=rows(db,'v12.operationLedger').filter(row=>{const table=auditTable495(row,u);return table&&recordIds.get(table)?.has(String(row.recordId));}).map(clone);
 return out;
}
function beforeRow(key,row,current){if(!row)return null;const out=cleanRow(row);if(key==='studentAttachments292')for(const field of['data','dataUrl']){const expected=row[marker(field)];if(expected!==undefined)out[field]=current&&typeof current[field]==='string'&&fingerprint(current[field])===expected?current[field]:'@office-binary-conflict:'+expected;}return out;}
function changes(base,current,source){
 const out=[];
 for(const key of Object.keys(current)){
  if(key==='v12.operationLedger')continue;
  const a=new Map((base[key]||[]).map(x=>[String(x.id),x])),b=new Map(current[key].map(x=>[String(x.id),x])),full=new Map((source?rows(source,key):[]).map(x=>[String(x.id),x]));
  for(const id of new Set([...a.keys(),...b.keys()]))if(!same(a.get(id)||null,b.get(id)||null)){const currentFull=full.get(id);out.push({table:key,id,before:beforeRow(key,a.get(id)||null,currentFull),after:b.has(id)?clone(currentFull||cleanRow(b.get(id))):null});}
 }
 const changed=new Set(out.map(row=>row.table+'|'+String(row.id))),a=new Map((base['v12.operationLedger']||[]).map(row=>[String(row.id),row])),b=new Map((current['v12.operationLedger']||[]).map(row=>[String(row.id),row]));
 for(const id of new Set([...a.keys(),...b.keys()])){
  const prior=a.get(id)||null,next=b.get(id)||null,row=next||prior;
  if(changed.has(row.table+'|'+String(row.recordId))&&!same(prior,next))out.push({table:'v12.operationLedger',id,before:clone(prior),after:clone(next)});
 }
 return out;
}
function managerState495(db){return !!db?._localSync302||(db?.users||[]).some(administrator)||(db?._localSyncAck317?.operations||[]).some(row=>!['Acknowledged','Skipped'].includes(row?.status))||(db?._localSyncAck317?.groups||[]).some(row=>row?.completed!==true);}
function accountOwner495(db,u){return{schoolId:String(db?.settings?.schoolCode||db?.v12?.tenant?.schoolId||'').trim().toUpperCase(),userId:String(u?.id||''),username:String(u?.username||'').trim().toLowerCase()};}
const credentialFields495=['passwordVersion','passwordChangedAt','passwordResetAt','passwordResetRequestedAt','passwordSetupVersion','sessionVersion'];
function credentialStamp495(user){return JSON.stringify(credentialFields495.map(key=>{const has=Object.hasOwn(user||{},key),value=has?user[key]:null;if(value!==null&&(!['string','number','boolean'].includes(typeof value)||typeof value==='string'&&value.length>512||typeof value==='number'&&!Number.isFinite(value)))throw Error('بيانات اعتماد الحساب غير صالحة.');return[key,has,value];}));}
function credentialActor495(user){return !!user&&!administrator(user)&&user.active!==false&&user.disabled!==true&&!user.deletedAt&&!['disabled','deleted'].includes(String(user.accountStatus||'').toLowerCase())&&!(Date.parse(user.blockedUntil||'')>Date.now())&&String(user.id||'')&&String(user.username||'').trim();}
function bindingOwner495(binding){return{schoolId:String(binding?.schoolId||'').trim().toUpperCase(),endpoint:String(binding?.endpoint||''),userId:String(binding?.userId||''),username:String(binding?.username||'').trim().toLowerCase(),installationId:String(binding?.installationId||'')};}
function retainCredential495(oldBinding,newBinding,user){
 try{const stored=oldBinding?.credential495,a=bindingOwner495(oldBinding),b=bindingOwner495(newBinding);if(!stored||stored.version!==1||!credentialActor495(user)||!b.schoolId||!b.endpoint||!b.installationId||b.userId!==String(user.id)||b.username!==String(user.username).trim().toLowerCase()||!same(a,b)||!same(bindingOwner495(stored),b)||stored.serverStamp!==credentialStamp495(user)||stored.passwordAlgorithm!=='pbkdf2-sha256'||!/^[a-f0-9]{32}$/.test(stored.passwordSalt||'')||!/^PBKDF2-SHA256\$600000\$[a-f0-9]{64}$/.test(stored.passwordHash||''))return null;
  return{version:1,...b,serverStamp:stored.serverStamp,passwordSalt:stored.passwordSalt,passwordHash:stored.passwordHash,passwordAlgorithm:stored.passwordAlgorithm};
 }catch(_){return null;}
}
function credentialWorkspace495(db,user,installationId){
 if(!credentialActor495(user)||managerState495(db)||!(db?.settings?.officeScoped===true||db?.v12?.scopedBootstrap===true)||!Array.isArray(db.users)||db.users.length!==1||!credentialActor495(db.users[0])||!C.same(db.users[0]?.id,user.id)||C.role(db.users[0])!==C.role(user)||credentialStamp495(db.users[0])!==credentialStamp495(user)||String(db.users[0]?.username||'').trim().toLowerCase()!==String(user.username||'').trim().toLowerCase())return null;
 const owner=accountOwner495(db,user),endpoint=String(db.settings?.syncApiUrl||db.settings?.syncUrl||db.v12?.tenant?.endpoint||''),expected=bindingOwner495({...owner,endpoint,installationId:String(installationId||'')});
 if(!owner.schoolId||!owner.userId||!owner.username||!endpoint||!expected.installationId||[db.settings?.schoolCode,db.v12?.tenant?.schoolId].some(code=>code&&String(code).trim().toUpperCase()!==owner.schoolId)||!same(bindingOwner495(db.settings?.offlineAccount),expected))return null;
 return expected;
}
async function prepareCredential495(db,result,cfg,username,password,installationId){
 const name=String(username||'').trim().toLowerCase(),school=String(cfg?.schoolId||'').trim().toUpperCase(),endpoint=String(cfg?.endpoint||''),installation=String(installationId||'');
 const inspect=()=>{const incoming=result?.database||result?.data,fresh=(incoming?.users||[]).find(row=>String(row.username||'').trim().toLowerCase()===name),target=(db?.users||[]).find(row=>String(row.username||'').trim().toLowerCase()===name);if(result?.ok!==true||result.accountAuthenticated!==true||result.scoped!==true||String(result.schoolId||'').trim().toUpperCase()!==school||result.endpoint!==endpoint||!Number.isSafeInteger(result.revision)||result.revision<0||!endpoint||!installation||!credentialActor495(fresh)||!credentialActor495(target)||!C.same(fresh.id,target.id)||C.role(fresh)!==C.role(target)||managerState495(db)||!Array.isArray(db.users)||db.users.length!==1||!Array.isArray(incoming.users)||incoming.users.length!==1||!(db.settings?.officeScoped===true||db.v12?.scopedBootstrap===true)||accountOwner495(db,target).schoolId!==school||accountOwner495(incoming,fresh).schoolId!==school||[db.settings?.schoolCode,db.v12?.tenant?.schoolId,incoming.settings?.schoolCode,incoming.v12?.tenant?.schoolId].some(code=>code&&String(code).trim().toUpperCase()!==school)||result.user&&(!C.same(result.user.id,fresh.id)||String(result.user.username||'').trim().toLowerCase()!==name)||db!==incoming&&!credentialWorkspace495(db,target,installation))throw problem403('OFFICE_CREDENTIAL_BINDING495','اعتماد الدخول المحلي لا يطابق الحساب والمدرسة والجهاز؛ بقيت البيانات محفوظة.');return{binding:{version:1,schoolId:school,endpoint,userId:String(fresh.id),username:name,installationId:installation,serverStamp:credentialStamp495(fresh)},role:C.role(fresh),priorStamp:credentialStamp495(target)};};
 const inspected=inspect(),verifier=await w.SchoolWorkspaceCore.localCredential495(password,w.crypto);if(!same(inspected,inspect()))throw problem403('OFFICE_CREDENTIAL_CONTEXT_CHANGED495','تغيّر اعتماد الحساب أثناء التحقق؛ أعد الدخول.');return{credential495:{...inspected.binding,...verifier}};
}
async function prepareChangedCredential495(db,user,response,password,installationId){
 const inspect=()=>{const owner=credentialWorkspace495(db,user,installationId),fresh=response?.user,credential=response?.credential,stamp=credentialStamp495(fresh);if(!owner||response?.ok!==true||response.accountAuthenticated!==true||response.passwordKdf387Version!==1||String(response.schoolId||'').trim().toUpperCase()!==owner.schoolId||!Number.isSafeInteger(response.revision)||response.revision<Number(db.v12?.tenant?.revision||0)||!credentialActor495(fresh)||!C.same(fresh.id,user.id)||String(fresh.username||'').trim().toLowerCase()!==owner.username||C.role(fresh)!==C.role(user)||!credential||!C.same(credential.id,user.id)||!Number.isSafeInteger(fresh.passwordVersion)||fresh.passwordVersion<1||!Number.isSafeInteger(fresh.sessionVersion)||fresh.sessionVersion<1||!Number.isFinite(Date.parse(fresh.passwordChangedAt||''))||['passwordVersion','passwordChangedAt','passwordSetupVersion','sessionVersion'].some(key=>Object.hasOwn(credential,key)!==Object.hasOwn(fresh,key)||credential[key]!==fresh[key]))throw problem403('OFFICE_CHANGED_CREDENTIAL_INVALID495','رد تغيير كلمة المرور لا يطابق الحساب المعتمد؛ أعد الدخول بالكلمة التي أكدها الخادم.');const generation=Object.fromEntries(credentialFields495.filter(key=>Object.hasOwn(fresh,key)).map(key=>[key,fresh[key]]));return{binding:{version:1,...owner,serverStamp:stamp},generation,role:C.role(user),priorStamp:credentialStamp495(user)};};
 const inspected=inspect(),verifier=await w.SchoolWorkspaceCore.localCredential495(password,w.crypto);if(!same(inspected,inspect()))throw problem403('OFFICE_CREDENTIAL_CONTEXT_CHANGED495','تغيّر اعتماد الحساب أثناء التحقق؛ أعد الدخول.');return{credential495:{...inspected.binding,...verifier},generation495:clone(inspected.generation)};
}
async function verifyOffline495(db,user,password,installationId){
 try{const owner=credentialWorkspace495(db,user,installationId);if(!owner||typeof password!=='string'||!password.length)return false;const binding=db.settings.offlineAccount,stored=retainCredential495(binding,owner,user);if(Object.hasOwn(binding,'credential495')&&!stored)return false;
  // An older authenticated scoped cache may already contain a strong local
  // verifier. Its exact binding is required; plaintext is never a fallback.
  const local=()=>{const row=db.users[0];return(row.passwordHash||row.hash)&&(row.passwordSalt||row.salt)?{passwordHash:String(row.passwordHash||row.hash),passwordSalt:String(row.passwordSalt||row.salt),passwordAlgorithm:row.passwordAlgorithm}:null;};const verifier=stored||local();if(!verifier)return false;
  const witness=JSON.stringify([owner,C.role(user),credentialStamp495(user),verifier,binding.credential495||null]);const valid=await w.SchoolWorkspaceCore.verifyPassword(verifier,password,w.crypto);const current=credentialWorkspace495(db,user,installationId);return valid&&!!current&&witness===JSON.stringify([current,C.role(user),credentialStamp495(user),stored?retainCredential495(db.settings.offlineAccount,current,user):local(),db.settings.offlineAccount.credential495||null]);
 }catch(_){return false;}
}
function prepareLogin495(db,u){
 const owner=accountOwner495(db,u);
 if(!eligible(u,db)||managerState495(db)||!(db.settings?.officeScoped===true||db.v12?.scopedBootstrap===true)||!owner.schoolId||!owner.userId||!owner.username||!Array.isArray(db.users)||db.users.length!==1||!C.same(db.users[0]?.id,u.id))throw problem403('OFFICE_ACCOUNT_WORKSPACE_REQUIRED','افتح حساب القسم في مساحته المستقلة؛ بقيت بيانات المدرسة وعملياتها محفوظة.');
 return{baseline:snapshot(db,u),owner};
}
function prepareReauthentication495(db,result,cfg,username,installationId){
 const name=String(username||'').trim().toLowerCase(),incoming=result?.database,fresh=(incoming?.users||[]).find(row=>String(row.username||'').trim().toLowerCase()===name),old=(db?.users||[]).find(row=>String(row.username||'').trim().toLowerCase()===name),binding=db?.settings?.offlineAccount,school=String(cfg?.schoolId||'').trim().toUpperCase(),endpoint=String(cfg?.endpoint||'');
 if(!old||!eligible(old,db))return null;
 const fail=()=>problem403('OFFICE_REAUTHENTICATION_CONFLICT','لم يطابق اعتماد الحساب نسخته وأصوله المحفوظة؛ لم تُستبدل البيانات أو يُعد تعيين أساس المزامنة.');
 if(managerState495(db)||!(db.settings?.officeScoped===true||db.v12?.scopedBootstrap===true)||db.users.length!==1||!db.settings?.officeBaseline||!binding||String(binding.username||'').trim().toLowerCase()!==name||String(binding.schoolId||'').toUpperCase()!==school||binding.endpoint!==endpoint||!C.same(binding.userId,old.id)||binding.installationId!==installationId||accountOwner495(db,old).schoolId!==school)throw fail();
 if(result?.ok!==true||result.scoped!==true||String(result.schoolId||'').toUpperCase()!==school||result.endpoint!==endpoint||!Number.isSafeInteger(result.revision)||result.revision<Number(db.v12?.tenant?.revision||0)||!fresh||!eligible(fresh,incoming)||!C.same(old.id,fresh.id)||C.role(old)!==C.role(fresh)||!Array.isArray(incoming.users)||incoming.users.length!==1||!(incoming.settings?.officeScoped===true||incoming.v12?.scopedBootstrap===true)||accountOwner495(incoming,fresh).schoolId!==school)throw fail();
 if(result.user&&(!C.same(result.user.id,fresh.id)||String(result.user.username||'').trim().toLowerCase()!==name)||db.settings.officePending?.owner403&&(db.settings.officePending.owner403.schoolId!==school||!C.same(db.settings.officePending.owner403.userId,old.id)))throw fail();
 // No data, revision, baseline or pending object is replaced here. The caller
 // may apply only this fresh account/template authority after its own login
 // session guard; the normal office ACK/read path reconciles business data.
 return{preserved:true,account:clone(fresh),roleTemplates:clone((incoming.v12?.roleTemplates250||[]).filter(row=>C.same(row.id,fresh.role)))};
}
function workspace495(context){
 const db=context.db,u=context.user,owner=accountOwner495(db,u),binding=db.settings?.offlineAccount,selected=String(w.__workspaceAccount495||'').trim().toLowerCase();
 if(managerState495(db)||!(db.settings?.officeScoped===true||db.v12?.scopedBootstrap===true)||!Array.isArray(db.users)||db.users.length!==1||!C.same(db.users[0]?.id,u.id)||binding&&(String(binding.schoolId||'').toUpperCase()!==owner.schoolId||String(binding.username||'').trim().toLowerCase()!==owner.username||!C.same(binding.userId,u.id)||binding.installationId!==context.installationId)||selected&&(!binding||selected!==owner.username||String(w.__workspaceSchool||'').toUpperCase()!==owner.schoolId))throw problem403('OFFICE_ACCOUNT_WORKSPACE_REQUIRED','سجّل الدخول إلى مساحة حساب القسم المستقلة؛ لم تتغير قاعدة المدرسة أو العمليات المحفوظة.');
}
function downloaded(u){if(!eligible(u))return;if(w.db.settings?.officePending)return;const prepared=prepareLogin495(w.db,u);w.db.settings=w.db.settings||{};w.db.settings.officeBaseline=prepared.baseline;}

function message(text){if(!eligible(w.currentUser))return;const el=d.getElementById('officeSyncStatus');if(el)el.textContent=text;w.dispatchEvent(new CustomEvent('school-office-sync-status',{detail:{text}}));}
function problem403(code,text){const error=Error(text);error.code=code;return error;}
function context403(){const db=w.db,user=w.currentUser,settings=db?.settings||{},installationId=w.__schoolNativeInstallationId||localStorage.getItem('school.v1393.installation.id')||'';const rawEndpoint=String(settings.syncApiUrl||settings.syncUrl||'');let endpoint=rawEndpoint,connectionError='';try{if(w.SchoolConnectionCore?.endpoint)endpoint=w.SchoolConnectionCore.endpoint(endpoint);}catch(error){endpoint='';connectionError=String(error?.message||'تعذر التحقق من عنوان خدمة المدرسة.');}const schoolId=String(settings.schoolCode||db?.v12?.tenant?.schoolId||'').trim().toUpperCase(),password=String(w.__v113SessionPassword||w.schoolV8SessionPassword||w.SchoolV12?.sessionPassword||'');if(password!==lastPassword403){lastPassword403=password;credentialEpoch403++;}return{db,user,endpoint,connectionError,schoolId,installationId,key:JSON.stringify([connectionError?'@invalid:'+fingerprint(rawEndpoint):endpoint,schoolId,installationId,w.__workspaceEpoch,credentialEpoch403,user?.id,user?.username,user?.role,user?.branchId,user?.active,user?.disabled,user?.accountStatus,user?.blockedUntil,user?.deletedAt,user?.officePermissions,user?.roleTemplatePermissions,user?.roleTemplateScope,user?.roleTemplateActive])};}
function session403(){const context=context403();if(sessionKey403!==context.key){sessionKey403=context.key;view403=null;lateWait403=null;paused403=false;failures=0;next=0;lastPoll403=0;}return context;}
function current403(context){if(w.db!==context.db||w.currentUser!==context.user||!eligible(w.currentUser))return false;try{return context403().key===context.key;}catch(_){return false;}}
async function commit403(context){if(w.__schoolNativeHost){if(typeof w.SchoolOfflineData?.committed!=='function')throw problem403('LOCAL_SAVE_FAILED','تعذر التحقق من الحفظ المحلي.');const result=await w.SchoolOfflineData.committed();if(result===false||result?.ok===false)throw problem403('LOCAL_SAVE_FAILED','لم يؤكد الجهاز حفظ البيانات محلياً.');}if(!current403(context))throw problem403('OFFICE_SESSION_CHANGED','تغير الحساب أثناء المزامنة.');}
async function persist403(context){if(!current403(context))throw problem403('OFFICE_SESSION_CHANGED','تغير الحساب أثناء المزامنة.');const json=JSON.stringify(context.db);if(w.__schoolNativeHost){if(typeof w.v139NativeSaveJson!=='function')throw problem403('LOCAL_SAVE_FAILED','الحفظ المحلي غير متاح.');const result=w.v139NativeSaveJson(json);if(result===false)throw problem403('LOCAL_SAVE_FAILED','لم يبدأ الحفظ المحلي.');}else localStorage.setItem('school.management.full.v1',json);await commit403(context);}
function applyView403(base,changes){
 if(!Array.isArray(changes)||changes.length>20000)throw problem403('OFFICE_VIEW_INVALID','تغييرات عرض القسم غير صالحة.');const result=clone(base);
 const locate=(parent,part)=>{if(typeof part==='string'){if(['__proto__','prototype','constructor'].includes(part))throw problem403('OFFICE_VIEW_INVALID','مسار عرض غير صالح.');return{exists:Object.hasOwn(parent,part),value:parent[part],key:part};}if(!Array.isArray(parent)||!part||typeof part!=='object'||part.id==null)throw problem403('OFFICE_VIEW_INVALID','مرجع عرض غير صالح.');const key=parent.findIndex(row=>row&&String(row.id)===String(part.id));return{exists:key>=0,value:parent[key],key};};
 for(const change of changes){const path=change?.path;if(!Array.isArray(path)||!path.length||path.length>20)throw problem403('OFFICE_VIEW_INVALID','مسار عرض غير صالح.');let parent=result;for(const part of path.slice(0,-1)){const found=locate(parent,part);if(!found.exists||!found.value||typeof found.value!=='object')throw problem403('OFFICE_VIEW_INVALID','أصل عرض القسم غير موجود.');parent=found.value;}const part=path[path.length-1],found=locate(parent,part);if(found.exists!==change.beforeExists||found.exists&&!same(found.value,change.before))throw problem403('OFFICE_VIEW_INVALID','أصل عرض القسم لا يطابق التغييرات.');if(typeof part==='string'){if(change.afterExists)parent[found.key]=clone(change.after);else delete parent[found.key];}else if(change.afterExists){if(found.exists)parent[found.key]=clone(change.after);else parent.push(clone(change.after));}else if(found.exists)parent.splice(found.key,1);}
 return result;
}
function responseView403(out,context){
 if(!out?.viewMode349||out.viewMode349==='full'){
  if(out?.database&&typeof out.database==='object'&&!Array.isArray(out.database))return clone(out.database);
  throw problem403('OFFICE_VIEW_INVALID','لم تصل بيانات القسم.');
 }
 if(!view403||view403.key!==context.key||out?.viewFrom349!==view403.hash)throw problem403('OFFICE_VIEW_MISSING','يلزم تحديث عرض القسم الموثق.');
 if(out.viewMode349==='unchanged'){if(out.viewHash349!==view403.hash||out.database!=null||out.changes349!=null)throw problem403('OFFICE_VIEW_INVALID','بصمة العرض غير المتغير أو محتواه لا يطابق أصله.');return view403.database;}
 if(out.viewMode349==='delta'){if(out.database!=null)throw problem403('OFFICE_VIEW_INVALID','تغييرات العرض تضمنت نسخة متعارضة.');return applyView403(view403.database,out.changes349);}
 throw problem403('OFFICE_VIEW_INVALID','لم تصل بيانات القسم.');
}
function schedule403(delay=250){if(!eligible(w.currentUser))return;const context=session403();if(paused403)return;const now=Date.now(),at=Math.max(now+delay,next);if(timer&&timerAt403<=at&&timerContext403?.key===context.key&&timerContext403.db===context.db&&timerContext403.user===context.user)return;clearTimeout(timer);timerAt403=at;timerContext403=context;timer=setTimeout(()=>{timer=0;timerAt403=0;timerContext403=null;if(current403(context))run();},Math.max(0,at-now));}
function saved(){if(!eligible(w.currentUser))return;generation403++;schedule403(250);}
function transient403(error){
 const details=error?.details,codes=[error?.code,details?.code].filter(Boolean).map(code=>String(code).toUpperCase());
 const status=Number(error?.status||details?.httpStatus||details?.status);
 if(error?.retryable===false||details?.retryable===false)return false;
 const permanent=/^(?:LOGIN|AUTH|ACCOUNT_|DEVICE_|SCHOOL_TOKEN|FULL_ADMIN|BUSINESS_|DOMAIN_|INVALID_|OPERATION_CONFLICT|OPERATION_VALIDATION|OPERATION_ID_|HTTP_(?:401|403|409)$|OFFICE_RECEIPT|OFFICE_CONNECTION_REQUIRED|YEAR_RESET|TLS|CERTIFICATE)/;
 if(codes.some(code=>permanent.test(code))||[401,403,409].includes(status))return false;
 if(error?.retryable===true||details?.retryable===true||error?.pendingOnly===true||details?.pendingOnly===true)return true;
 if([408,429].includes(status)||(status>=500&&status<600))return true;
 return codes.some(code=>/NETWORK|TIMEOUT|TRANSPORT|CONNECTION|FETCH|^HTTP_(?:408|429|5\d\d)$/.test(code))||
  /network|net_io_readfailure|failed to fetch|timed? ?out|connection|response ended prematurely/i.test(error?.message||'');
}
async function runCore403(context){
 const db=context.db,u=context.user;let adopted=false,pending=null,checkpointContext=context;
 try{
  workspace495(context);
  if(w.SchoolInputActivity302?.typing()){schedule403(700);return false;}if((!navigator.onLine&&!w.SchoolHybrid435?.canUseLocal?.())){message('محفوظ محلياً · بانتظار الاتصال');return false;}
  if(context.connectionError)throw problem403('OFFICE_CONNECTION_REQUIRED',context.connectionError);
  if(!context.schoolId||!context.endpoint)throw problem403('OFFICE_CONNECTION_REQUIRED','أكمل ربط حساب القسم بالمدرسة.');
  db.settings=db.settings||{};
  if(!db.settings.officeBaseline)throw problem403('OFFICE_BASELINE_REQUIRED','يلزم أساس الدخول المعتمد لمزامنة القسم؛ بقيت التغييرات الأصلية محفوظة دون إعادة تعيين.');
  else{const compact=compactStored(db.settings.officeBaseline);if(compact!==db.settings.officeBaseline){db.settings.officeBaseline=compact;if(db.settings.officePending?.snapshot)db.settings.officePending.snapshot=compactStored(db.settings.officePending.snapshot);await persist403(context);}}
  const now=snapshot(db,u),delta=changes(db.settings.officeBaseline,now,db);pending=db.settings.officePending||null;if(pending?.owner403&&(pending.owner403.schoolId!==context.schoolId||pending.owner403.userId!==String(u.id)))throw problem403('ACCOUNT_SCOPE_CHANGED','أصل دفعة القسم يخص حساباً أو مدرسة أخرى.');
  if(!pending&&delta.length){pending={requestId:'O-'+Date.now().toString(36)+'-'+crypto.getRandomValues(new Uint32Array(2)).join('-'),changes:delta,snapshot:now,owner403:{schoolId:context.schoolId,userId:String(u.id)}};db.settings.officePending=pending;await persist403(context);}
  if(!pending){
   const command=(db.settings.registrarQueue718||[]).find(row=>row.schoolId===context.schoolId&&String(row.actorId)===String(u.id));
   if(command){
    const change={table:'v12.registrationRequests',id:command.id,before:null,after:{...command,source:'registrar718'}};
    pending={requestId:'O-'+Date.now().toString(36)+'-'+command.id,changes:[change],snapshot:now,registrarId718:command.id,owner403:{schoolId:context.schoolId,userId:String(u.id)}};
    db.settings.officePending=pending;await persist403(context);
   }
  }
  // A save event schedules a request, but cannot substitute for the native
  // commit. Both new operations and receives wait for the real local barrier.
  await commit403(context);message(pending?'تتم مزامنة تغييرات القسم…':'جارٍ تحديث بيانات القسم');
  const known=view403?.key===context.key?view403:null;
  const payload={requestId:pending?.requestId||'',changes:pending?.changes||[],revision:Number(db.v12?.tenant?.revision||db._sync?.revision||0),installationId:context.installationId};
  if(known?.capable){payload.officeConditional403Version=1;payload.scopedDelta349=1;payload.viewHash349=known.hash;}
  lastPoll403=Date.now();lateWait403=context;const out=await w.v1392SyncRequest('office_sync',payload);
  if(!current403(context))return false;
  lateWait403=null;
  const capable=out?.officeOperations403Version===1&&out?.officeConditional403Version===1;
  if(known?.capable&&!capable)throw problem403('OFFICE_RESPONSE_INVALID','رد القسم فقد عقد الإقرار الموثق؛ أصل الدفعة محفوظ.');
  if(capable&&(out.ok!==true||String(out.schoolId||'').toUpperCase()!==context.schoolId||!Number.isSafeInteger(out.revision)||out.revision<payload.revision||!/^[a-f0-9]{64}$/.test(out.viewHash349||'')))throw problem403('OFFICE_RESPONSE_INVALID','رد القسم لا يطابق المدرسة أو المراجعة.');
  if(capable&&pending&&(out.requestId!==pending.requestId||!Array.isArray(out.acknowledged)||!out.acknowledged.includes(pending.requestId)))throw problem403('OFFICE_ACK_MISSING','لم يصل إقرار اعتماد أصل دفعة القسم.');
  if(pending?.registrarId718&&(!capable||out.requestId!==pending.requestId||!out.acknowledged?.includes(pending.requestId)))throw problem403('OFFICE_ACK_MISSING','لم يؤكد خادم المدرسة اعتماد تسجيل الطالب.');
  const received=responseView403(out,context);
  const live=snapshot(db,u),late=changes(compactStored(pending?.receivedBaseline403||pending?.snapshot||now),live,db);
  if(!(received.users||[]).some(x=>C.same(x.id,u.id)&&x.active!==false&&!x.deletedAt&&!x.disabled&&x.accountStatus!=='disabled'&&x.accountStatus!=='deleted'))throw problem403('ACCOUNT_SCOPE_CHANGED','تغيرت صلاحيات الحساب. أعد تسجيل الدخول.');
  if(!pending&&!late.length&&capable&&out.viewMode349==='unchanged'&&out.revision===Number(db.v12?.tenant?.revision||0)){failures=0;next=0;message('تمت مزامنة القسم · البيانات محدثة');return true;}
  // Keep the verified conditional view independent of the mutable working database.
  const incoming=out.viewMode349==='unchanged'?clone(received):received;
  const serverView=capable?(out.viewMode349==='unchanged'?received:clone(received)):null;
  const fresh=incoming.users.find(x=>C.same(x.id,u.id));
  const oldBinding495=db.settings.offlineAccount,nextBinding495=oldBinding495?{...clone(oldBinding495),username:String(fresh.username||'').trim().toLowerCase(),userId:fresh.id,schoolId:context.schoolId,endpoint:context.endpoint,installationId:context.installationId}:undefined;
  if(nextBinding495){const retained495=retainCredential495(oldBinding495,nextBinding495,fresh);if(retained495)nextBinding495.credential495=retained495;else delete nextBinding495.credential495;}
  const cfg={registrarQueue718:(db.settings.registrarQueue718||[]).filter(q=>q.id!==pending?.registrarId718),syncUrl:db.settings.syncUrl,syncApiUrl:db.settings.syncApiUrl,schoolCode:db.settings.schoolCode,syncToken:'',offlineAccount:nextBinding495};
  C.init(incoming);if(Array.isArray(db.v12?.portalQueue))incoming.v12.portalQueue=clone(db.v12.portalQueue);
  const baseline=snapshot(incoming,fresh);
  const rights=user=>JSON.stringify([user.role,user.branchId,user.officePermissions,user.roleTemplatePermissions,user.roleTemplateScope,user.roleTemplateActive]);
  const roleTemplate=(data,user)=>(data.v12?.roleTemplates250||[]).find(row=>String(row.id)===String(user.role));
  if(late.length&&(rights(u)!==rights(fresh)||!same(roleTemplate(db,u),roleTemplate(incoming,fresh))))throw problem403('ACCOUNT_SCOPE_CHANGED','تغيرت صلاحيات الحساب أثناء حفظ تغييرات محلية؛ أصولها محفوظة للمراجعة.');
  for(const change of late){const radio475=change.table==='v12.notifications'&&change.before===null&&radioNotice475(change.after,fresh)&&C.can(incoming,fresh,'activities'),audit495=change.table==='v12.operationLedger'&&change.before===null&&!!auditTable495(change.after,fresh)&&late.some(row=>row.table===change.after.table&&C.same(row.id,change.after.recordId)),attachment495=change.table==='studentAttachments292'&&w.SchoolStudentAttachments292?.can(incoming,fresh,change.before===null?'add':'edit',change.after||change.before);if(!radio475&&!audit495&&!attachment495&&!C.can(incoming,fresh,tables[change.table])&&!(change.table==='suppliers'&&C.can(incoming,fresh,'finance'))&&!(w.SchoolOnlineRegistration?.accountant?.(fresh,'view')&&['enrollments','invoices','financialVouchers','payments','v12.journalEntries','v12.journalLines','v12.registrationRequests','v12.onlinePaymentRequests'].includes(change.table)))throw problem403('ACCOUNT_SCOPE_CHANGED','تعذر إعادة تطبيق تعديل محلي ضمن صلاحيات الحساب الحالية؛ بقيت نسخة الجهاز محفوظة للمراجعة.');if(radio475||audit495){incoming.v12=incoming.v12||{};const key=radio475?'notifications':'operationLedger';incoming.v12[key]=incoming.v12[key]||[];}const list=rows(incoming,change.table),index=list.findIndex(x=>C.same(x.id,change.id));if(change.after===null){if(index>=0)list.splice(index,1);}else if(index<0)list.push(change.after);else list[index]=change.after;}
  Object.assign(incoming.settings,cfg,{officeBaseline:baseline});
  // Keep the exact request and payload beside the received checkpoint until
  // the checkpoint is durable. The extra baseline only identifies later local
  // edits after a failed/ambiguous local commit; it is never sent as an operation.
  if(pending){pending.receivedBaseline403=clone(baseline);incoming.settings.officePending=pending;}
  incoming.v12=incoming.v12||{};incoming.v12.tenant={endpoint:cfg.syncUrl,schoolId:cfg.schoolCode,token:'',registered:true,revision:out.revision,scoped:true};incoming.v12.scopedBootstrap=true;
  Object.keys(db).forEach(k=>delete db[k]);Object.assign(db,incoming);Object.keys(u).forEach(k=>delete u[k]);Object.assign(u,fresh);adopted=true;checkpointContext=context403();
  await persist403(checkpointContext);
  if(pending){delete db.settings.officePending;try{await persist403(checkpointContext);}catch(error){if(w.db===db&&w.currentUser===u)db.settings.officePending=pending;throw error;}}
  sessionKey403=checkpointContext.key;view403=capable?{key:checkpointContext.key,database:serverView,hash:out.viewHash349,capable:true}:null;
  w.SchoolAppearance?.apply();w.SchoolNativeServices?.resetNotifications();failures=0;next=0;
  // Notify the existing read-only refresh coordinator only after both native
  // checkpoints succeeded. It defers redraw while an editor has focus.
  if(!same(now,baseline))d.dispatchEvent?.(new CustomEvent('school-sync-applied',{detail:{businessChanged:true,source:'office',revision:out.revision}}));
  message(late.length?'حُفظت التغييرات الواردة محلياً؛ توجد تعديلات جديدة بانتظار المزامنة.':'تمت مزامنة القسم · البيانات محدثة');if(late.length||cfg.registrarQueue718.length)saved();return true;
 }catch(error){
  if(error?.code==='OFFICE_SESSION_CHANGED'||!current403(adopted?checkpointContext:context))return false;
  if(error?.code==='OFFICE_VIEW_MISSING'||error?.code==='OFFICE_VIEW_INVALID'){view403=null;next=Date.now()+2000;schedule403(2000);}
  else if(transient403(error)){failures++;next=Date.now()+[2000,5000,10000,30000,60000][Math.min(failures-1,4)];schedule403(next-Date.now());}
  else{paused403=true;next=0;
   if(pending?.registrarId718&&['BUSINESS_RULE_REJECTED','REGISTRAR_ADMISSION_INVALID'].includes(error?.code)){
    context.db.settings.registrarRejected718={id:pending.registrarId718,requestId:pending.requestId,message:String(error.message||'تعذر اعتماد الطلب').slice(0,450)};
    await persist403(context);
   }
  }
  message('لم تكتمل المزامنة؛ التغييرات محفوظة محلياً. '+(error?.message||error));return false;
 }finally{running=false;}
}
function visibilityBlocked465(){return d.hidden===true&&w.__schoolNativeHost!==true;}
function run(force=false){
 if(!eligible(w.currentUser))return Promise.resolve(false);
 const context=session403();
 if(activeRun403){
  if(activeContext403.db===context.db&&activeContext403.user===context.user&&activeContext403.key===context.key)return activeRun403;
  const runCurrent=()=>current403(context)?run(force):false;
  return activeRun403.then(runCurrent,runCurrent);
 }

 if(force){paused403=false;next=0;}
 if(paused403||!force&&(visibilityBlocked465()||Date.now()<next))return Promise.resolve(false);
 clearTimeout(timer);timer=0;timerAt403=0;
 const generation=generation403;
 running=true;
 activeContext403=context;
 activeRun403=runCore403(context).finally(()=>{
  activeRun403=null;
  activeContext403=null;
  if(generation403!==generation)schedule403(250);
 });
 return activeRun403;
}
async function cancelRegistrar718(id){
 const scope=session403(),db=scope.db,actor=scope.user,settings=db?.settings;
 const row=settings?.registrarQueue718?.find(r=>r.id===id&&r.schoolId===scope.schoolId&&String(r.actorId)===String(actor?.id));
 if(!row||running||!current403(scope))throw Error('انتظر استقرار طلب الحساب ثم أعد فتح التسجيل.');
 const pending=settings.officePending,rejected=settings.registrarRejected718;
 if(pending?.registrarId718===id&&!(rejected?.id===id&&rejected?.requestId===pending.requestId))throw Error('الطلب مُرسل وبانتظار إقرار المدرسة.');
 const previous=settings.registrarQueue718;
 settings.registrarQueue718=previous.filter(r=>r!==row);
 if(pending?.registrarId718===id)delete settings.officePending;
 if(rejected?.id===id)delete settings.registrarRejected718;
 try{await persist403(scope);}
 catch(error){if(current403(scope)){settings.registrarQueue718=[row,...settings.registrarQueue718];if(pending?.registrarId718===id)settings.officePending=pending;if(rejected?.id===id)settings.registrarRejected718=rejected;}throw error;}
 paused403=false;next=0;saved();
}
w.SchoolOfficeSync={run,saved,cancelRegistrar718,downloaded,eligible,prepareLogin495,prepareReauthentication495,prepareCredential495,prepareChangedCredential495,retainCredential495,verifyOffline495,changes,snapshot,tables};
w.addEventListener('focus',()=>{if(eligible(w.currentUser)&&w.db?.settings?.branchScoped===true&&!visibilityBlocked465()&&!paused403)schedule403(200);});
w.addEventListener('online',()=>{if(!paused403){next=0;schedule403(100);}});
d.addEventListener('school-network-changed436',()=>{if(!paused403&&eligible(w.currentUser)&&!visibilityBlocked465()){next=0;schedule403(150);}});
d.addEventListener('visibilitychange',()=>{if(!visibilityBlocked465()&&!paused403){next=0;schedule403(100);}});
d.addEventListener('school-native-resumed603',()=>{if(!paused403&&eligible(w.currentUser)&&!visibilityBlocked465()){next=0;schedule403(150);}});
d.addEventListener('school-sync-transport-settled',event=>{if(paused403||event?.detail?.action!=='office_sync'||!lateWait403||!current403(lateWait403))return;const context=lateWait403,detail=event.detail;if(detail.endpoint===context.endpoint&&String(detail.schoolId||'').toUpperCase()===context.schoolId&&detail.installationId===context.installationId){lateWait403=null;next=0;schedule403(100);}});
d.addEventListener('school-sync-session-changed',()=>{view403=null;paused403=false;failures=0;next=0;clearTimeout(timer);timer=0;timerAt403=0;schedule403(100);});
setInterval(()=>{if(!eligible(w.currentUser))return;const context=session403();if(visibilityBlocked465()||paused403)return;const interval=view403?.capable&&view403.key===context.key?2000:60000;if(Date.now()-lastPoll403>=interval)run();},1000);
schedule403(1000);
})(window,document);
