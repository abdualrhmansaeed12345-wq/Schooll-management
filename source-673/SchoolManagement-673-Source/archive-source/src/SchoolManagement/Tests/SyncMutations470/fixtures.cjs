'use strict';
// Real loaded client cores and server registry; every record is synthetic.
const H=require('../SyncPeriods448/ui-periods-harness.cjs');
const Q=require('../Sync445/financial-management-fixture.cjs');
const clone=Q.clone, start='2026-10-25T10:00:00.000Z', next='2026-10-25T10:00:02.000Z';
function environment(){
 const c=H.context448();let stamp=start;
 c.Date=class extends Date{constructor(...args){super(...(args.length?args:[stamp]));}static now(){return Date.parse(stamp);}};
 const {data:d,actor:u}=Q.sample({E:c.SchoolErpCore,A:c.SchoolAccountingV56Core,M:c.SchoolFinancialManagement292Core});
 d.classes[0].gradeOrder=1;d.classes.push({id:'C2',name:'Synthetic second class',active:true,gradeOrder:2});
 return {c,d,u,clock:value=>{stamp=value;}};
}
const definition=(range=false)=>({id:range?'R470':'F470',name:'Synthetic tuition',classId:'C1',fromClassId:'C1',toClassId:'C2',yearId:'Y1',term:'الفصل الأول',feeType:'tuition',amount:1000,dueDate:'2026-11-01',revenueAccountId:'4101-FEES',active:true});
const policy=()=>({classId:'C1',yearId:'Y1',firstPercent:50,secondPercent:50,firstCount:2,secondCount:2,firstStart:'2026-09-01',secondStart:'2027-01-01',minimumPayment:0,fullPaymentDiscount:0,siblingDiscount:0,siblingThreshold:2,notificationDays:3,active:true});
function packet(e,before,canonical){const changes=clone(e.c.SchoolDelta250.diff(before,canonical));return {before:clone(before),after:clone(e.c.SchoolDelta250.apply(before,changes)),actor:clone(e.u),changes,compactValidation350:true,operationId:'OP-SYNTHETIC-MUTATIONS470'};}
function fee(action,{range=false}={}){
 const e=environment(),F=e.c.SchoolFeeSettings292,table=range?'feeRangePlans':'feePlans',input=definition(range),P=e.c.SchoolFeePolicy250;
 const isPolicy=action.startsWith('policy.');
 if(isPolicy&&action!=='policy.create')P.save(e.d,e.u,policy());
 else if(!isPolicy&&action!=='create')F.saveDefinition(e.d,e.u,input,range);
 if(action==='activate')F.setActive(e.d,e.u,table,input.id,false);
 if(action==='policy.activate')P.setActive(e.d,e.u,'C1',false);
 const before=clone(e.d);e.clock(next);
 if(action==='create')F.saveDefinition(e.d,e.u,input,range);
 if(action==='update')F.saveDefinition(e.d,e.u,{...e.d[table][0],amount:1200},range);
 if(action==='deactivate'||action==='activate')F.setActive(e.d,e.u,table,input.id,action==='activate');
 if(action==='delete')F.removeDefinition(e.d,e.u,table,input.id,'Synthetic deletion reason');
 if(action==='period.delete')F.deletePeriod(e.d,e.u,{yearId:'Y1',term:'الفصل الأول',reason:'Synthetic period deletion'});
 if(action==='coalesced'){F.saveDefinition(e.d,e.u,{...e.d[table][0],amount:1200},range);e.clock('2026-10-25T10:00:04.000Z');F.removeDefinition(e.d,e.u,table,input.id,'Synthetic deletion after edit');}
 if(action==='policy.create')P.save(e.d,e.u,policy());
 if(action==='policy.update')P.save(e.d,e.u,{...e.d.v12.feePolicies250[0],minimumPayment:100});
 if(action==='policy.deactivate'||action==='policy.activate')P.setActive(e.d,e.u,'C1',action==='policy.activate');
 const canonical=clone(e.d);return {...e,before,canonical,input:packet(e,before,canonical),table};
}
function validate(e,input=e.input){return clone(e.c.SchoolNativeApi337.validate(clone(input)));}
const negativeKinds=['missing-audit','missing-ledger','actor','business-before','business-after','explicit-clock','row-clock','removed-audit','closed-year','inactive-actor','foreign-class'];
function negative(action,kind){
 const e=fee(action),x=e.input,audit=x.after.v12.feeSettingsAudit292.at(-1),ledger=x.after.v12.operationLedger.find(r=>r.id===audit.id);
 if(kind==='missing-audit')x.after.v12.feeSettingsAudit292.pop();
 if(kind==='missing-ledger')x.after.v12.operationLedger=x.after.v12.operationLedger.filter(r=>r.id!==audit.id);
 if(kind==='actor'){audit.actorId='FOREIGN';ledger.userId='FOREIGN';}
 if(kind==='business-before'){audit.before.amount=999;ledger.before.amount=999;}
 if(kind==='business-after')x.after.feePlans[0].amount=999;
 if(kind==='removed-audit'){x.after.v12.feeSettingsAudit292.shift();x.after.v12.operationLedger.shift();}
 if(kind==='closed-year'){x.before.settings.closedYearIds=['Y1'];x.after.settings.closedYearIds=['Y1'];}
 if(kind==='inactive-actor'){x.before.users[0].active=false;x.after.users[0].active=false;}
 if(kind==='foreign-class'){audit.after.classId='FOREIGN';ledger.after.classId='FOREIGN';x.after.feePlans[0].classId='FOREIGN';}
 if(kind==='explicit-clock')x.changes.push({path:['feePlans',{id:'F470'},'updatedAt'],beforeExists:true,before:x.before.feePlans[0].updatedAt,afterExists:true,after:x.before.feePlans[0].updatedAt});
 if(kind==='row-clock'){
  const value=clone(x.after.feePlans[0]);value.updatedAt='2026-10-25T10:00:09.000Z';x.changes=x.changes.filter(c=>c.path?.[0]!=='feePlans');
  x.changes.push({path:['feePlans',{id:'F470'}],beforeExists:true,before:clone(x.before.feePlans[0]),afterExists:true,after:value});x.after.feePlans[0]=value;
 }
 if(!['explicit-clock','row-clock'].includes(kind))x.changes=clone(e.c.SchoolDelta250.diff(x.before,x.after));
 return e;
}
const domains=['inventory-category','inventory-unit','financial-center','financial-policy'];
function crossDomain(domain,follow=false){
 const e=environment(),c=e.c,I=c.SchoolInventoryManagement292Core,M=c.SchoolFinancialManagement292Core;
 const step=(d,n)=>domain.startsWith('inventory-')?I.referenceSave(d,e.u,domain.endsWith('unit')?'unit':'category',{id:'REF470',name:'Synthetic reference '+n,code:'SYN470',active:n!==2}):domain==='financial-center'?(n===2?M.costCenterArchive(d,e.u,'CC470','Synthetic unused center archive'):M.costCenterSave(d,e.u,{id:'CC470',name:'Synthetic center '+n,code:'CC470'})):M.saveSettings(d,e.u,{...d.settings.financeManagement292,mode:n%2?'advanced':'simple'});
 I.init(e.d);step(e.d,0);const b=clone(e.d);e.clock(next);step(e.d,1);e.input=packet(e,b,e.d);
 if(follow){validate(e);const sql=clone(e.input.after);e.clock('2026-10-25T10:00:04.000Z');step(e.d,2);e.input=packet(e,sql,e.d);}
 return e;
}
function offlineSequence(recreate=false){
 const e=environment(),before=clone(e.d),F=e.c.SchoolFeeSettings292;
 F.saveDefinition(e.d,e.u,definition());e.clock(next);F.saveDefinition(e.d,e.u,{...e.d.feePlans[0],amount:1200});e.clock('2026-10-25T10:00:04.000Z');F.removeDefinition(e.d,e.u,'feePlans','F470','Synthetic offline delete');
 if(recreate){e.clock('2026-10-25T10:00:06.000Z');F.saveDefinition(e.d,e.u,{...definition(),id:'F470-NEW'});}
 e.input=packet(e,before,e.d);return e;
}
module.exports={environment,definition,policy,packet,fee,validate,negative,negativeKinds,crossDomain,domains,offlineSequence,clone,start,next};
