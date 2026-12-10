'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../../Resources/Raw/close-readiness268.js'),'utf8');
test('financial screens skip only academic checks, on both preview and confirmation',async()=>{
 const issue={studentId:'S1',subjectId:'MAT',type:'term',status:'missing'};
 const policy={readiness:()=>[issue],*readinessSteps378(){yield issue;},createReadSnapshotScope377:()=>({read:fn=>fn(),dispose(){},release(){},close(){}})};
 const root={SchoolGradePolicyCore:policy};
 vm.runInNewContext(source,{window:root,globalThis:root,setTimeout,performance});
 const api=root.SchoolCloseReadiness268, data={settings:{academicYearId:'Y1'},invoices:[{id:'I1',yearId:'Y1',date:'2026-11-01',status:'draft'}],v12:{}};
 const scope={yearId:'Y1',kind:'annual',from:'2026-01-01',to:'2026-12-31'};
 assert.ok(api.pending(data,scope).some(x=>x.academic));
 const financial={...scope,financialOnly:true};
 assert.deepEqual(Array.from(api.pending(data,financial),x=>x.id),['I1']);
 assert.deepEqual(Array.from(await api.pendingAsync378(data,financial),x=>x.id),['I1']);
 assert.throws(()=>api.assertReady(data,financial),/عمليات تشغيلية أو مالية معلقة/);
 data.invoices[0].status='posted';
 assert.doesNotThrow(()=>api.assertReady(data,financial));
 assert.throws(()=>api.assertReady(data,scope),/نتائج أكاديمية/);
});
