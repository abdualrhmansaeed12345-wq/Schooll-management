'use strict';
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),H=require('../Sync445/history-fixture.cjs'),A=require('../Sync445/history-actions.cjs'),Q=require('../SyncMutations470/fixtures.cjs'),E=require('../EnrollmentSync477/http-cases.cjs');
const copy=structuredClone;
function management(edit=false){
 const db=H.fixture(1).database,c=A.environment(db),actor=c.currentUser;
 c.SchoolFeePolicy250.save(db,actor,{...Q.policy(),classId:'C1',yearId:db.settings.academicYearId});
 db.v12.installmentPlans??=[];
 const before=copy(db),out=c.SchoolYearRegistration292.registerStudent('HIST-00000',{targetClassId:'C1',classId:'C1',registrationType:'returning',entryTerm:'first',registrationDate:'2026-10-25',overrideReason:'Synthetic current-year placement'});
 const plan=db.v12.installmentPlans.find(p=>p.invoiceId===out.invoice.id);
 if(edit)c.SchoolInstallments250.save(db,actor,{...plan,schedule:plan.schedule.map((row,i)=>({...row,dueDate:i===0?'2026-09-02':row.dueDate}))});
 return {db,c,actor,out,before,input:Q.packet({c,u:actor},before,db)};
}
function electronic(options={}){
 const {db,target,policy}=E.fixture(root),c=A.environment(db),actor=c.currentUser,parent=db.users.find(u=>u.id==='PARENT-EN477');
 if(options.links){for(const s of db.students)delete s.guardianId;db.guardianLinks=db.students.map(s=>({id:'LINK505-'+s.id,guardianId:parent.guardianId,studentId:s.id,active:true,status:'approved'}));}
 if(options.parentIds){for(const s of db.students){s.parentId=s.guardianId;if(s.id!=='S1')delete s.guardianId;}}
 if(options.cancelledSibling)Object.assign(db.students.find(s=>s.id!=='S1'),options.cancelledSibling);
 if(options.merit)db.students.find(s=>s.id==='S1').meritStudent=true;
 c.SchoolOnlineRegistration.savePeriod(db,actor,{...policy,open:true,minimumPayment:0});
 c.SchoolFeePolicy250.save(db,actor,{...Q.policy(),classId:target.id,yearId:2,branchId:target.branchId,firstStart:db.years.find(y=>y.id===2).start,secondStart:'2028-01-01',siblingDiscount:options.siblingDiscount??10,autoInstallments:options.autoInstallments??false,discountRules:options.merit?[{kind:'merit',percentage:20}]:[]});
 const id='REG-ENROLL505-LOCAL';
 c.SchoolOnlineRegistration.submitRegistration(db,parent,{requestId:id,studentId:'S1',yearId:2,entryTerm:'first',expectedClassId403:target.id,selectedFeeIds:[],paidAmount:0});
 if(options.browser!==false){vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw/fee-policy250.js'),'utf8'),c);c.SchoolFeePolicy250Integration.install();}
 db.v12.installmentPlans??=[];
 const before=copy(db),out=c.SchoolOnlineRegistration.approveRegistration(db,actor,id,{transferVerified:true});
 return {db,c,actor,parent,out,before,input:Q.packet({c,u:actor},before,db)};
}
module.exports={root,management,electronic,copy,server:()=>Q.environment().c};
