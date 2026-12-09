'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const corePath = require.resolve('../../Resources/Raw/student-attachments292-core.js');
const core = require(corePath);
const actor = {id:'ADMIN', role:'admin', active:true};

test('WebView validates a large PDF while decoding only its signature', () => {
  let decoded = 0;
  const context = vm.createContext({atob(value) { decoded += value.length; return atob(value); }});
  vm.runInContext(fs.readFileSync(corePath,'utf8'),context);
  const bytes = Buffer.alloc(4 * 1024 * 1024);
  bytes.write('%PDF-');
  const file = {name:'test.pdf', data:'data:application/pdf;base64,' + bytes.toString('base64')};
  assert.equal(context.SchoolStudentAttachments292.validateFile({},file).size,bytes.length);
  assert.ok(decoded <= 20);
  assert.throws(() => context.SchoolStudentAttachments292.validateFile({}, {...file, data:file.data.slice(0,-9)+'!AAAAAAA='}));
  assert.throws(() => core.validateFile({}, {...file, size:10}));
});

test('DOCX validation finds split ZIP names and rejects a missing word directory', () => {
  const mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const db = {settings:{attachmentSettings292:{allowedMimes:[mime]}}};
  const bytes = Buffer.alloc(15000);
  bytes.set([80,75,3,4]);
  bytes.write('[Content_Types].xml',6140);
  const file = () => ({name:'test.docx',data:'data:'+mime+';base64,'+bytes.toString('base64')});
  assert.throws(() => core.validateFile(db,file()));
  bytes.write('word/',12286);
  assert.equal(core.validateFile(db,file()).size,bytes.length);
});

test('local domain imports and reviews 5000 synthetic attachments for 1000 students', () => {
  const students = Array.from({length:1000},(_,i)=>({id:i+1,studentNo:String(i+1)}));
  const db = {settings:{academicYearId:1},students};
  for (const type of ['birthCertificate','previousCertificate','transferLetter','registrationDocument','report']) {
    const names = students.map(p=>({name:p.studentNo+'.pdf'}));
    const planned = core.bulkPlan597(db,actor,names,type);
    for(let i=0;i<planned.length;i+=50) {
      const ids = planned.slice(i,i+50).map(item => {
        const data='data:application/pdf;base64,'+Buffer.from('%PDF-'+type+item.studentId).toString('base64');
        return core.bulkCreate597(db,actor,item,{name:item.name,data}).id;
      });
      core.reviewMany645(db,actor,ids,'approved','');
    }
  }
  assert.equal(db.studentAttachments292.length,5000);
  assert.equal(new Set(db.studentAttachments292.map(row=>row.id)).size,5000);
  assert.ok(db.studentAttachments292.every(row=>row.status==='approved'));
  assert.equal(db.v12.operationLedger.length,10000);
});
