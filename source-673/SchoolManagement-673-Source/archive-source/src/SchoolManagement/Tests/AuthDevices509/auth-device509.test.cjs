'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw'),school='SCH-AUTHZZ',endpoint='https://synthetic.invalid/api/sync',installation='SYNTHETIC509-ORIGINAL-INSTALLATION';
const source=name=>fs.readFileSync(path.join(raw,name),'utf8');
function storage(){const map=new Map();return {map,getItem:key=>map.has(key)?map.get(key):null,setItem:(key,value)=>map.set(key,String(value)),removeItem:key=>map.delete(key)};}
function identity(database={settings:{},v12:{tenant:{}}},cache=storage()){
 const messages=[],d={readyState:'loading',addEventListener(){},dispatchEvent(){}},w={db:database,crypto:webcrypto,toast:message=>messages.push(message)};
 vm.runInNewContext(source('school-identity.js'),{window:w,document:d,localStorage:cache,Uint8Array});
 return {api:w.SchoolIdentity,w,cache,messages};
}
test('generated identity survives database serialization and a fresh module with exact key bytes',()=>{
 const first=identity(),created=first.api.ensure();assert.match(created.securityCode,/^SK-[A-HJ-NP-Z2-9]{12}-[A-HJ-NP-Z2-9]{12}$/);assert.equal(created.cacheSaved,true);
 const restored=identity(JSON.parse(JSON.stringify(first.w.db)),first.cache),again=restored.api.ensure();assert.equal(again.schoolCode,created.schoolCode);assert.equal(again.securityCode,created.securityCode);assert.equal(again.changed,false);
});
test('connected school never generates a replacement for an absent server key',()=>{
 const h=identity({settings:{schoolCode:school,syncUrl:endpoint},v12:{tenant:{schoolId:school,registered:true}}});const out=h.api.ensure();assert.equal(out.securityCode,'');assert.equal(h.w.db.settings.syncToken,undefined);
});
test('another school cache cannot supply this school security key',()=>{
 const cache=storage();cache.setItem('school.v1393.fixed-identity',JSON.stringify({schoolCode:'SCH-OTHERZ',securityCode:'other-school-secret-509'}));cache.setItem('school.v8.connection',JSON.stringify({schoolId:'SCH-OTHERZ',endpoint,token:'other-school-secret-509'}));
 const h=identity({settings:{schoolCode:school,syncUrl:endpoint}},cache);assert.equal(h.api.ensure().securityCode,'');
});
test('custom secrets preserve case, leading zeroes, punctuation and internal whitespace',()=>{
 for(const key of ['0000000000MixedKey509','Mixed Case Secret 509','SK-custom-Case-000509']){const h=identity({settings:{schoolCode:school,syncToken:key}});assert.equal(h.api.ensure().securityCode,key);assert.equal(h.api.generatedKeyPresentation509(key),'');h.api.update({securityCode:key});assert.equal(h.w.db.settings.syncToken,key);}
});
test('only the generated SK alphabet has documented display aliases',()=>{
 const api=identity().api,key='SK-ABCDEFGHJKLM-NPQRSTUVWXYZ';assert.equal(api.generatedKeyPresentation509('\uFEFF\u00A0sk\u2011abcdefghjklm\u2013npqrstuvwxyz\u00A0'),key);
 assert.equal(api.generatedKeyPresentation509('SK-000000000000-ABCDEFGHIJKL'),'');assert.equal(api.generatedKeyPresentation509('SK-ABCDEFGHJKLM-NPQRSTUV WXYZ'),'');
});
test('failed identity cache is reported; an explicit key update cannot claim it was saved',()=>{
 const cache=storage(),h=identity({settings:{schoolCode:school,syncToken:'old-synthetic-key509'}},cache);h.api.ensure();cache.setItem=()=>{throw Error('synthetic full store');};
 const out=h.api.ensure();assert.equal(out.cacheSaved,false);assert.match(out.cacheWarning509,/تعذر تأكيد حفظ/);assert.ok(h.messages.length);
 assert.throws(()=>h.api.update({securityCode:'new-synthetic-key509'}),/تعذر تأكيد حفظ/);assert.equal(h.w.db.settings.syncToken,'old-synthetic-key509');
});
function element(){const nodes=new Map();return {hidden:false,value:'',type:'password',isConnected:true,events:{},classList:{add(){},remove(){}},focus(){},select(){},remove(){this.isConnected=false;},querySelector(selector){if(!nodes.has(selector))nodes.set(selector,element());return nodes.get(selector);},querySelectorAll(selector){return selector==='input'?[this.querySelector('#aalSecurityKey')]:[];},addEventListener(name,fn){this.events[name]=fn;}};}
function adminHarness({creator=false,local=false,sid=school,cache=storage()}={}){
 const pages=[],calls=[],user={id:'ADMIN509',username:'owner509',role:'admin',isFullAdmin:true},key='SK-ABCDEFGHJKLM-NPQRSTUVWXYZ',grant='MG375-'+'a'.repeat(64);
 const database={settings:{schoolCode:sid,syncUrl:endpoint,syncToken:local?key:''},users:local?[user]:[],v12:{tenant:{schoolId:sid,revision:12}},_localSyncAck317:{operations:[{id:'UNCHANGED509',status:'Pending'}]}};
 if(local)database.settings.managerCredential375={schoolId:sid,endpoint,username:user.username,userId:user.id,installationId:installation,credential:grant};
 // The first-device form subscribes to download progress on document, then removes the listener.
 const d=Object.assign(new EventTarget(),{activeElement:null,createElement:element,documentElement:element(),body:{appendChild:page=>pages.push(page)},getElementById:()=>null});
 const w={db:database,__schoolNativeInstallationId:installation,SchoolAutoSync:{pause(){}},SchoolSyncProvider412:{kind:()=> 'api'},SchoolSyncProfileCore:require(path.join(raw,'sync-profile-core.js'))};
 if(creator)w.SchoolHosted489={firstOwnerKey503:()=>key};
 vm.runInNewContext(source('admin-school-link.js'),{window:w,document:d,localStorage:cache,setTimeout,clearTimeout});
 const body={action:'account_login',schoolId:sid,username:user.username,password:'synthetic-password509',installationId:installation,passwordOnlyLogin461Version:1,managerFirstDeviceKey499Version:1};
 const identity={ok:true,schoolId:sid,schoolName:'مدرسة اختبار',user,accountAuthenticated:true,syncAuthorized:false,access:'admin-account-only'};
 const send=async request=>{calls.push(structuredClone(request));if(!request.token&&request.managerCredential375!==grant)return identity;if(request.token&&request.token!==key)throw Object.assign(Error('wrong synthetic key'),{code:'SCHOOL_ADMIN_KEY_INVALID'});return {ok:true,schoolId:sid,user,scoped:false,adminKeyVerified:true,syncAuthorized:true,passwordOnlyLogin461Version:1,managerFirstDeviceKey499Version:1,managerCredential375:grant,...request.authorizationOnly?{authorizationOnly:true}:{database:{settings:{schoolCode:sid},users:[user]}}};};
 return {w,pages,calls,key,grant,user,body,send,identity,login:()=>w.SchoolAdminSchoolLink.login(endpoint,body,send,{endpoint,schoolId:sid,token:local?key:''})};
}
test('creator verification receipt preserves the generated key through server bootstrap sanitization',async()=>{
 const h=adminHarness({creator:true}),out=await h.login();assert.equal(h.calls.length,2);assert.equal(h.calls[0].token,'');assert.equal(h.calls[1].verifySchoolKey425,true);assert.equal(out.verifiedSchoolKey425.token,h.key);
 out.endpoint=endpoint;out.managerConnection375={endpoint,schoolId:school};assert.equal(h.w.SchoolSyncProfileCore.loginToken(out,{endpoint,schoolId:school,token:''}),h.key);
});
test('manager form has one secret field; an old school code with zeroes cannot be edited or rejected locally',{timeout:10000},async()=>{
 const sid='SCH-001234-ABCD',h=adminHarness({sid}),pending=h.login();await new Promise(setImmediate);const page=h.pages[0];assert.equal(page.innerHTML.includes('id="aalSchoolCode"'),false);assert.equal(page.querySelector('#aalShortSchoolCode').textContent,sid);
 page.querySelector('#aalSchoolCode').value='SCH-ATTACK';page.querySelector('#aalSecurityKey').value=h.key;await page.querySelector('form').events.submit({preventDefault(){}});const out=await pending;assert.equal(out.schoolId,sid);assert.ok(h.calls.every(request=>request.schoolId===sid));
});
test('returning manager preserves the verified local key and unresolved operations',async()=>{
 const h=adminHarness({local:true}),journal=JSON.stringify(h.w.db._localSyncAck317);const out=await h.login();assert.equal(h.calls[0].token,'');assert.equal(h.calls[0].managerCredential375,h.grant);assert.equal(out.database,h.w.db);assert.equal(h.w.db.settings.syncToken,h.key);assert.equal(JSON.stringify(h.w.db._localSyncAck317),journal);
});
test('manager key cache fallback requires both endpoint and school identity',()=>{
 const cache=storage(),h=adminHarness({cache});cache.setItem('school.v8.connection',JSON.stringify({endpoint,schoolId:'SCH-OTHERZ',token:'other-synthetic-secret509'}));assert.equal(h.w.SchoolAdminSchoolLink.tokenFor(endpoint,{endpoint,schoolId:school}), '');
});
test('a bound-device refusal enters a separate recovery flow without opening school data',async()=>{
 const h=adminHarness();let received;h.w.SchoolDeviceAccess250={recoveryLogin509:async(ep,body)=>{received={ep,body};throw Object.assign(Error('approval pending'),{code:'DEVICE_REQUEST_PENDING'});}};
 await assert.rejects(h.w.SchoolAdminSchoolLink.login(endpoint,h.body,async()=>{throw Object.assign(Error('revoked'),{code:'ACCOUNT_DEVICE_REVOKED'});},{endpoint,schoolId:school}),{code:'DEVICE_REQUEST_PENDING'});assert.equal(received.ep,endpoint);assert.equal(received.body.schoolId,school);assert.equal(h.pages.length,0);
});
function commandsHarness(){
 const cache=storage(),events=[],calls=[],db={settings:{schoolCode:school,syncUrl:endpoint},users:[{id:'USER509',username:'teacher509',role:'teacher'}]},actor=db.users[0];
 const w={db,currentUser:actor,__schoolNativeInstallationId:installation,__v113SessionPassword:'synthetic-password509',crypto:webcrypto,localStorage:cache,navigator:{onLine:false},SchoolSyncProfileCore:{config:data=>({endpoint:data.settings.syncUrl,schoolId:data.settings.schoolCode})},SchoolSetupCore:{manager:()=>false},document:{dispatchEvent:event=>events.push(event),addEventListener(){}},CustomEvent:function(type){this.type=type;},addEventListener(){}};
 const receipt=request=>({ok:true,linkedDevices509Version:1,revoked:true,schoolId:school,userId:request.targetUserId,commandId:request.commandId,deviceRef509:request.deviceRef509,expectedBindingRevision509:request.expectedBindingRevision509,bindingRevision509:request.expectedBindingRevision509+1,appliedAt:'2026-11-11T12:00:00Z'});
 w.v1392SyncRequest=async(action,request)=>{calls.push({action,request:structuredClone(request)});return receipt(request);};
 vm.runInNewContext(source('device-revocations326.js'),{window:w,Uint8Array});return {w,api:w.SchoolDeviceRevocations326,cache,calls,db,actor,receipt};
}
const ref='D509-'+'1'.repeat(32);
test('offline device revocation is durable pending, with no false acknowledgement or password on disk',async()=>{
 const h=commandsHarness(),op=await h.api.enqueueIndividual509('USER509',ref,4,'synthetic replacement');await h.api.flushIndividual509();assert.equal(op.status,'Pending');assert.equal(h.calls.length,0);const saved=h.cache.getItem('school.management.full.v1');assert.ok(saved.includes(op.commandId));assert.equal(saved.includes(h.w.__v113SessionPassword),false);
});
test('lost response retries exactly one immutable device command and accepts only matching acknowledgement',async()=>{
 const h=commandsHarness(),op=await h.api.enqueueIndividual509('USER509',ref,4,'synthetic replacement');h.w.navigator.onLine=true;let attempts=0;h.w.v1392SyncRequest=async(action,request)=>{h.calls.push({action,request:structuredClone(request)});if(++attempts===1)throw Error('synthetic response loss');return h.receipt(request);};
 await h.api.flushIndividual509();assert.equal(op.status,'Pending');await h.api.flushIndividual509();assert.equal(op.status,'Acknowledged');assert.equal(h.calls.length,2);assert.deepEqual(h.calls[0],h.calls[1]);
});
test('native dispatch is not durability: command sending waits for the exact disk acknowledgement',async()=>{
 const h=commandsHarness();h.w.__schoolNativeHost=true;h.w.navigator.onLine=true;let release;
 h.w.__schoolNativeSaveGeneration=7;h.w.__schoolNativeSaveSeq=3;h.w.__schoolNativeSaveDispatchedGeneration=7;
 h.w.SchoolAutoSync={saveLocal370:async()=>({localSnapshot400:true,generation:7,sequence:3})};
 h.w.SchoolOfflineData={committed:()=>new Promise(resolve=>{release=()=>{h.w.__schoolNativeSaveAck={ok:true,current:true,generation:7,seq:3};resolve();};})};
 const pending=h.api.enqueueIndividual509('USER509',ref,4,'synthetic native reason');await new Promise(setImmediate);assert.equal(h.calls.length,0);let settled=false;pending.then(()=>settled=true);await new Promise(setImmediate);assert.equal(settled,false);release();const op=await pending;assert.equal(op.status,'Pending');
 h.w.SchoolOfflineData.committed=async()=>{throw Error('synthetic disk rejection');};await assert.rejects(h.api.flushIndividual509(),/synthetic disk rejection/);assert.equal(h.calls.length,0);assert.notEqual(op.status,'Acknowledged');
});
test('wrong target acknowledgement stays pending; stale version remains an explicit conflict',async()=>{
 const h=commandsHarness(),op=await h.api.enqueueIndividual509('USER509',ref,4,'synthetic replacement');h.w.navigator.onLine=true;h.w.v1392SyncRequest=async(a,r)=>({...h.receipt(r),deviceRef509:'D509-'+'2'.repeat(32)});await h.api.flushIndividual509();assert.equal(op.status,'Pending');assert.equal(op.serverReceipt,undefined);
 h.w.v1392SyncRequest=async()=>{throw Object.assign(Error('stale synthetic list'),{code:'DEVICE_LIST_CHANGED'});};await h.api.flushIndividual509();assert.equal(op.status,'Conflict');assert.equal(op.expectedBindingRevision509,4);
});
test('session switch cannot acknowledge an old workspace command or issue a cross-account request',async()=>{
 const h=commandsHarness();await assert.rejects(h.api.enqueueIndividual509('OTHER509',ref,4,'synthetic reason'),/أجهزة حسابك فقط/);const op=await h.api.enqueueIndividual509('USER509',ref,4,'synthetic reason');h.w.navigator.onLine=true;h.w.v1392SyncRequest=async(a,r)=>{h.w.db={settings:{schoolCode:'SCH-OTHERZ',syncUrl:endpoint}};return h.receipt(r);};await assert.rejects(h.api.flushIndividual509(),{code:'SESSION_CHANGED'});assert.notEqual(op.status,'Acknowledged');assert.equal(op.serverReceipt,undefined);
});
test('device list escapes labels and hides every revoke button in password-only recovery',()=>{
 const d={readyState:'loading',addEventListener(){}},w={};vm.runInNewContext(source('device-access250.js'),{window:w,document:d,setTimeout,clearTimeout});
 const value={ok:true,linkedDevices509Version:1,userId:'USER509',bindingRevision509:4,canRevoke509:false,devices509:[{deviceRef509:ref,label:'<img src=x onerror=alert(1)>',active:true,canRevoke:true,lastSeenAt:'2026-11-11T00:00:00Z'}]};const html=w.SchoolDeviceAccess250.deviceRows509(value,'USER509');assert.equal(html.includes('<img'),false);assert.ok(html.includes('&lt;img'));assert.equal(html.includes('data-device509-revoke'),false);assert.throws(()=>w.SchoolDeviceAccess250.checkedList509({...value,userId:'OTHER509'},'USER509'));
});
