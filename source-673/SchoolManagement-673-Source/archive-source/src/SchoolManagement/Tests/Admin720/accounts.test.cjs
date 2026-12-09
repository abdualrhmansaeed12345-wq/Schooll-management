'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const A=require('../../Resources/Raw/account-management292.js');
const F=require('../Transport509/fixture.cjs');

function school(username='principal720') {
    const d=F.fixture();
    const owner=d.users[0];
    Object.assign(owner,{username,role:'admin',name:'Original',active:true,isFullAdmin:true,dataScope:'school'});
    d.v12.accountAudit292=[];
    return d;
}
const edit=(d,actor,user,values)=>A.save(d,actor,user,{name:user.name,username:user.username,role:user.role,...values});
test('a protected manager edits their own display and login name and the server validates the original actor',()=>{
    for(const login of ['admin','principal720']){
        const before=school(login),after=structuredClone(before),owner=before.users[0];
        const saved=edit(after,owner,after.users[0],{name:'الاسم الجديد',username:'newmanager'});
        assert.equal(saved.user.id,owner.id);
        assert.equal(saved.user.dataScope,'school');
        assert.equal(saved.user.isFullAdmin,true);
        assert.equal(saved.audit527.actorUsername,login);
        const changes=F.D.diff(before,after);
        F.ctx.SchoolNativeApi337.validate({before,after,actor:owner,changes,type:'data'});
    }
});
test('role, original id, account state, uniqueness and personal ownership stay protected',()=>{
    const d=school(),owner=d.users[0];
    const other={...owner,id:'second720',username:'second720'};
    d.users.push(other);
    for(const action of [{active:false},{role:'employee'},{username:'second720'},{username:'admin'}])
        assert.throws(()=>edit(d,owner,owner,action));
    assert.throws(()=>edit(d,other,owner,{username:'takenlogin'}));
    assert.equal(owner.id,d.users[0].id);
    assert.equal(owner.username,'principal720');
    assert.equal(owner.active,true);
});
test('rename keeps the authenticated owner through the server commit and receipt lookup',async()=>{
 const sync=require('../../Resources/Raw/sync-ack317.js'),before=school(),local=structuredClone(before),user={...before.users[0]};
 edit(local,user,local.users[0],{username:'newmanager'});
 const rename=sync.ownRename720({database:before},local,user);
 assert.deepEqual(rename,{id:String(user.id),old:'principal720',next:'newmanager'});
 assert.equal(sync.ownRename720({database:before},local,{id:'another',username:user.username}),null);
 global.db=local;global.currentUser=user;
 try{
  let accepted='principal720';const wireIds=[];
  const auth={username:'principal720',schoolId:'SCH-ADMINTWO',installationId:'android-install720'};
  const transmit=async p=>{
   if(p.action==='health')return {actorBinding720Version:1};
   assert.equal(p.expectedActorId720,String(user.id));
   if(p.username!==accepted)throw Object.assign(Error('unknown account'),{code:'LOGIN_FAILED'});
   if(p.action==='account_login')return {ok:true,schoolId:auth.schoolId,actorBinding720Version:1,authorizationOnly:true,accountAuthenticated:true,syncAuthorized:true,adminKeyVerified:true,user:{id:user.id,username:accepted},managerCredential375:'MG375-'+'c'.repeat(64)};
   if(p.action==='sync_push')accepted='newmanager';
   wireIds.push(p.operationId);return {ok:true};
  };
  const send=sync.renameTransport720('https://fixture.invalid',auth,rename,transmit,()=>assert.equal(global.currentUser.id,user.id));
  await send({action:'sync_push',operationId:'immutable-720'});
  await send({action:'sync_status',operationId:'immutable-720'});
  assert.equal(global.currentUser.username,'newmanager');
  assert.deepEqual(wireIds,['immutable-720','immutable-720']);
 } finally {delete global.db;delete global.currentUser;}
});
