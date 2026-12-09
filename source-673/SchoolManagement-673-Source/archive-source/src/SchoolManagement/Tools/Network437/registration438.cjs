'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),home=path.resolve(process.env.SCHOOL_QA437_HOME||'');
if(!home.startsWith(path.join(root,'artifacts','Network437','Integration-')))throw Error('Isolated fixture required');
const schoolId='SCH-QASETUP',password='Qa438-'+crypto.randomBytes(24).toString('hex'),token=crypto.randomBytes(32).toString('hex'),checks=[];
function check(ok,name){if(!ok)throw Error(name);checks.push(name);}
function account(id,username,role){const salt=crypto.randomBytes(16).toString('hex');return {id,username,role,name:'Synthetic '+role,active:true,passwordSalt:salt,passwordHash:'PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',passwordChangedAt:'2026-10-24T00:00:00Z',mustChangePassword:false,...(role==='admin'?{isFullAdmin:true}:{staffId:'STAFF1'})};}
async function request(body){const response=await fetch('http://127.0.0.1:5353/api/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});return {status:response.status,body:await response.json()};}
(async()=>{
 const health=await request({action:'health'});check(health.body.schoolRegistrationEnabled===true,'normal school registration is enabled');
 const before=await request({action:'account_route',schoolId});check(before.body.code==='SCHOOL_NOT_REGISTERED','new school does not exist before registration');
 const database={settings:{schoolCode:schoolId,schoolName:'Synthetic new school',academicYearId:'Y1',baseCurrency:'YER'},users:[account('A1','syntheticadmin','admin'),account('T1','syntheticteacher','teacher')],staff:[{id:'STAFF1',name:'Synthetic teacher',active:true,userId:'T1'}],years:[{id:'Y1',name:'Synthetic year',active:true,start:'2026-09-01',end:'2027-08-31'}],classes:[],students:[],subjects:[],classSubjects:[],guardians:[],invoices:[],v12:{tenant:{schoolId,registered:false,revision:0}}};
 const body={action:'register_school',schoolId,schoolName:database.settings.schoolName,token,username:'syntheticadmin',password,deviceId:'SETUP438-ADMIN-DEVICE',installationId:'SETUP438-ADMIN-DEVICE',database};
 const wrong=await request({...body,password:'Wrong438-Password'});check(wrong.body.code==='OWNER_LOGIN_FAILED','wrong manager password cannot register school');
 const stillMissing=await request({action:'account_route',schoolId});check(stillMissing.body.code==='SCHOOL_NOT_REGISTERED','failed owner verification leaves no school behind');
 const created=await request(body);check(created.status===200&&created.body.ok===true&&created.body.roundtripVerified===true,'new school registered through the normal API with verified storage');
 const route=await request({action:'account_route',schoolId});check(route.body.ok===true&&route.body.schoolId===schoolId,'registered school can be resolved for login');
 const changed=structuredClone(database);changed.settings.schoolName='Must never overwrite existing school';
 const repeated=await request({...body,database:changed});check(repeated.body.alreadyRegistered===true&&repeated.body.revision===created.body.revision,'registration retry reuses the same school and revision');
 const loginBody={action:'account_login',schoolId,username:'syntheticteacher',password,installationId:'SETUP438-TEACHER-DEVICE',deviceId:'SETUP438-TEACHER-DEVICE',responseMode:'compact'};
 const teacher=await request(loginBody);check(teacher.status===200&&teacher.body.user?.role==='teacher','teacher can log in to newly registered school without manager key');
 check(teacher.body.database?.settings?.schoolName==='Synthetic new school','retry did not overwrite existing school data');
 check(!JSON.stringify(teacher.body).includes(token),'teacher response contains no school security key');
 const secondLogin=await request(loginBody);check(secondLogin.status===200,'teacher can log in again on the same device');
 const badSchool=await request({...loginBody,schoolId:'SCH-QAMISSING'});check(badSchool.body.ok!==true,'a different school code is rejected');
 const financial=structuredClone(database);financial.settings.schoolCode='SCH-QAFINANCE';financial.v12.tenant.schoolId='SCH-QAFINANCE';financial.invoices=[{id:'I1',total:100}];
 const protectedImport=await request({...body,schoolId:'SCH-QAFINANCE',database:financial});check(protectedImport.body.code==='REGISTER_UNSUPPORTED_EXISTING_DOMAIN','existing financial history still requires its verified migration path');
 const result={ok:true,checks:checks.length,details:checks,usesSyntheticSchoolOnly:true};fs.writeFileSync(path.join(root,'artifacts/Setup438/registration-tests.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
})().catch(error=>{console.error(JSON.stringify({ok:false,message:error.message}));process.exitCode=1;});
