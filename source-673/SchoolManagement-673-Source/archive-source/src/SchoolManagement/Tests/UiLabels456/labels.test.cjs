'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),source=fs.readFileSync(process.env.SCHOOL_LABEL_SOURCE||path.join(root,'Resources/Raw/operations-redesign.js'),'utf8');
let browser;
test.before(async()=>{browser=await chromium.launch({...(process.env.CHROME_BIN ? {executablePath:process.env.CHROME_BIN} : {channel:'msedge'}),headless:true});});
test.after(async()=>{await browser?.close();});
async function page(extra='',css=''){
 const p=await browser.newPage({viewport:{width:1200,height:850}});
 p.setDefaultTimeout(2500); await p.route('**/*',route=>route.abort());
 await p.setContent(`<html dir="rtl"><head><style>body{font:16px Arial}button{font:inherit}#v12TopTabs button{display:grid}#v12TopTabs b{font-size:10px}.staging #v12TopTabs b,.staging .original{display:none}${css}</style></head><body><div id="shellView"><header class="topbar"><div class="sd-header-buttons"><button data-sd-command="search">بحث</button></div></header><nav id="v12TopTabs"><button id="tab" aria-label="الرئيسية"><span aria-hidden="true">⌂</span><b>الرئيسية</b></button></nav>${extra}</div></body></html>`);
 await p.evaluate(()=>{window.db={settings:{schoolCode:'SCH-SYNTHETIC456'},invoices:[]};window.currentUser={id:'QA456'};window.before456=JSON.stringify(window.db);window.clicks456=0;document.getElementById('tab').onclick=()=>window.clicks456++;});
 await p.addScriptTag({content:source});return p;
}
async function settle(p){await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
test('visible original bottom label and existing route listener are preserved',async()=>{
 const p=await page();try{await settle(p);assert.equal(await p.locator('#tab .sr-action-label').count(),0);await p.locator('#tab').click();assert.equal(await p.evaluate(()=>window.clicks456),1);}finally{await p.close();}
});
test('workspace reveal removes only the generated duplicate bottom label',async()=>{
 const p=await page();try{await p.evaluate(()=>document.getElementById('shellView').classList.add('staging'));await p.evaluate(()=>window.SchoolActionLabels.refresh());await p.waitForSelector('#tab .sr-action-label');await p.evaluate(()=>document.getElementById('shellView').classList.remove('staging'));await p.waitForSelector('#tab .sr-action-label',{state:'detached',timeout:2500});assert.equal(await p.locator('#tab b').textContent(),'الرئيسية');assert.equal(await p.locator('#tab').getAttribute('aria-label'),'الرئيسية');assert.equal(await p.evaluate(()=>JSON.stringify(window.db)===window.before456),true);}finally{await p.close();}
});
test('repeated workspace reveals do not accumulate captions or replace buttons',async()=>{
 const p=await page();try{await p.evaluate(()=>window.originalTab456=document.getElementById('tab'));for(let i=0;i<3;i++){await p.evaluate(()=>document.body.classList.add('staging'));await p.evaluate(()=>window.SchoolActionLabels.refresh());await p.waitForSelector('#tab .sr-action-label');await p.evaluate(()=>document.body.classList.remove('staging'));await p.waitForSelector('#tab .sr-action-label',{state:'detached',timeout:2500});}assert.equal(await p.evaluate(()=>window.originalTab456===document.getElementById('tab')),true);await p.locator('#tab').click();assert.equal(await p.evaluate(()=>window.clicks456),1);}finally{await p.close();}
});
test('quick-add and back lose recovered duplicates when original captions return',async()=>{
 const p=await page('<button id="srTopQuickAdd" aria-label="إضافة سريعة"><i aria-hidden="true">+</i><span class="original">إضافة سريعة</span></button><button id="srDesktopBack" title="الرجوع خطوة" aria-label="الرجوع إلى الشاشة السابقة"><i aria-hidden="true">←</i><b class="original">رجوع خطوة</b></button>');
 try{await p.evaluate(()=>document.body.classList.add('staging'));await p.evaluate(()=>window.SchoolActionLabels.refresh());await p.waitForSelector('#srTopQuickAdd .sr-action-label');await p.waitForSelector('#srDesktopBack .sr-action-label');await p.evaluate(()=>document.body.classList.remove('staging'));await p.waitForSelector('#srTopQuickAdd .sr-action-label',{state:'detached',timeout:2500});await p.waitForSelector('#srDesktopBack .sr-action-label',{state:'detached',timeout:2500});assert.equal(await p.locator('#srDesktopBack .original').textContent(),'رجوع خطوة');assert.equal(await p.locator('#srTopQuickAdd i').count(),1);}finally{await p.close();}
});
test('responsive phone and desktop switch keeps exactly one visible bottom caption',async()=>{
 const p=await page('','@media(max-width:700px){#v12TopTabs b{display:none}}');try{await p.setViewportSize({width:390,height:844});await p.evaluate(()=>window.SchoolActionLabels.refresh());await p.waitForSelector('#tab .sr-action-label');await p.setViewportSize({width:1200,height:850});await p.waitForSelector('#tab .sr-action-label',{state:'detached',timeout:2500});await p.setViewportSize({width:390,height:844});await p.evaluate(()=>window.SchoolActionLabels.refresh());await p.waitForSelector('#tab .sr-action-label');assert.equal(await p.locator('#tab .sr-action-label').count(),1);}finally{await p.close();}
});
test('icon-only controls retain one accessible fallback and follow changed action names',async()=>{
 const p=await page('<button id="iconOnly" aria-label="حفظ"><span aria-hidden="true">✓</span></button>');try{await p.waitForSelector('#iconOnly .sr-action-label');await p.evaluate(()=>document.getElementById('iconOnly').setAttribute('aria-label','اعتماد'));await p.waitForFunction(()=>document.querySelector('#iconOnly .sr-action-label')?.textContent==='اعتماد');assert.equal(await p.locator('#iconOnly .sr-action-label').count(),1);}finally{await p.close();}
});
test('authored action labels and sidebar-owned labels remain intact',async()=>{
 const p=await page('<button id="authored"><b>الاسم الأصلي</b><span class="sr-action-label">وصف مخصص</span></button><button id="sidebar" data-sn-route="students"><span class="sn-child-label">الطلاب</span></button>');try{await settle(p);assert.equal(await p.locator('#authored .sr-action-label').textContent(),'وصف مخصص');assert.equal(await p.locator('#sidebar .sr-action-label').count(),0);}finally{await p.close();}
});
