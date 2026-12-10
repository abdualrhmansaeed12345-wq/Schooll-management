'use strict';
// Reusable synthetic-only inputs for JS and isolated native SQL/ACK proofs.
// Importing this file never starts tests, opens a socket or reads school data.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw'),clone=x=>JSON.parse(JSON.stringify(x));
const D=require(path.join(raw,'operation-delta250.js')),P=require(path.join(raw,'grade-policy-core.js'));
const stamp='2026-10-29T01:00:00.000Z',term='الفصل الأول';
function native(){
 const ctx=vm.createContext({console,TextEncoder,TextDecoder});ctx.window=ctx;ctx.structuredClone=clone;ctx.queueMicrotask=()=>{};ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return Date.parse(stamp);}};
 const registry=fs.readFileSync(path.join(root,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8').match(/_sources = new\[\] \{([\s\S]*?)\}\.Select/);assert.ok(registry);
 for(const match of registry[1].matchAll(/"([^"]+)"/g)){
  const name=match[1]+'.js',server=path.join(root,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name),file=fs.existsSync(server)?server:path.join(raw,name);let source=fs.readFileSync(file,'utf8');
  // Expose private production planners for focused tests; never replace their logic.
  if(name==='native-api337-rules.js')source=source.replace('root.SchoolNativeApi337={','root.__notice451={familyPublications404,publicationKey404,legacyPublicationKey451};\nroot.SchoolNativeApi337={');
  vm.runInContext(source,ctx,{filename:name});
 }
 return ctx;
}
function database(){return {settings:{academicYearId:'Y1',financialYearId:'FY1',schoolCode:'SCH-SYNTHETIC451',academicBoundariesVersion:1,baseCurrency:'YER',term1Start:'2026-09-01',term1End:'2027-01-31'},years:[{id:'Y1',name:'Synthetic year',start:'2026-09-01',end:'2027-08-31',active:true,status:'active',financialYearId:'FY1',gradePolicy:{assessmentPolicy:P.defaults()}}],financialYears:[{id:'FY1',name:'Synthetic fiscal year',start:'2026-09-01',end:'2027-08-31',active:true,status:'active'}],terms:[{id:'TERM1',yearId:'Y1',order:1,name:term,start:'2026-09-01',end:'2027-01-31',active:true}],users:[{id:'ADMIN',name:'Synthetic admin',username:'synthetic-admin',role:'admin',active:true,isFullAdmin:true},{id:'T1',name:'Synthetic teacher',role:'teacher',staffId:'ST1',active:true},{id:'P1',name:'Synthetic parent',role:'parent',guardianId:'G1',active:true},{id:'U1',name:'Synthetic pupil account',role:'student',studentId:'S1',active:true},{id:'P2',name:'Synthetic other parent',role:'parent',guardianId:'G2',active:true},{id:'P3',name:'Synthetic secondary guardian',role:'parent',guardianId:'G3',active:true}],staff:[{id:'ST1',name:'Synthetic teacher',type:'معلم',active:true,userId:'T1'}],classes:[{id:'C1',name:'Synthetic class',yearId:'Y1',active:true}],subjects:['SUB1','SUB2','SUB3'].map(id=>({id,name:'Synthetic '+id,active:true})),classSubjects:['SUB1','SUB2','SUB3'].map(subjectId=>({id:'A-'+subjectId,staffId:'ST1',classId:'C1',subjectId,yearId:'Y1',active:true})),students:[{id:'S1',name:'Synthetic pupil one',classId:'C1',guardianId:'G1',active:true},{id:'S2',name:'Synthetic pupil two',classId:'C1',guardianId:'G2',active:true}],enrollments:[{id:'E1',studentId:'S1',classId:'C1',yearId:'Y1',active:true},{id:'E2',studentId:'S2',classId:'C1',yearId:'Y1',active:true}],guardians:[{id:'G1',active:true},{id:'G2',active:true},{id:'G3',active:true}],guardianLinks:[{id:'L1',studentId:'S1',guardianId:'G3',active:true}],studentGuardians292:[],grades:[],monthlyAssessments:[],termStates:[],announcements:[],v12:{gradeSubmissions:[],gradeReopenGrants:[],operationLedger:[],notifications:[],portalFeedback:[],readReceipts:[],appointments:[]}};}
function bookFixture(ctx){
 const before=database();before.schoolBooks=['B1','B2','B3'].map((id,i)=>({id,name:'Synthetic book '+id,classId:'C1',subjectId:'SUB'+(i+1),active:true}));before.schoolWarehouses=[{id:'W1',name:'Synthetic warehouse',active:true}];before.bookPurchases=[{id:'PUR1',yearId:'Y1',status:'posted',warehouseId:'W1',date:'2026-10-01',lines:before.schoolBooks.map(book=>({bookId:book.id,quantity:20,unitCost:100}))}];before.invoices=before.students.map(student=>({id:'INV-'+student.id,yearId:'Y1',studentId:student.id,status:'posted',items:before.schoolBooks.map(book=>({type:'book',bookId:book.id,warehouseId:'W1',quantity:1}))}));ctx.SchoolErpCore.init(before);ctx.SchoolAccountingV56Core.init(before);
 const after=clone(before);ctx.SchoolErpCore.distributeBatch(after,after.users[0],{classId:'C1',studentIds:['S1','S2'],bookIds:['B1','B2'],warehouseId:'W1',received:true});return {before,after,actor:before.users[0],changes:D.diff(before,after)};
}
function bookDeliveryFixture451({denied=false}={}){
 const input=bookFixture(native());
 if(denied)for(const database of [input.before,input.after]){
  database.users.find(row=>row.id==='P1').v12Permissions={notifications:{view:false}};
  database.users.find(row=>row.id==='U1').roleTemplateActive=false;
  database.users.find(row=>row.id==='P3').roleTemplateScope={branchMode:'selected',branchIds:['OTHER'],dataScope:'all',academicYearMode:'all',financialYearMode:'all',userScope:'all',dataTypes:['communication']};
  database.classes[0].branchId='BRANCH1';
 }
 input.liveNotificationAccounts451=clone(input.before.users);input.changes=D.diff(input.before,input.after);return input;
}
module.exports={native,database,bookFixture,bookDeliveryFixture451,stamp,term};
