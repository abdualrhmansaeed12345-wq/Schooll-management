'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const file=path.join(__dirname,'settings-http463.cjs');let s=fs.readFileSync(file,'utf8');
const anchor=" report.settings={oldRejectionCode:";assert.equal(s.split(anchor).length,2);
const addition=`
 // Real UI/core fixtures pass through registration, C# scope, Jint and SQL receipts.
 const fixtureFile=path.join(root,'Tests/SyncAudit463/inventory-fixtures463.json'),inventoryFixtures=JSON.parse(fs.readFileSync(fixtureFile,'utf8'));
 report.inventoryFixtureSha256=digest(fixtureFile);report.inventoryChecks=[];
 for(const [index,fixtureName]of ['policy_create','category_create','unit_create'].entries()){
  const f=inventoryFixtures[fixtureName];assert(f&&f.before&&f.after&&Array.isArray(f.changes));
  const school='SCH-IN'+'ABC'[index]+tag,pass='Synthetic-inventory-463-'+index,packet=seed(school,pass),database=copy(f.before),actor=f.actor;
  database.settings={...database.settings,schoolCode:school,schoolName:school,workspaceOfficialAuthenticated:true};
  database.v12={...database.v12,tenant:{...database.v12?.tenant,schoolId:school,registered:false,revision:0}};
  database.users=(database.users||[]).map((u,i)=>{const value={...u,...protectedUser(String(u.id),String(u.username||'fixtureuser'+i),pass+'-user'+i,String(u.role||'teacher')),name:u.name||'Synthetic fixture user',...((u.isFullAdmin===true)?{isFullAdmin:true}:{})};delete value.password;return value;});
  const user=database.users.find(u=>String(u.id)===String(actor.id));assert(user,'fixture actor must exist');Object.assign(user,protectedUser(String(actor.id),String(actor.username||user.username),pass,String(actor.role||user.role)),{name:actor.name||user.name,...(actor.isFullAdmin===true?{isFullAdmin:true}:{})});
  Object.assign(packet,{database,username:user.username,password:pass,schoolName:school});
  const registration=await post(packet);check(registration.roundtripVerified===true,fixtureName+' fixture school registers normally');
  const device='SYNTHETIC-463-IN-'+index+'-A',device2='SYNTHETIC-463-IN-'+index+'-B',login=await post({...loginPacket(school,pass,device),username:user.username}),login2=await post({...loginPacket(school,pass,device2),username:user.username});
  check(login.ok&&login2.ok,fixtureName+' two installations authenticate');
  const auth={...withGrant(school,pass,device,login.managerCredential375),username:user.username},auth2={...withGrant(school,pass,device2,login2.managerCredential375),username:user.username},before=copy(login.database),revision=Number(registration.revision);
  if(fixtureName==='policy_create'){
   for(const negativeName of ['tampered_policy','smuggled_movement']){
    const badFixture=inventoryFixtures[negativeName],negative=wire(copy(badFixture.changes),revision,'settings','inventoryManagement292'),answer=await post({...auth,action:'sync_push',operations:[negative]});
    report.inventoryChecks.push({fixture:negativeName,response:answer});save();
    check(answer.rejectedOperations?.some(x=>x.operationId===negative.operationId)&&!answer.acknowledgedOperationIds?.includes(negative.operationId),negativeName+' is rejected by full HTTP/native validation');
    const status=(await post({...auth,action:'sync_status',operationIds:[negative.operationId]})).operations[0];check(status.phase==='Failed'&&status.revision===0&&status.payloadHash===negative.payloadHash,negativeName+' retains genuine Failed receipt without applied revision');
   }
   const unchanged=await post({...auth2,action:'sync_pull',after:revision});check(unchanged.revision===revision&&unchanged.changes.length===0,'rejected inventory tampering and cross-module movement leave no persisted effect');
  }
  const operation=wire(copy(f.changes),revision,fixtureName==='policy_create'?'settings':fixtureName==='unit_create'?'inventoryUnits292':'inventoryCategories292',fixtureName==='policy_create'?'inventoryManagement292':fixtureName==='unit_create'?'UNIT463':'CAT463'),answer=await post({...auth,action:'sync_push',operations:[operation]});
  report.inventoryChecks.push({fixture:fixtureName,response:answer});save();
  check(answer.ok&&answer.acknowledgedOperationIds?.includes(operation.operationId)&&answer.rejectedOperations.length===0,fixtureName+' receives genuine HTTP ACK');
  const status=(await post({...auth,action:'sync_status',operationIds:[operation.operationId]})).operations[0];check(status.phase==='Applied'&&status.revision>revision&&status.payloadHash===operation.payloadHash,fixtureName+' Applied receipt preserves exact original hash');
  const pull=await post({...auth2,action:'sync_pull',after:revision}),second=D.apply(copy(before),pull.changes),expected=D.apply(copy(before),copy(f.changes));
  const roots=[...new Set(f.changes.map(c=>c.path[0]))];for(const name of roots)assert.deepEqual(canonical(second[name]),canonical(expected[name]),fixtureName+' complete root '+name);
  check(true,fixtureName+' second installation receives every touched setting/definition/audit field');
  const replay=await post({...auth,action:'sync_push',operations:[operation]}),noChange=await post({...auth2,action:'sync_pull',after:pull.revision});
  check(replay.ok&&replay.acknowledgedOperationIds?.includes(operation.operationId)&&replay.rejectedOperations.length===0&&noChange.revision===pull.revision&&noChange.changes.length===0,fixtureName+' retry has no duplicate ledger, reference or revision');
 }
 assert.equal(digest(fixtureFile),report.inventoryFixtureSha256,'Inventory fixture changed during acceptance');
`;
s=s.replace(anchor,addition+anchor);fs.writeFileSync(file,s);console.log(JSON.stringify({inventoryAdded:true,file}));
