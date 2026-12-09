'use strict';
// Synthetic-only pipe oracle: production JS creates packets; the C# caller
// applies them to real SQLite and returns its actual receipt for confirmation.
const readline=require('node:readline'),vm=require('node:vm');
const {host,background}=require('../LazyRecords725/records-host.cjs');
let h=null,api=null,baseline=null,schoolId='',endpoint='',revision=0,signature='',lastPack=null;
const realm=value=>vm.runInContext('JSON.parse('+JSON.stringify(JSON.stringify(value))+')',h.context);
function decode(packet){return JSON.parse(Buffer.from(packet.payload.replace(/^(PARTS403|LAZY723):/,''),'base64').toString('utf8'));}
async function run(input){
 if(input.action==='packPlain'){const sample=host(1);return {database:sample.root.SchoolLocalBaseline428.pack(input.database)};}
 if(input.action==='init'){
  if(api)api.stop();h=host(1);h.pages.clear();h.bodies.clear();for(const [hash,text]of Object.entries(input.pages))h.pages.set(hash,text);
  h.root.__schoolUiGeneration313=input.generation;const L=h.root.SchoolLazyMedia723,B=h.root.SchoolLocalBaseline428;
  h.database=B.restore(L.hydrate(realm(input.database)));baseline=h.database._localSync302.baseDatabase;
  ({schoolId,endpoint,revision,signature}=h.database._localSync302);
  const bg=background(h);api=bg.api;const BaseWorker=h.root.Worker;
  h.root.Worker=class extends BaseWorker{constructor(url){super(url);const B=this.context.SchoolLocalBaseline428,pack=B.pack;B.pack=function(...args){const before=h.counts.pages,result=pack.apply(this,args);lastPack={full:!!result._localSync302?.baseDatabase,reads:h.counts.pages-before};return result;};}};
  h.root.__schoolLocalPartsReceipt403=input.seed.receipt;
  const accepted=await api.seedStartup447({...input.seed,documentGeneration447:input.generation},{enabled:true,streamJournal408:true,schoolId,isDemo:false,receipt:input.seed.receipt,documentGeneration447:input.generation,journalMedia648:true,journalPayload650:true});
  return {ok:accepted===true,fullOrigin:!!api.nativeBaseline725(),rows:h.database.monthlyAssessments.length,liveScore:h.database.monthlyAssessments[0].score,baseScore:baseline.monthlyAssessments[0].score};
 }
 if(input.action==='packet'){
  if(input.stop)api.stop();if(input.edit){h.database.students[0].name=input.edit.name;h.database.monthlyAssessments[0].score=input.edit.score;}
  if(input.rebase){baseline=h.root.SchoolLazyMedia723.cloneJson(h.root.SchoolLocalBaseline428.view(h.database));revision++;signature=h.root.signatureCore(baseline,true,true,true,false,true,false,true);h.database._localSync302={...h.database._localSync302,baseDatabase:baseline,revision,signature};}
  const packet=await api.packet370({database:h.database,schoolId,endpoint,known:{database:baseline,revision,signature}},()=>true);
  const data=decode(packet);return {payload:packet.payload,candidateId:packet.localParts403.candidateId,kind:packet.localParts403.kind,pack:lastPack,revision,signature,
   requestId:data.requestId,baseSha:data.baseSha,schoolId:data.schoolId,isDemo:data.isDemo};
 }
 if(input.action==='confirm'){h.root.__schoolLocalPartsReceipt403=input.receipt;return {ok:await api.confirmLocalParts403(input.candidateId,input.receipt),fullOrigin:!!api.nativeBaseline725()};}
 if(input.action==='inspect'){
  const db=h.root.SchoolLocalBaseline428.restore(h.root.SchoolLazyMedia723.hydrate(realm(input.database))),base=db._localSync302.baseDatabase;
  return {schoolId:db._localSync302.schoolId,endpoint:db._localSync302.endpoint,revision:db._localSync302.revision,signature:db._localSync302.signature,liveScore:db.monthlyAssessments[0].score,baseScore:base.monthlyAssessments[0].score,
   rows:db.monthlyAssessments.length,baseRows:base.monthlyAssessments.length,storedFull:!!input.database._localSync302.baseDatabase};
 }
 throw Error('Unsupported synthetic oracle command.');
}
(async()=>{for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){try{process.stdout.write(JSON.stringify(await run(JSON.parse(line)))+'\n');}catch(error){process.stdout.write(JSON.stringify({error:{type:error.name,code:error.code||'',message:error.message}})+'\n');}}if(api)api.stop();})().catch(()=>{process.exitCode=1;});
