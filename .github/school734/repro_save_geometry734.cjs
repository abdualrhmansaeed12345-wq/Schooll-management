'use strict';
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'/opt/codex/runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const root=process.env.GITHUB_WORKSPACE||'/workspace/scratch/bde607f2d735/work/newrepo734-source';
const app=path.resolve(root,'source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement');
const S=require(path.join(app,'Tests/Stability730/support.cjs'));
const out=path.resolve(process.env.SCHOOL_GEOMETRY_OUTPUT||'/workspace/scratch/bde607f2d735/proofs/newrepo734-run48254115422/edit-repro');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({viewport:{width:720,height:1224},deviceScaleFactor:1.5,locale:'ar',timezoneId:'Asia/Aden',serviceWorkers:'block'});
 const page=await context.newPage();page.setDefaultTimeout(20000);
 const result={sourceCommit:'1c2476ec8e908141ce303f49d535e691408bfb2c',syntheticBrowserOnly:true,steps:[],errors:[]};
 page.on('pageerror',e=>result.errors.push(String(e.message)));
 await context.route('**/*',async route=>{
  const file=S.resolveAsset(route.request().url());
  if(file)return route.fulfill({path:file});
  return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({ok:false,code:'SYNTHETIC_OFFLINE_NO_ACK'})});
 });
 const fixture=S.school();
 await page.addInitScript(data=>{
  localStorage.setItem('school.workspace.official-locked.v1','1');
  localStorage.setItem('school.official234.school.management.full.v1',JSON.stringify(data.db));
  localStorage.setItem('school.official234.school.v1393.installation.id',data.installationId);
 },{db:fixture.db,installationId:fixture.installationId});
 try{
  await page.goto(S.origin+'/',{waitUntil:'load',timeout:90000});
  await page.locator('#spLoginSubmit').waitFor({state:'visible'});
  await page.evaluate(S.establishApprovedBaseline);
  await page.locator('#spLoginUsername').fill(fixture.credentials.username);
  await page.locator('#spLoginSchoolCode').fill(fixture.credentials.schoolId);
  await page.locator('#spLoginPassword').fill(fixture.credentials.password);
  await page.locator('#spLoginSubmit').click();
  await page.waitForFunction(()=>window.currentUser?.id==='ADM'&&!document.getElementById('shellView').classList.contains('hidden')&&!SchoolLogin.isBusy(),null,{timeout:60000});
  await page.waitForTimeout(1300);
  await page.getByRole('button',{name:'فتح القائمة',exact:true}).click();
  const route=page.locator('#drawer [data-sn-route="settingsHub293"]');
  const details=route.locator('xpath=ancestor::details[1]');
  if(await details.count()&&!await details.evaluate(el=>el.open))await details.locator(':scope > summary').click();
  await route.click();
  result.steps.push({stage:'settings',title:await page.locator('#headerTitle').innerText()});
  const center=page.getByText('مركز إعدادات النظام والمدرسة',{exact:true});
  if(await center.count()&&await center.first().isVisible())await center.first().click();
  await page.getByText('إعدادات المدرسة العامة',{exact:false}).first().click();
  const profile=page.locator('[data-cfg-section="profile"]');
  if(!await profile.evaluate(el=>el.open))await profile.locator(':scope > summary').click();
  const basic=page.getByText('البيانات الأساسية',{exact:true});
  if(await basic.count())await basic.first().click();
  await page.locator('#cfg_name').fill('SyntheticSchool734Edited');
  const save=page.getByRole('button',{name:'حفظ بيانات المدرسة',exact:true});
  for(let i=0;i<=30;i++){
   const geometry=await save.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2,y=(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2;
    const top=document.elementFromPoint(x,y);
    return {rect:{left:r.left,top:r.top,right:r.right,bottom:r.bottom},viewport:{width:innerWidth,height:innerHeight},center:{x,y},topText:top?.textContent?.trim().slice(0,160),topTag:top?.tagName,topClass:top?.className,topIsButton:top===el||el.contains(top)};
   });
   result.steps.push({stage:'save-position',scroll:i,...geometry});
   if(geometry.rect.bottom>0&&geometry.rect.top<1224){
    await page.screenshot({path:path.join(out,'before-save.png')});
    await page.mouse.click(geometry.center.x,Math.min(1223,geometry.center.y));
    await page.waitForTimeout(2000);
    result.after={title:await page.locator('#headerTitle').innerText(),name:await page.evaluate(()=>db.settings.schoolName),buttonCount:await save.count(),error:await page.locator('#cfgError-profile').textContent().catch(()=>null)};
    await page.screenshot({path:path.join(out,'after-save.png')});
    break;
   }
   await page.mouse.move(360,900);await page.mouse.wheel(0,760);await page.waitForTimeout(350);
  }
 }catch(e){result.failure=String(e.message);await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});}
 fs.writeFileSync(path.join(out,'REPRO.json'),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result));await browser.close();
})().catch(e=>{console.error(e.message);process.exitCode=1;});
