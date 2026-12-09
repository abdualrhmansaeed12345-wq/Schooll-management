'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Core=require('../../Resources/Raw/school-setup-core.js');
const copy=structuredClone;
function school(code='SCH-ABCDEF',users=[]){
 return {settings:{schoolCode:code},v12:{tenant:{schoolId:code,registered:true}},users:copy(users)};
}
const original=[
 {id:'MANAGER',username:'admin',role:'admin',active:true,passwordHash:'hash-manager',passwordSalt:'salt1',passwordVersion:1},
 {id:'U1',username:'teacher',role:'teacher',active:true,passwordHash:'hash1',passwordSalt:'salt1',passwordVersion:1},
 {id:'U2',username:'parent',role:'parent',active:true,passwordHash:'hash2',passwordSalt:'salt2',passwordVersion:1}
];
test('547: already acknowledged account can print/send even if unrelated user was edited offline',()=>{
 const accepted=school('SCH-ABCDEF',original),local=copy(accepted),prior=copy(accepted);
 local.users[2].passwordHash='new-unsynced-hash';local.users[2].passwordVersion++;
 assert.ok(Core.accountPublished547(local,accepted,local.users[1]));
 assert.equal(Core.accountPublished547(local,accepted,local.users[2]),false);
 assert.deepEqual(accepted,prior,'never mutate the accepted server image');
});
test('547: account password reset must be acknowledged before new credentials are sent',()=>{
 const accepted=school('SCH-ABCDEF',original),local=copy(accepted);
 local.users[1].passwordHash='unconfirmed-new-hash';
 assert.equal(Core.accountPublished547(local,accepted,local.users[1]),false);
 const confirmed=copy(local);
 assert.ok(Core.accountPublished547(local,confirmed,local.users[1]));
});
test('547: same username in a different school is never proof of publication',()=>{
 const local=school('SCH-ABCDEF',original),remote=school('SCH-WXYZAB',original);
 assert.equal(Core.accountPublished547(local,remote,local.users[1]),false);
});
test('547: missing baseline, missing selected account, or inactive/deleted account never count as ACK',()=>{
 const local=school('SCH-ABCDEF',original),accepted=copy(local);
 assert.equal(Core.accountPublished547(local,null,local.users[1]),false);
 assert.equal(Core.accountPublished547(local,{...accepted,users:[]},local.users[1]),false);
 assert.equal(Core.accountPublished547(local,accepted,{...local.users[1],passwordHash:'changed-after-read'}),false);
 const deleted=copy(local);deleted.users[1].deletedAt='2026-01-01';
 assert.equal(Core.accountPublished547(deleted,accepted,deleted.users[1]),false);
 const unregistered=copy(local);unregistered.v12.tenant.registered=false;
 assert.equal(Core.accountPublished547(unregistered,accepted,unregistered.users[1]),false);
});
