'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),Q=require('../Sync445/year-fixture.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),C=require('../../Resources/Raw/student-management292-core.js');
global.SchoolWorkspaceCore={admin:u=>u?.isFullAdmin===true};
const cases=[];
for(const kind of ['create','update','duplicate','rebind','delete']){
 const before=Q.fixture({withTarget:false}),admin=before.users[0],schoolId='SCH-REGISTRATION510-CURRENT-'+String(cases.length).padStart(3,'0');
 before.settings.schoolCode=before.v12.tenant.schoolId=schoolId;admin.username='registrationadmin510';C.ensure(before,admin);
 if(kind!=='create')C.saveHealth(before,admin,'S1',{bloodType:'A+',allergies:'synthetic QA'},'');
 const after=structuredClone(before),actor=after.users[0];
 if(kind==='create'||kind==='update')C.saveHealth(after,actor,'S1',{medicalNotes:'synthetic test only'},after.studentHealth292[0]?.updatedAt||'');
 if(kind==='duplicate')after.studentHealth292.push({...after.studentHealth292[0],id:'HEALTH-QA-DUP'});
 if(kind==='rebind')after.studentHealth292[0].studentId='S2';
 if(kind==='delete')after.studentHealth292=[];
 const changes=D.diff(before,after);assert(changes.length>0);
 cases.push({name:'health611.'+kind,accepted:kind==='create'||kind==='update',input:{before,after,actor:admin,changes},verifyTables:[['studentHealth292'],['students'],['enrollments'],['invoices'],['payments']]});
}
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases}));
