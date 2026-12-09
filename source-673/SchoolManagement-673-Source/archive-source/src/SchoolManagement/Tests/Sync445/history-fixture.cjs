'use strict';
// Canonical synthetic four closed years plus the current fifth year. Historical
// marks use the documented legacy imported policy; the current two pupils keep
// the strict modern policy. Every historical closing is executed by the Core.
const Q=require('./year-fixture.cjs'),Fees=require('../../Resources/Raw/fee-settings292-core.js'),A=require('../../Resources/Raw/accounting-v56-core.js'),L=require('../../Resources/Raw/ledger250-core.js');
const clone=Q.clone,rows=(d,p)=>p.split('.').reduce((v,k)=>v?.[k],d)||[],bytes=v=>Buffer.byteLength(JSON.stringify(v));
function prototype(year){
 const id='H'+year,classId='HC'+year,actor={id:'ADM',name:'Synthetic historical manager',username:'yearadmin',role:'admin',isFullAdmin:true,active:true},d={settings:{academicYearId:id,baseCurrency:'YER',academicBoundariesVersion:1,term1Start:year+'-09-01',term1End:year+'-10-31',term2Start:year+'-11-01',term2End:year+'-12-31'},users:[actor],years:[{id,start:year+'-09-01',end:(year+1)+'-08-31',active:true,status:'active',financialYearId:'F'+id,requiresEnrollment:true,gradePolicy:{assessmentPolicy:Q.P.legacy({settings:{}})}}],financialYears:[{id:'F'+id,start:year+'-09-01',end:(year+1)+'-08-31',active:true,status:'active',academicYearIds:[id]}],terms:[{id:'HT1-'+year,yearId:id,name:'الفصل الأول',order:1,start:year+'-09-01',end:year+'-10-31',active:true},{id:'HT2-'+year,yearId:id,name:'الفصل الثاني',order:2,start:year+'-11-01',end:year+'-12-31',active:true}],students:[{id:'HP',name:'Synthetic historical pupil',classId,active:true,status:'active'}],enrollments:[{id:'HE',studentId:'HP',classId,yearId:id,status:'active',active:true}],classes:[{id:classId,name:'Synthetic historic class '+year,yearId:id,gradeOrder:1,active:true}],subjects:[{id:'SUB1',name:'Synthetic subject',active:true}],classCurricula:[{id:'HCUR'+year,classId,subjectId:'SUB1',yearId:id,weeklyPeriods:1,active:true}],classSubjects:[],staff:[],grades:[],monthlyAssessments:[],financialAccounts:[{id:'CASH1',name:'Synthetic cash',type:'cash',currency:'YER',openingBalance:0,active:true}],v12:{journalEntries:[],journalLines:[],gradeSubmissions:[],gradeReopenGrants:[],operationLedger:[],notifications:[]}};
 Q.E.init(d);A.init(d);L.init(d);Q.C.migrate(d);Fees.saveDefinition(d,actor,{id:'HFP'+year,name:'Synthetic historical tuition',classId,yearId:id,term:'الفصل الأول',feeType:'tuition',amount:1000,dueDate:year+'-11-01',revenueAccountId:'4101-FEES',active:true});
 for(const [i,term]of ['الفصل الأول','الفصل الثاني'].entries()){const grade={id:'HG'+i,studentId:'HP',classId,subjectId:'SUB1',yearId:id,term,mode:'term',homework:8,monitoring:4,monthlyTest:8,attendanceScore:4,termExam:18,importSource332:'excel'};d.grades.push(grade);Q.G.approveImported387(d,grade,actor,{id:'HAPP'+i,at:year+'-12-31T00:00:00.000Z'});}
 const invoice=Q.E.invoice(d,actor,{id:'HI',number:'HIST-INVOICE',studentId:'HP',classId,date:year+'-10-25',term:'الفصل الأول',items:[{type:'fee',feePlanId:'HFP'+year,quantity:1,unitPrice:1000}]});Q.F.postInvoiceJournal(d,actor,invoice);Q.F.post(d,actor,{id:'HV',number:'HIST-RECEIPT',type:'receipt',invoiceId:'HI',studentId:'HP',date:year+'-10-25',method:'cash',accountId:'CASH1',amount:400,currency:'YER',exchangeRate:1,description:'Synthetic historical receipt'});
 return d;
}
const copied=['enrollments','grades','invoices','financialVouchers','payments','v12.journalEntries','v12.journalLines','v12.gradeSubmissions'];
function expand(proto,count,year){
 const result=Object.fromEntries(copied.map(p=>[p,[]]));result['v12.operationLedger']=[];
 for(let i=0;i<count;i++){
  const suffix=year+'-'+String(i).padStart(5,'0'),ids=new Map([['HP','HIST-'+String(i).padStart(5,'0')]]),lists=[...copied.map(p=>rows(proto,p)),rows(proto,'v12.operationLedger').filter(r=>r.kind!=='feeSettings292')];
  for(const list of lists)for(const r of list){if(r.id!=null)ids.set(String(r.id),String(r.id)+'-'+suffix);if(r.operationId)ids.set(String(r.operationId),String(r.operationId)+'-'+suffix);if(r.number)ids.set(String(r.number),String(r.number)+'-'+suffix);}
  const replace=v=>typeof v==='string'?(ids.get(v)||v):Array.isArray(v)?v.map(replace):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,replace(x)])):v;
  for(const p of copied)result[p].push(...replace(rows(proto,p)));result['v12.operationLedger'].push(...replace(lists.at(-1)));
 }
 return result;
}
function append(d,p,list){const keys=p.split('.');let parent=d;for(const key of keys.slice(0,-1))parent=parent[key]??={};const key=keys.at(-1);parent[key]??=[];parent[key].push(...list);}
function fixture(count=1000){
 if(!Number.isSafeInteger(count)||count<1||count>10000)throw Error('Synthetic cohort must be1..10000');
 const current=Q.fixture(),first=prototype(2022),d=clone(first);for(const p of [...copied,'v12.operationLedger']){const keys=p.split('.');let parent=d;for(const key of keys.slice(0,-1))parent=parent[key];parent[keys.at(-1)]=[];}
 d.students=Array.from({length:count},(_,i)=>({id:'HIST-'+String(i).padStart(5,'0'),name:'Synthetic historical pupil',classId:'HC2025',active:true,status:'active'}));
 d.years=[];d.financialYears=[];d.terms=[];d.classes=[];d.classCurricula=[];d.feePlans=[];d.v12.feeSettingsAudit292=[];
 const prototypes=[2022,2023,2024,2025].map(prototype);
 for(const proto of prototypes){for(const k of ['years','financialYears','terms','classes','classCurricula','feePlans'])d[k].push(...clone(proto[k]));d.v12.feeSettingsAudit292.push(...clone(proto.v12.feeSettingsAudit292));d.v12.operationLedger.push(...clone(proto.v12.operationLedger.filter(r=>r.kind==='feeSettings292')));}
 d.years.push(...clone(current.years));d.financialYears.push(...clone(current.financialYears));for(const y of d.years){y.active=y.id==='H2022';if(!y.active)y.status='future';}for(const y of d.financialYears){y.active=y.id==='FH2022';if(!y.active)y.status='future';}d.settings.academicYearId='H2022';d.settings.financialYearId='FH2022';
 const closings=[];
 for(const [index,proto]of prototypes.entries()){
  const year=2022+index,expanded=expand(proto,count,year);for(const[p,list]of Object.entries(expanded))append(d,p,list);
  const toYearId=index===3?1:'H'+(year+1),preview=Q.C.preview(d,d.users[0],{fromYearId:'H'+year,toYearId});if(preview.issues.length)throw Error('Historical closing '+year+' not ready: '+JSON.stringify(preview.issues.slice(0,3)));
  const result=Q.C.commit(d,d.users[0],{fromYearId:'H'+year,toYearId,policy:preview.policy,previewSignature:preview.signature});closings.push({sourceYearId:'H'+year,toYearId,openingRows:result.opening.length,reportId:result.report.id});
 }
 for(const student of d.students)student.status='historical';
 // Append current fifth-year work only after its predecessor has been closed.
 for(const k of ['students','enrollments','terms','classes','gradeLevels292','classCurricula','grades','monthlyAssessments','feePlans','bookPurchases','invoices','financialVouchers','payments'])append(d,k,clone(current[k]||[]));
 for(const p of ['journalEntries','journalLines','gradeSubmissions','operationLedger','feeSettingsAudit292'])append(d,'v12.'+p,clone(current.v12[p]||[]));
 for(const k of ['schoolBooks','schoolWarehouses','suppliers'])d[k]=clone(current[k]);d.users=clone(current.users);d.settings={...d.settings,...clone(current.settings),academicYearId:1,financialYearId:'FY1'};d.years.find(y=>y.id===1).requiresEnrollment=true;
 if(process.env.SCHOOL_HISTORY445_INITIALIZE==='1')require('../../Resources/Raw/academic-structure292-core.js').init(d);const currentPreview=Q.preview(d),jsonBytes=bytes(d),counts={};for(const[k,v]of Object.entries(d))if(Array.isArray(v))counts[k]=v.length;for(const[k,v]of Object.entries(d.v12))if(Array.isArray(v))counts['v12.'+k]=v.length;
 return{database:d,metrics:{historicalYears:4,currentOperatingYear:5,historicPupilsPerYear:count,uniqueHistoricPupils:count,closedThroughActualCore:true,historicalAssessmentPolicy:'documented legacy imported marks with canonical approval audits',currentAssessmentPolicy:'strict modern completed two-pupil fixture',closings,currentAcademicIssues:Q.P.readiness(d,1).length,currentCloseIssues:currentPreview.issues.length,currentCashBalance:Q.F.balance(d,'CASH1',{yearId:1}),historicPupilCurrentOpening:rows(d,'openingBalances').filter(r=>r.yearId===1&&r.partyId==='HIST-00000').map(r=>r.amount),jsonBytes,counts,estimatedTenThousandJsonBytes:Math.ceil(jsonBytes*10000/count),productionDataChanged:false,syntheticDataOnly:true}};
}
module.exports={fixture,prototype,expand};
if(require.main===module){const result=fixture(Number(process.argv[2]||2));if(process.argv[3]){const fs=require('node:fs'),path=require('node:path'),project=path.resolve(__dirname,'../..'),file=path.resolve(process.argv[3]);if(!file.startsWith(path.join(project,'artifacts/Network437/Integration-'))||!/^history445-(small|large)(-initialized)?\.synthetic\.json$/.test(path.basename(file))||fs.existsSync(file))throw Error('Only a new named synthetic history fixture may be saved');if(result.metrics.jsonBytes>60*1024*1024)throw Error('Synthetic native-import payload budget60MiB exceeded');fs.writeFileSync(file,JSON.stringify({format:'synthetic-five-year445',...result}));}console.log(JSON.stringify(result.metrics));}
