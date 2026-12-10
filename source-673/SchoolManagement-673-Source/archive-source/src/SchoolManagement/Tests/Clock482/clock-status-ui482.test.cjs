'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(process.env.CLOCK482_ROOT||path.join(__dirname,'../..'));
const source=fs.readFileSync(path.join(root,'Resources/Raw/online-activation299.js'),'utf8');
const school='SCH-QACLOCK222';
function fixture(){
 let currentPage=null,renders=0,network=0;
 const timers=[],intervals=[],handlers=new Map(),storage=new Map();
 const data={settings:{schoolCode:school},v12:{schoolLicenseUsage:{trialUsed:200,licenseUsed:17},outbox:[{id:'QA-KEEP'}]}};
 let state={activated:false,canCreate:false,licenseBlocked:true,protectedClockBlocked:true,remaining:0,trialUsed:200,trialLimit:200,payload:{expiresAt:'2026-12-02T00:00:00Z'}};
 const document={readyState:'loading',visibilityState:'visible',
  addEventListener(name,fn){const list=handlers.get(name)||[];list.push(fn);handlers.set(name,list);},
  querySelector(selector){return selector==='.oa299-page'?currentPage:null;},
  getElementById(id){return id==='online-activation299-style'?{}:currentPage?.controls[id]||null;}};
 const w={document,db:data,currentUser:{id:'QA-MANAGER',role:'manager',active:true},__workspaceEpoch:'QA-EPOCH',__schoolNativeHost:true,
  crypto:crypto.webcrypto,Date,URL,Buffer,console,
  setTimeout(fn,ms){timers.push({fn,ms});return timers.length;},setInterval(fn,ms){intervals.push({fn,ms});return intervals.length;},
  navigator:{onLine:false},schoolV9ActivationManager:user=>!!user&&user.role==='manager'&&user.active!==false,
  schoolV9LicenseStatus:()=>state,schoolV9Toast(){},schoolV9DeviceCode:()=> 'QA-DEVICE',
  localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},
  v1392WebPost(){network++;throw Error('UI refresh must not send a network request');},
  setContent(title,html){
   renders++;
   assert.ok(html.includes('id="sv9LicenseCode"'));assert.ok(html.includes('id="clock476Request"'));
   const icon={textContent:'⌛'},heading={textContent:'يلزم تصحيح وقت الجهاز'},detail={textContent:'clock warning'};
   const hero={className:'oa299-hero revoked',querySelector:selector=>({span:icon,h2:heading,p:detail})[selector]||null};
   const values=[{textContent:'200'},{textContent:'200'},{textContent:'0'},{textContent:'old expiry'}],lock={hidden:false};
   currentPage={html,hero,icon,heading,detail,values,lock,
    controls:{sv9LicenseCode:{value:'',selectionStart:0,selectionEnd:0},clock476Request:{value:'',hidden:true},sv9ActivateButton:{disabled:false},manual413Status:{textContent:''},repairButton:{disabled:false},repairDetails:{open:false}},
    querySelector:selector=>({'.oa299-hero':hero,'.oa299-lock':lock})[selector]||null,
    querySelectorAll:selector=>selector==='.sv9-license-kpi b'?values:[]};
  }
 };
 w.window=w;vm.createContext(w);vm.runInContext(source,w,{filename:'online-activation299.js'});
 const api=w.SchoolOnlineActivation299;
 const request=api.buildRequestCode({schoolId:school,schoolName:'Synthetic',nonce:'Q'.repeat(32),generatedAt:1});
 data.v12.onlineActivation299={version:299,schoolId:school,status:'none',requestCode:request};
 api.show(true);
 return {w,api,timers,intervals,handlers,data,page:()=>currentPage,renders:()=>renders,network:()=>network,setState:value=>{state=value;},replacePage:()=>{currentPage=null;}};
}
function active(){return {activated:true,canCreate:true,licenseBlocked:false,protectedClockBlocked:false,scope:'school-local417',remaining:-1,trialUsed:200,trialLimit:200,payload:{keyId:'SCH-OWNER-RSA-2026-10-413',expiresAt:'2026-12-02T00:00:00Z'}};}
test('visible clock status updates without rebuilding or clearing the activation form',()=>{
 const h=fixture(),page=h.page(),c=page.controls;
 c.sv9LicenseCode.value='SCHL1.QA.TYPED';c.sv9LicenseCode.selectionStart=3;c.sv9LicenseCode.selectionEnd=7;
 c.clock476Request.value='SDEV476.QA.CHALLENGE';c.clock476Request.hidden=false;c.sv9ActivateButton.disabled=true;c.repairButton.disabled=true;c.repairDetails.open=true;c.manual413Status.textContent='QA in progress';
 h.w.document.activeElement=c.sv9LicenseCode;
 const before=JSON.stringify(h.data),controls=JSON.stringify(c);h.setState(active());
 assert.equal(h.api.refreshVisibleStatus(),true);assert.equal(h.page(),page);assert.equal(h.renders(),1);
 assert.equal(page.hero.className,'oa299-hero active');assert.equal(page.heading.textContent,'المدرسة مفعّلة بكود المالك');assert.equal(page.icon.textContent,'✓');assert.equal(page.values[2].textContent,'مفعّل');assert.equal(page.lock.hidden,true);
 assert.equal(JSON.stringify(c),controls);assert.equal(h.w.document.activeElement,c.sv9LicenseCode);assert.equal(JSON.stringify(h.data),before);assert.equal(h.network(),0);
 for(let i=0;i<50;i++)assert.equal(h.api.refreshVisibleStatus(),true);assert.equal(h.renders(),1);assert.equal(h.network(),0);assert.equal(JSON.stringify(c),controls);
});
test('expired state is displayed as expired without reopening the trial or changing form fields',()=>{
 const h=fixture(),page=h.page();h.setState({...active(),activated:false,canCreate:false,licenseBlocked:true,expired:true,remaining:0});
 assert.equal(h.api.refreshVisibleStatus(),true);assert.equal(page.heading.textContent,'انتهت مدة التفعيل');assert.equal(page.hero.className,'oa299-hero revoked');assert.equal(page.values[2].textContent,'0');assert.equal(page.lock.hidden,false);assert.equal(h.renders(),1);
});
for(const context of ['school','database','actor','epoch','permission','page'])test('visible status does not update a stale '+context+' context',()=>{
 const h=fixture(),page=h.page(),before=page.heading.textContent;
 if(context==='school')h.w.db.settings.schoolCode='SCH-QAOTHER222';
 if(context==='database')h.w.db=JSON.parse(JSON.stringify(h.w.db));
 if(context==='actor')h.w.currentUser={id:'QA-OTHER',role:'manager'};
 if(context==='epoch')h.w.__workspaceEpoch='QA-OTHER';
 if(context==='permission')h.w.currentUser.active=false;
 if(context==='page')h.replacePage();
 h.setState(active());assert.equal(h.api.refreshVisibleStatus(),false);assert.equal(page.heading.textContent,before);assert.equal(h.renders(),1);assert.equal(h.network(),0);
});
test('the existing 15-second interval refreshes the open status without adding another timer loop',()=>{
 const h=fixture();for(const fn of h.handlers.get('DOMContentLoaded')||[])fn();
 const install=h.timers.find(t=>t.ms===400);assert.ok(install);install.fn();assert.equal(h.intervals.length,1);assert.equal(h.intervals[0].ms,15000);
 h.setState(active());h.intervals[0].fn();assert.equal(h.page().heading.textContent,'المدرسة مفعّلة بكود المالك');assert.equal(h.renders(),1);assert.equal(h.network(),0);
});
