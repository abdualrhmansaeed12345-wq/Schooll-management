'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw');
const P=require(path.join(raw,'sync-profile-core.js')),C=require(path.join(raw,'school-setup-core.js')),Connection=require(path.join(raw,'school-connection-core.js'));
function fixture(invitation='A'.repeat(43)){
 const db={settings:{schoolName:'Synthetic school496',schoolCode:'SCH-SYNTHETIC496',syncUrl:'https://school496.test/api/sync',syncApiUrl:'https://school496.test/api/sync',syncToken:'SYNTHETIC496-SECURITY',syncPolicyConfigured:true,autoSync:true},v12:{tenant:{schoolId:'SCH-SYNTHETIC496',endpoint:'https://school496.test/api/sync',registered:false}},users:[]};
 const user={id:'OWNER496',username:'owner496',role:'admin',isFullAdmin:true,active:true,passwordChangedAt:'2026-11-01T00:00:00Z'};db.users=[user];
 const profile=P.config(db),elements={schoolName:{value:db.settings.schoolName},connectionType:{value:'api'},endpoint:{value:profile.endpoint},schoolId:{value:profile.schoolId},securityToken:{value:profile.token},automatic:{checked:true},hostedInvite489:{value:invitation}};
 const form={elements,__savedProfile:profile,__savedName:db.settings.schoolName,__savedAutomatic:true},nodes=new Map([['schoolSetupForm',form],['schoolSetupStatus',{textContent:''}],['ssuStatus-register',{textContent:'',closest:()=>null}],['sscHostedRegistration496',{open:false}]]),storage=new Map(),calls=[];
 const w={db,currentUser:user,__workspaceEpoch:'SYNTHETIC-SESSION496',__schoolNativeInstallationId:'SYNTHETIC-DEVICE496',__v113SessionPassword:'Synthetic496Password',SchoolSyncProfileCore:P,SchoolSetupCore:C,SchoolConnectionCore:Connection,SchoolEntryIsolation:{demo:false},SchoolAutoSync:{state:()=>({running:false,paused:true})},SchoolSchoolSetup:{register:async options=>{calls.push(options);return true;}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},confirm:()=>true,toast(){}};
 const d={readyState:'loading',getElementById:id=>nodes.get(id)||null,querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){}};
 vm.runInNewContext(fs.readFileSync(path.join(raw,'school-sync-center.js'),'utf8'),{window:w,document:d,localStorage:w.localStorage,URL,setTimeout:()=>0,clearTimeout(){},TextEncoder,TextDecoder,console},{filename:'actual-school-sync-center.js'});
 return{w,db,user,form,nodes,storage,calls,api:w.SchoolSyncCenter};
}
test('hosted invitation is scoped to the displayed school and endpoint and never saved',async()=>{
 const h=fixture(),before=JSON.stringify(h.db),invitation=h.form.elements.hostedInvite489.value;let release,captured;
 h.w.SchoolSchoolSetup.register=options=>{captured=options;return new Promise(resolve=>{release=resolve;});};
 const live=h.api.run('register');for(let i=0;i<30&&!release;i++)await Promise.resolve();assert(release);
 assert.equal(captured.hostedInvite489,invitation);assert.equal(captured.hostedEndpoint489,'https://school496.test/api/sync');assert.equal(captured.hostedSchoolId496,'SCH-SYNTHETIC496');
 assert.equal(h.form.elements.hostedInvite489.value,'');assert.equal(JSON.stringify(h.db),before);assert.equal(h.storage.size,0);
 release(true);assert.equal(await live,true);assert.equal(captured.hostedInvite489,'');assert.equal(JSON.stringify(h.db),before);
});
test('ordinary computer-server registration retains its existing no-options call',async()=>{
 const h=fixture('');assert.equal(await h.api.run('register'),true);assert.equal(h.calls.length,1);assert.equal(h.calls[0],undefined);assert.equal(h.db.settings.schoolCode,'SCH-SYNTHETIC496');
});
test('registration failure clears the one-use invitation and opens the hosted instructions',async()=>{
 const h=fixture(),before=JSON.stringify(h.db);let captured;
 h.w.SchoolSchoolSetup.register=async options=>{captured=options;throw Object.assign(Error('Synthetic invitation required'),{code:'HOSTED_INVITATION_REQUIRED'});};
 assert.equal(await h.api.run('register'),false);assert.equal(captured.hostedInvite489,'');assert.equal(h.nodes.get('sscHostedRegistration496').open,true);assert.equal(h.nodes.get('ssuStatus-register').textContent,'Synthetic invitation required');assert.equal(JSON.stringify(h.db),before);
});
test('a replacement school cannot send the previous school invitation after an async boundary',async()=>{
 const h=fixture();let release,started=false,calls=0;
 h.w.SchoolSchoolSetup.register=options=>{calls++;started=true;return new Promise(resolve=>{release=resolve;});};
 const live=h.api.run('register');for(let i=0;i<30&&!started;i++)await Promise.resolve();assert(started);
 const replacement={settings:{schoolCode:'SCH-OTHER496',syncUrl:'https://other496.test/api/sync'},v12:{tenant:{registered:false}}};h.w.db=replacement;h.w.currentUser={id:'OTHER496',username:'other496',role:'admin',active:true};h.w.__workspaceEpoch='OTHER-SESSION496';const exact=JSON.stringify(replacement);
 release(true);assert.equal(await live,false);assert.equal(calls,1);assert.equal(JSON.stringify(replacement),exact);assert.equal(h.form.elements.hostedInvite489.value,'');
});
test('the unregistered hosted field uses a password input and keeps all five existing actions',()=>{
 const source=fs.readFileSync(path.join(raw,'school-sync-center.js'),'utf8');assert.match(source,/name="hostedInvite489" type="password"/);assert.match(source,/maxlength="43"/);for(const action of ['test','register','sync','download'])assert(source.includes("button('"+action+"'"));assert(source.includes('1. حفظ الإعدادات'));
});
