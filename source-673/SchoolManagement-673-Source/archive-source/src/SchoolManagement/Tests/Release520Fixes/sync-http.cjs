'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const L = require('../Sync445/year-fixture.cjs');
const UI = require('../Sync445/year-creation-ui-fixture.cjs');
const D = require('../../Resources/Raw/operation-delta250.js');
const Academic = require('../../Resources/Raw/academic-core.js');

const oldOrigin = process.env.SCHOOL520_ORIGINAL_ORIGIN;
const fixedOrigin = process.env.SCHOOL520_FIXED_ORIGIN;
const bootstrap = process.env.SCHOOL_BOOTSTRAP_KEY;
assert([oldOrigin,fixedOrigin].every(origin => /^http:\/\/127\.0\.0\.1:[0-9]+$/.test(origin || '')));
assert(bootstrap?.startsWith('synthetic-'));
const hash = data => crypto.createHash('sha256').update(data).digest('hex');

async function post(origin, path, body, headers = {}) {
 const response = await fetch(origin + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body), signal: AbortSignal.timeout(90000)
 });
 const result = await response.json();
 assert(response.ok, JSON.stringify(result));
 return result;
}
async function seed() {
 const schoolId = 'SCH-TST520' + crypto.randomBytes(5).toString('hex').toUpperCase();
 const password = crypto.randomBytes(24).toString('hex');
 const token = crypto.randomBytes(32).toString('hex');
 const salt = crypto.randomBytes(16).toString('hex');
 let database = L.fixture({withTarget:false});
 Academic.init(database);
 const preparation = await UI.prepare(database);
 database = preparation.after;
 database.settings.schoolCode = schoolId;
 database.v12.tenant.schoolId = schoolId;
 Object.assign(database.users[0], {
  passwordSalt:salt, passwordHash:'PBKDF2-SHA256$600000$' + crypto.pbkdf2Sync(password,salt,600000,32,'sha256').toString('hex'),
  passwordAlgorithm:'pbkdf2-sha256', mustChangePassword:false, passwordChangedAt:'2026-10-01T00:00:00Z'
 });
 database.studentDocuments = [];
 database.examResults = [];
 const result = await post(fixedOrigin,'/api/internal/native-import', {
  format:'school-ack317-export337',meta:{schoolId,revision:0,tokenHash:hash(token)},
  database,operations:[],transactions:[],parts:[],changes:[],devices:{},deviceCommands:[]
 }, {'X-Bootstrap-Key':bootstrap});
 assert.equal(result.roundtripVerified,true);
 return {database,revision:0,auth:{schoolId,username:database.users[0].username,password,token,deviceId:'SYNTHETIC520-A',installationId:'SYNTHETIC520-A'}};
}
function wire(state, changes, description) {
 const transactionId=changes.length>1?'TX-TEST520-'+crypto.randomUUID():undefined;
 const batches = Array.from({length:Math.ceil(changes.length/50)},(_,i)=>changes.slice(i*50,i*50+50));
 return batches.map((batch,index)=>{
  const payload = {changes:batch,...(transactionId?{transactionId,partCount:batches.length,partIndex:index,commit:index===batches.length-1}:{})};
  const payloadJson=JSON.stringify(payload);
  return {operationId:'OP-TEST520-'+crypto.randomUUID(),entityType:description,entityId:'Synthetic520',
   action:description==='examResults'?'Delete':'Create',createdAt:new Date().toISOString(),
   baseRevision:state.revision,payload,payloadJson,payloadHash:hash(payloadJson)};
 });
}
const push=(origin,state,ops)=>post(origin,'/api/sync',{...state.auth,action:'sync_push',operations:ops});
const status=(state,op)=>post(fixedOrigin,'/api/sync',{...state.auth,action:'sync_status',operationIds:[op.operationId]});
async function pull(state) {
 const response = await post(fixedOrigin,'/api/sync',{...state.auth,deviceId:'SYNTHETIC520-B',installationId:'SYNTHETIC520-B',action:'sync_pull',after:state.revision});
 assert.equal(response.deltaFrom,state.revision);
 assert(!response.hasMore);
 state.revision=response.revision;
 state.database=D.apply(state.database,response.changes);
 return response;
}
async function retestOriginal(state,ops,rejection) {
 const baseline=await push(oldOrigin,state,ops),final=ops.at(-1);
 assert(baseline.rejectedOperations.some(row=>row.operationId===final.operationId && row.errorCode===rejection), JSON.stringify(baseline));
 const failed=(await status(state,final)).operations[0];
 assert.equal(failed.phase,'Failed');
 assert.equal(failed.revision,0);
 assert.equal(failed.payloadHash,final.payloadHash);
 const corrected=await push(fixedOrigin,state,ops);
 assert.equal(corrected.rejectedOperations.length,0,JSON.stringify(corrected.rejectedOperations));
 assert(corrected.operations.some(item=>item.operationId===final.operationId && item.status==='Applied'));
 const applied=(await status(state,final)).operations[0];
 assert.equal(applied.phase,'Applied');
 assert.equal(applied.payloadHash,final.payloadHash);
 const retry=await push(fixedOrigin,state,ops);
 assert.equal(retry.serverRevision,corrected.serverRevision);
 assert(retry.operations.every(item=>item.alreadyApplied));
 for(const op of ops)assert.equal(hash(op.payloadJson),op.payloadHash);
 await pull(state);
}
async function reject(state,changes,acceptedCodes) {
 const ops=wire(state,changes,'SyntheticNegative');
 const response=await push(fixedOrigin,state,ops);
 assert(response.rejectedOperations.some(row=>row.operationId===ops.at(-1).operationId&&acceptedCodes.includes(row.errorCode)),JSON.stringify(response));
 assert.equal((await status(state,ops.at(-1))).operations[0].revision,0);
}
async function run() {
 const documents=await seed(),d=documents.database;
 const row={id:'TD-synthetic-520',type:'transferLetter',studentId:'S1',yearId:'1',createdAt:'2026-11-16T16:00:00.000Z',
  date:'2026-11-16',reference:'QA520',recipient:'Synthetic recipient',toSchool:'Synthetic school',toClass:'Synthetic grade',
  issuedBy:d.users[0].username,documentKey:'transfer-letter|S1|1|QA520'};
 const create={path:['studentDocuments',{id:row.id}],beforeExists:false,before:null,afterExists:true,after:row};
 await retestOriginal(documents,wire(documents,[create],'studentDocuments'),'DOMAIN_GUARD_NOT_PORTED');
 assert(D.equal(documents.database.studentDocuments,[row]));
 const forged={...row,id:'TD-synthetic-forged',studentId:'INVENTED',documentKey:'transfer-letter|INVENTED|1|QA520'};
 await reject(documents,[{...create,path:['studentDocuments',{id:forged.id}],after:forged}],['BUSINESS_RULE_REJECTED']);
 const duplicate={...row,id:'TD-synthetic-duplicate'};
 await reject(documents,[{...create,path:['studentDocuments',{id:duplicate.id}],after:duplicate}],['BUSINESS_RULE_REJECTED']);
 await reject(documents,[{...create,beforeExists:true,before:row,afterExists:false,after:null}],['BUSINESS_RULE_REJECTED']);
 const updated=structuredClone(documents.database);updated.studentDocuments[0].recipient='Updated synthetic recipient';
 const update=await push(fixedOrigin,documents,wire(documents,D.diff(documents.database,updated),'studentDocuments'));
 assert.equal(update.rejectedOperations.length,0,JSON.stringify(update));
 await pull(documents);
 assert.equal(documents.database.studentDocuments[0].recipient,'Updated synthetic recipient');
 console.log('transfer-letter: old rejection, original ACK, second-device pull, idempotent retry, three forbidden changes, and authorized edit passed');

 const year=await seed(),prior=year.database;
 const planned=(await UI.create(structuredClone(prior))).after;
 assert.notEqual(planned.settings.academicYearId,prior.settings.academicYearId);
 const ledger=prior.v12.operationLedger,after=planned.v12.operationLedger;
 assert(after.length>ledger.length);
 assert(D.equal(after.slice(0,ledger.length),ledger));
 const changes=D.diff(prior,planned).filter(c=>!(c.path[0]==='v12'&&c.path[1]==='operationLedger'));
 changes.unshift({path:['examResults'],beforeExists:true,before:[],afterExists:false,after:null});
 changes.push({path:['v12','operationLedger'],beforeExists:true,before:ledger,afterExists:true,after});
 const altered=structuredClone(changes);
 altered.at(-1).after[0].kind='forged-history';
 await reject(year,altered,['YEAR_AUDIT_HISTORY_IMMUTABLE']);
 assert.equal(year.revision,0);
 await retestOriginal(year,wire(year,changes,'examResults'),'YEAR_AUDIT_HISTORY_IMMUTABLE');
 assert.equal(year.database.settings.academicYearId,planned.settings.academicYearId);
 assert(D.equal(year.database.examResults,[]));
 assert(D.equal(year.database.v12.operationLedger.slice(0,ledger.length),ledger));
 assert.equal(year.database.v12.operationLedger.length,after.length);
 console.log('year: legacy ledger append, empty exams compatibility, original ACK, independent pull, unchanged historical ledger, exact retry, and rejection of rewritten history passed');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
