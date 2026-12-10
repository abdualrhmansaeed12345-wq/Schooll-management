'use strict';
// Current synthetic domain cases, independent of unavailable historical archives.
const path=require('node:path'),fs=require('node:fs');
const F=require('../Regression451/backend-fixtures.cjs');
const M=require('../Sync445/financial-management-fixture.cjs');
const B=require('../BuildingSync474/fixtures.cjs');
const A=require('../ActivitiesSync475/fixtures.cjs');
const D=require('../../Resources/Raw/operation-delta250.js');
const {nativeRules}=require('../StaffSync509/fixture.cjs');
const copy=structuredClone;
function currentSchool(){
 const d=F.base();d.settings.schoolCode='SCH-SYNTHETIC510';d.v12.tenant={schoolId:d.settings.schoolCode};
 d.staff.push({id:'TEACHER1',name:'Synthetic assigned teacher510',type:'معلم',active:true});
 d.staffYears=d.staff.map(s=>({id:'ROSTER510-'+s.id,staffId:s.id,yearId:'Y1',active:true}));
 d.classes.forEach((c,i)=>Object.assign(c,{gradeOrder:i+1,section:'A',capacity:30}));
 return d;
}
async function cases(){
 const rows=[];
 const add=(name,input,accepted=true)=>rows.push({name,accepted,input:{...copy(input),changes:copy(input.changes||D.diff(input.before,input.after)),compactValidation350:true}});
 for(const name of Object.keys(F.actions))add('administration '+name,F.fixture(name));
 for(const name of Object.keys(M.actions))add('finance '+name,M.fixture(name));
 add('finance invoice receipt',F.receiptFixture().input);
 add('finance bulk settlement',F.bulkSettlementFixture().input);
 for(const name of ['floor.create','room.create','class.link']){const e=await B.scenario(name,{database:currentSchool()});add('building '+name,e.input);}
 for(const name of ['floor.update','floor.deactivate','floor.activate','room.update','room.deactivate','room.activate','class.move','supervisor.create','class.noop']){const e=await B.mutation(name,{database:currentSchool()});add('building '+name,e.input);}
 for(const name of ['radio','radio.participants','radio.segment','assembly','assembly.school','radio.edit','assembly.edit','radio.delete','assembly.delete']){const e=await A.scenario(name,{database:currentSchool()});add('activity '+name,e.input);}
 const tamper=(label,good,change)=>{const x=copy(rows.find(r=>r.name===good).input);change(x.after);x.changes=D.diff(x.before,x.after);add(label,x,false);};
 tamper('reject invalid room capacity','building room.create',d=>d.schoolRooms[0].capacity=0);
 tamper('reject unknown room floor','building room.create',d=>d.schoolRooms[0].floorId='FOREIGN510');
 tamper('reject activity time','activity radio',d=>d.radioPrograms[0].end='06:00');
 tamper('reject activity staff','activity radio',d=>d.radioPrograms[0].staffId='FOREIGN510');
 tamper('reject financial imbalance','finance invoice receipt',d=>d.v12.journalLines.at(-1).debit=Number(d.v12.journalLines.at(-1).debit||0)+1);
 return rows;
}
async function main(){
 const rows=await cases(),rules=nativeRules(),failures=[];
 for(const row of rows){let accepted=false,error='';try{rules.context.SchoolNativeApi337.validate(copy(row.input));accepted=true;}catch(e){error=e.message;}
  if(accepted!==row.accepted)failures.push({name:row.name,expected:row.accepted,accepted,error});
 }
 const report={format:'synthetic-domain-audit510',syntheticOnly:true,cases:rows,preflight:{checks:rows.length,failures}};
 if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]),JSON.stringify(report));
 process.stdout.write(JSON.stringify({cases:rows.length,failures},null,2)+'\n');
 if(failures.length)process.exitCode=1;
}
module.exports={cases,currentSchool};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
