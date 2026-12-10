'use strict';
const fs=require('fs'),assert=require('node:assert/strict'),B=require('../../Resources/Raw/local-baseline428.js');
const src=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
assert.equal(src.settings.schoolCode,'SCH-BACKUPAB');
const records=Array.from({length:3500},(_,i)=>({id:'SYNTHETIC-DOC579-'+i,fileData:'A'.repeat(1500)+i,
 notes:'عربي😀', status:'active', stamp:'2026-11-26', fields:[i,1e-7,1e-6,1e20,1e21,0.000123,5e-324,-1.25,0,true,null,{a:'x',b:'y'}]}));
src.studentDocuments=[{id:'SYNTHETIC-PHOTO578',fileData:'عربي😀'.repeat(1000)+'A'.repeat(700000)},...records];
src.settings.officeBaseline={studentDocuments:[{id:'SYNTHETIC-PHOTO578',fileData:'earlier'},...records.slice(0,20)],invoices:structuredClone(src.invoices)};
src.settings.officeBaseline.invoices[0].paid=20;
// Outer pack is applied after office pack; exercise both independent formats.
const officePacked=B.pack(src,{officeBaseline447:true});
const baseline=structuredClone(officePacked);
baseline.invoices[0].paid=20;baseline.studentDocuments[100].notes='old';
baseline.studentDocuments.pop();baseline.studentDocuments[300]={id:'old-record',fileData:'prior'};
baseline.extra579={unicode:'عربي😀',oldOnly:true,integer:9007199254740991};
const packed=B.pack({...officePacked,_localSync302:{baseDatabase:baseline}});
assert.ok(packed._localSync302.basePatch428);assert.ok(packed.settings.officeBaselinePatch447);
const restored=B.restore(packed);
assert.equal(restored._localSync302.baseDatabase.invoices[0].paid,20);
assert.equal(restored.settings.officeBaseline.invoices[0].paid,20);
const json=JSON.stringify(packed);
assert.ok(Buffer.byteLength(json)>6*1024*1024&&Buffer.byteLength(json)<24*1024*1024);
console.log('ACTUAL LARGE PACKED FIXTURE',Buffer.byteLength(json),'records',records.length);
fs.writeFileSync(process.argv[3],json);
packed._localSync302.basePatch428.base='0000000000000000';
assert.throws(()=>B.restore(packed));
fs.writeFileSync(process.argv[4],JSON.stringify(packed));
