'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {harness,schoolId}=require('../Registration496/harness.cjs');
for(const endpoint of ['https://192.168.1.10:7443/api/sync','https://100.70.11.9:7443/api/sync']){
 test('confirmation keeps device configuration when the server strips private settings at '+endpoint,async()=>{
  const h=harness();
  Object.assign(h.db.settings,{syncUrl:endpoint,syncApiUrl:endpoint,syncValidatedEndpoint:endpoint});
  h.db.v12.tenant.endpoint=endpoint;
  const token=h.config().token;
  h.w.SchoolServer.login=async (_user,_password,config)=>{
   assert.equal(config.registrationConfirmation,true);
   config.confirmationProgress({completed:12,total:20});
   const database=structuredClone(h.server.get(schoolId));
   for(const field of ['syncUrl','syncApiUrl','syncToken','syncV6','hybridLink435','localSetupOwnerId','localSetupPending'])delete database.settings[field];
   delete database.v12.tenant.endpoint;delete database.v12.tenant.token;
   return {ok:true,schoolId,revision:0,database};
  };
  assert.equal(await h.register(),true);
  assert.equal(h.config().endpoint,endpoint);
  assert.equal(h.config().token,token);
  assert.equal(h.db.v12.tenant.registered,true);
  assert.equal(h.db.settings.setupRegistration323.phase,'Ready');
  assert.ok(h.events.some(e=>e.value?.includes('60٪')));
 });
 test('a failed account confirmation retries the receipted space without a second creation at '+endpoint,async()=>{
  const h=harness(),normal=h.w.SchoolServer.login;
  Object.assign(h.db.settings,{syncUrl:endpoint,syncApiUrl:endpoint,syncValidatedEndpoint:endpoint});
  h.db.v12.tenant.endpoint=endpoint;
  h.w.SchoolServer.login=async()=>{throw Object.assign(Error('Interrupted'),{code:'NETWORK_ERROR'});};
  await assert.rejects(h.register());
  assert.equal(h.db.settings.setupRegistrationReceipt.endpoint,endpoint);
  assert.equal(h.config().endpoint,endpoint);
  assert.equal(h.db.v12.tenant.registered,false);
  h.w.SchoolServer.login=normal;
  assert.equal(await h.register(),true);
  assert.equal(h.actions().filter(x=>x==='register_school').length,1);
 });
}
