'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C=require('../../Resources/Raw/certificate-core.js'),A=require('../AcademicPrint708/fixture.cjs'),F=require('../StaffSync509/fixture.cjs');
const {fixture,printHost,documents,layout,raw}=require('./fixture.cjs');
const copy=value=>JSON.parse(JSON.stringify(value));
test('receipt and payment use genuine half-A4 sheets and bypass generic A4 decoration',()=>{
 const h=fixture(),p=printHost(h),before=JSON.stringify(h.db);
 for(const voucher of [h.receipt,h.payment]){
  const html=p.finance.voucherHtml(voucher);
  assert.match(html,/@page\{size:A5 landscape;margin:6mm\}/);
  assert.match(html,/data-school-print-orientation="landscape"/);
  assert.match(html,/data-school-print-kind="financial-voucher709"/);
  assert.equal(p.print.decorate(html),html);
  for(const text of [voucher.number,voucher.description,'125,000',h.db.settings.schoolName,'ختم المدرسة','نسخة رسمية من سجلات المدرسة'])assert.ok(html.includes(text),text);
  assert.equal((html.match(/class="school-print-footer"/g)||[]).length,1);
  assert.match(html,/\.fp250-bottom709\{margin-top:auto;/);
  assert.ok(!/max-height:\d|overflow:hidden|[;{]height:135/.test(html),'long vouchers must not be clipped');
 }
 assert.equal(JSON.stringify(h.db),before,'rendering never changes business records');
});
test('long receipts retain every allocation and ordinary invoices and reports remain A4',()=>{
 const h=fixture(),p=printHost(h),docs=documents();
 for(let i=1;i<=34;i++)assert.ok(docs.long.includes('ALLOC709-'+String(i).padStart(2,'0')));
 assert.match(p.finance.invoiceHtml(h.db.invoices[0]),/size:A4 portrait/);
 assert.ok(!p.finance.invoiceHtml(h.db.invoices[0]).includes('size:A5'));
 assert.match(docs.report,/size:A4 portrait/);assert.match(docs.monthly,/size:A4 portrait/);
});
test('shared right, left and below-logo lines retain ordered text and per-line typography',()=>{
 const h=fixture(),p=printHost(h),before=JSON.stringify(h.db),model=C.headerModel709(h.db);
 const right=C.headerLines709(model,'right');
 assert.match(right,/font-family:&quot;Noto Naskh Arabic&quot;[^>]+font-size:12pt;font-weight:700/);
 assert.match(right,/font-size:9pt;font-weight:400/);
 assert.ok(right.indexOf('وزارة التربية والتعليم')<right.indexOf('مكتب التربية والتعليم'));
 for(const html of [p.print.header(),p.print.reportHeader476(),p.finance.voucherHtml(h.receipt),A.document(h)]){
  for(const text of ['وزارة التربية والتعليم','مكتب التربية والتعليم','قسم المتابعة والتقييم','التعليم مسؤولية مشتركة'])assert.ok(html.includes(text));
  assert.ok(html.includes('font-size:12pt;font-weight:700'));
  assert.ok(html.indexOf('alt="شعار المدرسة"')<html.indexOf('التعليم مسؤولية مشتركة'),'below block follows the school logo');
 }
 assert.equal(JSON.stringify(h.db),before);
});
test('legacy strings retain line breaks and absent settings never fabricate an identity',()=>{
 const h=fixture({rich:false}),before=JSON.stringify(h.db),p=printHost(h);
 assert.ok(p.print.header().includes('وزارة التربية والتعليم<br>مكتب التربية والتعليم'));
 assert.equal(JSON.stringify(h.db),before);assert.equal(h.db.v12.schoolProfile.printHeaderLayout709,undefined);
 const bare=documents().bare;assert.ok(!bare.includes('<svg'));assert.ok(!bare.includes('وزارة التربية والتعليم'));assert.ok(!bare.includes('alt="شعار المدرسة"'));
 h.db.settings.printHeaderEnabled=false;
 assert.equal(p.print.header(),'');assert.equal(p.print.reportHeader476(),'');assert.ok(!p.finance.voucherHtml(h.receipt).includes('alt="شعار المدرسة"'));
});
test('header values cannot inject markup, styles or unsafe image schemes',()=>{
 const h=fixture();h.db.settings.schoolName='<img src=x onerror="alert(1)">';h.db.settings.schoolLogo='javascript:alert(1)';
 h.db.settings.schoolProfile=h.db.v12.schoolProfile={printHeaderRight:'<script>alert(1)</script>\nوزارة & تعليم',printHeaderLeft:'<iframe src=x>',logo:'javascript:alert(1)',printHeaderLayout709:{version:1,right:[{font:'tahoma;position:fixed',size:999,bold:true}],left:[],below:[]}};
 h.db.settings.printHeaderText='</style><script>bad()</script>';
 const html=printHost(h).print.reportHeader476();
 assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<iframe'));assert.ok(!html.includes('onerror="alert'));assert.ok(!html.includes('position:fixed'));assert.ok(!html.includes('999pt'));assert.ok(!html.includes('src="javascript:'));
 assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('وزارة &amp; تعليم'));
});
test('header style validation rejects unexpected properties and unbounded or coercible values',()=>{
 assert.equal(C.validateHeaderLayout709(layout()).version,1);
 const invalid=[{...layout(),html:'<script>'},{...layout(),version:2},{...layout(),right:Array.from({length:17},()=>({font:'tahoma',size:8,bold:false}))}];
 for(const line of [{font:'tahoma',size:7,bold:false},{font:'tahoma',size:21,bold:false},{font:'tahoma',size:9.5,bold:false},{font:['tahoma'],size:9,bold:false},{font:'tahoma',size:'9',bold:false},{font:'tahoma',size:9,bold:'true'},{font:'tahoma',size:9,bold:false,css:'position:fixed'}])invalid.push({...layout(),right:[line]});
 for(const value of invalid)assert.throws(()=>C.validateHeaderLayout709(value));
});
function guardedChange(){
 const h=fixture({rich:false}),rules=F.nativeRules(),c=rules.context,before=copy(h.db),after=copy(before);
 Object.assign(c,{db:after,currentUser:after.users[0],document:{addEventListener(){}},SchoolWorkspaceCore:{admin:()=>true}});
 vm.runInContext(fs.readFileSync(path.join(raw,'school-settings.js'),'utf8').replace('w.SchoolSettings={show,mount,','w.SchoolSettings={record709:recordSettingsChange,show,mount,'),c,{filename:'school-settings.js'});
 after.settings.schoolProfile.printHeaderLayout709=layout();after.v12.schoolProfile.printHeaderLayout709=layout();
 c.SchoolSettings.record709(after,'profile',before.settings,before.v12.schoolProfile,{},after.v12.schoolProfile);
 return {before,after,rules,validate:(next=after,actor=before.users[0])=>rules.context.SchoolNativeApi337.validate({before:copy(before),after:copy(next),actor:copy(actor),changes:F.D.diff(before,next)})};
}
test('real profile audit and both mirrors pass native guard, preserve old audit, and stay one logical batch',()=>{
 const f=guardedChange(),prior=JSON.stringify(f.before.v12.operationLedger||[]);
 assert.doesNotThrow(()=>f.validate());
 assert.equal(JSON.stringify(f.after.v12.operationLedger.slice(0,-1)),prior);
 const audit=f.after.v12.operationLedger.at(-1);assert.equal(audit.section,'profile');assert.deepEqual(audit.after['schoolProfile.printHeaderLayout709'],layout());
 const B=require('../../Resources/Raw/operation-batch305.js'),changes=F.D.diff(f.before,f.after),batches=B.batches(changes,f.after,1);
 const group=batches.find(group=>group.some(change=>change.path?.[1]==='schoolProfile'));
 assert.ok(group.some(change=>change.path[0]==='settings'));assert.ok(group.some(change=>change.path[0]==='v12'));assert.ok(group.some(change=>change.path[1]==='operationLedger'));
});
test('native profile guard rejects mirror mismatch, unauthorized actors, invalid styles and history rewrites',()=>{
 const f=guardedChange();
 const mismatch=copy(f.after);mismatch.settings.schoolProfile.printHeaderLayout709.right[0].size=13;assert.throws(()=>f.validate(mismatch),/الترويسة|تنسيق/);
 for(const actor of [{id:'TEACHER709',username:'teacher709',role:'teacher',active:true},{id:'MANAGER709',username:'manager709',role:'manager',active:true,branchId:'B1'}])assert.throws(()=>f.validate(f.after,actor));
 const forged=copy(f.after);for(const side of ['settings','v12'])forged[side].schoolProfile.printHeaderLayout709.right[0].font='evil;display:none';assert.throws(()=>f.validate(forged));
 const erased=copy(f.after);erased.v12.operationLedger=[];assert.throws(()=>f.validate(erased));
});
