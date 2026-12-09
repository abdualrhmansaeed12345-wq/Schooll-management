'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),Q=require('../Sync445/year-fixture.cjs'),UI=require('../Sync445/year-creation-ui-fixture.cjs'),A=require('../../Resources/Raw/academic-structure292-core.js'),D=require('../../Resources/Raw/operation-delta250.js'),copy=x=>JSON.parse(JSON.stringify(x));
const native=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8'),names=Array.from(native.match(/_sources = new\[\] \{([\s\S]*?)\}\s*\.Select/)[1].matchAll(/"([^"]+)"/g),m=>m[1]);
function runtime(){const w=vm.createContext({structuredClone:copy,queueMicrotask:()=>{}});w.window=w;w.globalThis=w;for(const name of names){const raw=path.join(root,'Resources/Raw',name+'.js'),file=fs.existsSync(raw)?raw:path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js');vm.runInContext(fs.readFileSync(file,'utf8'),w,{filename:name+'.js'});}return w;}
async function fixture({manual=false}={}){const seed=Q.fixture({withTarget:false});for(const c of seed.classes)Object.assign(c,{section:'أ',gender:'boys'});seed.classes.push({...copy(seed.classes[1]),id:'UNUSED-MIXED',gender:'mixed',name:'Synthetic unused mixed'});A.init(seed);const before=(await UI.prepare(seed)).after,local=copy(before);A.deleteDefinition306(local,local.users[0],'classes','UNUSED-MIXED','Synthetic unused section removal');const after=(await UI.create(local,{copyStructure449:!manual})).after,changes=D.diff(before,after);return{before,after,changes,actor:copy(before.users[0]),compactYearCreation389:true,compactValidation350:true};}
function validate(x){return runtime().SchoolNativeApi337.validate(copy(x));}
let original,manual;
test.before(async()=>{original=await fixture();manual=await fixture({manual:true});});
test('actual wizard combined archive and copied year passes trusted replay',()=>assert.doesNotThrow(()=>validate(original)));
test('actual wizard combined archive and manual year passes trusted replay',()=>assert.doesNotThrow(()=>validate(manual)));
test('prelude derives only original archive flags and matching audit mirrors',()=>{const w=runtime(),x=copy(original),frozen=JSON.stringify(x),p=w.SchoolNativeApi337.yearDefinitionPrelude453(x);assert.equal(p.archivedClasses350.join(','),'UNUSED-MIXED');assert.equal(p.changes.filter(c=>c.path[0]==='classes').length,7);assert.equal(p.changes.filter(c=>c.path[1]==='academicStructureAudit292').length,2);assert.ok(p.changes.every(c=>c.path[0]==='classes'||c.path[0]==='v12'&&['academicStructureAudit292','operationLedger'].includes(c.path[1])));assert.equal(JSON.stringify(x),frozen);});
test('cohort evidence sees the verified removal and retains exact original hash',()=>{const x=copy(original),frozen=JSON.stringify(x),hash=crypto.createHash('sha256').update(frozen).digest('hex'),w=runtime(),p=w.SchoolNativeApi337.yearDefinitionPrelude453(x),before=D.apply(x.before,copy(p.changes)),target=x.after.years.find(y=>y.id===2),ids=before.students.map(s=>s.id),e=w.SchoolNativeApi337.yearEvidence389({before,target,sourceYearId:1,cohort:ids,autoStudents:ids});assert.ok(e.outcomes.every(r=>r.nextClassId==='C2'));assert.equal(crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex'),hash);});
test('genuine remaining next-section ambiguity still rejects',()=>{const x=copy(original);x.before.classes.push({...copy(x.before.classes[1]),id:'OTHER-REAL',gender:'boys'});assert.throws(()=>validate(x),/أكثر من شعبة/);});
for(const [name,alter]of [
 ['missing archive audit',x=>{x.changes=x.changes.filter(c=>!(c.path[1]==='academicStructureAudit292'&&c.after?.action==='archiveClass'));}],
 ['missing exact ledger mirror',x=>{x.changes=x.changes.filter(c=>!(c.path[1]==='operationLedger'&&c.after?.action==='archiveClass'));}],
 ['wrong audit actor',x=>{for(const c of x.changes)if(c.after?.action==='archiveClass')c.after.userId='OTHER';}],
 ['archive occupied section',x=>{x.before.enrollments[0].classId='UNUSED-MIXED';}],
 ['archive closed source year',x=>{x.before.years[0].closed=true;}],
 ['unaudited class capacity change',x=>{x.changes.push({path:['classes',{id:'UNUSED-MIXED'},'capacity'],beforeExists:true,before:x.before.classes.find(c=>c.id==='UNUSED-MIXED').capacity,afterExists:true,after:999});}],
 ['historical mark changed',x=>{x.after.grades[0].termExam=0;}],
 ['historical snapshot changed',x=>{x.after.yearSnapshots[0].classes[0].name='Forged snapshot';}],
 ['financial body changed',x=>{x.after.invoices[0].total=1;}],
 ['archive body overwritten',x=>{const c=x.changes.find(c=>c.path[0]==='classes'&&c.path.at(-1)==='active');c.after=true;}]
])test(name+' remains rejected',()=>{const x=copy(original);alter(x);assert.throws(()=>validate(x));});
module.exports={fixture,runtime};
