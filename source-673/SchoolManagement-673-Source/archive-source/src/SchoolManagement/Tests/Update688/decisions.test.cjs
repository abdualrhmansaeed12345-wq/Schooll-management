const assert=require('node:assert/strict'),{test}=require('node:test');
const {fixture}=require('./fixture.cjs'),R=require('../../Resources/Raw/online-registration-core.js');
const {environment}=require('../Sync445/history-actions.cjs'),N=require('../Regression451/notification-fixtures451.cjs');
const D=require('../../Resources/Raw/operation-delta250.js'),B=require('../../Resources/Raw/operation-batch305.js');
test('five ninth-grade students: approve 3 promotions and one stay, replay decisions, post fees only on registration',async()=>{
 const {db,up,stay}=fixture(),c=environment(db),api=c.SchoolYearRegistration292;c.setTimeout=setTimeout;
 const preview=await api.previewPromotion489();assert.equal(preview.items.length,5);
 assert.ok(preview.items.every(r=>r.approvedAction===''&&r.options.promote617.some(c=>c.id===up)&&r.options.stay.some(c=>c.id===stay)));
 const before=structuredClone(db),old=structuredClone(db.enrollments),inv=db.invoices.length,actor=db.users[0],rules=N.native().SchoolNativeApi337;
 db.yearTransitions=db.enrollments.slice(0,4).map((e,i)=>R.approvedDecision688(db,actor,e,i===3?'stay':'promote617',i===3?stay:up,new Date().toISOString()));
 for(const changes of B.batches(D.diff(before,db),db))rules.validate({before,after:D.apply(before,changes),actor,changes,compactValidation350:true});
 assert.equal(db.invoices.length,inv);assert.deepEqual(db.enrollments,old);
 const parent=db.users.find(x=>x.role==='parent'),out=rules.project({database:db,actor:parent}).database;
 for(let i=0;i<4;i++){const q=R.quote(out,parent,'S'+(i+1),2,[],db.years[1].start,'first');assert.equal(q.classId,i===3?stay:up);assert.equal(q.total,i===3?900:1100);}
 assert.throws(()=>R.quote(db,parent,'S5',2,[],db.years[1].start,'first'));
 assert.throws(()=>R.approvedDecision688(before,parent,old[0],'stay',stay,new Date().toISOString()));
 for(let i=0;i<4;i++){
  const student='S'+(i+1),dest=i===3?stay:up;
  const beforeReg=structuredClone(db);
  const r=api.registerStudent(student,{classId:dest,registrationDate:db.years[1].start,entryTerm:'first'});
  assert.equal(r.invoice.total,i===3?900:1100);
  let server=beforeReg;for(const changes of B.batches(D.diff(beforeReg,db),db)){const after=D.apply(server,changes);rules.validate({before:server,after,actor,changes,compactValidation350:true});server=after;}
  assert.throws(()=>api.registerStudent(student,{classId:dest}),/مسجل/);
 }
 assert.deepEqual(db.enrollments.filter(e=>String(e.yearId)==='1'),old);
 const after=await api.previewPromotion489();assert.equal(after.items.filter(r=>r.status==='registered').length,4);assert.equal(db.enrollments.filter(e=>String(e.yearId)==='2'&&e.studentId==='S5').length,0);
});
test('review respects capacity, authority, approved history and final-grade graduation',()=>{
 const {db,up,stay}=fixture(),e=db.enrollments[0],actor=db.users[0],stamp=new Date().toISOString();
 const decide=(action,target,user=actor)=>R.approvedDecision688(db,user,e,action,target,stamp);
 assert.throws(()=>decide('graduate617',''),/النهائي/);
 assert.throws(()=>decide('promote617',stay),/شعبة/);
 assert.throws(()=>decide('stay',stay,{...actor,role:'manager',isFullAdmin:false,branchId:'OTHER'}),/الفرع/);
 const target=db.classes.find(c=>c.id===up);target.capacity=1;
 db.enrollments.push({...e,id:'SEAT',studentId:'S5',yearId:2,classId:up});
 assert.throws(()=>decide('promote617',up),/ممتلئة/);
 db.enrollments.pop();target.active=false;assert.throws(()=>decide('promote617',up),/شعبة/);target.active=true;
 const legacy={id:'LEGACY',sourceYearId:e.yearId,targetYearId:2,studentId:e.studentId,fromClassId:e.classId,toClassId:stay,action:'stay'};
 db.yearTransitions.push(legacy,decide('promote617',up));assert.equal(R.administrativeTarget635(db,e,2).id,up);assert.equal(legacy.action,'stay');
 assert.throws(()=>decide('stay',stay),/سبق اعتماد/);
 db.yearTransitions=[];const source=db.classes.find(c=>c.id===e.classId);source.gradeOrder=source.order=12;
 const grade=db.gradeLevels292.find(g=>g.id===source.gradeLevelId);grade.gradeNumber=grade.order=12;
 const graduation=decide('graduate617','');assert.equal(graduation.approvedBy,actor.id);assert.equal(graduation.createdAt,stamp);
 db.yearTransitions.push(graduation);assert.throws(()=>R.registrationResult617(db,e,2),/مراجعة الإدارة/);
});
