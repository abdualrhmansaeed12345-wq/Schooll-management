'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {host, background} = require('../LazyRecords725/records-host.cjs');

function mounted() {
 const h = host(513);
 const {api} = background(h);
 const receipt = {sha:'a'.repeat(64), sequence:'stored-751', schoolId:'SCH-ABCDEFGH', isDemo:false};
 h.root.__schoolNativeMediaReceipt723 = receipt;
 return {h, api, receipt};
}

test('serialized local save with projected records uses the real disk receipt without a planner candidate', async () => {
 const {h, api, receipt} = mounted();
 try {
  const json = h.root.SchoolLazyMedia723.stringify(h.database);
  const result = await api.prepare({json, schoolId:receipt.schoolId});
  assert.match(result.payload, /^LAZY723:/);
  assert.equal(result.localParts403.candidateId, undefined);
  const packet = JSON.parse(Buffer.from(result.payload.slice(8),'base64'));
  assert.equal(packet.baseSha,receipt.sha);
  assert.equal(packet.schoolId,receipt.schoolId);
  assert.match(packet.requestId,/^LOCAL403-/);
  assert.deepEqual(packet.database, JSON.parse(json));
  assert.equal(api.localPacketCurrent403(result),true);
  h.root.__schoolNativeMediaReceipt723 = {...receipt,sha:'b'.repeat(64)};
  assert.equal(api.localPacketCurrent403(result),false);
  h.root.__schoolNativeMediaReceipt723 = {...receipt,schoolId:'SCH-OTHER'};
  await assert.rejects(api.prepare({json,schoolId:receipt.schoolId}), {code:'LOCAL_STARTUP_INVALID447'});
  delete h.root.__schoolNativeMediaReceipt723;
  await assert.rejects(api.prepare({json,schoolId:receipt.schoolId}), {code:'LOCAL_STARTUP_INVALID447'});
 } finally { api.stop(); }
});

test('a real page-planner limit can fall back to a checked full request without claiming a new manifest',async()=>{
 const {h,api,receipt}=mounted();
 // Reduce the planner's documented test budget so a tiny synthetic fixture exercises its overflow path.
 h.root.__schoolBackgroundWorkerSource349 += '\n;{const original=globalThis.SchoolLocalSaveParts403.create;globalThis.SchoolLocalSaveParts403={create: options=>original({...options,maxEntries:2})};}';
 try {
  const result=await api.packet370({database:h.database,schoolId:receipt.schoolId,endpoint:'https://synthetic.invalid/api/sync'},()=>true);
  assert.match(result.payload,/^LAZY723:/);
  assert.equal(result.localParts403.candidateId,undefined);
  assert.equal(result.localParts403.baseSha,receipt.sha);
  assert.ok(api.localPacketCurrent403(result));
  h.root.__schoolNativeMediaReceipt723={...receipt,isDemo:true};
  await assert.rejects(api.packet370({database:h.database,schoolId:receipt.schoolId},()=>true),{code:'LOCAL_STARTUP_INVALID447'});
 } finally {api.stop();}
});

test('the exact login baseline can return only its proof to the caller retaining the verified input',async()=>{
 const {h,api}=mounted();
 try {
  const snap=h.database, expected=h.signature(snap);
  const check=async retainCallerCopy752=>api.verifyBaseline730({sourceKind:'exact',signature:expected,database:snap,retainCallerCopy752},()=>true);
  const full=await check(false),compact=await check(true);
  assert.equal(compact.matchedSignature,expected);assert.equal(compact.proof.hash,full.proof.hash);
  assert.ok(full.database);assert.equal('database' in compact,false);
 } finally {api.stop();}
});

test('a paged student directory sorts scalar keys with a bounded number of native reads',()=>{
 const h=host(1),w=h.root;
 const size=2304,parts=[],students=[];
 for(let at=0;at<size;at++){
  students.push({id:'S'+at,fullName:'طالب '+((at*1151)%size),gender:at%2?'أنثى':'ذكر',classId:'C'+at%3,note:'x'.repeat(4608)});
 }
 for(let at=0;at<size;at+=128){
  const json=JSON.stringify(students.slice(at,at+128)),hash=h.sha(json);parts.push(hash);h.pages.set(hash,json);
 }
 const input = {settings:{schoolCode:'SCH-ABCDEFGH'},students:{$schoolLazyArray725:1,count:size,parts},classes:[],enrollments:[],guardians:[]};
 w.db=w.SchoolLazyMedia723.hydrate(vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(input))+')',h.context));
 w.currentUser={id:'A',role:'admin',isFullAdmin:true};w.__schoolQuery326=w.__schoolNativeHost=true;w.schoolAppNavigate=()=>true;
 h.load('query326.js');
 const start=performance.now(),page=w.SchoolQuery326.preview336({collection:'students',yearId:'*',limit:20});
 const ms=Math.round(performance.now()-start);
 console.log(JSON.stringify({students:size,visible:page.rows.length,pageReads:h.counts.pages,elapsedMs:ms}));
 assert.equal(page.total,size);assert.equal(page.genderCounts.boys,size/2);assert.equal(page.genderCounts.girls,size/2);
 assert.equal(page.classTotal,3);assert.equal(page.rows[0].fullName,'طالب 0');assert.equal(page.rows[19].fullName,'طالب 19');
 assert.ok(h.counts.pages <= parts.length+20, 'native reads must scale with pages and visible students');
 w.currentUser={id:'T',role:'teacher'};
 assert.equal(w.SchoolQuery326.preview336({collection:'students',yearId:'*',limit:20}),null);
});
