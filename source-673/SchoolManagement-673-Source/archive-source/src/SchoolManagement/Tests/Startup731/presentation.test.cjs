'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const app=process.env.SCHOOL_STARTUP731_SOURCE||path.resolve(__dirname,'../..');
const read=name=>fs.readFileSync(path.join(app,name),'utf8');
function host({native=false,broken=false}={}){
 const elements=new Map(),listeners=new Map(),timers=new Map(),classes=new Set(['entry-design','entry-preparing731']);let seq=0,reloads=0;
 const make=id=>{const attrs=new Map();const el={id,value:'',textContent:'',hidden:true,disabled:false,checked:false,style:{},getAttribute:key=>attrs.get(key),setAttribute:(key,value)=>attrs.set(key,value),addEventListener(){},remove(){elements.delete(id);}};elements.set(id,el);return el;};
 for(const id of ['entryPreparing731','entryPreparingStatus731','entryPreparingRetry731','spLoginPanel','spLoginForm','spLoginUsername','spLoginPassword','spLoginSchoolCode','spLoginSubmit','spTogglePassword','spBiometricLogin','spBioHint','spLoginError'])make(id);
 if(broken)elements.delete('spTogglePassword');
 const d={readyState:'loading',getElementById:id=>elements.get(id)||null,documentElement:{classList:{remove:name=>classes.delete(name)}},addEventListener:(type,handler)=>listeners.set(type,[...(listeners.get(type)||[]),handler])};
 const set=(fn,delay)=>{timers.set(++seq,{fn,delay});return seq;},clear=id=>timers.delete(id);
 const w={db:{settings:{},users:[]},currentUser:null,__schoolNativeHost:native,__schoolUiGeneration313:'DOC731',localStorage:{getItem:()=>null},setTimeout:set,clearTimeout:clear,location:{reload:()=>reloads++},schoolAppNavigate:route=>{assert.equal(route,'schoolapp://reload');reloads++;return true;}};
 const ctx=vm.createContext({window:w,document:d,setTimeout:set,clearTimeout:clear,console});
 const html=read('Resources/Raw/index.html'),script=html.match(/<script id="school-entry-readiness731">([\s\S]*?)<\/script>/);
 assert(script,'Initial readiness frame must exist before the real login is revealed');vm.runInContext(script[1],ctx,{filename:'index.html#school-entry-readiness731'});
 return{w,d,classes,elements,timers,ctx,reloads:()=>reloads,loadPortal:()=>vm.runInContext(read('Resources/Raw/portal-login.js'),ctx,{filename:'portal-login.js'}),loaded(){d.readyState='interactive';for(const handler of listeners.get('DOMContentLoaded')||[])handler();},expire(){for(const {fn}of [...timers.values()])fn();}};
}
test('the initial frame protects the real form until the full portal controller binds it',()=>{
 const h=host();assert.equal(h.w.SchoolEntryPresentation731.ready(),false);h.loadPortal();
 assert.equal(h.w.SchoolEntryPresentation731.state,'preparing');assert(h.classes.has('entry-preparing731'));
 h.loaded();assert.equal(h.w.SchoolEntryPresentation731.state,'ready');assert.equal(h.elements.get('spLoginForm').getAttribute('data-login-bound'),'true');
 assert.equal(h.classes.has('entry-preparing731'),false);assert.equal(h.elements.has('entryPreparing731'),false);assert.equal(h.timers.size,0);assert.equal(h.w.currentUser,null);
});
for(const native of [false,true])test('a missing late controller fails closed and exposes the applicable recovery path '+native,()=>{
 const h=host({native});h.loaded();h.expire();assert.equal(h.w.SchoolEntryPresentation731.state,'failed');assert(h.classes.has('entry-preparing731'));
 assert.equal(h.elements.get('entryPreparingRetry731').hidden,false);assert.match(h.elements.get('entryPreparingStatus731').textContent,/تعذر/);
 if(native){const tail=read('AppDocumentReadiness313.cs').match(/^\s*"(\?\(window\.__schoolStartupFailure723.*)";$/m);assert(tail);assert.equal(vm.runInContext('window.__schoolUiGeneration313==="DOC731"'+tail[1],h.ctx),'failed723:PREPARATION_FAILED');}
 h.loadPortal();assert.equal(h.w.SchoolEntryPresentation731.state,'failed');assert.equal(h.w.SchoolEntryPresentation731.ready(),false);
 h.elements.get('entryPreparingRetry731').onclick();assert.equal(h.reloads(),1);assert.equal(h.w.currentUser,null);
});
test('an actual portal binding failure exposes recovery rather than an invisible login',()=>{
 const h=host({broken:true});h.loadPortal();assert.throws(()=>h.loaded());assert.equal(h.w.SchoolEntryPresentation731.state,'failed');
 assert.equal(h.elements.get('entryPreparingRetry731').hidden,false);assert.match(h.elements.get('entryPreparingStatus731').textContent,/تعذر/);assert(h.classes.has('entry-preparing731'));assert.equal(h.w.currentUser,null);
});
test('native readiness waits for the same final presentation and retains generation/failure guards',()=>{
 const text=read('AppDocumentReadiness313.cs'),tail=text.match(/^\s*"(\?\(window\.__schoolStartupFailure723.*)";$/m);assert(tail,'Exact production native readiness expression');
 const probe='window.__schoolUiGeneration313==="DOC731"'+tail[1],w={__schoolUiGeneration313:'DOC731',SchoolLogin:{}},d={getElementById:()=>({})};
 const check=()=>vm.runInNewContext(probe,{window:w,document:d});assert.equal(check(),'');
 w.SchoolEntryPresentation731={state:'preparing'};assert.equal(check(),'');w.SchoolEntryPresentation731.state='ready';assert.equal(check(),'ready');
 w.__schoolUiGeneration313='OLD731';assert.equal(check(),'');w.__schoolUiGeneration313='DOC731';w.SchoolEntryPresentation731.state='failed';assert.equal(check(),'failed723:PREPARATION_FAILED');
 w.__schoolStartupFailure723={code:'SCHOOL_MISMATCH'};assert.equal(check(),'failed723:SCHOOL_MISMATCH');
});
test('the first parsed document contains a preparation frame, not a second credential form',()=>{
 const html=read('Resources/Raw/index.html');assert.match(html,/<html[^>]*class="entry-design entry-preparing731"/);
 assert(html.indexOf('school-entry-readiness731')<html.indexOf('entry-bootstrap.js'));assert(html.indexOf('id="entryPreparing731"')<html.indexOf('id="loginView"'));
 assert.match(html,/html\.entry-preparing731 #loginView\{visibility:hidden!important;pointer-events:none!important\}/);
 const frame=html.match(/<section id="entryPreparing731"[\s\S]*?<\/section>/)?.[0];assert(frame);assert.doesNotMatch(frame,/<input|<form/);assert.equal((html.match(/id="spLoginForm"/g)||[]).length,1);
});

test('the UTF-8 declaration is unique in the real head and precedes all scripts within the first 1024 bytes',()=>{
 const html=read('Resources/Raw/index.html'),head=html.match(/<head>([\s\S]*?)<\/head>/)?.[1];assert(head);assert.match(head,/^\s*<meta charset="utf-8">/);assert.equal((head.match(/<meta charset=/g)||[]).length,1);assert(Buffer.byteLength(html.slice(0,html.indexOf('<meta charset="utf-8">')+26),'utf8')<1024);
});
