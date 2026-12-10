/* Runs the packaged entry point against isolated browser demo workspaces only. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('playwright');

const raw = path.resolve(__dirname, '../../Resources/Raw');
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const asset = path.resolve(raw, '.'+decodeURIComponent(url.pathname));
  if (!asset.startsWith(raw+path.sep) || !fs.existsSync(asset) || !fs.statSync(asset).isFile()) return res.writeHead(404).end();
  const mime = {'.js':'application/javascript', '.html':'text/html; charset=utf-8', '.css':'text/css'};
  res.writeHead(200, {'Content-Type':mime[path.extname(asset)] || 'application/octet-stream'});
  fs.createReadStream(asset).pipe(res);
});

async function exercise(browser, base, width) {
  const context = await browser.newContext({viewport:{width,height:850}});
  const page = await context.newPage();
  try {
    await page.goto(base);
    assert.equal(await page.locator('html').getAttribute('lang'),'ar');
    await page.locator('[data-school-language742=en]').click();
    await page.getByRole('heading', {name:'Welcome back',exact:true}).waitFor();
    await page.locator('#spLoginUsername').fill('حفظ');
    await page.locator('[data-school-language742=ar]').click();
    assert.equal(await page.locator('#spLoginUsername').inputValue(),'حفظ');
    await page.locator('[data-school-language742=en]').click();
    await page.reload();
    await page.waitForFunction(()=>document.documentElement.lang==='en' && document.documentElement.dir==='ltr');
    await page.goto(base+'?workspace=demo&role=admin');
    await page.waitForFunction(()=>window.currentUser?.role==='admin');
    assert.equal(await page.evaluate(()=>SchoolLanguage742.current),'en');
    await page.locator('.topbar [data-sd-command=menu]').waitFor({state:'attached'});
    await page.evaluate(()=>window.go('accountsSecurityHubV16'));
    await page.waitForFunction(()=>[...document.querySelectorAll('#content h1,#content h2,#content h3')].some(h=>h.textContent.includes('الحسابات والأمان')));
    if(width<=700){
      await page.evaluate(()=>window.closeDrawer());
      await page.locator('.topbar [data-sd-command=menu]').click();
      await page.locator('#drawer.open').waitFor();
    }
    const sidebar=page.locator('#drawer .sn-section summary');
    await sidebar.first().waitFor({state:'attached'});
    await page.waitForTimeout(750);
    const controlSizes=await page.evaluate(()=>({
      generated:document.querySelectorAll('#drawer .sn-section summary .sr-action-label,#v12TopTabs [data-sr-route] .sr-action-label,[data-sr-top-quick-add] .sr-action-label').length,
      heights:[...document.querySelectorAll('#drawer .sn-section summary')].map(s=>s.offsetHeight),
      clipped:[...document.querySelectorAll('#drawer .sn-section summary')].filter(s=>s.clientWidth && s.scrollWidth>s.clientWidth+1).map(s=>s.dataset.snGroup),
      drawerLeft:document.getElementById('drawer').getBoundingClientRect().left,
      labels:[...document.querySelectorAll('#v12TopTabs [data-sr-route]')].map(b=>b.querySelector('b school-ui-label')?.shadowRoot?.textContent||b.querySelector('b')?.textContent),
      aria:document.querySelector('#drawer .sn-section summary')?.getAttribute('aria-label')
    }));
    assert.equal(controlSizes.generated,0,'Each primary control has one visible caption');
    assert.ok(controlSizes.heights.every(h=>h<105),'Menu section wrapped vertically');
    if(width<=700){assert.deepEqual(controlSizes.clipped,[]);assert.ok(Math.abs(controlSizes.drawerLeft)<2);assert.ok(controlSizes.aria.startsWith('Show tabs for '));assert.ok(controlSizes.labels.includes('Home'));await sidebar.first().click();assert.ok(await sidebar.first().evaluate(s=>s.parentElement.open));}
    await page.evaluate(()=>window.closeDrawer());
    await page.evaluate(()=>window.go('settingsHub293'));
    await page.locator('#schoolSettingsDepartments326 [data-open-guide742]').click();
    await page.getByRole('heading',{name:'System and school administrator guide',exact:true}).waitFor();
    const chapter=page.locator('#schoolGuideChapter743');
    await chapter.selectOption('settings');
    assert.equal(await page.locator('dialog details').count(),await page.evaluate(()=>SchoolNavigation.settingsCatalog.length));
    await chapter.selectOption('departments');
    assert.equal(await page.locator('dialog details').count(),await page.evaluate(()=>SchoolNavigation.catalogAll().length));
    await chapter.selectOption('additions');
    assert.equal(await page.locator('dialog details').count(),await page.evaluate(()=>SchoolQuickAdd.items().length+1));
    await chapter.selectOption('procedures');
    const search=page.locator('#schoolGuideSearch742');
    await search.fill('صُنْدوق'); await page.waitForFunction(()=>document.querySelector('dialog small').textContent==='Tasks · 2');
    assert.ok(await page.getByText('Add a cash or bank account',{exact:true}).count());
    await search.fill('no-such-task-742');await page.getByText('No matching steps.',{exact:false}).waitFor();
    await search.fill('birth certificate'); await page.getByText('Attach a birth certificate or student photo',{exact:true}).waitFor();
    await page.locator('dialog button').click();

    await page.evaluate(()=>window.go('financialAccounts306'));
    await page.evaluate(()=>window.schoolV8OpenAccountForm(''));
    const type=page.locator('#sv8AccountType');
    await type.selectOption('bank');
    await page.waitForFunction(()=>document.getElementById('sv8AccountNameLabel').textContent==='اسم البنك');
    await page.waitForFunction(()=>document.querySelector('#sv8AccountNameLabel school-ui-label')?.shadowRoot?.textContent==='Bank name');
    await type.selectOption('cash');
    await page.locator('#sv8AccountName').fill('صندوق تجربة اللغة');
    assert.equal(await type.inputValue(),'cash');
    assert.ok(await page.locator('#sv8OpeningBalance').evaluate(el=>el.readOnly));
    await page.locator('button[onclick*="schoolV8SaveAccount"]').click();
    await page.waitForFunction(()=>window.db.financialAccounts.some(a=>a.name==='صندوق تجربة اللغة' && a.type==='cash'));
    await page.evaluate(()=>window.go('students'));
    const markers=await page.evaluate(()=>{
      const root=document.createElement('section');root.id='localeQAFixture';root.innerHTML='<table><thead><tr><th>اسم الطالب</th><th>الحالة</th></tr></thead><tbody><tr><td>حفظ</td><td>مكتمل</td></tr></tbody></table><select id="studentChoice742"><option value="s1">حفظ</option></select><input placeholder="اسم الطالب" value="حفظ"><button>حفظ</button>';
      document.getElementById('content').append(root);return true;
    });
    assert.ok(markers);
    const fixture=page.locator('#localeQAFixture');
    await fixture.getByRole('button',{name:'Save',exact:true}).waitFor();
    assert.equal(await fixture.locator('td').first().innerText(),'حفظ');
    assert.equal(await fixture.locator('select').inputValue(),'s1');
    assert.equal(await fixture.locator('option').evaluate(o=>o.label),'حفظ');
    assert.equal(await fixture.locator('input').inputValue(),'حفظ');
    assert.equal(await fixture.locator('button').textContent(),'حفظ');
    const printed = await page.evaluate(()=>SchoolLanguage742.printDocument(document.getElementById('localeQAFixture').outerHTML));
    assert.ok(printed.includes('Student name') && printed.includes('<td>حفظ</td>') && !printed.includes('<school-ui-label'));
    await page.evaluate(()=>SchoolLanguage742.set('ar'));
    const restored=await fixture.locator('input').getAttribute('placeholder');
    assert.equal(restored,'اسم الطالب');
    assert.equal(await fixture.locator('school-ui-label').count(),0);
    assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
    console.log('PASS full app, guide, cash account save, record identity, print and RTL',width);
    await page.goto(base+'?workspace=demo&role=teacher');
    await page.waitForFunction(()=>window.currentUser?.role==='teacher');
    await page.locator('#schoolPortal [data-open-guide742]').click();
    await page.locator('#schoolGuideSearch742').fill('صندوق');
    await page.waitForFunction(()=>document.querySelector('dialog small').textContent.endsWith(' 0'));
    assert.equal(await page.locator('#schoolGuideChapter743').count(),0);
    console.log('PASS teacher guide scope',width);
    // Exercise both accepted managerial roles against an isolated school.
    await page.goto(base+'?workspace=demo&role=admin');
    await page.waitForFunction(()=>window.currentUser?.role==='admin');
    await page.evaluate(()=>{window.currentUser={...window.currentUser,role:'manager',username:'guide-manager'};window.SchoolLanguage742.set('ar');});
    await page.evaluate(()=>document.querySelector('#drawer [data-open-guide742]').click());
    await page.getByRole('heading',{name:'دليل مدير النظام والمدرسة',exact:true}).waitFor();
    await page.locator('#schoolGuideChapter743').selectOption('settings');
    await page.locator('#schoolGuideSearch742').fill('النسخ الاحتياطي');
    assert.ok(await page.locator('dialog details').count()>0);
    console.log('PASS administrator and school manager chapters, menu layout and shortcuts',width);
  } finally { await context.close(); }
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const browser=await chromium.launch({executablePath:process.env.SCHOOL_CHROMIUM || undefined,args:['--no-sandbox']});
  try {
    const base='http://127.0.0.1:'+server.address().port+'/index.html';
    for(const width of [360,390,1366]) await exercise(browser,base,width);
  } finally { await browser.close(); await new Promise(r=>server.close(r)); }
})().catch(e=>{console.error(e);process.exitCode=1;});
