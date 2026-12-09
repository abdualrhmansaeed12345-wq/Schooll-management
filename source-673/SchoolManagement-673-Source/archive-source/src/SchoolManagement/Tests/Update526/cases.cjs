'use strict';
const Q=require('../Sync445/year-fixture.cjs'),A=require('../../Resources/Raw/academic-structure292-core.js'),G=require('../../Resources/Raw/release257-gender.js'),D=require('../../Resources/Raw/operation-delta250.js');
function fixture(){const d=Q.fixture();A.init(d);return d;}
function packet(name,b,a,accepted=true){return{name:'repair526.'+name,accepted,verifyTables:['students','enrollments','v12.operationLedger','classes','gradeLevels292'],input:{before:structuredClone(b),after:structuredClone(a),actor:structuredClone(b.users[0]),changes:D.diff(b,a),compactValidation350:true}};}
function cases(){const out=[];
 const b=fixture();b.settings.schoolProfile={educationGender:'mixed',educationLayout306:'classes'};b.v12.schoolProfile={...b.settings.schoolProfile};b.classes[0].gender='boys';b.classes.push({...b.classes[0],id:'GIRLS526',gender:'girls',name:'الأول الابتدائي - بنات - أ'});b.students[0].gender='male';b.enrollments.push({id:'HIST526',studentId:'S1',yearId:'OLD526',classId:'OLD-CLASS526',status:'passed',active:false});const a=structuredClone(b);
 G.correctStudent526(a,a.users[0],{studentId:'S1',gender:'female',classId:'GIRLS526',reason:'Synthetic audited gender and enrollment correction526',id:'SG526-HTTP-000001',at:'2026-11-18T06:00:00.000Z'});out.push(packet('gender-and-enrollment',b,a));
 for(const [name,mutate]of [['forged-student-name',d=>d.students[0].name='Forged526'],['historical-enrollment-rewrite',d=>d.enrollments.at(-1).classId='GIRLS526'],['forged-audit-actor',d=>d.v12.operationLedger.at(-1).userId='FORGED526'],['forged-before-image',d=>d.v12.operationLedger.at(-1).before.student.gender='female']]){const bad=structuredClone(a);mutate(bad);out.push(packet(name,b,bad,false));}
 const y=fixture();Q.C.cloneYearStructure(y,y.years[0],y.years[1],y.users[0]);y.settings.academicYearId=2;y.years[1].active=true;A.init(y);const normalized=structuredClone(y);for(const key of ['classes','gradeLevels292'])for(const r of normalized[key])if(String(r.yearId)==='2'){r.yearId=2;r.academicYearId=2;}out.push(packet('old-year-alias-payload',y,normalized));
 for(const [name,mutate]of [['forged-grade-name',r=>r.name='Forged grade526'],['forged-pass-mark',r=>r.passMark=1],['forged-year',r=>r.yearId=1]]){const bad=structuredClone(normalized);mutate(bad.gradeLevels292.find(r=>String(r.yearId)==='2'));out.push(packet(name,y,bad,false));}
 return out;
}
module.exports={cases};if(require.main===module)require('node:fs').writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases:cases()},null,2));
