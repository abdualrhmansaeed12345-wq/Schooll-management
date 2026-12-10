'use strict';

const {test,before,after}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright');
const {fixture}=require('./fixtures.cjs');
const app=path.resolve(__dirname,'../..'),raw=path.join(app,'Resources/Raw');
const order=JSON.parse(fs.readFileSync(path.join(app,'Tools/LocalValidation512/sources512.json'))).sources;
const index=fs.readFileSync(path.join(raw,'index.html'),'utf8');
const styles=[...index.matchAll(/<link\b[^>]*href=["']([^"']+\.css)["'][^>]*>/gi)].map(m=>m[1]).filter(f=>fs.existsSync(path.join(raw,f)));
const ui=['record-ids302','account-management292','workspace-core','erp','office','finance-ui','roles-finance-v30','password-change'];
const sourceFiles=[...new Set([...order.map(r=>path.join(app,r.path)),...ui.map(n=>path.join(raw,n+'.js'))])];
const host='https://users713.test/';
let browser;
before(async()=>{browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{})});});
after(async()=>{await browser?.close();});

async function withForm(width,run){
  const p=await browser.newPage({viewport:{width,height:900}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4500);
  try{
    await p.route(host+'**',r=>{
      const name=new URL(r.request().url()).pathname.slice(1);
      if(!name)return r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html dir="rtl" lang="ar"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><body><main id="content"></main></body></html>'});
      const file=sourceFiles.find(f=>path.basename(f)===name)||(styles.includes(name)?path.join(raw,name):null);
      return file?r.fulfill({path:file,contentType:name.endsWith('.js')?'application/javascript; charset=utf-8':'text/css; charset=utf-8'}):r.fulfill({status:404});
    });
    await p.goto(host);
    await p.evaluate(db=>{
      window.db=db;window.currentUser=db.users[0];window.__workspaceEpoch='QA-713';
      window.saveDb=()=>{localStorage.setItem('school',JSON.stringify(window.db));return true;};
      window.SchoolOfflineData={committed:async()=>true};
      window.closeDrawer=()=>{};window.toast=()=>{};
    },fixture());
    await Promise.all(styles.map(name=>p.addStyleTag({url:host+name})));
    for(const file of sourceFiles)await p.addScriptTag({url:host+path.basename(file)});
    await p.evaluate(()=>SchoolOffice.account('CASH713'));
    await run(p);
    assert.deepEqual(errors,[]);
  }finally{await p.close();}
}
const nav=(p,tab)=>p.locator('[data-v30-user-tab="'+tab+'"]').click();
const close=async p=>{await p.locator('#erpForm [type=submit]').click();await p.waitForFunction(()=>!document.getElementById('erpDialog')||!document.getElementById('erpError').hidden);assert.equal(await p.locator('#erpError:visible').allTextContents().then(x=>x.join(' ')),'');};
const saved=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('school')).users.find(u=>u.id==='CASH713'));
const fundOptions=p=>p.locator('#ofFinancialAccount option').evaluateAll(rows=>rows.map(o=>o.value).filter(Boolean));
for(const width of [390,1366])test('administrative edits and branch cash selection at '+width+' pixels',async()=>{
  await withForm(width,async p=>{
    await p.fill('#ofName','أمين صندوق النور');
    await nav(p,'finance');assert.deepEqual(await fundOptions(p),['A-CASH','BANK']);
    await nav(p,'permissions');
    const grant=p.locator('[data-v30-module="finance"][data-v30-action="add"]');
    assert.equal(await grant.isChecked(),true);await grant.uncheck();
    await nav(p,'identity');await p.locator('#ofStaff').dispatchEvent('change');
    await nav(p,'permissions');assert.equal(await grant.isChecked(),false);
    await close(p);
    const u=await saved(p);
    assert.equal(u.name,'أمين صندوق النور');assert.equal(u.phoneVerified,true);assert.equal(u.email,'qa.cashier@example.invalid');
    assert.equal(u.blockReason,'مراجعة إدارية');assert.equal(u.forcePasswordChange,true);
    assert.equal(u.officePermissions.finance.add,false);assert.equal(u.officePermissions.finance.print,true);
    assert.equal(u.officePermissions.reports.approve,false);assert.equal(u.officePermissions.schoolCustom713.view,true);
    assert.equal(u.sessionVersion,6);
    await p.evaluate(()=>SchoolOffice.account('CASH713'));
    await p.selectOption('#ofBranch','BR-B');await nav(p,'finance');
    assert.deepEqual(await fundOptions(p),['B-CASH','BANK']);
    assert.equal(await p.locator('#ofFinancialAccount').inputValue(),'');
    await p.selectOption('#ofFinancialAccount','B-CASH');await close(p);
    const moved=await saved(p);assert.equal(moved.branchId,'BR-B');assert.equal(moved.sessionVersion,7);
    assert.equal(moved.financialAccountId,'B-CASH');assert.deepEqual(moved.allowedFinancialAccountIds,['B-CASH','BANK']);
  });
});
test('an unrelated edit keeps an existing session and waits for local acknowledgment without creating a second audit',async()=>{
  await withForm(390,async p=>{
    await p.evaluate(()=>{let attempt=0;SchoolOfflineData.committed=async()=>++attempt>1;});
    await p.fill('#ofName','اسم محاسب محدّث');await p.locator('#erpForm [type=submit]').click();
    await p.locator('#erpError:visible').waitFor();assert.match(await p.locator('#erpError').innerText(),/يؤكد/);
    await close(p);assert.equal((await saved(p)).sessionVersion,5);
    assert.equal(await p.evaluate(()=>db.v12.accountAudit292.length),1);
  });
});
test('a stale form preserves a newer edit, and a deactivated administrator cannot save an open form',async()=>{
  await withForm(1366,async p=>{
    await p.fill('#ofName','تغيير من شاشة قديمة');await p.evaluate(()=>{db.users.find(u=>u.id==='CASH713').name='أحدث اسم معتمد';});
    await p.locator('#erpForm [type=submit]').click();await p.locator('#erpError:visible').waitFor();
    assert.match(await p.locator('#erpError').innerText(),/أعد فتحه/);
    assert.equal(await p.evaluate(()=>db.users.find(u=>u.id==='CASH713').name),'أحدث اسم معتمد');
    await p.evaluate(()=>{SchoolOffice.account('CASH713');db.users[0].blockedUntil='2099-12-31T12:00:00.000Z';});
    await p.locator('#erpForm [type=submit]').click();await p.locator('#erpError:visible').waitFor();
    assert.equal(await p.evaluate(()=>db.v12.accountAudit292.length),0);
  });
});
test('a failed local write rolls back the grant and session, and retry records them once',async()=>{
  await withForm(1366,async p=>{
    await nav(p,'permissions');await p.locator('[data-v30-module="finance"][data-v30-action="add"]').uncheck();
    await p.evaluate(()=>{const persist=saveDb;window.saveDb=()=>{window.saveDb=persist;return false;};});
    await p.locator('#erpForm [type=submit]').click();await p.locator('#erpError:visible').waitFor();
    const original=await p.evaluate(()=>[db.users.find(u=>u.id==='CASH713').sessionVersion,db.v12.accountAudit292.length]);
    assert.deepEqual(original,[5,0]);await close(p);assert.equal((await saved(p)).sessionVersion,6);
    assert.equal(await p.evaluate(()=>db.v12.accountAudit292.length),2);
  });
});
test('changing from finance to registration removes fund assignments and uses the selected branch',async()=>{
  await withForm(390,async p=>{
    await p.selectOption('#ofRole','registrar');assert.equal(await p.locator('[data-v30-user-tab=finance]').isVisible(),false);
    await close(p);const u=await saved(p);assert.equal(u.role,'registrar');assert.equal(u.dataScope,'branch');
    assert.equal(u.financialAccountId,'');assert.deepEqual(u.allowedFinancialAccountIds,[]);
    assert.equal(u.sessionVersion,6);
  });
});
test('a school manager creates a registrar without a cashbox and an ordinary employee cannot open account administration',async()=>{
  await withForm(390,async p=>{
    await p.evaluate(()=>{
      // The host normally stores the device issue receipt; here it is isolated per browser context.
      window.SchoolWorkspace={saveIssuedCode687:async(hash,value)=>sessionStorage.setItem(hash,value)};
      db.staff.push({id:'REG713',name:'موظفة التسجيل',active:true});
      SchoolOffice.account();
    });
    await p.selectOption('#ofRole','registrar');await p.selectOption('#ofStaff','REG713');
    await p.fill('#ofName','موظفة التسجيل');await p.fill('#ofUsername','qa.registrar');
    await p.fill('#ofPassword','School713qa-only');await close(p);
    const result=await p.evaluate(()=>{
      const user=db.users.find(u=>u.username==='qa.registrar');
      window.currentUser=user;let denied=false;
      try{SchoolOffice.account('CASH713');}catch{denied=true;}
      return {role:user.role,scope:user.dataScope,staff:user.staffId,active:user.active,session:user.sessionVersion,
        credential:!!user.passwordHash&&!user.password,device:!!sessionStorage.getItem(user.deviceKeyHash680),audit:db.v12.accountAudit292[0].action,denied};
    });
    assert.deepEqual(result,{role:'registrar',scope:'school',staff:'REG713',active:true,session:0,credential:true,device:true,audit:'create',denied:true});
  });
});
test('a live custom role exposes the authoritative role policy and retains individual history on a name edit',async()=>{
  await withForm(1366,async p=>{
    await p.evaluate(()=>{
      const user=db.users.find(u=>u.id==='CASH713');
      user.role='role250-records';
      db.v12.roleTemplates250=[{id:user.role,name:'مكتب السجلات',active:true,scope:{dataScope:'branch'},permissions:{students:{view:true}}}];
      SchoolOffice.account(user.id);
    });
    await p.fill('#ofName','مسؤولة مكتب السجلات');await nav(p,'permissions');
    assert.match(await p.locator('#ofPermissions').innerText(),/مكتب السجلات/);assert.equal(await p.locator('[data-v30-module]').count(),0);
    await close(p);const user=await saved(p);
    assert.equal(user.role,'role250-records');assert.equal(user.roleTemplatePermissions.students.view,true);assert.equal(user.officePermissions.finance.print,true);
    assert.equal(user.sessionVersion,5);
  });
});
test('a cashier sees only eligible funds when making a receipt with the operational voucher form',async()=>{
  await withForm(390,async p=>{
    await p.evaluate(()=>{
      document.getElementById('erpDialog').remove();const user=db.users.find(u=>u.id==='CASH713');user.blockedUntil=null;
      user.allowedFinancialAccountIds.push('B-CASH','OLD','DEL');window.currentUser=user;
      SchoolFinance.open('receipt');
    });
    const accounts=p.locator('#sfAccount option');
    const values=()=>accounts.evaluateAll(rows=>rows.map(o=>o.value).filter(Boolean));
    assert.deepEqual(await values(),['A-CASH']);
    const bankMethod=await p.locator('#sfMethod option').evaluateAll(rows=>rows.find(o=>SchoolFinanceCore.method(o.value)==='bank').value);
    await p.selectOption('#sfMethod',bankMethod);
    assert.deepEqual(await values(),['BANK']);
  });
});

test('Android-width manager form edits a non-default login, pins its role, then opens the real password dialog',async()=>{
  await withForm(390,async p=>{
    await p.evaluate(()=>{
      const owner=db.users[0];
      owner.username='schoolowner';owner.role='admin';owner.isFullAdmin=true;
      owner.dataScope='school';owner.active=true;
      window.currentUser=owner;
      SchoolOffice.account(owner.id);
    });
    assert.equal(await p.locator('#ofRole').isDisabled(),true);
    assert.equal(await p.locator('#ofActive').isDisabled(),true);
    assert.equal(await p.locator('#ofExistingDevice687').count(),0);
    await p.locator('#ofOwnPassword720').click();
    await p.locator('#opPasswordDialog:visible').waitFor();
    await p.locator('#opPasswordClose').click();
    await p.fill('#ofName','مدير المدرسة الجديد');
    await p.fill('#ofUsername','school.owner');
    await close(p);
    const record=await p.evaluate(()=>JSON.parse(localStorage.getItem('school')).users[0]);
    assert.equal(record.username,'school.owner');assert.equal(record.name,'مدير المدرسة الجديد');
    assert.equal(record.role,'admin');assert.equal(record.isFullAdmin,true);
  });
});
test('first-device code field follows the actual role selected in a new account',async()=>{
  await withForm(390,async p=>{
    await p.evaluate(()=>SchoolOffice.account());
    await p.selectOption('#ofRole','admin');
    assert.equal(await p.locator('#ofDeviceKey680').isVisible(),false);
    await p.selectOption('#ofRole','teacher');
    assert.equal(await p.locator('#ofDeviceKey680').isVisible(),true);
  });
});
