'use strict';
// Feed the actual staged Worker and read its packets back with the native test.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const Q=require('../Sync445/year-fixture.cjs');
const raw=path.join(__dirname,'../../Resources/Raw');
const assets=/string\[\] workerAssets = \{([^}]+)\}/.exec(fs.readFileSync(path.join(raw,'../../MainPage.cs'),'utf8'))[1];
const source=[...assets.matchAll(/"([^"]+)"/g)].map(m=>fs.readFileSync(path.join(raw,m[1]),'utf8')).join('\n');
async function main(){
 const directory=process.argv[2];fs.mkdirSync(directory,{recursive:true});
 const db=Q.fixture();Q.C.saveAcademicYear(db,db.users[0],{id:1,start:db.years[0].start,end:db.years[0].end,financialYearId:'FY1',gradeIds:['TEST757']});
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  await page.addScriptTag({path:path.join(raw,'background-sync349.js')});
  await page.evaluate(src=>{window.__schoolBackgroundProtocol368=1;window.__schoolBackgroundWorkerSource349=src;},source);
  for(const stage of ['edited','closed']){
   if(stage==='closed')Q.close(db);
   const r=await page.evaluate(async data=>{
    const filler='x'.repeat(65520)+'شهادة📚';
    data.assessments=Array.from({length:1602},(_,id)=>({id,note:filler}));
    const json=JSON.stringify(data),start=performance.now();
    let last=start,maxGap=0;
    const heartbeat=setInterval(()=>{const now=performance.now();maxGap=Math.max(maxGap,now-last);last=now;},20);
    try{
     const packet=await window.SchoolBackgroundSync349.prepare({json});
     return {payload:packet.payload,characters:packet.characters,elapsedMs:Math.round(performance.now()-start),maxGapMs:Math.round(Math.max(maxGap,performance.now()-last))};
    }finally{clearInterval(heartbeat);}
   },db);
   assert(r.payload.startsWith('GZ335:'));assert(r.characters>100*1024*1024);
   fs.writeFileSync(path.join(directory,stage+'.packet'),r.payload);
   console.log(JSON.stringify({stage,characters:r.characters,elapsedMs:r.elapsedMs,maxGapMs:r.maxGapMs}));
  }
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
