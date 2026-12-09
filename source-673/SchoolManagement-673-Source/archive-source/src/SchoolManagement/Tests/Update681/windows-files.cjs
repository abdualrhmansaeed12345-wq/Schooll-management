'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'student-files-'));
 const count=104,saved=path.join(dir,'saved.json'),files=[];
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKUlEQVR4nO3NMQEAAAjDsIF/z2ACvlRAU8nks369AwAAAAAAAAAAgMMWocYBP7wfsd0AAAAASUVORK5CYII=','base64');
 let browser,writes=0;
 try{
  for(let i=1;i<=count;i++){
   const image=i%26===0,file=path.join(dir,'N'+i+(image?'.png':'.pdf'));
   fs.writeFileSync(file,image?png:'%PDF-1.4\nSynthetic attachment '+i+'\n%%EOF');files.push(file);
  }
  browser=await chromium.connectOverCDP('http://127.0.0.1:9222');
  const ctx=browser.contexts()[0],page=ctx.pages()[0]||await ctx.waitForEvent('page');
  await page.waitForSelector('main');
  await page.exposeFunction('writeSyntheticFile',json=>{fs.writeFileSync(saved,json,{flush:true});writes++;return true;});
  await page.evaluate(count=>{
   window.db={settings:{academicYearId:'Y1',schoolCode:'SCH-TEST'},students:Array.from({length:count},(_,i)=>({id:'S'+(i+1),name:'Student '+i,studentNo:'N'+(i+1),classId:'C1'})),guardians:[],studentAttachments292:[],v12:{operationLedger:[]}};
   window.currentUser={id:'A',username:'admin',role:'admin',active:true};
   window.__schoolDesktopHost=true;window.__schoolNativeHost=true;window.bridgeCalls=[];
   window.schoolAppNavigate=url=>bridgeCalls.push(url);
   window.saveDb=()=>{window.lastSave=writeSyntheticFile(JSON.stringify(db));return true;};
   window.SchoolOfflineData={committed:()=>window.lastSave||Promise.resolve(true)};
  },count);
  for(const file of ['role-permissions292-core','student-attachments292-core','attachment-compression326','student-attachments292']){
   await page.addScriptTag({path:path.resolve(__dirname,'../../Resources/Raw',file+'.js')});
  }
  await page.evaluate(()=>document.querySelector('main').innerHTML=SchoolStudentFiles.renderTab('S1'));
  await page.click('#att597Panel summary');
  const chooser=page.waitForEvent('filechooser');await page.click('[data-att292="bulk-pick"]');await (await chooser).setFiles(files);
  await page.click('#att597Run');
  await page.waitForFunction(n=>document.querySelector('#att597Status').textContent.includes('محفوظ '+n),count,{timeout:90000}).catch(async e=>{console.error(await page.locator('#att597Status,#att292Error,#att597Rows tr:first-child').allTextContents());throw e;});
  assert.deepEqual(await page.evaluate(()=>bridgeCalls),[]);assert.equal(writes,count/4);
  const db=JSON.parse(fs.readFileSync(saved));assert.equal(db.v12.operationLedger.length,count);
  assert.equal(new Set(db.studentAttachments292.map(r=>r.studentId)).size,count);
  for(const [i,file] of files.entries()){
   const row=JSON.stringify(db.studentAttachments292.find(x=>x.studentId==='S'+(i+1)));
   assert.ok(file.endsWith('.png')?/data:image\//.test(row):row.includes(fs.readFileSync(file).toString('base64')));
  }
  console.log('Windows WebView2 read 104 selected files including four images; 26 confirmed local saves; PDF bytes and all owners verified.');
 }finally{await browser?.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
