'use strict';
const Q=require('../Sync445/year-fixture.cjs'),F=require('../StaffSync509/fixture.cjs'),H=require('../Sync445/history-actions.cjs'),Fees=require('../../Resources/Raw/fee-settings292-core.js'),Policy=require('../../Resources/Raw/fee-policy250-core.js');
function fixture({services=false}={}){
 const d=Q.fixture(),u=d.users[0];u.username='registrationadmin510';d.guardians=[{id:'FAMILY529',name:'Synthetic parent529',fullName:'Synthetic Family Parent529',phone:'000529',active:true}];
 for(let i=1;i<=6;i++){
  const id='FAMILY529-'+i,classId='FC529-'+i;
  d.classes.push({...structuredClone(d.classes[0]),id:classId,name:'Synthetic family grade529 '+i,gradeOrder:i,order:i,gradeLevelId:'FGL529-'+i,capacity:30});
  d.gradeLevels292.push({...structuredClone(d.gradeLevels292[0]),id:'FGL529-'+i,name:'Synthetic family grade529 '+i,order:i,gradeNumber:i});
  d.classCurricula.push({id:'FCUR529-'+i,classId,yearId:1,subjectId:'SUB1',weeklyPeriods:1,active:true});
  d.students.push({id,name:'Synthetic child529 '+i,fullName:'Synthetic child529 '+i,guardianId:'FAMILY529',classId,active:true,status:'active',gender:i%2?'male':'female',registrationType:'new'});
  Fees.saveDefinition(d,u,{id:'FF529-'+i,name:'Synthetic tuition529 '+i,classId,yearId:1,term:'السنة كاملة',feeType:'tuition',amount:10000+i*100,dueDate:'2026-11-01',revenueAccountId:'4101-FEES',active:true});
  Policy.save(d,u,{classId,yearId:1,firstPercent:60,secondPercent:40,firstCount:3,secondCount:2,firstStart:'2026-09-01',secondStart:'2027-01-01',fullPaymentDiscount:5,siblingDiscount:10,siblingThreshold:2,notificationDays:3,autoInstallments:true});
  if(services){d.schoolBooks.push({id:'FB529-'+i,name:'Synthetic family book529 '+i,classId,subjectId:'SUB1',price:500,active:true});Q.E.purchase(d,u,{id:'FBUY529-'+i,number:'FBUY529-'+i,supplierId:'SUP1',warehouseId:'W1',yearId:1,date:'2026-09-01',currency:'YER',exchangeRate:1,lines:[{bookId:'FB529-'+i,quantity:20,unitCost:250}]});d.openingBalances.push({id:'FOPEN529-'+i,partyType:'student',partyId:id,studentId:id,yearId:1,sourceYearId:'PAST529',amount:i*100,side:'debit',currency:'YER',status:'posted',active:true});}
 }
 if(services){d.buses=[{id:'FBUS529',name:'Synthetic family bus529',capacity:30,active:true}];d.routes=[{id:'FROUTE529',name:'Synthetic family route529',busId:'FBUS529',fee:1500,active:true}];}
 return d;
}
function hooks(c,order=['fee-policy250','financial-management292']){const fs=require('node:fs'),vm=require('node:vm');c.document.readyState='complete';c.document.querySelector=()=>null;c.MutationObserver=class{observe(){}};for(const name of order)vm.runInContext(fs.readFileSync(F.root+'/Resources/Raw/'+name+'.js','utf8'),c);return c;}
function context(d,{hook=false}={}){const c=H.environment(d);require('node:vm').runInContext(require('node:fs').readFileSync(F.root+'/Resources/Raw/transport-management292-core.js','utf8'),c);if(hook)hooks(c);return c;}
function register(c,id,input={}){const s=c.db.students.find(s=>s.id===id);return c.SchoolYearRegistration292.registerStudent(id,{classId:s.classId,entryTerm:'first',registrationType:'new',registrationDate:'2026-09-01',...input});}
module.exports={Q,F,Fees,Policy,fixture,context,register,hooks};
