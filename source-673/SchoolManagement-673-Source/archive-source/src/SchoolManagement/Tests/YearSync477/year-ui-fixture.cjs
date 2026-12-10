'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Q=require('../Sync445/year-fixture.cjs');
const sourcePath=process.env.SCHOOL_YEAR477_UI_SOURCE||path.resolve(__dirname,'../../Resources/Raw/year-closing292.js');
const source=fs.readFileSync(sourcePath,'utf8'),copy=x=>structuredClone(x);
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};}
function fixture(options={}){
 const database=options.database||Q.fixture();Q.preview(database);
 const nodes={yc292From:{value:'1'},yc292To:{value:'2'}},frames=[],messages=[],saves=[],renders=[],events=[];
 const document={readyState:'loading',getElementById:id=>nodes[id]||null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(kind,fn)=>events.push({kind,fn}),body:{appendChild(){}},createElement:()=>({querySelectorAll:()=>[],setAttribute(){},remove(){}})};
 let committedCalls=0;
 const w={db:database,currentUser:database.users.find(x=>x.id==='ADM'),__workspaceEpoch:'YEAR477-A',__schoolNativeHost:true,document,console,structuredClone,Date,Map,Set,
  SchoolYearClosing292Core:Q.C,SchoolFinanceCore:Q.F,SchoolAcademicStructure292Core:require('../../Resources/Raw/academic-structure292-core.js'),
  confirm:()=>true,prompt:()=> 'Synthetic year reason',toast:m=>messages.push(String(m)),setTimeout:()=>0,clearTimeout(){},
  requestAnimationFrame:fn=>{frames.push(fn);return frames.length;},
  saveDb:label=>{saves.push({label,school:w.db.settings.schoolCode,database:w.db});return options.save?options.save(label,w):true;},
  SchoolOfflineData:{committed:()=>{committedCalls++;return options.committed?options.committed(w):Promise.resolve(true);}},
  SchoolAutoSync:{saved:()=>renders.push('sync')},SchoolV1393Revision:{showYearsArchive:()=>renders.push('years')}
 };if(options.native===false)w.__schoolNativeHost=false;if(options.missingAck)delete w.SchoolOfflineData;
 w.window=w;const context=vm.createContext(w),anchor='w.SchoolYearClosing292={';if(!source.includes(anchor))throw Error('Actual year UI export not found');
 vm.runInContext(source.replace(anchor,anchor+'__commit477:commit,__preview477:doPreview,__repair477:repairUnconfirmed315,'),context,{filename:sourcePath});
 return{w,context,database,nodes,frames,messages,saves,renders,events,api:w.SchoolYearClosing292,committedCalls:()=>committedCalls,preview(){w.SchoolYearClosing292.__preview477();},
  async flush(rounds=8){for(let n=0;n<rounds;n++){const frame=frames.shift();if(frame)frame();await Promise.resolve();}},
  switchTo(next){w.db=next;w.currentUser=next.users.find(x=>x.id==='ADM');w.__workspaceEpoch+='-CHANGED';},
  originalAgain(){w.db=database;w.currentUser=database.users.find(x=>x.id==='ADM');w.__workspaceEpoch+='-RETURNED';}
 };
}
module.exports={fixture,deferred,Q,copy};
