'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),zlib=require('node:zlib'),{performance}=require('node:perf_hooks');
const {copyJson639}=require('../../Tools/LocalValidation512/json-copy639.cjs');
const A=require('../../Resources/Raw/student-attachments292-core.js');
const old=x=>JSON.parse(JSON.stringify(x));
test('fast copy preserves JSON semantics and detaches nested objects',()=>{
 const value=JSON.parse('{"__proto__":{"safe":true},"nested":{"value":1},"rows":[null,1]}');
 value.nil=undefined;value.number=NaN;value.rows.push(undefined,-0,Infinity);value.same=value.nested;
 const result=copyJson639(value);assert.deepEqual(result,old(value));
 result.nested.value=8;assert.equal(value.nested.value,1);assert.equal(result.same.value,1);assert.equal(Object.prototype.safe,undefined);
 for(const extra of [new Date(0),[1,,3],{toJSON(){return {custom:true};}},Object.defineProperty({},'a',{enumerable:true,get(){return 7;}})])assert.deepEqual(copyJson639(extra),old(extra));
 const cycle={};cycle.self=cycle;assert.throws(()=>copyJson639(cycle));assert.throws(()=>copyJson639(1n));
});
function crc32(b){let c=0xffffffff;for(const byte of b){c^=byte;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);tail.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([head,name,data,tail]);}
function png(seed){const w=100,h=100,head=Buffer.alloc(13);head.writeUInt32BE(w);head.writeUInt32BE(h,4);head[8]=8;head[9]=2;
 const bytes=crypto.createHash('sha256').update(String(seed)).digest();
 const raw=Buffer.alloc(h*(1+w*3));for(let y=0;y<h;y++)crypto.randomFillSync(raw,y*(1+w*3)+1,w*3);
 bytes.copy(raw,1);return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
test('five years, 1200 student records and 3600 actual synthetic PNG bodies: compare clone and preserve every byte',()=>{
 const db={settings:{academicYearId:'Y5'},years:[],students:[],studentAttachments292:[],v12:{operationLedger:[]}};
 let mediaBytes=0;
 for(let year=1;year<=5;year++){
  db.years.push({id:'Y'+year,closed:year<5});
  for(let i=0;i<240;i++){
   const id='Y'+year+'-S'+String(i).padStart(4,'0');db.students.push({id,studentNo:id,yearId:'Y'+year});
   for(const typeId of ['studentPhoto','birthCertificate','guardianIdentity']){
    const file=png(id+typeId),data='data:image/png;base64,'+file.toString('base64');mediaBytes+=file.length;
    db.studentAttachments292.push({id:id+'-'+typeId,studentId:id,yearId:'Y'+year,typeId,data,size:file.length,mime:'image/png',current:true,status:'approved'});
   }
  }
 }
 assert.equal(db.studentAttachments292.length,3600);assert(mediaBytes>96*1024*1024);
 const t=performance.now(),fast=copyJson639(db),fastMs=performance.now()-t;
 assert.deepEqual(fast,db);fast.studentAttachments292[0].status='rejected';assert.equal(db.studentAttachments292[0].status,'approved');fast.studentAttachments292[0].status='approved';
 const start=performance.now(),legacy=old(db),legacyMs=performance.now()-start;assert.deepEqual(fast,legacy);
 console.log(JSON.stringify({years:5,students:1200,attachments:3600,mediaBytes,fastCopyMs:Math.round(fastMs),legacyJsonMs:Math.round(legacyMs)}));
 const admin={id:'A',username:'admin',role:'admin',active:true};
 const plan=A.bulkPlan597(db,admin,[{name:'Y5-S0239.png'}],'birthCertificate');assert.match(plan[0].error,/مرفق حالي/);
 db.students.push({id:'DUP',studentNo:'Y5-S0239'});assert.match(A.bulkPlan597(db,admin,[{name:'Y5-S0239.png'}],'birthCertificate')[0].error,/مكرر/);
});

test('small attachment page approval reuses only matching saved bodies, preserves changed/new data',async()=>{
 const P=require('../../Resources/Raw/local-save-parts403.js');
 const hash=async text=>crypto.createHash('sha256').update(text).digest('hex');
 const planner=P.create({hash,streamJournal408:true,retainLargeParts409:true,hashConcurrency:4});
 const db={settings:{schoolCode:'SCH-TEST639'},studentAttachments292:Array.from({length:128},(_,i)=>({id:'ATT-'+i,status:'pending_review',data:'data:image/png;base64,'+png(i).toString('base64')}))};
 const original=JSON.stringify(db),baseline=await planner.prepare(db);
 const updated=copyJson639(db);updated.studentAttachments292[0].status='approved';
 updated.studentAttachments292[1].data='data:image/png;base64,'+png('replacement').toString('base64');
 const plan=await planner.prepare(updated,baseline.manifest);
 assert.equal(plan.changes.length,1);const page=plan.changes[0].pages[0],rows=JSON.parse(page.json);
 assert.equal(page.reuseMedia617,true);assert.equal(rows[0].status,'approved');assert.equal(rows[1].data,updated.studentAttachments292[1].data);
 for(let i=0;i<rows.length;i++)if(i!==1)assert.deepEqual(rows[i].data,{$schoolReuseBlob617:await hash(db.studentAttachments292[i].data)});
 assert(plan.changedBytes<100*1024);assert.equal(JSON.stringify(db),original);
 const next=await planner.prepare(updated,plan.manifest);assert.equal(next.changes.length,0);
 console.log(JSON.stringify({attachmentPageOriginalBytes:Buffer.byteLength(JSON.stringify(updated.studentAttachments292)),attachmentPageUpdateBytes:plan.changedBytes}));
});
