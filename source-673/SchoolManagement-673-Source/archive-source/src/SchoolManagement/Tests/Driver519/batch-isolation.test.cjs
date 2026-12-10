'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const S=process.env.SCHOOL_DRIVER519_SOURCE||path.resolve(__dirname,'../..');
const F=require(path.join(S,'Tests/Transport509/fixture.cjs')),A=require(path.join(S,'Resources/Raw/account-management292.js')),D=require(path.join(S,'Resources/Raw/operation-delta250.js')),B=require(path.join(S,'Resources/Raw/operation-batch305.js'));
test('driver519 account audit stays with its account without absorbing an unrelated financial transaction',()=>{
 const before=F.fixture();before.users=before.users.filter(u=>u.id!=='DRIVER2');const after=structuredClone(before);
 const user=A.save(after,after.users[0],null,{name:'Synthetic new driver',username:'isolated-driver519',role:'driver',staffId:'D2',active:true,dataScope:'school'},'2026-11-16T00:00:00.000Z').user;
 // A graph-planner fixture only: monetary semantics are covered by the existing
 // financial/transport suites; this tests separation and lossless delta bytes.
 after.financialVouchers??=[];after.financialVouchers.push({id:'UNRELATED-FINANCE519',number:'SYNTHETIC519',type:'receipt',studentId:'S1',yearId:'Y1',amount:75,currency:'YER',status:'posted'});
 const changes=D.diff(before,after),wire=JSON.stringify(changes),groups=B.batches(changes,after,1);
 const account=groups.find(g=>g.some(c=>c.path[0]==='users'&&String(c.path[1]?.id)===String(user.id)));
 assert(account&&account.some(c=>c.path[0]==='v12'&&c.path[1]==='accountAudit292'&&c.path.length===3));
 const financial=groups.find(g=>g.some(c=>c.path[0]==='financialVouchers'&&c.path[1]?.id==='UNRELATED-FINANCE519'));
 assert(financial&&financial!==account,'An unrelated financial document retains its own transaction');
 assert.equal(JSON.stringify(changes),wire);assert.equal(groups.flat().length,changes.length);assert.equal(new Set(groups.flat()).size,changes.length);
 assert(D.equal(D.apply(before,changes),D.apply(before,groups.flat())),'Grouping preserves exactly the same target image');
});
