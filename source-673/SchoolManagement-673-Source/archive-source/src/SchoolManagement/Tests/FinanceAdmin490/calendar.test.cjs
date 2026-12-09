'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const F=require('./fixtures.cjs'),B=require('../../Resources/Raw/operation-batch305.js'),D=require('../../Resources/Raw/operation-delta250.js');
const root=path.resolve(__dirname,'../..'),copy=F.copy;
function replay(fixture,size=200){
 const {before,after,ctx,changes}=fixture,original=JSON.stringify(changes),whole=F.validate(ctx,before,after,'whole490');
 assert.equal(whole.accepted,true,whole.error);
 let current=copy(before);const groups=B.batches(changes,after,size);
 assert.equal(groups.flat().length,changes.length,'Every original change occurs once');
 assert.equal(new Set(groups.flat()).size,changes.length,'No original delta is duplicated');
 for(let i=0;i<groups.length;i++){
  const next=D.apply(current,groups[i]),out=F.validate(ctx,current,next,'part490-'+i);
  assert.equal(out.accepted,true,'Planner group '+i+' ('+groups[i].length+'): '+out.error);current=next;
 }
 // The established delta contract excludes row updatedAt clocks; term audit clocks remain transmitted.
 assert(D.equal(current,D.apply(before,changes)),'Sequential groups reproduce every transmitted field exactly');
 assert.equal(D.diff(current,after).length,0,'No saved business change remains unsynchronized');
 assert.equal(JSON.stringify(changes),original,'Planner preserves original delta bytes');
 return groups;
}
function ack(database){
 const w={db:database,currentUser:database.users[0],crypto:crypto.webcrypto,SchoolDelta250:D,SchoolOperationBatch305:B,SchoolSyncProfileCore:{config:()=>({endpoint:'https://school490.invalid/api/sync',schoolId:'SCH-QACAL49',token:'SYNTHETIC490'}),schoolValid:()=>true},localStorage:{getItem:()=>null,setItem(){}}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'Resources/Raw/sync-ack317.js'),'utf8'),{window:w,TextEncoder,TextDecoder,Uint8Array,setTimeout,clearTimeout});
 return w.SchoolSyncAck317;
}
test('calendar survives 200-change boundary after 199 unrelated offline edits',async()=>{
 const f=await F.calendar(199);assert.equal(f.saveCount,1);const groups=replay(f);
 const calendar=groups.find(g=>g.some(c=>c.path[0]==='lessonPeriods'));assert(calendar);
 assert(!calendar.some(c=>c.path[0]==='users'),'Independent users are not coupled to the calendar receipt');
 assert(groups.some(g=>g.some(c=>c.path[0]==='users')));
});
for(const count of [0,189,200,399])test('calendar mirrors remain coherent with '+count+' preceding administrator edits',async()=>{replay(await F.calendar(count));});
test('calendar groups retain both term dates and their matching append-only audit mirrors',async()=>{
 const f=await F.calendar(199,{values:{term1End:'2026-12-30',term2Start:'2027-01-02'}}),groups=replay(f),g=groups.find(x=>x.some(c=>c.path[0]==='lessonPeriods'));
 for(const table of ['terms','v12.academicStructureAudit292','v12.operationLedger','v6AuditLog'])assert(g.some(c=>c.path.filter(p=>typeof p==='string').slice(0,table.split('.').length).join('.')===table),table+' remains with calendar');
});
test('changing all duration aliases, break and start reaches the validator as one coherent action',async()=>{
 replay(await F.calendar(205,{values:{dayStart:'08:10',lessonsPerDay:7,weeklyPeriods:35,lessonMinutes:35,breakAfter:3,breakMinutes:15,maxSubjectPerDay:3}}));
});
test('semantic calendar action survives a smaller transport batch budget',async()=>{
 const f=await F.calendar(5,{values:{dayStart:'08:00',lessonMinutes:30}});const groups=replay(f,2);assert(groups.some(g=>g.length>2),'Logical transaction is not split at an arbitrary count');
});
test('two calendar saves coalesced offline retain both audits and the final valid image',async()=>{
 const first=await F.calendar(0,{values:{term1End:'2026-12-30',term2Start:'2027-01-02'}});
 const next=await F.calendar(0,{database:first.after,values:{lessonsPerDay:5,weeklyPeriods:25,dayStart:'08:00',term1End:'2026-12-29',term2Start:'2027-01-03'}});
 replay({...next,before:first.before,changes:copy(D.diff(first.before,next.after))});
});
test('invalid time mirror still fails unchanged authoritative validation',async()=>{
 const f=await F.calendar(199),bad=copy(f.after);bad.lessonPeriods[0].end='23:59';
 const changes=D.diff(f.before,bad),group=B.batches(changes,bad).find(g=>g.some(c=>c.path[0]==='lessonPeriods')),before=JSON.stringify(f.before);
 const invalid=F.validate(f.ctx,f.before,D.apply(f.before,group),'invalid490');
 assert.equal(invalid.accepted,false);assert.match(invalid.error,/الحصص|مدة|تقويم/);assert.equal(JSON.stringify(f.before),before,'Validation does not change caller-owned saved data');
});
test('actual ACK journal persists immutable calendar originals and dependencies across reopen',async()=>{
 const f=await F.calendar(199,{values:{dayStart:'08:00',lessonMinutes:30}}),A=ack(f.after),j=await A.createJournal('https://school490.invalid/api/sync',{schoolId:'SCH-QACAL49',token:'SYNTHETIC490'}, {database:f.before,revision:7},f.after);
 assert(j.operations.length>0);const originals=j.operations.map(A.wireOperation),restored=JSON.parse(JSON.stringify(j));
 assert.equal(JSON.stringify(restored.operations.map(A.wireOperation)),JSON.stringify(originals),'Reopened wire originals retain identical JSON bytes across VM realms');
 assert.equal(new Set(originals.map(o=>o.operationId)).size,originals.length);
 for(const o of originals)assert.equal(crypto.createHash('sha256').update(o.payloadJson).digest('hex'),o.payloadHash);
 const calendar=j.groups.find(g=>(g.changes||[]).some(c=>c.path[0]==='lessonPeriods'));
 assert(calendar,'Calendar is represented by a real ACK logical group');
 assert(!(calendar.changes||[]).some(c=>c.path[0]==='users'));
});
