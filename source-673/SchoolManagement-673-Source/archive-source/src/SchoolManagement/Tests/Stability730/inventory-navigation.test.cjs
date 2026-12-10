'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw'),Core=require(path.join(raw,'inventory-management292-core.js'));
function host(){
 const db={settings:{academicYearId:'Y'},years:[{id:'Y',name:'Synthetic year'}],v12:{operationLedger:[{id:'HISTORY-ORIGINAL'}]},users:[{id:'A',role:'admin',isFullAdmin:true,active:true}],schoolBooks:[{id:'BOOK-ORIGINAL',name:'Synthetic book',active:true}],students:[{id:'STUDENT-ORIGINAL',classId:'CLASS-ORIGINAL'}]};
 Core.init(db);
 const calls={dashboard:0,issues:0,save:0,close:0,renders:0,back:[]},handlers=new Map(),nodes={content:{innerHTML:''},headerTitle:{textContent:'الطلاب'}};
 const counted=new Proxy(Core,{get(target,key){if(key==='dashboard'||key==='controlIssues')return(...args)=>{calls[key==='dashboard'?'dashboard':'issues']++;return target[key](...args);};return target[key];}});
 const w={db,currentUser:db.users[0],SchoolInventoryManagement292Core:counted,SchoolExperience:{show:()=>false,handles:()=>true},SchoolNavigation:{visible:()=>true},SchoolUniformWorkspace708:{render:()=>'<section class="uw708">Synthetic uniform screen</section>'},SchoolOffice:{permittedRoute:()=>true},saveDb(){calls.save++;throw Error('Unexpected navigation save');},drawerOpen:true,closeDrawer(){calls.close++;w.drawerOpen=false;},SchoolBack:{content:title=>calls.back.push(title)},scrollTo(){},toast:message=>{calls.notice=message;}};
 const d={readyState:'complete',activeElement:{blur(){}},getElementById:id=>nodes[id]||null,addEventListener(type,fn){if(!handlers.has(type))handlers.set(type,[]);handlers.get(type).push(fn);}};
 const c=vm.createContext({window:w,document:d,currentPage:'الطلاب'}),index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),match=index.match(/^function setContent\(title,html\)\{[^\r\n]+\}$/m);
 assert(match,'Current production shared page integration must exist');vm.runInContext(match[0],c);w.setContent=(...args)=>{calls.renders++;return c.setContent(...args);};
 vm.runInContext(fs.readFileSync(path.join(raw,'inventory-management292.js'),'utf8'),c);
 return {w,c,db,calls,nodes,async tab(key){const event={target:{closest:selector=>selector==='[data-im292-tab]'?{dataset:{im292Tab:key}}:null}};for(const fn of handlers.get('click')||[])await fn(event);}};
}
test('actual inventory route closes its drawer before displaying the shared page and preserves the school',()=>{
 const h=host(),before=JSON.stringify(h.db);assert.equal(h.w.SchoolExperience.show('booksInventoryHubV16'),true);
 assert.equal(h.w.drawerOpen,false,'The mobile drawer must not intercept the inventory tabs');assert.equal(h.calls.close,1);
 assert.equal(h.nodes.headerTitle.textContent,'مركز إدارة الكتب والمخزون');assert.equal(h.c.currentPage,'مركز إدارة الكتب والمخزون');
 assert.deepEqual(h.calls.back,['مركز إدارة الكتب والمخزون']);assert.equal(h.calls.renders,1);assert.match(h.nodes.content.innerHTML,/class="im292-page"/);
 assert.equal(h.calls.dashboard,1);assert.equal(h.calls.issues,2);assert.equal(h.calls.save,0);assert.equal(JSON.stringify(h.db),before);
});
test('inventory tab changes retain their existing one-render calculations and never close navigation or save',async()=>{
 const h=host(),before=JSON.stringify(h.db);h.w.SchoolInventoryManagement292.open();
 const close=h.calls.close;
 for(const tab of ['settings','items','settings']){
  const previous={...h.calls};await h.tab(tab);
  assert.equal(h.w.SchoolInventoryManagement292.state.tab,tab);assert.equal(h.calls.renders-previous.renders,1);
  assert.equal(h.calls.dashboard-previous.dashboard,1,'Preserve existing header calculation; no second route render');
  assert.equal(h.calls.issues-previous.issues,1);assert.equal(h.calls.close,close,'Tab render must not call closeDrawer');
  assert.match(h.nodes.content.innerHTML,new RegExp('data-im292-tab="'+tab+'" class="active"'));
 }
 assert.equal(h.calls.save,0);assert.equal(JSON.stringify(h.db),before);
});
test('uniform route closes the drawer only after its existing permission checks accept the actor',()=>{
 const h=host(),before=JSON.stringify(h.db);
 h.w.SchoolNavigation.visible=()=>false;assert.equal(h.w.SchoolExperience.show('schoolUniform'),false);
 assert.equal(h.w.drawerOpen,true);assert.equal(h.calls.close,0);assert.equal(h.calls.renders,0);
 h.w.SchoolNavigation.visible=()=>true;h.w.SchoolOffice.permittedRoute=()=>false;
 assert.throws(()=>h.w.SchoolExperience.show('schoolUniform'),/خارج صلاحية/);assert.equal(h.calls.close,0);assert.equal(h.calls.renders,0);
 h.w.SchoolOffice.permittedRoute=()=>true;h.w.currentUser={id:'DENIED',role:'parent',active:true};
 assert.throws(()=>h.w.SchoolExperience.show('schoolUniform'),/خارج صلاحية/);assert.equal(h.calls.close,0);assert.equal(h.calls.renders,0);
 h.w.currentUser=h.db.users[0];assert.equal(h.w.SchoolExperience.show('schoolUniform'),true);
 assert.equal(h.w.drawerOpen,false);assert.equal(h.calls.close,1);assert.equal(h.calls.renders,1);
 assert.equal(h.nodes.headerTitle.textContent,'إدارة الزي المدرسي');assert.equal(h.w.SchoolInventoryManagement292.state.tab,'uniform');
 assert.equal(h.calls.dashboard,0);assert.equal(h.calls.issues,0);assert.equal(h.calls.save,0);assert.equal(JSON.stringify(h.db),before);
});
