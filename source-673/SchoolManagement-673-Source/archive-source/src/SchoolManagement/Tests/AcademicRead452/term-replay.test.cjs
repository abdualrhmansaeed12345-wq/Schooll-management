'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../..'),raw=path.join(root,'Resources/Raw');
const {database,days}=require('../Regression452/Timetable/fixtures.cjs');
const {harness448,packet448,validate448,copy}=require('../SyncPeriods448/ui-periods-harness.cjs');
const serialize=value=>JSON.stringify(value);
async function calendar(kind='empty',repeat=false){
 const before=database({count:6,start:'08:00'});before.timetable=[];before.terms=[];before.termStates=[];
 before.v12.academicStructureAudit292=[];before.v12.operationLedger=[];
 if(kind!=='empty'&&kind!=='dirty'){
  before.terms=[{id:'RAW-TERM-1',name:'Legacy first term',order:1,custom:'keep-first'},{id:'RAW-TERM-2',name:'Legacy second term',order:2,custom:'keep-second'}];
  if(kind!=='unscoped')before.terms.forEach(row=>row.yearId=before.settings.academicYearId);
  Object.assign(before.settings,{term1Start:'2026-09-01',term1End:'2026-12-31',term2Start:'2027-01-01',term2End:'2027-06-30'});
  if(kind==='complete')before.terms.forEach(row=>Object.assign(row,{academicYearId:row.yearId,start:before.settings['term'+row.order+'Start'],end:before.settings['term'+row.order+'End'],status:'open',active:true}));
 }
 const baseline=serialize(before),h=harness448({database:before,weekDays:days,values:{dayStart:'08:00',lessonsPerDay:6,weeklyPeriods:30,lessonMinutes:40,breakAfter:3,breakMinutes:20}});
 if(kind==='dirty')h.ctx.SchoolAcademicStructure292Core.init(h.db);
 const localBefore=serialize(h.db);
 for(const field of Object.values(h.fields)){field.addEventListener=()=>{};field.dataset={};}
 for(const name of ['study-types250.js','class-study-types250.js','academic-structure292.js'])vm.runInContext(fs.readFileSync(path.join(raw,name),'utf8'),h.ctx,{filename:name});
 h.ctx.SchoolClassStudyTypes250.install();h.ctx.SchoolAcademicStructure292.install();
 assert.equal(serialize(h.db),localBefore,'academic installers preserve the existing local snapshot');
 const body={append(node){this.control=node;},innerHTML:'',querySelector:()=>null};
 h.ctx.document.createElement=()=>({addEventListener(){},dataset:{},innerHTML:'',querySelector:selector=>selector==='[data-cfg-body]'?body:null});
 h.ctx.SchoolSettings.mount({append(){}},'calendar');
 assert(body.control.innerHTML.includes('data-term-controls502'));
 assert(body.innerHTML.includes('cfg_term1Start')&&body.innerHTML.includes('cfg_dayStart'));
 assert.equal(serialize(h.db),localBefore,'calendar rendering preserves the existing local snapshot');
 let result=await h.save();assert.equal(result.error,null);assert.equal(result.saveCount,1);
 if(repeat){h.fields.cfg_term1End.value='2026-12-20';h.fields.cfg_term2Start.value='2027-01-10';result=await h.save();assert.equal(result.error,null);assert.equal(result.saveCount,2);}
 assert.equal(serialize(before),baseline,'the saved server baseline must remain unchanged');
 const packet=packet448(h.ctx,before,result.after,'ACADEMIC-READ-'+kind+(repeat?'-REPEAT':''));
 const audits=packet.after.v12.academicStructureAudit292.filter(row=>row.entity==='terms');
 return {h,before,packet,audits};
}
function accepted(f){const original=serialize(f.packet),result=validate448(f.h.ctx,f.packet);assert.equal(result.accepted,true,result.error);assert.equal(serialize(f.packet),original);assert(Array.isArray(result.result.canonicalChanges350));}
function rejected(f){const original=serialize(f.packet),result=validate448(f.h.ctx,f.packet);assert.equal(result.accepted,false,'forged or unscoped input must remain rejected');assert.match(result.error,/تدقيق الفصل|هوية السنة/);assert.equal(serialize(f.packet),original);}
function replaceBefore(f,audit,value){audit.before=copy(value);const ledger=f.packet.after.v12.operationLedger.find(row=>row.id===audit.id);assert(ledger);ledger.before=copy(value);f.packet.changes=copy(f.h.ctx.SchoolDelta250.diff(f.packet.before,f.packet.after));}
test('raw startup and calendar save do not generate academic definition migrations',async()=>{
 const f=await calendar();assert(!f.packet.changes.some(c=>['classes','classSubjects','gradeLevels292','academicStages292'].includes(c.path[0])));accepted(f);
});
test('complete terms explicitly linked to their year retain valid replay',async()=>{accepted(await calendar('complete'));});
test('legacy terms linked to their year use each exact original raw audit preimage',async()=>{
 const f=await calendar('legacy');for(const row of f.before.terms)assert.deepEqual(f.audits.find(a=>a.recordId===row.id).before,row);accepted(f);
});
test('repeated audits of each term follow its immediately preceding accepted change',async()=>{
 const f=await calendar('legacy',true);assert.equal(f.audits.length,4);for(const id of f.before.terms.map(t=>t.id)){const a=f.audits.filter(x=>x.recordId===id);assert.equal(a.length,2);assert.deepEqual(a[1].before,a[0].after);}accepted(f);
});
test('tampered first raw preimage fails even when the ledger mirror matches it',async()=>{
 const f=await calendar('legacy');replaceBefore(f,f.audits[0],{...f.audits[0].before,custom:'forged-before'});rejected(f);
});
test('repeated audit cannot replace its immediate preimage with the older raw row',async()=>{
 const f=await calendar('legacy',true),audit=f.audits[2];replaceBefore(f,audit,f.before.terms.find(t=>t.id===audit.recordId));rejected(f);
});
test('a legacy term without an explicit year identity remains rejected and unchanged',async()=>{rejected(await calendar('unscoped'));});
test('previously persisted academic migration changes remain pending in the submitted delta',async()=>{
 const f=await calendar('dirty');assert(f.packet.changes.some(c=>c.path[0]==='academicStages292'));assert(f.packet.changes.some(c=>c.path[0]==='gradeLevels292'));assert(!Object.hasOwn(f.before,'academicStages292')||!f.before.academicStages292.length);assert.deepEqual(f.packet.before,f.before);
});
