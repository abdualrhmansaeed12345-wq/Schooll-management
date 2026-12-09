'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const T=require('../../Resources/Raw/workspace-transfer721.js'),S=require('../../Resources/Raw/reliable-sync.js');
const hash=b=>createHash('sha256').update(b).digest('hex');
test('transfer preserves JSON bytes, Arabic, split Unicode, lone surrogates, quotes and nested rows',async()=>{
 const d={students:Array.from({length:1800},(_,i)=>({id:i,name:'آفاق📝\"\\'.repeat(i%90),mark:i%3?null:i})),v12:{students:[]},s:'x'.repeat(192*1024-5)+'👩‍🎓\udaaa'};
 const expected=Buffer.from(JSON.stringify(d)),parts=[];T.begin('test',d);let offset=0;
 for(;;){assert.equal(T.take('wrong',offset),'invalid');assert.equal(T.take('test',offset+1),'invalid');
  const p=T.take('test',offset);if(p==='wait'){await new Promise(r=>setImmediate(r));continue;}
  if(p.startsWith('end:')){assert.equal(p,'end:'+expected.length);break;}
  const [digest,encoded]=p.split(':'),bytes=Buffer.from(encoded,'base64');assert.equal(hash(bytes),digest);assert(bytes.length<=192*1024);
  parts.push(bytes);offset+=bytes.length;
 }
 assert.deepEqual(Buffer.concat(parts),expected);T.close('test');assert.equal(T.take('test',offset),'invalid');
});
test('snapshot byte limit counts actual UTF-8 and separators; exceeding advertised storage retains original state',async()=>{
 const row={id:'a',name:'مدرسة📝'}, json=JSON.stringify(row),schoolId='SCH-LARGEQA',endpoint='https://fixture.invalid/api/sync';
 const bytes=Buffer.byteLength(JSON.stringify({students:[row]}));const body={action:'account_login',schoolId};let checks=0;
 const raw=async(_,q)=>q.action==='account_login'?{ok:true,schoolId,revision:3,adminKeyVerified:true,syncAuthorized:true,pagedBootstrap:{version:1,revision:3,metadata:{students:[]},collections:[{path:['students'],count:1}]}}:
 q.action==='admin_bootstrap_check'?(checks++,{ok:true,schoolId,revision:3,bootstrapComplete:true}):{ok:true,schoolId,revision:3,path:['students'],records:[{position:0,json,sha256:hash(json)}],hasMore:false,nextPosition:0};
 global.__schoolNativeHost=true;global.__schoolNativeWorkspaceChunks721=true;global.__schoolNativeMaxSnapshotBytes412=bytes;
 try{assert.deepEqual((await S.request(endpoint,body,raw)).database.students,[row]);
  global.__schoolNativeMaxSnapshotBytes412=bytes-1;await assert.rejects(S.request(endpoint,body,raw),{code:'BOOTSTRAP_PAGE_INVALID'});assert.equal(checks,1);
 }finally{delete global.__schoolNativeHost;delete global.__schoolNativeWorkspaceChunks721;delete global.__schoolNativeMaxSnapshotBytes412;}
});
