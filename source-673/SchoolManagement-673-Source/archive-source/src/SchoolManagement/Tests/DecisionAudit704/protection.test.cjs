const assert=require('node:assert/strict'),{test}=require('node:test');
const {secondGrade}=require('./fixture.cjs'),D=require('../../Resources/Raw/operation-delta250');
const R=require('../../Resources/Raw/online-registration-core'),rules=require('../../Resources/Raw/local-business-rules512');
const core=require('../../Resources/Raw/local-validation512-core').create({delta:D,rules});
test('decision and save audit validate independently and both must succeed',()=>{
 const {db,up}=secondGrade(1),actor=db.users[0],after=structuredClone(db),at=new Date().toISOString();
 db.v6AuditLog.push({id:'OLD',userId:actor.id,action:'إجراء سابق',createdAt:at});
 after.v6AuditLog=structuredClone(db.v6AuditLog);
 after.yearTransitions.push(R.approvedDecision688(db,actor,db.enrollments[0],'promote617',up,at));
 after.v6AuditLog.push({id:'NEW',userId:actor.id,action:'اعتماد قرار',createdAt:at});
 assert.equal(core.assertTransition(db,after,actor).ok,true);
 for(const modify of [
   d=>d.v6AuditLog[0].action='تغيير سابق',
   d=>d.v6AuditLog.shift(),
   d=>d.v6AuditLog[1].userId='OTHER',
   d=>d.yearTransitions[0].toClassId='OTHER',
   d=>d.students[0].name='تغيير خارج القرار',
 ]){const bad=structuredClone(after);modify(bad);assert.throws(()=>core.assertTransition(db,bad,actor));}
 const changed=structuredClone(after);changed.yearTransitions[0].action='stay';
 assert.throws(()=>core.assertTransition(after,changed,actor));
});
