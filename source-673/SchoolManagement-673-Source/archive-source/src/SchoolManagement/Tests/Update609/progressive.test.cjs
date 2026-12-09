'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{createHash,webcrypto}=require('node:crypto');
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const R=require('../../Resources/Raw/reliable-sync.js');
const endpoint='https://school.fixture.invalid/api/sync', schoolId='SCH-AAAAAA';
const body={action:'account_login',schoolId,username:'manager',installationId:'fixture-device-609'};
const row=(id,name,position)=>{const json=JSON.stringify({id,name});return {position,json,sha256:createHash('sha256').update(json).digest('hex')};};
function fixture(){
 const requests=[],progress=[];let fail=true,checked=false;
 const raw=async(ep,q)=>{requests.push({action:q.action,after:q.afterPosition});
  if(q.action==='account_login')return {ok:true,schoolId,revision:7,adminKeyVerified:true,syncAuthorized:true,pagedBootstrap:{version:1,revision:7,metadata:{students:[]},collections:[{path:['students'],count:2}]}};
  if(q.action==='admin_bootstrap_check'){checked=true;return {ok:true,schoolId,revision:7,bootstrapComplete:true};}
  if(q.afterPosition===0&&fail){fail=false;throw Object.assign(Error('network interrupted'),{code:'NETWORK_ERROR'});}
  const first=q.afterPosition===-1;return {ok:true,schoolId,revision:7,path:q.path,records:[first?row('S1','Student One',0):row('S2','Student Two',1)],hasMore:first,nextPosition:first?0:1};
 };
 return {raw,requests,progress,checked:()=>checked};
}
test('first login resumes same verified page cursor, reports section readiness, and returns only after final check',async()=>{
 const f=fixture(),out=await R.request(endpoint,body,f.raw,{wait:async()=>{},bootstrap609:p=>{f.progress.push(p);if(p.stage==='collection')assert.equal(f.checked(),false);}});
 assert.deepEqual(f.requests.filter(x=>x.action==='admin_bootstrap_page').map(x=>x.after),[-1,0,0]);
 assert(f.progress.some(p=>p.stage==='paused'));
 const ready=f.progress.find(p=>p.stage==='collection');assert.deepEqual(ready.preview,['Student One','Student Two']);assert.equal(ready.count,2);
 assert.equal(out.pagedBootstrapComplete,true);assert.equal(out.database.students.length,2);assert(f.checked());
});
test('cancelled preparation never reads or returns a school snapshot',async()=>{
 const f=fixture(),signal={aborted:false};
 await assert.rejects(R.request(endpoint,body,f.raw,{signal,bootstrap609:p=>{if(p.stage==='manifest')signal.aborted=true;}}),{code:'BOOTSTRAP_CANCELLED'});
 assert.equal(f.requests.length,1);assert(!f.checked());
});
test('invalid record hash never creates a ready preview',async()=>{
 const f=fixture(),raw=async(ep,q)=>{const out=await f.raw(ep,q);if(q.action==='admin_bootstrap_page')out.records[0].sha256='0'.repeat(64);return out;};
 await assert.rejects(R.request(endpoint,body,raw,{bootstrap609:p=>f.progress.push(p)}),{code:'BOOTSTRAP_PAGE_INVALID'});
 assert(!f.progress.some(p=>p.stage==='collection'));assert(!f.checked());
});
