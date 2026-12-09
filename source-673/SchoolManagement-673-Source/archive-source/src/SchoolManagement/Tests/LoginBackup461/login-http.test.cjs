'use strict';
const assert=require('assert/strict'),fs=require('fs'),path=require('path'),crypto=require('crypto'),vm=require('vm'),cp=require('child_process');
const root=path.resolve(__dirname,'../..'),api='http://127.0.0.1:51461',results=[];
const id='SCH-LOGIN'+crypto.randomBytes(4).toString('hex').toUpperCase().replace(/0/g,'A').replace(/1/g,'B');
const school2=id+'C',token='SYNTHETIC-461-SCHOOL-TOKEN',password='Synthetic-461-Password',teacherPassword='Synthetic-461-Teacher';
function check(ok,label){assert(ok,label);results.push(label);console.log('PASS '+label);}
async function post(body,route='/api/sync'){const r=await fetch(api+route,{method:'POST',headers:{'Content-Type':'application/json',...(route.includes('native-import')?{'X-Bootstrap-Key':'SYNTHETIC-461-BOOTSTRAP-ONLY'}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});return {status:r.status,...await r.json()};}
function seed(school,adminPassword=password){return {format:'school-ack317-export337',meta:{schoolId:school,revision:1,tokenHash:crypto.createHash('sha256').update(token).digest('hex')},database:{settings:{schoolCode:school,schoolName:'Synthetic login fixture',academicYearId:'Y-461',workspaceOfficialAuthenticated:true},users:[{id:'admin461',username:'qaadmin',password:adminPassword,role:'admin',isFullAdmin:true,active:true},{id:'teacher461',username:'qateacher',password:teacherPassword,role:'teacher',staffId:'staff461',active:true}],staff:[{id:'staff461',name:'Synthetic teacher',active:true}],students:[],classes:[],v12:{tenant:{schoolId:school,registered:true,revision:1},years:[{id:'Y-461',start:'2026-01-01',end:'2026-12-31',active:true}],notifications:[]}},operations:[],transactions:[],parts:[],changes:[],devices:{},deviceCommands:[]};}
function auth(device='A',teacher=false){return {schoolId:id,username:teacher?'qateacher':'qaadmin',password:teacher?teacherPassword:password,installationId:'SYNTHETIC-LOGIN461-DEVICE-'+device,deviceId:'SYNTHETIC-LOGIN461-DEVICE-'+device,managerCredential375Version:1,passwordOnlyLogin461Version:1};}
async function login(device='A',teacher=false,extra={}){return post({action:'account_login',...auth(device,teacher),...extra});}
function sql(command){const r=cp.spawnSync(path.join(root,'Dependencies/PostgreSQL/bin/psql.exe'),['-h','127.0.0.1','-p','55461','-U','qa461','-d','school_fixture461','-v','ON_ERROR_STOP=1','-c',command],{encoding:'utf8',windowsHide:true,timeout:10000});if(r.status!==0)throw Error('Synthetic fixture SQL failed: '+r.stderr);}
(async()=>{
check((await post(seed(id),'/api/internal/native-import')).roundtripVerified,'isolated synthetic school imported with full round-trip');
check((await post(seed(school2,'Different-Synthetic-Password'),'/api/internal/native-import')).roundtripVerified,'second synthetic school remains independent');
const a=await login();check(a.ok&&a.database&&a.syncAuthorized&&a.passwordOnlyLogin461Version===1&&/^MG375-[a-f0-9]{64}$/.test(a.managerCredential375),'new administrator downloads local snapshot using only school/username/password');
const wrong=await login('B',false,{password:'wrong',token});check(wrong.status===403&&wrong.code==='LOGIN_FAILED'&&!wrong.database&&!wrong.managerCredential375,'wrong password cannot issue a grant even with a school token');
const b=await login('B');check(b.ok&&b.managerCredential375!==a.managerCredential375,'each administrator installation receives its own credential-bound grant');
check((await post({action:'ping',...auth('B'),managerCredential375:a.managerCredential375})).code==='SCHOOL_TOKEN_INVALID','copied administrator grant fails on another installation');
check((await post({action:'ping',...auth('A'),managerCredential375:a.managerCredential375})).ok,'correct installation grant authorizes subsequent authenticated synchronization');
check((await post({action:'ping',...auth('C')})).code==='SCHOOL_TOKEN_INVALID','password-only flag cannot authorize a non-login sync request');
check((await login('C',false,{installationId:''})).code==='INSTALLATION_ID_REQUIRED','missing installation cannot receive a grant');
check((await login('C',false,{schoolId:school2})).code==='LOGIN_FAILED','credentials cannot cross school boundaries');
check((await post({action:'ping',...auth('A'),schoolId:school2,password:'Different-Synthetic-Password',managerCredential375:a.managerCredential375})).code==='SCHOOL_TOKEN_INVALID','grant cannot cross schools even with valid credentials there');
const legacy=await login('C',false,{passwordOnlyLogin461Version:0});check(legacy.ok&&legacy.access==='admin-account-only'&&!legacy.database,'legacy clients retain their explicit older authorization contract');
const t=await login('TEACH-A',true,{role:'admin',isFullAdmin:true,user:{role:'admin'}});check(t.ok&&t.scoped===true&&t.user.role==='teacher'&&!t.managerCredential375,'request role claims cannot impersonate an administrator');
for(const suffix of ['TEACH-B','TEACH-C','TEACH-D']){const out=await login(suffix,true);check(out.ok&&out.deviceBinding.requiresDeviceApproval===false,'password-authenticated '+suffix+' can log in without manual approval');}
check((await login('TEACH-BAD',true,{password:'wrong'})).code==='LOGIN_FAILED','new-device policy never bypasses teacher password authentication');
const sub=await post({action:'notifications_subscribe',...auth('TEACH-A',true)});
check(sub.ok&&sub.notificationSession?.token,'notification subscription still authenticates its own installation');
const poll={action:'notifications_poll',schoolId:id,userId:'teacher461',notificationToken:sub.notificationSession.token,installationId:auth('TEACH-A',true).installationId};
check((await post({...poll,installationId:auth('TEACH-B',true).installationId})).code==='NOTIFICATION_SESSION_REVOKED','copied notification token is rejected on another device');
check((await post(poll)).ok,'original notification session remains usable after other devices log in');
sql("UPDATE native_devices SET binding_payload=jsonb_set(binding_payload,'{additionalDevices,2,active}','false') WHERE school_id='"+id+"' AND user_id='teacher461'");
check((await login('TEACH-D',true)).code==='ACCOUNT_DEVICE_REVOKED','explicitly revoked device is not silently reauthorized');
sql("UPDATE school_accounts SET payload=jsonb_set(payload,'{sessionVersion}','\"synthetic-revocation461\"') WHERE school_id='"+id+"' AND user_id='admin461'");
check((await post({action:'ping',...auth('A'),managerCredential375:a.managerCredential375})).code==='SCHOOL_TOKEN_INVALID','credential generation change invalidates older grants');
const refreshed=await login('A');check(refreshed.ok&&refreshed.managerCredential375!==a.managerCredential375,'fresh correct login renews its own revoked credential generation');
const noDom={createElement(){throw Error('Unexpected fourth credential/approval UI');}};
const window={db:null,__schoolNativeInstallationId:auth('VM').installationId,SchoolEntryIsolation:{demo:false},localStorage:{getItem(){return null},setItem(){}},SchoolSyncProfileCore:{config(){return{}}}};
const context={window,document:noDom,localStorage:window.localStorage,setTimeout,clearTimeout,console};vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/admin-school-link.js'),'utf8'),context);
const actual=await window.SchoolAdminSchoolLink.login(api+'/api/sync',{action:'account_login',...auth('VM')},async req=>{const r=await post(req);if(!r.ok)throw Object.assign(Error(r.message),{code:r.code});return r;},{schoolId:id,endpoint:api+'/api/sync'});
check(actual.database&&window.SchoolAdminSchoolLink.state().syncAuthorized,'actual browser login module completes against real API without opening fourth-step UI');
await assert.rejects(window.SchoolAdminSchoolLink.login(api+'/api/sync',{action:'account_login',...auth('OLD')},async()=>legacy,{schoolId:id,endpoint:api+'/api/sync'}),e=>e.code==='PASSWORD_LOGIN_SERVER_UPDATE_REQUIRED');
check(true,'older API is reported as needing update rather than displaying approval form');
sql("UPDATE school_accounts SET active=false WHERE school_id='"+id+"' AND user_id='teacher461'");
check((await login('TEACH-A',true)).code==='LOGIN_FAILED','disabled account remains denied');
check((await post(poll)).code==='NOTIFICATION_SESSION_REVOKED','disabled account revokes earlier notification session');
const report=path.join(root,'artifacts/SyncRepair461-20261027/login-http461-results.json');fs.writeFileSync(report,JSON.stringify({passed:results.length,checks:results,isolated:true},null,2));console.log('LOGIN_HTTP_461_PASS '+results.length);
})().catch(e=>{console.error(e.stack);process.exitCode=1});