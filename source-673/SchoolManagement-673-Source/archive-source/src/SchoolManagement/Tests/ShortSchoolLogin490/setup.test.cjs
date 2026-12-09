'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),read=file=>fs.readFileSync(path.join(root,'Resources/Raw',file),'utf8'),C=require('../../Resources/Raw/school-connection-core.js'),P=require('../../Resources/Raw/sync-profile-core.js'),H=require('../../Resources/Raw/hosted-school489-core.js');
const code='SCH-BBBBBB',endpoint='https://existing.fixture.invalid/api/sync';
const later=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(o={}){
 const nodes=new Map(),listeners=[],calls=[],memory=new Map();
 function element(tag='div',id=''){
  const node={tagName:tag.toUpperCase(),value:'',textContent:'',open:false,children:[],attributes:{},isConnected:true,focus(){},select(){},addEventListener(){},setAttribute(k,v){this.attributes[k]=v;},getAttribute(k){return this.attributes[k];},appendChild(child){this.children.push(child);if(child.id)nodes.set(child.id,child);return child;},querySelector(){return element('button');},remove(){if(this.id)nodes.delete(this.id);this.isConnected=false;}};
  let name=id,html='';Object.defineProperty(node,'id',{get:()=>name,set:v=>{name=v;if(v)nodes.set(v,node);}});Object.defineProperty(node,'innerHTML',{get:()=>html,set:value=>{html=String(value);for(const match of html.matchAll(/<([a-z]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)){const child=element(match[1],match[2]),v=match[0].match(/\bvalue="([^"]*)"/);if(v)child.value=v[1];if(match[1]==='textarea'){const content=html.slice(match.index+match[0].length).split('</textarea>')[0];child.value=content;}nodes.set(child.id,child);}}});
  if(id)nodes.set(id,node);return node;
 }
 for(const id of ['spLoginForm','spLoginSchoolCode','spLoginUsername','spLoginPassword'])element(id==='spLoginForm'?'form':'input',id);
 nodes.get('spLoginSchoolCode').value=o.selected||code;nodes.get('spLoginUsername').value='person';nodes.get('spLoginPassword').value='synthetic-password-never-send';
 const d={readyState:'loading',getElementById:id=>nodes.get(id)||null,createElement:tag=>element(tag),addEventListener:(name,fn)=>listeners.push({name,fn}),body:element('body')};
 const source={settings:{schoolCode:'SCH-AAAAAA',syncUrl:'https://a.fixture.invalid/api/sync',workspaceOfficialAuthenticated:true},users:[],v12:{tenant:{schoolId:'SCH-AAAAAA',registered:true}},_localSyncAck317:{operations:[{operationId:'A490-ORIGINAL',status:'Pending',payloadHash:'UNCHANGED'}],groups:[{id:'A490-GROUP',completed:false}]}};
 const w={db:source,currentUser:null,__workspaceEpoch:'SETUP490',__schoolUiGeneration313:1,__schoolNativeHost:true,__schoolNativeHosted489:true,__schoolNativeMultiSchool489:true,
  SchoolHostedCore489:H,SchoolConnectionCore:C,SchoolSyncProfileCore:P,SchoolEntryIsolation:{demo:!!o.demo,locked:()=>true},SchoolLogin:{isBusy:()=>!!o.loginBusy},
  SchoolServer:{defaultEndpoint:''},SchoolHybrid435:{profile:()=>null},SchoolWorkspaceEntry:{loginSchool489:()=>{throw Error('Existing-school setup must not log in');}},
  SchoolOfflineData:{committed:async()=>{throw Error('Existing-school setup must not write the active database');}},saveDb:()=>{throw Error('Unexpected active database save');},
  SchoolSchoolSetup:{requirePublishedAccount(){}},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},crypto:crypto.webcrypto};
 w.schoolAppNavigate=url=>{const id=new URL(url).searchParams.get('id'),request=w.__schoolHostedRequests489[id];calls.push(JSON.parse(JSON.stringify(request)));const complete=()=>w.SchoolHosted489.receive(id,o.nativeReject?{ok:false,code:'HOSTED489_UNCONFIRMED',message:'Synthetic LAN school cannot be converted'}:{ok:true,profile:{version:1,mode:'hosted-primary489',schoolId:o.wrongSchool?'SCH-CCCCCC':request.schoolId,endpoint:request.endpoint}});
  if(o.onNative)o.onNative(w,nodes,request,complete);else queueMicrotask(complete);return true;};
 const context={window:w,document:d,URL,Map,TextEncoder,TextDecoder,Uint8Array,Buffer,setTimeout,clearTimeout,console};vm.createContext(context);
 vm.runInContext(read('hosted-school489.js'),context,{filename:'hosted-school489.js'});vm.runInContext(read('school-connection.js'),context,{filename:'school-connection.js'});
 for(const event of listeners.filter(x=>x.name==='DOMContentLoaded'))event.fn();
 // Update492 removes login setup. These explicit legacy helper controls are an administrative test host, outside spLoginForm.
 element('input','schoolHostedEndpoint490');element('textarea','schoolFirstCard440');element('p','schoolFirstLinkStatus440');
 const url=nodes.get('schoolHostedEndpoint490');if(url)url.value=o.endpoint===undefined?endpoint:o.endpoint;
 return{w,d,nodes,calls,memory,source,connect:()=>w.SchoolConnection.pairHostedExisting490(),direct:()=>w.SchoolHosted489.connectExisting490(endpoint,code)};
}
test('ordinary login offers optional setup help while retaining only the three account fields',()=>{
 const h=fixture();assert.equal(h.nodes.get('schoolFirstLink440'),undefined);assert.equal(h.w.SchoolConnection.showPairing(),true);assert.equal(h.nodes.get('schoolFirstLink440'),undefined);
 assert.equal(h.nodes.get('spLoginSchoolCode').value,code);assert.equal(h.nodes.get('spLoginPassword').value,'synthetic-password-never-send');assert.equal(h.calls.length,0);
});
test('existing hosted school can be prepared by short code and URL without a card, password, token, creation or draft',async()=>{
 const h=fixture(),before=JSON.stringify(h.source);assert.equal(await h.connect(),true);assert.equal(h.calls.length,1);assert.deepEqual(h.calls[0],{action:'trust',schoolId:code,endpoint});
 assert.equal(JSON.stringify(h.calls).includes('synthetic-password-never-send'),false);assert.equal(JSON.stringify(h.source),before);assert.equal(h.nodes.get('spLoginSchoolCode').value,code);assert.equal(h.nodes.get('schoolHostedEndpoint490').value,'');assert.equal(h.w.SchoolHosted489.profile(code).endpoint,endpoint);
});
test('canonical short code and URL are retained after proof, while school A and its outbox stay byte-identical',async()=>{
 const h=fixture({selected:' sch-bbbbbb ',endpoint:endpoint+'/'}),before=JSON.stringify(h.source);assert.equal(await h.connect(),true);assert.equal(h.calls[0].schoolId,code);assert.equal(h.calls[0].endpoint,endpoint);assert.equal(JSON.stringify(h.source),before);assert.equal(h.nodes.get('spLoginSchoolCode').value,code);
});
test('signed/native refusal for an existing LAN school is surfaced without changing destination or creating a hosted draft',async()=>{
 const h=fixture({nativeReject:true}),before=JSON.stringify(h.source);assert.equal(await h.connect(),false);assert.equal(JSON.stringify(h.source),before);assert.equal(h.memory.size,0);assert.equal(h.calls.length,1);assert.equal(h.calls[0].action,'trust');assert.match(h.nodes.get('schoolFirstLinkStatus440').textContent,/cannot be converted/);
});
test('wrong school in a proof is rejected before caching any trusted profile',async()=>{
 const h=fixture({wrongSchool:true});assert.equal(await h.connect(),false);assert.equal(h.memory.size,0);assert.equal(h.w.SchoolHosted489.profile('SCH-CCCCCC'),null);assert.equal(h.w.SchoolHosted489.profile(code),null);
});
for(const value of ['http://existing.fixture.invalid/api/sync','https://127.0.0.1/api/sync','https://existing.fixture.invalid/api/sync?token=not-a-secret','https://u:p@existing.fixture.invalid/api/sync','https://existing.fixture.invalid/other'])test('invalid hosted endpoint is rejected before native requests: '+value,async()=>{
 const h=fixture({endpoint:value}),before=JSON.stringify(h.source);assert.equal(await h.connect(),false);assert.equal(h.calls.length,0);assert.equal(JSON.stringify(h.source),before);
});
test('an absent or malformed short code does not send a setup request',async()=>{
 const h=fixture();h.nodes.get('spLoginSchoolCode').value='';assert.equal(await h.connect(),false);assert.equal(h.calls.length,0);assert.match(h.nodes.get('schoolFirstLinkStatus440').textContent,/المختصر/);
});
for(const kind of ['school','address','epoch','database'])test('changing '+kind+' while public proof waits cannot overwrite the current UI selection or database',async()=>{
 let release;const h=fixture({onNative:(_w,_n,_q,complete)=>{release=complete;}}),before=JSON.stringify(h.source),run=h.connect();await later();
 if(kind==='school')h.nodes.get('spLoginSchoolCode').value='SCH-CCCCCC';if(kind==='address')h.nodes.get('schoolHostedEndpoint490').value='https://other.fixture.invalid/api/sync';if(kind==='epoch')h.w.__workspaceEpoch='OTHER';if(kind==='database')h.w.db={settings:{schoolCode:'SCH-CCCCCC'},sentinel:true};
 release();assert.equal(await run,false);assert.equal(JSON.stringify(h.source),before);assert.equal(h.calls.length,1);assert.equal(JSON.stringify(h.calls).includes('synthetic-password-never-send'),false);
 if(kind==='school')assert.equal(h.nodes.get('spLoginSchoolCode').value,'SCH-CCCCCC');if(kind==='database')assert.equal(h.w.db.sentinel,true);
});
test('duplicate setup clicks share the pairing gate and never create competing requests',async()=>{
 let release;const h=fixture({onNative:(_w,_n,_q,complete)=>{release=complete;}}),first=h.connect();await later();assert.equal(await h.connect(),false);release();assert.equal(await first,true);assert.equal(h.calls.length,1);assert.equal(h.w.SchoolConnection.pairingPending(),false);
});
test('setup cannot start while login is in progress',async()=>{const h=fixture({loginBusy:true});assert.equal(await h.connect(),false);assert.equal(h.calls.length,0);});
test('setup rejects demo and logged-in sessions before native trust',async()=>{
 const h=fixture();h.w.currentUser={id:'LIVE'};assert.equal(await h.connect(),false);assert.equal(h.calls.length,0);h.w.currentUser=null;h.w.SchoolEntryIsolation.demo=true;assert.equal(await h.connect(),false);assert.equal(h.calls.length,0);
});
test('shared credentials carry the school identity in the existing public connection card without secrets',()=>{
 const h=fixture();Object.assign(h.source.settings,{schoolName:'Synthetic school',schoolCode:code,syncUrl:endpoint});h.source.v12.tenant.schoolId=code;h.w.SchoolConnection.card({username:'person'});
 const html=h.nodes.get('schoolConnectionCard').innerHTML;assert(html.includes('id="scSchool490"'));assert(!html.includes('id="scCode"'));
 const value=h.nodes.get('scSchool490').value,parsed=C.parse(value);assert.equal(parsed.s,code);assert.equal(parsed.e,endpoint);assert.equal(parsed.u,'person');
 const text=h.w.SchoolConnection.message({username:'person'},'SyntheticTemporary490');assert(text.includes(value));assert(text.includes('تنبيه أول مرة'));assert(!value.includes('SyntheticTemporary490'));
});
test('native hosted guards still require hosted-primary capability and refuse existing hybrid/local workspaces',()=>{
 const native=fs.readFileSync(path.join(root,'MainPage.Hosted489.cs'),'utf8');assert(native.includes('AssertHostedTarget489(profile)'));assert(native.includes('HybridProfileStore435.Read(profile.SchoolId)'));assert(native.includes('hostedPrimary489Version'));assert(native.includes('localWorkspace'));assert(native.includes('hybridLink435'));
});

test('copy short school code uses the actual clipboard API and reports success only after it resolves',async()=>{
 const h=fixture();Object.assign(h.source.settings,{schoolName:'Synthetic school',schoolCode:code,syncUrl:endpoint});h.source.v12.tenant.schoolId=code;h.w.SchoolConnection.card({username:'person'});
 const copied=[];h.w.navigator={clipboard:{writeText:async text=>copied.push(text)}};
 assert.equal(await h.w.SchoolConnection.copySchoolCode490(),true);assert.deepEqual(copied,[h.nodes.get('scSchool490').value]);assert.equal(C.parse(copied[0]).s,code);assert.match(h.nodes.get('scCopyStatus').textContent,/تم نسخ رمز اتصال المدرسة الكامل/);assert.equal(h.calls.length,0);
});
test('clipboard denial gives a truthful manual-copy fallback with the compact code selected',async()=>{
 const h=fixture();Object.assign(h.source.settings,{schoolName:'Synthetic school',schoolCode:code,syncUrl:endpoint});h.source.v12.tenant.schoolId=code;h.w.SchoolConnection.card({username:'person'});
 let selected=false;h.nodes.get('scSchool490').select=()=>{selected=true;};h.w.navigator={clipboard:{writeText:async()=>{throw Error('Synthetic denied');}}};
 assert.equal(await h.w.SchoolConnection.copySchoolCode490(),false);assert.equal(selected,true);assert.match(h.nodes.get('scCopyStatus').textContent,/تعذر النسخ التلقائي/);assert(!h.nodes.get('scCopyStatus').textContent.includes('تم نسخ'));assert.equal(h.calls.length,0);
});
