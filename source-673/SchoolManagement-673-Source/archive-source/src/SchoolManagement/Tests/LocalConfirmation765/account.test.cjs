'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const {fixture}=require('../Update528/fixtures.cjs');
const setup=fixture('Tests/ReportsDevices471/credential-workflow.test.cjs',[
 ['SchoolWorkspaceCore:C,','SchoolWorkspaceCore:{...C},'],['w.__qa471={','w.__qa471={reset,credential,generateBatchPasswords,sendWhatsApp,rememberCredential,batch:ids=>shareBatch=ids,'],
 ['setTimeout(){},clearTimeout(){}','setTimeout,clearTimeout'],
 ['return{w,db,actor','return{d,w,db,actor']
]);
function gate(){let resolve;const done=new Promise(r=>resolve=r);return {done,resolve};}
function start(){
 const h=setup(),{w,d,parent,student,fields}=h;
 w.crypto=webcrypto;w.saveDb=()=>true;h.clicks=0;h.saves=0;
 d.querySelector=()=>null;d.body={appendChild(node){if(node.id)fields[node.id]=node;}};
 d.createElement=tag=>({tag,style:{},querySelector(){return null},addEventListener(){},remove(){delete fields[this.id];},showModal(){},click(){h.clicks++;}});
 parent.phone='771000001';student.phone='771000002';
 w.SchoolWorkspaceCore.securePassword=async u=>{u.passwordHash='test-new';u.passwordVersion++;};
 h.api.batch([parent.id,student.id]);return h;
}
const temp='Fixture765';
for(const batch of [false,true]){
 const run=h=>batch?h.api.generateBatchPasswords():h.api.reset(h.parent.id,temp);
 const kind=batch?'batch':'single';
 for(const mode of ['immediate refusal','queue refusal','save exception','promise rejection'])test(kind+' rolls back when not queued: '+mode,async()=>{
  const h=start(),before=JSON.stringify(h.db.users);
  h.w.saveDb=()=>{h.saves++;if(mode==='immediate refusal')return false;if(mode==='queue refusal')return Promise.resolve(false);if(mode==='save exception')throw Error('synthetic');return Promise.reject(Error('synthetic'));};
  await assert.rejects(run(h));assert.equal(h.saves,1);assert.equal(JSON.stringify(h.db.users),before);
  assert.equal(h.api.credential(h.parent),'');assert.equal(h.api.credential(h.student),'');assert(!h.fields.swDialog);
 });
 for(const mode of ['ok','no','throw','switch','replaced','changed recipient','actor changed','archived','new dialog'])test(kind+' checks local commit before disclosure: '+mode,async()=>{
  const h=start(),entered=gate(),ack=gate();
  h.w.SchoolOfflineData.committed=async()=>{entered.resolve();const ok=await ack.done;if(mode==='throw')throw Error('native timeout');return ok;};
  const job=run(h);await Promise.race([entered.done,job.then(()=>assert.fail('returned before device confirmation'))]);
  assert(!h.fields.swDialog);assert.equal(h.api.credential(h.parent),'');
  const u=batch?h.student:h.parent;
  if(mode==='switch')h.w.db={...h.db};
  if(mode==='replaced')h.db.users[h.db.users.indexOf(u)]={...u};
  if(mode==='changed recipient')u.phone='771000099';
  if(mode==='actor changed')h.actor.sessionVersion=2;
  if(mode==='archived')u.deletedAt='2026-12-12';
  if(mode==='new dialog')h.fields.swDialog={id:'swDialog',marker:true};
  ack.resolve(mode!=='no');
  if(mode==='ok'){
   await job;assert(h.fields.swDialog);assert(h.api.credential(h.parent));if(batch)assert(h.api.credential(h.student));
  }else if(mode==='new dialog'){await job;assert(h.fields.swDialog.marker);}
  else{
   await assert.rejects(job);assert(!h.fields.swDialog);assert.equal(h.api.credential(h.parent),'');assert.equal(h.api.credential(h.student),'');
   assert.equal(h.parent.passwordHash,'test-new','a queued write must not be undone on ambiguous persistence');
  }
 });
 test(kind+' rechecks linked owner and session while preparing',async()=>{
  const h=start(),before=JSON.stringify(h.parent);h.w.saveDb=()=>{h.saves++;return true};
  h.w.SchoolWorkspaceCore.securePassword=async u=>{u.passwordHash='test-new';if(batch)h.student.phone='771111111';else h.actor.sessionVersion=2;};
  await assert.rejects(run(h));assert.equal(h.saves,0);assert.equal(JSON.stringify(h.parent),before);
 });
}
test('rejecting a save cannot erase unrelated fields edited concurrently',async()=>{
 const h=start();h.w.saveDb=async()=>{h.parent.comment='synced in meantime';return false;};
 await assert.rejects(h.api.reset(h.parent.id,temp));assert.equal(h.parent.comment,'synced in meantime');assert.equal(h.parent.passwordHash,'SYNTHETIC-HASH471');
});
test('bulk generation with no eligible recipients does not write or rotate',async()=>{
 const h=start();h.api.batch([]);h.w.saveDb=()=>{h.saves++;return true;};await h.api.generateBatchPasswords();assert.equal(h.saves,0);
});
test('a locally installed school may reset without a network connection',async()=>{
 const h=start();h.w.SchoolSetupCore.linked=()=>false;h.w.SchoolConnection.forAccount=()=>{throw Error('offline');};
 await h.api.reset(h.parent.id,temp);assert.equal(h.api.credential(h.parent),temp);assert.equal(h.commits(),1);
});
test('a different form cannot supply a new number during device confirmation',async()=>{
 const h=start(),u=h.parent;h.api.rememberCredential(u,temp);h.fields.swRecipient={value:u.phone};h.fields.swDial={value:'967'};
 h.w.SchoolConnection.message=()=> 'synthetic message';
 h.w.SchoolOfflineData.committed=async()=>{h.fields.swRecipient={value:'771111123'};return true;};
 await assert.rejects(h.api.sendWhatsApp(u.id));assert.equal(h.clicks,0);
});
test('rejecting an older queue write cannot mix a newer credential with the old version',async()=>{
 const h=start();let snapshot;
 h.w.saveDb=async()=>{h.parent.passwordHash='later-approved';h.parent.passwordSalt='later-salt';snapshot=JSON.stringify(h.parent);return false;};
 await assert.rejects(h.api.reset(h.parent.id,temp));assert.equal(JSON.stringify(h.parent),snapshot);
 assert.equal(h.api.credential(h.parent),'');
});
test('the installed password verifier accepts a confirmed reset and plaintext is never persisted',async()=>{
 const h=start(),core=require('../../Resources/Raw/workspace-core.js');
 h.w.SchoolWorkspaceCore.securePassword=core.securePassword;
 await h.api.reset(h.parent.id,temp);
 assert(!JSON.stringify(h.db.users).includes(temp));assert.equal(h.api.credential(h.parent),temp);
 assert.equal(await core.verifyPassword(h.parent,temp,webcrypto),true);
 assert.equal(await core.verifyPassword(h.parent,temp+'x',webcrypto),false);
});
test('a new disabling decision for the actor before confirmation prevents disclosure',async()=>{
 const h=start();h.w.SchoolOfflineData.committed=async()=>{h.actor.accountStatus='disabled';return true;};
 await assert.rejects(h.api.reset(h.parent.id,temp));assert.equal(h.api.credential(h.parent),'');assert(!h.fields.swDialog);
});
test('repeated recipients are refused before issuing two passwords to the same account',async()=>{
 const h=start();h.api.batch([h.parent.id,h.parent.id]);await assert.rejects(h.api.generateBatchPasswords());assert.equal(h.commits(),0);
});
