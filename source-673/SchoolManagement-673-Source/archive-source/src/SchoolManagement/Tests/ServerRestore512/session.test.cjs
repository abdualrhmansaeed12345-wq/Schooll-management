'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {harness}=require('./harness.cjs');
const raw=process.env.SCHOOL_SOURCE489||path.resolve(__dirname,'../../Resources/Raw');
const source=name=>fs.readFileSync(path.join(raw,name),'utf8');
const indexPath=path.join(raw,'index.html'),index=fs.existsSync(indexPath)?source('index.html'):null;
const extracted=require('./session-source512.json');
assert.equal(extracted.format,512);assert.equal(extracted.origin,'Resources/Raw/index.html');assert.equal(extracted.syntheticHarness,true);assert.equal(extracted.functions.length,10);
const password='SyntheticReview512!',salt='synthetic-review512-salt';
const passwordHash='PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex');
function section(start,end){
 const matches=extracted.functions.filter(item=>item.start===start&&item.end===end);assert.equal(matches.length,1,'Exactly one recorded login/logout slice: '+start);
 const item=matches[0];assert.match(item.sha256,/^[a-f0-9]{64}$/);assert.equal(crypto.createHash('sha256').update(item.source).digest('hex'),item.sha256,'Stored slice digest: '+item.name);
 // Older standalone copies keep the original pinned fixture. Apply only
 // the reviewed edits to it rather than duplicating the credential code.
 const update=require('./session-edits753.json')[item.name];
 let expected=item.source;
 if(update){
  for(const [start,end,replacement] of [...update.edits].reverse())
   expected=expected.slice(0,start)+replacement+expected.slice(end);
  assert.equal(crypto.createHash('sha256').update(expected).digest('hex'),update.sha256);
 }
 if(index===null)return expected;
 const a=index.lastIndexOf(start),b=index.indexOf(end,a);assert.ok(a>=0&&b>a,start);const current=index.slice(a,b);
 assert.equal(current,expected,'Actual private index differs from tested login/logout slice: '+item.name);return current;
}
const actualLogin=[
 section('async function verifyLocal(user,password)','function loginInputs'),
 section('function loginInputs','function setLoginError'),
 section('function setLoginError',' window.routeFirstSchoolSetup='),
 section('function saveLoginMetadata428','async function finishLogin'),
 section('async function finishLogin','function networkFailure'),
 section('function administrativeLogin495','function stripScopedSecrets'),
 section('function canLinkSchoolHere','async function loginOneDevice'),
 section('async function loginOneDevice','function cfgSchoolForError436'),
 section('function logout(){','function go(page)'),
 section('function logoutToLogin(refocus = true','API.exitSession = function')
].join('\n');
const officialData=source('entry-bootstrap.js').match(/function officialData\(v\)\{[^\r\n]+/)[0];
function node(){const classes=new Set(),attributes=new Map();return{value:'',innerHTML:'',textContent:'',disabled:false,classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,on)=>{if(on)classes.add(x);else classes.delete(x);},contains:x=>classes.has(x)},getAttribute:name=>attributes.get(String(name))??null,setAttribute(name,value){attributes.set(String(name),String(value));},removeAttribute(name){attributes.delete(String(name));},remove(){},blur(){},focus(){}};}
async function environment({native=true,locked=true,review=true,normalYear=false,failOfficial=''}={}){
 const e=await harness({schoolId:'SCH-REVIEWZZ'}),w=e.w,db=e.db,account=db.users[0],calls={writes:0,commits:0,locks:0,remote:0,clears:0,credentialClears:0,location:'',rejected:[],commands:[],lifecycle:[]};
 w.currentUser=null;w.__schoolNativeHost=native;w.__schoolDesktopHost=native;
 w.__schoolNativeInstallationId='INSTALL-SYNTHETIC-REVIEW512';w.__workspaceSchoolReady=false;w.__workspaceOfficialLocked=locked;w.__workspaceSchool='';
 w.SchoolSyncProfileCore=require(path.join(raw,'sync-profile-core.js'));
 w.SchoolWorkspaceCore=require(path.join(raw,'workspace-core.js'));
 db.settings.workspaceOfficialAuthenticated=true;db.settings.academicYearId=normalYear?'YEAR512':'KEEP-MISSING-YEAR512';
 db.settings.localRestoreAwaitingSyncSetup=true;db.settings.autoSync=false;
 db.years=[{id:'YEAR512',name:'Synthetic year',active:true}];
 db._localSyncV2={...db._localSyncV2,quarantineReviewOnly512:review};
 Object.assign(account,{passwordSalt:salt,passwordHash,passwordChangedAt:'2026-11-01T00:00:00Z',lastLoginAt:'2026-10-01T00:00:00Z'});
 db.settings.managerCredential375={installationId:w.__schoolNativeInstallationId,endpoint:e.endpoint,schoolId:e.schoolId,userId:String(account.id),username:account.username,credential:'MG375-'+'a'.repeat(64)};
 const elements=new Map(['loginUser','loginPass','loginError','spLoginError','shellView','loginView','loginYear','v1393rLoginButton'].map(id=>[id,node()]));
 elements.get('loginView').classList.remove('hidden');elements.get('shellView').classList.add('hidden');
 const listeners=new Map(),fire=name=>{for(const callback of listeners.get(name)||[])callback({type:name});};
 const doc={readyState:'loading',body:node(),documentElement:node(),activeElement:node(),getElementById:id=>elements.get(id)||null,addEventListener:(name,callback)=>listeners.set(name,[...(listeners.get(name)||[]),callback]),dispatchEvent:event=>{calls.lifecycle.push({type:event.type,actorId:w.currentUser?.id??null,paused:e.api.state().paused});fire(event.type);return true;},querySelector:()=>null};
 w.document=doc;w.location={href:'https://synthetic-review512.invalid/app?workspace=official#sync',replace:url=>{calls.location=url;}};
 w.SchoolServer={config:value=>({...value})};
 w.SchoolOfflineData.installationId=()=>w.__schoolNativeInstallationId;
 w.SchoolWorkspace={clearCredentials:()=>{calls.credentialClears++;}};
 w.SchoolSaveFeedback={rejected:message=>calls.rejected.push(message)};
 w.SchoolSchoolSetup={localSession:()=>false,allowedLocal:()=>false};
 w.SchoolV12={};
 w.toast=message=>calls.rejected.push(message);
 const write=reason=>{calls.writes++;calls.lifecycle.push({type:'write',actorId:w.currentUser?.id??null,paused:e.api.state().paused});if(reason==='اعتماد الدخول الرسمي على هذا الجهاز'&&failOfficial){if(failOfficial==='false')return false;throw Error('SYNTHETIC_OFFICIAL_SAVE_FAILURE730');}return true;};
 w.v139NativeSaveDatabase403=write;w.saveDb=write;w.schoolV8Persist=write;
 let timer=0;const timers=new Map();
 const ctx=vm.createContext({window:w,document:doc,console,crypto:crypto.webcrypto,TextEncoder,TextDecoder,Uint8Array,URL,URLSearchParams,structuredClone,queueMicrotask,performance,Date,navigator:w.navigator,localStorage:w.localStorage,location:w.location,setTimeout:(f,n)=>{const id=++timer;timers.set(id,{f,n});return id;},clearTimeout:id=>timers.delete(id),setInterval:()=>0,clearInterval(){},D:()=>w.db,U:()=>w.currentUser,setU:value=>{w.currentUser=value;},setUser:value=>{w.currentUser=value;},byId:id=>elements.get(id)||null,state:{loginBusy:false},VERSION:'13.10.320',BUILD:512,persist:reason=>w.saveDb(reason),syncConfig:()=>w.SchoolSyncProfileCore.config(w.db),installationId:()=>w.__schoolNativeInstallationId,roleKey:r=>String(r),toast:w.toast,esc:value=>String(value),goRevision(){},patchDrawer(){},routeFirstSchoolSetup(){},closeDrawer(){},cfgSchoolForError436:()=>e.schoolId,remoteLogin:async()=>{calls.remote++;throw Error('Synthetic remote boundary: review requires its existing approval.');}});
 Object.defineProperty(ctx,'currentUser',{get:()=>w.currentUser,set:value=>{w.currentUser=value;},configurable:true});
 ctx.CustomEvent=class{constructor(type,options={}){this.type=type;this.detail=options.detail;}};
 vm.runInContext(officialData,ctx,{filename:'entry-bootstrap.js#officialData'});
 w.SchoolEntryIsolation={native,demo:false,school:e.schoolId,locked:()=>locked,officialData:ctx.officialData,lock:()=>{calls.locks++;locked=true;}};
 w.schoolAppNavigate=url=>{
  const parsed=new URL(url);calls.commands.push(parsed.hostname);
  if(parsed.hostname==='session-clear'){calls.clears++;return true;}
  if(parsed.hostname==='workspace-commit'){calls.commits++;return false;}
  assert.equal(parsed.hostname,'workspace-logout');
  queueMicrotask(async()=>{try{await e.api.flushLocal400();calls.clears++;w.SchoolWorkspaceEntry.receive(parsed.searchParams.get('id'),{ok:true});}catch(error){w.SchoolWorkspaceEntry.receive(parsed.searchParams.get('id'),{ok:false,message:error.message});}});
  return true;
 };
 for(const file of ['admin-school-link.js','entry-workspace.js','session-continuity250.js'])vm.runInContext(source(file),ctx,{filename:file});
 vm.runInContext(actualLogin,ctx,{filename:'index.html#actual-login-and-logout'});
 w.logout=ctx.logout;
 w.SchoolV1393Targeted={logoutToLogin:ctx.logoutToLogin,setCurrentUser:value=>{w.currentUser=value;}};
 w.SchoolLogin={login:(username,pass)=>ctx.loginOneDevice({username,password:pass,schoolId:e.schoolId}),rememberedUsername:()=>account.username};
 // Execute the actual read-only pre-save guard. Business validation below it is
 // irrelevant to a review transition; the production bundle is still loaded.
 w.SchoolLocalBusinessRules512=require(path.join(raw,'local-business-rules512.js'));
 for(const file of ['local-validation512-core.js','local-validation512.js'])vm.runInContext(source(file),ctx,{filename:file});
 const original=JSON.stringify(db),operations=JSON.stringify(db._localSyncAck317),approval=JSON.stringify(db.settings.managerCredential375);
 return{...e,w,db,account,calls,ctx,elements,timers,fire,original,operations,approval,password,login:()=>w.SchoolLogin.login(account.username,password),unchanged(){assert.equal(JSON.stringify(db),original);assert.equal(JSON.stringify(db._localSyncAck317),operations);assert.equal(JSON.stringify(db.settings.managerCredential375),approval);assert.equal(e.snapshots.length,0);assert.equal(e.requests.length,0);assert.equal(calls.writes,0);assert.equal(calls.commits,0);assert.equal(calls.locks,0);}};
}

for(const native of [true,false])test((native?'native':'browser')+' review authenticates then signs out without writing school data or replaying queue',async()=>{
 const e=await environment({native});assert.equal(await e.login(),true);assert.equal(e.w.currentUser,e.account);assert.equal(e.elements.get('shellView').classList.contains('hidden'),false);assert.equal(e.w.__workspaceSchoolReady,false);
 assert.equal(e.w.__v113SessionPassword,e.password);assert.equal(e.db.settings.academicYearId,'KEEP-MISSING-YEAR512');
 assert.throws(()=>e.w.saveDb('تعديل من نسخة المراجعة'),error=>error.code==='QUARANTINE_READ_ONLY512');
 e.w.SchoolSession250.capture();assert.ok(e.w.localStorage.getItem('school.session.view250'));
 e.w.__schoolNativeSession={userId:e.account.id,username:e.account.username,schoolId:e.schoolId,password:e.password};
 e.w.__schoolSessionPersist={...e.w.__schoolNativeSession};e.w.__spBiometricEnrollment={synthetic:true};
 // The production signed-in observer marks the login ancestor inaccessible.
 e.elements.get('loginView').setAttribute('aria-hidden','true');assert.equal(e.elements.get('loginView').getAttribute('aria-hidden'),'true');
 assert.equal(await e.w.SchoolWorkspaceEntry.logout(true),true);assert.equal(e.w.currentUser,null);assert.equal(e.w.__schoolNativeSession,null);assert.equal(e.w.__schoolSessionPersist,null);assert.equal(e.w.__spBiometricEnrollment,null);assert.equal(e.w.localStorage.getItem('school.session.view250'),null);assert.equal(e.w.__v113SessionPassword,'');assert.equal(e.elements.get('shellView').classList.contains('hidden'),true);assert.equal(e.elements.get('loginView').classList.contains('hidden'),false);
 assert.equal(e.elements.get('loginView').getAttribute('aria-hidden'),null,'The actual logout must restore login accessibility in this document');
 assert.throws(()=>e.w.saveDb('تعديل بعد الخروج'),error=>error.code==='QUARANTINE_READ_ONLY512');
 if(native){assert.equal(e.w.SchoolWorkspaceEntry.isLeaving(),false);assert.deepEqual(e.calls.commands,['workspace-logout','session-clear','session-clear']);assert.ok(e.calls.clears>=1);}else assert.equal(e.calls.location,'https://synthetic-review512.invalid/app');
 e.unchanged();assert.equal(e.calls.remote,0);
});
test('wrong password still fails the real PBKDF2 login before the review shortcut',async()=>{
 const e=await environment();assert.equal(await e.w.SchoolLogin.login(e.account.username,'WrongSynthetic512!'),false);assert.equal(e.w.currentUser,null);assert.match(e.elements.get('loginError').textContent,/كلمة المرور/);e.unchanged();assert.equal(e.calls.remote,0);
});
test('inactive manager still fails authentication without changing device approval',async()=>{
 const e=await environment();e.account.active=false;const before=JSON.stringify(e.db);assert.equal(await e.login(),false);assert.equal(e.w.currentUser,null);assert.equal(JSON.stringify(e.db),before);assert.equal(e.calls.writes,0);assert.equal(e.calls.remote,0);
});
test('missing manager device approval cannot become approved by opening the review',async()=>{
 const e=await environment();delete e.db.settings.managerCredential375;const before=JSON.stringify(e.db);assert.equal(await e.login(),false);assert.equal(e.w.currentUser,null);assert.equal(e.calls.remote,1);assert.equal(JSON.stringify(e.db),before);assert.equal(e.calls.commits,0);assert.equal(e.calls.locks,0);assert.equal(e.calls.writes,0);
});
test('review cannot create a missing official lock',async()=>{
 const e=await environment({locked:false});e.w.currentUser=e.account;await assert.rejects(e.w.SchoolWorkspaceEntry.completeOfficial(e.account.username),/مساحة المدرسة المعتمدة/);e.unchanged();
});
test('review completion rejects another mounted school before any save',async()=>{
 const e=await environment();e.w.currentUser=e.account;e.w.SchoolEntryIsolation.school='SCH-OTHERZZZ';await assert.rejects(e.w.SchoolWorkspaceEntry.completeOfficial(e.account.username),/مساحة المدرسة المعتمدة/);e.unchanged();
});
test('review completion rejects a substituted current account',async()=>{
 const e=await environment();e.w.currentUser={...e.account,id:'OTHER-ACCOUNT512'};await assert.rejects(e.w.SchoolWorkspaceEntry.completeOfficial(e.account.username),/المدير المعتمد/);e.unchanged();
});
test('review completion requires existing manager approval for its same endpoint',async()=>{
 const e=await environment();e.db.settings.syncUrl='https://other-review512.invalid/api/sync';const before=JSON.stringify(e.db);e.w.currentUser=e.account;await assert.rejects(e.w.SchoolWorkspaceEntry.completeOfficial(e.account.username),/المدير المعتمد/);assert.equal(JSON.stringify(e.db),before);assert.equal(e.calls.writes,0);assert.equal(e.calls.commits,0);assert.equal(e.calls.locks,0);
});
for(const field of ['__schoolNativeSavePending','__schoolNativeSaveFailed'])test('review logout does not claim a completed save when '+field,async()=>{
 const e=await environment();assert.equal(await e.login(),true);e.w[field]=true;assert.equal(await e.w.SchoolWorkspaceEntry.logout(),false);assert.equal(e.w.currentUser,e.account);assert.equal(e.w.SchoolWorkspaceEntry.isLeaving(),false);assert.match(e.elements.get('spLoginError').textContent,/حفظ محلي غير محسوم/);e.unchanged();
 e.w[field]=false;assert.equal(await e.w.SchoolWorkspaceEntry.logout(),true);assert.equal(e.w.currentUser,null);e.unchanged();
});
test('review flush does not bypass an active local write hold',async()=>{
 const e=await environment();e.w.currentUser=e.account;const release=await e.api.holdLocalWrites402();await assert.rejects(e.api.flushLocal400(),error=>error.code==='QUARANTINE_PENDING_SAVE512');e.unchanged();release();assert.equal(await e.api.flushLocal400(),true);e.unchanged();
});
test('ordinary browser logout still invokes the existing school save',async()=>{
 const e=await environment({native:false,review:false});e.w.currentUser=e.account;e.fire('school:session');
 assert.equal(await e.w.SchoolWorkspaceEntry.logout(),true);assert.equal(e.calls.writes,1);assert.equal(e.w.currentUser,null);assert.equal(JSON.stringify(e.db._localSyncAck317),e.operations);assert.equal(JSON.stringify(e.db.settings.managerCredential375),e.approval);
});
test('ordinary browser password login establishes its validation session before the official guarded save',async()=>{
 const e=await environment({native:false,review:false,normalYear:true}),known=e.api.baseline();
 assert.equal(e.w.currentUser,null);assert.equal(e.w.SchoolLocalValidation512.state().ready,true);
 assert.equal(await e.login(),true,e.elements.get('loginError').textContent);
 assert.equal(e.w.currentUser,e.account);assert.equal(e.elements.get('shellView').classList.contains('hidden'),false);
 const saved=e.calls.lifecycle.find(x=>x.type==='write'&&x.actorId===e.account.id);
 assert(saved,'Authenticated session must pass the actual validator before official persistence');
 assert.equal(saved.paused,true,'Approval persistence must not start sync during login');
 assert.equal(e.w.SchoolLocalValidation512.state().serverRevision,known.revision,'Actual validator adopts the owned baseline at the authenticated boundary');
 assert.deepEqual(e.calls.lifecycle.filter(x=>x.type==='school:session'),[],'Validation preparation must not publish unrelated UI/network lifecycle events');
 assert.equal(JSON.stringify(e.db._localSyncAck317),e.operations);assert.equal(JSON.stringify(e.db.settings.managerCredential375),e.approval);assert.equal(e.api.baseline(),known);assert.equal(e.requests.length,0);assert.equal(e.calls.remote,0);
});
test('ordinary browser wrong password cannot publish a validation session or save approval',async()=>{
 const e=await environment({native:false,review:false,normalYear:true}),before=JSON.stringify(e.db);
 assert.equal(await e.w.SchoolLogin.login(e.account.username,'WrongSynthetic730!'),false);assert.equal(e.w.currentUser,null);
 assert.deepEqual(e.calls.lifecycle,[]);assert.equal(e.calls.writes,0);assert.equal(JSON.stringify(e.db),before);assert.equal(e.calls.remote,0);
});
for(const failOfficial of ['throw','false'])test('ordinary browser failed official save ('+failOfficial+') restores the signed-out validation session',async()=>{
 const e=await environment({native:false,review:false,normalYear:true,failOfficial}),known=e.api.baseline();
 assert.equal(await e.login(),false,'An unconfirmed official save must not open the school');
 assert.equal(e.w.currentUser,null);assert.equal(e.elements.get('shellView').classList.contains('hidden'),true);assert.notEqual(e.elements.get('loginError').textContent,'');
 const saved=e.calls.lifecycle.find(x=>x.type==='write'&&x.actorId===e.account.id);assert(saved,'Failure must reach the actual persistence boundary');assert(saved.paused);
 assert.deepEqual(e.calls.lifecycle.filter(x=>x.type==='school:session'),[]);assert.equal(e.w.SchoolEntryIsolation.locked(),true,'Keep the existing school lock');
 assert.equal(e.w.SchoolDelta250.diff(JSON.parse(e.original),e.db).length,0,'Failed login must preserve business records and account fields');
 assert.equal(JSON.stringify(e.db._localSyncAck317),e.operations);assert.equal(JSON.stringify(e.db.settings.managerCredential375),e.approval);assert.equal(e.api.baseline(),known);assert.equal(e.requests.length,0);assert.equal(e.calls.remote,0);
});
test('already committed native login retains its existing fast approval path',async()=>{
 const e=await environment({native:true,review:false,normalYear:true});e.w.__workspaceSchoolReady=true;
 assert.equal(await e.login(),true,e.elements.get('loginError').textContent);assert.equal(e.w.currentUser,e.account);
 assert.equal(e.calls.locks,0);assert.equal(e.calls.commits,0);assert.deepEqual(e.calls.lifecycle.filter(x=>x.type==='school:session'),[]);
 assert.equal(JSON.stringify(e.db._localSyncAck317),e.operations);assert.equal(e.requests.length,0);
});
