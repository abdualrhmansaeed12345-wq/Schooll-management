'use strict';
// Ten consecutive years through shipped wizard, admission, grades, finance,
// closing and reopening engines. The adapter can persist each step over HTTP.
const path=require('node:path'),fs=require('node:fs'),Module=require('node:module'),assert=require('node:assert/strict');
const S=process.env.SCHOOL_REVIEW527_ROOT||path.resolve(__dirname,'../..');
const Q=require(path.join(S,'Tests/Sync445/year-fixture.cjs')),H=require(path.join(S,'Tests/Sync445/history-actions.cjs')),
 Fees=require(path.join(S,'Resources/Raw/fee-settings292-core.js')),D=require(path.join(S,'Resources/Raw/operation-delta250.js'));
const copy=structuredClone,same=(a,b)=>String(a)===String(b);
function wizard(year){
 // Parameterize only the existing TEST host's fields. Production wizard source
 // is always loaded unmodified from the original index.html.
 const filename=path.join(S,'Tests/Sync445/year-creation-ui-fixture.cjs');let text=fs.readFileSync(filename,'utf8');
 text=text.replace('sourceYearId:1,students:','sourceYearId:input.settings.academicYearId,students:');
 // The small historical TEST host used all pupils; reuse the actual wizard's
 // current production selection so already-graduated archives are not submitted.
 const html=fs.readFileSync(path.join(S,'Resources/Raw/index.html'),'utf8'),selection=html.slice(html.indexOf('API.openNewYearWizard =')).match(/students = arr\('students'\)\.filter\((s =>[\s\S]*?)\), name = nextYearLabel/);assert(selection,'Actual year-wizard student selection');
 text=text.replace('students:database.students.map','students:database.students.filter('+selection[1]+').map');
 text=text.replace(/202[78]-/g,value=>(year+(value==='2028-'?1:0))+'-').replace('Synthetic next academic year','Synthetic cycle '+year+' academic year');
 const mod=new Module(filename,module);mod.filename=filename;mod.paths=Module._nodeModulePaths(path.dirname(filename));mod._compile(text,filename);return mod.exports;
}
async function initial(){
 const d=Q.fixture({withTarget:false}),u=d.users[0];d.students[0].gender='male';d.students[1].gender='female';
 for(const order of Array.from({length:10},(_,i)=>i+3)){d.classes.push({...copy(d.classes[1]),id:'C'+order,name:'Synthetic grade'+order,gradeOrder:order,order,gradeLevelId:'LEVEL'+order});d.gradeLevels292.push({...copy(d.gradeLevels292[1]),id:'LEVEL'+order,name:'Synthetic grade'+order,gradeNumber:order,order});d.classCurricula.push({...copy(d.classCurricula[1]),id:'CUR'+order,classId:'C'+order});}
 for(const order of Array.from({length:11},(_,i)=>i+2))Fees.saveDefinition(d,u,{id:'FP'+order,name:'Synthetic tuition '+order,classId:'C'+order,yearId:1,term:'الفصل الأول',feeType:'tuition',amount:1000,dueDate:'2026-11-01',revenueAccountId:'4101-FEES',active:true});
 for(const [studentId,classId,passing]of [['S3','C1',false],['S4','C12',true]]){
  d.students.push({id:studentId,name:'Synthetic '+(passing?'graduate':'repeater'),gender:passing?'female':'male',classId,status:'active',active:true});d.enrollments.push({id:'INITIAL527-'+studentId,studentId,classId,yearId:1,status:'مسجل',active:true});
  for(const [term,months]of [['الفصل الأول',['2026-09','2026-10']],['الفصل الثاني',['2026-11','2026-12']]]){
   for(const month of months){const row={id:'INITIAL527-M-'+studentId+'-'+month,studentId,classId,subjectId:'SUB1',yearId:1,term,month,mode:'monthly',attendanceScore:passing?18:0,practical:passing?35:0,oral:passing?15:0,assignments:passing?18:0,importSource332:'excel'};d.monthlyAssessments.push(row);Q.G.approveImported387(d,row,u,{id:'APP-'+row.id,at:'2026-12-31T00:00:00.000Z'});}
   const row={id:'INITIAL527-G-'+studentId+'-'+term,studentId,classId,subjectId:'SUB1',yearId:1,term,mode:'term',termExam:passing?25:0,importSource332:'excel'};d.grades.push(row);Q.G.approveImported387(d,row,u,{id:'APP-'+row.id,at:'2026-12-31T00:00:00.000Z'});
  }
 }
 return (await wizard(2027).prepare(d)).after;
}
async function cycle({seed,step,negative,check,trace}={}){
 const assertions=[],timings=[],snapshots=[];
 function ok(condition,label){assert(condition,label);assertions.push(label);check?.(label,true);}
 let d=await initial();if(seed)d=await seed(d);
 async function act(label,mutate){const before=copy(d),next=copy(d),start=performance.now();await mutate(next);const changes=D.diff(before,next);ok(changes.length>0,label+' creates actual business changes');d=step?await step(label,before,next,changes):next;timings.push({label,changes:changes.length,ms:Math.round(performance.now()-start)});snapshots.push({label,changes,expected:copy(d)});trace?.(label);}
 async function refuse(label,mutate){const before=copy(d),forged=copy(d);mutate(forged);if(negative)await negative(label,before,forged,D.diff(before,forged));ok(D.equal(d,before),label+' leaves working business image unchanged');}
 function balanced(){for(const j of d.v12.journalEntries.filter(x=>x.status==='posted'&&x.active!==false&&!x.cancelledAt)){const lines=d.v12.journalLines.filter(x=>same(x.journalId,j.id));ok(Math.abs(lines.reduce((sum,x)=>sum+Number(x.debit||0)-Number(x.credit||0),0))<0.005,'journal balanced '+j.id);}}
 const histories=[];
 await act('year1 first-day S2 invoice',next=>{const invoice=Q.E.invoice(next,next.users[0],{id:'CY518-I1-S2',number:'CY518-I1-S2',studentId:'S2',classId:'C1',date:'2026-09-01',term:'الفصل الأول',items:[{type:'fee',feePlanId:'FP1',quantity:1,unitPrice:1000}]});Q.F.postInvoiceJournal(next,next.users[0],invoice);});
 await act('year1 last-day S2 receipt',next=>Q.F.post(next,next.users[0],{id:'CY518-R1-S2',number:'CY518-R1-S2',type:'receipt',invoiceId:'CY518-I1-S2',studentId:'S2',yearId:1,date:'2027-08-31',method:'cash',accountId:'CASH1',amount:200,currency:'YER',exchangeRate:1,description:'Synthetic year1 final-day receipt'}));
 for(let year=1;year<=10;year++){
  const calendar=2025+year,originalYear=d.years.find(x=>same(x.id,year));ok(originalYear,'source year '+year+' exists');ok(Q.P.readiness(d,year).length===0,'year'+year+' strict approved results ready');
  const hist={year,grades:copy(d.grades.filter(x=>same(x.yearId,year))),monthly:copy(d.monthlyAssessments.filter(x=>same(x.yearId,year))),enrollments:d.enrollments.filter(x=>same(x.yearId,year)).map(x=>({id:x.id,studentId:x.studentId,classId:x.classId,yearId:x.yearId})),invoices:d.invoices.filter(x=>same(x.yearId,year)).map(x=>({id:x.id,total:x.total,paid:x.paid,yearId:x.yearId,date:x.date}))};histories.push(hist);
  await act('year'+year+' create next year from actual wizard',async next=>{const result=await wizard(calendar+1).create(next,{copyStructure449:true});for(const k of Object.keys(next))delete next[k];Object.assign(next,result.after);});
  ok(d.settings.academicYearId===year+1,'target year activated '+(year+1));ok(d.terms.filter(x=>same(x.yearId,year+1)).length===2,'two target terms '+(year+1));ok(!d.enrollments.some(x=>same(x.yearId,year+1)),'wizard does not auto-enroll '+(year+1));
  const close=next=>{const p=Q.C.preview(next,next.users[0],{fromYearId:year,toYearId:year+1});assert.deepEqual(p.issues,[]);return Q.C.commit(next,next.users[0],{fromYearId:year,toYearId:year+1,policy:p.policy,previewSignature:p.signature});};
  await act('year'+year+' financial and academic close',close);
  ok(Q.C.closed(d,year),'academic year closed '+year);ok(Q.C.linkedFinancialYear(d,d.years.find(x=>same(x.id,year))).status==='closed','financial year closed '+year);
  await act('year'+year+' reopen with audit reason',next=>Q.C.reopen(next,next.users[0],year,'Synthetic audited review518 '+year));ok(!Q.C.closed(d,year),'reasoned reopen '+year);
  await act('year'+year+' reclose after audited review',close);
  const posted=d.v12.yearClosings.filter(x=>same(x.fromYearId,year)&&x.status==='posted');ok(posted.length===1,'one posted closing after retry '+year);
  const balances=d.openingBalances.filter(x=>same(x.sourceYearId,year)&&same(x.yearId,year+1)&&x.status==='posted'&&x.active!==false&&!x.cancelledAt);
  const amount=(type,id)=>balances.filter(x=>x.partyType===type&&same(x.partyId,id)).reduce((n,x)=>n+(x.side==='credit'?-1:1)*Number(x.amount),0);
  ok(amount('student','S1')===600+(year-1)*600,'exact S1 carry '+year);ok(amount('student','S2')===800+(year-1)*600,'exact S2 carry '+year);ok(amount('account','CASH1')===600+(year-1)*800,'cash counted once '+year);ok(amount('supplier','SUP1')===-5000,'supplier debt counted once '+year);
  for(const h of histories){ok(D.equal(d.grades.filter(x=>same(x.yearId,h.year)),h.grades),'historic grades immutable '+h.year);ok(D.equal(d.monthlyAssessments.filter(x=>same(x.yearId,h.year)),h.monthly),'historic monthly grades immutable '+h.year);for(const e of h.enrollments){const v=d.enrollments.find(x=>same(x.id,e.id));ok(v&&same(v.yearId,e.yearId)&&same(v.classId,e.classId)&&same(v.studentId,e.studentId),'historic enrollment identity '+e.id);}for(const i of h.invoices){const v=d.invoices.find(x=>same(x.id,i.id));ok(v&&v.total===i.total&&v.paid===i.paid&&v.date===i.date,'historic invoice not repriced '+i.id);}}
  balanced();await refuse('year'+year+' malicious closed grade edit',next=>{next.grades.find(x=>same(x.yearId,year)).termExam+=1;});
  if(year===10)break;
  for(const studentId of ['S1','S2','S3']){
   await act('year'+(year+1)+' register and promote '+studentId,next=>{const clazz=next.classes.find(x=>same(x.yearId,year+1)&&Number(x.gradeOrder)===(studentId==='S3'?1:year+1));assert(clazz);return H.environment(next).SchoolYearRegistration292.registerStudent(studentId,{targetClassId:clazz.id,classId:clazz.id,registrationType:'returning',entryTerm:'first',registrationDate:(calendar+1)+'-09-01'});});
   const enrollment=d.enrollments.find(x=>same(x.yearId,year+1)&&x.studentId===studentId),clazz=d.classes.find(x=>same(x.id,enrollment.classId));ok(Number(clazz.gradeOrder)===(studentId==='S3'?1:year+1),'correct promotion '+studentId+' year'+(year+1));
   if(studentId!=='S3')await act('year'+(year+1)+' settle old balance first '+studentId,next=>Q.F.post(next,next.users[0],{id:'CY518-R'+(year+1)+'-'+studentId,number:'CY518-R'+(year+1)+'-'+studentId,type:'receipt',partyType:'student',partyId:studentId,studentId,yearId:year+1,date:(calendar+1)+'-09-01',method:'cash',accountId:'CASH1',amount:400,currency:'YER',exchangeRate:1,allocationPolicy:'oldest',description:'Synthetic previous opening settlement'}));
  }
  await act('year'+(year+1)+' approve monthly and term grades',next=>{
   for(const enrollment of next.enrollments.filter(x=>same(x.yearId,year+1)))for(const [term,months]of [['الفصل الأول',[(calendar+1)+'-09',(calendar+1)+'-10']],['الفصل الثاني',[(calendar+1)+'-11',(calendar+1)+'-12']]]){
    for(const month of months){const row={id:'CY518-M'+(year+1)+'-'+enrollment.studentId+'-'+month,studentId:enrollment.studentId,classId:enrollment.classId,subjectId:'SUB1',yearId:year+1,term,month,mode:'monthly',attendanceScore:enrollment.studentId==='S3'?0:18,practical:enrollment.studentId==='S3'?0:35,oral:enrollment.studentId==='S3'?0:15,assignments:enrollment.studentId==='S3'?0:18,importSource332:'excel'};next.monthlyAssessments.push(row);Q.G.approveImported387(next,row,next.users[0],{id:'APP-'+row.id,at:(calendar+1)+'-12-31T00:00:00.000Z'});}
    const row={id:'CY518-G'+(year+1)+'-'+enrollment.studentId+'-'+term,studentId:enrollment.studentId,classId:enrollment.classId,subjectId:'SUB1',yearId:year+1,term,mode:'term',termExam:enrollment.studentId==='S3'?0:25,importSource332:'excel'};next.grades.push(row);Q.G.approveImported387(next,row,next.users[0],{id:'APP-'+row.id,at:(calendar+1)+'-12-31T00:00:00.000Z'});
   }
  });
 }
 const result={ok:true,source:'actual shipped wizard and business engines',completedAcademicYears:10,emptyOpeningTargetYear:11,operatingYears:Array.from({length:10},(_,i)=>(2026+i)+'/'+(2027+i)),pupils:4,repeaterYears:10,graduatedPupilArchived:true,uniqueEnrollmentCount:d.enrollments.length,postedClosings:d.v12.yearClosings.filter(x=>x.status==='posted').length,assertions:assertions.length,steps:timings,historyPreserved:true,allSystemOperationsClaimed:false,physicalPhoneTested:false,productionTouched:false};
 return{result,database:d,snapshots};
}
module.exports={initial,cycle};
