'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw');
function host({withSetContent=true}={}){
 const db={settings:{academicYearId:'Y'},years:[{id:'Y'}],v12:{operationLedger:[]},routes:[],buses:[],staff:[],users:[],routeStops292:[],vehicleDocuments292:[]};
 const calls={dashboard:0,issues:0,save:0,close:0,blur:0,scroll:0,back:[]},nodes={content:{innerHTML:''},headerTitle:{textContent:'مركز الإدارة المالية'}},handlers=new Map();
 const Core={init(){},admin:()=>true,same:(a,b)=>String(a)===String(b),active:x=>!!x,rows:(d,k)=>k.includes('.')?d.v12[k.split('.')[1]]||[]:d[k]||[],policy:()=>({enabled:true}),permission:()=>true,inScope:()=>true,dashboard(){calls.dashboard++;return{};},controlIssues(){calls.issues++;return[];}};
 const w={db,currentUser:{id:'A',isFullAdmin:true,active:true},SchoolTransportManagement292Core:Core,SchoolExperience:{show:()=>false,handles:()=>true},saveDb(){calls.save++;throw Error('Unexpected navigation save');},closeDrawer(){calls.close++;},SchoolBack:{content:title=>calls.back.push(title)},scrollTo(){calls.scroll++;}};
 const d={readyState:'complete',activeElement:{blur(){calls.blur++;}},getElementById:id=>nodes[id]||null,addEventListener(type,fn){if(!handlers.has(type))handlers.set(type,[]);handlers.get(type).push(fn);}};
 const c=vm.createContext({window:w,document:d,currentPage:'مركز الإدارة المالية'});
 if(withSetContent){
  // Execute the real shared page integration, not a test implementation of it.
  const index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),match=index.match(/^function setContent\(title,html\)\{[^\r\n]+\}$/m);
  assert(match,'Current production setContent extraction is missing');vm.runInContext(match[0],c);w.setContent=c.setContent;
 }
 vm.runInContext(fs.readFileSync(path.join(raw,'transport-management292.js'),'utf8'),c);
 return {w,c,db,nodes,calls,async tab(key){const event={target:{value:key,matches:selector=>selector==='[data-tm292-section]'}};for(const fn of handlers.get('change')||[])await fn(event);}};
}
test('actual transport route uses shared page integration and closes the drawer without a save',()=>{
 const h=host(),before=JSON.stringify(h.db);h.w.SchoolExperience.show('transportHubV16');
 assert.equal(h.nodes.headerTitle.textContent,'إدارة المواصلات');assert.equal(h.c.currentPage,'إدارة المواصلات');
 assert.deepEqual(h.calls.back,['إدارة المواصلات']);assert.equal(h.calls.blur,1);assert.equal(h.calls.scroll,1);assert.equal(h.calls.close,1);
 assert.match(h.nodes.content.innerHTML,/class="tm292"/);assert.match(h.nodes.content.innerHTML,/مركز المواصلات والنقل المدرسي/);
 assert.equal(h.calls.dashboard,1);assert.equal(h.calls.issues,1);assert.equal(h.calls.save,0);assert.equal(JSON.stringify(h.db),before);
});
test('real transport tab clicks retain page title without recalculating dashboard or writing records',async()=>{
 const h=host(),before=JSON.stringify(h.db);h.w.SchoolExperience.show('buses');
 assert.equal(h.w.SchoolTransportManagement292.state.tab,'vehicles');assert.equal(h.calls.close,1);
 for(const tab of ['settings','vehicles','settings']){
  await h.tab(tab);assert.equal(h.w.SchoolTransportManagement292.state.tab,tab);
  assert.equal(h.nodes.headerTitle.textContent,'إدارة المواصلات');assert.equal(h.c.currentPage,'إدارة المواصلات');
  assert.match(h.nodes.content.innerHTML,new RegExp('<option value="'+tab+'" selected'));
 }
 assert.equal(h.calls.dashboard,0);assert.equal(h.calls.issues,0);assert.equal(h.calls.close,1,'Tab updates must not reopen/close global navigation');
 assert.equal(h.calls.save,0);assert.equal(JSON.stringify(h.db),before);
});
test('transport retains the content-only fallback for focused hosts without shared page integration',()=>{
 const h=host({withSetContent:false}),before=JSON.stringify(h.db);h.w.SchoolTransportManagement292.state.tab='vehicles';
 assert.equal(h.w.SchoolTransportManagement292.render(),h.nodes.content);assert.match(h.nodes.content.innerHTML,/data-tm292-section/);
 assert.equal(h.calls.save,0);assert.equal(h.calls.dashboard,0);assert.equal(JSON.stringify(h.db),before);
});
