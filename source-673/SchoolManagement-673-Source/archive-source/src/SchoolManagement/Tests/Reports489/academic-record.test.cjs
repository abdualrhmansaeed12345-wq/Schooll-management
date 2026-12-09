'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.SCHOOL489_SOURCE_ROOT||path.resolve(__dirname,'../..'),C=require(path.join(root,'Resources/Raw/academic-history292-core.js'));
const copy=x=>JSON.parse(JSON.stringify(x));
function fixture(){const row={subjectName:'رياضيات <اختبار>',coursework:17,courseworkMaximum:20,exam:70,examMaximum:80,final:87,maximum:100,rating:'جيد جداً',result:'ناجح',resultCode:'passed',notes:'ملاحظة التقييم الداخلية'};
const group=(id,score)=>({gradeName:'الصف الأول',sectionName:'أ',schoolName:'مدرسة اختبار',branchName:'الرئيسي',annualResult:'ناجح',annualResultCode:'passed',terms:[{key:'term1',label:'الفصل الأول',state:'approved',stateLabel:'معتمد',rows:[{...row,final:score}]}]});
return{student:{id:'S1',fullName:'طالب اختبار'},canView:true,stats:{years:2,terms:2,subjects:2},terms:[{key:'term1',label:'الفصل الأول'}],years:[{key:'Y1',name:'سنة سابقة',classes:[group('Y1',81)]},{key:'Y2',name:'سنة حالية',classes:[group('Y2',87)]}]};}
test('default printed record shows final grade only and preserves all underlying assessment values',()=>{
 const m=fixture(),before=copy(m),html=C.documentHtml({settings:{schoolName:'مدرسة اختبار'}},m);assert.match(html,/<td class="ah292-grade">87<\/td>/);assert.doesNotMatch(html,/<th>أعمال السنة<\/th>|<th>الاختبارات<\/th>|ملاحظة التقييم الداخلية|17 \/ 20|70 \/ 80|87 \/ 100/);assert.deepEqual(m,before);
});
test('explicit assessment-details choice retains the existing detailed report',()=>{
 const html=C.documentHtml({},fixture(),{includeAssessmentDetails:true});assert.match(html,/<th>أعمال السنة \(20\)<\/th>/);assert.match(html,/<td class="ah292-grade">17<\/td>/);assert.match(html,/<td class="ah292-grade">70<\/td>/);assert.match(html,/<td class="ah292-grade">87<\/td>/);assert.match(html,/ملاحظة التقييم الداخلية/);
});
test('year filters and HTML escaping are preserved in final-only printing',()=>{
 const html=C.documentHtml({},fixture(),{yearKey:'Y1',termKey:'term1'});assert.match(html,/>81<\/td>/);assert.doesNotMatch(html,/>87<\/td>|سنة حالية/);assert.match(html,/رياضيات &lt;اختبار&gt;/);assert.doesNotMatch(html,/<اختبار>/);
});
test('unrecorded results stay blank instead of becoming zero',()=>{
 const m=fixture();m.years[1].classes[0].terms[0].rows[0].final=null;const html=C.documentHtml({},m,{yearKey:'Y2'});assert.match(html,/<td class="ah292-grade">—<\/td>/);assert.doesNotMatch(html,/<td class="ah292-grade">0<\/td>/);
});
test('screen retains assessment details while print details are opt-in',()=>{
 const html=C.render(fixture());assert.match(html,/data-ah292-print-details/);assert.doesNotMatch(html,/data-ah292-print-details[^>]*checked/);assert.match(html,/أعمال السنة/);assert.match(html,/<td class="ah292-grade">17<\/td>/);
});
test('print controller forwards only the checkbox choice without changing stored settings',()=>{
 const source=fs.readFileSync(path.join(root,'Resources/Raw/academic-history292.js'),'utf8'),db={settings:{assessmentPolicy:{termAssessment:{max:20}}}},before=copy(db);let passed=null,printed=0;const window={db,currentUser:{id:'A',role:'admin'},SchoolAcademicHistory292Core:{build:()=>fixture(),documentHtml:(_,model,filters)=>{passed=filters;return'HTML';}},SchoolPrint:{html(){printed++;}}},document={addEventListener(){}};vm.runInNewContext(source,{window,document});const host=checked=>({querySelector(selector){return selector==='[data-ah292-print-details]'?{checked}:{value:'all'};}});
 window.SchoolAcademicHistory292.print('S1','all',host(false));assert.equal(passed.includeAssessmentDetails,false);window.SchoolAcademicHistory292.print('S1','all',host(true));assert.equal(passed.includeAssessmentDetails,true);assert.equal(printed,2);assert.deepEqual(db,before);
});
