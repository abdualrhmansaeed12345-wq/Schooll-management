'use strict';
const fs=require('fs'),path=require('path'),http=require('http'),cp=require('child_process'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),out=path.join(root,'artifacts/FinanceReview504/Browser-'+(process.argv[2]||'r1'));assert(!fs.existsSync(out));fs.mkdirSync(out,{recursive:true});const raw=path.join(root,'Resources/Raw'),index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),read=n=>fs.readFileSync(path.join(raw,n),'utf8');
const styles=[...index.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,'').matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>|<style\b[^>]*>[\s\S]*?<\/style\s*>/gi)].map(([tag])=>/^<style/i.test(tag)?tag.replace(/^<style\b[^>]*>|<\/style\s*>$/gi,''):read(/href=["']([^"']+)["']/i.exec(tag)[1])).join('\n');
const names=['academic-core','academic-structure292-core','financial-year326-core','erp-core','finance-core','accounting-v56-core','ledger250-core','workspace-core','portal-core','operations','role-permissions292-core','financial-management292-core','v60-core','reports-center-v56','reports-center292','finance250-ui','accounting-v56','date-defaults'];names.sort((a,b)=>index.indexOf('src="'+a+'.js')-index.indexOf('src="'+b+'.js'));
const H=require('../Sync445/financial-management-fixture.cjs'),e=H.environment(),fixture=H.sample(e).data;fixture.settings.schoolName='مدرسة الاختبار المحاسبي';fixture.invoices[0].total=1234;fixture.invoices[0].remaining=1234;fixture.invoices[0].number='QA-504-INVOICE';fixture.financialAccounts[0].openingDate=fixture.financialAccounts[1].openingDate='2026-01-01';
const report={ok:false,syntheticOnly:true,checks:[],errors:[],screenshots:[],sources:names.map(n=>({file:'Resources/Raw/'+n+'.js',sha256:require('crypto').createHash('sha256').update(read(n+'.js')).digest('hex')}))};
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe',profile=path.join(out,'chrome-profile'),fd=fs.openSync(path.join(out,'chrome.log'),'wx'),child=cp.spawn(chrome,['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--disable-background-networking','--disable-component-update','--disable-sync','--no-first-run','--no-default-browser-check','about:blank'],{windowsHide:true,stdio:['ignore',fd,fd]});fs.closeSync(fd);
const delay=ms=>new Promise(r=>setTimeout(r,ms)),server=http.createServer((q,s)=>{s.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});s.end('<!doctype html><html dir="rtl"><body></body></html>');});let ws,sequence=0;const pending=new Map();
function send(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout '+method));},20000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));});}
async function evaluate(s,expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
async function until(s,expression){for(let i=0;i<100;i++){if(await evaluate(s,expression))return;await delay(30);}throw Error('Condition missing '+expression);}
async function screenshot(s,label,width){const p=path.join(out,label+'-'+width+'.png'),r=await send('Page.captureScreenshot',{format:'png'},s);fs.writeFileSync(p,Buffer.from(r.data,'base64'));report.screenshots.push(p);}
async function check(s,width,label,fn){const value=await evaluate(s,'('+fn.toString()+')()');report.checks.push({width,label,ok:value===true,actual:value});console.log((value===true?'PASS ':'FAIL ')+width+' '+label);}
(async()=>{try{
 await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r);});let lines;for(let i=0;i<150;i++){try{lines=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').trim().split(/\r?\n/);if(/^\d+$/.test(lines[0]))break;}catch{}await delay(100);}assert(lines);ws=new WebSocket('ws://127.0.0.1:'+lines[0]+lines[1]);ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result||{});}}else if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);});await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
 for(const width of [390,1440]){
 const {targetId}=await send('Target.createTarget',{url:'about:blank'}),{sessionId:s}=await send('Target.attachToTarget',{targetId,flatten:true});await send('Page.enable',{},s);await send('Runtime.enable',{},s);await send('Emulation.setDeviceMetricsOverride',{width,height:920,deviceScaleFactor:1,mobile:width<500},s);await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port},s);await until(s,'document.readyState==="complete"');
 await evaluate(s,'document.documentElement.dir="rtl";document.head.innerHTML='+JSON.stringify('<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">')+';document.body.innerHTML='+JSON.stringify('<main id="content"></main>')+';');await evaluate(s,'(()=>{const style=document.createElement("style");style.textContent='+JSON.stringify(styles)+';document.head.append(style)})()');
 await evaluate(s,'window.db='+JSON.stringify(fixture)+';window.currentUser=db.users[0];window.toast=message=>{(window.messages??=[]).push(message)};window.setContent=(title,html)=>{document.getElementById("content").innerHTML=html};window.closeDrawer=()=>{};window.SchoolExperience={show:()=>false,handles:()=>false};window.SchoolPortal={notify:toast};');
 for(const n of names)await evaluate(s,read(n+'.js'));
 await evaluate(s,'SchoolReportsCenter292.show();');
 await check(s,width,'Default report date includes earlier transactions',()=>SchoolReportsCenter292.centerState.from==='');
 await evaluate(s,'SchoolReportsCenter292.open("profitLoss");');await delay(100);
 await check(s,width,'Invoice revenue appears in actual profit report',()=>document.body.innerText.includes('1,234'));
 await check(s,width,'Cleared from date remains empty after observer',()=>document.querySelector('[data-v55-field=from]').value==='');
 await check(s,width,'Financial amount column is visible without horizontal scrolling',()=>{const r=document.querySelector('.v56-financial-report tbody tr td:last-child').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.width>40;});
 await screenshot(s,'profit-loss',width);
 await evaluate(s,'Object.assign(SchoolReportsCenter292.centerState,{from:"2026-11-01",to:"2026-11-08"});SchoolReportsCenter292.open("balanceSheet");');
 await check(s,width,'Balance retains receivable outside profit period',()=>document.body.innerText.includes('1,234')&&document.body.innerText.includes('3,234'));
 await screenshot(s,'balance',width);
 await evaluate(s,'SchoolFinance250UI.show("ledger");');await delay(100);
 await check(s,width,'Ledger opens with rows and no hidden today filter',()=>document.getElementById('f250LedgerFrom').value===''&&document.getElementById('f250LedgerResult').innerText.includes('QA-504-INVOICE'));
 await screenshot(s,'ledger',width);
 await evaluate(s,'SchoolFinance250UI.show("trial");');await delay(100);
 await check(s,width,'Trial balances and includes prior invoice',()=>document.getElementById('f250TrialResult').innerText.includes('1,234')&&document.getElementById('f250TrialFrom').value==='');
 await check(s,width,'RTL and viewport remain usable',()=>document.documentElement.dir==='rtl'&&document.documentElement.scrollWidth<=innerWidth+2);
 await screenshot(s,'trial',width);
 await evaluate(s,'db.students[0].status="graduated";db.students[0].name="طالب تجريبي لتقرير المتخرجين";');
 for(const reportId of ['graduatedStudents','studentsAll','withdrawnStudents','profitLoss','balanceSheet']){
 await evaluate(s,'SchoolReportsCenter292.open('+JSON.stringify(reportId)+');');await delay(150);
 await check(s,width,reportId+' preview uses readable phone typography',()=>{const p=document.querySelector('.school-report-paper476');return !!p&&(innerWidth>760||parseFloat(getComputedStyle(p).fontSize)*parseFloat(getComputedStyle(p).zoom)>=12);});
 await check(s,width,reportId+' contains width and keeps controls reachable',()=>{const p=document.querySelector('.school-report-paper476'),box=p?.parentElement,r=box?.getBoundingClientRect();return document.documentElement.scrollWidth<=innerWidth+2&&r.left>=-1&&r.right<=innerWidth+1&&(innerWidth>760||p.getBoundingClientRect().width<=innerWidth);});
 await screenshot(s,reportId,width);
 if(reportId==='graduatedStudents'){
 await check(s,width,'Graduated-student actions remain reachable by scrolling the table',()=>{const box=document.querySelector('.r292-table'),cell=box?.querySelector('tbody tr td:last-child');if(!box||!cell)return false;box.scrollLeft=-box.scrollWidth;const a=box.getBoundingClientRect(),b=cell.getBoundingClientRect();return b.left>=a.left-1&&b.right<=a.right+1;});
 await evaluate(s,"document.querySelector('[data-school-report-size495=actual]').click()");await delay(100);
 await check(s,width,'Original paper size remains available',()=>{const p=document.querySelector('.school-report-paper476');return p.offsetWidth>790&&getComputedStyle(p).zoom==='1';});
 await evaluate(s,"document.querySelector('[data-school-report-size495=fit]').click()");
 await send('Emulation.setEmulatedMedia',{media:'print'},s);await delay(100);
 await check(s,width,'Print keeps full scale and hides screen controls',()=>getComputedStyle(document.querySelector('.school-report-paper476')).zoom==='1'&&getComputedStyle(document.querySelector('.school-report-tools495')).display==='none');
 await send('Emulation.setEmulatedMedia',{media:'screen'},s);
 }
 }
 await send('Target.closeTarget',{targetId});
 }
 report.ok=report.errors.length===0&&report.checks.every(x=>x.ok);assert(report.ok,JSON.stringify(report));
 }catch(error){report.failure=error.stack;process.exitCode=1;}finally{try{if(ws?.readyState===1)await send('Browser.close');}catch(error){report.closeError=error.message;}ws?.close();server.close();if(child.exitCode===null){await Promise.race([new Promise(r=>child.once('exit',r)),delay(5000)]);if(child.exitCode===null)child.kill();}fs.writeFileSync(path.join(out,'BROWSER504.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({ok:report.ok,checks:report.checks.length,errors:report.errors,failed:report.checks.filter(x=>!x.ok),failure:report.failure,out}));}})();
