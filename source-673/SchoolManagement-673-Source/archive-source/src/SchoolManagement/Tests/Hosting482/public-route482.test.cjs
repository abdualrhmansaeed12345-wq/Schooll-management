'use strict';
// All profiles, hosts and HTTP replies are synthetic. No real DNS, endpoint,
// owner key, school database, tunnel or Windows service is opened by these tests.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),vm=require('node:vm'),{EventEmitter}=require('node:events');
const root=path.resolve(process.env.HOSTING482_ROOT||path.join(__dirname,'../..'));
const R=require(path.join(root,'Tools/SchoolSetup/public-route469.cjs'));
const school='SCH-PUBLICQA',oldOrigin='https://old-school.example.com',newOrigin='https://new-school.example.com';
function fixture(t){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'school-public482-'));t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
 const bridge=path.join(directory,'artifacts/LocalHost435',school,'bridge');fs.mkdirSync(bridge,{recursive:true});fs.mkdirSync(path.join(directory,'Public'));
 const profile={version:1,schoolId:school,authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.44.1:7443/api/sync',cloudEndpoint:'',certificateSha256:'b'.repeat(64),mode:'local-relay',privateEndpoint:'https://100.72.55.2:7443/api/sync'};
 const files={host:path.join(bridge,'school-connection.public.json'),public:path.join(directory,'Public/school-connection.public.json'),config:path.join(bridge,'local-host.json')};
 fs.writeFileSync(path.join(directory,'school-release.json'),JSON.stringify({Components:{Setup:{Number:38},Sync:{Number:38}}}));
 fs.writeFileSync(path.join(directory,'artifacts/LocalHost435/selected-school.json'),JSON.stringify({schoolId:school}));
 for(const f of [files.host,files.public])fs.writeFileSync(f,JSON.stringify(profile));
 fs.writeFileSync(files.config,JSON.stringify({profile,listen:'0.0.0.0:7443',backend:'http://127.0.0.1:5153/api/sync',certFile:'QA-NOT-READ.crt',keyFile:'QA-NOT-READ.key'}));
 const bytes=()=>Object.fromEntries(Object.entries(files).map(([key,file])=>[key,fs.readFileSync(file,'utf8')]));
 return{root:directory,bridge,profile,files,bytes};
}
test('changing the visible origin after plan refuses enable before writes, reload or network',async t=>{
 const f=fixture(t);await R.plan(f.root,school,oldOrigin,47461);const before=f.bytes();let effects=0;
 await assert.rejects(R.enable(f.root,school,{expectedOrigin:newOrigin,reload:async()=>effects++,probe:async()=>effects++}),/PUBLIC_ORIGIN_CHANGED/);
 assert.equal(effects,0);assert.deepEqual(f.bytes(),before);assert.equal(fs.existsSync(path.join(f.bridge,'public-route469.lock')),false);
});
test('check refuses a different displayed origin before probing a previously saved address',async t=>{
 const f=fixture(t);await R.plan(f.root,school,oldOrigin,47461);await R.enable(f.root,school,{expectedOrigin:oldOrigin,reload:async()=>{},probe:async()=>{}});
 const before=f.bytes();let probes=0;await assert.rejects(R.check(f.root,school,{expectedOrigin:newOrigin,probe:async()=>probes++}),/PUBLIC_ORIGIN_CHANGED/);
 assert.equal(probes,0);assert.deepEqual(f.bytes(),before);
});
test('canonical equivalent origins retain LAN, VPN, certificate and school identity',async t=>{
 const f=fixture(t);await R.plan(f.root,school,'https://OLD-SCHOOL.example.com:443/',47461);
 const result=await R.enable(f.root,school,{expectedOrigin:' '+oldOrigin+'/ ',reload:async()=>{},probe:async()=>{}});assert.equal(result.publicEndpoint,oldOrigin+'/hybrid435/'+school+'/api/sync');
 const saved=JSON.parse(fs.readFileSync(f.files.host));for(const field of ['schoolId','authorityId','localEndpoint','privateEndpoint','certificateSha256','version','mode'])assert.equal(saved[field],f.profile[field]);
 const checked=await R.check(f.root,school,{expectedOrigin:oldOrigin+'/',probe:async()=>{}});assert.equal(checked.publicEndpoint,result.publicEndpoint);
});
test('an explicitly empty displayed origin does not silently select a previous plan',async t=>{
 const f=fixture(t);await R.plan(f.root,school,oldOrigin,47461);const before=f.bytes();
 await assert.rejects(R.enable(f.root,school,{expectedOrigin:' ',reload:async()=>assert.fail('must not reload')}),/PUBLIC_HTTPS_ORIGIN_REQUIRED/);assert.deepEqual(f.bytes(),before);
});
test('a non-breaking pasted margin is normalized without accepting a path or credentials',()=>{
 assert.equal(R.origin('\u00a0https://SCHOOL.example.com/\u00a0'),'https://school.example.com');
 for(const value of ['https://user:password@school.example.com','https://school.example.com/page','https://school.example.com/?token=QA','http://school.example.com','https://foo.trycloudflare.com'])assert.throws(()=>R.origin(value));
});

function cli(f,action,args=[],preload){
 return require('node:child_process').spawnSync(process.execPath,[...(preload?['--require',preload]:[]),path.join(root,'Tools/SchoolSetup/public-route469.cjs'),action,f.root,school,...args],{
  encoding:'utf8',windowsHide:true,timeout:5000,env:{...process.env,PUBLIC482_PROFILE:f.files.host,PUBLIC482_REQUESTS:path.join(f.root,'synthetic-requests.json')}
 });
}
function fakeCliHttps(f){
 const file=path.join(f.root,'synthetic-https-preload.cjs');
 fs.writeFileSync(file,`'use strict';
const fs=require('node:fs'),https=require('node:https'),{EventEmitter}=require('node:events');
const profile=JSON.parse(fs.readFileSync(process.env.PUBLIC482_PROFILE,'utf8')),calls=[];
process.on('exit',()=>fs.writeFileSync(process.env.PUBLIC482_REQUESTS,JSON.stringify(calls)));
https.get=(url,options,callback)=>{
 const u=new URL(url);if(u.protocol!=='https:')throw Error('QA_NON_HTTPS_REQUEST');
 let body;
 if(u.hostname==='cloudflare-dns.com')body={Status:0,Answer:[{type:1,data:'1.1.1.1'}]};
 else if(u.origin===new URL(profile.cloudEndpoint).origin&&u.pathname==='/hybrid435/'+profile.schoolId+'/identity')body={ok:true,hybridProtocol:435,schoolId:profile.schoolId,authorityId:profile.authorityId,role:'relay',backendReady:true,cloudReplicaReady:false,cloudEndpoint:profile.cloudEndpoint,privateEndpoint:profile.privateEndpoint};
 else throw Error('QA_UNEXPECTED_REQUEST');
 calls.push(u.href);const request=new EventEmitter();request.destroyed=false;request.destroy=()=>{request.destroyed=true;return request;};request.setTimeout=()=>request;
 process.nextTick(()=>{if(request.destroyed)return;const response=new EventEmitter();response.statusCode=200;response.headers={'content-type':'application/json'};response.destroyed=false;response.destroy=()=>{response.destroyed=true;return response;};response.resume=()=>{};callback(response);if(!response.destroyed&&!request.destroyed){response.emit('data',Buffer.from(JSON.stringify(body)));response.emit('end');}});
 return request;
};
`);
 return file;
}
test('legacy enable CLI without an address still reaches the existing listener safety check',async t=>{
 const f=fixture(t);await R.plan(f.root,school,oldOrigin,47461);const p=path.join(f.bridge,'public-route469.pending.json'),plan=JSON.parse(fs.readFileSync(p));
 plan.publicListen='0.0.0.0:47461';fs.writeFileSync(p,JSON.stringify(plan));const before=f.bytes(),result=cli(f,'enable');
 assert.equal(result.error,undefined);assert.equal(result.status,1);assert.match(result.stderr,/PUBLIC_LISTENER_INVALID/);assert.deepEqual(f.bytes(),before);
});
test('enable CLI distinguishes a missing address from an explicitly empty supplied address',async t=>{
 const f=fixture(t);await R.plan(f.root,school,oldOrigin,47461);const p=path.join(f.bridge,'public-route469.pending.json'),plan=JSON.parse(fs.readFileSync(p));
 plan.publicListen='0.0.0.0:47461';fs.writeFileSync(p,JSON.stringify(plan));const before=f.bytes();
 for(const address of ['',' ']){const result=cli(f,'enable',[address]);assert.equal(result.error,undefined);assert.equal(result.status,1);assert.match(result.stderr,/PUBLIC_HTTPS_ORIGIN_REQUIRED/);}
 assert.deepEqual(f.bytes(),before);
});
test('legacy check CLI accepts the saved address with fully synthetic HTTPS identity proof',async t=>{
 const f=fixture(t);await R.plan(f.root,school,oldOrigin,47461);await R.enable(f.root,school,{expectedOrigin:oldOrigin,reload:async()=>{},probe:async()=>{}});
 const before=f.bytes(),result=cli(f,'check',[],fakeCliHttps(f));assert.equal(result.error,undefined);assert.equal(result.status,0,result.stderr);
 const report=JSON.parse(result.stdout);assert.equal(report.schoolId,school);assert.equal(report.publicEndpoint,oldOrigin+'/hybrid435/'+school+'/api/sync');assert.equal(report.stage,'PublicRouteVerified');
 const requests=JSON.parse(fs.readFileSync(path.join(f.root,'synthetic-requests.json')));assert.equal(requests.length,2);assert.deepEqual(f.bytes(),before);
});
test('check CLI refuses an explicitly empty or changed address before its synthetic HTTPS transport',async t=>{
 const f=fixture(t);await R.plan(f.root,school,oldOrigin,47461);await R.enable(f.root,school,{expectedOrigin:oldOrigin,reload:async()=>{},probe:async()=>{}});
 const before=f.bytes(),preload=fakeCliHttps(f);
 for(const [address,error] of [['',/PUBLIC_HTTPS_ORIGIN_REQUIRED/],[newOrigin,/PUBLIC_ORIGIN_CHANGED/]]){
  const result=cli(f,'check',[address],preload);assert.equal(result.error,undefined);assert.equal(result.status,1);assert.match(result.stderr,error);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.root,'synthetic-requests.json'))),[]);
 }
 assert.deepEqual(f.bytes(),before);
});
test('existing Funnel result remains a final JSON line accepted by the school endpoint contract',async t=>{
 const f=fixture(t);await R.plan(f.root,school,oldOrigin,47461);const before=f.bytes(),F=require(path.join(root,'Tools/SchoolSetup/funnel469.cjs'));
 const state={BackendState:'Running',Self:{ID:'synthetic-node482',Online:true,HostName:'synthetic-pc',TailscaleIPs:['100.72.55.2'],DNSName:'synthetic-pc.tailtest.ts.net.'},CurrentTailnet:{Name:'synthetic-tailnet'}};
 const result=await F.prepare(f.root,school,'synthetic-only-cli',{command:async args=>args[0]==='status'?JSON.stringify(state):args[0]==='serve'?'{}':'configured'});
 const output='synthetic PC preparation log\r\n'+JSON.stringify(result)+'\r\n',line=output.split(/[\r\n]/).filter(x=>x.trimStart().startsWith('{')).at(-1),report=JSON.parse(line),endpoint=new URL(report.publicEndpoint);
 assert.equal(report.schoolId,school);assert.equal(report.stage,'FunnelConfiguredOnPc');assert.equal(endpoint.protocol,'https:');assert.equal(endpoint.username+endpoint.password+endpoint.search+endpoint.hash,'');assert.equal(endpoint.pathname,'/hybrid435/'+school+'/api/sync');assert.equal(endpoint.origin,'https://synthetic-pc.tailtest.ts.net');assert.deepEqual(f.bytes(),before);
 const script=fs.readFileSync(path.join(root,'Tools/SourceDelivery435/Configure-SchoolFunnel469.ps1'),'utf8'),funnel=fs.readFileSync(path.join(root,'Tools/SchoolSetup/funnel469.cjs'),'utf8');
 assert.match(script,/& \(Join-Path \$root 'Dependencies\\Node\\node\.exe'\) \(Join-Path \$root 'Tools\\SchoolSetup\\funnel469\.cjs'\) \$root \$SchoolId \$cli/);
 assert.match(funnel,/prepare\(root,school,cli\)\.then\(x=>console\.log\(JSON\.stringify\(x\)\)\)/);
});

class Scheduler{
 constructor(){this.now=0;this.id=0;this.tasks=new Map();}
 setTimeout(fn,ms){const id=++this.id;this.tasks.set(id,{fn,at:this.now+ms});return id;}
 clearTimeout(id){this.tasks.delete(id);}
 advance(ms){const until=this.now+ms;for(;;){const next=[...this.tasks].filter(([,t])=>t.at<=until).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!next)break;this.now=next[1].at;this.tasks.delete(next[0]);next[1].fn();}this.now=until;}
}
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
function transport(){
 const scheduler=new Scheduler(),requests=[],cache=new Map();
 const https={Agent:require('node:https').Agent,get(url,options,callback){
  const request=new EventEmitter();request.url=new URL(url);request.options=options;request.destroyed=false;request.response=null;
  request.setTimeout=(ms,fn)=>{request.timeout={ms,fn};request.touch();return request;};
  request.touch=()=>{scheduler.clearTimeout(request.id);if(request.timeout&&!request.destroyed)request.id=scheduler.setTimeout(request.timeout.fn,request.timeout.ms);};
  request.destroy=error=>{request.destroyed=true;scheduler.clearTimeout(request.id);if(error)queueMicrotask(()=>request.emit('error',error));return request;};
  request.respond=(status=200,contentType='application/json')=>{
   const response=new EventEmitter();response.statusCode=status;response.headers={'content-type':contentType};response.destroyed=false;response.complete=false;response.resume=()=>{};
   response.destroy=error=>{response.destroyed=true;scheduler.clearTimeout(request.id);if(error)queueMicrotask(()=>response.emit('error',error));return response;};
   response.data=value=>{if(response.destroyed||request.destroyed)return;request.touch();response.emit('data',Buffer.from(value));};
   response.end=value=>{if(value!==undefined)response.data(value);response.complete=true;scheduler.clearTimeout(request.id);response.emit('end');};
   request.response=response;callback(response);return response;
  };
  requests.push(request);return request;
 }};
 function load(relative){
  const file=path.join(root,'Tools/SchoolSetup',relative);if(cache.has(file))return cache.get(file).exports;
  const module={exports:{}};cache.set(file,module);
  const req=name=>name==='node:https'?https:name.startsWith('./')?load(name.slice(2)):require(name);
  const context=vm.createContext({URL,Buffer,AbortController,Error,console,process:{argv:[],platform:process.platform},setTimeout:scheduler.setTimeout.bind(scheduler),clearTimeout:scheduler.clearTimeout.bind(scheduler),queueMicrotask});
  const fn=vm.runInContext('(function(require,module,exports,__filename,__dirname){'+fs.readFileSync(file,'utf8')+'\n})',context,{filename:file});fn(req,module,module.exports,file,path.dirname(file));return module.exports;
 }
 return{clock:scheduler,requests,R:load('public-route469.cjs'),DNS:load('public-dns469.cjs')};
}
const profile=()=>({version:1,schoolId:school,authorityId:'LAN435-'+'a'.repeat(32),localEndpoint:'https://192.168.44.1:7443/api/sync',cloudEndpoint:oldOrigin+'/hybrid435/'+school+'/api/sync',certificateSha256:'b'.repeat(64),mode:'local-relay',privateEndpoint:'https://100.72.55.2:7443/api/sync'});
const identity=p=>({ok:true,hybridProtocol:435,schoolId:p.schoolId,authorityId:p.authorityId,role:'relay',backendReady:true,cloudReplicaReady:false,cloudEndpoint:p.cloudEndpoint,privateEndpoint:p.privateEndpoint});
function observed(promise){const result={settled:false,value:null,error:null};promise.then(value=>{result.value=value;result.settled=true;},error=>{result.error=error;result.settled=true;});return result;}
async function activeProbe(options={}){const h=transport(),p=profile(),out=observed(h.R.probe(p,{resolvePublic:async()=>['1.1.1.1'],timeout:100,...options}));await flush();return{...h,p,out};}
test('identity drip feed is stopped by a total deadline and both socket and body close',async()=>{
 const h=await activeProbe(),request=h.requests[0],response=request.respond();
 for(let i=0;i<4;i++){h.clock.advance(25);response.data(' ');await flush();}
 assert.equal(h.out.settled,true,'socket activity must not extend the total identity budget');assert.match(h.out.error?.message||'',/PUBLIC_IDENTITY_TIMEOUT/);
 assert.equal(request.destroyed,true);assert.equal(response.destroyed,true);assert.equal(h.clock.tasks.size,0);
});
test('DNS drip feed is stopped by a total deadline instead of a repeatedly reset idle timeout',async()=>{
 const h=transport(),out=observed(h.DNS.resolvePublic('school.example.com',{timeout:100})),request=h.requests[0],response=request.respond(200,'application/dns-json');
 for(let i=0;i<4;i++){h.clock.advance(25);response.data(' ');await flush();}
 assert.equal(out.settled,true);assert.match(out.error?.message||'',/PUBLIC_DNS_TIMEOUT/);assert.equal(request.destroyed,true);assert.equal(response.destroyed,true);assert.equal(h.clock.tasks.size,0);
});
test('the identity total deadline includes a stalled public DNS phase',async()=>{
 let signal;const h=transport(),out=observed(h.R.probe(profile(),{timeout:100,resolvePublic:(_host,options)=>{signal=options?.signal;return new Promise(()=>{});}}));
 await flush();h.clock.advance(100);await flush();assert.equal(out.settled,true);assert.match(out.error?.message||'',/PUBLIC_IDENTITY_TIMEOUT/);assert.equal(signal?.aborted,true);assert.equal(h.requests.length,0);assert.equal(h.clock.tasks.size,0);
});
test('caller cancellation closes an in-flight identity read immediately',async()=>{
 const controller=new AbortController(),h=await activeProbe({signal:controller.signal}),request=h.requests[0],response=request.respond();response.data(' ');controller.abort(Error('QA_CANCELLED'));await flush();
 assert.equal(h.out.settled,true);assert.match(h.out.error?.message||'',/QA_CANCELLED/);assert.equal(request.destroyed,true);assert.equal(response.destroyed,true);assert.equal(h.clock.tasks.size,0);
});
test('valid identity uses a credential-free HTTPS GET and clears every deadline',async()=>{
 const h=await activeProbe(),request=h.requests[0];request.respond().end(JSON.stringify(identity(h.p)));await flush();
 assert.equal(h.out.error,null);assert.equal(h.out.settled,true);assert.equal(h.out.value.schoolId,school);assert.equal(request.url.origin,oldOrigin);assert.equal(request.url.pathname,'/hybrid435/'+school+'/identity');
 assert.equal(request.options.rejectUnauthorized,undefined);assert.equal(request.options.agent,false);assert.deepEqual(Object.keys(request.options.headers),['Accept']);assert.equal(request.options.headers.Accept,'application/json');assert.equal(h.clock.tasks.size,0);
});
for(const [field,value]of [['schoolId','SCH-OTHERAAA'],['authorityId','LAN435-'+'d'.repeat(32)],['role','local'],['cloudEndpoint',newOrigin+'/hybrid435/'+school+'/api/sync'],['privateEndpoint','https://100.72.55.3:7443/api/sync'],['backendReady',false],['cloudReplicaReady',true]])test('identity refuses mismatched '+field,async()=>{
 const h=await activeProbe();h.requests[0].respond().end(JSON.stringify({...identity(h.p),[field]:value}));await flush();assert.equal(h.out.settled,true);assert.match(h.out.error?.message||'',/PUBLIC_IDENTITY_MISMATCH/);assert.equal(h.requests.length,1);assert.equal(h.clock.tasks.size,0);
});
for(const status of [301,302,307,308])test('HTTP redirect '+status+' is rejected without following its destination',async()=>{
 const h=await activeProbe(),request=h.requests[0];request.respond(status);await flush();assert.equal(h.out.settled,true);assert.match(h.out.error?.message||'',/PUBLIC_IDENTITY_UNAVAILABLE/);assert.equal(h.requests.length,1);assert.equal(request.destroyed,true);assert.equal(h.clock.tasks.size,0);
});
test('an ordinary HTML website cannot become the school synchronization service',async()=>{
 const h=await activeProbe(),request=h.requests[0];request.respond(200,'text/html').end('<html>ordinary website</html>');await flush();assert.equal(h.out.settled,true);assert.match(h.out.error?.message||'',/PUBLIC_IDENTITY_UNAVAILABLE/);assert.equal(request.destroyed,true);
});
test('private or mixed DNS answers fail before any request to a school endpoint',async()=>{
 for(const ips of [['127.0.0.1'],['100.72.55.2'],['1.1.1.1','192.168.1.1']]){const h=await activeProbe({resolvePublic:async()=>ips});assert.equal(h.out.settled,true);assert.match(h.out.error?.message||'',/PUBLIC_DNS_NOT_PUBLIC/);assert.equal(h.requests.length,0);assert.equal(h.clock.tasks.size,0);}
});
test('TLS validation errors remain failures and no insecure retry is attempted',async()=>{
 for(const code of ['CERT_HAS_EXPIRED','ERR_TLS_CERT_ALTNAME_INVALID','DEPTH_ZERO_SELF_SIGNED_CERT']){const h=await activeProbe(),request=h.requests[0];request.emit('error',Object.assign(Error(code),{code}));await flush();assert.equal(h.out.settled,true);assert.equal(h.out.error?.code,code);assert.equal(h.requests.length,1);assert.equal(request.options.rejectUnauthorized,undefined);assert.equal(h.clock.tasks.size,0);}
});
test('response limits and malformed JSON fail closed without leaving a deadline alive',async()=>{
 for(const value of [' '.repeat(12001),'{invalid']){const h=await activeProbe();h.requests[0].respond().end(value);await flush();assert.equal(h.out.settled,true);assert.ok(h.out.error);assert.equal(h.clock.tasks.size,0);}
});
test('public DNS resolution keeps public-answer filtering and clears its total timer',async()=>{
 const h=transport(),out=observed(h.DNS.resolvePublic('school.example.com',{timeout:100})),request=h.requests[0];
 request.respond(200,'application/dns-json').end(JSON.stringify({Status:0,Answer:[{type:1,data:'1.1.1.1'}]}));await flush();assert.equal(out.error,null);assert.deepEqual(Array.from(out.value),['1.1.1.1']);assert.equal(request.url.hostname,'cloudflare-dns.com');assert.deepEqual(Object.keys(request.options.headers),['Accept']);assert.equal(request.options.rejectUnauthorized,undefined);assert.equal(h.clock.tasks.size,0);
});
test('Wizard passes the visible origin for plan, enable and check and displays the verified endpoint',()=>{
 const source=fs.readFileSync(path.join(root,'Tools/SchoolSetup/Wizard.cs'),'utf8');
 assert.match(source,/action is "plan" or "enable" or "check"/);assert.match(source,/args\.Add\(publicOrigin469\.Text\.Trim\(\)\)/);
 assert.match(source,/publicOrigin469\.Text = verifiedEndpoint\.GetLeftPart\(UriPartial\.Authority\)/);assert.match(source,/PublicEndpoint469\(report\.RootElement, school\.Text\)/);
 assert.match(source,/PUBLIC_ORIGIN_CHANGED/);assert.match(source,/private async Task ConfigureVpn\(\)/);
});
