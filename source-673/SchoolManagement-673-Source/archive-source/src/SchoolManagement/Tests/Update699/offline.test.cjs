'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const H=require('../AcademicSync510/harness510.cjs'),Y=require('../Sync445/year-fixture.cjs');
const I=require('../../Resources/Raw/inventory-management292-core.js');
const F=require('../../Resources/Raw/finance-core.js');

test('invalid or unchanged inventory policy leaves the legacy database untouched',()=>{
 const db=Y.fixture(),admin=db.users[0],before=structuredClone(db),policy=I.readPolicyDraft(db);
 for(const [input,reason] of [[{},/لم تتغير/],[policy,/لم تتغير/],[{reorderLeadDays:''},/مدة التوريد/],[{defaultReorderLevel:'abc'},/إعادة الطلب/]]){
  assert.throws(()=>I.savePolicyDraft(db,admin,input),reason);
  assert.deepEqual(db,before);
 }
 I.savePolicyDraft(db,admin,{mode:'advanced'});
 assert.equal(db.settings.inventoryManagement292.mode,'advanced');
 const saved=structuredClone(db);
 assert.throws(()=>I.savePolicyDraft(db,admin,{mode:'advanced'}),/لم تتغير/);
 assert.deepEqual(db,saved);
});

test('offline receipt, duplicate rejection and immutable local outbox',async()=>{
 const h=H.harness({database:Y.fixture()}),db=h.database,admin=db.users[0];
 const auth={schoolId:db.settings.schoolCode,deviceId:'DEVICE699',userId:admin.id};
 const plan=(before,after)=>h.A.createJournal(db.settings.syncUrl,auth,{database:before,revision:1},after);
 const base=structuredClone(db),input={id:'LOCAL699',number:'R-699',date:'2026-11-01',type:'receipt',receiptKind:'income',partyName:'Synthetic',accountId:'CASH1',method:'cash',amount:150,description:'Synthetic income'};
 assert.equal(h.w.navigator.onLine,false);
 for(const [field,value,reason] of [['id','',/معرف العملية/],['number',' ',/أدخل رقم السند/],['amount',0,/مبلغاً موجباً/]]){
  assert.throws(()=>F.post(db,admin,{...input,[field]:value}),reason);
  assert.deepEqual(structuredClone(db),base);
 }
 F.post(db,admin,input);
 const posted=structuredClone(db);
 assert.throws(()=>F.post(db,admin,{...input,id:'DIFFERENT699',number:' r-699 '}),/رقم سند القبض مستخدم/);
 F.post(db,admin,input);
 assert.deepEqual(structuredClone(db),posted);
 const journal=await plan(base,db);
 assert.ok(journal.operations.length>0);
 assert.ok(journal.operations.every(o=>o.status==='Pending'&&o.payload.changes.length));
 assert.equal((await plan(posted,db)).operations.length,0);
 const old=structuredClone(posted);delete old.inventoryUnits292;
 const opened={...old,inventoryUnits292:[]};
 assert.equal((await plan(old,opened)).operations.length,0);
 opened.inventoryUnits292.push({id:'meter',name:'متر'});
 assert.ok((await plan(old,opened)).operations.length>0);
 if(process.env.SCHOOL_SQLITE699_FIXTURE)fs.writeFileSync(process.env.SCHOOL_SQLITE699_FIXTURE,JSON.stringify({...db,_localSyncAck317:journal}));
});
