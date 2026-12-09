'use strict';
// Execute the currently loaded year wizard. The DOM and save callback are
// synthetic; all calculation and mutation code comes from the shipped source.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Q=require('./year-fixture.cjs');
const root=path.resolve(__dirname,'../..'),clone=Q.clone;
async function create(input,{prepareOnly=false,transitionAction='auto',copyStructure449}={}){
 const database=clone(input),messages=[],saved=[],forms={v1393tNewYearName:'Synthetic next academic year',v1393tNewYearStart:'2027-09-01',v1393tNewYearEnd:'2028-08-31',v1393tTerm1Start:'2027-09-01',v1393tTerm1End:'2027-10-31',v1393tTerm2Start:'2027-11-01',v1393tTerm2End:'2027-12-31'};
 // Older year-cycle fixtures instrument the original function signature and the
 // default transition below. Scenario callers may also supply dates and a reviewed roster.
 const scenario=arguments[1]||{};
 Object.assign(forms,scenario.formValues||{});
 const nodes=Object.fromEntries(Object.entries(forms).map(([id,value])=>[id,{value}]));
 if(typeof copyStructure449==='boolean')nodes.v1393tCopyStructure449={value:'on',checked:copyStructure449};
 const document={readyState:'loading',getElementById:id=>nodes[id]||null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:()=>{},documentElement:{classList:{contains:()=>false}}};
 const context=vm.createContext({document,console,queueMicrotask,setTimeout:(fn,ms)=>ms===0?setTimeout(fn,0):0,clearTimeout,db:database,currentUser:database.users.find(u=>u.id==='ADM'),confirm:()=>true,alert:m=>messages.push(String(m)),saveDb:label=>{saved.push(label);return true;},toast:m=>messages.push(String(m)),localStorage:{getItem:()=>null,setItem:()=>{}},navigator:{},location:{},SchoolV1393Revision:{showYearsArchive:()=>{}}});context.window=context;context.globalThis=context;context.addEventListener=()=>{};
 const names=['release257-gender','academic-year-scope326','academic-structure292-core','academic-core','erp-core','financial-year326-core','finance-core','accounting-v56-core','ledger250-core','fee-settings292-core','fee-policy250-core','installments250-core','payroll-v57-core','role-permissions292-core','grade-policy-core','portal-core','grade-workflow-core','v60-core','year-closing292-core','inventory-management292-core','close-readiness268','certificate-core','notification-year312-core','operations-safety-core'];
 for(const name of names){const file=path.join(root,'Resources/Raw',name+'.js');vm.runInContext(fs.readFileSync(file,'utf8'),context,{filename:name+'.js'});}
 const index=fs.readFileSync(path.join(root,'Resources/Raw/index.html'),'utf8'),match=index.match(/<script id="school-v1393-targeted-23-script">([\s\S]*?)<\/script>/);if(!match)throw Error('Loaded year wizard not found');const rollback=index.split(/\r?\n/).find(line=>line.startsWith('function yearCreationRollback326('));if(!rollback)throw Error('Year rollback helper missing');vm.runInContext(rollback,context);
 // Expose the existing synchronous migration only inside this test VM. This
 // prepares imported fixtures as an already opened application, before taking
 // their wire baseline. The product script on disk is never modified.
 const fixtureSource=match[1].replace('API.install = install;','API.install = install; API.prepareYearFixture445 = () => withYearAccountRead432(D(), migrate);');
 vm.runInContext(fixtureSource,context,{filename:'index.html#school-v1393-targeted-23-script'});
 context.SchoolV1393Targeted.prepareYearFixture445();
 require('../YearCycle518/host518.cjs').install(context,root);
 if(prepareOnly)return{after:clone(database),sourceScriptId:'school-v1393-targeted-23-script',actualStartupMigration:true};
 context.SchoolV1393Targeted.transitionState={sourceYearId:1,students:database.students.map(s=>({studentId:s.id,action:transitionAction,note:'Synthetic progression review'}))};
 if(scenario.sourceYearId!==undefined)context.SchoolV1393Targeted.transitionState.sourceYearId=scenario.sourceYearId;
 if(scenario.reviewedStudents!==undefined)context.SchoolV1393Targeted.transitionState.students=scenario.reviewedStudents;
 await context.SchoolV1393Targeted.commitNewYear();
 if(saved.length!==1)throw Error('Year wizard did not save exactly once: '+JSON.stringify(messages));
 return{after:clone(database),messages,saved,sourceScriptId:'school-v1393-targeted-23-script',actualWizard:true};
}
module.exports={create,prepare:input=>create(input,{prepareOnly:true})};
if(require.main===module)create(Q.fixture({withTarget:false})).then(result=>console.log(JSON.stringify({saved:result.saved.length,years:result.after.years.length,target:result.after.years.at(-1),transitions:result.after.yearTransitions?.length,enrollments:result.after.enrollments.length,messages:result.messages}))).catch(error=>{console.error(error);process.exitCode=1;});
