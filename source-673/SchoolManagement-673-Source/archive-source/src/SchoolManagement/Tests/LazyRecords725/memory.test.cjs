'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),{spawnSync}=require('node:child_process');
for(const mode of ['public','internal'])test('131072 historical rows retain working behavior under128MiB V8 old heap: '+mode,{timeout:180000},()=>{
 const result=spawnSync(process.execPath,['--max-old-space-size=128',path.join(__dirname,'memory725.cjs'),mode],{encoding:'utf8',timeout:170000,maxBuffer:1024*1024});
 assert.equal(result.status,0,result.stderr||result.error?.message||result.signal);const report=JSON.parse(result.stdout);assert.equal(report.rows,131072);assert(report.logicalTextBytesAtLeast>=256*1024*1024);assert(report.cache.cachedPages<=256);assert(report.cache.cachedBytes<=8*1024*1024);assert(report.heapUsed<160*1024*1024);console.log(JSON.stringify(report));
});
