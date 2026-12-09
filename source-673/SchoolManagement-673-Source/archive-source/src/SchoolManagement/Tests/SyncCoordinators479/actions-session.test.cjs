'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const projectRoot=path.resolve(__dirname,'../..');
const actionRoot=process.env.SCHOOL_ACTIONS_SOURCE_ROOT||projectRoot;
const centerRoot=process.env.SCHOOL_COORDINATOR_SOURCE_ROOT||projectRoot;
const supportRoot=process.env.SCHOOL_COORDINATOR_SUPPORT_ROOT||projectRoot;
const read=(root,name)=>fs.readFileSync(path.join(root,'Resources/Raw',name),'utf8');
const sources={center:read(centerRoot,'school-sync-center.js'),actions:read(actionRoot,'school-sync-actions.js'),reliable:read(supportRoot,'reliable-sync.js')};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
async function until(predicate){for(let i=0;i<150;i++){if(predicate())return;await Promise.resolve();}assert(predicate(),'actual sources reached the requested asynchronous boundary');}
const policyAck=()=>({ok:true,deviceBindingEnabled:true,loginOtpEnabled:false});
const bindingAck=()=>({ok:true,bindings:[{userId:'USR479-A',name:'Synthetic account A',username:'synthetic-account-a',limited:true,bound:true}]});
function fixture(){
 const makeDb=suffix=>({settings:{schoolCode:'SCH-SYNTHETIC479-'+suffix,syncUrl:'https://school-'+suffix.toLowerCase()+'.invalid/api/sync',syncToken:'synthetic-token479-'+suffix,deviceBindingEnabled:false,loginOtpEnabled:true},v12:{tenant:{registered:true}},users:[{id:'USR479-'+suffix,username:'synthetic-account-'+suffix.toLowerCase(),name:'Synthetic account '+suffix,role:'teacher',active:true}],_localSyncAck317:{operations:[{operationId:'OP479-'+suffix,payloadHash:'original-hash479-'+suffix,status:'Pending'}]}});
 const db=makeDb('A'),user={id:'ADM479-A',username:'manager479-a',role:'admin',active:true};
 const elements=new Map(),events=[],requests=[],writes=[],grantWrites=[],storage=new Map();
 for(const id of ['schoolSetupStatus','ssuStatus-bindings','ssuStatus-binding-policy'])elements.set(id,{textContent:'Original status',closest:()=>null});
 elements.set('ssuBindingRows',{innerHTML:'Original rows'});
 let handler=async packet=>packet.action==='security_settings'?policyAck():bindingAck();
 let enqueue=async()=>({commandId:'CMD479-A',status:'Acknowledged'}),flush=async()=>true;
 const counts={enqueue:0,flush:0};
 const button={disabled:false,dataset:{ssuUnbind:'USR479-A',userLabel:'Synthetic account A'}};
 const w={db,currentUser:user,__workspaceEpoch:'SESSION479-A',__schoolUiGeneration313:'DOCUMENT479-A',__schoolNativeInstallationId:'SYNTHETIC-BROWSER-DEVICE479',__schoolNativeHost:false,__v113SessionPassword:'Synthetic-Password-479-A',
  SchoolEntryIsolation:{demo:false},SchoolSyncProfileCore:{config:x=>({endpoint:x.settings.syncUrl,schoolId:x.settings.schoolCode,token:x.settings.syncToken}),registered:x=>x.v12?.tenant?.registered===true},
  SchoolSetupCore:{manager:u=>!!u&&u.role==='admin'&&u.active!==false,registered:x=>x.v12?.tenant?.registered===true,pendingRegistration:()=>false},
  SchoolAutoSync:{state:()=>({running:false,paused:false}),pause(){},resume(){},saveLocal370:async data=>{grantWrites.push(JSON.stringify(data));return true;}},
  SchoolOfflineData:{committed:async()=>true},SchoolSyncAck317:{},navigator:{onLine:true},addEventListener(){},
  localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
  confirm:()=>true,prompt:()=>null,location:{href:''},toast(){},saveDb:()=>{writes.push({database:w.db,json:JSON.stringify(w.db)});return true;},
  SchoolDeviceRevocations326:{enqueue:async(...args)=>{counts.enqueue++;return enqueue(...args);},flush:async()=>{counts.flush++;return flush();}}
 };
 const d={readyState:'loading',getElementById:id=>elements.get(id)||null,querySelectorAll:()=>[],querySelector:()=>null,addEventListener:(name,fn)=>events.push({name,fn})};
 const context=vm.createContext({window:w,document:d,localStorage:w.localStorage,setTimeout:()=>0,clearTimeout(){},TextEncoder,TextDecoder,URL,console});
 vm.runInContext(sources.center,context,{filename:'school-sync-center.js'});
 vm.runInContext(sources.reliable,context,{filename:'reliable-sync.js'});
 w.SchoolSchoolSetup={setStatus:w.SchoolSyncCenter.setStatus};
 // These two device actions are delegated directly by the real admin/operation
 // coordinators. Their actual Reliable browser path is used here, not a stubbed
 // SchoolSyncActions implementation or a native-host generation assertion.
 w.v1392SyncRequest=(action,payload)=>{const c=w.SchoolSyncCenter.config();return w.SchoolReliableSync.request(c.endpoint,{...w.SchoolSyncCenter.auth(),...payload,action,schoolId:c.schoolId,token:c.token,installationId:w.__schoolNativeInstallationId},async(endpoint,packet)=>{requests.push({endpoint,action:packet.action,schoolId:packet.schoolId});if(packet.action==='health')return{ok:true,resumableSync:0};return handler(packet);});};
 vm.runInContext(sources.actions,context,{filename:'school-sync-actions.js'});
 const click=events.at(-1).fn;
 const switchSession=(mode='school')=>{
  if(mode==='school'){w.db=makeDb('B');w.currentUser={id:'ADM479-B',username:'manager479-b',role:'admin',active:true};w.__workspaceEpoch='SESSION479-B';}
  else if(mode==='same-id-user')w.currentUser={...w.currentUser};
  else if(mode==='epoch')w.__workspaceEpoch='SESSION479-B';
  else if(mode==='document')w.__schoolUiGeneration313='DOCUMENT479-B';
  else if(mode==='installation')w.__schoolNativeInstallationId='SYNTHETIC-BROWSER-DEVICE479-B';
  else if(mode==='password')w.__v113SessionPassword='Synthetic-Password-479-B';
  else if(mode==='token')w.db.settings.syncToken='synthetic-token479-replaced';
  else if(mode==='disabled')w.currentUser.active=false;
  else if(mode==='school-id')w.db.settings.schoolCode='SCH-SYNTHETIC479-B';
  else if(mode==='branch')w.currentUser.branchId='BRANCH479-B';
  else throw Error('Unknown synthetic session change');
  for(const [id,element]of elements){if(id==='ssuBindingRows')element.innerHTML='Replacement rows';else element.textContent='Replacement status';}
 };
 return{w,d,db,user,button,requests,writes,grantWrites,counts,elements,api:w.SchoolSyncCenter,switchSession,
  reply:fn=>{handler=fn;},enqueue:fn=>{enqueue=fn;},flush:fn=>{flush=fn;},
  unbind:()=>click({target:{closest:selector=>selector==='[data-ssu-unbind]'?button:null},preventDefault(){}}),
  status:()=>elements.get('schoolSetupStatus').textContent,rows:()=>elements.get('ssuBindingRows').innerHTML,
  count:action=>requests.filter(x=>x.action===action).length};
}
for(const mode of ['school','same-id-user','epoch','document','installation','password','token','disabled','school-id','branch'])test('device policy cannot save an old response after '+mode+' changes',async()=>{
 const h=fixture(),reply=deferred();h.reply(packet=>{assert.equal(packet.action,'security_settings');return reply.promise;});
 const work=h.api.run('binding-policy');await until(()=>h.count('security_settings')===1);h.switchSession(mode);const exact=JSON.stringify(h.w.db);
 reply.resolve(policyAck());assert.equal(await work,false);assert.equal(h.writes.length,0);assert.equal(JSON.stringify(h.w.db),exact);
 assert.equal(h.status(),'Replacement status');assert.equal(h.rows(),'Replacement rows');assert.equal(h.count('security_settings'),1);
});
test('a current-session policy ACK saves once and preserves the outbox originals',async()=>{
 const h=fixture(),originals=JSON.stringify(h.db._localSyncAck317);assert.equal(await h.api.run('binding-policy'),true);
 assert.equal(h.writes.length,1);assert.equal(h.writes[0].database,h.db);assert.equal(h.db.settings.deviceBindingEnabled,true);assert.equal(h.db.settings.loginOtpEnabled,false);
 assert.equal(JSON.stringify(h.db._localSyncAck317),originals);assert.match(h.status(),/فُعّل ربط أول جهاز/);
});
test('an invalid current-session policy ACK remains visible without saving',async()=>{
 const h=fixture();h.reply(async()=>({ok:true,deviceBindingEnabled:false,loginOtpEnabled:false}));assert.equal(await h.api.run('binding-policy'),false);
 assert.equal(h.writes.length,0);assert.equal(h.db.settings.deviceBindingEnabled,false);assert.match(h.status(),/لم يؤكد الخادم سياسة ربط الجهاز/);
});
test('cancelling the policy confirmation sends no request and saves nothing',async()=>{
 const h=fixture();h.w.confirm=()=>false;assert.equal(await h.api.run('binding-policy'),false);assert.equal(h.requests.length,0);assert.equal(h.writes.length,0);
});
test('actual Reliable manager-grant renewal still completes the same policy action',async()=>{
 const h=fixture(),credential='MG375-'+'b'.repeat(64);let first=true;
 h.reply(async packet=>{if(packet.action==='account_login')return{ok:true,schoolId:h.db.settings.schoolCode,user:{...h.user},managerCredential375Version:1,accountAuthenticated:true,adminKeyVerified:true,syncAuthorized:true,authorizationOnly:true,managerCredential375:credential};
  assert.equal(packet.action,'security_settings');if(first){first=false;throw Object.assign(Error('Synthetic grant renewal required'),{code:'SCHOOL_ADMIN_KEY_REQUIRED'});}assert.equal(packet.managerCredential375,credential);return policyAck();});
 assert.equal(await h.api.run('binding-policy'),true);assert.deepEqual(h.requests.map(x=>x.action),['security_settings','account_login','security_settings']);
 assert.equal(h.grantWrites.length,1);assert.equal(h.writes.length,1);assert.equal(h.db.settings.managerCredential375.credential,credential);assert.equal(h.w.currentUser,h.user);
});
for(const mode of ['school','same-id-user','epoch','document'])test('a binding list cannot render into the '+mode+' replacement session',async()=>{
 const h=fixture(),reply=deferred();h.reply(packet=>{assert.equal(packet.action,'device_binding_status');return reply.promise;});
 const work=h.api.run('bindings');await until(()=>h.count('device_binding_status')===1);h.switchSession(mode);const exact=JSON.stringify(h.w.db);
 reply.resolve(bindingAck());assert.equal(await work,false);assert.equal(h.rows(),'Replacement rows');assert.equal(h.status(),'Replacement status');assert.equal(h.writes.length,0);assert.equal(JSON.stringify(h.w.db),exact);
});
test('a current binding list renders its account and keeps escaping the label',async()=>{
 const h=fixture();h.reply(async()=>({ok:true,bindings:[{userId:'USR479-A',name:'<Synthetic A>',username:'synthetic-account-a',limited:true,bound:true}]}));
 assert.equal((await h.api.run('bindings')).ok,true);assert.match(h.rows(),/&lt;Synthetic A&gt;/);assert.match(h.rows(),/data-ssu-unbind="USR479-A"/);assert.match(h.status(),/حُمّلت حالة 1 حساب/);assert.equal(h.writes.length,0);
});
test('offline binding inspection still shows local accounts without a network call',async()=>{
 const h=fixture();h.w.navigator.onLine=false;const result=await h.api.run('bindings');assert.equal(result.bindings.length,1);assert.equal(result.bindings[0].localOnly,true);
 assert.equal(h.requests.length,0);assert.match(h.rows(),/synthetic-account-a/);assert.match(h.status(),/عرض الحسابات المحلية/);
});
for(const phase of ['enqueue','flush','bindings'])test('unbind stops follow-up work when the school changes during '+phase,async()=>{
 const h=fixture(),gate=deferred(),command={commandId:'CMD479-A',status:'Pending'};
 h.enqueue(()=>phase==='enqueue'?gate.promise:command);h.flush(()=>phase==='flush'?gate.promise:true);h.reply(()=>phase==='bindings'?gate.promise:bindingAck());
 const work=h.unbind();await until(()=>phase==='enqueue'?h.counts.enqueue===1:phase==='flush'?h.counts.flush===1:h.count('device_binding_status')===1);
 h.switchSession();const exact=JSON.stringify(h.w.db);gate.resolve(phase==='enqueue'?command:phase==='bindings'?bindingAck():true);await work;
 assert.equal(h.status(),'Replacement status');assert.equal(h.rows(),'Replacement rows');assert.equal(h.button.disabled,true);assert.equal(JSON.stringify(h.w.db),exact);
 assert.equal(h.counts.enqueue,1);assert.equal(h.counts.flush,phase==='enqueue'?0:1);assert.equal(h.count('device_binding_status'),phase==='bindings'?1:0);assert.equal(command.status,'Pending');assert.equal(h.writes.length,0);
});
for(const phase of ['enqueue','flush'])test('a late unbind '+phase+' failure cannot alter replacement status or buttons',async()=>{
 const h=fixture(),gate=deferred();h.enqueue(()=>phase==='enqueue'?gate.promise:{commandId:'CMD479-A',status:'Pending'});h.flush(()=>gate.promise);
 const work=h.unbind();await until(()=>phase==='enqueue'?h.counts.enqueue===1:h.counts.flush===1);h.switchSession();gate.reject(Error('Previous school failure479'));await work;
 assert.equal(h.status(),'Replacement status');assert.equal(h.rows(),'Replacement rows');assert.equal(h.button.disabled,true);assert.equal(h.count('device_binding_status'),0);assert.equal(h.writes.length,0);
});
test('a current-session unbind ACK refreshes the list and releases its button',async()=>{
 const h=fixture();await h.unbind();assert.equal(h.counts.enqueue,1);assert.equal(h.counts.flush,1);assert.equal(h.count('device_binding_status'),1);
 assert.equal(h.button.disabled,false);assert.match(h.rows(),/synthetic-account-a/);assert.match(h.status(),/أكد الخادم فك الارتباط/);assert.equal(h.writes.length,0);
});
test('a current-session offline unbind keeps its pending command and explains the ACK wait',async()=>{
 const h=fixture(),command={commandId:'CMD479-A',status:'Pending'};h.w.navigator.onLine=false;h.enqueue(async()=>command);h.flush(async()=>false);
 await h.unbind();assert.equal(command.status,'Pending');assert.equal(h.counts.enqueue,1);assert.equal(h.counts.flush,1);assert.equal(h.requests.length,0);
 assert.equal(h.button.disabled,false);assert.match(h.status(),/حُفظ طلب فك الارتباط/);assert.match(h.rows(),/synthetic-account-a/);
});
test('cancelling unbind does not enqueue or flush and releases its button',async()=>{
 const h=fixture();h.w.confirm=()=>false;await h.unbind();assert.equal(h.counts.enqueue,0);assert.equal(h.counts.flush,0);assert.equal(h.requests.length,0);assert.equal(h.button.disabled,false);
});
test('a current-session unbind failure remains visible and permits another attempt',async()=>{
 const h=fixture();h.enqueue(async()=>{throw Error('Current synthetic revocation failure');});await h.unbind();assert.equal(h.button.disabled,false);assert.equal(h.status(),'Current synthetic revocation failure');
 h.enqueue(async()=>({commandId:'CMD479-RETRY',status:'Acknowledged'}));await h.unbind();assert.equal(h.button.disabled,false);assert.match(h.status(),/أكد الخادم فك الارتباط/);assert.equal(h.counts.enqueue,2);
});
