'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const C=require('../../Resources/Raw/sync-profile-core.js');
for(const value of ['\u200fSCH-QRWBRJN\u200e',' sch–qrwbrjn ','ＳＣＨ－ＱＲＷＢＲＪＮ','SCH-QRW\u2066BRJN\u2069'])test('presentation-only school code canonicalized: '+JSON.stringify(value),()=>{assert.equal(C.schoolCode(value),'SCH-QRWBRJN');assert.equal(C.schoolValid(value),true);});
test('Arabic/Persian school-code digits normalize without permitting arbitrary characters',()=>{assert.equal(C.schoolCode('sch–ab٢۳cd'),'SCH-AB23CD');assert.equal(C.schoolValid('sch–ab٢۳cd'),true);for(const invalid of ['SCH-ABC!DE','SCH-AB CD EF','SCH-ABC01D','مدرسة','SCH-/../'])assert.equal(C.schoolValid(invalid),false);});
test('school normalization does not rewrite password or username fields',()=>{const s=read('Resources/Raw/school-server.js');assert(s.includes('username: username, password: password'));assert(!/schoolCode\((?:password|username)/.test(s));});
test('new school uses trusted HTTPS directory without sending credentials to unapproved destinations',async()=>{
 const vm=require('node:vm'),Connection=require('../../Resources/Raw/school-connection-core.js');
 const school='SCH-QATESTAB',directory='https://directory.fixture.invalid/api/sync',lookup='https://directory.fixture.invalid/public',approved='https://approved.fixture.invalid/api/sync',second='https://second.fixture.invalid/api/sync';
 async function scenario(reply,expectedCode,fallback=false){
  const calls=[],window={SchoolSyncProfileCore:C,SchoolConnectionCore:Connection,SchoolAccountDirectory:{endpoint:directory,lookupEndpoint:lookup,routeVersion:2,approvedEndpoints:[approved,second]},SchoolHybrid435:{prepareLogin:async(code,endpoint)=>{assert.equal(code,school);assert.equal(endpoint,directory);return null;}},v1392WebPost:async(address,body)=>{
   calls.push({address,body:JSON.parse(JSON.stringify(body))});
   if(body.action==='account_route'){
    assert.deepEqual(Object.keys(body).sort(),['action','schoolId']);
    if(fallback){if(address===lookup)throw Object.assign(Error('Synthetic directory unavailable'),{code:'SCHOOL_ROUTE_NOT_FOUND'});return {ok:true,directoryVersion:1,schoolId:school,path:'/api/sync'};}
    return reply;
   }
   assert.equal(address,approved);assert.equal(body.action,'account_login');assert.equal(body.password,'SyntheticOnlyPassword');assert.equal(body.passwordOnlyLogin461Version,1);
   return {ok:true,schoolId:school,database:{settings:{schoolCode:school},users:[{id:'qa',username:'qa'}],v12:{tenant:{schoolId:school}}},user:{id:'qa',username:'qa'}};
  }};
  vm.runInNewContext(read('Resources/Raw/school-server.js'),{window,URL});
  const login=window.SchoolServer.login('qa','SyntheticOnlyPassword',{endpoint:directory,schoolId:school},'SYNTHETIC-461-LOGIN-DEVICE');
  if(expectedCode){await assert.rejects(login,e=>e.code===expectedCode||expectedCode==='HTTPS_REQUIRED'&&/HTTPS/.test(e.message));assert(calls.every(call=>call.body.action==='account_route'));}
  else{const result=await login;assert(result.database);assert.equal(calls.filter(call=>call.body.action==='account_login').length,1);assert.equal(calls[0].address,lookup);assert.equal(calls.at(-1).address,approved);}
 }
 const valid={ok:true,directoryVersion:2,schoolId:school,endpoint:approved,credentialForwarding:false};
 await scenario(valid);
 await scenario({...valid,endpoint:'https://untrusted.fixture.invalid/api/sync'},'SCHOOL_DIRECTORY_ENDPOINT_UNAPPROVED');
 await scenario({...valid,schoolId:'SCH-OTHERAB'},'SCHOOL_DIRECTORY_RESPONSE_INVALID');
 await scenario({...valid,credentialForwarding:true},'SCHOOL_DIRECTORY_RESPONSE_INVALID');
 await scenario({...valid,endpoint:'http://approved.fixture.invalid/api/sync'},'HTTPS_REQUIRED');
 await scenario(null,'SCHOOL_ROUTE_AMBIGUOUS',true);
});
test('first login uses authorized automatic routes without requiring optional relay readiness on LAN',()=>{const s=read('MainPage.Hybrid435.cs'),begin=s.indexOf('if (action is "login-profile"'),end=s.indexOf('else if (action == "pair")',begin),branch=s.slice(begin,end);assert(branch.includes('VerifyPackagedPrimaryAsync'));assert(!branch.includes('VerifyCloudAsync'));assert(branch.includes('if (action == "login-check")'));});
test('native reachability diagnostics preserve trust failure and transport codes',()=>{const s=read('HybridConnectionProblem436.cs');assert(s.includes('HYBRID_TRUST_REJECTED'));assert(s.includes('HYBRID_LOCAL_UNAVAILABLE'));assert(s.includes('IsTrustFailure(error)'));assert(!s.includes('error.ToString()'));});
test('network change invalidates cached route but never resends an operation',()=>{const s=read('HybridHttpTransport435.cs'),start=s.indexOf('internal static void InvalidateRoutes436()'),end=s.indexOf('private static Clients Get(',start),body=s.slice(start,end);assert(body.includes('LocalVerifiedUntil'));assert(!body.includes('SendAsync('));assert(!body.includes('Dispose('));const wake=read('MainPage.Network436.cs');assert(wake.includes('epoch == _workspaceEpoch'));assert(wake.includes('ticket.IsCancellationRequested'));assert(wake.includes('Task.Delay(350'));});
test('network signals use existing admin, office and portal queues',()=>{for(const file of ['admin-auto-sync.js','office-sync.js','portal.js'])assert(read('Resources/Raw/'+file).includes('school-network-changed436'));const bridge=read('Resources/Raw/hybrid-school435.js');assert(bridge.includes("native('login-check',{schoolId:code})"));assert(bridge.includes('w.currentUser||w.SchoolEntryIsolation?.demo||d.hidden'));});
test('update retains school app identity and increments version, without a real database bundled',()=>{const s=read('SchoolManagement.Mobile.csproj');assert(s.includes('<ApplicationId>com.alhumairi.schoolmanagement</ApplicationId>'));assert(s.includes('<ApplicationVersion>447</ApplicationVersion>'));assert(s.includes('<ApplicationDisplayVersion>13.10.255</ApplicationDisplayVersion>'));assert(!s.includes('EmbeddedResource Include="artifacts'));});
