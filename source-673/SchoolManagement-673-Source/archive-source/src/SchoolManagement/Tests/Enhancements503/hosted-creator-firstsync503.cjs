'use strict';
// Real service/TLS/PostgreSQL are supplied only by the reviewed owned runner.
// Native workspace switching and native SQLite receipts are explicit adapters.
// This module never starts a process, resolves DNS or opens a network socket.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const productFiles494=['admin-auto-sync.js','entry-workspace.js','sync-profile-core.js','sync-provider-core412.js','sync-endpoint.js','school-connection-core.js','school-server.js','admin-school-link.js','reliable-sync.js','operation-delta250.js','operation-batch305.js','sync-ack317.js','sync-merge.js','index.html'];
module.exports=async function(h){
 const {root,area,api,post,check,copy,sqlJson,q}=h,raw=path.join(root,'Resources/Raw'),start=h.report.checks.length;
 assert.equal(api,'https://school503.fixture.test:58591/api/sync');assert.equal(path.basename(area).startsWith('HttpHosted503-'),true);
 const read=file=>fs.readFileSync(path.join(raw,file),'utf8'),fixture=JSON.parse(fs.readFileSync(path.join(root,'artifacts/Update503/HostedCreator503Fixture.json'),'utf8'));
 const {harness}=require(path.join(root,'Tests/AutoSync493/harness.cjs'));
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',schoolId='SCH-'+[...crypto.randomBytes(20)].map(b=>alphabet[b%alphabet.length]).join(''),device='SYNTHETIC-FRESH494-'+crypto.randomUUID(),token='SYNTHETIC-TOKEN494-'+crypto.randomUUID();
 const database=copy(fixture.database);database.settings={...database.settings,schoolCode:schoolId,syncUrl:api,syncApiUrl:api,syncToken:token};database.v12.tenant={...database.v12.tenant,schoolId,endpoint:api,registered:false,revision:0};
 const invite=h.issueInvite(),registration={action:'hosted_register489',registrationInvite489:invite.registrationInvite489,hostedEndpoint489:api,schoolId,schoolName:database.settings.schoolName||'Synthetic isolated 494',token,username:fixture.username,password:fixture.password,installationId:device,deviceId:device,database};
 const created=await post(registration);check(created.ok===true&&created.roundtripVerified===true&&created.revision===0&&created.endpoint===api,'494 real hosted registration creates a fresh fixture school at revision zero');
 const index=read('index.html'),networkStart=index.indexOf('<script id="school-v1392-sync-device-final">'),configStart=index.indexOf('function syncConfig1392()',networkStart),configEnd=index.indexOf('async function webPost1392(',configStart),sendStart=index.indexOf('window.v1392SyncRequest=async function(action,payload)',configEnd),sendEnd=index.indexOf("['v137SyncRequest'",sendStart);
 assert(networkStart>=0&&configStart>networkStart&&configEnd>configStart&&sendStart>configEnd&&sendEnd>sendStart);
 const wrapper=index.slice(configStart,configEnd)+index.slice(sendStart,sendEnd),clientVersion=index.slice(networkStart,configStart).match(/var V1392='([0-9.]+)'/)?.[1],requests=[],mounted=[];assert(clientVersion);
 const source={settings:{schoolCode:'SCH-SOURCE494',syncUrl:'https://source.fixture.invalid/api/sync'},users:[],students:[{id:'RETAINED494',name:'Synthetic source record'}],years:[],v12:{tenant:{schoolId:'SCH-SOURCE494',registered:true,revision:1}},_localSyncAck317:{operations:[{operationId:'SOURCE-ORIGINAL494',payloadHash:'a'.repeat(64),status:'Rejected',payload:{fixed:true}}]}};
 function atomicFixture(file,json){assert.equal(path.dirname(file),area);const temp=file+'.next',fd=fs.openSync(temp,'w');try{fs.writeFileSync(fd,json,'utf8');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(temp,file);}
 function environment(data,installation,file,{loggedIn=false}={}){
  const x=harness({native:true,desktop:false,remember:false}),w=x.w,d=x.doc;w.db=copy(data);w.currentUser=loggedIn?w.db.users.find(u=>u.username===fixture.username):null;
  // Explicit user-input adapter for the current once-per-device key form.
  // Account authentication, key verification and the download still use real HTTP.
  function element(){const nodes=new Map();return {value:'',hidden:false,isConnected:true,events:{},classList:{add(){},remove(){}},focus(){},select(){},remove(){this.removed=true;},querySelector(s){if(!nodes.has(s))nodes.set(s,element());return nodes.get(s);},querySelectorAll(s){return s==='input'?[this.querySelector('#aalSchoolCode'),this.querySelector('#aalSecurityKey')]:[];},addEventListener(n,f){this.events[n]=f;}};}
  const createElement=d.createElement,appendChild=d.body.appendChild.bind(d.body);d.createElement=tag=>tag==='main'?element():createElement(tag);d.documentElement=element();d.body.appendChild=page=>{if(page.id!=='adminAccountHome')return appendChild(page);assert.notEqual(installation,device,'Creator must use confirmed draft key without unknown-key prompt');queueMicrotask(async()=>{page.querySelector('#aalSecurityKey').value=token;await page.querySelector('form').events.submit({preventDefault(){}});if(!page.removed){console.error('Synthetic first-device form: '+page.querySelector('#aalStatus').textContent);page.querySelector('[data-account-exit]').onclick();}});};
  w.__schoolNativeMultiSchool489=true;w.__schoolNativeInstallationId=installation;w.__workspaceEpoch='SYNTHETIC-EPOCH494-'+crypto.randomUUID();w.__schoolUiGeneration313='SYNTHETIC-DOCUMENT494';w.__v113SessionPassword=loggedIn?fixture.password:'';w.document=d;w.crypto=crypto.webcrypto;w.window=w;
  w.SchoolEntryIsolation={native:true,demo:false,locked:()=>true,officialData:()=>true};w.SchoolOfflineData.installationId=()=>installation;
  w.SchoolHosted489={firstOwnerKey503:(ep,id,name)=>!loggedIn&&installation===device&&ep===api&&id===schoolId&&name===fixture.username?token:'',profile:id=>id===schoolId?{version:1,schoolId,endpoint:api,mode:'hosted-primary489'}:null};
  w.SchoolHybrid435={prepareLogin:async(id,endpoint)=>{assert.equal(id,schoolId);assert(endpoint===''||endpoint===api);return{schoolId,endpoint:api};},canUseLocal:()=>false};
  w.SchoolLogin={assertCurrent490:(name,password,id)=>{assert.equal(name,fixture.username);assert.equal(password,fixture.password);if(id)assert.equal(id,schoolId);}};
  w.SchoolPassword={matches:async()=>{throw Error('Fixture requires real fresh credential authentication');}};
  const rawRequest=async(endpoint,body)=>{
   assert.equal(endpoint,api);requests.push({action:body.action,schoolId:body.schoolId||'',operationIds:(body.operations||[]).map(op=>op.operationId)});
   const out=await post(copy(body));if(out.ok!==true||out.http>=400){const error=Error(out.message||'Synthetic service rejection');error.code=out.code||'HTTP_'+out.http;error.status=out.http;error.details=out;throw error;}return out;
  };
  w.v1392WebPost=rawRequest;
  const context=vm.createContext({window:w,document:d,navigator:w.navigator,localStorage:w.localStorage,URL,URLSearchParams,TextEncoder,TextDecoder,Uint8Array,structuredClone,console,crypto:crypto.webcrypto,queueMicrotask,setTimeout,clearTimeout,CustomEvent:w.CustomEvent,webPost1392:rawRequest,db1392:()=>w.db,user1392:()=>w.currentUser,syncDeviceIdentity1392:()=>installation,V1392:clientVersion});
  for(const file of ['sync-provider-core412.js','school-connection-core.js','sync-profile-core.js','sync-endpoint.js','reliable-sync.js','operation-batch305.js','sync-ack317.js','operation-sync250.js','school-server.js','admin-school-link.js'])vm.runInContext(read(file),context,{filename:'actual-'+file});
  vm.runInContext(wrapper,context,{filename:'actual-index-sync-request494'});
  const nativeSave=w.v139NativeSaveJson;w.v139NativeSaveJson=json=>{const prepared=w.SchoolAutoSync.prepareLocalJson(json);atomicFixture(file,prepared);return nativeSave(prepared);};
  w.schoolAppNavigate=url=>{
   const parsed=new URL(url),id=parsed.searchParams.get('id');assert.equal(parsed.protocol,'schoolapp:');
   queueMicrotask(()=>{try{
    if(parsed.hostname==='workspace-school-read489')w.SchoolWorkspaceEntry.receive(id,{ok:true,database:null,cacheHash:'',workspaceFile:path.basename(file)});
    else if(parsed.hostname==='workspace-school-login489'){
     const transfer=w.__workspaceSchoolLogin489;assert.equal(transfer.schoolId,schoolId);assert.equal(transfer.username,fixture.username);assert.equal(transfer.password,fixture.password);assert.equal(transfer.cacheHash,'');assert.equal(transfer.expectedCacheHash,'');
     const bytes=JSON.stringify(transfer.database);atomicFixture(file,bytes);mounted.push({installation,file,bytes:Buffer.byteLength(bytes)});w.SchoolWorkspaceEntry.receive(id,{ok:true});
    }else throw Error('Unexpected native fixture command '+parsed.hostname);
   }catch(error){w.SchoolWorkspaceEntry.receive(id,{ok:false,message:error.message});}});return true;
  };
  vm.runInContext(read('entry-workspace.js'),context,{filename:'actual-entry-workspace.js'});
  return{x,w,context,file,rawRequest};
 }
 const fileA=path.join(area,'synthetic-client494-A.json'),origin=environment(source,device,fileA),sourceBefore=JSON.stringify(origin.w.db);
 check(await origin.w.SchoolWorkspaceEntry.loginSchool489(fixture.username,fixture.password,schoolId)===true,'494 actual SchoolServer and manager login wrapper authenticate and mount the isolated school');
 check(JSON.stringify(origin.w.db)===sourceBefore&&origin.w.SchoolAutoSync.baseline()===null,'494 isolated bootstrap leaves source school and original rejected operation untouched');
 const firstSaved=JSON.parse(fs.readFileSync(fileA,'utf8'));check(firstSaved._localSync302?.revision===0&&firstSaved._localSync302.schoolId===schoolId&&firstSaved._localSync302.endpoint===api,'494 native workspace bytes contain the real authenticated revision-zero baseline');
 check(!Object.hasOwn(firstSaved.v12,'scopedBootstrap')&&!Object.hasOwn(firstSaved.v12,'scopedUsername'),'494 fresh full manager inherits the exact server scope fields without adding neutral hints');
 const client=environment(firstSaved,device,fileA,{loggedIn:true}),cfg={endpoint:api,schoolId};
 check(client.w.SchoolAdminSchoolLink.trustedHere424(client.w.currentUser,cfg)===true,'494 mounted account satisfies the actual installation-bound manager trust predicate');
 check(client.w.SchoolAutoSync.baseline()?.revision===0,'494 actual coordinator reconstructs baseline after disk reload without rememberLogin seeding');
 check(await client.w.SchoolAutoSync.run(true)===true,'503 newly-created school synchronizes before adding any operation');check((client.w.db._localSyncAck317?.operations||[]).length===0&&client.w.SchoolAutoSync.baseline()?.revision===0,'503 empty first sync creates no spurious operation or revision');
 const changedName='Synthetic verified first sync 494 '+schoolId.slice(-6);client.w.db.settings.schoolName=changedName;
 check(await client.w.SchoolAutoSync.run(true)===true,'494 actual coordinator and immutable planner complete the first real hosted synchronization');
 const journal=client.w.db._localSyncAck317,operations=journal?.operations||[],revision=client.w.SchoolAutoSync.baseline()?.revision;
 check(operations.length===1&&operations.every(op=>op.status==='Acknowledged')&&journal.groups.every(group=>group.completed)&&Number.isSafeInteger(revision)&&revision>0,'494 original first-operation ACK and completed group are durably accepted');
 const originals=operations.map(op=>client.w.SchoolSyncAck317.wireOperation(op));
 check(originals.every(op=>crypto.createHash('sha256').update(op.payloadJson).digest('hex')===op.payloadHash),'494 actual planner retains exact immutable payload bytes and SHA256 hashes');
 const sqlRows=()=>sqlJson('SELECT coalesce(json_agg(x),\'[]\'::json)::text FROM (SELECT operation_id AS id,payload_hash AS hash,status,result_revision AS revision FROM native_operations WHERE school_id='+q(schoolId)+' ORDER BY operation_id) x');
 const receipts=sqlRows();check(receipts.length===originals.length&&receipts.every(row=>row.status==='Applied'&&originals.some(op=>op.operationId===row.id&&op.payloadHash===row.hash)&&row.revision===revision),'494 PostgreSQL receipts match the original operation IDs, payload hashes and accepted revision');
 const grant=client.w.db.settings.managerCredential375.credential,auth={schoolId,username:fixture.username,password:fixture.password,installationId:device,deviceId:device,managerCredential375:grant};
 const replay=await post({...auth,action:'sync_push',operations:copy(originals)});check(replay.ok===true&&replay.serverRevision===revision&&replay.operations.every(op=>op.alreadyApplied===true)&&sqlRows().length===receipts.length,'494 exact original-wire retry is idempotent and creates no new receipt or revision');
 const finalSaved=JSON.parse(fs.readFileSync(fileA,'utf8'));check(finalSaved._localSync302?.revision===revision&&finalSaved._localSyncAck317.operations.every(op=>op.status==='Acknowledged'),'494 durable fixture snapshot contains the accepted baseline and original ACK state together');
 const restart=environment(finalSaved,device,fileA,{loggedIn:true}),beforePush=requests.filter(row=>row.action==='sync_push').length;check(await restart.w.SchoolAutoSync.run(true)===true,'494 restarted actual coordinator confirms the accepted school without recreating a baseline');check(requests.filter(row=>row.action==='sync_push').length===beforePush&&sqlRows().length===receipts.length,'494 restart sends no duplicate first operation');
 const secondDevice='SYNTHETIC-SECOND494-'+crypto.randomUUID(),fileB=path.join(area,'synthetic-client494-B.json'),second=environment(source,secondDevice,fileB);check(await second.w.SchoolWorkspaceEntry.loginSchool489(fixture.username,fixture.password,schoolId)===true,'494 independent second installation authenticates the same hosted school');
 const secondSaved=JSON.parse(fs.readFileSync(fileB,'utf8'));check(secondSaved.settings.schoolName===changedName&&secondSaved._localSync302?.revision===revision,'494 second installation downloads the committed first edit and exact accepted revision');
 const a=client.w.SchoolDelta250.uploadSnapshot346(finalSaved),b=client.w.SchoolDelta250.uploadSnapshot346(secondSaved);check(client.w.SchoolDelta250.diff(a,b).length===0,'494 both installations have equal business data while their device grants stay separate');
 return{ok:true,checks:h.report.checks.length-start,actualHostedRegistration:true,actualSchoolServerLogin:true,actualManagerWrapper:true,actualEntryWorkspace:true,actualCoordinator:true,actualOperationPlanner:true,actualAck317:true,realTlsAndPostgreSql:true,privateNetworkOnly:true,nativeWorkspaceAndPersistence:'Synthetic bridge plus atomic fsync file and receipt adapters; not native SQLite or a physical phone',operations:originals.map(op=>({operationId:op.operationId,payloadHash:op.payloadHash})),acceptedRevision:revision,requests:requests.length,sourceWorkspaceUnchanged:true,secondReplicaBusinessEqual:true};
};
module.exports.sourceFiles=[...productFiles494.map(file=>'Resources/Raw/'+file),'Tests/AutoSync493/harness.cjs','artifacts/Update503/HostedClient503Fixture.json'];
