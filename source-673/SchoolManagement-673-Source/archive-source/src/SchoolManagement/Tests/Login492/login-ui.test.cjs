'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),sourceRoot=process.env.SCHOOL_LOGIN_SOURCE492||root;
const read=name=>fs.readFileSync(path.join(sourceRoot,'Resources/Raw',name),'utf8');
const C=require(path.join(sourceRoot,'Resources/Raw/school-connection-core.js')),P=require(path.join(sourceRoot,'Resources/Raw/sync-profile-core.js'));
const school='SCH-BBBBBB',endpoint='https://school492.fixture.invalid/api/sync';
function fixture(options={}){
 const nodes=new Map(),events=[],calls={published:0,native:0},memory=new Map();
 function element(tag='div',id=''){
  let name=id,html='';
  const node={tagName:tag.toUpperCase(),value:'',textContent:'',children:[],parent:null,isConnected:true,open:false,dataset:{},
   focus(){},select(){},setAttribute(){},addEventListener(){},querySelector(){return {focus(){}};},
   appendChild(child){child.parent=this;this.children.push(child);if(child.id)nodes.set(child.id,child);return child;},
   remove(){for(const child of [...this.children])child.remove();if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);if(this.id)nodes.delete(this.id);this.isConnected=false;}
  };
  Object.defineProperty(node,'id',{get:()=>name,set:value=>{if(name)nodes.delete(name);name=value;if(value)nodes.set(value,node);}});
  Object.defineProperty(node,'innerHTML',{get:()=>html,set:value=>{
   html=String(value);for(const child of [...node.children])child.remove();node.children=[];
   for(const match of html.matchAll(/<([a-z]+)\b[^>]*\bid="([^"]+)"[^>]*>/g)){
    const child=element(match[1],match[2]),v=match[0].match(/\bvalue="([^"]*)"/);if(v)child.value=v[1];node.appendChild(child);
   }
  }});
  if(id)nodes.set(id,node);return node;
 }
 const form=element('form','spLoginForm');for(const id of ['spLoginSchoolCode','spLoginUsername','spLoginPassword'])form.appendChild(element('input',id));
 nodes.get('spLoginSchoolCode').value=school;nodes.get('spLoginUsername').value='person';nodes.get('spLoginPassword').value='SYNTHETIC492';
 if(options.stalePanel){const legacy=element('details','schoolFirstLink440');legacy.innerHTML='<input id="schoolHostedEndpoint490"><textarea id="schoolFirstCard440"></textarea>';form.appendChild(legacy);}
 const d={readyState:options.readyState||'loading',body:element('body'),getElementById:id=>nodes.get(id)||null,createElement:tag=>element(tag),addEventListener:(name,fn)=>events.push({name,fn})};
 const source={settings:{schoolName:'Synthetic school492',schoolCode:school,syncUrl:endpoint,workspaceOfficialAuthenticated:true},v12:{tenant:{schoolId:school,registered:true}},users:[],_localSyncAck317:{operations:[{operationId:'ORIGINAL492',payloadHash:'KEEP492',status:'Pending'}]}};
 const w={db:source,currentUser:null,__schoolNativeHost:options.native!==false,__schoolNativeHosted489:options.hosted!==false,__schoolDesktopHost:!!options.desktop,
  SchoolConnectionCore:C,SchoolSyncProfileCore:P,SchoolEntryIsolation:{demo:false,locked:()=>true},SchoolHybrid435:{profile:()=>null},SchoolHosted489:{profile:()=>null},
  SchoolSchoolSetup:{requirePublishedAccount(){calls.published++;if(options.unpublished)throw Error('UNPUBLISHED492');}},
  SchoolLogin:{isBusy:()=>false},SchoolServer:{defaultEndpoint:''},localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)},
  schoolAppNavigate(){calls.native++;throw Error('Login UI must not configure a school');},confirm(){throw Error('Login UI must not ask for setup');}
 };
 const context={window:w,document:d,console,URL,TextEncoder,TextDecoder,Uint8Array,Buffer,Map,setTimeout,clearTimeout};vm.createContext(context);
 vm.runInContext(read('school-connection.js'),context,{filename:'school-connection.js'});
 for(const event of events.filter(e=>e.name==='DOMContentLoaded'))event.fn();
 function loginFields(){const collect=node=>[...(node.tagName==='INPUT'||node.tagName==='TEXTAREA'?[node.id]:[]),...node.children.flatMap(collect)];return collect(form).sort();}
 return{w,d,nodes,form,calls,source,loginFields};
}
for(const readyState of ['loading','complete'])for(const desktop of [false,true])for(const hosted of [false,true])
 test('login keeps only three credential fields: '+readyState+'/'+(desktop?'Windows':'Android')+'/hosted='+hosted,()=>{
  const h=fixture({readyState,desktop,hosted});
  assert.deepEqual(h.loginFields(),['spLoginPassword','spLoginSchoolCode','spLoginUsername']);assert.equal(h.nodes.has('schoolFirstLink440'),false);
  assert.equal(h.w.SchoolConnection.showPairing(),false);assert.equal(h.nodes.has('schoolFirstLink440'),false);
  assert.equal(h.nodes.get('spLoginPassword').value,'SYNTHETIC492');assert.equal(h.calls.native,0);
 });
test('a pre-existing legacy setup panel is removed without losing the selected school or outbox',()=>{
 const h=fixture({stalePanel:true}),before=JSON.stringify(h.source);
 assert.equal(h.nodes.has('schoolFirstLink440'),false);assert.equal(h.nodes.has('schoolHostedEndpoint490'),false);assert.equal(h.nodes.has('schoolFirstCard440'),false);
 assert.deepEqual(h.loginFields(),['spLoginPassword','spLoginSchoolCode','spLoginUsername']);assert.equal(h.nodes.get('spLoginSchoolCode').value,school);assert.equal(JSON.stringify(h.source),before);
});
function checkCode492(text){
 const codes=text.match(/SCH1\.[A-Za-z0-9_-]+/g)||[];assert.equal(codes.length,1);
 const info=C.parse(codes[0]);assert.equal(info.u,'person');assert.equal(info.s,school);assert.equal(info.e,endpoint);
 assert(!JSON.stringify(info).includes('TEMPORARY492'));
}
test('published account message has one SCH1 and keeps the login details separate',()=>{
 const h=fixture(),text=h.w.SchoolConnection.message({username:'person',name:'Synthetic learner492'},'TEMPORARY492');
 assert(text.includes('اسم المستخدم: person'));assert(text.includes('معرّف المدرسة: '+school));assert(text.includes('كلمة المرور المؤقتة: TEMPORARY492'));
 checkCode492(text);assert(!text.includes('إعداد اتصال المدرسة لأول مرة'));assert(h.calls.published>=1);assert.equal(h.calls.native,0);
});
test('published account card has a readable school ID and one read-only SCH1',()=>{
 const h=fixture();h.w.SchoolConnection.card({username:'person'});
 const card=h.nodes.get('schoolConnectionCard');assert(card);assert(card.innerHTML.includes(school));
 const field=card.innerHTML.match(/<textarea id="scSchool490"[^>]*readonly[^>]*>(SCH1\.[A-Za-z0-9_-]+)<\/textarea>/);
 assert(field);checkCode492(card.innerHTML);assert.equal(h.nodes.has('scCode'),false);
 assert(!card.innerHTML.includes('إعداد اتصال المدرسة'));assert.equal(h.calls.native,0);assert(h.calls.published>=1);
});
test('unpublished account protection is retained for both credential message and card',()=>{
 const h=fixture({unpublished:true});assert.throws(()=>h.w.SchoolConnection.message({username:'person'},'TEMP492'),/UNPUBLISHED492/);
 assert.throws(()=>h.w.SchoolConnection.card({username:'person'}),/UNPUBLISHED492/);assert.equal(h.nodes.has('schoolConnectionCard'),false);assert.equal(h.calls.published,2);
});
test('explicit administrative connection descriptor API remains available without adding login fields',()=>{
 const h=fixture(),value=h.w.SchoolConnection.forAccount({username:'person'}),parsed=C.parse(value);
 assert.equal(parsed.s,school);assert.equal(parsed.e,endpoint);assert.equal(parsed.u,'person');assert(!value.includes('SYNTHETIC492'));assert.equal(h.nodes.has('schoolFirstLink440'),false);assert.equal(h.calls.published,1);
});
test('ordinary short code and username preparation do not invoke administrative setup',async()=>{
 const h=fixture();assert.equal(await h.w.SchoolConnection.prepareSchoolCode(' sch-bbbbbb '),school);assert.equal(await h.w.SchoolConnection.prepareUsername('person'),'person');
 assert.equal(h.calls.native,0);assert.equal(h.w.SchoolConnection.pairingPending(),false);
});
