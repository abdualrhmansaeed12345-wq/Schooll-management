'use strict';
// Owns only synthetic PostgreSQL/API/TLS processes on reserved loopback ports.
const fs=require('fs'),path=require('path'),cp=require('child_process'),crypto=require('crypto'),https=require('https'),http=require('http'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),work=path.join(root,'artifacts/SyncPeriods448-20261028'),backend=path.join(root,'artifacts/Build435/SyncPeriods448-Backend-20261028/Backend');
const pgRoot=path.join(root,'artifacts/SchoolSetup/SourceFree-Release462-New'),pgBin=path.join(pgRoot,'Dependencies/PostgreSQL/bin');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const verification=read(path.join(path.dirname(backend),'BACKEND_VERIFICATION448.json')),manifest=read(path.join(pgRoot,'payload-manifest.json'));
assert.equal(verification.success,true);assert.equal(hash(path.join(backend,'SchoolManagement.SyncApi.dll')),verification.dllSha256);
for(const row of verification.rules)assert.equal(hash(path.join(backend,row.file)),row.sha256);
for(const row of verification.sql)assert.equal(hash(path.join(backend,row.file)),row.sha256);
for(const file of ['postgres.exe','pg_ctl.exe','initdb.exe','createdb.exe','psql.exe'])assert.equal(hash(path.join(pgBin,file)),manifest['Dependencies/PostgreSQL/bin/'+file]);
const tlsDir=path.join(work,'AndroidRuntime/Tls'),certPath=path.join(tlsDir,'fixture448-cert.pem'),keyPath=path.join(tlsDir,'fixture448-key.pem');
const certificate=fs.readFileSync(certPath),privateKey=fs.readFileSync(keyPath),x509=new crypto.X509Certificate(certificate);
assert(x509.checkIP('127.0.0.1'));assert(x509.checkIP('10.0.2.2'));
assert(x509.publicKey.export({type:'spki',format:'pem'})===crypto.createPublicKey(privateKey).export({type:'spki',format:'pem'}));
const pin=x509.fingerprint256.replaceAll(':','').toLowerCase();
const apiPort=51848,pgPort=55848,lanPort=54848,vpnPort=54849,ports=[apiPort,pgPort,lanPort,vpnPort],pgUser='qa448',pgDb='school_fixture448';
const api='http://127.0.0.1:'+apiPort+'/api/sync',localEndpoint='https://10.0.2.2:'+lanPort+'/api/sync',privateEndpoint='https://10.0.2.2:'+vpnPort+'/api/sync';
function command(exe,args,options={}){const x=cp.spawnSync(exe,args,{cwd:root,encoding:'utf8',windowsHide:true,timeout:60000,...options});if(x.error||x.status!==0)throw Error(path.basename(exe)+' failed: '+(x.error?.message||x.stderr||x.stdout||x.status));return x.stdout;}
function listeners(){return command(path.join(process.env.WINDIR,'System32/netstat.exe'),['-a','-n','-o','-p','TCP'],{timeout:10000}).split(/\r?\n/).map(s=>s.trim().split(/\s+/)).filter(v=>v.length>=5&&v[0]==='TCP'&&/:0$/.test(v[2])&&ports.includes(Number(v[1].split(':').pop()))).map(v=>({port:Number(v[1].split(':').pop()),pid:Number(v.at(-1))}));}
assert.deepEqual(listeners(),[],'Reserved fixture ports must all be unused');
const stamp=new Date().toISOString().replace(/[-:.TZ]/g,''),area=path.join(work,'ApiFixture448-'+stamp+'-'+crypto.randomBytes(3).toString('hex')),data=path.join(area,'data'),control=path.join(area,'control');
fs.mkdirSync(area);fs.mkdirSync(control);
const tag=crypto.randomBytes(5).toString('hex').toUpperCase().replaceAll('0','A').replaceAll('1','B'),schoolId='SCH-QAMOBILE'+tag,authorityId='LAN435-'+crypto.randomBytes(16).toString('hex'),bootstrap=crypto.randomBytes(32).toString('hex');
const state={startedAtUtc:new Date().toISOString(),clientTimezone:'Asia/Riyadh',area,ports,apiPort,pgPort,lanPort,vpnPort,schoolId,authorityId,api,localEndpoint,privateEndpoint,certificateSha256:pin,backend,backendDllSha256:verification.dllSha256,syntheticOnly:true,productionTouched:false,nodePid:process.pid,ready:false,closed:false,proxyCounts:{lan:{identity:0,post:0},private:{identity:0,post:0}},cleanup:{}};
const stateFile=path.join(area,'state.json'),readyPath=path.join(work,'FIXTURE_READY448.json'),save=()=>fs.writeFileSync(stateFile,JSON.stringify(state,null,2)+'\n');
assert(!fs.existsSync(readyPath),'Existing readiness marker must be reviewed, not replaced');
let apiProcess,apiOut,apiErr,lanServer,vpnServer,stop=false;
function pgPid(){const rows=fs.readFileSync(path.join(data,'postmaster.pid'),'utf8').trim().split(/\r?\n/),pid=Number(rows[0]);assert(Number.isSafeInteger(pid)&&pid>0);assert.equal(path.resolve(rows[1]).toLowerCase(),path.resolve(data).toLowerCase());assert.equal(Number(rows[3]),pgPort);if(state.pgPid)assert.equal(pid,state.pgPid);return pid;}
function pgControl(action){const fd=fs.openSync(path.join(area,'pg_ctl-'+action+'.log'),'a');let x;try{const args=action==='start'?['-D',data,'-l',path.join(area,'postgres.log'),'-o','-h 127.0.0.1 -p '+pgPort+' -c max_connections=30 -c shared_buffers=64MB','-w','-t','30','start']:['-D',data,'-m','fast','-w','-t','30','stop'];x=cp.spawnSync(path.join(pgBin,'pg_ctl.exe'),args,{cwd:root,windowsHide:true,timeout:40000,stdio:['ignore',fd,fd]});}finally{fs.closeSync(fd);}if(x.error||x.status!==0)throw Error('Owned pg_ctl '+action+' failed: '+(x.error?.message||x.status));}
function logRequest(kind,method,url,status,elapsedMs){fs.appendFileSync(path.join(area,'proxy-requests.jsonl'),JSON.stringify({at:new Date().toISOString(),kind,method,url,status,elapsedMs})+'\n');}
function makeProxy(kind){return https.createServer({key:privateKey,cert:certificate},(req,res)=>{
 const started=performance.now();res.setHeader('X-School-Authority435',authorityId);
 if(req.method==='GET'&&req.url==='/hybrid435/identity'){state.proxyCounts[kind].identity++;const body=JSON.stringify({ok:true,hybridProtocol:435,schoolId,authorityId,role:'local',cloudReplicaReady:false,cloudEndpoint:'',privateEndpoint,backendReady:true});res.writeHead(200,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)});res.end(body);logRequest(kind,req.method,req.url,200,performance.now()-started);return;}
 if(req.url!=='/api/sync'||req.method!=='POST'){res.writeHead(404,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:false,code:'FIXTURE_ROUTE_NOT_FOUND'}));return;}
 state.proxyCounts[kind].post++;const headers={...req.headers,host:'127.0.0.1:'+apiPort};delete headers.connection;delete headers['keep-alive'];
 const upstream=http.request({host:'127.0.0.1',port:apiPort,path:'/api/sync',method:'POST',headers},reply=>{const out={...reply.headers,'x-school-authority435':authorityId};delete out.connection;delete out['keep-alive'];res.writeHead(reply.statusCode,out);reply.pipe(res);reply.on('end',()=>logRequest(kind,req.method,req.url,reply.statusCode,performance.now()-started));});
 upstream.on('error',error=>{if(!res.headersSent){res.writeHead(502,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:false,code:'FIXTURE_UPSTREAM_UNAVAILABLE'}));}else res.destroy(error);logRequest(kind,req.method,req.url,502,performance.now()-started);});
 req.on('aborted',()=>upstream.destroy());req.pipe(upstream);
 });}
async function startProxy(kind){const port=kind==='lan'?lanPort:vpnPort,server=makeProxy(kind);server.on('tlsClientError',()=>{state.tlsRefusals=(state.tlsRefusals||0)+1;});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});if(kind==='lan')lanServer=server;else vpnServer=server;}
async function closeProxy(kind){const server=kind==='lan'?lanServer:vpnServer;if(!server)return;const done=new Promise(resolve=>server.close(resolve));server.closeAllConnections();await done;if(kind==='lan')lanServer=undefined;else vpnServer=undefined;}
async function post(packet){const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(packet),signal:AbortSignal.timeout(5000)});return {http:response.status,...await response.json()};}
process.once('SIGINT',()=>{stop=true;});process.once('SIGTERM',()=>{stop=true;});
(async()=>{try{
 save();command(path.join(pgBin,'initdb.exe'),['-D',data,'-U',pgUser,'--encoding=UTF8','--locale=C','--auth=trust'],{timeout:120000});
 try{pgControl('start');}finally{if(fs.existsSync(path.join(data,'postmaster.pid'))){state.pgPid=pgPid();save();}}
 assert(state.pgPid);assert(listeners().some(x=>x.port===pgPort&&x.pid===state.pgPid));
 command(path.join(pgBin,'createdb.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,pgDb]);
 for(const sql of verification.sql)command(path.join(pgBin,'psql.exe'),['-h','127.0.0.1','-p',String(pgPort),'-U',pgUser,'-d',pgDb,'-v','ON_ERROR_STOP=1','-f',path.join(backend,sql.file)]);
 const env={...process.env};for(const k of Object.keys(env))if(/^SCHOOL_/i.test(k))delete env[k];
 Object.assign(env,{ASPNETCORE_URLS:'http://127.0.0.1:'+apiPort,ASPNETCORE_ENVIRONMENT:'Development',SCHOOL_DB_CONNECTION:'Host=127.0.0.1;Port='+pgPort+';Database='+pgDb+';Username='+pgUser+';Maximum Pool Size=15',SCHOOL_BOOTSTRAP_KEY:bootstrap,NativeApi__Enabled:'true',NativeApi__AllowSchoolRegistration:'true',Supabase__Enabled:'false',SyncV2__RowStorageEnabled:'true'});
 apiOut=fs.openSync(path.join(area,'api.stdout.log'),'a');apiErr=fs.openSync(path.join(area,'api.stderr.log'),'a');
 apiProcess=cp.spawn(path.join(backend,'SchoolManagement.SyncApi.exe'),[],{cwd:backend,env,windowsHide:true,stdio:['ignore',apiOut,apiErr]});apiProcess.on('error',e=>{state.apiSpawnError=e.message;});assert(apiProcess.pid);state.apiPid=apiProcess.pid;save();
 let health;for(let n=0;n<40;n++){try{health=await post({action:'health'});if(health.ok)break;}catch{}if(apiProcess.exitCode!==null)throw Error('Fixture API exited during startup');await new Promise(r=>setTimeout(r,250));}
 assert(health?.ok&&health.schoolRegistrationEnabled===true&&health.rejectedRepair461Version===1,'Expected real API capabilities absent');state.health={schoolRegistrationEnabled:true,rejectedRepair461Version:1};
 assert(listeners().some(x=>x.port===apiPort&&x.pid===apiProcess.pid));
 await startProxy('lan');await startProxy('private');
 const active=listeners();for(const port of [lanPort,vpnPort])assert(active.some(x=>x.port===port&&x.pid===process.pid));
 state.ready=true;state.readyAtUtc=new Date().toISOString();save();
 const publicInfo={...state,stateFile,controlDirectory:control,certificatePath:certPath,pgUser,pgDb};
 fs.writeFileSync(readyPath+'.tmp',JSON.stringify(publicInfo,null,2),{flag:'wx'});fs.renameSync(readyPath+'.tmp',readyPath);
 console.log(JSON.stringify({ready:true,readyPath,area,apiPort,pgPort,lanPort,vpnPort,nodePid:process.pid,apiPid:apiProcess.pid,pgPid:state.pgPid,syntheticOnly:true}));
 const handled=new Set(),deadline=Date.now()+2*60*60*1000;
 while(!stop&&Date.now()<deadline){
  for(const name of fs.readdirSync(control).filter(x=>x.endsWith('.request.json')).sort()){
   if(handled.has(name))continue;const request=read(path.join(control,name)),result={at:new Date().toISOString(),request:name,action:request.action,ok:false};
   try{switch(request.action){case 'lan-off':await closeProxy('lan');break;case 'lan-on':if(!lanServer)await startProxy('lan');break;case 'private-off':await closeProxy('private');break;case 'private-on':if(!vpnServer)await startProxy('private');break;case 'status':break;case 'stop':stop=true;break;default:throw Error('Unknown fixture control action');}result.ok=true;}catch(e){result.error=e.message;}
   handled.add(name);result.lanUp=!!lanServer;result.privateUp=!!vpnServer;result.proxyCounts=state.proxyCounts;fs.writeFileSync(path.join(control,name.replace('.request.json','.result.json')),JSON.stringify(result,null,2),{flag:'wx'});save();
  }await new Promise(r=>setTimeout(r,200));
 }
 if(!stop)state.autoStop='two-hour fixture lifetime elapsed';
}catch(error){state.error=error.stack||error.message;process.exitCode=1;console.error(state.error);}finally{
 const errors=[];const capture=(where,error)=>{errors.push(where+': '+(error.stack||error.message));process.exitCode=1;};
 for(const kind of ['lan','private'])try{await closeProxy(kind);}catch(e){capture('TLS '+kind,e);}
 try{if(apiProcess?.pid&&apiProcess.exitCode===null&&apiProcess.signalCode===null){assert(listeners().filter(x=>x.port===apiPort).every(x=>x.pid===apiProcess.pid),'API listener ownership changed');apiProcess.kill();await new Promise(resolve=>{if(apiProcess.exitCode!==null||apiProcess.signalCode!==null)return resolve();apiProcess.once('exit',resolve);setTimeout(resolve,5000);});assert(apiProcess.exitCode!==null||apiProcess.signalCode!==null,'Owned API did not stop');}state.cleanup.apiStopped=true;}catch(e){capture('API stop',e);}
 for(const fd of [apiOut,apiErr])if(fd!==undefined)try{fs.closeSync(fd);}catch(e){capture('Log handle',e);}
 try{if(fs.existsSync(path.join(data,'postmaster.pid'))){const pid=pgPid();assert(listeners().filter(x=>x.port===pgPort).every(x=>x.pid===pid),'PG listener ownership changed');pgControl('stop');assert(!fs.existsSync(path.join(data,'postmaster.pid')));}state.cleanup.postgresStopped=true;}catch(e){capture('PG stop',e);}
 try{state.cleanup.listenersAfter=listeners();assert.equal(state.cleanup.listenersAfter.length,0);}catch(e){capture('Final ports',e);}
 state.cleanup.errors=errors;state.closed=errors.length===0;state.finishedAtUtc=new Date().toISOString();state.ready=false;save();
 fs.writeFileSync(path.join(area,'CLOSED448.json'),JSON.stringify({closed:state.closed,cleanup:state.cleanup,syntheticOnly:true,productionTouched:false},null,2),{flag:'wx'});
 console.log(JSON.stringify({stateFile,closed:state.closed,errors:errors.length,productionTouched:false}));
}})();
