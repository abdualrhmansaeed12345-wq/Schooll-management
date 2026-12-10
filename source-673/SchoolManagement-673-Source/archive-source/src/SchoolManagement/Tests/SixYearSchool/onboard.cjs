'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const W=require('../../Resources/Raw/workspace-core.js'),S=require('../../Resources/Raw/school-setup-core.js'),P=require('../../Resources/Raw/sync-profile-core.js');
const [mode,dir,proofPath]=process.argv.slice(2);
async function go(){
 const cred=JSON.parse(fs.readFileSync(path.join(dir,'credentials.json'))),d=JSON.parse(fs.readFileSync(path.join(dir,'school.json'))),actor=d.users.find(u=>u.username===cred.Username);
 assert(await W.verifyPassword(actor,cred.Password,crypto.webcrypto));
 const ownerFile=path.join(dir,'owner-for-registration.json');
 if(mode==='prepare'){
  const details=S.ownerCredentials(actor.username,cred.Password,cred.Password),owner={...actor};
  await W.securePassword(owner,details.password,crypto.webcrypto);
  Object.assign(owner,{username:details.username,mustChangePassword:false,forcePasswordChange:false,passwordChangedAt:new Date().toISOString()});delete owner.temporaryPassword;
  const first=d.years.find(y=>String(y.id)==='1');
  const data={settings:{schoolCode:d.settings.schoolCode,schoolName:d.settings.schoolName,academicYearId:first.id},v12:{tenant:{schoolId:d.settings.schoolCode}},
    users:[owner],years:[{id:first.id,name:first.name,start:first.start,end:first.end,active:true}],financialYears:[],classes:[],classSubjects:[],subjects:[],students:[],guardians:[],studentGuardians292:[]};
  fs.writeFileSync(ownerFile,JSON.stringify(data),{mode:0o600});return;
 }
 const proof=JSON.parse(fs.readFileSync(proofPath)),seed=JSON.parse(fs.readFileSync(ownerFile));
 assert(proof.ok===true&&proof.managerAuthenticated===true&&proof.roundtripVerified===true&&proof.schoolId===d.settings.schoolCode&&proof.username===cred.Username&&String(proof.ownerId)===String(actor.id));
 Object.assign(actor,seed.users[0]);P.apply(d,{schoolId:proof.schoolId,endpoint:proof.endpoint,token:cred.SecurityCode},false);
 Object.assign(d.v12.tenant,{registered:true,revision:proof.revision,lastSyncAt:proof.verifiedAt});
 Object.assign(d.settings,{localSetupPending:false,loginOtpEnabled:false,deviceBindingEnabled:proof.deviceBindingEnabled,setupRegistrationReceipt:{schoolId:proof.schoolId,endpoint:proof.endpoint,revision:proof.revision,roundtripVerified:true}});
 assert(S.registered(d));fs.writeFileSync(path.join(dir,'school-linked.json'),JSON.stringify(d),{mode:0o600});
}
go().catch(e=>{console.error(e.message);process.exitCode=1});
