const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const E=require('../EnrollmentSync477/http-cases.cjs');
function fixture(){
 const {db:d,policy,R}=E.fixture(root);d.settings.usagePolicy617='financial-administrative';
 for(const c of d.classes){const n=c.gradeOrder===1?9:10;Object.assign(c,{gradeOrder:n,order:n,name:n===9?'التاسع الأساسي':'الأول الثانوي',section:'أ',stage:n===9?'basic':'secondary'});const g=d.gradeLevels292.find(x=>x.id===c.gradeLevelId);Object.assign(g,{order:n,gradeNumber:n,name:c.name});}
 const current=d.classes.filter(c=>c.yearId===2),stay=current.find(c=>c.gradeOrder===9).id,up=current.find(c=>c.gradeOrder===10).id;
 const student=d.students[0],enrollment=d.enrollments[0];
 d.students=Array.from({length:5},(_,i)=>({...student,id:'S'+(i+1),studentNo:'N'+(i+1),name:'طالب '+(i+1)}));
 d.enrollments=d.students.map((s,i)=>({...enrollment,id:'OLD'+i,studentId:s.id}));d.yearTransitions=[];
 R.savePeriod(d,d.users[0],{...policy,allowedClassIds:[stay,up],open:true,classPolicies:[{classId:up,capacity:30,open:true},{classId:stay,capacity:30,open:true}],fees:[],minimumPayment:0});
 const fee=d.feePlans.find(x=>String(x.yearId)==='2');fee.amount=900; d.feePlans.push({...fee,id:'FEE10',amount:1100,classId:up});
 return {db:d,up,stay};
}
module.exports={fixture};
