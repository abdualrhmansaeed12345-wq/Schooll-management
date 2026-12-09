'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const H=require('../SyncPeriods448/ui-periods-harness.cjs'),root=path.resolve(__dirname,'../..'),clone=x=>JSON.parse(JSON.stringify(x));
function harness(options={}){
 const c=H.context448(),d=options.database?clone(options.database):H.seed448(c),fields={},listeners={},messages=[],saves=[];let stamp='2026-11-02T06:00:00.000Z';
 d.radioSegments=d.radioSegments||[{id:'SEG475',name:'قرآن كريم',content:'Synthetic segment',active:true}];if(!d.radioSegments.length)d.radioSegments.push({id:'SEG475',name:'قرآن كريم',content:'Synthetic segment',active:true});d.radioPrograms=d.radioPrograms||[];d.v12.morningAssembly=d.v12.morningAssembly||[];d.v12.notifications=d.v12.notifications||[];
 const student=d.students.find(s=>String(s.classId)==='C1')||d.students[0];student.guardianId='G475';d.guardians=d.guardians||[];d.guardians.push({id:'G475',name:'Synthetic guardian',active:true});d.users.push({id:'P475',username:'synthetic-parent475',role:'parent',guardianId:'G475',active:true},{id:'U475',username:'synthetic-student475',role:'student',studentId:student.id,active:true});
 const chosen=options.participants?[{value:'SEG475'}]:[],selected={'SEG475':student.id};
 const document={readyState:'loading',addEventListener:(type,fn)=>(listeners[type]||=[]).push(fn),getElementById:id=>fields[id]||null,querySelector:selector=>selector.includes('data-radio-student=')?{value:selected.SEG475}:null,querySelectorAll:selector=>selector==='[data-radio-segment]:checked'?chosen:selector==='[data-radio-student]'?Object.keys(selected).map(id=>({dataset:{radioStudent:id},value:selected[id],set innerHTML(v){}})):[],body:{appendChild(){}},documentElement:{}};
 Object.assign(c,{db:d,currentUser:d.users[0],document,crypto:crypto.webcrypto,CSS:{escape:String},__schoolNativeHost:true,SchoolOfflineData:{committed:async()=>{if(options.failCommit)throw Error('Synthetic disk failure');}},saveDb:label=>{if(options.failSave)return false;saves.push(clone(d));return true;},SchoolOfficeSync:{saved(){}},toast:m=>messages.push(String(m)),setContent(){},closeDrawer(){},closeModal(){},requestAnimationFrame:fn=>fn(),scrollTo(){},confirm:()=>true});
 c.Date=class extends Date{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return Date.parse(stamp);}};
 let source=fs.readFileSync(path.join(root,'Resources/Raw/erp.js'),'utf8');const modal=source.split(/\r?\n/).find(l=>/^\s*function modal\(/.test(l));if(!modal)throw Error('Actual ERP modal missing');source=source.replace(modal,"function modal(title,html,commit){w.__activityModal475={title,html,commit};}");source=source.replace('w.SchoolErp={show,','w.SchoolErp={__route475:value=>{route=value;},__activityForm475:activityForm,__segmentForm475:segmentForm,__delete475:activityDelete475,show,');vm.runInContext(source,c,{filename:'erp.js'});
 async function form(kind,values={},id=''){
  const defaults={erpDate:'2026-11-02',erpTime:'07:00',erpEnd:'07:15',erpClass:kind==='assembly.school'?'':'C1',erpStaff:'TEACHER1',erpTopics:'Synthetic school programme',erpName:'Synthetic new segment',erpContent:'Synthetic contents'};
  for(const [key,value]of Object.entries({...defaults,...values}))fields[key]={value:String(value)};
  c.SchoolErp.__route475(kind.startsWith('radio')||kind==='segment'?'schoolRadio':'morningAssembly');if(kind==='segment')c.SchoolErp.__segmentForm475();else c.SchoolErp.__activityForm475(id);
  return c.__activityModal475.commit();
 }
 function packet(before){const changes=clone(c.SchoolDelta250.diff(before,d));return{before:clone(before),after:clone(c.SchoolDelta250.apply(before,changes)),actor:clone(d.users[0]),changes,compactValidation350:true,operationId:'OP-SYNTHETIC-ACTIVITIES475'};}
 return{c,d,fields,saves,messages,form,packet,student,clock:value=>{stamp=value;}};
}
async function scenario(kind,options={}){
 const e=harness({...options,participants:kind==='radio.participants'||options.participants});let before=clone(e.d);
 if(['radio.edit','radio.delete','assembly.edit','assembly.delete'].includes(kind)){await e.form(kind.startsWith('radio')?'radio':'assembly');before=clone(e.d);e.clock('2026-11-02T06:00:04.000Z');}
 if(kind==='radio.edit'||kind==='assembly.edit')await e.form(kind,{erpTopics:'Synthetic revised programme'},(kind==='radio.edit'?e.d.radioPrograms:e.d.v12.morningAssembly)[0].id);
 else if(kind.endsWith('.delete')){const row=(kind.startsWith('radio')?e.d.radioPrograms:e.d.v12.morningAssembly)[0];row.deletedAt=row.updatedAt='2026-11-02T06:00:04.000Z';e.c.saveDb('Synthetic legacy programme deletion');}
 else await e.form(kind==='radio.segment'?'segment':kind);
 return{...e,before,input:e.packet(before)};
}
function validate(e,input=e.input){return clone(e.c.SchoolNativeApi337.validate(clone(input)));}
module.exports={harness,scenario,validate,clone};
