const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{webcrypto}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),C=require(path.join(raw,'hosted-school489-core.js')),Connections=require(path.join(raw,'school-connection-core.js'));
const source=fs.readFileSync(path.join(raw,'hosted-school489.js'),'utf8'),html=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const seed=html.slice(html.indexOf('function defaultDb(){'),html.indexOf('// Roll back a year creation'));
const ep='https://synthetic-host.example/api/sync',input={endpoint:ep,schoolName:'Synthetic School 489',username:'owner489',password:'Synthetic489Pass7',confirmPassword:'Synthetic489Pass7',invite:'A'.repeat(43)};
const clone=x=>JSON.parse(JSON.stringify(x));
function harness(options={}){
 const state=options.state||{drafts:new Map(),profiles:new Map(),server:new Map()},calls=[],nativeCalls=[],mounts=[],storage=new Map();
 const original={settings:{schoolCode:'SCH-AAAAAA',syncUrl:'https://original.example/api/sync'},students:[{id:9,name:'Original retained'}],_localSyncAck317:{operations:[{id:'immutable-A',status:'Rejected',payloadHash:'same'}]}};
 const originJSON=JSON.stringify(original);
 const document={readyState:'loading',addEventListener(){},getElementById(){return null}};
 const w={document,currentUser:null,db:original,__schoolNativeHost:true,__schoolNativeHosted489:true,__schoolNativeMultiSchool489:true,__workspaceEpoch:'E489',__schoolUiGeneration313:'D489',crypto:webcrypto,TextEncoder,TextDecoder,URL,URLSearchParams,Uint8Array,setTimeout,clearTimeout,console,FormData,SchoolHostedCore489:C,SchoolConnectionCore:Connections,SchoolSetupCore:require(path.join(raw,'school-setup-core.js')),SchoolWorkspaceCore:require(path.join(raw,'workspace-core.js')),SchoolGradePolicyCore:require(path.join(raw,'grade-policy-core.js')),SchoolOfflineData:{installationId:()=> 'synthetic-device-489-fixed'},SchoolEntryIsolation:{demo:false},SchoolServer:{defaultEndpoint:''},localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)||null},SchoolWorkspaceEntry:{loginSchool489:async(u,password,id)=>{mounts.push({u,id});assert.equal(password,input.password);}}};
 for(const [key,file]of [['SchoolStudentManagement292Core','student-management292-core.js'],['SchoolYearClosing292Core','year-closing292-core.js'],['SchoolAccountingV56Core','accounting-v56-core.js'],['SchoolLedger250','ledger250-core.js']])w[key]=require(path.join(raw,file));
 w.window=w;
 w.schoolAppNavigate=url=>{const parsed=new URL(url),id=parsed.searchParams.get('id'),q=clone(w.__schoolHostedRequests489[id]);nativeCalls.push(q.action);
  queueMicrotask(async()=>{try{await options.beforeNative?.(q,w,state);let result;
   if(q.action==='draft-read')result={ok:true,database:state.drafts.get(q.endpoint+'|'+q.username)||null};
   else if(q.action==='draft-save'){if(options.denyAdmission)throw Error('SIGNED_ADMISSION_REQUIRED');const key=q.endpoint+'|'+q.username;if(state.drafts.has(key))throw Error('EXISTING_DRAFT');state.drafts.set(key,clone(q.database));if(options.loseDraftAck)throw Error('DRAFT_ACK_LOST');result={ok:true,database:clone(q.database)};}
   else if(q.action==='profile')result={ok:true,profile:state.profiles.get(q.schoolId)||null};
   else if(q.action==='trust'){if(options.failTrust)throw Error('HOSTED_IDENTITY_NOT_CONFIRMED');const value={version:1,schoolId:q.schoolId,endpoint:q.endpoint,mode:'hosted-primary489'};state.profiles.set(q.schoolId,value);result={ok:true,profile:value};}
   else throw Error('NATIVE_ACTION');await options.afterNative?.(q,w,state);w.SchoolHosted489.receive(id,result);
  }catch(error){w.SchoolHosted489.receive(id,{ok:false,message:error.message,code:error.code});}});return true;};
 w.v1392WebPost=async(endpoint,q)=>{calls.push({endpoint,body:clone(q)});assert.equal(endpoint,ep);await options.beforePost?.(q,w,state);
  if(q.action==='health')return{ok:true,hostedPrimary489Version:1,hostedRegistration489Enabled:true,hostedEndpoint489:ep,storageWritable:true,syncAckVersion:317,operationDeltaVersion:1,...options.health};
  if(q.action==='ping'){if(options.pingError)throw Object.assign(Error(options.pingError),{code:options.pingError});if(!state.server.has(q.schoolId))throw Object.assign(Error('missing'),{code:'SCHOOL_NOT_REGISTERED'});return {ok:true,schoolId:q.schoolId,revision:0,...options.pingReply};}
  if(q.action==='hosted_register489'){if(options.registrationError)throw Object.assign(Error(options.registrationError),{code:options.registrationError});assert.equal(q.registrationInvite489,input.invite);state.server.set(q.schoolId,clone(q.database));if(options.loseRegisterAck)throw Object.assign(Error('ACK_LOST'),{code:'SYNC_ACK_TIMEOUT'});return {ok:true,schoolId:q.schoolId,revision:0,roundtripVerified:true,hostedPrimary489Version:1,endpoint:ep,...options.receipt};}
  throw Error('HTTP_ACTION');};
 const context=vm.createContext(w);vm.runInContext(seed,context,{filename:'actual-index-defaultDb489'});vm.runInContext(source,context,{filename:'hosted-school489.js'});
 return {w,state,calls,nativeCalls,mounts,originJSON,create:args=>w.SchoolHosted489.create({...input,...args}),unchanged:()=>assert.equal(JSON.stringify(w.db),originJSON)};
}
test('strict HTTPS canonical endpoint supports public subpath and rejects redirect/userinfo/query/IP/local',()=>{
 assert.equal(C.endpoint('https://SCHOOL.EXAMPLE/school/api/sync/'),'https://school.example/school/api/sync');
 for(const value of ['http://x.example/api/sync','https://x.example/api/sync?token=x','https://user@x.example/api/sync','https://x.example/api/sync#x','https://127.0.0.1/api/sync','https://10.0.0.1/api/sync','https://school.local/api/sync','https://x.example\\other/api/sync','https://x.example/other.php'])assert.throws(()=>C.endpoint(value));
});
test('fresh identity uses secure randomness and never a current school cache',()=>{const a=C.identity(webcrypto),b=C.identity(webcrypto);assert.match(a.schoolId,/^SCH-[A-Z2-9]{24}$/);assert.notEqual(a.schoolId,b.schoolId);assert.notEqual(a.token,b.token);assert.throws(()=>C.identity({}));});
test('public hosted card roundtrips without manager secret or invite',()=>{const code=Connections.create({endpoint:ep,schoolId:'SCH-BBBBBB',schoolName:'Test',username:'teacher',hostedPrimary489:true}),card=Connections.parse(code);assert.equal(card.hp,1);assert.equal(card.e,ep);assert.deepEqual(Object.keys(card).sort(),['e','hp','n','s','u','v']);});
test('hosted card permits school-wide code with no username',()=>{const code=Connections.create({endpoint:ep,schoolId:'SCH-BBBBBB',schoolName:'Test',hostedPrimary489:true});assert.equal(Connections.parse(code).u,'');});
test('creation uses actual defaultDb and real PBKDF2, commits draft before any network and mounts only confirmed school',async()=>{
 const h=harness();await h.create();const data=[...h.state.drafts.values()][0];assert.equal(h.nativeCalls[0],'draft-read');assert.equal(h.nativeCalls[1],'draft-save');assert.equal(h.calls[0].body.action,'health');assert.equal(h.calls[2].body.action,'hosted_register489');assert.equal(h.mounts.length,1);assert.notEqual(data.settings.schoolCode,h.w.db.settings.schoolCode);assert.match(data.users[0].passwordHash,/^PBKDF2-SHA256\$600000\$/);assert.equal(JSON.stringify(data).includes(input.password),false);assert.equal(JSON.stringify(data).includes(input.invite),false);assert.equal(data.students.length,0);assert.equal(data.users.length,1);h.unchanged();
 fs.mkdirSync(path.join(root,'artifacts/Update489'),{recursive:true});
 fs.writeFileSync(path.join(root,'artifacts/Update489/HostedClient489Fixture.json'),JSON.stringify({database:data,username:input.username,password:input.password,endpoint:ep},null,2));
});
test('lost registration ACK resumes existing school via authenticated ping without a second create or changed draft',async()=>{
 const first=harness({loseRegisterAck:true});await assert.rejects(first.create(),/ACK_LOST/);const before=JSON.stringify([...first.state.drafts.values()][0]);assert.equal(first.mounts.length,0);
 const retry=harness({state:first.state});await retry.create({invite:''});assert.equal(retry.calls.filter(x=>x.body.action==='hosted_register489').length,0);assert.equal(retry.mounts.length,1);assert.equal(JSON.stringify([...retry.state.drafts.values()][0]),before);first.unchanged();retry.unchanged();
});
test('lost local draft ACK sends no request and restart reuses exact committed draft',async()=>{
 const first=harness({loseDraftAck:true});await assert.rejects(first.create(),/DRAFT_ACK_LOST/);assert.equal(first.calls.length,0);const before=JSON.stringify([...first.state.drafts.values()][0]);const retry=harness({state:first.state});await retry.create();assert.equal(retry.nativeCalls.includes('draft-save'),false);assert.equal(JSON.stringify([...retry.state.drafts.values()][0]),before);
});
for(const code of ['HOSTED_INVITE_EXPIRED','HOSTED_INVITE_USED','HOSTED_INVITE_INVALID'])test('server '+code+' retains draft and never opens an unconfirmed school',async()=>{
 const h=harness({registrationError:code});await assert.rejects(h.create(),new RegExp(code));assert.equal(h.state.drafts.size,1);assert.equal(h.mounts.length,0);h.unchanged();
});
test('retry after rejected create keeps school/token/owner hash/IDs/timestamps byte-for-byte',async()=>{
 const first=harness({registrationError:'HOSTED_INVITE_EXPIRED'});await assert.rejects(first.create());const sent=JSON.stringify(first.calls.find(x=>x.body.action==='hosted_register489').body.database);const retry=harness({state:first.state});await retry.create();assert.equal(JSON.stringify(retry.calls.find(x=>x.body.action==='hosted_register489').body.database),sent);
});
test('changed school name cannot regenerate a pending draft',async()=>{const a=harness({registrationError:'WAIT'});await assert.rejects(a.create());const b=harness({state:a.state});await assert.rejects(b.create({schoolName:'Different school'}),/مسودة/);assert.equal(b.calls.length,0);});
test('wrong password cannot reuse or overwrite a pending draft',async()=>{const a=harness({registrationError:'WAIT'});await assert.rejects(a.create());const b=harness({state:a.state});await assert.rejects(b.create({password:'Different489Pass7',confirmPassword:'Different489Pass7'}),/كلمة المرور/);assert.equal(b.calls.length,0);});
test('signed Windows admission denial happens before sending credentials or creating a school',async()=>{const h=harness({denyAdmission:true});await assert.rejects(h.create(),/SIGNED_ADMISSION_REQUIRED/);assert.equal(h.calls.length,0);h.unchanged();});
for(const health of [{hostedEndpoint489:'https://other.example/api/sync'},{hostedPrimary489Version:0},{storageWritable:false},{syncAckVersion:0},{operationDeltaVersion:0}])test('unconfirmed provider capability refuses credentials: '+JSON.stringify(health),async()=>{
 const h=harness({health});await assert.rejects(h.create(),/جاهزة/);assert.deepEqual(h.calls.map(x=>x.body.action),['health']);assert.equal(h.mounts.length,0);
});
test('disabled new registration can resume an already created school',async()=>{const first=harness({loseRegisterAck:true});await assert.rejects(first.create());const retry=harness({state:first.state,health:{hostedRegistration489Enabled:false}});await retry.create({invite:''});assert.equal(retry.mounts.length,1);assert.equal(retry.calls.some(x=>x.body.action==='hosted_register489'),false);});
test('disabled new registration does not consume an invite',async()=>{const h=harness({health:{hostedRegistration489Enabled:false}});await assert.rejects(h.create(),/جاهزة/);assert.equal(h.calls.some(x=>x.body.action==='hosted_register489'),false);});
test('network or login failure on ping never authorizes creating another school',async()=>{for(const pingError of ['LOGIN_FAILED','NETWORK_TIMEOUT']){const h=harness({pingError});await assert.rejects(h.create(),new RegExp(pingError));assert.equal(h.calls.some(x=>x.body.action==='hosted_register489'),false);}});
for(const receipt of [{schoolId:'SCH-WRONGW'},{endpoint:'https://other.example/api/sync'},{roundtripVerified:false},{revision:-1},{revision:1.5},{hostedPrimary489Version:0}])test('bad creation receipt blocks trust and mount: '+JSON.stringify(receipt),async()=>{
 const h=harness({receipt});await assert.rejects(h.create(),/إيصال/);assert.equal(h.nativeCalls.includes('trust'),false);assert.equal(h.mounts.length,0);h.unchanged();
});
test('trust failure after creation can resume by ping with the same authority',async()=>{const first=harness({failTrust:true});await assert.rejects(first.create(),/HOSTED_IDENTITY/);const next=harness({state:first.state});await next.create({invite:''});assert.equal(next.calls.some(x=>x.body.action==='hosted_register489'),false);assert.equal(next.mounts.length,1);});
test('late public health response cannot send credentials after a workspace switch',async()=>{const h=harness({beforePost:async(q,w)=>{if(q.action==='health')w.__workspaceEpoch='different';}});await assert.rejects(h.create(),/تغيّرت/);assert.equal(h.calls.length,1);h.unchanged();});
test('late registration response leaves committed server school and draft but never mounts over another login',async()=>{const h=harness({beforePost:async(q,w)=>{if(q.action==='hosted_register489')w.currentUser={id:'other'};}});await assert.rejects(h.create(),/تغيّرت/);assert.equal(h.state.server.size,1);assert.equal(h.mounts.length,0);h.unchanged();});
test('double submit cannot create duplicate drafts or requests',async()=>{const h=harness();const first=h.create();await assert.rejects(h.create(),/انتظر/);await first;assert.equal(h.state.drafts.size,1);assert.equal(h.calls.filter(x=>x.body.action==='hosted_register489').length,1);});
test('demo and logged-in sessions cannot start hosted creation',async()=>{for(const mode of ['demo','login']){const h=harness();if(mode==='demo')h.w.SchoolEntryIsolation.demo=true;else h.w.currentUser={id:1};await assert.rejects(h.create(),/الدخول الرسمية|هذا الجهاز مرتبط بمدرسة/);assert.equal(h.nativeCalls.length,0);assert.equal(h.calls.length,0);}});
test('remembered hosted profile requires native lookup and exact selected endpoint',async()=>{
 const h=harness();h.state.profiles.set('SCH-BBBBBB',{version:1,schoolId:'SCH-BBBBBB',endpoint:ep,mode:'hosted-primary489'});assert.deepEqual(clone(await h.w.SchoolHosted489.prepareLogin('SCH-BBBBBB','')),{schoolId:'SCH-BBBBBB',endpoint:ep});await assert.rejects(h.w.SchoolHosted489.prepareLogin('SCH-BBBBBB','https://other.example/api/sync'),/لا يطابق/);assert.equal(h.nativeCalls.filter(x=>x==='profile').length,1);
});
test('public card acceptance updates only target profile, not source school/outbox',async()=>{const h=harness(),card=Connections.create({endpoint:ep,schoolId:'SCH-BBBBBB',schoolName:'B',hostedPrimary489:true});await h.w.SchoolHosted489.acceptCard(card);h.unchanged();assert.equal(h.calls.length,0);assert.equal(h.state.profiles.size,1);});
