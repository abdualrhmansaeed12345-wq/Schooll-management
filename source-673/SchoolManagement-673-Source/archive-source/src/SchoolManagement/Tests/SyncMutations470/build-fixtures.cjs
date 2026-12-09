'use strict';
const Q=require('./fixtures.cjs');
function cases(){
 const out=[];
 const add=(name,e,accept=true)=>out.push({name,accept,input:e.input});
 for(const range of [false,true])for(const action of ['create','update','deactivate','activate','delete','period.delete','coalesced'])add((range?'range.':'class.')+action,Q.fee(action,{range}));
 for(const action of ['policy.create','policy.update','policy.deactivate','policy.activate'])add(action,Q.fee(action));
 for(const action of ['update','delete','deactivate'])for(const kind of Q.negativeKinds)add(action+'.'+kind,Q.negative(action,kind),false);
 for(const domain of Q.domains)for(const follow of [false,true])add(domain+'.'+(follow?'follow-up':'edit'),Q.crossDomain(domain,follow));
 for(const recreate of [false,true])add('offline.create-edit-delete'+(recreate?'-recreate':''),Q.offlineSequence(recreate));
 for(const action of ['update','delete']){
  const e=Q.fee('update'),sql=Q.clone(e.input.after);e.clock('2026-10-25T10:00:04.000Z');
  if(action==='update')e.c.SchoolFeeSettings292.saveDefinition(e.d,e.u,{...e.d.feePlans[0],amount:1400});else e.c.SchoolFeeSettings292.removeDefinition(e.d,e.u,'feePlans','F470','Synthetic follow-up deletion');
  e.input=Q.packet(e,sql,e.d);add('fee.follow-up.'+action,e);
 }
 return out;
}
module.exports={cases};
if(require.main===module){const fs=require('node:fs');fs.writeFileSync(process.argv[2],JSON.stringify(cases(),null,2),{flag:'wx'});console.log('Created synthetic wire fixtures');}
