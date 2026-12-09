'use strict';
const path=require('node:path');
const root=path.resolve(__dirname,'../../..'),raw=path.join(root,'Resources/Raw');
const Q=require(path.join(root,'Tests/Sync445/year-fixture.cjs')),C=require(path.join(raw,'historical-import452-core.js')),D=require(path.join(raw,'operation-delta250.js'));
const copy=x=>structuredClone(x);let serial=0;
function fixture(){const d=Q.fixture({withTarget:false});for(const table of C.roots)if(!Array.isArray(d[table]))d[table]=[];d.settings.gradeGood=65;d.settings.gradeVeryGood=80;d.settings.gradeExcellent=90;return d;}
function request({start=2024,term=1,names=['Synthetic pupil1','طالب تاريخي تجريبي فقط'],subjects=['رياضيات'],commandId,yearId=null,className='الصف الخامس',at='2026-10-29T00:00:00.000Z'}={}){
 return{version:1,commandId:commandId||'HIST452-FIXTURE-'+String(++serial).padStart(8,'0'),at,schoolId:'SCH-QAYEAR445',yearId,newYearLabel:yearId===null?start+' / '+(start+1):'',term:term===1?'الفصل الأول':'الفصل الثاني',fileName:'historical-'+start+'.xlsx',createMissing:true,confirmYearMismatch:false,sheets:[{name:className,className,academicYear:start+' / '+(start+1),subjects:subjects.map(name=>({name})),students:names.map((name,i)=>({name,number:String(i+1),result:'ناجح',grades:subjects.map(subject=>({subject,assessment:20,final:term===1?25:26,total:term===1?45:46}))}))}]};
}
function finance(d){const omitted=new Set([...C.roots,'settings','v12','monthlyAssessments','terms','termStates','gradeLevels292','classCurricula','staff','audit']);return copy({roots:Object.fromEntries(Object.entries(d).filter(([k])=>!omitted.has(k)&&!k.startsWith('_'))),v12:Object.fromEntries(Object.entries(d.v12||{}).filter(([k])=>k!=='operationLedger'&&k!=='tenant'))});}
function count(d){return Object.fromEntries(C.roots.map(k=>[k,d[k].length]));}
module.exports={root,raw,Q,C,D,copy,fixture,request,finance,count};
