'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const F=require('../Regression452/HistoricalBackend/fixtures.cjs'),Q=require('../Sync445/year-fixture.cjs'),A=require('../Sync445/history-actions.cjs'),P=require('../SyncMutations470/fixtures.cjs');
const {H,D}=F;
const root=path.resolve(__dirname,'../..');
function cases(){
 const out=[];
 for(const [index,total,target] of [[0,50,'C2'],[1,10,'C1']]){
  let db=Q.fixture({withTarget:false});
  db.settings.schoolCode=db.v12.tenant.schoolId='SCH-REGISTRATION510-CURRENT-'+String(index).padStart(3,'0');
  db.users[0].username='registrationadmin510';
  for(let t=1;t<=2;t++){
   const year=db.years.find(y=>y.name==='2025 / 2026');
   const r=F.request(db,{yearId:year?.id,newYearLabel:'2025 / 2026',academicYear:'2025 / 2026',term:t===1?'الفصل الأول':'الفصل الثاني',commandId:'HIST452-568-REG-'+index+'-'+t,fileName:'synthetic-'+t+'.xlsx',className:'الصف الأول الابتدائي',names:['Synthetic imported pupil Family '+index],subjects:['Synthetic subject'],total,assessment:total===50?20:5,final:total===50?30:5});
   r.sheets[0].students[0].number='ACAD:QA568-REGISTER-'+index;
   const plan=H.prepare(db,db.users[0],r);db=D.apply(db,D.diff(db,plan.after));
  }
  const pupil=db.students.find(s=>s.studentNo==='QA568-REGISTER-'+index);
  assert(pupil,'Historical pupil missing');
  const history=db.academicHistory.find(h=>String(h.studentId)===String(pupil.id));
  assert(history,'Historical evidence missing');
  const c=A.environment(db);vm.runInContext(fs.readFileSync(path.join(root,'Resources/Raw/historical-results-v72.js'),'utf8'),c);
  if(target==='C2')c.SchoolFeeSettings292.saveDefinition(db,c.currentUser,{...P.definition(),id:'F568-'+target,classId:target,yearId:db.settings.academicYearId},false);
  c.SchoolFeePolicy250.save(db,c.currentUser,{...P.policy(),classId:target,yearId:db.settings.academicYearId});
  db.v12.installmentPlans??=[];
  const before=structuredClone(db),oldHistory=JSON.stringify(db.academicHistory);
  const result=c.SchoolYearRegistration292.registerStudent(pupil.id,{targetClassId:target,classId:target,registrationType:'returning',entryTerm:'first',registrationDate:'2026-10-25',overrideReason:'Synthetic placement from imported academic history'});
  assert.equal(String(result.enrollment.classId),target);
  assert.equal(JSON.stringify(db.academicHistory),oldHistory);
  const input=P.packet({c,u:c.currentUser},before,db);
  out.push({name:'registration568.imported-'+(index?'repeater':'promoted'),accepted:true,input,verifyTables:[['students'],['enrollments'],['invoices'],['academicHistory'],['grades'],['v12','registrationRequests'],['v12','journalEntries'],['v12','journalLines']]});
 }
 return out;
}
module.exports={cases};
if(require.main===module)fs.writeFileSync(process.argv[2],JSON.stringify({format:'synthetic-registration-native510',syntheticOnly:true,cases:cases()}));
