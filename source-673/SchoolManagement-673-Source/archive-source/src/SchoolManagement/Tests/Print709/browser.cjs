'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {fixture,documents,raw}=require('./fixture.cjs');
const project=path.resolve(raw,'../..'),output=path.resolve(process.argv[2]||process.env.SCHOOL_QA_OUTPUT||'tmp/print709');
fs.mkdirSync(output,{recursive:true});
const problems=[],report={syntheticOnly:true,productionTouched:false,documents:[],editor:[]};
function ensure(condition,message){if(!condition)problems.push(message);}
async function printDocuments(browser){
 for(const [name,html]of Object.entries(documents())){
  const half=['receipt','payment','long','bare'].includes(name),page=await browser.newPage({viewport:{width:half?748:733,height:half?514:1060},deviceScaleFactor:1}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
   fs.writeFileSync(path.join(output,name+'.html'),html);
   await page.setContent(html);await page.emulateMedia({media:'print'});await page.evaluate(()=>document.fonts.ready);
   const stats=await page.evaluate(()=>{
    const paper=document.querySelector('.fp250-paper'),foot=document.querySelector('.fp250-bottom709'),content=document.querySelector('.fp250-content709');
    const box=el=>el?{x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,bottom:el.getBoundingClientRect().bottom}:null;
    return {paper:box(paper),footer:box(foot),content:box(content),overflow:document.documentElement.scrollWidth>innerWidth+1,
     headerLines:[...document.querySelectorAll('.school-header-line709')].map(el=>({text:el.textContent,font:getComputedStyle(el).fontFamily,size:getComputedStyle(el).fontSize,weight:getComputedStyle(el).fontWeight})),
     gradeCells:[...document.querySelectorAll('.mark619,.percentage619')].map(el=>({align:getComputedStyle(el).textAlign,vertical:getComputedStyle(el).verticalAlign})),
     allocationRows:[...document.querySelectorAll('tbody tr')].filter(el=>el.textContent.includes('ALLOC709-')).length,
     logoCount:document.querySelectorAll('img[alt="شعار المدرسة"]').length,brokenImages:[...document.images].filter(image=>!image.complete||!image.naturalWidth).length};
   });
   const pdf=path.join(output,name+'.pdf');await page.pdf({path:pdf,preferCSSPageSize:true,printBackground:true});
   const info=execFileSync('pdfinfo',[pdf],{encoding:'utf8'}),pages=Number(/^Pages:\s*(\d+)/m.exec(info)?.[1]);
   const dimensions=/^Page size:\s*([\d.]+) x ([\d.]+) pts/m.exec(info),points=dimensions?[Number(dimensions[1]),Number(dimensions[2])]:[];
   execFileSync('pdftoppm',['-r','115','-png',pdf,path.join(output,name)]);
   const text=execFileSync('pdftotext',[pdf,'-'],{encoding:'utf8'});
   ensure(!stats.overflow,name+': horizontal print overflow');ensure(stats.brokenImages===0,name+': configured logo failed to render');ensure(errors.length===0,name+': '+errors.join('; '));
   if(half){
    ensure(points.length===2&&Math.abs(points[0]-595.28)<3&&Math.abs(points[1]-419.53)<3,name+': PDF must be actual 210 x 148 mm half-A4');
    ensure(stats.footer.y>=stats.content.bottom-1,name+': footer overlaps voucher content');
    if(name!=='long'){
     ensure(pages===1,name+': ordinary voucher must fit one A5 landscape sheet, got '+pages);
     ensure(stats.paper.bottom-stats.footer.bottom<=10,name+': footer must be at the bottom of the half sheet');
     ensure(stats.paper.height<=515,name+': ordinary voucher exceeds the half-sheet printable height');
    }
   }else ensure(points.length===2&&Math.abs(points[0]-595.28)<3&&Math.abs(points[1]-841.89)<3,name+': report paper must remain A4 portrait');
   if(name==='long'){
    ensure(pages>=2&&pages<=6,'long: expected safe pagination');ensure(stats.allocationRows===34,'long: missing allocation rows in HTML');
    for(let i=1;i<=34;i++)ensure(text.includes('ALLOC709-'+String(i).padStart(2,'0')),'long: allocation '+i+' missing from PDF text');
   }
   if(name!=='bare'){
    const first=stats.headerLines.find(line=>line.text==='وزارة التربية والتعليم');
    ensure(first?.weight==='700'&&first?.size==='16px',name+': first configured line lost its bold 12 pt styling');
    ensure(stats.logoCount===1,name+': school logo must appear once');
   }else ensure(stats.logoCount===0,'bare: an absent school logo must stay absent');
   for(const cell of stats.gradeCells)ensure(cell.align==='center'&&cell.vertical==='middle','monthly: academic grade centering changed');
   report.documents.push({name,pages,paperPoints:points,...stats});
   fs.writeFileSync(path.join(output,name+'-layout.json'),JSON.stringify(report.documents.at(-1),null,2));
  }finally{await page.close();}
 }
}
async function styles(page){
 const index=fs.readFileSync(path.join(raw,'index.html'),'utf8'),items=await page.evaluate(html=>[...new DOMParser().parseFromString(html,'text/html').querySelectorAll('style,link[rel="stylesheet"]')].map(el=>el.tagName==='STYLE'?{text:el.textContent}:{href:el.getAttribute('href')}),index);
 let editorLoaded=false;
 for(const item of items){if(item.text)await page.addStyleTag({content:item.text});else if(item.href&&!/^https?:/.test(item.href)){const file=path.join(raw,item.href.split('?')[0]);if(fs.existsSync(file)){await page.addStyleTag({path:file});if(file===path.join(raw,'report-header709.css'))editorLoaded=true;}}}
 if(!editorLoaded)await page.addStyleTag({path:path.join(raw,'report-header709.css')});
}
async function revealHeader(page){
 const ancestors=await page.locator('#headerEditor709').locator('xpath=ancestor::details').all();
 for(const ancestor of ancestors)if(!await ancestor.evaluate(el=>el.open))await ancestor.locator(':scope > summary').click();
}
async function editor(browser,width){
 const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:1}),errors=[],name=width<761?'mobile':'desktop';
 page.on('pageerror',error=>errors.push(error.message));
 try{
  await page.setContent('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="sd-theme school-themed"><main id="content"></main></body></html>');
  await styles(page);
  const data=fixture({rich:false}).db;
  await page.evaluate(data=>{
   window.db=data;window.currentUser=db.users[0];window.__workspaceEpoch='HEADER709';window.__uiBefore709=structuredClone(db);window.__saved709=[];window.__notices709=[];
   window.setContent=(_title,html)=>document.getElementById('content').innerHTML=html;
   window.SchoolPortal={notify:message=>window.__notices709.push(message)};window.toast=message=>window.__notices709.push(message);window.closeDrawer=()=>{};
   window.saveDb=()=>{const before=window.__uiBefore709,changes=SchoolDelta250.diff(before,db);SchoolNativeApi337.validate({before:structuredClone(before),after:structuredClone(db),actor:structuredClone(currentUser),changes:structuredClone(changes)});window.__saved709.push(structuredClone(db));window.__uiBefore709=structuredClone(db);return true;};
  },data);
  const source=fs.readFileSync(path.join(project,'ServerV2/SchoolManagement.SyncApi/Infrastructure/NativeRules.cs'),'utf8'),names=[...source.match(/_sources = new\[\] \{([\s\S]*?)\}\s*\.Select/)[1].matchAll(/"([^"]+)"/g)].map(match=>match[1]);
  for(const name of names){let file=path.join(raw,name+'.js');if(!fs.existsSync(file))file=path.join(project,'ServerV2/SchoolManagement.SyncApi/BusinessRules',name+'.js');await page.addScriptTag({path:file});}
  for(const name of ['workspace-core','school-settings','compact-settings-ui'])await page.addScriptTag({path:path.join(raw,name+'.js')});
  await page.evaluate(()=>SchoolSettings.show('profile'));
  assert.equal(await page.evaluate(()=>JSON.stringify(db)===JSON.stringify(__uiBefore709)),true,'opening editor must not mutate records or add style settings');
  assert.equal(await page.locator('#cfg_printHeaderLayout709').inputValue(),'null');
  await revealHeader(page);
  await page.locator('#cfg_printHeaderRight').fill('وزارة التربية والتعليم\nمكتب التربية والتعليم');
  await page.locator('#cfg_printHeaderLeft').fill('الإدارة التعليمية\nقسم شؤون الطلاب');
  await page.locator('#cfg_printHeaderText').fill('تعليم متقن وأجيال واعية');
  const first=page.locator('[data-header-line709="right"]').first(),second=page.locator('[data-header-line709="right"]').nth(1);
  await first.locator('[data-header-font709]').selectOption('naskh');await first.locator('[data-header-size709]').fill('12');await first.locator('[data-header-bold709]').check();
  await second.locator('[data-header-size709]').fill('9');await second.locator('[data-header-bold709]').uncheck();
  const preview=await page.locator('#headerPreview709').evaluate(el=>({text:el.textContent,firstStyle:{font:getComputedStyle(el.querySelector('.school-header-line709')).fontFamily,size:getComputedStyle(el.querySelector('.school-header-line709')).fontSize,weight:getComputedStyle(el.querySelector('.school-header-line709')).fontWeight}}));
  assert.equal(preview.firstStyle.size,'16px');assert.equal(preview.firstStyle.weight,'700');assert.ok(preview.text.includes('تعليم متقن وأجيال واعية'));
  const fold=page.locator('details.compact-group').filter({has:page.locator('#headerEditor709')}).last();
  await fold.locator(':scope > summary').click();assert.equal(await page.locator('#cfg_printHeaderRight').isVisible(),false);
  assert.equal(await page.locator('#cfg_printHeaderRight').inputValue(),'وزارة التربية والتعليم\nمكتب التربية والتعليم');
  await fold.locator(':scope > summary').click();assert.equal(await first.locator('[data-header-bold709]').isChecked(),true);
  assert.equal(await page.evaluate(()=>JSON.stringify(db)===JSON.stringify(__uiBefore709)),true,'folding an edited header must preserve the unsaved draft without saving it');
  const editorBox=await page.locator('#headerEditor709').boundingBox(),formBox=await page.locator('#cfgForm-profile').boundingBox();
  assert.ok(editorBox.width>=formBox.width*.85,'the wrapped header editor must span the settings form, not one grid cell');
  await page.locator('#headerEditor709').screenshot({path:path.join(output,'header-editor-'+name+'.png')});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'header editor must not overflow the viewport');
  await page.locator('#cfgForm-profile button[type=submit]').click();await page.waitForFunction(()=>!document.getElementById('cfgForm-profile').dataset.saving);
  assert.equal(await page.locator('#cfgError-profile').innerText(),'');
  const saved=await page.evaluate(()=>({count:__saved709.length,profile:db.v12.schoolProfile,mirror:db.settings.schoolProfile,audit:db.v12.operationLedger.at(-1),records:JSON.stringify([db.invoices,db.financialVouchers,db.grades,db.monthlyAssessments]),styles:db.v12.schoolProfile.printHeaderLayout709}));
  assert.equal(saved.count,1);assert.deepEqual(saved.profile,saved.mirror);assert.deepEqual(saved.styles.right[0],{font:'naskh',size:12,bold:true});
  assert.equal(saved.records,JSON.stringify([data.invoices,data.financialVouchers,data.grades,data.monthlyAssessments]),'header save must preserve financial and academic history');
  assert.equal(saved.audit.section,'profile');
  await page.evaluate(()=>SchoolSettings.show('profile'));
  await revealHeader(page);
  assert.equal(await page.locator('[data-header-line709="right"]').first().locator('[data-header-bold709]').isChecked(),true);
  assert.equal(await page.locator('[data-header-line709="right"]').nth(1).locator('[data-header-size709]').inputValue(),'9');
  await page.locator('#cfg_printHeaderRight').fill('<img src=x onerror="window.headerInjected709=true">\nنص آمن');
  assert.equal(await page.locator('#headerPreview709 img').count(),1,'only the configured school logo is an image');assert.equal(await page.evaluate(()=>window.headerInjected709===true),false);
  assert.ok((await page.locator('#headerPreview709').innerText()).includes('<img src=x'));
  assert.deepEqual(errors,[]);report.editor.push({viewport:name,saved:true,mirrorAndAudit:true,escaped:true,noOverflow:true,collapsedDraftPreserved:true,fullWidthEditor:true,...preview});
 }catch(error){
  await page.screenshot({path:path.join(output,'header-editor-'+name+'-failure.png'),fullPage:true});
  const context=await page.evaluate(()=>({body:document.body.innerText.slice(-7000),error:document.getElementById('cfgError-profile')?.textContent}));
  fs.writeFileSync(path.join(output,'header-editor-'+name+'-failure.json'),JSON.stringify({message:error.message,errors,context},null,2));
  problems.push('editor '+name+': '+error.message);
 }finally{await page.close();}
}
(async()=>{
 const executablePath=process.env.CHROME_BIN||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:['--no-sandbox']});
 try{await printDocuments(browser);for(const width of [1280,390])await editor(browser,width);}
 finally{await browser.close();report.problems=problems;report.ok=problems.length===0;fs.writeFileSync(path.join(output,'PRINT709-BROWSER.json'),JSON.stringify(report,null,2));}
 assert.deepEqual(problems,[]);console.log(JSON.stringify({ok:true,documents:report.documents.map(({name,pages,paperPoints})=>({name,pages,paperPoints})),editor:report.editor.map(item=>item.viewport)}));
})().catch(error=>{console.error(error);process.exitCode=1;});
