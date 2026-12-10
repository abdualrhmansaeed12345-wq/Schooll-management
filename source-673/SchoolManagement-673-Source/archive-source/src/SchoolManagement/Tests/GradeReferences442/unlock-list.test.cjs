'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),D=require('../../Resources/Raw/operation-delta250.js');
const source=fs.readFileSync(process.env.SCHOOL_UNLOCK442_SOURCE||path.join(root,'ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.Portal.cs'),'utf8');
const start=source.indexOf('// Read-only views synthesize empty lists.'),end=source.indexOf('var next = await rules.RunAsync("portal"',start);
assert(start>=0&&end>start,'production portal collection preparation is present');
const preparation=source.slice(start,end),paths=[...preparation.matchAll(/new\[\]\{((?:"[^"]+"(?:,)?)+)\}/g)].map(m=>JSON.parse('['+m[1]+']'));
assert(paths.length>10&&preparation.includes('!store.HasStoredPath361(path)'),'use actual production stored-path collection preparation');
function prepare(scope,stored){for(const p of paths){const parent=p.length===1?scope:scope.v12,key=p.at(-1);if(Array.isArray(parent?.[key])&&parent[key].length===0&&!stored.has(JSON.stringify(p)))delete parent[key];}return scope;}
const unlock=id=>({id,type:'grade',studentId:'S1',classId:'C1',subjectId:'SUB1',yearId:'Y1',term:'الفصل الأول',mode:'monthly',month:'2026-10',status:'pending',reason:'Synthetic correction request'});
test('first grade unlock carries its collection initializer and applies to an actually absent storage list',()=>{
 const persisted={v12:{}},scope=prepare({v12:{unlockRequests:[]}},new Set()),next=structuredClone(scope);next.v12.unlockRequests=[unlock('FIRST')];
 const changes=D.diff(scope,next);assert(changes.some(c=>c.ensureCollection===true&&JSON.stringify(c.path)==='["v12","unlockRequests"]'));
 const result=D.apply(persisted,changes);assert.deepEqual(result.v12.unlockRequests,[unlock('FIRST')]);
 assert.deepEqual(D.apply(result,changes),result,'reapplying the exact initializer and keyed insert has no duplicate effect');
 assert.deepEqual(persisted,{v12:{}},'the original storage image is not rewritten by the test');
});
test('an already stored empty unlock list stays present and accepts the first row without a false initializer',()=>{
 const persisted={v12:{unlockRequests:[]}},scope=prepare(structuredClone(persisted),new Set(['["v12","unlockRequests"]'])),next=structuredClone(scope);next.v12.unlockRequests.push(unlock('EXISTING-EMPTY'));
 const changes=D.diff(scope,next);assert(!changes.some(c=>c.ensureCollection));assert.deepEqual(D.apply(persisted,changes).v12.unlockRequests,[unlock('EXISTING-EMPTY')]);
});
test('an existing unlock request is preserved when another request is appended and replayed',()=>{
 const persisted={v12:{unlockRequests:[unlock('OLD')]}},scope=prepare(structuredClone(persisted),new Set(['["v12","unlockRequests"]'])),next=structuredClone(scope);next.v12.unlockRequests.push(unlock('NEW'));
 const changes=D.diff(scope,next),once=D.apply(persisted,changes);assert.equal(once.v12.unlockRequests.length,2);assert.deepEqual(once.v12.unlockRequests[0],unlock('OLD'));assert.deepEqual(D.apply(once,changes),once);
});
