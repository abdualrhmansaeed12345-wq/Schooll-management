'use strict';
// Deterministic synthetic inputs; no school data, credentials or environment state.
// Standalone CLI: node Tests/StaffSync509/cases509.cjs [output.json]
const OriginalDate=global.Date,originalRandom=Math.random;
let seed509=509;
Math.random=()=>{seed509=(Math.imul(seed509,1664525)+1013904223)>>>0;return seed509/4294967296;};
global.Date=class extends OriginalDate{
 constructor(...args){super(...(args.length?args:['2026-11-11T00:00:00.000Z']));}
 static now(){return 1794355200000;}
};
try{
const {fixture,D}=require('./fixture.cjs'),cases=[];
function add(name,accepted,options,patch,mirrorField){const before=fixture(options),after=structuredClone(before);patch(after,before);cases.push({name,accepted,mirrorField,input:{before,after,actor:structuredClone(before.users[0]),changes:D.diff(before,after),compactValidation350:true}});}
for(const [name,field,value]of [['name','name','Synthetic corrected teacher'],['phone','phone','000001'],['job','jobTitle','Synthetic corrected job'],['qualification','qualification','Synthetic corrected qualification'],['salary','salary',1100],['employee number','employeeNo','SYNTHETIC509B']])add('profile '+name,true,{legacyAssignment:true},d=>{d.staff[0][field]=value;},field);
add('legacy omitted defaults',true,{legacyAssignment:true,legacyDefaults:true},d=>Object.assign(d.staff[0],{active:true,type:'معلم',name:'Synthetic revised defaulted teacher'}),'name');
add('unchanged legacy assignment',true,{legacyAssignment:true},()=>{});
for(const [name,patch]of [['deactivation',d=>d.staff[0].active=false],['teacher type change',d=>d.staff[0].type='سائق'],['delete staff',d=>d.staff=[]],['mark deleted',d=>d.staff[0].deletedAt='2026-11-11T00:00:00Z'],['invalid assignment',d=>d.classSubjects[0].weeklyPeriods=0],['financial tampering',d=>d.v12.journalLines[0].debit=Number(d.v12.journalLines[0].debit||0)+1]])add(name,false,{},patch);
const output=JSON.stringify({format:'synthetic-staff-native509',syntheticOnly:true,cases});
if(process.argv[2])require('node:fs').writeFileSync(process.argv[2],output,'utf8');else process.stdout.write(output);

}finally{global.Date=OriginalDate;Math.random=originalRandom;}
