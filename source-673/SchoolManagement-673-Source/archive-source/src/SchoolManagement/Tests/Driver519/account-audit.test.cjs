'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const S=process.env.SCHOOL_DRIVER519_SOURCE||path.resolve(__dirname,'../..');
const F=require(path.join(S,'Tests/Transport509/fixture.cjs')),A=require(path.join(S,'Resources/Raw/account-management292.js')),D=require(path.join(S,'Resources/Raw/operation-delta250.js')),Batch=require(path.join(S,'Resources/Raw/operation-batch305.js'));
const copy=structuredClone,T0='2026-11-16T00:00:00.000Z',T1='2026-11-16T01:00:00.000Z',T2='2026-11-16T02:00:00.000Z';
function baseline(){const d=F.fixture();d.users=d.users.filter(u=>u.id!=='DRIVER2');return d;}
function add(d){return A.save(d,d.users[0],null,{name:'Synthetic driver519',username:'audit-driver519',role:'driver',staffId:'D2',active:true,dataScope:'school'},T0).user;}
function validate(b,a,actor=b.users[0]){const changes=D.diff(b,a);return F.ctx.SchoolNativeApi337.validate({before:b,after:D.apply(b,changes),actor,changes});}
function pair(){const b=baseline(),a=copy(b),u=add(a);return{b,a,u};}
test('account519 actual editor creates a driver with its audit in the same validated image',()=>{
 const {b,a,u}=pair();assert.equal(u.dataScope,'assigned');assert.equal(a.v12.accountAudit292.length,1);
 assert.doesNotThrow(()=>validate(b,a));assert.deepEqual(a.invoices,b.invoices);assert.deepEqual(a.grades,b.grades);
});
test('account519 post-editor credential encoding does not leak a password into audit',()=>{
 const {b,a,u}=pair();Object.assign(u,{passwordAlgorithm:'pbkdf2-sha256',passwordChangedAt:T0,passwordSalt:'SYNTHETIC-SALT',passwordHash:'SYNTHETIC-HASH'});
 assert.doesNotThrow(()=>validate(b,a));assert.equal(JSON.stringify(a.v12.accountAudit292).includes('SYNTHETIC-HASH'),false);
});
for(const action of ['disable','endSessions','softDelete','restore'])test('account519 audited lifecycle '+action+' preserves session controls',()=>{
 const {a}=pair();const b=copy(a),n=copy(a);let u=n.users.find(u=>u.username==='audit-driver519');
 if(action==='disable')A.save(n,n.users[0],u,{...u,active:false},T1);
 if(action==='endSessions')A.endSessions(n,n.users[0],u.id,T1);
 if(action==='softDelete')A.softDelete(n,n.users[0],[u.id],T1);
 if(action==='restore'){A.softDelete(n,n.users[0],[u.id],T1);A.restore(n,n.users[0],u.id,T2);}
 assert.doesNotThrow(()=>validate(b,n));
});
test('account519 offline create then disable validates both linked audit images once',()=>{
 const {b,a,u}=pair();A.save(a,a.users[0],u,{...u,active:false},T1);assert.equal(a.v12.accountAudit292.length,2);assert.doesNotThrow(()=>validate(b,a));
});
test('account519 account and audit remain one queue group even with a batch size of one',()=>{
 const {b,a}=pair(),changes=D.diff(b,a),groups=Batch.batches(changes,a,1);
 assert.equal(groups.length,1);assert.deepEqual(groups[0],changes);
 assert(groups[0].some(c=>c.path[0]==='users'));assert(groups[0].some(c=>c.path[1]==='accountAudit292'));
});
for(const kind of ['actor','target','action','snapshot','orphan','secret','details','duplicate','created-clock'])test('account519 rejects forged audit '+kind,()=>{
 const {b,a,u}=pair(),r=a.v12.accountAudit292[0];
 if(kind==='actor')r.actorId='DRIVER1';
 if(kind==='target')r.targetUserId='DRIVER1';
 if(kind==='action')r.action='grantAnything';
 if(kind==='snapshot')r.after.name='Different from persisted user';
 if(kind==='orphan')a.users=a.users.filter(x=>x.id!==u.id);
 if(kind==='secret')r.after.passwordHash='SECRET-MUST-NOT-BE-STORED';
 if(kind==='details')r.details.securityChanged=false;
 if(kind==='duplicate')a.v12.accountAudit292.push(copy(r));
 if(kind==='created-clock')r.at=T2;
 assert.throws(()=>validate(b,a));
});
test('account519 nonadministrator cannot forge a correctly shaped audit under its own identity',()=>{
 const {b,a}=pair(),actor=b.users.find(x=>x.id==='DRIVER1'),r=a.v12.accountAudit292[0];r.actorId=actor.id;r.actorUsername=actor.username;r.after.updatedBy=actor.id;
 assert.throws(()=>validate(b,a,actor));
});
for(const action of ['edit','remove'])test('account519 immutable previous audit '+action+' is refused',()=>{
 const {a}=pair(),b=copy(a),n=copy(a);
 if(action==='edit')n.v12.accountAudit292[0].after.name='Tampered history';else n.v12.accountAudit292=[];
 assert.throws(()=>validate(b,n));
});
test('account519 rejects disabling a driver without session invalidation in the audit and user',()=>{
 const {a}=pair(),b=copy(a),n=copy(a),u=n.users.find(x=>x.username==='audit-driver519');A.save(n,n.users[0],u,{...u,active:false},T1);
 u.sessionVersion=0;n.v12.accountAudit292[0].after.sessionVersion=0;assert.throws(()=>validate(b,n));
});

const Merge635=require(path.join(S,'Resources/Raw/sync-merge.js'));
function oldStudentAudit635(){return{id:'STU-AUDIT292-SYNTHETIC',operationId:'STU-OP292-SYNTHETIC',table:'students',recordId:'SYN-STUDENT',studentId:'SYN-STUDENT',kind:'studentManagement292',action:'update',userId:'ADM',at:T0,before:{name:'Old'},after:{name:'New'}};}
test('partial sync snapshot preserves prior student audit and permits account creation without historical deletion',()=>{
 const b=baseline(),audit=oldStudentAudit635();b.v12.operationLedger=[audit];
 const local=copy(b),remote=copy(b);remote.v12.operationLedger=[];
 const merged=Merge635.mergeAcknowledged327(b,local,remote);
 assert.equal(merged.ok,true);assert.deepEqual(merged.database.v12.operationLedger,[audit]);
 add(merged.database);assert.doesNotThrow(()=>validate(b,merged.database));
 assert.deepEqual(merged.database.v12.operationLedger,[audit]);
});
test('missing local audit in merge is restored only from exact same-school known history',()=>{
 const b=baseline(),audit=oldStudentAudit635();b.v12.operationLedger=[audit];
 const l=copy(b),r=copy(b);l.v12.operationLedger=[];r.v12.operationLedger=[];
 const result=Merge635.merge(b,l,r);assert.equal(result.ok,true);assert.deepEqual(result.database.v12.operationLedger,[audit]);
});
test('tampering with immutable student audit remains a conflict and direct deletion is refused',()=>{
 const b=baseline();b.v12.operationLedger=[oldStudentAudit635()];
 const local=copy(b),remote=copy(b);local.v12.operationLedger[0].after.name='Forged';
 assert.equal(Merge635.merge(b,local,remote).ok,false);
 const candidate=copy(b);add(candidate);candidate.v12.operationLedger=[];
 assert.throws(()=>validate(b,candidate),/لا يمكن تغيير أو حذف سجل تدقيق/);
});
