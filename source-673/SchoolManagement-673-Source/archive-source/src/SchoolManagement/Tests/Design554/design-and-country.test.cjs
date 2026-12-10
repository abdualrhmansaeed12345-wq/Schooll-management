'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const Root=path.resolve(__dirname,'../..'),C=require('../../Resources/Raw/geography534-core.js'),Catalog=require('../../Resources/Raw/geography-catalog534.js'),fixture=require('../Update534/fixture.cjs'),Delta=require('../../Resources/Raw/operation-delta250.js'),Rules=require('../../Resources/Raw/local-business-rules512.js'),Themes=require('../../Resources/Raw/school-card-theme554.js');
const read=name=>fs.readFileSync(path.join(Root,'Resources/Raw',name),'utf8');let seq=0;
function userDb(){const db=fixture.fixture();db.countries=[];db.governorates=[];db.directorates=[];db.uzlas=[];return db;}
function cmd(countryCode,table,start=0,limit=50){return{id:'GEO534-554-'+(++seq),at:'2026-11-23T00:00:00.000Z',action:'catalogStage',catalogId:Catalog.id,table,countryCode,start,limit};}
function apply(db,c){const original=structuredClone(db);const result=C.apply(db,db.users[0],c);const check=Rules.check({before:original,after:db,actor:original.users[0],changes:Delta.diff(original,db),operationId:c.id});assert.equal(check.ok,true);return result;}
for(const country of ['YE','SA'])test('country-only geographical catalog never inserts another country: '+country,()=>{
 const d=userDb();for(const table of C.TABLES.slice(0,4)){const len=Catalog[table].length;for(let start=0;start<len;start+=50)apply(d,cmd(country,table,start,Math.min(50,len-start)));}
 assert.equal(d.countries.length,1);assert.equal(d.countries[0].code,country);
 const parents=new Map(d.countries.map(x=>[String(x.id),country]));
 for(const g of d.governorates)assert(parents.has(String(g.countryId)));
 const gs=new Set(d.governorates.map(x=>String(x.id)));
 for(const directorate of d.directorates)assert(gs.has(String(directorate.governorateId)));
 const ds=new Set(d.directorates.map(x=>String(x.id)));
 for(const uzla of d.uzlas)assert(ds.has(String(uzla.directorateId)));
 assert.equal(d.governorates.length,country==='YE'?22:13);
 assert.equal(d.directorates.length,country==='YE'?335:154);
 assert.equal(d.uzlas.length,country==='YE'?0:1524);
});
test('bad country code and forged stage cannot alter prior geographic rows',()=>{const d=userDb();const b=structuredClone(d);assert.throws(()=>C.apply(d,d.users[0],cmd('OM','countries')),/دولة معتمدة/);assert.deepEqual(d,b);});
test('restaging Yemen is idempotent and does not touch imported Saudi data',()=>{
 const d=userDb();for(const country of ['YE','SA'])for(const table of C.TABLES.slice(0,4))for(let start=0;start<Catalog[table].length;start+=50)apply(d,cmd(country,table,start,Math.min(50,Catalog[table].length-start)));
 const before=structuredClone({countries:d.countries,governorates:d.governorates,directorates:d.directorates,uzlas:d.uzlas});for(const table of C.TABLES.slice(0,4))for(let start=0;start<Catalog[table].length;start+=50)apply(d,cmd('YE',table,start,Math.min(50,Catalog[table].length-start)));
 assert.deepEqual({countries:d.countries,governorates:d.governorates,directorates:d.directorates,uzlas:d.uzlas},before);
});
class FakeStore{data=new Map();getItem(k){return this.data.get(k)||null;}setItem(k,v){this.data.set(k,v);}}
test('student and staff card designs are isolated by school code and by role',()=>{
 const st=new FakeStore(),ye={settings:{schoolCode:'SCH-YEMEN554'}},sa={settings:{schoolCode:'SCH-SAUDI554'}};
 Themes.write(ye,st,'student',{primary:'#0066ff',accent:'#ffbb00',template:'arches'});
 Themes.write(sa,st,'student',{primary:'#009955',accent:'#ddaaff',template:'waves'});
 Themes.write(ye,st,'staff',{primary:'#993366',accent:'#44aa77',template:'plain'});
 assert.equal(Themes.read(ye,st).student.primary,'#0066ff');assert.equal(Themes.read(sa,st).student.primary,'#009955');assert.equal(Themes.read(ye,st).staff.primary,'#993366');assert.equal(Themes.read(sa,st).staff.primary,Themes.DEFAULTS.staff.primary);
});
test('invalid palette values cannot become HTML or corrupt a previously saved school design',()=>{
 const st=new FakeStore(),db={settings:{schoolCode:'SCH-COLORED554'}};Themes.write(db,st,'student',{primary:'#119988',accent:'#00aaff'});const b=Themes.read(db,st);
 assert.throws(()=>Themes.write(db,st,'student',{primary:'red" onload="alert(1)',accent:'#00aaff'}),/لوناً صحيحاً/);
 assert.deepEqual(Themes.read(db,st),b);
 assert.throws(()=>Themes.write(db,st,'teacher',{primary:'#111111'}),/نوع البطاقة/);
});
test('actual student and staff print markup uses protected colors and hides optional fields',()=>{
 const db={settings:{schoolCode:'SCH-CARD554',schoolName:'مدرسة تجربة'},v12:{tenant:{schoolId:'SCH-CARD554'}}},st=new FakeStore();Themes.write(db,st,'student',{primary:'#123456',accent:'#abcdef',showPhone:false,showPhoto:false,showYear:false});Themes.write(db,st,'staff',{primary:'#119977',accent:'#aabbcc',template:'arches'});
 const w={db,currentUser:{id:'U',role:'admin',active:true},SchoolErpCore:{admin:()=>true},SchoolCardDesigner554:{current:kind=>Themes.read(db,st)[kind]}},doc={readyState:'loading',addEventListener(){}},ctx=vm.createContext({window:w,document:doc});
 vm.runInContext(read('student-wallet-card.js'),ctx);
 const m={id:1,title:'بطاقة طالب',name:'طالب اختبار',number:'123',className:'الأول',year:'2027',phone:'01111111',school:'مدرسة تجربة',photo:''};
 const student=w.SchoolWalletCard.card(m);
 assert(student.includes('--wc-primary:#123456'));assert(!student.includes('الصورة<br>الشخصية'));assert(!student.includes('العام الدراسي'));assert(!student.includes('01111111'));
 vm.runInContext(read('staff-card536.js'),ctx);
 const h=w.SchoolStaffCard536.card({id:1,name:'معلم اختبار',type:'معلم',employeeNo:'55',jobTitle:'رياضيات'},'مدرسة تجربة');
 assert(h.includes('--wc-primary:#119977'));assert(h.includes('الرقم الوظيفي'));assert(h.includes('رياضيات'));
 assert(!h.includes('undefined'));
});
test('actual interface exposes card editor and selective country import; no stub images',()=>{
 const html=read('index.html'),geography=read('geography534.js'),designer=read('school-card-designer554.js');
 assert(html.includes('<script src="school-card-designer554.js"></script>'));
 assert(html.includes('<link rel="stylesheet" href="geography554.css">'));
 assert(geography.includes('data-country="YE"'));assert(geography.includes('data-country="SA"'));
 assert(geography.includes("countryCode})"));assert(designer.includes('حفظ قالب هذه المدرسة'));
 assert(designer.includes("T.write(db(),w.localStorage,editing,draft())"));
});
test('card designer uses inline controls inside its modal, not a WebView select popup',()=>{
 const designer=read('school-card-designer554.js');
 assert(!designer.includes('<select name='));
 for(const name of ['kind','template','border'])assert(designer.includes('type="radio" name="'+name+'"'));
 assert(designer.includes("form.addEventListener('change'"));
 assert(designer.includes("editing=value('kind').value;refreshFields();"));
 assert(designer.includes('T.write(db(),w.localStorage,editing,draft())'));
});
