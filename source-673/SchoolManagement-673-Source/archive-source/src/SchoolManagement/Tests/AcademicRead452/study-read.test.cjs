'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const target=process.env.SCHOOL_STUDY_TYPES_QA_FILE||path.resolve(__dirname,'../../Resources/Raw/study-types250.js');
const source=fs.readFileSync(target,'utf8'),plain=x=>JSON.parse(JSON.stringify(x));
function load(database,extra={}){
 const document={addEventListener(){},getElementById(){return null;}},window={db:database,currentUser:{id:'ADMIN-QA',role:'admin'},SchoolWorkspaceCore:{admin:()=>true},setContent(title,body){window.rendered={title,body};},...extra};
 const context=vm.createContext({window,document,setTimeout(){},console});vm.runInContext(source,context,{filename:target});return window;
}
function legacy(){return {settings:{studyTypes250:[{id:' custom ',name:' مرحلة تجريبية ',minGrade:'7',maxGrade:'9',order:'40'},{id:'off',name:'متوقفة',minGrade:1,maxGrade:2,order:10,active:false}]},classes:[],invoices:[{id:'SYNTHETIC-HISTORY',total:50}],v12:{operationLedger:[]}};}
function freeze(value){if(value&&typeof value==='object'){for(const item of Object.values(value))freeze(item);Object.freeze(value);}return value;}

test('stage reads preserve a raw school while returning the established defaults',()=>{
 const database={classes:[]},before=plain(database),window=load(database),api=window.SchoolStudyTypes250;
 const list=plain(api.list());assert.equal(list.length,6);assert.deepEqual(list.map(x=>x.id),['prep','kg','primary','basic','preparatory','secondary']);
 assert.equal(api.get('primary').name,'ابتدائي');assert.match(api.options('primary'),/value="primary" selected/);assert.equal(api.label({studyTypeId:'primary'}),'ابتدائي');
 api.show();assert.match(window.rendered.body,/المرحلة|أنواع الدراسة|ابتدائي/);assert.deepEqual(database,before);
});
test('legacy stage aliases and returned objects remain detached during all selectors',()=>{
 const database=legacy(),before=plain(database),window=load(database),api=window.SchoolStudyTypes250;
 const rows=plain(api.list(database));assert.deepEqual(rows,[{id:'custom',name:'مرحلة تجريبية',minGrade:7,maxGrade:9,order:40,active:true}]);
 const record=api.get('custom',database);assert.equal(record.name,'مرحلة تجريبية');assert.notStrictEqual(record,database.settings.studyTypes250[0]);record.name='عرض فقط';
 assert.match(api.options('custom',database),/مرحلة تجريبية/);assert.equal(api.label({studyTypeId:'custom'},database),'مرحلة تجريبية');api.show();assert.deepEqual(database,before);
});
test('existing canonical stage rows remain authoritative and frozen data can be read',()=>{
 const database=legacy();database.academicStages292=[{id:'actual',name:'المعتمد',minGrade:'1',maxGrade:'6',order:'3'}];freeze(database);
 const api=load(database).SchoolStudyTypes250;assert.equal(api.list()[0].name,'المعتمد');assert.equal(api.get('actual').minGrade,1);assert.equal(api.get('custom'),undefined);assert.equal(database.academicStages292[0].minGrade,'1');
});
test('stage selectors do not inspect unrelated school records or saved sync baselines',()=>{
 const database=legacy();let reads=0;for(const key of ['invoices','students','grades','_localSync302','_localSyncAck317'])Object.defineProperty(database,key,{enumerable:true,get(){reads++;throw Error('Unexpected read '+key);}});
 const api=load(database).SchoolStudyTypes250;assert.equal(api.list()[0].id,'custom');assert.equal(api.get('custom').maxGrade,9);assert.match(api.options(),/custom/);assert.equal(reads,0);
});
test('explicit stage initialization and legacy save/remove still write the intended database',()=>{
 const database={settings:{},classes:[]},api=load(database).SchoolStudyTypes250;
 api.init(database);assert.equal(database.academicStages292.length,6);assert.strictEqual(database.academicStages292,database.settings.studyTypes250);
 const saved=api.save({name:'مرحلة جديدة',minGrade:4,maxGrade:5,order:45},database);assert(database.academicStages292.includes(saved));
 assert.equal(api.remove(saved.id,database),true);assert(!database.academicStages292.some(x=>x.id===saved.id));assert.strictEqual(database.academicStages292,database.settings.studyTypes250);
});
test('explicit save/archive forwarding keeps the live database and actor identities',()=>{
 const database=legacy(),calls=[],core={saveStage(...args){calls.push(['save',...args]);return 'saved';},archiveStage(...args){calls.push(['archive',...args]);return 'archived';}},window=load(database,{SchoolAcademicStructure292Core:core}),api=window.SchoolStudyTypes250,input={id:'custom',name:'تعديل صريح',minGrade:7,maxGrade:9};
 assert.equal(api.save(input,database),'saved');assert.equal(api.remove('custom',database),'archived');
 for(const call of calls){assert.strictEqual(call[1],database);assert.strictEqual(call[2],window.currentUser);}assert.strictEqual(calls[0][3],input);assert.equal(calls[1][3],'custom');
});
