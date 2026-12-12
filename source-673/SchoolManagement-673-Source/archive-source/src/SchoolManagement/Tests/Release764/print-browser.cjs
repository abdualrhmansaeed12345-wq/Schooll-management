'use strict';
// Print the actual renderer with an odd final card. Measure the text, QR and footer in print media.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const renderer=require('../../Resources/Raw/credential-print465.js');
const connection=require('../../Resources/Raw/school-connection-core.js');
function account(i,extra){
 const schoolName='مدرسة المستقبل الأهلية النموذجية',username='synthetic'+i,schoolCode='SCH-ABCDEF1234';
 const connectionCode=connection.create({endpoint:'https://synthetic.invalid/api/sync',schoolId:schoolCode,schoolName,username});
 return {schoolName,username,schoolCode,connectionCode,name:'سالم أحمد محمد عبدالله',role:'ولي الأمر',roleKey:'parent',
  children:['طالب تجريبي'],downloadQr:'<svg viewBox="0 0 50 50"></svg>',
  ...(extra?{temporaryPassword:'QA-TEMP1234'}:{}),...(extra>1?{deviceKey:'QA-1234-5678'}:{})};
}
async function check(page,rows,extra){
 const records=Array.from({length:extra===3?3:rows*2+1},(_,i)=>account(i,extra));
 if(extra===3)records[1].children=Array(15).fill('اسم طويل لاختبار الطباعة');
 await page.setContent(renderer.document(records,{rowsPerPage:rows}));
 await page.evaluate(()=>document.fonts.ready);
 const cards=await page.evaluate(()=>Array.from(document.querySelectorAll('.uc-card'),c=>{
  const rect=s=>c.querySelector(s).getBoundingClientRect(),foot=rect('footer');
  const bottom=Math.max(...['.uc-fields','.uc-instructions','aside','.uc-qr'].map(s=>rect(s).bottom));
  return {space:Math.min(foot.top-bottom,c.getBoundingClientRect().bottom-foot.bottom),
   overflow:c.scrollWidth-c.clientWidth,code:c.querySelector('.uc-long-code b').textContent};
 }));
 assert.equal(cards.length,records.length);
 cards.forEach((card,i)=>{
  assert.equal(card.code,records[i].connectionCode);
  const parsed=connection.parse(card.code);
  assert.equal(parsed.s,records[i].schoolCode);
  assert.equal(parsed.u,records[i].username);
  assert(card.space>=0&&card.overflow===0,'Overlapping card '+i+' in '+rows+' rows, case '+extra);
 });
 const pdf=await page.pdf({preferCSSPageSize:true,printBackground:true});
 const pages=(pdf.toString('binary').match(/\/Type \/Page\b/g)||[]).length;
 assert.equal(pages,extra===3?3:2);
 return {rows,extra,cards:cards.length,pages,marginPx:Math.min(...cards.map(c=>c.space))};
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN});
 try{
  const page=await browser.newPage({viewport:{width:1080,height:1200}});
  await page.emulateMedia({media:'print'});
  const checked=[];
  for(const rows of [3,4])for(const extra of [0,1,2,3])checked.push(await check(page,rows,extra));
  console.log(JSON.stringify(checked));
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
