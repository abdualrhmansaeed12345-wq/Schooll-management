'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const B=require('../../Resources/Raw/local-baseline428.js'),F=require('../../Resources/Raw/finance-core.js');
const {environment,fixture}=require('../Office495/helpers.cjs');
test('packed backup verified before pausing sync, original operation and base preserved',()=>{
 const db={settings:{schoolCode:'SCH-RESTOREAA',autoSync:true,syncEnabled:true},users:[{id:'m',role:'manager'}],v12:{tenant:{schoolId:'SCH-RESTOREAA',registered:true}},invoices:[{id:'1',total:100}],_localSyncAck317:{operations:[{id:'PENDING1',status:'Pending'}]}};
 const baseline=structuredClone(db);baseline.invoices[0].total=50;
 db._localSync302={baseDatabase:baseline};
 const packed=B.pack(db),serialized=JSON.stringify(packed);
 assert.ok(packed._localSync302.basePatch428);
 const before=B.restore(packed),after=B.prepareRecovery575(packed,'SCH-RESTOREAA');
 assert.deepEqual(after._localSync302,before._localSync302);
 assert.deepEqual(after._localSyncAck317,before._localSyncAck317);
 assert.deepEqual(after.invoices,before.invoices);
 assert.equal(after.settings.autoSync,false);assert.equal(after.settings.syncEnabled,false);
 assert.equal(after.settings.localRestoreAwaitingSyncSetup,true);
 assert.equal(JSON.stringify(packed),serialized);
 const tampered=structuredClone(packed);tampered.settings.autoSync=false;
 assert.throws(()=>B.prepareRecovery575(tampered,'SCH-RESTOREAA'));
 assert.throws(()=>B.prepareRecovery575(packed,'SCH-OTHERAA'));
});
test('outstanding receivables count each active invoice including approved online registration and ignore unrelated receipts',()=>{
 const db={settings:{baseCurrency:'YER'},invoices:[{id:'1',yearId:'Y1',total:100,paid:25},{id:'2',yearId:'Y1',total:50,paid:90},{id:'online',yearId:'Y1',total:60,source:'onlineRegistration',paid:0},{id:'foreign',yearId:'Y1',total:10,paid:2,currency:'SAR',baseExchangeRate:150},{id:'cancel',yearId:'Y1',total:900,active:false},{id:'old',yearId:'Y2',total:900}],payments:[{amount:999}]};
 const before=JSON.stringify(db),m=F.dashboardReceivables575(db,'Y1');
 assert.equal(m.due,1335);assert.equal(m.billed,1710);assert.equal(JSON.stringify(db),before);
});
test('batched office projection is equivalent to existing synchronous projection and excludes foreign branch',()=>{
 const {context:c}=environment(),{database,actor}=fixture('accountant'),before=JSON.stringify(database);
 const it=c.SchoolNativeApi337.officeProjectSteps575({database,actor});let step,n=0;
 do{step=it.next();if(!step.done){assert.equal(step.value,'office-read575');n++;}}while(!step.done);
 assert.ok(n>0);assert.equal(JSON.stringify(step.value),JSON.stringify(c.SchoolNativeOffice403.project({database,actor})));
 assert.deepEqual(Array.from(step.value.database.suppliers||[],r=>r.id),['SUP1']);
 assert.equal(JSON.stringify(database),before);
});
