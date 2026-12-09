'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),H=require('./harness510.cjs'),{legacyCore}=require('./repro510.cjs');
const copy=structuredClone,D=H.F.D,rules=H.F.nativeRules();
async function fixture({multiple=false,late=false}={}){
 const h=H.harness({copyStructure:false}),before=copy(h.known().database);await h.create();assert.equal(h.database.years.length,2);
 const created=copy(h.D.uploadSnapshot346(h.database)),C=h.w.SchoolAcademicStructure292Core,A=legacyCore(),classIds=[];
 if(late){const NativeDate=Date,stamp=Date.parse(h.database.years.find(row=>row.id===2).createdAt)+4*60*60*1000;h.context.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return stamp;}};}
 let previous='';for(let order=1;order<=(multiple?2:1);order++){
  const grade=C.saveGrade(h.database,h.w.currentUser,{yearId:2,studyTypeId:'primary',name:'Synthetic manual grade '+order,order,previousGradeLevelId:previous,passMark:50,maxFailedSubjects:0,status:'active'}),clazz=C.saveClass(h.database,h.w.currentUser,{gradeLevelId:grade.id,section:'A',gender:'mixed',capacity:30,status:'active'});
  A.setCurriculum(h.database,clazz.id,[{subjectId:'SUB1',weeklyPeriods:3}]);previous=grade.id;classIds.push(clazz.id);
 }
 return{before,created,after:copy(h.D.uploadSnapshot346(h.database)),classIds};
}
const base=fixture(),input=f=>({before:copy(f.before),after:copy(f.after),actor:copy(f.before.users[0]),changes:D.diff(f.before,f.after)}),validate=f=>rules.context.SchoolNativeApi337.validate({...input(f),compactValidation350:true});
const newClass=f=>f.after.classes.find(row=>String(row.yearId)==='2'),newGrade=f=>f.after.gradeLevels292.find(row=>String(row.yearId)==='2'),targetAudit=(row,entity)=>row.entity===entity&&String(row.after?.yearId)==='2';
function stripEvidence(f,entity){for(const table of ['academicStructureAudit292','operationLedger'])f.after.v12[table]=f.after.v12[table].filter(row=>!targetAudit(row,entity));}
function alterEvidence(f,entity,mutate){for(const table of ['academicStructureAudit292','operationLedger'])for(const row of f.after.v12[table])if(targetAudit(row,entity))mutate(row);}
test('legacy manual year and audited definitions replay without altering the immutable image',async()=>{const f=copy(await base),original=JSON.stringify(f),result=copy(validate(f));assert.equal(result.yearCreate388,true);assert.deepEqual(result.canonicalChanges350,[]);assert.equal(JSON.stringify(f),original);});
test('multiple manually created linked grades and classes retain their original audit order',async()=>{const f=await fixture({multiple:true});assert.doesNotThrow(()=>validate(f));});
test('definitions saved hours after the offline wizard retain their own valid audit clocks',async()=>{const f=await fixture({late:true});assert.doesNotThrow(()=>validate(f));});
test('manual private capture remains exact under the full final year comparison',async()=>{const f=copy(await base),x=input(f),plan=copy(rules.context.SchoolNativeYearCreate388.capture394(x));assert.equal(rules.context.SchoolNativeYearCreate388.verify394(x,plan),true);});
const bad=[
 ['both class audit and ledger missing',f=>stripEvidence(f,'classes')],
 ['both grade audit and ledger missing',f=>stripEvidence(f,'gradeLevels292')],
 ['all new definition evidence missing',f=>{stripEvidence(f,'classes');stripEvidence(f,'gradeLevels292');}],
 ['duplicate class creation audit and ledger',f=>{const a=copy(f.after.v12.academicStructureAudit292.find(row=>targetAudit(row,'classes')));a.id='DUPLICATE-MANUAL510';f.after.v12.academicStructureAudit292.push(a);f.after.v12.operationLedger.push({...copy(a),operationId:a.id,table:'classes',kind:'academicStructure292'});}],
 ['duplicate matching ledger',f=>f.after.v12.operationLedger.push(copy(f.after.v12.operationLedger.find(row=>targetAudit(row,'classes'))))],
 ['unrelated extra audit',f=>{const a=copy(f.after.v12.academicStructureAudit292.find(row=>targetAudit(row,'classes')));a.id='EXTRA-MANUAL510';a.recordId='MISSING-MANUAL510';f.after.v12.academicStructureAudit292.push(a);}],
 ['invalid ledger kind',f=>f.after.v12.operationLedger.find(row=>targetAudit(row,'classes')).kind='invalid'],
 ['class assigned to old year',f=>{Object.assign(newClass(f),{yearId:'1',academicYearId:'1'});alterEvidence(f,'classes',a=>Object.assign(a.after,{yearId:'1',academicYearId:'1'}));}],
 ['grade assigned to unknown year',f=>newGrade(f).yearId='UNKNOWN510'],
 ['unscoped new class',f=>{const row=newClass(f);delete row.yearId;delete row.academicYearId;}],
 ['forged definition actor',f=>alterEvidence(f,'classes',a=>a.userId='OTHER510')],
 ['invalid creation audit clock',f=>alterEvidence(f,'classes',a=>a.at='not-a-date')],
 ['creation audit with a nonempty prior image',f=>alterEvidence(f,'classes',a=>a.before={id:a.recordId})],
 ['class changed without matching audit',f=>newClass(f).capacity=31],
 ['grade changed without matching audit',f=>newGrade(f).passMark=51],
 ['unknown extra class field',f=>newClass(f).unknown510=true],
 ['historical class removed',f=>f.after.classes=f.after.classes.filter(row=>row.id!=='C1')],
 ['historical class renamed',f=>f.after.classes.find(row=>row.id==='C1').name='FORGED510'],
 ['historical grade changed',f=>f.after.grades[0].termExam++],
 ['financial debit changed',f=>f.after.v12.journalLines[0].debit++],
 ['account password changed',f=>f.after.users[0].passwordHash='FORGED510'],
 ['unknown curriculum subject',f=>f.after.classCurricula.find(row=>String(row.yearId)==='2').subjectId='UNKNOWN510'],
 ['curriculum capacity overflow',f=>f.after.classCurricula.find(row=>String(row.yearId)==='2').weeklyPeriods=60],
];
for(const [name,mutate]of bad)test('manual combined year rejects '+name,async()=>{const f=copy(await base);mutate(f);assert.throws(()=>validate(f));});
