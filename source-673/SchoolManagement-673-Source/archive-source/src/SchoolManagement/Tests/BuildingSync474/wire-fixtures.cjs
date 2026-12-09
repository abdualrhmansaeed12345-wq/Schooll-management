'use strict';
const F=require('./fixtures.cjs');
async function cases(){
 const out=[];
 for(const kind of ['floor.create','room.create','class.link']){const e=await F.scenario(kind);out.push({name:'building474.'+kind,accept:true,input:e.input});}
 for(const kind of ['floor.update','floor.deactivate','floor.activate','room.update','room.deactivate','room.activate','class.move','supervisor.create','class.noop']){const e=await F.mutation(kind);out.push({name:'building474.'+kind,accept:true,input:e.input});}
 for(const kind of ['class.link','class.move']){const e=kind==='class.link'?await F.scenario(kind,{legacy:true}):await F.mutation(kind,{legacy:true});out.push({name:'building474.legacy.'+kind,accept:true,input:e.input});}
 for(const kind of ['teacher','branch-manager','name','capacity','floor','creator','created-time','unknown-field','duplicate-room','duplicate-floor','identity','room-stop-linked','floor-stop-linked','unaudited-link','unrelated-class-field','closed-year','supervisor-floor']){
  const e=kind==='supervisor-floor'?await F.mutation('supervisor.create'):await F.scenario(['room-stop-linked','floor-stop-linked','unaudited-link','unrelated-class-field','closed-year'].includes(kind)?'class.link':'room.create',{legacy:kind==='unrelated-class-field'}),floor=e.d.schoolFloors[0],room=e.d.schoolRooms[0];
  if(kind==='teacher'){e.before.users[0].role='teacher';e.before.users[0].isFullAdmin=false;e.d.users[0]=F.clone(e.before.users[0]);}
  if(kind==='branch-manager'){Object.assign(e.before.users[0],{role:'manager',isFullAdmin:false,branchId:'BR-OTHER'});e.d.users[0]=F.clone(e.before.users[0]);}
  if(kind==='name')room.name='';if(kind==='capacity')room.capacity=0;if(kind==='floor')room.floorId='FOREIGN';if(kind==='creator')room.createdBy='OTHER';if(kind==='created-time')room.createdAt='invalid';if(kind==='unknown-field')room.permission='all';if(kind==='duplicate-room')e.d.schoolRooms.push({...room,id:'DUPLICATE'});if(kind==='duplicate-floor')e.d.schoolFloors.push({...floor,id:'DUPLICATE'});if(kind==='identity')room.id='';if(kind==='room-stop-linked')room.active=false;if(kind==='floor-stop-linked')floor.active=false;if(kind==='unaudited-link'){e.d.v12.academicStructureAudit292=[];e.d.v12.operationLedger=[];}if(kind==='unrelated-class-field')e.d.classes[0].name='FORGED';if(kind==='closed-year'){e.before.settings.closedYearIds=['Y1'];e.d.settings.closedYearIds=['Y1'];}if(kind==='supervisor-floor')e.d.floorAssignments[0].floorId='FOREIGN';
  out.push({name:'building474.reject.'+kind,accept:false,input:e.packet(e.before)});
 }
 const legacy=await F.legacyRooms();out.push({name:'building474.coalescedLegacyRooms',accept:true,input:legacy.input});
 for(const field of ['name','floorId']){const e=await F.legacyRooms();e.d.classes[1][field]=field==='name'?'FORGED':e.d.schoolFloors[0].id;out.push({name:'building474.reject.legacy.'+field,accept:false,input:e.packet(e.before)});}
 return out;
}
module.exports={cases,recoveryNames:['building474.floor.create','building474.room.create','building474.floor.update','building474.floor.deactivate','building474.floor.activate','building474.room.update','building474.room.deactivate','building474.room.activate','building474.legacy.class.link','building474.legacy.class.move','building474.supervisor.create','building474.class.noop','building474.coalescedLegacyRooms']};
