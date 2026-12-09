/* Isolated UI acceptance test and offline visual fixture. No school connection is opened. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const raw=path.resolve(__dirname,'../../Resources/Raw'),read=file=>fs.readFileSync(path.join(raw,file),'utf8');
function seed(){
 const today='2026-12-03',year={id:'Y',start:'2026-07-01',end:'2027-06-30',name:'2026 – 2027'};
 const grades=['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع'];
 const names=['نور أحمد','عمر صالح','مريم عادل','خالد حسن','سارة علي','ليان يوسف'];
 const months=['07','08','09','10','11','12'],students=[],enrollments=[],attendance=[],payments=[],invoices=[];
 const classes=grades.map((g,i)=>({id:'c'+i,name:g+' (أ)',yearId:'Y',active:true}));
 for(let m=0;m<6;m++)for(let j=0;j<[48,37,49,36,32,38][m];j++){
  const i=students.length,studentId='s'+i,classId='c'+(i%9);
  students.push({id:studentId,fullName:names[i]||'طالب تجريبي '+(i+1),classId});
  enrollments.push({studentId,classId,yearId:'Y',date:'2026-'+months[m]+'-02'});
  attendance.push({studentId,yearId:'Y',date:today,status:i%19===0?'غائب':'حاضر'});
 }
 for(let i=0;i<6;i++){
  payments.push({id:'p'+i,studentId:'s'+i,yearId:'Y',date:'2026-'+months[i]+'-02',amount:[62000,73500,89000,96000,112500,128000][i],currency:'YER'});
  invoices.push({id:'i'+i,studentId:'s'+i,yearId:'Y',date:'2026-07-01',dueDate:'2026-11-'+(12+i),total:155000,paid:payments[i].amount,currency:'YER'});
 }
 const subjects=['الرياضيات','اللغة العربية','العلوم'].map((name,i)=>({id:'a'+i,name}));
 window.db={settings:{schoolName:'مدرسة الآفاق التجريبية',schoolCode:'DEMO',academicYearId:'Y',baseCurrency:'YER'},years:[year],students,enrollments,attendance,classes,payments,invoices,subjects,
  staff:Array.from({length:28},(_,i)=>({id:'t'+i,active:true})),buses:[{id:'b1'}],grades:[],schoolSupplies:[],schoolBooks:[],
  timetable:subjects.map((s,i)=>({yearId:'Y',day:'الخميس',period:i+1,classId:'c'+i,subjectId:s.id})),
  examSchedules:subjects.map((s,i)=>({yearId:'Y',classId:'c'+i,subjectId:s.id,date:'2026-12-'+(12+i)})),
  v12:{registrationRequests:[1,3,5].map(i=>({id:'r'+i,yearId:'Y',status:'pending',classId:'c'+i,studentId:'s'+i,createdAt:'2026-12-01'}))}};
 window.currentUser={id:'admin-demo',name:'مدير المدرسة التجريبية',role:'admin',isFullAdmin:true};
 window.SchoolPortal={icon:window.fixtureIcon};window.SchoolPortalCore={today:()=>today,notices:()=>[{title:'طلب تسجيل جديد',message:'طلب بانتظار المراجعة',date:today},{title:'موعد اختبار الرياضيات',message:'الصف الأول',date:'2026-12-02'},{title:'تحديث جدول الحصص',message:'الفصل الدراسي الأول',date:'2026-12-01'}]};
 window.SchoolAcademicCore={year:d=>d.years[0],staffForYear532:d=>d.staff||[]};
 window.SchoolYearRegistration292={summary:d=>({registered:d.enrollments.length,unregistered:3,transferred:1,scope:{current:d.enrollments}})};
 window.SchoolAccountingV56Core={baseValue:(d,r,n)=>Number(n)};window.SchoolAppearance={apply(){}};
 window.SchoolDesign={currentRoute:()=>window.previewRoute||'dashboard',noteRoute:r=>window.previewRoute=r,route:()=>false};
 window.SchoolOffice={isBranchManager575:()=>false};
 window.setContent=(title,markup)=>{document.getElementById('content').innerHTML=markup;};
 window.go=r=>{window.lastRoute=r;const status=document.getElementById('previewNote');status.hidden=false;status.textContent='وجهة الزر في النظام: '+(SchoolNavigation.catalog().find(x=>x.route===r)?.label||r);};
}
async function verify(){
 const passed=[];function check(name,condition){if(!condition)throw Error(name);passed.push(name);}
 try{
  const original=window.db,actor=window.currentUser,before=JSON.stringify(original),main=document.getElementById('content'),menu=document.getElementById('snMenu');
  const routes=()=>Array.from(menu.querySelectorAll('[data-sn-route]'),e=>e.dataset.snRoute).join('|'),initial=routes();
  check('dashboard entry',!!main.querySelector('.ho-home'));check('six metrics',main.querySelectorAll('.ho-kpi').length===6);check('three charts',main.querySelectorAll('.ho-charts .ho-plot,.ho-attendance>svg').length===3);
  check('no horizontal overflow',document.documentElement.scrollWidth<=innerWidth+1);
  const search=document.querySelector('[data-sd-command="search"],.qa-search');
  check('quick add and search share a parent',document.getElementById('srTopQuickAdd').parentElement===search.parentElement);
  const quick=document.getElementById('srTopQuickAdd'),bell=document.getElementById('v12Bell');
  const style=(node,prop)=>getComputedStyle(node)[prop];
  for(const prop of ['backgroundColor','color','borderTopColor'])
   check('matching header '+prop,[search,bell].every(peer=>style(peer,prop)===style(quick,prop)));
  check('readable quick-add label',style(quick.querySelector('span'),'color')===style(quick,'color')&&quick.querySelector('span').getBoundingClientRect().width>0);
  let opens=0;const oldQuick=window.SchoolQuickAdd;window.SchoolQuickAdd={open(){opens++;}};quick.click();window.SchoolQuickAdd=oldQuick;
  check('quick add opens once',opens===1);
  check('duplicate department cards removed',!main.querySelector('.sr-department-grid,[data-sr-department]'));
  check('dashboard settings accessible',!!main.querySelector('[data-sr-route="systemSettings"]')&&!!main.querySelector('[data-sr-route="dashboardLayout"]'));
  main.querySelector('.ho-kpi[data-sr-route="invoices"]').click();check('invoice shortcut',window.lastRoute==='invoices');
  const section=menu.querySelector('details');section.firstElementChild.click();check('existing menu opens',section.open);section.firstElementChild.click();check('existing menu closes',!section.open);
  original.payments[0].amount+=400;SchoolDashboardDataRefresh();check('receipt refresh',main.querySelector('.ho-collections .ho-plot').getAttribute('aria-label').includes('62,400'));original.payments[0].amount-=400;
  check('menu routes retained',menu===document.getElementById('snMenu')&&routes()===initial);
  let complete;const summary=SchoolYearRegistration292.summary;SchoolYearRegistration292.summaryAsync403=()=>new Promise(done=>{complete=done;});SchoolDashboardDataRefresh();const late=complete;
  window.db={...original,settings:{schoolName:'مدرسة أخرى',schoolCode:'OTHER',academicYearId:'NEXT'},years:[{id:'NEXT',start:'2027-07-01',end:'2028-06-30'}],enrollments:[],attendance:[],payments:[],invoices:[],classes:[],staff:[]};
  window.currentUser={...actor,id:'second-admin'};SchoolDesign.route('dashboard');late(summary(original));await Promise.resolve();
  check('stale school summary suppressed',!main.querySelector('.ho-enrollment-trend .ho-plot'));
  complete({registered:0,unregistered:0,transferred:0,scope:{current:[]}});await Promise.resolve();
  check('empty year confirmed',main.querySelector('[data-sr-home-bind="students"]').textContent==='0'&&!main.querySelector('.ho-collections .ho-plot'));
  delete SchoolYearRegistration292.summaryAsync403;window.db=original;window.currentUser=actor;
  window.SchoolQuery326={available:()=>true,peek:()=>({metrics:{users:1,grades:0,attendance:10,buses:1,inventory:0,finance:{invoicePaid:12345,due:67890,paid:12345}}})};SchoolDesign.route('dashboard');
  check('native cached summary',main.querySelector('[data-sr-home-bind="due"]').textContent==='67,890');delete window.SchoolQuery326;
  main.innerHTML='<section>الطلاب</section>';window.previewRoute='students';await new Promise(done=>setTimeout(done,80));check('home palette removed on exit',!document.body.classList.contains('ho-dashboard-open'));
  window.currentUser={id:'p',role:'guardian'};SchoolDesign.route('dashboard');SchoolAppearance.dashboard();check('guardian home unaffected',!main.querySelector('.ho-home'));
  let branchCalls=0;window.currentUser={id:'b',role:'manager',branchId:'B'};SchoolOffice.isBranchManager575=()=>true;SchoolOffice.branchDashboard575=()=>branchCalls++;SchoolDesign.route('dashboard');check('branch home retained',branchCalls===1&&!main.querySelector('.ho-home'));
  check('school data unchanged',JSON.stringify(original)===before);return {passed};
 }catch(e){return {passed,failed:e.message};}
}
async function verifyPhoneNavigation(){
 const passed=[];
 const check=(name,valid)=>{if(!valid)throw Error(name);passed.push(name);};
 const el=id=>document.getElementById(id);
 const pause=()=>new Promise(resolve=>setTimeout(resolve,300));
 try{
  const tabs=el('v12TopTabs'),more=tabs.querySelector('[data-sr-more]'),drawer=el('drawer'),mask=el('drawerMask');
  const bounds=node=>node.getBoundingClientRect();
  const hits=node=>{
   const r=bounds(node),target=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
   return r.width>0&&r.height>0&&node.contains(target);
  };
  const waitFor=async predicate=>{
   const deadline=Date.now()+3000;
   while(!predicate()&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,50));
  };
  const waitForDrawer=open=>waitFor(()=>{
   const rect=bounds(drawer);
   return drawer.classList.contains('open')===open&&(open?hits(drawer.querySelector('summary')):rect.left>=innerWidth||rect.right<=0||!rect.width);
  });
  const original=JSON.stringify(window.db);
  check('five mobile destinations',tabs.children.length===5&&Array.from(tabs.children).every(hits));
  check('fixed bottom bar',getComputedStyle(tabs).position==='fixed'&&Math.abs(bounds(tabs).bottom-innerHeight)<2);
  const content=el('content');
  check('content clears navigation',parseFloat(getComputedStyle(content).paddingBottom)>=bounds(tabs).height);
  let opens=0;const toggle=window.toggleDrawer;
  window.toggleDrawer=()=>{opens++;return toggle();};
  const fromHeader=document.querySelector('[data-sd-command="menu"]');
  check('header menu touch target',hits(fromHeader));
  fromHeader.click();await waitForDrawer(true);
  check('header opens the drawer',opens===1&&drawer.classList.contains('open')&&hits(drawer.querySelector('summary')));
  mask.click();await waitForDrawer(false);check('mask dismisses drawer',!drawer.classList.contains('open'));
  more.click();await waitForDrawer(true);
  check('More opens the drawer once',opens===2&&drawer.classList.contains('open')&&hits(drawer.querySelector('summary')));
  const group=drawer.querySelector('details');group.querySelector('summary').click();
  check('drawer children accessible',group.open&&hits(group.querySelector('[data-sn-route]')));
  const lastGroup=drawer.querySelector('details:last-child>summary');
  lastGroup.scrollIntoView({block:'center'});await pause();
  check('last menu section can be touched',hits(lastGroup));
  window.closeDrawer();document.documentElement.scrollTop=0;await pause();
  const previous=window.go,visits=[];
  window.go=r=>{visits.push(r);};
  for(const b of tabs.querySelectorAll('[data-sr-route]:not([data-sr-more])'))b.click();
  const configured=Array.from(tabs.querySelectorAll('[data-sr-route]:not([data-sr-more])'),b=>b.dataset.srRoute);
  check('each tab opens its configured destination once',JSON.stringify(visits)===JSON.stringify(configured));
  const settings=window.db.settings,configuration=settings.dashboardLayout;
  try{
   settings.dashboardLayout={bottomTabs:[{route:'feesHubV15',label:'تقارير الرسوم',icon:'wallet'}]};
   window.dispatchEvent(new Event('resize'));
   const custom=tabs.querySelector('[data-sr-route="feesHubV15"]');custom.click();
   check('custom label follows the configured route',visits[visits.length-1]==='feesHubV15'&&custom.textContent.includes('تقارير الرسوم'));
   settings.dashboardLayout.showMobileBottom=false;window.dispatchEvent(new Event('resize'));
   check('saved visibility respected with header menu available',getComputedStyle(tabs).display==='none'&&hits(fromHeader));
  }finally{
   if(configuration===undefined)delete settings.dashboardLayout;else settings.dashboardLayout=configuration;
   window.dispatchEvent(new Event('resize'));
  }
  document.documentElement.scrollTop=document.documentElement.scrollHeight;await pause();
  check('last dashboard control accessible',bounds(content.querySelector('.ho-history summary')).bottom<=bounds(tabs).top);
  check('bottom bar stays reachable while scrolled',hits(tabs.querySelector('[data-sr-more]')));
  document.documentElement.scrollTop=0;window.go=previous;
  const overlay=document.createElement('div');overlay.hidden=true;overlay.innerHTML='<section><div role="dialog" aria-modal="true">مراجعة</div></section>';document.body.append(overlay);await pause();
  check('hidden nested dialog leaves tabs visible',hits(tabs.querySelector('[data-sr-more]')));
  overlay.hidden=false;overlay.style.cssText='position:fixed;inset:0;z-index:2147483510;background:white';window.dispatchEvent(new Event('resize'));await pause();
  check('active modal protects its controls',getComputedStyle(tabs).display==='none');
  overlay.remove();await waitFor(()=>hits(tabs.querySelector('[data-sr-more]')));check('returning from modal restores tabs',hits(tabs.querySelector('[data-sr-more]')));
  check('navigation does not write school records',original===JSON.stringify(window.db));
  return {passed};
 }catch(error){return {passed,failed:error.message};}
}
function fixture(interactive,phone=false,withLegacy=true){
 const script=s=>'<script>'+s.replace(/<\/script/gi,'<\\/script')+'</script>';
 const idx=read('index.html'),design=read('school-design.js'),portal=read('portal.js');
 const icon=portal.slice(portal.indexOf('function icon(key)'),portal.indexOf('function crest()'));
 const brand=design.split('\n').find(l=>l.startsWith('function brand()')),headerCode=design.split('\n').find(l=>l.trim().startsWith('header.innerHTML=')).trim();
 const header='function addHeader(){const header=document.querySelector(".topbar"),s={schoolNameEn:"معاينة ببيانات تجريبية"},title="الرئيسية",ctx=db.years[0].name,D=()=>db,schoolName=()=>db.settings.schoolName,esc=v=>String(v).replace(/</g,"&lt;");'+brand+'\n'+headerCode+';header.onclick=e=>{const b=e.target.closest("[data-sd-command]");if(b?.dataset.sdCommand==="menu")toggleDrawer();if(b?.dataset.sdCommand==="notifications")go("notificationsV12");};}';
 const lines=idx.split('\n');
 const drawerAPI=['toggleDrawer','closeDrawer'].map(name=>lines.find(line=>line.startsWith('function '+name+'(){document.'))).join('\n');
 const tabsAPI=idx.slice(idx.indexOf('function installTopTabs(){'),idx.indexOf('function schoolName(){ensure();return db.v12.schoolProfile'));
 const tabCapture=idx.slice(idx.indexOf('function topPage134(button)'),idx.indexOf('/* 2. Real template download'));
 assert.ok(drawerAPI&&tabsAPI.includes('function installTopTabs')&&tabCapture.includes('openTop(topPage134(b))'));
 const shellAPI='const V12={currentRoute:"dashboard"},$$=s=>document.querySelectorAll(s),norm=s=>String(s).replace(/[أإآ]/g,"ا"),updateBell=()=>{},say=()=>{};'+drawerAPI+'\n'+tabsAPI+'\n'+(withLegacy?tabCapture:'');
 const styles=[];
 for(const match of idx.matchAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>|<style\b[^>]*>([\s\S]*?)<\/style\s*>|<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([\w.-]+\.css)"[^>]*>/gi)){
  if(match[1]!=null)styles.push(match[1]);else if(match[2])styles.push(read(match[2]));
 }
 const shellStyle='body{margin:0;color:#153753;background:#f2f6fa;font:14px Tahoma,Arial,sans-serif}.sp-icon{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}#drawer .drawer-head{text-align:center}#drawer h3{margin:1px 0}#drawer .drawer-head small{display:block}#demoLogo svg{width:32px;height:32px;color:#ccf2ef}#previewNote{position:fixed;left:14px;bottom:12px;background:#123954;color:white;padding:8px 15px;border-radius:8px;z-index:99999}.qa-search{padding:5px 16px;color:#164a6c}';
 const shell='<section id="shellView" class="shell"><header class="topbar"><button class="qa-search">بحث في النظام</button></header><div id="drawerMask" class="drawer-mask hidden" onclick="closeDrawer()"></div><aside class="drawer" id="drawer"><div class="drawer-head"><div id="demoLogo"></div><h3>مدرسة الآفاق التجريبية</h3><small>إدارة المدرسة</small></div><nav class="menu"></nav></aside><main id="content" class="content"></main></section><output id="previewNote" hidden></output>';
 const modules=['workspace-core.js','finance-core.js','academic-structure292-core.js','navigation.js','school-home-overview.js','navigation-redesign.js'];
 const ready='window.addEventListener("DOMContentLoaded",async()=>{addHeader();installTopTabs();'+'document.getElementById("demoLogo").innerHTML=icon("book");SchoolNavigation.render(document.querySelector("#drawer nav"));SchoolDesign.route("dashboard");'+(interactive?'':'window.qaResult=await ('+(phone?verifyPhoneNavigation:verify).toString()+')();document.title=JSON.stringify(window.qaResult);')+'});';
 return '<!doctype html><html dir="rtl" lang="ar" class="entry-design"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; img-src data:; style-src &apos;unsafe-inline&apos;; script-src &apos;unsafe-inline&apos;; font-src data:; connect-src &apos;none&apos;; form-action &apos;none&apos;"><title>معاينة الرئيسية</title><style>'+shellStyle+'</style>'+styles.map(s=>'<style>'+s+'</style>').join('')+'</head><body class="sd-theme sd-admin-active se-signed-admin school-themed">'+shell+script(icon+'window.fixtureIcon=icon;('+seed.toString()+')();'+shellAPI+header)+modules.map(f=>script(read(f))).join('')+script(ready)+'</body></html>';
}
if(['--fixture','--preview','--phone','--phone-without-legacy'].includes(process.argv[2]))fs.writeFileSync(process.argv[3],fixture(process.argv[2]==='--preview',process.argv[2].startsWith('--phone'),process.argv[2]!=='--phone-without-legacy'));
else (async()=>{
 const {chromium}=require(process.env.SCHOOL_PLAYWRIGHT_PATH||'playwright'),browser=await chromium.launch({headless:true});
 try{
  for(const [width,phone,legacy] of [[320,true,false],[390,true,true],[600,true,true],[390,false,true],[1152,false,true],[1440,false,true]]){
   const page=await browser.newPage({viewport:{width,height:900}});
   await page.setContent(fixture(false,phone,legacy));await page.waitForFunction(()=>window.qaResult);
   const result=await page.evaluate(()=>window.qaResult);assert.equal(result.failed,undefined,JSON.stringify(result));
   console.log(width,phone?'mobile navigation':'dashboard',result.passed.length+' checks passed');await page.close();
  }
 }
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
