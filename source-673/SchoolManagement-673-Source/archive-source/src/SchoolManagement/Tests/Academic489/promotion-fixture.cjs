'use strict';
const X=require('./fixture.cjs'),H=require('../Sync445/history-actions.cjs'),Fees=require('../../Resources/Raw/fee-settings292-core.js');
function database({gender='boys',failed=false,close=true}={}){
 const d=X.Q.fixture();d.settings.schoolProfile={educationGender:gender,educationLayout306:'classes'};
 for(const c of d.classes){c.gender=gender;c.section='أ';c.capacity=35;}
 for(const s of d.students)s.gender=gender;
 X.A.init(d);X.A.applyStructure489(d,d.users[0],X.options);
 if(close)X.Q.close(d);else{d.settings.academicYearId=2;d.years[0].active=false;d.years[1].active=true;}
 for(const c of d.classes.filter(c=>String(c.yearId)==='2'))Fees.saveDefinition(d,d.users[0],{id:d.feePlans.find(f=>String(f.classId)===String(c.id)&&String(f.yearId)==='2'&&f.feeType==='tuition')?.id||'FEE489-'+c.id,name:'Synthetic next-year fee',classId:c.id,yearId:2,term:'الفصل الأول',feeType:'tuition',amount:1000,dueDate:'2027-11-01',revenueAccountId:'4101-FEES',active:true});
 // A persisted annual result is an existing supported source for re-enrollment.
 if(failed)d.enrollments.find(e=>e.studentId==='S2'&&String(e.yearId)==='1').result='failed';
 return d;
}
function environment(d,{commit=true}={}){
 const c=H.environment(d);c.setTimeout=fn=>setTimeout(fn,0);c.__schoolNativeHost=true;c.__schoolNativeSaveGeneration=1;c.SchoolOfflineData={committed:async()=>commit};c.saveDb=()=>{c.__schoolNativeSaveGeneration++;return true;};return c;
}
function selection(view){const rows=view.items.filter(r=>r.status==='ready');return {studentIds:rows.map(r=>r.studentId),registrationDate:'2027-10-01',promotionChoices489:Object.fromEntries(rows.map(r=>[String(r.studentId),r.targetId])),promotionReview489:Object.fromEntries(rows.map(r=>[String(r.studentId),{result:r.result,officialGradeCode489:r.officialGradeCode489}]))};}
async function promotion({failed=false,gender='boys'}={}){const before=database({failed,gender}),after=X.clone(before),c=environment(after),view=await c.SchoolYearRegistration292.previewPromotion489(2),result=await c.SchoolYearRegistration292.registerAll392(selection(view));if(result.skipped.length||result.unconfirmed.length||result.registered.length!==2)throw Error('Promotion fixture not valid: '+JSON.stringify(result));return {...X.input(before,after),result};}
module.exports={database,environment,selection,promotion};
if(require.main===module)promotion({failed:true}).then(x=>console.log(JSON.stringify({registered:x.result.registered.length,year:x.after.settings.academicYearId,changes:x.changes.length}))).catch(error=>{console.error(error.stack);process.exitCode=1;});
