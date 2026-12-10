'use strict';
// Actual loaded navigation/capture/logout definitions with a synthetic DOM and
// an explicitly controlled native reply. No browser, process, network, native
// helper, user storage, or application operation is invoked by this test.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const read=name=>fs.readFileSync(path.join(raw,name),'utf8').replace(/\r\n/g,'\n');
const index=read('index.html'),navigation=read('navigation.js'),entry=read('entry-workspace.js');
function between(text,start,end){const a=text.indexOf(start);assert(a>=0,'Actual source marker '+start);const b=text.indexOf(end,a+start.length);assert(b>a,'Actual end marker '+end);return text.slice(a,b);}
const release=between(index,'<script id="school-v13-release-script">','</script>');
const definition=(source,prefix)=>{const line=source.split('\n').find(x=>x.startsWith(prefix));assert(line,'Actual definition '+prefix);return line;};
const gate=[definition(release,'function norm('),definition(release,'function inferButtonAction('),definition(release,'function installClickPermissionGate(')].join('\n');
const target=between(index,'function logoutToLogin(refocus = true, preserveUsername = true) {','    function decorateShell()');
const basicLogout=definition(index,'function logout(){');
const listener=definition(navigation,"d.addEventListener('click',e=>{const b=e.target.closest('[data-sn-route]");

function harness({native=true,save=true,ownedPause=false}={}){
 const calls={toasts:[],bridge:[],pause:0,cancelPause:0,save:0,clear:0,credentialsCleared:0,replaced:[],permissions:0},timers=new Map();let timer=0;
 const classes=(initial=[])=>{const values=new Set(initial);return {contains:x=>values.has(x),add:x=>values.add(x),remove:x=>values.delete(x),toggle:(x,enabled)=>enabled?values.add(x):values.delete(x)};};
 const node=(hidden=false)=>({hidden,classList:classes(hidden?['hidden']:[]),value:'',type:'password',textContent:'',innerHTML:'',remove(){},focus(){},setAttribute(){}});
 const nodes={loginView:node(true),shellView:node(false),entryError:node(true),spLoginError:node(true),loginUser:node(),loginPass:node(),spLoginUsername:node(),spLoginPassword:node()};
 const registrations=[];
 const document={readyState:'loading',body:{classList:classes()},activeElement:{blur(){}},getElementById:id=>nodes[id]||null,addEventListener:(type,fn,options)=>registrations.push({type,fn,capture:options===true||options?.capture===true})};
 const original={id:'CTRL495',username:'controller-fixture',role:'controller',active:true};
 const database={settings:{schoolCode:'SCH-QASESSION495'},users:[original],_localSyncAck317:{operations:[{operationId:'OP-PENDING495',status:'Pending',payload:'unchanged synthetic bytes'}]}};
 const context={console,document,URL,URLSearchParams,Date,Math,Map,Promise,Error,currentUser:original,db:database,__workspaceEpoch:'epoch495',__schoolNativeHost:native,__schoolNativeSession:{synthetic:true},__schoolSessionPersist:{synthetic:true},SchoolEntryIsolation:{native,demo:false,locked:()=>true},SchoolV1393Targeted:{},SchoolSession250:{clear(){calls.clear++;}},SchoolAutoSync:{pause(){calls.pause++;return ownedPause?()=>{calls.cancelPause++;return true;}:undefined;}},SchoolWorkspace:{clearCredentials(){calls.credentialsCleared++;}},SchoolPortal:{syncSession(){}},SchoolLogin:{rememberedUsername:()=>''},closeDrawer(){},saveDb(){calls.save++;return save;},toast:message=>calls.toasts.push(message),location:{href:'https://school495.fixture.test/app',replace:url=>calls.replaced.push(url)},setTimeout:(fn,ms)=>{const id=++timer;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id),R:{route:'reports'},can:()=>{calls.permissions++;return false;},moduleFor:()=> 'reports',actionLabel:x=>x,toast121:message=>calls.toasts.push(message),openNavigationRoute(){throw Error('Session click must not dispatch a data route');}};
 context.window=context;context.w=context;context.d=document;context.API=context.SchoolV1393Targeted;
 context.U=()=>context.currentUser;context.setUser=value=>{context.currentUser=value;};context.byId=id=>nodes[id]||null;
 context.schoolAppNavigate=url=>{calls.bridge.push(url);return true;};
 const sandbox=vm.createContext(context);
 vm.runInContext(gate+'\ninstallClickPermissionGate();',sandbox,{filename:'index.actual-capture-permission-gate.js'});
 vm.runInContext(basicLogout+'\n'+target,sandbox,{filename:'index.actual-session-api.js'});
 vm.runInContext(listener,sandbox,{filename:'navigation.actual-session-listener.js'});
 vm.runInContext(entry,sandbox,{filename:'entry-workspace.actual.js'});
 function button(kind){const attrs=new Set(kind==='add'?[]:['data-sn-'+kind]);return {textContent:kind==='logout'?'تسجيل الخروج':kind==='relogin'?'إعادة الدخول':'إضافة طالب',dataset:{},classList:classes(),hasAttribute:key=>attrs.has(key),getAttribute:()=>'',closest(selector){if(selector==='button,a')return this;if(selector.startsWith('[data-sn-route]'))return attrs.size?this:null;return null;}};}
 function click(kind){const target=button(kind),event={target,defaultPrevented:false,stopped:false,preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){this.stopped=true;},stopPropagation(){}};let value;
  for(const capture of [true,false])for(const listener of registrations){if(event.stopped)break;if(listener.type==='click'&&listener.capture===capture){const result=listener.fn(event);if(result!==undefined)value=result;}}
  return {event,value};
 }
 function reply(value){const request=calls.bridge.findLast(url=>url.startsWith('schoolapp://workspace-logout?'));assert(request,'Native logout request exists');context.SchoolWorkspaceEntry.receive(new URL(request).searchParams.get('id'),value);}
 return {context,calls,nodes,database,original,click,reply,timers};
}

test('actual source order and current side-menu session selectors remain connected',()=>{
 assert(index.indexOf('function logoutToLogin(')<index.indexOf('<script src="navigation.js">'));
 assert(index.indexOf('<script src="navigation.js">')<index.indexOf('<script src="entry-workspace.js">'));
 assert(navigation.includes('data-sn-logout>تسجيل الخروج</button>')&&navigation.includes('data-sn-relogin>إعادة الدخول</button>'));
});
for(const kind of ['logout','relogin']){
 test('controller '+kind+' passes the actual capture gate and waits for native commit acknowledgement',async()=>{
  const h=harness(),pending=h.click(kind);assert.equal(pending.event.stopped,false);assert.equal(h.calls.permissions,0);assert.equal(h.context.currentUser,h.original);
  assert.equal(h.nodes.loginView.classList.contains('hidden'),true);assert.equal(h.calls.bridge.filter(x=>x.startsWith('schoolapp://workspace-logout?')).length,1);assert.equal(h.calls.credentialsCleared,0);
  h.reply({ok:true});assert.equal(await pending.value,true);assert.equal(h.context.currentUser,null);assert.equal(h.nodes.loginView.classList.contains('hidden'),false);
  assert.equal(h.nodes.spLoginUsername.value,kind==='relogin'?'controller-fixture':'');assert.equal(h.database._localSyncAck317.operations[0].status,'Pending');
 });
 test('repeated '+kind+' cannot clear the controller session before the same commit acknowledgement',async()=>{
  const h=harness(),first=h.click(kind);h.click(kind);
  assert.equal(h.context.currentUser,h.original,'Second session click must not bypass native-save acknowledgement');
  assert.equal(h.nodes.loginView.classList.contains('hidden'),true);assert.equal(h.calls.credentialsCleared,0);assert.equal(h.calls.bridge.filter(x=>x.startsWith('schoolapp://workspace-logout?')).length,1);
  h.reply({ok:true});assert.equal(await first.value,true);assert.equal(h.context.currentUser,null);
 });
}
test('native logout rejection retains the controller and outbox and displays a visible error',async()=>{
 const h=harness(),before=JSON.stringify(h.database),pending=h.click('logout');h.reply({ok:false,message:'تعذر تأكيد الحفظ المحلي المصطنع'});
 assert.equal(await pending.value,false);assert.equal(h.context.currentUser,h.original);assert.equal(JSON.stringify(h.database),before);assert.equal(h.calls.credentialsCleared,0);assert.equal(h.context.SchoolWorkspaceEntry.isLeaving(),false);
 assert(h.calls.toasts.some(x=>x.includes('تعذر تأكيد الحفظ المحلي المصطنع')),'An error in hidden login fields must also be visible to the signed-in controller');
});
test('browser save cancellation retains the controller and outbox and displays a visible error',async()=>{
 const h=harness({native:false,save:false}),before=JSON.stringify(h.database),pending=h.click('relogin');assert.equal(await pending.value,false);
 assert.equal(h.context.currentUser,h.original);assert.equal(JSON.stringify(h.database),before);assert.equal(h.calls.save,1);assert.equal(h.calls.replaced.length,0);assert.equal(h.calls.credentialsCleared,0);
 assert(h.calls.toasts.some(x=>x.includes('تعذر حفظ بيانات الجهاز')),'A cancelled/failed save must be visible without ending the session');
});
test('denied data mutations still stop at the same capture gate',()=>{const h=harness(),click=h.click('add');assert.equal(click.event.stopped,true);assert.equal(h.calls.permissions,1);assert.equal(h.calls.bridge.length,0);assert.equal(h.context.currentUser,h.original);});
test('an explicit native rejection cancels only the acquired temporary pause',async()=>{const h=harness({ownedPause:true}),pending=h.click('logout');h.reply({ok:false,message:'Synthetic confirmed refusal495'});assert.equal(await pending.value,false);assert.equal(h.calls.cancelPause,1);assert.equal(h.context.currentUser,h.original);});
test('browser save cancellation invokes the acquired pause cancellation',async()=>{const h=harness({native:false,save:false,ownedPause:true});assert.equal(await h.click('relogin').value,false);assert.equal(h.calls.cancelPause,1);assert.equal(h.calls.replaced.length,0);assert.equal(h.context.currentUser,h.original);});
test('a native bridge deadline never resumes potentially unfinished native work',async()=>{
 const h=harness({ownedPause:true}),pending=h.click('logout'),deadline=[...h.timers.values()].find(row=>row.ms===60000);assert(deadline);deadline.fn();
 assert.equal(await pending.value,false);assert.equal(h.calls.cancelPause,0);assert.equal(h.context.currentUser,h.original);assert.equal(h.calls.credentialsCleared,0);assert(h.calls.toasts.length>0);
});
