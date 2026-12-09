'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),Q=require('../Sync445/year-fixture.cjs'),A=require('../../Resources/Raw/student-attachments292-core.js'),D=require('../../Resources/Raw/operation-delta250.js');
const db=Q.fixture({withTarget:false}),u=db.users[0],at='2026-10-29T12:00:00.000Z',reviewAt='2026-11-28T05:16:52.690Z';
db.guardians=[];A.init(db);
const pdf={name:'document.pdf',mime:'application/pdf',data:'data:application/pdf;base64,'+Buffer.from('%PDF-1.7\n% Synthetic document fixture\n%%EOF').toString('base64')},png={name:'photo.png',mime:'image/png',data:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR0sAAAAASUVORK5CYII='};
const ids=[];for(let i=0;i<2000;i++){
 const student={id:'S618-'+i,name:'Synthetic pupil '+i,classId:'C1',guardianId:'G618-'+i,active:true,status:'active'},guardian={id:student.guardianId,name:'Synthetic guardian '+i,active:true};
 const local={...db,students:[student],guardians:[guardian],studentAttachments292:[],v12:{...db.v12,operationLedger:[]}};
 for(const type of ['birthCertificate','guardianId','studentPhoto']){
  const row=A.create(local,u,{studentId:student.id,typeId:type},type==='studentPhoto'?png:pdf,at);if(row.status==='pending_review'&&ids.length<15)ids.push(row.id);
 }
 db.students.push(student);db.guardians.push(guardian);db.studentAttachments292.push(...local.studentAttachments292);db.v12.operationLedger.push(...local.v12.operationLedger);
}
assert.equal(db.studentAttachments292.length,6000);assert.equal(ids.length,15);
const after=structuredClone(db);for(const id of ids)A.review(after,u,id,'approved','',reviewAt);
const changes=D.diff(db,after),wire=D.apply(db,changes),input={before:db,after:wire,changes,actor:u,compactValidation350:true,operationId:'QA-618-REVIEW'};
const changed=structuredClone(wire);changed.v12.operationLedger.find(a=>a.kind==='studentAttachment292').reason='tampered';
const negative={...input,after:changed,changes:D.diff(db,changed)};
fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-attachment-review618',input,negative}));
console.log(JSON.stringify({students:2000,documents:6000,reviewed:ids.length,audits:db.v12.operationLedger.length,changes:changes.length,syntheticOnly:true}));
