'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(process.env.ADMIN_LINK499_SOURCE||path.join(__dirname,'../../Resources/Raw/admin-school-link.js'),'utf8');
const schoolId='SCH-AAAAAA',endpoint='https://school.fixture.invalid/api/sync',installation='APP-SYNTHETIC-KEY499',credential='MG375-'+'a'.repeat(64);
const user={id:'ADMIN499',username:'manager',role:'admin',active:true};
function harness(local=false){
 const pages=[],calls=[];
 function element(){const nodes=new Map();return {hidden:false,value:'',isConnected:true,events:{},classList:{add(){},remove(){}},focus(){},select(){},remove(){this.removed=true;},querySelector(s){if(!nodes.has(s))nodes.set(s,element());return nodes.get(s);},querySelectorAll(s){return s==='input'?[this.querySelector('#aalSchoolCode'),this.querySelector('#aalSecurityKey')]:[];},addEventListener(n,fn){this.events[n]=fn;}};}
 const progressListeners=new Map();
 const document={addEventListener(type,fn){progressListeners.set(type,fn);},removeEventListener(type,fn){if(progressListeners.get(type)===fn)progressListeners.delete(type);},activeElement:null,createElement:element,documentElement:element(),body:{appendChild:e=>pages.push(e)},getElementById:()=>null};
 const db={settings:{schoolCode:schoolId},users:local?[{...user}]:[],v12:{tenant:{schoolId,revision:9}},_localSyncAck317:{operations:[{operationId:'KEEP-499',payloadHash:'original',status:'Pending'}]}};
 if(local)db.settings.managerCredential375={endpoint,schoolId,installationId:installation,userId:user.id,username:user.username,credential};
 const w={db,__schoolNativeInstallationId:installation,SchoolAutoSync:{pause(){}},SchoolSyncProvider412:{kind:()=> 'api'},SchoolSyncProfileCore:{config:()=>({endpoint,schoolId})}};
 vm.runInNewContext(source,{window:w,document,setTimeout,clearTimeout,setInterval,clearInterval,localStorage:{getItem:()=>null,setItem(){}}});
 const body={action:'account_login',schoolId,username:user.username,password:'synthetic-password',installationId:installation,passwordOnlyLogin461Version:1,managerFirstDeviceKey499Version:1};
 const approved={ok:true,schoolId,user,accountAuthenticated:true,adminKeyVerified:true,syncAuthorized:true,scoped:false,passwordOnlyLogin461Version:1,managerFirstDeviceKey499Version:1,managerCredential375Version:1,managerCredential375:credential,revision:9};
 const send=async q=>{calls.push(structuredClone(q));if(!q.token&&q.managerCredential375!==credential)return {ok:true,schoolId,user,accountAuthenticated:true,syncAuthorized:false,access:'admin-account-only',managerFirstDeviceKey499Version:1};if(q.token&&q.token!=='synthetic-school-security-key499')throw Object.assign(Error('bad key'),{code:'SCHOOL_ADMIN_KEY_INVALID'});return {...approved,...q.authorizationOnly?{authorizationOnly:true}:{database:{settings:{schoolCode:schoolId},users:[{...user}],v12:{tenant:{schoolId,revision:9}}}}};};
 return {w,body,pages,calls,approved,send,progressListeners,login:()=>w.SchoolAdminSchoolLink.login(endpoint,body,send,{endpoint,schoolId})};
}
test('first manager login opens security-key form, verifies key, then downloads',async()=>{
 const h=harness(),pending=h.login();await new Promise(setImmediate);assert.equal(h.pages.length,1);assert.equal(h.calls.length,1);assert.equal(h.calls[0].token,'');
 const page=h.pages[0];page.querySelector('#aalSecurityKey').value='synthetic-school-security-key499';await page.querySelector('form').events.submit({preventDefault(){}});const result=await pending;
 assert.equal(h.calls.length,3);assert.equal(h.calls[1].verifySchoolKey425,true);assert.equal(h.calls[1].authorizationOnly,true);assert.equal(h.calls[2].authorizationOnly,false);assert.equal(result.verifiedSchoolKey425.schoolId,schoolId);assert.equal(page.removed,true);assert.equal(h.progressListeners.has('school-sync-state'),false);
});
test('returning manager sends installation grant and preserves every local pending byte',async()=>{
 const h=harness(true),original=JSON.stringify(h.w.db._localSyncAck317),db=h.w.db;const result=await h.login();assert.equal(h.pages.length,0);assert.equal(h.calls.length,1);assert.equal(h.calls[0].managerCredential375,credential);assert.equal(h.calls[0].token,'');assert.equal(result.database,db);assert.equal(JSON.stringify(db._localSyncAck317),original);
});
test('509 school identity is immutable and cancel closes without another request',async()=>{
 const h=harness(),pending=h.login().then(()=>{throw Error('Unexpected login');},e=>e);await new Promise(setImmediate);const page=h.pages[0];assert.equal(page.innerHTML.includes('id="aalSchoolCode"'),false);assert.equal(page.querySelector('#aalShortSchoolCode').textContent,schoolId);h.w.SchoolAdminSchoolLink.logout();assert.equal((await pending).code,'ADMIN_LINK_CANCELLED');assert.equal(h.calls.length,1);
});
test('old server cannot silently skip first-device key verification',async()=>{
 const h=harness(),reply={...h.approved,database:{users:[user]}};delete reply.managerFirstDeviceKey499Version;await assert.rejects(h.w.SchoolAdminSchoolLink.login(endpoint,h.body,async()=>reply,{endpoint,schoolId}),{code:'ADMIN_KEY_SERVER_UPDATE_REQUIRED'});
});
for(const address of ['https://school.fixture.invalid/api/sync','https://abcdefghijklmnopqrst.supabase.co/functions/v1/school-sync','https://school.fixture.invalid/School_Sync_API.php'])test('login negotiates device-key capability only with its selected API provider: '+address,async()=>{
 const calls=[],w={db:{settings:{}},currentUser:null,__workspaceEpoch:'synthetic499',SchoolSyncProvider412:require('../../Resources/Raw/sync-provider-core412.js'),SchoolSyncProfileCore:{schoolCode:x=>x},SchoolConnectionCore:{endpoint:x=>x},SchoolHybrid435:{prepareLogin:async()=>({schoolId,endpoint:address})},v1392WebPost:async(ep,body)=>{calls.push({ep,body});return {ok:true,schoolId,user,database:{settings:{schoolCode:schoolId},users:[user],v12:{tenant:{schoolId}}}};}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../../Resources/Raw/school-server.js'),'utf8'),{window:w,URL});
 await w.SchoolServer.login(user.username,'synthetic-password',{schoolId,endpoint:address},installation);
 assert.equal(calls.length,1);assert.equal(calls[0].ep,address);assert.equal(calls[0].body.managerFirstDeviceKey499Version,w.SchoolSyncProvider412.kind(address)==='api'?1:undefined);
});

test('approved Windows owner reuses scoped setup key without second dialog',async()=>{
 const h=harness();let checked=0;
 h.w.SchoolSchoolSetup={firstOwnerKey568:(ep,id,name,device,actorId)=>{checked++;assert.deepEqual([ep,id,name,device,actorId],[endpoint,schoolId,user.username,installation,user.id]);return 'synthetic-school-security-key499';}};
 const result=await h.login();assert.equal(checked,1);assert.equal(h.pages.length,0);assert.equal(h.calls.length,2);assert.equal(h.calls[0].token,'');assert.equal(h.calls[1].verifySchoolKey425,true);assert.equal(result.verifiedSchoolKey425.schoolId,schoolId);
});
test('expired or mismatched setup proof does not bypass ordinary device verification',async()=>{
 const h=harness();h.w.SchoolSchoolSetup={firstOwnerKey568:()=>''};const pending=h.login().catch(e=>e);await new Promise(setImmediate);assert.equal(h.pages.length,1);assert.equal(h.calls.length,1);h.w.SchoolAdminSchoolLink.logout();assert.equal((await pending).code,'ADMIN_LINK_CANCELLED');
});
test('interactive first school-key login keeps the read-only home through local adoption',async()=>{
 const h=harness();h.w.SchoolLogin={isBusy:()=>true};
 const pending=h.login();await new Promise(setImmediate);
 const page=h.pages[0];page.querySelector('#aalSecurityKey').value='synthetic-school-security-key499';
 await page.querySelector('form').events.submit({preventDefault(){}});
 assert((await pending).verifiedSchoolKey425);assert(!page.removed);assert.equal(h.w.SchoolAdminSchoolLink.state().phase,'loading');
 h.w.SchoolAdminSchoolLink.finishPresentation731(true);
 assert(page.removed);assert(h.w.SchoolAdminSchoolLink.state().syncAuthorized);
});
