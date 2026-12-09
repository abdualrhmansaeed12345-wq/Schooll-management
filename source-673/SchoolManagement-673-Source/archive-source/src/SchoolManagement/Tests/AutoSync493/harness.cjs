'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const raw=path.resolve(__dirname,'../../Resources/Raw'),Delta=require(path.join(raw,'operation-delta250.js')),Merge=require(path.join(raw,'sync-merge.js'));
const copy=structuredClone;
async function drain(){for(let i=0;i<180;i++)await Promise.resolve();}
function events(){const listeners=new Map();return{addEventListener(n,f){listeners.set(n,[...(listeners.get(n)||[]),f]);},dispatchEvent(e){for(const f of listeners.get(e.type)||[])f(e);return true;}};}
class Event{constructor(type,options={}){this.type=type;this.detail=options.detail;}}
function harness({native=false,desktop=true,hidden=false,boot=false,remember=true}={}){
 let now=1700000000000,serial=0;const jobs=new Map(),storage=new Map(),els=new Map(),requests=[],writes=[],observers=[];
 class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
 function schedule(f,ms,interval=false){const id=++serial;jobs.set(id,{f,ms:Math.max(0,Number(ms)||0),at:now+Math.max(0,Number(ms)||0),interval});return id;}
 function element(id=''){return{id,style:{},dataset:{},hidden:false,attrs:{},setAttribute(k,v){this.attrs[k]=v;},querySelector(){return null;},appendChild(e){if(e.id)els.set(e.id,e);},textContent:''};}
 const badge=element('schoolSyncIndicator328');els.set(badge.id,badge);els.set('shellView',element('shellView'));
 const user={id:'ADMIN493',username:'manager493',role:'admin',active:true};
 const db={settings:{schoolCode:'SCH-FIXTURE493',syncUrl:'https://fixture.invalid/api/sync'},users:[user],students:[],years:[],v12:{tenant:{registered:true,revision:1}}};
 const doc={...events(),readyState:'loading',hidden,getElementById:id=>els.get(id)||null,querySelector:()=>null,body:element(),createElement:()=>element()};
 function MutationObserver(f){this.observe=(target)=>observers.push({f,target});}
 const w={...events(),db,currentUser:user,navigator:{onLine:true},__schoolNativeHost:native,__schoolDesktopHost:desktop,__schoolNativeInstallationId:'SYNTHETIC-DEVICE493',__workspaceEpoch:'SYNTHETIC493',__v113SessionPassword:'SyntheticPassword493',SchoolDelta250:Delta,SchoolSyncMerge:Merge,MutationObserver,CustomEvent:Event,scheduler:{postTask:async f=>f()},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},SchoolSyncProfileCore:{config:x=>({endpoint:x.settings.syncUrl,schoolId:x.settings.schoolCode,token:'SyntheticFixtureToken493'}),schoolValid:()=>true,assertResponse(out,c){const school=out?.schoolId||out?.database?.settings?.schoolCode||out?.database?.v12?.tenant?.schoolId;if(school!==c.schoolId)throw Object.assign(Error('Synthetic school identity mismatch'),{code:'SYNC_IDENTITY_CONFLICT'});}}};
 w.__schoolNativeSaveGeneration=0;w.__schoolNativeSaveSeq=0;w.__schoolNativeSaveDispatchedGeneration=0;w.__schoolNativeSaveAck={ok:true,current:true,generation:0,seq:0};
 let commitFault=null,commitHook=null,transport=async action=>({ok:true,schoolId:w.db.settings.schoolCode,revision:1});
 w.v139NativeSaveJson=json=>{writes.push(JSON.parse(json));w.__schoolNativeSaveGeneration++;w.__schoolNativeSaveSeq++;w.__schoolNativeSaveDispatchedGeneration=w.__schoolNativeSaveGeneration;w.__schoolNativeSavePending=true;return true;};
 w.SchoolOfflineData={committed:async()=>{if(commitFault){w.__schoolNativeSavePending=false;w.__schoolNativeSaveFailed=true;throw commitFault;}if(commitHook)await commitHook();w.__schoolNativeSavePending=false;w.__schoolNativeSaveFailed=false;w.__schoolNativeSaveAck={ok:true,current:true,generation:w.__schoolNativeSaveGeneration,seq:w.__schoolNativeSaveSeq};return true;}};
 w.v1392SyncRequest=async(action,payload)=>{requests.push({action,payload:copy(payload),at:now});return transport(action,payload);};
 const ctx=vm.createContext({window:w,document:doc,Date:Clock,performance:{now:()=>now},structuredClone,console,CustomEvent:Event,MutationObserver,setTimeout:(f,ms)=>schedule(f,ms),clearTimeout:id=>jobs.delete(id),setInterval:(f,ms)=>schedule(f,ms,true),clearInterval:id=>jobs.delete(id)});
 vm.runInContext(fs.readFileSync(process.env.AUTO_SYNC493_SOURCE||path.join(raw,'admin-auto-sync.js'),'utf8'),ctx,{filename:'admin-auto-sync.js'});
 const api=w.SchoolAutoSync;
 const rememberLogin=(remote=copy(w.db),revision=1)=>api.rememberLogin(remote,revision,{endpoint:w.db.settings.syncUrl,schoolId:w.db.settings.schoolCode});
 if(remember)rememberLogin();
 async function advance(ms){const end=now+ms;for(let count=0;;count++){assert(count<2000,'bounded virtual scheduler');const row=[...jobs].filter(([,j])=>j.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!row)break;const[id,j]=row;now=j.at;if(j.interval)j.at+=j.ms;else jobs.delete(id);j.f();await drain();}now=end;await drain();}
 const emit=(target,type,detail)=>(target==='window'?w:doc).dispatchEvent(new Event(type,{detail}));
 const start=()=>emit('document','DOMContentLoaded');if(boot)start();
 return{w,doc,db,user,api,badge,jobs,storage,requests,writes,observers,start,advance,drain,emit,rememberLogin,now:()=>now,transport:f=>transport=f,commitFault:e=>commitFault=e,commitHook:f=>commitHook=f,schoolClassChanged:()=>{for(const o of observers)if(o.target.id==='shellView')o.f([]);}};
}
function partialReview(){return{title:'مزامنة جزئية محفوظة',cause:'Synthetic historical partial outcome',solution:'Review original operations',route:'syncTenantV12',label:'فتح سجل العمليات',pendingOnly:true};}
module.exports={harness,partialReview,copy,drain,Event};
