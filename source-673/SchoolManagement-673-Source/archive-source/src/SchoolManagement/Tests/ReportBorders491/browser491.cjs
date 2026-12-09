'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../..'),qa=path.join(root,'artifacts','Update491','Reports');
const profile=path.join(qa,'chrome491-'+Date.now()),out=path.join(qa,'visual');fs.mkdirSync(out,{recursive:true});
const selected=['receipt','purchase','student_invoice','students_237','invoices_80','result_term1_full','timetable_landscape','staff_attendance_portrait'];
const chrome=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-gpu','about:blank'],{stdio:'ignore',windowsHide:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){const end=Date.now()+20000;while(Date.now()<end){const x=await fn();if(x)return x;await pause(100);}throw Error('Browser fixture timed out');}
class CDP{
 constructor(ws){this.ws=ws;this.id=0;this.pending=new Map();ws.addEventListener('message',e=>{const x=JSON.parse(e.data),p=this.pending.get(x.id);if(p){this.pending.delete(x.id);clearTimeout(p.timer);x.error?p.reject(Error(JSON.stringify(x.error))):p.resolve(x.result);}});}
 send(method,params={}){return new Promise((resolve,reject)=>{const id=++this.id,timer=setTimeout(()=>{this.pending.delete(id);reject(Error('CDP timeout '+method));},30000);this.pending.set(id,{resolve,reject,timer});this.ws.send(JSON.stringify({id,method,params}));});}
}
async function connect(url){const ws=new WebSocket(url);await new Promise((yes,no)=>{ws.addEventListener('open',yes,{once:true});ws.addEventListener('error',no,{once:true});});return new CDP(ws);}
function measure(){
 const paper=document.querySelector('.school-report-paper476'),box=paper.getBoundingClientRect(),cells=[...paper.querySelectorAll('th,td')],frame=getComputedStyle(document.body,'::before');
 const grid=cells.map(el=>{const b=el.getBoundingClientRect(),s=getComputedStyle(el);return {tag:el.tagName,text:el.innerText,border:s.borderTopWidth+' '+s.borderTopStyle+' '+s.borderTopColor,background:s.backgroundColor,x:b.x,y:b.y,width:b.width,height:b.height};});
 const overflow=grid.filter(r=>r.x<box.x-1||r.x+r.width>box.right+1);
 return {text:paper.innerText,school:document.querySelector('.school-report-school476')?.innerText||'',rows:paper.querySelectorAll('tbody tr').length,tables:paper.querySelectorAll('table').length,stamp:paper.querySelectorAll('.school-report-stamp476').length,signs:paper.querySelectorAll('.school-report-signs476').length,paper:{x:box.x,y:box.y,width:box.width,height:box.height},outline:getComputedStyle(paper).outline,frame:{content:frame.content,position:frame.position,border:frame.borderTopWidth+' '+frame.borderTopStyle+' '+frame.borderTopColor,inset:frame.top},overflow,grid};
}
function appStyles(){
 const raw=path.join(root,'Resources','Raw'),source=fs.readFileSync(path.join(raw,'index.html'),'utf8').replace(/<script\b[\s\S]*?<\/script>/gi,'');
 return [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>|<link\b[^>]*href=["']([^"']+\.css(?:\?[^"']*)?)["'][^>]*>/gi)].map(m=>{
  if(m[1]!==undefined)return '<style>'+m[1]+'</style>';
  const relative=m[2].split('?')[0];if(/^(?:[a-z]+:|\/)|\.\./i.test(relative))return '';
  const target=path.join(raw,relative);return fs.existsSync(target)?'<style>'+fs.readFileSync(target,'utf8')+'</style>':'';
 }).join('');
}
(async()=>{
 let browser,page;
 const evidence=[];
 try{
  const active=path.join(profile,'DevToolsActivePort'),parts=await until(()=>{if(!fs.existsSync(active))return false;const a=fs.readFileSync(active,'utf8').trim().split(/\r?\n/);return a.length===2&&a[0]&&a[1]?a:false;});
  browser=await connect('ws://127.0.0.1:'+parts[0]+parts[1]);
  const target=await(await fetch('http://127.0.0.1:'+parts[0]+'/json/new?about:blank',{method:'PUT'})).json();page=await connect(target.webSocketDebuggerUrl);
  await page.send('Page.enable');await page.send('Runtime.enable');await page.send('Network.enable');await page.send('Network.setBlockedURLs',{urls:['http://*','https://*']});
  const go=async file=>{const url=pathToFileURL(file).href;await page.send('Page.navigate',{url});await until(async()=>{const r=await page.send('Runtime.evaluate',{expression:'document.readyState==="complete"&&location.href==='+JSON.stringify(url),returnByValue:true});return r.result.value;});await page.send('Runtime.evaluate',{expression:'document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))',awaitPromise:true});};
  for(const state of ['before','after']){
   const dir=path.join(out,state);fs.mkdirSync(dir,{recursive:true});
   for(const name of selected){
    await page.send('Emulation.setDeviceMetricsOverride',{width:1055,height:1492,deviceScaleFactor:1,mobile:false});
    await page.send('Emulation.setEmulatedMedia',{media:'screen'});await go(path.join(qa,state+'-html',name+'.html'));
    const screen=(await page.send('Runtime.evaluate',{expression:'('+measure.toString()+')()',returnByValue:true})).result.value;
    assert.equal(screen.overflow.length,0,name+' has no horizontal clipping on desktop');
    await page.send('Emulation.setEmulatedMedia',{media:'print'});
    const print=(await page.send('Runtime.evaluate',{expression:'('+measure.toString()+')()',returnByValue:true})).result.value;
    const pdf=await page.send('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false});
    fs.writeFileSync(path.join(dir,name+'.pdf'),Buffer.from(pdf.data,'base64'));
    evidence.push({state,name,screen,print,pdfBytes:Buffer.byteLength(pdf.data,'base64')});
   }
  }
  const previewSource=fs.readFileSync(path.join(qa,'after-html','preview_finance.html'),'utf8').replace('<style>',appStyles()+'<style>');
  const preview=path.join(out,'preview-finance-actual-css.html');fs.writeFileSync(preview,previewSource);
  await page.send('Emulation.setEmulatedMedia',{media:'screen'});await go(preview);
  await page.send('Runtime.evaluate',{expression:'document.querySelector(".v55-wrap")?.classList.add("v62-report")'});
  const viewports=[];
  for(const width of [1440,390]){
   await page.send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width===390});
   const result=(await page.send('Runtime.evaluate',{expression:'('+measure.toString()+')()',returnByValue:true})).result.value;
   assert.equal(result.overflow.length,0,'preview cell overflow at '+width);
   assert(result.grid.filter(c=>c.tag==='TD').every(c=>c.border.includes('1px solid')&&c.border.includes('156, 137, 93')),'preview borders remain visible under real app CSS');
   const screenshot=await page.send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,'preview-finance-'+width+'.png'),Buffer.from(screenshot.data,'base64'));
   viewports.push({width,...result});
  }
  assert.equal(viewports[0].text,viewports[1].text,'mobile preview keeps all desktop content');
  fs.writeFileSync(path.join(out,'browser-evidence491.json'),JSON.stringify({selected,profile,networkBlocked:true,documents:evidence,preview:viewports},null,2));
  console.log(JSON.stringify({documents:evidence.length,pdfFiles:evidence.length,previewWidths:viewports.map(x=>x.width),allCellsVisible:true,output:out}));
 }finally{if(page)page.ws.close();if(browser){try{await browser.send('Browser.close');}catch{}browser.ws.close();}else chrome.kill();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
