'use strict';
// Match the declarations hoisted by the full production coordinator. These
// are exact source slices, including the Worker's legacy baseline verifier.
function signatureDeclarations730(source){
 return ['signatureV249','legacySignature','verifyBaselineWorker730'].map(name=>{
  const start=source.indexOf('function '+name+'(');if(start<0)throw Error('Production signature dependency was not found: '+name);let end=start;
  for(;;){end=source.indexOf('\n',end+1);if(end<0)end=source.length;const exact=source.slice(start,end);
   try{new vm.Script('('+exact+')');return exact;}catch(error){if(end===source.length)throw error;}}
 }).join('\n');
}
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const raw=path.resolve(__dirname,'../../Resources/Raw'),source=name=>fs.readFileSync(path.join(raw,name),'utf8'),clone=value=>JSON.parse(JSON.stringify(value));
const hostSource=fs.readFileSync(path.join(raw,'../../MainPage.cs'),'utf8'),workerAssetMatch=hostSource.match(/string\[\] workerAssets\s*=\s*\{([^}]+)\}/);
assert(workerAssetMatch,'The test uses the actual native worker asset list.');const workerAssets=[...workerAssetMatch[1].matchAll(/"([^"]+)"/g)].map(match=>match[1]);
const endpoint='https://fixture.invalid/api/sync',school='SCH-DOWNLOAD',installation='SYNTHETIC-DEVICE-724',token='a'.repeat(64),generation='STAGE724-ONE';
const user={id:'M724',username:'manager',role:'admin',active:true,name:'مدير تجريبي'},grant='MG375-'+'b'.repeat(64);
function metadata(){return{settings:{schoolCode:school,demoOffline:false,schoolName:'مدرسة تجريبية'},users:[clone(user)],v12:{tenant:{schoolId:school,revision:7}}};}
function descriptor(){return{version:1,token,generation,metadata:metadata(),snapshotUrl:'https://school.local/__school_bootstrap724?token='+token+'&generation='+generation,blobUrl:'https://school.local/__school_bootstrap_blob724?token='+token,schoolId:school,revision:7,username:user.username,userId:user.id,installationId:installation};}
function authorization(){return{ok:true,schoolId:school,revision:7,user:clone(user),accountAuthenticated:true,adminKeyVerified:true,syncAuthorized:true,scoped:false,passwordOnlyLogin461Version:1,managerFirstDeviceKey499Version:1,managerCredential375Version:1,managerCredential375:grant};}
function final(){return{...authorization(),endpoint,pagedBootstrapComplete:true,nativeBootstrapComplete724:descriptor()};}
function host(){
 const events=[],navigations=[],w={console,setTimeout,clearTimeout,setInterval,clearInterval,queueMicrotask,URL,URLSearchParams,TextEncoder,TextDecoder,crypto:crypto.webcrypto,navigator:{onLine:true},__schoolNativeHost:true,__schoolNativeBootstrap724:true,__schoolNativeWorkspaceChunks721:true,__schoolNativeMaxSnapshotBytes412:512*1024*1024,__schoolUiGeneration313:'LIVE-UNCHANGED',__workspaceEpoch:'LIVE-EPOCH',__schoolNativeInstallationId:installation,currentUser:null,db:{settings:{schoolCode:'SCH-ORIGINAL'},users:[],_localSyncAck317:{operations:[{operationId:'UNSENT',status:'Pending',payloadHash:'immutable'}]}},document:{readyState:'loading',addEventListener(){},removeEventListener(){},getElementById(){return null;},dispatchEvent(event){events.push(event);}}};
 w.CustomEvent=class{constructor(type,{detail}){this.type=type;this.detail=detail;}};w.window=w;w.globalThis=w;w.schoolAppNavigate=url=>{navigations.push(url);return true;};const context=vm.createContext(w),load=name=>vm.runInContext(source(name),context,{filename:name});load('native-bootstrap724.js');load('reliable-sync.js');return{w,context,load,events,navigations};
}
function receiptFixture(h,{count=16384,smallRows=false,interrupted=false,mutatePage,mutateFinal}={}){
 const calls=[],progress=[],m=metadata();m.users=[];m.studentAttachments292=[];Object.freeze(m.users);Object.freeze(m.studentAttachments292);let retry=true,checks=0;
 const manifest={version:1,revision:7,metadata:m,collections:[{path:['studentAttachments292'],count,bytes:count*65536},{path:['users'],count:1,bytes:256}]};
 const raw=async(ep,q)=>{
  assert.equal(ep,endpoint);calls.push(clone(q));
  if(q.action==='account_login')return{...authorization(),nativeBootstrap724:{version:1,token,generation},pagedBootstrap:manifest};
  assert.equal(q.nativeBootstrap724Token,token);assert.equal(q.username,user.username);assert.equal(q.installationId,installation);
  if(q.action==='admin_bootstrap_check'){checks++;const out={ok:true,schoolId:school,revision:7,bootstrapComplete:true,nativeBootstrapComplete724:descriptor()};mutateFinal?.(out);return out;}
  assert.equal(q.action,'admin_bootstrap_page');const total=q.path[0]==='users'?1:count,already=q.afterPosition+1;
  if(interrupted&&q.path[0]==='studentAttachments292'&&already>0&&retry){retry=false;throw Object.assign(Error('Connection interrupted'),{code:'NETWORK_READ_INTERRUPTED'});}
  const take=Math.min(smallRows?(q.desktopPageVersion747===1?600:200):128,total-already),received=already+take;
  const out={ok:true,schoolId:school,revision:7,path:q.path,nextPosition:received-1,hasMore:received<total,nativeBootstrapPage724:{version:1,token,afterPosition:q.afterPosition,count:take,received,bytes:q.path[0]==='users'?256:take*(smallRows?256:65536)}};mutatePage?.(out,q);return out;
 };
 return{calls,progress,metadata:m,raw,checks:()=>checks,request:()=>h.w.SchoolReliableSync.request(endpoint,{action:'account_login',schoolId:school,username:user.username,password:'synthetic-password',installationId:installation,deviceId:installation,nativeBootstrap724Version:1},raw,{wait:async()=>{},bootstrap609:p=>progress.push(p)})};
}
test('desktop opts in to wider pages only on the native staged read',async()=>{
 for(const [desktop,pages] of [[true,2],[false,6]]){
  const h=host();h.w.__schoolDesktopHost=desktop;
  const f=receiptFixture(h,{count:1200,smallRows:true});
  assert((await f.request()).pagedBootstrapComplete);
  const staged=f.calls.filter(q=>q.action==='admin_bootstrap_page'&&q.path[0]==='studentAttachments292');
  assert.equal(staged.length,pages);
  for(const q of staged)assert.equal(q.desktopPageVersion747,desktop?1:undefined);
 }
});
test('native first download passes a one-GiB page receipt sequence without accumulating any school rows in WebView',async()=>{
 const h=host(),before=JSON.stringify(h.w.db),f=receiptFixture(h,{interrupted:true}),result=await f.request();
 assert.equal(result.pagedBootstrapComplete,true);assert.equal(result.nativeBootstrapComplete724.token,token);for(const key of ['database','data','pagedBootstrap'])assert.equal(Object.hasOwn(result,key),false,key);
 assert.equal(f.metadata.studentAttachments292.length,0);assert.equal(f.metadata.users.length,0);assert.equal(f.checks(),1);assert.equal(f.progress.filter(p=>p.stage==='page').at(-1).completed,16385);assert(f.progress.some(p=>p.stage==='paused'));
 const positions=f.calls.filter(q=>q.action==='admin_bootstrap_page'&&q.path[0]==='studentAttachments292').map(q=>q.afterPosition);assert.equal(positions[1],positions[2]);assert.equal(JSON.stringify(h.w.db),before);assert.equal(h.navigations.length,0);assert.equal(h.w.__schoolNativeMaxSnapshotBytes412,512*1024*1024);
});
test('stage receipt, cursor, body, and final identity failures cancel only the candidate and never produce a database or ACK',async()=>{
 const changes=[out=>out.nativeBootstrapPage724.token='c'.repeat(64),out=>out.nativeBootstrapPage724.received++,out=>out.nativeBootstrapPage724.afterPosition++,out=>out.hasMore=!out.hasMore,out=>out.records=[],out=>out.revision++];
 for(const mutatePage of changes){const h=host(),before=JSON.stringify(h.w.db),f=receiptFixture(h,{count:2,mutatePage});await assert.rejects(f.request(),{code:'NATIVE_BOOTSTRAP_INVALID724'});assert.equal(f.checks(),0);assert.equal(JSON.stringify(h.w.db),before);assert.equal(h.navigations.filter(url=>url.startsWith('schoolapp://bootstrap-cancel724?')).length,1);}
 for(const mutateFinal of [out=>out.revision++,out=>out.nativeBootstrapComplete724.generation='OTHER',out=>out.nativeBootstrapComplete724.installationId='OTHER-DEVICE-724',out=>out.nativeBootstrapComplete724.metadata.users[0].id='OTHER']){const h=host(),f=receiptFixture(h,{count:2,mutateFinal});await assert.rejects(f.request());assert.equal(h.navigations.length,1);}
});
test('native receipts require opt-in and the native capability; the existing browser and full-JS ceilings remain enforced',async()=>{
 const h=host(),f=receiptFixture(h);h.w.__schoolNativeBootstrap724=false;await assert.rejects(f.request(),{code:'NATIVE_BOOTSTRAP_INVALID724'});
 const other=host(),large=receiptFixture(other);await assert.rejects(other.w.SchoolReliableSync.request(endpoint,{action:'account_login',schoolId:school,username:user.username,installationId:installation},large.raw),{code:'NATIVE_BOOTSTRAP_INVALID724'});
 const old=host(),legacy=receiptFixture(old),rawLegacy=async(ep,q)=>{const out=await legacy.raw(ep,q);delete out.nativeBootstrap724;return out;};await assert.rejects(old.w.SchoolReliableSync.request(endpoint,{action:'account_login',schoolId:school},rawLegacy),{code:'BOOTSTRAP_PAGE_INVALID'});assert.equal(legacy.calls.length,1);
});
function installWorker(h,{wrongLength=false,onRead,summary=false,mutateSummary,userPages,missingPage=false}={}){
 const body='data:image/png;base64,'+'A'.repeat(65536),sha=crypto.createHash('sha256').update(body).digest('hex'),db=metadata();db.students=[{id:'S1',name:'طالب'}];db.studentAttachments292=Array.from({length:4},(_,i)=>({id:'A'+i,studentId:'S1',name:'image '+i,data:{$schoolLazyBlob723:sha,bytes:Buffer.byteLength(body)}}));
 const recordPages=new Map();
 if(userPages){
  const parts=userPages.map(rows=>{
   const text=JSON.stringify(rows),hash=crypto.createHash('sha256').update(text).digest('hex');
   recordPages.set(hash,text);return hash;
  });
  db.users={$schoolLazyArray725:1,count:userPages.flat().length,parts};
 }
 const urls=new Map(),messages=[],counts={reads:0,terminated:0,summaryBatches:0};let serial=0;
 h.w.Blob=class{constructor(parts){this.parts=parts;}};h.w.URL=class extends URL{static createObjectURL(blob){const id='blob:stage-'+(++serial);urls.set(id,blob.parts.join(''));return id;}static revokeObjectURL(id){urls.delete(id);}};
 h.w.Worker=class{constructor(url){const owner=this,worker={console,setTimeout,clearTimeout,TextEncoder,TextDecoder,crypto:crypto.webcrypto,URL,postMessage(value){messages.push(clone(value));queueMicrotask(()=>owner.onmessage?.({data:structuredClone(value)}));}};worker.globalThis=worker;
  worker.XMLHttpRequest=class{open(method,address,async){assert.equal(method,'GET');assert.equal(async,false);this.url=new URL(address);}send(){assert.equal(this.url.origin,'https://school.local');assert.equal(this.url.searchParams.get('token'),token);assert.equal(this.url.searchParams.get('generation'),generation);this.status=200;if(this.url.pathname==='/__school_bootstrap724')this.responseText=JSON.stringify(db);else if(this.url.pathname==='/__school_bootstrap_page725'){
   const hash=this.url.searchParams.get('sha');assert(recordPages.has(hash));
   if(missingPage){this.status=404;this.responseText='';}else this.responseText=recordPages.get(hash);
  }else if(this.url.pathname==='/__school_bootstrap_canonical725'){
   const command=JSON.parse(this.url.searchParams.get('request')),handle='c'.repeat(64);
   const ordered=userPages.flat().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
   let response;
   if(command.action==='open'){
    assert.deepEqual(command.descriptor.parts,db.users.parts);
    response={supported:true,token:handle,count:ordered.length,windowRows726:1024};
   }else{
    assert.equal(command.token,handle);
    if(command.action==='close')response={closed:true};
    else{
     assert.equal(command.action,'read-window726');
     const rows=ordered.slice(command.after,command.after+command.count);
     response={token:handle,after:command.after,next:command.after+rows.length,count:ordered.length,rows};
    }
   }
   this.responseText=JSON.stringify({version:1,...response});
  }else if(this.url.pathname==='/__school_bootstrap_signatures724'){assert(summary);assert.equal(this.url.searchParams.get('after'),'0');assert.equal(this.url.searchParams.get('count'),'512');counts.summaryBatches++;const signature=h.w.binarySignature(body),parts=signature.slice(8).split(':').map(Number);let extra=0x9e3779b9;for(let i=0;i<body.length;i++)extra=Math.imul(extra^body.charCodeAt(i),2246822519);const batch={version:1,generation,after:0,next:1,total:1,complete:true,items:[{sha,bytes:Buffer.byteLength(body),signature,fingerprint:[parts[0],parts[1],extra>>>0]}]};mutateSummary?.(batch);this.responseText=JSON.stringify(batch);}else{assert.equal(this.url.pathname,'/__school_bootstrap_blob724');assert.equal(this.url.searchParams.get('sha'),sha);counts.reads++;onRead?.();this.responseText=wrongLength?'invalid':body;}}};
  this.context=vm.createContext(worker);vm.runInContext(urls.get(url),this.context);}
  postMessage(value){queueMicrotask(()=>this.context.onmessage({data:structuredClone(value)}));}terminate(){counts.terminated++;this.context.onmessage=()=>{};}};
 h.load('operation-delta250.js');const signature=source('admin-auto-sync.js');vm.runInContext(signatureDeclarations730(signature)+'\n'+signature.slice(signature.indexOf('function signatureHash('),signature.indexOf('function adoptSignatureCandidate368(')),h.context);
 h.w.__schoolBackgroundWorkerSource349=workerAssets.map(source).join('\n');
 const plain=clone(db);if(userPages)plain.users=userPages.flat();for(const row of plain.studentAttachments292)row.data=body;const expected=h.w.signatureCore(plain,true,true,true,false,true,false,true);
 return{counts,messages,expected,database:db};
}
function restoredLoginStage(h){
 const out=final();
 Object.assign(out.nativeBootstrapComplete724,{records725:true,canonical725:true,pageUrl:'https://school.local/__school_bootstrap_page725?token='+token});
 return h.w.SchoolNativeBootstrap724.selection(out);
}
test('restored school signs paged accounts even when the manager is on the second page',async()=>{
 const h=host(),others=Array.from({length:128},(_,i)=>({id:'U'+i,username:'staff'+i,role:'teacher'}));
 const f=installWorker(h,{userPages:[others,[user]]}),before=JSON.stringify(h.w.db);
 assert.equal(await h.w.SchoolNativeBootstrap724.signature(restoredLoginStage(h)),f.expected);
 assert.equal(JSON.stringify(h.w.db),before);
});
test('restored school rejects ambiguous accounts, missing managers and unreadable pages before mount',async()=>{
 for(const [rows,missingPage,diagnostic724] of [
  [[user,{...user,id:'another-manager'}],false,'FD724-ACCOUNT-MISMATCH'],
  [[{...user,username:'another-name'}],false,'FD724-ACCOUNT-MISMATCH'],
  [[],false,'FD724-ACCOUNT-MISMATCH'],
  [[user],true,'FD724-ACCOUNT-STATUS404']
 ]){
  const h=host(),before=JSON.stringify(h.w.db);
  installWorker(h,{userPages:rows.length?[rows]:[],missingPage});
  await assert.rejects(h.w.SchoolNativeBootstrap724.signature(restoredLoginStage(h)),{diagnostic724});
  assert.equal(JSON.stringify(h.w.db),before);
 }
});
test('the isolated production signature worker reads staged lazy files, returns only the exact original signature, and preserves the live generation',async()=>{
 const h=host(),f=installWorker(h),stage=h.w.SchoolNativeBootstrap724.selection(final(),{endpoint,schoolId:school,username:user.username,installationId:installation}),before=JSON.stringify(h.w.db);let guards=0;
 const result=await h.w.SchoolNativeBootstrap724.signature(stage,()=>{guards++;});assert.equal(result,f.expected);assert.equal(f.counts.reads,1);assert.equal(f.counts.terminated,1);assert.equal(h.w.__schoolUiGeneration313,'LIVE-UNCHANGED');assert.equal(JSON.stringify(h.w.db),before);assert(guards>=2);for(const reply of f.messages)assert.deepEqual(Object.keys(reply).sort(),reply.progress724?['progress724','reads']:['signature724']);
});
test('the isolated first-download worker uses only verified staged summaries for its exact cold signature',async()=>{
 const h=host(),f=installWorker(h,{summary:true}),out=final();out.nativeBootstrapComplete724.signatureUrl='https://school.local/__school_bootstrap_signatures724?token='+token;
 const before=JSON.stringify(h.w.db),stage=h.w.SchoolNativeBootstrap724.selection(out);assert.equal(await h.w.SchoolNativeBootstrap724.signature(stage,()=>{}),f.expected);assert.equal(f.counts.reads,0);assert.equal(f.counts.summaryBatches,1);assert.equal(f.counts.terminated,1);assert.equal(JSON.stringify(h.w.db),before);assert.equal(h.w.__schoolUiGeneration313,'LIVE-UNCHANGED');assert(f.messages.some(reply=>reply.summary724===true&&reply.reads===1));assert(f.messages.every(reply=>!Object.hasOwn(reply,'view')&&!Object.hasOwn(reply,'database')&&!Object.hasOwn(reply,'binary')));
 const invalid=host();installWorker(invalid,{summary:true,mutateSummary:batch=>{batch.generation='REVOKED';}});await assert.rejects(invalid.w.SchoolNativeBootstrap724.signature(invalid.w.SchoolNativeBootstrap724.selection(out),()=>{}),{code:'LOCAL_MEDIA_UNAVAILABLE723'});
 for(const address of [null,'https://attacker.invalid/__school_bootstrap_signatures724?token='+token,'https://school.local/__school_bootstrap_signatures724?token='+token+'&generation='+generation,'https://school.local/__school_bootstrap_signatures724?token='+'b'.repeat(64)]){const response=final();response.nativeBootstrapComplete724.signatureUrl=address;assert.throws(()=>h.w.SchoolNativeBootstrap724.selection(response),{code:'NATIVE_BOOTSTRAP_INVALID724'});}
});
test('native snapshot progress renews only the active stage idle deadline using increasing verified bytes',async()=>{
 const h=host();installWorker(h);const timers=new Map();let serial=0,worker,unchanged=true,terminated=0;
 h.w.setTimeout=(fn,delay)=>{const id=++serial;timers.set(id,{fn,delay});return id;};h.w.clearTimeout=id=>timers.delete(id);h.w.setInterval=()=>1;h.w.clearInterval=()=>{};
 h.w.Worker=class{constructor(){worker=this;}postMessage(){}terminate(){terminated++;}};
 const stage=h.w.SchoolNativeBootstrap724.selection(final()),run=h.w.SchoolNativeBootstrap724.signature(stage,()=>{if(!unchanged)throw Object.assign(Error('Changed session'),{code:'SESSION_CHANGED'});}),api=h.w.SchoolNativeBootstrap724;
 assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,120000);const first=serial;
 for(const [cap,bytes] of [['b'.repeat(64),1048576],[token,-1],[token,NaN],[token,1.5],[token,Infinity]])assert.equal(api.nativeProgress(cap,bytes),false);
 assert.equal(serial,first);assert.equal(api.nativeProgress(token,1073741824),true);assert.equal(serial,first+1);assert.equal(timers.size,1);assert.equal(api.nativeProgress(token,1073741824),false);assert.equal(api.nativeProgress(token,1024),false);
 assert.equal(h.events.filter(e=>e.type==='school-sync-state').at(-1).detail.bytes,1073741824);worker.onmessage({data:{signature724:'7:8:9'}});assert.equal(await run,'7:8:9');assert.equal(timers.size,0);assert.equal(terminated,1);assert.equal(api.nativeProgress(token,2147483648),false);
 const stale=api.signature(stage,()=>{if(!unchanged)throw Object.assign(Error('Changed session'),{code:'SESSION_CHANGED'});});unchanged=false;assert.equal(api.nativeProgress(token,1),false);await assert.rejects(stale,{code:'SESSION_CHANGED'});assert.equal(timers.size,0);
});
test('stage URLs, old sessions, ambiguous account metadata and unreadable bodies fail before mounting',async()=>{
 for(const mutate of [out=>out.nativeBootstrapComplete724.snapshotUrl='https://attacker.invalid/data',out=>out.nativeBootstrapComplete724.blobUrl+='&generation=OTHER',out=>out.nativeBootstrapComplete724.metadata.users.push({...user,id:'OTHER'}),out=>out.database={},out=>out.scoped=true,out=>out.nativeBootstrapComplete724.metadata.settings.schoolCode='SCH-OTHERXX']){const h=host(),out=final();mutate(out);assert.throws(()=>h.w.SchoolNativeBootstrap724.selection(out));}
 const bad=host();installWorker(bad,{wrongLength:true});await assert.rejects(bad.w.SchoolNativeBootstrap724.signature(bad.w.SchoolNativeBootstrap724.selection(final()),()=>{}),{code:'LOCAL_MEDIA_UNAVAILABLE723'});
 const stale=host();let changed=false;installWorker(stale,{onRead:()=>{changed=true;}});await assert.rejects(stale.w.SchoolNativeBootstrap724.signature(stale.w.SchoolNativeBootstrap724.selection(final()),()=>{if(changed)throw Object.assign(Error('Changed session'),{code:'SESSION_CHANGED'});}),{code:'SESSION_CHANGED'});
});
function entryHost({cached=false,rejectMount=false}={}){
 const h=host(),f=installWorker(h),calls={reads:0,mounts:[],cancelled:0};Object.assign(h.w,{__schoolNativeMultiSchool489:true,__schoolNativeCachedMount714:true,__schoolNativeBaseline428:true,SchoolEntryIsolation:{native:true,demo:false,locked:()=>true},SchoolOfflineData:{installationId:()=>installation},SchoolPassword:{matches:async()=>false},SchoolSyncProfileCore:{schoolCode:value=>String(value).trim().toUpperCase(),schoolValid:value=>/^SCH-[A-Z2-9]{6,24}$/.test(value),tokenValid:value=>typeof value==='string'&&value.length>=10,config:()=>({schoolId:'SCH-ORIGINAL',endpoint:''})},SchoolHybrid435:{prepareLogin:async()=>({schoolId:school,endpoint}),canUseLocal:()=>true},SchoolConnectionCore:{endpoint:value=>value},SchoolAutoSync:{prepareIsolatedLogin494(){throw Error('Selection metadata is not a full baseline');}},SchoolLocalBaseline428:{pack(){throw Error('A native stage must not use the full-JS packer');}},SchoolServer:{defaultEndpoint:endpoint,login:async()=>final()}});
 h.load('admin-school-link.js');h.w.schoolAppNavigate=address=>{const url=new URL(address),id=url.searchParams.get('id');if(url.hostname==='bootstrap-cancel724'){calls.cancelled++;return true;}queueMicrotask(()=>{if(url.hostname==='workspace-school-read489'){calls.reads++;h.w.SchoolWorkspaceEntry.receive(id,{ok:true,workspaceFile:'school-manager724.json',...(cached&&calls.reads===2?{selectionMetadata723:metadata(),cacheToken723:'c'.repeat(64)}:{})});}else if(url.hostname==='workspace-school-login489'){calls.mounts.push(clone(h.w.__workspaceSchoolLogin489));h.w.SchoolWorkspaceEntry.receive(id,rejectMount?{ok:false,message:'Native commit refused'}:{ok:true});}else throw Error(url.hostname);});return true;};
 h.load('entry-workspace.js');return{...h,...f,calls,login:()=>h.w.SchoolWorkspaceEntry.loginSchool489(user.username,'synthetic-password',school)};
}
test('the actual isolated login mounts only stage token, exact signature and a narrow detached settings overlay',async()=>{
 const h=entryHost(),before=JSON.stringify(h.w.db);assert.equal(await h.login(),true);assert.equal(h.calls.reads,2);assert.equal(h.calls.mounts.length,1);const transfer=h.calls.mounts[0];assert.equal(transfer.stagedToken724,token);assert.equal(transfer.bootstrapSignature724,h.expected);for(const key of ['database','data','streamDatabase721','cachedManager','cacheToken723'])assert.equal(Object.hasOwn(transfer,key),false,key);assert.deepEqual(Object.keys(transfer.metadataOverlay724).sort(),['settings','v12']);assert.equal(transfer.metadataOverlay724.settings.managerCredential375.credential,grant);assert.equal(transfer.metadataOverlay724.v12.tenant.revision,7);assert.equal(transfer.metadataOverlay724.settings.offlineAccount.userId,user.id);assert.equal(transfer.metadataOverlay724.settings.syncToken,undefined);assert.equal(transfer.metadataOverlay724.settings.logo,undefined);assert.equal(JSON.stringify(h.w.db),before);assert.equal(h.calls.cancelled,0);
});
test('a freshly discovered cached school retains its exact file, and a refused native stage commit keeps the source and cancels staging',async()=>{
 const h=entryHost({cached:true}),before=JSON.stringify(h.w.db);assert.equal(await h.login(),true);assert.equal(h.counts.reads,0);assert.equal(h.calls.mounts[0].cacheToken723,'c'.repeat(64));assert.equal(Object.hasOwn(h.calls.mounts[0],'stagedToken724'),false);assert.equal(h.calls.cancelled,1);assert.equal(JSON.stringify(h.w.db),before);
 const rejected=entryHost({rejectMount:true}),original=JSON.stringify(rejected.w.db);await assert.rejects(rejected.login(),/Native commit refused/);assert.equal(rejected.calls.cancelled,1);assert.equal(rejected.w.__workspaceSchoolLogin489,null);assert.equal(JSON.stringify(rejected.w.db),original);
});
test('the real server and administrator authorization accept a native staged login only in the isolated workspace route',async()=>{
 const h=entryHost(),f=receiptFixture(h,{count:2});h.w.v1392WebPost=f.raw;h.load('school-server.js');assert.equal(await h.login(),true);assert.equal(f.calls[0].nativeBootstrap724Version,1);assert.equal(h.calls.mounts[0].stagedToken724,token);assert.equal(f.checks(),1);
 const other=entryHost(),g=receiptFixture(other,{count:2});other.w.v1392WebPost=g.raw;other.load('school-server.js');await assert.rejects(other.w.SchoolServer.login(user.username,'synthetic-password',{endpoint,schoolId:school},installation),{code:'NATIVE_BOOTSTRAP_INVALID724'});assert.equal(g.calls[0].nativeBootstrap724Version,undefined);assert.equal(other.calls.mounts.length,0);
});
