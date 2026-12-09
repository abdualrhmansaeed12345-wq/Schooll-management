'use strict';
module.exports=async h=>{
 await h.scenario('problem499-first-key-and-license','device-trust-and-activation',async row=>{
  const {post,check,copy,D}=h;
  const before=copy(require('../Attendance492/client-harness.cjs').before490);
  const auth=await h.imported(before,h.school().replace(/0/g,'Q').replace(/1/g,'R'),'ADM'),initial=await post({...auth.a,action:'pull'});
  const request={...auth.a,action:'account_login',managerCredential375Version:1,passwordOnlyLogin461Version:1,managerFirstDeviceKey499Version:1,token:'',managerCredential375:'',authorizationOnly:true};
  const identity=await post(request);
  check(identity.ok&&identity.accountAuthenticated&&identity.syncAuthorized===false&&identity.access==='admin-account-only'&&!identity.database&&!identity.managerCredential375,'First device must verify the school key after password authentication');
  const wrong=await post({...request,token:'synthetic-wrong-security-key'});check(wrong.code==='SCHOOL_ADMIN_KEY_INVALID'&&!wrong.database,'Incorrect school key cannot grant data access');
  const approved=await post({...request,token:auth.a.token,verifySchoolKey425:true});
  check(approved.ok&&approved.adminKeyVerified&&approved.syncAuthorized&&approved.managerFirstDeviceKey499Version===1&&/^MG375-[a-f0-9]{64}$/.test(approved.managerCredential375),'Correct key issues a grant tied to this installation');
  const returning=await post({...request,managerCredential375:approved.managerCredential375});
  check(returning.ok&&returning.syncAuthorized===true&&returning.managerCredential375===approved.managerCredential375,'Returning device uses its grant without sending the school security key');
  const other=await post({...request,installationId:'APP-SYNTHETIC-OTHER-499',deviceId:'APP-SYNTHETIC-OTHER-499',managerCredential375:approved.managerCredential375});
  check(other.ok&&other.syncAuthorized===false&&!other.database,'Copied manager grant does not approve a new installation');
  const denied=await post({...request,password:'synthetic-wrong-password',managerCredential375:approved.managerCredential375});check(!denied.ok&&!denied.managerCredential375&&!denied.database,'Cached trust never replaces account password authentication');
  const license={action:'license_get417',schoolId:auth.schoolId,username:auth.a.username,password:auth.a.password,installationId:auth.a.installationId};
  const empty=await post(license);check(empty.ok&&empty.licenseVersion===417&&empty.licenseCode==='','Authenticated installation can query an absent school subscription');
  const invalid=await post({...license,action:'license_install417',managerCredential375:approved.managerCredential375,licenseCode:'SCHL1.invalid.signature'});check(!invalid.ok&&invalid.code==='LICENSE_INVALID','Untrusted subscription signature is rejected by production verifier');
  const noAuthority=await post({...license,action:'license_install417',licenseCode:'SCHL1.invalid.signature'});check(!noAuthority.ok,'Publishing activation requires manager authority');
  const failedRead=await post({...license,password:'synthetic-wrong-password'});check(!failedRead.ok&&!failedRead.licenseCode,'School activation is never disclosed with invalid account credentials');
  const extra=await post({...license,database:{bad:true}});check(!extra.ok&&extra.code==='LICENSE_REQUEST_INVALID','Activation requests cannot smuggle school records');
  const final=await post({...auth.b,action:'pull'});check(final.ok&&final.revision===initial.revision&&!D.diff(initial.database,final.database).length,'All authorization and activation checks preserve business data and revision');
  row.positiveSignedSubscriptionNotExercised=true;
  if(process.env.SCHOOL_QA499_SIGNER){
   const crypto=require('node:crypto'),key=crypto.createPrivateKey({key:JSON.parse(process.env.SCHOOL_QA499_SIGNER),format:'jwk'}),now=Date.now();
   const sign=(school,issued,expires)=>{const payload=Buffer.from(JSON.stringify({appId:'INTEGRATED-SCHOOL-MANAGEMENT',keyId:'SCH-OWNER-RSA-2026-10-413',scope:'school',version:3,schoolId:school,licenseId:'LIC413-'+crypto.randomBytes(16).toString('hex'),maxOperations:0,issuedAt:new Date(issued).toISOString(),expiresAt:new Date(expires).toISOString()}));return 'SCHL1.'+payload.toString('base64url')+'.'+crypto.sign('sha256',payload,key).toString('base64url');};
   const first=sign(auth.schoolId,now-60000,now+86400000),renewal=sign(auth.schoolId,now,now+172800000);
   const install=code=>post({...license,action:'license_install417',managerCredential375:approved.managerCredential375,licenseCode:code});
   const firstSaved=await install(first);check(firstSaved.ok&&firstSaved.licenseCode===first,'Signed school grant persists through the real activation transaction');
   const deviceB=await post({...license,installationId:auth.b.installationId});check(deviceB.ok&&deviceB.licenseCode===first,'Second installation retrieves the exact signed grant');
   check((await install(renewal)).licenseCode===renewal,'A signed renewal replaces the earlier grant');
   check((await install(first)).licenseCode===renewal,'A stale device cannot roll back the signed renewal');
   check((await install(renewal)).licenseCode===renewal,'Retrying the same signed activation is idempotent');
   check(!(await install(sign('SCH-FOREIGN',now,now+86400000))).ok,'Valid signature for another school is refused');
   check(!(await install(sign(auth.schoolId,now-172800000,now-86400000))).ok,'Expired signed activation is refused');
   check(!(await install(renewal.slice(0,-8)+'AAAAAAAA')).ok,'Tampering with a signed activation is refused');
   const after=await post({...auth.b,action:'pull'});check(after.revision===initial.revision&&!D.diff(initial.database,after.database).length,'Activation renewals and retries preserve business records, usage and revision');
   const stored=await post(license);check(stored.licenseCode===renewal,'Rejected activations leave the accepted renewal intact');
   row.positiveSignedSubscriptionNotExercised=false;row.ephemeralTestSigningAuthority=true;row.productionOwnerKeyUsed=false;
  }
 });
};
