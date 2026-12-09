'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,document,printHost}=require('./fixture.cjs');
for(const mode of ['monthly','term-final','year'])test(mode+' keeps its own school header, grade layout and one footer through native decoration',()=>{
 const h=fixture(),before=JSON.stringify(h.db),html=document(h,mode),print=printHost(h);
 assert.equal(print.decorate(html),html);
 assert.equal(print.decorate(print.decorate(html)),html,'native print may decorate twice');
 for(const value of [h.db.settings.schoolName,'وزارة التربية والتعليم','قسم المتابعة والتقييم',h.db.settings.printHeaderText,h.db.settings.printFooterText])assert.ok(html.includes(value));
 assert.equal(html.split(h.db.settings.printFooterText).length-1,1);
 assert.ok(!html.includes('data-school-report-design471'));
 assert.equal(JSON.stringify(h.db),before,'printing must not mutate grades or school settings');
});
test('official header honors settings, escapes text and never invents a logo or school identity',()=>{
 const h=fixture();h.db.settings.schoolName='مدرسة <اختبار>';
 h.db.settings.schoolProfile=h.db.v12.schoolProfile={name:'مدرسة <اختبار>',printHeaderRight:'ترويسة <رسمية>\nالسطر الثاني',logo:'javascript:alert(1)'};
 let html=document(h);assert.ok(html.includes('مدرسة &lt;اختبار&gt;'));assert.ok(html.includes('ترويسة &lt;رسمية&gt;<br>السطر الثاني'));assert.ok(!html.includes('<img'));
 h.db.settings.printHeaderEnabled=false;h.db.settings.printFooterEnabled=false;
 html=document(h);assert.ok(!html.includes('class="identity-grid"'));assert.ok(!html.includes(h.db.settings.printFooterText));assert.ok(html.includes('سجل درجات المتابعة الشهرية'));
});
test('small and long curricula retain every displayed subject and the six existing monthly columns',()=>{
 for(const count of [1,6,12,21,30]){
  const h=fixture(count),html=document(h);
  assert.equal((html.match(/class="subject619"/g)||[]).length,count);
  const headings=[...html.matchAll(/<th>([^<]+)<\/th>/g)].map(m=>m[1]);
  assert.deepEqual(headings,['المادة','الدرجة','الدرجة العظمى','النسبة المئوية','التقدير','الاعتماد']);
  assert.ok(html.includes('text-align:center;vertical-align:middle'));
 }
});
