'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),html=fs.readFileSync(path.join(raw,'index.html'),'utf8'),online=fs.readFileSync(path.join(raw,'online-activation299.js'),'utf8');
const usageCore=require(path.join(raw,'operation-usage413-core.js'));
function extract(source,name){
 const start=source.lastIndexOf('function '+name+'(');assert(start>=0,'active '+name+' must exist');
 const next=/\n(?:async )?function\s+/.exec(source.slice(start+1));
 assert(next,'function boundary for '+name);return source.slice(start,start+1+next.index);
}
const names=['schoolV9ScopedText','schoolV9ScopedId','schoolV9ScopedSameSchool','schoolV9ScopedExpired','schoolV9ScopedHistoryKey','schoolV9ScopedInitialCount','schoolV9ScopedUsage','schoolV9ScopedLicense','schoolV9ScopedValidLicense','schoolV9ScopedLocalLicense','schoolV9LicenseStatus'];
const statusSource=names.map(name=>extract(html,name)).join('\n');
const onlineSource=['effective','installStatusOverride'].map(name=>extract(online,name)).join('\n');
const SCHOOL='SCH-QALICENSE222',NOW=Date.parse('2026-11-02T02:00:00Z');
class FixedDate extends Date{static now(){return NOW;}}
function grant({expired=false,expiresAt,keyId='SCH-OWNER-RSA-2026-10-413',maxOperations=0}={}){
 return{code:'SCHL1.synthetic.signature',verified:true,payload:{schoolId:SCHOOL,keyId,version:3,scope:'school',licenseId:'LIC413-test',maxOperations,expiresAt:expiresAt??new Date(NOW+(expired?-1:3600000)).toISOString()}};
}
function host(options={}){
 const data={settings:{schoolCode:SCHOOL},v12:{operationCount:17,schoolLicenseUsage:{version:2,schoolId:SCHOOL,trialUsed:12,licenseUsed:5,licenseId:'keep-license',history:[{id:'keep-history'}]},outbox:[{id:'keep-operation',payload:'keep-exact'}]}};
 if(options.shared)data.v12.schoolLicense=options.shared;
 const state={trialUsed:12,licenseUsed:5,history:[],...(options.state||{})};
 const local=options.local||null,checks=options.native||{pending:false,hasStoredGrant:false,blocked:false,clockBlocked:false};
 const w={Date:FixedDate,Math,Number,String,Boolean,Array,Object,JSON,console,SCHOOL_V9_TRIAL_LIMIT:200,VERSION:299,db:data,schoolV9License:state,
  schoolV9ScopedDb:()=>data,schoolV9ScopedSchoolId:()=>SCHOOL,schoolV9DeviceCode:()=> 'QA-DEVICE',schoolV9Num:value=>Number.isFinite(Number(value))?Number(value):0,schoolV9Now:()=>new Date(NOW).toISOString(),schoolV9ReadLicense:()=>state,
  SchoolLocalGrant417:{current:()=>local,status:()=>checks},SchoolSignedLicense413:{isVerified:value=>options.validShared===true&&value===options.shared||options.validLegacy===true&&value===state},
  record:()=>options.onlineRow??null,schoolId:()=>SCHOOL,activationConfig:()=>({endpoint:'https://qa.invalid/license'}),text:v=>String(v??'').trim(),num:v=>Math.max(0,Math.floor(Number(v)||0))};
 w.window=w;w.root=w;vm.createContext(w);vm.runInContext(statusSource,w,{filename:'index.html:actual-license-status'});
 if(options.online){vm.runInContext(onlineSource,w,{filename:'online-activation299.js:actual-effective-wrapper'});assert.equal(w.installStatusOverride(),true);}
 return{w,data,state,status:()=>w.schoolV9LicenseStatus()};
}
function assertLocked(h){
 const before=JSON.stringify({usage:h.data.v12.schoolLicenseUsage,count:h.data.v12.operationCount,outbox:h.data.v12.outbox}),s=h.status();
 assert.equal(s.activated,false);assert.equal(s.canCreate,false);assert.equal(s.remaining,0);
 assert.equal(usageCore.canAdd(s,1),false);assert.equal(usageCore.canAdd(s,0),true);
 assert.equal(JSON.stringify({usage:h.data.v12.schoolLicenseUsage,count:h.data.v12.operationCount,outbox:h.data.v12.outbox}),before);
 return s;
}
function row(status,changes={}){return{version:299,schoolId:SCHOOL,status,expiresAt:new Date(NOW+3600000).toISOString(),leaseValidUntil:new Date(NOW+600000).toISOString(),maxOperations:0,...changes};}
test('actual status keeps the remaining original trial for a confirmed never-licensed school',()=>{const h=host(),s=h.status();assert.equal(s.activated,false);assert.equal(s.remaining,188);assert.equal(s.canCreate,true);assert.equal(s.totalOperations,17);assert.equal(usageCore.canAdd(s,188),true);assert.equal(usageCore.canAdd(s,189),false);});
test('pending protected license read blocks new additions without changing counters or outbox',()=>{const s=assertLocked(host({native:{pending:true,blocked:false}}));assert.equal(s.licensePending,true);});
test('expired shared subscription cannot revive unused trial operations',()=>{const prior=grant({expired:true}),s=assertLocked(host({shared:prior}));assert.equal(s.expired,true);assert.equal(s.payload.expiresAt,prior.payload.expiresAt);assert.equal(s.licenseBlocked,true);});
test('protected expired subscription blocks trial even when no subscription was copied into the school database',()=>{assertLocked(host({native:{pending:false,hasStoredGrant:true,blocked:true}}));});
test('protected clock refusal blocks new additions without consuming or resetting trial',()=>{const s=assertLocked(host({native:{pending:false,blocked:true,clockBlocked:true}}));assert.equal(s.protectedClockBlocked,true);});
test('a stored unverified subscription cannot fall back to the trial allowance',()=>{assertLocked(host({shared:grant()}));});
test('valid local subscription retains unlimited licensed use while offline',()=>{const s=host({local:grant(),native:{pending:false,hasStoredGrant:true,blocked:false}}).status();assert.equal(s.activated,true);assert.equal(s.scope,'school-local417');assert.equal(s.remaining,-1);assert.equal(usageCore.canAdd(s,100000),true);});
test('a valid shared subscription waits for the native check before granting use',()=>{const shared=grant();assertLocked(host({shared,validShared:true,native:{pending:true,blocked:false}}));});
test('a confirmed valid shared subscription remains usable for the authorized school',()=>{const shared=grant(),s=host({shared,validShared:true}).status();assert.equal(s.activated,true);assert.equal(s.scope,'school');assert.equal(s.remaining,-1);});
test('paid quota counters remain intact and enforce their remaining allowance',()=>{const shared=grant({maxOperations:7}),s=host({shared,validShared:true}).status();assert.equal(s.activated,true);assert.equal(s.remaining,2);assert.equal(s.licenseUsed,5);assert.equal(usageCore.canAdd(s,2),true);assert.equal(usageCore.canAdd(s,3),false);});
test('same-school inactive legacy grant also cannot revive a trial',()=>{const prior=grant({expired:true});assertLocked(host({state:{code:prior.code,payload:prior.payload,activationScope:'legacy-device',activated:true,deviceCode:'QA-DEVICE'}}));});
test('expiry display changes exactly at the signed deadline',()=>{const prior=grant({expiresAt:new Date(NOW).toISOString()}),s=assertLocked(host({shared:prior}));assert.equal(s.expired,true);});
for(const status of ['expired','offline_expired','revoked'])test('actual online wrapper prevents trial revival for '+status,()=>{assertLocked(host({online:true,onlineRow:row(status)}));});
test('an expired online date is detected exactly at its boundary',()=>{assertLocked(host({online:true,onlineRow:row('active',{expiresAt:new Date(NOW).toISOString()})}));});
test('an offline online-license lease is detected exactly at its boundary',()=>{assertLocked(host({online:true,onlineRow:row('active',{leaseValidUntil:new Date(NOW).toISOString()})}));});
test('online pending request retains the trial only for a never-licensed school',()=>{const fresh=host({online:true,onlineRow:row('pending')}).status();assert.equal(fresh.canCreate,true);assert.equal(fresh.remaining,188);assertLocked(host({online:true,onlineRow:row('pending'),shared:grant({expired:true})}));});
test('missing online state cannot revive an expired signed subscription',()=>{assertLocked(host({online:true,shared:grant({expired:true})}));});
test('pending native check blocks even an otherwise active online lease',()=>{assertLocked(host({online:true,onlineRow:row('active'),native:{pending:true,blocked:false}}));});
test('protected clock rejection cannot be overridden by an online status row',()=>{assertLocked(host({online:true,onlineRow:row('active'),native:{pending:false,blocked:true,clockBlocked:true}}));});
test('current online entitlement remains usable after the protected check',()=>{const s=host({online:true,onlineRow:row('active')}).status();assert.equal(s.activated,true);assert.equal(s.scope,'online-school');assert.equal(s.remaining,-1);});
test('valid local signed subscription keeps its original independent offline behavior',()=>{const s=host({online:true,onlineRow:row('offline_expired'),local:grant(),native:{pending:false,hasStoredGrant:true,blocked:false}}).status();assert.equal(s.activated,true);assert.equal(s.scope,'school-local417');assert.equal(s.canCreate,true);});
test('online state from another school cannot authorize or block this school',()=>{const s=host({online:true,onlineRow:row('active',{schoolId:'SCH-QAOTHER222'})}).status();assert.equal(s.activated,false);assert.equal(s.remaining,188);});
