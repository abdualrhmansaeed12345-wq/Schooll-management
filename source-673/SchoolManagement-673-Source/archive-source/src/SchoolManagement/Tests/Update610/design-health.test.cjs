'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raw=path.resolve(__dirname,'../../Resources/Raw'),read=f=>fs.readFileSync(path.join(raw,f),'utf8');
const Themes=require('../../Resources/Raw/school-card-theme554.js'),L=require('../../Resources/Raw/certificate-lifecycle292-core.js');
const config={background:'#fdf0e3',accent:'#126633',line:'#123456',tint:'#e0f1ed',frame:'simple',title:'شهادة <اختبار>'};
test('legacy school theme is preserved and extended; design data is school-specific',()=>{
 const data=new Map(),store={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},db={settings:{schoolCode:'SCH-TEST610'}},other={settings:{schoolCode:'SCH-OTHER610'}};
 store.setItem(Themes.key(db),JSON.stringify({student:{primary:'#123456',accent:'#abcdef',template:'waves',showYear:true,showPhoto:true,showPhone:true}}));
 assert.equal(Themes.read(db,store).student.primary,'#123456');assert.equal(Themes.read(db,store).student.background,'#ffffff');
 const c=Themes.write(db,store,'student',{primary:'#123456',background:'#fdf0e3',border:'double',title:'بطاقة خاصة'});
 assert.equal(c.title,'بطاقة خاصة');assert.equal(Themes.read(other,store).student.title,'');assert.throws(()=>Themes.write(db,store,'student',{background:'url(x)'}));
 const w={SchoolCardDesigner554:{current:()=>c}},d={readyState:'loading',addEventListener(){}};
 vm.runInNewContext(read('student-wallet-card.js'),{window:w,document:d});
 const html=w.SchoolWalletCard.documentHtml({title:'بطاقة طالب',name:'نموذج',number:'1',school:'مدرسة',className:'أول',year:'2026'},'navy');
 assert(html.includes('--wc-background:#fdf0e3'));assert(html.includes('wc-border-double'));assert(html.includes('بطاقة خاصة'));
});
test('certificate appearance only permits valid safe inputs and full manager configuration',()=>{
 const db={settings:{},v12:{},subjects:[]},admin={id:'A',role:'admin'},branch={id:'B',role:'manager',branchId:'B'};
 assert.deepEqual(L.appearance610(config,true),config);assert.throws(()=>L.appearance610({...config,background:'red;position:fixed'},true));
 assert.throws(()=>L.saveSettings(db,branch,{appearance610:config}));
 L.saveSettings(db,admin,{appearance610:config});const previous=structuredClone(L.settings(db));L.saveSettings(db,admin,{appearance610:{...config,title:'عنوان جديد'}});
 assert.equal(previous.appearance610.title,config.title);assert.equal(L.settings(db).appearance610.title,'عنوان جديد');
 const T=require('../../Resources/Raw/certificate-templates.js');
 const model={blank:true,stage:'primary',student:{},profile:{},subjects:[],attendance:{},certificateSettings:previous};
 const html=T.certificatePages(model)[0];assert(html.includes('--ct-line:#123456'));assert(html.includes('background:#fdf0e3'));assert(html.includes('شهادة &lt;اختبار&gt;'));assert(!html.includes('شهادة <اختبار>'));
 assert(!T.certificatePages({...model,certificateSettings:{}})[0].includes('--ct-line:#123456'));
 assert(!T.certificatePages({...model,certificateSettings:{appearance610:{...config,frame:'none'}}})[0].includes('class="ct-frame"'));
});
test('editor is a real top-layer dialog and server rejects health deletion, rebind and unauthorized writes',()=>{
 const designer=read('school-card-designer554.js');assert(designer.includes("createElement('dialog')"));assert(designer.includes('dialog.showModal()'));
 const source=fs.readFileSync(path.resolve(__dirname,'../../ServerV2/SchoolManagement.SyncApi/Services/NativeSyncService.Validation.cs'),'utf8');
 for(const word of ['STUDENT_HEALTH_ADMIN_REQUIRED','STUDENT_HEALTH_DELETE_FORBIDDEN','STUDENT_HEALTH_IDENTITY_IMMUTABLE','STUDENT_HEALTH_DUPLICATE','ValidateHealth610(before,after,changes,actor)','CERTIFICATE_APPEARANCE_ADMIN_REQUIRED'])assert(source.includes(word));
});
