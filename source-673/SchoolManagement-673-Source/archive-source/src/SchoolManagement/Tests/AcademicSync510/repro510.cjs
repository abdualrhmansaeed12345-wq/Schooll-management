'use strict';
// Synthetic reproduction from the actual year wizard and exact legacy editor.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),H=require('./harness510.cjs'),F=require('../StaffSync509/fixture.cjs');
function legacyCore(){
 const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'legacy-academic509.fixture.json'),'utf8'));
 if(fixture.format!=='production-legacy-curriculum509'||crypto.createHash('sha256').update(fixture.source).digest('hex')!==fixture.sha256)throw Error('Legacy source fixture changed');
 let source=fs.readFileSync(path.join(root,'Resources/Raw/academic-core.js'),'utf8');const start=source.indexOf('function setCurriculum('),end=source.indexOf('function assign(',start);source=source.slice(0,start)+fixture.source+source.slice(end);
 const context=vm.createContext({});context.window=context;vm.runInContext(source,context);return context.SchoolAcademicCore;
}
async function fixture({legacy=true,copyStructure449=true,increment=1}={}){
 const h=H.harness({copyStructure:copyStructure449}),before=H.copy(h.known().database);await h.create();const created=h.D.uploadSnapshot346(h.database),after=structuredClone(created),A=legacy?legacyCore():require('../../Resources/Raw/academic-core.js'),classId=A.classes(after)[0]?.id;
 if(classId!=null)A.setCurriculum(after,classId,A.curriculum(after,classId).map(row=>({subjectId:row.subjectId,weeklyPeriods:row.weeklyPeriods+increment})));
 return{before,created,after,classId,changes:F.D.diff(before,after),syntheticOnly:true};
}
module.exports={fixture,legacyCore};
if(require.main===module)fixture().then(({before,created,after})=>{const native=F.nativeRules();for(const[name,a,b]of [['creation',before,created],['creation_then_curriculum',before,after],['curriculum_after_creation_ack',created,after]])try{native.validate(a,b);console.log(name+': accepted');}catch(error){console.log(name+': '+error.message);}}).catch(error=>{console.error(error);process.exitCode=1;});
