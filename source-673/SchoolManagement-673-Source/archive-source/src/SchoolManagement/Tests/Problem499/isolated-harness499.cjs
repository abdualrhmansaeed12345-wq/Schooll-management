'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
process.env.AUTO_SYNC493_SOURCE=process.env.AUTO_SYNC493_SOURCE||path.join(raw,'admin-auto-sync.js');
const {harness}=require('../AutoSync493/harness.cjs');
const managerWindow499={};vm.runInNewContext(fs.readFileSync(path.join(raw,'admin-school-link.js'),'utf8'),{window:managerWindow499,document:{}});
const entry=fs.readFileSync(process.env.ENTRY494_SOURCE||path.join(raw,'entry-workspace.js'),'utf8');
const operation=fs.readFileSync(path.join(raw,'operation-sync250.js'),'utf8');
const clone=structuredClone,school='SCH-BBBBBB',endpoint='https://fixture.invalid/api/sync',installation='SYNTHETIC-DEVICE494',password='SyntheticPassword494';
const manager={id:'OWNER494',username:'manager494',role:'admin',active:true};
function payload(){return{settings:{schoolCode:school},users:[clone(manager)],students:[],years:[],v12:{tenant:{schoolId:school,revision:7,registered:true}}};}
async function isolatedLogin(options={}){
 const original={settings:{schoolCode:'SCH-AAAAAA',syncUrl:'https://source.fixture.invalid/api/sync'},users:[],students:[{id:'ORIGINAL',name:'Synthetic retained row'}],_localSyncAck317:{operations:[{operationId:'IMMUTABLE-494',payloadHash:'a'.repeat(64),status:'Rejected',payload:{fixed:true}}]}};
 const before=JSON.stringify(original),storage=new Map(),native=[],http=[],mounts=[];
 const doc={readyState:'loading',addEventListener(){},getElementById(){return null;}};
 const response=options.responseExact?clone(options.response):{ok:true,schoolId:school,endpoint,revision:7,database:payload(),user:clone(manager),accountAuthenticated:true,adminKeyVerified:true,syncAuthorized:true,scoped:false,passwordOnlyLogin461Version:1,managerCredential375Version:1,managerCredential375:'MG375-'+'b'.repeat(64),...options.response};
 const w={db:original,currentUser:null,document:doc,navigator:{onLine:true},__schoolNativeHost:true,__schoolDesktopHost:false,__schoolNativeMultiSchool489:true,__schoolNativeInstallationId:installation,__workspaceEpoch:'SOURCE-EPOCH494',SchoolEntryIsolation:{native:true,demo:false,locked:()=>true},SchoolOfflineData:{installationId:()=>installation},SchoolSyncProfileCore:{schoolValid:x=>/^SCH-[A-Z2-9]{6,24}$/.test(x)},SchoolPassword:{matches:async()=>options.localAccepted===true},SchoolAdminSchoolLink:managerWindow499.SchoolAdminSchoolLink,SchoolHybrid435:{prepareLogin:async()=>({schoolId:school,endpoint})},SchoolHosted489:{profile:()=>({schoolId:school,endpoint,mode:'hosted-primary489',version:1})},SchoolServer:{defaultEndpoint:'',login:async(...args)=>{http.push(clone(args));return clone(response);}},SchoolLogin:{assertCurrent490(){}},SchoolAutoSync:options.autoSync,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,String(v))}};
 const sourceAuto=harness({native:true,desktop:false,remember:false});sourceAuto.w.__schoolNativeInstallationId=installation;w.SchoolAutoSync=options.autoSync||sourceAuto.api;w.window=w;
 w.schoolAppNavigate=url=>{const u=new URL(url),id=u.searchParams.get('id');native.push(u.hostname);queueMicrotask(()=>{try{if(u.hostname==='workspace-school-read489')w.SchoolWorkspaceEntry.receive(id,{ok:true,database:options.previous?clone(options.previous):null,cacheHash:options.previous?'synthetic-exact-hash':'',workspaceFile:'synthetic-school494.json'});else if(u.hostname==='workspace-school-login489'){mounts.push(clone(w.__workspaceSchoolLogin489));w.SchoolWorkspaceEntry.receive(id,{ok:true});}else throw Error('Unexpected synthetic native action');}catch(error){w.SchoolWorkspaceEntry.receive(id,{ok:false,message:error.message});}});return true;};
 vm.runInNewContext(options.entrySource||entry,{window:w,document:doc,navigator:w.navigator,URL,URLSearchParams,queueMicrotask,setTimeout,clearTimeout,console},{filename:'actual-entry-workspace.js'});
 const accepted=await w.SchoolWorkspaceEntry.loginSchool489(manager.username,password,school);
 assert.equal(accepted,true);assert.equal(JSON.stringify(original),before,'source school and immutable operations stay exact');assert.equal(mounts.length,1);
 return{w,mounted:mounts[0].database,http,native,transfer:mounts[0],sourceAuto};
}
function mountedAuto(data){const h=harness({native:true,desktop:false,remember:false});h.w.db=clone(data);h.w.currentUser=h.w.db.users[0];h.w.__schoolNativeInstallationId=installation;h.w.__schoolNativeMultiSchool489=true;h.w.SchoolOfflineData.installationId=()=>installation;h.w.SchoolSyncAck317={};return h;}

module.exports={isolatedLogin,mountedAuto,payload,manager,school,endpoint,installation,password,operation,clone,raw,harness};
