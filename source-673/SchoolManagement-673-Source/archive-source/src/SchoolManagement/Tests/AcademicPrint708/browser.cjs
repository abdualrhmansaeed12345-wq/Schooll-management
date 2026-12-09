'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {fixture,document,printHost}=require('./fixture.cjs');
const failures=[];
const output=path.resolve(process.argv[2]||process.env.SCHOOL_QA_OUTPUT||'tmp/academic-print708');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const executablePath=process.env.CHROME_BIN||process.env.CHROMIUM_PATH;
 const browser=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:794,height:1123},deviceScaleFactor:1});
  const logo=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=96;const ctx=canvas.getContext('2d');ctx.fillStyle='#132f52';ctx.fillRect(0,0,96,96);ctx.strokeStyle='#c69d4b';ctx.lineWidth=3;ctx.strokeRect(5,5,86,86);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 52px Arial';ctx.fillText('م',48,65);return canvas.toDataURL('image/png');});
  for(const [count,mode] of [[6,'monthly'],[12,'monthly'],[21,'term-final'],[30,'monthly'],[6,'year']]){
   const h=fixture(count);h.db.settings.schoolLogo=logo;
   const html=printHost(h).decorate(document(h,mode)),name=mode+'-'+count;
   fs.writeFileSync(path.join(output,name+'.html'),html);await page.setContent(html);await page.emulateMedia({media:'print'});await page.evaluate(()=>document.fonts.ready);
   const check=await page.evaluate(()=>{
    const title=document.querySelector('.identity-title619'),table=document.querySelector('.period-table619');
    const numeric=[...document.querySelectorAll('td.mark619,td.percentage619,td.ah292-grade')].map(cell=>({text:cell.textContent,align:getComputedStyle(cell).textAlign,vertical:getComputedStyle(cell).verticalAlign}));
    return{color:getComputedStyle(title).color,background:getComputedStyle(title).backgroundColor,headerHeight:document.querySelector('.identity-mast').getBoundingClientRect().height,titleWidth:title.getBoundingClientRect().width,bodyWidth:document.body.getBoundingClientRect().width,numeric,subjects:table?.querySelectorAll('tbody tr').length,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,sections:[...document.body.children].map(element=>({tag:element.tagName,css:element.className,y:element.getBoundingClientRect().y,height:element.getBoundingClientRect().height}))};
   });
   assert.equal(check.color,'rgb(255, 255, 255)');assert.equal(check.background,'rgb(19, 47, 82)');
   assert.ok(check.headerHeight<210,'official header must stay compact');assert.ok(!check.overflow,'no horizontal print overflow');
   for(const cell of check.numeric){assert.equal(cell.align,'center');assert.equal(cell.vertical,'middle');}
   if(mode!=='year')assert.equal(check.subjects,count);
   const pdf=path.join(output,name+'.pdf');await page.pdf({path:pdf,format:'A4',preferCSSPageSize:true,printBackground:true});
   const info=execFileSync('pdfinfo',[pdf],{encoding:'utf8'}),pages=Number(/^Pages:\s*(\d+)/m.exec(info)[1]);
   execFileSync('pdftoppm',['-r','110','-png',pdf,path.join(output,name)]);
   if(count<=12&&mode==='monthly'&&pages!==1)failures.push(name+': ordinary monthly record must fit one A4 page; actual '+pages);
   if(count<=21&&mode==='term-final'&&pages!==1)failures.push(name+': standard term record must fit one A4 page; actual '+pages);
   if(count===30){const text=execFileSync('pdftotext',[pdf,'-'],{encoding:'utf8'});assert.ok(text.includes('30'),'last subject retained after pagination');assert.ok(pages>=2);}
   fs.writeFileSync(path.join(output,name+'-layout.json'),JSON.stringify({name,pages,...check},null,2));
   console.log(JSON.stringify({name,pages,numericCells:check.numeric.length,headerHeight:check.headerHeight,centered:true,sections:check.sections}));
  }
  assert.deepEqual(failures,[],'print pagination checks');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
