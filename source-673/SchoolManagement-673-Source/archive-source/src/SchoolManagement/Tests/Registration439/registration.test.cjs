'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const P=require(path.join(raw,'sync-profile-core.js')),C=require(path.join(raw,'school-setup-core.js'));
const profile={version:1,schoolId:'SCH-QAREVIEW',authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.50.1:7443/api/sync',cloudEndpoint:'',certificateSha256:'b'.repeat(64),mode:'local-relay'};
function harness(){
 const calls=[],fields={},store=new Map(),owner={id:'A1',username:'testowner',role:'admin',active:true,isFullAdmin:true,passwordChangedAt:'2026-10-25T00:00:00Z',passwordHash:'synthetic-hash'};
 const db={settings:{schoolName:'Synthetic review school',schoolCode:profile.schoolId,syncToken:'synthetic-test-security-key'},users:[owner],students:[],invoices:[],v12:{tenant:{schoolId:profile.schoolId,registered:false,revision:0}}};
 const document={readyState:'loading',getElementById:id=>fields[id]||null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){}};
 const w={db,currentUser:owner,crypto:webcrypto,__schoolNativeHost:true,__schoolNativeInstallationId:'SYNTHETIC-DEVICE-439',__v113SessionPassword:'Synthetic439Password',SchoolSyncProfileCore:P,SchoolSetupCore:C,SchoolConnectionCore:require(path.join(raw,'school-connection-core.js')),SchoolHybridCore435:require(path.join(raw,'hybrid-school435-core.js')),SchoolEntryIsolation:{demo:false},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},saveDb:()=>{calls.push('save');return true;},SchoolOfflineData:{committed:async()=>calls.push('commit'),downloaded:async()=>calls.push('downloaded')},SchoolAutoSync:{pause:()=>calls.push('pause'),rememberLogin:()=>calls.push('baseline'),resumePolling:()=>calls.push('resume')},SchoolWorkspaceEntry:{completeOfficial:async()=>calls.push('official')},confirm:()=>true,toast:()=>{},console};
 w.SchoolSyncCenter={config:()=>P.config(db),auth:()=>({password:w.__v113SessionPassword}),show:()=>{},setStatus:(kind,value)=>calls.push({kind,value})};
 const ctx={window:w,document,localStorage:w.localStorage,URL,Uint8Array,TextEncoder,TextDecoder,setTimeout:()=>0,clearTimeout(){},console};
 const load=name=>vm.runInNewContext(fs.readFileSync(path.join(raw,name),'utf8'),ctx,{filename:name});
 load('hybrid-school435.js');return{w,db,calls,fields,load,document};
}
test('review after successful pairing/test preserves all saved connection and validation fields',async()=>{
 const h=harness();await h.w.SchoolHybrid435.localWorkspace();
 P.apply(h.db,{endpoint:profile.localEndpoint,schoolId:profile.schoolId,token:h.db.settings.syncToken},false);
 Object.assign(h.db.settings,{hybridLink435:profile,syncValidatedAt:'2026-10-25T00:00:00Z',syncValidatedEndpoint:profile.localEndpoint});
 const before=JSON.stringify(h.db),writes=h.calls.length;
 await h.w.SchoolHybrid435.localWorkspace();await h.w.SchoolHybrid435.localWorkspace();
 assert.equal(JSON.stringify(h.db),before);assert.equal(h.calls.length,writes);
});
test('local creation, pairing, health test, review and normal registration reach verified Ready',async()=>{
 const h=harness();await h.w.SchoolHybrid435.localWorkspace();
 P.apply(h.db,{endpoint:profile.localEndpoint,schoolId:profile.schoolId,token:h.db.settings.syncToken},false);
 Object.assign(h.db.settings,{hybridLink435:profile,syncValidatedAt:'2026-10-25T00:00:00Z',syncValidatedEndpoint:profile.localEndpoint});
 await h.w.SchoolHybrid435.localWorkspace();
 const actions=[];h.w.v1392WebPost=async(endpoint,body)=>{assert.equal(endpoint,profile.localEndpoint);actions.push(body.action);if(body.action==='ping')throw Object.assign(Error('Missing synthetic school'),{code:'SCHOOL_NOT_REGISTERED'});if(body.action==='register_school'){assert.equal(body.schoolId,profile.schoolId);assert.equal(body.database.settings.hybridLink435,undefined);assert.equal(body.database.settings.localWorkspace435,undefined);return{ok:true,schoolId:profile.schoolId,revision:0};}if(body.action==='security_settings')return{ok:true,loginOtpEnabled:false,deviceBindingEnabled:true};throw Error(body.action);};
 h.w.SchoolServer={login:async()=>({ok:true,schoolId:profile.schoolId,revision:0,database:structuredClone(h.db)})};
 h.load('school-setup.js');assert.equal(await h.w.SchoolSchoolSetup.register(),true);
 assert.deepEqual(actions,['ping','register_school','security_settings']);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');assert.equal(h.db.v12.tenant.registered,true);assert.equal(h.db.settings.localSetupPending,false);assert(h.calls.includes('downloaded'));assert(h.calls.includes('baseline'));
});
test('a registration error opens its result immediately and uses textContent',()=>{
 const h=harness(),fold={open:false},status={textContent:'',closest:selector=>selector.includes('results')?fold:null};h.fields['ssuStatus-register']=status;
 h.load('school-sync-center.js');h.w.SchoolSyncCenter.setStatus('register','Synthetic rejection <unsafe>');
 assert.equal(status.textContent,'Synthetic rejection <unsafe>');assert.equal(fold.open,true);
});
// Enabled only by the isolated PostgreSQL/API runner. It never targets a school host.
if(process.env.SCHOOL_QA437_HOME)test('actual setup and account authorization scripts register and verify against isolated PostgreSQL',async()=>{
 const root=path.resolve(__dirname,'../..'),fixture=path.resolve(process.env.SCHOOL_QA437_HOME);
 assert(fixture.startsWith(path.join(root,'artifacts','Network437','Integration-')));
 const crypto=require('node:crypto'),h=harness(),password='Synthetic439-'+crypto.randomBytes(16).toString('hex'),token=crypto.randomBytes(32).toString('hex');h.w.__v113SessionPassword=password;h.db.settings.syncToken=token;
 const owner=h.db.users[0],salt=crypto.randomBytes(16).toString('hex');Object.assign(owner,{name:'Synthetic owner',passwordSalt:salt,passwordHash:'PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',mustChangePassword:false});
 Object.assign(h.db,{years:[{id:'Y1',name:'Synthetic year',active:true,start:'2026-09-01',end:'2027-08-31'}],staff:[],classes:[],subjects:[],classSubjects:[],guardians:[]});Object.assign(h.db.settings,{academicYearId:'Y1',baseCurrency:'YER'});
 const actions=[];h.w.v1392WebPost=async(endpoint,body)=>{assert.equal(endpoint,profile.localEndpoint);actions.push(body.action);const response=await fetch('http://127.0.0.1:5353/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});const out=await response.json();if(!response.ok||out.ok===false)throw Object.assign(Error(out.message),{code:out.code,details:out});return out;};
 await h.w.SchoolHybrid435.localWorkspace();P.apply(h.db,{endpoint:profile.localEndpoint,schoolId:profile.schoolId,token},false);h.db.settings.hybridLink435=profile;
 const health=await h.w.v1392WebPost(profile.localEndpoint,{action:'health'});assert.equal(health.schoolRegistrationEnabled,true);Object.assign(h.db.settings,{syncValidatedAt:new Date().toISOString(),syncValidatedEndpoint:profile.localEndpoint});
 await h.w.SchoolHybrid435.localWorkspace();
 // Simulate the owner entering the school key in the existing authorization form.
 // All authorization requests and validation use the real production scripts/API.
 let ownerFormSubmitted=false;
 h.document.createElement=()=>{const nodes=new Map();return {remove(){},addEventListener(){},querySelectorAll:()=>[],querySelector(selector){if(!nodes.has(selector))nodes.set(selector,{value:'',focus(){},addEventListener(name,handler){this[name]=handler;}});return nodes.get(selector);}};};h.document.documentElement={classList:{add(){},remove(){}}};
 h.document.body={appendChild(page){queueMicrotask(async()=>{page.querySelector('#aalSecurityKey').value=token;ownerFormSubmitted=true;await page.querySelector('form').submit({preventDefault(){}});});}};
 h.load('admin-school-link.js');h.load('school-server.js');h.load('school-setup.js');
 assert.equal(await h.w.SchoolSchoolSetup.register(),true);assert.equal(ownerFormSubmitted,true);assert.equal(h.db.settings.setupRegistration323.phase,'Ready');assert.equal(h.db.v12.tenant.registered,true);assert.equal(h.db.settings.setupRegistration323.verified,true);assert.equal(actions.filter(x=>x==='register_school').length,1);assert(actions.filter(x=>x==='account_login').length>=3);
 const route=await h.w.v1392WebPost(profile.localEndpoint,{action:'account_route',schoolId:profile.schoolId});assert.equal(route.schoolId,profile.schoolId);
});
