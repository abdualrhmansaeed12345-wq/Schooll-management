'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const H=require('../SyncPeriods448/ui-periods-harness.cjs');
const root=path.resolve(__dirname,'../..'),clone=x=>JSON.parse(JSON.stringify(x));
function harness(options={}){
 const c=H.context448(),d=options.database?clone(options.database):H.seed448(c),fields={},listeners={},messages=[],saves=[];let stamp='2026-11-01T10:00:00.000Z';
 Object.assign(d,{schoolFloors:d.schoolFloors||[],schoolRooms:d.schoolRooms||[],floorAssignments:d.floorAssignments||[]});
 c.Date=class extends Date{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return Date.parse(stamp);}};
 const document={getElementById:id=>fields[id]||null,addEventListener:(type,fn)=>(listeners[type]||=[]).push(fn),querySelectorAll:()=>[],querySelector:()=>null};
 Object.assign(c,{db:d,currentUser:d.users[0],document,SchoolWorkspaceCore:{admin:u=>u.role==='admin'||u.isFullAdmin===true},saveDb:label=>{if(options.failSave)return false;saves.push(clone(d));return true;},SchoolOfflineData:{committed:async()=>{if(options.failCommit)throw Error('Synthetic disk failure');}},__schoolNativeHost:true,SchoolOfficeSync:{saved(){}},setContent(){},toast:x=>messages.push(String(x)),requestAnimationFrame:fn=>fn(),scrollTo(){},scrollY:0});
 let ui=fs.readFileSync(path.join(root,'Resources/Raw/school-structure-v55.js'),'utf8');
 if(options.legacy){ui=ui.replace("w.SchoolAcademicStructure292Core.saveClass(D(),U(),{...cls,roomId,floorId,floor:floorById(floorId)?.name||'',section:section||cls.section||''});","w.SchoolAcademicStructure292Core.saveClass(D(),U(),{...cls,roomId,section:section||cls.section||''},{legacyBuilding474:true});Object.assign(cls,{floorId,floor:floorById(floorId)?.name||'',updatedAt:now,updatedBy:U().id});");}
 vm.runInContext(ui,c,{filename:'school-structure-v55.js'});
 async function click(attribute,values={},id='',retryButton=null){
  for(const [key,value]of Object.entries(values))fields[key]={value:String(value),focus(){},scrollIntoView(){}};
  const dataset={};const name=attribute.replace(/^data-/,'').replace(/-([a-z])/g,(_,x)=>x.toUpperCase());dataset[name]=id;
  const button=retryButton||{dataset,disabled:false,hasAttribute:key=>key===attribute,closest(){return this;}};
  const before=messages.length;for(const listener of listeners.click||[])await listener({target:button,preventDefault(){}});
  return {messages:messages.slice(before),after:clone(d),saves:saves.length,button};
 }
 const packet=before=>{const changes=clone(c.SchoolDelta250.diff(before,d));return{before:clone(before),after:clone(c.SchoolDelta250.apply(before,changes)),actor:clone(d.users[0]),changes,compactValidation350:true,operationId:'OP-SYNTHETIC-BUILDING474'};};
 return{c,d,fields,messages,saves,click,packet,clock:x=>{stamp=x;}};
}
async function scenario(kind,options={}){
 const e=harness(options);e.c.SchoolStructureV55.init();
 const before=clone(e.d);
 await e.click('data-ss55-save-floor',{ss55FloorName:'الدور الأول',ss55FloorOrder:1});
 const floor=e.d.schoolFloors[0];
 if(kind==='floor.create')return{...e,before,origin:e.origin||before,input:e.packet(before)};
 await e.click('data-ss55-save-room',{ss55RoomFloor:floor.id,ss55RoomName:'قاعة 101',ss55RoomType:'فصل دراسي',ss55RoomCapacity:40});
 if(kind==='room.create')return{...e,before,origin:e.origin||before,input:e.packet(before)};
 const cls=e.d.classes[0],room=e.d.schoolRooms[0];
 await e.click('data-ss55-link-class',{ss55Class:cls.id,ss55ClassFloor:floor.id,ss55ClassRoom:room.id,ss55Section:cls.section||'أ'});
 return{...e,before,origin:e.origin||before,input:e.packet(before),classId:cls.id};
}
function validate(e,input=e.input){return clone(e.c.SchoolNativeApi337.validate(clone(input)));}
async function mutation(kind,options={}){
 let e=await scenario(kind.startsWith('floor.')?'floor.create':kind.startsWith('room.')?'room.create':'class.link',options);
 if(kind.endsWith('.activate')){const list=kind.startsWith('floor.')?e.d.schoolFloors:e.d.schoolRooms;list[0].active=false;}
 let before=clone(e.d);e.clock('2026-11-01T10:00:04.000Z');
 const floor=e.d.schoolFloors[0],room=e.d.schoolRooms[0],cls=e.d.classes[0];
 if(kind==='floor.update'){await e.click('data-ss55-edit-floor',{},floor.id);await e.click('data-ss55-save-floor',{ss55FloorName:'Synthetic revised floor',ss55FloorOrder:2});}
 if(kind==='room.update'){await e.click('data-ss55-edit-room',{},room.id);await e.click('data-ss55-save-room',{ss55RoomFloor:floor.id,ss55RoomName:'Synthetic revised room',ss55RoomType:'مختبر',ss55RoomCapacity:45});}
 if(kind==='floor.deactivate'||kind==='floor.activate')await e.click('data-ss55-toggle-floor',{},floor.id);
 if(kind==='room.deactivate'||kind==='room.activate')await e.click('data-ss55-toggle-room',{},room.id);
 if(kind==='supervisor.create')await e.click('data-ss55-save-supervisor',{ss55SupervisorFloor:floor.id,ss55Supervisor:'TEACHER1'});
 if(kind==='class.noop')await e.click('data-ss55-link-class',{ss55Class:cls.id,ss55ClassFloor:floor.id,ss55ClassRoom:room.id,ss55Section:cls.section});
 if(kind==='class.move'){
  await e.click('data-ss55-save-floor',{ss55FloorName:'Synthetic second floor',ss55FloorOrder:2});const f=e.d.schoolFloors.at(-1);
  await e.click('data-ss55-save-room',{ss55RoomFloor:f.id,ss55RoomName:'Synthetic second room',ss55RoomType:'فصل دراسي',ss55RoomCapacity:40});const r=e.d.schoolRooms.at(-1);
  before=clone(e.d);await e.click('data-ss55-link-class',{ss55Class:cls.id,ss55ClassFloor:f.id,ss55ClassRoom:r.id,ss55Section:cls.section});
 }
 return{...e,before,origin:e.origin||before,input:e.packet(before),classId:cls.id};
}
async function legacyRooms(){
 const e=harness();e.c.SchoolStructureV55.init();e.d.classes[1].room='Synthetic legacy room 102';delete e.d.classes[1].roomId;const before=clone(e.d);
 await e.click('data-ss55-save-floor',{ss55FloorName:'Synthetic legacy floor',ss55FloorOrder:1});const floor=e.d.schoolFloors[0];
 for(const name of ['Synthetic room 101','Synthetic legacy room 102'])await e.click('data-ss55-save-room',{ss55RoomFloor:floor.id,ss55RoomName:name,ss55RoomType:'فصل دراسي',ss55RoomCapacity:40});
 await e.click('data-ss55-link-class',{ss55Class:e.d.classes[0].id,ss55ClassFloor:floor.id,ss55ClassRoom:e.d.schoolRooms[0].id,ss55Section:'A'});
 return{...e,before,input:e.packet(before)};
}
module.exports={harness,scenario,mutation,legacyRooms,validate,clone};
