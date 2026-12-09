'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {host,background}=require('../LazyRecords725/records-host.cjs');
const raw=process.env.SCHOOL_SOURCE489||path.resolve(__dirname,'../../Resources/Raw');
const source=name=>fs.readFileSync(path.join(raw,name),'utf8');
// Reuse the independently implemented native protocol oracle. Production
// signatures, staging, hydration, baseline verification and ownership stay real.
const oracle=fs.readFileSync(path.join(__dirname,'../LazyRecords725/canonical-native.test.cjs'),'utf8');
const start=oracle.indexOf('function wellFormed('),end=oracle.indexOf('function setRows(');
assert(start>=0&&end>start);
const native=new Function('assert',oracle.slice(start,end)+'\nreturn native;')(assert);
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};}
function events(){const listeners=new Map();return{addEventListener(name,fn){listeners.set(name,[...(listeners.get(name)||[]),fn]);},dispatchEvent(event){for(const fn of listeners.get(event.type)||[])fn(event);return true;}};}
function fixture(t,{signatureKind='current',absent=false,count=513}={}){
 const h=host(count,{scrambledIds:true}),w=h.root,L=w.SchoolLazyMedia723,R=w.SchoolLazyRecords725,n=native(h,{wide:true});
 h.load=name=>vm.runInContext(source(name),h.context,{filename:name});
 w.__schoolLazyCanonical725=true;
 let worker=false;const reads={mainCanonical:0,workerCanonical:0,mainPages:0,workerPages:0,bodies:0};
 const canonical=w.SchoolAppHost.canonicalArray725,page=w.SchoolAppHost.readPage725,body=w.SchoolAppHost.readBlob723;
 w.SchoolAppHost.canonicalArray725=(...args)=>{reads[worker?'workerCanonical':'mainCanonical']++;return canonical(...args);};
 w.SchoolAppHost.readPage725=(...args)=>{reads[worker?'workerPages':'mainPages']++;return page(...args);};
 w.SchoolAppHost.readBlob723=(...args)=>{reads.bodies++;return body(...args);};
 const bg=background(h),Worker=w.Worker;
 const main=fs.readFileSync(path.resolve(raw,'../../MainPage.cs'),'utf8');
 const assets=[...main.match(/string\[\] workerAssets\s*=\s*\{([^}]+)\}/)[1].matchAll(/"([^"]+)"/g)].map(match=>match[1]);
 w.__schoolBackgroundWorkerSource349=assets.map(source).join('\n');
 w.Worker=class extends Worker{constructor(url){super(url);const Original=this.context.XMLHttpRequest;
  this.context.XMLHttpRequest=class extends Original{send(){const prior=worker;worker=true;try{
   const u=this.address,g=u.searchParams.get('generation');
   if(u.pathname==='/__school_blob_signatures723'){this.status=200;this.responseText=w.SchoolAppHost.textProofBatch724(g,Number(u.searchParams.get('after')),Number(u.searchParams.get('count')));return;}
   if(u.pathname==='/__school_canonical725'){this.status=200;this.responseText=w.SchoolAppHost.canonicalArray725(g,u.searchParams.get('request'));return;}
   return super.send();
  }finally{worker=prior;}}};
 }};
 const timers=new Set(),storage=new Map(),db=h.database;
 const timeout=(fn,ms,...args)=>{const id=setTimeout(()=>{timers.delete(id);fn(...args);},ms);timers.add(id);return id;};
 Object.assign(w,events(),{db,currentUser:null,__workspaceEpoch:'SYNTHETIC-COLD730',
  __schoolNativeHost:true,__schoolNativeInstallationId:'SYNTHETIC-COLD-DEVICE730',
  __schoolNativeSavePending:false,__schoolNativeSaveFailed:false,__v113SessionPassword:'',
  performance,queueMicrotask,navigator:{onLine:false},setTimeout:timeout,clearTimeout:id=>{timers.delete(id);clearTimeout(id);},
  setInterval:(fn,ms)=>{const id=setInterval(fn,ms);timers.add(id);return id;},clearInterval:id=>{timers.delete(id);clearInterval(id);},
  localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,String(value)),removeItem:key=>storage.delete(key)}});
 w.document={...events(),readyState:'loading',hidden:false,getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],body:{appendChild(){}},createElement:()=>({style:{},dataset:{},setAttribute(){}})};
 w.MutationObserver=class{observe(){}disconnect(){}};
 w.CustomEvent=class{constructor(type,options={}){this.type=type;this.detail=options.detail;}};
 w.scheduler={postTask:fn=>new Promise(resolve=>timeout(()=>resolve(fn()),0))};
 db.settings.syncUrl='https://synthetic.invalid/api/sync';
 db.settings.syncEnabled=false;db.settings.lastLocalChangeAt='synthetic-clock730';
 db.v12.tenant={schoolId:db.settings.schoolCode,registered:true,revision:17};
 for(const name of ['sync-provider-core412.js','sync-profile-core.js','sync-merge.js'])h.load(name);
 const base=L.cloneJson(db),plain=h.plain(),config=w.SchoolSyncProfileCore.config(db);
 const signatures={
  current:()=>h.signature(plain),
  '352':()=>w.signatureCore(plain,true,true,true,false,true,false),
  pre327:()=>w.signatureCore(plain,true),
  delta318:()=>w.signatureCore(plain,true,true,true,true)
 };
 assert(signatures[signatureKind]);
 const accepted=signatures[signatureKind](),currentSignature=signatures.current();
 const cross=value=>vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(value))+')',h.context);
 if(!absent){
  db._localSync302=cross({...config,revision:17,signature:accepted,changes:[]});db._localSync302.baseDatabase=base;
  db._localSyncAck317=cross({version:1,schoolId:config.schoolId,endpoint:config.endpoint,
   operations:[{operationId:'SYNTHETIC-PENDING730',status:'Pending',payloadHash:'a'.repeat(64)}],groups:[],history:[]});
 }
 let writes=0;w.saveDb=()=>{w.SchoolLocalValidation512?.beforeWrite(w.db);writes++;return true;};
 w.v139NativeSaveJson=w.v139NativeSavePrepared370=()=>{writes++;throw Error('Unexpected native write');};
 w.v139NativeSavePrepared370.supported=true;
 w.SchoolOfflineData={committed:async()=>{throw Error('No native save or ACK was requested');}};
 h.load('admin-auto-sync.js');const api=w.SchoolAutoSync;
 t.after(()=>{api.pause();bg.api.stop();for(const id of timers){clearTimeout(id);clearInterval(id);}});
 const reset=()=>{for(const key of Object.keys(reads))reads[key]=0;};reset();
 function holdVerification({before=false}={}){
  assert.equal(typeof bg.api.verifyBaseline730,'function','The real staged Worker baseline API is required');
  const entered=deferred(),release=deferred(),original=bg.api.verifyBaseline730;
  bg.api.verifyBaseline730=async(...args)=>{
   if(before){entered.resolve();await release.promise;}
   const result=await original(...args);
   if(!before){entered.resolve(result);await release.promise;}
   return result;
  };
  return{entered:entered.promise,release:()=>release.resolve()};
 }
 function validator(check=()=>({})){w.SchoolLocalBusinessRules512={check};h.load('local-validation512-core.js');h.load('local-validation512.js');return w.SchoolLocalValidation512;}
 function finishLogin(){
  // Execute the current production login boundary; only unrelated UI/metadata
  // output is supplied by this synthetic host. No lifecycle or ACK is forged.
  const index=source('index.html'),begin=index.indexOf('async function finishLogin(account,password)'),end=index.indexOf('\nfunction networkFailure(',begin);
  assert(begin>=0&&end>begin);
  Object.assign(w,{D:()=>w.db,U:()=>w.currentUser,setU:account=>{w.currentUser=account;},saveLoginMetadata428:()=>true,
   byId:()=>null,esc:String,setLoginError(){},goRevision(){},patchDrawer(){},routeFirstSchoolSetup(){}});
  vm.runInContext(index.slice(begin,end),h.context,{filename:'index-finishLogin730.js'});return w.finishLogin;
 }
 return{h,w,db,base,api,bg,L,R,n,reads,reset,storage,config,accepted,currentSignature,cross,
  holdVerification,validator,finishLogin,writes:()=>writes,load:h.load,
  noMainReads(){assert.equal(reads.mainCanonical,0,'Cold baseline verification must not canonicalize history on the UI');assert.equal(reads.mainPages,0,'An unchanged cold baseline must not hydrate historical pages on the UI');assert.equal(reads.bodies,0,'Baseline verification must use registered media proofs');}};
}
module.exports={fixture,deferred};
