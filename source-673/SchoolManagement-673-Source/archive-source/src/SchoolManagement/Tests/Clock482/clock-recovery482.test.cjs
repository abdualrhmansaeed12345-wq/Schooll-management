'use strict';

// This fixture generates its own ephemeral RSA key. It never opens owner keys,
// SchoolData, Windows time, registry or any network endpoint.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const sourceRoot=path.resolve(process.env.CLOCK482_ROOT||path.join(__dirname,'../..'));
const source=name=>fs.readFileSync(path.join(sourceRoot,'Resources','Raw',name),'utf8');
const keyId='SCH-OWNER-RSA-2026-10-413',schoolId='SCH-QACLOCK222';
const issued=Date.parse('2026-11-02T00:00:00Z');
const pair=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const jwk=pair.publicKey.export({format:'jwk'});
function signed(changes={}){
 const payload={version:3,scope:'school',appId:'INTEGRATED-SCHOOL-MANAGEMENT',keyId,schoolId,licenseId:'LIC413-'+'b'.repeat(32),maxOperations:0,issuedAt:new Date(issued).toISOString(),expiresAt:'2026-12-02T00:00:00.000Z',...changes};
 const bytes=Buffer.from(JSON.stringify(payload));
 return 'SCHL1.'+bytes.toString('base64url')+'.'+crypto.sign('sha256',bytes,pair.privateKey).toString('base64url');
}
function fixture(){
 let wall=issued+3600000,tick=1000,timerId=0,uiRefreshes=0;
 const requests=[],timers=new Map(),notices=[],events=new Map();
 class ClockDate extends Date { constructor(...args){super(...(args.length?args:[wall]));}static now(){return wall;} }
 const w={Date:ClockDate,performance:{now:()=>tick},crypto:crypto.webcrypto,TextDecoder,Uint8Array,URL,atob,
  setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),
  __schoolNativeHost:true,__workspaceEpoch:'qa-epoch-a',SchoolOwnerLicensePublic413:{keyId,jwk},
  db:{settings:{schoolCode:schoolId},students:[{id:'QA-ONLY-STUDENT',name:'Synthetic'}],v12:{schoolLicenseUsage:{trialUsed:200,licenseUsed:17},operationCount:217,pendingOperations:[{id:'QA-ONLY-OP'}]}},
  currentUser:{id:'QA-ONLY-MANAGER',active:true},
  schoolV9ActivationManager:()=>true,
  schoolV9Toast:message=>notices.push(message),console:{debug(){}},
  location:{href:'app://fixture'},
  addEventListener(name,fn){const handlers=events.get(name)||[];handlers.push(fn);events.set(name,handlers);},
  document:{visibilityState:'visible',addEventListener(name,fn){const handlers=events.get(name)||[];handlers.push(fn);events.set(name,handlers);}},
  schoolV9RefreshLicenseUi(){uiRefreshes++;w.SchoolLocalGrant417.status();},
  schoolAppNavigate(command){const id=new URL(command).searchParams.get('id');requests.push({id,...w.__schoolLicenseRequests417[id]});return true;}
 };
 w.window=w;
 const context=vm.createContext(w);
 vm.runInContext(source('signed-school-license413-core.js'),context,{filename:'signed-school-license413-core.js'});
 vm.runInContext(source('local-school-grant417.js'),context,{filename:'local-school-grant417.js'});
 return {w,api:w.SchoolLocalGrant417,requests,notices,timers,
  setWall(value){wall=value;},advance(ms){wall+=ms;tick+=ms;},getWall:()=>wall,getTick:()=>tick,
  fire(name){for(const fn of events.get(name)||[])fn();},
  reply(result,index=requests.length-1){w.SchoolLocalGrant417.receive(requests[index].id,result);},
  success(code=signed(),index=requests.length-1){this.reply({ok:true,schoolId,hasStoredGrant:true,checkedAtUtc:new Date(wall).toISOString(),code},index);},
  rollback(index=requests.length-1){this.reply({ok:false,hasStoredGrant:true,checkedAtUtc:null,code:'LICENSE_CLOCK_ROLLBACK',message:'Synthetic rollback'},index);},
  timeout(){const found=[...timers].find(([,value])=>value.ms===15000);assert.ok(found,'one native deadline exists');timers.delete(found[0]);found[1].fn();},
  uiRefreshes:()=>uiRefreshes
 };
}
async function blockedFixture(){
 const h=fixture(),read=h.api.restore();h.rollback();assert.equal(await read,false);
 const status=h.api.status();assert.equal(status.clockBlocked,true);assert.equal(status.hasStoredGrant,true);assert.equal(status.blocked,true);assert.equal(status.pending,false);assert.equal(h.api.current(),null);
 return h;
}

test('clock rejection remains fail-closed and leaves business data and counters untouched',async()=>{
 const h=fixture(),before=JSON.stringify(h.w.db),read=h.api.restore();h.rollback();assert.equal(await read,false);
 assert.equal(h.api.status().clockBlocked,true);assert.equal(h.api.status().blocked,true);assert.equal(h.api.status().hasStoredGrant,true);
 assert.equal(JSON.stringify(h.w.db),before);assert.equal(h.api.current(),null);assert.equal(h.notices.length,1);
});

test('corrected native clock is rechecked in the same document and recovers a valid signed grant',async()=>{
 const h=await blockedFixture(),before=JSON.stringify(h.w.db),code=signed(),refreshes=h.uiRefreshes();
 h.advance(30000);const status=h.api.status();assert.equal(status.blocked,true,'read is fail-closed until native confirmation');
 assert.equal(h.requests.length,2,'a rejected clock must not permanently latch the read cache');
 const reread=h.api.restore();h.success(code);assert.equal(await reread,true);
 assert.equal(h.api.current().code,code);assert.equal(h.api.status().clockBlocked,false);assert.equal(h.api.status().blocked,false);
 assert.equal(h.api.current().payload.expiresAt,'2026-12-02T00:00:00.000Z');assert.equal(JSON.stringify(h.w.db),before);
 assert.equal(h.uiRefreshes(),refreshes+1,'the visible status is refreshed once after recovery');
 assert.equal(h.requests.length,2,'status refresh must not recursively request native verification');
});

test('repeated status and focus events are bounded to one native read per 30 seconds',async()=>{
 const h=await blockedFixture();
 for(let i=0;i<50;i++){h.api.status();h.fire('focus');h.fire('visibilitychange');}
 assert.equal(h.requests.length,1);h.advance(29999);h.api.status();assert.equal(h.requests.length,1);
 h.advance(1);h.api.status();assert.equal(h.requests.length,2);
 const reread=h.api.restore();for(let i=0;i<50;i++){h.api.status();h.fire('focus');h.fire('visibilitychange');h.api.restore();}
 assert.equal(h.requests.length,2,'only one protected read is in flight');h.rollback();assert.equal(await reread,false);
 for(let i=0;i<50;i++)h.api.status();assert.equal(h.requests.length,2);assert.equal(h.notices.length,1,'same clock fault should not repeatedly toast');
 h.advance(30000);h.api.status();assert.equal(h.requests.length,3);const last=h.api.restore();h.rollback();await last;
 assert.equal(h.api.status().clockBlocked,true);assert.equal(h.api.status().blocked,true);assert.equal(h.api.current(),null);
});

test('an explicit recheck is immediate and still deduplicates the pending native read',async()=>{
 const h=await blockedFixture(),first=h.api.restore(),second=h.api.restore();assert.equal(h.requests.length,2);
 h.success();assert.equal(await first,true);assert.equal(await second,true);assert.equal(h.api.status().blocked,false);
});

test('expired subscription stays blocked after the clock itself recovers',async()=>{
 const h=await blockedFixture();h.advance(30000);h.api.status();assert.equal(h.requests.length,2);
 const reread=h.api.restore();h.success(signed({expiresAt:new Date(h.getWall()).toISOString()}));assert.equal(await reread,false);
 assert.equal(h.api.current(),null);assert.equal(h.api.status().blocked,true);assert.equal(h.api.status().hasStoredGrant,true);
 assert.equal(h.api.status().clockBlocked,false,'expiry is not misreported as a remaining clock fault');
});

test('a tampered signature never unlocks the school during clock recovery',async()=>{
 const h=await blockedFixture(),parts=signed().split('.'),bytes=Buffer.from(parts[2],'base64url');bytes[0]^=1;parts[2]=bytes.toString('base64url');
 h.advance(30000);h.api.status();const reread=h.api.restore();h.success(parts.join('.'));assert.equal(await reread,false);
 assert.equal(h.api.current(),null);assert.equal(h.api.status().blocked,true);assert.equal(h.api.status().hasStoredGrant,true);
});

test('a response without a confirmed protected time cannot clear a previously rejected clock',async()=>{
 const h=await blockedFixture();h.advance(30000);h.api.status();const reread=h.api.restore();
 h.reply({ok:true,schoolId,hasStoredGrant:true,code:signed()});assert.equal(await reread,false);
 assert.equal(h.api.current(),null);assert.equal(h.api.status().clockBlocked,true);assert.equal(h.api.status().blocked,true);
});

test('timeout during recovery remains bounded and allows a later read instead of latching again',async()=>{
 const h=await blockedFixture();h.advance(30000);h.api.status();const reread=h.api.restore();h.timeout();assert.equal(await reread,false);
 assert.equal(h.api.status().blocked,true);assert.equal(h.api.status().clockBlocked,true);assert.equal(h.requests.length,2);
 h.advance(30000);h.api.status();assert.equal(h.requests.length,3);const third=h.api.restore();h.success();assert.equal(await third,true);
});

test('a transient bridge rejection after rollback keeps the protected-clock warning retryable',async()=>{
 const h=await blockedFixture();h.advance(30000);h.api.status();const reread=h.api.restore();
 h.reply({ok:false,hasStoredGrant:true,checkedAtUtc:null,code:'LICENSE_SAVE_REJECTED',message:'Synthetic temporarily unavailable'});assert.equal(await reread,false);
 assert.equal(h.api.status().clockBlocked,true);assert.equal(h.api.status().blocked,true);
 h.advance(30000);h.api.status();assert.equal(h.requests.length,3);const third=h.api.restore();h.success();assert.equal(await third,true);
});

for(const changed of ['school','database','actor','epoch'])test('late native result cannot mutate a changed '+changed+' session',async()=>{
 const h=await blockedFixture();h.advance(30000);h.api.status();const reread=h.api.restore(),refreshes=h.uiRefreshes();
 if(changed==='school')h.w.db.settings.schoolCode='SCH-QAOTHER222';
 if(changed==='database')h.w.db=JSON.parse(JSON.stringify(h.w.db));
 if(changed==='actor')h.w.currentUser={id:'QA-OTHER-MANAGER',active:true};
 if(changed==='epoch')h.w.__workspaceEpoch='qa-epoch-b';
 const before=JSON.stringify(h.w.db);h.success();assert.equal(await reread,false);
 assert.equal(h.api.current(schoolId),null);assert.equal(JSON.stringify(h.w.db),before);assert.equal(h.uiRefreshes(),refreshes,'no UI update for stale context');
 if(changed!=='school'){assert.equal(h.api.status().clockBlocked,true);assert.equal(h.api.status().blocked,true);}
});

test('a mismatched school reply does not clear the protected clock or poison its timestamp',async()=>{
 const h=await blockedFixture();h.advance(30000);h.api.status();const reread=h.api.restore();
 h.reply({ok:true,schoolId:'SCH-QAOTHER222',hasStoredGrant:true,checkedAtUtc:'2099-01-01T00:00:00Z',code:signed({schoolId:'SCH-QAOTHER222'})});
 assert.equal(await reread,false);assert.equal(h.api.current(),null);assert.equal(h.api.status().clockBlocked,true);
 h.advance(30000);h.api.status();assert.equal(h.requests.length,3);const next=h.api.restore();h.success();assert.equal(await next,true,'unrelated native response must not advance this school to 2099');
});

test('successful recovery preserves the existing effective watermark even within five-minute tolerance',async()=>{
 const h=fixture(),deadline=issued+3650000,code=signed({expiresAt:new Date(deadline).toISOString()}),first=h.api.restore();
 h.success(code);assert.equal(await first,true);h.advance(40000);
 const second=h.api.restore();h.rollback();assert.equal(await second,false);
 h.advance(30000);h.setWall(issued+3600000);h.api.status();const third=h.api.restore();h.success(code);assert.equal(await third,false,'monotonic watermark has already reached expiry');
 assert.equal(h.api.current(),null);assert.equal(h.api.status().blocked,true);assert.equal(h.api.status().hasStoredGrant,true);
});

test('an absent protected grant remains a confirmed trial state without installing anything',async()=>{
 const h=fixture(),read=h.api.restore();h.reply({ok:true,schoolId,hasStoredGrant:false,code:''});assert.equal(await read,false);
 assert.equal(h.api.current(),null);const status=h.api.status();assert.equal(status.pending,false);assert.equal(status.blocked,false);assert.equal(status.hasStoredGrant,false);
 assert.equal(h.requests.length,1);
});
