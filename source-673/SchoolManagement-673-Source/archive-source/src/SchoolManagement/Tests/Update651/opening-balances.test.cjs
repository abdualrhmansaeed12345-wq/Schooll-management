'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const Q=require('../Sync445/year-fixture.cjs');
test('651: credit exclusion is per currency and creates no excluded opening audit',()=>{
 const db=Q.fixture(),user=db.users[0];
 db.openingBalances.push({id:'LEGACY-USD651',number:'LEGACY-USD651',yearId:1,studentId:'S1',partyId:'S1',partyType:'student',amount:20,side:'credit',currency:'USD',status:'posted',date:'2026-09-01'});
 const policy={creditBalances:false},p=Q.C.preview(db,user,{fromYearId:1,toYearId:2,policy});
 assert.equal(p.issues.length,0);assert.equal(p.opening.find(r=>r.partyId==='S1'&&r.currency==='YER').amount,600);
 assert(!p.opening.some(r=>r.partyId==='S1'&&r.currency==='USD'));
 const oldAudit=db.v12.operationLedger.length;
 const result=Q.C.commit(db,user,{fromYearId:1,toYearId:2,policy:p.policy,previewSignature:p.signature});
 const pupil=result.opening.filter(r=>r.partyType==='student'&&r.partyId==='S1');
 assert.equal(pupil.length,1);assert.equal(pupil[0].currency,'YER');assert.equal(pupil[0].amount,600);
 assert(!db.openingBalances.some(r=>String(r.yearId)==='2'&&r.partyId==='S1'&&r.currency==='USD'));
 assert(!db.v12.operationLedger.slice(oldAudit).some(r=>r.table==='openingBalances'&&r.after?.partyId==='S1'&&r.after?.currency==='USD'));
 assert(db.openingBalances.some(r=>r.id==='LEGACY-USD651'));
});
test('651: selected opening rows match reviewed signed balances by party and currency',()=>{
 const db=Q.fixture(),p=Q.preview(db),result=Q.close(db);
 const key=r=>JSON.stringify([r.partyType,String(r.partyId||r.accountId),String(r.currency).toUpperCase(),Math.round(Number(r.amount)*100)]);
 const expected=p.opening.map(key).sort();
 assert.deepEqual(result.opening.map(r=>key({...r,amount:r.side==='credit'?-r.amount:r.amount})).sort(),expected);
 assert.equal(new Set(result.opening.map(r=>r.id)).size,result.opening.length);
});
