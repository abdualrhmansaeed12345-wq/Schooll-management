'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const Q=require('../Sync445/year-fixture.cjs'),D=require('../../Resources/Raw/operation-delta250.js'),A=require('../../Resources/Raw/student-attachments292-core.js');
const db=Q.fixture({withTarget:false}),admin=db.users[0];
db.settings.schoolCode=db.v12.tenant.schoolId='SCH-REGISTRATION510-CURRENT-000';admin.username='registrationadmin510';
const child=db.students.find(s=>s.id==='S1'),other=db.students.find(s=>s.id==='S2');
child.studentNo='PHOTO598';child.guardianId='G598';other.studentNo='OTHER598';other.guardianId='G598-OTHER';
db.guardians=[{id:'G598',name:'Synthetic parent',active:true},{id:'G598-OTHER',name:'Other synthetic parent',active:true}];
db.users.push({id:'P598',username:'parentqa598',name:'Synthetic parent',role:'parent',guardianId:'G598',active:true},{id:'ST598',username:'studentqa598',name:'Synthetic student',role:'student',studentId:'S1',active:true});
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR0sAAAAASUVORK5CYII=';
const jpeg='data:image/jpeg;base64,/9j/AA==';
A.init(db);
const otherPhoto=A.bulkPlan597(db,admin,[{name:'OTHER598.jpg'}],'studentPhoto')[0];
A.bulkCreate597(db,admin,otherPhoto,{name:'OTHER598.jpg',mime:'image/jpeg',data:jpeg});
const documents=process.env.FAMILY_DOCUMENT701==='1';
function doc(student,type,privateFile,approve){
  const name=student.studentNo+'.png', item=A.bulkPlan597(db,admin,[{name}],type)[0];assert(!item.error,item.error);
  const row=A.bulkCreate597(db,admin,item,{name,mime:'image/png',data:png},privateFile);
  if(approve&&row.status!=='approved')A.review(db,admin,row.id,'approved','');
  return row.id;
}
const hidden=documents?[doc(other,'birthCertificate',false,true),doc(child,'previousCertificate',true,true),doc(child,'passport',false,false)]:[];
const shared=documents?doc(child,'birthCertificate',false,true):'';
const before=structuredClone(db);
const item=A.bulkPlan597(db,admin,[{name:'PHOTO598.png'}],'studentPhoto')[0];assert(!item.error,item.error);
const saved=A.bulkCreate597(db,admin,item,{name:'PHOTO598.png',mime:'image/png',data:png});assert.equal(saved.status,'approved');
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases:[{name:'photo598.bulk_import_family_projection',accepted:true,input:{before,after:db,actor:admin,changes:D.diff(before,db)},profilePhoto598:true,sharedFile701:shared,hidden701:hidden,expectedPhoto598:png,verifyTables:[['students']]}]}));
