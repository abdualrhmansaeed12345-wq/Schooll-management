'use strict';
// Actual wizard, exact editor and transport planner; synthetic school data only.
const fs=require('node:fs'),crypto=require('node:crypto'),H=require('./harness510.cjs'),{legacyCore}=require('./repro510.cjs');
async function generate(){
 const cases=[],password='Synthetic508Password9',salt='synthetic-salt-508-only';
 async function seed(index,{manual=false,prior=false}={}){
  const data=H.Q.fixture({withTarget:false});data.settings.schoolCode='SCH-ACADEMIC510-'+String(index).padStart(3,'0');Object.assign(data.users[0],{username:'academicadmin510',passwordSalt:salt,passwordHash:'PBKDF2-SHA256$100000$'+crypto.pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex'),passwordAlgorithm:'pbkdf2-sha256',mustChangePassword:false,passwordChangedAt:'2026-11-01T00:00:00Z'});
  const h=H.harness({database:data,copyStructure:!manual});h.setKnown({...h.known(),revision:0});const before=H.copy(h.known().database);
  if(prior)h.C.setCurriculum(h.database,'C1',[{subjectId:'SUB1',weeklyPeriods:2}]);
  await h.create();if(h.database.years.length!==2)throw Error('Synthetic actual wizard failed: '+JSON.stringify(h.messages));return{h,before,created:h.D.uploadSnapshot346(h.database)};
 }
 function groups(h,journal,name){return journal.groups.map((group,index)=>({name:name+' '+index,operations:group.operationIds.map(id=>H.copy(h.A.wireOperation(journal.operations.find(op=>op.operationId===id)))),accepted:true}));}
 async function journal(h,before,after,name){const cfg=h.w.SchoolSyncProfileCore.config(h.database),j=await h.A.createJournal(cfg.endpoint,{schoolId:cfg.schoolId,deviceId:h.w.__schoolNativeInstallationId},{database:before,revision:0},after);return groups(h,j,name);}
 for(const [name,options]of [['copied year then curriculum offline',{}],['manual year then class and curriculum offline',{manual:true}],['unsent prior curriculum then year and curriculum',{prior:true}]]){
  const {h,before,created}=await seed(cases.length,options),stages=groups(h,h.database._localSyncAck317,'creation');let cid;
  if(options.manual){const core=h.w.SchoolAcademicStructure292Core,grade=core.saveGrade(h.database,h.w.currentUser,{yearId:2,studyTypeId:'primary',name:'Synthetic grade510',order:1,passMark:50,maxFailedSubjects:0,status:'active'}),clazz=core.saveClass(h.database,h.w.currentUser,{gradeLevelId:grade.id,section:'A',gender:'mixed',capacity:30,status:'active'});cid=clazz.id;h.C.setCurriculum(h.database,cid,[{subjectId:'SUB1',weeklyPeriods:3}]);}
  else{cid=h.C.classes(h.database)[0].id;h.C.setCurriculum(h.database,cid,h.C.curriculum(h.database,cid).map(row=>({subjectId:row.subjectId,weeklyPeriods:row.weeklyPeriods+1})));}
  const after=h.D.uploadSnapshot346(h.database);stages.push(...await journal(h,created,after,'curriculum'));cases.push({name,before,stages,accepted:true,expectedCurricula:after.classCurricula,expectedYearCount:2});
 }
 const mutations=[
  ['legacy combined saved curriculum',null],
  ['reject zero periods',(after,row)=>row.weeklyPeriods=0],
  ['reject weekly capacity overflow',(after,row)=>row.weeklyPeriods=60],
  ['reject unknown subject',(after,row)=>row.subjectId='FOREIGN-SUBJECT510'],
  ['reject duplicate curriculum id',(after,row)=>after.classCurricula.push(H.copy(row))],
  ['reject old year curriculum',(after,row)=>after.classCurricula.find(item=>String(item.yearId)==='1').weeklyPeriods++],
  ['reject historical grade',(after,row)=>after.grades[0].termExam+=1],
  ['reject financial tampering',(after,row)=>after.v12.journalLines[0].debit+=1],
  ['reject false copy provenance',(after,row)=>row.copiedFromCurriculumId='FORGED510']
 ];
 for(const[name,mutate]of mutations){const {h,before,created}=await seed(cases.length),after=H.copy(created),A=legacyCore(),cid=A.classes(after)[0].id;A.setCurriculum(after,cid,A.curriculum(after,cid).map(row=>({subjectId:row.subjectId,weeklyPeriods:row.weeklyPeriods+1})));const row=after.classCurricula.find(item=>String(item.classId)===String(cid)&&String(item.yearId)==='2');mutate?.(after,row);const batch=h.w.SchoolOperationBatch305;if(mutate)h.w.SchoolOperationBatch305={batches:changes=>[changes]};let stages;try{stages=await journal(h,before,after,'combined');}finally{h.w.SchoolOperationBatch305=batch;}if(stages.length!==1)throw Error('Combined year must remain one atomic group: '+name+' has '+stages.length);stages[0].accepted=!mutate;const result=!mutate?H.F.nativeRules().validate(before,after):null;cases.push({name,before,stages,accepted:!mutate,...(!mutate?{baselineRejected:'أثر إنشاء السنة لا يطابق المحرك المعتمد: classCurricula',expectedCurricula:result.database.classCurricula,expectedYearCount:2}: {})});}
 const manualMutations=[
  ['legacy manual combined saved curriculum',null],
  ['reject manual class audit and ledger omitted',after=>{for(const key of ['academicStructureAudit292','operationLedger'])after.v12[key]=after.v12[key].filter(row=>!(row.entity==='classes'&&String(row.after?.yearId)==='2'));}],
  ['reject manual grade audit and ledger omitted',after=>{for(const key of ['academicStructureAudit292','operationLedger'])after.v12[key]=after.v12[key].filter(row=>!(row.entity==='gradeLevels292'&&String(row.after?.yearId)==='2'));}],
  ['reject manual duplicate creation evidence',after=>{const a=H.copy(after.v12.academicStructureAudit292.find(row=>row.entity==='classes'&&String(row.after?.yearId)==='2'));a.id='DUPLICATE-MANUAL510';after.v12.academicStructureAudit292.push(a);after.v12.operationLedger.push({...H.copy(a),operationId:a.id,table:'classes',kind:'academicStructure292'});}],
  ['reject manual class without explicit year',after=>{const row=after.classes.find(row=>String(row.yearId)==='2');delete row.yearId;delete row.academicYearId;}],
  ['reject manual forged actor',after=>{for(const key of ['academicStructureAudit292','operationLedger'])for(const row of after.v12[key])if(row.entity==='classes'&&String(row.after?.yearId)==='2')row.userId='FORGED510';}],
  ['reject manual class without matching audit value',after=>after.classes.find(row=>String(row.yearId)==='2').capacity++],
  ['reject manual historical grade',after=>after.grades[0].termExam++]
 ];
 for(const[name,mutate]of manualMutations){
  const {h,before}=await seed(cases.length,{manual:true}),core=h.w.SchoolAcademicStructure292Core,grade=core.saveGrade(h.database,h.w.currentUser,{yearId:2,studyTypeId:'primary',name:'Synthetic manual grade510',order:1,passMark:50,maxFailedSubjects:0,status:'active'}),clazz=core.saveClass(h.database,h.w.currentUser,{gradeLevelId:grade.id,section:'A',gender:'mixed',capacity:30,status:'active'});
  legacyCore().setCurriculum(h.database,clazz.id,[{subjectId:'SUB1',weeklyPeriods:3}]);const after=h.D.uploadSnapshot346(h.database);mutate?.(after);const batch=h.w.SchoolOperationBatch305;if(mutate)h.w.SchoolOperationBatch305={batches:changes=>[changes]};let stages;try{stages=await journal(h,before,after,'manual combined');}finally{h.w.SchoolOperationBatch305=batch;}if(stages.length!==1)throw Error('Manual combined year must remain one atomic group');stages[0].accepted=!mutate;
  const result=!mutate?H.F.nativeRules().validate(before,after):null;cases.push({name,before,stages,accepted:!mutate,...(!mutate?{baselineRejected:'إنشاء السنة يتضمن تغييرًا خارج انتقالها المتحقق؛ لم تتغير الدرجات أو المستندات التاريخية. نطاق المقارنة: v12.operationLedger',expectedCurricula:result.database.classCurricula,expectedYearCount:2}: {})});
 }
 {
  const {h,created}=await seed(cases.length),before=H.copy(created);before.settings.closedYearIds=[...(before.settings.closedYearIds||[]),2];const after=H.copy(before),cid=h.C.classes(after)[0].id;h.C.setCurriculum(after,cid,h.C.curriculum(after,cid).map(row=>({subjectId:row.subjectId,weeklyPeriods:row.weeklyPeriods+1})));const stages=await journal(h,before,after,'closed curriculum');stages.forEach(stage=>stage.accepted=false);cases.push({name:'reject closed year curriculum',before,stages,accepted:false});
 }
 return{format:'synthetic-academic-native510',syntheticOnly:true,cases};
}
module.exports={generate};
if(require.main===module)generate().then(result=>{const text=JSON.stringify(result);if(process.argv[2])fs.writeFileSync(process.argv[2],text);else process.stdout.write(text);}).catch(error=>{console.error(error);process.exitCode=1;});
