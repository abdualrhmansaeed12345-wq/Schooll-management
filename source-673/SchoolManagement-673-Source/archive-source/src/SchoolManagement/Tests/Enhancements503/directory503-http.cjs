'use strict';
// Real HTTP/PostgreSQL, synthetic data only. Never attaches to an existing cluster.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),cp=require('node:child_process'),net=require('node:net'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||path.join(__dirname,'../..'));
const backend=path.resolve(process.argv[3]||path.join(root,'artifacts/Build435/Enrollment449-Backend-20261028/Backend'));
const publisher=path.resolve(process.argv[5]||path.join(root,'artifacts/Build435/Enrollment449-Publisher-20261028/win-x64'));
const pgBin=path.resolve(process.argv[4]||path.join(root,'artifacts/SchoolSetup/SourceFree-Release462-New/Dependencies/PostgreSQL/bin'));
const id=new Date().toISOString().replace(/\D/g,'')+'-'+crypto.randomBytes(4).toString('hex');
const area=path.join(root,'artifacts/Enrollment449-20261028/DirectoryFixture449-'+id),data=path.join(area,'pg-data');
const privateArea=path.join(os.tmpdir(),'SchoolDirectory449-'+id),issuerFile=path.join(privateArea,'issuer.pem');
assert(!fs.existsSync(area));fs.mkdirSync(area,{recursive:true});fs.mkdirSync(privateArea);
const result={protocol:1,syntheticOnly:true,productionTouched:false,area,startedUtc:new Date().toISOString(),tests:[],requests:0,cleanup:{},ok:false};
const stateFile=path.join(area,'STATE449.json'),reportFile=path.join(area,'HTTP_DIRECTORY449_RESULT.json');
const state=()=>fs.writeFileSync(stateFile,JSON.stringify({...result,tests:result.tests.map(t=>({name:t.name,ok:t.ok}))},null,2));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),hash=f=>sha(fs.readFileSync(f));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pgPort,apiPort,api=null,apiStopped=null,pgStarted=false,phase=0;
const sources=['Program.cs','SchoolManagement.SyncApi.csproj','Services/NativeSyncService.Registration.cs','Services/SchoolDirectory449Protocol.cs','Services/SchoolDirectory449Service.cs','Services/SchoolDirectory449Store.cs','Services/SchoolDirectory449Signer.cs','Services/SchoolDirectory449Routes.cs'].map(f=>'ServerV2/SchoolManagement.SyncApi/'+f).concat(['SchoolRouteAttestation449.cs','SchoolDirectoryAuthority449.cs','Tools/SchoolDirectory449/001-publisher-directory.sql','Tools/SchoolDirectory449/PublisherHost/Program.cs','Tools/SchoolDirectory449/PublisherHost/SchoolDirectory449.Publisher.csproj']);
const sqlDir=path.join(root,'ServerV2/SchoolManagement.SyncApi/Sql'),baseSql=fs.readdirSync(sqlDir).filter(f=>f.endsWith('.sql')).sort();assert.equal(baseSql.length,7);
const before=Object.fromEntries(sources.concat(baseSql.map(f=>'ServerV2/SchoolManagement.SyncApi/Sql/'+f)).map(f=>[f,hash(path.join(root,f))]));
result.sourceHashes=before;result.backendSha256=hash(path.join(backend,'SchoolManagement.SyncApi.dll'));result.publisherSha256=hash(path.join(publisher,'Directory503.dll'));
function run(label,exe,args,{input,timeout=30000,quiet=false,captureOutput=true}={}){
 const log=path.join(area,label+'.log');let r;
 if(captureOutput){r=cp.spawnSync(exe,args,{cwd:root,windowsHide:true,encoding:'utf8',input,timeout,maxBuffer:8*1024*1024});fs.writeFileSync(log,String(r.stdout||'')+String(r.stderr||''));}
 else{const fd=fs.openSync(log,'wx');try{r=cp.spawnSync(exe,args,{cwd:root,windowsHide:true,timeout,stdio:['ignore',fd,fd]});}finally{fs.closeSync(fd);}}
 if(r.error||r.status!==0)throw Error(label+' failed ('+(r.error?.code||r.status)+')');
 return quiet?'':String(r.stdout||'').trim();
}
function psql(sql,label='sql-'+(++phase),database='directory449qa'){
 return run(label,path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d',database,'-X','-v','ON_ERROR_STOP=1','-A','-t'],{input:sql});
}
function customerSql(sql){return psql(sql,'customer-sql-'+(++phase),'school449customerqa');}
async function portClosed(port){return await new Promise(resolve=>{const socket=net.createConnection({host:'127.0.0.1',port});socket.setTimeout(1500);socket.once('connect',()=>{socket.destroy();resolve(false);});socket.once('timeout',()=>{socket.destroy();resolve(false);});socket.once('error',error=>resolve(error.code==='ECONNREFUSED'));});}
async function freePort(){return await new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',reject);s.listen(0,'127.0.0.1',()=>{const port=s.address().port;s.close(e=>e?reject(e):resolve(port));});});}
async function test(name,work){const at=performance.now();await work();result.tests.push({name,ok:true,ms:Math.round(performance.now()-at)});state();}
async function request(route,body,{raw,expectedStatus}={}){
 const text=raw===undefined?JSON.stringify(body):raw;
 const r=await fetch('http://127.0.0.1:'+apiPort+route,{method:'POST',headers:{'Content-Type':'application/json'},body:text,signal:AbortSignal.timeout(12000),redirect:'error'});
 const response=await r.text();let json;try{json=JSON.parse(response);}catch{json=null;}
 result.requests++;
 fs.appendFileSync(path.join(area,'public-http-evidence.jsonl'),JSON.stringify({route,status:r.status,request:text,response:json??{unparsedBytes:Buffer.byteLength(response)}})+'\n');
 if(expectedStatus!==undefined)assert.equal(r.status,expectedStatus,route+': '+JSON.stringify(json));
 return {status:r.status,json,text:response};
}
const route=action=>'/api/school-directory/v1/'+action;
function owner(){const k=crypto.generateKeyPairSync('rsa',{modulusLength:3072});const spki=k.publicKey.export({type:'spki',format:'der'});return{...k,spki,fingerprint:sha(spki)};}
function envelope(key,payload,rawPayload){const bytes=Buffer.from(rawPayload??JSON.stringify(payload),'utf8');return{payload:bytes.toString('base64url'),signature:crypto.sign('sha256',Buffer.concat([Buffer.from('SchoolDirectory449\n'),bytes]),{key:key.privateKey,padding:crypto.constants.RSA_PKCS1_PSS_PADDING,saltLength:32}).toString('base64url')};}
function reserve(key,requestId=crypto.randomUUID()){const payload={protocol:1,purpose:'reserve',requestId,ownerPublicKey:key.spki.toString('base64url')};return{payload,body:envelope(key,payload)};}
function profile(school,tag='a'){return{version:1,schoolId:school,authorityId:'LAN435-'+tag.repeat(32),localEndpoint:'https://192.168.47.10:14443/api/sync',cloudEndpoint:'',certificateSha256:tag.repeat(64),mode:'local-relay',privateEndpoint:'https://100.101.47.10:14443/api/sync'};}
function publish(key,school,p,revision=0,requestId=crypto.randomUUID()){const payload={protocol:1,purpose:'publish',requestId,schoolId:school,expectedRevision:revision,profile:p};return{payload,body:envelope(key,payload)};}
function attestation(text,p,revision,publicKey){
 const a=text.split('.');assert.equal(a.length,3);assert.equal(a[0],'SCHR1');const bytes=Buffer.from(a[1],'base64url'),sig=Buffer.from(a[2],'base64url');assert.equal(sig.length,64);
 assert(crypto.verify('sha256',Buffer.concat([Buffer.from('SchoolRoute449\n'),bytes]),{key:publicKey,dsaEncoding:'ieee-p1363'},sig));
 const body=JSON.parse(bytes.toString('utf8'));assert.deepEqual(Object.keys(body),['protocol','purpose','keyId','schoolId','revision','issuedAtUnix','expiresAtUnix','profile']);
 assert.equal(body.protocol,1);assert.equal(body.purpose,'school-route');assert.equal(body.keyId,'school-routing-449');assert.equal(body.schoolId,p.schoolId);assert.equal(body.revision,revision);assert.deepEqual(body.profile,p);assert.equal(body.expiresAtUnix-body.issuedAtUnix,30*86400);assert(Math.abs(Date.now()/1000-body.issuedAtUnix)<60);return body;
}
const hostIssuer=crypto.generateKeyPairSync('rsa',{modulusLength:3072}),hostPublicFile=path.join(area,'synthetic-host-issuer-public.pem');fs.writeFileSync(hostPublicFile,hostIssuer.publicKey.export({type:'spki',format:'pem'}));
const issuer=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'}),issuerSpki=issuer.publicKey.export({type:'spki',format:'der'}),issuerFingerprint=sha(issuerSpki);
fs.writeFileSync(issuerFile,issuer.privateKey.export({type:'pkcs8',format:'pem'}));
fs.writeFileSync(path.join(area,'issuer-public.pem'),issuer.publicKey.export({type:'spki',format:'pem'}));
result.syntheticIssuerSha256=issuerFingerprint;
async function startApi(options={}){
 assert.equal(api,null);apiPort=await freePort();const log=path.join(area,'api-'+(++phase)+'.log'),fd=fs.openSync(log,'wx');
 const customer=options.customer===true, connection=database=>'Host=127.0.0.1;Port='+pgPort+';Database='+database+';Username=postgres;Pooling=true;Maximum Pool Size=12;Timeout=5;Command Timeout=10';
 const env={...process.env,ASPNETCORE_URLS:'http://127.0.0.1:'+apiPort,
 NativeApi__Enabled:customer?'true':'false',NativeApi__AllowSchoolRegistration:'false',SchoolDirectory__Enabled:customer||options.enabled===false?'false':'true',SchoolDirectory__SigningKeyFile:options.keyFile||issuerFile,SchoolDirectory__SigningPublicKeySha256:options.fingerprint||issuerFingerprint,
 SchoolDirectory__ReservationsPerAddressHour:String(options.limit||240),SchoolDirectory__ReservationsGlobalHour:'1000',DOTNET_ENVIRONMENT:'Development',QA503_ISSUER_PUBLIC_FILE:hostPublicFile};
 for(const name of ['SCHOOL_DB_CONNECTION','SCHOOL_DB_CONNECTION_FILE','SCHOOL_DIRECTORY_DB_CONNECTION','SCHOOL_DIRECTORY_DB_CONNECTION_FILE','SUPABASE_DB_CONNECTION','SUPABASE_DB_CONNECTION_FILE'])delete env[name];env.Supabase__Enabled='false';
 if(customer)env.SCHOOL_DB_CONNECTION=connection('school449customerqa');else env.SCHOOL_DIRECTORY_DB_CONNECTION=connection('directory449qa');
 const folder=customer?backend:publisher, executable=customer?'SchoolManagement.SyncApi.exe':'Directory503.exe';
 api=cp.spawn(path.join(folder,executable),[],{cwd:folder,windowsHide:true,stdio:['ignore',fd,fd],env});fs.closeSync(fd);apiStopped=new Promise(resolve=>api.once('exit',(code,signal)=>resolve({code,signal})));
 result.currentApiPid=api.pid;result.currentApiPort=apiPort;result.currentApiType=customer?'customer':'publisher';state();
 for(let n=0;n<100;n++){if(api.exitCode!==null||api.signalCode!==null)throw Error('Synthetic API exited before ready');try{const r=await fetch('http://127.0.0.1:'+apiPort+'/health',{signal:AbortSignal.timeout(600)});if(r.ok)return;if(r.status===503&&(options.enabled===false||options.acceptNotConfigured)){const body=await r.json();if(body.code==='SCHOOL_DIRECTORY_NOT_CONFIGURED')return;}}catch{}await sleep(150);}
 throw Error('Synthetic API readiness timed out');
}
async function stopApi(){
 if(!api)return;const child=api,port=apiPort;
 if(child.exitCode===null&&child.signalCode===null)child.kill();
 const outcome=await Promise.race([apiStopped,sleep(5000).then(()=>null)]);
 assert(outcome||child.exitCode!==null||child.signalCode!==null,'Owned API did not exit');
 assert(await portClosed(port),'Owned API port remains open');
 (result.apiStops??=[]).push({pid:child.pid,port,exitCode:child.exitCode,signalCode:child.signalCode,portClosed:true});
 api=null;result.currentApiPid=null;state();
}
function requireOwnedPg(){const lines=fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').trim().split(/\r?\n/);assert.equal(path.resolve(lines[1]),path.resolve(data));assert.equal(Number(lines[3]),pgPort);return Number(lines[0]);}
async function main(){
 for(const file of ['initdb.exe','postgres.exe','pg_ctl.exe','psql.exe'])assert(fs.existsSync(path.join(pgBin,file)),file);
 pgPort=await freePort();result.pgPort=pgPort;state();
 run('initdb',path.join(pgBin,'initdb.exe'),['-D',data,'-U','postgres','--encoding=UTF8','--locale=C','--auth=trust'],{timeout:45000});
 run('pg-start',path.join(pgBin,'pg_ctl.exe'),['-D',data,'-l',path.join(area,'postgres.log'),'-o','-h 127.0.0.1 -p '+pgPort+' -c max_connections=20 -c shared_buffers=32MB','-w','-t','20','start'],{captureOutput:false});pgStarted=true;result.pgPid=requireOwnedPg();state();
 run('create-db',path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','postgres','-X','-v','ON_ERROR_STOP=1','-c','CREATE DATABASE directory449qa']);
 const a=owner(),b=owner(),ra=reserve(a),rb=reserve(b);let schoolA,schoolB,pa,pb,writeA,writeB,responseA;
 await startApi({enabled:false});
 await test('publisher feature disabled leaves all directory routes absent',async()=>{for(const op of ['reserve','publish','resolve'])assert.equal((await request(route(op),op==='reserve'?ra.body:{schoolId:'SCH-ABCDEFGHJKMN'})).status,404);assert.equal(psql("SELECT to_regnamespace('school_directory449') IS NULL"),'t');});
 await stopApi();await startApi({acceptNotConfigured:true});
 await test('missing publisher migration returns configured503 without auto DDL',async()=>{const r=await request(route('reserve'),ra.body,{expectedStatus:503});assert.equal(r.json.code,'SCHOOL_DIRECTORY_NOT_CONFIGURED');assert.equal(psql("SELECT to_regnamespace('school_directory449') IS NULL"),'t');});
 run('publisher-migration',path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','directory449qa','-X','-v','ON_ERROR_STOP=1','-f',path.join(root,'Tools/SchoolDirectory449/001-publisher-directory.sql')]);
 await test('standalone publisher needs no customer tables or SQL1-7',async()=>{assert.equal(psql("SELECT to_regclass('public.schools') IS NULL AND to_regclass('public.school_accounts') IS NULL AND to_regclass('public.native_registrations') IS NULL"),'t');});
 await test('two independent installations receive distinct publisher codes',async()=>{const [x,y]=await Promise.all([request(route('reserve'),ra.body,{expectedStatus:200}),request(route('reserve'),rb.body,{expectedStatus:200})]);schoolA=x.json.schoolId;schoolB=y.json.schoolId;assert.match(schoolA,/^SCH-[A-HJ-NP-Z2-9]{12}$/);assert.notEqual(schoolA,schoolB);assert.equal(x.json.ownerKeyFingerprint,a.fingerprint);assert.equal(y.json.ownerKeyFingerprint,b.fingerprint);assert.equal(x.json.state,'Reserved');assert.equal(x.json.revision,0);});
 await test('exact reservation replay is stable and retains identity',async()=>{const xs=await Promise.all(Array.from({length:5},()=>request(route('reserve'),ra.body,{expectedStatus:200})));for(const r of xs){assert.equal(r.json.schoolId,schoolA);assert.equal(r.text,xs[0].text);}assert.equal(psql('SELECT count(*) FROM school_directory449.schools'),'2');});
 await test('another valid reserve request by same owner cannot create another school',async()=>{const r=await request(route('reserve'),reserve(a).body,{expectedStatus:200});assert.equal(r.json.schoolId,schoolA);assert.equal(psql('SELECT count(*) FROM school_directory449.schools'),'2');});
 await test('valid randomized PSS signature of identical payload replays receipt',async()=>{const r=await request(route('reserve'),envelope(a,ra.payload),{expectedStatus:200});assert.equal(r.json.schoolId,schoolA);});
 await test('same owner requestId with different signed bytes conflicts',async()=>{const raw=' '+JSON.stringify(ra.payload);const r=await request(route('reserve'),envelope(a,null,raw),{expectedStatus:409});assert.equal(r.json.code,'ENROLLMENT_REQUEST_CONFLICT');});
 await test('reserved school is not publicly resolved',async()=>{const r=await request(route('resolve'),{schoolId:schoolA},{expectedStatus:404});assert.equal(r.json.code,'SCHOOL_ROUTE_NOT_FOUND');});
 pa=profile(schoolA,'a');pb=profile(schoolB,'b');writeA=publish(a,schoolA,pa);writeB=publish(b,schoolB,pb);
 await test('owner A cannot publish owner B school',async()=>{const r=await request(route('publish'),publish(a,schoolB,pb).body,{expectedStatus:403});assert.equal(r.json.code,'INVALID_OWNER_PROOF');assert.equal(psql("SELECT count(*) FROM school_directory449.schools WHERE state='Active'"),'0');});
 await test('first signed publication atomically activates revision1 with P256 attestation',async()=>{responseA=await request(route('publish'),writeA.body,{expectedStatus:200});const r=responseA.json;assert.equal(r.revision,1);assert.equal(r.profileHash,sha(JSON.stringify(pa)));attestation(r.attestation,pa,1,issuer.publicKey);const y=await request(route('publish'),writeB.body,{expectedStatus:200});attestation(y.json.attestation,pb,1,issuer.publicKey);});
 await test('lost publication response replay returns byte-identical receipt without revision change',async()=>{const replay=await request(route('publish'),writeA.body,{expectedStatus:200});assert.equal(replay.text,responseA.text);assert.equal(psql("SELECT revision FROM school_directory449.schools WHERE school_id='"+schoolA+"'"),'1');});
 await test('public resolve contains only exact authenticated route shape',async()=>{const r=await request(route('resolve'),{schoolId:schoolA},{expectedStatus:200});assert.deepEqual(Object.keys(r.json),['ok','protocol','schoolId','revision','profile','attestation']);assert.deepEqual(r.json.profile,pa);attestation(r.json.attestation,pa,1,issuer.publicKey);});
 await test('same profile renews attestation without incrementing revision',async()=>{const r=await request(route('publish'),publish(a,schoolA,pa,1).body,{expectedStatus:200});assert.equal(r.json.revision,1);attestation(r.json.attestation,pa,1,issuer.publicKey);});
 await test('stale expectedRevision is rejected without route mutation',async()=>{const r=await request(route('publish'),publish(a,schoolA,{...pa,privateEndpoint:'https://100.101.47.11:14443/api/sync'},0).body,{expectedStatus:409});assert.equal(r.json.code,'SCHOOL_ROUTE_REVISION_CONFLICT');});
 await test('same-primary VPN endpoint update advances one revision and remains idempotent',async()=>{pa={...pa,privateEndpoint:'https://100.101.47.11:14443/api/sync'};const change=publish(a,schoolA,pa,1),r=await request(route('publish'),change.body,{expectedStatus:200});assert.equal(r.json.revision,2);assert.equal((await request(route('publish'),change.body,{expectedStatus:200})).text,r.text);attestation(r.json.attestation,pa,2,issuer.publicKey);});
 for(const [field,value] of [['authorityId','LAN435-'+'d'.repeat(32)],['localEndpoint','https://192.168.47.11:14443/api/sync'],['certificateSha256','d'.repeat(64)]])await test('active '+field+' cannot be silently replaced',async()=>{const r=await request(route('publish'),publish(a,schoolA,{...pa,[field]:value},2).body,{expectedStatus:409});assert.equal(r.json.code,'SCHOOL_ROUTE_MIGRATION_REQUIRED');});
 await test('concurrent reserve/publish requestId collision has one atomic receipt and typed409',async()=>{const id=crypto.randomUUID(),rq=reserve(a,id),pq=publish(a,schoolA,pa,2,id);const count=Number(psql('SELECT count(*) FROM school_directory449.receipts'));const outcomes=await Promise.all([request(route('reserve'),rq.body),request(route('publish'),pq.body)]);assert.deepEqual(outcomes.map(r=>r.status).sort(),[200,409]);assert.equal(outcomes.find(r=>r.status===409).json.code,'ENROLLMENT_REQUEST_CONFLICT');assert.equal(Number(psql('SELECT count(*) FROM school_directory449.receipts')),count+1);for(let i=0;i<2;i++){const again=await request(route(i===0?'reserve':'publish'),i===0?rq.body:pq.body,{expectedStatus:outcomes[i].status});assert.equal(again.text,outcomes[i].text);}assert.equal(psql("SELECT revision FROM school_directory449.schools WHERE school_id='"+schoolA+"'"),'2');});
 const countBeforeInvalid=psql('SELECT count(*) FROM school_directory449.receipts');
 const invalid=[
 ['unexpected credentials in envelope',{...ra.body,password:'synthetic-rejected'},undefined,400],
 ['duplicate envelope fields',null,'{"payload":'+JSON.stringify(ra.body.payload)+',"payload":'+JSON.stringify(ra.body.payload)+',"signature":'+JSON.stringify(ra.body.signature)+'}',400],
 ['padded noncanonical base64url',{...ra.body,payload:ra.body.payload+'='},undefined,400],
 ['tampered owner signature',{...ra.body,signature:Buffer.alloc(384,1).toString('base64url')},undefined,403],
 ['malformed UTF8 payload',{payload:Buffer.from([255,254]).toString('base64url'),signature:ra.body.signature},undefined,400],
 ['oversized envelope',null,' '.repeat(17000),400]
 ];
 for(const [name,body,raw,status] of invalid)await test(name,async()=>{await request(route('reserve'),body,{raw,expectedStatus:status});});
 await test('duplicate signed payload properties rejected before writes',async()=>{const text=JSON.stringify(ra.payload).replace('"protocol":1','"protocol":1,"protocol":1');await request(route('reserve'),envelope(a,null,text),{expectedStatus:400});});
 await test('weak RSA2048 owner key rejected',async()=>{const k=crypto.generateKeyPairSync('rsa',{modulusLength:2048});const key={...k,spki:k.publicKey.export({type:'spki',format:'der'})};await request(route('reserve'),reserve(key).body,{expectedStatus:403});});
 const badProfiles=[['different school',{...pa,schoolId:schoolB}],['public LAN address',{...pa,localEndpoint:'https://8.8.8.8:14443/api/sync'}],['embedded credentials',{...pa,localEndpoint:'https://user:pass@192.168.47.10:14443/api/sync'}],['query parameters',{...pa,localEndpoint:pa.localEndpoint+'?x=1'}],['unknown private field',{...pa,token:'synthetic-rejected'}],['null required value',{...pa,certificateSha256:null}],['wrong pin format',{...pa,certificateSha256:'wrong'}]];
 for(const [name,p] of badProfiles)await test('invalid profile '+name,async()=>{await request(route('publish'),publish(a,schoolA,p,2).body,{expectedStatus:400});});
 await test('duplicate profile member rejected',async()=>{const q=publish(a,schoolA,pa,2);const text=JSON.stringify(q.payload).replace('"mode":"local-relay"','"mode":"local-relay","mode":"local-relay"');await request(route('publish'),envelope(a,null,text),{expectedStatus:400});});
 await test('resolve never accepts username/password or noncanonical school code',async()=>{await request(route('resolve'),{schoolId:schoolA,username:'admin',password:'rejected'},{expectedStatus:400});await request(route('resolve'),{schoolId:schoolA.toLowerCase()},{expectedStatus:400});await request(route('resolve'),null,{raw:'{"schoolId":"'+schoolA+'","schoolId":"'+schoolB+'"}',expectedStatus:400});});
 await test('invalid input never writes a receipt or alters current profiles',async()=>{assert.equal(psql('SELECT count(*) FROM school_directory449.receipts'),countBeforeInvalid);const r=await request(route('resolve'),{schoolId:schoolA},{expectedStatus:200});assert.equal(r.json.revision,2);assert.deepEqual(r.json.profile,pa);});
 await test('publisher reservation cannot copy business accounts into absent tables',async()=>{assert.equal(psql("SELECT to_regclass('public.schools') IS NULL AND to_regclass('public.school_accounts') IS NULL"),'t');});
 await stopApi();
 run('create-customer-db',path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','postgres','-X','-v','ON_ERROR_STOP=1','-c','CREATE DATABASE school449customerqa']);
 for(const f of baseSql)run('customer-base-'+f,path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U','postgres','-d','school449customerqa','-X','-v','ON_ERROR_STOP=1','-f',path.join(sqlDir,f)]);
 await startApi({customer:true});
 const salt='d'.repeat(32),pwd='PBKDF2-SHA256$600000$'+'e'.repeat(64),payload={id:'owner449',username:'admin',role:'manager',branchId:'',isFullAdmin:true};
 const sqlQuote=x=>"'"+String(x).replace(/'/g,"''")+"'";
 customerSql("INSERT INTO schools(id,name,token_hash,snapshot,document_storage_version) VALUES("+sqlQuote(schoolA)+",'Synthetic449',"+sqlQuote('f'.repeat(64))+",'{}'::jsonb,1);");
 await test('school without registered owner does not advertise account readiness',async()=>{const r=await request('/api/sync',{action:'account_route',schoolId:schoolA},{expectedStatus:200});assert.equal(r.json.accountLoginReady,false);});
 customerSql("INSERT INTO school_accounts(school_id,user_id,username,username_normalized,display_name,role,branch_id,is_full_admin,active,password_hash,password_salt,payload) VALUES("+sqlQuote(schoolA)+",'owner449','admin','admin','Synthetic owner','manager','',true,true,"+sqlQuote(pwd)+','+sqlQuote(salt)+','+sqlQuote(JSON.stringify(payload))+"::jsonb); INSERT INTO native_registrations(school_id,owner_id,device_id,initial_digest) VALUES("+sqlQuote(schoolA)+",'owner449','synthetic449',"+sqlQuote('f'.repeat(64))+");");
 await test('public account_route exposes only registered-owner readiness boolean',async()=>{const r=await request('/api/sync',{action:'account_route',schoolId:schoolA},{expectedStatus:200});assert.equal(r.json.accountLoginReady,true);assert.deepEqual(Object.keys(r.json).sort(),['ok','schoolId','directoryVersion','path','apiVersion','accountLoginReady'].sort());});
 await test('disabled registered owner reports not ready',async()=>{customerSql('UPDATE school_accounts SET active=false WHERE school_id='+sqlQuote(schoolA));const r=await request('/api/sync',{action:'account_route',schoolId:schoolA},{expectedStatus:200});assert.equal(r.json.accountLoginReady,false);customerSql('UPDATE school_accounts SET active=true WHERE school_id='+sqlQuote(schoolA));});
 await test('branch-limited manager follows existing IsAdmin predicate',async()=>{const limited={...payload,username:'branchmanager',branchId:'branch449',isFullAdmin:false};customerSql('UPDATE school_accounts SET payload='+sqlQuote(JSON.stringify(limited))+'::jsonb WHERE school_id='+sqlQuote(schoolA));assert.equal((await request('/api/sync',{action:'account_route',schoolId:schoolA},{expectedStatus:200})).json.accountLoginReady,false);customerSql('UPDATE school_accounts SET payload='+sqlQuote(JSON.stringify(payload))+'::jsonb WHERE school_id='+sqlQuote(schoolA));});
 await test('empty registered-owner username cannot advertise account readiness',async()=>{customerSql('UPDATE school_accounts SET payload='+sqlQuote(JSON.stringify({...payload,username:''}))+'::jsonb WHERE school_id='+sqlQuote(schoolA));assert.equal((await request('/api/sync',{action:'account_route',schoolId:schoolA},{expectedStatus:200})).json.accountLoginReady,false);customerSql('UPDATE school_accounts SET payload='+sqlQuote(JSON.stringify(payload))+'::jsonb WHERE school_id='+sqlQuote(schoolA));});
 await test('invalid owner credential metadata reports not ready without exposing hashes',async()=>{customerSql("UPDATE school_accounts SET password_hash='invalid' WHERE school_id="+sqlQuote(schoolA));const r=await request('/api/sync',{action:'account_route',schoolId:schoolA},{expectedStatus:200});assert.equal(r.json.accountLoginReady,false);assert(!r.text.includes('password'));customerSql('UPDATE school_accounts SET password_hash='+sqlQuote(pwd)+' WHERE school_id='+sqlQuote(schoolA));});
 await test('customer API needs no directory schema or secret',async()=>{assert.equal(customerSql("SELECT to_regnamespace('school_directory449') IS NULL"),'t');await request(route('resolve'),{schoolId:schoolA},{expectedStatus:404});});
 await stopApi();await startApi();
 await test('suspended route does not resolve or reactivate under normal publication',async()=>{psql("UPDATE school_directory449.schools SET state='Suspended' WHERE school_id="+sqlQuote(schoolB));await request(route('resolve'),{schoolId:schoolB},{expectedStatus:404});const r=await request(route('publish'),publish(b,schoolB,pb,1).body,{expectedStatus:409});assert.equal(r.json.code,'SCHOOL_ROUTE_MIGRATION_REQUIRED');});
 await stopApi();await startApi({fingerprint:'0'.repeat(64),acceptNotConfigured:true});
 await test('misconfigured publisher signing key fails closed503',async()=>{const r=await request(route('resolve'),{schoolId:schoolA},{expectedStatus:503});assert.equal(r.json.code,'SCHOOL_DIRECTORY_NOT_CONFIGURED');});
 await stopApi();await startApi({limit:1});
 await test('reservation rate limiting does not block independent route resolution',async()=>{await request(route('reserve'),ra.body,{expectedStatus:200});const r=await request(route('reserve'),ra.body,{expectedStatus:429});assert.equal(r.json.code,'RATE_LIMITED');await request(route('resolve'),{schoolId:schoolA},{expectedStatus:200});});
 await test('source and all seven customer SQL migrations remain unchanged during tests',async()=>{for(const [f,expected] of Object.entries(before))assert.equal(hash(path.join(root,f)),expected,f);});
 await stopApi();await startApi();await require('./directory503-cases.cjs')({crypto,fs,path,root,psql,request,route,owner,profile,publish,envelope,test,assert,hostIssuer});result.schools=[schoolA,schoolB];result.ok=true;
}
main().catch(e=>{result.failure={message:String(e.message).slice(0,4000),type:e.name};process.exitCode=1;}).finally(async()=>{
 try{await stopApi();result.cleanup.apiStopped=true;}catch(e){result.cleanup.apiError=e.message;result.ok=false;process.exitCode=1;}
 try{if(fs.existsSync(path.join(data,'postmaster.pid'))){requireOwnedPg();run('pg-stop',path.join(pgBin,'pg_ctl.exe'),['-D',data,'-m','fast','-w','-t','20','stop'],{captureOutput:false});assert(!fs.existsSync(path.join(data,'postmaster.pid')));}assert(!pgPort||await portClosed(pgPort),'Owned PostgreSQL port remains open');result.cleanup.postgresStopped=true;result.cleanup.postgresPortClosed=true;}catch(e){result.cleanup.pgError=e.message;result.ok=false;process.exitCode=1;}
 try{if(fs.existsSync(issuerFile))fs.unlinkSync(issuerFile);fs.rmdirSync(privateArea);result.cleanup.syntheticPrivateKeyRemoved=true;}catch(e){result.cleanup.keyCleanupError=e.code;result.ok=false;process.exitCode=1;}
 result.completedUtc=new Date().toISOString();fs.writeFileSync(reportFile,JSON.stringify(result,null,2));state();console.log(JSON.stringify({ok:result.ok,tests:result.tests.length,requests:result.requests,report:reportFile,failure:result.failure,cleanup:result.cleanup}));
});
