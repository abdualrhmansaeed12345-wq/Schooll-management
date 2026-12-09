'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {legacyMounted,payload,school,endpoint,installation,mountedAuto}=require('./recovery-harness494.cjs');
test('server-owned false and empty scope fields are preserved exactly in the accepted baseline',async()=>{
 const data=payload();Object.assign(data.v12,{scopedBootstrap:false,scopedUsername:''});const {h}=await legacyMounted({database:data,login:{response:{database:data}}});assert.equal(await h.api.run(true),true);assert.equal(h.w.db.v12.scopedBootstrap,false);assert.equal(h.w.db.v12.scopedUsername,'');assert.equal(h.api.baseline().database.v12.scopedBootstrap,false);assert.equal(h.api.baseline().database.v12.scopedUsername,'');
});
for(const [field,value]of [['scopedBootstrap',true],['scopedBootstrap',0],['scopedBootstrap',null],['scopedUsername','another-account'],['scopedUsername',null]])test('local '+field+'='+JSON.stringify(value)+' is never normalized or acknowledged',async()=>{
 const {h}=await legacyMounted();h.w.db.v12[field]=value;assert.equal(await h.api.run(true),false);assert.equal(h.api.baseline(),null);assert.equal(h.w.db.v12[field],value);assert.equal(h.writes.length,0);
});
for(const field of ['scopedBootstrap','scopedUsername'])test('a server-present '+field+' is not invented in a local workspace that lacks it',async()=>{
 const data=payload();Object.assign(data.v12,{scopedBootstrap:false,scopedUsername:''});const {h}=await legacyMounted({database:data,login:{response:{database:data}}});delete h.w.db.v12[field];assert.equal(await h.api.run(true),false);assert.equal(h.api.baseline(),null);assert.equal(Object.hasOwn(h.w.db.v12,field),false);assert.equal(h.writes.length,0);
});
for(const [field,value]of [['scopedBootstrap',true],['scopedUsername','concurrent-scope']])test('a concurrent '+field+' change survives failed normalization commit',async()=>{
 const {h}=await legacyMounted();h.commitHook(()=>{h.w.db.v12[field]=value;});assert.equal(await h.api.run(true),false);assert.equal(h.api.baseline(),null);assert.equal(h.w.db.v12[field],value);assert.equal(Object.keys(h.w.db._localSyncV2?.deviceCursors326||{}).length,0);
});
test('a concurrent cursor or revision is not rolled back over its new owner',async()=>{
 const {h}=await legacyMounted(),key=endpoint+'|'+school+'|'+installation,concurrent={schoolId:school,endpoint,deviceId:installation,lastServerRevision:99,lastSuccessfulSync:'SyntheticOtherReceipt'};
 h.commitHook(()=>{h.w.db._localSyncV2.deviceCursors326[key]=concurrent;h.w.db.v12.tenant.revision=99;});assert.equal(await h.api.run(true),false);assert.equal(h.api.baseline(),null);assert.equal(h.w.db.v12.tenant.revision,99);assert.equal(h.w.db._localSyncV2.deviceCursors326[key],concurrent);assert.equal(h.w.db.v12.scopedBootstrap,false);assert.equal(h.w.db.v12.scopedUsername,'');
});
test('the serialized recovery snapshot reloads with exact remote scope and a detached baseline',async()=>{
 const {h}=await legacyMounted();assert.equal(await h.api.run(true),true);const saved=h.writes.at(-1);assert.equal(Object.hasOwn(saved.v12,'scopedBootstrap'),false);assert.equal(Object.hasOwn(saved.v12,'scopedUsername'),false);const restart=mountedAuto(saved);assert.equal(restart.api.baseline().revision,7);restart.w.db.students.push({id:'LATER',name:'Synthetic later edit'});assert.equal(restart.api.baseline().database.students.length,0);
});
