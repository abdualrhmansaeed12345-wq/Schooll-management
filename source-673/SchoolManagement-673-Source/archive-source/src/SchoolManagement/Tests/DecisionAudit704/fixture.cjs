const {fixture}=require('../Update688/fixture.cjs');
function secondGrade(count){
 const {db,up}=fixture();
 for(const c of db.classes){
  const n=c.gradeOrder===9?2:3;
  Object.assign(c,{order:n,gradeOrder:n,stage:'basic',gender:'أنثى',name:n===2?'الثاني الابتدائي':'الثالث الابتدائي'});
  const grade=db.gradeLevels292.find(g=>g.id===c.gradeLevelId);
  Object.assign(grade,{order:n,gradeNumber:n,name:c.name});
 }
 db.students=db.students.slice(0,count);
 for(const s of db.students){s.gender='أنثى';s.name='طالبة تجريبية '+s.studentNo;}
 db.enrollments=db.enrollments.slice(0,count);
 db.v12.auditChain=[];db.v6AuditLog=[];
 const schoolId='SCH-REGISTRATION510-CURRENT-'+(count===1?'000':'001');
 db.settings.schoolCode=schoolId;
 db.v12.tenant={schoolId,endpoint:'https://synthetic.invalid/api/sync',registered:true,revision:0};
 if(db.v12.schoolLicenseUsage)db.v12.schoolLicenseUsage.schoolId=schoolId;
 db.users[0].username='registrationadmin510';
 return {db,up};
}
module.exports={secondGrade};
