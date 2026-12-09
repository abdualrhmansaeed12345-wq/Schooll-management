const {test}=require('node:test'), assert=require('node:assert/strict');
const branches=require('../../Resources/Raw/branches250-core.js');
const guard=require('../../Resources/Raw/branches250-guard415.js');
const delta=require('../../Resources/Raw/operation-delta250.js');
const batch=require('../../Resources/Raw/operation-batch305.js');
const {nativeRules}=require('../StaffSync509/fixture.cjs');
const {fixture}=require('../Sync445/year-fixture.cjs');
test('primary branch delegation moves and revokes atomically through server validation',()=>{
 const db=fixture({withTarget:false}),owner=db.users[0];
 for(const [id,name] of [['M1','north'],['M2','south']])db.users.push({id,name,username:name,role:'manager',active:true});
 const rules=nativeRules().context.SchoolNativeApi337;
 function change(name,user,isMain){
  const before=structuredClone(db),old=db.v12.branches250?.find(b=>b.name===name);
  const row=branches.save(db,owner,{id:old?.id,name,code:name,gender:'mixed',managerUserId:user,isMain});
  let server=before;
  for(const changes of batch.batches(delta.diff(before,db),db)){
   const after=delta.apply(server,changes);
   rules.validate({before:server,after,actor:owner,changes,compactValidation350:true,operationId:'OP-BRANCH-680'});
   server=after;
  }
  return row;
 }
 change('North','M1',false);
 const north=db.users.find(u=>u.id==='M1'),south=db.users.find(u=>u.id==='M2');
 assert.equal(guard.central(north),false);
 assert.throws(()=>branches.save(db,north,{name:'Other',code:'ZZ',isMain:true}));
 change('North','M1',true);assert.equal(guard.central(north),true);
 change('South','M2',true);assert.equal(guard.central(north),false);assert.equal(guard.central(south),true);
 change('South','M2',false);assert.equal(guard.central(south),false);
 assert.equal(db.v12.branches250.filter(b=>b.isMain).length,0);
});
