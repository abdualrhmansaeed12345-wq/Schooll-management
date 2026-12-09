'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/admin-auto-sync.js'),'utf8');
const start=source.indexOf('function syncAttachmentCounts635('),end=source.indexOf('function syncIndicatorState328()',start);
assert(start>=0&&end>start);
const count=vm.runInNewContext(source.slice(start,end)+';syncAttachmentCounts635');
test('attachment counter deduplicates fragments and separates rejected and acknowledged records',()=>{
 const change=id=>({path:['studentAttachments292',{id},'status']});
 const j={operations:[{operationId:'P1',status:'Pending'},{operationId:'P2',status:'Pending'},{operationId:'R',status:'Rejected'},{operationId:'A',status:'Acknowledged'},{operationId:'S',status:'Skipped'}],groups:[
 {operationIds:['P1','P2'],changes:[change('a'),change('a'),change('b'),{path:['students',{id:'c'}]}]},
 {operationIds:['R'],changes:[change('b'),change('d')]},
 {operationIds:['A'],completed:true,changes:[change('e')]},
 {operationIds:['S'],changes:[change('f')]}]};
 const before=JSON.stringify(j);assert.deepEqual({...count(j)},{pending:1,review:2});assert.equal(JSON.stringify(j),before);
});
test('empty journal is safe',()=>assert.deepEqual({...count({})},{pending:0,review:0}));
