'use strict';
// Only an isolated loopback API/PG fixture. This creates a unique synthetic school.
// Finance rows and balanced journal come exclusively from the real Finance.post implementation.
const {test,before}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const isolated=process.env.SCHOOL_REPLAY764_DIR;
const artifact=isolated?path.resolve(isolated):path.join(root,'artifacts/SyncRepair461-20261027');
const fixture=JSON.parse(fs.readFileSync(path.join(artifact,'ApiFixture461/fixture-public.json'),'utf8'));
assert.equal(fixture.loopbackOnly,true);
if(isolated){
 for(const port of [fixture.apiPort,fixture.pgPort])assert(Number.isSafeInteger(port)&&port>=1024&&port<=65535);
 assert.notEqual(fixture.apiPort,fixture.pgPort);assert.equal(fixture.ownedProcess,Number(process.env.SCHOOL_REPLAY764_OWNER));
}else{assert.equal(fixture.pgPort,55461);assert.equal(fixture.apiPort,51461);}
const origin='http://127.0.0.1:'+fixture.apiPort;
const api=origin+'/api/sync',schoolId='SCH-RECEIPT461'+crypto.randomBytes(4).toString('hex').toUpperCase(),token='SYNTHETIC-461-TOKEN',deviceId='SYNTHETIC-RECEIPT461-DEVICE';
const user={id:'admin461',username:'qaadmin',password:'Synthetic-461-Password',role:'admin',isFullAdmin:true,active:true},credentials={schoolId,username:user.username,password:user.password,token,deviceId};
if(isolated){
 const salt=crypto.randomBytes(16).toString('hex');
 user.passwordSalt=salt;
 user.passwordHash='PBKDF2-SHA256$100000$'+crypto.pbkdf2Sync(credentials.password,salt,100000,32,'sha256').toString('hex');
 user.passwordAlgorithm='pbkdf2-sha256';user.mustChangePassword=false;delete user.password;
 credentials.installationId=deviceId;
}
const sha=x=>crypto.createHash('sha256').update(x).digest('hex'),copy=x=>structuredClone(x),canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const financeFile=path.join(raw,'finance-core.js'),originalFinance=fs.readFileSync(financeFile,'utf8'),anchor='return {postBookCost737,';
assert.equal(originalFinance.split(anchor).length,2,'The private init exposure must match exactly one real export');
const financeModule={exports:{}},sandbox={module:financeModule,exports:financeModule.exports,require:createRequire(financeFile),structuredClone,Date,console,Intl,setTimeout,clearTimeout};
vm.runInNewContext(originalFinance.replace(anchor,'return {init,postBookCost737,'),sandbox,{filename:financeFile});
const F=financeModule.exports,D=require(path.join(raw,'operation-delta250.js'));
let baseline,localAfter,operation,receipt,appliedRevision,serverAfter,firstChanges;
const record={test:'actual-finance-core-receipt-100-old-outbox-replay461',schoolId,synthetic:true,finalBinary:JSON.parse(fs.readFileSync(path.join(artifact,'ApiFixture461/FINAL_BINARY461.json'),'utf8')),sourceHashes:{finance:sha(originalFinance),delta:sha(fs.readFileSync(path.join(raw,'operation-delta250.js')))},checks:[]};
async function call(packet){const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...credentials,...packet})});return {http:response.status,...await response.json()};}
function metrics(db){const vouchers=db.financialVouchers.filter(v=>v.id===receipt.id),entries=db.v12.journalEntries.filter(j=>j.sourceType==='voucher'&&j.sourceId===receipt.id),lines=db.v12.journalLines.filter(l=>entries.some(j=>j.id===l.journalId));return {vouchers:vouchers.length,entries:entries.length,lines:lines.length,amount:vouchers.reduce((n,v)=>n+v.amount,0),debit:lines.reduce((n,l)=>n+Number(l.debit||0),0),credit:lines.reduce((n,l)=>n+Number(l.credit||0),0),cashBalance:F.balance(db,'CASH461')};}
function persist(){fs.writeFileSync(path.join(artifact,'financial-replay-http461-results.json'),JSON.stringify(record,null,2));}
before(async()=>{
 const year={id:'Y-461',name:'Synthetic 2026',start:'2026-01-01',end:'2026-12-31',active:true,status:'open'};
 baseline={settings:{schoolCode:schoolId,schoolName:'Synthetic receipt replay school',academicYearId:year.id,baseCurrency:'YER',workspaceOfficialAuthenticated:true},users:[copy(user)],staff:[],students:[],classes:[],years:[copy(year)],financialAccounts:[{id:'CASH461',name:'Synthetic cash',type:'cash',currency:'YER',active:true,openingBalance:0}],v12:{tenant:{schoolId,registered:true,revision:1},years:[copy(year)],notifications:[]}};
 F.init(baseline);localAfter=copy(baseline);
 receipt=F.post(localAfter,localAfter.users[0],{id:'V-RECEIPT461',number:'R-461-100',type:'receipt',amount:100,accountId:'CASH461',method:'cash',date:'2026-10-27',currency:'YER',partyName:'Synthetic payer',description:'Synthetic general receipt for immutable replay proof'});
 const changes=D.diff(baseline,localAfter),payload={changes},payloadJson=JSON.stringify(canonical(payload));
 operation={operationId:'OP-'+crypto.randomUUID(),entityType:'financialVouchers',entityId:receipt.id,action:'Create',payload,payloadJson,payloadHash:sha(payloadJson),createdAt:new Date().toISOString(),baseRevision:1};
 record.changes=changes.map(c=>c.path);record.operationId=operation.operationId;record.payloadHash=operation.payloadHash;
 assert.ok(changes.length>0&&changes.length<=50,'A normal single immutable operation is required');
 assert.deepEqual(metrics(localAfter),{vouchers:1,entries:1,lines:2,amount:100,debit:100,credit:100,cashBalance:100});
 const exported={format:'school-ack317-export337',meta:{schoolId,revision:1,tokenHash:sha(token)},database:baseline,operations:[],transactions:[],parts:[],changes:[],devices:{},deviceCommands:[]};
 const imported=await fetch(origin+'/api/internal/native-import',{method:'POST',headers:{'Content-Type':'application/json','X-Bootstrap-Key':fixture.testBootstrapKey},body:JSON.stringify(exported)});
 const importResult=await imported.json();assert.equal(imported.ok,true,JSON.stringify(importResult));assert.equal(importResult.roundtripVerified,true);
 const health=await call({action:'health'});assert.equal(health.rejectedRepair461Version,1,JSON.stringify(health));
 persist();
});
test('actual Finance.post receipt 100 passes the complete HTTP/native business rules once',async()=>{
 const result=await call({action:'sync_push',operations:[operation]});record.firstPush={http:result.http,ok:result.ok,rejectedOperations:result.rejectedOperations,acknowledgedOperationIds:result.acknowledgedOperationIds};persist();
 assert.equal(result.ok,true,JSON.stringify(result));assert.deepEqual(result.rejectedOperations,[],JSON.stringify(result));assert.deepEqual(result.acknowledgedOperationIds,[operation.operationId]);
 const status=await call({action:'sync_status',operationIds:[operation.operationId]});const row=status.operations[0];assert.equal(row.phase,'Applied');assert.equal(row.payloadHash,operation.payloadHash);assert.ok(row.revision>1);appliedRevision=row.revision;record.appliedRevision=appliedRevision;record.checks.push('Full native validation and durable Applied status');persist();
});
test('server pull contains exactly one receipt, one journal, two balanced lines, and amount 100',async()=>{
 assert.ok(appliedRevision,'The initial application must have succeeded');
 const pulled=await call({action:'sync_pull',after:1});assert.equal(pulled.ok,true);assert.equal(pulled.hasMore,false);assert.equal(pulled.deltaFrom,1);assert.equal(pulled.revision,appliedRevision);firstChanges=copy(pulled.changes);serverAfter=D.apply(baseline,pulled.changes);
 assert.deepEqual(metrics(serverAfter),{vouchers:1,entries:1,lines:2,amount:100,debit:100,credit:100,cashBalance:100});record.firstServerMetrics=metrics(serverAfter);record.checks.push('Actual server delta reconstructs receipt and balanced journal exactly once');persist();
});
test('restored old outbox with identical OperationId and PayloadHash replays without a second effect',async()=>{
 assert.ok(appliedRevision&&serverAfter,'Prior server proof must exist');
 const oldOutbox=copy(operation),pre=await call({action:'sync_status',operationIds:[oldOutbox.operationId]});assert.equal(pre.operations[0].phase,'Applied');assert.equal(pre.operations[0].revision,appliedRevision);
 const replay=await call({action:'sync_push',operations:[oldOutbox]});assert.equal(replay.ok,true,JSON.stringify(replay));assert.deepEqual(replay.rejectedOperations,[]);assert.deepEqual(replay.acknowledgedOperationIds,[oldOutbox.operationId]);
 const status=await call({action:'sync_status',operationIds:[oldOutbox.operationId]});assert.equal(status.operations[0].phase,'Applied');assert.equal(status.operations[0].revision,appliedRevision);assert.equal(status.operations[0].payloadHash,oldOutbox.payloadHash);
 const tail=await call({action:'sync_pull',after:appliedRevision});assert.equal(tail.revision,appliedRevision);assert.equal(tail.serverRevision,appliedRevision);assert.deepEqual(tail.changes,[]);record.replayRevision=tail.revision;record.checks.push('Restored exact original replays with identical receipt revision and zero new server changes');persist();
});
test('full server delta after replay still has one financial effect and stable amount/revision',async()=>{
 assert.ok(appliedRevision&&serverAfter);
 const pulled=await call({action:'sync_pull',after:1});assert.equal(pulled.revision,appliedRevision);assert.deepEqual(pulled.changes,firstChanges);
 const restored=D.apply(copy(baseline),pulled.changes);assert.deepEqual(metrics(restored),{vouchers:1,entries:1,lines:2,amount:100,debit:100,credit:100,cashBalance:100});
 record.finalServerMetrics=metrics(restored);record.finalRevision=pulled.revision;record.checks.push('Fresh restore reconstruction proves voucher/journal counts, amounts, balance, and revision remain unchanged');record.passed=true;persist();
});
