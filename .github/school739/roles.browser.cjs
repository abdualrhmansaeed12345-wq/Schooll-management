const fs=require('fs'),assert=require('node:assert/strict'),path=require('path');
const {chromium}=require('playwright');
const app='source-673/SchoolManagement-673-Source/archive-source/src/SchoolManagement/Resources/Raw';
const dir=path.resolve(__dirname,'../..',app);
const output=path.resolve(process.argv[2]); fs.mkdirSync(output,{recursive:true});
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});
try{for(const role of ['accountant','registrar','archivist','controller','manager'])for(const width of [390,1366]){

const page=await b.newPage({viewport:{width,height:850}});
await page.setContent('<html lang="ar" dir="rtl"><style>*{box-sizing:border-box}body{margin:0;font-family:Arial}button{font-family:inherit}</style><div id="content"></div></html>');
await page.addStyleTag({path:path.join(dir,'accountant263.css')});
await page.evaluate(role=>{
const actor={role,id:'u',username:'user',name:'حساب الاختبار',branchId:'A'};
window.currentUser=actor;window.db={users:[actor],settings:{academicYearId:'Y',officeScoped:true},years:[{id:'Y',name:'2026 / 2027'}],v12:{branches250:[{id:'A',name:'الفرع الأول'}]},students:[{id:'s',name:'طالب تجريبي',branchId:'A'},{id:'bad',name:'HIDDEN',branchId:'B'}],staff:[],invoices:[{yearId:'Y',branchId:'A',total:3000,paid:1000}],classes:[]};
window.SchoolPortalCore={today:()=> '2026-12-10'};window.SchoolOfficeSync={eligible:()=>true};
window.SchoolExamGridCore={can:()=>true,classes:()=>[{id:'c',name:'السابع'}],records:()=>[{classId:'c',date:'2026-12-11',start:'08:00',room:'1'}]};
window.SchoolRolePermissions292Core={recordAllowed:()=>true,createReadScopeChecker:()=>r=>r.branchId!=='B'};
window.SchoolErp={esc:v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;')};
window.SchoolErpCore={rows:(d,k)=>d[k]||[],name:x=>x?.name||'',find:(d,k,id)=>(d[k]||[]).find(x=>x.id===id),role:x=>x.role,same:(a,b)=>a===b,active:()=>true,office:()=>true,can:(_d,u,m)=>({archivist:['students','years'],controller:['grades','academic'],registrar:['students'],accountant:['finance'],manager:['students','academic']}[u.role].includes(m)),canDocument495:()=>role==='accountant',enrolled:d=>d.students,departments:{}};
window.SchoolNavigation={catalog:()=>[['grades','الدرجات'],['students','الطلاب'],['examSchedulesV12','جدول الاختبارات'],['invoices','الفواتير']].map(([route,label])=>({route,label}))};
window.SchoolOnlineRegistration={canRegisterManagement718:()=>role==='registrar'};
window.setContent=(title,html)=>document.querySelector('#content').innerHTML=html;window.go=key=>window.clicked=key;
},role);
for(const script of ['financial-year326-core.js','finance-core.js','school-home-overview.js','office.js']) await page.addScriptTag({path:path.join(dir,script)});
await page.evaluate(role=>role==='manager'?SchoolOffice.branchDashboard575():SchoolOffice.dashboard(),role);
assert(await page.locator('.rb-board').count());assert(!(await page.locator('body').innerText()).includes('HIDDEN'));
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await page.screenshot({path:path.join(output,role+'-'+width+'.png'),fullPage:true});
const first=page.locator('[data-of-route]:visible').first();if(await first.count()){const route=await first.getAttribute('data-of-route');await first.click();assert.equal(await page.evaluate(()=>window.clicked),route);}

if(role==='manager'){await page.evaluate(()=>{db.settings.officeScoped=false;SchoolOffice.branchDashboard575()});assert.equal(await page.locator('[data-of-route]').count(),0);}
await page.close();
console.log(role,width,'PASS');}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
