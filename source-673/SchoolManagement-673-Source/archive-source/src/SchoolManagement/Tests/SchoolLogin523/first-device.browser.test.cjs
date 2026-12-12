'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const form=index.match(/<form\b[^>]*id="spLoginForm"[^>]*>[\s\S]*?<\/form>/)[0];
const school='SCH-BBBBBB',endpoint='https://existing.fixture.invalid/api/sync';

test('real login form uses an explicit one-time service URL and then only the same school code and credentials',async t=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 t.after(()=>browser.close());
 const context=await browser.newContext();
 await context.newPage();
 for(const width of [430,1366])for(const role of ['teacher','parent','student','driver','accountant','controller','admin']){
  const page=await context.newPage();
  await page.setViewportSize({width,height:950});
  try{
   await page.route('**/*',route=>route.request().url()==='https://login.fixture.invalid/'?
    route.fulfill({contentType:'text/html',body:'<!doctype html><html dir="rtl" lang="ar"><body><section id="loginView">'+form+'</section><input id="loginUser" hidden><input id="loginPass" hidden><p id="loginError"></p></body></html>'}):route.abort());
   await page.goto('https://login.fixture.invalid/');
   for(const name of ['sync-provider-core412','sync-profile-core','school-setup-core','hybrid-school435-core','hosted-school489-core','school-connection-core','account-directory'])await page.addScriptTag({path:path.join(raw,name+'.js')});
   await page.evaluate(({school,endpoint,width,role})=>{
    window.__schoolNativeHost=true;window.__schoolDesktopHost=width>1000;window.__schoolNativeHosted489=true;window.__schoolNativeMultiSchool489=true;
    window.__workspaceEpoch='TEST-FIRST523';window.__schoolUiGeneration313=1;
    window.currentUser=null;window.nativeRequests=[];window.httpRequests=[];
    window.db={settings:{schoolCode:school,schoolName:'مدرسة اختبار',syncUrl:endpoint,hostedPrimary489:{version:1,mode:'hosted-primary489',schoolId:school,endpoint}},v12:{tenant:{registered:true,schoolId:school}},users:[]};
    window.SchoolEntryIsolation={demo:false,locked:()=>false,officialData:()=>false,rememberSchool(){}};
    window.SchoolSchoolSetup={requirePublishedAccount(){},localSession:()=>false};
    window.SchoolOfflineData={installationId:()=> 'SYNTHETIC-FIRST523',committed:async()=>true};
    window.SchoolPortalCore={role:u=>u.role};window.SchoolPortal={syncSession(){}};
    window.SchoolHybrid435={profile:()=>null,prepareLogin:(id,ep)=>SchoolHosted489.prepareLogin(id,ep)};
    window.schoolAppNavigate=url=>{
     if(url==='schoolapp://session-set')return true;
     if(url.startsWith('schoolapp://login-remember406')){
      const id=new URL(url).searchParams.get('id');
      queueMicrotask(()=>SchoolLogin.receiveRemembered406(id,{ok:true,password:''}));
      return true;
     }
     const id=new URL(url).searchParams.get('id'),request=__schoolHostedRequests489[id];
     nativeRequests.push(structuredClone(request));
     queueMicrotask(()=>SchoolHosted489.receive(id,{ok:true,profile:request.action==='profile'?null:{version:1,mode:'hosted-primary489',schoolId:request.schoolId,endpoint:request.endpoint}}));
     return true;
    };
    window.v1392WebPost=async(ep,body)=>{
     httpRequests.push({ep,body:structuredClone(body)});
     if(body.username!=='person523'||body.password!=='Temporary523')throw Object.assign(Error('رفض كلمة المرور التجريبية'),{code:'LOGIN_FAILED'});
     const user={id:'USER523',username:'person523',role,active:true};
     return{ok:true,schoolId:school,user,syncAuthorized:true,accountAuthenticated:true,scoped:role==='driver',database:{settings:{schoolCode:school,syncUrl:endpoint,workspaceOfficialAuthenticated:true},v12:{tenant:{schoolId:school,registered:true}},users:[user],...(role==='driver'?{driverTransport509:{version509:1}}:{})}};
    };
    window.SchoolV1393Revision={login:async q=>{
     const result=await SchoolServer.login(q.username,q.password,{schoolId:q.schoolId,endpoint:q.endpoint},SchoolOfflineData.installationId());
     window.db=result.database;window.currentUser=db.users[0];return true;
    }};
   },{school,endpoint,width,role});
   await page.addScriptTag({path:path.join(raw,'hosted-school489.js')});
   await page.addScriptTag({path:path.join(raw,'school-connection.js')});
   const message=await page.evaluate(({school,role})=>{
    const text=SchoolConnection.message({username:'person523',role,schoolId:school,active:true},'Temporary523');
    window.db={settings:{},users:[],students:[],v12:{tenant:{}}};
    return text;
   },{school,role});
   assert(message.includes('اسم المستخدم: person523'));
   const codes=message.match(/SCH1\.[\w-]+/g);assert.equal(codes.length,1);
   const descriptor=require('../../Resources/Raw/school-connection-core.js').parse(codes[0]);
   assert.equal(descriptor.s,school);assert.equal(descriptor.u,'person523');assert.equal(descriptor.e,endpoint);
   await page.addScriptTag({path:path.join(raw,'school-server.js')});
   await page.addScriptTag({path:path.join(raw,'portal-login.js')});
   // Remove the manager fixture route to simulate a newly installed device.
   await page.evaluate(()=>{localStorage.clear();});
   await page.locator('#spLoginSchoolCode').fill(school);
   await page.locator('#spLoginUsername').fill('person523');
   await page.locator('#spLoginPassword').fill('Temporary523');
   await page.locator('#spLoginSubmit').click();
   await page.locator('[data-school-connection-setup509]').click();
   await page.locator('#schoolFirstLink440[open]').waitFor();
   assert.equal(await page.locator('#schoolFirstCard440').count(),0);
   assert.equal(await page.evaluate(()=>httpRequests.length),0);
   await page.locator('#schoolHostedEndpoint490').fill(endpoint);
   await page.locator('[data-school-hosted-link490]').click();
   await page.waitForFunction(school=>document.querySelector('#schoolFirstLink440')?.dataset.linked508===school,school);
   assert.equal(await page.locator('#spLoginSchoolCode').inputValue(),school);
   assert.equal(await page.locator('#spLoginUsername').inputValue(),'person523');
   assert.equal(await page.locator('#spLoginPassword').inputValue(),'Temporary523');
   await page.locator('[data-school-connection-close509]').click();
   assert.equal(await page.locator('#spLoginForm > label').count(),3);
   await page.locator('#spLoginSubmit').click();
   await page.waitForFunction(()=>!!currentUser);
   assert.equal(await page.evaluate(()=>currentUser.role),role);
   const requests=await page.evaluate(()=>({native:nativeRequests,http:httpRequests}));
   assert.equal(requests.http.length,1);
   assert.equal(requests.http[0].ep,endpoint);
   assert.equal(requests.http[0].body.schoolId,school);
   assert(requests.native.every(row=>!row.password&&!row.token));
   assert.equal(requests.native.filter(row=>row.action==='trust').length,1);
  }finally{await page.close();}
 }
});
