'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),{createRequire}=require('node:module');
const root=process.env.REPORTS491_PROJECT_ROOT||path.resolve(__dirname,'../..');
const baseline=process.env.REPORTS491_BEFORE_ROOT||path.join(root,'artifacts','Update491','BeforeAll');
const output=process.env.REPORTS491_OUTPUT||'';
const fixturePath=path.join(root,'Tests','ReportsDesign476','report-design476.test.cjs');
// Reuse only the synthetic fixture factories; register no historical migration tests.
// The476 suite compares different result layouts.491 compares each mode with itself.
const fixtureModule={exports:{}},fixtureRequire=createRequire(fixturePath);
const loadFixture=vm.runInThisContext('(function(require,module,exports,__dirname,__filename,process){'+fs.readFileSync(fixturePath,'utf8')+'\n})',{filename:fixturePath});
loadFixture(name=>name==='node:test'?()=>{}:fixtureRequire(name),fixtureModule,fixtureModule.exports,path.dirname(fixturePath),fixturePath,{env:{...process.env,REPORTS476_PROJECT_ROOT:root,REPORTS476_BEFORE_ROOT:baseline,REPORTS476_OUTPUT:''}});
const {host,referencePrint476,cells}=fixtureModule.exports;
const stripStyles=html=>html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'');
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const evidence=[];
function pair(name,render,prepare){
 const docs=[];
 for(const old of [true,false]){
  const h=host(old);h.w.SchoolErpCore.init(h.db);if(prepare)prepare(h);
  const before=JSON.stringify(h.db),html=render(h);
  assert.equal(typeof html,'string',name+' is HTML');assert(html.includes('<html'),name+' is a complete document');
  assert.equal(sha(JSON.stringify(h.db)),sha(before),name+' must be read only after normal application initialization');
  docs.push(html);
  if(output){const dir=path.join(output,old?'before-html':'after-html');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,name+'.html'),html);}
 }
 assert.equal(stripStyles(docs[1]),stripStyles(docs[0]),name+' preserves complete markup and visible content');
 assert.deepEqual(cells(docs[1]),cells(docs[0]),name+' preserves every header, value and total');
 const paper=docs[1].includes('school-report-paper476');
 assert(paper,name+' uses the shared paper');
 evidence.push({name,unchangedMarkup:true,cells:cells(docs[1]).length,markupSha256:sha(stripStyles(docs[1])),sharedPaper:paper});
 return docs;
}
test('491 changes only shared report CSS; source code and document markup stay intact',()=>{
 const read=base=>fs.readFileSync(path.join(base,'Resources','Raw','operations.js'),'utf8').replace(/\r\n/g,'\n').trim();
 const css=/function reportCss476\(\)\{[\s\S]*?\n\x60;\}/;
 const current=read(root),before=read(baseline);
 assert(css.test(before)&&css.test(current),'both sources contain the shared style');
 assert.equal(current.replace(css,'STYLE'),before.replace(css,'STYLE'));
});
test('all 17 base print documents preserve records, headers, filters, totals and settings',()=>{
 const items=host().w.SchoolReportsCenter292.catalog().filter(r=>r.kind==='base');assert.equal(items.length,17);
 for(const item of items)pair('base_'+item.id,h=>{
  Object.assign(h.w.SchoolReportsCenterV54.state,{type:item.id,applied:true,yearId:'Y476',from:'',to:'',studentId:item.id==='student'?'S1':'',classId:'C476'});
  h.w.SchoolReportsCenterV54.render();h.w.SchoolReportsCenterV54.printReport();return h.printed.at(-1).html;
 });
});
test('all custom report print documents preserve complete markup and saved data',()=>{
 const items=host().w.SchoolReportsCenter292.catalog().filter(r=>r.kind==='custom');assert(items.length>15);
 for(const item of items)pair('custom_'+item.id,h=>referencePrint476(h,item.id),h=>Object.assign(h.w.SchoolReportsCenter292.centerState,{yearId:'Y476',from:'',to:''}));
});
test('financial vouchers, purchases, returns and student invoices retain original values',()=>{
 pair('receipt',h=>h.w.SchoolFinancePrint250.voucherHtml(h.db.financialVouchers[0]));
 pair('payment',h=>h.w.SchoolFinancePrint250.voucherHtml(h.db.financialVouchers[1]));
 pair('student_invoice',h=>h.w.SchoolFinancePrint250.invoiceHtml(h.db.invoices[0]));
 pair('purchase',h=>{h.w.SchoolPurchasePrint265.print('P1');return h.printed.at(-1).html;});
 pair('purchase_return',h=>{h.w.SchoolReturnsPrint265.print('purchase','PR1');return h.printed.at(-1).html;});
});
test('full and compact student results preserve their own existing layout and grade semantics',()=>{
 for(const term of ['الفصل الأول','الفصل الثاني','السنة كاملة'])for(const compact of [false,true]){
  const label=term==='الفصل الأول'?'term1':term==='الفصل الثاني'?'term2':'annual';
  const docs=pair('result_'+label+(compact?'_compact':'_full'),h=>{
   const body=h.w.SchoolResultPrint265.card(h.db.students[0],h.db.years[0],h.db.classes[0],term,h.w.SchoolCertificateCore.profile(),compact);
   return h.w.SchoolPrint.reportDocument476('بطاقة نتيجة الطالب',body,{pageReady:!compact});
  });
  assert(docs[1].includes('129')||docs[1].includes('123')||docs[1].includes('252'));
 }
});
test('portrait and landscape timetable, exams and staff attendance preserve content',()=>{
 const jobs=[['timetable',h=>h.w.SchoolLayouts.timetablePage('C476','primary','الفصل الأول')],['exams',h=>h.w.SchoolLayouts.exams('C476','الفصل الأول')],['staff_attendance',h=>h.w.SchoolLayouts.attendance('2026-11-01','الفصل الأول')]];
 for(const [kind,render]of jobs)for(const orientation of ['portrait','landscape'])pair(kind+'_'+orientation,h=>h.w.SchoolLayouts.documentHtml(kind==='staff_attendance'?'attendance':kind,render(h),{orientation}));
});
test('237 student rows and 80 saved invoices remain complete beyond screen pagination',()=>{
 const docs=pair('students_237',h=>referencePrint476(h,'studentsAll'),h=>{
  h.db.students=Array.from({length:237},(_,i)=>({id:'S'+i,name:'طالب اصطناعي '+i,studentNo:'QA-'+i,classId:'C476',active:true}));
  h.db.enrollments=h.db.students.map((s,i)=>({id:'E'+i,studentId:s.id,classId:'C476',yearId:'Y476',active:true}));
  Object.assign(h.w.SchoolReportsCenter292.centerState,{yearId:'Y476',from:'',to:''});
 });assert(docs[1].includes('QA-236'));assert.equal((docs[1].match(/<tbody>[\s\S]*?<\/tbody>/)?.[0].match(/<tr>/g)||[]).length,237);
 const invoices=pair('invoices_80',h=>referencePrint476(h,'invoicesAll'),h=>{
  const original=h.db.invoices[0];h.db.invoices=Array.from({length:80},(_,i)=>({...original,id:'INV491-'+i,number:'QA491-INV-'+String(i+1).padStart(3,'0')}));
  Object.assign(h.w.SchoolReportsCenter292.centerState,{yearId:'Y476',from:'',to:''});
 });assert(invoices[1].includes('QA491-INV-080'));
});
test('header/footer switches and hostile text remain escaped without changing totals',()=>{
 pair('header_footer_disabled',h=>h.w.SchoolPrint.reportDocument476('تقرير <اختبار>','<table><thead><tr><th>البيان</th><th>المبلغ</th></tr></thead><tbody><tr><td>رسوم اصطناعية</td><td>12,345.67</td></tr></tbody></table>',{key:'finance',pageLabel:'1 / 1'}),h=>{h.db.settings.printHeaderEnabled=false;h.db.settings.printFooterEnabled=false;});
 pair('preview_finance',h=>{
  Object.assign(h.w.SchoolReportsCenterV54.state,{type:'finance',applied:true,yearId:'Y476',from:'',to:'',studentId:'S1',classId:'C476'});
  h.w.SchoolReportsCenterV54.render();return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+h.elements.get('schoolReportStyle476').textContent+'</style></head><body><main id="content">'+h.content.innerHTML+'</main></body></html>';
 });
});
test('write scoped 491 regression evidence',()=>{
 assert(evidence.length>50);
 if(output)fs.writeFileSync(path.join(output,'semantic-evidence491.json'),JSON.stringify({baseline,source:'Resources/Raw/operations.js',cases:evidence.length,documents:evidence},null,2));
});
