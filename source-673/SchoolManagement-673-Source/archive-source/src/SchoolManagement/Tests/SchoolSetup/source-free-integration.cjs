'use strict';
const fs=require('node:fs'),path=require('node:path'),https=require('node:https'),tls=require('node:tls'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const home=path.resolve(process.argv[2]);
assert(home.includes(path.join('artifacts','SchoolSetup','SourceFree')),'Isolated source-free fixture required');
const profile=JSON.parse(fs.readFileSync(path.join(home,'bridge/school-connection.public.json'))),url=new URL(profile.localEndpoint),ca=fs.readFileSync(path.join(home,'bridge/server-cert.pem'));
const schoolId=profile.schoolId,password='Qa1-'+crypto.randomBytes(24).toString('hex'),token=crypto.randomBytes(32).toString('hex'),checks=[];
function check(ok,name){assert(ok,name);checks.push(name);}
function request(body,pin=profile.certificateSha256){return new Promise((resolve,reject)=>{
 const raw=JSON.stringify(body),connect=new URL(url);connect.hostname='127.0.0.1';
 const req=https.request(connect,{method:'POST',ca,rejectUnauthorized:true,checkServerIdentity:(_host,c)=>tls.checkServerIdentity(url.hostname,c)||(crypto.createHash('sha256').update(c.raw).digest('hex')===pin?undefined:Error('Pin mismatch')),headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(60000)},res=>{let text='';res.on('data',b=>text+=b);res.on('end',()=>{try{resolve({status:res.statusCode,body:JSON.parse(text)})}catch(e){reject(e)}});});req.on('error',reject);req.end(raw);
});}
function user(id,username,role){const salt=crypto.randomBytes(16).toString('hex');return{id,username,role,name:'Synthetic '+role,active:true,passwordSalt:salt,passwordHash:'PBKDF2-SHA256$600000$'+crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',passwordVersion:1,passwordChangedAt:new Date().toISOString(),firstLoginCompletedAt:new Date().toISOString(),mustChangePassword:false,...(role==='admin'?{isFullAdmin:true}:{staffId:'STAFF1'})};}
(async()=>{
 check((await request({action:'health'})).body.schoolRegistrationEnabled===true,'HTTPS reaches published ASP.NET/PostgreSQL with registration enabled');
 await assert.rejects(request({action:'health'},'0'.repeat(64)));checks.push('wrong certificate pin is rejected');
 check((await request({action:'account_route',schoolId})).body.code==='SCHOOL_NOT_REGISTERED','fresh cluster contains no pre-existing school');
 const database={settings:{schoolCode:schoolId,schoolName:'Synthetic installer school',academicYearId:'Y1',baseCurrency:'YER'},users:[user('A1','syntheticadmin','admin'),user('T1','syntheticteacher','teacher')],staff:[{id:'STAFF1',name:'Synthetic teacher',active:true,userId:'T1'}],years:[{id:'Y1',name:'Synthetic year',active:true,start:'2026-09-01',end:'2027-08-31'}],classes:[{id:'C1',name:'Synthetic class',yearId:'Y1',active:true}],students:[{id:'S1',name:'Synthetic pupil',classId:'C1',active:true}],subjects:[{id:'SUB1',name:'Synthetic subject',active:true}],classSubjects:[{id:'A1',staffId:'STAFF1',subjectId:'SUB1',classId:'C1',yearId:'Y1',active:true}],enrollments:[{id:'E1',studentId:'S1',classId:'C1',yearId:'Y1',active:true,status:'active'}],guardians:[],invoices:[],v12:{tenant:{schoolId,registered:false,revision:0}}};
 const auth={schoolId,token,username:'syntheticadmin',password,deviceId:'SETUPQA-ADMIN-DEVICE',installationId:'SETUPQA-ADMIN-DEVICE'};
 const registration={...auth,action:'register_school',schoolName:database.settings.schoolName,database};
 const wrongOwner=await request({...registration,password:'Incorrect123-Synthetic'});
 check(wrongOwner.body.code==='OWNER_LOGIN_FAILED','manager credentials are required for registration: '+wrongOwner.body.code);
 const created=await request(registration);check(created.status===200&&created.body.roundtripVerified===true,'normal registration persists and reads back the new school');
 const retry=await request(registration);check(retry.body.alreadyRegistered===true&&retry.body.revision===created.body.revision,'registration retry preserves school and revision');
 const login={action:'account_login',schoolId,username:'syntheticteacher',password,installationId:'SETUPQA-TEACHER-DEVICE',deviceId:'SETUPQA-TEACHER-DEVICE',responseMode:'compact'};
 const teacher=await request(login);check(teacher.status===200&&teacher.body.user?.role==='teacher','newly registered teacher can log in');check(!JSON.stringify(teacher.body).includes(token),'teacher never receives manager security key');
 check((await request({...login,password:'Wrong password'})).body.code==='LOGIN_FAILED','wrong login is refused');
 check((await request({...login,schoolId:'SCH-QAOTHER'})).body.ok!==true,'gateway refuses a different school');
 const other=await request({...login,installationId:'SETUPQA-OTHER-DEVICE',deviceId:'SETUPQA-OTHER-DEVICE'});check([403,409].includes(other.status),'unapproved second teacher device is refused');
 const payload={changes:[{path:['students',{id:'S1'},'name'],beforeExists:true,before:'Synthetic pupil',afterExists:true,after:'Synthetic pupil updated'}]},payloadJson=JSON.stringify(payload),payloadHash=crypto.createHash('sha256').update(payloadJson).digest('hex');
 const operation={operationId:'OP-SETUPQA-'+crypto.randomUUID(),entityType:'students',entityId:'S1',action:'update',payload,payloadJson,payloadHash,createdAt:new Date().toISOString(),baseRevision:created.body.revision||0};
 const journal=path.join(home,'synthetic-outbox.json');fs.writeFileSync(journal,JSON.stringify({status:'Pending',operation}));const reopened=JSON.parse(fs.readFileSync(journal));check(reopened.operation.payloadHash===payloadHash,'synthetic local journal persists before sending');
 const pushed=await request({...auth,action:'sync_push',operations:[reopened.operation]});check(pushed.body.operations?.[0]?.status==='Applied','operation applied through HTTPS');
 check(pushed.body.acknowledgedOperationIds.includes(operation.operationId)&&pushed.body.serverRevision>0,'matching ACK and positive revision received');
 const replay=await request({...auth,action:'sync_push',operations:[operation]});check(replay.body.operations?.[0]?.alreadyApplied===true&&replay.body.serverRevision===pushed.body.serverRevision,'retry does not repeat operation or advance revision');
 const status=await request({...auth,action:'sync_status',operationIds:[operation.operationId]});check(JSON.stringify(status.body).includes(payloadHash)&&JSON.stringify(status.body).includes('Applied'),'stored receipt confirms the original payload hash');
 const pulled=await request({...auth,action:'sync_pull',after:0,deviceId:'SETUPQA-SECOND-DEVICE',installationId:'SETUPQA-SECOND-DEVICE'});check(pulled.body.revision===pushed.body.serverRevision&&pulled.body.changes?.some(c=>JSON.stringify(c.path)===JSON.stringify(payload.changes[0].path)&&c.after==='Synthetic pupil updated'),'independent pull observes the exact applied change and revision');
 const report={ok:true,checksPassed:checks.length,checks,sourceFilesPresent:false,realPostgres:true,realHttps:true,serviceScmTested:false,physicalPhoneTested:false,localJournal:'synthetic JSON, not MAUI SQLite',checkedUtc:new Date().toISOString()};
 fs.writeFileSync(path.join(home,'integration-result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1;});
