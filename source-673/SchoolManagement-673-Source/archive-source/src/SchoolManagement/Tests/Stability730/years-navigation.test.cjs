'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const index=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/index.html'),'utf8'),entry=index.indexOf('function showYearsArchive()');
assert(entry>=0,'Current production years page is required');
function exact(name,before=index.length){const start=index.lastIndexOf('function '+name+'(',before),end=index.indexOf('\n',start);assert(start>=0&&end>start,'Missing production function '+name);return index.slice(start,end);}
function classes(...names){const set=new Set(names);return {contains:value=>set.has(value),add:value=>set.add(value),remove:value=>set.delete(value)};}
function host(){
 const db={settings:{academicYearId:'CURRENT'},years:[{id:'OLD',name:'Synthetic prior year',start:'2025-01-01',archived:true,closed:true},{id:'CURRENT',name:'Synthetic active year',start:'2026-01-01',active:true}],enrollments:[{id:'ORIGINAL-ENROLLMENT',yearId:'OLD',studentId:'ORIGINAL-STUDENT'}],students:[{id:'ORIGINAL-STUDENT',yearId:'CURRENT'}],grades:[{id:'ORIGINAL-GRADE',yearId:'OLD',score:93}],attendance:[{id:'ORIGINAL-ATTENDANCE',yearId:'OLD'}],staffAttendance:[{id:'ORIGINAL-STAFF-ATTENDANCE',yearId:'CURRENT'}],payments:[{id:'ORIGINAL-PAYMENT',yearId:'OLD',amount:123}],_localSyncAck317:{operations:[{operationId:'ORIGINAL-PENDING',status:'Pending'}]}};
 const calls={close:0,renders:0,save:0,order:[],back:[],drawerPatches:0},timers=[],nodes={drawer:{classList:classes('open')},drawerMask:{classList:classes()},content:{innerHTML:''},headerTitle:{textContent:'إدارة المواصلات'}};
 const cards=db.years.map(year=>({dataset:{yearId:year.id},stats:[{},{},{},{}],querySelectorAll(key){assert.equal(key,'.v1393r-year-stats b');return this.stats;}}));
 const list={isConnected:true,querySelectorAll(key){assert.equal(key,'[data-year-id]');return cards;}};
 const d={querySelector:key=>key==='.v1393r-year-list'?list:null,activeElement:{blur(){}},getElementById:id=>nodes[id]||null};
 const w={db,currentUser:{id:'ADMIN',role:'admin'},schoolRefreshProductTitle719(){},SchoolBack:{content:title=>calls.back.push(title)},scrollTo(){},saveDb(){calls.save++;throw Error('Years read route must not save');}};
 const c=vm.createContext({window:w,performance,document:d,currentPage:'إدارة المواصلات',D:()=>db,U:()=>w.currentUser,rows:key=>db[key]||[],byId:id=>nodes[id],esc:value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])),isManagement:u=>u?.role==='admin',state:{route:'yearsArchiveV1393R'},setTimeout:fn=>timers.push(fn),patchDrawer:()=>calls.drawerPatches++,patchSyncSecurity:()=>{throw Error('Years page must not open sync security');}});
 // Execute the current production page/counts and its actual content helpers.
 vm.runInContext(exact('closeDrawer',index.indexOf('function setContent('))+exact('setContent',index.indexOf('function setContent(')),c);
 w.closeDrawer=()=>{calls.close++;calls.order.push('close');return c.closeDrawer();};w.setContent=(...args)=>{calls.renders++;calls.order.push('render');return c.setContent(...args);};
 for(const name of ['activeYearId','hero','content'])vm.runInContext(exact(name,entry),c);
 const start=index.lastIndexOf('async function fillYearCounts757(',entry);
 assert(start>=0);vm.runInContext(index.slice(start,index.indexOf('function activeYearId()',start)),c);
 vm.runInContext(exact('showYearsArchive',entry),c);
 return {db,w,c,calls,nodes,cards,open:()=>c.showYearsArchive(),async flush(){while(timers.length){timers.shift()();await new Promise(resolve=>setImmediate(resolve));}}};
}
test('actual years page closes the drawer and mask before rendering while preserving all original records',async()=>{
 const h=host(),before=JSON.stringify(h.db);h.open();await h.flush();
 assert.deepEqual(h.cards.map(card=>card.stats.map(b=>b.textContent)),[['1','1','1','0'],['1','0','0','1']]);
 assert.equal(h.nodes.drawer.classList.contains('open'),false,'The mobile drawer must not cover year cards');
 assert.equal(h.nodes.drawerMask.classList.contains('hidden'),true);assert.deepEqual(h.calls.order,['close','render']);
 assert.equal(h.nodes.headerTitle.textContent,'السنوات الدراسية والأرشيف');assert.equal(h.c.currentPage,'السنوات الدراسية والأرشيف');
 assert.deepEqual(h.calls.back,['السنوات الدراسية والأرشيف']);assert.equal(h.calls.drawerPatches,1);assert.equal(h.calls.renders,1);
 assert.match(h.nodes.content.innerHTML,/data-year-id="OLD"/);assert.match(h.nodes.content.innerHTML,/data-year-id="CURRENT"/);
 assert.equal(h.calls.save,0);assert.equal(JSON.stringify(h.db),before,'Viewing years must not activate, archive, repair or rewrite history/pending operations');
});
test('refreshing the existing years page preserves active year, financial history and pending originals',async()=>{
 const h=host(),before=JSON.stringify(h.db);h.open();await h.flush();h.open();await h.flush();
 assert.equal(h.calls.renders,2);assert.equal(h.nodes.drawer.classList.contains('open'),false);assert.equal(h.calls.save,0);assert.equal(JSON.stringify(h.db),before);
});
