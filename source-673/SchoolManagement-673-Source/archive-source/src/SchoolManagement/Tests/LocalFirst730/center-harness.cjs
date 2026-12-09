'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {harness,Event}=require('../AutoSync493/harness.cjs');
const Issue=require('../../Resources/Raw/sync-issue415-core.js');
function centerHarness(){
 const h=harness(),elements=new Map(),jobs=new Map();let clock=0,serial=0;
 const element=(id,fold=null)=>{let text='',html='';return{id,dataset:{},value:'',writes:0,htmlWrites:0,firstChild:null,
  get textContent(){return text;},set textContent(v){text=String(v);this.writes++;},
  get innerHTML(){return html;},set innerHTML(v){html=String(v);this.htmlWrites++;this.firstChild=html?{}:null;},
  closest(selector){return selector.startsWith('details')?fold:null;},querySelectorAll:()=>[],querySelector:()=>null,
  setAttribute(){},addEventListener(){}};};
 const results={open:false},journal={open:true},diagnostics={open:false};
 for(const id of ['schoolSyncCenter','syncSelfList472','syncSelfSummary472','syncSelfStatus472','syncSelfFilter472','syncSelfSearch472','syncJournalCount372','syncRepairTab326','schoolSetupStatus'])elements.set(id,element(id));
 for(const id of ['ssuStatus-sync','ssuStatus-download','ssuStatus-test'])elements.set(id,element(id,results));
 elements.set('ack317Journal',element('ack317Journal',journal));elements.set('syncDiagnostics326',element('syncDiagnostics326',diagnostics));
 const originalGet=h.doc.getElementById;h.doc.getElementById=id=>elements.get(id)||originalGet(id);h.doc.querySelectorAll=()=>[];h.doc.querySelector=()=>null;
 h.w.SchoolSyncProfileCore.registered=x=>x.v12?.tenant?.registered===true;
 h.w.SchoolSetupCore={manager:u=>u?.role==='admin',pendingRegistration:()=>false};
 h.w.SchoolEntryIsolation={demo:false};h.w.SchoolSyncActions={download:async()=>true,sync:async()=>true};h.w.SchoolSyncAck317={systemAdministrator461:()=>true};
 h.w.SchoolSyncIssue415={...Issue};h.w.confirm=()=>true;h.w.prompt=()=> 'Synthetic reason730';h.w.toast=()=>{};
 h.db._localSyncAck317={operations:[{operationId:'ORIGINAL730',payloadHash:'a'.repeat(64),status:'Rejected',entityType:'students',entityId:'ST730',lastError:{code:'RULE730',message:'Original refusal730'},payload:{changes:[{path:['students',{id:'ST730'},'name'],beforeExists:true,before:'Old',afterExists:true,after:'New'}]}}],groups:[],history:[]};
 h.db.students=[{id:'ST730',name:'Synthetic pupil730'}];
 const ctx=vm.createContext({window:h.w,document:h.doc,CustomEvent:Event,Event,TextEncoder,TextDecoder,URL,console,
  setTimeout:(f,ms)=>{const id=++serial;jobs.set(id,{f,at:clock+(Number(ms)||0)});return id;},clearTimeout:id=>jobs.delete(id)});
 const source=process.env.SCHOOL_SYNC_CENTER730_SOURCE||path.resolve(__dirname,'../../Resources/Raw/school-sync-center.js');
 vm.runInContext(fs.readFileSync(source,'utf8'),ctx,{filename:'school-sync-center.js'});
 async function advance(ms){const end=clock+ms;for(;;){const next=[...jobs].filter(([,j])=>j.at<=end).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0];if(!next)break;const[id,j]=next;clock=j.at;jobs.delete(id);j.f();await h.drain();}clock=end;await h.drain();}
 const selectRepair=()=>h.doc.dispatchEvent({type:'click',target:{closest:selector=>selector==='[data-sync326-tab]'?{dataset:{sync326Tab:'repair'}}:null},preventDefault(){}});
 return{...h,center:h.w.SchoolSyncCenter,elements,results,advanceCenter:advance,selectRepair};
}
module.exports={centerHarness};
