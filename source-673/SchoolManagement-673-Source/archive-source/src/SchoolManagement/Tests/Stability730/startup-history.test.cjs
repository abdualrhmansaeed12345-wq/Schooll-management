'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {host}=require('../LazyRecords725/records-host.cjs');
const index=fs.readFileSync(path.resolve(__dirname,'../../Resources/Raw/index.html'),'utf8');
function exact(start,end){const first=index.indexOf(start),last=index.indexOf(end,first);assert(first>=0&&last>first,'The actual startup migration is required');return index.slice(first,last);}
const production=[
 exact('function schoolLegacyHasId326(','function schoolUpgradeV3('),
 exact('function schoolUpgradeV4(','function schoolV4TermCode('),
 exact('function schoolV4EnsureTermState(','function schoolV4TermState('),
 exact('function schoolV4Clamp(','gradeTotal=function(')
].join('\n');
const stamp='2026-12-06T00:00:00.000Z';
function harness({paged=false,demo=false}={}){
 const h=host(0),w=h.root;h.load('record-ids302.js');
 Object.assign(w,{__schoolNativeHost:true,__workspaceDemo:demo,SCHOOL_V4_VERSION:'synthetic-startup730',
  n:value=>Number.isFinite(Number(value))?Number(value):0,nowIso:()=>stamp,
  getById:(rows,id)=>rows.find(row=>String(row.id)===String(id)),schoolV3YearId:()=> 'Y724',
  nextId:rows=>w.SchoolRecordIds302.next(rows),schoolV3DefaultPermissions:()=> 'dashboard'});
 const students=Array.from({length:64},(_,i)=>({id:'S724-'+String(i).padStart(3,'0'),classId:'C724'}));
 Object.assign(h.database,{settings:{schoolCode:'SCH-ABCDEFGH',academicYearId:'Y724'},students,grades:[],monthlyAssessments:[],termStates:[],classSubjects:[],staff:[],v12:{}});
 w.db=h.database;
 if(paged){
  // Same ordinary historical fields as the real first-download fixture. The
  // native boundary alone is synthetic; record COW and migration are production.
  const parts=[],count=512;
  for(let first=0;first<count;first+=128){
   const rows=Array.from({length:128},(_,offset)=>{const i=first+offset;return {id:'M725-'+(Math.imul(i,2654435761)>>>0).toString(16).padStart(8,'0'),studentId:students[i%64].id,yearId:'Y724',subjectId:'SUB725-'+i%13,month:i%9+1,score:i%21,historicalDetails:String.fromCharCode(65+i%26).repeat(3200)};});
   const json=JSON.stringify(rows),sha=h.sha(json);parts.push(sha);h.pages.set(sha,json);
  }
  for(const field of ['grades','monthlyAssessments'])w.db[field]=w.SchoolLazyRecords725.fromMarker({$schoolLazyArray725:1,count,parts});
 }
 w.db._localSync302={schoolId:'SCH-ABCDEFGH',endpoint:'https://synthetic.invalid/api/sync',revision:17,signature:'original-signed-base',baseDatabase:w.SchoolLazyMedia723.cloneJson(w.db),changes:[]};
 w.db._localSyncAck317={version:1,operations:[{operationId:'ORIGINAL-PENDING',status:'Pending',payload:{before:'original'}}],groups:[{id:'ORIGINAL-GROUP',completed:false}]};
 vm.runInContext(production,h.context,{filename:'index.html:schoolUpgradeV4'});
 return {...h,upgrade:()=>w.schoolUpgradeV4()};
}

for(const [name,link] of [
 ['registered school',d=>d.v12.tenant={registered:true}],
 ['positive server revision',d=>d.v12.tenant={revision:17}],
 ['historical string revision',d=>d.v12.tenant={revision:'17'}],
 ['scoped bootstrap',d=>d.v12.scopedBootstrap=true],
 ['scoped device',d=>d.settings.isScopedDevice=true],
 ['portal device',d=>d.settings.portalScoped=true]
])test('startup preserves exact paged historical rows without reading them: '+name,()=>{
 const h=harness({paged:true}),w=h.root,d=w.db;link(d);
 const media=w.SchoolLazyMedia723,records=w.SchoolLazyRecords725,rows={grades:d.grades,monthlyAssessments:d.monthlyAssessments};
 const before=media.stringify({grades:d.grades,monthlyAssessments:d.monthlyAssessments,baseline:d._localSync302,outbox:d._localSyncAck317});
 const storedPages=[...h.pages];
 h.upgrade();h.upgrade(); // These calls both occur in the current production document.
 assert.equal(h.counts.pages,0,'Opening an authoritative school must not scan or copy its historical pages');
 assert.equal(h.counts.bodies,0);
 for(const field of ['grades','monthlyAssessments']){
  assert.equal(d[field],rows[field]);assert.equal(d[field].length,512);
  assert.equal(records.state(d[field]).dirtyPages.length,0,'No historical page may become an unsaved migration');
 }
 assert.equal(media.stringify({grades:d.grades,monthlyAssessments:d.monthlyAssessments,baseline:d._localSync302,outbox:d._localSyncAck317}),before,'Live history, signed baseline and pending originals must remain exact');
 assert.deepEqual([...h.pages],storedPages);
 assert.equal(d.settings.monitoringMax,5);assert.equal(d.settings.term1Max,50);assert.equal(d.settings.dataModeChosen,true);
 assert.equal(d.settings.demoSeedVersionV4,1);assert.equal(d.settings.appVersion,'synthetic-startup730');assert.equal(d.version,4);
 assert.deepEqual(Array.from(d.termStates,row=>[row.yearId,row.term,row.status]),[['Y724','الفصل الأول','open'],['Y724','الفصل الثاني','open']],'Keep the existing small UI and term defaults');
});

for(const demo of [false,true])test('legacy row migration remains exact for '+(demo?'demo':'unlinked local')+' schools',()=>{
 const h=harness({demo}),d=h.root.db;
 // Demo selection retains the existing legacy path even with a copied tenant.
 if(demo)d.v12.tenant={registered:true,revision:17};
 d.grades=[{id:'LEGACY-GRADE',studentId:'S724-000',homework:2,attendanceScore:3,monthlyTest:19,termExam:4}];
 d.monthlyAssessments=[{id:'LEGACY-MONTH',studentId:'S724-000',createdAt:'2020-01-02T03:04:05.000Z'},
  {id:'EXISTING-IDS',studentId:'S724-001',yearId:'ORIGINAL-YEAR',classId:'ORIGINAL-CLASS',updatedAt:'ORIGINAL-TIME',score:0}];
 const originals=JSON.stringify({baseline:d._localSync302,outbox:d._localSyncAck317});h.upgrade();
 assert.deepEqual(d.grades,[{id:'LEGACY-GRADE',studentId:'S724-000',homework:2,attendanceScore:3,monthlyTest:10,termExam:4,yearId:'Y724',classId:'C724',monitoring:5,total:24,max:50}]);
 assert.deepEqual(d.monthlyAssessments,[{id:'LEGACY-MONTH',studentId:'S724-000',createdAt:'2020-01-02T03:04:05.000Z',yearId:'Y724',classId:'C724',updatedAt:'2020-01-02T03:04:05.000Z'},
  {id:'EXISTING-IDS',studentId:'S724-001',yearId:'ORIGINAL-YEAR',classId:'ORIGINAL-CLASS',updatedAt:'ORIGINAL-TIME',score:0}]);
 assert.equal(JSON.stringify({baseline:d._localSync302,outbox:d._localSyncAck317}),originals);
});

test('already recorded grade rows keep every original field on the legacy migration path',()=>{
 const h=harness(),d=h.root.db;
 const flags=[{total:0},{assessment:0},{assessmentOverride:0},{examStatus:''},{workflowVersion326:1},{approved:true},{published:true},{locked:true},{imported:true}];
 for(const field of ['grades','monthlyAssessments'])d[field]=flags.map((flag,i)=>({id:field+'-'+i,studentId:'S724-000',monthlyTest:19,original:{score:0},...flag}));
 const before=JSON.stringify({grades:d.grades,monthlyAssessments:d.monthlyAssessments,baseline:d._localSync302,outbox:d._localSyncAck317});
 h.upgrade();assert.equal(JSON.stringify({grades:d.grades,monthlyAssessments:d.monthlyAssessments,baseline:d._localSync302,outbox:d._localSyncAck317}),before);
});
